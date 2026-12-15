import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/** The whale camp listens on 7 × 3 = 21 MHz (the clue on Dr. Selim's note). */
export const CAMP_MHZ = 21;
/** Once the Fossil Thief case is open, someone talks on 14 MHz. */
export const THIEF_MHZ = 14;
const LOCK = 0.35; // MHz either side that still counts as tuned in
const F_MIN = 3.5, F_MAX = 28;

// The radio picture (props/radio-base.png, 800 × 737) is a crop of the 1024 px source from y = 12.
// Controls are measured in source pixels and placed with src().
const IMG_W = 800, IMG_H = 737, SRC_S = 800 / 1013;
const RX = 36, RY = 118, RS = 1.15; // where the picture sits on the panel, and its scale
const src = (x: number, y: number): [number, number] => [RX + x * SRC_S * RS, RY + (y - 12) * SRC_S * RS];
const srcLen = (d: number) => d * SRC_S * RS;
/** Picture pixel (in radio-base.png) for a source pixel. */
const pic = (x: number, y: number): [number, number] => [x * SRC_S, (y - 12) * SRC_S];

type Knob = { id: 'volume' | 'tune'; c: [number, number]; r: number; painted: number };
const KNOBS: Knob[] = [
  { id: 'volume', c: [322, 645], r: 42, painted: 20 },
  { id: 'tune', c: [712, 537], r: 57, painted: 5 },
];
const POWER = { c: [249, 771] as [number, number], w: 40, h: 50 };
const PTT = { box: [62, 660, 160, 730] as [number, number, number, number] }; // the push-to-talk button on the hand mic
const FACE = [367, 450, 572, 535]; // signal meter window
const NEEDLE = { pivot: [468, 600] as [number, number], len: 116, rest: -34, full: 33 };
const SWR = [636, 728, 800, 800];

