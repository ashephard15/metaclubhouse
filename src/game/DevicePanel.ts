import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';

export interface DeviceRow { icon?: string; label: string; sub?: string; done?: boolean }
export interface DeviceContent {
  title: string;
  tabs?: string[];
  activeTab?: number;
  rows?: DeviceRow[];
  /** Detail screen (a call, or one Look Up entry). Shows a Back button. */
  detail?: { icon?: string; title: string; body: string };
  /** A phone call: who you're talking to, what was just said, and your replies (in rows 3-5). */
  call?: { photo?: string; icon: string; name: string; role: string; line: string; you?: string };
  /** Label for the bottom button (Back, or Hang up on a call). */
  backLabel?: string;
  footer?: string;
  /** A painted screen (assets path) drawn over the whole phone; rows become its painted cards (ART_ROWS). */
  art?: string;
  /** With art: the small "who am I" label under the phone icon (the last row). */
  me?: string;
}

/** On the painted Contacts screen (930×1650 art drawn at 620×1100): the 4 contact cards, then the phone icon (Me). */
const ART_K = 620 / 941;
const ART_ROWS: [number, number, number, number][] = [
  ...[527, 787, 1047, 1307].map((cy) => [40, cy - 112, 895, cy + 112] as [number, number, number, number]),
  [36, 44, 176, 230],
];
const ART_CLOSE: [number, number] = [851, 96];
export type DeviceAction = { type: 'tab'; index: number } | { type: 'row'; index: number } | { type: 'back' } | { type: 'close' } | { type: 'none' };

const ROWS = 6;

/**
 * Explorer's phone and tablet, in the spirit of the phone in the Nancy Drew adventure games:
 * the phone holds contacts you can call for hints; the tablet holds your task list and a Look Up library.
 */
export class DevicePanel {
  group = new THREE.Group();
  kind: 'phone' | 'tablet' = 'phone';
  private frame: CanvasPlane;
  private tabs: CanvasPlane[] = [];
  private rows: CanvasPlane[] = [];
  private back: CanvasPlane;
  private close: CanvasPlane;
  private content: DeviceContent = { title: '' };
  private photos = new Map<string, HTMLImageElement>();
  private rowHome: THREE.Vector3[] = [];
  private closeHome = new THREE.Vector3();
  private rowSize = { w: 1, h: 1 };
  private hovered: THREE.Object3D | null = null;
  private W: number;
  private H: number;
  private M: number;

