/**
 * Source geometry for the Elysian Hotel & Resort sample project.
 *
 * Used once to bootstrap public/data/projects/elysian/project.json and to draw
 * the floor-plate SVGs in public/images/floors/. After bootstrapping, the JSON
 * is the source of truth (it is what a future admin dashboard would edit).
 *
 * EXTERIOR: measured on architecture/hotel-exterior.png (2688 × 1152 px).
 *   The facade faces south; the viewer looks north. Left = west, right = east.
 * PLANS: drawn in a 1600 × 760 px plan space, south at the bottom so the
 *   left/right of the plan matches the left/right of the facade.
 */

export const EXTERIOR = { w: 2688, h: 1152 };
export const PLAN = { w: 1600, h: 760 };

/* ---------------------------------------------------------------- */
/* Facade (exterior image pixels)                                    */
/* ---------------------------------------------------------------- */

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Vertical band of each level on the facade
export const LEVEL_BANDS = {
  5: [178, 258],
  4: [258, 383],
  3: [383, 490],
  2: [490, 595],
  1: [595, 700],
  0: [712, 900],
};

// Shapes per level: left wing + right wing (the central atrium has no rooms).
// L4–L1 include the set-back glass end blocks (they start at y ≈ 312).
export const FACADE_LEVELS = {
  5: [rect(345, 178, 1075, 258), rect(1690, 178, 2245, 258)],
  4: [
    [[215, 312], [345, 312], [345, 258], [1075, 258], [1075, 383], [215, 383]],
    [[1690, 258], [2245, 258], [2245, 312], [2370, 312], [2370, 383], [1690, 383]],
  ],
  3: [rect(215, 383, 1075, 490), rect(1690, 383, 2370, 490)],
  2: [rect(215, 490, 1075, 595), rect(1690, 490, 2370, 595)],
  // Level 1 runs behind the porte-cochère canopy (rooms 104–106 are partly hidden by it)
  1: [rect(215, 595, 2370, 700)], // one band across the canopy roof, so the canopy selects level 1
  0: [rect(215, 700, 2550, 900)], // shares its top edge with level 1 (no dead strip under the canopy)
};

// Facade bays of the south-facing rooms (x ranges)
export const FACADE_BAYS = {
  guest: { '01': [215, 455], '02': [495, 675], '03': [700, 875], '04': [895, 1070], '05': [1695, 1860], '06': [1890, 2050], '07': [2075, 2225], '08': [2265, 2370] },
  sky: { S1: [345, 1075], S2: [1690, 2245] },
};

/* ---------------------------------------------------------------- */
/* Floor plates (plan pixels)                                        */
/* ---------------------------------------------------------------- */
const Y = { rear: 200, corrTop: 350, corrBot: 390, front: 540, balcony: 580 };

// Guest floors 1–4: 8 south rooms (incl. 2 corner suites) + 6 north rooms
export const GUEST_SLOTS = [
  { id: '01', type: 'corner-suite', poly: rect(80, Y.rear, 250, Y.front), bearings: [180, 270] },
  { id: '02', type: 'deluxe-balcony', poly: rect(250, Y.corrBot, 400, Y.front), bearings: [180] },
  { id: '03', type: 'deluxe-balcony', poly: rect(400, Y.corrBot, 550, Y.front), bearings: [180] },
  { id: '04', type: 'deluxe-balcony', poly: rect(550, Y.corrBot, 700, Y.front), bearings: [180] },
  { id: '05', type: 'deluxe-balcony', poly: rect(900, Y.corrBot, 1050, Y.front), bearings: [180] },
  { id: '06', type: 'deluxe-balcony', poly: rect(1050, Y.corrBot, 1200, Y.front), bearings: [180] },
  { id: '07', type: 'deluxe-balcony', poly: rect(1200, Y.corrBot, 1350, Y.front), bearings: [180] },
  { id: '08', type: 'corner-suite', poly: rect(1350, Y.rear, 1520, Y.front), bearings: [180, 90], mirror: true },
  { id: '09', type: 'valley-room', poly: rect(1200, Y.rear, 1350, Y.corrTop), bearings: [0] },
  { id: '10', type: 'valley-room', poly: rect(1050, Y.rear, 1200, Y.corrTop), bearings: [0] },
  { id: '11', type: 'valley-room', poly: rect(900, Y.rear, 1050, Y.corrTop), bearings: [0] },
  { id: '12', type: 'valley-room', poly: rect(550, Y.rear, 700, Y.corrTop), bearings: [0] },
  { id: '13', type: 'valley-room', poly: rect(400, Y.rear, 550, Y.corrTop), bearings: [0] },
  { id: '14', type: 'valley-room', poly: rect(250, Y.rear, 400, Y.corrTop), bearings: [0] },
];

// Level 5: two full-depth Sky Suites under the roof, open terraces at the ends
export const SKY_SLOTS = [
  { id: 'S1', type: 'sky-suite', poly: rect(250, Y.rear, 700, Y.front), bearings: [180, 270, 0] },
  { id: 'S2', type: 'sky-suite', poly: rect(900, Y.rear, 1350, Y.front), bearings: [180, 90, 0], mirror: true },
];

// Ground floor: public spaces (not bookable)
export const GROUND_SLOTS = [
  { id: 'gym', type: 'space', label: 'Fitness Studio', poly: rect(80, Y.rear, 250, Y.front), amenity: 'am_gym' },
  { id: 'lounge', type: 'space', label: 'Lounge & Bar', poly: rect(250, Y.corrBot, 700, Y.front), amenity: 'am_lounge' },
  { id: 'spa', type: 'space', label: 'Spa & Wellness', poly: rect(250, Y.rear, 700, Y.corrTop), amenity: 'am_spa' },
  { id: 'lobby', type: 'space', label: 'Arrival Lobby', poly: rect(700, Y.rear, 900, Y.front), amenity: 'am_lobby' },
  { id: 'restaurant', type: 'space', label: 'Olive Restaurant', poly: rect(900, Y.corrBot, 1520, Y.front), amenity: 'am_restaurant' },
  { id: 'dining', type: 'space', label: 'Private Dining', poly: rect(900, Y.rear, 1350, Y.corrTop), amenity: 'am_dining' },
  { id: 'terrace', type: 'space', label: 'Garden Terrace', poly: rect(1350, Y.rear, 1520, Y.corrTop), amenity: 'am_gardens' },
];

export const PLATE_Y = Y;