type Rect = [number, number, number, number];
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
const angTo = (cx: number, cy: number, x: number, y: number) => (Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI;
const clampA = (a: number) => Math.max(-135, Math.min(135, a));

/**
 * Dr. Selim's field radio, close up. Switch it on, turn up the volume, turn the big tuning knob until the
 * static clears and the signal needle jumps, then press the mic's PTT button to call the whale camp.
 * Knobs follow the pointer while it is held (mouse button or VR trigger), or jump to a click.
 * All the sounds (power clunk, hum, static, the whistle near the station, the lock chime) are made here.
 */
export class RadioPanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private base: HTMLImageElement | null = null;
  private mic: HTMLImageElement | null = null;
  private power = false;
  private vol = -135; // knob angles, degrees clockwise from straight up
  private tune = -19;
  private needle = NEEDLE.rest;
  private locked = false;
  private called = false;
  private letterRead = false;
  /** The Fossil Thief case is open: the thieves' channel can be heard. */
  private caseOpen = false;
  private heardThief = false;
  private talkT = -1; // seconds since PTT was pressed
  private reply = '';
  private msg = '';
  private hoverId = '';
  private hoverX = false;
  private drag: '' | 'volume' | 'tune' = '';
  private lastScrub = 0;
  private t = 0;
  private dirty = true;
  /** Called once when the explorer presses PTT on the right frequency. */
  onCall: (() => void) | null = null;
  /** Tuned in to the thieves' channel (once per opening). */
  onIntercept: (() => void) | null = null;
  /** 'trunk' when the explorer goes back to the open trunk. */
  onBack: (() => void) | null = null;

  constructor() {
    this.top.mesh.userData.radioAction = 'canvas';
    this.x.mesh.userData.radioAction = 'close';
    this.x.mesh.position.set((PX / 2 - 44) * k, (PH / 2 - 44) * k, 0.003);
    this.group.add(this.top.mesh, this.x.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 24 : 25; }
    });
    this.group.visible = false;
    const load = (n: string, set: (i: HTMLImageElement) => void) => { const i = new Image(); i.onload = () => { set(i); this.dirty = true; }; i.src = `${BASE}assets/props/${n}`; };
    load('radio-base.png', (i) => (this.base = i));
    load('radio-mic.png', (i) => (this.mic = i));
  }

  get isOpen() { return this.group.visible; }
  get canvasMesh() { return this.top.mesh; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.top.mesh] : []; }

  /** `called`: the camp was already reached (the radio opens tuned in, with her reply). */
  open(called: boolean, letterRead: boolean, reply: string, position: THREE.Vector3, forward: THREE.Vector3, caseOpen = false) {
    this.called = called; this.reply = reply; this.letterRead = letterRead; this.caseOpen = caseOpen; this.heardThief = false;
    this.talkT = -1; this.drag = '';
    this.msg = called ? 'You already reached the whale camp. Over and out!' : 'Switch the radio on to begin.';
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.dirty = true;
    this.draw(); this.drawX();
  }

  /** Show a line in the message box (e.g. what was overheard). */
  show(text: string) { this.msg = text; this.dirty = true; }

  hide() {
    this.group.visible = false;
    this.audio?.master.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.05);
  }

  private get freq() { return F_MIN + ((this.tune + 135) / 270) * (F_MAX - F_MIN); }
  private get level() { return (this.vol + 135) / 270; }
  /** The station nearest the dial: the whale camp, or (once the case is open) the thieves' channel. */
  private get station() { return this.caseOpen && Math.abs(this.freq - THIEF_MHZ) < Math.abs(this.freq - CAMP_MHZ) ? THIEF_MHZ : CAMP_MHZ; }
  /** 0 far from a station, 1 right on it. */
  private get signal() { return this.power ? Math.max(0, 1 - Math.abs(this.freq - this.station) / 2.2) : 0; }
  private get onThief() { return this.locked && this.station === THIEF_MHZ; }

  private px(point: THREE.Vector3): [number, number] {
    const p = this.top.mesh.worldToLocal(point.clone());
    return [(p.x / M + 0.5) * PX, (0.5 - p.y / ((M * PH) / PX)) * PH];
  }

  private knobAt(x: number, y: number): Knob | undefined {
    return KNOBS.find((kn) => { const [cx, cy] = src(...kn.c); return Math.hypot(x - cx, y - cy) < srcLen(kn.r) * 1.5; });
  }
  private hitPower(x: number, y: number) { const [cx, cy] = src(...POWER.c); return Math.abs(x - cx) < srcLen(POWER.w) && Math.abs(y - cy) < srcLen(POWER.h); }
  private hitPtt(x: number, y: number) { const [x0, y0] = src(PTT.box[0], PTT.box[1]); const [x1, y1] = src(PTT.box[2], PTT.box[3]); return x >= x0 && x <= x1 && y >= y0 && y <= y1; }
  private backRect: Rect = [1080, 880, 440, 84];

  setHover(obj: THREE.Object3D | null, point: THREE.Vector3 | null) {
    const hx = obj === this.x.mesh;
    if (hx !== this.hoverX) { this.hoverX = hx; this.drawX(); }
    let id = '';
    if (obj === this.top.mesh && point) {
      const [x, y] = this.px(point);
      id = this.hitPower(x, y) ? 'power' : this.hitPtt(x, y) ? 'ptt' : this.knobAt(x, y)?.id ?? (inside(this.backRect, x, y) ? 'back' : '');
    }
    if (id !== this.hoverId) { this.hoverId = id; this.dirty = true; }
  }

  /** Returns 'close' for the ✕. */
  click(obj: THREE.Object3D, point: THREE.Vector3): 'close' | null {
    this.ensureAudio();
    if (obj === this.x.mesh) return 'close';
    const [x, y] = this.px(point);
    if (inside(this.backRect, x, y)) { this.tick(1.6); if (!this.onBack) return 'close'; this.onBack(); return null; }
    if (this.hitPower(x, y)) { this.setPower(!this.power); return null; }
    if (this.hitPtt(x, y)) { this.pressPtt(); return null; }
    const kn = this.knobAt(x, y);
    if (kn) { this.turnTo(kn, x, y); this.drag = kn.id; this.lastScrub = this.t; }
    return null;
  }

  /** Pointer held down (mouse button or trigger): the grabbed knob follows it. */
  scrub(point: THREE.Vector3) {
    const [x, y] = this.px(point);
    if (!this.drag || this.t - this.lastScrub > 0.25) { const kn = this.knobAt(x, y); this.drag = kn?.id ?? ''; }
    this.lastScrub = this.t;
    const kn = KNOBS.find((q) => q.id === this.drag);
    if (kn) { this.ensureAudio(); this.turnTo(kn, x, y); }
  }

  private turnTo(kn: Knob, x: number, y: number) {
    const [cx, cy] = src(...kn.c);
    const a = clampA(angTo(cx, cy, x, y));
    const old = kn.id === 'volume' ? this.vol : this.tune;
    // detent clicks as it turns: one every 6 degrees
    const steps = Math.floor(Math.abs(Math.floor(a / 6) - Math.floor(old / 6)));
    if (steps) this.tick(Math.min(1, steps / 3));
    if (kn.id === 'volume') {
      this.vol = a;
      if (this.power && this.level < 0.08) this.msg = 'The volume is all the way down. Turn it up to hear the radio.';
    } else this.tune = a;
    this.updateHint();
    this.dirty = true;
  }

  private setPower(on: boolean) {
    this.power = on;
    this.clunk(on);
    if (!on) this.locked = false;
    this.updateHint();
    this.dirty = true;
  }

  private updateHint() {
    if (this.talkT >= 0) return;
    const wasLocked = this.locked;
    this.locked = this.power && this.level >= 0.08 && Math.abs(this.freq - this.station) <= LOCK;
    if (this.locked && !wasLocked) this.chime();
    if (this.onThief) {
      this.msg = 'A man\'s voice, low and quiet... Listen! Don\'t press the microphone, or he will hear you.';
      if (!this.heardThief) { this.heardThief = true; setTimeout(() => this.group.visible && this.onThief && this.onIntercept?.(), 700); }
      return;
    }
    if (!this.power) this.msg = 'Switch the radio on: flip the POWER switch up.';
    else if (this.level < 0.08) this.msg = 'It\'s on, but silent. Turn the VOLUME knob up.';
    else if (this.locked) this.msg = this.called ? 'Tuned in to the whale camp. Press PTT to talk again.' : 'Strong signal! The needle jumped. Press the PTT button on the microphone to call the camp.';
    else if (this.signal > 0.35) this.msg = 'Getting closer: hear the whistle? Turn the tuning knob slowly.';
    else this.msg = 'Only static. Turn the big MHz knob to the camp\'s frequency.';
  }

  private pressPtt() {
    if (!this.power) { this.msg = 'The radio is off. Flip the POWER switch up first.'; this.dirty = true; return; }
    if (this.onThief) { this.msg = 'Better stay quiet! If you talk on this channel, the thief will know someone is listening.'; this.dirty = true; return; }
    if (!this.locked) { this.squelch(0.5); this.msg = 'Only static answers. Tune to the camp\'s frequency first: Dr. Nour\'s letter in the trunk tells you which one.'; this.dirty = true; return; }
    if (this.talkT >= 0) return;
    this.talkT = 0;
    this.squelch(1);
    this.msg = '"Wadi Al-Hitan camp, this is the Time Explorer. Come in, over!"';
    this.dirty = true;
    setTimeout(() => {
      if (!this.group.visible) return;
      this.squelch(1);
      this.called = true;
      this.onCall?.();
      this.dirty = true;
    }, 2600);
  }

  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    if (this.talkT >= 0) { this.talkT += dt; if (this.talkT > 9) { this.talkT = -1; this.updateHint(); } this.dirty = true; }
    if (this.drag && this.t - this.lastScrub > 0.25) this.drag = '';
    // the needle swings toward the signal (with a little flutter), like a real meter
    const s = this.signal * (this.level >= 0.08 ? 1 : 0.8);
    const flutter = this.power ? Math.sin(this.t * 13) * 1.2 * (1 - s) + Math.sin(this.t * 31) * 0.6 : 0;
    const target = NEEDLE.rest + (NEEDLE.full - NEEDLE.rest) * (this.locked ? 0.98 : s * 0.85) + flutter;
    const nv = this.needle + (target - this.needle) * Math.min(1, dt * 6);
    if (Math.abs(nv - this.needle) > 0.05) { this.needle = nv; this.dirty = true; }
    this.sound();
    if (this.dirty) { this.dirty = false; this.draw(); }
  }

  // ---------- drawing ----------
  private draw() {
    this.top.draw((ctx, w, h) => {
      ctx.fillStyle = '#2b2118'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill();
      ctx.strokeStyle = '#c9a441'; ctx.lineWidth = 6; roundRect(ctx, 5, 5, w - 10, h - 10, 36); ctx.stroke();
      ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 48px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('Field radio', 44, 74);
      ctx.fillStyle = '#d8c7a6'; ctx.font = `28px ${SANS}`; ctx.fillText('Call the team at the Valley of the Whales', 330, 72);
      this.drawRadio(ctx);
      this.drawSide(ctx);
    });
  }

  private drawRadio(ctx: CanvasRenderingContext2D) {
    const talking = this.talkT >= 0 && this.talkT < 3.2;
    const W = IMG_W * RS, H = IMG_H * RS;
    if (talking && this.mic) { ctx.drawImage(this.mic, RX, RY, W, H); this.drawNeedle(ctx, true); return; }
    if (!this.base) return;
    ctx.drawImage(this.base, RX, RY, W, H);
    // meter lamps: dark when off, warm glow when on
    for (const r of [FACE, SWR]) {
      const [x0, y0] = src(r[0], r[1]); const [x1, y1] = src(r[2], r[3]);
      ctx.save();
      if (!this.power) { ctx.fillStyle = 'rgba(20,14,6,0.55)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
      else {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient((x0 + x1) / 2, y1, 10, (x0 + x1) / 2, y1, (x1 - x0) * 0.8);
        g.addColorStop(0, 'rgba(255,170,60,0.35)'); g.addColorStop(1, 'rgba(255,150,40,0)');
        ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      ctx.restore();
    }
    this.drawNeedle(ctx, false);
    // knobs: the painted knob, cut out and turned
    for (const kn of KNOBS) {
      const a = kn.id === 'volume' ? this.vol : this.tune;
      const [cx, cy] = src(...kn.c); const r = srcLen(kn.r);
      const [px0, py0] = pic(kn.c[0] - kn.r, kn.c[1] - kn.r); const pr = kn.r * SRC_S;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate(((a - kn.painted) * Math.PI) / 180);
      ctx.drawImage(this.base, px0, py0, pr * 2, pr * 2, -r, -r, r * 2, r * 2);
      ctx.restore();
      if (this.hoverId === kn.id || this.drag === kn.id) {
        ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.stroke();
      }
    }
    // power switch: the painted lever points down (OFF); flipped up when ON
    {
      const [cx, cy] = src(...POWER.c); const w = srcLen(POWER.w), hh = srcLen(POWER.h);
      if (this.power) {
        const [qx, qy] = pic(POWER.c[0] - POWER.w / 2, POWER.c[1] - POWER.h / 2);
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, -1);
        ctx.drawImage(this.base, qx, qy, POWER.w * SRC_S, POWER.h * SRC_S, -w / 2, -hh / 2, w, hh);
        ctx.restore();
        // pilot lamp
        const g = ctx.createRadialGradient(cx + w * 0.9, cy - hh * 0.1, 0, cx + w * 0.9, cy - hh * 0.1, 18);
        g.addColorStop(0, 'rgba(255,90,60,1)'); g.addColorStop(1, 'rgba(255,60,30,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + w * 0.9, cy - hh * 0.1, 18, 0, 7); ctx.fill();
      }
      if (this.hoverId === 'power') { ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = 5; roundRect(ctx, cx - w / 2 - 8, cy - hh / 2 - 8, w + 16, hh + 16, 10); ctx.stroke(); }
    }
    if (this.hoverId === 'ptt' || (this.locked && !this.called && !this.onThief && Math.sin(this.t * 5) > 0)) {
      const [x0, y0] = src(PTT.box[0], PTT.box[1]); const [x1, y1] = src(PTT.box[2], PTT.box[3]);
      ctx.strokeStyle = 'rgba(255,220,120,0.95)'; ctx.lineWidth = 5; roundRect(ctx, x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, 10); ctx.stroke();
    }
  }

  private drawNeedle(ctx: CanvasRenderingContext2D, pegged: boolean) {
    const [x0, y0] = src(FACE[0], FACE[1]); const [x1, y1] = src(FACE[2], FACE[3]);
    const [px, py] = src(...NEEDLE.pivot);
    const a = ((pegged ? NEEDLE.full : this.needle) * Math.PI) / 180;
    const L = srcLen(NEEDLE.len);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.strokeStyle = '#1d1712'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.sin(a) * L, py - Math.cos(a) * L); ctx.stroke();
    ctx.restore();
  }

  private drawSide(ctx: CanvasRenderingContext2D) {
    const X = 1000, Wd = 560;
    // Dr. Selim's taped note with the frequency clue
    ctx.save(); ctx.translate(X + Wd / 2, 210); ctx.rotate(-0.03);
    ctx.fillStyle = '#f3e6c4'; ctx.fillRect(-Wd / 2, -80, Wd, 170);
    ctx.fillStyle = 'rgba(220,210,170,0.8)'; ctx.fillRect(-60, -96, 120, 30);
    ctx.fillStyle = '#2b3a78'; ctx.font = `34px ${HAND}`; ctx.textAlign = 'center';
    if (this.caseOpen) {
      ctx.fillText('Camp: 7 × 3 MHz', 0, -30);
      ctx.font = `bold 38px ${HAND}`; ctx.fillStyle = '#9c2a22'; ctx.fillText('Strange voices: 14 MHz?', 0, 24);
      ctx.font = `28px ${HAND}`; ctx.fillStyle = '#2b3a78'; ctx.fillText("(Dr. Nour's warning)", 0, 66);
    } else if (this.letterRead) {
      ctx.fillText("Dr. Nour's camp channel:", 0, -30);
      ctx.font = `bold 46px ${HAND}`; ctx.fillText('7 × 3 MHz', 0, 26);
      ctx.font = `28px ${HAND}`; ctx.fillText('(from her letter in the trunk)', 0, 70);
    } else {
      ctx.fillText("The whale camp's channel?", 0, -30);
      ctx.font = `bold 36px ${HAND}`; ctx.fillText("Read Dr. Nour's letter!", 0, 22);
      ctx.font = `28px ${HAND}`; ctx.fillText('It is in the trunk.  — S.', 0, 66);
    }
    ctx.restore(); ctx.textAlign = 'left';
    // steps
    const steps: [string, boolean][] = [
      ['Flip POWER on', this.power],
      ['Turn the VOLUME up', this.power && this.level >= 0.08],
      ['Tune the MHz knob to the camp', this.locked || this.called],
      ['Press PTT on the mic to call', this.called],
    ];
    ctx.font = `bold 30px ${SANS}`;
    steps.forEach(([s, done], i) => {
      const y = 350 + i * 46;
      ctx.fillStyle = done ? '#9dff8a' : '#e8d6b0';
      ctx.fillText(`${done ? '✓' : `${i + 1}.`} ${s}`, X, y);
    });
    // message, or the camp's reply
    const text = !this.onThief && (this.called && this.talkT < 0 || (this.called && this.talkT > 3)) ? `Dr. Nour: "${this.reply}"` : this.msg;
    // the dial's frequency readout (lit only while the set is on)
    ctx.fillStyle = 'rgba(12,16,10,0.95)'; roundRect(ctx, X - 16, 548, Wd + 16, 62, 12); ctx.fill();
    ctx.font = `bold 34px ui-monospace, monospace`; ctx.fillStyle = !this.power ? '#4a4a40' : this.locked ? '#9dff8a' : '#ffcf6a';
    ctx.fillText(this.power ? `Dial: ${this.freq.toFixed(1)} MHz${this.locked ? '  ◉ LOCKED' : ''}` : 'Dial: ---- MHz', X, 591);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, X - 16, 622, Wd + 16, 246, 18); ctx.fill();
    ctx.fillStyle = this.called ? '#bfe8ff' : '#fff3d6'; ctx.font = `25px ${SANS}`;
    wrapText(ctx, text, Wd - 12).slice(0, 7).forEach((ln, i) => ctx.fillText(ln, X, 656 + i * 32));
    // back to the trunk
    const hov = this.hoverId === 'back';
    ctx.fillStyle = hov ? '#8a6a3e' : '#5a4630'; roundRect(ctx, ...this.backRect, 20); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.font = `bold 32px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(this.onBack ? 'Back to the chest' : 'Close the radio', this.backRect[0] + this.backRect[2] / 2, this.backRect[1] + 54); ctx.textAlign = 'left';
  }

  private drawX() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hoverX)) return;
      ctx.fillStyle = this.hoverX ? '#e24a3a' : '#a8322a'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(30, 30); ctx.lineTo(70, 70); ctx.moveTo(70, 30); ctx.lineTo(30, 70); ctx.stroke();
    });
  }

  // ---------- sound ----------
  private audio: { ctx: AudioContext; master: GainNode; noise: GainNode; whistle: OscillatorNode; whistleGain: GainNode; hum: GainNode; filter: BiquadFilterNode } | null = null;

  private ensureAudio() {
    if (this.audio) { void this.audio.ctx.resume(); return; }
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // static: looping white noise through a band-pass, like a speaker hiss
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.random());
      const ns = ctx.createBufferSource(); ns.buffer = buf; ns.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1800; filter.Q.value = 0.6;
      const noise = ctx.createGain(); noise.gain.value = 0;
      ns.connect(filter).connect(noise).connect(master); ns.start();
      // the heterodyne whistle that slides in pitch as you tune past a station
      const whistle = ctx.createOscillator(); whistle.type = 'sine'; whistle.frequency.value = 900;
      const whistleGain = ctx.createGain(); whistleGain.gain.value = 0;
      whistle.connect(whistleGain).connect(master); whistle.start();
      // a soft mains hum while the set is on
      const humOsc = ctx.createOscillator(); humOsc.type = 'triangle'; humOsc.frequency.value = 60;
      const hum = ctx.createGain(); hum.gain.value = 0;
      humOsc.connect(hum).connect(ctx.destination); humOsc.start();
      this.audio = { ctx, master, noise, whistle, whistleGain, hum, filter };
    } catch { /* no Web Audio: the radio still works, silently */ }
  }

  private sound() {
    const a = this.audio; if (!a) return;
    const now = a.ctx.currentTime;
    const on = this.power && this.group.visible;
    a.master.gain.setTargetAtTime(on ? this.level * 0.9 : 0, now, 0.06);
    a.hum.gain.setTargetAtTime(on ? 0.015 : 0, now, 0.1);
    const off = Math.abs(this.freq - this.station);
    const talkingBack = this.called && this.talkT > 2.6 && this.talkT < 9;
    a.noise.gain.setTargetAtTime(on ? (this.locked ? (talkingBack ? 0.05 : 0.04) : 0.32 * (1 - 0.6 * this.signal)) : 0, now, 0.05);
    a.filter.frequency.setTargetAtTime(1500 + Math.sin(this.t * 0.7) * 300, now, 0.2);
    const near = on && !this.locked && off < 1.6 ? 1 - off / 1.6 : 0;
    a.whistleGain.gain.setTargetAtTime(near * 0.16, now, 0.05);
    a.whistle.frequency.setTargetAtTime(180 + off * 1100, now, 0.03);
  }

  private blip(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', dest?: AudioNode) {
    const a = this.audio; if (!a) return;
    const o = a.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = a.ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest ?? a.ctx.destination); o.start(at); o.stop(at + dur + 0.02);
  }

  private burst(at: number, dur: number, vol: number, cutoff: number, dest?: AudioNode) {
    const a = this.audio; if (!a) return;
    const n = Math.ceil(a.ctx.sampleRate * dur);
    const b = a.ctx.createBuffer(1, n, a.ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.ctx.createBufferSource(); s.buffer = b;
    const f = a.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = a.ctx.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(dest ?? a.ctx.destination); s.start(at);
  }

  /** A mechanical detent click as a knob turns (heard even with the volume down). */
  private tick(strength = 1) { const a = this.audio; if (!a) return; this.burst(a.ctx.currentTime, 0.012, 0.25 * strength, 4000); }

  /** The heavy power switch: a clunk, then the set warming up (or dying away). */
  private clunk(on: boolean) {
    const a = this.audio; if (!a) return;
    const t = a.ctx.currentTime;
    this.burst(t, 0.05, 0.9, 1800);
    this.blip(on ? 95 : 70, t, 0.18, 0.35, 'sine');
    if (on) { this.burst(t + 0.08, 0.35, 0.18 * this.level + 0.04, 3000); }
  }

  /** Signal locked: a short two-tone chirp through the speaker. */
  private chime() { const a = this.audio; if (!a) return; const t = a.ctx.currentTime; this.blip(880, t, 0.12, 0.18, 'sine', a.master); this.blip(1320, t + 0.13, 0.18, 0.18, 'sine', a.master); }

  /** The "kssh" of the receiver as someone keys or lets go of a mic. */
  private squelch(vol: number) { const a = this.audio; if (!a) return; this.burst(a.ctx.currentTime, 0.22, 0.6 * vol, 5000, a.master); }
}
