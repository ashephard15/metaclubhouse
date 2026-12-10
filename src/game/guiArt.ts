/**
 * Painted GUI pieces (assets/gui) shared by the panels: close button, wooden buttons, dialogue box, chalkboard.
 * Pictures load once when the game starts; until one arrives, panels fall back to their plain drawing.
 */
const BASE = import.meta.env.BASE_URL;
const imgs = new Map<string, HTMLImageElement>();
const waiting: (() => void)[] = [];

export function gui(name: string): HTMLImageElement | null {
  let img = imgs.get(name);
  if (!img) {
    img = new Image();
    img.onload = () => { for (const f of waiting.splice(0)) f(); };
    img.src = `${BASE}assets/gui/${name}.webp`;
    imgs.set(name, img);
  }
  return img.complete && img.width ? img : null;
}

/** Run once the next GUI picture finishes loading (to repaint a panel drawn before its art arrived). */
export function whenGuiLoads(f: () => void) { waiting.push(f); }

// start loading the pieces panels use
for (const n of ['btn-close', 'btn-answer', 'btn-answer-hover', 'dialogue-box', 'chalkboard', 'btn-menu', 'btn-menu-hover']) gui(n);

/** The round red ✕ button; brighter with a gold glow when pointed at. Returns false if the art isn't loaded yet. */
export function drawCloseButton(ctx: CanvasRenderingContext2D, w: number, h: number, hover: boolean): boolean {
  const im = gui('btn-close');
  if (!im) return false;
  ctx.clearRect(0, 0, w, h);
  const s = hover ? 1 : 0.9, dw = w * s, dh = h * s;
  ctx.save();
  if (hover) { ctx.shadowColor = 'rgba(255,212,80,1)'; ctx.shadowBlur = w * 0.12; }
  ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
  return true;
}

/**
 * Draw a picture stretched to any width without squashing its rounded ends:
 * the left and right caps keep their shape and only the middle stretches.
 */
export function drawStretched(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, capFrac = 0.5) {
  const cap = im.height * capFrac; // source cap width (px)
  const dCap = Math.min(w / 2, (cap * h) / im.height);
  ctx.drawImage(im, 0, 0, cap, im.height, x, y, dCap, h);
  ctx.drawImage(im, cap, 0, im.width - cap * 2, im.height, x + dCap, y, w - dCap * 2, h);
  ctx.drawImage(im, im.width - cap, 0, cap, im.height, x + w - dCap, y, dCap, h);
}

/** Stretch both ways, keeping all four corners (for boxes much taller or wider than the picture). */
export function drawNineSlice(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, edgeFrac = 0.18) {
  const e = Math.min(im.width, im.height) * edgeFrac;
  const de = Math.min(w / 2, h / 2, e * Math.min(1.2, h / im.height * 2.2));
  const sx = [0, e, im.width - e, im.width], sy = [0, e, im.height - e, im.height];
  const dx = [x, x + de, x + w - de, x + w], dy = [y, y + de, y + h - de, y + h];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j], dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
    if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(im, sx[i], sy[j], sw, sh, dx[i], dy[j], dw, dh);
  }
}
