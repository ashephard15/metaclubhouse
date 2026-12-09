import type { ZoneId } from './artifacts';

/**
 * Flat scene pictures (2D, like the Nancy Drew games): each place is a set of views you click between.
 * Pictures are 1920 × 1080 in public/assets/views/<zone>/. Boxes are in those pixels.
 * Actions: 'mystery:<step>' opens a clue close-up, 'turn:<view>' looks another way,
 * 'portal:<zone>' leaves, 'say:<title>|<text>' shows a note.
 */
export interface ViewSpot { box: [number, number, number, number]; action: string; label?: string }
export interface ViewCharacter { id: string; x: number; feet: number; height: number }
export interface SceneView {
  id: string;
  image: string;
  left?: string;
  right?: string;
  spots: ViewSpot[];
  characters?: ViewCharacter[];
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
        characters: [{ id: 'meritamun', x: 540, feet: 1011, height: 700 }],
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
};
