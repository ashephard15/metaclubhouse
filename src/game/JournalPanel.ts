import * as THREE from 'three';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import { gui, drawCloseButton } from './guiArt';
import { HUNT_FINDS, BURIED } from '../data/hunt';

const BASE = import.meta.env.BASE_URL;
const PX = 1600, PH = 1000, M = 1.55;
const k = M / PX;
const HAND = '"Patrick Hand", "Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';
const INK = '#3b2412', RED = '#9a2e1c', BLUE = '#1f4f7a', GREEN = '#2f6b2a';

/** What the journal needs to know to fill in the checklist page. */
export interface JournalState { owner: string; kit: boolean; started: boolean; found: Set<string> }

type Page = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, st: JournalState, pic: (n: string) => HTMLImageElement | null) => void;

/**
 * A scientist's field journal, open on two pages: notes, sketches, facts and worked-out math.
 * The arrows turn the pages; page 2 is the live checklist for today's dig-site search.
 */
export class JournalPanel {
  group = new THREE.Group();
  private book = new CanvasPlane(PX, PH, M);
  private x = new CanvasPlane(100, 100, 120 * k);
  private prev = new CanvasPlane(160, 140, 150 * k);
  private next = new CanvasPlane(160, 140, 150 * k);
  private spread = 0;
  private st: JournalState = { owner: '', kit: false, started: false, found: new Set() };
  private hover: THREE.Object3D | null = null;
  private pics = new Map<string, HTMLImageElement>();

