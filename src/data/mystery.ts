/**
 * The Pharaoh's Tomb mystery: "The Pharaoh's Secret Name".
 * Meritamun explains that the golden sarcophagus only opens for someone who writes the pharaoh's
 * name in the cartouche. The three parts of the name are hidden at three spots painted in the room.
 * Each spot opens a close-up with a history, science or math puzzle. The sarcophagus is last.
 */
export type SymbolId = 'ra' | 'mes' | 'su';

export const SYMBOLS: Record<SymbolId, { name: string; meaning: string }> = {
  ra: { name: 'Ra', meaning: 'the sun god' },
  mes: { name: 'mes', meaning: '"born of"' },
  su: { name: 'su', meaning: '"him"' },
};

export interface PuzzleQuestion {
  text: string;
  options: string[];
  answer: number;
  /** Shown after a right answer. */
  right: string;
  /** Shown after a wrong answer (no heart lost for the first try is not given: wrong answers cost a heart like quizzes). */
  wrong: string;
}

export interface MysteryStep {
  id: 'wall' | 'jars' | 'table' | 'sarcophagus';
  title: string;
  subject: 'History' | 'Science' | 'Math';
  /** Painted area in the tomb panorama (pixels of the 1774 × 887 picture): hotspot and close-up crop. */
  box: [number, number, number, number];
  intro: string;
  questions: PuzzleQuestion[];
  /** Symbol earned (the sarcophagus step uses the symbols instead). */
  symbol?: SymbolId;
  /** Treasures added to the backpack when the step is solved. */
  rewards: string[];
  /** Flag saved when solved. */
  flag: string;
  /** Where to stand to see it best (index into the tomb's spots). */
  spot: number;
}

export const TOMB_MET = 'tomb-met';
export const TOMB_OPEN = 'tomb-open';

export const MYSTERY: MysteryStep[] = [
  {
    id: 'wall', title: 'The Wall of the Gods', subject: 'History', spot: 3,
    box: [190, 195, 352, 390],
    intro: 'Painted gods walk along this wall with a line of hieroglyphs above them. Egyptians read hieroglyphs toward the faces of the people and animals.',
    questions: [
      {
        text: 'Hieroglyphs can be written left-to-right or right-to-left. How do you know where to start reading?',
        options: ['Start on the side the people and animals are facing', 'Always start on the left', 'Start in the middle'],
        answer: 0,
        right: 'Yes! You start on the side they are facing. Hidden in the line is a sun disk: Ra, the sun god. That is the first part of the name!',
        wrong: 'Not quite. Look at which way their faces point, and start reading on that side.',
      },
    ],
    symbol: 'ra', rewards: [], flag: 'tomb-sym-ra',
  },
  {
    id: 'jars', title: 'The Canopic Jars', subject: 'Science', spot: 2,
    box: [1430, 340, 1600, 445],
    intro: 'Four jars guarded the pharaoh\'s organs. Each lid shows one of the four sons of Horus. The baboon lid, Hapi, guarded the lungs.',
    questions: [
      {
        text: 'What do your lungs do?',
        options: ['Help you breathe in oxygen', 'Pump blood around your body', 'Digest your food'],
        answer: 0,
        right: 'Right! Your lungs take in oxygen from the air. (Your heart pumps blood, and your stomach digests food.)',
        wrong: 'Try again. Take a deep breath... which body part are you using?',
      },
      {
        text: 'Before wrapping, priests covered the body in natron salt for 40 days. Why did that keep it from rotting?',
        options: ['Salt pulls the water out, and germs need water to grow', 'Salt makes it smell nice', 'Salt makes it heavier'],
        answer: 0,
        right: 'Exactly! Without water, bacteria cannot grow. Under the last jar you find a carved symbol: mes, meaning "born of". That is the second part!',
        wrong: 'Hmm. Think about what salt does to things that are wet, and what germs need to live.',
      },
    ],
    symbol: 'mes', rewards: ['canopic-set'], flag: 'tomb-sym-mes',
  },
  {
    id: 'table', title: 'The Offering Chest', subject: 'Math', spot: 3,
    box: [445, 365, 570, 475],
    intro: 'Food and gifts were left at this shrine for the pharaoh\'s journey to the afterlife. The golden chest has a number lock.',
    questions: [
      {
        text: 'The lock says: "Count the bread for the king." There are 3 baskets with 4 loaves in each. What number opens the lock?',
        options: ['7', '12', '34'],
        answer: 1,
        right: 'Click! 3 × 4 = 12, and the lock opens. Inside is a folded-cloth symbol: su, meaning "him". That is the last part!',
        wrong: 'Not that one. Count 4 loaves in the first basket, 4 in the second, 4 in the third. Or multiply: 3 × 4.',
      },
    ],
    symbol: 'su', rewards: ['offering-table'], flag: 'tomb-sym-su',
  },
  {
    id: 'sarcophagus', title: 'The Sealed Sarcophagus', subject: 'History', spot: 1,
    box: [800, 225, 975, 430],
    intro: 'An empty cartouche is carved on the lid. Put the three parts of the pharaoh\'s name inside it in the right order.',
    questions: [],
    rewards: ['sarcophagus', 'treasure-chest', 'pharaoh-statue', 'meteorite-dagger', 'ushabti', 'cat-mummy'],
    flag: TOMB_OPEN,
  },
];

/** The right order inside the cartouche. Ra goes first: a god's name was written first, out of respect. */
export const NAME_ORDER: SymbolId[] = ['ra', 'mes', 'su'];
export const NAME_REVEAL = 'Ra-mes-su: Ramesses, "Ra is the one who bore him." The lid slowly slides open, and golden light fills the room! The pharaoh\'s treasures are yours to study.';
