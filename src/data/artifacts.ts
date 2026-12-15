export type ZoneId = 'treehouse' | 'egypt' | 'nile' | 'camp' | 'river' | 'pyramid' | 'tomb' | 'whales';

export type ArtifactShape =
  | 'compass' | 'map' | 'lantern' | 'journal'
  | 'scarab' | 'ankh' | 'papyrus' | 'canopic'
  | 'ammonite' | 'crocodile' | 'trilobite' | 'tooth'
  | 'bastet' | 'stela' | 'mapTable'
  | 'oar' | 'nilometer' | 'shaduf' | 'reeds' | 'net'
  | 'block' | 'chisel' | 'cubit' | 'pyramidion' | 'chest' | 'casing';

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
}

export type ToolKind = 'lantern' | 'compass' | 'map' | 'tablet' | 'magnifier' | 'tape';

/** What each explorer tool does when you take it out of the backpack. */
export const TOOL_USE: Record<ToolKind, string> = {
  lantern: 'Hold it up to light dark places, like the corridors of the Pharaoh\'s Tomb.',
  compass: 'Its arrow points to the nearest treasure you haven\'t found yet.',
  map: 'Open it to jump straight to any mission in time.',
  tablet: 'Check your task list and look up facts about every treasure you have found.',
  magnifier: 'Point it at anything to see it up close, three times bigger!',
  tape: 'Point into the roped dig grid to measure how far east and north you are from the corner stake.',
};

export interface Artifact {
  /** Explorer tool collected in the Clubhouse and used from the backpack in other places. */
  tool?: ToolKind;
  /** Clubhouse hub: where the object sits in the hub picture (x0, y0, x1, y1 in its pixels) and its picture in props/hub/. */
  hub?: { box: [number, number, number, number]; img: string };
  id: string;
  name: string;
  zone: ZoneId;
  shape: ArtifactShape;
  /** Optional transparent PNG in public/assets/cutouts/. Falls back to a 3D model if missing. */
  cutout: string;
  position: [number, number, number];
  color: number;
  /** Optional image in public/assets/ shown beside the field note, aspect ratio preserved. */
  inspectImage?: string;
  /** 3D model to hold in your hand (models/<slug>.glb), or a model built in code. Without either, a thick shaped cut-out is used. */
  handModel?: string;
  handProc?: 'coin' | 'key';
  /** Pedestal/table height under the artifact (default 0.75). Use 0 for objects that stand on the ground. */
  standHeight?: number;
  /** 3D museum model (public/assets/models/<slug>.glb). Used instead of the cutout picture when set. */
  model?: string;
  /** Height of the 3D model in metres. */
  modelHeight?: number;
  /** Extra turn (degrees) so the model's best side faces the player. */
  modelTurn?: number;
  /** Height (m) the 3D model's base rests at, e.g. a tabletop. Defaults to the stand height. */
  modelBase?: number;
  /** Small models turn slowly on their stand so you can see all sides. */
  modelSpin?: boolean;
  /** Height in metres of the cutout picture in the world (default 0.45). */
  cutoutHeight?: number;
  /** Lies flat on the table (e.g. an unrolled map). cutoutHeight is then its width. */
  lieFlat?: boolean;
  /** Large set-piece discoveries stay still instead of spinning/bobbing. */
  static?: boolean;
  fieldNote: string;
  quiz: QuizQuestion;
  /** Earned by solving a puzzle instead of found in the scene. */
  earned?: boolean;
}

export interface Zone {
  id: ZoneId;
  name: string;
  subtitle: string;
  sky: number;
  ground: number;
  fog: number;
  /** Optional environment reference image (flat, not a panorama) in public/assets/references/. */
  reference?: string;
  /** Optional equirectangular 360° backdrop (2:1) in public/assets/panoramas/. */
  panorama?: string;
  /** 2.5D room: the panorama is shaped into this floor outline ([right, forward] metres from where it was painted). */
  room?: { outline: [number, number][]; ceiling: number };
  /** Spots you can click to move to ([right, forward] metres from the arrival point). The first is where you arrive. */
  spots?: [number, number][];
  /** Degrees to turn the panorama so its best view faces the portals (forward from spawn). */
  panoramaYaw?: number;
  /** How far (m) the painted floor reaches before the walls; small rooms need a smaller value. */
  floorReach?: number;
}

export const ZONES: Record<ZoneId, Zone> = {
  treehouse: {
    id: 'treehouse',
    name: 'Clubhouse',
    subtitle: 'Base camp for every Time Explorer',
    sky: 0x87c5e8,
    ground: 0x4f7a3a,
    fog: 0xa8d4ec,
    reference: 'references/treehouse_hub_reference.png',
    panorama: 'panoramas/treehouse_hub_360.png',
    floorReach: 5,
    panoramaYaw: -15,
  },
  egypt: {
    id: 'egypt',
    name: 'Ancient Egypt Arrival',
    subtitle: 'Along the Nile, about 1500 BCE',
    sky: 0xf2c27b,
    ground: 0xd9b26f,
    fog: 0xf5d39a,
    reference: 'references/egypt_arrival_reference.png',
    panorama: 'panoramas/egypt_marketplace_portal_360.png',
    panoramaYaw: 0,
  },
  nile: {
    id: 'nile',
    name: 'Nile Fossil Exhibit',
    subtitle: 'Ancient life along the river',
    panorama: 'panoramas/nile_fossil_marketplace_360.png',
    panoramaYaw: 0,
    sky: 0x2c3e50,
    ground: 0x6b5a45,
    fog: 0x34495e,
  },
  camp: {
    id: 'camp',
    name: 'Desert Dig Camp',
    subtitle: 'A fossil dig in the Egyptian desert today',
    sky: 0xf2b27b,
    ground: 0xd9a66f,
    fog: 0xf5c99a,
  },
  river: {
    id: 'river',
    name: 'Nile River Voyage',
    subtitle: 'Sailing the Nile, about 1500 BCE',
    sky: 0x9fd4f0,
    ground: 0x8e5a2b,
    fog: 0xcfe6f2,
    panorama: 'panoramas/nile_river_voyage_360.png',
    panoramaYaw: 0,
  },
  pyramid: {
    id: 'pyramid',
    name: 'Great Pyramid of Giza',
    subtitle: 'Built for Pharaoh Khufu, about 2560 BCE',
    sky: 0x8fc8ee,
    ground: 0xd9b26f,
    fog: 0xf2dcae,
    panorama: 'panoramas/great_pyramid_360.png',
    panoramaYaw: 0,
  },
  whales: {
    id: 'whales',
    name: 'Valley of the Whales',
    subtitle: 'Wadi Al-Hitan, Egypt: fossils 40 million years old',
    sky: 0x8fc8ee,
    ground: 0xe0b66a,
    fog: 0xf2d6a0,
  },
  tomb: {
    id: 'tomb',
    name: 'Pharaoh\'s Tomb',
    subtitle: 'Deep inside the Great Pyramid',
    sky: 0x3a2410,
    ground: 0xc9a676,
    fog: 0x3a2410,
    panorama: 'panoramas/pharaoh_tomb_360.png',
    floorReach: 8,
    panoramaYaw: 0,
    // Hall about 12 m wide: sarcophagus niche ahead, the corridor out behind you on the left
    room: {
      ceiling: 6,
      outline: [[-6, 7], [-2.3, 7], [-2.3, 9], [2.4, 9], [2.4, 7], [6, 7], [6, -6], [-0.3, -6], [-0.3, -20], [-3.2, -20], [-3.2, -6], [-6, -6]],
    },
    spots: [[0, 0], [-1.4, 2.2], [3.0, 1.2], [-3.0, 0.6]],
  },
};

