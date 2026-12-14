import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';
import {
  type WhaleMode, WHALE_FLAGS, PLAN, TARGETS, TAPE_SLACK, MEASURE_QS, FOSSILS, LAYERS, CLIFF_Q, WHALES, TIMELINE_Q, photoFlag,
} from '../data/whales';

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const INK = '#3b2412';

type Rect = [number, number, number, number];
type Region = { r: Rect; id: string };
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
type Q = { q: string; options: string[]; answer: number; why: string };

// the dig plan: 1 grid square = 1 meter
const GX = 40, GY = 140, SQ = 54;
const mx = (m: number) => GX + m * SQ;
const my = (m: number) => GY + m * SQ;

/**
 * Dr. Nour's field tasks at the Valley of the Whales, all on one canvas (clicks arrive as points):
 *  measure   stretch a tape over the Basilosaurus on the dig plan, record three lengths, answer two questions
 *  photos    name each fossil you photograph on the cliff; six make the field guide
 *  cliff     match each rock layer to the place it once was, order them oldest to youngest, one question
 *  timeline  place five whales on a timeline (bigger back legs = longer ago), check, one question
 */
export class WhalePanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private mode: WhaleMode = 'measure';
  private flags = new Set<string>();
  private regions: Region[] = [];
  private hover = '';
  private hoverX = false;
  private hoverPt: [number, number] | null = null;
  private pics = new Map<string, HTMLImageElement>();
  private msg = '';
  private good = false;
  private t = 0;
  private flash = 0;
  // measure
  private target = -1;
  private tapeA: [number, number] | null = null;
  private tapeB: [number, number] | null = null;
  private recorded = new Map<string, number>();
  private qi = 0;
  private done = false;
  // photos
  private pending: string | null = null;
  private pendingOpts: string[] = [];
  // cliff / timeline: card in hand and where cards sit
  private held: string | null = null;
  private placed = new Map<string, string>(); // slot id -> card id
  private order: string[] = [];
  private phase: 'place' | 'order' | 'q' | 'done' = 'place';
  private cardOrder: string[] = [];
  /** Sounds. */
  onSound: ((s: 'click' | 'good' | 'bad' | 'shutter' | 'fanfare') => void) | null = null;
  /** A fossil was photographed and named. */
  onPhoto: ((id: string) => void) | null = null;
  /** A whole task was finished. */
  onDone: ((mode: WhaleMode) => void) | null = null;

  constructor() {
    this.top.mesh.userData.whaleAction = 'canvas';
    this.x.mesh.userData.whaleAction = 'close';
    this.x.mesh.position.set((PX / 2 - 44) * k, (PH / 2 - 44) * k, 0.003);
    this.group.add(this.top.mesh, this.x.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.top.mesh] : []; }

  /** `photo`: a fossil just photographed (photos mode) that still needs naming. */
  open(mode: WhaleMode, flags: Set<string>, photo: string | null, position: THREE.Vector3, forward: THREE.Vector3) {
    this.mode = mode; this.flags = new Set(flags);
    this.held = null; this.placed.clear(); this.order = []; this.msg = ''; this.good = false;
    this.target = -1; this.tapeA = this.tapeB = null; this.recorded.clear(); this.qi = 0;
    this.done = this.flags.has(WHALE_FLAGS[mode]);
    this.phase = this.done ? 'done' : 'place';
    this.pending = null;
    if (mode === 'measure') {
      if (this.done) TARGETS.forEach((tg) => this.recorded.set(tg.id, tg.m));
      this.msg = this.done ? 'All measured! Your numbers are in the field notebook.' : 'Choose what to measure, then click where the tape starts and where it ends.';
    }
    if (mode === 'photos') {
      if (photo && !this.flags.has(photoFlag(photo))) {
        this.pending = photo; this.flash = 1;
        const others = FOSSILS.filter((f) => f.id !== photo).sort(() => Math.random() - 0.5).slice(0, 2).map((f) => f.id);
        this.pendingOpts = [photo, ...others].sort(() => Math.random() - 0.5);
        this.msg = 'Click! What did you photograph?';
        this.onSound?.('shutter');
      } else this.msg = photo ? 'You already have a photo of that one.' : 'Click a fossil on the cliff to photograph it with your phone.';
    }
    if (mode === 'cliff') {
      if (this.done) { LAYERS.forEach((l) => this.placed.set(l.id, l.id)); this.order = LAYERS.map((l) => l.id); }
      this.cardOrder = LAYERS.map((l) => l.id).sort(() => Math.random() - 0.5);
      this.msg = this.done ? 'You read the whole cliff!' : 'Each layer was once a different place. Pick up a card, then click the layer it describes. Look at the fossils for clues!';
    }
    if (mode === 'timeline') {
      if (this.done) WHALES.forEach((w) => this.placed.set(w.id, w.id));
      this.cardOrder = WHALES.map((w) => w.id).sort(() => Math.random() - 0.5);
      if (this.cardOrder.join() === WHALES.map((w) => w.id).join()) this.cardOrder.reverse();
      this.msg = this.done ? 'Your timeline is complete!' : 'Put each whale on the timeline. Clue: the longer ago a whale lived, the bigger its back legs were. Pick up a card, then click a spot.';
    }
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.draw(); this.drawX();
  }

  hide() { this.group.visible = false; }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 2.5); this.draw(); }
  }

  private px(point: THREE.Vector3): [number, number] {
    const p = this.top.mesh.worldToLocal(point.clone());
    return [(p.x / M + 0.5) * PX, (0.5 - p.y / ((M * PH) / PX)) * PH];
  }

  setHover(obj: THREE.Object3D | null, point: THREE.Vector3 | null) {
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
    let id = ''; let pt: [number, number] | null = null;
    if (obj === this.top.mesh && point) { pt = this.px(point); id = this.regions.find((r) => inside(r.r, pt![0], pt![1]))?.id ?? ''; }
    const tapeMoving = this.mode === 'measure' && this.tapeA && !this.tapeB;
    if (id !== this.hover || tapeMoving) { this.hover = id; this.hoverPt = pt; this.draw(); }
  }

  click(obj: THREE.Object3D, point: THREE.Vector3): 'close' | null {
    if (obj === this.x.mesh) return 'close';
    const [x, y] = this.px(point);
    const id = this.regions.find((r) => inside(r.r, x, y))?.id ?? '';
    if (id === 'close') return 'close';
    if (this.mode === 'measure') this.clickMeasure(id, x, y);
    else if (this.mode === 'photos') this.clickPhotos(id);
    else if (this.mode === 'cliff') this.clickCliff(id);
    else this.clickTimeline(id);
    this.draw();
    return null;
  }

  private say(text: string, good = false) { this.msg = text; this.good = good; }
  private finish(text: string) {
    this.phase = 'done'; this.done = true; this.say(text, true);
    this.onSound?.('fanfare'); this.onDone?.(this.mode);
  }

  /** A multiple-choice question; returns true once answered right. */
  private answer(q: Q, id: string): boolean | null {
    if (!id.startsWith('opt')) return null;
    const i = +id.slice(3);
    if (i === q.answer) { this.onSound?.('good'); return true; }
    this.onSound?.('bad'); this.say(`"${q.options[i]}" isn't right. Work it out step by step and try again!`); return false;
  }

  // ---------- measure ----------
  private clickMeasure(id: string, x: number, y: number) {
    if (this.done) return;
    if (id.startsWith('target')) { this.target = +id.slice(6); this.tapeA = this.tapeB = null; this.onSound?.('click'); this.say(`Measure ${TARGETS[this.target].name.toLowerCase()}: ${TARGETS[this.target].how}. Click where the tape starts.`); return; }
    if (this.recorded.size === TARGETS.length) {
      const q = MEASURE_QS[this.qi];
      const r = this.answer(q, id);
      if (r) { if (++this.qi >= MEASURE_QS.length) this.finish(`${q.why} You measured the whale like a real paleontologist! The measurements are in your backpack.`); else this.say(q.why, true); }
      return;
    }
    if (!inside([mx(0), my(0), PLAN.cols * SQ, PLAN.rows * SQ], x, y)) return;
    if (this.target < 0) { this.say('First choose what to measure with the buttons under the plan.'); return; }
    const m: [number, number] = [Math.round(((x - GX) / SQ) * 10) / 10, Math.round(((y - GY) / SQ) * 10) / 10];
    if (!this.tapeA || this.tapeB) { this.tapeA = m; this.tapeB = null; this.onSound?.('click'); this.say('Now click where the tape ends.'); return; }
    this.tapeB = m;
    const tg = TARGETS[this.target];
    const len = Math.hypot(m[0] - this.tapeA[0], m[1] - this.tapeA[1]);
    const near = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= TAPE_SLACK;
    const mirror = (p: [number, number]): [number, number] => [p[0], PLAN.spineY * 2 - p[1]];
    const ends = [[tg.a, tg.b], [mirror(tg.a), mirror(tg.b)]];
    const ok = ends.some(([a, b]) => (near(this.tapeA!, a) && near(m, b)) || (near(this.tapeA!, b) && near(m, a)));
    if (ok) {
      this.recorded.set(tg.id, tg.m); this.onSound?.('good');
      this.say(`The tape reads ${tg.m} m. ${tg.name} is ${tg.m} meters long. Recorded in the notebook!`, true);
      this.target = TARGETS.findIndex((q) => !this.recorded.has(q.id));
      if (this.target < 0) this.say('All three measured! Now answer the questions in the notebook.', true);
    } else { this.onSound?.('bad'); this.say(`The tape reads ${len.toFixed(1)} m, but that isn't quite ${tg.name.toLowerCase()}. Line it up ${tg.how}, then try again.`); }
  }

  // ---------- photos ----------
  private clickPhotos(id: string) {
    if (!this.pending || !id.startsWith('name')) return;
    const pick = id.slice(4);
    const f = FOSSILS.find((q) => q.id === this.pending)!;
    if (pick !== f.id) { this.onSound?.('bad'); this.say(`That isn't a ${FOSSILS.find((q) => q.id === pick)?.name.toLowerCase()}. Look at its shape again!`); return; }
    this.flags.add(photoFlag(f.id)); this.onPhoto?.(f.id); this.onSound?.('good'); this.pending = null;
    const n = FOSSILS.filter((q) => this.flags.has(photoFlag(q.id))).length;
    if (n === FOSSILS.length) this.finish(`${f.name}! ${f.fact} That's all six: your fossil field guide is complete and in your backpack.`);
    else this.say(`${f.name}! ${f.fact} (${n} of ${FOSSILS.length} photographed. Click another fossil on the cliff.)`, true);
  }

  // ---------- cliff ----------
  private clickCliff(id: string) {
    if (this.phase === 'done') return;
    if (this.phase === 'place') {
      if (id.startsWith('card')) { this.held = id.slice(4); this.onSound?.('click'); return; }
      if (id.startsWith('band') && this.held) {
        const band = id.slice(4);
        if (band === this.held) {
          this.placed.set(band, this.held); this.held = null; this.onSound?.('good');
          if (this.placed.size === LAYERS.length) { this.phase = 'order'; this.say('Every layer matched! Now number them: click the OLDEST layer first, then the next oldest, up to the youngest.', true); }
          else this.say('Right! That fits the fossils in that layer.', true);
        } else {
          const L = LAYERS.find((l) => l.id === band)!;
          this.onSound?.('bad'); this.say(`Look at the fossils in that layer: they show ${{ mangrove: 'tree roots in mud', coral: 'coral', shark: 'shark teeth', sanddollar: 'sand dollars' }[L.id]}. Which place fits?`);
        }
      }
      return;
    }
    if (this.phase === 'order' && id.startsWith('band')) {
      const band = id.slice(4);
      if (this.order.includes(band)) return;
      const want = LAYERS[this.order.length].id;
      if (band === want) {
        this.order.push(band); this.onSound?.('good');
        if (this.order.length === LAYERS.length) { this.phase = 'q'; this.say('Oldest at the bottom, youngest at the top. Last question!', true); }
      } else { this.onSound?.('bad'); this.say('Remember: each new layer settles on top of the ones before it. Which layer is deepest?'); }
      return;
    }
    if (this.phase === 'q') {
      const r = this.answer(CLIFF_Q, id);
      if (r) this.finish(`${CLIFF_Q.why} The layers tell a story: a muddy coast, then a warm shallow sea, then deeper water, then a sandy sea floor. Your chart is in your backpack.`);
    }
  }

  // ---------- timeline ----------
  private clickTimeline(id: string) {
    if (this.phase === 'done') return;
    if (this.phase === 'q') {
      const r = this.answer(TIMELINE_Q, id);
      if (r) this.finish(`${TIMELINE_Q.why} Your whale timeline is in your backpack.`);
      return;
    }
    if (id.startsWith('card')) { this.held = id.slice(4); for (const [s, c] of this.placed) if (c === this.held) this.placed.delete(s); this.onSound?.('click'); return; }
    if (id.startsWith('slot') && this.held) {
      const slot = id.slice(4);
      this.placed.set(slot, this.held); this.held = null; this.onSound?.('click');
      if (this.placed.size === WHALES.length) this.say('All five placed. Press "Check my timeline".');
      return;
    }
    if (id === 'check') {
      const wrong = WHALES.filter((w) => this.placed.get(w.id) !== w.id);
      if (!wrong.length) { this.phase = 'q'; this.onSound?.('good'); this.say('Perfect timeline! The back legs shrank over millions of years. One last question.', true); return; }
      for (const w of wrong) this.placed.delete(w.id);
      this.onSound?.('bad'); this.say(`${WHALES.length - wrong.length} of ${WHALES.length} are right. The wrong ones went back to the pile: compare their back legs and try again.`);
    }
  }

  // ---------- drawing ----------
  private pic(name: string): HTMLImageElement | null {
    let im = this.pics.get(name);
    if (!im) { im = new Image(); im.onload = () => this.group.visible && this.draw(); im.src = `${BASE}assets/${name}`; this.pics.set(name, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  private reg(r: Rect, id: string) { this.regions.push({ r, id }); return this.hover === id; }
  private button(ctx: CanvasRenderingContext2D, r: Rect, text: string, id: string, color = '#c98a2b', size = 30) {
    const h = this.reg(r, id);
    ctx.fillStyle = h ? '#f2c25a' : color; roundRect(ctx, ...r, 18); ctx.fill();
    ctx.fillStyle = h ? '#2a1a0c' : '#fff8e6'; ctx.font = `bold ${size}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = wrapText(ctx, text, r[2] - 24);
    lines.forEach((ln, i) => ctx.fillText(ln, r[0] + r[2] / 2, r[1] + r[3] / 2 + (i - (lines.length - 1) / 2) * size * 1.1));
    ctx.textAlign = 'left';
  }
  private title(ctx: CanvasRenderingContext2D, text: string, sub: string) {
    ctx.fillStyle = '#2a1a0c'; ctx.fillRect(0, 0, PX, 92);
    ctx.fillStyle = '#f2c25a'; ctx.font = `bold 44px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText(text, 36, 46);
    ctx.fillStyle = '#e8d6b0'; ctx.font = `26px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(sub, PX - 110, 48); ctx.textAlign = 'left';
  }
  private message(ctx: CanvasRenderingContext2D, r: Rect, size = 28) {
    ctx.fillStyle = this.good ? 'rgba(80,140,70,0.35)' : 'rgba(255,255,255,0.07)'; roundRect(ctx, ...r, 16); ctx.fill();
    ctx.fillStyle = this.good ? '#c9f5b8' : '#fff3d6'; ctx.font = `${size}px ${SANS}`; ctx.textBaseline = 'top';
    wrapText(ctx, this.msg, r[2] - 36).slice(0, Math.floor((r[3] - 20) / (size * 1.25))).forEach((ln, i) => ctx.fillText(ln, r[0] + 18, r[1] + 14 + i * size * 1.25));
    ctx.textBaseline = 'middle';
  }
  private questionBox(ctx: CanvasRenderingContext2D, q: Q, r: Rect, size = 28) {
    ctx.fillStyle = '#fff3d6'; ctx.font = `bold ${size}px ${SANS}`; ctx.textBaseline = 'top';
    const lines = wrapText(ctx, q.q, r[2]);
    lines.forEach((ln, i) => ctx.fillText(ln, r[0], r[1] + i * size * 1.25));
    ctx.textBaseline = 'middle';
    const y0 = r[1] + lines.length * size * 1.25 + 20;
    q.options.forEach((o, i) => this.button(ctx, [r[0], y0 + i * 92, r[2], 78], o, `opt${i}`, '#4f6f8f', 28));
  }
  /** A crop of the cliff picture (a fossil, as photographed). */
  private crop(ctx: CanvasRenderingContext2D, box: [number, number, number, number], x: number, y: number, w: number, h: number) {
    const im = this.pic('views/whales/cliff.jpg');
    if (!im) { ctx.fillStyle = '#6b5a45'; ctx.fillRect(x, y, w, h); return; }
    const bw = box[2] - box[0], bh = box[3] - box[1];
    const s = Math.max(w / bw, h / bh), sw = w / s, sh = h / s;
    ctx.drawImage(im, box[0] + (bw - sw) / 2, box[1] + (bh - sh) / 2, sw, sh, x, y, w, h);
  }

  private draw() {
    this.regions = [];
    this.top.draw((ctx) => {
      ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
      ctx.textBaseline = 'middle';
      if (this.mode === 'measure') this.drawMeasure(ctx);
      else if (this.mode === 'photos') this.drawPhotos(ctx);
      else if (this.mode === 'cliff') this.drawCliff(ctx);
      else this.drawTimeline(ctx);
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash})`; ctx.fillRect(0, 0, PX, PH); }
    });
  }
  private drawX() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hoverX)) return;
      ctx.fillStyle = this.hoverX ? '#e24a3a' : '#a8322a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(30, 30); ctx.lineTo(70, 70); ctx.moveTo(70, 30); ctx.lineTo(30, 70); ctx.stroke();
    });
  }

  // the dig plan: sand, string grid, and the skeleton as it lies in the trench (seen from above)
  private drawMeasure(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Measure the whale', 'Dig plan of the Basilosaurus · 1 square = 1 meter');
    const W = PLAN.cols * SQ, H = PLAN.rows * SQ;
    const sand = ctx.createLinearGradient(0, GY, 0, GY + H); sand.addColorStop(0, '#c99a5c'); sand.addColorStop(1, '#b5864c');
    ctx.fillStyle = sand; ctx.fillRect(GX, GY, W, H);
    ctx.strokeStyle = 'rgba(255,250,235,0.35)'; ctx.lineWidth = 1.5;
    for (let c = 0; c <= PLAN.cols; c++) { ctx.beginPath(); ctx.moveTo(mx(c), GY); ctx.lineTo(mx(c), GY + H); ctx.stroke(); }
    for (let r = 0; r <= PLAN.rows; r++) { ctx.beginPath(); ctx.moveTo(GX, my(r)); ctx.lineTo(GX + W, my(r)); ctx.stroke(); }
    ctx.fillStyle = '#e8d6b0'; ctx.font = `18px ${SANS}`; ctx.textAlign = 'center';
    for (let c = 0; c <= PLAN.cols; c += 2) ctx.fillText(`${c} m`, mx(c), GY - 16);
    ctx.textAlign = 'left';
    this.drawSkeleton(ctx);
    // the tape
    const a = this.tapeA, b = this.tapeB ?? (this.tapeA && this.hoverPt ? [Math.round(((this.hoverPt[0] - GX) / SQ) * 10) / 10, Math.round(((this.hoverPt[1] - GY) / SQ) * 10) / 10] as [number, number] : null);
    if (a) {
      ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.arc(mx(a[0]), my(a[1]), 9, 0, 7); ctx.fill();
      if (b) {
        ctx.strokeStyle = '#f5c518'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx(a[0]), my(a[1])); ctx.lineTo(mx(b[0]), my(b[1])); ctx.stroke();
        ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 2; const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0.5; d < len; d += 0.5) { const f = d / len, tx = mx(a[0] + (b[0] - a[0]) * f), ty = my(a[1] + (b[1] - a[1]) * f); ctx.beginPath(); ctx.arc(tx, ty, d % 1 === 0 ? 3 : 1.5, 0, 7); ctx.stroke(); }
        ctx.fillStyle = 'rgba(20,14,6,0.85)'; roundRect(ctx, mx(b[0]) + 12, my(b[1]) - 48, 150, 42, 10); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 28px ${SANS}`; ctx.fillText(`${len.toFixed(1)} m`, mx(b[0]) + 24, my(b[1]) - 27);
        ctx.lineCap = 'butt';
      }
    }
    this.reg([GX, GY, W, H], 'plan');
    // what to measure
    TARGETS.forEach((tg, i) => {
      const r: Rect = [GX + i * 365, GY + H + 30, 345, 84];
      const got = this.recorded.has(tg.id);
      this.button(ctx, r, got ? `✓ ${tg.name}` : tg.name, `target${i}`, got ? '#4f7a46' : i === this.target ? '#c98a2b' : '#6a5440', 28);
    });
    this.message(ctx, [GX, GY + H + 140, W, 230]);
    // field notebook
    const NX = 1150, NY = 120, NW = 410, NH = 850;
    ctx.fillStyle = '#f4ead2'; roundRect(ctx, NX, NY, NW, NH, 10); ctx.fill();
    ctx.fillStyle = '#c9b48a'; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc(NX - 2, NY + 30 + i * 52, 9, 0, 7); ctx.fill(); } // spiral down the left spine only
    ctx.fillStyle = INK; ctx.font = `bold 34px ${HAND}`; ctx.textBaseline = 'alphabetic'; ctx.fillText('Field notebook', NX + 34, NY + 52);
    ctx.font = `28px ${HAND}`; ctx.fillText('Basilosaurus, trench 1', NX + 34, NY + 90);
    TARGETS.forEach((tg, i) => {
      const v = this.recorded.get(tg.id);
      ctx.fillStyle = INK; ctx.font = `32px ${HAND}`;
      ctx.fillText(`${tg.name}:`, NX + 34, NY + 150 + i * 56);
      ctx.fillStyle = '#2b3a78'; ctx.fillText(v !== undefined ? `${v} m` : '____', NX + 280, NY + 150 + i * 56);
    });
    ctx.textBaseline = 'middle';
    if (this.recorded.size === TARGETS.length && !this.done) {
      const q = MEASURE_QS[this.qi];
      ctx.save(); ctx.fillStyle = '#3b2c1c'; roundRect(ctx, NX + 14, NY + 330, NW - 28, NH - 344, 14); ctx.fill(); ctx.restore();
      this.questionBox(ctx, q, [NX + 30, NY + 350, NW - 60, 300], 25);
    } else if (this.done) {
      ctx.fillStyle = '#2b3a78'; ctx.font = `30px ${HAND}`; ctx.textBaseline = 'alphabetic';
      ['0.5 m = 50 cm', '18 ÷ 1.5 = 12 skulls', '', 'Measured by the', 'Time Explorer!'].forEach((ln, i) => ctx.fillText(ln, NX + 34, NY + 360 + i * 46));
      ctx.textBaseline = 'middle';
    }
  }

  private drawSkeleton(ctx: CanvasRenderingContext2D) {
    const Y = PLAN.spineY;
    const bone = '#efe3c8', edge = '#7a5a34';
    ctx.lineJoin = 'round';
    // ribs (chest, 3 to 8 m)
    for (const [col, lw] of [[edge, 8], [bone, 5]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      for (let r = 3.1; r <= 8; r += 0.45) {
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(mx(r), my(Y)); ctx.quadraticCurveTo(mx(r + 0.35), my(Y + s * 0.6), mx(r + 0.55), my(Y + s * (r < 7 ? 1.05 : 0.8))); ctx.stroke();
        }
      }
    }
    // flippers
    for (const s of [-1, 1]) {
      ctx.fillStyle = bone; ctx.strokeStyle = edge; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(mx(3.4), my(Y + s * 1.25), SQ * 0.55, SQ * 0.22, s * 0.6, 0, 7); ctx.fill(); ctx.stroke();
    }
    // backbone: long vertebrae, smaller toward the tail
    for (let v = 2.55; v < 19; v += 0.34) {
      const size = v < 13 ? 1 : 1 - (v - 13) / 9;
      ctx.fillStyle = bone; ctx.strokeStyle = edge; ctx.lineWidth = 2;
      roundRect(ctx, mx(v), my(Y) - SQ * 0.16 * size, SQ * 0.28, SQ * 0.32 * size, 4); ctx.fill(); ctx.stroke();
    }
    // tiny back legs at 12.5 m (both sides)
    for (const s of [1, -1]) {
      ctx.lineCap = 'round';
      for (const [col, lw] of [[edge, 10], [bone, 6]] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(mx(12.5), my(Y + s * 0.1)); ctx.lineTo(mx(12.65), my(Y + s * 0.3)); ctx.lineTo(mx(12.8), my(Y + s * 0.5)); ctx.stroke();
        ctx.lineWidth = lw / 2.5; for (let t = -1; t <= 1; t++) { ctx.beginPath(); ctx.moveTo(mx(12.8), my(Y + s * 0.5)); ctx.lineTo(mx(12.8 + t * 0.07 + 0.08), my(Y + s * 0.64)); ctx.stroke(); }
      }
      ctx.lineCap = 'butt';
    }
    // a label so the tiny legs are easy to find
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx(12.9), my(Y + 0.75)); ctx.lineTo(mx(13.6), my(Y + 1.6)); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.font = `bold 20px ${SANS}`; ctx.fillText('tiny back legs!', mx(13.5), my(Y + 1.85));
    // skull: long snout, 1 to 2.5 m
    ctx.fillStyle = bone; ctx.strokeStyle = edge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx(1), my(Y)); ctx.lineTo(mx(2.1), my(Y - 0.32)); ctx.quadraticCurveTo(mx(2.55), my(Y - 0.3), mx(2.5), my(Y)); ctx.quadraticCurveTo(mx(2.55), my(Y + 0.3), mx(2.1), my(Y + 0.32)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4026'; ctx.beginPath(); ctx.ellipse(mx(2.05), my(Y - 0.12), 7, 5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(mx(2.05), my(Y + 0.12), 7, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fffaf0'; for (let t = 1.15; t < 2.0; t += 0.12) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(mx(t), my(Y + s * (t - 1) * 0.29)); ctx.lineTo(mx(t + 0.05), my(Y + s * ((t - 1) * 0.29 + 0.1))); ctx.lineTo(mx(t + 0.1), my(Y + s * (t - 1) * 0.29)); ctx.fill(); }
  }

  // photos: name the fossil just photographed, and the album of six
  private drawPhotos(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Fossil photo field guide', 'Wadi Al-Hitan: look, photograph, leave it in place');
    if (this.pending) {
      const f = FOSSILS.find((q) => q.id === this.pending)!;
      ctx.save(); ctx.translate(420, 470); ctx.rotate(-0.03);
      ctx.fillStyle = '#fbf8f0'; ctx.fillRect(-330, -300, 660, 640);
      this.crop(ctx, f.box, -300, -270, 600, 500);
      ctx.fillStyle = INK; ctx.font = `30px ${HAND}`; ctx.textAlign = 'center'; ctx.fillText('Photo: ???', 0, 290); ctx.textAlign = 'left';
      ctx.restore();
      ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 38px ${SANS}`; ctx.fillText('What did you photograph?', 830, 190);
      this.pendingOpts.forEach((id, i) => this.button(ctx, [830, 250 + i * 120, 680, 96], FOSSILS.find((q) => q.id === id)!.name, `name${id}`, '#4f6f8f', 34));
      this.message(ctx, [830, 640, 680, 280]);
      return;
    }
    const n = FOSSILS.filter((q) => this.flags.has(photoFlag(q.id))).length;
    FOSSILS.forEach((f, i) => {
      const x = 60 + (i % 3) * 360, y = 130 + Math.floor(i / 3) * 400;
      const got = this.flags.has(photoFlag(f.id));
      ctx.save(); ctx.translate(x + 160, y + 170); ctx.rotate(((i % 2) - 0.5) * 0.05);
      ctx.fillStyle = got ? '#fbf8f0' : 'rgba(255,255,255,0.08)'; ctx.fillRect(-160, -170, 320, 350);
      if (got) this.crop(ctx, f.box, -140, -150, 280, 250);
      else { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = `bold 90px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('?', 0, -20); }
      ctx.fillStyle = got ? INK : '#bfae90'; ctx.font = `30px ${HAND}`; ctx.textAlign = 'center';
      ctx.fillText(got ? f.name : 'not yet photographed', 0, 145);
      ctx.restore(); ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 34px ${SANS}`; ctx.fillText(`${n} of ${FOSSILS.length} photographed`, 1150, 170);
    this.message(ctx, [1130, 220, 430, 520], 28);
  }

  // cliff: the cross-section (youngest on top), the place cards, then numbering and a question
  private drawCliff(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Read the cliff layers', 'What was this place like, long ago?');
    const BX = 50, BW = 760, BH = 190, BY = 130;
    const top = [...LAYERS].reverse();
    top.forEach((L, i) => {
      const y = BY + i * BH;
      const hov = this.reg([BX, y, BW, BH - 6], `band${L.id}`);
      ctx.fillStyle = L.color; ctx.fillRect(BX, y, BW, BH - 6);
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2;
      for (let s = 20; s < BH - 6; s += 26) { ctx.beginPath(); ctx.moveTo(BX, y + s); ctx.bezierCurveTo(BX + 250, y + s - 6, BX + 500, y + s + 6, BX + BW, y + s); ctx.stroke(); }
      const f = FOSSILS.find((q) => q.id === L.fossil)!;
      ctx.save(); ctx.beginPath(); roundRect(ctx, BX + BW - 250, y + 16, 230, BH - 38, 14); ctx.clip(); this.crop(ctx, f.box, BX + BW - 250, y + 16, 230, BH - 38); ctx.restore();
      if (hov && (this.held || this.phase === 'order')) { ctx.strokeStyle = '#f7c95c'; ctx.lineWidth = 6; ctx.strokeRect(BX + 3, y + 3, BW - 6, BH - 12); }
      const placed = this.placed.get(L.id);
      if (placed) {
        ctx.fillStyle = 'rgba(255,248,230,0.92)'; roundRect(ctx, BX + 20, y + 40, 450, BH - 86, 12); ctx.fill();
        ctx.fillStyle = INK; ctx.font = `bold 25px ${SANS}`; ctx.textBaseline = 'top';
        wrapText(ctx, LAYERS.find((q) => q.id === placed)!.place, 410).slice(0, 2).forEach((ln, j) => ctx.fillText(ln, BX + 40, y + 56 + j * 32));
        ctx.textBaseline = 'middle';
      }
      const n = this.order.indexOf(L.id);
      if (n >= 0) {
        ctx.fillStyle = '#2b3a78'; ctx.beginPath(); ctx.arc(BX + BW - 290, y + BH / 2, 34, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `bold 36px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(String(n + 1), BX + BW - 290, y + BH / 2 + 2); ctx.textAlign = 'left';
      }
    });
    ctx.fillStyle = '#e8d6b0'; ctx.font = `22px ${SANS}`; ctx.fillText('▲ top of the cliff', BX, BY + 4 * BH + 10);
    const RX = 870, RW = 690;
    if (this.phase === 'place') {
      this.cardOrder.forEach((id, i) => {
        if ([...this.placed.values()].includes(id)) return;
        const L = LAYERS.find((q) => q.id === id)!;
        const r: Rect = [RX, 130 + i * 104, RW, 90];
        const hov = this.reg(r, `card${id}`);
        ctx.fillStyle = this.held === id ? '#f2c25a' : hov ? '#fff3d6' : '#f1e4c2'; roundRect(ctx, ...r, 14); ctx.fill();
        ctx.fillStyle = INK; ctx.font = `bold 27px ${SANS}`; ctx.fillText(L.place, RX + 24, r[1] + 46);
      });
      this.message(ctx, [RX, 560, RW, 300]);
    } else if (this.phase === 'q') {
      this.questionBox(ctx, CLIFF_Q, [RX, 140, RW, 400]);
      this.message(ctx, [RX, 700, RW, 200]);
    } else this.message(ctx, [RX, 140, RW, 400]);
  }

  // timeline: spots from 50 million years ago to today, and whale cards (drawn side views)
  private drawTimeline(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Whales go back to the sea', 'A timeline of whale ancestors');
    const SX = 50, SW = 290, SG = 12, SY = 150, SH = 300;
    ctx.strokeStyle = '#e8d6b0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(SX, SY + SH + 40); ctx.lineTo(SX + 5 * (SW + SG), SY + SH + 40); ctx.stroke();
    ctx.fillStyle = '#e8d6b0'; ctx.beginPath(); ctx.moveTo(SX + 5 * (SW + SG) + 10, SY + SH + 40); ctx.lineTo(SX + 5 * (SW + SG) - 14, SY + SH + 28); ctx.lineTo(SX + 5 * (SW + SG) - 14, SY + SH + 52); ctx.fill();
    WHALES.forEach((w, i) => {
      const r: Rect = [SX + i * (SW + SG), SY, SW, SH];
      const hov = this.reg(r, `slot${w.id}`);
      ctx.strokeStyle = hov && this.held ? '#f7c95c' : 'rgba(232,214,176,0.5)'; ctx.lineWidth = hov && this.held ? 5 : 3; ctx.setLineDash([12, 8]); roundRect(ctx, ...r, 16); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 26px ${SANS}`; ctx.textAlign = 'center';
      ctx.fillText(w.mya ? `${w.mya} million` : 'Today', r[0] + SW / 2, SY + SH + 76); if (w.mya) ctx.fillText('years ago', r[0] + SW / 2, SY + SH + 106);
      ctx.textAlign = 'left';
      const c = this.placed.get(w.id);
      if (c) this.whaleCard(ctx, c, [r[0] + 8, r[1] + 8, SW - 16, SH - 16], false);
    });
    ctx.fillStyle = '#e8d6b0'; ctx.font = `22px ${SANS}`; ctx.fillText('older', SX, SY + SH + 140); ctx.textAlign = 'right'; ctx.fillText('newer', SX + 5 * (SW + SG) - 10, SY + SH + 140); ctx.textAlign = 'left';
    if (this.phase === 'q') { this.questionBox(ctx, TIMELINE_Q, [SX, 640, 860, 300], 27); this.message(ctx, [960, 640, 600, 300]); return; }
    if (this.phase === 'done') { this.message(ctx, [SX, 640, 1500, 300]); return; }
    const loose = this.cardOrder.filter((id) => ![...this.placed.values()].includes(id));
    loose.forEach((id, i) => this.whaleCard(ctx, id, [SX + i * 205, 640, 190, 250], true));
    if (this.placed.size === WHALES.length) this.button(ctx, [1100, 640, 460, 90], 'Check my timeline', 'check', '#6aa85a');
    this.message(ctx, [1100, this.placed.size === WHALES.length ? 750 : 640, 460, this.placed.size === WHALES.length ? 200 : 300], 26);
  }

  private whaleCard(ctx: CanvasRenderingContext2D, id: string, r: Rect, pickable: boolean) {
    const w = WHALES.find((q) => q.id === id)!;
    const hov = this.reg(r, `card${id}`) && pickable;
    ctx.fillStyle = this.held === id ? '#f2c25a' : hov ? '#fff3d6' : '#f1e4c2'; roundRect(ctx, ...r, 14); ctx.fill();
    const [x, y, W, H] = r;
    const big = W > 220;
    ctx.fillStyle = INK; ctx.font = `bold ${big ? 28 : 23}px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(w.name, x + W / 2, y + 28); ctx.textAlign = 'left';
    this.drawAnimal(ctx, w.front, w.back, x + W / 2, y + H * 0.34, W * 0.85);
    // how big the back legs are
    const by = y + H * 0.6, bw = W - 30;
    ctx.fillStyle = 'rgba(59,36,18,0.15)'; ctx.fillRect(x + 15, by, bw, 14);
    ctx.fillStyle = '#b5652a'; ctx.fillRect(x + 15, by, bw * w.back, 14);
    ctx.fillStyle = '#7a4a1a'; ctx.font = `bold ${big ? 18 : 16}px ${SANS}`; ctx.textBaseline = 'top';
    ctx.fillText(w.back ? `back legs ${Math.round(w.back * 100)}%` : 'no back legs', x + 15, by + 18);
    ctx.fillStyle = '#5a4026'; ctx.font = `${big ? 19 : 16}px ${SANS}`;
    wrapText(ctx, w.note, W - 24).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, x + 12, by + 46 + i * (big ? 23 : 19)));
    ctx.textBaseline = 'middle';
  }

  /** A side view: body, head, tail, and legs whose size shows how much each whale still walked. */
  private drawAnimal(ctx: CanvasRenderingContext2D, front: number, back: number, cx: number, cy: number, w: number) {
    const sea = back < 0.5;
    const L = w * (sea ? 0.34 : 0.26), Hh = w * 0.085, leg = w * 0.3;
    const legY = cy + Hh * 0.4;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#46525e';
    // legs (land animals) or a front flipper (sea whales)
    if (front >= 0.5) { ctx.lineWidth = w * 0.05; for (const dx of [-0.75, -0.5]) { ctx.beginPath(); ctx.moveTo(cx + L * dx, legY); ctx.lineTo(cx + L * dx - 2, legY + leg * front); ctx.stroke(); } }
    else { ctx.fillStyle = '#56636f'; ctx.beginPath(); ctx.ellipse(cx - L * 0.55, cy + Hh * 1.2, w * 0.08, w * 0.028, 0.55, 0, 7); ctx.fill(); }
    if (back > 0) {
      ctx.lineWidth = Math.max(3, w * 0.05 * Math.max(back, 0.45));
      for (const dx of [0.5, 0.72]) { ctx.beginPath(); ctx.moveTo(cx + L * dx, legY); ctx.lineTo(cx + L * dx + 2, legY + leg * back); ctx.stroke(); }
    }
    ctx.lineCap = 'butt';
    // body, head and eye
    ctx.fillStyle = '#6d7f8f'; ctx.strokeStyle = '#3b4652'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, L, Hh, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx - L - w * 0.06, cy - Hh * 0.3, w * 0.09, Hh * 0.6, -0.1, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d2530'; ctx.beginPath(); ctx.arc(cx - L - w * 0.06, cy - Hh * 0.5, 2.5, 0, 7); ctx.fill();
    // tail: thin on land animals, a fluke on sea whales
    ctx.fillStyle = '#6d7f8f';
    if (sea) { ctx.beginPath(); ctx.moveTo(cx + L * 0.95, cy); ctx.lineTo(cx + L * 1.35, cy - Hh * 1.1); ctx.lineTo(cx + L * 1.22, cy); ctx.lineTo(cx + L * 1.35, cy + Hh * 1.1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else { ctx.strokeStyle = '#4f5d6a'; ctx.lineWidth = Math.max(3, w * 0.025); ctx.beginPath(); ctx.moveTo(cx + L * 0.9, cy - Hh * 0.2); ctx.quadraticCurveTo(cx + L * 1.4, cy - Hh * 0.3, cx + L * 1.6, cy + Hh * 1.2); ctx.stroke(); }
  }
}
