import * as THREE from 'three';
import { roundRect, wrapText } from './canvasText';
import type { Topic, MathVisual } from '../data/characters';

const BASE = import.meta.env.BASE_URL;
const CW = 640, CH = 360; // drawn at 2× for a sharp picture on the big board
const SUBJECT: Record<string, string> = { Science: '#3f9b5b', Math: '#3d79c9', History: '#c8962e' };

type Show =
  | { kind: 'idle' }
  | { kind: 'welcome'; name: string }
  | { kind: 'topic'; topic: Topic; solved: boolean };

/** The question a math picture asks, before it is solved. */
function question(v: MathVisual): string | null {
  switch (v.kind) {
    case 'split': return `${v.total} ÷ ${v.part} = ?`;
    case 'grid': return `${v.rows} × ${v.cols} = ?`;
    case 'groups': return `${v.groups} × ${v.each} = ?`;
    case 'steps': return `${v.steps} × ${v.each} = ?`;
    case 'square': return `${v.side} × ${v.side} = ?`;
    default: return null;
  }
}

/**
 * The lit tablet on a guide's kiosk in a scene picture. It sits on the four screen corners of the kiosk
 * picture and shows what the guide is explaining: a welcome page while waiting, then a picture,
 * a caption and the math for each question.
 */
export class KioskScreen {
  readonly mesh: THREE.Mesh;
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private pics = new Map<string, HTMLImageElement>();
  private showing: Show = { kind: 'idle' };
  private t = 0;
  private mission: { text: string; done: boolean }[] | null = null;
  private lastPulse = -1;

