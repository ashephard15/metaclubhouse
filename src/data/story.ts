import type { ZoneId } from './artifacts';
import type { Cond } from './hints';

/**
 * The player's own voice and friends, in the spirit of the Nancy Drew games:
 *  - the player picks a girl or boy explorer and a name (saved), and talks to themselves at key moments
 *  - four phone contacts to call: hints, the science and math of the place, and sharing the adventure
 * All lines are recorded ahead of time (scripts/voice/characters.mjs) in the same voices as the characters.
 */
export type Gender = 'girl' | 'boy';
export const PLAYER_VOICE: Record<Gender, string> = { girl: 'af_sky', boy: 'am_puck' };
/** The voices are raised (pitch and tone together) so the explorers sound like kids, not adults. */
export const PLAYER_PITCH: Record<Gender, number> = { girl: 1.13, boy: 1.2 };
/** One girl explorer and one boy explorer. */
export const PLAYER_NAME: Record<Gender, string> = { girl: 'Maya', boy: 'Sam' };

/** Self-talk ("thoughts"), each shown once, with what sets it off. */
export type Thought = { id: string; text: string; on: { artifact?: string; flag?: string; event?: string } };
export const THOUGHTS: Thought[] = [
  { id: 'first', on: { event: 'first-treasure' }, text: "My first treasure! I'd better keep my eyes open for more." },
  { id: 'lantern', on: { artifact: 'oil-lantern' }, text: 'An oil lantern. This could come in handy somewhere dark...' },
  { id: 'key', on: { artifact: 'expedition-key' }, text: 'A key! I wonder what it opens...' },
  { id: 'cabinet', on: { flag: 'exp-open' }, text: 'The cabinet is open! I knew those clues fit together.' },
  { id: 'trunk-locked', on: { event: 'trunk-locked' }, text: 'Locked tight. There must be a key somewhere...' },
  { id: 'kit', on: { flag: 'dig-kit' }, text: 'Brushes, a trowel and picks. Now I can dig properly!' },
  { id: 'tape', on: { artifact: 'tape-measure' }, text: "A tape measure. Dr. Hassan's notes say to measure from the corner stake..." },
  { id: 'map', on: { flag: 'trunk-open' }, text: "A map with a red X... the Valley of the Whales! I think I know where I'm going next." },
  { id: 'letter', on: { flag: 'nour-letter' }, text: "A letter from Dr. Nour. Her radio channel is a math puzzle!" },
  { id: 'radio', on: { artifact: 'field-radio' }, text: 'A field radio! Maybe I can call the whale camp with this.' },
  { id: 'called', on: { flag: 'whale-radio' }, text: 'They heard me! Next stop: the Valley of the Whales.' },
  { id: 'dark', on: { event: 'tomb-dark' }, text: "It's so dark in here... I need some light." },
  { id: 'sealed', on: { flag: 'tomb-met' }, text: "A riddle on a sealed lid... I'll need all three parts of the pharaoh's name." },
  { id: 'opened', on: { flag: 'tomb-open' }, text: 'Ramesses! I did it... the sarcophagus is open!' },
  { id: 'zone-done', on: { event: 'zone-done' }, text: "That's everything here. Time to check the Mission Jar!" },
  // The Fossil Thief
  { id: 'case-start', on: { flag: 'case-start' }, text: 'A fossil thief! Now this is a real mystery.' },
  { id: 'case-note', on: { flag: 'ev-note' }, text: 'All capital letters, and a line through the seven. Where have I seen writing like this?' },
  { id: 'case-radio', on: { flag: 'ev-radio' }, text: "That voice... I'm sure I've heard it somewhere before." },
  { id: 'case-crate', on: { flag: 'ev-crate' }, text: "Machine parts? That's a whale bone in a plaster jacket!" },
  { id: 'case-letter', on: { flag: 'ev-letter' }, text: 'A letter from someone called V... paying for a whale skull?' },
  { id: 'case-calendar', on: { flag: 'ev-calendar' }, text: 'Meet V. at Alexandria harbor... the same place as in the letter!' },
  { id: 'case-tape', on: { flag: 'ev-tape' }, text: "That man's voice on the tape... I'm sure I've heard it before. And there's V. again!" },
  { id: 'case-solved', on: { flag: 'case-solved' }, text: "It was Dr. Hassan all along. I'd better go and talk to him." },
  { id: 'case-closed', on: { flag: 'case-closed' }, text: 'Case closed! The fossils are going back where they belong.' },
];

