import * as THREE from 'three';

/**
 * The headset's pointer: a soft glowing beam from the controller and a dot where it lands.
 * Both draw on top of everything (panels included), so you can always see what you are about to click.
 */
export class PointerBeam {
  beam: THREE.Mesh;
  cursor: THREE.Sprite;
  private beamMat: THREE.ShaderMaterial;
  private cursorMats: Record<'idle' | 'hot' | 'grab', THREE.SpriteMaterial>;
  private press = 0;

  constructor() {
    // a thin cone along -Z from the controller (length 1, scaled to reach the target)
    const geo = new THREE.CylinderGeometry(0.0065, 0.0025, 1, 12, 1, true) // thin at the hand, a bit wider far away, so it looks even;
    geo.rotateX(-Math.PI / 2); // along -Z; uv.y = 0 at the far end, 1 at the hand
    geo.translate(0, 0, -0.5);
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { color: { value: new THREE.Color(0xffffff) }, strength: { value: 0.9 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // bright from the hand, fading a little towards the target, never quite gone
      fragmentShader: 'uniform vec3 color; uniform float strength; varying vec2 vUv; void main(){ float a = strength * (0.55 + 0.45 * vUv.y); gl_FragColor = vec4(color, a); }',
    });
    this.beam = new THREE.Mesh(geo, this.beamMat);
    this.beam.renderOrder = 60;
    this.beam.frustumCulled = false;

    const dot = (ring: string, fill: string, glow: string) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d')!;
      const grd = g.createRadialGradient(64, 64, 30, 64, 64, 63); grd.addColorStop(0, glow); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(20,12,4,0.9)'; g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.fill(); // dark edge: shows on bright panels too
      g.fillStyle = ring; g.beginPath(); g.arc(64, 64, 40, 0, Math.PI * 2); g.fill();
      g.fillStyle = fill; g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true });
    };
    this.cursorMats = {
      idle: dot('#fff3cf', '#ffffff', 'rgba(255,230,160,0.55)'),
      hot: dot('#5fe07a', '#eaffea', 'rgba(110,240,130,0.7)'),
      grab: dot('#69b8ff', '#e6f3ff', 'rgba(105,184,255,0.7)'),
    };
    this.cursor = new THREE.Sprite(this.cursorMats.idle);
    this.cursor.renderOrder = 61;
    this.cursor.visible = false;
  }

  /** A quick squeeze of the dot when the trigger is pressed. */
  pressed() { this.press = 1; }

  /**
   * length: how far the beam reaches; hit: the point it lands on (null = nothing there);
   * state: idle, hot (something clickable) or grab (moving a panel).
   */
  update(length: number, hit: THREE.Vector3 | null, eye: THREE.Vector3, state: 'idle' | 'hot' | 'grab', dt: number) {
    this.beam.visible = true;
    this.beam.scale.set(1, 1, Math.max(0.05, length));
    const col = state === 'hot' ? 0x7dff95 : state === 'grab' ? 0x7cc4ff : 0xffffff;
    (this.beamMat.uniforms.color.value as THREE.Color).set(col);
    this.beamMat.uniforms.strength.value = state === 'idle' ? 0.7 : 0.95;
    if (!hit) { this.cursor.visible = false; return; }
    this.press = Math.max(0, this.press - dt * 6);
    this.cursor.visible = true;
    this.cursor.material = this.cursorMats[state];
    this.cursor.position.copy(hit);
    // the same size on screen however far away it is
    const d = eye.distanceTo(hit);
    const size = d * (state === 'hot' ? 0.06 : 0.045) * (1 - 0.35 * this.press);
    this.cursor.scale.set(size, size, 1);
  }

  hide() { this.beam.visible = false; this.cursor.visible = false; }
}
