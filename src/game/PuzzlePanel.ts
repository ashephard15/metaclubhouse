import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import type { SymbolId } from '../data/mystery';

const PX = 1280, PH = 1080, M = 1.3;
const k = M / PX;

export interface PuzzleView {
  title: string;
  subject: string;
  /** Close-up: part of the room picture. */
  image?: { img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number };
  text: string;
  /** Feedback line under the text. */
  note?: { text: string; good: boolean };
  /** Answer buttons, or symbol buttons for the cartouche. */
  options?: string[];
  symbols?: SymbolId[];
  /** The cartouche: symbols placed so far (shown on the sarcophagus step). */
  cartouche?: SymbolId[];
  /** Symbols collected so far (always shown at the bottom). */
  collected: SymbolId[];
}

/** Draws the three name signs (simple versions of the real hieroglyphs). */
export function drawSymbol(ctx: CanvasRenderingContext2D, id: SymbolId, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (id === 'ra') {
    // sun disk
    ctx.fillStyle = '#e94b2a'; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f7c95c'; ctx.lineWidth = s * 0.07; ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'mes') {
    // three fox skins tied together
    ctx.strokeStyle = '#3a6fd8'; ctx.lineWidth = s * 0.09;
    for (const x of [-0.22, 0, 0.22]) {
      ctx.beginPath(); ctx.moveTo(0, -s * 0.38); ctx.quadraticCurveTo(x * s * 0.6, -s * 0.05, x * s * 1.3, s * 0.42); ctx.stroke();
    }
    ctx.fillStyle = '#3a6fd8'; ctx.beginPath(); ctx.arc(0, -s * 0.38, s * 0.1, 0, Math.PI * 2); ctx.fill();
  } else {
    // folded cloth
    ctx.strokeStyle = '#2f9e6e'; ctx.lineWidth = s * 0.11;
    ctx.beginPath(); ctx.moveTo(-s * 0.05, s * 0.42); ctx.lineTo(-s * 0.05, -s * 0.3); ctx.quadraticCurveTo(-s * 0.05, -s * 0.45, s * 0.12, -s * 0.38);
    ctx.lineTo(s * 0.22, -s * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.05, s * 0.1); ctx.lineTo(s * 0.2, s * 0.1); ctx.stroke();
  }
  ctx.restore();
}

/** Close-up view for a clue: picture of that part of the room, the puzzle, and answer buttons. */
export class PuzzlePanel {
  group = new THREE.Group();
  private bg = new CanvasPlane(PX, PH, M);
  private buttons: CanvasPlane[] = [];
  private close = new CanvasPlane(120, 120, 120 * k);
  private view: PuzzleView | null = null;
  private hovered: THREE.Object3D | null = null;