/** Things the player says on the phone. */
export const PLAYER_PHONE: Record<string, string> = {
  hint: 'Can you give me a hint?',
  tell: 'Guess what I did!',
  science: "What's the science here?",
  math: 'Can you help me with the math here?',
  stuck: "I'm stuck, and I don't know what to do next.",
  bye: 'Thanks! Talk to you later!',
};

/** Big moments the player can tell friends about (the latest one is told). */
export type Milestone = { id: string; done: Cond | null; tell: string; leo: string; friend: string };
export const MILESTONES: Milestone[] = [
  { id: 'start', done: null, tell: 'I just started my adventure in the Clubhouse!', leo: 'Every great explorer starts somewhere. Look carefully, and ask lots of questions!', friend: 'That is so exciting! Call me when you find your first treasure!' },
  { id: 'market', done: { artifacts: ['golden-scarab', 'papyrus-scroll', 'bastet-statue', 'hieroglyphic-tablet'] }, tell: 'I explored an ancient Egyptian market, and I learned to read hieroglyphs!', leo: 'Hieroglyphs! When I read my first cartouche, I got goosebumps. Well done!', friend: 'You can read hieroglyphs now? You have to write my name in them!' },
  { id: 'museum', done: { flag: 'exp-open' }, tell: 'I solved the mystery of the missing expedition key at the fossil museum!', leo: 'Clues, codes and fossils. You are a real detective, and Dr. Selim must be so grateful.', friend: 'You cracked a secret code? That is amazing!' },
  { id: 'camp', done: { flag: 'dig-hunt' }, tell: 'I dug up fossils at a real dig camp, and found buried treasures by measuring!', leo: 'Recording exactly where every find lies is the mark of a true archaeologist. I am proud of you.', friend: 'You got to dig in the desert? I am so jealous!' },
  { id: 'radio', done: { flag: 'whale-radio' }, tell: 'I tuned an old field radio and called a camp out in the desert!', leo: 'A field radio! On my expeditions, the radio was our lifeline to the rest of the world.', friend: 'Over and out! That is so cool!' },
  { id: 'whales', done: { flags: ['whale-measured', 'whale-photos', 'whale-layers', 'whale-timeline'] }, tell: 'I measured a whale with legs in the Valley of the Whales!', leo: 'Wadi Al-Hitan! One of the most amazing fossil places on Earth. What a find!', friend: 'A whale with legs? No way! Send me a picture!' },
  { id: 'river', done: { artifacts: ['steering-oar', 'nilometer', 'shaduf', 'papyrus-reeds', 'fishing-net'] }, tell: 'I sailed on an ancient boat down the Nile, and I saw a nilometer!', leo: 'The Nile was the heart of Egypt. Every flood brought rich mud for the farms.', friend: 'A boat ride on the Nile? Did you see any crocodiles?' },
  { id: 'pyramid', done: { artifacts: ['limestone-block', 'copper-chisel', 'cubit-rod', 'casing-stone', 'pyramidion'] }, tell: 'I helped the builders at the Great Pyramid!', leo: 'More than two million stone blocks, all moved without modern machines. Incredible, isn\'t it?', friend: 'You were at the pyramids? That is the best thing ever!' },
  { id: 'case', done: { flag: 'case-closed' }, tell: 'I caught a fossil thief! It was Dr. Hassan, and all the fossils are going back to the valley.', leo: 'A real detective! Protecting fossils protects history for everyone. I am so proud of you.', friend: 'You caught a real thief? You are like a famous detective!' },
  { id: 'tomb', done: { flag: 'tomb-open' }, tell: "I opened a pharaoh's golden sarcophagus by writing his name in hieroglyphs!", leo: 'Ramesses! You have done what archaeologists dream of. Bravo, explorer!', friend: 'That is spooky and awesome at the same time!' },
];

