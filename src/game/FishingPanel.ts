import * as THREE from 'three';
import { drawCloseButton } from './guiArt';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { BASKET_SIZE, CATCHES, CATCH_ORDER, FISH_GOAL, type Catch, type CatchId } from '../data/fishing';

const PX = 1280, PH = 760, M = 1.15;
const k = M / PX;
const BTN_H = 96;
const SANS = 'system-ui, sans-serif';

type Mode = 'ready' | 'waiting' | 'bite' | 'catch' | 'sell' | 'paid';
type Btn = { slot: number; text: string; plane: CanvasPlane; hover: boolean; act: string };

/**
 * Fishing from Captain Ramses' boat: cast, wait for a bite, reel in, then decide what to keep.
 * The basket shows every fish with its value and a running sum, so the total is never a surprise;
 * at 10 deben the explorer adds it up to get paid.
 */
export class FishingPanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 100 * k);
  private btns: Btn[] = [];
  private hoverX = false;
  private mode: Mode = 'ready';
  private cast = 0;
  private current: Catch | null = null;
  private pulls = 0;
  private basket: CatchId[] = [];
  private msg = '';
  private good = false;
  private t = 0;
  private biteAt = 0;
  private options: number[] = [];
  private foundClue = false;
  /** Sound hooks; 'good'/'bad' also count as an answer for the teacher. */
  onSound: ((s: 'click' | 'good' | 'bad' | 'splash' | 'bite') => void) | null = null;
  /** Narration by key (fish-<catch> for each catch's fact). */
  onVoice: ((key: string) => void) | null = null;
  /** Called with the deben earned when Ramses pays. */
  onDone: ((deben: number, clue: boolean) => void) | null = null;

  constructor() {
    this.top.mesh.userData.fishAction = 'none';
    this.x.mesh.userData.fishAction = 'close';
    this.x.mesh.position.set((PX / 2 - 64) * k, (PH / 2 - 64) * k, 0.002);
    this.group.add(this.top.mesh, this.x.mesh);
    const bw = (PX - 80 - 2 * 16) / 3;
    for (let i = 0; i < 3; i++) {
      const plane = new CanvasPlane(Math.round(bw), BTN_H, bw * k);
      plane.mesh.position.set((-PX / 2 + 40 + bw / 2 + i * (bw + 16)) * k, (-PH / 2 - 14 - BTN_H / 2) * k, 0.001);
      this.group.add(plane.mesh);
      this.btns.push({ slot: i, text: '', plane, hover: false, act: '' });
    }
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, ...this.btns.filter((b) => b.text).map((b) => b.plane.mesh), this.top.mesh] : []; }
  get total() { return this.basket.reduce((s, id) => s + CATCHES[id].value, 0); }

  open(position: THREE.Vector3, forward: THREE.Vector3) {
    this.mode = 'ready'; this.cast = 0; this.basket = []; this.current = null; this.foundClue = false;
    this.say('Tap Cast to throw your line into the river.', false);
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.setButtons();
    this.drawAll();
    this.onVoice?.('fish-start');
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
    const a = obj.userData.fishAction as string;
    if (a === 'close') return 'close';
    switch (a) {
      case 'cast':
        this.mode = 'waiting'; this.biteAt = this.t + 1.4 + Math.random() * 1.2; this.onSound?.('splash');
        this.say('Plop! The float bobs on the water. Wait for a bite...', false);
        break;
      case 'reel': {
        const c = this.current!;
        this.pulls++; this.onSound?.('click');
        if (this.pulls < c.pulls) { this.say(`It's a big one! Keep reeling: ${c.pulls - this.pulls} more ${c.pulls - this.pulls === 1 ? 'pull' : 'pulls'}.`, false); this.onVoice?.('fish-big'); break; }
        this.mode = 'catch'; this.say(c.fact, c.kind === 'fish'); this.onVoice?.(`fish-${c.id}`);
        if (c.kind === 'clue') this.foundClue = true;
        break;
      }
      case 'keep': {
        const c = this.current!;
        if (c.kind === 'throw') { this.onSound?.('bad'); this.say('Ramses will not buy a pufferfish: it is poisonous to eat. Throw it back.', false); this.onVoice?.('fish-keep-puffer'); break; }
        if (this.basket.length >= BASKET_SIZE) { this.say('The basket is full! Throw this one back.', false); break; }
        this.basket.push(c.id); this.onSound?.('good');
        this.next(`${c.name} = ${c.value} deben. Into the basket!`);
        break;
      }
      case 'back':
        this.onSound?.('splash');
        this.next(this.current?.kind === 'letgo' ? 'Phew! The crocodile swims away with the end of your line.' : 'Back into the river it goes.');
        break;
      case 'next':
        this.next(this.current?.kind === 'clue' ? 'You tuck the tooth into your pocket. Keep it in mind!' : 'Let\u2019s try again.');
        break;
      default:
        if (a.startsWith('ans:')) {
          const n = Number(a.slice(4));
          if (n === this.total) { this.mode = 'paid'; this.onSound?.('good'); this.say(`Right! ${this.sum()} = ${this.total} deben. Ramses pays you ${this.total} deben!`, true); this.onVoice?.('fish-paid'); }
          else { this.onSound?.('bad'); this.say('Not quite. Add the fish one at a time and keep a running total.', false); this.onVoice?.('fish-sell-wrong'); }
        } else if (a === 'done') { this.hide(); this.onDone?.(this.total, this.foundClue); return null; }
    }
    this.setButtons(); this.drawTop();
    return null;
  }

  private next(line: string) {
    this.current = null;
    if (this.total >= FISH_GOAL) {
      this.mode = 'sell';
      const t = this.total, wrong = [t - 2, t + 1, t + 3, t - 1].filter((n) => n > 0 && n !== t).slice(0, 2);
      this.options = [t, ...wrong].sort(() => Math.random() - 0.5);
      this.say(`${line} Your basket is worth ${FISH_GOAL} deben or more! How many deben does Ramses owe you?`, true);
      this.onVoice?.('fish-sell');
    } else { this.mode = 'ready'; this.say(`${line} Cast again!`, false); }
  }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    if (this.mode === 'waiting' && this.t >= this.biteAt) {
      this.current = CATCHES[CATCH_ORDER[this.cast < CATCH_ORDER.length ? this.cast : CATCH_ORDER.length - 3 + ((this.cast - CATCH_ORDER.length) % 3)]];
      this.cast++; this.pulls = 0; this.mode = 'bite';
      this.onSound?.('bite'); this.onVoice?.('fish-bite');
      this.say('A bite! Reel it in!', false);
      this.setButtons();
    }
    if (this.mode === 'waiting' || this.mode === 'bite') this.drawTop();
  }

  private say(m: string, good: boolean) { this.msg = m; this.good = good; }
  private sum() { return this.basket.map((id) => CATCHES[id].value).join(' + '); }

  private setButtons() {
    const set = (defs: [string, string][]) => this.btns.forEach((b, i) => { b.text = defs[i]?.[0] ?? ''; b.act = defs[i]?.[1] ?? ''; b.plane.mesh.userData.fishAction = b.act; b.plane.mesh.visible = !!b.text; this.drawBtn(b); });
    const c = this.current;
    if (this.mode === 'ready') set([['', ''], ['\uD83C\uDFA3 Cast the line', 'cast']]);
    else if (this.mode === 'waiting') set([]);
    else if (this.mode === 'bite') set([['', ''], ['\u27F2 Reel in!', 'reel']]);
    else if (this.mode === 'catch' && c) {
      if (c.kind === 'fish') set([[`\u2713 Keep it (+${c.value} deben)`, 'keep'], ['', ''], ['Throw it back', 'back']]);
      else if (c.kind === 'throw') set([['Keep it', 'keep'], ['', ''], ['Throw it back', 'back']]);
      else if (c.kind === 'letgo') set([['', ''], ['Let go of the line!', 'back']]);
      else set([['', ''], [c.kind === 'clue' ? 'Keep the clue, cast again' : 'Cast again', 'next']]);
    } else if (this.mode === 'sell') set(this.options.map((n) => [`${n} deben`, `ans:${n}`] as [string, string]));
    else if (this.mode === 'paid') set([['', ''], ['Back to Ramses \u25B6', 'done']]);
  }

  private drawAll() { this.drawTop(); this.drawX(); for (const b of this.btns) this.drawBtn(b); }

  private drawX() {
    const hov = this.hoverX;
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, hov)) return;
      ctx.fillStyle = hov ? '#d0563a' : '#6b2f22'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(w - 32, h - 32); ctx.moveTo(w - 32, 32); ctx.lineTo(32, h - 32); ctx.stroke();
    });
  }

  private drawBtn(b: Btn) {
    const main = b.act === 'cast' || b.act === 'reel' || b.act === 'keep' || b.act === 'done';
    b.plane.draw((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      if (!b.text) return;
      ctx.fillStyle = b.hover ? (main ? '#3fae6a' : '#c9973c') : main ? '#2b7a4b' : '#7a5228';
      roundRect(ctx, 2, 2, w - 4, h - 4, 26); ctx.fill();
      ctx.strokeStyle = b.hover ? '#fff3c4' : '#e0b860'; ctx.lineWidth = 4; roundRect(ctx, 2, 2, w - 4, h - 4, 26); ctx.stroke();
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let size = 34; do { ctx.font = `bold ${size}px ${SANS}`; size -= 2; } while (ctx.measureText(b.text).width > w - 24 && size > 20);
      ctx.fillText(b.text, w / 2, h / 2 + 2);
    });
  }

  private drawTop() {
    const mode = this.mode, c = this.current, t = this.t, total = this.total;
    this.top.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(30,19,10,0.96)'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
      ctx.strokeStyle = '#d9a64a'; ctx.lineWidth = 6; roundRect(ctx, 3, 3, w - 6, h - 6, 38); ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffd36b'; ctx.font = `bold 44px ${SANS}`; ctx.fillText('\uD83C\uDFA3 Fishing on the Nile', 48, 74);
      // price list, always on screen
      ctx.font = `28px ${SANS}`; ctx.fillStyle = '#f3e6c8';
      ctx.fillText('Ramses pays:  tilapia = 1 deben   catfish = 2 deben   Nile perch = 5 deben', 48, 118);

      // the river window
      const rx = 48, ry = 140, rw = 760, rh = 380;
      ctx.save(); roundRect(ctx, rx, ry, rw, rh, 24); ctx.clip();
      const sky = ctx.createLinearGradient(0, ry, 0, ry + 120); sky.addColorStop(0, '#9fd3f0'); sky.addColorStop(1, '#e8f2e0');
      ctx.fillStyle = sky; ctx.fillRect(rx, ry, rw, 120);
      ctx.fillStyle = '#7cb04a'; ctx.fillRect(rx, ry + 100, rw, 24); // far bank
      const water = ctx.createLinearGradient(0, ry + 120, 0, ry + rh); water.addColorStop(0, '#3f86b8'); water.addColorStop(1, '#1d4f78');
      ctx.fillStyle = water; ctx.fillRect(rx, ry + 120, rw, rh - 120);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) { const wy = ry + 160 + i * 38, off = (t * 30 + i * 70) % 160; ctx.beginPath(); for (let xx = -160; xx < rw; xx += 160) { ctx.moveTo(rx + xx + off, wy); ctx.quadraticCurveTo(rx + xx + off + 40, wy - 8, rx + xx + off + 80, wy); } ctx.stroke(); }
      // boat edge and rod
      ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.moveTo(rx, ry + rh); ctx.lineTo(rx, ry + rh - 70); ctx.quadraticCurveTo(rx + 200, ry + rh - 40, rx + 340, ry + rh); ctx.fill();
      ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(rx + 120, ry + rh - 40); ctx.lineTo(rx + 380, ry + 150); ctx.stroke();
      const fx = rx + 520, fyBase = ry + 250;
      if (mode === 'waiting' || mode === 'bite') {
        const fy = fyBase + (mode === 'bite' ? Math.sin(t * 22) * 10 + 10 : Math.sin(t * 3) * 4);
        ctx.strokeStyle = '#eee'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx + 380, ry + 150); ctx.quadraticCurveTo(rx + 470, ry + 170, fx, fy - 14); ctx.stroke();
        ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.arc(fx, fy - 8, 12, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, fy - 8, 12, 0, Math.PI); ctx.fill();
        if (mode === 'bite') { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.ellipse(fx, fy + 6, 24 + ((t * 60 + r * 20) % 60), 8 + ((t * 20 + r * 7) % 20), 0, 0, Math.PI * 2); ctx.stroke(); } }
      } else if ((mode === 'catch') && c) {
        ctx.strokeStyle = '#eee'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(rx + 380, ry + 150); ctx.lineTo(rx + 470, ry + 190); ctx.stroke();
        ctx.fillStyle = 'rgba(255,248,225,0.95)'; roundRect(ctx, rx + 200, ry + 150, 520, 210, 20); ctx.fill();
        drawCatch(ctx, c.id, rx + 330, ry + 255, 1);
        ctx.fillStyle = '#3b2412'; ctx.textAlign = 'center'; let fs = 30; do { ctx.font = `bold ${fs}px ${SANS}`; fs -= 2; } while (ctx.measureText(c.name).width > 250 && fs > 16); ctx.fillText(c.name, rx + 590, ry + 225);
        ctx.font = `bold 34px ${SANS}`; ctx.fillStyle = c.value ? '#2f7a2f' : '#8a6a3a'; ctx.fillText(c.value ? `= ${c.value} deben` : c.kind === 'throw' ? 'poisonous!' : c.kind === 'letgo' ? 'let go!' : '0 deben', rx + 590, ry + 285);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      // the basket: every fish with its value, then the running sum and the goal
      const bx = 836, by = 140, bw = w - bx - 48;
      ctx.fillStyle = '#4a3016'; roundRect(ctx, bx, by, bw, 380, 24); ctx.fill();
      ctx.fillStyle = '#ffd36b'; ctx.font = `bold 30px ${SANS}`; ctx.fillText(`Basket (${this.basket.length} of ${BASKET_SIZE})`, bx + 20, by + 44);
      this.basket.forEach((id, i) => {
        const yy = by + 74 + i * 40; drawCatch(ctx, id, bx + 44, yy, 0.28);
        ctx.fillStyle = '#f3e6c8'; ctx.font = `26px ${SANS}`; ctx.fillText(CATCHES[id].name, bx + 84, yy + 9);
        ctx.textAlign = 'right'; ctx.fillText(`${CATCHES[id].value}`, bx + bw - 20, yy + 9); ctx.textAlign = 'left';
      });
      const sy = by + 330;
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(bx + 20, sy - 20, bw - 40, 2);
      ctx.font = `bold 26px ${SANS}`; ctx.fillStyle = '#f3e6c8';
      const showSum = mode !== 'sell';
      ctx.fillText(this.basket.length ? (showSum ? `${this.sum()} = ${total}` : `${this.sum()} = ?`) : 'Empty', bx + 20, sy + 12);
      // goal bar
      const gy = 548;
      ctx.fillStyle = '#f3e6c8'; ctx.font = `bold 28px ${SANS}`;
      const left = Math.max(0, FISH_GOAL - total);
      ctx.fillText(showSum ? (left ? `Goal: ${FISH_GOAL} deben. ${total} so far, ${left} more to go.` : `Goal reached: ${total} deben!`) : `Goal: ${FISH_GOAL} deben`, 48, gy);
      const segW = (PX - 96) / FISH_GOAL;
      for (let i = 0; i < FISH_GOAL; i++) {
        ctx.fillStyle = showSum && i < total ? '#e2b42b' : 'rgba(255,255,255,0.15)'; roundRect(ctx, 48 + i * segW + 3, gy + 16, segW - 6, 28, 8); ctx.fill();
        ctx.fillStyle = '#3b2412'; ctx.font = `bold 18px ${SANS}`; ctx.textAlign = 'center'; if (showSum && i < total) ctx.fillText(`${i + 1}`, 48 + i * segW + segW / 2, gy + 37); ctx.textAlign = 'left';
      }
      // message
      ctx.fillStyle = this.good ? '#9df0b5' : '#f3e6c8'; ctx.font = `30px ${SANS}`; ctx.textAlign = 'center';
      wrapText(ctx, this.msg, w - 96).slice(0, 3).forEach((l, i) => ctx.fillText(l, w / 2, 646 + i * 38));
    });
  }
}

