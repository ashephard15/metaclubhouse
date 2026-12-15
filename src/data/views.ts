import type { ZoneId } from './artifacts';

/**
 * Flat scene pictures (2D, like the Nancy Drew games): each place is a set of views you click between.
 * Pictures are 1920 × 1080 in public/assets/views/<zone>/. Boxes are in those pixels.
 * Actions: 'mystery:<step>' opens a clue close-up, 'turn:<view>' looks another way,
 * 'portal:<zone>' leaves, 'say:<title>|<text>' shows a note.
 */
export interface ViewSpot { box: [number, number, number, number]; action: string; label?: string }
export interface ViewCharacter { id: string; x: number; feet: number; height: number; /** where the scene's light comes from: -1 left, 1 right (the long shadow falls the other way) */ light?: number }
/** A picture standing in the scene (in front of the background, and of people when drawn after them).
 *  `screen` marks a lit screen on it (corners top-left, top-right, bottom-right, bottom-left) that a guide uses to show things. */
export interface ViewProp { image: string; /** Only there once this flag is known (it appears when the flag is learned). */ showWhen?: string; /** Picture used once `openFlag` is known (e.g. an opened cabinet). */ /** Gone once this flag is known, or once this treasure is in the backpack (taken away). */ hideWhen?: string; hideFound?: string; /** Later pictures, each shown once its flag is known (the last known one wins), e.g. an opened cabinet. */ stages?: { flag: string; image: string }[]; /** Area to walk up to when clicked (default: box). */ walk?: [number, number, number, number]; box: [number, number, number, number]; action?: string; screen?: { for: string; corners: [number, number][] } }
export interface SceneView {
  id: string;
  image: string;
  left?: string;
  right?: string;
  /** The view behind you, reached with one click on a "Turn around" sign; `behindLabel` names what's there. */
  behind?: string;
  behindLabel?: string;
  spots: ViewSpot[];
  characters?: ViewCharacter[];
  props?: ViewProp[];
}
export interface ZoneViews { start: string; views: Record<string, SceneView> }

