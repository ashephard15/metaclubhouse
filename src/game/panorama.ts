import * as THREE from 'three';

/**
 * Shows an equirectangular panorama in a way that stays steady in VR while the player moves:
 *  - Sky: a large sphere that always follows the player's head, so walls and horizon never warp.
 *  - Floor: the painted floor is projected (as seen from the arrival point) onto a fixed disc on the
 *    real ground, so objects stand on it and it doesn't slide under them. The disc fades out at its
 *    edge into the sky sphere.
 * Directions are looked up per pixel in the shader, so there is no texture seam.
 */
const vert = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const frag = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 eye;
  uniform float yaw;
  uniform vec2 centre;
  uniform float fadeStart;
  uniform float fadeEnd;
  uniform float bright;
  varying vec3 vWorld;
  const float PI = 3.141592653589793;
  void main() {
    vec3 d = normalize(vWorld - eye);
    float u = atan(d.x, -d.z) / (2.0 * PI) + 0.5 - yaw;
    float v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI;
    vec4 c = texture2D(map, vec2(fract(u), v));
    float r = distance(vWorld.xz, centre);
    float a = fadeEnd > 0.0 ? 1.0 - smoothstep(fadeStart, fadeEnd, r) : 1.0;
    gl_FragColor = vec4(c.rgb * bright, a);
    #include <colorspace_fragment>
  }
`;

/** Room shape for a 2.5D panorama: floor outline (metres, x = right, z = forward) and ceiling height. */
export interface RoomShape {
  /** Floor outline around the spot the picture was painted from, as [right, forward] points, in order. */
  outline: [number, number][];
  ceiling: number;
}

/** Distance from the eye along a horizontal direction to the outline (ray vs polygon edges). */
export function wallDistance(outline: [number, number][], dx: number, dz: number): number {
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length];
    const ex = bx - ax, ez = bz - az;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (ax * ez - az * ex) / den;
    const u = (ax * dz - az * dx) / den;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
  }
  return best;
}

/**
 * Builds the painted room as real geometry: every direction of the panorama is pushed out to the
 * floor, the walls of the outline, or the ceiling. Seen from the painting spot it looks exactly like
 * the picture; seen from anywhere else in the room, walls and floor stay where they belong.
 */
export function roomGeometry(shape: RoomShape, eye: number, yawDeg: number, segW = 256, segH = 128): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, segW, segH);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    // world direction -> outline coordinates (right, forward), turned by the panorama's yaw
    const a = Math.atan2(v.x, -v.z);
    const h = Math.hypot(v.x, v.z);
    const rx = Math.sin(a), fz = Math.cos(a);
    let t = h > 1e-6 ? wallDistance(shape.outline, rx, fz) / h : Infinity;
    if (v.y < -1e-4) t = Math.min(t, eye / -v.y);
    if (v.y > 1e-4) t = Math.min(t, (shape.ceiling - eye) / v.y);
    if (!isFinite(t)) t = 60;
    pos.setXYZ(i, v.x * t, v.y * t, v.z * t);
  }
  void yaw;
  pos.needsUpdate = true;
  g.computeBoundingSphere();
  return g;
}

export class PanoramaBackdrop {
  private room: THREE.Mesh | null = null;
  group = new THREE.Group();
  private sky: THREE.Mesh;
  private floor: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private floorMat: THREE.ShaderMaterial;

  constructor(private eyeHeight: number, private origin: THREE.Vector3) {
    const uniforms = () => ({
      map: { value: null as THREE.Texture | null },
      eye: { value: new THREE.Vector3() },
      yaw: { value: 0 },
      centre: { value: new THREE.Vector2(origin.x, origin.z) },
      fadeStart: { value: 0 },
      fadeEnd: { value: 0 },
      bright: { value: 1 },
    });
    this.skyMat = new THREE.ShaderMaterial({ uniforms: uniforms(), vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false });
    this.floorMat = new THREE.ShaderMaterial({ uniforms: uniforms(), vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false });
    this.floorMat.uniforms.fadeStart.value = 11; // real floor reaches out to the painted walls (correct depth in VR)
    this.floorMat.uniforms.fadeEnd.value = 15;
    this.floorMat.uniforms.eye.value.set(origin.x, eyeHeight, origin.z);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), this.skyMat);
    this.sky.renderOrder = -2;
    this.sky.frustumCulled = false;
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(15, 128), this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.set(origin.x, 0.002, origin.z);
    this.floor.renderOrder = -1;
    this.group.add(this.sky, this.floor);
    this.group.visible = false;
  }

  /** floorReach: metres from the arrival point where the painted floor meets the painted walls. */
  show(tex: THREE.Texture, yawDeg: number, floorReach = 13) {
    this.floorMat.uniforms.fadeStart.value = floorReach * 0.8;
    this.floorMat.uniforms.fadeEnd.value = floorReach * 1.1;
    tex.minFilter = THREE.LinearFilter; // no mipmaps: avoids a seam line where the image wraps
    tex.generateMipmaps = false;
    for (const m of [this.skyMat, this.floorMat]) {
      m.uniforms.map.value = tex;
      m.uniforms.yaw.value = yawDeg / 360;
    }
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
    if (this.room) { this.group.remove(this.room); this.room.geometry.dispose(); this.room = null; }
    this.sky.visible = this.floor.visible = true;
    this.skyMat.depthWrite = false;
  }

  /** 2.5D mode: the panorama is shaped into a room fixed in the world (seen correctly from anywhere inside). */
  showRoom(tex: THREE.Texture, yawDeg: number, shape: RoomShape) {
    this.show(tex, yawDeg);
    this.sky.visible = this.floor.visible = false;
    this.skyMat.uniforms.eye.value.set(this.origin.x, this.eyeHeight, this.origin.z);
    const m = new THREE.Mesh(roomGeometry(shape, this.eyeHeight, yawDeg), this.skyMat);
    m.position.set(this.origin.x, this.eyeHeight, this.origin.z);
    m.renderOrder = -2;
    m.frustumCulled = false;
    this.skyMat.depthWrite = true; // things outside the painted walls stay hidden
    this.room = m;
    this.group.add(m);
  }

  /** 1 = normal; lower values darken the painted room (dark tomb corridors). */
  setBrightness(v: number) { for (const m of [this.skyMat, this.floorMat]) m.uniforms.bright.value = v; }

  /** Call every frame with the viewer's head position. */
  update(head: THREE.Vector3) {
    if (this.room) return; // the room is fixed in the world; the picture is always looked up from the painting spot
    this.sky.position.copy(head);
    this.skyMat.uniforms.eye.value.copy(head);
  }
}

/**
 * Where a pixel of the panorama lands in the room (relative to the painting spot at eye height):
 * returns the unit direction and the distance to the floor, wall or ceiling.
 */
export function roomPoint(shape: RoomShape, eye: number, yawDeg: number, px: number, py: number, texW: number, texH: number) {
  const u = px / texW, vv = 1 - py / texH;
  const az = (u - 0.5 + yawDeg / 360) * Math.PI * 2;
  const el = (vv - 0.5) * Math.PI;
  const dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
  const h = Math.hypot(dir.x, dir.z);
  let t = h > 1e-6 ? wallDistance(shape.outline, Math.sin(az), Math.cos(az)) / h : Infinity;
  if (dir.y < -1e-4) t = Math.min(t, eye / -dir.y);
  if (dir.y > 1e-4) t = Math.min(t, (shape.ceiling - eye) / dir.y);
  return { dir, dist: isFinite(t) ? t : 30, az, el };
}