  constructor() {
    this.book.mesh.userData.journalAction = 'none';
    this.x.mesh.userData.journalAction = 'close';
    this.prev.mesh.userData.journalAction = 'prev';
    this.next.mesh.userData.journalAction = 'next';
    this.x.mesh.position.set((PX / 2 - 40) * k, (PH / 2 - 40) * k, 0.003);
    this.prev.mesh.position.set((-PX / 2 + 70) * k, (-PH / 2 + 66) * k, 0.003);
    this.next.mesh.position.set((PX / 2 - 70) * k, (-PH / 2 + 66) * k, 0.003);
    this.group.add(this.book.mesh, this.x.mesh, this.prev.mesh, this.next.mesh);
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.book.mesh ? 24 : 25; }
    });
    this.group.visible = false;
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] { return this.group.visible ? [this.x.mesh, this.prev.mesh, this.next.mesh, this.book.mesh] : []; }

  open(st: JournalState, position: THREE.Vector3, forward: THREE.Vector3, spread = 0) {
    this.st = st;
    this.spread = spread;
    this.group.position.copy(position);
    this.group.lookAt(position.x - forward.x, position.y, position.z - forward.z);
    this.group.visible = true;
    this.drawAll();
  }

  hide() { this.group.visible = false; }

  /** 'close' when the ✕ is pressed; the arrows turn pages here. */
  action(obj: THREE.Object3D): 'close' | 'turn' | null {
    const a = obj.userData.journalAction;
    if (a === 'close') return 'close';
    if (a === 'prev' && this.spread > 0) { this.spread--; this.drawAll(); return 'turn'; }
    if (a === 'next' && this.spread < PAGES.length / 2 - 1) { this.spread++; this.drawAll(); return 'turn'; }
    return null;
  }

  setHovered(obj: THREE.Object3D | null) {
    if (obj === this.hover) return;
    this.hover = obj;
    if (this.group.visible) this.drawButtons();
  }

  private pic = (name: string): HTMLImageElement | null => {
    let im = this.pics.get(name);
    if (!im) {
      im = new Image();
      im.onload = () => { if (this.group.visible) this.drawBook(); };
      im.src = `${BASE}assets/${name}`;
      this.pics.set(name, im);
    }
    return im.complete && im.width ? im : null;
  };

  private drawAll() { this.drawBook(); this.drawButtons(); }

  private drawButtons() {
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, this.hover === this.x.mesh)) return;
      ctx.fillStyle = '#6b2f22'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
    });
    const last = PAGES.length / 2 - 1;
    for (const [plane, name, enabled] of [[this.prev, 'arrow-left', this.spread > 0], [this.next, 'arrow-right', this.spread < last]] as const) {
      plane.draw((ctx, w, h) => {
        const im = gui(name);
        if (!im) return;
        ctx.globalAlpha = enabled ? 1 : 0.3;
        const hov = enabled && this.hover === plane.mesh, s = Math.min(w / im.width, h / im.height) * (hov ? 0.98 : 0.86);
        if (hov) { ctx.shadowColor = 'rgba(255,212,80,1)'; ctx.shadowBlur = 18; }
        ctx.drawImage(im, (w - im.width * s) / 2, (h - im.height * s) / 2, im.width * s, im.height * s);
      });
    }
  }

  private drawBook() {
    const st = this.st, sp = this.spread;
    this.book.draw((ctx, w, h) => {
      // leather cover
      const lg = ctx.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#6a3a1c'); lg.addColorStop(1, '#4a2410');
      ctx.fillStyle = lg; roundRect(ctx, 0, 0, w, h, 46); ctx.fill();
      ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); roundRect(ctx, 16, 16, w - 32, h - 32, 36); ctx.stroke(); ctx.setLineDash([]);
      // two paper pages and the spine shadow
      for (const side of [0, 1]) {
        const px = side ? w / 2 + 6 : 40, pw = w / 2 - 46;
        const pg = ctx.createLinearGradient(px, 0, px + pw, 0);
        pg.addColorStop(side ? 0 : 1, '#e3cfa2'); pg.addColorStop(side ? 0.12 : 0.88, '#f6e9c8'); pg.addColorStop(side ? 1 : 0, '#efdfb8');
        ctx.fillStyle = pg; roundRect(ctx, px, 34, pw, h - 68, 14); ctx.fill();
        // faint ruled lines
        ctx.strokeStyle = 'rgba(80,110,150,0.14)'; ctx.lineWidth = 2;
        for (let ly = 150; ly < h - 80; ly += 44) { ctx.beginPath(); ctx.moveTo(px + 30, ly); ctx.lineTo(px + pw - 30, ly); ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(60,30,10,0.28)'; ctx.fillRect(w / 2 - 8, 34, 16, h - 68);
      // the two pages of this spread
      for (const side of [0, 1]) {
        const i = sp * 2 + side;
        const px = side ? w / 2 + 6 : 40, pw = w / 2 - 46;
        ctx.save();
        ctx.beginPath(); ctx.rect(px, 34, pw, h - 68); ctx.clip();
        PAGES[i](ctx, px + 46, 60, pw - 92, h - 190, st, this.pic);
        ctx.restore();
        ctx.fillStyle = 'rgba(59,36,18,0.6)'; ctx.font = `26px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(`${i + 1}`, px + pw / 2, h - 52);
      }
    });
  }
}

// ---------- drawing helpers (pen-and-ink style) ----------
function title(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, w: number) {
  ctx.fillStyle = RED; ctx.font = `bold 46px ${HAND}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t, x, y + 44, w);
  ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 58); ctx.lineTo(x + Math.min(w, ctx.measureText(t).width + 10), y + 56); ctx.stroke();
}
/** Handwritten paragraph; returns the y below it. */
function note(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, size = 30, color = INK): number {
  ctx.fillStyle = color; ctx.font = `${size}px ${HAND}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const lines = wrapText(ctx, t, w);
  lines.forEach((l, i) => ctx.fillText(l, x, y + size + i * size * 1.38));
  return y + size * 0.4 + lines.length * size * 1.38;
}
/** A boxed worked solution, like math done in the margin. */
function mathBox(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, w: number) {
  const lh = 42, h = lines.length * lh + 34;
  ctx.fillStyle = 'rgba(31,79,122,0.08)'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); roundRect(ctx, x, y, w, h, 16); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = BLUE; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => { ctx.font = `${i === lines.length - 1 ? 'bold ' : ''}32px ${HAND}`; ctx.fillText(l, x + 22, y + 46 + i * lh, w - 40); });
  return y + h;
}
function factTag(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, w: number) {
  ctx.fillStyle = 'rgba(47,107,42,0.12)'; roundRect(ctx, x, y, w, 10, 8);
  const end = note(ctx, `★ FACT: ${t}`, x + 18, y + 4, w - 36, 28, GREEN);
  ctx.strokeStyle = GREEN; ctx.lineWidth = 3; roundRect(ctx, x, y, w, end - y + 14, 14); ctx.stroke();
  return end + 14;
}
function photo(ctx: CanvasRenderingContext2D, im: HTMLImageElement | null, x: number, y: number, w: number, h: number, tilt = -0.04) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(tilt);
  ctx.fillStyle = '#fbf7ee'; ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 10; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.shadowBlur = 0;
  if (im) { const s = Math.min((w - 24) / im.width, (h - 24) / im.height); ctx.drawImage(im, -im.width * s / 2, -im.height * s / 2, im.width * s, im.height * s); }
  ctx.fillStyle = 'rgba(230,214,150,0.85)'; ctx.fillRect(-40, -h / 2 - 12, 80, 26); // tape
  ctx.restore();
}

// ---------- the pages ----------
const PAGES: Page[] = [
  // 1 — cover page
  (ctx, x, y, w, h, st) => {
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `bold 70px ${HAND}`; ctx.fillText('Field Journal', x + w / 2, y + 150);
    ctx.font = `36px ${HAND}`; ctx.fillText(st.owner || 'Dr. Hassan', x + w / 2, y + 215);
    ctx.fillText('Desert Dig Camp · Season 12', x + w / 2, y + 265);
    // compass rose sketch
    const cx = x + w / 2, cy = y + 470, r = 120;
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - 0.25) * r * 0.25, cy + Math.sin(a - 0.25) * r * 0.25); ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#c9963c' : RED; ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = INK; ctx.font = `bold 34px ${HAND}`; ctx.fillText('N', cx, cy - r - 14);
    ctx.font = `28px ${HAND}`; ctx.fillStyle = 'rgba(59,36,18,0.8)';
    ctx.fillText('If found, please return', x + w / 2, y + h - 60);
    ctx.fillText('to the finds tent!', x + w / 2, y + h - 22);
  },
  // 2 — today's search (live checklist)
  (ctx, x, y, w, _h, st, pic) => {
    title(ctx, "Today's Finds", x, y, w);
    let yy = note(ctx, st.started ? 'Search the dig site. Dig gently and tick each find!' : 'Ask me about searching the dig, and I will put you to work!', x, y + 76, w, 28);
    const box = (done: boolean, by: number) => {
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x, by - 30, 34, 34);
      if (done) { ctx.strokeStyle = GREEN; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 5, by - 14); ctx.lineTo(x + 15, by - 2); ctx.lineTo(x + 40, by - 40); ctx.stroke(); }
    };
    yy += 22;
    box(st.kit, yy + 20);
    ctx.fillStyle = st.kit ? GREEN : RED; ctx.font = `bold 30px ${HAND}`; ctx.textAlign = 'left';
    ctx.fillText(st.kit ? 'Dig tool kit — got it!' : 'FIRST: dig tool kit (tent, on the floor)', x + 52, yy + 18, w - 60);
    yy += 66;
    for (const f of HUNT_FINDS) {
      const got = st.found.has(f.id);
      box(got, yy + 20);
      ctx.fillStyle = got ? GREEN : INK; ctx.font = `30px ${HAND}`; ctx.fillText(f.name, x + 52, yy + 18, w - 150);
      ctx.fillStyle = 'rgba(59,36,18,0.55)'; ctx.font = `22px ${HAND}`; ctx.fillText(f.kind, x + 52, yy + 46);
      const im = got ? pic(`props/camp/${f.img}`) : null;
      if (im) { const s = 56 / Math.max(im.width, im.height); ctx.drawImage(im, x + w - 70, yy - 18, im.width * s, im.height * s); }
      yy += 80;
    }
    ctx.fillStyle = RED; ctx.font = `bold 32px ${HAND}`; ctx.fillText(`Found ${HUNT_FINDS.filter((f) => st.found.has(f.id)).length} of ${HUNT_FINDS.length}`, x, yy + 20);
  },
  // 3 — the grid
  (ctx, x, y, w) => {
    title(ctx, 'Day 1: Setting up the grid', x, y, w);
    let yy = note(ctx, 'We stretch strings between stakes to split the dig into squares. Then we always know exactly where each find came from.', x, y + 76, w, 28);
    const cols = 4, rows = 3, cell = 74, gx = x + (w - cols * cell) / 2, gy = yy + 30;
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(gx - 10, gy + r * cell); ctx.lineTo(gx + cols * cell + 10, gy + r * cell); ctx.stroke(); }
    for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(gx + c * cell, gy - 10); ctx.lineTo(gx + c * cell, gy + rows * cell + 10); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.font = `26px ${HAND}`; ctx.textAlign = 'center';
    'ABCD'.split('').forEach((l, c) => ctx.fillText(l, gx + c * cell + cell / 2, gy - 18));
    for (let r = 0; r < rows; r++) ctx.fillText(`${r + 1}`, gx - 30, gy + r * cell + cell / 2 + 9);
    ctx.fillStyle = RED; ctx.font = `bold 30px ${HAND}`; ctx.fillText('★', gx + 1 * cell + cell / 2, gy + 1 * cell + cell / 2 + 10);
    ctx.textAlign = 'left'; ctx.fillStyle = RED; ctx.font = `24px ${HAND}`; ctx.fillText('★ = fossil fish, square B2', gx + cols * cell + 24, gy + cell * 1.6, 200);
    yy = gy + rows * cell + 34;
    yy = note(ctx, 'Each square is 1 meter long and 1 meter wide.', x, yy, w, 28);
    mathBox(ctx, ['Rows × squares in a row:', '3 × 4 = 12 squares', '1 square a day → 12 days'], x, yy + 14, w);
  },
  // 4 — how old?
  (ctx, x, y, w) => {
    title(ctx, 'How old is it?', x, y, w);
    let yy = note(ctx, 'New layers of rock pile up on top of old ones, so deeper = older. Here about 1 meter of rock formed every million years.', x, y + 76, w, 28);
    const colors = ['#e0c48a', '#c9a066', '#b07f4a', '#946238'];
    const lw = w * 0.56, lh = 62, ly = yy + 24;
    colors.forEach((c, i) => {
      ctx.fillStyle = c; ctx.fillRect(x, ly + i * lh, lw, lh - 2);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, ly + i * lh, lw, lh - 2);
      if (i) { ctx.fillStyle = INK; ctx.font = `24px ${HAND}`; ctx.textAlign = 'left'; ctx.fillText(`${i} m`, x + lw + 14, ly + i * lh + 8); }
    });
    // fossil fish sketch in the bottom layer
    const fx = x + lw * 0.55, fy = ly + 3 * lh + lh / 2;
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(fx, fy, 48, 16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx + 46, fy); ctx.lineTo(fx + 70, fy - 16); ctx.lineTo(fx + 70, fy + 16); ctx.closePath(); ctx.stroke();
    for (let i = -30; i <= 30; i += 12) { ctx.beginPath(); ctx.moveTo(fx + i, fy - 13); ctx.lineTo(fx + i, fy + 13); ctx.stroke(); }
    ctx.fillStyle = RED; ctx.font = `bold 24px ${HAND}`; ctx.fillText('3 m deep!', x + lw + 14, ly + 3 * lh + 40);
    yy = ly + 4 * lh + 20;
    mathBox(ctx, ['3 meters deep', '3 × 1 million years', '= 3 million years old'], x, yy, w);
  },
  // 5 — find #47
  (ctx, x, y, w, _h, _st, pic) => {
    title(ctx, 'Find #47: fossil fish', x, y, w);
    photo(ctx, pic('cutouts/camp-fossil-fish.png'), x + 10, y + 90, w - 20, 190);
    let yy = note(ctx, 'Square B2, 3 m deep. Every bone is still in place, even the tail fin.', x, y + 306, w, 28);
    yy = note(ctx, 'My drawing is smaller than the real fish: 1 cm on paper means 5 cm in real life.', x, yy, w, 28);
    mathBox(ctx, ['Drawing: 6 cm long', 'Real fish: 6 × 5 cm', '= 30 cm long'], x, yy + 14, w);
  },
  // 6 — sea in the desert
  (ctx, x, y, w) => {
    title(ctx, 'A sea in the desert?', x, y, w);
    const half = (w - 30) / 2, by = y + 96, bh = 200;
    for (const [i, label] of [[0, 'THEN'], [1, 'NOW']] as const) {
      const bx = x + i * (half + 30);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(bx, by, half, bh);
      ctx.fillStyle = INK; ctx.font = `bold 26px ${HAND}`; ctx.textAlign = 'center'; ctx.fillText(label, bx + half / 2, by - 10);
      ctx.save(); ctx.beginPath(); ctx.rect(bx, by, half, bh); ctx.clip();
      if (i === 0) {
        ctx.strokeStyle = BLUE; for (let wy = by + 40; wy < by + bh; wy += 34) { ctx.beginPath(); for (let wx = bx; wx <= bx + half; wx += 10) ctx.lineTo(wx, wy + Math.sin(wx / 16) * 6); ctx.stroke(); }
        ctx.strokeStyle = INK; for (const [ex, ey] of [[0.35, 0.45], [0.65, 0.7]]) { ctx.beginPath(); ctx.ellipse(bx + half * ex, by + bh * ey, 26, 10, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx + half * ex + 24, by + bh * ey); ctx.lineTo(bx + half * ex + 40, by + bh * ey - 10); ctx.lineTo(bx + half * ex + 40, by + bh * ey + 10); ctx.closePath(); ctx.stroke(); }
      } else {
        ctx.strokeStyle = '#a0692a'; ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.7); ctx.quadraticCurveTo(bx + half * 0.3, by + bh * 0.35, bx + half * 0.6, by + bh * 0.62); ctx.quadraticCurveTo(bx + half * 0.8, by + bh * 0.45, bx + half, by + bh * 0.66); ctx.stroke();
        ctx.strokeStyle = '#c98a1a'; ctx.beginPath(); ctx.arc(bx + half * 0.78, by + bh * 0.26, 24, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    let yy = note(ctx, 'About 40 million years ago a warm sea covered northern Egypt. When it dried up, the shells and bones were left in the rock.', x, by + bh + 20, w, 28);
    factTag(ctx, 'Wadi Al-Hitan, the "Valley of the Whales" in Egypt, has fossils of whales that still had tiny back legs!', x, yy + 10, w);
  },
  // 7 — water plan
  (ctx, x, y, w) => {
    title(ctx, 'Water plan', x, y, w);
    let yy = note(ctx, 'In the desert heat each person needs about 4 liters of water a day. There are 4 of us. How many barrels for a week?', x, y + 76, w, 28);
    for (let i = 0; i < 3; i++) {
      const bx = x + 30 + i * 120, by = yy + 20;
      ctx.strokeStyle = BLUE; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(bx + 40, by + 10, 40, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by + 10); ctx.lineTo(bx, by + 110); ctx.ellipse(bx + 40, by + 110, 40, 12, 0, Math.PI, 0, true); ctx.lineTo(bx + 80, by + 10); ctx.stroke();
      ctx.fillStyle = BLUE; ctx.font = `22px ${HAND}`; ctx.textAlign = 'center'; ctx.fillText('50 L', bx + 40, by + 70);
    }
    yy += 160;
    mathBox(ctx, ['4 people × 4 L = 16 L a day', '16 L × 7 days = 112 L', '2 barrels = 100 L (too little!)', 'We need 3 barrels'], x, yy, w);
  },
  // 8 — tools
  (ctx, x, y, w) => {
    title(ctx, 'Tools of the dig', x, y, w);
    const tools: [string, string, (cx: number, cy: number) => void][] = [
      ['Trowel', 'scrapes away soil, a little at a time', (cx, cy) => { ctx.beginPath(); ctx.moveTo(cx - 30, cy + 20); ctx.lineTo(cx, cy - 26); ctx.lineTo(cx + 30, cy + 20); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy + 20); ctx.lineTo(cx, cy + 40); ctx.stroke(); }],
      ['Brush', 'sweeps dust off a find gently', (cx, cy) => { ctx.strokeRect(cx - 34, cy - 6, 44, 12); ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(cx + 10, cy - 6 + i * 2.4); ctx.lineTo(cx + 34, cy - 10 + i * 4); } ctx.stroke(); }],
      ['Sieve', 'shakes soil so tiny finds stay on top', (cx, cy) => { ctx.beginPath(); ctx.ellipse(cx, cy, 34, 14, 0, 0, Math.PI * 2); ctx.stroke(); for (let i = -24; i <= 24; i += 8) { ctx.beginPath(); ctx.moveTo(cx + i, cy - 10); ctx.lineTo(cx + i, cy + 10); ctx.stroke(); } }],
      ['Tape measure', 'records how deep and where', (cx, cy) => { ctx.beginPath(); ctx.arc(cx - 10, cy, 20, 0, Math.PI * 2); ctx.stroke(); ctx.strokeRect(cx + 10, cy + 8, 30, 10); }],
      ['Notebook', 'every find gets written down', (cx, cy) => { ctx.strokeRect(cx - 22, cy - 26, 44, 52); for (let i = -14; i <= 14; i += 9) { ctx.beginPath(); ctx.moveTo(cx - 14, cy + i); ctx.lineTo(cx + 14, cy + i); ctx.stroke(); } }],
    ];
    let yy = y + 100;
    for (const [name, use, draw] of tools) {
      ctx.strokeStyle = INK; ctx.lineWidth = 3; draw(x + 40, yy + 26);
      ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.font = `bold 30px ${HAND}`; ctx.fillText(name, x + 100, yy + 20);
      ctx.font = `24px ${HAND}`; ctx.fillStyle = 'rgba(59,36,18,0.85)'; ctx.fillText(use, x + 100, yy + 52, w - 110);
      yy += 92;
    }
    note(ctx, 'Rule #1: dig slowly, brush gently, write everything down!', x, yy, w, 28, RED);
  },
  // 9 — how to measure a spot
  (ctx, x, y, w) => {
    title(ctx, 'Measuring a spot', x, y, w);
    let yy = note(ctx, 'Every find is measured from the CORNER STAKE (front left of the grid). First walk EAST along the front string, then NORTH toward the back.', x, y + 76, w, 27);
    const cell = 72, gx = x + 50, gy = yy + 26;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    for (let r = 0; r <= 3; r++) { ctx.beginPath(); ctx.moveTo(gx, gy + r * cell); ctx.lineTo(gx + 4 * cell, gy + r * cell); ctx.stroke(); }
    for (let c = 0; c <= 4; c++) { ctx.beginPath(); ctx.moveTo(gx + c * cell, gy); ctx.lineTo(gx + c * cell, gy + 3 * cell); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.font = `22px ${HAND}`; ctx.textAlign = 'center';
    for (let c = 0; c <= 4; c++) ctx.fillText(`${c} m`, gx + c * cell, gy + 3 * cell + 28);
    ctx.textAlign = 'right'; for (let r = 0; r <= 3; r++) ctx.fillText(`${r} m`, gx - 8, gy + (3 - r) * cell + 7);
    ctx.textAlign = 'left';
    // example: 3 m east, 2 m north
    ctx.strokeStyle = '#c9a20a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(gx, gy + 3 * cell); ctx.lineTo(gx + 3 * cell, gy + 3 * cell); ctx.lineTo(gx + 3 * cell, gy + cell); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(gx + 3 * cell, gy + cell, 9, 0, 7); ctx.fill();
    ctx.font = `bold 22px ${HAND}`; ctx.fillText('★ = 3 m east, 2 m north', gx + 3 * cell + 14, gy + cell - 12, 160);
    ctx.fillStyle = INK; ctx.font = `bold 24px ${HAND}`; ctx.fillText('stake', gx - 46, gy + 3 * cell + 56);
    yy = gy + 3 * cell + 66;
    mathBox(ctx, ['The grid is 4 m east × 3 m north.', '0.5 m = 50 cm = half a square'], x, yy, w);
  },
  // 10 — the buried finds, by measurement
  (ctx, x, y, w, _h, st) => {
    title(ctx, 'Buried deeper — not dug yet!', x, y, w);
    let yy = note(ctx, 'I found these with the metal detector but ran out of time. Take my tape measure from the collection table and dig at these spots:', x, y + 76, w, 26);
    yy += 20;
    for (const b of BURIED) {
      const got = st.found.has(b.id);
      ctx.fillStyle = got ? GREEN : INK; ctx.font = `bold 30px ${HAND}`; ctx.textAlign = 'left';
      ctx.fillText(`${got ? '✓ ' : ''}${b.name}`, x, yy + 26, w);
      ctx.fillStyle = got ? GREEN : BLUE; ctx.font = `28px ${HAND}`;
      ctx.fillText(`${b.e} m east, ${b.n} m north`, x + 20, yy + 64, w - 20);
      yy += 100;
    }
    note(ctx, 'Remember: every find goes to the collection table in the tent. Finds stay with the dig!', x, yy + 4, w, 26, RED);
  },
];
