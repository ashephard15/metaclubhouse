/** Tiny synthesized sound effects — no audio files needed. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private level = 0.8;
  /** Sound-effects volume, 0 to 1 (0 = off). */
  setVolume(v: number) { this.level = v; if (this.master) this.master.gain.value = v; }
  private get out(): AudioNode { return this.master ?? this.ctx!.destination; }

  unlock() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      this.master = this.ctx.createGain(); this.master.gain.value = this.level; this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + start;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.out);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  splash() { this.unlock(); this.tone(420, 0, 0.08, 'sine', 0.12); this.tone(260, 0.04, 0.18, 'sine', 0.1); this.tone(160, 0.1, 0.25, 'triangle', 0.06); }
  bite() { this.unlock(); this.tone(660, 0, 0.06, 'square', 0.06); this.tone(660, 0.12, 0.06, 'square', 0.06); }
  click() { this.unlock(); this.tone(880, 0, 0.08, 'triangle', 0.1); }
  wrong() { this.unlock(); this.tone(220, 0, 0.18, 'square', 0.08); this.tone(180, 0.12, 0.22, 'square', 0.08); }
  correct() { this.unlock(); [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.09, 0.3, 'triangle')); }
  portal() {
    this.unlock();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(200, t0);
    o.frequency.exponentialRampToValueAtTime(1200, t0 + 0.6);
    g.gain.setValueAtTime(0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
    o.connect(g).connect(this.out);
    o.start(t0);
    o.stop(t0 + 0.75);
  }
  /** A camera shutter: a quick click-clack. */
  shutter() { this.unlock(); this.tone(2400, 0, 0.03, 'square', 0.05); this.tone(1200, 0.05, 0.05, 'square', 0.05); }
  /** A key turning in a padlock: two metal clicks and the shackle springing open. */
  padlock() { this.unlock(); this.tone(1400, 0, 0.05, 'square', 0.06); this.tone(900, 0.07, 0.07, 'square', 0.06); this.tone(160, 0.16, 0.25, 'triangle', 0.15); }
  /** Phone ringing on the other end: two-tone rings (440 + 480 Hz). Returns how long it rings, in seconds. */
  ringing = false;
  private ringNodes: OscillatorNode[] = [];
  private ringTimer = 0;
  ring(times = 2): number {
    this.unlock();
    const on = 1.2, gap = 0.9, total = times * (on + gap);
    this.stopRing();
    if (!this.ctx) return 0.5;
    const t0 = this.ctx.currentTime + 0.15;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    for (let i = 0; i < times; i++) {
      const s = t0 + i * (on + gap);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.07, s + 0.03);
      g.gain.setValueAtTime(0.07, s + on - 0.03); g.gain.linearRampToValueAtTime(0, s + on);
    }
    g.connect(this.out);
    this.ringNodes = [440, 480].map((f) => { const o = this.ctx!.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t0); o.stop(t0 + total); return o; });
    this.ringing = true;
    this.ringTimer = window.setTimeout(() => { this.ringing = false; }, (total + 0.15) * 1000);
    return total + 0.15;
  }
  stopRing() {
    for (const o of this.ringNodes) { try { o.stop(); } catch { /* already stopped */ } }
    this.ringNodes = []; this.ringing = false; window.clearTimeout(this.ringTimer);
  }
  /** The friend picks up: a soft click. */
  pickUp() { this.unlock(); this.tone(1500, 0, 0.04, 'square', 0.05); this.tone(700, 0.05, 0.05, 'square', 0.04); }
  /** Hanging up: a click, then three short "call ended" beeps. */
  hangUp() {
    this.unlock(); this.stopRing();
    this.tone(900, 0, 0.05, 'square', 0.06); this.tone(400, 0.06, 0.06, 'square', 0.05);
    for (let i = 0; i < 3; i++) this.tone(620, 0.35 + i * 0.3, 0.18, 'sine', 0.09);
  }
  fanfare() { this.unlock(); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, i * 0.14, 0.4, 'triangle', 0.2)); }
}
