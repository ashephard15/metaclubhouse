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
export interface ViewProp { image: string; /** Picture used once `openFlag` is known (e.g. an opened cabinet). */ /** Gone once this flag is known, or once this treasure is in the backpack (taken away). */ hideWhen?: string; hideFound?: string; /** Later pictures, each shown once its flag is known (the last known one wins), e.g. an opened cabinet. */ stages?: { flag: string; image: string }[]; /** Area to walk up to when clicked (default: box). */ walk?: [number, number, number, number]; box: [number, number, number, number]; action?: string; screen?: { for: string; corners: [number, number][] } }
export interface SceneView {
  id: string;
  image: string;
  left?: string;
  right?: string;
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
        id: 'hall', image: 'views/tomb/hall.jpg', left: 'left', right: 'right',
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
        id: 'left', image: 'views/tomb/left.jpg', left: 'back', right: 'hall',
        spots: [
          { box: [310, 11, 896, 379], action: 'mystery:wall', label: 'Wall of the gods' },
          { box: [413, 367, 735, 580], action: 'mystery:jars', label: 'Canopic jars' },
          { box: [528, 666, 850, 838], action: 'say:Treasure chest|A chest strung with beads and a golden ankh, the symbol of life.' },
        ],
      },
      // Right: the feather fan, scroll table and a way out
      right: {
        id: 'right', image: 'views/tomb/right.jpg', left: 'hall', right: 'back',
        spots: [
          { box: [138, 287, 310, 792], action: 'portal:pyramid', label: 'Passage back outside' },
          { box: [655, 580, 953, 850], action: 'say:Scroll table|Scrolls of papyrus held prayers and spells to help the pharaoh on his journey to the afterlife.' },
          { box: [637, 287, 878, 574], action: 'say:Ostrich-feather fan|Servants fanned the pharaoh with fans like this. It was buried so he would stay cool in the afterlife!' },
        ],
      },
      // Behind: the offering shrine with its locked chest
      back: {
        id: 'back', image: 'views/tomb/back.jpg', left: 'right', right: 'left',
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
  camp: {
    start: 'outside',
    views: {
      // The dig camp at sunset: the pit, the tent and the Clubhouse portal
      outside: {
        id: 'outside', image: 'views/camp/1.jpg', left: 'tent', right: 'tent',
        spots: [
          { box: [300, 460, 1250, 790], action: 'measure' },
          { box: [253, 23, 494, 597], action: 'say:Work light|Bright lights let the team keep working after the sun goes down.' },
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
          { box: [770, 662, 1058, 858], action: 'trunk' }, // Dr. Selim's expedition trunk under the worktable
          { box: [69, 103, 270, 735], action: 'turn:outside', label: 'Back outside' },
        ],
        // the dig kit and tape measure to take, and the table where dug-up finds are laid out for review
        props: [
          { image: 'props/camp/collection-table.png', box: [1300, 681, 1900, 1012], action: 'finds-table' },
          { image: 'props/camp/kit-prop.png', box: [760, 790, 1060, 1062], action: 'kit', hideWhen: 'dig-kit' },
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
