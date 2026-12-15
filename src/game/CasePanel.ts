import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';
import { EVIDENCE, SUSPECTS, CASE, CASE_LINES, LETTER_V, CALENDAR, TAPE_SCRIPT, type SuspectId, type EvidenceId } from '../data/case';

const ITEM_PIC: Record<EvidenceId, string> = { note: 'torn-note.png', radio: 'radio-log.png', crate: 'photo-crate.png', letter: 'letter-v.png', calendar: 'photo-calendar.png', tape: 'cassette-tape.png' };

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const INK = '#3b2412';
type Rect = [number, number, number, number];
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

export type CaseMode = 'note' | 'letter' | 'crate' | 'calendar' | 'board' | 'tape' | 'present';

/**
 * "The Fossil Thief" close-ups: the torn note found in the valley, the collector's letter from Dr. Hassan's
 * journal, the "machine parts" crate, and the case board where you weigh the evidence and accuse the thief.
 */
export class CasePanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private mode: CaseMode = 'board';
  private flags = new Set<string>();
  private regions: { r: Rect; id: string }[] = [];
  private hover = '';
  private hoverX = false;
  private pics = new Map<string, HTMLImageElement>();
  private msg = '';
  private good = false;
  onSound: ((s: 'click' | 'good' | 'bad' | 'fanfare') => void) | null = null;
  /** The right suspect was accused. */
  onSolved: (() => void) | null = null;
  /** The recorder: PLAY pressed, and the tape taken out. */
  onPlayTape: (() => void) | null = null;
  onTakeTape: (() => void) | null = null;
  /** A piece of evidence shown to Dr. Hassan. */
  onPresent: ((id: EvidenceId) => void) | null = null;
  private tapeState: 'closed' | 'playing' | 'stopped' | 'open' | 'taken' = 'closed';
  private tapeProgress = 0;
  private presented = new Set<EvidenceId>();
  private hassanLine = '';

  constructor() {
    this.top.mesh.userData.caseAction = 'canvas';
    this.x.mesh.userData.caseAction = 'close';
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

  open(mode: CaseMode, flags: Set<string>, position: THREE.Vector3, forward: THREE.Vector3) {
    this.mode = mode; this.flags = new Set(flags); this.good = false;
    if (mode === 'tape') { this.tapeState = this.flags.has(CASE.tape) ? 'taken' : 'closed'; this.tapeProgress = 0; }
    if (mode === 'present') { this.presented.clear(); this.hassanLine = CASE_LINES.challenge; }
    const n = EVIDENCE.filter((e) => this.flags.has(e.flag)).length;
    this.msg = this.flags.has(CASE.solved) ? CASE_LINES.solved
      : n < EVIDENCE.length ? `Evidence found: ${n} of ${EVIDENCE.length}. Keep looking! When you have all of it, click the suspect you think is the thief.`
      : 'You have all the evidence. Read each clue, then click the suspect it all points to.';
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.draw(); this.drawX();
  }

  hide() { this.group.visible = false; }

  /** How far the tape has played (0..1), from the audio. */
  setTapeProgress(f: number) { if (this.mode !== 'tape') return; this.tapeProgress = f; if (f >= 1 && this.tapeState === 'playing') this.tapeState = 'stopped'; this.draw(); }
  /** What Dr. Hassan says back as each piece of evidence is shown. */
  setHassan(line: string, done = false) { this.hassanLine = line; if (done) this.good = true; this.draw(); }
  get allPresented() { return EVIDENCE.every((e) => this.presented.has(e.id)); }

  private px(point: THREE.Vector3): [number, number] {
    const p = this.top.mesh.worldToLocal(point.clone());
    return [(p.x / M + 0.5) * PX, (0.5 - p.y / ((M * PH) / PX)) * PH];
  }

  setHover(obj: THREE.Object3D | null, point: THREE.Vector3 | null) {
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
    let id = '';
    if (obj === this.top.mesh && point) { const [x, y] = this.px(point); id = this.regions.find((r) => inside(r.r, x, y))?.id ?? ''; }
    if (id !== this.hover) { this.hover = id; this.draw(); }
  }

  click(obj: THREE.Object3D, point: THREE.Vector3): 'close' | null {
    if (obj === this.x.mesh) return 'close';
    const [x, y] = this.px(point);
    const id = this.regions.find((r) => inside(r.r, x, y))?.id ?? '';
    if (id === 'board') { this.onSound?.('click'); this.open('board', this.flags, this.group.position.clone(), this.forward()); return null; }
    if (id === 'close') return 'close';
    if (id === 'play' && this.mode === 'tape') { this.tapeState = 'playing'; this.tapeProgress = 0; this.onSound?.('click'); this.onPlayTape?.(); this.draw(); return null; }
    if (id === 'eject' && this.mode === 'tape') { this.tapeState = 'open'; this.onSound?.('click'); this.draw(); return null; }
    if (id === 'taketape' && this.mode === 'tape') { this.tapeState = 'taken'; this.flags.add(CASE.tape); this.onSound?.('good'); this.onTakeTape?.(); this.draw(); return null; }
    if (id.startsWith('show') && this.mode === 'present') {
      const ev = id.slice(4) as EvidenceId;
      if (this.presented.has(ev) || !this.flags.has(EVIDENCE.find((e) => e.id === ev)!.flag)) return null;
      this.presented.add(ev); this.onSound?.('click'); this.onPresent?.(ev); this.draw(); return null;
    }
    if (id.startsWith('suspect') && this.mode === 'board' && !this.flags.has(CASE.solved)) {
      const s = SUSPECTS.find((q) => q.id === id.slice(7) as SuspectId)!;
      if (EVIDENCE.some((e) => !this.flags.has(e.flag))) { this.onSound?.('bad'); this.msg = `Not so fast! A good detective finds all the evidence first. You still need: ${EVIDENCE.filter((e) => !this.flags.has(e.flag)).map((e) => e.title.toLowerCase()).join(', ')}.`; this.good = false; }
      else if (s.id === 'hassan') { this.flags.add(CASE.solved); this.onSound?.('fanfare'); this.msg = CASE_LINES.solved; this.good = true; this.onSolved?.(); }
      else { this.onSound?.('bad'); this.msg = `${s.cleared} ${CASE_LINES.wrong}`; this.good = false; }
      this.draw();
    }
    return null;
  }

  private forward() { const f = new THREE.Vector3(); this.group.getWorldDirection(f); return f.negate(); }

  // ---------- drawing ----------
  private pic(name: string): HTMLImageElement | null {
    let im = this.pics.get(name);
    if (!im) { im = new Image(); im.onload = () => this.group.visible && this.draw(); im.src = `${BASE}assets/${name}`; this.pics.set(name, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  private reg(r: Rect, id: string) { this.regions.push({ r, id }); return this.hover === id; }
  private button(ctx: CanvasRenderingContext2D, r: Rect, text: string, id: string, color = '#c98a2b') {
    const h = this.reg(r, id);
    ctx.fillStyle = h ? '#f2c25a' : color; roundRect(ctx, ...r, 18); ctx.fill();
    ctx.fillStyle = h ? '#2a1a0c' : '#fff8e6'; ctx.font = `bold 32px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, r[0] + r[2] / 2, r[1] + r[3] / 2); ctx.textAlign = 'left';
  }
  private title(ctx: CanvasRenderingContext2D, text: string, sub: string) {
    ctx.fillStyle = '#1e140c'; ctx.fillRect(0, 0, PX, 92);
    ctx.fillStyle = '#f2c25a'; ctx.font = `bold 44px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText(text, 36, 46);
    ctx.fillStyle = '#e8d6b0'; ctx.font = `26px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(sub, PX - 110, 48); ctx.textAlign = 'left';
  }
  /** Handwriting in capitals with a bar through each 7 (how the thief writes). */
  private caps(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxW: number, lh: number) {
    ctx.font = `${size}px ${HAND}`; ctx.textBaseline = 'alphabetic';
    const lines = wrapText(ctx, text.toUpperCase(), maxW);
    lines.forEach((ln, i) => {
      let cx = x; const cy = y + i * lh;
      for (const ch of ln) {
        ctx.fillText(ch, cx, cy);
        const w = ctx.measureText(ch).width;
        if (ch === '7') { ctx.save(); ctx.lineWidth = size * 0.07; ctx.strokeStyle = ctx.fillStyle as string; ctx.beginPath(); ctx.moveTo(cx + w * 0.15, cy - size * 0.36); ctx.lineTo(cx + w * 0.85, cy - size * 0.36); ctx.stroke(); ctx.restore(); }
        cx += w;
      }
    });
    return lines.length;
  }
  private message(ctx: CanvasRenderingContext2D, r: Rect) {
    ctx.fillStyle = this.good ? 'rgba(80,140,70,0.35)' : 'rgba(255,255,255,0.07)'; roundRect(ctx, ...r, 16); ctx.fill();
    ctx.fillStyle = this.good ? '#c9f5b8' : '#fff3d6'; ctx.font = `26px ${SANS}`; ctx.textBaseline = 'top';
    wrapText(ctx, this.msg, r[2] - 36).slice(0, Math.floor((r[3] - 20) / 33)).forEach((ln, i) => ctx.fillText(ln, r[0] + 18, r[1] + 14 + i * 33));
    ctx.textBaseline = 'middle';
  }

  private draw() {
    this.regions = [];
    this.top.draw((ctx) => {
      ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, PX, PH);
      if (this.mode === 'note') this.drawNote(ctx);
      else if (this.mode === 'letter') this.drawLetter(ctx);
      else if (this.mode === 'crate') this.drawCrate(ctx);
      else if (this.mode === 'calendar') this.drawCalendar(ctx);
      else if (this.mode === 'tape') this.drawTape(ctx);
      else if (this.mode === 'present') this.drawPresent(ctx);
      else this.drawBoard(ctx);
    });
  }
  private drawX() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hoverX)) return;
      ctx.fillStyle = this.hoverX ? '#e24a3a' : '#a8322a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); ctx.fill();
    });
  }

  private drawNote(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'A torn note', 'Found by a fresh hole near the ropes');
    // sand and the dug hole
    const g = ctx.createLinearGradient(0, 92, 0, PH); g.addColorStop(0, '#d9ae6a'); g.addColorStop(1, '#c08f4f'); ctx.fillStyle = g; ctx.fillRect(0, 92, PX, PH - 92);
    ctx.fillStyle = 'rgba(90,55,20,0.55)'; ctx.beginPath(); ctx.ellipse(1250, 300, 260, 110, -0.1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(60,35,12,0.6)'; ctx.beginPath(); ctx.ellipse(1250, 310, 180, 70, -0.1, 0, 7); ctx.fill();
    // the torn page
    ctx.save(); ctx.translate(620, 520); ctx.rotate(-0.05);
    ctx.fillStyle = '#f1e6c8'; ctx.beginPath(); ctx.moveTo(-430, -260); ctx.lineTo(430, -260); ctx.lineTo(430, 120);
    for (let x = 430; x > -430; x -= 40) ctx.lineTo(x - 20, 120 + ((x / 40) % 2 ? 26 : -8));
    ctx.lineTo(-430, 140); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,110,150,0.25)'; ctx.lineWidth = 2; for (let y = -200; y < 100; y += 52) { ctx.beginPath(); ctx.moveTo(-400, y); ctx.lineTo(400, y); ctx.stroke(); }
    ctx.fillStyle = '#26314f';
    this.caps(ctx, EVIDENCE[0].found, -390, -170, 46, 780, 58);
    ctx.restore();
    ctx.fillStyle = '#2a1a0c'; ctx.font = `bold 30px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText('All capital letters, and a line through the 7. Whose handwriting is this?', 80, 800);
    this.button(ctx, [560, 880, 480, 84], 'Open the case board', 'board', '#7a3b2a');
  }

  private drawLetter(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'A letter falls out of the journal', "Tucked between the pages of Dr. Hassan's journal");
    ctx.save(); ctx.translate(PX / 2, 470); ctx.rotate(0.012);
    ctx.fillStyle = '#efe4c9'; ctx.fillRect(-520, -340, 1040, 690);
    ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(-520, -10, 1040, 4);
    ctx.restore();
    ctx.fillStyle = '#5a1f2a'; ctx.font = `italic 34px Georgia, serif`; ctx.textBaseline = 'alphabetic';
    LETTER_V.forEach((ln, i) => ctx.fillText(ln, 330, 200 + i * 66));
    ctx.fillStyle = '#9c2a22'; ctx.beginPath(); ctx.arc(1230, 740, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8c1b0'; ctx.font = `bold 30px Georgia, serif`; ctx.textAlign = 'center'; ctx.fillText('V', 1230, 751); ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 28px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText("Who is \"V.\"? And why would Dr. Hassan hide Dr. Selim's key?", 80, 850);
    this.button(ctx, [1060, 890, 480, 84], 'Open the case board', 'board', '#7a3b2a');
  }

  private drawCrate(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'A crate of "machine parts"', 'Among the supply crates at the dig camp');
    const g = ctx.createLinearGradient(0, 92, 0, PH); g.addColorStop(0, '#d9ae6a'); g.addColorStop(1, '#b98546'); ctx.fillStyle = g; ctx.fillRect(0, 92, PX, PH - 92);
    // open crate
    ctx.fillStyle = '#8a5a2c'; ctx.fillRect(300, 330, 1000, 460);
    ctx.fillStyle = '#6e4520'; for (let y = 330; y < 790; y += 92) ctx.fillRect(300, y, 1000, 6);
    ctx.strokeStyle = '#5a3818'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(300, 330); ctx.lineTo(1300, 790); ctx.moveTo(1300, 330); ctx.lineTo(300, 790); ctx.stroke();
    ctx.fillStyle = 'rgba(30,20,10,0.85)'; ctx.font = `bold 64px Impact, ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText('MACHINE PARTS', 800, 520); ctx.font = `bold 46px Impact, ${SANS}`; ctx.fillText('EXPORT · ALEXANDRIA', 800, 610); ctx.textAlign = 'left';
    // lid leaning back, straw spilling, the plaster-wrapped bone
    ctx.fillStyle = '#9a6a38'; ctx.save(); ctx.translate(300, 330); ctx.rotate(-0.18); ctx.fillRect(0, -150, 1000, 140); ctx.restore();
    ctx.strokeStyle = '#e6c46a'; ctx.lineWidth = 4;
    for (let i = 0; i < 120; i++) { const x = 320 + (i * 83) % 960, y = 300 + (i * 37) % 60; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 - (i % 5) * 18, y + 30 - (i % 3) * 20); ctx.stroke(); }
    ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.ellipse(800, 300, 230, 90, 0.05, 0, 7); ctx.fill();
    ctx.strokeStyle = '#cfc8b8'; ctx.lineWidth = 3; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(800 + i * 60, 222); ctx.lineTo(800 + i * 55, 382); ctx.stroke(); }
    // a peek of whale vertebra through a crack in the plaster
    ctx.fillStyle = '#e2cfa4'; ctx.beginPath(); ctx.ellipse(880, 290, 70, 48, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b89a66'; ctx.beginPath(); ctx.ellipse(880, 290, 30, 20, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a1a0c'; ctx.font = `bold 30px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText('Machine parts? That is a whale vertebra, wrapped in a plaster jacket for shipping!', 80, 860);
    this.button(ctx, [560, 900, 480, 80], 'Open the case board', 'board', '#7a3b2a');
  }

  private drawCalendar(ctx: CanvasRenderingContext2D) {
    this.title(ctx, "Dr. Hassan's calendar", 'Hanging on the wall of the finds tent');
    ctx.fillStyle = '#d9b47a'; ctx.fillRect(0, 92, PX, PH - 92);
    const X = 60, Y = 112, Wd = 1080;
    ctx.fillStyle = '#efe4c9'; ctx.fillRect(X, Y, Wd, 760);
    ctx.fillStyle = '#a03228'; ctx.fillRect(X, Y, Wd, 80);
    ctx.fillStyle = '#fff3e6'; ctx.font = `bold 50px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MARCH', X + Wd / 2, Y + 42);
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], cw = Wd / 7, ch = 126, first = 3; // March 1st is a Wednesday
    ctx.fillStyle = '#7a5a3a'; ctx.font = `bold 22px ${SANS}`; days.forEach((d, i) => ctx.fillText(d, X + cw * i + cw / 2, Y + 104));
    ctx.textAlign = 'left';
    for (let day = 1; day <= 31; day++) {
      const c = (first + day - 1) % 7, r = Math.floor((first + day - 1) / 7);
      const x = X + c * cw, y = Y + 125 + r * ch;
      ctx.strokeStyle = '#c8b48e'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, y, cw - 8, ch - 8);
      ctx.fillStyle = '#5a4026'; ctx.font = `bold 22px ${SANS}`; ctx.textBaseline = 'top'; ctx.fillText(String(day), x + 12, y + 8);
      const note = CALENDAR[day];
      if (note) { ctx.fillStyle = day === 18 ? '#a3201a' : '#26314f'; this.caps(ctx, note, x + 10, y + 52, 21, cw - 18, 22); }
      if (day === 18) { ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x + cw / 2, y + ch / 2 - 4, cw / 2 - 6, ch / 2 - 6, 0, 0, 7); ctx.stroke(); }
    }
    // the circled entry, written large on a sticky note so it can be read from anywhere
    ctx.save(); ctx.translate(1370, 420); ctx.rotate(0.04);
    ctx.fillStyle = '#f7e08a'; ctx.fillRect(-200, -230, 400, 460);
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(-200, -230, 400, 40);
    ctx.fillStyle = '#5a4026'; ctx.font = `bold 34px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('Saturday, March 18', 0, -150); ctx.textAlign = 'left';
    ctx.fillStyle = '#a3201a'; this.caps(ctx, 'MEET V.', -170, -80, 64, 340, 70);
    ctx.fillStyle = '#26314f'; this.caps(ctx, 'ALEXANDRIA HARBOR, 7 PM', -170, 10, 46, 340, 54);
    ctx.restore();
    ctx.fillStyle = '#2a1a0c'; ctx.font = `bold 26px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText('The same harbor as the letter, in the same capital letters as the torn note.', 60, 905);
    this.button(ctx, [1170, 870, 400, 76], 'Open the case board', 'board', '#7a3b2a');
  }

  /** Amira's cassette recorder: press PLAY, listen, open it and take the tape. */
  private drawTape(ctx: CanvasRenderingContext2D) {
    this.title(ctx, "Amira's cassette recorder", 'A secret recording from the fossil hall, after closing');
    const st = this.tapeState;
    const img = st === 'playing' ? 'props/tape/rec-play.webp' : st === 'open' || st === 'taken' ? 'props/tape/rec-open.webp' : 'props/tape/rec-closed.webp';
    const im = this.pic(img);
    if (im) { const s = Math.min(860 / im.width, 520 / im.height); ctx.drawImage(im, 40 + (860 - im.width * s) / 2, 150 + (520 - im.height * s) / 2, im.width * s, im.height * s); }
    if (st === 'open') { const t = this.pic('props/tape/tape.webp'); if (t) { const hov = this.reg([250, 690, 440, 290], 'taketape'); if (hov) { ctx.shadowColor = 'rgba(255,220,120,1)'; ctx.shadowBlur = 40; } ctx.drawImage(t, 270, 700, 400, 263); ctx.shadowBlur = 0; } }
    if (st === 'playing') { ctx.fillStyle = '#e04030'; ctx.beginPath(); ctx.arc(80, 690, 12 + Math.sin(Date.now() / 200) * 2, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 28px ${SANS}`; ctx.textBaseline = 'middle'; ctx.fillText('Playing... listen carefully', 104, 690); }
    // transcript, revealed as the tape plays
    const X = 940, W = 620;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, X - 10, 130, W + 20, 700, 18); ctx.fill();
    ctx.fillStyle = '#f2c25a'; ctx.font = `bold 28px ${SANS}`; ctx.textBaseline = 'top'; ctx.fillText('What the tape says', X + 10, 146);
    const total = TAPE_SCRIPT.reduce((n, l) => n + l.text.length, 0);
    let shownChars = st === 'closed' ? 0 : st === 'playing' ? this.tapeProgress * total : total, y = 196;
    for (const l of TAPE_SCRIPT) {
      if (shownChars <= 0) break;
      const part = l.text.slice(0, Math.ceil(Math.min(l.text.length, shownChars)));
      shownChars -= l.text.length;
      ctx.fillStyle = l.who === 'V.' ? '#ffb3a8' : '#a8d8ff'; ctx.font = `bold 22px ${SANS}`; ctx.fillText(l.who === 'V.' ? 'A smooth voice ("V."):' : 'A man:', X + 10, y); y += 28;
      ctx.fillStyle = '#fff3d6'; ctx.font = `24px ${SANS}`;
      for (const ln of wrapText(ctx, `"${part}"`, W - 20)) { ctx.fillText(ln, X + 10, y); y += 29; }
      y += 10;
    }
    ctx.textBaseline = 'middle';
    if (st === 'closed') this.button(ctx, [X, 860, W, 90], '▶ Press PLAY', 'play', '#4f6f8f');
    else if (st === 'stopped') { this.button(ctx, [X, 860, 300, 90], '▶ Play again', 'play', '#4f6f8f'); this.button(ctx, [X + 320, 860, 300, 90], '⏏ Open it', 'eject', '#6a8a5a'); }
    else if (st === 'open') this.button(ctx, [X, 860, W, 90], 'Take the tape (evidence)', 'taketape', '#6a8a5a');
    else if (st === 'taken') { ctx.fillStyle = '#9dff8a'; ctx.font = `bold 28px ${SANS}`; ctx.fillText('✓ The tape is in your backpack.', 60, 760); this.button(ctx, [X, 860, W, 90], 'Open the case board', 'board', '#7a3b2a'); }
  }

  /** Face the culprit and present every piece of evidence from your backpack. */
  private drawPresent(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Present your evidence', 'Show Dr. Hassan every clue you have found');
    const im = this.pic('characters/hassan.png');
    if (im) { const h = 640, w = (im.width / im.height) * h; ctx.drawImage(im, 300 - w / 2, 350, w, h); }
    // his reply
    ctx.fillStyle = this.good ? '#e8f7dc' : '#fff8e6'; roundRect(ctx, 40, 110, 520, 190, 24); ctx.fill();
    ctx.beginPath(); ctx.moveTo(240, 300); ctx.lineTo(280, 340); ctx.lineTo(300, 300); ctx.fill();
    ctx.fillStyle = INK; ctx.font = `bold 20px ${SANS}`; ctx.textBaseline = 'top'; ctx.fillText('Dr. Hassan:', 62, 124);
    ctx.font = `22px ${SANS}`; wrapText(ctx, `"${this.hassanLine}"`, 480).slice(0, 5).forEach((ln, j) => ctx.fillText(ln, 62, 152 + j * 28));
    ctx.textBaseline = 'middle';
    // evidence from the backpack
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 28px ${SANS}`; ctx.fillText(`From your backpack: click each piece to present it (${this.presented.size} of ${EVIDENCE.length})`, 600, 130);
    EVIDENCE.forEach((e, i) => {
      const r: Rect = [600 + (i % 3) * 325, 170 + Math.floor(i / 3) * 400, 305, 380];
      const got = this.flags.has(e.flag), shown = this.presented.has(e.id);
      const hov = got && !shown && this.reg(r, `show${e.id}`);
      ctx.fillStyle = shown ? 'rgba(120,200,110,0.25)' : hov ? 'rgba(255,220,120,0.3)' : 'rgba(255,255,255,0.08)'; roundRect(ctx, ...r, 18); ctx.fill();
      if (hov) { ctx.strokeStyle = '#f7c95c'; ctx.lineWidth = 5; roundRect(ctx, ...r, 18); ctx.stroke(); }
      const p = this.pic(`cutouts/${ITEM_PIC[e.id]}`);
      ctx.globalAlpha = got ? 1 : 0.3;
      if (p) { const s = Math.min(260 / p.width, 230 / p.height); ctx.drawImage(p, r[0] + (r[2] - p.width * s) / 2, r[1] + 20 + (230 - p.height * s) / 2, p.width * s, p.height * s); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff3d6'; ctx.font = `bold 22px ${SANS}`; ctx.textAlign = 'center';
      wrapText(ctx, got ? e.title : `${e.title} (not found yet)`, r[2] - 24).slice(0, 2).forEach((ln, j) => ctx.fillText(ln, r[0] + r[2] / 2, r[1] + 290 + j * 28));
      if (shown) { ctx.fillStyle = '#9dff8a'; ctx.font = `bold 26px ${SANS}`; ctx.fillText('✓ Presented', r[0] + r[2] / 2, r[1] + 352); }
      ctx.textAlign = 'left';
    });
  }

  private drawBoard(ctx: CanvasRenderingContext2D) {
    this.title(ctx, 'Case board: The Fossil Thief', 'Who has been stealing fossils from the valley?');
    // cork board
    ctx.fillStyle = '#a87b4c'; ctx.fillRect(0, 92, PX, PH - 92);
    // evidence (left)
    ctx.fillStyle = '#fff3d6'; ctx.font = `bold 30px ${SANS}`; ctx.fillText('Evidence', 40, 130);
    EVIDENCE.forEach((e, i) => {
      const r: Rect = [24 + (i % 2) * 388, 150 + Math.floor(i / 2) * 274, 378, 262];
      const got = this.flags.has(e.flag);
      ctx.fillStyle = got ? '#f4ead2' : 'rgba(244,234,210,0.35)'; ctx.fillRect(...r);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(r[0] + r[2] / 2, r[1] + 8, 9, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ctx.font = `bold 22px ${SANS}`; ctx.textBaseline = 'top'; wrapText(ctx, got ? e.title : `${e.title}: not found yet`, r[2] - 130).slice(0, 2).forEach((ln, j) => ctx.fillText(ln, r[0] + 16, r[1] + 16 + j * 26));
      ctx.font = `21px ${SANS}`;
      if (got) {
        const im = this.pic(`cutouts/${ITEM_PIC[e.id]}`);
        if (im) { const s = Math.min(90 / im.width, 80 / im.height); ctx.drawImage(im, r[0] + r[2] - 14 - im.width * s, r[1] + 10, im.width * s, im.height * s); }
        if (e.id === 'note' || e.id === 'calendar') { ctx.fillStyle = '#26314f'; this.caps(ctx, e.found, r[0] + 16, r[1] + 70, 18, r[2] - 32, 21); ctx.textBaseline = 'top'; }
        else { ctx.fillStyle = '#4a3420'; ctx.font = `18px ${SANS}`; wrapText(ctx, e.found, r[2] - 32).slice(0, 4).forEach((ln, j) => ctx.fillText(ln, r[0] + 16, r[1] + 92 + j * 22)); }
        ctx.fillStyle = '#7a2a1a'; ctx.font = `bold 18px ${SANS}`; wrapText(ctx, `Clue: ${e.rules}`, r[2] - 32).slice(0, 3).forEach((ln, j) => ctx.fillText(ln, r[0] + 16, r[1] + 186 + j * 21));
      } else { ctx.fillStyle = '#4a3420'; ctx.font = `20px ${SANS}`; wrapText(ctx, `Where to look: ${e.where}`, r[2] - 32).slice(0, 4).forEach((ln, j) => ctx.fillText(ln, r[0] + 16, r[1] + 80 + j * 25)); }
      ctx.textBaseline = 'middle';
    });
    // suspects (right)
    ctx.fillStyle = '#fff3d6'; ctx.font = `bold 30px ${SANS}`; ctx.fillText('Suspects: click to accuse', 830, 130);
    SUSPECTS.forEach((s, i) => {
      const r: Rect = [820 + i * 255, 156, 240, 520];
      const hov = this.reg(r, `suspect${s.id}`) && !this.flags.has(CASE.solved);
      const caught = this.flags.has(CASE.solved) && s.id === 'hassan';
      ctx.fillStyle = hov ? '#fff8e6' : '#f4ead2'; ctx.fillRect(...r);
      if (hov || caught) { ctx.strokeStyle = caught ? '#c0392b' : '#f2c25a'; ctx.lineWidth = 8; ctx.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8); }
      const im = this.pic(s.image);
      if (im) { const h = 300, w = (im.width / im.height) * h; ctx.save(); ctx.beginPath(); ctx.rect(r[0] + 10, r[1] + 16, r[2] - 20, h); ctx.clip(); ctx.drawImage(im, r[0] + r[2] / 2 - w / 2, r[1] + 16, w, h * 1.6); ctx.restore(); }
      ctx.fillStyle = INK; ctx.font = `bold 28px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(s.name, r[0] + r[2] / 2, r[1] + 342);
      ctx.font = `18px ${SANS}`; ctx.fillText(s.role, r[0] + r[2] / 2, r[1] + 370); ctx.textAlign = 'left';
      // handwriting sample
      ctx.fillStyle = '#7a5a3a'; ctx.font = `bold 16px ${SANS}`; ctx.fillText('Handwriting:', r[0] + 14, r[1] + 398);
      if (s.id === 'hassan') { ctx.fillStyle = '#26314f'; this.caps(ctx, s.writing, r[0] + 14, r[1] + 432, 22, r[2] - 28, 26); }
      else if (s.id === 'amira') { ctx.fillStyle = '#26314f'; ctx.font = `17px ${SANS}`; ctx.textBaseline = 'alphabetic'; wrapText(ctx, s.writing.toLowerCase(), r[2] - 28).slice(0, 4).forEach((ln, j) => ctx.fillText(ln, r[0] + 14, r[1] + 430 + j * 22)); }
      else { ctx.fillStyle = '#26314f'; ctx.font = `24px ${HAND}`; ctx.textBaseline = 'alphabetic'; wrapText(ctx, s.writing, r[2] - 28).slice(0, 4).forEach((ln, j) => ctx.fillText(ln, r[0] + 14, r[1] + 432 + j * 26)); }
      if (caught) { ctx.save(); ctx.translate(r[0] + r[2] / 2, r[1] + 170); ctx.rotate(-0.25); ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 8; ctx.strokeRect(-100, -34, 200, 68); ctx.fillStyle = '#c0392b'; ctx.font = `bold 44px Impact, ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CAUGHT', 0, 2); ctx.restore(); ctx.textAlign = 'left'; }
      ctx.textBaseline = 'middle';
    });
    this.message(ctx, [820, 700, 750, 270]);
  }
}
