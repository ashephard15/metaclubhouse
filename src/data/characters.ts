import type { ZoneId } from './artifacts';
import { CASE_LINES, DENIALS } from './case';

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
  /** Hidden once this flag is known. */
  hideWhen?: string;
  /** Task: answer choices shown after `say`. */
  options?: AnswerOption[];
  /** Reward for asking (or for the correct answer). */
  reward?: { energyBars?: number; deben?: number };
  /** Opens a hands-on activity instead of answer buttons; `done` is what they say when you finish it. */
  game?: 'fish' | 'scale' | 'hunt' | 'labels' | 'hint' | 'measure' | 'photos' | 'cliff' | 'timeline' | 'caseboard' | 'confess' | 'tape';
  done?: string;
  /** For a search: what they say while you are still looking. */
  progress?: string;
  /** Opens this person's shop (see data/shop.ts) after they answer. */
  shop?: string;
  /** STEM tag shown in the tablet's clue list. */
  subject?: 'Math' | 'Science' | 'History';
  /** Picture of the calculation, drawn on a chalkboard when the character explains the right answer. */
  visual?: MathVisual;
  /** What the guide's kiosk tablet shows while she answers: a picture from public/assets/ and a short caption. */
  screen?: { img?: string; caption?: string };
}
/** Chalkboard pictures for math answers. `caption` sits under the title; `equation` appears once the picture is built. */
export type MathVisual = { caption: string; equation: string } & (
  | { kind: 'split'; total: number; part: number; unit: string; icon: string; totalLabel: string; partLabel: string; result?: string }
  | { kind: 'grid'; rows: number; cols: number; icon: string; rowLabel: string; unit: string }
  | { kind: 'tally'; tens: number; ones: number; unit: string }
  | { kind: 'groups'; groups: number; each: number; groupIcon: string; itemIcon: string; unit: string; groupLabel: string }
  | { kind: 'layers'; count: number; unit: string; per: string; icon: string; total: string }
  | { kind: 'steps'; steps: number; each: number; unit: string; stepLabel: string }
  | { kind: 'square'; side: number; unit: string; icon: string }
);
export interface Character {
  id: string;
  /** Extra recorded lines, by key (played with speakAs). */
  lines?: Record<string, string>;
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
  /** What they say when you give them a gift. */
  giftThanks?: string;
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
  'trilobite-shelves': { text: '4 shelves × 5 trilobites = 20 trilobites. Rows of equal groups can be multiplied.', subject: 'Math', from: 'Amira the Tour Guide' },
  'date-orders': { text: 'A balance scale is level when both sides weigh the same. Egyptian merchants weighed goods against stone and copper weights.', subject: 'Math', from: 'Nefer the Merchant' },
  'egypt-numbers': { text: 'Egyptian numerals: an arch means 10 and a stroke means 1. Two arches and three strokes = 23.', subject: 'Math', from: 'Ahmose the Scribe' },
  'dig-grid': { text: 'A dig grid of 3 rows × 4 squares = 12 squares. Grids help scientists record exactly where each fossil was found.', subject: 'Math', from: 'Dr. Hassan' },
  'sail-math': { text: '15 km ÷ 5 km each hour = 3 hours of sailing.', subject: 'Math', from: 'Captain Ramses' },
  'sledge-math': { text: '8 blocks ÷ 2 blocks per sledge = 4 trips.', subject: 'Math', from: 'Senenmut the Builder' },
  'fire-air': { text: 'A flame needs oxygen from the air. Without air, a lamp goes out.', subject: 'Science', from: 'Meritamun the Priestess' },
};

