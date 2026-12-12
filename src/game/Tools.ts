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
  /** A treasure from the backpack held in the other hand (so you can look at it through the magnifier). */
  readonly itemHolder = new THREE.Group();
  item: string | null = null;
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
  private tape = new THREE.Group();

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
    // Painted brass frame and wooden handle, like the magnifying glass on its stand in the fossil exhibit
    const frame = new CanvasPlane(640, 640, this.lensR * 2 * (640 / 300));
    frame.draw((ctx) => {
      const cx = 250, cy = 250, R = 150; // the glass hole: radius 150 px = lensR
      // handle: brass collar, then dark polished wood, then a brass end cap (down and to the right)
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
      const brass = (x0: number, x1: number) => { const g = ctx.createLinearGradient(0, -30, 0, 30); g.addColorStop(0, '#7a4e17'); g.addColorStop(0.35, '#f6d27a'); g.addColorStop(0.6, '#c58f36'); g.addColorStop(1, '#5e3a10'); ctx.fillStyle = g; return [x0, x1]; };
      brass(0, 0); ctx.fillRect(R + 4, -22, 70, 44);
      ctx.beginPath(); ctx.ellipse(R + 74, 0, 12, 28, 0, 0, Math.PI * 2); ctx.fill();
      const wood = ctx.createLinearGradient(0, -26, 0, 26); wood.addColorStop(0, '#2a140a'); wood.addColorStop(0.4, '#8a4a22'); wood.addColorStop(0.55, '#a35c2c'); wood.addColorStop(1, '#2a140a');
      ctx.fillStyle = wood; ctx.beginPath(); ctx.moveTo(R + 80, -24); ctx.lineTo(R + 200, -28); ctx.quadraticCurveTo(R + 215, 0, R + 200, 28); ctx.lineTo(R + 80, 24); ctx.closePath(); ctx.fill();
      brass(0, 0); ctx.beginPath(); ctx.ellipse(R + 206, 0, 14, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // thick bevelled brass rim around the glass
      const rim = ctx.createRadialGradient(cx - 40, cy - 50, R * 0.8, cx, cy, R + 34);
      rim.addColorStop(0, '#f9dd8c'); rim.addColorStop(0.45, '#d9a54a'); rim.addColorStop(0.8, '#9a6522'); rim.addColorStop(1, '#5a370e');
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R + 32, 0, Math.PI * 2); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.fill('evenodd');
      const shineRim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      shineRim.addColorStop(0, 'rgba(255,248,210,0.9)'); shineRim.addColorStop(0.5, 'rgba(255,248,210,0)'); shineRim.addColorStop(1, 'rgba(60,30,5,0.6)');
      ctx.strokeStyle = shineRim; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, R + 14, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#4a2c0a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R + 32, 0, Math.PI * 2); ctx.stroke();
      // glass sheen
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.78, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
      ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R * 0.78, Math.PI * 1.5, Math.PI * 1.58); ctx.stroke();
    });
    // the canvas glass centre (250,250) sits on the lens centre
    const pxM = (this.lensR * 2) / 300;
    frame.mesh.position.set((320 - 250) * pxM, -(320 - 250) * pxM, 0.002);
    (frame.mesh.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    this.lens.add(glassFace, frame.mesh);

    // Tape measure: yellow case with a little tape pulled out
    {
      const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21a, roughness: 0.4 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
      const caseM = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.034), yellow);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.036, 24), dark); hub.rotation.x = Math.PI / 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.002, 0.022), new THREE.MeshStandardMaterial({ color: 0xf5dc4a, metalness: 0.3, roughness: 0.4 }));
      strip.position.set(0.09, -0.03, 0);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.024), new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.3 }));
      hook.position.set(0.146, -0.026, 0);
      this.tape.add(caseM, hub, strip, hook);
    }
    for (const g of [this.lantern, this.compass, this.lens, this.tape]) { g.visible = false; this.holder.add(g); }
    this.holder.traverse((o) => { o.renderOrder = 30; });
  }

  /** Take a tool out (or put it away if it is already in hand). Returns what is held now. */
  toggle(tool: ToolKind): ToolKind | null {
    this.held = this.held === tool ? null : tool;
    this.lantern.visible = this.held === 'lantern';
    this.compass.visible = this.held === 'compass';
    this.lens.visible = this.held === 'magnifier';
    this.tape.visible = this.held === 'tape';
    this.lanternLight.intensity = this.held === 'lantern' ? 6 : 0;
    return this.held;
  }

  putAway() { if (this.held) this.toggle(this.held); }

  /** Hold a treasure (its model or picture, about hand size), or put it back with null. */
  /** A little light that travels with a held treasure, so it is always well lit. */
  private itemLight = (() => { const l = new THREE.PointLight(0xfff1d6, 1.6, 0.8, 1.2); l.position.set(0.12, 0.15, 0.25); return l; })();
  private itemFill = new THREE.HemisphereLight(0xfff4e0, 0x5a4030, 0);
  setItem(id: string | null, obj: THREE.Object3D | null) {
    for (const c of [...this.itemHolder.children]) this.itemHolder.remove(c);
    this.item = id;
    if (obj) this.itemHolder.add(obj, this.itemLight);
    this.itemHolder.visible = !!obj;
  }

  /** Place the held treasure: in the hand (headset) or low on the right, slowly turning (screen). */
  updateItem(t: number, anchor: THREE.Object3D, inXR: boolean) {
    if (!this.item) return;
    if (this.itemHolder.parent !== anchor) anchor.add(this.itemHolder);
    if (inXR) {
      this.itemHolder.position.set(0, 0.04, -0.07);
      this.itemHolder.rotation.set(-0.5, 0, 0);
    } else {
      this.itemHolder.position.set(0.24, -0.17, -0.62);
      this.itemHolder.rotation.set(0.15, 0, 0);
      // the treasure turns slowly; its name label stays facing you
      const obj = this.itemHolder.children[0]?.children[0];
      if (obj) obj.rotation.y = t * 0.6;
    }
  }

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
