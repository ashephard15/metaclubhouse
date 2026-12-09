import type { ZoneId } from './artifacts';

/**
 * People you meet on your adventures (inspired by the conversations in the Nancy Drew games).
 * Each character has topics you can ask about. Topics can:
 *  - give a hint,
 *  - teach a clue that unlocks a sealed treasure (`sets` a flag that an artifact's `lockedBy` needs),
 *  - give a task: a question with answer choices; the right answer earns a reward and/or a clue.
 * Clues are saved and listed on the tablet.
 */
export interface AnswerOption { text: string; correct?: boolean; say: string }
export interface Topic {
  /** What you ask. */
  ask: string;
  /** What they answer. */
  say: string;
  /** Flag learned by asking (or by answering the task correctly when `options` is set). */
  sets?: string;
  /** Shown only after this flag is known. */
  requires?: string;
  /** Task: answer choices shown after `say`. */
  options?: AnswerOption[];
  /** Reward for asking (or for the correct answer). */
  reward?: { energyBars?: number };
  /** STEM tag shown in the tablet's clue list. */
  subject?: 'Math' | 'Science' | 'History';
  /** Picture of the calculation, drawn on a chalkboard when the character explains the right answer. */
  visual?: MathVisual;
}
/** Chalkboard pictures for math answers. `caption` sits under the title; `equation` appears once the picture is built. */
export type MathVisual = { caption: string; equation: string } & (
  | { kind: 'split'; total: number; part: number; unit: string; icon: string; totalLabel: string; partLabel: string }
  | { kind: 'groups'; groups: number; each: number; groupIcon: string; itemIcon: string; unit: string; groupLabel: string }
  | { kind: 'layers'; count: number; unit: string; per: string; icon: string; total: string }
  | { kind: 'steps'; steps: number; each: number; unit: string; stepLabel: string }
  | { kind: 'square'; side: number; unit: string; icon: string }
);
export interface Character {
  id: string;
  name: string;
  role: string;
  zone: ZoneId;
  /** Where they stand: degrees right of straight ahead at arrival, metres from the arrival point (or fixed [x, z]). */
  polar?: [number, number];
  at?: [number, number];
  /** Placeholder portrait until a picture is supplied. */
  emoji: string;
  robe: string;
  /** Optional transparent PNG in public/assets/characters/. */
  image?: string;
  /** 3D character model (public/assets/models/<model>.glb) with talking face shapes, used instead of a picture. */
  model?: string;
  /** Same picture with the mouth open, for talking (public/assets/characters/). */
  talkImage?: string;
  voicePitch: number;
  /** Recorded voice (Kokoro voice name) and speaking speed. */
  voice: string;
  voiceSpeed?: number;
  greeting: string;
  topics: Topic[];
}

