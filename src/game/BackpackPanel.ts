import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { ARTIFACTS, ZONES, type Artifact, type ToolKind } from '../data/artifacts';

const TOOLS = ARTIFACTS.filter((a) => a.tool);
const TREASURES = ARTIFACTS.filter((a) => !a.tool);
const K = 1.2 / 1280; // metres per canvas pixel
const TOOL_Y = 150, TOOL_H = 190;

const BASE = import.meta.env.BASE_URL;
const W_PX = 1280;
const H_PX = 960;
const W_M = 1.2;
const COLS = 8;

/** In-world inventory grid of every artifact; collected ones show a thumbnail. */
export class BackpackPanel {
  group = new THREE.Group();
  private board = new CanvasPlane(W_PX, H_PX, W_M);
  private close = new CanvasPlane(160, 160, 0.1);
  private thumbs = new Map<string, HTMLImageElement>();
  private discovered: string[] = [];
  private hoverClose = false;
  private toolBtns: { a: Artifact; plane: CanvasPlane }[] = [];
  private hoverTool: string | null = null;
  /** Tool currently in hand (highlighted). */
  held: ToolKind | null = null;
  energyBars = 0;
  private phoneBtn = new CanvasPlane(260, 80, 260 * K);
  private energyBtn = new CanvasPlane(260, 80, 260 * K);

  constructor() {
    this.group.visible = false;
    this.board.mesh.userData.backpackAction = 'none';
    this.close.mesh.userData.backpackAction = 'close';
    this.close.mesh.position.set(W_M / 2 - 0.045, (W_M * H_PX) / W_PX / 2 - 0.045, 0.004);
    this.group.add(this.board.mesh, this.close.mesh);
    // Phone and Energy Bar buttons beside the title
    this.phoneBtn.mesh.position.set((745 - W_PX / 2) * K, (H_PX / 2 - 75) * K, 0.003);
    this.energyBtn.mesh.position.set((1020 - W_PX / 2) * K, (H_PX / 2 - 75) * K, 0.003);
    this.phoneBtn.mesh.userData.backpackAction = 'phone';
    this.energyBtn.mesh.userData.backpackAction = 'energy';
    this.group.add(this.phoneBtn.mesh, this.energyBtn.mesh);
    // Explorer tools row: each tool is its own button
    const bw = (W_PX - 120) / TOOLS.length;
    TOOLS.forEach((a, i) => {
      const plane = new CanvasPlane(Math.round(bw - 16), TOOL_H, (bw - 16) * K);
      const cx = 60 + i * bw + bw / 2;
      plane.mesh.position.set((cx - W_PX / 2) * K, (H_PX / 2 - (TOOL_Y + TOOL_H / 2)) * K, 0.003);
      plane.mesh.userData.backpackAction = `tool:${a.tool}`;
      this.toolBtns.push({ a, plane });
      this.group.add(plane.mesh);
    });
    // Thumbnails: prefer the inspection image, otherwise the cutout PNG if one exists.
    for (const a of ARTIFACTS) {
      for (const path of [a.inspectImage, `cutouts/${a.cutout}`]) {
        if (!path) continue;
        const img = new Image();
        img.onload = () => {
          if (!this.thumbs.has(a.id) || path === a.inspectImage) this.thumbs.set(a.id, img);
          if (this.group.visible) this.redraw();
        };
        img.src = `${BASE}assets/${path}`;
      }
    }
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible && this.close.mesh.visible ? [this.close.mesh, this.phoneBtn.mesh, this.energyBtn.mesh, ...this.toolBtns.map((b) => b.plane.mesh), this.board.mesh] : []; }

  show(discovered: string[], head: THREE.Vector3, forward: THREE.Vector3) {
    this.discovered = discovered;
    const f = forward.clone().setY(0).normalize();
    this.group.position.copy(head).addScaledVector(f, 1.2);
    this.group.position.y = head.y - 0.1;
    this.group.lookAt(head.x, this.group.position.y, head.z);
    this.group.visible = true;
    this.redraw();
  }

  hide() { this.group.visible = false; }

