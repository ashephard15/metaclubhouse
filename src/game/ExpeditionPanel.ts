import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';
import { SPECIMENS, TRAY, LAYER_FOSSILS, LAYER_DECK, LAYER_MATH, NOTE_TEXT, JOURNAL, CODE, DIALS } from '../data/expedition';

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';
const INK = '#3b2412';

export type ExpMode = 'labels' | 'layers' | 'note' | 'journal' | 'cabinet' | 'trunk' | 'letter' | 'book';
/** What the panel needs to know about the player's progress. */
export interface ExpState {
  /** Specimens whose display case has been examined (their labels can be read). */
  readable: Set<string>;
  /** Parts already solved (labels, layers, note, journal, open). */
  solved: Set<string>;
}

type Rect = [number, number, number, number];
type Region = { r: Rect; id: string };
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

/**
 * The close-ups for "The Mystery of the Missing Expedition Key":
 *  labels  the curator's specimen drawer: put each lost label under its fossil
 *  layers  a cross-section of rock: put each specimen in its layer (youngest on top), then a subtraction
 *  note    the curator's note found under the bench
 *  journal the curator's journal with a division problem
 *  cabinet a ring lock with four fossil dials (like a cryptex)
 * Everything is drawn on one canvas; clicks arrive as points and are matched to regions.
 */
