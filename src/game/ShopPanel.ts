import * as THREE from 'three';
import { drawCloseButton } from './guiArt';
import { CanvasPlane, roundRect } from './canvasText';
import { drawDeben } from './EnergyPickup';
import type { ShopItem } from '../data/shop';

const PX = 1280, ROW = 150, HEAD = 170, FOOT = 90, M = 1.15;
const k = M / PX;

/** Small pictures of the goods, drawn with shapes so they look the same on every device. */
export function drawGoods(ctx: CanvasRenderingContext2D, icon: ShopItem['icon'], x: number, y: number, s: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const out = (c: string) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); };
  if (icon === 'bread') {
    ctx.fillStyle = '#d99a4e'; ctx.beginPath(); ctx.ellipse(0, 6, 44, 28, 0, 0, Math.PI * 2); ctx.fill(); out('#7a4a1a');
    ctx.strokeStyle = '#f4d29a'; ctx.lineWidth = 5; for (const dx of [-18, 0, 18]) { ctx.beginPath(); ctx.moveTo(dx - 6, -8); ctx.lineTo(dx + 6, 14); ctx.stroke(); }
  } else if (icon === 'dates' || icon === 'figs') {
    ctx.fillStyle = '#c99a52'; ctx.beginPath(); ctx.ellipse(0, 14, 46, 22, 0, 0, Math.PI); ctx.fill(); out('#7a5226');
    ctx.fillStyle = icon === 'dates' ? '#6b3a1e' : '#7d3f6e';
    const pts = [[-26, 4], [-8, 0], [10, 2], [28, 6], [-16, -12], [4, -14], [20, -8]];
    for (const [px, py] of pts) { ctx.beginPath(); icon === 'dates' ? ctx.ellipse(px, py, 11, 8, 0.3, 0, Math.PI * 2) : ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fill(); }
  } else if (icon === 'honey') {
    ctx.fillStyle = '#e8a52a'; ctx.beginPath(); ctx.moveTo(-30, -26); ctx.quadraticCurveTo(-44, 10, -26, 40); ctx.lineTo(26, 40); ctx.quadraticCurveTo(44, 10, 30, -26); ctx.closePath(); ctx.fill(); out('#8a5a12');
    ctx.fillStyle = '#c98a52'; ctx.fillRect(-26, -40, 52, 16); ctx.strokeRect(-26, -40, 52, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-14, 4, 6, 18, 0, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'necklace') {
    ctx.strokeStyle = '#d9b45a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -10, 36, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = (0.15 + (0.7 * i) / 8) * Math.PI;
      ctx.fillStyle = i % 2 ? '#2fb7c9' : '#1f7fa8'; ctx.beginPath(); ctx.arc(Math.cos(a) * 36, -10 + Math.sin(a) * 36, i === 4 ? 12 : 8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (icon === 'fish') {
    ctx.fillStyle = '#9fb3b8'; ctx.beginPath(); ctx.ellipse(-4, 0, 38, 18, 0, 0, Math.PI * 2); ctx.fill(); out('#4f5f63');
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(50, -16); ctx.lineTo(50, 16); ctx.closePath(); ctx.fill(); out('#4f5f63');
    ctx.strokeStyle = '#6b3a1e'; ctx.lineWidth = 4; for (const dx of [-20, -6, 8]) { ctx.beginPath(); ctx.moveTo(dx, -14); ctx.lineTo(dx + 8, 14); ctx.stroke(); }
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-28, -4, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

type Row = { item: ShopItem; plane: CanvasPlane; hover: boolean };

/** A merchant's goods with prices; buy with the deben you earned. */
export class ShopPanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, 10, M);
  private x = new CanvasPlane(100, 100, 100 * k);
  private rows: Row[] = [];
  private title = '';
  private deben = 0;
  private msg = '';
  private msgGood = true;
  private hoverX = false;
  private owned: Record<string, number> = {};

  constructor() { this.group.visible = false; }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, ...this.rows.map((r) => r.plane.mesh), this.top.mesh] : []; }

  open(title: string, items: ShopItem[], deben: number, owned: Record<string, number>, position: THREE.Vector3, forward: THREE.Vector3) {
    for (const r of this.rows) { this.group.remove(r.plane.mesh); r.plane.dispose(); }
    this.group.remove(this.top.mesh, this.x.mesh); this.top.dispose();
    const PH = HEAD + items.length * ROW + FOOT;
    this.top = new CanvasPlane(PX, PH, M);
    this.top.mesh.userData.shopAction = 'none';
    this.x.mesh.userData.shopAction = 'close';
    this.x.mesh.position.set((PX / 2 - 64) * k, (PH / 2 - 64) * k, 0.003);
    this.group.add(this.top.mesh, this.x.mesh);
    this.rows = items.map((item, i) => {
      const plane = new CanvasPlane(PX - 80, ROW - 16, (PX - 80) * k);
      plane.mesh.userData.shopAction = item.id;
      plane.mesh.position.set(0, (PH / 2 - HEAD - i * ROW - ROW / 2) * k, 0.002);
      this.group.add(plane.mesh);
      return { item, plane, hover: false };
    });
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.title = title; this.deben = deben; this.owned = owned;
    this.msg = 'Pick something to buy.'; this.msgGood = true;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawTop(); this.drawX(); for (const r of this.rows) this.drawRow(r);
  }

  hide() { this.group.visible = false; }

  /** After a purchase (or a refusal): new balance and a message. */
  update(deben: number, owned: Record<string, number>, msg: string, good: boolean) {
    this.deben = deben; this.owned = owned; this.msg = msg; this.msgGood = good;
    this.drawTop(); for (const r of this.rows) this.drawRow(r);
  }

  setHovered(obj: THREE.Object3D | null) {
    for (const r of this.rows) { const h = obj === r.plane.mesh; if (h !== r.hover) { r.hover = h; this.drawRow(r); } }
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
  }

  /** 'close', an item to buy, or null. */
  action(obj: THREE.Object3D): 'close' | ShopItem | null {
    const a = obj.userData.shopAction as string;
    if (a === 'close') return 'close';
    return this.rows.find((r) => r.item.id === a)?.item ?? null;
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

  private drawTop() {
    const { title, deben, msg, msgGood } = this;
    this.top.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(30,19,10,0.96)'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
      ctx.strokeStyle = '#d9a64a'; ctx.lineWidth = 6; roundRect(ctx, 3, 3, w - 6, h - 6, 38); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 46px system-ui, sans-serif'; ctx.fillText(`🛍 ${title}`, 48, 78);
      drawDeben(ctx, 70, 128, 24);
      ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 36px system-ui, sans-serif'; ctx.fillText(`You have ${deben} deben`, 108, 141);
      ctx.fillStyle = msgGood ? '#9df0b5' : '#ffb38a'; ctx.font = '32px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(msg, w / 2, h - 36);
    });
  }

  private drawRow(r: Row) {
    const { item, hover } = r;
    const afford = this.deben >= item.price;
    const have = this.owned[item.id] ?? 0;
    r.plane.draw((ctx, w, h) => {
      ctx.fillStyle = hover ? 'rgba(201,151,60,0.55)' : 'rgba(122,82,40,0.45)'; roundRect(ctx, 0, 0, w, h, 28); ctx.fill();
      ctx.strokeStyle = hover ? '#fff3c4' : 'rgba(224,184,96,0.6)'; ctx.lineWidth = 3; roundRect(ctx, 2, 2, w - 4, h - 4, 26); ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,225,0.12)'; ctx.beginPath(); ctx.arc(80, h / 2, 54, 0, Math.PI * 2); ctx.fill();
      drawGoods(ctx, item.icon, 80, h / 2, 100);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff8e1'; ctx.font = 'bold 38px system-ui, sans-serif'; ctx.fillText(item.name + (have ? `  (you have ${have})` : ''), 160, h / 2 - 8);
      ctx.fillStyle = '#e8d8b8'; ctx.font = '28px system-ui, sans-serif'; ctx.fillText(item.blurb, 160, h / 2 + 34);
      // price tag / buy button
      const bx = w - 250;
      ctx.fillStyle = afford ? (hover ? '#3fae6a' : '#2b7a4b') : '#5a4a3a'; roundRect(ctx, bx, h / 2 - 40, 220, 80, 40); ctx.fill();
      drawDeben(ctx, bx + 44, h / 2, 24);
      ctx.fillStyle = afford ? '#fff8e1' : '#c8b8a0'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${item.price}  Buy`, bx + 136, h / 2 + 12);
    });
  }
}
