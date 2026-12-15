import type { ZoneId } from './artifacts';

/**
 * "Can you give me a hint?": one hint per next step, in each place. Every character in a place can be asked,
 * and so can Grandpa Leo on the phone. A hint is given for the first step that isn't done yet
 * (and whose `after` is done). Conditions use saved flags and backpack treasures.
 */
export type Cond = { flag?: string; flags?: string[]; artifact?: string; artifacts?: string[] };
export type Hint = { id: string; zone: ZoneId; done: Cond; after?: Cond; text: string };

export const HINTS_ALL: Hint[] = [
  // ---- Clubhouse ----
  { id: 'hub-lantern', zone: 'treehouse', done: { artifact: 'oil-lantern' }, text: 'Look around the Clubhouse for things that sparkle. The oil lantern will help you see in dark places later!' },
  { id: 'hub-all', zone: 'treehouse', done: { artifacts: ['magnifying-glass', 'explorer-tablet', 'explorer-compass', 'time-map', 'hub-ammonite', 'hub-figurine', 'hub-coin', 'hub-key'] }, text: 'Some treasures in the Clubhouse are still waiting. Check the desk, the shelves and the walls for sparkles.' },
  { id: 'hub-jar', zone: 'treehouse', done: { flag: 'never' }, text: 'Open the Mission Jar to pick your next adventure, then step into the Time Portal.' },

  // ---- Egypt market ----
  { id: 'egypt-cat', zone: 'egypt', done: { artifact: 'bastet-statue' }, text: "Look at the far left of Nefer's market street. A cat statue sits on a stone pedestal." },
  { id: 'egypt-scarab', zone: 'egypt', done: { artifact: 'golden-scarab' }, text: 'Look at the top of the glowing portal archway on the right of the market street. A golden winged scarab sits there.' },
  { id: 'egypt-scroll', zone: 'egypt', done: { artifact: 'papyrus-scroll' }, text: "Turn to the scribe's corner by the river. A rolled papyrus scroll lies on the right." },
  { id: 'egypt-read', zone: 'egypt', done: { flag: 'read-cartouche' }, text: "The stone tablet in the scribe's corner is a mystery. Ask Ahmose the scribe how to read the picture writing." },
  { id: 'egypt-tablet', zone: 'egypt', done: { artifact: 'hieroglyphic-tablet' }, text: "Now that you can read hieroglyphs, click the tall stone tablet on the left of the scribe's corner." },

  // ---- Nile Fossil Exhibit (the mystery has its own three-step hints with Amira) ----
  { id: 'nile-start', zone: 'nile', done: { flag: 'exp-start' }, text: "Talk to Amira at her tablet stand. Dr. Selim's expedition key is missing, and she needs your help!" },
  { id: 'nile-key', zone: 'nile', done: { flag: 'exp-key-taken' }, after: { flag: 'exp-open' }, text: 'The cabinet is open! Take the Expedition Key before you go.' },
  { id: 'nile-fossils', zone: 'nile', done: { artifacts: ['ammonite', 'croc-skull', 'whale-tooth'] }, text: 'Some fossils in the hall still sparkle. Look in the glass case on the far left, at the big crocodile skeleton, and at the right edge of the hall.' },
  { id: 'case-tape', zone: 'nile', done: { flag: 'ev-tape' }, after: { flag: 'case-start' }, text: 'Amira has seemed nervous lately. Ask her if she has noticed anything strange.' },
  { id: 'nile-trilobite', zone: 'nile', done: { artifact: 'trilobite' }, text: "The trilobite's label is missing. Dr. Hassan at the Desert Dig Camp knows how scientists work out a fossil's age. Ask him!" },

  // ---- Desert Dig Camp ----
  { id: 'camp-kit', zone: 'camp', done: { flag: 'dig-kit' }, text: 'Go into the finds tent. The dig tool kit is on the rug. Never dig with bare hands!' },
  { id: 'camp-hunt', zone: 'camp', done: { flag: 'dig-hunt-started' }, text: 'Ask Dr. Hassan how you can help at the dig site.' },
  { id: 'camp-finds', zone: 'camp', done: { flags: ['found-ammonite', 'found-fern', 'found-coral', 'found-ushabti', 'found-ankh', 'found-eye'] }, text: 'Search the dig site outside. Little bits of fossils and old objects poke out of the sand. Click each one and dig it out carefully.' },
  { id: 'camp-tape', zone: 'camp', done: { artifact: 'tape-measure' }, text: 'Some finds are buried deeper. Take the tape measure from the collection table in the finds tent.' },
  { id: 'camp-buried', zone: 'camp', done: { flag: 'dig-buried' }, text: "Read Dr. Hassan's notes in the finds tent. Then use the tape measure on the dig pit: measure east and north from the corner stake." },
  { id: 'camp-tell', zone: 'camp', done: { flag: 'dig-hunt' }, text: 'You found every find. Go and tell Dr. Hassan!' },
  { id: 'camp-chest', zone: 'camp', done: { flag: 'trunk-unlocked' }, after: { flag: 'exp-key-taken' }, text: "Take the Expedition Key out of your backpack and hold it. Then click the padlocked chest by Dr. Hassan's worktable." },
  { id: 'camp-radio', zone: 'camp', done: { flag: 'whale-radio' }, after: { flag: 'trunk-unlocked' }, text: "Read Dr. Nour's letter in the chest for her radio channel. Then switch on the field radio, turn up the volume, tune the big knob and press the mic button." },

  // ---- Valley of the Whales ----
  { id: 'whales-measure', zone: 'whales', done: { flag: 'whale-measured' }, text: 'In the excavation trench, click the skeleton. On the dig plan, stretch the tape over the skull, a back leg, then the whole whale.' },
  { id: 'whales-photos', zone: 'whales', done: { flag: 'whale-photos' }, text: 'At the fossil cliff, click each kind of fossil to take its photo. There are six kinds.' },
  { id: 'whales-cliff', zone: 'whales', done: { flag: 'whale-layers' }, text: 'At the fossil cliff, click the ladder to read the rock layers. The fossils inside each layer are your clues.' },
  { id: 'whales-timeline', zone: 'whales', done: { flag: 'whale-timeline' }, text: 'In the valley, click the big whale skeleton. Put the whales in order: bigger back legs mean they lived longer ago.' },

  // ---- The Fossil Thief (evidence in the valley, at the camp and on the radio) ----
  { id: 'case-ask', zone: 'whales', done: { flag: 'case-start' }, after: { flag: 'whale-radio' }, text: 'Dr. Nour looks worried. Ask her if something is wrong.' },
  { id: 'case-note', zone: 'whales', done: { flag: 'ev-note' }, after: { flag: 'case-start' }, text: 'Look near the ropes around the whale skeleton in the valley. Someone has been digging there at night.' },
  { id: 'case-camp', zone: 'whales', done: { flags: ['ev-crate', 'ev-letter', 'ev-calendar', 'ev-radio'] }, after: { flag: 'case-start' }, text: 'Some evidence is far from here. Search the Desert Dig Camp and its finds tent carefully, and listen on the field radio at 14 megahertz.' },
  { id: 'case-museum', zone: 'whales', done: { flag: 'ev-tape' }, after: { flag: 'case-start' }, text: 'Someone at the Nile Fossil Exhibit may know more than she has said. Go and talk to Amira.' },
  { id: 'case-board', zone: 'whales', done: { flag: 'case-solved' }, after: { flag: 'case-start' }, text: 'Ask Dr. Nour to show you the case board. Read every clue, and work out who it all points to.' },
  { id: 'case-confront', zone: 'whales', done: { flag: 'case-closed' }, after: { flag: 'case-solved' }, text: 'You know who the thief is. Go to the Desert Dig Camp and talk to him.' },
  { id: 'case-crate', zone: 'camp', done: { flag: 'ev-crate' }, after: { flag: 'case-start' }, text: "Something about the supply crates outside the tent doesn't look right. Take a closer look." },
  { id: 'case-calendar', zone: 'camp', done: { flag: 'ev-calendar' }, after: { flag: 'case-start' }, text: 'A calendar hangs on the wall of the finds tent. Has someone been having secret meetings?' },
  { id: 'case-letter', zone: 'camp', done: { flag: 'ev-letter' }, after: { flag: 'case-start' }, text: 'Open the journal on the worktable in the finds tent. Something might be tucked inside.' },
  { id: 'case-radio', zone: 'camp', done: { flag: 'ev-radio' }, after: { flag: 'case-start' }, text: 'Dr. Nour warned about strange voices on 14 megahertz. Tune the field radio there, and just listen.' },
  { id: 'case-confront-camp', zone: 'camp', done: { flag: 'case-closed' }, after: { flag: 'case-solved' }, text: 'You know who the thief is. He is right here at the dig camp. Talk to him.' },

  // ---- Nile river boat ----
  { id: 'river-net', zone: 'river', done: { artifact: 'fishing-net' }, text: "On the boat's deck, look at the bottom left. A fishing net lies by the rail." },
  { id: 'river-ask', zone: 'river', done: { flag: 'nile-flood' }, text: 'The tall stone post on the riverbank is a mystery. Ask Captain Ramses what it is for.' },
  { id: 'river-nilometer', zone: 'river', done: { artifact: 'nilometer' }, text: 'Turn to the riverbank and click the tall stone post with carved marks.' },
  { id: 'river-shaduf', zone: 'river', done: { artifact: 'shaduf' }, text: 'On the riverbank, look for the wooden pole with a bucket. Farmers used it to lift water into their fields.' },
  { id: 'river-oar', zone: 'river', done: { artifact: 'steering-oar' }, text: "From the riverbank view, look at the left side of the boat for the long steering oar." },
  { id: 'river-reeds', zone: 'river', done: { artifact: 'papyrus-reeds' }, text: 'Look down at the water near the riverbank. Tall papyrus reeds grow there.' },

  // ---- Great Pyramid ----
  { id: 'pyramid-block', zone: 'pyramid', done: { artifact: 'limestone-block' }, text: 'At the bottom left of the worksite, a huge limestone block rests on a wooden sledge.' },
  { id: 'pyramid-tools', zone: 'pyramid', done: { artifacts: ['copper-chisel', 'cubit-rod'] }, text: "On the stone platform in front of the pyramid, look for the builders' copper chisel and their wooden measuring rod." },
  { id: 'pyramid-ask', zone: 'pyramid', done: { flag: 'ramp-science' }, text: 'The golden capstone is sealed. Ask Senenmut how the builders got it all the way to the top.' },
  { id: 'pyramid-cap', zone: 'pyramid', done: { artifact: 'pyramidion' }, text: 'Now click the golden capstone on the stone platform.' },
  { id: 'pyramid-casing', zone: 'pyramid', done: { artifact: 'casing-stone' }, text: 'Look up at the very top of the pyramid! The smooth white casing stones gleam in the sun.' },
  { id: 'pyramid-tomb', zone: 'pyramid', done: { flag: 'tomb-met' }, text: "Turn to the tomb entrance between the two Anubis statues and step inside the Pharaoh's Tomb. Bring the oil lantern!" },

  // ---- Pharaoh's Tomb ----
  { id: 'tomb-light', zone: 'tomb', done: { artifact: 'oil-lantern' }, text: 'It is too dark to see. Find the oil lantern in the Clubhouse and hold it up.' },
  { id: 'tomb-meet', zone: 'tomb', done: { flag: 'tomb-met' }, text: 'Talk to Meritamun beside the golden sarcophagus. She knows the riddle of the sealed lid.' },
  { id: 'tomb-wall', zone: 'tomb', done: { flag: 'tomb-sym-ra' }, text: 'Look at the wall of the gods on the left. Which way do the painted figures face? That tells you how to read.' },
  { id: 'tomb-jars', zone: 'tomb', done: { flag: 'tomb-sym-mes' }, text: 'Look closely at the four canopic jars below the wall of the gods.' },
  { id: 'tomb-table', zone: 'tomb', done: { flag: 'tomb-sym-su' }, text: 'Turn around to the offering chest behind you, and count the loaves of bread carefully.' },
  { id: 'tomb-name', zone: 'tomb', done: { flag: 'tomb-open' }, text: "You have all three name signs. Write them in the sarcophagus cartouche. A god's name always comes first!" },
];

/** When everything in a place is done. */
export const HINT_DONE = "You've done everything here! Open the Mission Jar to pick your next adventure.";
