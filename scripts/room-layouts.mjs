/**
 * Room layouts — the single source of truth for every room type's interior.
 *
 * The 2D floor plans (scripts/generate-placeholders.mjs) and the 3D rooms that the
 * 360° panoramas are rendered from (scripts/blender/render_rooms.py, via
 * assets-src/rooms/layouts.json) are both built from these numbers, so the tour
 * and the plan cannot disagree: a door drawn on the plan is the door you walk
 * through in the panorama.
 *
 * Units: metres. x runs east from the room's west wall, y runs south from its
 * north wall (the plan's orientation: north up). Mirror-image slots (the suite at
 * the other end of a wing) are drawn and toured as the mirror image of these.
 *
 * Items
 *   wall      { a:[x,y], b:[x,y] }                     interior partition
 *   door      { id, hinge:[x,y], along, into, w, entry } a swing door in a wall (along: closed-leaf direction,
 *                                                      into: side it swings to; n | s | e | w)
 *   opening   { id, a:[x,y], b:[x,y] }                 a doorless gap in a wall
 *   glass     { side, from, to, sill, slider:[a,b] }    glazing in an exterior wall (from/to along that wall)
 *   floor     { x0,y0,x1,y1, mat }                     a different floor finish (bathrooms)
 *   furniture { type, ... }                            see FURNITURE_TYPES below
 *   spots     { id, label, at:[x,y], bearing, yaw, links:[{ to, via }], marks:[{ label, via }] }
 *             360° viewpoints; `via` names the door/opening the link walks through (its centre is
 *             where the marker sits). bearing = compass heading of the panorama's centre.
 */

export const PX_PER_M = 25; // plan drawing scale (the plan's scale bar)
export const CEILING = 3.0;
export const DOOR_HEAD = 2.25;

export const FURNITURE_TYPES = [
  'bed', 'nightstand', 'wardrobe', 'sofa', 'armchair', 'lounge_chair', 'coffee_table', 'side_table', 'dining_table',
  'console', 'tv_console', 'desk', 'chair', 'rug', 'vanity', 'bathtub', 'shower', 'toilet', 'kitchen_run', 'island',
  'stool', 'bench', 'plant', 'outdoor_set', 'lounger', 'pendant',
];

const S = (...a) => a; // tuple helper for readability

