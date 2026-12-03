import type { ZoneId } from '../data/artifacts';
import { SPAWN } from './zones';

/**
 * Scene layouts. Instead of hand-placed coordinates, each zone lists its objects in
 * left-to-right order with the floor width each one needs. They are spaced evenly in an
 * arc around the arrival point so nothing overlaps, and each side of the arc stops short
 * of the painted portal/doorway straight ahead so the way through stays clear.
 *
 * Angles are degrees from straight ahead at arrival (negative = left, positive = right).
 */
interface ArcLayout {
  kind: 'arc';
  radius: number;
  /** Clear window straight ahead (degrees each side of 0) kept free for a portal/doorway. */
  clear: number;
  /** Gap between neighbours along the arc (metres). */
  gap: number;
  /** Items left of the clear window, listed outermost-left first. */
  left: [id: string, width: number][];
  /** Items right of the clear window, listed nearest-centre first. */
  right: [id: string, width: number][];
  /** Decoration on an outer ring behind the main arc: [id, degrees]. */
  decor?: [id: string, deg: number][];
  decorRadius?: number;
}

/** Hand-designed stations: id -> [degrees right of straight ahead at arrival, metres from arrival point]. */
interface PolarLayout {
  kind: 'polar';
  at: Record<string, [deg: number, r: number]>;
}

interface FixedLayout {
  kind: 'fixed';
  /** Explicit floor positions [x, z] for narrow spaces like the boat deck. */
  at: Record<string, [number, number]>;
}

export const LAYOUTS: Partial<Record<ZoneId, ArcLayout | FixedLayout | PolarLayout>> = {
  // Market goods on the market (left) side, writing and river things toward the Nile (right).
  egypt: {
    kind: 'arc', radius: 5.4, clear: 18, gap: 0.55,
    left: [['egypt-welcome', 1.4], ['bastet-statue', 1.0], ['nefertiti', 0.9], ['golden-scarab', 0.9], ['canopic-jar', 0.9]],
    right: [['ankh', 0.9], ['eye-of-ra', 0.9], ['papyrus-scroll', 0.9], ['thoth', 0.9], ['hieroglyphic-tablet', 1.2], ['nile-discovery', 1.6], ['egypt-guide', 1.6]],
    decorRadius: 7.6, decor: [['sphinx-statue', -112], ['amun-ram', -132], ['pharaoh-plaque', -79], ['travertine-jar', -46], ['cosmetic-pot', -61]],
  },
  // Fossil stands around the pavilion; the arch back home stays clear ahead.
  nile: {
    kind: 'arc', radius: 3.8, clear: 16, gap: 0.9,
    left: [['dig-basket', 0.9], ['ammonite', 1.0], ['croc-skull', 1.0]],
    right: [['trilobite', 1.0], ['whale-tooth', 1.0]],
    decorRadius: 4.8, decor: [['ox-skull', -95], ['exiteloceras', 98], ['coltraneia', -120], ['work-table', -145]],
  },
  // On the deck: two rows along the rails, steering oar at the stern beside the way home.
  river: {
    kind: 'fixed',
    at: {
      'river-welcome': [-2.2, 4.2],
      nilometer: [-2.2, 1.0],
      shaduf: [2.3, 0.4],
      'papyrus-reeds': [-1.6, -1.8],
      'fishing-net': [1.3, -2.6],
      'steering-oar': [2.0, 6.2],
      'zawada-vessel': [2.5, 3.6],
      'wicker-basket': [-2.3, 3.0],
      'groove-pot': [2.6, 2.8],
    },
  },
  // Building tools and stones either side of the path to the doorway.
  pyramid: {
    kind: 'arc', radius: 4.0, clear: 18, gap: 0.7,
    left: [['pyramid-welcome', 1.4], ['limestone-block', 1.1], ['cubit-rod', 0.9]],
    right: [['copper-chisel', 0.9], ['casing-stone', 0.9], ['pyramidion', 1.1]],
    decorRadius: 6.4, decor: [['stela-khentika', -63], ['benben', -36], ['glyph-pyramid', 60], ['boulder', 92], ['succulent-1', -92], ['succulent-2', 118], ['boulder-03', -112], ['searsia-bush', 138], ['quiver-tree', 76]],
  },
  // Pharaoh's Tomb, designed as a walk-through:
  //  - Arrival: the Golden Sarcophagus is the single focal point, straight ahead before the throne.
  //  - Throne steps: the king's statue and Tutankhamun's dagger flank the sarcophagus.
  //  - Right wing (painted canopic chest): "Preparing for the afterlife" - canopic jar + treasure chest.
  //  - Left wing (painted offering shelf): "Feeding the spirit" - offering table + ushabti helpers.
  //  - Back of the room on the way out: cat mummy; Osiris and Isis guard the exit corridor.
  tomb: {
    kind: 'polar',
    at: {
      sarcophagus: [0, 3.0],
      'pharaoh-statue': [28, 4.3],
      'meteorite-dagger': [-28, 4.1],
      'canopic-set': [78, 3.9],
      'treasure-chest': [108, 4.0],
      'gold-sarcophagus-2': [138, 4.6],
      'offering-table': [-72, 3.8],
      ushabti: [-104, 3.7],
      'cat-mummy': [-138, 3.5],
      osiris: [-160, 4.6],
      isis: [160, 4.6],
      sekhmet: [-48, 5.6],
      anubis: [52, 5.4],
    },
  },
};

/** Floor position [x, z] for each laid-out id in a zone. */
export function layoutPositions(zone: ZoneId): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  const L = LAYOUTS[zone];
  if (!L) return out;
  if (L.kind === 'polar') {
    for (const [id, [deg, r]] of Object.entries(L.at)) {
      const a = (deg * Math.PI) / 180;
      out.set(id, [SPAWN.x + Math.sin(a) * r, SPAWN.z - Math.cos(a) * r]);
    }
    return out;
  }
  if (L.kind === 'fixed') {
    for (const [id, p] of Object.entries(L.at)) out.set(id, p);
    return out;
  }
  const put = (id: string, deg: number) => {
    const a = (deg * Math.PI) / 180;
    out.set(id, [SPAWN.x + Math.sin(a) * L.radius, SPAWN.z - Math.cos(a) * L.radius]);
  };
  const toDeg = (m: number) => (m / L.radius) * (180 / Math.PI);
  for (const [id, deg] of L.decor ?? []) {
    const a = (deg * Math.PI) / 180, R = L.decorRadius ?? L.radius + 2;
    out.set(id, [SPAWN.x + Math.sin(a) * R, SPAWN.z - Math.cos(a) * R]);
  }
  if (L.clear === 0) {
    // One continuous arc centred straight ahead (centre item is the first of `right`)
    const all = [...L.left, ...L.right];
    const centre = L.left.length;
    let edge = 0;
    const centres: number[] = [];
    all.forEach(([, w], i) => { centres[i] = edge + w / 2; edge += w + L.gap; });
    const offset = centres[centre];
    all.forEach(([id], i) => put(id, toDeg(centres[i] - offset)));
    return out;
  }
  // Right side: march outward from the clear window
  let edge = L.clear;
  for (const [id, w] of L.right) { put(id, edge + toDeg(w / 2)); edge += toDeg(w + L.gap); }
  // Left side: listed outermost first, so march from the window outward in reverse
  edge = -L.clear;
  for (const [id, w] of [...L.left].reverse()) { put(id, edge - toDeg(w / 2)); edge -= toDeg(w + L.gap); }
  return out;
}
