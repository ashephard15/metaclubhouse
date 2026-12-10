import * as THREE from 'three';
import { drawCloseButton } from './guiArt';
import { CanvasPlane, roundRect } from './canvasText';

const PX = 1280, PH = 760, M = 1.15;
const k = M / PX;
const BTN_H = 96;

interface Order { kg: number; weights: number[] }
const ORDERS: Order[] = [
  { kg: 3, weights: [2, 1] },
  { kg: 2.5, weights: [2, 0.5] },
];
const fmt = (x: number) => (x % 1 ? `${Math.floor(x) ? Math.floor(x) + ' ' : ''}½` : `${x}`);

type Btn = { id: 'scoop' | 'handful' | 'remove' | 'pack'; text: string; plane: CanvasPlane; hover: boolean };

/**
 * Nefer's balance scale: put dates in the basket until it weighs the same as the weights.
 * A level beam means both sides are equal (an equation you can see).
 */
export class ScalePanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 100 * k);
  private btns: Btn[] = [];
  private round = 0;
  private basket = 0;
  private tilt = 0; // shown angle, eases toward the real one
  private msg = '';
  private msgGood = false;
  private hoverX = false;
  private waitUntil = -1;
  private t = 0;
  /** Called when every order is packed. */
  onDone: (() => void) | null = null;
  /** Sound hooks. */
  onSound: ((s: 'click' | 'good' | 'bad') => void) | null = null;

  constructor() {
    this.top.mesh.userData.scaleAction = 'none';
    this.x.mesh.userData.scaleAction = 'close';
    this.x.mesh.position.set((PX / 2 - 64) * k, (PH / 2 - 64) * k, 0.002);
    this.group.add(this.top.mesh, this.x.mesh);
    const defs: [Btn['id'], string][] = [['scoop', '+ Scoop (1 kg)'], ['handful', '+ Handful (½ kg)'], ['remove', '− Take out ½ kg'], ['pack', '✓ Pack the order']];
    const bw = (PX - 80 - 3 * 16) / 4;
    defs.forEach(([id, text], i) => {
      const plane = new CanvasPlane(Math.round(bw), BTN_H, bw * k);
      plane.mesh.userData.scaleAction = id;
      plane.mesh.position.set((-PX / 2 + 40 + bw / 2 + i * (bw + 16)) * k, (-PH / 2 - 14 - BTN_H / 2) * k, 0.001);
      this.group.add(plane.mesh);
      this.btns.push({ id, text, plane, hover: false });
    });
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, ...this.btns.map((b) => b.plane.mesh), this.top.mesh] : []; }

  open(position: THREE.Vector3, forward: THREE.Vector3) {
    this.round = 0; this.basket = 0; this.tilt = this.target(); this.waitUntil = -1;
    this.msg = 'Add dates to the basket until the beam is level.'; this.msgGood = false;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawAll();
  }

  hide() { this.group.visible = false; }

  setHovered(obj: THREE.Object3D | null) {
    let changed = false;
    for (const b of this.btns) { const h = obj === b.plane.mesh; if (h !== b.hover) { b.hover = h; this.drawBtn(b); changed = true; } }
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); changed = true; }
    return changed;
  }

  /** Returns 'close' when the ✕ was pressed. */
  action(obj: THREE.Object3D): 'close' | null {
    const a = obj.userData.scaleAction as string;
    if (a === 'close') return 'close';
    if (this.waitUntil > 0) return null; // between orders
    const order = ORDERS[this.round];
    if (a === 'scoop' || a === 'handful') {
      this.basket = Math.min(9, this.basket + (a === 'scoop' ? 1 : 0.5));
      this.onSound?.('click');
      this.msg = this.basket > order.kg ? 'Too many dates! The basket side is lower now.' : this.basket === order.kg ? 'Look, the beam is level! Pack the order.' : 'The weights side is still lower. Keep adding dates.';
      this.msgGood = this.basket === order.kg;
    } else if (a === 'remove') {
      this.basket = Math.max(0, this.basket - 0.5);
      this.onSound?.('click');
      this.msg = this.basket === order.kg ? 'Level! Pack the order.' : this.basket < order.kg ? 'Now the weights side is lower.' : 'Still too heavy. Take out a little more.';
      this.msgGood = this.basket === order.kg;
    } else if (a === 'pack') {
      if (this.basket === order.kg) {
        this.onSound?.('good');
        this.msg = `Balanced! ${fmt(order.kg)} kg of dates = ${order.weights.map(fmt).join(' + ')} kg of weights.`;
        this.msgGood = true;
        this.waitUntil = this.t + 2.2;
      } else {
        this.onSound?.('bad');
        this.msg = this.basket < order.kg ? 'Not yet! The weights are heavier, so the basket needs more dates.' : 'Too heavy! The basket goes down when it weighs more than the weights.';
        this.msgGood = false;
      }
    }
    this.drawTop();
    return null;
  }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    const goal = this.target();
    if (Math.abs(goal - this.tilt) > 0.001) { this.tilt += (goal - this.tilt) * Math.min(1, dt * 6); this.drawTop(); }
    if (this.waitUntil > 0 && this.t >= this.waitUntil) {
      this.waitUntil = -1;
      if (this.round + 1 < ORDERS.length) {
        this.round++; this.basket = 0;
        this.msg = 'Next customer! Fill this order too.'; this.msgGood = false;
        this.drawTop();
      } else { this.hide(); this.onDone?.(); }
    }
  }

  /** Beam angle: the heavier side goes down (positive = left side down). */
  private target() {
    const o = ORDERS[this.round];
    return THREE.MathUtils.clamp((o.kg - this.basket) * 0.16, -0.3, 0.3);
  }

  private drawAll() { this.drawTop(); this.drawX(); for (const b of this.btns) this.drawBtn(b); }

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

  private drawBtn(b: Btn) {
    const pack = b.id === 'pack';
    b.plane.draw((ctx, w, h) => {
      ctx.fillStyle = b.hover ? (pack ? '#3fae6a' : '#c9973c') : pack ? '#2b7a4b' : '#7a5228';
      roundRect(ctx, 2, 2, w - 4, h - 4, 26); ctx.fill();
      ctx.strokeStyle = b.hover ? '#fff3c4' : '#e0b860'; ctx.lineWidth = 4; roundRect(ctx, 2, 2, w - 4, h - 4, 26); ctx.stroke();
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let size = 34; do { ctx.font = `bold ${size}px system-ui, sans-serif`; size -= 2; } while (ctx.measureText(b.text).width > w - 24 && size > 20);
      ctx.fillText(b.text, w / 2, h / 2 + 2);
    });
  }

  private drawTop() {
    const o = ORDERS[this.round];
    const tilt = this.tilt, basket = this.basket, msg = this.msg, good = this.msgGood;
    this.top.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(30,19,10,0.96)'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
      ctx.strokeStyle = '#d9a64a'; ctx.lineWidth = 6; roundRect(ctx, 3, 3, w - 6, h - 6, 38); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('⚖️ Fill the order', 48, 74);
      ctx.fillStyle = '#f3e6c8'; ctx.font = '34px system-ui, sans-serif';
      ctx.fillText(`Customer ${this.round + 1} of ${ORDERS.length} wants ${fmt(o.kg)} kg of dates.`, 48, 122);

      // the scale
      const cx = w / 2, py = 220, arm = 330;
      ctx.fillStyle = '#7a4f24'; ctx.fillRect(cx - 14, py, 28, 330); // post
      ctx.fillRect(cx - 120, py + 320, 240, 26); // foot
      ctx.save(); ctx.translate(cx, py); ctx.rotate(-tilt);
      const brass = ctx.createLinearGradient(0, -12, 0, 12); brass.addColorStop(0, '#f6d27a'); brass.addColorStop(1, '#9a6522');
      ctx.fillStyle = brass; roundRect(ctx, -arm - 10, -10, arm * 2 + 20, 20, 10); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#f6d27a'; ctx.beginPath(); ctx.arc(cx, py, 18, 0, Math.PI * 2); ctx.fill();
      // pans hang straight down from the beam ends
      const ends = [-1, 1].map((sgn) => ({ x: cx + sgn * arm * Math.cos(tilt), y: py + sgn * -arm * Math.sin(tilt) }));
      ends.forEach((e, i) => {
        const panY = e.y + 150;
        ctx.strokeStyle = '#c9a050'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - 90, panY); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + 90, panY); ctx.stroke();
        ctx.fillStyle = '#b8862e'; ctx.beginPath(); ctx.ellipse(e.x, panY, 110, 22, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#d9a64a'; ctx.beginPath(); ctx.ellipse(e.x, panY, 110, 14, 0, 0, Math.PI * 2); ctx.fill();
        if (i === 0) {
          // brass weights, largest first
          let wx = e.x - 20 * (o.weights.length - 1);
          for (const wt of o.weights) {
            const s = wt >= 2 ? 1 : wt >= 1 ? 0.8 : 0.6;
            ctx.fillStyle = '#6c6f7a'; roundRect(ctx, wx - 34 * s, panY - 70 * s, 68 * s, 70 * s, 10 * s); ctx.fill();
            ctx.fillStyle = '#9aa0ad'; ctx.fillRect(wx - 12 * s, panY - 86 * s, 24 * s, 18 * s);
            ctx.fillStyle = '#fff8e1'; ctx.font = `bold ${Math.round(26 * s + 6)}px system-ui, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText(`${fmt(wt)}`, wx, panY - 26 * s);
            wx += 70 * s + 8;
          }
        } else {
          // woven basket with dates heaped by weight
          ctx.fillStyle = '#c99a52'; ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(e.x - 80, panY - 70); ctx.lineTo(e.x + 80, panY - 70); ctx.lineTo(e.x + 64, panY - 6); ctx.lineTo(e.x - 64, panY - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
          const dates = Math.round(basket * 4);
          ctx.fillStyle = '#6b3a1e';
          for (let d = 0; d < dates; d++) {
            const row = Math.floor(d / 9), col = d % 9;
            ctx.beginPath(); ctx.ellipse(e.x - 64 + col * 16 + (row % 2) * 8, panY - 76 - row * 12, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
          }
        }
        // labels under the pans
        ctx.textAlign = 'center'; ctx.font = 'bold 32px system-ui, sans-serif';
        ctx.fillStyle = i === 0 ? '#c8d0dc' : '#ffd36b';
        ctx.fillText(i === 0 ? `Weights: ${fmt(o.kg)} kg` : `Basket: ${fmt(basket)} kg`, e.x, panY + 62);
      });
      // level indicator
      const level = basket === o.kg;
      ctx.textAlign = 'center'; ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillStyle = level ? '#9df0b5' : '#f3e6c8';
      ctx.fillText(level ? `${fmt(basket)} = ${fmt(o.kg)}  level!` : basket < o.kg ? `${fmt(basket)} < ${fmt(o.kg)}` : `${fmt(basket)} > ${fmt(o.kg)}`, cx, py - 36);
      // message
      ctx.fillStyle = good ? '#9df0b5' : '#f3e6c8'; ctx.font = '32px system-ui, sans-serif';
      ctx.fillText(msg, w / 2, h - 34);
    });
  }
}
