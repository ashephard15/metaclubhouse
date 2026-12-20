import { roundRect } from './canvasText';
import type { Demo } from '../data/practice';

/**
 * Pictures for the "Show me how" worked examples. drawDemo draws frame `f` of a demo, with `t` going
 * from 0 to 1 as that frame's movement plays (things dropping in, hopping, sliding, being crossed out).
 */
const SANS = 'system-ui, sans-serif';
const INK = '#3b2412', BROWN = '#7a3d0c', GOLD = '#e2a52b', GREEN = '#2f7a2f', RED = '#c0392b', BLUE = '#2b6cb0';
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c = '#d08a1e') {
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = Math.max(2, r * 0.12); ctx.stroke();
}
export function label(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size = 30, color = INK, align: CanvasTextAlign = 'center', weight = 'bold') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${SANS}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); ctx.textBaseline = 'alphabetic';
}
/** Egyptian numerals: coils of rope (100), heel bones (10), strokes (1); `upTo` limits how many symbols show. */
export function glyphs(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, s: number, upTo = Infinity) {
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
  ctx.strokeStyle = INK; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
  let cx = x, k = 0;
  for (let i = 0; i < h; i++) { if (k++ >= upTo) return cx - x; ctx.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.2) { const rr = (s * 0.42 * a) / (Math.PI * 5); ctx.lineTo(cx + s * 0.45 + Math.cos(a) * rr, y + s * 0.5 + Math.sin(a) * rr); } ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + s * 0.45, y + s * 0.05); ctx.lineTo(cx + s * 0.45, y + s * 0.5); ctx.stroke(); cx += s * 1.05; }
  for (let i = 0; i < t; i++) { if (k++ >= upTo) return cx - x; ctx.beginPath(); ctx.moveTo(cx + s * 0.1, y + s); ctx.lineTo(cx + s * 0.1, y + s * 0.45); ctx.arc(cx + s * 0.35, y + s * 0.45, s * 0.25, Math.PI, 0); ctx.lineTo(cx + s * 0.6, y + s); ctx.stroke(); cx += s * 0.8; }
  for (let i = 0; i < o; i++) { if (k++ >= upTo) return cx - x; ctx.beginPath(); ctx.moveTo(cx + s * 0.15, y + s * 0.1); ctx.lineTo(cx + s * 0.15, y + s); ctx.stroke(); cx += s * 0.35; }
  return cx - x;
}
function basket(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hot = false) {
  ctx.fillStyle = hot ? '#f4dfa8' : '#e9d3a0'; roundRect(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = hot ? GOLD : '#a77b3a'; ctx.lineWidth = hot ? 7 : 4; ctx.stroke();
}
function eq(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, show = 1) {
  ctx.save(); ctx.globalAlpha = ease(show); label(ctx, text, x, y, 54, BROWN); ctx.restore();
}
function cross(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  ctx.strokeStyle = RED; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round';
  const a = ease(t * 2), b = ease(t * 2 - 1);
  ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(lerp(x - r, x + r, a), lerp(y - r, y + r, a)); ctx.stroke();
  if (b > 0) { ctx.beginPath(); ctx.moveTo(x + r, y - r); ctx.lineTo(lerp(x + r, x - r, b), lerp(y - r, y + r, b)); ctx.stroke(); }
}
/** Positions in a neat grid of `per` across. */
const gridPos = (i: number, per: number, x: number, y: number, step: number) => [x + (i % per) * step, y + Math.floor(i / per) * step] as const;

export function demoFrameCount(d: Demo): number {
  switch (d.k) {
    case 'groups': return d.groups + 2;
    case 'array': return d.rows + 2;
    case 'line': return d.hops + 2;
    case 'share': return d.total / d.groups + 2;
    case 'chunk': return d.total / d.size + 2;
    case 'fit': return d.big / d.small + 2;
    case 'combine': case 'takeaway': case 'maketen': case 'compare': case 'split': return 4;
    case 'column': {
      if (d.op === '+') return (d.a % 10) + (d.b % 10) >= 10 ? 5 : 4;
      return (d.a % 10) < (d.b % 10) ? 6 : 4;
    }
    case 'perimeter': return 6;
    case 'numerals': return 2 + [Math.floor(d.n / 100), Math.floor((d.n % 100) / 10), d.n % 10].filter(Boolean).length;
    case 'ruler': return 2 + Math.floor(d.m) + (d.m % 1 >= 0.5 ? 1 : 0);
  }
}

export function drawDemo(ctx: CanvasRenderingContext2D, d: Demo, f: number, t: number, x: number, y: number, w: number, h: number) {
  ctx.save();
  const cx = x + w / 2;
  const last = demoFrameCount(d) - 1;
  switch (d.k) {
    case 'groups': {
      const gw = Math.min(250, (w - 80) / d.groups - 30), gx0 = cx - (d.groups * (gw + 30) - 30) / 2, by = y + 90;
      const per = Math.ceil(Math.sqrt(d.each)), r = Math.min(26, gw / per / 3);
      for (let g = 0; g < d.groups; g++) {
        const bx = gx0 + g * (gw + 30), filling = g + 1 === f;
        basket(ctx, bx, by, gw, gw, filling);
        const n = g + 1 < f || f === last ? d.each : filling ? d.each : 0;
        for (let i = 0; i < n; i++) {
          const drop = filling ? ease(t * d.each - i) : 1;
          if (drop <= 0) continue;
          const [px, py] = gridPos(i, per, bx + gw / per / 2, by + gw / per / 2, gw / per);
          dot(ctx, px, lerp(y - 40, py, drop), r);
        }
      }
      if (f >= 1 && f < last) label(ctx, `${Array.from({ length: f }, () => d.each).join(' + ')} = ${f * d.each}`, cx, y + h - 60, 44, INK);
      if (f === last) eq(ctx, `${d.groups} × ${d.each} = ${d.groups * d.each}`, cx, y + h - 60, t * 2);
      break;
    }
    case 'array': {
      const cell = Math.min(80, (w - 300) / d.cols, (h - 140) / d.rows), ax = cx - (d.cols * cell) / 2 - 60, ay = y + 50;
      const rows = f === last ? d.rows : Math.min(f, d.rows);
      for (let r = 0; r < rows; r++) {
        const building = r + 1 === f && f !== last;
        for (let c = 0; c < d.cols; c++) {
          const a = building ? ease(t * d.cols - c) : 1;
          if (a <= 0) continue;
          ctx.globalAlpha = a; dot(ctx, ax + (c + 0.5) * cell, ay + (r + 0.5) * cell, cell * 0.33 * (0.6 + 0.4 * a)); ctx.globalAlpha = 1;
        }
        if (!building || t > 0.8) label(ctx, `${r + 1} × ${d.cols} = ${(r + 1) * d.cols}`, ax + d.cols * cell + 30, ay + (r + 0.5) * cell, 32, r + 1 === f ? GOLD : BROWN, 'left');
      }
      if (f === last) eq(ctx, `${d.rows} × ${d.cols} = ${d.rows * d.cols}`, cx, y + h - 50, t * 2);
      break;
    }
    case 'line': {
      const endV = d.start + d.hops * d.hop, lo = Math.min(d.start, endV), hi = Math.max(d.start, endV);
      const pad = Math.max(1, Math.round((hi - lo) * 0.15)), a = Math.max(0, lo - pad), b = hi + pad;
      const lx = x + 60, lw = w - 120, ly = y + h * 0.62, X = (v: number) => lx + ((v - a) / (b - a)) * lw;
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(lx - 10, ly); ctx.lineTo(lx + lw + 10, ly); ctx.stroke();
      const stepT = b - a <= 30 ? 1 : Math.abs(d.hop) >= 10 ? Math.abs(d.hop) / 5 : 5;
      for (let v = a; v <= b; v += stepT) { ctx.beginPath(); ctx.moveTo(X(v), ly - 14); ctx.lineTo(X(v), ly + 14); ctx.lineWidth = 3; ctx.stroke(); label(ctx, `${v}`, X(v), ly + 44, b - a > 30 ? 24 : 28, '#6b5a48'); }
      const hops = f === last ? d.hops : Math.min(f, d.hops);
      for (let i = 0; i < hops; i++) {
        const p = i + 1 === f ? ease(t) : 1, from = d.start + i * d.hop, to = from + d.hop;
        const x0 = X(from), x1 = X(to), hh = Math.min(140, Math.abs(x1 - x0) * 0.8 + 40);
        ctx.strokeStyle = d.hop > 0 ? BLUE : RED; ctx.lineWidth = 6; ctx.beginPath();
        for (let s = 0; s <= p; s += 0.02) ctx.lineTo(lerp(x0, x1, s), ly - Math.sin(Math.PI * s) * hh);
        ctx.stroke();
        if (p > 0.95) label(ctx, `${d.hop > 0 ? '+' : '−'}${Math.abs(d.hop)}`, (x0 + x1) / 2, ly - hh - 24, 26, d.hop > 0 ? BLUE : RED);
      }
      const at = hops ? d.start + (hops - 1) * d.hop + d.hop * (hops === f ? ease(t) : 1) : d.start;
      dot(ctx, X(f === 0 ? d.start : at), ly, 18, GOLD);
      label(ctx, f === 0 ? `Start at ${d.start}` : f === last ? `${endV}` : `${d.start + Math.min(f, d.hops) * d.hop}`, X(f === 0 ? d.start : at), ly - (f === 0 ? 60 : 200), 40, BROWN);
      break;
    }
    case 'share': {
      const each = d.total / d.groups, gw = Math.min(220, (w - 80) / d.groups - 30), gx0 = cx - (d.groups * (gw + 30) - 30) / 2, by = y + 165;
      const round = f === last ? each : Math.min(f, each);
      // the pile of coins left to share
      const dealtBefore = Math.max(0, round - 1) * d.groups;
      const movingIdx = f >= 1 && f < last ? Math.floor(t * d.groups * 1.0001) : -1;
      const left = d.total - (f === last ? d.total : dealtBefore + (f >= 1 ? Math.min(d.groups, movingIdx + (t >= 1 ? 1 : 0)) : 0));
      for (let i = 0; i < left; i++) dot(ctx, cx - 160 + (i % 8) * 46, y + 40 + Math.floor(i / 8) * 46, 18, '#e2b42b');
      if (left) label(ctx, `${left} left`, cx + 230, y + 62, 30, '#6b5a48', 'left');
      for (let g = 0; g < d.groups; g++) {
        const bx = gx0 + g * (gw + 30);
        basket(ctx, bx, by, gw, 180, f >= 1 && f < last && g === Math.min(movingIdx, d.groups - 1));
        const has = f === last ? each : Math.max(0, round - 1) + (f >= 1 && (g < movingIdx || t >= 1) ? 1 : 0);
        for (let i = 0; i < has; i++) dot(ctx, bx + gw / 2 + ((i % 2) - 0.5) * 56, by + 46 + Math.floor(i / 2) * 56, 22, '#e2b42b');
        // the coin flying into this basket now
        if (f >= 1 && f < last && g === movingIdx && t < 1) {
          const s = ease((t * d.groups) % 1);
          dot(ctx, lerp(cx, bx + gw / 2, s), lerp(y + 60, by + 40, s), 22, '#e2b42b');
        }
        label(ctx, `${has}`, bx + gw / 2, by + 212, 36, BROWN);
      }
      if (f === last) eq(ctx, `${d.total} ÷ ${d.groups} = ${each}`, cx, y + h - 35, t * 2);
      break;
    }
    case 'chunk': {
      const per = Math.min(d.total, 12), step = Math.min(90, (w - 100) / per), gx = cx - (per * step) / 2 + step / 2, gy = y + 110;
      const taken = f === last ? d.total / d.size : Math.min(f, d.total / d.size);
      for (let i = 0; i < d.total; i++) {
        const grp = Math.floor(i / d.size), [px, py] = gridPos(i, per, gx, gy, step);
        const gone = grp < taken, moving = grp + 1 === f && f < last;
        const lift = gone ? (moving ? ease(t) : 1) : 0;
        ctx.globalAlpha = 1 - 0.55 * lift;
        dot(ctx, px, py + lift * 170, step * 0.32, ['#d08a1e', '#2b6cb0', '#2f7a2f', '#9c4a12', '#7b3fa0', '#b8652a'][grp % 6]);
        ctx.globalAlpha = 1;
      }
      for (let g = 0; g < taken; g++) {
        const [p0] = gridPos(g * d.size, per, gx, gy, step), [p1] = gridPos(g * d.size + d.size - 1, per, gx, gy, step);
        ctx.strokeStyle = BROWN; ctx.lineWidth = 4; roundRect(ctx, p0 - step * 0.45, gy + 170 - step * 0.45, p1 - p0 + step * 0.9, step * 0.9, 20); ctx.stroke();
        label(ctx, `group ${g + 1}`, (p0 + p1) / 2, gy + 170 + step * 0.75, 24, BROWN);
      }
      label(ctx, `${d.total - taken * d.size} left`, cx, y + 40, 34, '#6b5a48');
      if (f === last) eq(ctx, `${d.total} ÷ ${d.size} = ${d.total / d.size}`, cx, y + h - 40, t * 2);
      break;
    }
    case 'fit': {
      const bw = w - 140, bx = x + 70, n = d.big / d.small, unit = bw / d.big;
      ctx.fillStyle = '#b8652a'; roundRect(ctx, bx, y + 90, bw, 70, 16); ctx.fill();
      label(ctx, `${d.big} ${d.unit}`, bx + bw / 2, y + 125, 34, '#fff');
      const laid = f === last ? n : Math.min(f, n);
      for (let i = 0; i < laid; i++) {
        const slide = i + 1 === f && f < last ? ease(t) : 1;
        const sx = lerp(bx - 60, bx + i * d.small * unit, slide);
        ctx.fillStyle = BLUE; roundRect(ctx, sx + 3, y + 210, d.small * unit - 6, 70, 16); ctx.fill();
        label(ctx, `${i + 1}`, sx + (d.small * unit) / 2, y + 245, 34, '#fff');
      }
      if (f === 0) { ctx.fillStyle = BLUE; roundRect(ctx, bx, y + 210, d.small * unit, 70, 16); ctx.fill(); label(ctx, `${d.small} ${d.unit}`, bx + (d.small * unit) / 2, y + 245, 30, '#fff'); }
      if (laid) label(ctx, `${laid} × ${d.small} = ${laid * d.small} ${d.unit}`, cx, y + 340, 38, INK);
      if (f === last) eq(ctx, `${d.big} ÷ ${d.small} = ${n} times as long`, cx, y + h - 40, t * 2);
      break;
    }
    case 'combine': {
      const r = 30, gap = 78, join = f >= 1 ? (f === 1 ? ease(t) : 1) : 0;
      const ax = lerp(x + 90, cx - ((d.a + d.b) * gap) / 2 + gap / 2, join), bx0 = lerp(x + w - 90 - (d.b - 1) * gap, ax + d.a * gap, join);
      for (let i = 0; i < d.a; i++) dot(ctx, ax + i * gap, y + 170, r, '#2f8a4a');
      for (let i = 0; i < d.b; i++) dot(ctx, bx0 + i * gap, y + 170, r, BLUE);
      if (f === 0) { label(ctx, `${d.a}`, ax + ((d.a - 1) * gap) / 2, y + 250, 44, '#2f8a4a'); label(ctx, `${d.b}`, bx0 + ((d.b - 1) * gap) / 2, y + 250, 44, BLUE); }
      if (f >= 2) {
        label(ctx, `${d.a}`, ax + ((d.a - 1) * gap) / 2, y + 250, 38, '#2f8a4a');
        const shown = f === 2 ? Math.ceil(t * d.b) : d.b;
        for (let i = 0; i < shown; i++) label(ctx, `${d.a + i + 1}`, bx0 + i * gap, y + 100, 34, GOLD);
      }
      if (f === last) eq(ctx, `${d.a} + ${d.b} = ${d.a + d.b}`, cx, y + h - 60, t * 2);
      break;
    }
    case 'takeaway': {
      const gap = Math.min(110, (w - 120) / d.a), r = Math.min(34, gap * 0.36), gx = cx - ((d.a - 1) * gap) / 2;
      for (let i = 0; i < d.a; i++) {
        const out = i >= d.a - d.b;
        const k = i - (d.a - d.b);
        const ct = f === 1 ? t * d.b - k : f > 1 ? 1 : 0;
        ctx.globalAlpha = out && f >= 2 ? 0.45 : 1;
        dot(ctx, gx + i * gap, y + 180, r, out && f >= 1 && ct > 0 ? '#d6a060' : '#d08a1e');
        ctx.globalAlpha = 1;
        if (out && ct > 0) cross(ctx, gx + i * gap, y + 180, r * 0.9, Math.min(1, ct));
        if (f >= 2 && !out) label(ctx, `${i + 1}`, gx + i * gap, y + 100, 32, GREEN);
      }
      if (f >= 2) label(ctx, `${d.a - d.b} left`, cx, y + 300, 40, GREEN);
      if (f === last) eq(ctx, `${d.a} − ${d.b} = ${d.a - d.b}`, cx, y + h - 50, t * 2);
      break;
    }
    case 'maketen': {
      // two ten-frames: the first holds a, the second holds b; `need` slide over to fill the first
      const need = 10 - d.a, cs = 70, f1x = cx - 5 * cs - 50, f2x = cx + 50, fy = y + 90;
      const moveT = f === 1 ? ease(t) : f >= 2 ? 1 : 0;
      [f1x, f2x].forEach((fx) => { for (let i = 0; i < 10; i++) { const [px, py] = gridPos(i, 5, fx, fy, cs); ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 3; ctx.strokeRect(px, py, cs, cs); } });
      for (let i = 0; i < d.a; i++) { const [px, py] = gridPos(i, 5, f1x, fy, cs); dot(ctx, px + cs / 2, py + cs / 2, 24, '#2f8a4a'); }
      for (let i = 0; i < d.b; i++) {
        const moving = i < need;
        const [sx, sy] = gridPos(i, 5, f2x, fy, cs);
        const [tx, ty] = gridPos(d.a + i, 5, f1x, fy, cs);
        const [rx, ry] = gridPos(i - need, 5, f2x, fy, cs);
        const px = moving ? lerp(sx, tx, moveT) : f >= 2 ? rx : sx, py = moving ? lerp(sy, ty, moveT) - Math.sin(Math.PI * moveT) * 80 : f >= 2 ? ry : sy;
        dot(ctx, px + cs / 2, py + cs / 2, 24, BLUE);
      }
      label(ctx, f >= 2 ? '10' : `${d.a}`, f1x + 2.5 * cs, fy + 2 * cs + 50, 44, '#2f8a4a');
      label(ctx, f >= 2 ? `${d.b - need}` : `${d.b}`, f2x + 2.5 * cs, fy + 2 * cs + 50, 44, BLUE);
      if (f >= 2) label(ctx, '+', cx, fy + cs, 50, INK);
      if (f === last) eq(ctx, `10 + ${d.b - need} = ${d.a + d.b}`, cx, y + h - 50, t * 2);
      break;
    }
    case 'compare': {
      const gap = Math.min(110, (w - 140) / d.a), gx = x + 90, r = 28;
      for (let i = 0; i < d.a; i++) dot(ctx, gx + i * gap, y + 110, r, i >= d.b && f >= 2 ? GOLD : '#d08a1e');
      for (let i = 0; i < d.b; i++) dot(ctx, gx + i * gap, y + 270, r, BLUE);
      label(ctx, `${d.a}`, x + 40, y + 110, 36, BROWN); label(ctx, `${d.b}`, x + 40, y + 270, 36, BLUE);
      const pairs = f === 1 ? Math.ceil(t * d.b) : f >= 2 ? d.b : 0;
      ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 4;
      for (let i = 0; i < pairs; i++) { ctx.beginPath(); ctx.moveTo(gx + i * gap, y + 110 + r); ctx.lineTo(gx + i * gap, y + 270 - r); ctx.stroke(); }
      if (f >= 2) {
        ctx.strokeStyle = GOLD; ctx.lineWidth = 6; roundRect(ctx, gx + d.b * gap - gap * 0.45, y + 110 - gap * 0.45, (d.a - d.b) * gap - gap * 0.1, gap * 0.9, 24); ctx.stroke();
        label(ctx, `${d.a - d.b} more`, gx + ((d.a + d.b - 1) * gap) / 2, y + 200, 36, GOLD);
      }
      if (f === last) eq(ctx, `${d.a} − ${d.b} = ${d.a - d.b}`, cx, y + h - 50, t * 2);
      break;
    }
    case 'column': {
      const [at, ao, bt, bo] = [Math.floor(d.a / 10), d.a % 10, Math.floor(d.b / 10), d.b % 10];
      const colT = cx - 40, colO = cx + 80, r1 = y + 160, r2 = y + 250, r3 = y + 360, fs = 80;
      label(ctx, 'tens', colT, y + 26, 24, '#6b5a48'); label(ctx, 'ones', colO, y + 26, 24, '#6b5a48');
      const hl = (col: number, color: string) => { ctx.strokeStyle = color; ctx.lineWidth = 6; roundRect(ctx, col - 55, r1 - 60, 110, r2 - r1 + 120, 24); ctx.stroke(); };
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(colT - 140, r2 + 60); ctx.lineTo(colO + 70, r2 + 60); ctx.stroke();
      label(ctx, d.op === '+' ? '+' : '−', colT - 110, r2, fs, INK);
      if (d.op === '+') {
        const ones = ao + bo, carry = ones >= 10 ? 1 : 0;
        const fOnes = 1, fCarry = carry ? 2 : -1, fTens = carry ? 3 : 2;
        label(ctx, `${at}`, colT, r1, fs); label(ctx, `${ao}`, colO, r1, fs); label(ctx, `${bt}`, colT, r2, fs); label(ctx, `${bo}`, colO, r2, fs);
        if (f === fOnes) { hl(colO, GOLD); label(ctx, `${ao} + ${bo} = ${ones}`, colO + 120, r1 + 40, 40, GOLD, 'left'); }
        if (f >= (carry ? fCarry : fOnes + 1) && f !== fOnes) label(ctx, `${ones % 10}`, colO, r3, fs, GREEN);
        if (carry && f >= fCarry) {
          const s = f === fCarry ? ease(t) : 1;
          label(ctx, '1', lerp(colO, colT, s), lerp(r3, r1 - 72, s), 42, RED);
          if (f === fCarry) label(ctx, `${ones} = 1 ten + ${ones - 10} ones`, colO + 120, r3, 34, RED, 'left');
        }
        if (f === fTens) { hl(colT, GOLD); label(ctx, `${at} + ${bt}${carry ? ' + 1' : ''} = ${at + bt + carry}`, colO + 120, r1 + 40, 40, GOLD, 'left'); }
        if (f >= fTens) label(ctx, `${at + bt + carry}`, colT, r3, fs, GREEN);
        if (f === last) eq(ctx, `${d.a} + ${d.b} = ${d.a + d.b}`, cx, y + h - 22, t * 2);
      } else {
        const borrow = ao < bo;
        const fNeed = borrow ? 1 : -1, fBorrow = borrow ? 2 : -1, fOnes = borrow ? 3 : 1, fTens = borrow ? 4 : 2;
        const tens = borrow && f >= fBorrow ? at - 1 : at, ones = borrow && f >= fBorrow ? ao + 10 : ao;
        label(ctx, `${at}`, colT, r1, fs, borrow && f >= fBorrow ? '#b8a890' : INK); label(ctx, `${ao}`, colO, r1, fs, borrow && f >= fBorrow ? '#b8a890' : INK);
        if (borrow && f >= fBorrow) {
          const s = f === fBorrow ? ease(t) : 1;
          ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(colT - 34, r1 + 30); ctx.lineTo(colT + 34, r1 - 30); ctx.moveTo(colO - 34, r1 + 30); ctx.lineTo(colO + 34, r1 - 30); ctx.stroke();
          ctx.globalAlpha = s; label(ctx, `${tens}`, colT, r1 - 72, 42, RED); label(ctx, `${ones}`, colO + 10, r1 - 72, 42, RED); ctx.globalAlpha = 1;
          if (f === fBorrow) label(ctx, '1 ten → 10 ones', colO + 120, r1 - 20, 34, RED, 'left');
        }
        label(ctx, `${bt}`, colT, r2, fs); label(ctx, `${bo}`, colO, r2, fs);
        if (f === fNeed) { hl(colO, RED); label(ctx, `${ao} − ${bo}? Not enough!`, colO + 120, r1 + 40, 38, RED, 'left'); }
        if (f === fOnes) { hl(colO, GOLD); label(ctx, `${ones} − ${bo} = ${ones - bo}`, colO + 120, r1 + 40, 40, GOLD, 'left'); }
        if (f >= fOnes) label(ctx, `${ones - bo}`, colO, r3, fs, GREEN);
        if (f === fTens) { hl(colT, GOLD); label(ctx, `${tens} − ${bt} = ${tens - bt}`, colO + 120, r1 + 40, 40, GOLD, 'left'); }
        if (f >= fTens) label(ctx, `${tens - bt}`, colT, r3, fs, GREEN);
        if (f === last) eq(ctx, `${d.a} − ${d.b} = ${d.a - d.b}`, cx, y + h - 22, t * 2);
      }
      break;
    }
    case 'split': {
      const hund = Math.floor(d.b / 100) * 100, rest = d.b - hund;
      label(ctx, `${d.a} × ${d.b}`, cx, y + 50, 50, INK);
      const s0 = f === 0 ? ease(t) : 1;
      ctx.strokeStyle = '#a77b3a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, y + 85); ctx.lineTo(lerp(cx, cx - 220, s0), y + 150); ctx.moveTo(cx, y + 85); ctx.lineTo(lerp(cx, cx + 220, s0), y + 150); ctx.stroke();
      ctx.globalAlpha = s0; label(ctx, `${d.a} × ${hund}`, cx - 220, y + 190, 44, BLUE); label(ctx, `${d.a} × ${rest}`, cx + 220, y + 190, 44, GREEN); ctx.globalAlpha = 1;
      if (f >= 1) { ctx.globalAlpha = f === 1 ? ease(t) : 1; label(ctx, `= ${d.a * hund}`, cx - 220, y + 260, 48, BLUE); ctx.globalAlpha = 1; }
      if (f >= 2) { ctx.globalAlpha = f === 2 ? ease(t) : 1; label(ctx, `= ${d.a * rest}`, cx + 220, y + 260, 48, GREEN); ctx.globalAlpha = 1; }
      if (f === last) { label(ctx, `${d.a * hund} + ${d.a * rest} = ${d.a * d.b}`, cx, y + 360, 46, INK); eq(ctx, `${d.a} × ${d.b} = ${d.a * d.b}`, cx, y + h - 40, t * 2); }
      break;
    }
    case 'perimeter': {
      const sw = d.w === d.h ? 260 : 380, sh = 260, rx = cx - sw / 2 - 160, ry = y + 60;
      ctx.fillStyle = '#efdcae'; ctx.fillRect(rx, ry, sw, sh); ctx.strokeStyle = '#c8b28a'; ctx.lineWidth = 6; ctx.strokeRect(rx, ry, sw, sh);
      const corners = [[rx, ry], [rx + sw, ry], [rx + sw, ry + sh], [rx, ry + sh], [rx, ry]];
      const lens = [d.w, d.h, d.w, d.h];
      const walked = f === last ? 4 : Math.min(f, 4);
      let sum = 0;
      for (let i = 0; i < walked; i++) {
        const p = i + 1 === f && f < last ? ease(t) : 1;
        const [x0, y0] = corners[i], [x1, y1] = corners[i + 1];
        ctx.strokeStyle = BROWN; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, p), lerp(y0, y1, p)); ctx.stroke();
        if (i + 1 === f && f < last) dot(ctx, lerp(x0, x1, p), lerp(y0, y1, p), 18, GOLD);
        sum += lens[i];
        const mx = (x0 + x1) / 2 + (i === 1 ? 70 : i === 3 ? -70 : 0), my = (y0 + y1) / 2 + (i === 0 ? -36 : i === 2 ? 36 : 0);
        label(ctx, `${lens[i]} ${d.unit}`, mx, my, 30, BROWN);
      }
      const tx = rx + sw + 300;
      lens.slice(0, walked).forEach((v, i) => label(ctx, `${i ? '+ ' : ''}${v}`, tx + 60, y + 80 + i * 52, 34, i + 1 === f ? GOLD : INK, 'right'));
      if (walked) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(tx - 90, y + 80 + walked * 52 - 24); ctx.lineTo(tx + 70, y + 80 + walked * 52 - 24); ctx.stroke(); label(ctx, `${sum} ${d.unit}`, tx + 60, y + 80 + walked * 52 + 14, 38, GREEN, 'right'); }
      if (f === last) eq(ctx, d.w === d.h ? `4 × ${d.w} = ${sum} ${d.unit}` : `Perimeter = ${sum} ${d.unit}`, cx, y + h - 30, t * 2);
      break;
    }
    case 'numerals': {
      const parts = [Math.floor(d.n / 100), Math.floor((d.n % 100) / 10), d.n % 10];
      const kinds = parts.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      const shownKinds = f === last ? kinds.length : Math.min(f, kinds.length);
      let upTo = 0;
      for (let k = 0; k < shownKinds; k++) {
        const cnt = parts[kinds[k]];
        upTo += k + 1 === f && f < last ? Math.ceil(ease(t) * cnt) : cnt;
      }
      // symbols are drawn in hundreds, tens, ones order, so a running count works across kinds
      const s = 110;
      ctx.save(); ctx.globalAlpha = 0; const gw = glyphs(ctx, d.n, 0, 0, s); ctx.restore();
      if (f > 0) glyphs(ctx, d.n, cx - gw / 2, y + 90, s, upTo);
      const sums: string[] = [];
      kinds.slice(0, shownKinds).forEach((k) => sums.push(`${parts[k] * [100, 10, 1][k]}`));
      if (sums.length) label(ctx, sums.join(' + '), cx, y + 290, 42, INK);
      if (f === 0) label(ctx, `${d.n}`, cx, y + 160, 90, BROWN);
      if (f === last) eq(ctx, `= ${d.n}`, cx, y + h - 50, t * 2);
      break;
    }
    case 'ruler': {
      const meters = Math.max(1, Math.ceil(d.m)), rw = w - 120, rx = x + 60, ry = y + 140, per = rw / meters;
      const whole = Math.floor(d.m), half = d.m % 1 >= 0.5;
      // frame 0: empty; frame 1: count the first meter by tens; then one meter per frame, a half, and the total
      const at = (k: number) => (k <= 0 ? 0 : k >= last ? d.m : Math.min(k, whole) + (half && k > whole ? 0.5 : 0));
      const filled = f === last ? d.m : at(f);
      const cur = f === last ? filled : f === 1 ? Math.floor(t * 10 + 0.0001) / 10 : lerp(at(f - 1), filled, ease(t));
      ctx.fillStyle = '#f7e6a6'; ctx.fillRect(rx, ry, rw, 80); ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 3; ctx.strokeRect(rx, ry, rw, 80);
      for (let m = 0; m <= meters; m++) {
        ctx.beginPath(); ctx.moveTo(rx + m * per, ry); ctx.lineTo(rx + m * per, ry + 60); ctx.lineWidth = 4; ctx.stroke();
        label(ctx, `${m} m`, rx + m * per, ry + 106, 28); label(ctx, `${m * 100} cm`, rx + m * per, ry + 136, 22, '#8a6a10');
        if (m < meters) for (let c = 1; c < 10; c++) { const tx = rx + m * per + (c * per) / 10; ctx.beginPath(); ctx.moveTo(tx, ry); ctx.lineTo(tx, ry + (c === 5 ? 40 : 22)); ctx.lineWidth = 2; ctx.stroke(); if (m === 0 || c === 5) label(ctx, `${m * 100 + c * 10}`, tx, ry + 66, m === 0 && f === 1 && c * 0.1 <= cur + 0.001 ? 26 : 20, m === 0 && f === 1 && c * 0.1 <= cur + 0.001 ? RED : '#6b5a48'); }
      }
      if (cur > 0) { ctx.fillStyle = '#c0392bcc'; roundRect(ctx, rx, ry - 50, per * cur, 28, 14); ctx.fill(); }
      if (cur > 0) label(ctx, `${Math.round(cur * 100)} cm`, rx + per * cur, ry - 80, 36, RED);
      if (f <= 1) label(ctx, 'Each little space is 10 cm. 10 spaces = 100 cm = 1 m', cx, y + h - 50, 30, BROWN);
      if (f === last) eq(ctx, `${d.m} m = ${Math.round(d.m * 100)} cm`, cx, y + h - 50, t * 2);
      break;
    }
  }
  ctx.restore();
}