  constructor() {
    this.group.add(this.bg.mesh);
    this.bg.mesh.userData.puzzleAction = { type: 'none' };
    for (let i = 0; i < 3; i++) {
      const b = new CanvasPlane(PX - 120, 78, (PX - 120) * k);
      b.mesh.userData.puzzleAction = { type: 'option', index: i };
      this.buttons.push(b);
      this.group.add(b.mesh);
    }
    this.close.mesh.position.set((PX / 2 - 76) * k, (PH / 2 - 76) * k, 0.004);
    this.close.mesh.userData.puzzleAction = { type: 'close' };
    this.group.add(this.close.mesh);
    this.group.visible = false;
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.bg.mesh ? 24 : 25; }
    });
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] {
    if (!this.group.visible) return [];
    return [this.close.mesh, ...this.buttons.filter((b) => b.mesh.visible).map((b) => b.mesh), this.bg.mesh];
  }

  open(view: PuzzleView, head: THREE.Vector3, forward: THREE.Vector3) {
    const f = forward.clone().setY(0).normalize();
    this.group.position.copy(head).addScaledVector(f, 1.25);
    this.group.position.y = head.y - 0.12;
    this.group.lookAt(head.x, this.group.position.y, head.z);
    this.group.visible = true;
    this.set(view);
  }

  set(view: PuzzleView) { this.view = view; this.redraw(); }
  hide() { this.group.visible = false; }
  action(obj: THREE.Object3D) { return obj.userData.puzzleAction as { type: 'option'; index: number } | { type: 'close' } | { type: 'none' } | undefined; }

  setHovered(obj: THREE.Object3D | null) {
    if (obj === this.hovered) return;
    this.hovered = obj;
    if (this.group.visible) this.drawButtons();
  }

  private redraw() {
    const v = this.view;
    if (!v) return;
    let textBottom = 0;
    this.bg.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(36,24,12,0.99)'; roundRect(ctx, 0, 0, w, h, 48); ctx.fill();
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 8; roundRect(ctx, 6, 6, w - 12, h - 12, 44); ctx.stroke();
      ctx.fillStyle = '#d4a64a'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.fillText(`CLOSE-UP · ${v.subject.toUpperCase()}`, 56, 66);
      ctx.fillStyle = '#fff8e1'; ctx.font = 'bold 52px system-ui, sans-serif'; ctx.fillText(v.title, 56, 124);
      let y = 150;
      // close-up picture, aspect kept
      if (v.image) {
        const { img, sx, sy, sw, sh } = v.image;
        const maxW = w - 112, maxH = v.cartouche ? 250 : 330;
        const s = Math.min(maxW / sw, maxH / sh);
        const dw = sw * s, dh = sh * s, dx = (w - dw) / 2;
        ctx.save(); roundRect(ctx, dx, y, dw, dh, 24); ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, dx, y, dw, dh);
        ctx.restore();
        ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 4; roundRect(ctx, dx, y, dw, dh, 24); ctx.stroke();
        y += dh + 24;
      }
      // cartouche with the signs placed so far
      if (v.cartouche) {
        const cw = 560, ch = 150, cx = (w - cw) / 2;
        ctx.fillStyle = '#f3dcaa'; roundRect(ctx, cx, y, cw, ch, ch / 2); ctx.fill();
        ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 10; roundRect(ctx, cx, y, cw, ch, ch / 2); ctx.stroke();
        ctx.fillStyle = '#7a4a22'; ctx.fillRect(cx + cw + 4, y + 10, 14, ch - 20);
        for (let i = 0; i < 3; i++) {
          const sx = cx + 120 + i * 160, sy = y + ch / 2;
          if (v.cartouche[i]) drawSymbol(ctx, v.cartouche[i], sx, sy, 110);
          else { ctx.strokeStyle = 'rgba(122,74,34,0.4)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 4; ctx.strokeRect(sx - 50, sy - 50, 100, 100); ctx.setLineDash([]); }
        }
        y += ch + 24;
      }
      ctx.fillStyle = '#fff8e1';
      let size = 36, lines: string[];
      do { ctx.font = `${size}px system-ui, sans-serif`; lines = wrapText(ctx, v.text, w - 112); size -= 2; } while (y + lines.length * (size + 12) > h - 330 && size > 22);
      for (const l of lines) { y += size + 10; ctx.fillText(l, 56, y); }
      if (v.note) {
        y += 14;
        ctx.fillStyle = v.note.good ? '#9df0b5' : '#ffb4a0';
        ctx.font = `bold ${size}px system-ui, sans-serif`;
        for (const l of wrapText(ctx, v.note.text, w - 112)) { y += size + 10; ctx.fillText(l, 56, y); }
      }
      textBottom = y;
      // collected signs
      ctx.fillStyle = '#d4a64a'; ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('NAME SIGNS FOUND', 56, h - 44);
      ['ra', 'mes', 'su'].forEach((id, i) => {
        const has = v.collected.includes(id as SymbolId);
        const x = 380 + i * 90;
        ctx.fillStyle = has ? '#f3dcaa' : 'rgba(255,255,255,0.08)'; roundRect(ctx, x - 36, h - 92, 72, 72, 16); ctx.fill();
        if (has) drawSymbol(ctx, id as SymbolId, x, h - 56, 60);
      });
    });
    // buttons sit under the text
    const n = (v.symbols ?? v.options ?? []).length;
    this.buttons.forEach((b, i) => {
      b.mesh.visible = i < n;
      b.mesh.position.set(0, (PH / 2 - (textBottom + 40 + i * 90 + 39)) * k, 0.004);
    });
    this.drawButtons();
  }

  private drawButtons() {
    const v = this.view;
    if (!v) return;
    this.buttons.forEach((b, i) => {
      if (!b.mesh.visible) return;
      const hov = this.hovered === b.mesh;
      const sym = v.symbols?.[i];
      const label = sym ? '' : v.options?.[i] ?? '';
      b.draw((ctx, w, h) => {
        ctx.fillStyle = hov ? '#f7c95c' : 'rgba(120,78,34,0.95)'; roundRect(ctx, 0, 0, w, h, 26); ctx.fill();
        ctx.fillStyle = hov ? '#3a1a00' : '#fff8e1'; ctx.textBaseline = 'middle';
        if (sym) {
          drawSymbol(ctx, sym, 60, h / 2, 64);
          ctx.font = 'bold 34px system-ui, sans-serif';
          ctx.fillText({ ra: 'Ra · the sun god', mes: 'mes · "born of"', su: 'su · "him"' }[sym], 120, h / 2 + 2);
        } else {
          ctx.font = 'bold 32px system-ui, sans-serif';
          ctx.fillText(`${'ABC'[i]}.  ${label}`, 28, h / 2 + 2, w - 56);
        }
      });
    });
    const hc = this.hovered === this.close.mesh;
    this.close.draw((ctx, w, h) => {
      ctx.fillStyle = hc ? '#d0563a' : '#6b2f22';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(38, 38); ctx.lineTo(w - 38, h - 38); ctx.moveTo(w - 38, 38); ctx.lineTo(38, h - 38); ctx.stroke();
    });
  }
}
