/**
 * Floor plate geometry for the architectural plan drawings.
 * Coordinates live in a 1000 × 640 drawing space. Room templates are defined
 * as fractions of their unit box so the same layout can be mirrored.
 */
export const PLATE = {
  width: 1000,
  height: 640,
  terrace: { x: 60, y: 60, w: 880, h: 520, r: 56 },
  envelope: { x: 100, y: 100, w: 800, h: 440 },
  spine: { x: 440, y: 100, w: 120, h: 440 },
  core: { x: 452, y: 262, w: 96, h: 116 },
};

// [x, y, w, h, label, glyph]
export const TEMPLATES = {
  oneBed: {
    size: [340, 220],
    rooms: [
      [0, 0, 0.56, 0.6, 'Living & Dining', 'sofa'],
      [0.56, 0, 0.44, 0.6, 'Bedroom', 'bed'],
      [0, 0.6, 0.34, 0.4, 'Kitchen', 'island'],
      [0.34, 0.6, 0.22, 0.4, 'Bath', 'bath'],
      [0.56, 0.6, 0.44, 0.4, 'Dressing', null],
    ],
  },
  twoBed: {
    size: [340, 220],
    rooms: [
      [0, 0, 0.5, 0.58, 'Living & Dining', 'sofa'],
      [0.5, 0, 0.5, 0.58, 'Principal Bedroom', 'bed'],
      [0, 0.58, 0.28, 0.42, 'Kitchen', 'island'],
      [0.28, 0.58, 0.17, 0.42, 'Bath', 'bath'],
      [0.45, 0.58, 0.33, 0.42, 'Bedroom 2', 'bed'],
      [0.78, 0.58, 0.22, 0.42, 'Ensuite', 'bath'],
    ],
  },
  threeBed: {
    size: [340, 440],
    rooms: [
      [0, 0, 0.6, 0.4, 'Living & Dining', 'sofa'],
      [0.6, 0, 0.4, 0.26, 'Kitchen', 'island'],
      [0.6, 0.26, 0.4, 0.14, 'Study', null],
      [0, 0.4, 0.55, 0.32, 'Principal Suite', 'bed'],
      [0.55, 0.4, 0.45, 0.16, 'Ensuite', 'bath'],
      [0.55, 0.56, 0.45, 0.16, 'Dressing', null],
      [0, 0.72, 0.4, 0.28, 'Bedroom 2', 'bed'],
      [0.4, 0.72, 0.2, 0.28, 'Bath', 'bath'],
      [0.6, 0.72, 0.4, 0.28, 'Bedroom 3', 'bed'],
    ],
  },
  penthouse: {
    size: [800, 440],
    rooms: [
      [0, 0, 0.38, 0.6, 'Grand Salon', 'sofa'],
      [0.38, 0, 0.3, 0.36, 'Dining', 'table'],
      [0.68, 0, 0.32, 0.36, 'Kitchen', 'island'],
      [0, 0.6, 0.2, 0.4, 'Library', null],
      [0.2, 0.6, 0.22, 0.4, 'Media Room', 'sofa'],
      [0.38, 0.36, 0.24, 0.28, 'Private Lift', null],
      [0.62, 0.36, 0.38, 0.34, 'Principal Suite', 'bed'],
      [0.42, 0.64, 0.2, 0.36, 'Bedroom 2', 'bed'],
      [0.62, 0.7, 0.2, 0.3, 'Bedroom 3', 'bed'],
      [0.82, 0.7, 0.18, 0.3, 'Bedroom 4', 'bed'],
    ],
  },
};

const BOX = {
  leftTop: [100, 100, 340, 220],
  leftBottom: [100, 320, 340, 220],
  rightTop: [560, 100, 340, 220],
  rightBottom: [560, 320, 340, 220],
  leftFull: [100, 100, 340, 440],
  rightFull: [560, 100, 340, 440],
  full: [100, 100, 800, 440],
};

const unit = (id, template, box, flipX, flipY, details) => ({ id, template, box: BOX[box], flipX, flipY, ...details });

export const plates = [
  {
    id: 'garden',
    name: 'Garden Level',
    levels: 'Levels 03 – 12',
    summary: 'Four residences per floor around a central core, each opening onto a planted terrace.',
    units: [
      unit('A', 'oneBed', 'leftTop', false, false, { type: '1 Bedroom', area: 82, beds: 1, baths: 1, terrace: 14, aspect: 'North-west' }),
      unit('B', 'oneBed', 'leftBottom', false, true, { type: '1 Bedroom', area: 84, beds: 1, baths: 1, terrace: 14, aspect: 'South-west' }),
      unit('C', 'twoBed', 'rightTop', true, false, { type: '2 Bedroom', area: 126, beds: 2, baths: 2, terrace: 18, aspect: 'North-east' }),
      unit('D', 'twoBed', 'rightBottom', true, true, { type: '2 Bedroom', area: 128, beds: 2, baths: 2, terrace: 18, aspect: 'South-east' }),
    ],
  },
  {
    id: 'sky',
    name: 'Sky Level',
    levels: 'Levels 13 – 24',
    summary: 'Three residences per floor. A dual-aspect three-bedroom takes the full eastern side.',
    units: [
      unit('A', 'twoBed', 'leftTop', false, false, { type: '2 Bedroom', area: 132, beds: 2, baths: 2, terrace: 20, aspect: 'North-west' }),
      unit('B', 'twoBed', 'leftBottom', false, true, { type: '2 Bedroom', area: 134, beds: 2, baths: 2, terrace: 20, aspect: 'South-west' }),
      unit('C', 'threeBed', 'rightFull', true, false, { type: '3 Bedroom', area: 188, beds: 3, baths: 3, terrace: 32, aspect: 'East, dual aspect' }),
    ],
  },
  {
    id: 'signature',
    name: 'Signature Level',
    levels: 'Levels 25 – 34',
    summary: 'Two mirrored three-bedroom residences, each with a corner salon and continuous terrace.',
    units: [
      unit('A', 'threeBed', 'leftFull', false, false, { type: '3 Bedroom', area: 214, beds: 3, baths: 3, terrace: 38, aspect: 'West, triple aspect' }),
      unit('B', 'threeBed', 'rightFull', true, false, { type: '3 Bedroom', area: 214, beds: 3, baths: 3, terrace: 38, aspect: 'East, triple aspect' }),
    ],
  },
  {
    id: 'penthouse',
    name: 'Penthouse Level',
    levels: 'Levels 35 – 38',
    summary: 'A single full-floor residence with private lift arrival and a wraparound terrace.',
    units: [
      unit('A', 'penthouse', 'full', false, false, { type: 'Penthouse', area: 436, beds: 4, baths: 5, terrace: 160, aspect: '360° panorama' }),
    ],
  },
];

export const plateById = (id) => plates.find((p) => p.id === id) || plates[0];

/** Absolute room rectangles for a unit (handles mirroring). */
export function roomsForUnit(u, box = u.box) {
  const [bx, by, bw, bh] = box;
  return TEMPLATES[u.template].rooms.map(([fx, fy, fw, fh, label, glyph]) => ({
    x: u.flipX ? bx + bw * (1 - fx - fw) : bx + bw * fx,
    y: u.flipY ? by + bh * (1 - fy - fh) : by + bh * fy,
    w: bw * fw,
    h: bh * fh,
    label,
    glyph,
  }));
}