/** Simple drawn catches (original shapes), centred on x, y; s = scale. */
export function drawCatch(ctx: CanvasRenderingContext2D, id: CatchId, x: number, y: number, s: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const fish = (len: number, hgt: number, body: string, belly: string, fin: string) => {
    ctx.fillStyle = fin; ctx.beginPath(); ctx.moveTo(len * 0.42, 0); ctx.lineTo(len * 0.62, -hgt * 0.55); ctx.lineTo(len * 0.62, hgt * 0.55); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-len * 0.1, -hgt * 0.42); ctx.lineTo(len * 0.2, -hgt * 0.75); ctx.lineTo(len * 0.25, -hgt * 0.38); ctx.fill();
    const g = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2); g.addColorStop(0, body); g.addColorStop(1, belly);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, len * 0.45, hgt / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-len * 0.3, -hgt * 0.1, hgt * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-len * 0.31, -hgt * 0.1, hgt * 0.05, 0, Math.PI * 2); ctx.fill();
  };
  switch (id) {
    case 'tilapia': fish(170, 90, '#6f8a5a', '#d9e0b8', '#5c7a4a'); ctx.strokeStyle = 'rgba(40,60,30,0.4)'; ctx.lineWidth = 4; for (let i = -1; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 25, -38); ctx.lineTo(i * 25 - 8, 38); ctx.stroke(); } break;
    case 'catfish': ctx.scale(1, -1); fish(190, 70, '#e8d7b0', '#5a4a3a', '#6b5a48'); ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-80, 10); ctx.quadraticCurveTo(-110, 30, -120, 50); ctx.moveTo(-80, 14); ctx.quadraticCurveTo(-100, 40, -96, 60); ctx.stroke(); break;
    case 'perch': fish(240, 100, '#9aa6ad', '#eef2f2', '#7c8a92'); break;
    case 'puffer': {
      ctx.fillStyle = '#d8c35a'; ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a7a2a'; ctx.lineWidth = 4; for (let a = 0; a < Math.PI * 2; a += Math.PI / 9) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 76); ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-26, -14, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-28, -14, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'sandal': {
      ctx.fillStyle = '#c9a35a'; ctx.beginPath(); ctx.ellipse(0, 0, 90, 36, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 3; for (let i = -70; i <= 70; i += 14) { ctx.beginPath(); ctx.moveTo(i, -30); ctx.lineTo(i + 6, 30); ctx.stroke(); }
      ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-40, -30); ctx.quadraticCurveTo(-10, -70, 20, -30); ctx.stroke();
      break;
    }
    case 'croc': {
      ctx.fillStyle = '#4f6b3a'; ctx.beginPath(); ctx.moveTo(110, -30); ctx.lineTo(-90, -14); ctx.lineTo(-110, 0); ctx.lineTo(-90, 14); ctx.lineTo(110, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = -80; i < 80; i += 18) { ctx.beginPath(); ctx.moveTo(i, 10); ctx.lineTo(i + 6, 20); ctx.lineTo(i + 12, 10); ctx.fill(); }
      ctx.fillStyle = '#e8d040'; ctx.beginPath(); ctx.arc(70, -30, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(68, -38, 4, 16);
      break;
    }
    case 'fossil': {
      ctx.fillStyle = '#efe3c4'; ctx.beginPath(); ctx.moveTo(-90, -40); ctx.lineTo(80, -50); ctx.lineTo(90, 40); ctx.lineTo(-80, 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b5a48'; ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(0, -40); ctx.lineTo(30, 30); ctx.quadraticCurveTo(0, 20, -30, 30); ctx.fill();
      ctx.fillStyle = '#fff8e1'; ctx.fillRect(40, 10, 60, 30); ctx.fillStyle = '#3b2412'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('12B', 70, 31);
      break;
    }
  }
  ctx.restore();
}