  constructor(kind: 'phone' | 'tablet') {
    this.kind = kind;
    this.W = kind === 'phone' ? 620 : 1180;
    this.H = kind === 'phone' ? 1100 : 860;
    this.M = kind === 'phone' ? 0.56 : 1.06;
    const k = this.M / this.W;
    const at = (x: number, y: number, p: CanvasPlane) => { p.mesh.position.set((x - this.W / 2) * k, (this.H / 2 - y) * k, 0.004); this.group.add(p.mesh); };
    this.frame = new CanvasPlane(this.W, this.H, this.M);
    this.frame.mesh.userData.deviceAction = { type: 'none' };
    this.group.add(this.frame.mesh);
    const left = kind === 'phone' ? 50 : 70, inner = this.W - left * 2;
    for (let i = 0; i < 3; i++) {
      const tw = inner / 3;
      const t = new CanvasPlane(Math.round(tw - 10), 70, (tw - 10) * k);
      t.mesh.userData.deviceAction = { type: 'tab', index: i };
      at(left + tw * i + tw / 2, 200, t);
      this.tabs.push(t);
    }
    const rowH = kind === 'phone' ? 120 : 82;
    for (let i = 0; i < ROWS; i++) {
      const r = new CanvasPlane(Math.round(inner), rowH - 10, inner * k);
      r.mesh.userData.deviceAction = { type: 'row', index: i };
      at(this.W / 2, 255 + i * rowH + rowH / 2, r);
      this.rows.push(r);
    }
    this.back = new CanvasPlane(200, 70, 200 * k);
    this.back.mesh.userData.deviceAction = { type: 'back' };
    at(left + 100, this.H - 95, this.back);
    this.close = new CanvasPlane(110, 110, 110 * k);
    this.close.mesh.userData.deviceAction = { type: 'close' };
    at(this.W - left - 30, 95, this.close);
    this.rowHome = this.rows.map((r) => r.mesh.position.clone());
    this.rowSize = { w: inner, h: rowH - 10 };
    this.closeHome = this.close.mesh.position.clone();
    this.group.visible = false;
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.frame.mesh ? 22 : 23; }
    });
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] {
    if (!this.group.visible) return [];
    const planes = [this.close, this.back, ...this.tabs, ...this.rows].map((p) => p.mesh).filter((m) => m.visible);
    return [...planes, this.frame.mesh];
  }

  open(content: DeviceContent, head: THREE.Vector3, forward: THREE.Vector3) {
    const f = forward.clone().setY(0).normalize();
    this.group.position.copy(head).addScaledVector(f, this.kind === 'phone' ? 0.85 : 1.1);
    this.group.position.y = head.y - 0.08;
    this.group.lookAt(head.x, this.group.position.y, head.z);
    this.group.visible = true;
    this.set(content);
  }

  set(content: DeviceContent) { this.content = content; this.redraw(); }
  hide() { this.group.visible = false; }

  action(obj: THREE.Object3D): DeviceAction | null {
    return (obj.userData.deviceAction as DeviceAction) ?? null;
  }

  setHovered(obj: THREE.Object3D | null) {
    if (obj === this.hovered) return;
    this.hovered = obj;
    if (this.group.visible) this.redraw();
  }

  /** Rows and the close button sit on the painted cards when the art is shown, else back in the list. */
  private layoutArt(on: boolean) {
    const k = this.M / this.W;
    this.rows.forEach((r, i) => {
      const b = ART_ROWS[i];
      if (on && b) {
        const x0 = b[0] * ART_K, y0 = b[1] * ART_K, x1 = b[2] * ART_K, y1 = b[3] * ART_K;
        r.mesh.position.set(((x0 + x1) / 2 - this.W / 2) * k, (this.H / 2 - (y0 + y1) / 2) * k, 0.004);
        r.mesh.scale.set((x1 - x0) / this.rowSize.w, (y1 - y0) / this.rowSize.h, 1);
      } else { r.mesh.position.copy(this.rowHome[i]); r.mesh.scale.set(1, 1, 1); }
    });
    if (on) this.close.mesh.position.set((ART_CLOSE[0] * ART_K - this.W / 2) * k, (this.H / 2 - ART_CLOSE[1] * ART_K) * k, 0.004);
    else this.close.mesh.position.copy(this.closeHome);
  }

  private redrawArt(art: HTMLImageElement, c: DeviceContent) {
    this.frame.draw((ctx, w, h) => {
      ctx.save(); roundRect(ctx, 0, 0, w, h, 60); ctx.clip();
      ctx.drawImage(art, 0, 0, w, h);
      ctx.restore();
      // a little name tag under the phone icon: tap it to change who you are
      if (c.me) {
        const x = 106 * ART_K, y = 205 * ART_K;
        ctx.font = 'bold 22px system-ui, sans-serif';
        const tw = ctx.measureText(c.me).width + 28;
        ctx.fillStyle = 'rgba(60,20,70,0.85)'; roundRect(ctx, x - tw / 2, y - 17, tw, 34, 17); ctx.fill();
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fff3c4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.me, x, y + 1);
      }
    });
    this.tabs.forEach((t) => { t.mesh.visible = false; });
    this.back.mesh.visible = false;
    // the cards are painted: the hit areas only glow when pointed at
    this.rows.forEach((r, i) => {
      r.mesh.visible = !!c.rows?.[i] && i < ART_ROWS.length; // 4 contact cards, then Me
      const hov = this.hovered === r.mesh;
      r.draw((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        if (!hov) return;
        ctx.strokeStyle = 'rgba(255,226,120,0.95)'; ctx.lineWidth = 8; roundRect(ctx, 6, 6, w - 12, h - 12, 40); ctx.stroke();
        ctx.fillStyle = 'rgba(255,230,150,0.16)'; ctx.fill();
      });
    });
    const hc = this.hovered === this.close.mesh;
    this.close.draw((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      if (hc) { ctx.strokeStyle = 'rgba(255,226,120,0.95)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); ctx.stroke(); }
    });
  }

  private photo(name: string): HTMLImageElement | null {
    let im = this.photos.get(name);
    if (!im) { im = new Image(); im.onload = () => this.group.visible && this.redraw(); im.onerror = () => { /* no picture yet: the emoji shows */ }; im.src = `${import.meta.env.BASE_URL}assets/${name}`; this.photos.set(name, im); }
    return im.complete && im.naturalWidth ? im : null;
  }

  private redraw() {
    const c = this.content;
    const phone = this.kind === 'phone';
    const art = c.art && !c.detail && !c.call ? this.photo(c.art) : null;
    this.layoutArt(!!art);
    if (art) { this.redrawArt(art, c); return; }
    this.frame.draw((ctx, w, h) => {
      // device body
      ctx.fillStyle = phone ? '#2b2350' : '#3a2a1a';
      roundRect(ctx, 0, 0, w, h, phone ? 70 : 50); ctx.fill();
      ctx.strokeStyle = phone ? '#8f7dff' : '#d4a64a'; ctx.lineWidth = 8;
      roundRect(ctx, 6, 6, w - 12, h - 12, phone ? 64 : 44); ctx.stroke();
      // screen
      const sx = phone ? 30 : 40, sy = phone ? 40 : 40;
      const grad = ctx.createLinearGradient(0, sy, 0, h - sy);
      grad.addColorStop(0, phone ? '#1d2b5c' : '#163a4a'); grad.addColorStop(1, phone ? '#3b1f5c' : '#1d2a3a');
      ctx.fillStyle = grad; roundRect(ctx, sx, sy, w - sx * 2, h - sy * 2, 40); ctx.fill();
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'left';
      ctx.font = `bold ${phone ? 50 : 56}px system-ui, sans-serif`;
      ctx.fillText(c.title, phone ? 60 : 80, 120);
      if (c.detail) {
        const d = c.detail;
        const left = phone ? 60 : 90;
        let y = 250;
        if (d.icon) { ctx.font = `${phone ? 120 : 110}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(d.icon, w / 2, y + 40); ctx.textAlign = 'left'; y += 130; }
        ctx.fillStyle = '#ffd36b'; ctx.font = `bold ${phone ? 40 : 44}px system-ui, sans-serif`;
        wrapText(ctx, d.title, w - left * 2).forEach((l) => { ctx.fillText(l, left, y); y += 50; });
        y += 10;
        ctx.fillStyle = '#eef3ff';
        let size = phone ? 34 : 34;
        let lines: string[];
        const maxY = h - 150;
        do { ctx.font = `${size}px system-ui, sans-serif`; lines = wrapText(ctx, d.body, w - left * 2); size -= 2; } while (y + lines.length * (size + 12) > maxY && size > 20);
        lines.forEach((l) => { ctx.fillText(l, left, y); y += size + 12; });
      }
      if (c.call) {
        const k = c.call;
        // portrait in a circle (or the emoji until the picture loads)
        const cx = w / 2, cy = 225, R = 95;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#4a3a8a'; ctx.fill(); ctx.clip();
        const im = k.photo ? this.photo(k.photo) : null;
        if (im) { const s = (R * 2) / Math.min(im.width, im.height); ctx.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s); }
        else { ctx.font = '120px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k.icon, cx, cy + 8); }
        ctx.restore();
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 40px system-ui, sans-serif'; ctx.fillText(k.name, cx, 370);
        ctx.fillStyle = 'rgba(238,243,255,0.75)'; ctx.font = '26px system-ui, sans-serif'; ctx.fillText(`${k.role} · on the phone`, cx, 404);
        ctx.textAlign = 'left';
        let y = 450; const left = 56, maxY = 600;
        if (k.you) { ctx.fillStyle = '#9fd3ff'; ctx.font = 'italic 24px system-ui, sans-serif'; wrapText(ctx, `You: ${k.you}`, w - left * 2).slice(0, 2).forEach((l) => { ctx.fillText(l, left, y); y += 30; }); y += 6; }
        ctx.fillStyle = '#eef3ff';
        let size = 32, lines: string[];
        do { ctx.font = `${size}px system-ui, sans-serif`; lines = wrapText(ctx, k.line, w - left * 2); size -= 2; } while (y + lines.length * (size + 9) > maxY && size > 18);
        lines.forEach((l) => { ctx.fillText(l, left, y + size); y += size + 9; });
      }
      if (c.footer && !c.detail && !c.call) {
        ctx.fillStyle = 'rgba(255,248,225,0.7)'; ctx.font = '28px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(c.footer, w / 2, h - 75);
      }
    });
    // tabs
    this.tabs.forEach((t, i) => {
      const label = c.tabs?.[i];
      t.mesh.visible = !!label && !c.detail && !c.call;
      if (!t.mesh.visible) return;
      const on = c.activeTab === i, hov = this.hovered === t.mesh;
      t.draw((ctx, w, h) => {
        ctx.fillStyle = on ? '#ffb02e' : hov ? '#5b4a9a' : 'rgba(255,255,255,0.12)';
        roundRect(ctx, 0, 0, w, h, 30); ctx.fill();
        ctx.fillStyle = on ? '#3a1a00' : '#fff8e1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 32px system-ui, sans-serif'; ctx.fillText(label!, w / 2, h / 2 + 2);
      });
    });
    // rows
    this.rows.forEach((r, i) => {
      const row = c.rows?.[i];
      r.mesh.visible = !!row && !c.detail;
      if (!r.mesh.visible) return;
      const hov = this.hovered === r.mesh;
      r.draw((ctx, w, h) => {
        ctx.fillStyle = hov ? 'rgba(255,211,107,0.35)' : 'rgba(255,255,255,0.10)';
        roundRect(ctx, 0, 0, w, h, 22); ctx.fill();
        ctx.textBaseline = 'middle';
        let x = 24;
        if (row!.icon) { ctx.font = `${Math.round(h * 0.6)}px system-ui, sans-serif`; ctx.fillText(row!.icon, x, h / 2 + 2); x += h * 0.85; }
        ctx.fillStyle = row!.done ? '#9df0b5' : '#fff8e1';
        if (row!.sub) {
          ctx.font = `bold ${Math.round(h * 0.33)}px system-ui, sans-serif`; ctx.fillText(row!.label, x, h * 0.34, w - x - 20);
          ctx.fillStyle = 'rgba(238,243,255,0.75)'; ctx.font = `${Math.round(h * 0.26)}px system-ui, sans-serif`; ctx.fillText(row!.sub, x, h * 0.72, w - x - 20);
        } else {
          ctx.font = `bold ${Math.round(h * 0.36)}px system-ui, sans-serif`; ctx.fillText(row!.label, x, h / 2 + 2, w - x - 20);
        }
      });
    });
    this.back.mesh.visible = !!c.detail || !!c.call;
    if (c.detail || c.call) this.back.draw((ctx, w, h) => {
      ctx.fillStyle = this.hovered === this.back.mesh ? '#ffd36b' : '#ffb02e'; roundRect(ctx, 0, 0, w, h, 34); ctx.fill();
      ctx.fillStyle = '#3a1a00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${c.backLabel ? 30 : 36}px system-ui, sans-serif`; ctx.fillText(c.backLabel ?? '◀ Back', w / 2, h / 2 + 2);
    });
    const hc = this.hovered === this.close.mesh;
    this.close.draw((ctx, w, h) => {
      ctx.fillStyle = hc ? '#b4492f' : '#6b2f22';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(36, 36); ctx.lineTo(w - 36, h - 36); ctx.moveTo(w - 36, 36); ctx.lineTo(36, h - 36); ctx.stroke();
    });
  }
}
