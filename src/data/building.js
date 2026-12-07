/**
 * Fictional building data — Aurelis Residences.
 * Levels 1–2 form the podium; residential levels run from 3 to 38.
 */
export const building = {
  name: 'Aurelis Residences',
  levels: 38,
  residentialFrom: 3,
  residences: 100,
  height: 168, // metres
  architect: 'Aurelis Design Studio', // fictional
  completion: 'Q4 2028', // sample
};

export const zones = [
  {
    id: 'penthouse',
    name: 'The Penthouses',
    short: 'Penthouses',
    from: 35,
    to: 38,
    plate: 'penthouse',
    perFloor: 1,
    types: ['Penthouse'],
    ceiling: '4.2 m',
    view: '360° horizon',
    description: 'Four full-floor residences crowning the tower, each with a private lift, wraparound terraces and a double-height salon.',
  },
  {
    id: 'signature',
    name: 'Signature Residences',
    short: 'Signature',
    from: 25,
    to: 34,
    plate: 'signature',
    perFloor: 2,
    types: ['3 Bedroom'],
    ceiling: '3.4 m',
    view: 'Panoramic sea',
    description: 'Two dual-aspect residences per floor. Corner living rooms open onto deep terraces planted along the curved facade.',
  },
  {
    id: 'sky',
    name: 'Sky Residences',
    short: 'Sky',
    from: 13,
    to: 24,
    plate: 'sky',
    perFloor: 3,
    types: ['2 Bedroom', '3 Bedroom'],
    ceiling: '3.2 m',
    view: 'Open sea & skyline',
    description: 'Elevated above the marina, the Sky floors balance generous family layouts with uninterrupted views across the water.',
  },
  {
    id: 'garden',
    name: 'Garden Residences',
    short: 'Garden',
    from: 3,
    to: 12,
    plate: 'garden',
    perFloor: 4,
    types: ['1 Bedroom', '2 Bedroom'],
    ceiling: '3.1 m',
    view: 'Gardens & marina',
    description: 'Closest to the landscaped podium, with planted terraces that bring the gardens right up to the living room.',
  },
];

export const podium = [
  { level: 2, name: 'Residents’ Club', description: 'Lounge, private dining, gym and wellness centre.' },
  { level: 1, name: 'Arrival Lobby', description: 'Double-height lobby, concierge and garden court.' },
];

export const zoneForLevel = (level) => zones.find((z) => level >= z.from && level <= z.to) || null;

/** Deterministic sample availability so the numbers stay stable between visits. */
export function floorInfo(level) {
  const zone = zoneForLevel(level);
  if (!zone) return null;
  const seed = (level * 2654435761) % 997;
  const available = level === 38 ? 0 : seed % (zone.perFloor + 1);
  return {
    level,
    zone,
    residences: zone.perFloor,
    available,
    status: available === 0 ? 'Reserved' : `${available} of ${zone.perFloor} available`,
    elevation: `${Math.round(8 + (level - 1) * 4.25)} m`,
  };
}