/** Treasures that have no place in the scene pictures (kept for later scenes). */
// the dig camp's brushes and fossil fish stay in the finds tent (finds stay with the dig): see views.ts
const RETIRED = new Set(['ankh', 'canopic-jar', 'nile-discovery', 'nefertiti', 'eye-of-ra', 'thoth', 'dig-brush', 'fossil-fish']);

const ALL_ARTIFACTS: Artifact[] = [
  // ---------- Tree House Hub (objects sit exactly where they are in the hub picture) ----------
  {
    id: 'magnifying-glass', name: 'Magnifying Glass', zone: 'treehouse', shape: 'compass', tool: 'magnifier',
    inspectImage: 'inspection/hub-magnifier.png',
    cutout: 'hub-magnifier.png', position: [0, 0, 0], color: 0xc9a227, hub: { box: [162, 446, 288, 594], img: 'magnifier' },
    fieldNote: 'A magnifying glass is a curved (convex) lens. It bends light rays so small things look bigger, helping explorers spot tiny details.',
    quiz: { question: 'What does a magnifying glass do?', options: ['Makes things look bigger', 'Makes things hotter', 'Makes things disappear'], answerIndex: 0 },
  },
  {
    id: 'explorer-tablet', name: 'Explorer Tablet', zone: 'treehouse', shape: 'journal', tool: 'tablet',
    inspectImage: 'inspection/hub-tablet.png',
    cutout: 'hub-tablet.png', position: [0, 0, 0], color: 0x3a8fd8, hub: { box: [244, 384, 454, 510], img: 'tablet' },
    fieldNote: 'Your tablet keeps your task list and a Look Up library with facts about every treasure you find.',
    quiz: { question: 'What can you do with the tablet?', options: ['Look up facts and check tasks', 'Bake cookies', 'Fly'], answerIndex: 0 },
  },
  {
    id: 'explorer-compass', name: "Explorer's Compass", zone: 'treehouse', shape: 'compass', tool: 'compass',
    inspectImage: 'inspection/hub-compass.png',
    cutout: 'hub-compass.png', position: [0, 0, 0], color: 0xc9a227, hub: { box: [20, 586, 140, 700], img: 'compass' },
    fieldNote: 'A compass needle is a tiny magnet. It lines up with Earth\'s magnetic field and points toward magnetic north, helping explorers find their way.',
    quiz: { question: 'Why does a compass needle point north?', options: ['It is pulled by the Sun', 'It is a magnet lining up with Earth\'s magnetic field', 'Wind pushes it'], answerIndex: 1 },
  },
  {
    id: 'time-map', name: 'Time Map', zone: 'treehouse', shape: 'map', tool: 'map',
    inspectImage: 'inspection/hub-time-map.png',
    cutout: 'hub-mapfrag.png', position: [0, 0, 0], color: 0xe8d5a3, hub: { box: [713, 538, 882, 634], img: 'mapfrag' },
    fieldNote: 'Maps use a scale, a legend and a compass rose. Our Time Map adds one more thing: when each place existed in history.',
    quiz: { question: 'What part of a map explains its symbols?', options: ['The legend', 'The border', 'The title'], answerIndex: 0 },
  },
  {
    id: 'oil-lantern', name: 'Oil Lantern', zone: 'treehouse', shape: 'lantern', tool: 'lantern',
    inspectImage: 'inspection/hub-lantern.png',
    cutout: 'oil-lantern.png', position: [0, 0, 0], color: 0xff9f43, hub: { box: [436, 36, 519, 154], img: 'lantern' },
    fieldNote: 'Before electric lights, lanterns burned oil through a cloth wick. Glass sides kept the flame safe from wind.',
    quiz: { question: 'What did old lanterns burn to make light?', options: ['Batteries', 'Oil soaked into a wick', 'Ice'], answerIndex: 1 },
  },
  {
    id: 'hub-ammonite', name: 'Ammonite Fossil', zone: 'treehouse', shape: 'ammonite',
    inspectImage: 'inspection/hub-ammonite.png', handModel: 'hoplites',
    cutout: 'hub-ammonite.png', position: [0, 0, 0], color: 0xc9a26b, hub: { box: [333, 468, 492, 582], img: 'ammonite' },
    fieldNote: 'Ammonites were sea animals with spiral shells. They lived from about 400 million to 66 million years ago. Their shell grows in a spiral where each turn is bigger than the last by about the same amount, a pattern mathematicians call a logarithmic spiral.',
    quiz: { question: 'Ammonite fossils are found high on a mountain. What does that tell scientists?', options: ['The rock there was once under the sea', 'Ammonites could climb', 'It rained fossils'], answerIndex: 0 },
  },
  {
    id: 'hub-figurine', name: 'Carved Figurine', zone: 'treehouse', shape: 'canopic',
    inspectImage: 'inspection/hub-figurine.png', handModel: 'stauette-of-a-jackal',
    cutout: 'hub-idol.png', position: [0, 0, 0], color: 0x9a6b3e, hub: { box: [463, 508, 572, 637], img: 'idol' },
    fieldNote: 'Ancient people shaped little figures from soft stone or clay. Clay figures were fired in a hot kiln: the heat changes the clay into a hard, ceramic material that can last thousands of years.',
    quiz: { question: 'What makes a clay figure hard enough to last thousands of years?', options: ['Firing it in a hot kiln', 'Painting it', 'Keeping it in the fridge'], answerIndex: 0 },
  },
  {
    id: 'hub-coin', name: 'Ancient Gold Coin', zone: 'treehouse', shape: 'compass',
    inspectImage: 'inspection/hub-coin.png', handProc: 'coin',
    cutout: 'hub-coin.png', position: [0, 0, 0], color: 0xd4a640, hub: { box: [558, 543, 662, 637], img: 'coin' },
    fieldNote: 'Long ago, coins were used to trade. In ancient Rome, 1 silver denarius was worth 4 bronze sestertii. Traders had to multiply and divide to make change!',
    quiz: { question: '1 denarius = 4 sestertii. How many sestertii are 5 denarii worth?', options: ['9', '20', '45'], answerIndex: 1 },
  },
  {
    id: 'hub-key', name: 'Golden Key', zone: 'treehouse', shape: 'ankh',
    inspectImage: 'inspection/hub-key.png', handProc: 'key',
    cutout: 'hub-key.png', position: [0, 0, 0], color: 0xd4a640, hub: { box: [618, 563, 722, 657], img: 'key' },
    fieldNote: 'When you turn a key in a lock it works like a wheel and axle, a simple machine: a small push on the bow (handle) turns the shaft with more force inside the lock.',
    quiz: { question: 'Turning a key in a lock works like which simple machine?', options: ['A wheel and axle', 'A pulley', 'A ramp'], answerIndex: 0 },
  },

  // ---------- Desert Dig Camp ----------
  {
    id: 'dig-brush', name: 'Excavation Brushes', zone: 'camp', shape: 'journal',
    cutout: 'camp-brushes.png', position: [0, 0, 0], color: 0x8a5a2b,
    fieldNote: 'Paleontologists dig with small tools and soft brushes, not shovels. Brushing away sand grain by grain keeps fragile fossils from breaking.',
    quiz: { question: 'Why do fossil hunters use soft brushes instead of shovels?', options: ['So fragile fossils do not break', 'Because brushes are faster', 'To make the fossil shiny'], answerIndex: 0 },
  },
  {
    id: 'fossil-fish', name: 'Fossil Fish', zone: 'camp', shape: 'trilobite',
    cutout: 'camp-fossil-fish.png', position: [0, 0, 0], color: 0xc9a26b,
    fieldNote: 'This fish lived in a sea that covered Egypt about 40 million years ago. Fine mud buried it so gently that you can still count its bones!',
    quiz: { question: 'A fish fossil found in the desert tells scientists the land was once...', options: ['Under the sea', 'On the Moon', 'Covered in ice'], answerIndex: 0 },
  },

  // ---------- Ancient Egypt Arrival ----------
  {
    id: 'golden-scarab', name: 'Scarab Amulet', zone: 'egypt', shape: 'scarab',
    cutout: 'golden-scarab.png', position: [-3.22, 1.4, -0.9], color: 0x1abc9c, model: 'skarabi-scarab', modelHeight: 0.22, modelSpin: true, standHeight: 1.0,
    fieldNote: 'Egyptians saw the scarab beetle rolling dung balls and linked it to the god Khepri rolling the Sun across the sky. Scarab amulets stood for rebirth.',
    quiz: { question: 'What did the scarab symbolize in ancient Egypt?', options: ['War', 'Rebirth and the rising Sun', 'Rain'], answerIndex: 1 },
  },
  {
    id: 'ankh', name: 'Ankh', zone: 'egypt', shape: 'ankh',
    cutout: 'ankh.png', position: [3.22, 1.4, -0.9], color: 0xf1c40f, standHeight: 1.0, cutoutHeight: 0.7,
    fieldNote: 'The ankh is the hieroglyph for "life". Gods are often shown holding it out to pharaohs.',
    quiz: { question: 'The ankh hieroglyph means…', options: ['Life', 'Water', 'King'], answerIndex: 0 },
  },
  {
    id: 'papyrus-scroll', name: 'Papyrus Scroll', zone: 'egypt', shape: 'papyrus',
    cutout: 'papyrus-scroll.png', position: [-3.07, 1.4, 2.16], color: 0xdcc48e, standHeight: 1.0, cutoutHeight: 0.7,
    fieldNote: 'Papyrus paper was made from reeds that grew along the Nile. Strips were laid crosswise, pressed and dried into sheets.',
    quiz: { question: 'Papyrus paper was made from…', options: ['Tree bark', 'Nile river reeds', 'Animal skin'], answerIndex: 1 },
  },
  {
    id: 'canopic-jar', name: 'Canopic Jar', zone: 'egypt', shape: 'canopic',
    cutout: 'canopic-jar.png', position: [3.07, 1.4, 2.16], color: 0xbfa77a, model: 'vas-canopy', modelHeight: 0.6, standHeight: 1.0,
    fieldNote: 'During mummification, organs were stored in four canopic jars, each protected by one of the four Sons of Horus.',
    quiz: { question: 'How many canopic jars were usually used?', options: ['Two', 'Four', 'Ten'], answerIndex: 1 },
  },
  {
    id: 'bastet-statue', name: 'Bastet Cat Statue', zone: 'egypt', shape: 'bastet',
    cutout: 'bastet-statue.png', position: [-4.51, 1.5, 0.63], color: 0x1c1c22, model: 'bastet-cat', modelHeight: 0.8, standHeight: 1.0, cutoutHeight: 1.0, static: true,
    inspectImage: 'inspection/egypt_bastet_statue.png',
    fieldNote: 'Bastet was an Egyptian goddess shown as a cat or a woman with a cat\'s head. She protected homes and families. Egyptians loved cats because they kept mice and snakes away from stored grain.',
    quiz: { question: 'Why did ancient Egyptians value cats so much?', options: ['They pulled carts', 'They protected grain from mice and snakes', 'They guarded the pyramids at night'], answerIndex: 1 },
  },
  {
    id: 'hieroglyphic-tablet', name: 'Hieroglyphic Tablet', zone: 'egypt', shape: 'stela',
    cutout: 'hieroglyphic-tablet.png', position: [4.51, 1.15, 0.63], color: 0xd9b77a, standHeight: 0.5, cutoutHeight: 1.3, static: true,
    inspectImage: 'inspection/egypt_hieroglyphic_tablet.png',
    fieldNote: 'A carved stone slab like this is called a stela. Egyptians used stelae to honor gods and people and to record events. Hieroglyphs can run left, right or down. You read toward the faces of the people and animals.',
    quiz: { question: 'How do you know which way to read hieroglyphs?', options: ['Always right to left', 'Read toward the faces of people and animals', 'Start from the bottom'], answerIndex: 1 },
  },
  {
    id: 'nile-discovery', name: 'Nile Scroll Map', zone: 'egypt', shape: 'mapTable',
    cutout: 'nile-discovery.png', position: [3.3, 0.65, 1.0], color: 0xe2cc93, model: 'table-with-map', modelHeight: 0.9, modelTurn: 90, standHeight: 0, cutoutHeight: 1.3, static: true,
    inspectImage: 'inspection/egypt_nile_discovery.png',
    fieldNote: 'Every summer the Nile flooded its banks. When the water went down it left rich black mud that was perfect for farming. Egyptians called their land Kemet, the Black Land, after that soil.',
    quiz: { question: 'Why was the Nile\'s yearly flood so important?', options: ['It left rich soil for growing crops', 'It washed away the pyramids', 'It made the desert colder'], answerIndex: 0 },
  },

  // ---------- Nile Fossil Exhibit ----------
  {
    id: 'ammonite', name: 'Ammonite Fossil', zone: 'nile', shape: 'ammonite',
    cutout: 'ammonite.png', position: [-2.42, 1.35, -1.14], color: 0xc0884f, model: 'hoplites', modelHeight: 0.4, modelBase: 0.98, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'Ammonites were sea creatures with spiral shells, related to today\'s octopus and nautilus. Their fossils show that seas once covered parts of Egypt.',
    quiz: { question: 'Ammonites are related to which living animal?', options: ['Snails only', 'Octopus and nautilus', 'Crabs'], answerIndex: 1 },
  },
  {
    id: 'croc-skull', name: 'Ancient Crocodile Skull', zone: 'nile', shape: 'crocodile',
    cutout: 'croc-skull.png', position: [2.42, 1.35, -1.14], color: 0xd6cbb0, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'Crocodile ancestors have lived for over 200 million years. Ancient Egyptians honored the crocodile god Sobek along the Nile.',
    quiz: { question: 'Which Egyptian god had a crocodile head?', options: ['Sobek', 'Ra', 'Anubis'], answerIndex: 0 },
  },
  {
    id: 'trilobite', name: 'Trilobite', zone: 'nile', shape: 'trilobite',
    cutout: 'trilobite.png', position: [-2.42, 1.35, 2.89], color: 0x7f8c8d, model: 'poliella', modelHeight: 0.18, modelBase: 0.98, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'Trilobites were among the first animals with complex eyes. They crawled on ocean floors for nearly 300 million years before going extinct.',
    quiz: { question: 'Trilobites lived…', options: ['In deserts', 'On ancient ocean floors', 'In trees'], answerIndex: 1 },
  },
  {
    id: 'whale-tooth', name: 'Basilosaurus Tooth', zone: 'nile', shape: 'tooth',
    cutout: 'whale-tooth.png', position: [2.42, 1.35, 2.89], color: 0xecf0f1, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'Egypt\'s Wadi Al-Hitan ("Valley of the Whales") holds fossils of early whales like Basilosaurus that still had tiny back legs.',
    quiz: { question: 'What surprising feature did early whale Basilosaurus have?', options: ['Wings', 'Tiny back legs', 'A shell'], answerIndex: 1 },
  },

  // ---------- Desert Dig Camp: the finds tent ----------
  {
    id: 'tape-measure', name: 'Tape Measure', zone: 'camp', shape: 'compass', tool: 'tape',
    cutout: 'tape-measure.png', position: [0, 0, 0], color: 0xf2c21a,
    fieldNote: 'A 5 metre tape measure. Archaeologists measure exactly where every find lies, so they can map the whole dig later. Point it into the dig grid to read how far east and north you are from the corner stake.',
    quiz: { question: 'A find is 2.5 m east of the stake. How many centimetres is that?', options: ['25 cm', '250 cm', '2,500 cm'], answerIndex: 1 },
  },
  {
    id: 'field-radio', name: 'Field Radio', zone: 'camp', shape: 'compass', earned: true,
    cutout: 'field-radio.png', inspectImage: 'cutouts/field-radio.png', position: [0, 0, 0], color: 0x5a5f3a,
    fieldNote: 'Dr. Selim\'s field radio from his expedition chest. Radios send messages as invisible waves. Each station uses its own frequency, measured in megahertz (MHz): millions of waves every second! Use it from your backpack to call the whale camp.',
    quiz: { question: 'A radio set to 21 MHz receives waves that vibrate how many times each second?', options: ['21 times', '21 thousand times', '21 million times'], answerIndex: 2 },
  },
  {
    id: 'canteen', name: 'Canteen', zone: 'camp', shape: 'chest', earned: true,
    cutout: 'canteen.png', inspectImage: 'cutouts/canteen.png', handModel: 'canteen', position: [0, 0, 0], color: 0x6b6b3a,
    fieldNote: 'A metal water canteen in a padded cloth cover. The cloth can be wetted so evaporation keeps the water cooler. In the desert heat, an explorer needs about 4 liters of water every day!',
    quiz: { question: 'An explorer drinks 4 liters of water a day. How much for a 3-day trip to the Valley of the Whales?', options: ['7 liters', '12 liters', '43 liters'], answerIndex: 1 },
  },
  // ---------- Valley of the Whales: records earned by finishing Dr. Nour's field tasks ----------
  {
    id: 'whale-measurements', name: 'Whale Measurements', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'whale-measurements.png', inspectImage: 'cutouts/whale-measurements.png', position: [0, 0, 0], color: 0xf4ead2,
    fieldNote: 'Your notebook page from the trench: the Basilosaurus skull is 1.5 meters, its tiny back leg 0.5 meters (50 centimeters), and the whole whale 18 meters. Twelve skulls would fit along its body!',
    quiz: { question: 'The whale is 18 meters long. Half of it is the tail end. How long is that?', options: ['6 meters', '9 meters', '36 meters'], answerIndex: 1 },
  },
  {
    id: 'fossil-field-guide', name: 'Fossil Field Guide', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'fossil-field-guide.png', inspectImage: 'cutouts/fossil-field-guide.png', position: [0, 0, 0], color: 0xfbf8f0,
    fieldNote: 'Your photos of six kinds of fossil from the cliff at Wadi Al-Hitan: sand dollars, shark teeth, sea snail shells, sea urchins, coral and mangrove roots. Every fossil stayed where it was found, for scientists and future explorers.',
    quiz: { question: 'Why do visitors photograph fossils at Wadi Al-Hitan instead of taking them?', options: ['Fossils are too heavy', 'It is a protected site, so fossils stay in place', 'Photos are worth more money'], answerIndex: 1 },
  },
  {
    id: 'cliff-layers-chart', name: 'Cliff Layers Chart', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'cliff-layers-chart.png', inspectImage: 'cutouts/cliff-layers-chart.png', position: [0, 0, 0], color: 0xd9a548,
    fieldNote: 'Your chart of the cliff, oldest at the bottom: a muddy mangrove shoreline, then a warm shallow sea with coral, then a deeper sea with sharks, then a sandy sea floor with sand dollars. About a million years of history!',
    quiz: { question: 'Which fossil tells you a layer was once a muddy shoreline?', options: ['Shark teeth', 'Mangrove roots', 'Sand dollars'], answerIndex: 1 },
  },
  {
    id: 'whale-timeline-card', name: 'Whale Timeline', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'whale-timeline.png', inspectImage: 'cutouts/whale-timeline.png', position: [0, 0, 0], color: 0x6d7f8f,
    fieldNote: 'Your timeline: Pakicetus (50 million years ago) walked on land, Ambulocetus (49) swam like an otter, Rodhocetus (47) lived mostly in the sea, Basilosaurus (40) had tiny back legs, and today\'s blue whale has none at all.',
    quiz: { question: 'Which whale lived longest ago?', options: ['Basilosaurus', 'Pakicetus', 'Blue whale'], answerIndex: 1 },
  },
  {
    id: 'dig-kit', name: 'Dig Tool Kit', zone: 'camp', shape: 'chest', earned: true,
    cutout: 'dig-kit.png', position: [0, 0, 0], color: 0x8a5a2e,
    fieldNote: 'Dr. Hassan\'s dig kit: soft brushes to sweep sand, a trowel to scrape soil a little at a time, and thin picks for hard crust. Dig slowly and gently!',
    quiz: { question: 'Which tool is safest to use right on top of a fragile fossil?', options: ['A soft brush', 'A pickaxe', 'A shovel'], answerIndex: 0 },
  },
  {
    id: 'whale-map', name: 'Map to the Valley of the Whales', zone: 'camp', shape: 'compass', earned: true,
    cutout: 'whale-map.png', inspectImage: 'cutouts/whale-map.png', position: [0, 0, 0], color: 0xe8d6a8,
    fieldNote: 'Dr. Selim\'s expedition map, from his locked trunk. It marks Wadi Al-Hitan, the "Valley of the Whales", out in the Western Desert, where skeletons of early whales with small back legs lie in the sand. The next expedition!',
    quiz: { question: 'On the map, 50 km is one step of the scale bar. If the Valley of the Whales is 2 steps from the dig camp, how far is that?', options: ['50 km', '100 km', '200 km'], answerIndex: 1 },
  },
  // earned by solving "The Mystery of the Missing Expedition Key" (data/expedition.ts)
  // ---------- The Fossil Thief: evidence you carry and present at the end ----------
  {
    id: 'ev-torn-note', name: 'Torn Note (evidence)', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'torn-note.png', inspectImage: 'cutouts/torn-note.png', position: [0, 0, 0], color: 0xf1e6c8,
    fieldNote: 'A page torn from a notebook, found by a fresh hole near the ropes at Wadi Al-Hitan. Written in capital letters, with a line through every 7.',
    quiz: { question: 'How was the torn note written?', options: ['In small, rounded letters', 'In capital letters with crossed 7s', 'In typed print'], answerIndex: 1 },
  },
  {
    id: 'radio-log', name: 'Radio Log (evidence)', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'radio-log.png', inspectImage: 'cutouts/radio-log.png', position: [0, 0, 0], color: 0xf4ead2,
    fieldNote: "Your notes from 14 MHz: a man's voice said the buyer wants the skull by Friday, and to keep the curator's key hidden.",
    quiz: { question: 'What did you hear on 14 MHz?', options: ["A man's voice talking about a buyer", 'Music', 'Dr. Nour calling the camp'], answerIndex: 0 },
  },
  {
    id: 'photo-crate', name: 'Photo: "Machine Parts" Crate (evidence)', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'photo-crate.png', inspectImage: 'cutouts/photo-crate.png', position: [0, 0, 0], color: 0xfbf8f0,
    fieldNote: 'Your photo of a crate at the Desert Dig Camp, stamped MACHINE PARTS, EXPORT. Inside, under the straw: a whale vertebra in a plaster jacket.',
    quiz: { question: 'What was really inside the "machine parts" crate?', options: ['Engine parts', 'A whale vertebra in plaster', 'Bottles of water'], answerIndex: 1 },
  },
  {
    id: 'letter-v', name: 'Letter from "V." (evidence)', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'letter-v.png', inspectImage: 'cutouts/letter-v.png', position: [0, 0, 0], color: 0xefe4c9,
    fieldNote: 'A letter that fell out of Dr. Hassan\'s journal: a collector, "V.", offers to pay for his dig in exchange for a whale skull delivered to Alexandria harbor.',
    quiz: { question: 'Where did "V." want the skull delivered?', options: ['The museum in Cairo', 'The harbor at Alexandria', 'The Valley of the Whales'], answerIndex: 1 },
  },
  {
    id: 'photo-calendar', name: "Photo: Dr. Hassan's Calendar (evidence)", zone: 'whales', shape: 'journal', earned: true,
    cutout: 'photo-calendar.png', inspectImage: 'cutouts/photo-calendar.png', position: [0, 0, 0], color: 0xfbf8f0,
    fieldNote: "Your photo of Dr. Hassan's calendar: on Saturday, March 18, circled in red, MEET V. ALEXANDRIA HARBOR, 7 PM.",
    quiz: { question: 'On which day did Dr. Hassan meet "V."?', options: ['March 4', 'March 18', 'March 26'], answerIndex: 1 },
  },
  {
    id: 'cassette-tape', name: 'Cassette Tape (evidence)', zone: 'whales', shape: 'journal', earned: true,
    cutout: 'cassette-tape.png', inspectImage: 'cutouts/cassette-tape.png', position: [0, 0, 0], color: 0x333333,
    fieldNote: 'Amira\'s secret recording: two men in the fossil hall after closing. One has locked away Dr. Selim\'s key; the other, "V.", says his buyer pays at Alexandria harbor.',
    quiz: { question: 'Who gave you the secret tape recording?', options: ['Dr. Nour', 'Amira', 'Dr. Selim'], answerIndex: 1 },
  },
  {
    id: 'badge-master-detective', name: 'Master Detective Badge', zone: 'whales', shape: 'compass', earned: true,
    cutout: 'badge-master-detective.png', position: [0, 0, 0], color: 0xa03228,
    fieldNote: 'Earned for catching the fossil thief. You gathered five pieces of evidence, ruled out the suspects one by one, and found the truth. Fossils belong to everyone, so they stay where scientists can study them.',
    quiz: { question: 'What does a good detective do before accusing someone?', options: ['Guess quickly', 'Gather evidence and check every clue', 'Ask a friend to choose'], answerIndex: 1 },
  },
  {
    id: 'badge-fossil-detective', name: 'Fossil Detective Badge', zone: 'nile', shape: 'compass', earned: true,
    cutout: 'badge-fossil-detective.png', position: [0, 0, 0], color: 0x2f6f8f,
    fieldNote: 'Earned for matching every lost label to its fossil. Paleontologists identify fossils by their features: coiled shells, body lobes, teeth, fins and bones.',
    quiz: { question: 'Which fossil had a body divided into three long lobes?', options: ['Ammonite', 'Trilobite', 'Fossil fish'], answerIndex: 1 },
  },
  {
    id: 'badge-master-of-time', name: 'Master of Time Badge', zone: 'nile', shape: 'compass', earned: true,
    cutout: 'badge-master-of-time.png', position: [0, 0, 0], color: 0x7a3e8f,
    fieldNote: 'Earned for putting the rock layers in order. Layers of sand and mud pile up over time, so in undisturbed rock the deepest layers are the oldest. Geologists call this the law of superposition.',
    quiz: { question: 'In undisturbed rock layers, where are the oldest fossils?', options: ['In the bottom layers', 'In the top layer', 'Anywhere at all'], answerIndex: 0 },
  },
  {
    id: 'badge-junior-paleontologist', name: 'Junior Paleontologist Badge', zone: 'nile', shape: 'compass', earned: true,
    cutout: 'badge-junior-paleontologist.png', position: [0, 0, 0], color: 0x2f7a46,
    fieldNote: 'Earned for solving the Mystery of the Missing Expedition Key. A paleontologist is a scientist who studies the history of life on Earth through fossils.',
    quiz: { question: 'What does a paleontologist study?', options: ['Ancient life through fossils', 'Stars and planets', 'Volcanoes only'], answerIndex: 0 },
  },
  {
    id: 'expedition-key', name: 'Expedition Key', zone: 'nile', shape: 'ankh', earned: true,
    cutout: 'expedition-key.png', position: [0, 0, 0], color: 0xf0c050,
    fieldNote: 'The golden key from the curator\'s cabinet, with an ammonite spiral in its handle. It opens the expedition supplies at the desert dig camp.',
    quiz: { question: 'The curator\'s lock used four dials, each 0 to 9. How many different combinations is that?', options: ['40', '10,000', '400'], answerIndex: 1 },
  },

  // ---------- Nile River Voyage ----------
  {
    id: 'steering-oar', name: 'Steering Oar', zone: 'river', shape: 'oar',
    cutout: 'steering-oar.png', position: [0.0, 1.3, -1.55], color: 0x8e5a2b, standHeight: 0, cutoutHeight: 2.6, static: true,
    fieldNote: 'The Nile flows north to the sea, but the wind usually blows from the north. So boats raised their sails to travel south and lowered them to float north with the current. The hieroglyph for "travel south" even shows a boat with its sail up!',
    quiz: { question: 'How did boats travel SOUTH on the Nile?', options: ['They floated with the current', 'They raised their sails to catch the north wind', 'Animals pulled them from the bank'], answerIndex: 1 },
  },
  {
    id: 'nilometer', name: 'Nilometer', zone: 'river', shape: 'nilometer',
    cutout: 'nilometer.png', position: [-1.61, 1.0, -0.26], color: 0xc9a25a, standHeight: 0, cutoutHeight: 2.0, static: true,
    fieldNote: 'A nilometer was a set of marks or steps carved in stone to measure how high the Nile rose each year. Too little water meant hunger; too much meant floods. Officials used it to predict the harvest and decide how much tax farmers would pay.',
    quiz: { question: 'What was a nilometer used for?', options: ['Measuring how high the Nile rose', 'Catching fish', 'Telling the time at night'], answerIndex: 0 },
  },
  {
    id: 'shaduf', name: 'Shaduf', zone: 'river', shape: 'shaduf',
    cutout: 'shaduf.png', position: [1.69, 1.0, -0.26], color: 0x7a4f2a, standHeight: 0, cutoutHeight: 2.0, static: true,
    fieldNote: 'A shaduf is a long pole with a bucket on one end and a heavy weight on the other. Farmers dipped the bucket in the river and the weight helped swing the water up into canals that watered their fields, even after the flood was gone.',
    quiz: { question: 'What did farmers use a shaduf for?', options: ['Grinding wheat', 'Lifting water from the river to their fields', 'Steering boats'], answerIndex: 1 },
  },
  {
    id: 'papyrus-reeds', name: 'Papyrus Reeds', zone: 'river', shape: 'reeds',
    cutout: 'papyrus-reeds.png', position: [-1.77, 0.85, 1.83], color: 0x6f8f3a, standHeight: 0, cutoutHeight: 1.7, static: true,
    fieldNote: 'Papyrus reeds grew thick along the Nile. Egyptians tied bundles of them together to make light boats, and also used papyrus for rope, sandals, baskets, mats and paper.',
    quiz: { question: 'Which of these could Egyptians make from papyrus reeds?', options: ['Iron tools', 'Glass windows', 'Small boats and rope'], answerIndex: 2 },
  },
  {
    id: 'fishing-net', name: 'Fishing Net', zone: 'river', shape: 'net',
    cutout: 'fishing-net.png', position: [1.77, 0.7, 1.83], color: 0xd9c08a, standHeight: 0, cutoutHeight: 1.4, static: true,
    fieldNote: 'Fish from the Nile were an everyday food, along with bread and vegetables. Fishermen used nets, hooks and spears from small boats. They had to watch out for hippos: hippos were among the most dangerous animals on the river!',
    quiz: { question: 'Which river animal was one of the most dangerous to Egyptian fishermen?', options: ['The hippopotamus', 'The frog', 'The duck'], answerIndex: 0 },
  },
  // ---------- Great Pyramid of Giza ----------
  {
    id: 'limestone-block', name: 'Limestone Block', zone: 'pyramid', shape: 'block',
    cutout: 'limestone-block.png', position: [-2.09, 0.4, -0.58], color: 0xd8c39a, standHeight: 0, cutoutHeight: 0.8, static: true,
    fieldNote: 'The Great Pyramid is made of about 2.3 million stone blocks. On average each one weighs around 2.5 tonnes, as much as a big car, and some granite blocks inside weigh far more.',
    quiz: { question: 'About how many stone blocks make up the Great Pyramid?', options: ['About 2,300', 'About 2.3 million', 'About 23'], answerIndex: 1 },
  },
  {
    id: 'copper-chisel', name: 'Copper Chisel', zone: 'pyramid', shape: 'chisel',
    cutout: 'copper-chisel.png', position: [2.09, 1.35, -0.58], color: 0xb87333, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'Workers shaped stone with copper chisels, stone hammers and wooden sledges. Archaeologists found the village where pyramid builders lived and the tombs where they were buried. They were organised, paid workers fed with bread and beer, not slaves.',
    quiz: { question: 'Who built the Great Pyramid?', options: ['Organised teams of paid workers', 'Aliens', 'A single pharaoh by himself'], answerIndex: 0 },
  },
  {
    id: 'cubit-rod', name: 'Cubit Rod', zone: 'pyramid', shape: 'cubit',
    cutout: 'cubit-rod.png', position: [-2.26, 1.3, 1.83], color: 0x8e5a2b, standHeight: 1.0, cutoutHeight: 0.4,
    fieldNote: 'Egyptian builders measured with a cubit rod, about the length from elbow to fingertip (roughly 52 cm). They were so precise that the pyramid\'s four sides face almost exactly north, south, east and west.',
    quiz: { question: 'Which directions do the Great Pyramid\'s sides face?', options: ['They point in random directions', 'Toward the Nile only', 'Almost exactly north, south, east and west'], answerIndex: 2 },
  },
  {
    id: 'casing-stone', name: 'White Casing Stone', zone: 'pyramid', shape: 'casing',
    cutout: 'casing-stone.png', position: [2.26, 1.35, 1.83], color: 0xf4efe2, standHeight: 1.0, cutoutHeight: 0.6,
    fieldNote: 'When it was new, the pyramid was covered in smooth, polished white limestone casing stones that gleamed in the sun. Most were taken away long ago to build other things, which is why it looks stepped and rough today.',
    quiz: { question: 'What did the Great Pyramid look like when it was new?', options: ['Painted bright red', 'Covered in smooth, shining white limestone', 'Covered in grass'], answerIndex: 1 },
  },
  {
    id: 'pyramidion', name: 'Pyramidion Capstone', zone: 'pyramid', shape: 'pyramidion',
    cutout: 'pyramidion.png', position: [0.0, 1.35, -1.87], color: 0xd4af37, model: 'pyramidion-of-ptahemwia', modelHeight: 1.0, standHeight: 0,
    fieldNote: 'A pyramidion is the capstone at the very top of a pyramid or obelisk. This one comes from the tomb of a man named Ptahemwia and is carved with prayers to the sun god. The Great Pyramid itself, at about 146 metres (481 feet), was the tallest building made by people for around 3,800 years, and it is the only one of the Seven Wonders of the Ancient World still standing.',
    quiz: { question: 'Which of the Seven Wonders of the Ancient World is still standing?', options: ['The Great Pyramid of Giza', 'The Colossus of Rhodes', 'The Hanging Gardens of Babylon'], answerIndex: 0 },
  },
  // ---------- Pharaoh's Tomb (inside the Great Pyramid) ----------
  {
    id: 'sarcophagus', name: 'Golden Sarcophagus', zone: 'tomb', shape: 'chest',
    cutout: 'sarcophagus.png', position: [0, 0.45, 1.6], color: 0xd4af37, standHeight: 0, cutoutHeight: 0.9, static: true,
    fieldNote: 'A mummy was placed in a coffin shaped and painted like the person inside, covered with prayers and protective symbols. Important people had several coffins nested inside each other like Russian dolls, and the whole set went inside a huge stone box called a sarcophagus.',
    quiz: { question: 'What is the huge stone box that holds the coffins called?', options: ['A sarcophagus', 'An obelisk', 'A pyramidion'], answerIndex: 0 },
  },
  {
    id: 'canopic-set', name: 'Lidded Canopic Jar', zone: 'tomb', shape: 'canopic',
    cutout: 'canopic-jars.png', position: [-2.4, 0.4, 2.6], color: 0xd9b77a, model: 'canopic-jar-lidded', modelHeight: 0.65, standHeight: 0.9,
    fieldNote: 'During mummification, the organs were stored in four canopic jars. Each was protected by one of the four Sons of Horus: human-headed Imsety guarded the liver, baboon-headed Hapy the lungs, jackal-headed Duamutef the stomach, and falcon-headed Qebehsenuef the intestines.',
    quiz: { question: 'Which Son of Horus had the head of a baboon?', options: ['Imsety', 'Hapy', 'Qebehsenuef'], answerIndex: 1 },
  },
  {
    id: 'offering-table', name: 'Offering Table', zone: 'tomb', shape: 'mapTable',
    cutout: 'offering-table.png', position: [2.4, 0.5, 2.6], color: 0xd9b77a, standHeight: 0, cutoutHeight: 1.0, static: true,
    fieldNote: 'Egyptians believed the spirit, called the ka, still needed food in the afterlife. Families and priests left bread, fruit, beer and other offerings, and pictures of food carved on tomb walls were thought to keep feeding the spirit forever.',
    quiz: { question: 'Why did Egyptians leave food in tombs?', options: ['To feed the spirit (ka) in the afterlife', 'For the workers\' lunch', 'To attract animals'], answerIndex: 0 },
  },
  {
    id: 'treasure-chest', name: 'Treasure Chest', zone: 'tomb', shape: 'chest',
    handModel: 'treasure-chest-3d',
    cutout: 'treasure-chest.png', position: [-2.6, 0.45, 4.6], color: 0xd4af37, standHeight: 0, cutoutHeight: 0.9, static: true,
    fieldNote: 'Pharaohs were buried with everything they might need in the afterlife: furniture, clothes, jewellery, games and chariots. Sadly, almost every pyramid was robbed in ancient times, which is why later pharaohs were buried in hidden tombs in the Valley of the Kings.',
    quiz: { question: 'Why did later pharaohs stop building pyramids for their tombs?', options: ['They ran out of stone', 'Pyramids were easy targets for tomb robbers', 'Pyramids were too small'], answerIndex: 1 },
  },
  {
    id: 'pharaoh-statue', name: 'Statue of Amenhotep II', zone: 'tomb', shape: 'stela',
    cutout: 'pharaoh-statue.png', position: [2.6, 1.1, 4.6], color: 0xc9a25a, model: 'amenhotep-ii', modelHeight: 1.5, standHeight: 0,
    fieldNote: 'This kneeling statue shows Pharaoh Amenhotep II making an offering to the gods. Statues of the pharaoh were made as a home for his ka, his life force, in case anything happened to his mummy. The striped royal headcloth he wears is called a nemes.',
    quiz: { question: 'What is the striped royal headcloth called?', options: ['A nemes', 'A toga', 'A turban'], answerIndex: 0 },
  },
  // ---------- New discoveries from the Egyptian Ancient Relics models ----------
  {
    id: 'nefertiti', name: 'Bust of Nefertiti', zone: 'egypt', shape: 'stela',
    cutout: 'nefertiti.png', position: [0, 1.4, 0], color: 0x2a5db0, model: 'nefertitis-bust-like-in-the-museum', modelHeight: 0.55, standHeight: 1.0,
    fieldNote: 'Queen Nefertiti ruled alongside Pharaoh Akhenaten around 1350 BCE. This famous painted bust shows her wearing a tall blue crown, and it is one of the most famous works of art from Ancient Egypt. Her name means: the beautiful one has come.',
    quiz: { question: 'What does the name Nefertiti mean?', options: ['The beautiful one has come', 'Daughter of the Nile', 'Queen of the desert'], answerIndex: 0 },
  },
  {
    id: 'eye-of-ra', name: 'Eye of Ra Amulet', zone: 'egypt', shape: 'scarab',
    cutout: 'eye-of-ra.png', position: [0, 1.4, 0], color: 0x1abc9c, model: 'eyeofrah', modelHeight: 0.09, modelSpin: true, standHeight: 1.0,
    fieldNote: 'The Eye of Ra, closely linked to the Eye of Horus, was a powerful symbol of protection and healing. Egyptians wore it as an amulet to keep themselves safe and healthy, and painted it on boats and coffins too.',
    quiz: { question: 'Why did Egyptians wear the Eye of Ra amulet?', options: ['To catch more fish', 'For protection and good health', 'To tell the time'], answerIndex: 1 },
  },
  {
    id: 'thoth', name: 'Thoth the Baboon', zone: 'egypt', shape: 'bastet',
    cutout: 'thoth.png', position: [0, 1.4, 0], color: 0x1abc9c, model: 'thoth-simplified-model', modelHeight: 0.6, standHeight: 1.0,
    fieldNote: 'Thoth was the god of writing, wisdom and the moon. He was shown as a man with the head of an ibis bird, or as a baboon like this statue. Scribes said a little prayer to Thoth before they started writing.',
    quiz: { question: 'Thoth was the god of what?', options: ['War and storms', 'The sea', 'Writing and wisdom'], answerIndex: 2 },
  },
  {
    id: 'meteorite-dagger', name: "Tutankhamun's Dagger", zone: 'tomb', shape: 'chisel',
    cutout: 'meteorite-dagger.png', position: [0, 1.4, 0], color: 0xd4af37, model: 'tutankhamuns-meteoric-dagger', modelHeight: 0.06, modelSpin: true, standHeight: 1.0,
    fieldNote: "This dagger was found wrapped with the mummy of the boy king Tutankhamun. Scientists discovered that its blade is made of iron from a meteorite, a rock that fell from space! Egyptians called iron the metal of the sky.",
    quiz: { question: "Where did the iron in Tutankhamun's dagger come from?", options: ['A meteorite from space', 'A gold mine', 'Mud from the Nile'], answerIndex: 0 },
  },
  {
    id: 'ushabti', name: 'Ushabti Figure', zone: 'tomb', shape: 'stela',
    cutout: 'ushabti.png', position: [0, 1.4, 0], color: 0x6f8f3a, model: 'ushabti-figures-1', modelHeight: 0.6, standHeight: 1.0,
    fieldNote: 'Ushabtis were small figures placed in tombs to do work for the dead person in the afterlife, like farming the fields. Some tombs held 365 of them, one for every day of the year!',
    quiz: { question: 'What job did ushabti figures do?', options: ['Guard the tomb from robbers', 'Work for the dead person in the afterlife', 'Hold perfume'], answerIndex: 1 },
  },
  {
    id: 'cat-mummy', name: 'Cat Mummy', zone: 'tomb', shape: 'bastet',
    cutout: 'cat-mummy.png', position: [0, 1.4, 0], color: 0xb98a52, model: 'mummy-of-a-cat', modelHeight: 0.6, standHeight: 1.0,
    fieldNote: 'Cats were sacred to the goddess Bastet. Egyptians mummified huge numbers of cats as gifts to her, and when a family\'s pet cat died, they shaved off their eyebrows to show how sad they were!',
    quiz: { question: 'Which goddess were cats sacred to?', options: ['Bastet', 'Isis', 'Nut'], answerIndex: 0 },
  },
];

