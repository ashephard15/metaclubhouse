/**
 * The Nile Fossil Exhibit mystery: "The Mystery of the Missing Expedition Key".
 * The curator's research cabinet is locked, and the expedition along the Nile can't start without
 * the key inside. Amira asks you to find the four numbers of the combination:
 *   dial 1  Fossil Detective: match the lost labels to the specimens (labels are readable once you
 *           have examined that fossil's case in the hall). A trilobite has 3 lobes → 3.
 *   dial 2  The rock layers: order the specimens youngest (top) to oldest (bottom), then
 *           ammonite 90 − coral 20 = 70 million years → tens digit 7.
 *   dial 3  The curator's note under the bench: count the ammonites on the sea mural → 2.
 *   dial 4  The curator's journal: an 18 m Basilosaurus, 3 m per display stand → 18 ÷ 3 = 6.
 * All flags are saved, so the mystery can be finished over several visits.
 */

/** Called the Valley of the Whales camp on Dr. Selim's field radio: the Valley's mission opens. */
export const WHALE_RADIO = 'whale-radio';
/** Dr. Selim's padlock on the trunk was opened with the key (held in the hand). */
export const TRUNK_UNLOCKED = 'trunk-unlocked';

export const EXP = {
  start: 'exp-start',
  labels: 'exp-labels',
  layers: 'exp-layers',
  note: 'exp-note',
  journal: 'exp-journal',
  open: 'exp-open',
  /** Took the golden key out of the opened cabinet. */
  key: 'exp-key-taken',
  /** Opened Dr. Selim's expedition trunk in the dig camp tent (with the key) and took the map. */
  trunk: 'trunk-open',
  /** Read Dr. Nour's letter in the trunk (it has the radio channel). */
  letter: 'nour-letter',
  /** Read the whale book in the trunk. */
  book: 'whale-book',
  /** Took the field radio and the canteen out of the chest. */
  radio: 'trunk-radio',
  canteen: 'trunk-canteen',
  /** Examined the fossil fish case (the other fossils use the treasures in the backpack). */
  fish: 'exp-seen-fish',
} as const;

export const CODE = [3, 7, 2, 6];
/** The symbol over each dial, and which clue it belongs to. */
export const DIALS: { icon: 'trilobite' | 'layers' | 'ammonite' | 'whale'; clue: string }[] = [
  { icon: 'trilobite', clue: 'Fossil Detective' },
  { icon: 'layers', clue: 'Rock layers' },
  { icon: 'ammonite', clue: "Curator's note" },
  { icon: 'whale', clue: "Curator's journal" },
];

/** Fossil Detective: the specimens (pictures without names) and their lost labels. */
export interface Specimen {
  id: string;
  /** Picture in public/assets/. */
  img: string;
  /** Catalog number on the tray. */
  no: string;
  label: string;
  clue: string;
  /** What you must have examined in the hall to read this label: a treasure id or a flag. */
  seen: { artifact?: string; flag?: string };
  /** Where to look, for the smudged label. */
  where: string;
}
export const SPECIMENS: Specimen[] = [
  { id: 'ammonite', img: 'cutouts/ammonite.png', no: 'N-14', label: 'Ammonite', clue: 'I lived in the ocean and had a coiled shell with chambers.', seen: { artifact: 'ammonite' }, where: 'the big case on the left' },
  { id: 'trilobite', img: 'cutouts/trilobite.png', no: 'N-27', label: 'Trilobite', clue: 'My body was divided into three long lobes.', seen: { artifact: 'trilobite' }, where: 'the case beside the guide' },
  { id: 'whale-tooth', img: 'cutouts/whale-tooth.png', no: 'N-31', label: 'Whale tooth', clue: 'My owner was a giant sea predator, an early whale.', seen: { artifact: 'whale-tooth' }, where: 'the case on the far right' },
  { id: 'fish', img: 'cutouts/camp-fossil-fish.png', no: 'N-42', label: 'Fossil fish', clue: 'My skeleton shows fins and a backbone.', seen: { flag: 'exp-seen-fish' }, where: 'the case behind the crocodile' },
];
/** Order the specimens sit on the tray (so the labels never start in the right places). */
export const TRAY = ['fish', 'ammonite', 'whale-tooth', 'trilobite'];