  /** Fixed board in the world (e.g. on the Clubhouse desk). No close button. */
  showAt(pos: THREE.Vector3, lookAt: THREE.Vector3, discovered: string[], scale = 1) {
    this.discovered = discovered;
    this.group.position.copy(pos);
    this.group.lookAt(lookAt);
    this.group.scale.setScalar(scale);
    this.close.mesh.visible = false;
    this.group.visible = true;
    this.redraw();
  }

  refresh(discovered: string[]) { this.discovered = discovered; this.redraw(); }

  /** Treasure held in your hand (outlined in green). */
  heldItem: string | null = null;
  setHeldItem(id: string | null) { this.heldItem = id; if (this.group.visible) this.redraw(); }

  /** The collected treasure under a point on the board (to hold it), or null. */
  treasureAt(point: THREE.Vector3): Artifact | null {
    const p = this.board.mesh.worldToLocal(point.clone());
    const x = (p.x / W_M + 0.5) * W_PX, y = (0.5 - p.y / ((W_M * H_PX) / W_PX)) * H_PX;
    const gx = 60, gy = TOOL_Y + TOOL_H + 60, cellW = (W_PX - 120) / COLS, rows = Math.ceil(TREASURES.length / COLS);
    const cellH = (H_PX - gy - 50) / rows;
    const c = Math.floor((x - gx) / cellW), r = Math.floor((y - gy) / cellH);
    if (c < 0 || c >= COLS || r < 0 || r >= rows) return null;
    const a = TREASURES[r * COLS + c];
    return a && this.discovered.includes(a.id) ? a : null;
  }

  setHeld(t: ToolKind | null) { this.held = t; if (this.group.visible) this.drawTools(); }

  setHovered(obj: THREE.Object3D | null) {
    const h = obj === this.close.mesh;
    if (h !== this.hoverClose) { this.hoverClose = h; if (this.group.visible) this.drawClose(); }
    const t = this.toolBtns.find((b) => b.plane.mesh === obj)?.a.id ?? (obj === this.phoneBtn.mesh ? 'phone' : obj === this.energyBtn.mesh ? 'energy' : null);
    if (t !== this.hoverTool) { this.hoverTool = t; if (this.group.visible) this.drawTools(); }
  }

