import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { drawCloseButton } from './guiArt';
import { PASS, demoCaptions, type PracticeQ, type SkillPath, type Visual } from '../data/practice';
import { drawDemo, demoFrameCount, glyphs } from './demoDraw';

const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const SANS = 'system-ui, sans-serif';
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const INK = '#3b2412', BROWN = '#7a3d0c', GOLD = '#e2a52b', GREEN = '#2f7a2f', RED = '#b3261e', PAPER = '#f6ead0';

type Rect = [number, number, number, number];
type Region = { r: Rect; id: string };
const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
const SUBJECT_COLOR: Record<string, string> = { Math: '#2b6cb0', Science: '#2f7a2f', History: '#9c4a12' };

export interface PracticeProgress { step: number; scores: number[] }
type Mode = 'learn' | 'demo' | 'question' | 'result' | 'done';

/**
 * A practice mission from the teacher, on one canvas (works in the headset too):
 * a path of 4 steps across the top; each step = a voiced lesson with a picture, then 3 questions.
 * 2 of 3 right unlocks the next step; otherwise the lesson comes round again.
 */
export class PracticePanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 110 * k);
  private regions: Region[] = [];
  private hover = '';
  private hoverX = false;
  private skill: SkillPath | null = null;
  private note = '';
  private progress: PracticeProgress = { step: 0, scores: [] };
  private mode: Mode = 'learn';
  private qi = 0;
  private right = 0;
  private picked = -1;
  /** "Show me how": which frame, how far its movement has played, and where to go back to after. */
  private frame = 0;
  private frameT = 1;
  private demoBack: 'learn' | 'question' = 'learn';
  /** Sounds and voice. */
  onSound: ((s: 'click' | 'good' | 'bad' | 'fanfare') => void) | null = null;
  onVoice: ((key: string) => void) | null = null;
  /** Every answer (for the teacher), and progress to save. */
  onAnswer: ((skill: SkillPath, step: number, q: number, correct: boolean, chose: string) => void) | null = null;
  onProgress: ((p: PracticeProgress, done: boolean) => void) | null = null;

  constructor() {
    this.top.mesh.userData.practiceAction = 'canvas';
    this.x.mesh.userData.practiceAction = 'close';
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

  open(skill: SkillPath, note: string | null, progress: PracticeProgress, position: THREE.Vector3, forward: THREE.Vector3) {
    setOnPicLoad(() => { if (this.group.visible) this.draw(); });
    this.skill = skill; this.note = note ?? '';
    this.progress = { step: Math.min(4, progress.step ?? 0), scores: [...(progress.scores ?? [])] };
    this.mode = this.progress.step >= 4 ? 'done' : 'learn';
    this.qi = 0; this.right = 0; this.picked = -1;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.draw(); this.drawX();
    this.speakNow();
  }

  hide() { this.group.visible = false; }

  /** Plays the movement in a "Show me how" frame. */
  update(dt: number) {
    if (!this.group.visible || this.mode !== 'demo' || this.frameT >= 1) return;
    const d = this.skill?.steps[this.progress.step]?.demo;
    // counting a meter by tens keeps pace with the voice (about half a second a mark)
    this.frameT = Math.min(1, this.frameT + dt / (d?.k === 'ruler' && this.frame === 1 ? 6 : 1.6));
    this.draw();
  }

  private startDemo(from: 'learn' | 'question') {
    this.demoBack = from; this.mode = 'demo'; this.frame = 0; this.frameT = 0;
    this.draw(); this.speakNow();
  }
  private gotoFrame(f: number) { this.frame = f; this.frameT = 0; this.draw(); this.speakNow(); }

  private speakNow() {
    const s = this.skill; if (!s) return;
    const st = this.progress.step;
    if (this.mode === 'learn') this.onVoice?.(`practice-${s.id}-${st}`);
    else if (this.mode === 'demo') this.onVoice?.(`demo-${s.id}-${st}-${this.frame}`);
    else if (this.mode === 'question' && this.picked < 0) this.onVoice?.(`practice-${s.id}-${st}-q${this.qi}`);
    else if (this.mode === 'done') this.onVoice?.('practice-done');
  }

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
    const s = this.skill; if (!s || !id) return null;
    const step = s.steps[this.progress.step];
    if (id === 'listen') { this.onSound?.('click'); this.speakNow(); return null; }
    if (id === 'showme') { this.onSound?.('click'); this.startDemo(this.mode === 'question' ? 'question' : 'learn'); return null; }
    if (this.mode === 'demo' && step.demo) {
      const n = demoFrameCount(step.demo);
      if (id === 'dnext') { this.onSound?.('click'); if (this.frame < n - 1) this.gotoFrame(this.frame + 1); return null; }
      if (id === 'dback') { this.onSound?.('click'); if (this.frame > 0) this.gotoFrame(this.frame - 1); return null; }
      if (id === 'dreplay') { this.onSound?.('click'); this.gotoFrame(0); return null; }
      if (id === 'ddone') {
        this.onSound?.('click');
        if (this.demoBack === 'question') { this.mode = 'question'; this.draw(); return null; }
        this.mode = 'question'; this.qi = 0; this.right = 0; this.picked = -1; this.draw(); this.speakNow(); return null;
      }
    }
    if (id === 'ready') { this.onSound?.('click'); this.mode = 'question'; this.qi = 0; this.right = 0; this.picked = -1; this.draw(); this.speakNow(); return null; }
    if (id === 'relearn') { this.onSound?.('click'); this.mode = 'learn'; this.draw(); this.speakNow(); return null; }
    if (id === 'finish') return 'close';
    if (id.startsWith('opt') && this.mode === 'question' && this.picked < 0) {
      const i = +id.slice(3), q = step.qs[this.qi];
      this.picked = i;
      const ok = i === q.answer;
      if (ok) this.right++;
      this.onSound?.(ok ? 'good' : 'bad');
      this.onAnswer?.(s, this.progress.step, this.qi, ok, q.options[i]);
      this.draw();
      return null;
    }
    if (id === 'next' && this.mode === 'question' && this.picked >= 0) {
      this.onSound?.('click');
      if (this.qi < 2) { this.qi++; this.picked = -1; this.draw(); this.speakNow(); return null; }
      // end of the step
      const st = this.progress.step;
      this.progress.scores[st] = Math.max(this.progress.scores[st] ?? 0, this.right);
      if (this.right >= PASS) {
        this.progress.step = st + 1;
        const done = this.progress.step >= 4;
        this.onProgress?.({ ...this.progress, scores: [...this.progress.scores] }, done);
        if (done) { this.mode = 'done'; this.onSound?.('fanfare'); this.onVoice?.('practice-done'); }
        else { this.mode = 'result'; this.onSound?.('good'); this.onVoice?.('practice-step-pass'); }
      } else {
        this.onProgress?.({ ...this.progress, scores: [...this.progress.scores] }, false);
        this.mode = 'result'; this.onVoice?.('practice-step-retry');
      }
      this.draw();
      return null;
    }
    if (id === 'nextstep' && this.mode === 'result') { this.onSound?.('click'); this.mode = 'learn'; this.draw(); this.speakNow(); return null; }
    return null;
  }

  // ---------------- drawing ----------------
  private drawX() { this.x.draw((ctx, w, h) => { if (!drawCloseButton(ctx, w, h, this.hoverX)) { ctx.clearRect(0, 0, w, h); ctx.fillStyle = this.hoverX ? '#d23a2a' : '#a8281c'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(68, 68); ctx.moveTo(68, 32); ctx.lineTo(32, 68); ctx.stroke(); } }); }

  private button(ctx: CanvasRenderingContext2D, id: string, r: Rect, label: string, color = GREEN) {
    const hov = this.hover === id;
    ctx.fillStyle = hov ? '#ffffff22' : '#00000000';
    ctx.save();
    ctx.shadowColor = '#00000055'; ctx.shadowBlur = hov ? 18 : 8; ctx.shadowOffsetY = 4;
    ctx.fillStyle = color; roundRect(ctx, r[0], r[1], r[2], r[3], r[3] / 2); ctx.fill();
    ctx.restore();
    if (hov) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 6; roundRect(ctx, r[0], r[1], r[2], r[3], r[3] / 2); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(r[3] * 0.42)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, r[0] + r[2] / 2, r[1] + r[3] / 2 + 2);
    this.regions.push({ r, id });
  }

  private draw() {
    const s = this.skill; if (!s) return;
    this.regions = [];
    this.top.draw((ctx) => {
      // parchment card
      ctx.clearRect(0, 0, PX, PH);
      ctx.fillStyle = '#5a3416'; roundRect(ctx, 0, 0, PX, PH, 48); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, '#fbf2dc'); g.addColorStop(1, '#efdcae');
      ctx.fillStyle = g; roundRect(ctx, 14, 14, PX - 28, PH - 28, 38); ctx.fill();
      // header: subject chip + title + teacher note
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = SUBJECT_COLOR[s.subject] ?? BROWN; roundRect(ctx, 50, 40, 190, 44, 22); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold 24px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(s.subject.toUpperCase(), 145, 71);
      ctx.textAlign = 'left'; ctx.fillStyle = BROWN; ctx.font = `bold 50px ${SANS}`;
      ctx.fillText(`Teacher\u2019s Mission: ${s.title}`, 260, 80, PX - 380);
      if (this.note) { ctx.fillStyle = '#6b4a2a'; ctx.font = `italic 26px ${SANS}`; ctx.fillText(`\u201c${this.note}\u201d`, 50, 124, PX - 140); }
      this.drawPath(ctx, s);
      const top = 260;
      if (this.mode === 'learn') this.drawLearn(ctx, s, top);
      else if (this.mode === 'demo') this.drawDemoMode(ctx, s, top);
      else if (this.mode === 'question') this.drawQuestion(ctx, s, top);
      else if (this.mode === 'result') this.drawResult(ctx, top);
      else this.drawDone(ctx, s, top);
    });
  }

  /** Four stepping stones: done (gold, ✓), current (glowing), locked (gray). */
  private drawPath(ctx: CanvasRenderingContext2D, s: SkillPath) {
    const y = 185, x0 = 190, dx = 410;
    ctx.strokeStyle = '#c8a46a'; ctx.lineWidth = 8; ctx.setLineDash([16, 14]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + dx * 3, y); ctx.stroke(); ctx.setLineDash([]);
    s.steps.forEach((st, i) => {
      const cx = x0 + i * dx, done = i < this.progress.step, cur = i === this.progress.step && this.mode !== 'done';
      ctx.fillStyle = done ? GOLD : cur ? '#fff6d8' : '#d6c9ae';
      ctx.strokeStyle = done ? '#9a6a10' : cur ? GOLD : '#a99c84'; ctx.lineWidth = cur ? 8 : 5;
      ctx.beginPath(); ctx.arc(cx, y, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = done ? '#fff' : cur ? BROWN : '#7c7060'; ctx.font = `bold 30px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(done ? '\u2713' : `${i + 1}`, cx, y + 2);
      ctx.textBaseline = 'alphabetic'; ctx.font = `${cur ? 'bold ' : ''}21px ${SANS}`; ctx.fillStyle = cur ? INK : '#6b5a48';
      ctx.fillText(st.title, cx, y + 58, 360);
    });
  }

  private drawLearn(ctx: CanvasRenderingContext2D, s: SkillPath, top: number) {
    const st = s.steps[this.progress.step];
    const hasPic = !!st.visual || !!st.demo;
    const tw = hasPic ? 720 : PX - 140;
    ctx.textAlign = 'left'; ctx.fillStyle = BROWN; ctx.font = `bold 40px ${SANS}`;
    const head = `Step ${this.progress.step + 1}: ${st.title}`, fit = Math.min(40, Math.floor((40 * (hasPic ? 740 : PX - 140)) / ctx.measureText(head).width));
    ctx.font = `bold ${fit}px ${SANS}`; ctx.fillText(head, 70, top + 40);
    ctx.fillStyle = INK; ctx.font = `38px ${HAND}`;
    const lines = wrapText(ctx, st.learn, tw);
    lines.forEach((l, i) => ctx.fillText(l, 70, top + 110 + i * 52));
    if (hasPic) {
      ctx.fillStyle = '#fffaf0'; roundRect(ctx, 830, top + 10, 700, 500, 24); ctx.fill();
      ctx.strokeStyle = '#d8bf8a'; ctx.lineWidth = 4; ctx.stroke();
      if (st.visual) drawVisual(ctx, st.visual, 830, top + 10, 700, 500);
      else if (st.demo) {
        // no picture of its own: show the finished worked example, shrunk to fit
        const W = 1100, H = 470, off = demoCanvas(W, H), oc = off.getContext('2d')!;
        oc.clearRect(0, 0, W, H); drawDemo(oc, st.demo, demoFrameCount(st.demo) - 1, 1, 0, 0, W, H);
        const sc = Math.min(680 / W, 480 / H); ctx.drawImage(off, 830 + 350 - (W * sc) / 2, top + 10 + 250 - (H * sc) / 2, W * sc, H * sc);
      }
    }
    this.button(ctx, 'listen', [70, PH - 150, 300, 86], '\u{1F50A} Hear it', '#8a6a3a');
    if (st.demo) this.button(ctx, 'showme', [PX / 2 - 230, PH - 150, 460, 86], '\u25B6 Show me how', '#c27a12');
    this.button(ctx, 'ready', [PX - 470, PH - 150, 400, 86], 'I\u2019m ready \u25B6');
  }

  /** "Show me how": the worked example, frame by frame, with its caption and controls. */
  private drawDemoMode(ctx: CanvasRenderingContext2D, s: SkillPath, top: number) {
    const st = s.steps[this.progress.step];
    const d = st.demo; if (!d) return;
    const caps = demoCaptions(d), n = demoFrameCount(d);
    ctx.textAlign = 'left'; ctx.fillStyle = BROWN; ctx.font = `bold 34px ${SANS}`;
    ctx.fillText(`Show me how: ${st.title}`, 70, top + 26);
    ctx.fillStyle = '#6b5a48'; ctx.font = `bold 24px ${SANS}`; ctx.textAlign = 'right';
    ctx.fillText(`${this.frame + 1} of ${n}`, PX - 70, top + 26);
    // the picture
    ctx.fillStyle = '#fffaf0'; roundRect(ctx, 60, top + 50, PX - 120, 470, 24); ctx.fill();
    ctx.strokeStyle = '#d8bf8a'; ctx.lineWidth = 4; ctx.stroke();
    drawDemo(ctx, d, this.frame, this.frameT, 60, top + 50, PX - 120, 470);
    // the caption, big
    ctx.fillStyle = INK; ctx.font = `38px ${HAND}`; ctx.textAlign = 'center';
    wrapText(ctx, caps[this.frame] ?? '', PX - 200).slice(0, 2).forEach((l, i) => ctx.fillText(l, PX / 2, top + 570 + i * 46));
    // progress dots
    for (let i = 0; i < n; i++) { ctx.fillStyle = i <= this.frame ? GOLD : '#d6c9ae'; ctx.beginPath(); ctx.arc(PX / 2 - ((n - 1) * 26) / 2 + i * 26, top + 650, 8, 0, Math.PI * 2); ctx.fill(); }
    if (this.frame > 0) this.button(ctx, 'dback', [70, PH - 130, 240, 80], '\u25C0 Back', '#8a6a3a');
    this.button(ctx, 'dreplay', [330, PH - 130, 320, 80], '\u21BB From the start', '#8a6a3a');
    if (this.frame < n - 1) this.button(ctx, 'dnext', [PX - 400, PH - 130, 330, 80], 'Next \u25B6', '#c27a12');
    else this.button(ctx, 'ddone', [PX - 520, PH - 130, 450, 80], this.demoBack === 'question' ? 'Back to the question \u25B6' : 'Now I try \u25B6');
  }

  private drawQuestion(ctx: CanvasRenderingContext2D, s: SkillPath, top: number) {
    const st = s.steps[this.progress.step];
    const q: PracticeQ = st.qs[this.qi];
    ctx.textAlign = 'left'; ctx.fillStyle = '#6b5a48'; ctx.font = `bold 26px ${SANS}`;
    ctx.fillText(`Step ${this.progress.step + 1} \u00b7 Question ${this.qi + 1} of 3`, 70, top + 20);
    // stars for right answers so far
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i < this.right ? GOLD : '#d6c9ae'; ctx.font = `40px ${SANS}`; ctx.fillText('\u2605', PX - 220 + i * 50, top + 26); }
    ctx.fillStyle = INK; ctx.font = `bold 42px ${SANS}`;
    const lines = wrapText(ctx, q.q, PX - 160);
    lines.forEach((l, i) => ctx.fillText(l, 70, top + 90 + i * 54));
    const oy = top + 110 + lines.length * 54;
    q.options.forEach((o, i) => {
      const r: Rect = [70, oy + i * 108, PX - 140, 92];
      const answered = this.picked >= 0, isRight = i === q.answer, isPicked = i === this.picked;
      const hov = !answered && this.hover === `opt${i}`;
      ctx.fillStyle = answered ? (isRight ? '#d8f0d0' : isPicked ? '#f6d4d0' : '#f3ead6') : hov ? '#fff4d0' : '#fffaf0';
      roundRect(ctx, r[0], r[1], r[2], r[3], 22); ctx.fill();
      ctx.strokeStyle = answered ? (isRight ? GREEN : isPicked ? RED : '#d8c7a0') : hov ? GOLD : '#c8a46a'; ctx.lineWidth = hov || (answered && (isRight || isPicked)) ? 6 : 3; ctx.stroke();
      ctx.fillStyle = SUBJECT_COLOR[s.subject] ?? BROWN; ctx.beginPath(); ctx.arc(r[0] + 50, r[1] + 46, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold 30px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ABC'[i], r[0] + 50, r[1] + 48);
      ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = `36px ${SANS}`; ctx.fillText(o, r[0] + 100, r[1] + 48, r[2] - 180);
      if (answered && isRight) { ctx.fillStyle = GREEN; ctx.font = `bold 40px ${SANS}`; ctx.fillText('\u2713', r[0] + r[2] - 60, r[1] + 48); }
      ctx.textBaseline = 'alphabetic';
      if (!answered) this.regions.push({ r, id: `opt${i}` });
    });
    if (this.picked >= 0) {
      const ok = this.picked === q.answer;
      const fy = oy + 3 * 108 + 6;
      ctx.fillStyle = ok ? '#e4f4dc' : '#fbe7e3'; roundRect(ctx, 70, fy, PX - 560, PH - fy - 40, 20); ctx.fill();
      ctx.fillStyle = ok ? GREEN : RED; ctx.font = `bold 32px ${SANS}`;
      ctx.fillText(ok ? 'That\u2019s right!' : 'Not quite.', 96, fy + 44);
      ctx.fillStyle = INK; ctx.font = `34px ${SANS}`;
      wrapText(ctx, q.why, PX - 640).slice(0, 3).forEach((l, i) => ctx.fillText(l, 96, fy + 92 + i * 44));
      this.button(ctx, 'next', [PX - 450, PH - 140, 380, 86], this.qi < 2 ? 'Next \u25B6' : 'See my score');
      if (!ok && st.demo) this.button(ctx, 'showme', [PX - 450, PH - 250, 380, 86], '\u25B6 Show me how', '#c27a12');
    }
  }

  private drawResult(ctx: CanvasRenderingContext2D, top: number) {
    const passed = (this.progress.scores[this.progress.step - 1] ?? 0) >= PASS && this.right >= PASS;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i < this.right ? GOLD : '#d6c9ae'; ctx.font = `110px ${SANS}`; ctx.fillText('\u2605', PX / 2 - 150 + i * 150, top + 170); }
    ctx.fillStyle = passed ? GREEN : BROWN; ctx.font = `bold 56px ${SANS}`;
    ctx.fillText(passed ? 'Step complete!' : 'Let\u2019s look at it again', PX / 2, top + 290);
    ctx.fillStyle = INK; ctx.font = `36px ${HAND}`;
    ctx.fillText(passed ? `You got ${this.right} out of 3. On to step ${this.progress.step + 1}!` : `You got ${this.right} out of 3. Read the lesson once more, then try again. You can do it!`, PX / 2, top + 360, PX - 200);
    this.button(ctx, 'nextstep', [PX / 2 - 220, PH - 190, 440, 96], passed ? 'Next step \u25B6' : 'Back to the lesson');
  }

  private drawDone(ctx: CanvasRenderingContext2D, s: SkillPath, top: number) {
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD; ctx.font = `150px ${SANS}`; ctx.fillText('\u{1F3C6}', PX / 2, top + 170);
    ctx.fillStyle = GREEN; ctx.font = `bold 60px ${SANS}`; ctx.fillText('Mission complete!', PX / 2, top + 280);
    ctx.fillStyle = INK; ctx.font = `36px ${HAND}`;
    ctx.fillText(`You worked through all 4 steps of ${s.title}, from the basics to game level.`, PX / 2, top + 350, PX - 200);
    ctx.fillText('Your teacher will see how well you did. You earned 5 deben!', PX / 2, top + 400, PX - 200);
    this.button(ctx, 'finish', [PX / 2 - 270, PH - 190, 540, 96], 'Back to the Clubhouse');
  }
}

// ---------------- the lesson pictures ----------------
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c = '#d08a1e') {
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 2; ctx.stroke();
}
function label(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size = 30, color = INK, align: CanvasTextAlign = 'center') {
  ctx.fillStyle = color; ctx.font = `bold ${size}px ${SANS}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); ctx.textBaseline = 'alphabetic';
}
export function drawVisual(ctx: CanvasRenderingContext2D, v: Visual, x: number, y: number, w: number, h: number) {
  ctx.save();
  const cx = x + w / 2;
  switch (v.k) {
    case 'groups': {
      const gw = Math.min(200, (w - 60) / v.groups - 20);
      const gx0 = cx - (v.groups * (gw + 20) - 20) / 2;
      for (let g = 0; g < v.groups; g++) {
        const bx = gx0 + g * (gw + 20), by = y + 90;
        ctx.fillStyle = '#e9d3a0'; roundRect(ctx, bx, by, gw, gw, 30); ctx.fill(); ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 4; ctx.stroke();
        const per = Math.ceil(Math.sqrt(v.each));
        for (let i = 0; i < v.each; i++) dot(ctx, bx + gw * ((i % per) + 0.5) / per, by + gw * (Math.floor(i / per) + 0.5) / per, Math.min(22, gw / per / 3));
        label(ctx, `${(g + 1) * v.each}`, bx + gw / 2, by + gw + 30, 30, GOLD);
      }
      label(ctx, `${v.groups} groups of ${v.each}: ${Array(v.groups).fill(v.each).join(' + ')}`, cx, y + 360, 32);
      label(ctx, `${v.groups} \u00d7 ${v.each} = ${v.groups * v.each}`, cx, y + 420, 44, BROWN);
      break;
    }
    case 'array': {
      const cell = Math.min(70, (w - 120) / v.cols, 300 / v.rows);
      const ax = cx - (v.cols * cell) / 2, ay = y + 60;
      for (let r = 0; r < v.rows; r++) { for (let c = 0; c < v.cols; c++) dot(ctx, ax + (c + 0.5) * cell, ay + (r + 0.5) * cell, cell * 0.32); label(ctx, `row ${r + 1}`, ax - 20, ay + (r + 0.5) * cell, 22, '#6b5a48', 'right'); }
      label(ctx, `${v.rows} rows of ${v.cols}`, cx, ay + v.rows * cell + 40, 32);
      label(ctx, `${v.rows} \u00d7 ${v.cols} = ${v.rows * v.cols}`, cx, ay + v.rows * cell + 95, 44, BROWN);
      if (v.note) label(ctx, v.note, cx, ay + v.rows * cell + 150, 26, '#6b5a48');
      break;
    }
    case 'share': {
      const each = v.total / v.groups;
      const gw = Math.min(190, (w - 60) / v.groups - 20), gx0 = cx - (v.groups * (gw + 20) - 20) / 2;
      label(ctx, `${v.total} coins shared by ${v.groups}`, cx, y + 50, 32);
      for (let g = 0; g < v.groups; g++) {
        const bx = gx0 + g * (gw + 20), by = y + 110;
        ctx.fillStyle = '#e9d3a0'; roundRect(ctx, bx, by, gw, 230, 26); ctx.fill(); ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 4; ctx.stroke();
        for (let i = 0; i < each; i++) dot(ctx, bx + gw / 2 + ((i % 2) - 0.5) * 50, by + 50 + Math.floor(i / 2) * 60, 22, '#e2b42b');
        label(ctx, `${each}`, bx + gw / 2, by + 260, 30, BROWN);
      }
      label(ctx, `${v.total} \u00f7 ${v.groups} = ${each}`, cx, y + 440, 44, BROWN);
      break;
    }
    case 'bars': {
      const max = Math.max(v.a[1], v.b[1]), bw = w - 120;
      [[v.a, '#b8652a'], [v.b, '#2b6cb0']].forEach(([b, col], i) => {
        const [name, len] = b as [string, number];
        const by = y + 90 + i * 150;
        label(ctx, name, x + 60, by - 26, 28, INK, 'left');
        ctx.fillStyle = col as string; roundRect(ctx, x + 60, by, (bw * len) / max, 60, 14); ctx.fill();
        if (i === 1) for (let s = 1; s * len < max + 0.01; s++) { ctx.strokeStyle = '#2b6cb0'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; roundRect(ctx, x + 60 + (bw * len * s) / max, by, (bw * len) / max, 60, 14); if (s * len + len <= max + 0.01) ctx.stroke(); }
        ctx.setLineDash([]);
        if (i === 1) for (let s = 0; (s + 1) * len <= max + 0.01; s++) label(ctx, `${s + 1}`, x + 60 + (bw * len * (s + 0.5)) / max, by + 30, 28, s ? '#2b6cb0' : '#fff');
      });
      label(ctx, `The short one fits ${v.a[1] / v.b[1]} times.`, cx, y + 380, 28, '#6b5a48');
      label(ctx, `${v.a[1]} \u00f7 ${v.b[1]} = ${v.a[1] / v.b[1]} times as long`, cx, y + 430, 38, BROWN);
      break;
    }
    case 'ruler': {
      const rw = w - 100, rx = x + 50, ry = y + 160, meters = Math.max(1, Math.ceil(v.m));
      ctx.fillStyle = '#f2c94c'; ctx.fillRect(rx, ry, rw, 80); ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 3; ctx.strokeRect(rx, ry, rw, 80);
      const per = rw / meters;
      for (let m = 0; m <= meters; m++) {
        ctx.beginPath(); ctx.moveTo(rx + m * per, ry); ctx.lineTo(rx + m * per, ry + 60); ctx.lineWidth = 4; ctx.stroke();
        label(ctx, `${m} m`, rx + m * per, ry + 106, 28); label(ctx, `${m * 100} cm`, rx + m * per, ry + 136, 22, '#8a6a10');
        if (m < meters) for (let c = 1; c < 10; c++) { const tx = rx + m * per + (c * per) / 10; ctx.beginPath(); ctx.moveTo(tx, ry); ctx.lineTo(tx, ry + (c === 5 ? 40 : 22)); ctx.lineWidth = 2; ctx.stroke(); if (meters === 1 || c === 5) label(ctx, `${m * 100 + c * 10}`, tx, ry + 66, 20, '#6b5a48'); }
      }
      // the length being shown
      ctx.fillStyle = '#c0392b'; roundRect(ctx, rx, ry - 50, per * v.m, 24, 12); ctx.fill();
      label(ctx, v.m === 1 ? '1 m = 100 cm' : `${v.m} m = ${Math.round(v.m * 100)} cm`, cx, y + 70, 40, BROWN);
      label(ctx, 'Each little space is 10 cm.', cx, y + 380, 28, '#6b5a48');
      label(ctx, '10 spaces = 100 cm = 1 m', cx, y + 420, 28, '#6b5a48');
      break;
    }
    case 'rect': {
      const sw = v.square ? 300 : 400, sh = 300, rx = cx - sw / 2, ry = y + 80;
      ctx.fillStyle = '#efdcae'; ctx.fillRect(rx, ry, sw, sh); ctx.strokeStyle = BROWN; ctx.lineWidth = 8; ctx.strokeRect(rx, ry, sw, sh);
      label(ctx, v.w, cx, ry - 30, 32, BROWN); label(ctx, v.w, cx, ry + sh + 34, 32, BROWN);
      label(ctx, v.h, rx - 60, ry + sh / 2, 32, BROWN); label(ctx, v.h, rx + sw + 60, ry + sh / 2, 32, BROWN);
      const a = parseFloat(v.w), b = parseFloat(v.h), unit = v.w.replace(/[\d.,\s]/g, '');
      label(ctx, v.square ? `4 \u00d7 ${a} = ${4 * a} ${unit}` : `${a} + ${b} + ${a} + ${b} = ${2 * (a + b)} ${unit}`, cx, y + 470, 32, BROWN);
      break;
    }
    case 'blocks': {
      let bx = x + 80;
      for (let i = 0; i < (v.hundreds ?? 0); i++) { ctx.fillStyle = '#9ad'; ctx.fillRect(bx, y + 80, 200, 200); ctx.strokeRect(bx, y + 80, 200, 200); bx += 220; }
      for (let i = 0; i < v.tens; i++) { for (let j = 0; j < 10; j++) { ctx.fillStyle = '#6bb36b'; ctx.fillRect(bx, y + 80 + j * 28, 28, 28); ctx.strokeStyle = '#2f6a2f'; ctx.lineWidth = 2; ctx.strokeRect(bx, y + 80 + j * 28, 28, 28); } bx += 50; }
      bx += 30;
      for (let i = 0; i < v.ones; i++) { ctx.fillStyle = '#e2b42b'; ctx.fillRect(bx, y + 332, 28, 28); ctx.strokeStyle = '#8a6a10'; ctx.strokeRect(bx, y + 332, 28, 28); bx += 40; }
      const n = (v.hundreds ?? 0) * 100 + v.tens * 10 + v.ones;
      label(ctx, `${v.tens} tens + ${v.ones} ones = ${n}`, cx, y + 440, 40, BROWN);
      break;
    }
    case 'numerals': {
      if (v.legend) {
        [[100, '100: coil of rope'], [10, '10: heel bone'], [1, '1: stroke']].forEach(([n, t], i) => {
          glyphs(ctx, n as number, x + 120, y + 60 + i * 140, 90);
          label(ctx, t as string, x + 300, y + 105 + i * 140, 34, INK, 'left');
        });
      } else {
        const s = 100;
        ctx.save(); ctx.globalAlpha = 0; const gw = glyphs(ctx, v.n, 0, 0, s); ctx.restore();
        glyphs(ctx, v.n, cx - gw / 2, y + 120, s);
        const parts = [...Array(Math.floor(v.n / 100)).fill(100), ...Array(Math.floor((v.n % 100) / 10)).fill(10), ...Array(v.n % 10).fill(1)];
        label(ctx, `${parts.join(' + ')} = ${v.n}`, cx, y + 320, parts.length > 6 ? 34 : 44, BROWN);
        label(ctx, 'coil = 100, heel bone = 10, stroke = 1', cx, y + 410, 28, '#6b5a48');
      }
      break;
    }
    case 'layers': {
      const n = v.labels.length, lh = 360 / n, cols = ['#e8c98e', '#cfa36a', '#b98a55', '#9c6f43', '#7d5735'];
      v.labels.forEach((t, i) => {
        ctx.fillStyle = cols[Math.min(i, cols.length - 1)]; ctx.beginPath();
        const ly = y + 60 + i * lh;
        ctx.moveTo(x + 50, ly + 8 * Math.sin(i)); ctx.bezierCurveTo(x + 250, ly - 10, x + 450, ly + 14, x + w - 50, ly); ctx.lineTo(x + w - 50, ly + lh); ctx.lineTo(x + 50, ly + lh); ctx.closePath(); ctx.fill();
        label(ctx, t, cx, ly + lh / 2 + 4, 28, i > 1 ? '#fff' : INK);
      });
      label(ctx, '\u2191 younger      older \u2193', cx, y + 460, 28, BROWN);
      break;
    }
    case 'steps': {
      const n = v.items.length, bw = (w - 60 - (n - 1) * 24) / n;
      v.items.forEach((t, i) => {
        const bx = x + 30 + i * (bw + 24), by = y + 120;
        ctx.fillStyle = '#efdcae'; roundRect(ctx, bx, by, bw, 260, 20); ctx.fill(); ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 4; ctx.stroke();
        label(ctx, `${i + 1}`, bx + bw / 2, by + 34, 34, BROWN);
        ctx.fillStyle = INK; ctx.font = `bold ${n > 3 ? 25 : 28}px ${SANS}`; ctx.textAlign = 'center';
        wrapText(ctx, t, bw - 16).forEach((l, j) => ctx.fillText(l, bx + bw / 2, by + 90 + j * 32));
        if (i < n - 1) label(ctx, '\u25B6', bx + bw + 12, by + 130, 22, '#a77b3a');
      });
      break;
    }
    case 'pics': {
      const n = v.items.length, gap = v.arrows ? 70 : 24, iw = (w - 60 - (n - 1) * gap) / n, ih = v.note ? 300 : 350;
      v.items.forEach((it, i) => {
        const bx = x + 30 + i * (iw + gap), im = pic(it.src);
        if (im) { const sc = Math.min(iw / im.width, (ih - 20) / im.height); ctx.drawImage(im, bx + iw / 2 - (im.width * sc) / 2, y + 20 + (ih - 20) / 2 - (im.height * sc) / 2, im.width * sc, im.height * sc); }
        ctx.fillStyle = INK; ctx.font = `bold 26px ${SANS}`; ctx.textAlign = 'center';
        wrapText(ctx, it.label, iw).slice(0, 3).forEach((l, j) => ctx.fillText(l, bx + iw / 2, y + ih + 34 + j * 30));
        if (v.arrows && i < n - 1) label(ctx, '\u2192', bx + iw + gap / 2, y + ih / 2 + 20, 50, BROWN);
      });
      if (v.note) { ctx.fillStyle = BROWN; ctx.font = `bold 26px ${SANS}`; wrapText(ctx, v.note, w - 60).slice(0, 2).forEach((l, j) => ctx.fillText(l, cx, y + 440 + j * 32)); }
      break;
    }
    case 'table': {
      const cw = (w - 60) / 2, rh = Math.min(100, 400 / (v.rows.length + 1));
      ctx.font = `bold 24px ${SANS}`; ctx.textAlign = 'center';
      [v.head, ...v.rows].forEach((r, i) => {
        const ry = y + 40 + i * rh;
        ctx.fillStyle = i === 0 ? '#e9d3a0' : i % 2 ? '#fffaf0' : '#f6ead0'; ctx.fillRect(x + 30, ry, w - 60, rh);
        ctx.strokeStyle = '#d8bf8a'; ctx.lineWidth = 2; ctx.strokeRect(x + 30, ry, cw, rh); ctx.strokeRect(x + 30 + cw, ry, cw, rh);
        r.forEach((t, c) => { ctx.fillStyle = i === 0 ? BROWN : INK; ctx.font = `${i === 0 ? 'bold ' : ''}24px ${SANS}`; const ls = wrapText(ctx, t, cw - 24).slice(0, 3); ls.forEach((l, j) => ctx.fillText(l, x + 30 + cw * c + cw / 2, ry + rh / 2 + 8 + (j - (ls.length - 1) / 2) * 28)); });
      });
      break;
    }
    case 'swap': {
      [v.a, v.b].forEach((p, i) => {
        const bx = i ? x + w - 290 : x + 30;
        ctx.fillStyle = '#efdcae'; roundRect(ctx, bx, y + 120, 260, 220, 24); ctx.fill(); ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 4; ctx.stroke();
        label(ctx, p[0], bx + 130, y + 165, 32, BROWN);
        ctx.fillStyle = INK; ctx.font = `24px ${SANS}`; ctx.textAlign = 'center'; wrapText(ctx, p[1], 220).forEach((l, j) => ctx.fillText(l, bx + 130, y + 225 + j * 30));
      });
      label(ctx, '\u21C4', cx, y + 230, 80, GREEN); label(ctx, 'swap', cx, y + 290, 26, GREEN);
      label(ctx, 'No coins: each gets what they need.', cx, y + 420, 28, BROWN);
      break;
    }
    case 'scale': {
      ctx.strokeStyle = BROWN; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx, y + 340); ctx.lineTo(cx, y + 110); ctx.moveTo(cx - 220, y + 110); ctx.lineTo(cx + 220, y + 110); ctx.moveTo(cx - 70, y + 340); ctx.lineTo(cx + 70, y + 340); ctx.stroke();
      [[-1, v.left, '#c98a3a'], [1, v.right, '#b0703a']].forEach(([sd, t, col]) => {
        const px = cx + (sd as number) * 220;
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, y + 110); ctx.lineTo(px - 80, y + 220); ctx.moveTo(px, y + 110); ctx.lineTo(px + 80, y + 220); ctx.stroke();
        ctx.fillStyle = col as string; ctx.beginPath(); ctx.ellipse(px, y + 225, 100, 22, 0, 0, Math.PI * 2); ctx.fill();
        label(ctx, t as string, px, y + 275, 28, INK);
      });
      label(ctx, 'level', cx, y + 80, 24, GREEN);
      ctx.fillStyle = BROWN; ctx.font = `bold 28px ${SANS}`; ctx.textAlign = 'center'; wrapText(ctx, v.note, w - 60).forEach((l, j) => ctx.fillText(l, cx, y + 420 + j * 34));
      break;
    }
    case 'ramp': {
      const gy = y + 320;
      ctx.fillStyle = '#c9a26a'; ctx.fillRect(x + 30, gy, w - 60, 14);
      // left: lifting straight up
      ctx.fillStyle = '#d9c39a'; ctx.fillRect(x + 220, gy - 200, 60, 200);
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x + 80, gy - 60, 70, 60);
      ctx.strokeStyle = RED; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x + 115, gy - 75); ctx.lineTo(x + 115, gy - 190); ctx.stroke();
      ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x + 95, gy - 185); ctx.lineTo(x + 135, gy - 185); ctx.lineTo(x + 115, gy - 225); ctx.fill();
      label(ctx, 'Lift straight up:', x + 160, y + 390, 24, RED); label(ctx, 'BIG force, short way', x + 160, y + 425, 24, RED);
      // right: the ramp
      ctx.fillStyle = '#d9c39a'; ctx.beginPath(); ctx.moveTo(x + 360, gy); ctx.lineTo(x + w - 60, gy); ctx.lineTo(x + w - 60, gy - 200); ctx.fill();
      const ang = Math.atan2(200, w - 420);
      ctx.save(); ctx.translate(x + 470, gy - (110 * 200) / (w - 420)); ctx.rotate(-ang); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-35, -60, 70, 60);
      ctx.strokeStyle = GREEN; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(45, -30); ctx.lineTo(120, -30); ctx.stroke(); ctx.fillStyle = GREEN; ctx.beginPath(); ctx.moveTo(115, -42); ctx.lineTo(140, -30); ctx.lineTo(115, -18); ctx.fill(); ctx.restore();
      label(ctx, 'Push up a long ramp:', x + 520, y + 390, 24, GREEN); label(ctx, 'small force, longer way', x + 520, y + 425, 24, GREEN);
      label(ctx, 'Same height, less force with the ramp.', cx, y + 60, 28, BROWN);
      break;
    }
    case 'triangle': {
      const r = 150, ty = y + 230, P = [0, 1, 2].map((i) => [cx + r * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3), ty + r * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3)]);
      ctx.fillStyle = '#ffe2b0'; ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 10; ctx.beginPath(); P.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fill(); ctx.stroke();
      label(ctx, v.center, cx, ty + 20, 40, RED);
      const mids = [0, 1, 2].map((i) => [(P[i][0] + P[(i + 1) % 3][0]) / 2, (P[i][1] + P[(i + 1) % 3][1]) / 2]);
      const off = [[60, -20], [0, 40], [-60, -20]];
      v.sides.forEach((t, i) => label(ctx, t, mids[i][0] + off[i][0], mids[i][1] + off[i][1], 32, BROWN));
      label(ctx, v.note, cx, y + 450, 28, INK);
      break;
    }
    case 'cartouche': {
      ctx.fillStyle = '#f3e1b0'; ctx.strokeStyle = BROWN; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(cx, y + 210, 120, 180, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 90, y + 410); ctx.lineTo(cx + 90, y + 410); ctx.stroke();
      ctx.fillStyle = '#e2a52b'; ctx.beginPath(); ctx.arc(cx, y + 110, 38, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#b97a10'; ctx.lineWidth = 4; ctx.stroke();
      label(ctx, 'RA', cx, y + 110, 22, BROWN);
      label(ctx, 'mes', cx, y + 210, 34, INK); label(ctx, 'ses', cx, y + 280, 34, INK);
      label(ctx, '\u2190 sun god Ra', cx + 140, y + 110, 24, BROWN, 'left'); label(ctx, 'goes first', cx + 168, y + 140, 22, BROWN, 'left');
      label(ctx, 'oval = royal name', cx - 140, y + 240, 24, BROWN, 'right');
      label(ctx, 'The oval protects the name.', cx, y + 465, 26, '#6b5a48');
      break;
    }
    case 'nile': {
      ctx.fillStyle = '#f1d9a0'; ctx.fillRect(x + 30, y + 30, w - 60, 440);
      const rx = x + 200;
      ctx.strokeStyle = '#7cb04a'; ctx.lineWidth = 80; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rx, y + 460); ctx.bezierCurveTo(rx + 70, y + 330, rx - 60, y + 190, rx + 10, y + 80); ctx.stroke();
      ctx.strokeStyle = '#3c8ed6'; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(rx, y + 460); ctx.bezierCurveTo(rx + 70, y + 330, rx - 60, y + 190, rx + 10, y + 80); ctx.stroke();
      ctx.fillStyle = '#7cb04a'; ctx.beginPath(); ctx.moveTo(rx + 10, y + 90); ctx.lineTo(rx - 80, y + 40); ctx.lineTo(rx + 100, y + 40); ctx.fill(); ctx.lineCap = 'butt';
      label(ctx, 'N \u2191', x + w - 80, y + 65, 30, INK);
      label(ctx, 'Desert', x + 90, y + 300, 26, '#a07a3a'); label(ctx, 'Desert', x + w - 110, y + 420, 30, '#a07a3a');
      if (v.travel) {
        label(ctx, '\u2191 Floating north:', x + 300, y + 150, 26, '#1f5fa0', 'left'); label(ctx, 'the current carries you', x + 300, y + 182, 22, '#1f5fa0', 'left');
        label(ctx, '\u2193 Sailing south:', x + 300, y + 260, 26, GREEN, 'left'); label(ctx, 'the north wind pushes', x + 300, y + 292, 22, GREEN, 'left');
        label(ctx, 'to the sea', rx + 10, y + 52, 20, '#fff');
      } else {
        label(ctx, 'Blue = the Nile', x + 300, y + 150, 28, '#1f5fa0', 'left'); label(ctx, 'Green = farms and towns', x + 300, y + 195, 28, GREEN, 'left');
        label(ctx, 'People lived by the water.', x + 300, y + 250, 28, BROWN, 'left');
      }
      break;
    }
    case 'pyramid': {
      const by = y + 380;
      ctx.fillStyle = '#e8c98e'; ctx.beginPath(); ctx.moveTo(cx - 200, by); ctx.lineTo(cx, by - 260); ctx.lineTo(cx + 200, by); ctx.fill();
      ctx.fillStyle = '#cfa36a'; ctx.beginPath(); ctx.moveTo(cx + 40, by - 20); ctx.lineTo(cx, by - 260); ctx.lineTo(cx + 200, by); ctx.fill();
      label(ctx, 'N', cx, y + 40, 32, RED); label(ctx, 'S', cx, by + 32, 30, INK); label(ctx, 'W', cx - 250, by - 110, 32, INK); label(ctx, 'E', cx + 250, by - 110, 32, INK);
      label(ctx, 'Each side faces N, S, E or W', cx, y + 470, 26, BROWN);
      label(ctx, 'Tomb for Khufu', cx - 250, y + 120, 24, BROWN); label(ctx, '~4,500 years ago', cx - 250, y + 150, 22, '#6b5a48');
      break;
    }
    case 'grid': {
      const cs = 100, gx = x + 50, gy = y + 60;
      ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 2;
      for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(gx + i * cs, gy); ctx.lineTo(gx + i * cs, gy + 3 * cs); ctx.stroke(); }
      for (let j = 0; j <= 3; j++) { ctx.beginPath(); ctx.moveTo(gx, gy + j * cs); ctx.lineTo(gx + 6 * cs, gy + j * cs); ctx.stroke(); }
      for (let i = 0; i < 6; i++) label(ctx, `${i + 1}`, gx + i * cs + cs / 2, gy + 3 * cs + 26, 22, '#6b5a48');
      ctx.fillStyle = RED; ctx.fillRect(gx - 6, gy + 1.5 * cs - 30, 12, 60); label(ctx, 'stake', gx, gy + 1.5 * cs - 50, 22, RED);
      ctx.strokeStyle = '#2b6cb0'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(gx, gy + 1.5 * cs); ctx.lineTo(gx + 2.5 * cs, gy + 1.5 * cs); ctx.stroke();
      dot(ctx, gx + 2.5 * cs, gy + 1.5 * cs, 16, '#e2b42b'); label(ctx, 'fossil', gx + 2.5 * cs, gy + 1.5 * cs + 34, 22, INK);
      label(ctx, 'Each square = 1 m', gx + 3 * cs, gy - 26, 26, BROWN);
      label(ctx, '2 and a half squares east = 2.5 m = 250 cm', cx, y + 440, 28, BROWN);
      break;
    }
  }
  ctx.restore();
}

/** The game's own pictures for lessons; a redraw is asked for when each one arrives. */
const PICS = new Map<string, HTMLImageElement>();
export let onPicLoad: (() => void) | null = null;
export function setOnPicLoad(f: (() => void) | null) { onPicLoad = f; }
function pic(name: string): HTMLImageElement | null {
  let im = PICS.get(name);
  if (!im) { im = new Image(); im.onload = () => onPicLoad?.(); im.src = `${import.meta.env.BASE_URL}assets/cutouts/${name}.png`; PICS.set(name, im); }
  return im.complete && im.naturalWidth ? im : null;
}
let demoCnv: HTMLCanvasElement | null = null;
function demoCanvas(w: number, h: number) {
  if (!demoCnv) demoCnv = document.createElement('canvas');
  if (demoCnv.width !== w || demoCnv.height !== h) { demoCnv.width = w; demoCnv.height = h; }
  return demoCnv;
}
