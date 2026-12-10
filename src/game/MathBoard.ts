import * as THREE from 'three';
import { drawCloseButton, gui } from './guiArt';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import type { MathVisual } from '../data/characters';

const PX = 1000, PH = 520;
export const BOARD_W = 1.15; // metres at the conversation's distance
export const BOARD_H = (BOARD_W * PH) / PX;
const k = BOARD_W / PX;
const REVEAL = 3.2; // seconds for the picture to build up, step by step

/** A chalkboard that draws the calculation a character just explained, building it up step by step. */
export class MathBoard {
  group = new THREE.Group();
  private board = new CanvasPlane(PX, PH, BOARD_W);
  private x = new CanvasPlane(100, 100, 100 * k);
  private v: MathVisual | null = null;
  private t = 0;
  private lastDraw = -1;
  private hoverX = false;

  constructor() {
    this.board.mesh.userData.boardAction = 'none';
    this.x.mesh.userData.boardAction = 'close';
    this.x.mesh.position.set((PX / 2 - 30) * k, (PH / 2 - 30) * k, 0.002);
    this.group.add(this.board.mesh, this.x.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.board.mesh ? 25 : 26; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.board.mesh] : []; }

  /** `forward` is the view direction: the board stays flat to it, like the conversation box. */
  show(v: MathVisual, position: THREE.Vector3, forward: THREE.Vector3) {
    this.v = v; this.t = 0; this.lastDraw = -1;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawX();
    this.draw();
  }

  hide() { this.group.visible = false; this.v = null; }

  setHovered(obj: THREE.Object3D | null) {
    const h = obj === this.x.mesh;
    if (h !== this.hoverX) { this.hoverX = h; if (this.group.visible) this.drawX(); }
  }

  update(dt: number) {
    if (!this.group.visible || !this.v || this.t > REVEAL + 0.1) return;
    this.t += dt;
    if (this.t - this.lastDraw > 1 / 20) this.draw();
  }

  private drawX() {
    const hov = this.hoverX;
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, hov)) return;
      ctx.fillStyle = hov ? '#d0563a' : '#6b2f22';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(w - 32, h - 32); ctx.moveTo(w - 32, 32); ctx.lineTo(32, h - 32); ctx.stroke();
    });
  }

  private draw() {
    const v = this.v;
    if (!v) return;
    this.lastDraw = this.t;
    const p = Math.min(1, this.t / REVEAL); // 0..1 how much of the picture is shown
    this.board.draw((ctx, w, h) => {
      // chalkboard in a wooden frame
      const chalkboard = gui('chalkboard');
      if (chalkboard) ctx.drawImage(chalkboard, 0, 0, w, h);
      else {
        ctx.fillStyle = '#7a4f24'; roundRect(ctx, 0, 0, w, h, 36); ctx.fill();
        ctx.fillStyle = '#1f3b2e'; roundRect(ctx, 18, 18, w - 36, h - 36, 24); ctx.fill();
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.fillText('📐 Let’s see the math', 70, 92);
      ctx.fillStyle = '#e8f2ea';
      let cs = 28; do { ctx.font = `${cs}px system-ui, sans-serif`; cs -= 1; } while (ctx.measureText(v.caption).width > w - 190 && cs > 20);
      ctx.fillText(v.caption, 70, 132);
      // the picture, in the middle area
      const area = { x: 80, y: 150, w: w - 160, h: 250 };
      ctx.save();
      DRAW[v.kind](ctx, v as never, area, p);
      ctx.restore();
      // the equation appears once the picture is complete
      const eq = Math.max(0, Math.min(1, (p - 0.8) / 0.2));
      ctx.globalAlpha = eq;
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'center';
      let size = 56; do { ctx.font = `bold ${size}px system-ui, sans-serif`; size -= 2; } while (ctx.measureText(v.equation).width > w * 0.66 && size > 26);
      ctx.fillText(v.equation, w * 0.46, h - 86);
      ctx.globalAlpha = 1;
    });
  }
}

type Area = { x: number; y: number; w: number; h: number };
const chalk = '#e8f2ea', gold = '#ffd36b', mint = '#9df0b5';

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 30, color = chalk) {
  ctx.fillStyle = color; ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}