export class ExpeditionPanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private mode: ExpMode = 'labels';
  private st: ExpState = { readable: new Set(), solved: new Set() };
  private regions: Region[] = [];
  private hover = '';
  private hoverX = false;
  private pics = new Map<string, HTMLImageElement>();
  private t = 0;
  // labels / layers: which card is in your hand, and where each card sits (slot index → card id)
  private held: string | null = null;
  private placed: (string | null)[] = [null, null, null, null];
  private wrong = new Set<number>();
  private msg = '';
  private msgGood = false;
  private phase: 'place' | 'math' | 'done' = 'place';
  private picked = -1;
  // cabinet
  private dials = [0, 0, 0, 0];
  private opened = 0; // opening animation 0 → 1
  /** Sound hooks. */
  onSound: ((s: 'click' | 'good' | 'bad' | 'fanfare') => void) | null = null;
  /** A part was solved (labels, layers, note, journal, open). */
  onSolved: ((part: string) => void) | null = null;

  constructor() {
    this.top.mesh.userData.expAction = 'canvas';
    this.x.mesh.userData.expAction = 'close';
    this.x.mesh.position.set((PX / 2 - 44) * k, (PH / 2 - 44) * k, 0.003);
    this.group.add(this.top.mesh, this.x.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get openMode() { return this.mode; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.top.mesh] : []; }

  open(mode: ExpMode, st: ExpState, position: THREE.Vector3, forward: THREE.Vector3) {
    this.mode = mode; this.st = st;
    this.held = null; this.placed = [null, null, null, null]; this.wrong.clear(); this.picked = -1;
    this.phase = 'place'; this.msgGood = false; this.opened = 0;
    if (mode === 'labels' && st.solved.has('labels')) { this.placed = TRAY.slice(); this.phase = 'done'; }
    if (mode === 'layers' && st.solved.has('layers')) { this.placed = LAYER_FOSSILS.map((f) => f.id); this.phase = 'done'; }
    if (mode === 'journal' && st.solved.has('journal')) this.phase = 'done';
    if (mode === 'cabinet' && st.solved.has('open')) { this.dials = CODE.slice(); this.phase = 'done'; this.opened = 1; }
    this.msg = {
      labels: this.phase === 'done' ? 'All the labels are back where they belong.' : 'Pick up a label, then click the specimen it belongs to.',
      layers: this.phase === 'done' ? 'Every specimen is in its layer.' : 'Pick up a specimen card, then click the rock layer it came from.',
      note: '', journal: '',
      cabinet: this.phase === 'done' ? 'The cabinet is open.' : 'Set the four dials, then turn the handle.',
      trunk: st.solved.has('trunk') ? 'The map is in your backpack.' : 'The golden key turns with a heavy clunk, and the lid creaks open!',
      letter: '', book: '',
    }[mode];
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawAll();
    if (mode === 'note' && !st.solved.has('note')) this.onSolved?.('note');
  }

  hide() { this.group.visible = false; }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    if (this.mode === 'cabinet' && this.phase === 'done' && this.opened < 1) { this.opened = Math.min(1, this.opened + dt * 0.8); this.drawTop(); }
  }

  /** Canvas pixel under a world point on the panel. */
  private px(point: THREE.Vector3): [number, number] {
    const p = this.top.mesh.worldToLocal(point.clone());
    return [(p.x / M + 0.5) * PX, (0.5 - p.y / ((M * PH) / PX)) * PH];
  }

  setHover(obj: THREE.Object3D | null, point: THREE.Vector3 | null) {
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
    let id = '';
    if (obj === this.top.mesh && point) { const [x, y] = this.px(point); id = this.regions.find((r) => inside(r.r, x, y))?.id ?? ''; }
    if (id !== this.hover) { this.hover = id; this.drawTop(); }
  }

  /** Returns 'close' when the ✕ (or a closing button) was pressed. */
  click(obj: THREE.Object3D, point: THREE.Vector3): 'close' | 'radio' | null {
    if (obj === this.x.mesh) return 'close';
    const [x, y] = this.px(point);
    const id = this.regions.find((r) => inside(r.r, x, y))?.id;
    if (!id) return null;
    if (id === 'letter' || id === 'book') {
      this.onSound?.('click'); this.mode = id;
      if (!this.st.solved.has(id)) { this.st.solved.add(id); this.onSolved?.(id); }
      this.drawAll(); return null;
    }
    if (id === 'totrunk') { this.onSound?.('click'); this.mode = 'trunk'; this.drawAll(); return null; }
    if (id === 'radio') { this.onSound?.('click'); return 'radio'; }
    if (id === 'takeradio' || id === 'takecanteen') {
      const part = id === 'takeradio' ? 'radio' : 'canteen';
      this.st.solved.add(part); this.onSound?.('good'); this.onSolved?.(part); this.drawAll(); return null;
    }
    if (id === 'takemap') { this.st.solved.add('trunk'); this.onSound?.('good'); this.onSolved?.('trunk'); return 'close'; }
    if (id === 'take') { this.st.solved.add('key'); this.onSound?.('good'); this.onSolved?.('key'); return 'close'; }
    if (id === 'done') return 'close';
    if (this.mode === 'labels' || this.mode === 'layers') this.clickPlace(id);
    else if (this.mode === 'journal') this.clickJournal(id);
    else if (this.mode === 'cabinet') this.clickCabinet(id);
    this.drawTop();
    return null;
  }

  // ---------- labels and layers: pick up a card, put it in a slot ----------
  private cardIds() { return this.mode === 'labels' ? SPECIMENS.map((s) => s.id) : LAYER_DECK.slice(); }
  private correct() { return this.mode === 'labels' ? TRAY : LAYER_FOSSILS.map((f) => f.id); }

  private clickPlace(id: string) {
    if (this.phase === 'math') { this.clickMath(id, LAYER_MATH, 'layers'); return; }
    if (this.phase === 'done') return;
    if (id.startsWith('card:')) {
      const c = id.slice(5);
      if (this.mode === 'labels' && !this.st.readable.has(c)) {
        const sp = SPECIMENS.find((s) => s.id === c)!;
        this.msg = `This label is too smudged to read. Examine the fossil in ${sp.where} first.`; this.msgGood = false;
        this.onSound?.('bad');
        return;
      }
      this.held = this.held === c ? null : c;
      this.msg = this.held ? 'Now click where it belongs.' : 'Pick up a card.'; this.msgGood = false;
      this.onSound?.('click');
    } else if (id.startsWith('slot:')) {
      const i = +id.slice(5);
      if (this.held) {
        const from = this.placed.indexOf(this.held);
        if (from >= 0) this.placed[from] = null;
        this.placed[i] = this.held; this.held = null; this.wrong.delete(i);
        this.onSound?.('click');
        this.msg = this.placed.every(Boolean) ? 'All placed! Press Check when you are sure.' : 'Good. Pick up the next card.';
      } else if (this.placed[i]) { // take it back
        this.held = this.placed[i]; this.placed[i] = null; this.wrong.delete(i);
        this.onSound?.('click');
        this.msg = 'Picked it up again. Click where it belongs.';
      }
      this.msgGood = false;
    } else if (id === 'check') {
      const right = this.correct();
      this.wrong = new Set(this.placed.map((p, i) => (p === right[i] ? -1 : i)).filter((i) => i >= 0));
      if (!this.wrong.size) {
        this.onSound?.('good');
        if (this.mode === 'labels') {
          this.phase = 'done'; this.msgGood = true;
          this.msg = 'Every label matches! Inside the drawer the curator scratched a message: "Dial 1 = the number of lobes on a trilobite." A trilobite has 3 lobes, so dial 1 is 3.';
          this.onSolved?.('labels');
        } else {
          this.phase = 'math'; this.msgGood = true; this.picked = -1;
          this.msg = 'Youngest on top, oldest at the bottom: that is how layers pile up!';
        }
      } else {
        this.onSound?.('bad'); this.msgGood = false;
        this.msg = `${this.wrong.size === 1 ? 'One card is' : `${this.wrong.size} cards are`} in the wrong place (marked in red). Move ${this.wrong.size === 1 ? 'it' : 'them'} and check again.`;
      }
    }
  }

  private clickMath(id: string, q: { options: string[]; answer: number; right: string; wrong: string }, part: string) {
    if (!id.startsWith('opt:')) return;
    const i = +id.slice(4);
    this.picked = i;
    if (i === q.answer) { this.onSound?.('good'); this.phase = 'done'; this.msg = q.right; this.msgGood = true; this.onSolved?.(part); }
    else { this.onSound?.('bad'); this.msg = q.wrong; this.msgGood = false; }
  }

  private clickJournal(id: string) {
    if (this.phase !== 'done') this.clickMath(id, JOURNAL, 'journal');
  }

  private clickCabinet(id: string) {
    if (this.phase === 'done') return;
    if (id.startsWith('up:') || id.startsWith('dn:')) {
      const i = +id.slice(3);
      this.dials[i] = (this.dials[i] + (id.startsWith('up:') ? 1 : 9)) % 10;
      this.onSound?.('click'); this.msg = 'Set the four dials, then turn the handle.'; this.msgGood = false;
    } else if (id === 'turn') {
      if (this.dials.every((d, i) => d === CODE[i])) {
        this.phase = 'done'; this.opened = 0; this.msgGood = true;
        this.msg = 'Click... clunk! The rings line up and the cabinet doors swing open.';
        this.onSound?.('fanfare'); this.onSolved?.('open');
      } else {
        this.onSound?.('bad'); this.msgGood = false;
        this.msg = 'The handle will not turn. Check your clue notebook: each dial\'s symbol tells you which clue it uses.';
      }
    }
  }

  // ---------- drawing ----------
  private pic(name: string): HTMLImageElement | null {
    let im = this.pics.get(name);
    if (!im) { im = new Image(); im.onload = () => this.group.visible && this.drawTop(); im.src = `${BASE}assets/${name}`; this.pics.set(name, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  private fit(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, h: number) {
    const im = this.pic(name);
    if (!im) return;
    const s = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    ctx.drawImage(im, x + (w - im.naturalWidth * s) / 2, y + (h - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
  }

  private drawAll() { this.drawTop(); this.drawX(); }
  private drawX() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hoverX)) return;
      ctx.fillStyle = this.hoverX ? '#e24a3a' : '#a8322a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(30, 30); ctx.lineTo(70, 70); ctx.moveTo(70, 30); ctx.lineTo(30, 70); ctx.stroke();
    });
  }

  private reg(r: Rect, id: string) { this.regions.push({ r, id }); return this.hover === id; }

  private button(ctx: CanvasRenderingContext2D, r: Rect, text: string, id: string, color = '#c98a2b') {
    const h = this.reg(r, id);
    ctx.fillStyle = h ? '#f2c25a' : color; roundRect(ctx, r[0], r[1], r[2], r[3], 22); ctx.fill();
    ctx.strokeStyle = '#5a3810'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#2b1a05'; ctx.font = `bold ${Math.min(38, r[3] * 0.45)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, r[0] + r[2] / 2, r[1] + r[3] / 2 + 2); ctx.textAlign = 'left';
  }

  private message(ctx: CanvasRenderingContext2D, r: Rect, size = 30) {
    if (!this.msg) return;
    ctx.fillStyle = this.msgGood ? 'rgba(46,110,60,0.92)' : 'rgba(40,26,12,0.85)'; roundRect(ctx, r[0], r[1], r[2], r[3], 18); ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.font = `${size}px ${SANS}`; ctx.textBaseline = 'middle';
    const lines = wrapText(ctx, this.msg, r[2] - 40).slice(0, Math.floor(r[3] / (size * 1.25)));
    lines.forEach((l, i) => ctx.fillText(l, r[0] + 20, r[1] + r[3] / 2 + (i - (lines.length - 1) / 2) * size * 1.25));
  }

  private title(ctx: CanvasRenderingContext2D, text: string, sub: string) {
    ctx.fillStyle = '#2a1a0c'; ctx.fillRect(0, 0, PX, 92);
    ctx.fillStyle = '#f2c25a'; ctx.font = `bold 44px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText(text, 36, 46);
    ctx.fillStyle = '#e8d6b0'; ctx.font = `26px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(sub, PX - 110, 48); ctx.textAlign = 'left';
  }

  private drawTop() {
    this.regions = [];
    this.top.draw((ctx) => {
      ctx.textBaseline = 'middle';
      if (this.mode === 'labels') this.drawLabels(ctx);
      else if (this.mode === 'layers') this.drawLayers(ctx);
      else if (this.mode === 'note') this.drawNote(ctx);
      else if (this.mode === 'journal') this.drawJournal(ctx);
      else if (this.mode === 'trunk') this.drawTrunk(ctx);
      else if (this.mode === 'letter') this.drawLetter(ctx);
      else if (this.mode === 'book') this.drawBook(ctx);
      else this.drawCabinet(ctx);
    });
  }

  private paper(ctx: CanvasRenderingContext2D, r: Rect) {
    ctx.fillStyle = '#efe1bd'; roundRect(ctx, r[0], r[1], r[2], r[3], 10); ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,30,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  }

  private drawLabels(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#3b4a55'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, 'Fossil Detective', 'The curator\'s specimen drawer');
    // the drawer: light wood frame with four blue-felt compartments
    const D: Rect = [36, 112, 980, 860];
    ctx.fillStyle = '#d9b07a'; roundRect(ctx, D[0], D[1], D[2], D[3], 14); ctx.fill();
    ctx.strokeStyle = '#a77a43'; ctx.lineWidth = 6; ctx.stroke();
    const cw = (D[2] - 60) / 2, ch = (D[3] - 60) / 2;
    TRAY.forEach((sid, i) => {
      const sp = SPECIMENS.find((s) => s.id === sid)!;
      const cx = D[0] + 20 + (i % 2) * (cw + 20), cy = D[1] + 20 + Math.floor(i / 2) * (ch + 20);
      ctx.fillStyle = '#8fa6b8'; roundRect(ctx, cx, cy, cw, ch, 8); ctx.fill();
      this.fit(ctx, sp.img, cx + 30, cy + 20, cw - 60, ch - 140);
      ctx.fillStyle = '#2a3a46'; ctx.font = `bold 24px ${SANS}`; ctx.fillText(`No. ${sp.no}`, cx + 16, cy + 26);
      // label slot
      const s: Rect = [cx + 24, cy + ch - 104, cw - 48, 86];
      const hov = this.reg(s, `slot:${i}`);
      const lab = this.placed[i];
      if (lab) this.labelCard(ctx, s, lab, this.wrong.has(i) ? 'wrong' : this.phase === 'done' ? 'right' : hov ? 'hover' : 'plain', true);
      else {
        ctx.setLineDash([12, 10]); ctx.strokeStyle = hov && this.held ? '#f2c25a' : 'rgba(30,40,50,0.6)'; ctx.lineWidth = 4;
        roundRect(ctx, s[0], s[1], s[2], s[3], 10); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(30,40,50,0.6)'; ctx.font = `24px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('label goes here', s[0] + s[2] / 2, s[1] + s[3] / 2); ctx.textAlign = 'left';
      }
    });
    // labels in hand
    const loose = this.cardIds().filter((c) => !this.placed.includes(c));
    ctx.fillStyle = '#f2e6c8'; ctx.font = `bold 30px ${SANS}`; ctx.fillText(this.phase === 'done' ? 'Solved!' : 'Lost labels', 1050, 136);
    loose.forEach((c, i) => {
      const r: Rect = [1050, 166 + i * 150, 500, 132];
      const hov = this.reg(r, `card:${c}`);
      this.labelCard(ctx, r, c, this.held === c ? 'held' : hov ? 'hover' : 'plain', false);
    });
    if (this.phase === 'place' && this.placed.every(Boolean)) this.button(ctx, [1050, 790, 500, 76], '✓ Check the labels', 'check');
    if (this.phase === 'done') this.button(ctx, [1050, 790, 500, 76], 'Close the drawer', 'done', '#6aa85a');
    if (this.phase === 'done') this.message(ctx, [1050, 170, 516, 600], 32);
    else this.message(ctx, [1050, 880, 516, 100], 24);
  }

  private labelCard(ctx: CanvasRenderingContext2D, r: Rect, id: string, look: 'plain' | 'hover' | 'held' | 'wrong' | 'right', small: boolean) {
    const sp = SPECIMENS.find((s) => s.id === id)!;
    const readable = this.st.readable.has(id) || this.phase === 'done';
    ctx.fillStyle = look === 'held' ? '#fff3c4' : look === 'wrong' ? '#f3c0b4' : look === 'right' ? '#d2efc6' : '#f4ead2';
    roundRect(ctx, r[0], r[1], r[2], r[3], 10); ctx.fill();
    ctx.strokeStyle = look === 'held' || look === 'hover' ? '#e0a22a' : look === 'wrong' ? '#c0392b' : '#8a6a3a'; ctx.lineWidth = look === 'held' ? 7 : 4; ctx.stroke();
    ctx.fillStyle = INK;
    if (!readable) {
      ctx.save(); ctx.filter = 'blur(5px)'; ctx.font = `bold 34px ${SANS}`; ctx.fillText('Xxxxxxxx', r[0] + 20, r[1] + 36); ctx.restore();
      ctx.font = `italic 22px ${SANS}`; ctx.fillStyle = '#7a5a2a';
      wrapText(ctx, `Smudged. Examine the fossil in ${sp.where}.`, r[2] - 40).slice(0, 2).forEach((l, i) => ctx.fillText(l, r[0] + 20, r[1] + 76 + i * 28));
      return;
    }
    ctx.font = `bold ${small ? 30 : 34}px ${SANS}`; ctx.fillText(sp.label, r[0] + 20, r[1] + (small ? r[3] / 2 : 36));
    if (!small) {
      ctx.font = `22px ${SANS}`; ctx.fillStyle = '#4a3218';
      wrapText(ctx, `"${sp.clue}"`, r[2] - 40).slice(0, 2).forEach((l, i) => ctx.fillText(l, r[0] + 20, r[1] + 76 + i * 28));
    }
  }

  private drawLayers(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#33261a'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, 'Secrets Beneath the Sand', 'Rock layers: youngest on top');
    const L: Rect = [36, 112, 980, 860];
    // the surface today
    ctx.fillStyle = '#7fb24a'; ctx.fillRect(L[0], L[1], L[2], 40);
    ctx.fillStyle = '#eadfc2'; ctx.font = `bold 24px ${SANS}`; ctx.fillText('Surface today', L[0] + 16, L[1] + 21);
    const bands = ['#d8b56a', '#b55b33', '#9a9488', '#e5dcc6'];
    const bh = (L[3] - 40) / 4;
    bands.forEach((col, i) => {
      const y = L[1] + 40 + i * bh;
      ctx.fillStyle = col; ctx.fillRect(L[0], y, L[2], bh);
      // speckles and a wavy top edge
      let seed = i * 97 + 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let n = 0; n < 70; n++) { ctx.beginPath(); ctx.ellipse(L[0] + rnd() * L[2], y + rnd() * bh, 3 + rnd() * 9, 2 + rnd() * 4, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(40,25,10,0.5)'; ctx.lineWidth = 3; ctx.beginPath();
      for (let x = 0; x <= L[2]; x += 20) ctx.lineTo(L[0] + x, y + Math.sin(x / 70 + i) * 4); ctx.stroke();
      ctx.fillStyle = 'rgba(30,18,6,0.8)'; ctx.font = `bold 30px ${SANS}`; ctx.fillText(`Layer ${i + 1}`, L[0] + 20, y + bh / 2);
      const s: Rect = [L[0] + 220, y + 14, 520, bh - 28];
      const hov = this.reg(s, `slot:${i}`);
      const f = LAYER_FOSSILS.find((q) => q.id === this.placed[i]);
      if (f) this.fossilCard(ctx, s, f.id, this.wrong.has(i) ? 'wrong' : this.phase !== 'place' ? 'right' : hov ? 'hover' : 'plain');
      else {
        ctx.setLineDash([12, 10]); ctx.strokeStyle = hov && this.held ? '#fff2b0' : 'rgba(30,18,6,0.55)'; ctx.lineWidth = 4;
        roundRect(ctx, s[0], s[1], s[2], s[3], 12); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    ctx.fillStyle = 'rgba(30,18,6,0.85)'; ctx.font = `bold 22px ${SANS}`;
    ctx.save(); ctx.translate(L[0] + L[2] - 34, L[1] + L[3] / 2 + 20); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('deeper  →  older', 0, 0); ctx.restore();
    // right column
    if (this.phase === 'place') {
      ctx.fillStyle = '#f2e6c8'; ctx.font = `bold 30px ${SANS}`; ctx.fillText('Research cards', 1050, 136);
      const loose = this.cardIds().filter((c) => !this.placed.includes(c));
      loose.forEach((c, i) => {
        const r: Rect = [1050, 166 + i * 150, 500, 132];
        const hov = this.reg(r, `card:${c}`);
        this.fossilCard(ctx, r, c, this.held === c ? 'held' : hov ? 'hover' : 'plain');
      });
      if (this.placed.every(Boolean)) this.button(ctx, [1050, 790, 500, 76], '✓ Submit findings', 'check');
      this.message(ctx, [1050, 880, 516, 100], 24);
    } else {
      // the subtraction for dial 2
      this.paper(ctx, [1040, 112, 530, 300]);
      ctx.fillStyle = INK; ctx.font = `28px ${HAND}`;
      wrapText(ctx, LAYER_MATH.text, 490).slice(0, 7).forEach((l, i) => ctx.fillText(l, 1060, 146 + i * 36));
      ctx.font = `bold 26px ${SANS}`; ctx.fillStyle = '#f2e6c8';
      wrapText(ctx, LAYER_MATH.question, 520).forEach((l, i) => ctx.fillText(l, 1044, 440 + i * 32));
      LAYER_MATH.options.forEach((o, i) => {
        const r: Rect = [1044, 500 + i * 76, 520, 64];
        const col = this.phase === 'done' && i === LAYER_MATH.answer ? '#6aa85a' : this.picked === i && i !== LAYER_MATH.answer ? '#c0604a' : '#c98a2b';
        this.button(ctx, r, o, this.phase === 'done' ? `x${i}` : `opt:${i}`, col);
      });
      this.message(ctx, [1044, 736, 520, 150], 24);
      if (this.phase === 'done') this.button(ctx, [1044, 900, 520, 66], 'Done', 'done', '#6aa85a');
    }
  }

  private fossilCard(ctx: CanvasRenderingContext2D, r: Rect, id: string, look: 'plain' | 'hover' | 'held' | 'wrong' | 'right') {
    const f = LAYER_FOSSILS.find((q) => q.id === id)!;
    ctx.fillStyle = look === 'held' ? '#fff3c4' : look === 'wrong' ? '#f3c0b4' : look === 'right' ? '#d2efc6' : '#f4ead2';
    roundRect(ctx, r[0], r[1], r[2], r[3], 12); ctx.fill();
    ctx.strokeStyle = look === 'held' || look === 'hover' ? '#e0a22a' : look === 'wrong' ? '#c0392b' : '#8a6a3a'; ctx.lineWidth = look === 'held' ? 7 : 4; ctx.stroke();
    this.fit(ctx, f.img, r[0] + 10, r[1] + 8, r[3] * 1.3, r[3] - 16);
    ctx.fillStyle = INK; ctx.font = `bold 32px ${SANS}`; ctx.fillText(f.name, r[0] + r[3] * 1.3 + 30, r[1] + r[3] * 0.36);
    ctx.font = `26px ${SANS}`; ctx.fillStyle = '#5a3a18'; ctx.fillText(`${f.age} million years old`, r[0] + r[3] * 1.3 + 30, r[1] + r[3] * 0.7);
  }

  private drawNote(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, 'A note under the bench', 'Found it!');
    ctx.save(); ctx.translate(PX / 2, 540); ctx.rotate(-0.025);
    this.paper(ctx, [-520, -380, 1040, 700]);
    ctx.fillStyle = 'rgba(200,170,110,0.35)'; ctx.fillRect(-60, -400, 120, 46); // tape
    ctx.fillStyle = INK; ctx.font = `42px ${HAND}`;
    let y = -320;
    for (const l of wrapText(ctx, NOTE_TEXT, 960)) { ctx.fillText(l, -480, y); y += l ? 56 : 30; }
    this.fit(ctx, 'cutouts/ammonite.png', 330, 130, 160, 160);
    ctx.restore();
    this.button(ctx, [PX / 2 - 200, 900, 400, 74], 'Keep the note', 'done', '#6aa85a');
  }

  private drawJournal(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, JOURNAL.title, 'Dr. Selim');
    this.paper(ctx, [40, 112, 900, 860]);
    ctx.fillStyle = '#2a3560'; ctx.font = `38px ${HAND}`; // blue ink
    let y = 170;
    for (const l of wrapText(ctx, JOURNAL.text, 840)) { ctx.fillText(l, 70, y); y += l ? 50 : 26; }
    // a sketch of the whale skeleton split into 3 m stands
    const sx = 80, sw = 820, sy = 800;
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + sw, sy); ctx.stroke();
    for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(sx + (i * sw) / 6, sy - 14); ctx.lineTo(sx + (i * sw) / 6, sy + 14); ctx.stroke(); }
    ctx.font = `26px ${HAND}`; ctx.fillText('0 m', sx - 10, sy + 44); ctx.fillText('18 m', sx + sw - 40, sy + 44);
    ctx.fillText(this.phase === 'done' ? '3 m each → 6 stands' : '3 m each → ? stands', sx + 260, sy + 44);
    this.fit(ctx, 'cutouts/whale-tooth.png', sx + sw - 170, sy - 150, 140, 120);
    // the question
    ctx.fillStyle = '#f2e6c8'; ctx.font = `bold 30px ${SANS}`;
    wrapText(ctx, JOURNAL.question, 580).forEach((l, i) => ctx.fillText(l, 980, 150 + i * 38));
    JOURNAL.options.forEach((o, i) => {
      const r: Rect = [980, 250 + i * 96, 580, 78];
      const col = this.phase === 'done' && i === JOURNAL.answer ? '#6aa85a' : this.picked === i && i !== JOURNAL.answer ? '#c0604a' : '#c98a2b';
      this.button(ctx, r, o, this.phase === 'done' ? `x${i}` : `opt:${i}`, col);
    });
    this.message(ctx, [980, 560, 580, 200], 28);
    if (this.phase === 'done') this.button(ctx, [980, 800, 580, 76], 'Close the journal', 'done', '#6aa85a');
  }

  /** Dr. Selim's expedition trunk, opened with the golden key: the map to the next expedition. */
  private drawTrunk(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, "Dr. Selim's expedition chest", 'Opened with the Expedition Key');
    const has = (k: string) => this.st.solved.has(k);
    // ---- left: the open chest (render of the 3D model), with the radio and canteen sitting inside it ----
    const S = 931 / 1025, OX = 30, OY = 112; // render px -> panel px
    const P = (x: number, y: number): [number, number] => [OX + x * S, OY + y * S];
    const chest = this.pic('props/chest-open-big.webp');
    if (chest) ctx.drawImage(chest, OX, OY, 931, 860);
    const radioR: Rect = [190, 220, 580, 400], canteenR: Rect = [100, 460, 200, 180];
    const hovRadio = this.reg(radioR, 'radio');
    const hovCanteen = !has('canteen') && this.reg(canteenR, 'takecanteen');
    const glow = (on: boolean) => { ctx.shadowColor = 'rgba(255,220,120,1)'; ctx.shadowBlur = on ? 40 : 0; };
    if (!has('canteen')) { glow(hovCanteen); this.fit(ctx, 'props/canteen.png', 105, 470, 190, 290); }
    if (!has('radio')) { glow(hovRadio); this.fit(ctx, 'props/radio-base.png', 190, 250, 580, 534); }
    glow(false);
    // the chest's front wall in front of whatever sits inside
    if (chest) {
      ctx.save(); ctx.beginPath();
      const [ax, ay] = P(0, 592), [bx, by] = P(1025, 486), [cx, cy] = P(1025, 947), [dx, dy] = P(0, 947);
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy); ctx.closePath(); ctx.clip();
      ctx.drawImage(chest, OX, OY, 931, 860); ctx.restore();
    }
    // ---- right: what else is in the chest, as three neat cards ----
    const X0 = 1000;
    ctx.fillStyle = '#f2c25a'; ctx.font = `bold 30px ${SANS}`; ctx.textBaseline = 'alphabetic'; ctx.fillText('Also in the chest', X0, 146);
    const cards: { id: string; label: string; r: Rect; draw: (r: Rect) => void; done?: boolean }[] = [
      { id: 'book', label: 'Whale book', r: [X0, 166, 170, 230], draw: (r) => this.bookCover(ctx, r[0] + 10, r[1] + 10, r[2] - 20, r[3] - 20) },
      { id: 'letter', label: has('letter') ? 'Letter (read)' : 'Letter: read me!', r: [X0 + 190, 166, 170, 230], draw: (r) => {
        ctx.save(); ctx.translate(r[0] + r[2] / 2, r[1] + r[3] / 2); ctx.rotate(-0.04);
        ctx.fillStyle = '#f1e4c2'; ctx.fillRect(-72, -96, 144, 192);
        ctx.fillStyle = INK; ctx.font = `22px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('To the', 0, -52); ctx.fillText('Time Explorer', 0, -26);
        ctx.font = `18px ${HAND}`; ctx.fillText('from Dr. Nour', 0, 16);
        ctx.fillStyle = '#9c2a22'; ctx.beginPath(); ctx.arc(0, 60, 16, 0, 7); ctx.fill();
        ctx.restore(); ctx.textAlign = 'left';
      } },
      { id: 'takemap', label: has('trunk') ? 'Map: in backpack' : 'Map: take it', r: [X0 + 380, 166, 170, 230], done: has('trunk'), draw: (r) => this.fit(ctx, 'cutouts/whale-map.png', r[0] + 8, r[1] + 40, r[2] - 16, r[3] - 80) },
    ];
    for (const c of cards) {
      const hov = !c.done && this.reg(c.r, c.id);
      ctx.fillStyle = hov ? 'rgba(255,220,120,0.22)' : 'rgba(255,255,255,0.06)'; roundRect(ctx, ...c.r, 16); ctx.fill();
      if (hov) { ctx.strokeStyle = '#f7c95c'; ctx.lineWidth = 4; roundRect(ctx, ...c.r, 16); ctx.stroke(); }
      ctx.globalAlpha = c.done ? 0.35 : 1; c.draw(c.r); ctx.globalAlpha = 1;
      ctx.fillStyle = hov ? '#ffe9a8' : '#e8d6b0'; ctx.font = `bold 21px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(c.label, c.r[0] + c.r[2] / 2, c.r[1] + c.r[3] + 30); ctx.textAlign = 'left';
    }
    // ---- actions ----
    ctx.textBaseline = 'middle';
    const B = (y: number, text: string, id: string, color: string) => this.button(ctx, [X0, y, 550, 78], text, id, color);
    B(470, '📻 Use the field radio', 'radio', '#4f6f8f');
    if (!has('radio')) B(564, 'Take the radio', 'takeradio', '#6a8a5a'); else this.doneLine(ctx, X0, 603, 'Radio: in your backpack');
    if (!has('canteen')) B(658, 'Take the canteen', 'takecanteen', '#6a8a5a'); else this.doneLine(ctx, X0, 697, 'Canteen: in your backpack');
    if (!has('trunk')) B(752, 'Take the map', 'takemap', '#6a8a5a'); else this.doneLine(ctx, X0, 791, 'Map: in your backpack');
    this.button(ctx, [X0, 880, 550, 84], 'Close the chest', 'done', '#8a6a3e');
  }

  private doneLine(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
    ctx.fillStyle = '#9dff8a'; ctx.font = `bold 26px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText(`✓ ${text}`, x + 20, y);
  }

  /** The whale book's cover (dark blue cloth, gold lettering, a whale skeleton). */
  private bookCover(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = '#1f3552'; roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.fillStyle = '#16263c'; ctx.fillRect(x, y, 18, h);
    ctx.strokeStyle = '#c9a441'; ctx.lineWidth = 3; roundRect(ctx, x + 28, y + 12, w - 40, h - 24, 6); ctx.stroke();
    ctx.fillStyle = '#e8c35a'; ctx.textAlign = 'center';
    const f = w / 210;
    ctx.font = `bold ${Math.round(30 * f)}px ${SANS}`; ctx.fillText('WHALES', x + w / 2 + 8, y + 56 * f);
    ctx.font = `${Math.round(18 * f)}px ${SANS}`; ctx.fillText('of the Ancient Sea', x + w / 2 + 8, y + 84 * f);
    // a little whale skeleton: spine, ribs, skull
    ctx.strokeStyle = '#e8c35a'; ctx.lineWidth = 3;
    const cx = x + w / 2 + 8, cy = y + h * 0.62;
    ctx.beginPath(); ctx.moveTo(cx - 70, cy + 6); ctx.quadraticCurveTo(cx - 10, cy - 10, cx + 50, cy); ctx.stroke();
    for (let i = 0; i < 7; i++) { const rx = cx - 40 + i * 12; ctx.beginPath(); ctx.moveTo(rx, cy - 2); ctx.lineTo(rx - 4, cy + 22 - Math.abs(i - 3) * 3); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(cx + 62, cy + 2, 16, 9, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 52, cy + 6); ctx.lineTo(cx - 56, cy + 22); ctx.stroke(); // tiny back leg
    ctx.textAlign = 'left';
  }

  private drawLetter(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, 'A letter from Dr. Nour', 'Found in Dr. Selim\'s trunk');
    ctx.save(); ctx.translate(PX / 2, 520); ctx.rotate(-0.012);
    ctx.fillStyle = '#f3e6c4'; ctx.fillRect(-560, -390, 1120, 760);
    ctx.restore();
    ctx.fillStyle = INK; ctx.font = `38px ${HAND}`;
    const lines = [
      'Dear Time Explorer,',
      '',
      'Greetings from Wadi Al-Hitan, the Valley of the Whales!',
      'Dr. Selim says you are clever with numbers, so our',
      'radio channel is a puzzle:',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, 300, 200 + i * 52));
    ctx.font = `bold 60px ${HAND}`; ctx.fillStyle = '#2b3a78'; ctx.textAlign = 'center';
    ctx.fillText('7 × 3 MHz', PX / 2, 482); ctx.textAlign = 'left';
    ctx.fillStyle = INK; ctx.font = `38px ${HAND}`;
    [
      'Switch on his field radio, turn up the volume, tune to our',
      'channel and press the button on the microphone to call us.',
      'We have found a whale with LEGS. Come and see!',
      '',
      'Your friend,   Dr. Nour',
    ].forEach((ln, i) => ctx.fillText(ln, 300, 560 + i * 52));
    this.button(ctx, [560, 900, 480, 76], 'Back to the trunk', 'totrunk', '#6aa85a');
  }

  /** The whale book open at its best spread: how whales went back to the sea, step by step. */
  private drawBook(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, 'Whales of the Ancient Sea', 'A book from Dr. Selim\'s trunk');
    ctx.fillStyle = '#1f3552'; roundRect(ctx, 50, 110, 1500, 770, 16); ctx.fill();
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(76, 128, 716, 734); ctx.fillRect(808, 128, 716, 734);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(784, 128, 32, 734);
    ctx.fillStyle = INK; ctx.font = `bold 34px ${SANS}`; ctx.fillText('How whales went back to the sea', 104, 176);
    const steps: [string, string, string, number][] = [
      ['50 million years ago', 'Pakicetus', 'A wolf-sized land animal that waded in streams. Four strong legs.', 1],
      ['49 million years ago', 'Ambulocetus', 'The "walking whale": swam like an otter, still walked on land.', 0.8],
      ['47 million years ago', 'Rodhocetus', 'Short legs. Spent most of its life in the sea.', 0.45],
      ['40 million years ago', 'Basilosaurus', 'A long sea whale with tiny back legs. Found right here in Egypt!', 0.12],
      ['Today', 'Blue whale', 'No back legs at all, just small hip bones hidden inside.', 0],
    ];
    steps.forEach(([when, name, text, leg], i) => {
      const y = 226 + i * 126;
      ctx.fillStyle = '#7a4a1a'; ctx.font = `bold 22px ${SANS}`; ctx.fillText(when, 104, y);
      ctx.fillStyle = INK; ctx.font = `bold 28px ${SANS}`; ctx.fillText(name, 104, y + 34);
      ctx.font = `22px ${SANS}`;
      wrapText(ctx, text, 470).slice(0, 2).forEach((ln, j) => ctx.fillText(ln, 104, y + 64 + j * 26));
      // how big the back legs were, compared with Pakicetus
      ctx.fillStyle = 'rgba(59,36,18,0.15)'; ctx.fillRect(600, y + 22, 160, 22);
      ctx.fillStyle = '#b5652a'; ctx.fillRect(600, y + 22, 160 * leg, 22);
      ctx.fillStyle = '#7a4a1a'; ctx.font = `18px ${SANS}`; ctx.fillText(leg ? `back legs ${Math.round(leg * 100)}%` : 'no back legs', 600, y + 66);
    });
    const R = 840;
    ctx.fillStyle = INK; ctx.font = `bold 34px ${SANS}`; ctx.fillText('Did you know?', R, 176);
    ctx.font = `25px ${SANS}`;
    const facts = [
      'Whales breathe air, like you. Their nostrils moved to the top of the head and became the blowhole.',
      'A whale\'s flipper has the same bones as your arm and hand, hidden inside.',
      'Wadi Al-Hitan was a shallow sea 40 million years ago. Hundreds of whale skeletons have been found there.',
      'Scientists measure each bone where it lies. Basilosaurus could grow to about 18 meters long!',
    ];
    let y = 230;
    for (const f of facts) {
      const ls = wrapText(ctx, f, 640);
      ctx.fillStyle = '#b5652a'; ctx.beginPath(); ctx.arc(R + 8, y - 8, 7, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ls.forEach((ln, j) => ctx.fillText(ln, R + 28, y + j * 34)); y += ls.length * 34 + 30;
    }
    this.button(ctx, [560, 900, 480, 76], 'Back to the trunk', 'totrunk', '#6aa85a');
  }

  private drawCabinet(ctx: CanvasRenderingContext2D) {
    // the cabinet's lock up close: a brass cylinder of four rings, like a cryptex
    const g = ctx.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, '#5a2e16'); g.addColorStop(1, '#341a0c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, PX, PH);
    this.title(ctx, "The Curator's Locked Cabinet", 'Four fossil dials');
    const done = this.phase === 'done';
    if (done && this.opened > 0.3) {
      // inside: the golden key on red velvet and the expedition papers
      const a = Math.min(1, (this.opened - 0.3) / 0.7);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#1c120a'; roundRect(ctx, 60, 120, 960, 740, 20); ctx.fill();
      const glow = ctx.createRadialGradient(540, 520, 20, 540, 520, 420); glow.addColorStop(0, 'rgba(255,214,110,0.55)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
      ctx.fillStyle = glow; ctx.fillRect(60, 120, 960, 740);
      ctx.fillStyle = '#7a1420'; roundRect(ctx, 280, 560, 520, 160, 40); ctx.fill();
      if (!this.st.solved.has('key')) {
        const kh = this.reg([280, 260, 520, 470], 'take'); // click the key itself to take it
        if (kh) { ctx.shadowColor = 'rgba(255,220,120,1)'; ctx.shadowBlur = 40; }
        this.fit(ctx, 'cutouts/expedition-key.png', 330, 300, 420, 400);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 30px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('👆 Click the key to take it', 540, 800); ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#e8d6b0'; ctx.font = `bold 30px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('The key is in your backpack.', 540, 800); ctx.textAlign = 'left';
      }
      this.paper(ctx, [110, 170, 260, 320]);
      ctx.fillStyle = INK; ctx.font = `bold 26px ${HAND}`;
      ['EXPEDITION', 'PERMIT', '', 'Nile Dig Camp', 'Approved:', 'Dr. Selim'].forEach((l, i) => ctx.fillText(l, 132, 214 + i * 42));
      ctx.globalAlpha = 1;
    } else {
      // brass cylinder with 4 rings
      const cx = 540, cy = 470, RW = 170, RH = 300;
      const body = ctx.createLinearGradient(0, cy - RH / 2, 0, cy + RH / 2);
      body.addColorStop(0, '#6b4d1c'); body.addColorStop(0.5, '#e8c46a'); body.addColorStop(1, '#5a3e14');
      ctx.fillStyle = body; roundRect(ctx, cx - 2 * RW - 90, cy - RH / 2 + 30, 4 * RW + 180, RH - 60, 40); ctx.fill();
      DIALS.forEach((d, i) => {
        const x = cx - 2 * RW + i * RW;
        const ring = ctx.createLinearGradient(0, cy - RH / 2, 0, cy + RH / 2);
        ring.addColorStop(0, '#3a2a10'); ring.addColorStop(0.18, '#e9dcc0'); ring.addColorStop(0.5, '#fff8e6'); ring.addColorStop(0.82, '#e9dcc0'); ring.addColorStop(1, '#3a2a10');
        ctx.fillStyle = ring; roundRect(ctx, x + 10, cy - RH / 2, RW - 20, RH, 18); ctx.fill();
        ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 6; ctx.stroke();
        // digits rolling past the window
        const v = this.dials[i];
        ctx.textAlign = 'center';
        for (const [off, alpha, size] of [[-1, 0.35, 56], [0, 1, 110], [1, 0.35, 56]] as const) {
          ctx.globalAlpha = alpha; ctx.fillStyle = '#2b1a05'; ctx.font = `bold ${size}px Georgia, serif`;
          ctx.fillText(String((v + 10 - off) % 10), x + RW / 2, cy + off * 100 + 6);
        }
        ctx.globalAlpha = 1;
        // symbol plate above the ring
        ctx.fillStyle = '#c99634'; roundRect(ctx, x + 30, cy - RH / 2 - 96, RW - 60, 80, 12); ctx.fill();
        this.icon(ctx, d.icon, x + RW / 2, cy - RH / 2 - 56, 30);
        // arrows
        const up: Rect = [x + 25, cy + RH / 2 + 20, RW - 50, 70], dn: Rect = [x + 25, cy + RH / 2 + 100, RW - 50, 70];
        for (const [r, id, t] of [[up, `up:${i}`, '▲'], [dn, `dn:${i}`, '▼']] as const) {
          const h = !done && this.reg(r, id);
          ctx.fillStyle = h ? '#f2c25a' : '#c98a2b'; roundRect(ctx, r[0], r[1], r[2], r[3], 14); ctx.fill();
          ctx.fillStyle = '#2b1a05'; ctx.font = `bold 36px ${SANS}`; ctx.fillText(t, r[0] + r[2] / 2, r[1] + r[3] / 2 + 2);
        }
        ctx.textAlign = 'left';
      });
      // window line
      ctx.strokeStyle = 'rgba(160,40,20,0.8)'; ctx.lineWidth = 4;
      ctx.strokeRect(cx - 2 * RW + 6, cy - 62, 4 * RW - 12, 124);
    }
    // clue notebook
    this.paper(ctx, [1060, 120, 510, 560]);
    ctx.fillStyle = INK; ctx.font = `bold 32px ${HAND}`; ctx.fillText('My clue notebook', 1084, 162);
    const rows: [string, boolean, string][] = [
      ['trilobite', this.st.solved.has('labels'), 'Lobes on a trilobite'],
      ['layers', this.st.solved.has('layers'), 'Tens digit of 90 − 20'],
      ['ammonite', this.st.solved.has('note'), 'Ammonites on the mural'],
      ['whale', this.st.solved.has('journal'), '18 m ÷ 3 m stands'],
    ];
    rows.forEach(([ic, got, text], i) => {
      const y = 230 + i * 110;
      this.icon(ctx, ic as 'trilobite', 1110, y + 20, 26, INK);
      ctx.fillStyle = got ? INK : 'rgba(59,36,18,0.45)'; ctx.font = `26px ${HAND}`;
      ctx.fillText(got ? text : 'not found yet…', 1160, y + 6);
      ctx.font = `bold 40px ${HAND}`; ctx.fillText(got ? `= ${CODE[i]}` : '= ?', 1160, y + 52);
    });
    if (!done) this.button(ctx, [1060, 712, 510, 84], '⟳ Turn the handle', 'turn');
    else if (!this.st.solved.has('key')) this.button(ctx, [1060, 712, 510, 84], 'Take the key', 'take', '#6aa85a');
    else this.button(ctx, [1060, 712, 510, 84], 'Close the cabinet', 'done', '#6aa85a');
    this.message(ctx, [60, 880, 1510, 96], 28);
  }

  private icon(ctx: CanvasRenderingContext2D, kind: 'trilobite' | 'layers' | 'ammonite' | 'whale', cx: number, cy: number, R: number, fg = '#3a2408') {
    ctx.save(); ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = R * 0.12; ctx.lineCap = 'round';
    if (kind === 'ammonite') {
      ctx.beginPath();
      for (let a = 0; a < 6 * Math.PI; a += 0.08) { const rr = R * 0.95 * Math.exp(-0.16 * (6 * Math.PI - a)); const px = cx + rr * Math.cos(a), py = cy + rr * Math.sin(a); if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    } else if (kind === 'trilobite') {
      ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.1, R * 0.55, R * 0.85, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - R * 0.18, cy - R * 0.5); ctx.lineTo(cx - R * 0.18, cy + R * 0.85); ctx.moveTo(cx + R * 0.18, cy - R * 0.5); ctx.lineTo(cx + R * 0.18, cy + R * 0.85); ctx.stroke();
    } else if (kind === 'layers') {
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = 1 - i * 0.2; ctx.fillRect(cx - R, cy - R * 0.8 + i * R * 0.42, 2 * R, R * 0.32); }
    } else {
      ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.quadraticCurveTo(cx - R * 0.3, cy - R * 0.6, cx + R * 0.55, cy - R * 0.15); ctx.lineTo(cx + R * 0.95, cy - R * 0.5);
      ctx.lineTo(cx + R * 0.85, cy + R * 0.05); ctx.lineTo(cx + R, cy + R * 0.45); ctx.lineTo(cx + R * 0.55, cy + R * 0.12); ctx.quadraticCurveTo(cx - R * 0.2, cy + R * 0.45, cx - R, cy); ctx.fill();
    }
    ctx.restore();
  }
}