/** Non-quiz points of interest: signs and reference posters. Inspecting shows the image + text. */
export interface InfoPoint {
  id: string;
  zone: ZoneId;
  kind: 'sign' | 'poster' | 'jar' | 'board';
  title: string;
  body: string;
  image?: string;
  /** 3D sign model (public/assets/models/<slug>.glb) and its extra turn in degrees. */
  signModel?: string;
  signTurn?: number;
  /** Sign picture (transparent PNG under public/assets/). Without one a parchment sign is drawn. */
  signImage?: string;
  position: [number, number, number];
}

export const INFO_POINTS: InfoPoint[] = [
  {
    id: 'egypt-welcome', zone: 'egypt', kind: 'sign', title: 'Welcome, Time Explorer!',
    body: 'You\'ve traveled to Ancient Egypt, about 1500 BCE. Find the glowing artifacts, answer their questions and fill your backpack. Look for the Bastet statue, the hieroglyphic tablet and the scroll map by the Nile.',
    image: 'inspection/egypt_welcome_sign.png', signImage: 'props/egypt-welcome-sign.png', signModel: 'cg-sign', signTurn: -90, position: [-2.4, 0, 3.3],
  },
  {
    id: 'egypt-guide', zone: 'egypt', kind: 'poster', title: 'Ancient Egypt Field Guide',
    body: 'Along the Nile you\'ll find markets, temples, the Sphinx and the pyramids. There are seven artifacts to discover here, including three special discoveries in the market and by the river.',
    image: 'references/egypt_arrival_reference.png', position: [5.4, 0, 3.4],
  },
];