  private redraw() {
    const found = new Set(this.discovered);
    this.board.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(52,32,18,0.98)';
      roundRect(ctx, 0, 0, w, h, 56);
      ctx.fill();
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 10;
      roundRect(ctx, 8, 8, w - 16, h - 16, 50);
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.fillText(`🎒 Backpack (${found.size}/${ARTIFACTS.length})`, 60, 95);

      ctx.fillStyle = '#d4a64a';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(this.close.mesh.visible ? 'EXPLORER TOOLS · tap one to use it' : 'EXPLORER TOOLS', 60, 140);
      ctx.fillText(this.close.mesh.visible ? 'TREASURES · tap one to hold it in your hand' : 'TREASURES', 60, TOOL_Y + TOOL_H + 46);
      const gx = 60, gy = TOOL_Y + TOOL_H + 60, cellW = (w - 120) / COLS, rows = Math.ceil(TREASURES.length / COLS);
      const cellH = (h - gy - 50) / rows;
      TREASURES.forEach((a, i) => {
        const x = gx + (i % COLS) * cellW + 8;
        const y = gy + Math.floor(i / COLS) * cellH + 8;
        const cw = cellW - 16, ch = cellH - 16;
        const has = found.has(a.id);
        ctx.fillStyle = this.heldItem === a.id ? '#2f7a4a' : has ? '#5a3d20' : '#2e1f12';
        roundRect(ctx, x, y, cw, ch, 22);
        ctx.fill();
        if (this.heldItem === a.id) { ctx.strokeStyle = '#9df0b5'; ctx.lineWidth = 6; roundRect(ctx, x + 3, y + 3, cw - 6, ch - 6, 20); ctx.stroke(); }
        const imgH = ch - 56;
        if (has) this.drawThumb(ctx, a, x + 10, y + 10, cw - 20, imgH);
        else {
          ctx.fillStyle = '#6b5236';
          ctx.font = 'bold 54px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', x + cw / 2, y + 10 + imgH / 2 + 18);
          ctx.textAlign = 'left';
        }
        ctx.fillStyle = has ? '#fff8e1' : '#8a7356';
        ctx.font = 'bold 19px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const label = has ? (this.heldItem === a.id ? 'In hand ✓' : a.name) : ZONES[a.zone].name;
        wrapText(ctx, label, cw - 12).slice(0, 2).forEach((l, li) => ctx.fillText(l, x + cw / 2, y + imgH + 30 + li * 20));
        ctx.textAlign = 'left';
      });
    });
    this.drawClose();
    this.drawTools();
  }

  private drawTools() {
    const found = new Set(this.discovered);
    const pill = (p: CanvasPlane, label: string, color: string, hov: boolean) => p.draw((ctx, w, h) => {
      ctx.fillStyle = hov ? '#f7c95c' : color; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
      ctx.fillStyle = hov ? '#3a1a00' : '#fff8e1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillText(label, w / 2, h / 2 + 2);
    });
    this.phoneBtn.mesh.visible = this.energyBtn.mesh.visible = this.close.mesh.visible;
    pill(this.phoneBtn, '📱 Phone', '#4b3f9a', this.hoverTool === 'phone');
    pill(this.energyBtn, `🍬 Energy ×${this.energyBars}`, '#9a3f6e', this.hoverTool === 'energy');
    for (const { a, plane } of this.toolBtns) {
      const has = found.has(a.id);
      const inHand = this.held === a.tool;
      const hov = this.hoverTool === a.id && has;
      plane.draw((ctx, w, h) => {
        ctx.fillStyle = inHand ? '#2f7a4a' : hov ? '#8a5a26' : has ? '#5a3d20' : '#2e1f12';
        roundRect(ctx, 0, 0, w, h, 22);
        ctx.fill();
        if (inHand || hov) { ctx.strokeStyle = inHand ? '#9df0b5' : '#f7c95c'; ctx.lineWidth = 8; roundRect(ctx, 4, 4, w - 8, h - 8, 20); ctx.stroke(); }
        if (has) this.drawThumb(ctx, a, 10, 10, w - 20, h - 56);
        else {
          ctx.fillStyle = '#6b5236'; ctx.font = 'bold 70px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('?', w / 2, (h - 46) / 2 + 30);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = has ? '#fff8e1' : '#8a7356';
        ctx.font = 'bold 24px system-ui, sans-serif';
        const name = a.name.replace("Explorer's ", '').replace('Oil ', '').replace('Field ', '').replace('Magnifying Glass', 'Magnifier');
        ctx.fillText(has ? (inHand ? 'In hand ✓' : name) : a.zone === 'treehouse' ? 'Clubhouse' : 'Dig camp', w / 2, h - 16);
      });
    }
  }

  private drawThumb(ctx: CanvasRenderingContext2D, a: Artifact, x: number, y: number, w: number, h: number) {
    const img = this.thumbs.get(a.id);
    ctx.save();
    roundRect(ctx, x, y, w, h, 16);
    ctx.clip();
    if (img) {
      // contain-fit: keep the picture's aspect ratio
      const s = Math.min(w / img.width, h / img.height);
      const dw = img.width * s, dh = img.height * s;
      ctx.fillStyle = '#1f150c';
      ctx.fillRect(x, y, w, h);
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else {
      const c = `#${a.color.toString(16).padStart(6, '0')}`;
      ctx.fillStyle = '#1f150c';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e1';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(a.name[0], x + w / 2, y + h / 2 + 17);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  private drawClose() {
    const hc = this.hoverClose;
    this.close.draw((ctx, w, h) => {
      ctx.fillStyle = hc ? '#b4492f' : '#6b2f22';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff8e1';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(52, 52); ctx.lineTo(w - 52, h - 52);
      ctx.moveTo(w - 52, 52); ctx.lineTo(52, h - 52);
      ctx.stroke();
    });
  }
}
