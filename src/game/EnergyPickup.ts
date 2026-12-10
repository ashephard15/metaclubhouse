import * as THREE from 'three';
import { CanvasPlane, roundRect } from './canvasText';

const PX = 420, PH = 300, W = 0.3;

/** Draws one energy bar (wrapper with a lightning bolt) centred at x, y. */
export function drawEnergyBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angle = -0.12) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  // crimped ends of the wrapper
  ctx.fillStyle = '#c9ccd6';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    const ex = s * w / 2;
    ctx.moveTo(ex, -h / 2);
    for (let i = 0; i <= 6; i++) ctx.lineTo(ex + s * (i % 2 ? 18 : 6), -h / 2 + (h * i) / 6);
    ctx.lineTo(ex, h / 2); ctx.closePath(); ctx.fill();
  }
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#ff9f2e'); g.addColorStop(0.5, '#ef6a1b'); g.addColorStop(1, '#b8430d');
  ctx.fillStyle = g; roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, -w / 2 + 8, -h / 2 + 6, w - 16, h * 0.22, 8); ctx.fill();
  // lightning bolt
  ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#7a3500'; ctx.lineWidth = 4;
  const b = h * 0.42;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 34 + b * 0.25, -b); ctx.lineTo(-w / 2 + 34 - b * 0.2, b * 0.1); ctx.lineTo(-w / 2 + 34 + b * 0.05, b * 0.1);
  ctx.lineTo(-w / 2 + 34 - b * 0.15, b); ctx.lineTo(-w / 2 + 34 + b * 0.45, -b * 0.2); ctx.lineTo(-w / 2 + 34 + b * 0.15, -b * 0.2); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff8e1'; ctx.font = `900 ${Math.round(h * 0.34)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ENERGY', 18, 2);
  ctx.restore();
}

/** Draws a copper deben weight (a round coin-like disc) centred at x, y. */
export function drawDeben(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffd9a0'); g.addColorStop(0.5, '#d9893f'); g.addColorStop(1, '#8a4a1a');
  ctx.fillStyle = g; ctx.strokeStyle = '#5e2e0c'; ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(94,46,12,0.7)'; ctx.lineWidth = Math.max(2, r * 0.06);
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  // ankh stamp
  ctx.strokeStyle = '#6b3410'; ctx.lineWidth = Math.max(3, r * 0.1); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.28, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
  ctx.moveTo(x, y - r * 0.08); ctx.lineTo(x, y + r * 0.45); ctx.moveTo(x - r * 0.28, y + r * 0.08); ctx.lineTo(x + r * 0.28, y + r * 0.08); ctx.stroke();
}

/** Something earned, floating in the air: click it to put it in your backpack (Energy Bars) or pouch (deben). */
export class EnergyPickup {
  plane = new CanvasPlane(PX, PH, W);
  private t = 0;
  private collectedAt = -1;
  private baseY = 0;
  private hovered = false;

  constructor(public count: number, position: THREE.Vector3, lookFrom: THREE.Vector3, public kind: 'energy' | 'deben' = 'energy') {
    const m = this.plane.mesh;
    m.userData.pickupAction = this;
    (m.material as THREE.Material).depthTest = false;
    m.renderOrder = 27;
    m.position.copy(position);
    this.baseY = position.y;
    m.lookAt(lookFrom.x, position.y, lookFrom.z);
    this.draw();
  }

  get collected() { return this.collectedAt >= 0; }
  get done() { return this.collected && this.t - this.collectedAt > 1.4; }

  setHovered(h: boolean) { if (h !== this.hovered && !this.collected) { this.hovered = h; this.draw(); } }

  collect() { if (!this.collected) { this.collectedAt = this.t; this.draw(); } }

  update(dt: number) {
    this.t += dt;
    const m = this.plane.mesh;
    if (!this.collected) {
      m.position.y = this.baseY + Math.sin(this.t * 2.4) * 0.012;
      m.scale.setScalar((this.hovered ? 1.12 : 1) * (1 + Math.sin(this.t * 4) * 0.03));
    } else {
      const k = (this.t - this.collectedAt) / 1.4;
      m.position.y = this.baseY + k * 0.12;
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.max(0, k - 0.5) * 2);
    }
  }

  private draw() {
    const n = this.count, col = this.collected, hov = this.hovered;
    this.plane.draw((ctx, w, h) => {
      // soft glow so it reads as something to pick up
      const g = ctx.createRadialGradient(w / 2, h / 2 - 20, 10, w / 2, h / 2 - 20, w / 2);
      g.addColorStop(0, hov ? 'rgba(255,230,120,0.75)' : 'rgba(255,220,110,0.5)'); g.addColorStop(1, 'rgba(255,220,110,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      if (this.kind === 'deben') {
        const r = 62, shown = Math.min(n, 5);
        for (let i = 0; i < shown; i++) drawDeben(ctx, w / 2 + (i - (shown - 1) / 2) * 58, h / 2 - 34 + (i % 2) * 10, r);
      } else {
        if (n > 1) drawEnergyBar(ctx, w / 2 + 22, h / 2 - 48, 250, 96, 0.1);
        drawEnergyBar(ctx, w / 2, h / 2 - 22, 260, 100);
      }
      ctx.fillStyle = 'rgba(40,26,14,0.92)'; roundRect(ctx, 30, h - 82, w - 60, 66, 33); ctx.fill();
      ctx.fillStyle = col ? '#9df0b5' : '#fff8e1'; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(col ? (this.kind === 'deben' ? `+${n} deben!` : `+${n} in your backpack!`) : this.kind === 'deben' ? `Click: ${n} deben` : `Click to collect${n > 1 ? ` (×${n})` : ''}`, w / 2, h - 48);
    });
  }
}