/** Decorative cut-out props (transparent PNGs in public/assets/props/). Heights in metres. */
export interface Prop {
  /** Optional id so a scene layout can position it. */
  id?: string;
  image?: string;
  /** 3D museum model slug (public/assets/models/<slug>.glb) instead of a picture. */
  model?: string;
  /** Extra turn (degrees) after facing the arrival point. */
  turn?: number;
  zone: ZoneId;
  position: [number, number, number];
  height: number;
  /** Lies flat on the floor (rugs). Height is then the width. */
  flat?: boolean;
  /** Fixed facing toward the spawn point instead of turning to face the player. */
  fixed?: boolean;
}

export const PROPS: Prop[] = [
  // Nile River Voyage props are added when their pictures arrive
  // Tomb: no loose props; the painted room and its mystery are the scene
  // Great Pyramid
  { id: 'boulder-03', zone: 'pyramid', model: 'boulder-03', position: [0, 0, 0], height: 0.8, turn: 40 },
  { id: 'searsia-bush', zone: 'pyramid', model: 'searsia-bush', position: [0, 0, 0], height: 1.0 },
  { id: 'quiver-tree', zone: 'pyramid', model: 'quiver-tree', position: [0, 0, 0], height: 2.6 },
  { id: 'boulder', zone: 'pyramid', model: 'boulder', position: [0, 0, 0], height: 0.7, turn: 20 },
  { id: 'succulent-1', zone: 'pyramid', model: 'succulent', position: [0, 0, 0], height: 0.22 },
  { id: 'succulent-2', zone: 'pyramid', model: 'succulent', position: [0, 0, 0], height: 0.18, turn: 140 },
  { id: 'benben', zone: 'pyramid', model: 'benben-stone', position: [0, 0, 0], height: 0.8 },
  { id: 'glyph-pyramid', zone: 'pyramid', model: 'hieroglyph-stone-pyramid', position: [0, 0, 0], height: 0.9 },
  { id: 'stela-khentika', zone: 'pyramid', model: 'stela-of-khentika', position: [0, 0, 0], height: 1.7 },
  // Ancient Egypt market
  { id: 'sphinx-statue', zone: 'egypt', model: 'crystal-palace-sphinx', position: [0, 0, 0], height: 1.0, turn: 90 },
  { id: 'amun-ram', zone: 'egypt', model: 'amun-ram-ashmolean', position: [0, 0, 0], height: 0.9, turn: 90 },
  { id: 'travertine-jar', zone: 'egypt', model: 'egyptian-travertine-jar', position: [0, 0, 0], height: 0.6 },
  { id: 'cosmetic-pot', zone: 'egypt', model: 'cosmetic-pot', position: [0, 0, 0], height: 0.45 },
  // Nile Fossil Exhibit
  { id: 'work-table', zone: 'nile', model: 'wooden-table-02', position: [0, 0, 0], height: 0.78 },
  { id: 'exiteloceras', zone: 'nile', model: 'exiteloceras', position: [0, 0, 0], height: 0.6 },
  { id: 'coltraneia', zone: 'nile', model: 'coltraneia', position: [0, 0, 0], height: 0.65 },
  { id: 'ox-skull', zone: 'nile', model: 'pri-ox-skull', position: [0, 0, 0], height: 0.45 },
  // Boat cargo
  { id: 'wicker-basket', zone: 'river', model: 'wicker-basket', position: [0, 0, 0], height: 0.22, turn: 15 },
  { id: 'zawada-vessel', zone: 'river', model: 'vessel-from-zawada', position: [0, 0, 0], height: 0.6 },
  { id: 'groove-pot', zone: 'river', model: 'incised-groove-pot', position: [0, 0, 0], height: 0.5 },
  // Nile
  { id: 'dig-basket', zone: 'nile', model: 'dig-basket-3d', image: 'dig-basket', position: [-4.4, 0, 0.6], height: 0.65 },
  { zone: 'nile', image: 'potted-plant', position: [5.2, 0, 0.2], height: 1.1 },
  { zone: 'nile', image: 'potted-plant', position: [-5.2, 0, 0.2], height: 1.1 },
  // Egypt
  { id: 'pharaoh-plaque', zone: 'egypt', image: 'pharaoh-plaque', position: [-5.2, 0, -3.6], height: 1.4 },
];