/** Clue text for the tablet, by flag. */
export const CLUES: Record<string, { text: string; subject: 'Math' | 'Science' | 'History'; from: string }> = {
  'read-cartouche': { text: 'A cartouche is an oval around a royal name. Read hieroglyphs from the direction the animals and people face.', subject: 'History', from: 'Ahmose the Scribe' },
  'croc-math': { text: 'Sarcosuchus was about 12 m long; a Nile crocodile is about 4 m. 12 ÷ 4 = 3 times longer.', subject: 'Math', from: 'Amira the Tour Guide' },
  'honey-math': { text: '3 baskets of dates × 2 deben each = 6 deben. Egyptians traded with copper weights called deben.', subject: 'Math', from: 'Nefer the Merchant' },
  'rock-layers': { text: 'Rock layers pile up over time: the deepest layers are the oldest, so the fossils inside them are the oldest too.', subject: 'Science', from: 'Dr. Hassan' },
  'fossil-age': { text: 'A layer 3 m down that builds up 1 m every million years is about 3 million years old.', subject: 'Math', from: 'Dr. Hassan' },
  'nile-flood': { text: 'The Nile floods every summer. A nilometer measures how high the water rises, in cubits.', subject: 'Science', from: 'Captain Ramses' },
  'flood-math': { text: '2 cubits a week for 4 weeks = 8 cubits. A good flood meant a good harvest.', subject: 'Math', from: 'Captain Ramses' },
  'pyramid-base': { text: 'The Great Pyramid sits on a square base: 4 equal sides of about 230 m. Perimeter = 4 × 230 = 920 m.', subject: 'Math', from: 'Senenmut the Builder' },
  'ramp-science': { text: 'Builders dragged blocks up long ramps. A ramp is a simple machine (an inclined plane): a longer, gentler slope needs less force.', subject: 'Science', from: 'Senenmut the Builder' },
  'tomb-met': { text: "The sarcophagus opens for whoever writes the pharaoh's 3-part name in the cartouche. The parts are hidden at the wall of the gods, the canopic jars and the offering chest.", subject: 'History', from: 'Meritamun the Priestess' },
  'tomb-order': { text: 'In a royal name the god comes first: Ra, then mes ("born of"), then su ("him").', subject: 'History', from: 'Meritamun the Priestess' },
  'tomb-sym-ra': { text: 'Hieroglyphs are read toward the faces of the people and animals. Name sign found: Ra, the sun god.', subject: 'History', from: 'The Wall of the Gods' },
  'tomb-sym-mes': { text: 'Natron salt dried out the body: germs need water to grow. Name sign found: mes, "born of".', subject: 'Science', from: 'The Canopic Jars' },
  'tomb-sym-su': { text: '3 baskets × 4 loaves = 12. Name sign found: su, "him".', subject: 'Math', from: 'The Offering Table' },
  'fire-air': { text: 'A flame needs oxygen from the air. Without air, a lamp goes out.', subject: 'Science', from: 'Meritamun the Priestess' },
};