export const LAYOUTS = {
  /* ------------------------------------------------------------------ */
  'deluxe-balcony': {
    w: 6.0,
    h: 6.0,
    exterior: { s: 'balcony' }, // north: corridor (entry); east/west: neighbours
    outdoor: { side: 's', depth: 1.6, kind: 'balcony' },
    items: [
      // bathroom (north-west)
      { t: 'wall', a: S(2.7, 0), b: S(2.7, 2.6) },
      { t: 'wall', a: S(0, 2.6), b: S(2.7, 2.6) },
      { t: 'door', id: 'bath', hinge: S(2.7, 1.0), along: 's', into: 'w', w: 0.8 },
      { t: 'floor', x0: 0, y0: 0, x1: 2.7, y1: 2.6, mat: 'marble' },
      { t: 'vanity', x0: 0.9, y0: 0, x1: 2.3, y1: 0.55, face: 's', basins: 2 },
      { t: 'shower', x0: 0, y0: 0, x1: 0.95, y1: 1.3, glass: 'x1' },
      { t: 'bathtub', x0: 0.05, y0: 1.85, x1: 1.75, y1: 2.55 },
      { t: 'toilet', at: S(2.35, 2.25), face: 'w' },
      // entry from the corridor + wardrobe
      { t: 'door', id: 'entry', hinge: S(4.0, 0), along: 'e', into: 's', w: 0.9, entry: true },
      { t: 'wardrobe', x0: 5.4, y0: 0.15, x1: 6.0, y1: 2.4 },
      // bedroom
      { t: 'glass', side: 's', from: 0.2, to: 5.8, sill: 0, slider: S(3.6, 5.0) },
      { t: 'bed', x0: 0, y0: 3.1, x1: 2.15, y1: 5.1, head: 'w' },
      { t: 'nightstand', at: S(0.25, 2.85) },
      { t: 'nightstand', at: S(0.25, 5.35) },
      { t: 'rug', x0: 0.8, y0: 2.85, x1: 3.6, y1: 5.4 },
      { t: 'tv_console', x0: 5.6, y0: 3.0, x1: 6.0, y1: 5.0, face: 'w', tv: true },
      { t: 'lounge_chair', at: S(4.7, 5.0), yaw: 210 },
      { t: 'side_table', at: S(5.4, 5.55), r: 0.24, h: 0.5 },
      { t: 'plant', at: S(0.4, 5.75), size: 1.1, model: 'potted_plant_02' },
      // balcony (outside the south glass)
      { t: 'outdoor_set', at: S(1.7, 6.8), yaw: 0 },
      { t: 'plant', at: S(5.5, 7.2), size: 0.9, model: 'potted_plant_01' },
    ],
    tags: [{ at: S(1.35, 1.6), text: 'BATH' }, { at: S(3.9, 4.8), text: 'BEDROOM' }, { at: S(3.4, 7.4), text: 'BALCONY' }],
    spots: [
      { id: 'bedroom', label: 'Bedroom', at: S(3.6, 3.5), bearing: 180, yaw: 0, links: [{ to: 'balcony', via: 'slider' }, { to: 'bathroom', via: 'bath' }], marks: [{ label: 'Entrance', via: 'entry' }] },
      { id: 'balcony', label: 'Balcony', at: S(4.6, 6.85), bearing: 180, yaw: 0, links: [{ to: 'bedroom', via: 'slider' }] },
      { id: 'bathroom', label: 'Bathroom', at: S(1.7, 1.35), bearing: 0, yaw: 0, exposure: 0.6, links: [{ to: 'bedroom', via: 'bath' }] },
    ],
    hero: { at: S(5.4, 2.7), look: S(0.6, 4.7), lens: 15, window: 's' },
    start: 'bedroom',
  },

  /* ------------------------------------------------------------------ */
  'valley-room': {
    w: 6.0,
    h: 6.0,
    exterior: { n: 'window' }, // south: corridor (entry)
    items: [
      // bathroom (south-west, windowless)
      { t: 'wall', a: S(2.6, 3.7), b: S(2.6, 6.0) },
      { t: 'wall', a: S(0, 3.7), b: S(2.6, 3.7) },
      { t: 'door', id: 'bath', hinge: S(2.6, 4.2), along: 's', into: 'w', w: 0.8 },
      { t: 'floor', x0: 0, y0: 3.7, x1: 2.6, y1: 6.0, mat: 'marble' },
      { t: 'shower', x0: 0, y0: 3.7, x1: 1.05, y1: 4.95, glass: 'x1' },
      { t: 'vanity', x0: 0.15, y0: 5.45, x1: 1.65, y1: 6.0, face: 'n', basins: 1 },
      { t: 'toilet', at: S(2.15, 5.65), face: 'n' },
      // entry from the corridor, wardrobe beside it
      { t: 'door', id: 'entry', hinge: S(3.0, 6.0), along: 'e', into: 'n', w: 0.9, entry: true },
      { t: 'wardrobe', x0: 4.3, y0: 5.4, x1: 5.85, y1: 6.0 },
      // bedroom with the window seat onto the valley
      { t: 'glass', side: 'n', from: 0.4, to: 5.6, sill: 0.45 },
      { t: 'bench', x0: 0.5, y0: 0, x1: 5.5, y1: 0.55, h: 0.45 },
      { t: 'bed', x0: 0, y0: 1.2, x1: 2.15, y1: 3.2, head: 'w' },
      { t: 'nightstand', at: S(0.25, 0.95) },
      { t: 'nightstand', at: S(0.25, 3.45) },
      { t: 'rug', x0: 0.8, y0: 0.95, x1: 3.5, y1: 3.45 },
      { t: 'desk', x0: 5.4, y0: 1.4, x1: 6.0, y1: 2.8, face: 'w' },
      { t: 'chair', at: S(4.95, 2.1), face: 'e' },
      { t: 'lounge_chair', at: S(4.3, 1.05), yaw: 30 },
      { t: 'plant', at: S(5.6, 0.95), size: 1.0, model: 'potted_plant_02' },
    ],
    tags: [{ at: S(1.75, 5.15), text: 'BATH' }, { at: S(3.2, 3.35), text: 'BEDROOM' }],
    spots: [
      { id: 'bedroom', label: 'Bedroom', at: S(3.5, 2.3), bearing: 0, yaw: 0, links: [{ to: 'bathroom', via: 'bath' }], marks: [{ label: 'Entrance', via: 'entry' }] },
      { id: 'bathroom', label: 'Bathroom', at: S(1.5, 4.75), bearing: 90, yaw: 0, exposure: 0.6, links: [{ to: 'bedroom', via: 'bath' }] },
    ],
    hero: { at: S(5.1, 4.7), look: S(0.9, 1.0), lens: 15, window: 'n' },
    start: 'bedroom',
  },

  /* ------------------------------------------------------------------ */
  'corner-suite': {
    w: 6.8,
    h: 13.6,
    exterior: { n: 'window', w: 'glass', s: 'glass' }, // east: neighbours + the corridor end (entry)
    items: [
      // bathroom (north-east, window over the tub)
      { t: 'wall', a: S(4.4, 0), b: S(4.4, 6.0) },
      { t: 'wall', a: S(4.4, 3.4), b: S(6.8, 3.4) },
      { t: 'door', id: 'bath', hinge: S(5.0, 3.4), along: 'e', into: 'n', w: 0.8 },
      { t: 'floor', x0: 4.4, y0: 0, x1: 6.8, y1: 3.4, mat: 'marble' },
      { t: 'glass', side: 'n', from: 4.8, to: 6.4, sill: 0.6 },
      { t: 'bathtub', x0: 4.7, y0: 0.12, x1: 6.5, y1: 0.92 },
      { t: 'vanity', x0: 4.4, y0: 1.2, x1: 4.95, y1: 2.8, face: 'e', basins: 2 },
      { t: 'shower', x0: 5.8, y0: 1.3, x1: 6.8, y1: 3.3, glass: 'x0' },
      { t: 'toilet', at: S(4.72, 3.08), face: 'e' },
      // dressing room (walk-through from the bedroom to the bathroom)
      { t: 'wall', a: S(4.4, 5.6), b: S(6.8, 5.6) },
      { t: 'opening', id: 'dressing', a: S(4.4, 3.95), b: S(4.4, 4.95) },
      { t: 'wardrobe', x0: 4.55, y0: 5.0, x1: 6.7, y1: 5.6 },
      { t: 'wardrobe', x0: 6.2, y0: 3.45, x1: 6.8, y1: 5.0 },
      // bedroom (north-west, glass to the west, solid headboard wall to the north)
      { t: 'wall', a: S(0, 6.0), b: S(4.4, 6.0) },
      { t: 'door', id: 'bed', hinge: S(2.9, 6.0), along: 'e', into: 'n', w: 0.9 },
      { t: 'glass', side: 'w', from: 0.5, to: 5.6, sill: 0 },
      { t: 'bed', x0: 1.2, y0: 0, x1: 3.2, y1: 2.15, head: 'n' },
      { t: 'nightstand', at: S(0.95, 0.25) },
      { t: 'nightstand', at: S(3.45, 0.25) },
      { t: 'rug', x0: 0.8, y0: 1.0, x1: 3.6, y1: 3.4 },
      { t: 'tv_console', x0: 0.6, y0: 5.6, x1: 2.6, y1: 6.0, face: 'n', tv: true },
      { t: 'lounge_chair', at: S(0.85, 4.4), yaw: 60 },
      // entry hall (from the end of the corridor), open to the living room
      { t: 'door', id: 'entry', hinge: S(6.8, 6.3), along: 's', into: 'w', w: 0.95, entry: true },
      { t: 'console', x0: 4.6, y0: 5.62, x1: 6.2, y1: 6.0, h: 0.8 },
      { t: 'plant', at: S(6.45, 7.65), size: 1.2, model: 'potted_plant_02' },
      // living room: corner glazing south + west
      { t: 'glass', side: 'w', from: 6.4, to: 13.4, sill: 0 },
      { t: 'glass', side: 's', from: 0.2, to: 6.6, sill: 0 },
      { t: 'dining_table', x0: 0.7, y0: 6.6, x1: 2.5, y1: 7.6, chairs: 6 },
      { t: 'pendant', at: S(1.6, 7.1) },
      { t: 'sofa', x0: 1.4, y0: 9.0, x1: 4.4, y1: 9.95, face: 's' },
      { t: 'coffee_table', at: S(2.9, 10.9), r: 0.5, h: 0.38 },
      { t: 'armchair', at: S(1.7, 12.4), face: 'n' },
      { t: 'armchair', at: S(4.1, 12.4), face: 'n' },
      { t: 'rug', x0: 1.0, y0: 9.5, x1: 5.0, y1: 12.9 },
      { t: 'console', x0: 6.4, y0: 8.6, x1: 6.8, y1: 12.0, h: 0.6, tv: true, face: 'w' },
      { t: 'plant', at: S(0.5, 13.1), size: 1.4, model: 'potted_plant_02' },
      { t: 'plant', at: S(6.3, 13.1), size: 0.9, model: 'potted_plant_01' },
    ],
    tags: [{ at: S(2.3, 4.95), text: 'BEDROOM' }, { at: S(5.5, 3.95), text: 'DRESSING', size: 6 }, { at: S(5.55, 1.45), text: 'BATH', size: 6 }, { at: S(5.6, 7.45), text: 'ENTRY', size: 6 }, { at: S(4.9, 11.2), text: 'LIVING' }],
    spots: [
      { id: 'living', label: 'Living room', at: S(3.1, 8.3), bearing: 210, yaw: 0, links: [{ to: 'bedroom', via: 'bed' }, { to: 'entrance', via: null }] },
      { id: 'entrance', label: 'Entrance hall', at: S(5.6, 6.9), bearing: 250, yaw: 0, links: [{ to: 'living', via: null }, { to: 'bedroom', via: 'bed' }], marks: [{ label: 'Front door', via: 'entry' }] },
      { id: 'bedroom', label: 'Bedroom', at: S(2.3, 3.7), bearing: 0, yaw: 0, links: [{ to: 'living', via: 'bed' }, { to: 'dressing', via: 'dressing' }] },
      { id: 'dressing', label: 'Dressing room', at: S(5.4, 4.45), bearing: 90, yaw: 0, exposure: 0.35, links: [{ to: 'bedroom', via: 'dressing' }, { to: 'bathroom', via: 'bath' }] },
      { id: 'bathroom', label: 'Bathroom', at: S(5.4, 2.0), bearing: 0, yaw: 0, links: [{ to: 'dressing', via: 'bath' }] },
    ],
    hero: { at: S(6.25, 12.95), look: S(0.8, 7.2), lens: 16, window: 'w' },
    start: 'living',
  },

  /* ------------------------------------------------------------------ */
  'sky-suite': {
    w: 18.0,
    h: 13.6,
    exterior: { n: 'glass', w: 'glass', s: 'terrace' }, // east: lift core + lobby (entry)
    outdoor: { side: 's', depth: 3.6, kind: 'terrace' },
    items: [
      // bathroom (north-west)
      { t: 'wall', a: S(5.2, 0), b: S(5.2, 4.0) },
      { t: 'wall', a: S(0, 4.0), b: S(7.6, 4.0) },
      { t: 'door', id: 'bath', hinge: S(2.2, 4.0), along: 'e', into: 'n', w: 0.85 },
      { t: 'floor', x0: 0, y0: 0, x1: 5.2, y1: 4.0, mat: 'marble' },
      { t: 'glass', side: 'n', from: 0.8, to: 4.6, sill: 0.5 },
      { t: 'bathtub', x0: 1.2, y0: 0.15, x1: 3.2, y1: 0.95 },
      { t: 'shower', x0: 0, y0: 0.2, x1: 1.2, y1: 2.2, glass: 'x1' },
      { t: 'vanity', x0: 4.65, y0: 0.8, x1: 5.2, y1: 3.2, face: 'w', basins: 2 },
      { t: 'toilet', at: S(4.85, 3.6), face: 'w' },
      // walk-in wardrobe
      { t: 'wall', a: S(7.6, 0), b: S(7.6, 9.0) },
      { t: 'opening', id: 'walkin', a: S(5.8, 4.0), b: S(6.9, 4.0) },
      { t: 'wardrobe', x0: 5.3, y0: 0, x1: 7.5, y1: 0.6 },
      { t: 'wardrobe', x0: 7.0, y0: 0.6, x1: 7.6, y1: 3.9 },
      { t: 'island', x0: 5.9, y0: 1.6, x1: 6.7, y1: 2.6, h: 0.9 },
      // bedroom (west, glass to the roof terrace, headboard on the east wall)
      { t: 'wall', a: S(0, 9.0), b: S(7.6, 9.0) },
      { t: 'door', id: 'bed', hinge: S(2.4, 9.0), along: 'e', into: 'n', w: 0.95 },
      { t: 'glass', side: 'w', from: 4.4, to: 8.6, sill: 0 },
      { t: 'bed', x0: 5.4, y0: 5.5, x1: 7.6, y1: 7.6, head: 'e' },
      { t: 'nightstand', at: S(7.35, 5.25) },
      { t: 'nightstand', at: S(7.35, 7.85) },
      { t: 'rug', x0: 3.9, y0: 5.0, x1: 7.0, y1: 8.1 },
      { t: 'lounge_chair', at: S(0.9, 5.1), yaw: 120 },
      { t: 'side_table', at: S(0.8, 5.9), r: 0.24, h: 0.5 },
      { t: 'bench', x0: 4.6, y0: 5.8, x1: 5.1, y1: 7.3, h: 0.45 },
      // kitchen along the bedroom wall, island with stools
      { t: 'kitchen_run', x0: 7.6, y0: 4.4, x1: 8.25, y1: 8.6, face: 'e' },
      { t: 'island', x0: 9.6, y0: 6.0, x1: 12.6, y1: 7.0, h: 0.92, kitchen: true },
      { t: 'stool', at: S(10.0, 7.45) },
      { t: 'stool', at: S(10.75, 7.45) },
      { t: 'stool', at: S(11.5, 7.45) },
      { t: 'stool', at: S(12.25, 7.45) },
      // media lounge onto the valley (north glass)
      { t: 'glass', side: 'n', from: 8.0, to: 17.6, sill: 0 },
      { t: 'sofa', x0: 10.0, y0: 2.4, x1: 14.0, y1: 3.4, face: 'n' },
      { t: 'coffee_table', at: S(12.0, 1.45), r: 0.55, h: 0.36 },
      { t: 'armchair', at: S(9.1, 1.4), face: 'e' },
      { t: 'armchair', at: S(14.9, 1.4), face: 'w' },
      { t: 'rug', x0: 8.6, y0: 0.5, x1: 15.4, y1: 3.8 },
      // entry from the lift lobby
      { t: 'door', id: 'entry', hinge: S(18.0, 6.3), along: 's', into: 'w', w: 0.95, entry: true },
      { t: 'console', x0: 16.2, y0: 8.6, x1: 17.8, y1: 9.0, h: 0.8 },
      { t: 'plant', at: S(17.5, 5.6), size: 1.3, model: 'potted_plant_02' },
      // living + dining onto the terrace (south) and the west roof terrace
      { t: 'glass', side: 'w', from: 9.4, to: 13.4, sill: 0 },
      { t: 'glass', side: 's', from: 0.3, to: 17.7, sill: 0, slider: S(5.0, 7.0) },
      { t: 'dining_table', x0: 1.0, y0: 10.4, x1: 3.4, y1: 11.5, chairs: 6 },
      { t: 'pendant', at: S(2.2, 10.95) },
      { t: 'sofa', x0: 5.0, y0: 10.0, x1: 9.0, y1: 11.0, face: 's' },
      { t: 'coffee_table', at: S(7.0, 12.0), r: 0.6, h: 0.36 },
      { t: 'armchair', at: S(10.0, 12.1), face: 'w' },
      { t: 'rug', x0: 4.6, y0: 10.5, x1: 10.6, y1: 13.2 },
      { t: 'lounge_chair', at: S(15.4, 11.2), yaw: 200 },
      { t: 'lounge_chair', at: S(16.8, 11.4), yaw: 160 },
      { t: 'side_table', at: S(16.1, 12.0), r: 0.26, h: 0.5 },
      { t: 'plant', at: S(13.6, 13.1), size: 1.5, model: 'potted_plant_02' },
      { t: 'plant', at: S(0.5, 13.1), size: 1.2, model: 'potted_plant_01' },
      // roof terrace (outside the south glass)
      { t: 'outdoor_set', at: S(2.6, 15.4), yaw: 0 },
      { t: 'lounger', x0: 9.0, y0: 14.3, x1: 9.75, y1: 16.3 },
      { t: 'lounger', x0: 10.3, y0: 14.3, x1: 11.05, y1: 16.3 },
      { t: 'plant', at: S(13.5, 14.2), size: 1.4, model: 'potted_plant_02' },
      { t: 'plant', at: S(16.8, 16.4), size: 1.6, model: 'potted_plant_02' },
    ],
    tags: [{ at: S(3.6, 2.7), text: 'BATH' }, { at: S(6.3, 3.4), text: 'WALK-IN', size: 6 }, { at: S(1.6, 7.4), text: 'BEDROOM' }, { at: S(11.1, 5.45), text: 'KITCHEN' }, { at: S(12.0, 4.1), text: 'LOUNGE' }, { at: S(12.6, 10.4), text: 'LIVING' }, { at: S(2.2, 12.5), text: 'DINING' }, { at: S(16.4, 6.85), text: 'ENTRY', size: 6 }, { at: S(5.0, 16.9), text: 'TERRACE' }],
    spots: [
      { id: 'living', label: 'Living room', at: S(10.9, 10.3), bearing: 240, yaw: 0, links: [{ to: 'terrace', via: 'slider' }, { to: 'bedroom', via: 'bed' }, { to: 'kitchen', via: null }] },
      { id: 'kitchen', label: 'Kitchen & lounge', at: S(13.4, 5.2), bearing: 300, yaw: 0, links: [{ to: 'living', via: null }], marks: [{ label: 'Front door', via: 'entry' }] },
      { id: 'bedroom', label: 'Bedroom', at: S(3.0, 6.6), bearing: 90, yaw: 0, links: [{ to: 'living', via: 'bed' }, { to: 'bathroom', via: 'bath' }, { to: 'walkin', via: 'walkin' }] },
      { id: 'walkin', label: 'Walk-in wardrobe', at: S(6.0, 3.25), bearing: 0, yaw: 0, exposure: 0.3, links: [{ to: 'bedroom', via: 'walkin' }] },
      { id: 'bathroom', label: 'Bathroom', at: S(2.6, 2.1), bearing: 0, yaw: 0, links: [{ to: 'bedroom', via: 'bath' }] },
      { id: 'terrace', label: 'Roof terrace', at: S(6.8, 15.4), bearing: 180, yaw: 0, links: [{ to: 'living', via: 'slider' }] },
    ],
    hero: { at: S(17.2, 12.9), look: S(2.5, 9.6), lens: 16, window: 'any' },
    start: 'living',
  },
};

