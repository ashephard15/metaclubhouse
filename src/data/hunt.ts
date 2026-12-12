/**
 * Dr. Hassan's dig-site search: take the dig tool kit from the finds tent, then dig out six finds
 * half-buried around the dig. Progress is kept in flags, so it survives a reload.
 */
export const KIT_FLAG = 'dig-kit';
export const HUNT_STARTED = 'dig-hunt-started';
export const HUNT_DONE = 'dig-hunt';
export const foundFlag = (id: string) => `found-${id}`;

export interface HuntFind {
  id: string;
  name: string;
  /** Picture in public/assets/props/camp/. */
  img: string;
  /** Where it pokes out of the sand in the dig-site picture (1920 × 1080): centre x, bottom y, height. */
  at: [number, number, number];
  /** What you learn when you dig it out (narrated). */
  fact: string;
  kind: 'Fossil' | 'Ancient object';
}

export const HUNT_FINDS: HuntFind[] = [
  { id: 'ammonite', name: 'Ammonite fossil', img: 'find-ammonite.webp', at: [690, 668, 74], kind: 'Fossil', fact: 'An ammonite! This sea animal lived inside a spiral shell and swam with tentacles. Ammonites died out at the same time as the dinosaurs, about 66 million years ago.' },
  { id: 'fern', name: 'Fern fossil', img: 'find-fern.webp', at: [1128, 632, 84], kind: 'Fossil', fact: 'A fern fossil! A leaf fell into soft mud. Over millions of years the mud turned to stone and kept the leaf\'s shape, like a stamp.' },
  { id: 'coral', name: 'Fossil coral', img: 'find-coral.webp', at: [250, 930, 84], kind: 'Fossil', fact: 'Fossil coral! Coral only grows in warm, shallow seas, so this desert was once under the ocean.' },
  { id: 'ushabti', name: 'Ushabti figure', img: 'find-ushabti.webp', at: [1296, 884, 124], kind: 'Ancient object', fact: 'An ushabti, a little clay helper! Egyptians put these figures in tombs to do work for the owner in the afterlife.' },
  { id: 'ankh', name: 'Ankh amulet', img: 'find-ankh.webp', at: [470, 760, 84], kind: 'Ancient object', fact: 'An ankh amulet! The ankh is the Egyptian sign for life. People wore amulets like this for good luck and protection.' },
  { id: 'eye', name: 'Eye of Horus amulet', img: 'find-eye.webp', at: [1640, 980, 84], kind: 'Ancient object', fact: 'An Eye of Horus amulet! Egyptians believed this sign kept the person wearing it safe and healthy.' },
];

/**
 * Buried finds that don't show at all: Dr. Hassan measured where they are with his tape measure.
 * His journal gives each one as metres EAST along the front string and metres NORTH toward the back,
 * from the front-left corner stake of the roped grid (4 m × 3 m). With the tape measure in hand,
 * the player points into the grid and reads the distances, and digs where they match the notes.
 */
export const GRID = {
  /** Corners of the roped grid in the dig-site picture: front-left (the 0 stake), front-right, back-right, back-left. */
  fl: [318, 765] as [number, number], fr: [1135, 718] as [number, number], br: [1000, 478] as [number, number], bl: [560, 488] as [number, number],
  east: 4, north: 3,
};
/** Picture point for a spot in the grid, in metres east and north of the corner stake. */
export function gridToPx(e: number, n: number): [number, number] {
  const u = e / GRID.east, v = n / GRID.north;
  const fx = GRID.fl[0] + (GRID.fr[0] - GRID.fl[0]) * u, fy = GRID.fl[1] + (GRID.fr[1] - GRID.fl[1]) * u;
  const bx = GRID.bl[0] + (GRID.br[0] - GRID.bl[0]) * u, by = GRID.bl[1] + (GRID.br[1] - GRID.bl[1]) * u;
  return [fx + (bx - fx) * v, fy + (by - fy) * v];
}
/** Metres east and north for a picture point, or null outside the grid. */
export function pxToGrid(x: number, y: number): [number, number] | null {
  let best: [number, number] | null = null, bd = 1e9;
  for (let e = 0; e <= GRID.east + 1e-6; e += 0.05) for (let n = 0; n <= GRID.north + 1e-6; n += 0.05) {
    const [px, py] = gridToPx(e, n); const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; best = [e, n]; }
  }
  return bd < 30 * 30 ? best : null;
}
export interface BuriedFind extends HuntFind { e: number; n: number }
const buried = (f: Omit<BuriedFind, 'at'>): BuriedFind => { const [x, y] = gridToPx(f.e, f.n); return { ...f, at: [Math.round(x), Math.round(y + 26), 70] }; };
export const BURIED: BuriedFind[] = [
  buried({ id: 'scarab', name: 'Faience scarab', img: 'find-scarab.png', e: 1.5, n: 0.5, kind: 'Ancient object', fact: 'A scarab amulet made of faience, a shiny blue glazed clay. Egyptians linked the scarab beetle with the sun rising each morning and with new life.' }),
  buried({ id: 'lamp', name: 'Clay oil lamp', img: 'find-lamp.png', e: 0.5, n: 2.5, kind: 'Ancient object', fact: 'A clay oil lamp! Oil soaked a little cloth wick in the spout, and the flame lit homes, workshops and tombs.' }),
  buried({ id: 'shard', name: 'Painted pottery piece', img: 'find-shard.png', e: 2, n: 2, kind: 'Ancient object', fact: 'A piece of a painted jar, called a potsherd. Archaeologists fit pieces together like a puzzle, and painted patterns like these lotus buds help tell how old a jar is.' }),
];
export const revealedFlag = (id: string) => `buried-${id}`;
export const BURIED_DONE = 'dig-buried';
/** How close (in metres) a measurement must be to the notes to find something. */
export const MEASURE_TOLERANCE = 0.3;

/** Narration keys and words for the hunt (recorded by scripts/voice/export.mjs). */
export const HUNT_LINES: Record<string, string> = {
  'hunt-need-kit': 'Something is buried here! But you need the dig tool kit first. Find it in the finds tent, on the rug. Never dig with bare hands!',
  'hunt-kit': 'You took the dig tool kit: brushes, a trowel and picks. Now you can dig out the finds around the dig site! Some finds are buried deeper. Dr. Hassan measured where they are, so take the tape measure from the collection table too.',
  'hunt-kit-again': 'You already have the dig tool kit. Go and search the dig site!',
  'hunt-all': 'That is all six finds! Go and tell Dr. Hassan.',
  ...Object.fromEntries([...HUNT_FINDS, ...BURIED].map((f) => [`hunt-${f.id}`, f.fact])),
  'buried-all': 'You found all three buried finds by measuring! That is exactly how real archaeologists record where every find was.',
};
