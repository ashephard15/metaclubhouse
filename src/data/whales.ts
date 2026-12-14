/**
 * The Valley of the Whales (Wadi Al-Hitan) field tasks with Dr. Nour:
 *  measure   tape-measure the Basilosaurus on the dig plan (skull, back leg, whole whale), then two math questions
 *  photos    photograph six kinds of fossil on the cliff (they must stay in place) and name each one
 *  cliff     read the rock layers: what each place was like, oldest to youngest, then a time question
 *  timeline  put five whales in order on a millions-of-years timeline, then a subtraction
 * Each finished task earns a record for the backpack (see artifacts.ts) and sets its flag.
 */
export type WhaleMode = 'measure' | 'photos' | 'cliff' | 'timeline';

export const WHALE_FLAGS: Record<WhaleMode, string> = {
  measure: 'whale-measured',
  photos: 'whale-photos',
  cliff: 'whale-layers',
  timeline: 'whale-timeline',
};
/** The record each task earns (artifact ids). */
export const WHALE_RECORDS: Record<WhaleMode, string> = {
  measure: 'whale-measurements',
  photos: 'fossil-field-guide',
  cliff: 'cliff-layers-chart',
  timeline: 'whale-timeline-card',
};
export const WHALE_REWARD: Record<WhaleMode, { deben?: number; energyBars?: number }> = {
  measure: { deben: 3 },
  photos: { deben: 3 },
  cliff: { deben: 2, energyBars: 1 },
  timeline: { deben: 3 },
};

// ---------- measure: the dig plan, in meters (1 grid square = 1 m) ----------
export const PLAN = { cols: 20, rows: 6, spineY: 3 };
export type Target = { id: string; name: string; a: [number, number]; b: [number, number]; m: number; how: string };
export const TARGETS: Target[] = [
  { id: 'skull', name: 'The skull', a: [1, 3], b: [2.5, 3], m: 1.5, how: 'from the tip of the snout to the back of the skull' },
  { id: 'leg', name: 'A back leg', a: [12.5, 3.1], b: [12.8, 3.5], m: 0.5, how: 'from the hip to the toes of the tiny back leg' },
  { id: 'whole', name: 'The whole whale', a: [1, 3], b: [19, 3], m: 18, how: 'from the tip of the snout to the end of the tail' },
];
/** How close (m) each end of the tape must be to count. */
export const TAPE_SLACK = 0.4;
export const MEASURE_QS: { q: string; options: string[]; answer: number; why: string }[] = [
  { q: 'The back leg measured 0.5 meters. How many centimeters is that? (1 meter = 100 centimeters)', options: ['5 cm', '50 cm', '500 cm'], answer: 1, why: 'Half of 100 centimeters is 50 centimeters: about as long as your arm from elbow to fingertips. Tiny for an 18-meter whale!' },
  { q: 'How many 1.5-meter skulls would fit end to end along the 18-meter whale?', options: ['9', '12', '16'], answer: 1, why: '18 ÷ 1.5 = 12. Two skulls make 3 meters, and 18 meters is 6 lots of 3 meters, so 6 × 2 = 12 skulls.' },
];

// ---------- photos: the six kinds of fossil on the cliff (boxes in the cliff picture, 1920 × 1080) ----------
export type Fossil = { id: string; name: string; box: [number, number, number, number]; fact: string };
export const FOSSILS: Fossil[] = [
  { id: 'sanddollar', name: 'Sand dollar', box: [1321, 46, 1860, 161], fact: 'Flat relatives of sea urchins that lived half-buried in the sandy sea floor.' },
  { id: 'sharktooth', name: 'Shark tooth', box: [1171, 207, 1573, 333], fact: 'Sharks lose and regrow teeth all their lives, so their teeth are common fossils.' },
  { id: 'snail', name: 'Sea snail shell', box: [620, 247, 907, 396], fact: 'A coiled shell that grows wider with each turn, so the snail always had room to grow.' },
  { id: 'urchin', name: 'Sea urchin', box: [471, 436, 815, 574], fact: 'Round shells covered in bumps where the spines used to be.' },
  { id: 'coral', name: 'Coral', box: [1194, 356, 1906, 517], fact: 'Corals only grow in warm, clear, shallow sea water.' },
  { id: 'mangrove', name: 'Mangrove roots', box: [1102, 551, 1920, 769], fact: 'Mangrove trees grow where the sea meets the shore: this was once a muddy coast.' },
];
export const photoFlag = (id: string) => `photo-${id}`;

// ---------- cliff: four layers, listed bottom (oldest) to top (youngest) ----------
export type Layer = { id: string; fossil: string; color: string; place: string };
export const LAYERS: Layer[] = [
  { id: 'mangrove', fossil: 'mangrove', color: '#8d9a86', place: 'A muddy shoreline with mangrove trees' },
  { id: 'coral', fossil: 'coral', color: '#d9a548', place: 'A warm, clear, shallow sea' },
  { id: 'shark', fossil: 'sharktooth', color: '#b4532e', place: 'A deeper sea where sharks hunted' },
  { id: 'sanddollar', fossil: 'sanddollar', color: '#e6d3a6', place: 'A sandy sea floor' },
];
export const CLIFF_Q = { q: 'Each layer took about 250,000 years to build up. About how long did all 4 layers take?', options: ['250,000 years', '1,000,000 years', '4,000,000 years'], answer: 1, why: '4 × 250,000 = 1,000,000 years: one million years of sea floor, one layer on top of another.' };

// ---------- timeline: whales going back to the sea (dates in millions of years ago) ----------
export type Whale = { id: string; name: string; mya: number; front: number; back: number; note: string };
export const WHALES: Whale[] = [
  { id: 'pakicetus', name: 'Pakicetus', mya: 50, front: 1, back: 1, note: 'Walked on land; waded in streams' },
  { id: 'ambulocetus', name: 'Ambulocetus', mya: 49, front: 0.85, back: 0.8, note: 'The "walking whale": swam like an otter' },
  { id: 'rodhocetus', name: 'Rodhocetus', mya: 47, front: 0.6, back: 0.45, note: 'Short legs; lived mostly in the sea' },
  { id: 'basilosaurus', name: 'Basilosaurus', mya: 40, front: 0.4, back: 0.12, note: 'Flippers in front, tiny back legs' },
  { id: 'bluewhale', name: 'Blue whale', mya: 0, front: 0.4, back: 0, note: 'Flippers only; no back legs at all' },
];
export const TIMELINE_Q = { q: 'Pakicetus lived 50 million years ago and Basilosaurus 40 million years ago. How many million years apart are they?', options: ['10 million years', '40 million years', '90 million years'], answer: 0, why: '50 − 40 = 10 million years. In that time whales went from walking on land to swimming in the open sea!' };