  /** `corners` are world points: top-left, top-right, bottom-right, bottom-left. */
  constructor(corners: THREE.Vector3[], readonly owner: string, readonly ownerName: string) {
    this.canvas.width = CW * 2; this.canvas.height = CH * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    // a 4×4 grid between the corners, so the slight perspective doesn't bend the picture
    const N = 4, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const [tl, tr, br, bl] = corners;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N;
      const top = tl.clone().lerp(tr, u), bot = bl.clone().lerp(br, u);
      const p = top.lerp(bot, v);
      pos.push(p.x, p.y, p.z); uv.push(u, 1 - v);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, fog: false, depthWrite: false }));
    this.redraw();
  }

  idle() { if (this.showing.kind !== 'idle') { this.showing = { kind: 'idle' }; this.redraw(); } }
  welcome() { this.showing = { kind: 'welcome', name: this.ownerName }; this.redraw(); }
  topic(topic: Topic, solved: boolean) { this.showing = { kind: 'topic', topic, solved }; this.redraw(); }
  /** A checklist shown on the waiting page while a mystery is under way (null: the normal welcome). */
  setMission(list: { text: string; done: boolean }[] | null) {
    const same = JSON.stringify(list) === JSON.stringify(this.mission);
    this.mission = list;
    if (!same && this.showing.kind === 'idle') this.redraw();
  }
  get isIdle() { return this.showing.kind === 'idle'; }

  /** Gentle pulse on the waiting page. */
  update(dt: number) {
    this.t += dt;
    const step = Math.floor(this.t * 4);
    if (this.showing.kind === 'idle' && step !== this.lastPulse) { this.lastPulse = step; this.redraw(); }
  }

  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }

  private pic(name: string): HTMLImageElement | null {
    let im = this.pics.get(name);
    if (!im) {
      im = new Image();
      im.onload = () => this.redraw();
      im.src = `${BASE}assets/${name}`;
      this.pics.set(name, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  private fit(im: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const s = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    this.ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  private redraw() {
    const ctx = this.ctx, s = this.showing;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#16394a'); bg.addColorStop(1, '#0b1f2b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
    // header bar
    ctx.fillStyle = '#d9a441'; ctx.fillRect(0, 0, CW, 44);
    ctx.fillStyle = '#3a2408'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText(`🦴 Nile Fossil Exhibit · Guide: ${this.ownerName}`, 16, 23);
    
    if (s.kind === 'idle' && this.mission) {
      ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('🗝 Expedition Key', 22, 82);
      this.mission.forEach((m, i) => {
        const y = 134 + i * 46;
        ctx.fillStyle = m.done ? '#9fe3b0' : '#ffffff'; ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText(`${m.done ? '✓' : '☐'}  ${m.text}`, 30, y);
      });
      const a = 0.55 + 0.45 * Math.sin(this.t * 3);
      ctx.fillStyle = `rgba(217,164,65,${a})`; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('👆 Tap for help', CW - 18, CH - 24); ctx.textAlign = 'left';
    } else if (s.kind === 'idle' || s.kind === 'welcome') {
      const am = this.pic('cutouts/ammonite.png');
      if (am) this.fit(am, 24, 66, 230, 230);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 50px system-ui, sans-serif';
      ctx.fillText(s.kind === 'idle' ? `Ask ${this.ownerName}!` : 'Hello, explorer!', 276, 120);
      ctx.fillStyle = '#cfe6ef'; ctx.font = 'bold 36px system-ui, sans-serif';
      const sub = s.kind === 'idle' ? 'Fossils and math challenges' : 'Pick a question!';
      wrapText(ctx, sub, CW - 300).slice(0, 3).forEach((l, i) => ctx.fillText(l, 276, 180 + i * 44));
      if (s.kind === 'idle') {
        const a = 0.55 + 0.45 * Math.sin(this.t * 3);
        ctx.fillStyle = `rgba(217,164,65,${a})`;
        roundRect(ctx, 150, CH - 64, CW - 300, 46, 23); ctx.fill();
        ctx.fillStyle = '#2b1a05'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('👆 Tap to start', CW / 2, CH - 40); ctx.textAlign = 'left';
      }
    } else {
      const { topic: t, solved } = s;
      const col = SUBJECT[t.subject ?? ''] ?? '#5a7f8f';
      const top = 58;
      // a big picture on the left, and one big line of math or a short caption on the right:
      // the screen is small in the scene, so it shows what she is talking about at a glance
      const im = t.screen?.img ? this.pic(t.screen.img) : null;
      if (im) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(ctx, 12, top, 290, CH - top - 12, 16); ctx.fill();
        this.fit(im, 20, top + 8, 274, CH - top - 28);
      }
      const tx = im ? 318 : 24, tw = CW - tx - 18;
      let y = top + 8;
      if (t.subject) {
        ctx.font = 'bold 26px system-ui, sans-serif';
        const w = ctx.measureText(t.subject).width + 32;
        ctx.fillStyle = col; roundRect(ctx, tx, y, w, 40, 20); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(t.subject, tx + 16, y + 21);
        y += 62;
      }
      const eq = t.visual ? (solved ? t.visual.equation : question(t.visual)) : null;
      if (eq) {
        let size = 76;
        ctx.font = `bold ${size}px system-ui, sans-serif`;
        while (ctx.measureText(eq).width > tw && size > 52) { size -= 4; ctx.font = `bold ${size}px system-ui, sans-serif`; }
        // "12 ÷ 4 = 3" fits on one line; longer answers ("4 × 5 = 20 trilobites") wrap the words
        const lines = wrapText(ctx, eq, tw);
        while (lines.length > 2 && size > 40) { size -= 6; ctx.font = `bold ${size}px system-ui, sans-serif`; lines.splice(0, lines.length, ...wrapText(ctx, eq, tw)); }
        ctx.fillStyle = solved ? '#9fe3b0' : '#ffd98a';
        lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, tx, y + size / 2 + i * (size + 6)));
        y += lines.slice(0, 2).length * (size + 6) + 10;
        if (solved) { ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillStyle = '#9fe3b0'; ctx.fillText('✓ Solved!', tx, Math.min(CH - 30, y + 20)); }
      } else if (t.screen?.caption) {
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px system-ui, sans-serif';
        for (const l of wrapText(ctx, t.screen.caption, tw).slice(0, 5)) { ctx.fillText(l, tx, y + 18); y += 44; }
      } else {
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px system-ui, sans-serif';
        for (const l of wrapText(ctx, t.ask, tw).slice(0, 5)) { ctx.fillText(l, tx, y + 18); y += 44; }
      }
    }
    // glass sheen
    const sh = ctx.createLinearGradient(0, 0, CW, CH);
    sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,0.03)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, CW, CH);
    this.tex.needsUpdate = true;
  }
}
