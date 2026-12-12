import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.5;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
// the dig square inside the panel, and the grid used to measure how clean it is
const AX = 300, AY = 96, AW = 1270, AH = 784;
const CELL = 10, GW = Math.ceil(AW / CELL), GH = Math.ceil(AH / CELL);
const GOAL = 0.75;

export type DigTool = 'brush' | 'pick' | 'lens';
type Rect = [number, number, number, number];
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

/**
 * Excavating one find at the dig site, like a real paleontologist:
 *  brush  sweeps away loose sand (never hurts the fossil)
 *  pick   chips off hard crust, but scratches the fossil if it hits bare bone or shell
 *  lens   the magnifying glass shows the fossil's outline under the sand, so you know where to be careful
 * The find is collected once 75% of it is clean. Hold the pointer down and drag to work.
 */
export class DigPanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private hoverX = false;
  private tool: DigTool = 'brush';
  private name = '';
  private img: HTMLImageElement | null = null;
  private imgRect: Rect = [0, 0, 0, 0];
  // what covers each grid cell
  private fossil = new Uint8Array(GW * GH);
  private sand = new Float32Array(GW * GH);
  private crust = new Uint8Array(GW * GH);
  private fossilCells = 0;
  private sandCv = document.createElement('canvas');
  private crustCv = document.createElement('canvas');
  private scratchCv = document.createElement('canvas');
  private outlineCv = document.createElement('canvas');
  private scratches = 0;
  private lastScratch = -9;
  private cleaned = 0;
  private done = false;
  private hoverPt: [number, number] | null = null;
  private hoverBtn = '';
  private msg = '';
  private t = 0;
  private dirty = true;
  private hasLens = true;
  /** Sound hooks and the end: called once the find is clean enough and you collect it. */
  onSound: ((s: 'brush' | 'chip' | 'scratch' | 'good' | 'click') => void) | null = null;
  onCollect: ((scratches: number) => void) | null = null;

  constructor() {
    this.top.mesh.userData.digAction = 'canvas';
    this.x.mesh.userData.digAction = 'close';
    this.x.mesh.position.set((PX / 2 - 44) * k, (PH / 2 - 44) * k, 0.003);
    this.group.add(this.top.mesh, this.x.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    for (const c of [this.sandCv, this.crustCv, this.scratchCv, this.outlineCv]) { c.width = AW; c.height = AH; }
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get canvasMesh() { return this.top.mesh; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.top.mesh] : []; }

  open(name: string, image: string, seed: number, hasLens: boolean, position: THREE.Vector3, forward: THREE.Vector3) {
    this.name = name; this.hasLens = hasLens;
    this.tool = 'brush'; this.scratches = 0; this.cleaned = 0; this.done = false; this.hoverPt = null;
    this.msg = 'Hold and drag the brush to sweep away the loose sand.';
    this.fossil.fill(0); this.sand.fill(1); this.crust.fill(0); this.fossilCells = 0;
    this.img = null;
    const im = new Image();
    im.onload = () => { this.img = im; this.setup(seed); };
    im.src = `${BASE}assets/${image}`;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawX();
    this.dirty = true; this.draw();
  }

  hide() { this.group.visible = false; }

  /** Lay the find in the square, cover it with sand and a few patches of hard crust. */
  private setup(seed: number) {
    const im = this.img!;
    const s = Math.min((AW * 0.72) / im.width, (AH * 0.72) / im.height);
    const w = im.width * s, h = im.height * s;
    this.imgRect = [(AW - w) / 2, (AH - h) / 2, w, h];
    // which grid cells are fossil
    const g = document.createElement('canvas'); g.width = GW; g.height = GH;
    const gc = g.getContext('2d')!;
    gc.drawImage(im, this.imgRect[0] / CELL, this.imgRect[1] / CELL, w / CELL, h / CELL);
    const a = gc.getImageData(0, 0, GW, GH).data;
    for (let i = 0; i < GW * GH; i++) if (a[i * 4 + 3] > 90) { this.fossil[i] = 1; this.fossilCells++; }
    // crust: a few hard patches sitting on the fossil
    let r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const cells = [...this.fossil.keys()].filter((i) => this.fossil[i]);
    // enough crust (about a third of the find) that the brush alone can't finish the job
    let crusted = 0;
    for (let n = 0; n < 40 && cells.length && crusted < this.fossilCells * 0.34; n++) {
      const c = cells[Math.floor(rnd() * cells.length)];
      const cx = c % GW, cy = Math.floor(c / GW), rad = 4 + rnd() * 5;
      for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
        const gx = cx + x, gy = cy + y;
        if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue;
        const i = gy * GW + gx;
        if (x * x + y * y <= rad * rad * (0.7 + 0.3 * rnd()) && this.fossil[i] && !this.crust[i]) { this.crust[i] = 1; crusted++; }
      }
    }
    // paint the sand and crust layers
    const sc = this.sandCv.getContext('2d')!;
    sc.globalCompositeOperation = 'source-over';
    const sg = sc.createLinearGradient(0, 0, AW, AH); sg.addColorStop(0, '#d9b47a'); sg.addColorStop(1, '#c79a5c');
    sc.fillStyle = sg; sc.fillRect(0, 0, AW, AH);
    for (let n = 0; n < 2600; n++) { sc.fillStyle = `rgba(${rnd() < 0.5 ? '120,80,40' : '250,225,180'},${0.15 + rnd() * 0.3})`; sc.beginPath(); sc.arc(rnd() * AW, rnd() * AH, 1 + rnd() * 3, 0, 7); sc.fill(); }
    const cc = this.crustCv.getContext('2d')!;
    cc.clearRect(0, 0, AW, AH);
    for (let i = 0; i < GW * GH; i++) if (this.crust[i]) {
      const x = (i % GW) * CELL + CELL / 2, y = Math.floor(i / GW) * CELL + CELL / 2;
      cc.fillStyle = `rgb(${110 + rnd() * 25},${80 + rnd() * 20},${55 + rnd() * 15})`;
      cc.beginPath(); cc.arc(x, y, CELL * 0.95, 0, 7); cc.fill();
    }
    cc.strokeStyle = 'rgba(40,25,10,0.5)'; cc.lineWidth = 2;
    for (let n = 0; n < 80; n++) { const i = cells[Math.floor(rnd() * cells.length)]; if (!this.crust[i]) continue; const x = (i % GW) * CELL, y = Math.floor(i / GW) * CELL; cc.beginPath(); cc.moveTo(x, y); cc.lineTo(x + 8 - rnd() * 16, y + 8 - rnd() * 16); cc.stroke(); }
    this.scratchCv.getContext('2d')!.clearRect(0, 0, AW, AH);
    // the fossil's outline, shown through the magnifying glass
    const oc = this.outlineCv.getContext('2d')!;
    oc.clearRect(0, 0, AW, AH);
    oc.strokeStyle = 'rgba(255,255,255,0.95)'; oc.lineWidth = 3; oc.setLineDash([8, 6]);
    for (let i = 0; i < GW * GH; i++) {
      if (!this.fossil[i]) continue;
      const x = i % GW, y = Math.floor(i / GW);
      const edge = (dx: number, dy: number) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= GW || ny >= GH || !this.fossil[ny * GW + nx]; };
      oc.beginPath();
      if (edge(0, -1)) { oc.moveTo(x * CELL, y * CELL); oc.lineTo(x * CELL + CELL, y * CELL); }
      if (edge(0, 1)) { oc.moveTo(x * CELL, y * CELL + CELL); oc.lineTo(x * CELL + CELL, y * CELL + CELL); }
      if (edge(-1, 0)) { oc.moveTo(x * CELL, y * CELL); oc.lineTo(x * CELL, y * CELL + CELL); }
      if (edge(1, 0)) { oc.moveTo(x * CELL + CELL, y * CELL); oc.lineTo(x * CELL + CELL, y * CELL + CELL); }
      oc.stroke();
    }
    oc.setLineDash([]);
    oc.globalAlpha = 0.28; oc.drawImage(this.img!, ...this.imgRect); oc.globalAlpha = 1;
    this.dirty = true;
  }

  private px(point: THREE.Vector3): [number, number] {
    const p = this.top.mesh.worldToLocal(point.clone());
    return [(p.x / M + 0.5) * PX, (0.5 - p.y / ((M * PH) / PX)) * PH];
  }

  private buttons(): { id: string; r: Rect }[] {
    const b = [
      { id: 'brush', r: [28, 110, 240, 150] as Rect },
      { id: 'pick', r: [28, 276, 240, 150] as Rect },
      { id: 'lens', r: [28, 442, 240, 150] as Rect },
    ];
    if (this.done) b.push({ id: 'collect', r: [28, 640, 240, 110] });
    return b;
  }

  setHover(obj: THREE.Object3D | null, point: THREE.Vector3 | null) {
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
    let pt: [number, number] | null = null, btn = '';
    if (obj === this.top.mesh && point) {
      const [x, y] = this.px(point);
      if (inside([AX, AY, AW, AH], x, y)) pt = [x - AX, y - AY];
      btn = this.buttons().find((b) => inside(b.r, x, y))?.id ?? '';
    }
    if (btn !== this.hoverBtn || (this.tool === 'lens' && (pt?.[0] !== this.hoverPt?.[0] || pt?.[1] !== this.hoverPt?.[1])) || !!pt !== !!this.hoverPt) this.dirty = true;
    this.hoverPt = pt; this.hoverBtn = btn;
  }

  /** A click: choose a tool, collect, or work one spot. Returns 'close' for the ✕. */
  click(obj: THREE.Object3D, point: THREE.Vector3): 'close' | null {
    if (obj === this.x.mesh) return 'close';
    const [x, y] = this.px(point);
    const b = this.buttons().find((q) => inside(q.r, x, y))?.id;
    if (b === 'collect') { this.onSound?.('good'); this.onCollect?.(this.scratches); return 'close'; }
    if (b === 'brush' || b === 'pick' || b === 'lens') {
      if (b === 'lens' && !this.hasLens) { this.msg = 'You need the Magnifying Glass from the Clubhouse desk for this.'; this.dirty = true; return null; }
      this.tool = b; this.onSound?.('click');
      this.msg = b === 'brush' ? 'Brush: sweeps loose sand away. It never hurts the fossil.' : b === 'pick' ? 'Pick: chips off the dark, hard crust. Careful: it scratches bare fossil!' : 'Magnifying glass: look under the sand to see where the fossil is.';
      this.dirty = true; return null;
    }
    this.scrub(point, 0.12);
    return null;
  }

  /** Work the spot under the pointer while it is held down. */
  scrub(point: THREE.Vector3, dt: number) {
    if (!this.img || this.tool === 'lens') return;
    const [x, y] = this.px(point);
    if (!inside([AX, AY, AW, AH], x, y)) return;
    const lx = x - AX, ly = y - AY;
    const R = this.tool === 'brush' ? 50 : 24;
    const gx0 = Math.floor((lx - R) / CELL), gx1 = Math.floor((lx + R) / CELL), gy0 = Math.floor((ly - R) / CELL), gy1 = Math.floor((ly + R) / CELL);
    let removed = 0, hitBare = false;
    for (let gy = Math.max(0, gy0); gy <= Math.min(GH - 1, gy1); gy++) for (let gx = Math.max(0, gx0); gx <= Math.min(GW - 1, gx1); gx++) {
      const cx = gx * CELL + CELL / 2, cy = gy * CELL + CELL / 2;
      if ((cx - lx) ** 2 + (cy - ly) ** 2 > R * R) continue;
      const i = gy * GW + gx;
      if (this.tool === 'brush') {
        if (this.sand[i] > 0 && !this.crust[i]) { this.sand[i] = Math.max(0, this.sand[i] - dt * 4); removed++; }
        else if (this.sand[i] > 0 && this.crust[i]) { this.sand[i] = Math.max(0, this.sand[i] - dt * 4); removed++; } // sand on top of crust still brushes off
      } else {
        if (this.crust[i]) { this.crust[i] = 0; this.sand[i] = 0; removed++; }
        else if (this.sand[i] > 0) { this.sand[i] = Math.max(0, this.sand[i] - dt * 2); removed++; }
        else if (this.fossil[i]) hitBare = true;
      }
    }
    // erase the painted layers to match
    const sc = this.sandCv.getContext('2d')!;
    sc.globalCompositeOperation = 'destination-out';
    const gr = sc.createRadialGradient(lx, ly, 0, lx, ly, R);
    gr.addColorStop(0, `rgba(0,0,0,${this.tool === 'brush' ? Math.min(1, dt * 5) : Math.min(1, dt * 3)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = gr; sc.beginPath(); sc.arc(lx, ly, R, 0, 7); sc.fill();
    sc.globalCompositeOperation = 'source-over';
    // sand cleared completely in a cell: make sure the picture shows it clear
    if (this.tool === 'pick') {
      const cc = this.crustCv.getContext('2d')!;
      cc.globalCompositeOperation = 'destination-out'; cc.beginPath(); cc.arc(lx, ly, R, 0, 7); cc.fill(); cc.globalCompositeOperation = 'source-over';
      if (hitBare && this.t - this.lastScratch > 0.5) {
        this.lastScratch = this.t; this.scratches++; this.onSound?.('scratch');
        const kc = this.scratchCv.getContext('2d')!;
        kc.strokeStyle = 'rgba(255,255,255,0.85)'; kc.lineWidth = 3; kc.beginPath(); kc.moveTo(lx - 14, ly - 6); kc.lineTo(lx + 12, ly + 8); kc.stroke();
        this.msg = `Scratch! The pick hit bare fossil. Use the brush on clean parts, and the pick only on the dark crust. (${this.scratches} scratch${this.scratches === 1 ? '' : 'es'})`;
      } else if (removed) this.onSound?.('chip');
    } else if (removed && Math.random() < dt * 6) this.onSound?.('brush');
    if (removed) this.measure();
    this.dirty = true;
  }

  private measure() {
    let clean = 0;
    for (let i = 0; i < GW * GH; i++) if (this.fossil[i] && this.sand[i] < 0.15 && !this.crust[i]) clean++;
    this.cleaned = this.fossilCells ? clean / this.fossilCells : 0;
    if (!this.done && this.cleaned >= GOAL) {
      this.done = true; this.onSound?.('good');
      this.msg = this.scratches <= 2 ? `Beautiful work, and only ${this.scratches} scratch${this.scratches === 1 ? '' : 'es'}! Press Collect to put the ${this.name} in your finds tray.` : `It's clean enough to collect! Next time, use the pick only on crust to avoid scratches.`;
    }
  }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    if (this.dirty) { this.dirty = false; this.draw(); }
  }

  private drawX() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hoverX)) return;
      ctx.fillStyle = this.hoverX ? '#e24a3a' : '#a8322a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); ctx.fill();
    });
  }

  private draw() {
    this.top.draw((ctx) => {
      ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
      // header with progress
      ctx.fillStyle = '#1c140c'; ctx.fillRect(0, 0, PX, 84);
      ctx.fillStyle = '#f2c25a'; ctx.font = `bold 40px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText(`Excavate: ${this.name}`, 30, 44);
      const pct = Math.round(this.cleaned * 100);
      ctx.fillStyle = '#3a2a18'; roundRect(ctx, 760, 16, 300, 56, 14); ctx.fill();
      ctx.fillStyle = pct >= GOAL * 100 ? '#6ad08a' : '#ffe9b0'; ctx.font = `bold 28px ${SANS}`; ctx.textAlign = 'center';
      ctx.fillText(`Cleaned ${pct}% / ${GOAL * 100}%`, 910, 45);
      ctx.fillStyle = '#3a2a18'; roundRect(ctx, 1080, 16, 220, 56, 14); ctx.fill();
      ctx.fillStyle = this.scratches ? '#ff9a7a' : '#ffe9b0'; ctx.fillText(`Scratches ${this.scratches}`, 1190, 45); ctx.textAlign = 'left';
      // tools
      const icons: Record<string, [string, string]> = { brush: ['🖌️', 'Brush'], pick: ['⛏️', 'Pick'], lens: ['🔍', 'Magnifier'] };
      for (const b of this.buttons()) {
        const on = this.tool === b.id, hov = this.hoverBtn === b.id;
        if (b.id === 'collect') {
          ctx.fillStyle = hov ? '#8ee0a0' : '#5aa86a'; roundRect(ctx, ...b.r, 20); ctx.fill();
          ctx.fillStyle = '#10301a'; ctx.font = `bold 36px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('✓ Collect', b.r[0] + b.r[2] / 2, b.r[1] + b.r[3] / 2); ctx.textAlign = 'left';
          continue;
        }
        const off = b.id === 'lens' && !this.hasLens;
        ctx.fillStyle = on ? '#6a4a20' : hov ? '#4a3418' : '#33251a'; roundRect(ctx, ...b.r, 20); ctx.fill();
        if (on) { ctx.strokeStyle = '#f2c25a'; ctx.lineWidth = 6; roundRect(ctx, b.r[0] + 3, b.r[1] + 3, b.r[2] - 6, b.r[3] - 6, 18); ctx.stroke(); }
        ctx.globalAlpha = off ? 0.35 : 1;
        ctx.font = `64px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(icons[b.id][0], b.r[0] + b.r[2] / 2, b.r[1] + 62);
        ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 28px ${SANS}`; ctx.fillText(icons[b.id][1], b.r[0] + b.r[2] / 2, b.r[1] + 122);
        ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      }
      // the dig square
      ctx.save(); ctx.translate(AX, AY);
      ctx.beginPath(); ctx.rect(0, 0, AW, AH); ctx.clip();
      const bed = ctx.createLinearGradient(0, 0, 0, AH); bed.addColorStop(0, '#b98a52'); bed.addColorStop(1, '#a4763f');
      ctx.fillStyle = bed; ctx.fillRect(0, 0, AW, AH);
      if (this.img) ctx.drawImage(this.img, ...this.imgRect);
      ctx.drawImage(this.scratchCv, 0, 0);
      ctx.drawImage(this.crustCv, 0, 0);
      ctx.drawImage(this.sandCv, 0, 0);
      // the magnifying glass: see the outline under the sand
      if (this.tool === 'lens' && this.hoverPt) {
        const [hx, hy] = this.hoverPt;
        ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, 150, 0, 7); ctx.clip();
        ctx.fillStyle = 'rgba(30,50,70,0.35)'; ctx.fillRect(hx - 150, hy - 150, 300, 300);
        ctx.drawImage(this.outlineCv, 0, 0);
        ctx.restore();
        ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(hx, hy, 154, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#7a4e17'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(hx + 110, hy + 110); ctx.lineTo(hx + 190, hy + 190); ctx.stroke();
      } else if (this.hoverPt) {
        const R = this.tool === 'brush' ? 50 : 24;
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.hoverPt[0], this.hoverPt[1], R, 0, 7); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#5a3a18'; ctx.lineWidth = 8; ctx.strokeRect(AX, AY, AW, AH);
      // Dr. Hassan's tip
      ctx.fillStyle = this.done ? 'rgba(46,110,60,0.95)' : 'rgba(20,14,8,0.9)'; roundRect(ctx, AX, 896, AW, 88, 18); ctx.fill();
      ctx.fillStyle = '#fff6e0'; ctx.font = `28px ${SANS}`;
      const lines = wrapText(ctx, `Dr. Hassan: ${this.msg}`, AW - 40).slice(0, 2);
      lines.forEach((l, i) => ctx.fillText(l, AX + 20, 940 + (i - (lines.length - 1) / 2) * 34));
      ctx.fillStyle = '#c9b48a'; ctx.font = `22px ${SANS}`;
      wrapText(ctx, 'Hold the trigger (or mouse button) and drag to work.', 250).forEach((l, i) => ctx.fillText(l, 28, 800 + i * 28));
    });
  }
}