export type ContactId = 'leo' | 'ada' | 'rivera' | 'bella' | 'malik';
/** friend: the best friend (Bella when you play as a girl, Malik as a boy). pitch: a younger-sounding voice. */
export type Contact = { id: ContactId; name: string; role: string; icon: string; photo: string; voice: string; pitch?: number; friend?: Gender; greet: string; bye: string; can: ('hint' | 'tell' | 'science' | 'math' | 'stuck')[] };
export const CONTACTS: Contact[] = [
  { id: 'leo', name: 'Grandpa Leo', role: 'Archaeologist', icon: '👴', photo: 'contacts/leo.png', voice: 'bm_lewis',
    greet: 'Hello, my favorite explorer! It is Grandpa Leo. How is the adventure going?', bye: 'Keep your eyes open and your notebook handy. Talk soon!', can: ['hint', 'tell'] },
  { id: 'ada', name: 'Dr. Ada', role: 'Scientist', icon: '👩‍🔬', photo: 'contacts/ada.png', voice: 'af_sarah',
    greet: 'Dr. Ada here, in the lab! Ready for some science?', bye: 'Stay curious! Call me anytime.', can: ['science'] },
  { id: 'rivera', name: 'Ms. Rivera', role: 'Math Teacher', icon: '👩‍🏫', photo: 'contacts/rivera.png', voice: 'af_jessica',
    greet: 'Hi, it is Ms. Rivera! Let us find the math in your adventure.', bye: 'Great thinking today. Bye for now!', can: ['math'] },
  { id: 'bella', name: 'Bella', role: 'Best Friend', icon: '👧', photo: 'contacts/bella.png', voice: 'af_bella', friend: 'girl',
    greet: 'Hey, it is Bella! Where are you right now? Tell me everything!', bye: 'Bye! Be careful out there, okay?', can: ['tell', 'stuck'] },
  { id: 'malik', name: 'Malik', role: 'Best Friend', icon: '👦', photo: 'contacts/malik.png', voice: 'am_echo', pitch: 1.15, friend: 'boy',
    greet: 'Hey, it is Malik! Where are you right now? Tell me everything!', bye: 'Later! Be careful out there, okay?', can: ['tell', 'stuck'] },
];

/** The phone's contacts: everyone, with the best friend that goes with the explorer. */
export const contactsFor = (g: Gender | undefined) => CONTACTS.filter((c) => !c.friend || c.friend === (g ?? 'girl'));

/** The painted Contacts screen for each explorer. */
export const CONTACTS_ART: Record<Gender, string> = { girl: 'phone/contacts-girl.webp', boy: 'phone/contacts-boy.webp' };

export const FRIEND_STUCK = "Don't give up! Every explorer gets stuck sometimes. Ask the people around you for a hint, or call Grandpa Leo. He knows everything about digs!";

/** Dr. Ada: the science of each place. */
export const ZONE_SCIENCE: Record<ZoneId, string> = {
  treehouse: 'A magnifying glass is a lens. It bends light, so small things look bigger. Every explorer needs one!',
  egypt: 'Egyptians made paper from the papyrus plant. They sliced the stems into strips, laid them in two layers and pressed them dry.',
  nile: 'Fossils form when a living thing is buried quickly in mud or sand. Over millions of years, minerals slowly fill the bone and turn it to stone.',
  camp: 'Deeper rock layers are usually older, because new layers settle on top of old ones. That helps scientists work out how old a fossil is.',
  whales: 'Whales breathe air, just like you. Over millions of years, their nostrils moved to the top of the head and became the blowhole.',
  river: 'The Nile flooded every summer, when heavy rains in the far-off mountains filled the river. The flood left rich, dark mud that made the fields good for farming.',
  pyramid: 'A ramp is a simple machine. A long, gentle ramp lets you raise a heavy block with less force, but you have to push it farther.',
  tomb: 'Mummies were dried with natron salt. Germs need water to grow, so a body with the water taken out does not rot.',
};

/** Ms. Rivera: the math of each place. */
export const ZONE_MATH: Record<ZoneId, string> = {
  treehouse: 'Explorers count everything! If each of 4 shelves holds 2 treasures, that is 4 times 2, which makes 8 treasures.',
  egypt: 'Egyptians wrote numbers with pictures: a stroke for 1, a heel bone for 10 and a coil of rope for 100. So two coils, three heel bones and four strokes make 234!',
  nile: 'Fossils are millions of years old. A million is a thousand thousands. Counting one number every second, a million would take you more than 11 days!',
  camp: 'A grid helps you find things. Start at the corner stake, count east, then count north, just like reading a map: across first, then up.',
  whales: 'Basilosaurus was about 18 meters long. A car is about 4 and a half meters, so that is as long as four cars in a row!',
  river: 'The nilometer measured the flood in cubits. A cubit is the length from your elbow to your fingertips, about half a meter.',
  pyramid: 'The Great Pyramid sits on a square base about 230 meters on each side. Four sides of 230 meters add up to about 920 meters all the way around!',
  tomb: 'If 3 baskets each hold 4 loaves, you can add 4 plus 4 plus 4, or multiply: 3 times 4 is 12. Multiplying is a fast way of adding equal groups.',
};