export const CHARACTERS: Character[] = [
  {
    id: 'amira', model: 'amira', voice: 'af_heart', voiceSpeed: 1.0, name: 'Amira', role: 'Museum Tour Guide', zone: 'nile', polar: [-32, 2.4], emoji: '👩🏻', robe: '#2f2f3a', voicePitch: 1.1,
    greeting: 'Hi there, and welcome to the Nile Fossil Exhibit! I am Amira, your tour guide. Every bone and shell in this room has a story millions of years old. What would you like to know?',
    topics: [
      { ask: 'What is a fossil?', say: 'A fossil is the remains or trace of a living thing from long ago, preserved in rock. Bones, shells, teeth, footprints, even leaf prints can become fossils!', subject: 'Science' },
      { ask: 'How does a bone turn into stone?', say: 'When an animal dies, mud or sand can cover it quickly. Over thousands of years, water seeps through and minerals slowly fill the tiny spaces in the bone. The minerals harden, and the bone becomes rock in the same shape. Scientists call this mineralization.', subject: 'Science' },
      { ask: 'Why are the ammonite shells spirals?', say: 'An ammonite grew its shell by adding new chambers, each one a little bigger than the last. That makes a spiral that keeps the same shape as it grows. Mathematicians call it a logarithmic spiral, and you can find it in snail shells and even hurricanes!', subject: 'Math' },
      {
        ask: 'Can I try a fossil challenge?', say: 'Sure! The crocodile ancestor called Sarcosuchus grew to about 12 meters long. A big Nile crocodile today is about 4 meters long. How many times longer was Sarcosuchus?',
        subject: 'Math', sets: 'croc-math', reward: { energyBars: 1 },
        visual: { kind: 'split', total: 12, part: 4, unit: 'm', icon: 'croc', totalLabel: 'Sarcosuchus', partLabel: 'Nile crocodiles', caption: 'How many 4-meter crocodiles fit along a 12-meter Sarcosuchus?', equation: '12 ÷ 4 = 3' },
        options: [
          { text: '3 times longer', correct: true, say: 'That is right! 12 divided by 4 is 3. Sarcosuchus was as long as three crocodiles in a row. Here is an Energy Bar for you, explorer!' },
          { text: '8 times longer', say: 'Close thinking, but 12 minus 4 is 8. We want how many 4-meter crocodiles fit into 12 meters. Try dividing!' },
          { text: '16 times longer', say: 'That would be one giant crocodile! Try 12 divided by 4.' },
        ],
      },
    ],
  },
  {
    id: 'nefer', voice: 'af_kore', voiceSpeed: 1.0, image: 'nefer.png', talkImage: 'nefer-talk.png', name: 'Nefer', role: 'Merchant', zone: 'egypt', polar: [-38, 3.0], emoji: '👩🏽', robe: '#2f8f83', voicePitch: 1.25,
    greeting: 'Welcome to my stall, young traveler! Sweet dates, honey, linen, beads... and stories, if you ask nicely.',
    topics: [
      { ask: 'What do you sell here?', say: 'Sweet dates from the palm trees, honey, linen from flax, and beads of blue faience. People pay me in copper weights called deben, not coins!', subject: 'History' },
      { ask: 'Have you seen any treasures?', say: 'The temple cat statue of Bastet stands near the market. Egyptians loved cats. They kept mice away from the grain!' },
      {
        ask: 'Can I help you with anything?', say: 'Oh yes! A customer wants 3 baskets of dates. Each basket costs 2 deben. How many deben should I ask for?',
        subject: 'Math', sets: 'honey-math', reward: { energyBars: 1 },
        visual: { kind: 'groups', groups: 3, each: 2, groupIcon: 'basket', itemIcon: 'coin', unit: 'deben', groupLabel: 'baskets', caption: '3 baskets of dates, and each basket costs 2 deben.', equation: '2 + 2 + 2 = 3 × 2 = 6 deben' },
        options: [
          { text: '5 deben', say: 'Hmm, that is 3 + 2. But it is 3 baskets at 2 deben EACH. Try again!' },
          { text: '6 deben', correct: true, say: 'Exactly! 3 × 2 = 6. You are quick! Here, take an Energy Bar for your trip.' },
          { text: '32 deben', say: 'Ha! That would make me rich! Count 2 deben for each of the 3 baskets.' },
        ],
      },
      { ask: 'Who else should I talk to?', say: 'Ahmose the scribe, over by the river side. He can read the old picture writing. You will need him for the stone tablet!' },
    ],
  },
  {
    id: 'ahmose', voice: 'am_liam', voiceSpeed: 1.0, image: 'ahmose.png', talkImage: 'ahmose-talk.png', name: 'Ahmose', role: 'Scribe', zone: 'egypt', polar: [40, 3.0], emoji: '👨🏽‍🦱', robe: '#c9a227', voicePitch: 0.9,
    greeting: 'Greetings. I am Ahmose, a scribe. I spent twelve years learning to write!',
    topics: [
      { ask: 'What does a scribe do?', say: 'We write letters, count the harvest and record laws on papyrus. Very few people could read, so scribes were important.', subject: 'History' },
      { ask: 'How do I read hieroglyphs?', say: 'Look at which way the animals and people face. You read toward their faces! And an oval called a cartouche goes around a royal name. Now that tablet will make sense to you.', sets: 'read-cartouche', subject: 'History' },
      { ask: 'What is papyrus made from?', say: 'From a reed that grows by the Nile. We slice the stem into strips, lay them crisscross and press them flat. The plant\'s own sap glues them together!', subject: 'Science' },
    ],
  },
  {
    id: 'hassan', voice: 'bm_george', voiceSpeed: 0.95, model: 'hassan', name: 'Dr. Hassan', role: 'Paleontologist', zone: 'camp', polar: [34, 2.4], emoji: '👨🏽‍🔬', robe: '#8a6a3e', voicePitch: 0.95,
    greeting: 'Ah, a fellow fossil hunter! Mind the brushes. Some of these bones are millions of years old.',
    topics: [
      { ask: 'How do you know how old a fossil is?', say: 'Rock forms in layers, like a stack of pancakes. New layers land on top, so the deepest layers are the oldest. That helps us date the fossils inside.', sets: 'rock-layers', subject: 'Science' },
      {
        ask: 'Can I try a fossil puzzle?', say: 'Here is one: this layer builds up 1 meter every million years. A fossil is 3 meters down. About how old is it?',
        requires: 'rock-layers', subject: 'Math', sets: 'fossil-age', reward: { energyBars: 1 },
        visual: { kind: 'layers', count: 3, unit: 'm', per: '1 million years', icon: 'bone', total: 'Fossil 3 m down = 3 million years old', caption: 'Each meter of rock took 1 million years to form. Count down to the fossil.', equation: '3 × 1 million = 3 million years' },
        options: [
          { text: '1 million years', say: 'That is just the top meter. Keep counting down: 1 meter for each million years.' },
          { text: '3 million years', correct: true, say: 'Correct! 3 meters × 1 million years per meter = 3 million years. Have an Energy Bar, Doctor!' },
          { text: '300 years', say: 'Much older than that! Each meter is a whole million years.' },
        ],
      },
      { ask: 'Why are sea fossils here in the desert?', say: 'Millions of years ago this land was under a warm sea. When the sea dried up, the shells and bones were left in the rock.', subject: 'Science' },
    ],
  },
  {
    id: 'ramses', voice: 'am_onyx', voiceSpeed: 0.95, image: 'ramses.png', talkImage: 'ramses-talk.png', name: 'Captain Ramses', role: 'Boat Captain', zone: 'river', at: [0.9, 1.7], emoji: '🧔🏽', robe: '#3c6fb0', voicePitch: 0.8,
    greeting: 'Ahoy! Welcome aboard. The river carries us north, and the wind carries us south!',
    topics: [
      { ask: 'How does the boat move both ways?', say: 'The Nile flows north, so we drift north with the current. The wind usually blows from the north, so we raise the sail to go south. Nature does the work!', subject: 'Science' },
      { ask: 'What is that measuring post?', say: 'A nilometer! Every summer the Nile floods. We measure how high the water climbs in cubits. Too low and crops fail; too high and villages flood.', sets: 'nile-flood', subject: 'Science' },
      {
        ask: 'Can I help measure the flood?', say: 'This week the river rose 2 cubits. If it rises 2 cubits every week for 4 weeks, how high will it be?',
        requires: 'nile-flood', subject: 'Math', sets: 'flood-math', reward: { energyBars: 1 },
        visual: { kind: 'steps', steps: 4, each: 2, unit: 'cubits', stepLabel: 'Week', caption: 'The river rises 2 cubits every week. Watch the water climb for 4 weeks.', equation: '2 × 4 = 8 cubits' },
        options: [
          { text: '6 cubits', say: 'Close, but count all 4 weeks: 2, 4, 6...' },
          { text: '8 cubits', correct: true, say: 'Aye! 2 × 4 = 8 cubits. A fine flood and a fine harvest. Take this Energy Bar, sailor.' },
          { text: '24 cubits', say: 'That would flood the whole valley! Add 2 cubits for each of the 4 weeks.' },
        ],
      },
    ],
  },
  {
    id: 'senenmut', voice: 'am_fenrir', voiceSpeed: 1.0, image: 'senenmut.png', talkImage: 'senenmut-talk.png', name: 'Senenmut', role: 'Builder', zone: 'pyramid', polar: [36, 2.6], emoji: '👷🏽‍♂️', robe: '#b0703c', voicePitch: 0.85,
    greeting: 'Careful, the stones are heavy! I help plan the great pyramids. Measuring is everything.',
    topics: [
      { ask: 'How did you move such heavy blocks?', say: 'We dragged them on sledges up long ramps. A ramp is a simple machine: the longer and gentler the slope, the less force you need. We also wet the sand so the sledges slide!', sets: 'ramp-science', subject: 'Science' },
      {
        ask: 'Can you teach me some pyramid math?', say: 'The base of the Great Pyramid is a square. Each side is about 230 meters. How far is it to walk all the way around?',
        subject: 'Math', sets: 'pyramid-base', reward: { energyBars: 1 },
        visual: { kind: 'square', side: 230, unit: 'm', icon: 'pyramid', caption: 'The base is a square, so all 4 sides are 230 meters. Walk around it once.', equation: '4 × 230 = 920 meters' },
        options: [
          { text: '460 meters', say: 'That is only 2 sides. A square has 4 equal sides!' },
          { text: '920 meters', correct: true, say: 'Perfect! 4 × 230 = 920 meters. That distance around is called the perimeter. An Energy Bar for my new apprentice!' },
          { text: '230 meters', say: 'That is just one side. Walk all 4 sides of the square.' },
        ],
      },
      { ask: 'What is a cubit?', say: 'Our measure: the length from your elbow to the tip of your middle finger, about half a meter. The royal cubit rod keeps everyone measuring the same.', subject: 'Math' },
    ],
  },
  {
    id: 'meritamun', voice: 'af_aoede', voiceSpeed: 0.92, image: 'meritamun.png', talkImage: 'meritamun-talk.png', name: 'Meritamun', role: 'Priestess', zone: 'tomb', polar: [-23.5, 5.02], emoji: '👸🏽', robe: '#e8e0c8', voicePitch: 1.1,
    greeting: 'Shh... welcome, explorer. You stand in the house of eternity. I have guarded this tomb for a long time, and I need your help. The golden sarcophagus is sealed.',
    topics: [
      { ask: 'Why is the sarcophagus sealed?', say: "The priests sealed it with a riddle. The lid opens only for someone who writes the pharaoh's secret name in the cartouche, the royal oval carved on the lid. His name has three parts, and they are hidden in this room: on the wall of the gods, with the canopic jars, and at the offering chest behind you. Look for the sparkles, then bring the three signs back to the sarcophagus!", sets: 'tomb-met', subject: 'History' },
      { ask: 'Which part of the name comes first?', requires: 'tomb-met', say: "A god's name always comes first, out of respect. So the sign of Ra, the sun god, goes at the start. Then comes mes, which means born of, and last su, which means him.", sets: 'tomb-order', subject: 'History' },
      {
        ask: 'Why is it so dark in here?', say: 'No sunlight reaches this deep. Workers carried oil lamps. Tell me, explorer: why would a lamp go out if we sealed the door tight?',
        subject: 'Science', sets: 'fire-air', reward: { energyBars: 1 },
        options: [
          { text: 'The flame runs out of oxygen', correct: true, say: 'Yes! Fire needs oxygen from the air. Clever explorer. Take this Energy Bar for the dark corridors.' },
          { text: 'The walls are too cold', say: 'Cold walls do not stop a flame. Think about what fire needs to breathe.' },
          { text: 'Ghosts blow it out', say: '(She smiles.) No ghosts here. What does a flame need from the air?' },
        ],
      },
      { ask: 'What are the canopic jars for?', say: 'They held the organs of the pharaoh, each guarded by one of the four sons of Horus. Egyptians believed the body was needed in the afterlife. Look closely at them. There is a secret beneath the last jar.', subject: 'Science' },
    ],
  },
];

export const charactersInZone = (z: ZoneId) => CHARACTERS.filter((c) => c.zone === z);

/** Treasures sealed until you learn a clue from someone. */
export const LOCKS: Record<string, { flag: string; who: string; hint: string }> = {
  'hieroglyphic-tablet': { flag: 'read-cartouche', who: 'Ahmose the Scribe', hint: "The picture writing is a mystery. Maybe the scribe can teach you how to read it." },
  trilobite: { flag: 'rock-layers', who: 'Dr. Hassan', hint: 'The label is missing! Ask the paleontologist how fossils are dated.' },
  nilometer: { flag: 'nile-flood', who: 'Captain Ramses', hint: 'What is this post for? Ask the captain.' },
  pyramidion: { flag: 'ramp-science', who: 'Senenmut the Builder', hint: 'How did they get this capstone all the way to the top? Ask the builder.' },
};
