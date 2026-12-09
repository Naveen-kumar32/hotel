/**
 * One-time bootstrap of public/data/projects/elysian/project.json from the
 * measured geometry in elysian-geometry.mjs. After this, edit the JSON (or,
 * later, the admin dashboard) — it is the source of truth.
 *
 *   node scripts/seed-project.mjs           (refuses to overwrite)
 *   node scripts/seed-project.mjs --force
 */
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTERIOR, PLAN, LEVEL_BANDS, FACADE_LEVELS, FACADE_BAYS, GUEST_SLOTS, SKY_SLOTS, GROUND_SLOTS } from './elysian-geometry.mjs';
import { INTERIOR_WINDOW } from './generate-placeholders.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'public/data/projects/elysian/project.json');
if (existsSync(out) && !process.argv.includes('--force')) {
  console.error(`${out} exists — pass --force to overwrite`);
  process.exit(1);
}

const r4 = (n) => Math.round(n * 10000) / 10000;
const norm = (poly, { w, h }) => poly.map(([x, y]) => [r4(x / w), r4(y / h)]);
const normRect = ([x0, y0, x1, y1], { w, h }) => [r4(x0 / w), r4(y0 / h), r4(x1 / w), r4(y1 / h)];
const bbox = (poly) => {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/* ---------------- Assets ---------------- */
const placeholder = (src, alt, extra = {}) => ({ src, w: 1920, h: 1080, alt, status: 'placeholder', ...extra });
const assets = {
  ast_exterior: {
    src: 'architecture/hotel-exterior.png', w: EXTERIOR.w, h: EXTERIOR.h, status: 'final',
    alt: 'Elysian Hotel & Resort, south facade at golden hour, with its two balconied wings, glass atrium and porte-cochère',
    bg: '#c9b8a0', generated: { model: 'gpt_image_2_6', jobId: '232206f3-c5f5-4326-8bd6-9c7866c1c831' },
  },
  ast_plate_guest: { src: 'floors/elysian-plate-guest.svg', w: PLAN.w, h: PLAN.h, status: 'final', alt: 'Guest floor plan, levels 1 to 4, fourteen rooms and suites' },
  ast_plate_sky: { src: 'floors/elysian-plate-sky.svg', w: PLAN.w, h: PLAN.h, status: 'final', alt: 'Sky level plan, two Sky Suites and roof terraces' },
  ast_plate_ground: { src: 'floors/elysian-plate-ground.svg', w: PLAN.w, h: PLAN.h, status: 'final', alt: 'Ground floor plan: arrival lobby, restaurant, lounge and spa' },

  ast_int_deluxe: placeholder('interiors/elysian-deluxe-balcony-room.placeholder.svg', 'Deluxe Balcony Room with glass doors to the balcony', { window: normRect(INTERIOR_WINDOW.default, { w: 1920, h: 1080 }) }),
  ast_int_corner: placeholder('interiors/elysian-corner-suite.placeholder.svg', 'Corner Suite living room with wraparound glazing', { window: normRect(INTERIOR_WINDOW.default, { w: 1920, h: 1080 }) }),
  ast_int_valley: placeholder('interiors/elysian-valley-room.placeholder.svg', 'Valley Room with a picture window to the mountains', { window: normRect(INTERIOR_WINDOW.default, { w: 1920, h: 1080 }) }),
  ast_int_sky: placeholder('interiors/elysian-sky-suite.placeholder.svg', 'Sky Suite living space opening onto the roof terrace', { window: normRect(INTERIOR_WINDOW['sky-suite'], { w: 1920, h: 1080 }) }),

  // Amenity images reuse existing placeholders; the lobby is framed from the exterior
  ast_am_spa: placeholder('amenities/wellness-spa.placeholder.svg', 'Spa pool facing the gardens'),
  ast_am_gym: placeholder('amenities/private-gym.placeholder.svg', 'Fitness studio'),
  ast_am_lounge: placeholder('amenities/residents-lounge.placeholder.svg', 'Lounge and bar'),
  ast_am_dining: placeholder('amenities/private-dining.placeholder.svg', 'Private dining room'),
  ast_am_gardens: placeholder('amenities/landscaped-gardens.placeholder.svg', 'Garden terrace at dusk'),
};
for (const o of ['south', 'north', 'east', 'west']) {
  for (const t of ['day', 'night']) {
    assets[`ast_view_${o}_${t}`] = placeholder(`views/elysian-view-${o}-${t}.placeholder.svg`, `Illustrative ${t === 'day' ? 'daytime' : 'night'} view to the ${o}`);
  }
}

/* ---------------- Room types ---------------- */
const roomTypes = {
  'deluxe-balcony': {
    name: 'Deluxe Balcony Room', category: 'room', areaM2: 42, outdoorM2: 6, beds: '1 king', guests: 2, bathrooms: 1,
    interiors: ['ast_int_deluxe'], summary: 'South-facing, with full-height glass doors onto a private balcony above the gardens.',
    features: ['Private balcony', 'Walk-in rain shower', 'Oak floors, travertine bath', 'Golden-hour light'],
  },
  'corner-suite': {
    name: 'Corner Suite', category: 'suite', areaM2: 78, outdoorM2: 9, beds: '1 king + sofa bed', guests: 3, bathrooms: 1.5,
    interiors: ['ast_int_corner'], summary: 'Dual-aspect suite at the end of each wing, with wraparound glazing and a separate living room.',
    features: ['Two glass walls', 'Separate living room', 'Soaking tub', 'Guest powder room'],
  },
  'valley-room': {
    name: 'Valley Room', category: 'room', areaM2: 38, outdoorM2: 0, beds: '1 king or 2 twin', guests: 2, bathrooms: 1,
    interiors: ['ast_int_valley'], summary: 'Quiet north-facing room with a stone window seat framing the mountain valley.',
    features: ['Picture window seat', 'Quiet side of the hotel', 'Writing desk', 'Morning light'],
  },
  'sky-suite': {
    name: 'Sky Suite', category: 'suite', areaM2: 165, outdoorM2: 70, beds: '1 king + 1 queen', guests: 4, bathrooms: 2,
    interiors: ['ast_int_sky'], summary: 'Full-depth suite beneath the timber roof, with a private roof terrace and views on three sides.',
    features: ['Private roof terrace', 'Views on three sides', 'Dining for six', 'Timber-lined ceiling'],
  },
};

/* ---------------- View sets (by compass bearing) ---------------- */
const viewSets = {
  vs_south: { label: 'Gardens & forecourt', direction: 'South', bearingRange: [135, 225], variants: { day: ['ast_view_south_day'], night: ['ast_view_south_night'] } },
  vs_north: { label: 'Mountain valley', direction: 'North', bearingRange: [315, 45], variants: { day: ['ast_view_north_day'], night: ['ast_view_north_night'] } },
  vs_east: { label: 'Hills at sunrise', direction: 'East', bearingRange: [45, 135], variants: { day: ['ast_view_east_day'], night: ['ast_view_east_night'] } },
  vs_west: { label: 'Olive grove & sunset', direction: 'West', bearingRange: [225, 315], variants: { day: ['ast_view_west_day'], night: ['ast_view_west_night'] } },
};

/* ---------------- Plates ---------------- */
const slotsOf = (slots) =>
  Object.fromEntries(
    slots.map((s) => {
      const [x0, y0, x1, y1] = bbox(s.poly);
      return [s.id, {
        type: s.type, points: norm(s.poly, PLAN),
        labelAt: [r4((x0 + x1) / 2 / PLAN.w), r4((y0 + (y1 - y0) * 0.42) / PLAN.h)],
        ...(s.bearings ? { bearings: s.bearings } : {}),
        ...(s.label ? { label: s.label } : {}),
        ...(s.amenity ? { amenity: s.amenity } : {}),
      }];
    })
  );
const plates = {
  plt_guest: { name: 'Guest floor', asset: 'ast_plate_guest', frame: [PLAN.w, PLAN.h], slots: slotsOf(GUEST_SLOTS) },
  plt_sky: { name: 'Sky level', asset: 'ast_plate_sky', frame: [PLAN.w, PLAN.h], slots: slotsOf(SKY_SLOTS) },
  plt_ground: { name: 'Ground floor', asset: 'ast_plate_ground', frame: [PLAN.w, PLAN.h], slots: slotsOf(GROUND_SLOTS) },
};

/* ---------------- Floors & units ---------------- */
const floorDefs = [
  { level: 5, label: 'Level 5', name: 'Sky Level', plate: 'plt_sky', kind: 'guest', tagline: 'Two Sky Suites beneath the timber roof, with private roof terraces.' },
  { level: 4, label: 'Level 4', name: 'Guest Floor', plate: 'plt_guest', kind: 'guest', tagline: 'The highest guest floor: the longest views over the hills.' },
  { level: 3, label: 'Level 3', name: 'Guest Floor', plate: 'plt_guest', kind: 'guest', tagline: 'Balcony rooms above the olive trees, valley rooms to the north.' },
  { level: 2, label: 'Level 2', name: 'Guest Floor', plate: 'plt_guest', kind: 'guest', tagline: 'Balcony rooms level with the tree canopy.' },
  { level: 1, label: 'Level 1', name: 'Guest Floor', plate: 'plt_guest', kind: 'guest', tagline: 'Garden-level balconies just above the forecourt.' },
  { level: 0, label: 'Ground', name: 'Arrival & Amenities', plate: 'plt_ground', kind: 'public', tagline: 'Lobby, restaurant, lounge and spa around the glass atrium.' },
];

const floors = [];
const units = {};
for (const d of floorDefs) {
  const id = `flr_${d.level}`;
  const slug = d.level === 0 ? 'ground' : String(d.level);
  const plateSlots = plates[d.plate].slots;
  const unitIds = [];
  for (const [slotId, slot] of Object.entries(plateSlots)) {
    if (slot.type === 'space') continue;
    const code = d.level === 5 ? `5${slotId === 'S1' ? '01' : '02'}` : `${d.level}${slotId}`;
    const uid = `unt_${code}`;
    unitIds.push(uid);
    const bays = d.level === 5 ? FACADE_BAYS.sky : FACADE_BAYS.guest;
    const bay = bays[slotId];
    const band = LEVEL_BANDS[d.level];
    units[uid] = {
      floor: id, slot: slotId, code, slug: code, type: slot.type,
      name: `${roomTypes[slot.type].name} ${code}`,
      views: 'auto',
      ...(bay ? { facade: norm([[bay[0], band[0]], [bay[1], band[0]], [bay[1], band[1]], [bay[0], band[1]]], EXTERIOR) } : {}),
    };
  }
  floors.push({
    id, slug, level: d.level, label: d.label, name: d.name, kind: d.kind, plate: d.plate, tagline: d.tagline,
    hotspot: FACADE_LEVELS[d.level].map((poly) => norm(poly, EXTERIOR)),
    unitIds,
  });
}

const project = {
  schemaVersion: 1,
  revision: 1,
  updatedAt: new Date().toISOString().slice(0, 10),
  status: 'published',
  sample: true,
  project: {
    id: 'prj_elysian', slug: 'elysian', name: 'Elysian', fullName: 'Elysian Hotel & Resort',
    tagline: 'A resort hotel among olive groves and gardens, at the foot of the hills.',
    intro: 'Choose a floor on the facade to step inside. Every room is mapped to its place in the building, with the view it actually faces.',
    contact: { email: 'stay@elysian.example', phone: '+00 000 000 0000' },
    disclaimer: 'Elysian is a fictional project. Images are AI-generated or illustrative; plans, areas and views are sample data.',
  },
  assets,
  building: {
    id: 'bld_main', name: 'Main building', facadeBearing: 180,
    elevation: { asset: 'ast_exterior', frame: [EXTERIOR.w, EXTERIOR.h], safeArea: [0.07, 0.03, 0.96, 0.8], focal: [0.5, 0.45] },
    floors,
  },
  plates,
  roomTypes,
  units,
  viewSets,
  amenities: {
    am_lobby: { name: 'Arrival Lobby', summary: 'A double-height glass atrium with a crystal chandelier, opening onto the forecourt.', asset: 'ast_exterior', focal: [0.5, 0.6], zoom: 2.2 },
    am_restaurant: { name: 'Olive Restaurant', summary: 'All-day dining under the east pavilion, with tables spilling onto the garden terrace.', asset: 'ast_am_dining' },
    am_lounge: { name: 'Lounge & Bar', summary: 'Low sofas, a long stone bar and the evening light through the front glazing.', asset: 'ast_am_lounge' },
    am_spa: { name: 'Spa & Wellness', summary: 'A heated pool, treatment rooms and a relaxation room facing the north gardens.', asset: 'ast_am_spa' },
    am_gym: { name: 'Fitness Studio', summary: 'Open early to late, with garden views on two sides.', asset: 'ast_am_gym' },
    am_dining: { name: 'Private Dining', summary: 'A twelve-seat room for celebrations, served from the main kitchen.', asset: 'ast_am_dining' },
    am_gardens: { name: 'Garden Terrace', summary: 'Shaded tables among olive trees at the east end of the hotel.', asset: 'ast_am_gardens' },
  },
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(project, null, 2) + '\n');
console.log(`✓ ${out}\n  ${floors.length} floors, ${Object.keys(units).length} rooms & suites, ${Object.keys(assets).length} assets`);
