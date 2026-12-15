/**
 * "The Fossil Thief": the mystery behind the whole Egypt adventure.
 * Someone has been secretly digging whale fossils at Wadi Al-Hitan to sell, and hid Dr. Selim's Expedition Key
 * so his team (with the permits to protect the valley) couldn't get there. The culprit is Dr. Hassan.
 *
 *  1. After the radio call, Dr. Nour asks for help: a whale skull is missing, and odd messages come over 14 MHz.
 *  2. Four pieces of evidence: a torn note by a fresh hole in the valley (all capitals, crossed sevens),
 *     a man's voice on the radio at 14 MHz, a "machine parts" crate in the dig camp with a whale bone inside,
 *     and a letter from a collector, "V.", tucked in Dr. Hassan's journal in the finds tent (the motive).
 *  3. The case board: three suspects; each piece of evidence rules people out. Accuse the thief.
 *  4. Confront Dr. Hassan: he confesses and gives the fossils back. Master Detective badge.
 */
export const CASE = {
  start: 'case-start',
  note: 'ev-note',
  radio: 'ev-radio',
  crate: 'ev-crate',
  letter: 'ev-letter',
  calendar: 'ev-calendar',
  solved: 'case-solved',
  closed: 'case-closed',
} as const;
export const CASE_BADGE = 'badge-master-detective';
/** The thieves' channel on the field radio. */
export const THIEF_MHZ = 14;

export type EvidenceId = 'note' | 'radio' | 'crate' | 'letter' | 'calendar';
export type SuspectId = 'amira' | 'nour' | 'hassan';

export const EVIDENCE: { id: EvidenceId; flag: string; title: string; where: string; found: string; rules: string }[] = [
  { id: 'note', flag: CASE.note, title: 'The torn note', where: 'By a fresh hole near the ropes in the Valley of the Whales',
    found: 'WHALE SKULL, EAST TRENCH. MOVE AT NIGHT. BUYER PAYS FRIDAY. KEEP THE KEY HIDDEN 7 MORE DAYS.',
    rules: 'Written in ALL CAPITALS, with a line through every 7. Compare it with the handwriting of each suspect.' },
  { id: 'radio', flag: CASE.radio, title: 'The radio message', where: 'On 14 MHz, the channel Dr. Nour warned about',
    found: '"...the buyer wants the skull by Friday. Keep the curator\'s key hidden until the job is done. Over."',
    rules: 'The voice was a man\'s.' },
  { id: 'crate', flag: CASE.crate, title: 'The "machine parts" crate', where: 'Among the supply crates at the Desert Dig Camp',
    found: 'Stamped MACHINE PARTS, EXPORT. Under the straw: a whale vertebra wrapped in a plaster jacket.',
    rules: 'It was hidden in Dr. Hassan\'s own camp.' },
  { id: 'letter', flag: CASE.letter, title: 'The letter from "V."', where: 'Tucked inside Dr. Hassan\'s journal in the finds tent',
    found: 'My client grows impatient. One whale skull, delivered quietly to the harbor at Alexandria, and your dig is paid for three years. Dr. Selim\'s team must not reach the valley first. Burn this letter. V.',
    rules: 'Someone is paying Dr. Hassan for a whale skull, and wants Dr. Selim\'s team kept away.' },
  { id: 'calendar', flag: CASE.calendar, title: "Dr. Hassan's calendar", where: 'Hanging on the wall of the finds tent',
    found: 'March 18, circled in red: MEET V. ALEXANDRIA HARBOR, 7 PM. March 26: MUSEUM BUDGET MEETING. NO MONEY?',
    rules: 'Dr. Hassan met "V." in secret, at the harbor named in the letter.' },
];

/** Dr. Hassan's wall calendar (day: entry), in his capital handwriting. Day 18 is circled. */
export const CALENDAR: Record<number, string> = { 4: 'SUPPLY RUN', 9: 'DIG DAY', 12: 'DIG DAY', 18: 'MEET V. ALEXANDRIA HARBOR, 7 PM', 23: 'DIG DAY', 26: 'MUSEUM BUDGET MEETING. NO MONEY?' };

/** The letter from the collector, as it falls out of Dr. Hassan's journal. */
export const LETTER_V = [
  'Dear Doctor H.,',
  'My client grows impatient. The museum will not pay',
  'for your dig next year. I will, for three whole years,',
  'in exchange for one whale skull from Wadi Al-Hitan,',
  'delivered quietly to the harbor at Alexandria.',
  "Dr. Selim's team must not reach the valley first.",
  'You know what to do with his key.',
  'Tell no one. Burn this letter.',
  '                                   V.',
];

export const SUSPECTS: { id: SuspectId; name: string; role: string; image: string; writing: string; cleared: string }[] = [
  { id: 'amira', name: 'Amira', role: 'Museum guide', image: 'characters/amira.png', writing: 'Welcome to the Nile Fossil Exhibit! Ask me anything.',
    cleared: 'Amira neatly prints in small letters, and the voice on the radio was a man\'s. It wasn\'t her.' },
  { id: 'nour', name: 'Dr. Nour', role: 'Paleontologist, whale camp', image: 'characters/nour.png', writing: 'We have found a whale with legs. Come and see! — Nour',
    cleared: 'Dr. Nour writes in rounded small letters, and the voice on the radio was a man\'s. She is the one trying to stop the thief!' },
  { id: 'hassan', name: 'Dr. Hassan', role: 'Paleontologist, dig camp', image: 'characters/hassan.png', writing: 'SIX FINDS. MEASURE 1.5 M EAST, 0.5 M NORTH. 7 TOOLS IN THE KIT.',
    cleared: '' },
];

export const CASE_LINES = {
  solved: 'Every clue points the same way: the capital letters and crossed sevens match his notes, the voice on the radio was a man\'s, the stolen bone was hidden in his own camp, a collector was paying him for a skull, and his own calendar shows a secret meeting with that collector. Dr. Hassan is the fossil thief! Go and talk to him.',
  wrong: 'Look at the evidence again. Which suspect does every clue point to?',
  /** Dr. Nour starts the case (her topic). */
  nourStart: 'There is something I need to tell you. Someone has been digging behind our ropes at night, and a whale skull went missing last week! We also hear strange messages on the radio, on 14 megahertz. Fossils here belong to everyone. Will you help me find the thief? Start by looking around the valley for clues.',
  nourDone: 'You found the thief! Dr. Hassan has returned the skull and the other fossils, and they are back where they belong. Thank you, detective!',
  /** The message overheard on 14 MHz (a man's voice, through the radio). */
  intercept: 'This is the night digger. The buyer wants the skull by Friday. Keep the curator\'s key hidden until the job is done. Nobody suspects a thing. Over.',
  /** Dr. Hassan when confronted, then after. */
  confess: 'You... found my note, my crate, and that letter. Yes. It was me. The museum stopped paying for my dig, and a collector offered me a fortune for a whale skull. I hid Dr. Selim\'s key so his team could not reach the valley before me. It was wrong. Fossils belong to everyone, not to one rich collector. I will give back every bone, and tell Dr. Selim everything. I am sorry, explorer.',
  after: 'I have returned every fossil to Dr. Nour, and I told Dr. Selim the truth. Thank you for stopping me before it was too late.',
};
