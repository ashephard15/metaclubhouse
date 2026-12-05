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
      hall: {
        id: 'hall', image: 'views/tomb/hall.jpg', left: 'left', right: 'right',
        spots: [
          { box: [592, 0, 1333, 727], action: 'mystery:sarcophagus', label: 'Golden sarcophagus' },
          { box: [0, 0, 300, 560], action: 'say:Anubis|Anubis, the jackal god, guarded tombs and the dead. Two statues of him watch over the sarcophagus.' },
          { box: [1620, 0, 1920, 560], action: 'say:Anubis|Anubis, the jackal god, guarded tombs and the dead. Two statues of him watch over the sarcophagus.' },
        ],
        characters: [{ id: 'meritamun', x: 430, feet: 1040, height: 720 }],
      },
      left: {
        id: 'left', image: 'views/tomb/left.jpg', left: 'back', right: 'hall',
        spots: [
          { box: [0, 0, 700, 400], action: 'mystery:wall', label: 'Wall of the gods' },
          { box: [1062, 413, 1673, 943], action: 'mystery:table', label: 'Offering table' },
          { box: [0, 425, 806, 1080], action: 'say:A chest of gold|Pharaohs were buried with gold, jewelry and everyday things they would need in the afterlife.' },
        ],
      },
      right: {
        id: 'right', image: 'views/tomb/right.jpg', left: 'hall', right: 'back',
        spots: [
          { box: [964, 275, 1771, 791], action: 'mystery:jars', label: 'Canopic jars' },
          { box: [0, 420, 520, 1000], action: 'say:Scroll table|Scrolls of papyrus held prayers and spells to help the pharaoh on his journey to the afterlife.' },
        ],
      },
      back: {
        id: 'back', image: 'views/tomb/back.jpg', left: 'right', right: 'left',
        spots: [
          { box: [792, 7, 1409, 954], action: 'portal:pyramid', label: 'Corridor back outside' },
          { box: [0, 579, 701, 1080], action: 'say:Chest of scrolls|More papyrus scrolls, packed for the long journey through the afterlife.' },
        ],
      },
    },
  },
};