export const CHARACTERS: Character[] = [
  {
    id: 'amira', image: 'amira.png', talkImage: 'amira-talk.png', voice: 'af_heart', voiceSpeed: 1.0, name: 'Amira', role: 'Museum Tour Guide', zone: 'nile', polar: [-32, 2.4], emoji: '👩🏻', robe: '#2f2f3a', voicePitch: 1.1,
    greeting: 'Hi there, and welcome to the Nile Fossil Exhibit! I am Amira, your tour guide. Every bone and shell in this room has a story millions of years old. What would you like to know?',
    // the first time you meet her, she asks for help (see data/expedition.ts)
    lines: {
      mission: 'Explorer! Thank goodness you are here. We are getting ready for an important expedition along the Nile, but Dr. Selim, our curator, locked his research cabinet and lost the combination! The expedition key is inside. He hid the clues around this exhibit. Examine the fossils, study the rock layers and find his notes. Think you have what it takes to become a Junior Paleontologist?',
      'mission-done': 'You opened the curator\'s cabinet! You are officially a Junior Paleontologist. Take the Expedition Key to the dig camp: it opens Dr. Selim\'s locked expedition trunk in the finds tent there.',
    },
    topics: [
      { ask: 'What do I need to do?', say: 'Find the four numbers for the curator\'s cabinet. The symbol on each dial tells you which clue it uses: a trilobite for the fossil labels, layers for the rock wall, an ammonite for his note, and a whale for his journal. The cabinet is by the crocodile.', requires: 'exp-start', hideWhen: 'exp-open', subject: 'Science' },
      { ask: 'Can I help with the fossil labels?', say: 'Yes please! Someone knocked over the curator\'s specimen drawer and the labels came off. Look closely at the fossils in the display cases, then put each label back under its specimen.', requires: 'exp-start', game: 'labels', sets: 'exp-labels', subject: 'Science', screen: { img: 'cutouts/trilobite.png', caption: 'Match each label to its fossil' }, done: 'Every label matches! Inside the drawer it says: dial 1 is the number of lobes on a trilobite. That is 3!' },
      { ask: 'Can I have a hint?', say: 'Of course.', requires: 'exp-start', hideWhen: 'exp-open', game: 'hint' },
      { ask: 'What is a fossil?', say: 'A fossil is the remains or trace of a living thing from long ago, preserved in rock. Bones, shells, teeth, footprints, even leaf prints can become fossils!', subject: 'Science', screen: { img: 'cutouts/camp-fossil-fish.png', caption: 'Bones and shells turned to rock' } },
      { ask: 'How does a bone turn into stone?', say: 'When an animal dies, mud or sand can cover it quickly. Over thousands of years, water seeps through and minerals slowly fill the tiny spaces in the bone. The minerals harden, and the bone becomes rock in the same shape. Scientists call this mineralization.', subject: 'Science', screen: { img: 'cutouts/croc-skull.png', caption: 'Minerals turn bone to stone' } },
      { ask: 'Why are the ammonite shells spirals?', say: 'An ammonite grew its shell by adding new chambers, each one a little bigger than the last. That makes a spiral that keeps the same shape as it grows. Mathematicians call it a logarithmic spiral, and you can find it in snail shells and even hurricanes!', subject: 'Math', screen: { img: 'cutouts/ammonite.png', caption: 'Each new chamber is a bit bigger' } },
      {
        ask: 'Can I try a fossil challenge?', say: 'Sure! The crocodile ancestor called Sarcosuchus grew to about 12 meters long. A big Nile crocodile today is about 4 meters long. How many times longer was Sarcosuchus?',
        subject: 'Math', sets: 'croc-math', screen: { img: 'cutouts/croc-skull.png', caption: 'Sarcosuchus 12 m  ·  Nile crocodile 4 m' }, reward: { energyBars: 1, deben: 2 },
        visual: { kind: 'split', total: 12, part: 4, unit: 'm', icon: 'croc', totalLabel: 'Sarcosuchus', partLabel: 'Nile crocodiles', caption: 'How many 4-meter crocodiles fit along a 12-meter Sarcosuchus?', equation: '12 ÷ 4 = 3' },
        options: [
          { text: '3 times longer', correct: true, say: 'That is right! 12 divided by 4 is 3. Sarcosuchus was as long as three crocodiles in a row. Here is an Energy Bar and 2 deben for you, explorer!' },
          { text: '8 times longer', say: 'Close thinking, but 12 minus 4 is 8. We want how many 4-meter crocodiles fit into 12 meters. Try dividing!' },
          { text: '16 times longer', say: 'That would be one giant crocodile! Try 12 divided by 4.' },
        ],
      },
      {
        ask: 'Can I help set up a display?', say: 'Yes please! A school group is coming. The new trilobite case has 4 shelves, and I want 5 trilobites on each shelf. How many trilobites do I need?',
        subject: 'Math', sets: 'trilobite-shelves', screen: { img: 'cutouts/trilobite.png', caption: '4 shelves, 5 trilobites on each' }, reward: { deben: 3 },
        visual: { kind: 'grid', rows: 4, cols: 5, icon: 'trilobite', rowLabel: 'Shelf', unit: 'trilobites', caption: '4 shelves with 5 trilobites on each shelf.', equation: '4 × 5 = 20 trilobites' },
        options: [
          { text: '9 trilobites', say: 'That is 4 plus 5. But every one of the 4 shelves needs 5. Try again!' },
          { text: '20 trilobites', correct: true, say: 'Perfect! 4 rows of 5 makes 20. The students will love it. Here are 3 deben for your help!' },
          { text: '45 trilobites', say: 'That is a lot of trilobites! Count 5 on each of the 4 shelves.' },
        ],
      },
      // The Fossil Thief: she has been keeping a secret recording
      { ask: 'Have you noticed anything strange lately?', say: CASE_LINES.amiraTape, requires: 'case-start', hideWhen: 'ev-tape', game: 'tape' },
    ],
    giftThanks: 'For me? A faience necklace! The blue beads are the color of the Nile. Thank you, that is so kind!',
  },
  {
    id: 'nefer', voice: 'af_kore', voiceSpeed: 1.0, image: 'nefer.png', talkImage: 'nefer-talk.png', name: 'Nefer', role: 'Merchant', zone: 'egypt', polar: [-38, 3.0], emoji: '👩🏽', robe: '#2f8f83', voicePitch: 1.25,
    greeting: 'Welcome to my stall, young traveler! Sweet dates, honey, linen, beads... and stories, if you ask nicely.',
    topics: [
      { ask: 'What do you sell here?', say: 'Sweet dates from the palm trees, honey, linen from flax, and beads of blue faience. People pay me in copper weights called deben, not coins!', subject: 'History' },
      { ask: 'May I buy something?', say: 'Of course! Bread, dates and honey for a hungry explorer, and pretty beads for a friend. Help people around Egypt to earn deben, then spend them here!', shop: 'nefer' },
      {
        ask: 'Can I fill an order for you?', say: 'You are a good helper! Customers order dates by weight. Put the right weight on one side of my balance scale, then add dates to the basket until both sides are level.',
        subject: 'Math', game: 'scale', sets: 'date-orders', reward: { deben: 3 },
        done: 'Wonderful! Both orders are packed and weighed just right. A balanced scale means the weights are equal. Here are 3 deben for your hard work!',
      },
      { ask: 'Have you seen any treasures?', say: 'The temple cat statue of Bastet stands near the market. Egyptians loved cats. They kept mice away from the grain!' },
      {
        ask: 'Can I help you with anything?', say: 'Oh yes! A customer wants 3 baskets of dates. Each basket costs 2 deben. How many deben should I ask for?',
        subject: 'Math', sets: 'honey-math', reward: { energyBars: 1, deben: 2 },
        visual: { kind: 'groups', groups: 3, each: 2, groupIcon: 'basket', itemIcon: 'coin', unit: 'deben', groupLabel: 'baskets', caption: '3 baskets of dates, and each basket costs 2 deben.', equation: '2 + 2 + 2 = 3 × 2 = 6 deben' },
        options: [
          { text: '5 deben', say: 'Hmm, that is 3 + 2. But it is 3 baskets at 2 deben EACH. Try again!' },
          { text: '6 deben', correct: true, say: 'Exactly! 3 × 2 = 6. You are quick! Here, take an Energy Bar and 2 deben for your help.' },
          { text: '32 deben', say: 'Ha! That would make me rich! Count 2 deben for each of the 3 baskets.' },
        ],
      },
      { ask: 'Who else should I talk to?', say: 'Ahmose the scribe, over by the river side. He can read the old picture writing. You will need him for the stone tablet!' },
    ],
    giftThanks: 'Ha! You are giving my own necklace back to me? Then I will wear it with pride, my friend. Thank you!',
  },
  {
    id: 'ahmose', voice: 'am_liam', voiceSpeed: 1.0, image: 'ahmose.png', talkImage: 'ahmose-talk.png', name: 'Ahmose', role: 'Scribe', zone: 'egypt', polar: [40, 3.0], emoji: '👨🏽‍🦱', robe: '#c9a227', voicePitch: 0.9,
    greeting: 'Greetings. I am Ahmose, a scribe. I spent twelve years learning to write!',
    topics: [
      { ask: 'What does a scribe do?', say: 'We write letters, count the harvest and record laws on papyrus. Very few people could read, so scribes were important.', subject: 'History' },
      { ask: 'How do I read hieroglyphs?', say: 'Look at which way the animals and people face. You read toward their faces! And an oval called a cartouche goes around a royal name. Now that tablet will make sense to you.', sets: 'read-cartouche', subject: 'History' },
      { ask: 'What is papyrus made from?', say: 'From a reed that grows by the Nile. We slice the stem into strips, lay them crisscross and press them flat. The plant\'s own sap glues them together!', subject: 'Science' },
      {
        ask: 'Can I help you count?', say: 'Please do! We write numbers with pictures. A sign shaped like an arch means 10, and a single stroke means 1. On my grain list I wrote two arches and three strokes. How many sacks of grain is that?',
        subject: 'Math', sets: 'egypt-numbers', reward: { deben: 3 },
        visual: { kind: 'tally', tens: 2, ones: 3, unit: 'sacks', caption: 'Each arch means 10. Each stroke means 1. Add them up.', equation: '10 + 10 + 1 + 1 + 1 = 23 sacks' },
        options: [
          { text: '5 sacks', say: 'You counted the signs, but each arch is worth 10, not 1. Try again!' },
          { text: '23 sacks', correct: true, say: 'Correct! Two tens and three ones make 23. You could be a scribe! Here are 3 deben.' },
          { text: '32 sacks', say: 'Careful! Two arches make 20, and three strokes make 3.' },
        ],
      },
    ],
    giftThanks: 'A necklace for me? I will write about your kindness on my best papyrus. Thank you, friend!',
  },
  {
    id: 'hassan', voice: 'bm_george', voiceSpeed: 0.95, image: 'hassan.png', talkImage: 'hassan-talk.png', name: 'Dr. Hassan', role: 'Paleontologist', zone: 'camp', polar: [34, 2.4], emoji: '👨🏽‍🔬', robe: '#8a6a3e', voicePitch: 0.95,
    greeting: 'Ah, a fellow fossil hunter! Mind the brushes. Some of these bones are millions of years old.',
    lines: { intercept: CASE_LINES.intercept, confess: CASE_LINES.confess, ...Object.fromEntries(Object.entries(DENIALS).map(([k, v]) => [`deny-${k}`, v])) },
    topics: [
      { ask: 'How do you know how old a fossil is?', say: 'Rock forms in layers, like a stack of pancakes. New layers land on top, so the deepest layers are the oldest. That helps us date the fossils inside.', sets: 'rock-layers', subject: 'Science' },
      {
        ask: 'Can I try a fossil puzzle?', say: 'Here is one: this layer builds up 1 meter every million years. A fossil is 3 meters down. About how old is it?',
        requires: 'rock-layers', subject: 'Math', sets: 'fossil-age', reward: { energyBars: 1, deben: 2 },
        visual: { kind: 'layers', count: 3, unit: 'm', per: '1 million years', icon: 'bone', total: 'Fossil 3 m down = 3 million years old', caption: 'Each meter of rock took 1 million years to form. Count down to the fossil.', equation: '3 × 1 million = 3 million years' },
        options: [
          { text: '1 million years', say: 'That is just the top meter. Keep counting down: 1 meter for each million years.' },
          { text: '3 million years', correct: true, say: 'Correct! 3 meters × 1 million years per meter = 3 million years. Have an Energy Bar and 2 deben, Doctor!' },
          { text: '300 years', say: 'Much older than that! Each meter is a whole million years.' },
        ],
      },
      { ask: 'Why are sea fossils here in the desert?', say: 'Millions of years ago this land was under a warm sea. When the sea dried up, the shells and bones were left in the rock.', subject: 'Science' },
      {
        ask: 'Can I help with the dig?', say: 'Splendid! We mark the dig into squares with string, so we always know where each fossil was found. Our grid has 3 rows of 4 squares, and each square takes one day to dig. How many days will the whole grid take?',
        subject: 'Math', sets: 'dig-grid', reward: { deben: 3 },
        visual: { kind: 'grid', rows: 3, cols: 4, icon: 'bone', rowLabel: 'Row', unit: 'days', caption: '3 rows of 4 squares. Each square takes 1 day.', equation: '3 × 4 = 12 days' },
        options: [
          { text: '7 days', say: 'That is 3 plus 4. Count every square in all 3 rows.' },
          { text: '12 days', correct: true, say: 'Exactly right! 3 rows of 4 squares is 12 squares, so 12 days of careful digging. Here are 3 deben, my friend.' },
          { text: '34 days', say: 'We would be here a long time! Count the squares: 3 rows with 4 in each.' },
        ],
      },
      {
        ask: 'Can I help you search the dig?', subject: 'Science', game: 'hunt', sets: 'dig-hunt', reward: { deben: 4, energyBars: 1 },
        say: 'I need sharp eyes! Six finds are peeking out of the sand around the dig: an ammonite, a fern fossil, a piece of fossil coral, a little clay ushabti, an ankh amulet and an Eye of Horus amulet. But first, go into the finds tent and take the dig tool kit from the floor. Never dig with bare hands! The list is in my field journal on the table.',
        progress: 'Keep searching! Look closely at the sand, the pit and the rocks. My field journal in the tent shows which finds you still need.',
        done: 'All six finds! Fossils from an ancient sea and treasures from ancient Egypt, side by side. You are a real field scientist. Here are 4 deben and an Energy Bar!',
      },
      // the expedition key from the Nile Fossil Exhibit opens Dr. Selim's trunk in the tent
      { ask: 'What is in the locked metal trunk?', say: 'That is Dr. Selim\'s expedition trunk, the metal chest by my worktable. The supplies for our next expedition are inside, but he locked it and took the only key back to his museum. If you visit the Nile Fossil Exhibit, maybe you can help him find it!', hideWhen: 'exp-key-taken' },
      { ask: 'I have Dr. Selim\'s expedition key!', say: 'Splendid! That trunk has been locked all season. Go on, open it! It is the metal chest by my worktable in the finds tent. Hold the key up to the padlock.', requires: 'exp-key-taken', hideWhen: 'trunk-open' },
      { ask: 'Where is the Valley of the Whales?', say: 'Wadi Al-Hitan, out in the Western Desert, west of the Fayoum oasis. About 40 million years ago it was a shallow sea, and early whales swam there. Their skeletons still lie in the sand, and some even have little back legs! Dr. Nour\'s team is camped there now. Open Dr. Selim\'s trunk and call them on his field radio!', requires: 'trunk-open', subject: 'Science' },
      // The Fossil Thief (he is the culprit)
      { ask: 'I know you are the fossil thief, Dr. Hassan.', say: CASE_LINES.challenge, requires: 'case-solved', hideWhen: 'case-closed', game: 'confess' },
      { ask: 'What happens now?', say: CASE_LINES.after, requires: 'case-closed' },
    ],
    giftThanks: 'A faience necklace! Faience was one of the first glazed materials ever made. What a thoughtful gift. Thank you!',
  },
  {
    id: 'ramses', voice: 'am_onyx', voiceSpeed: 0.95, image: 'ramses.png', talkImage: 'ramses-talk.png', name: 'Captain Ramses', role: 'Boat Captain', zone: 'river', at: [0.9, 1.7], emoji: '🧔🏽', robe: '#3c6fb0', voicePitch: 0.8,
    greeting: 'Ahoy! Welcome aboard. The river carries us north, and the wind carries us south!',
    topics: [
      { ask: 'How does the boat move both ways?', say: 'The Nile flows north, so we drift north with the current. The wind usually blows from the north, so we raise the sail to go south. Nature does the work!', subject: 'Science' },
      { ask: 'What is that measuring post?', say: 'A nilometer! Every summer the Nile floods. We measure how high the water climbs in cubits. Too low and crops fail; too high and villages flood.', sets: 'nile-flood', subject: 'Science' },
      {
        ask: 'Can I help measure the flood?', say: 'This week the river rose 2 cubits. If it rises 2 cubits every week for 4 weeks, how high will it be?',
        requires: 'nile-flood', subject: 'Math', sets: 'flood-math', reward: { energyBars: 1, deben: 2 },
        visual: { kind: 'steps', steps: 4, each: 2, unit: 'cubits', stepLabel: 'Week', caption: 'The river rises 2 cubits every week. Watch the water climb for 4 weeks.', equation: '2 × 4 = 8 cubits' },
        options: [
          { text: '6 cubits', say: 'Close, but count all 4 weeks: 2, 4, 6...' },
          { text: '8 cubits', correct: true, say: 'Aye! 2 × 4 = 8 cubits. A fine flood and a fine harvest. Take this Energy Bar and 2 deben, sailor.' },
          { text: '24 cubits', say: 'That would flood the whole valley! Add 2 cubits for each of the 4 weeks.' },
        ],
      },
      {
        ask: 'Can I help sail to Thebes?', say: 'Grab a rope, sailor! The city of Thebes is 15 kilometers up the river. With this wind we sail 5 kilometers every hour. How many hours until we arrive?',
        subject: 'Math', sets: 'sail-math', reward: { deben: 3 },
        visual: { kind: 'split', total: 15, part: 5, unit: 'km', icon: 'boat', totalLabel: 'Trip to Thebes', partLabel: 'hours', result: '3 hours of sailing', caption: 'Each hour the boat sails 5 kilometers. How many hours for 15 kilometers?', equation: '15 ÷ 5 = 3 hours' },
        options: [
          { text: '3 hours', correct: true, say: 'Aye, 15 divided by 5 is 3! We will be in Thebes by lunch. Here are 3 deben for your work on deck.' },
          { text: '10 hours', say: 'That is 15 minus 5. Think: how many 5 kilometer hops make 15?' },
          { text: '20 hours', say: 'We would miss lunch and dinner! Divide 15 kilometers by 5 kilometers each hour.' },
        ],
      },
      { ask: 'Do you have anything to eat?', say: 'Hungry, are you? I grill fish caught fresh from the Nile, and I have sweet figs from the riverbank. Pay me in deben!', shop: 'ramses' },
      {
        ask: 'Can I help you catch fish?', subject: 'Math', game: 'fish', sets: 'nile-fishing',
        say: 'Grab a line, explorer! I pay 1 deben for a tilapia, 2 deben for a catfish and 5 deben for a big Nile perch. Fill my basket with 10 deben of fish, and I will pay you for every one.',
        done: 'A fine basket! Spend your deben at the market: a faience necklace costs 6 deben, a perfect gift for your best friend. Come back and fish any time!',
      },
    ],
    giftThanks: 'A necklace for an old sailor? Ha! I will wear it for good luck on the river. Thank you, friend!',
  },
  {
    id: 'senenmut', voice: 'am_fenrir', voiceSpeed: 1.0, image: 'senenmut.png', talkImage: 'senenmut-talk.png', name: 'Senenmut', role: 'Builder', zone: 'pyramid', polar: [36, 2.6], emoji: '👷🏽‍♂️', robe: '#b0703c', voicePitch: 0.85,
    greeting: 'Careful, the stones are heavy! I help plan the great pyramids. Measuring is everything.',
    topics: [
      { ask: 'How did you move such heavy blocks?', say: 'We dragged them on sledges up long ramps. A ramp is a simple machine: the longer and gentler the slope, the less force you need. We also wet the sand so the sledges slide!', sets: 'ramp-science', subject: 'Science' },
      {
        ask: 'Can you teach me some pyramid math?', say: 'The base of the Great Pyramid is a square. Each side is about 230 meters. How far is it to walk all the way around?',
        subject: 'Math', sets: 'pyramid-base', reward: { energyBars: 1, deben: 2 },
        visual: { kind: 'square', side: 230, unit: 'm', icon: 'pyramid', caption: 'The base is a square, so all 4 sides are 230 meters. Walk around it once.', equation: '4 × 230 = 920 meters' },
        options: [
          { text: '460 meters', say: 'That is only 2 sides. A square has 4 equal sides!' },
          { text: '920 meters', correct: true, say: 'Perfect! 4 × 230 = 920 meters. That distance around is called the perimeter. An Energy Bar and 2 deben for my new apprentice!' },
          { text: '230 meters', say: 'That is just one side. Walk all 4 sides of the square.' },
        ],
      },
      { ask: 'What is a cubit?', say: 'Our measure: the length from your elbow to the tip of your middle finger, about half a meter. The royal cubit rod keeps everyone measuring the same.', subject: 'Math' },
      {
        ask: 'Can I help move the blocks?', say: 'Strong arms are always welcome! Each sledge can carry 2 stone blocks. We need to move 8 blocks to the ramp today. How many sledge trips is that?',
        subject: 'Math', sets: 'sledge-math', reward: { deben: 3 },
        visual: { kind: 'split', total: 8, part: 2, unit: 'blocks', icon: 'block', totalLabel: 'Blocks to move', partLabel: 'trips', result: '4 sledge trips', caption: 'Each sledge carries 2 blocks. Group the 8 blocks into trips.', equation: '8 ÷ 2 = 4 trips' },
        options: [
          { text: '4 trips', correct: true, say: 'Right! 8 blocks divided by 2 on each sledge makes 4 trips. You are a true pyramid builder. Here are 3 deben!' },
          { text: '6 trips', say: 'That is 8 minus 2. Put the blocks into groups of 2 and count the groups.' },
          { text: '16 trips', say: 'That is far too many! Each trip carries 2 blocks, so divide 8 by 2.' },
        ],
      },
    ],
    giftThanks: 'A gift for a builder? The beads are as neat as a well-laid wall. Thank you, my apprentice!',
  },
  {
    id: 'meritamun', voice: 'af_aoede', voiceSpeed: 0.92, image: 'meritamun.png', talkImage: 'meritamun-talk.png', name: 'Meritamun', role: 'Priestess', zone: 'tomb', polar: [-23.5, 5.02], emoji: '👸🏽', robe: '#e8e0c8', voicePitch: 1.1,
    greeting: 'Shh... welcome, explorer. You stand in the house of eternity. I have guarded this tomb for a long time, and I need your help. The golden sarcophagus is sealed.',
    topics: [
      { ask: 'Why is the sarcophagus sealed?', say: "The priests sealed it with a riddle. The lid opens only for someone who writes the pharaoh's secret name in the cartouche, the royal oval carved on the lid. His name has three parts, and they are hidden in this room: on the wall of the gods, with the canopic jars, and at the offering chest behind you. Look for the sparkles, then bring the three signs back to the sarcophagus!", sets: 'tomb-met', subject: 'History' },
      { ask: 'Which part of the name comes first?', requires: 'tomb-met', say: "A god's name always comes first, out of respect. So the sign of Ra, the sun god, goes at the start. Then comes mes, which means born of, and last su, which means him.", sets: 'tomb-order', subject: 'History' },
      {
        ask: 'Why is it so dark in here?', say: 'No sunlight reaches this deep. Workers carried oil lamps. Tell me, explorer: why would a lamp go out if we sealed the door tight?',
        subject: 'Science', sets: 'fire-air', reward: { energyBars: 1, deben: 2 },
        options: [
          { text: 'The flame runs out of oxygen', correct: true, say: 'Yes! Fire needs oxygen from the air. Clever explorer. Take this Energy Bar and 2 deben for the dark corridors.' },
          { text: 'The walls are too cold', say: 'Cold walls do not stop a flame. Think about what fire needs to breathe.' },
          { text: 'Ghosts blow it out', say: '(She smiles.) No ghosts here. What does a flame need from the air?' },
        ],
      },
      { ask: 'What are the canopic jars for?', say: 'They held the organs of the pharaoh, each guarded by one of the four sons of Horus. Egyptians believed the body was needed in the afterlife. Look closely at them. There is a secret beneath the last jar.', subject: 'Science' },
    ],
    giftThanks: 'Blue faience, the color of new life. You have a generous heart, explorer. Thank you.',
  },
  {
    id: 'nour', voice: 'af_nova', voiceSpeed: 1.0, image: 'nour.png', talkImage: 'nour-talk.png', name: 'Dr. Nour', role: 'Paleontologist', zone: 'whales', polar: [20, 2.6], emoji: '👩🏽‍🔬', robe: '#b8a06a', voicePitch: 1.1,
    greeting: 'Welcome to Wadi Al-Hitan, the Valley of the Whales! I am Dr. Nour. Forty million years ago, all of this sand was the bottom of a warm, shallow sea.',
    lines: {
      radio: 'Wadi Al-Hitan camp here. This is Dr. Nour! We hear you loud and clear, Time Explorer. Dr. Selim said you would call. Our camp is ready, and we just uncovered a whale with tiny legs! Pick the Valley of the Whales from your mission jar and come meet me. Over and out!',
    },
    topics: [
      { ask: 'Why are there whales in the desert?', say: 'Because this desert used to be a sea! About 40 million years ago, a sea called the Tethys covered northern Egypt. Whales, sharks and sea cows lived here. When they died, sand and mud buried their bones. Later the sea dried up, and the wind is slowly uncovering them again.', subject: 'Science' },
      { ask: 'Did whales really have legs?', say: 'Yes! The ancestors of whales were land animals that walked on four legs. Over millions of years their families spent more time in the water. Their front legs became flippers and their back legs got smaller and smaller. Basilosaurus still had tiny back legs, with knees and toes, but it could not walk on them.', sets: 'whale-legs', subject: 'Science' },
      {
        ask: 'Can I help measure the whale?', say: 'Please do! The skeleton in our trench stretches across 3 grid sections, and each section is 6 meters long. How long was this Basilosaurus?',
        subject: 'Math', sets: 'whale-length', reward: { deben: 3 },
        visual: { kind: 'steps', steps: 3, each: 6, unit: 'm', stepLabel: 'Section', caption: '3 grid sections, 6 meters each', equation: '3 × 6 = 18 meters' },
        options: [
          { text: '9 meters', say: 'That is 3 plus 6. The whale covers three whole sections, and each one is 6 meters long.' },
          { text: '18 meters', correct: true, say: 'Exactly! 3 sections times 6 meters is 18 meters, about as long as four cars in a row. Here are 3 deben for our new measuring expert!' },
          { text: '36 meters', say: 'Too long! That would be 6 sections. Count again: there are 3 sections of 6 meters.' },
        ],
      },
      {
        ask: 'Did these whales meet dinosaurs?', say: 'Good question! The big dinosaurs died out about 66 million years ago. These whales lived about 40 million years ago. How many million years after the dinosaurs is that?',
        subject: 'Math', sets: 'whale-time', reward: { energyBars: 1 },
        options: [
          { text: '26 million years', correct: true, say: 'Right! 66 minus 40 is 26 million years. The dinosaurs were long gone when these whales swam here. Have an Energy Bar!' },
          { text: '106 million years', say: 'That is 66 plus 40. We want the difference between them, so subtract.' },
          { text: '40 million years', say: 'That is when the whales lived. How far after the dinosaurs is it? Take 40 away from 66.' },
        ],
      },
      { ask: 'What can I help with?', say: 'So much! Measure our whale in the trench, photograph the fossils on the cliff for our field guide, read the cliff layers from the ladder, and put the whale family in order on our timeline. Ask me about any of them, or just go and look!', subject: 'Science' },
      { ask: 'Can I measure the whale skeleton?', say: 'Here is our dig plan of the skeleton. Every square is one meter. Stretch the tape over the skull, a back leg and the whole whale, and write the numbers in the notebook.', game: 'measure', sets: 'whale-measured', subject: 'Math', reward: { deben: 3 }, done: 'Eighteen meters of whale, measured by you! Want to look at the plan again?' },
      { ask: 'Can I help with the fossil field guide?', say: 'Yes, please! We never take fossils from this valley, so we photograph them instead. Click each fossil on the cliff to take its picture, then tell me what it is. We need all six kinds.', game: 'photos', sets: 'whale-photos', subject: 'Science', reward: { deben: 3 }, done: 'Our field guide is complete, thanks to you! Here are your photos.' },
      { ask: 'How do I read the cliff layers?', say: 'Every layer was once a different place. The fossils inside tell you what it was like: corals, roots, shark teeth. Match each layer to its place, then number them from oldest to youngest.', game: 'cliff', sets: 'whale-layers', subject: 'Science', reward: { deben: 2, energyBars: 1 }, done: 'You read the cliff like a book. Muddy coast, shallow sea, deep sea, sandy floor!' },
      { ask: 'Can I make the whale timeline?', say: 'Here are five whales from long ago to today. Put each one on the timeline. A clue: the longer ago a whale lived, the bigger its back legs were!', game: 'timeline', sets: 'whale-timeline', subject: 'Science', reward: { deben: 3 }, done: 'From walking on land to swimming in the deep sea. Your timeline shows it all!' },
      { ask: 'Can I take a fossil home?', say: 'Not here. Wadi Al-Hitan is a protected World Heritage Site, so every fossil stays where it is. Scientists study them right where they lie, and visitors take photos and sketches instead. That way the next explorer can see them too!', subject: 'Science' },
      // The Fossil Thief
      { ask: 'Is something wrong here?', say: CASE_LINES.nourStart, requires: 'whale-radio', hideWhen: 'case-start', sets: 'case-start' },
      { ask: 'Can we look at the case board?', say: 'Here is everything we know so far. Read every clue carefully before you accuse anyone.', requires: 'case-start', hideWhen: 'case-closed', game: 'caseboard' },
      { ask: 'We caught the fossil thief!', say: CASE_LINES.nourDone, requires: 'case-closed' },
    ],
    giftThanks: 'For me? How kind! I will keep it in my field bag for luck. Thank you, explorer.',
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
