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

/** Narration keys and words for the hunt (recorded by scripts/voice/export.mjs). */
export const HUNT_LINES: Record<string, string> = {
  'hunt-need-kit': 'Something is buried here! But you need the dig tool kit first. Find it in the finds tent, under the worktable. Never dig with bare hands!',
  'hunt-kit': 'You took the dig tool kit: a trowel, brushes, a sieve and a tape measure. Now you can dig out the finds around the dig site!',
  'hunt-kit-again': 'You already have the dig tool kit. Go and search the dig site!',
  'hunt-all': 'That is all six finds! Go and tell Dr. Hassan.',
  ...Object.fromEntries(HUNT_FINDS.map((f) => [`hunt-${f.id}`, f.fact])),
};