/** The rock layers: youngest on top. */
export interface LayerFossil { id: string; img: string; name: string; age: number }
export const LAYER_FOSSILS: LayerFossil[] = [
  { id: 'coral', img: 'props/camp/find-coral.webp', name: 'Coral', age: 20 },
  { id: 'whale', img: 'cutouts/whale-tooth.png', name: 'Whale tooth', age: 40 },
  { id: 'ammonite', img: 'cutouts/ammonite.png', name: 'Ammonite', age: 90 },
  { id: 'trilobite', img: 'cutouts/trilobite.png', name: 'Trilobite', age: 450 },
];
/** Order the research cards are shuffled into. */
export const LAYER_DECK = ['ammonite', 'coral', 'trilobite', 'whale'];
export const LAYER_MATH = {
  text: 'The curator\'s research card says: "Dial 2 is the tens digit of how many million years older the ammonite is than the coral."',
  question: 'How many million years older is the ammonite (90) than the coral (20)?',
  options: ['70 million years', '110 million years', '60 million years'],
  answer: 0,
  right: '90 − 20 = 70 million years. The tens digit of 70 is 7, so dial 2 is 7!',
  wrong: 'Not quite. "How much older" means subtract: take the younger age away from the older age.',
};

export const NOTE_TEXT = 'Note to self, in case I forget the third number again:\n\nCount the ammonites painted on the great sea mural in the main hall. That is the number for the ammonite dial.\n\n— Dr. Selim, Curator';
export const JOURNAL = {
  title: "Curator's Research Journal",
  text: 'New skeleton display for Basilosaurus, the early whale from Wadi Al-Hitan ("Valley of the Whales"):\n\n• Basilosaurus was about 18 m long.\n• Each display stand holds a 3 m section of skeleton.\n\nHow many stands will I need? That number opens the whale dial.',
  question: 'How many 3 m stands hold an 18 m skeleton?',
  options: ['6 stands', '15 stands', '21 stands'],
  answer: 0,
  right: '18 ÷ 3 = 6 stands. The whale dial is 6!',
  wrong: 'Try again: how many groups of 3 m fit into 18 m? That is division.',
};

/** Three hints for each part, from a nudge to the answer. */
export const HINTS: Record<'labels' | 'layers' | 'note' | 'journal' | 'cabinet', string[]> = {
  labels: [
    'The labels are smudged until you have looked closely at each fossil. Visit every display case in the hall: the ammonite, the trilobite, the whale tooth and the fossil fish.',
    'Read each clue and look at the specimen\'s shape. Coils mean an ammonite, three lobes mean a trilobite, a pointed tooth means a predator, and fins and a backbone mean a fish.',
    'Once every label is in place, the curator\'s number is how many lobes a trilobite has. That is 3.',
  ],
  layers: [
    'Turn to the rock layers wall and look at the display of rock layers.',
    'New layers of sand and mud settle on top of older ones. So the youngest fossil goes in the top layer and the oldest at the bottom.',
    'From the top: coral 20, whale tooth 40, ammonite 90, trilobite 450 million years. Then subtract 90 − 20.',
  ],
  note: [
    'Dr. Selim is always losing notes. Look around the rock layers wall, somewhere people sit down.',
    'Check under the wooden bench in front of the rock layers.',
    'The note says to count the ammonites painted on the sea mural in the main hall. There are 2.',
  ],
  journal: [
    'The curator was studying with a magnifying glass. His journal must be nearby.',
    'Look at the big magnifying glass on its wooden stand by the rock layers.',
    'The journal asks how many 3 m stands an 18 m whale skeleton needs: 18 ÷ 3 = 6.',
  ],
  cabinet: [
    'You have all four numbers! The curator\'s cabinet stands in the main hall, near the crocodile.',
    'Each dial has a symbol: trilobite for Fossil Detective, layers for the rock wall, ammonite for the note, whale for the journal.',
    'The combination is 3, 7, 2, 6.',
  ],
};

/** Badges and the key added to the backpack (treasures in data/artifacts.ts). */
export const BADGES = { detective: 'badge-fossil-detective', time: 'badge-master-of-time', paleo: 'badge-junior-paleontologist', key: 'expedition-key' } as const;
