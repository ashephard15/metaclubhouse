import * as THREE from 'three';
import type { ToolKind } from '../data/artifacts';
import { CanvasPlane, roundRect } from './canvasText';

/**
 * The explorer tool currently in your hand.
 * - Lantern: warm light that follows you and lights up dark rooms.
 * - Magnifying glass: a real lens; everything seen through it is 3x bigger.
 * - Compass: arrow that points at the nearest treasure not found yet.
 * On desktop the tool sits at the bottom of the view (the lens follows the mouse);
 * in the headset it is held in your left hand (or the only controller in use).
 */
export class ToolKit {
  held: ToolKind | null = null;
  readonly holder = new THREE.Group();
  readonly lanternLight = new THREE.PointLight(0xffc27a, 0, 9, 1.4);

  private lantern = new THREE.Group();
  private lanternFlame: THREE.Mesh;
  private compass = new THREE.Group();
  private needle = new THREE.Group();
  private compassText = new CanvasPlane(512, 96, 0.22);
  private lens = new THREE.Group();
  private rt = new THREE.WebGLRenderTarget(512, 512);
  private lensCam = new THREE.PerspectiveCamera(10, 1, 0.05, 200);
  private readonly lensR = 0.075;
  private compassMsg = '';

  constructor() {
    // Lantern: brass frame, glowing glass, flame
    const brass = new THREE.MeshStandardMaterial({ color: 0x9a7432, metalness: 0.8, roughness: 0.35 });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55 }));
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.05, 16), brass);
    top.position.y = 0.075;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), brass);
    base.position.y = -0.06;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 16, Math.PI), brass);
    handle.position.y = 0.1;
    this.lanternFlame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb030 }));
    this.lanternFlame.scale.y = 1.6;
    this.lantern.add(glass, top, base, handle, this.lanternFlame, this.lanternLight);

    // Compass: gold case, white face, red needle that turns toward treasure
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4a640, metalness: 0.8, roughness: 0.3 });
    const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 32), gold);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.052, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.0095;
    const red = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 8), new THREE.MeshBasicMaterial({ color: 0xe0362b }));
    red.rotation.x = -Math.PI / 2;
    red.position.z = -0.025;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.035, 8), new THREE.MeshBasicMaterial({ color: 0x3b4a6b }));
    tail.rotation.x = Math.PI / 2;
    tail.position.z = 0.018;
    this.needle.add(red, tail);
    this.needle.position.y = 0.014;
    this.compassText.mesh.position.set(0, 0.02, -0.11);
    this.compassText.mesh.rotation.x = -Math.PI / 2;
    this.compass.add(caseMesh, face, this.needle, this.compassText.mesh);

    // Magnifying glass: the glass shows a zoomed view rendered from your eye through the lens
    this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    const glassFace = new THREE.Mesh(new THREE.CircleGeometry(this.lensR, 48), new THREE.MeshBasicMaterial({ map: this.rt.texture, toneMapped: false, side: THREE.DoubleSide }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(this.lensR + 0.006, 0.008, 10, 48), gold);
    const shine = new THREE.Mesh(new THREE.RingGeometry(this.lensR * 0.55, this.lensR * 0.62, 32, 1, 2.2, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    shine.position.z = 0.001;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.11, 10), new THREE.MeshStandardMaterial({ color: 0x6e3e1c, roughness: 0.8 }));
    grip.position.set(0.062, -0.062, 0);
    grip.rotation.z = Math.PI / 4;
    this.lens.add(glassFace, rim, shine, grip);

    for (const g of [this.lantern, this.compass, this.lens]) { g.visible = false; this.holder.add(g); }
    this.holder.traverse((o) => { o.renderOrder = 30; });
  }

  /** Take a tool out (or put it away if it is already in hand). Returns what is held now. */
  toggle(tool: ToolKind): ToolKind | null {
    this.held = this.held === tool ? null : tool;
    this.lantern.visible = this.held === 'lantern';
    this.compass.visible = this.held === 'compass';
    this.lens.visible = this.held === 'magnifier';
    this.lanternLight.intensity = this.held === 'lantern' ? 6 : 0;
    return this.held;
  }

  putAway() { if (this.held) this.toggle(this.held); }

  /**
   * Position the held tool. `anchor` is the hand (VR) or the camera (desktop);
   * `pointer` is the aim ray used by the magnifier on desktop.
   */
  update(
    t: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    head: THREE.Vector3,
    anchor: THREE.Object3D,
    inXR: boolean,
    pointer: THREE.Ray,
    compassTarget: THREE.Vector3 | null,
    compassMsg: string,
  ) {
    if (!this.held) return;
    if (this.holder.parent !== anchor) anchor.add(this.holder);
    this.holder.position.set(0, 0, 0);
    this.holder.quaternion.identity();

    if (this.held === 'lantern') {
      this.lantern.position.set(inXR ? 0 : 0.34, inXR ? -0.08 : -0.3, inXR ? -0.04 : -0.85);
      this.lanternFlame.scale.set(1, 1.6 + Math.sin(t * 11) * 0.2, 1);
      this.lanternLight.intensity = 6 + Math.sin(t * 9) * 0.4;
    }

    if (this.held === 'compass') {
      this.compass.position.set(inXR ? 0 : -0.26, inXR ? -0.03 : -0.24, inXR ? -0.06 : -0.65);
      this.compass.rotation.set(inXR ? -0.3 : 0.9, 0, 0);
      // Needle: turn in world space toward the target, on the compass's own plane
      if (compassTarget) {
        this.compass.updateMatrixWorld(true);
        const target = this.compass.worldToLocal(compassTarget.clone());
        this.needle.rotation.y = Math.atan2(-target.x, -target.z);
      } else this.needle.rotation.y = Math.sin(t * 3) * 0.6;
      if (compassMsg !== this.compassMsg) {
        this.compassMsg = compassMsg;
        this.compassText.draw((ctx, w, h) => {
          ctx.fillStyle = 'rgba(40,24,10,0.85)'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
          ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = 'bold 40px system-ui, sans-serif'; ctx.fillText(compassMsg, w / 2, h / 2 + 2);
        });
      }
    }

    if (this.held === 'magnifier') {
      // Lens position: along the mouse ray on desktop, in front of the hand in the headset
      const lensPos = new THREE.Vector3();
      if (inXR) {
        this.lens.position.set(0, 0.02, -0.16);
        this.lens.updateMatrixWorld(true);
        this.lens.getWorldPosition(lensPos);
      } else {
        lensPos.copy(pointer.origin).addScaledVector(pointer.direction, 0.5);
        this.lens.position.copy(anchor.worldToLocal(lensPos.clone()));
      }
      // Face the eye
      this.lens.lookAt(head);

      // Render the zoomed view (3x) from the eye through the lens
      const dist = head.distanceTo(lensPos);
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.lensR / Math.max(dist, 0.05))) / 3;
      this.lensCam.fov = fov;
      this.lensCam.updateProjectionMatrix();
      this.lensCam.position.copy(head);
      this.lensCam.lookAt(lensPos);
      this.lensCam.updateMatrixWorld(true);
      const xr = renderer.xr.enabled;
      const prevTarget = renderer.getRenderTarget();
      renderer.xr.enabled = false;
      this.holder.visible = false;
      renderer.setRenderTarget(this.rt);
      renderer.clear();
      renderer.render(scene, this.lensCam);
      renderer.setRenderTarget(prevTarget);
      this.holder.visible = true;
      renderer.xr.enabled = xr;
    }
  }
}