export const ZONE_VIEWS: Partial<Record<ZoneId, ZoneViews>> = {
  // Pharaoh's Tomb: painted burial hall. Ahead: the sealed sarcophagus in its niche guarded by Anubis.
  // Left: the wall of the gods, the offering table and a chest of gold. Right: the canopic jars and scroll table.
  // Behind you: the corridor back outside.
  tomb: {
    start: 'hall',
    views: {
      // Ahead: the golden sarcophagus on its steps, guarded by two Anubis statues
      hall: {
        id: 'hall', image: 'views/tomb/hall.jpg', left: 'left', right: 'right', behind: 'back', behindLabel: 'Offering chest',
        spots: [
          { box: [792, 482, 1183, 700], action: 'mystery:sarcophagus', label: 'Golden sarcophagus' },
          { box: [0, 46, 230, 540], action: 'say:Anubis|Anubis, the jackal god, guarded tombs and the dead. Two statues of him watch over the sarcophagus.' },
          { box: [1745, 46, 1920, 540], action: 'say:Anubis|Anubis, the jackal god, guarded tombs and the dead. Two statues of him watch over the sarcophagus.' },
          { box: [92, 723, 390, 1011], action: 'say:A chest of gold|Pharaohs were buried with gold, jewelry and everyday things they would need in the afterlife.' },
        ],
        characters: [{ id: 'meritamun', x: 540, feet: 1011, height: 700, light: 1 }],
      },
      // Left: the wall of the gods above the canopic jars
      left: {
        id: 'left', image: 'views/tomb/left.jpg', left: 'back', right: 'hall', behind: 'right', behindLabel: 'Way out',
        spots: [
          { box: [310, 11, 896, 379], action: 'mystery:wall', label: 'Wall of the gods' },
          { box: [413, 367, 735, 580], action: 'mystery:jars', label: 'Canopic jars' },
          { box: [528, 666, 850, 838], action: 'say:Treasure chest|A chest strung with beads and a golden ankh, the symbol of life.' },
        ],
      },
      // Right: the feather fan, scroll table and a way out
      right: {
        id: 'right', image: 'views/tomb/right.jpg', left: 'hall', right: 'back', behind: 'left', behindLabel: 'Wall of the gods',
        spots: [
          { box: [138, 287, 310, 792], action: 'portal:pyramid', label: 'Passage back outside' },
          { box: [655, 580, 953, 850], action: 'say:Scroll table|Scrolls of papyrus held prayers and spells to help the pharaoh on his journey to the afterlife.' },
          { box: [637, 287, 878, 574], action: 'say:Ostrich-feather fan|Servants fanned the pharaoh with fans like this. It was buried so he would stay cool in the afterlife!' },
        ],
      },
      // Behind: the offering shrine with its locked chest
      back: {
        id: 'back', image: 'views/tomb/back.jpg', left: 'right', right: 'left', behind: 'hall', behindLabel: 'Sarcophagus',
        spots: [
          { box: [988, 494, 1263, 683], action: 'mystery:table', label: 'Offering chest' },
          { box: [953, 115, 1286, 287], action: 'say:The winged scarab|The scarab beetle rolled dung into balls, so Egyptians imagined a giant scarab rolling the sun across the sky each day.' },
        ],
      },
    },
  },
  egypt: {
    start: 'stall',
    views: {
      // Nefer's market stall: dates, honey, linen and beads; the Clubhouse portal on the right
      stall: {
        id: 'stall', image: 'views/market/1.jpg', left: 'scribe', right: 'scribe',
        spots: [
          { box: [23, 264, 195, 551], action: 'artifact:bastet-statue' },
          { box: [1722, 57, 1895, 184], action: 'artifact:golden-scarab' },
          { box: [344, 459, 769, 712], action: 'shop:nefer' },
          { box: [1051, 482, 1257, 678], action: 'shop:nefer' },
          { box: [1361, 161, 1481, 505], action: 'shop:nefer' },
          { box: [827, 299, 1056, 528], action: 'say:The temple gate|A great temple stands at the end of the street. Its tall gate is called a pylon.' },
          { box: [1654, 195, 1920, 758], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
        ],
        characters: [{ id: 'nefer', x: 953, feet: 1039, height: 574, light: -1 }],
      },
      // Ahmose's writing table by the Nile, with the hieroglyph tablet
      scribe: {
        id: 'scribe', image: 'views/market/2.jpg', left: 'stall', right: 'stall',
        spots: [
          { box: [80, 92, 494, 758], action: 'artifact:hieroglyphic-tablet' },
          { box: [1229, 666, 1619, 873], action: 'artifact:papyrus-scroll' },
          { box: [643, 746, 896, 861], action: 'say:Ink palette|Scribes made black ink from soot and red ink from ochre, a red clay. They mixed it with water and gum.' },
          { box: [1389, 253, 1920, 746], action: 'say:Papyrus plants|Papyrus is a tall reed that grows in the Nile marshes. Its stems were sliced, pressed and dried to make paper.' },
          { box: [1332, 103, 1585, 344], action: 'say:Sailing boats|On the Nile, boats float north with the current and sail south with the wind.' },
        ],
        characters: [{ id: 'ahmose', x: 999, feet: 723, height: 494, light: 1 }],
      },
    },
  },
  nile: {
    start: 'hall',
    views: {
      // The fossil hall: the crocodile skeleton and fossil cases; Amira greets you by the platform
      hall: {
        id: 'hall', image: 'views/exhibit/1.jpg', left: 'layers', right: 'layers',
        spots: [
          { box: [0, 276, 270, 643], action: 'artifact:ammonite' },
          { box: [270, 367, 505, 609], action: 'artifact:trilobite' },
          { box: [626, 322, 1757, 700], action: 'artifact:croc-skull' },
          { box: [1694, 390, 1920, 655], action: 'artifact:whale-tooth' },
          { box: [1430, 413, 1682, 603], action: 'exp:fish' },
          { box: [551, 103, 1585, 322], action: 'say:The ancient sea mural|Millions of years ago, a warm sea covered much of Egypt. Ammonites and huge sea creatures swam there!' },
          { box: [1631, 207, 1837, 379], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
        ],
        characters: [{ id: 'amira', x: 494, feet: 827, height: 430, light: 1 }],
        // Amira's tablet stand beside her: its screen shows what she is explaining
        props: [{ image: 'props/curator-cabinet.png', stages: [{ flag: 'exp-open', image: 'props/curator-cabinet-open.png' }, { flag: 'exp-key-taken', image: 'props/curator-cabinet-empty.png' }], box: [1218, 621, 1571, 1030], action: 'exp:cabinet' }, { image: 'props/guide-kiosk.png', box: [525, 552, 805, 896], walk: [300, 380, 810, 900], action: 'talk:amira', screen: { for: 'amira', corners: [[607.2, 565.2], [781.2, 568.3], [774, 677], [597, 670.7]] } }],
      },
      // The rock layers wall with its measuring scale
      layers: {
        id: 'layers', image: 'views/exhibit/2.jpg', left: 'hall', right: 'hall',
        spots: [
          { box: [310, 34, 471, 827], action: 'say:Measuring scale|Scientists measure how deep each layer is. Deeper layers are older, because new layers pile up on top.' },
          { box: [459, 69, 1516, 790], action: 'exp:layers' },
          { box: [650, 800, 1360, 950], action: 'exp:note' },
          { box: [1458, 448, 1654, 758], action: 'exp:journal' },
        ],
      },
    },
  },
  // Valley of the Whales (Wadi Al-Hitan): reached by calling Dr. Nour's camp on Dr. Selim's field radio.
  // Arrival among wind-carved rocks with a whale skeleton in the sand; the excavation trench; the fossil cliff.
  whales: {
    start: 'valley',
    views: {
      valley: {
        id: 'valley', image: 'views/whales/valley.jpg', left: 'cliff', right: 'trench',
        spots: [
          { box: [643, 390, 1631, 563], action: 'whale:timeline' }, // Basilosaurus: how whales went back to the sea
          { box: [1493, 98, 1906, 459], action: 'say:Wind-carved rocks|Wind blows sand against the soft rock like sandpaper. Over thousands of years it carved these mushroom shapes: the narrow stems wear away faster, because blowing sand stays low to the ground.' },
          { box: [560, 40, 1400, 260], action: 'say:Layered cliffs|Every stripe in the cliffs is a layer of old sea floor. The lower layers are older, because each new layer settled on top of the one before.' },
          { box: [1180, 260, 1920, 380], action: 'turn:trench', label: 'To the excavation' },
          { box: [23, 138, 459, 643], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
        ],
        characters: [{ id: 'nour', x: 1040, feet: 960, height: 600, light: -1 }],
        // The Fossil Thief: a fresh hole near the ropes, and a torn note (appears once Dr. Nour asks for help)
        props: [{ image: 'props/whales-note.png', box: [1310, 620, 1610, 780], walk: [1120, 480, 1780, 880], action: 'case:note', showWhen: 'case-start' }],
      },
      trench: {
        id: 'trench', image: 'views/whales/trench.jpg', left: 'valley', right: 'cliff',
        spots: [
          { box: [1378, 379, 1539, 482], action: 'say:Tiny back legs!|Look near the tail: little leg bones, with a knee and even toes! They were far too small to walk on. Basilosaurus came from land animals whose legs got smaller over millions of years as their families lived more and more in the sea.' },
          { box: [80, 396, 482, 609], action: 'say:The skull and teeth|A long snout full of sharp, pointed teeth at the front and jagged cutting teeth at the back. Basilosaurus hunted fish and even smaller whales.' },
          { box: [482, 333, 1378, 574], action: 'whale:measure' }, // measure the skeleton on the dig plan
          { box: [1091, 603, 1321, 706], action: 'whale:measure' },
          { box: [1424, 505, 1768, 609], action: 'say:Field notebook|Each find gets a number, a sketch, its grid square and its measurements. A fossil without notes loses most of its story.' },
          { box: [11, 637, 367, 827], action: 'say:Sieve and bucket|Sand from the trench is shaken through a sieve so tiny teeth and bones are not lost.' },
        ],
      },
      cliff: {
        id: 'cliff', image: 'views/whales/cliff.jpg', left: 'trench', right: 'valley',
        spots: [
          { box: [1321, 46, 1860, 161], action: 'photo:sanddollar' },
          { box: [1171, 207, 1573, 333], action: 'photo:sharktooth' },
          { box: [620, 247, 907, 396], action: 'photo:snail' },
          { box: [471, 436, 815, 574], action: 'photo:urchin' },
          { box: [1194, 356, 1906, 517], action: 'photo:coral' },
          { box: [1102, 551, 1920, 769], action: 'photo:mangrove' },
          { box: [861, 517, 1085, 873], action: 'whale:cliff' }, // up the ladder: read the rock layers
          { box: [241, 850, 815, 1028], action: 'say:Fossils on the ground|Wadi Al-Hitan is a protected World Heritage Site. Visitors may look, sketch and take photos, but every fossil stays where it is for scientists and future explorers.' },
        ],
      },
    },
  },
  camp: {
    start: 'outside',
    views: {
      // The dig camp at sunset: the pit, the tent and the Clubhouse portal
      outside: {
        id: 'outside', image: 'views/camp/1.jpg', left: 'tent', right: 'tent',
        spots: [
          { box: [300, 460, 1250, 790], action: 'measure' },
          { box: [253, 23, 494, 597], action: 'say:Work light|Bright lights let the team keep working after the sun goes down.' },
          { box: [1015, 330, 1335, 500], action: 'case:crate' }, // supply crates (one is not what it seems)
          { box: [1332, 333, 1516, 482], action: 'say:Water barrels|In the desert, a dig team needs lots of water. Each person drinks about 4 liters a day in the heat!' },
          { box: [1527, 172, 1920, 643], action: 'turn:tent', label: 'Into the finds tent' },
          { box: [11, 103, 327, 425], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
        ],
        characters: [{ id: 'hassan', x: 942, feet: 884, height: 540, light: -1 }],
      },
      // Inside the finds tent: worktable, shelves of fossils
      tent: {
        id: 'tent', image: 'views/camp/2.jpg', left: 'outside', right: 'outside',
        spots: [
          { box: [379, 379, 505, 563], action: 'say:Excavation brushes|Paleontologists dig with small tools and soft brushes, not shovels. Brushing away sand grain by grain keeps fragile fossils from breaking. Your own brushes are in the dig kit.' },
          { box: [1487, 167, 1694, 276], action: 'say:Find number 47: fossil fish|This fish lived in a sea that covered Egypt about 40 million years ago. Fine mud buried it so gently that you can still count its bones! It stays here on the shelf with the team\'s other finds, labeled for study.' },
          { box: [517, 390, 1160, 540], action: 'say:The fossil tray|Ammonites, a trilobite and a crocodile skull, brushed clean and waiting to be studied.' },
          { box: [442, 534, 678, 672], action: 'journal' },
          { box: [69, 103, 270, 735], action: 'turn:outside', label: 'Back outside' },
        ],
        // the dig kit and tape measure to take, and the table where dug-up finds are laid out for review
        props: [
          { image: 'props/camp/collection-table.png', box: [1300, 681, 1900, 1012], action: 'finds-table' },
          // Dr. Selim's expedition chest, pulled out from under the worktable (3D renders): padlocked, then open with
          // the field radio and canteen inside, then empty once both are taken. Hold the Expedition Key and click it.
          { image: 'props/camp/chest-closed.png', box: [722, 616, 1147, 925], walk: [640, 560, 1230, 960], action: 'trunk',
            stages: [{ flag: 'trunk-unlocked', image: 'props/camp/chest-gear.png' }, { flag: 'trunk-emptied', image: 'props/camp/chest-empty.png' }] },
          { image: 'props/camp/kit-prop.png', box: [990, 815, 1270, 1069], action: 'kit', hideWhen: 'dig-kit' },
          // Dr. Hassan's wall calendar (March 18: MEET V.)
          { image: 'props/camp/calendar.png', box: [398, 108, 518, 259], walk: [280, 40, 820, 460], action: 'case:calendar' },
          { image: 'props/camp/tape-prop.png', box: [1330, 682, 1380, 742], walk: [1290, 560, 1910, 1020], action: 'artifact:tape-measure', hideFound: 'tape-measure' },
        ],
      },
    },
  },
  river: {
    start: 'bow',
    views: {
      // The bow of Captain Ramses' boat
      bow: {
        id: 'bow', image: 'views/boat/1.jpg', left: 'bank', right: 'bank',
        spots: [
          { box: [0, 505, 390, 988], action: 'artifact:fishing-net' },
          { box: [666, 0, 804, 735], action: 'say:Mast and sail|The sail catches the wind that blows from the north, so the boat can sail south, upstream against the current.' },
          { box: [1252, 350, 1315, 390], action: 'say:A pyramid far away|Can you spot a pyramid on the horizon? The Nile was the highway of ancient Egypt.' },
          { box: [459, 632, 723, 861], action: 'say:Woven basket|Baskets were woven from palm leaves and reeds that grew by the river.' },
        ],
        characters: [{ id: 'ramses', x: 1435, feet: 1011, height: 643, light: 1 }],
      },
      // Looking at the riverbank: the nilometer, shaduf and fields
      bank: {
        id: 'bank', image: 'views/boat/2.jpg', left: 'bow', right: 'bow',
        spots: [
          { box: [1481, 115, 1682, 649], action: 'artifact:nilometer' },
          { box: [620, 92, 1045, 425], action: 'artifact:shaduf' },
          { box: [327, 379, 700, 804], action: 'artifact:steering-oar' },
          { box: [643, 643, 1435, 1079], action: 'artifact:papyrus-reeds' },
          { box: [69, 138, 333, 413], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
          { box: [643, 264, 1493, 390], action: 'say:Wheat fields|The yearly flood left rich black mud on the fields, perfect for growing wheat.' },
        ],
      },
    },
  },
  pyramid: {
    start: 'site',
    views: {
      // The pyramid worksite: ramp, sledge and the golden capstone
      site: {
        id: 'site', image: 'views/pyramid/1.jpg', left: 'entrance', right: 'entrance',
        spots: [
          { box: [17, 551, 522, 827], action: 'artifact:limestone-block' },
          { box: [1039, 574, 1315, 735], action: 'artifact:pyramidion' },
          { box: [1108, 735, 1280, 804], action: 'artifact:copper-chisel' },
          { box: [1280, 718, 1539, 804], action: 'artifact:cubit-rod' },
          { box: [792, 0, 1711, 218], action: 'artifact:casing-stone' },
          { box: [0, 126, 781, 551], action: 'say:The ramp|Workers dragged blocks up long mud-brick ramps. A long, gentle ramp needs less pushing force than a steep one.' },
          { box: [1608, 23, 1920, 792], action: 'portal:treehouse', label: 'Back to the Clubhouse' },
        ],
        characters: [{ id: 'senenmut', x: 735, feet: 976, height: 643, light: -1 }],
      },
      // The tomb entrance between two Anubis statues
      entrance: {
        id: 'entrance', image: 'views/pyramid/2.jpg', left: 'site', right: 'site',
        spots: [
          { box: [884, 276, 1194, 723], action: 'portal:tomb', label: "Enter the Pharaoh's Tomb" },
          { box: [218, 184, 517, 735], action: 'say:Anubis guardians|Statues of Anubis, the jackal god, guarded the way into tombs.' },
          { box: [1527, 126, 1837, 735], action: 'say:Anubis guardians|Statues of Anubis, the jackal god, guarded the way into tombs.' },
          { box: [735, 471, 1309, 723], action: 'say:Fire torches|Flames need oxygen from the air to keep burning.' },
        ],
      },
    },
  },
};