export const propsInZone = (zone: ZoneId) => PROPS.filter((p) => p.zone === zone);

INFO_POINTS.push({
  id: 'river-welcome', zone: 'river', kind: 'sign', title: 'Welcome Aboard!',
  body: 'You are sailing on the Nile, one of the longest rivers in the world: about 6,650 km (4,130 miles). Almost everyone in Ancient Egypt lived close to its banks, because the land beyond was desert. Here is a twist: Upper Egypt is in the SOUTH and Lower Egypt is in the NORTH, because the Nile flows from south to north. Find the five glowing objects on deck to learn more!',
  position: [-2.3, 0, 3.4],
});

INFO_POINTS.push({
  id: 'pyramid-welcome', zone: 'pyramid', kind: 'sign', title: 'The Great Pyramid',
  body: 'Welcome to the Great Pyramid of Giza, built as a tomb for Pharaoh Khufu around 2560 BCE. Here is something amazing: by 1500 BCE, when the rest of this adventure takes place, the pyramid was already about 1,000 years old! Even Ancient Egyptians thought of it as ancient. Find the five glowing objects to learn how it was built, then step through the doorway at the foot of the pyramid to explore the pharaoh\'s tomb inside!',
  position: [-2.3, 0, 3.4],
});

export const infoPointsInZone = (zone: ZoneId) => INFO_POINTS.filter((p) => p.zone === zone);

export const artifactsInZone = (zone: ZoneId) => ARTIFACTS.filter((a) => a.zone === zone);

export const ARTIFACTS: Artifact[] = ALL_ARTIFACTS.filter((a) => !RETIRED.has(a.id));