/** Small pictures drawn with shapes (emoji fonts are missing on some headsets and browsers). */
function emoji(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number) {
  const u = size / 100;
  ctx.save(); ctx.translate(x, y); ctx.scale(u, u); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (name === 'croc') {
    ctx.fillStyle = '#5f9a3c'; ctx.strokeStyle = '#2f5a1e'; ctx.lineWidth = 4;
    ctx.beginPath(); // body from tail (left) to snout (right)
    ctx.moveTo(-60, 6); ctx.quadraticCurveTo(-30, -14, 0, -12); ctx.lineTo(30, -10); ctx.lineTo(62, -4); ctx.lineTo(62, 4); ctx.lineTo(30, 8);
    ctx.quadraticCurveTo(0, 16, -30, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2f5a1e'; for (const lx of [-18, 18]) { ctx.fillRect(lx - 4, 10, 8, 14); }
    for (let i = -40; i < 20; i += 12) { ctx.beginPath(); ctx.moveTo(i, -12); ctx.lineTo(i + 5, -20); ctx.lineTo(i + 10, -11); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(34, -12, 4, 0, Math.PI * 2); ctx.fill();
  } else if (name === 'basket') {
    ctx.fillStyle = '#6b3a1e'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(i * 9, -14, 9, 7, 0, 0, Math.PI * 2); ctx.fill(); } // dates
    ctx.fillStyle = '#c99a52'; ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-40, -10); ctx.lineTo(40, -10); ctx.lineTo(30, 34); ctx.lineTo(-30, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); for (const yy of [4, 18]) { ctx.moveTo(-38 + (yy / 44) * 10, yy); ctx.lineTo(38 - (yy / 44) * 10, yy); } for (const xx of [-16, 0, 16]) { ctx.moveTo(xx, -10); ctx.lineTo(xx * 0.8, 34); } ctx.stroke();
  } else if (name === 'coin') {
    ctx.fillStyle = '#e8b43a'; ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
  } else if (name === 'bone') {
    ctx.fillStyle = '#f2ead8'; ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.rect(-30, -8, 60, 16); ctx.fill(); ctx.stroke();
    for (const [bx, by] of [[-32, -10], [-32, 10], [32, -10], [32, 10]]) { ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillRect(-28, -6, 56, 12);
  } else if (name === 'trilobite') {
    ctx.fillStyle = '#b08a5a'; ctx.strokeStyle = '#5e4426'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 4, 30, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -26, 30, 14, 0, Math.PI, 0); ctx.fill(); ctx.stroke(); // head shield
    ctx.beginPath(); ctx.moveTo(-10, -30); ctx.lineTo(-10, 38); ctx.moveTo(10, -30); ctx.lineTo(10, 38); ctx.stroke(); // three lobes
    for (let y = -12; y < 36; y += 9) { ctx.beginPath(); ctx.moveTo(-28, y); ctx.lineTo(28, y); ctx.stroke(); }
  } else if (name === 'boat') {
    ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-52, 6); ctx.quadraticCurveTo(0, 34, 52, 6); ctx.lineTo(40, 0); ctx.lineTo(-40, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -46); ctx.stroke(); // mast
    ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.moveTo(-28, -40); ctx.lineTo(28, -40); ctx.lineTo(24, -6); ctx.lineTo(-24, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (name === 'block') {
    ctx.fillStyle = '#e2c38a'; ctx.strokeStyle = '#8a6a36'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.rect(-34, -18, 60, 40); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9a46a'; ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-22, -30); ctx.lineTo(38, -30); ctx.lineTo(26, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b08a52'; ctx.beginPath(); ctx.moveTo(26, -18); ctx.lineTo(38, -30); ctx.lineTo(38, 10); ctx.lineTo(26, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (name === 'pyramid') {
    ctx.fillStyle = '#e0b56a'; ctx.strokeStyle = '#8a6026'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(42, 30); ctx.lineTo(-42, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b98a45'; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(42, 30); ctx.lineTo(8, 30); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/** 0..1 for item i of n, so items appear one after another while p goes 0..0.8 */
const step = (p: number, i: number, n: number) => Math.max(0, Math.min(1, (p / 0.8) * n - i));

const DRAW: { [K in MathVisual['kind']]: (ctx: CanvasRenderingContext2D, v: Extract<MathVisual, { kind: K }>, a: Area, p: number) => void } = {
  /** A long bar (the total) cut into equal parts: how many parts fit? */
  split(ctx, v, a, p) {
    const n = Math.round(v.total / v.part);
    const y = a.y + 62, bh = 78;
    // the total, with a bracket above
    ctx.strokeStyle = gold; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(a.x, y - 10); ctx.lineTo(a.x, y - 24); ctx.lineTo(a.x + a.w, y - 24); ctx.lineTo(a.x + a.w, y - 10); ctx.stroke();
    label(ctx, `${v.totalLabel}: ${v.total} ${v.unit}`, a.x + a.w / 2, y - 46, 32, gold);
    ctx.setLineDash([12, 10]); ctx.strokeStyle = 'rgba(232,242,234,0.5)'; ctx.lineWidth = 4;
    ctx.strokeRect(a.x, y, a.w, bh); ctx.setLineDash([]);
    const sw = a.w / n;
    for (let i = 0; i < n; i++) {
      const s = step(p, i, n);
      if (s <= 0) continue;
      ctx.globalAlpha = s;
      ctx.fillStyle = i % 2 ? '#3f7a5c' : '#4f8f6c';
      ctx.fillRect(a.x + i * sw + 3, y + 3, sw - 6, bh - 6);
      emoji(ctx, v.icon, a.x + i * sw + sw / 2, y + bh / 2, 100);
      label(ctx, `${i + 1}:  ${v.part} ${v.unit}`, a.x + i * sw + sw / 2, y + bh + 28, 30, mint);
      ctx.globalAlpha = 1;
    }
    if (step(p, n - 1, n) >= 1) label(ctx, v.result ?? `${n} ${v.partLabel} fit`, a.x + a.w / 2, y + bh + 76, 32, gold);
  },
  /** Equal groups: n groups with the same number of things in each. */
  groups(ctx, v, a, p) {
    const gw = a.w / v.groups;
    for (let g = 0; g < v.groups; g++) {
      const s = step(p, g, v.groups);
      if (s <= 0) continue;
      ctx.globalAlpha = s;
      const cx = a.x + g * gw + gw / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; roundRect(ctx, cx - gw / 2 + 12, a.y, gw - 24, 196, 22); ctx.fill();
      emoji(ctx, v.groupIcon, cx, a.y + 56, 110);
      const sp = Math.min(62, (gw - 50) / v.each);
      for (let i = 0; i < v.each; i++) emoji(ctx, v.itemIcon, cx + (i - (v.each - 1) / 2) * sp, a.y + 126, Math.min(70, sp * 1.1));
      label(ctx, `${v.each} ${v.unit}`, cx, a.y + 172, 30, gold);
      if (g < v.groups - 1) label(ctx, '+', a.x + (g + 1) * gw, a.y + 124, 48, mint);
      ctx.globalAlpha = 1;
    }
    if (step(p, v.groups - 1, v.groups) >= 1) label(ctx, `${v.groups} ${v.groupLabel} with ${v.each} each`, a.x + a.w / 2, a.y + 228, 30, mint);
  },
  /** Rock layers stacked downwards; each layer is the same amount of time. */
  layers(ctx, v, a, p) {
    const lh = 56, lw = a.w - 260, x0 = a.x + 40;
    const colors = ['#b98a55', '#a2733f', '#8a5f33', '#734d29'];
    label(ctx, '⬇ Ground', x0 + lw / 2, a.y + 8, 24);
    for (let i = 0; i < v.count; i++) {
      const s = step(p, i, v.count);
      if (s <= 0) continue;
      ctx.globalAlpha = s;
      const y = a.y + 24 + i * lh;
      ctx.fillStyle = colors[i % colors.length]; ctx.fillRect(x0, y, lw, lh - 4);
      label(ctx, `1 ${v.unit} = ${v.per}`, x0 + lw / 2, y + lh / 2 - 2, 30, '#fff8e1');
      label(ctx, `${i + 1} ${v.unit}`, x0 + lw + 70, y + lh / 2, 32, gold);
      ctx.globalAlpha = 1;
    }
    if (step(p, v.count - 1, v.count) >= 1) {
      emoji(ctx, v.icon, x0 + lw - 50, a.y + 24 + (v.count - 1) * lh + lh / 2, 70);
      label(ctx, `${v.total}`, x0 + lw / 2, a.y + 24 + v.count * lh + 26, 30, mint);
    }
  },
  /** Something that grows by the same amount each step (a bar chart). */
  steps(ctx, v, a, p) {
    const n = v.steps, bw = a.w / n, maxH = a.h - 110, base = a.y + a.h - 58;
    for (let i = 0; i < n; i++) {
      const s = step(p, i, n);
      if (s <= 0) continue;
      const val = v.each * (i + 1), bh = (maxH * val) / (v.each * n) * s;
      const x = a.x + i * bw + 30;
      ctx.fillStyle = '#4aa3d8'; ctx.fillRect(x, base - bh, bw - 60, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, base - bh, bw - 60, 6);
      if (s >= 1) {
        label(ctx, `${val} ${v.unit}`, x + (bw - 60) / 2, base - bh - 26, 30, gold);
        label(ctx, `+${v.each}`, x + (bw - 60) / 2, base - bh + 30, 26, '#fff8e1');
      }
      label(ctx, `${v.stepLabel} ${i + 1}`, x + (bw - 60) / 2, base + 26, 28);
    }
    ctx.strokeStyle = chalk; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x + 10, base); ctx.lineTo(a.x + a.w - 10, base); ctx.stroke();
  },
  /** Rows of equal groups (an array): rows × columns. */
  grid(ctx, v, a, p) {
    const lw = 130, cell = Math.min((a.w - lw - 120) / v.cols, (a.h - 40) / v.rows);
    const x0 = a.x + lw, y0 = a.y + 6;
    for (let r = 0; r < v.rows; r++) {
      const s = step(p, r, v.rows);
      if (s <= 0) continue;
      ctx.globalAlpha = s;
      const y = y0 + r * cell;
      label(ctx, `${v.rowLabel} ${r + 1}`, a.x + lw / 2, y + cell / 2, 26);
      for (let c = 0; c < v.cols; c++) {
        ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect(x0 + c * cell + 2, y + 2, cell - 4, cell - 4);
        emoji(ctx, v.icon, x0 + c * cell + cell / 2, y + cell / 2, cell * 0.95);
      }
      label(ctx, `${v.cols}`, x0 + v.cols * cell + 50, y + cell / 2, 32, gold);
      ctx.globalAlpha = 1;
    }
    if (step(p, v.rows - 1, v.rows) >= 1) label(ctx, `${v.rows} rows of ${v.cols}`, x0 + (v.cols * cell) / 2, y0 + v.rows * cell + 20, 28, mint);
  },
  /** Egyptian numerals: an arch (heel bone) is 10, a stroke is 1. */
  tally(ctx, v, a, p) {
    const signs = [...Array(v.tens).fill(10), ...Array(v.ones).fill(1)] as number[];
    const n = signs.length, gap = 26;
    const widths = signs.map((x) => (x === 10 ? 110 : 40));
    let x = a.x + (a.w - (widths.reduce((s2, w2) => s2 + w2, 0) + gap * (n - 1))) / 2;
    const base = a.y + 150;
    signs.forEach((val, i) => {
      const s = step(p, i, n);
      const w2 = widths[i];
      if (s > 0) {
        ctx.globalAlpha = s;
        ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath();
        if (val === 10) { ctx.moveTo(x + 10, base); ctx.lineTo(x + 10, base - 70); ctx.arc(x + w2 / 2, base - 70, w2 / 2 - 10, Math.PI, 0); ctx.lineTo(x + w2 - 10, base); }
        else { ctx.moveTo(x + w2 / 2, base); ctx.lineTo(x + w2 / 2, base - 120); }
        ctx.stroke();
        label(ctx, `${val}`, x + w2 / 2, base + 40, 36, val === 10 ? gold : mint);
        if (i < n - 1) label(ctx, '+', x + w2 + gap / 2, base + 40, 30, chalk);
        ctx.globalAlpha = 1;
      }
      x += w2 + gap;
    });
    if (step(p, n - 1, n) >= 1) label(ctx, `${v.tens} tens and ${v.ones} ones`, a.x + a.w / 2, base + 88, 28, chalk);
  },
  /** A square: walk all four equal sides to get the perimeter. */
  square(ctx, v, a, p) {
    const s = 160, x = a.x + a.w / 2 - s / 2, y = a.y + 36;
    ctx.fillStyle = 'rgba(214,170,90,0.25)'; ctx.fillRect(x, y, s, s);
    emoji(ctx, v.icon, x + s / 2, y + s / 2, 120);
    const pts = [[x, y + s], [x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    const pos = [[x - 110, y + s / 2], [x + s / 2, y - 24], [x + s + 110, y + s / 2], [x + s / 2, y + s + 28]];
    ctx.strokeStyle = 'rgba(232,242,234,0.35)'; ctx.lineWidth = 4; ctx.strokeRect(x, y, s, s);
    for (let i = 0; i < 4; i++) {
      const t = step(p, i, 4);
      if (t <= 0) continue;
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      ctx.strokeStyle = gold; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); ctx.stroke();
      if (t >= 1) label(ctx, `${i + 1}) ${v.side} ${v.unit}`, pos[i][0], pos[i][1], 28, i % 2 ? gold : chalk);
    }
  },
};