/* ---------------------------------------------------------------- geometry helpers (shared) */
export const DIRV = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Centre of a door / opening / slider (metres, room coordinates). */
export function viaPoint(layout, via) {
  if (via === 'slider') {
    const g = layout.items.find((i) => i.t === 'glass' && i.slider);
    const c = (g.slider[0] + g.slider[1]) / 2;
    return sidePoint(layout, g.side, c);
  }
  const it = layout.items.find((i) => i.id === via);
  if (!it) return null;
  if (it.t === 'opening') return [(it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2];
  const [ux, uy] = DIRV[it.along];
  return [it.hinge[0] + (ux * it.w) / 2, it.hinge[1] + (uy * it.w) / 2];
}

/** A point on an exterior wall: `along` metres from that wall's start (west end for n/s, north end for e/w). */
export function sidePoint(layout, side, along) {
  if (side === 'n') return [along, 0];
  if (side === 's') return [along, layout.h];
  if (side === 'w') return [0, along];
  return [layout.w, along];
}

/** Compass heading (deg, clockwise from north) from a to b in room coordinates (y runs south). */
export function heading(a, b) {
  const h = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
  return (h + 360) % 360;
}

/** Yaw (−180…180) at which a feature at `p` appears in the panorama of `spot`. */
export function yawTo(spot, p) {
  let y = heading(spot.at, p) - spot.bearing;
  y = ((((y + 180) % 360) + 360) % 360) - 180;
  return Math.round(y);
}
