/**
 * Turns an admin draft (what the builder edits) into a project document
 * (schema v1, exactly what the visitor experience renders). Uploaded files are
 * referenced as "idb:<fileId>"; `resolveFiles` swaps in object URLs.
 */
import { compassName } from './geometry';

const DIRS = { North: 0, East: 90, South: 180, West: 270 };
export const DIRECTIONS = Object.keys(DIRS);
export const bearingOf = (dir) => DIRS[dir] ?? 0;
const r4 = (n) => Math.round(n * 10000) / 10000;
const rectPoly = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r4));

export function newDraft(id, name = 'Untitled project') {
  return {
    id,
    name,
    subtitle: '',
    tagline: '',
    intro: 'Choose a floor on the facade to step inside.',
    contact: { email: '', phone: '' },
    facadeBearing: 180,
    groundFloor: true,
    revision: 1,
    exterior: null,
    facade: { box: [0.1, 0.1, 0.9, 0.85], lines: [0.1, 0.3, 0.5, 0.7, 0.85], floors: [] },
    plates: [],
    roomTypes: [
      { id: 'rt_standard', name: 'Standard Room', category: 'room', areaM2: 35, beds: '1 king', guests: 2, bathrooms: 1, summary: '', features: [], interiors: [], tour: [] },
      { id: 'rt_suite', name: 'Suite', category: 'suite', areaM2: 70, beds: '1 king + sofa bed', guests: 3, bathrooms: 1.5, summary: '', features: [], interiors: [], tour: [] },
    ],
    views: [],
  };
}

/** Keep facade.floors in step with the number of bands (top → bottom). */
export function syncFloors(draft) {
  const n = draft.facade.lines.length - 1;
  const floors = [...draft.facade.floors];
  while (floors.length < n) floors.push({ name: 'Guest Floor', kind: 'guest', plate: draft.plates[0]?.id || null });
  floors.length = n;
  return floors.map((f, i) => {
    const level = levelOf(draft, i, n);
    return { ...f, label: level === 0 ? 'Ground' : `Level ${level}` };
  });
}
export const levelOf = (draft, i, n) => n - 1 - i + (draft.groundFloor ? 0 : 1);

const asset = (file, alt, extra = {}) => (file ? { src: `idb:${file.id}`, w: file.w, h: file.h, alt, status: 'final', ...extra } : null);

export function compileDraft(d) {
  const assets = {};
  const add = (id, a) => a && (assets[id] = a);
  add('ast_exterior', asset(d.exterior, `${d.name} exterior`));

  const plates = {};
  const amenities = {};
  for (const p of d.plates) {
    add(`ast_plan_${p.id}`, asset(p.file, `${p.name} floor plan`));
    const slots = {};
    for (const r of p.rooms) {
      const [x0, y0, x1, y1] = r.rect;
      slots[r.id] = {
        type: r.type,
        points: rectPoly(r.rect),
        labelAt: [r4((x0 + x1) / 2), r4(y0 + (y1 - y0) * 0.45)],
        ...(r.type === 'space' ? { label: r.label || 'Space', amenity: `am_${r.id}` } : { bearings: r.bearings?.length ? r.bearings : [d.facadeBearing] }),
      };
      if (r.type === 'space') amenities[`am_${r.id}`] = { name: r.label || 'Space', summary: r.summary || '', asset: null };
    }
    plates[p.id] = { name: p.name, asset: `ast_plan_${p.id}`, frame: p.file ? [p.file.w, p.file.h] : [1, 1], slots };
  }

  const roomTypes = {};
  for (const t of d.roomTypes) {
    const interiors = t.interiors.map((f, i) => {
      add(`ast_int_${t.id}_${i}`, asset(f, `${t.name} interior`));
      return `ast_int_${t.id}_${i}`;
    });
    const spots = {};
    t.tour.forEach((s, i) => {
      add(`ast_pano_${t.id}_${i}`, asset(s.file, `360° ${s.label}`, { projection: 'equirectangular' }));
      const others = t.tour.map((_, j) => j).filter((j) => j !== i);
      spots[`s${i}`] = {
        label: s.label || `Spot ${i + 1}`,
        pano: `ast_pano_${t.id}_${i}`,
        yaw: 0,
        windowYaw: 0,
        links: others.map((j, k) => ({ to: `s${j}`, yaw: s.links?.[j] ?? Math.round(150 - (300 * k) / Math.max(1, others.length - 1 || 1)), pitch: -10, label: t.tour[j].label || `Spot ${j + 1}` })),
      };
    });
    roomTypes[t.id] = {
      name: t.name, category: t.category, areaM2: Number(t.areaM2) || 0, outdoorM2: Number(t.outdoorM2) || 0, beds: t.beds, guests: Number(t.guests) || 1,
      bathrooms: Number(t.bathrooms) || 1, summary: t.summary, features: t.features || [], interiors,
      ...(t.tour.length ? { tour: { start: 's0', spots } } : {}),
    };
  }

  const viewSets = {};
  for (const dir of DIRECTIONS) {
    const list = d.views.filter((v) => v.direction === dir);
    if (!list.length) continue;
    const variants = {};
    for (const time of ['day', 'night']) {
      const ids = list.filter((v) => v.time === time).map((v) => {
        add(`ast_view_${v.id}`, asset(v.file, `View to the ${dir.toLowerCase()}${time === 'night' ? ' at night' : ''}`));
        return `ast_view_${v.id}`;
      });
      if (ids.length) variants[time] = ids;
    }
    if (!variants.day && variants.night) variants.day = variants.night;
    const b = bearingOf(dir);
    viewSets[`vs_${dir.toLowerCase()}`] = { label: list[0].label || `View to the ${dir.toLowerCase()}`, direction: dir, bearingRange: [(b + 315) % 360, (b + 45) % 360], variants };
  }

  const floorsMeta = syncFloors(d);
  const n = floorsMeta.length;
  const [bx0, , bx1] = d.facade.box;
  const floors = [];
  const units = {};
  floorsMeta.forEach((f, i) => {
    const level = levelOf(d, i, n);
    const slug = level === 0 ? 'ground' : String(level);
    const plate = plates[f.plate] ? f.plate : Object.keys(plates)[0];
    const unitIds = [];
    if (plate && f.kind !== 'public') {
      const rooms = d.plates.find((p) => p.id === plate).rooms.filter((r) => r.type !== 'space');
      rooms.forEach((r, k) => {
        const code = `${level === 0 ? 'G' : level}${String(k + 1).padStart(2, '0')}`;
        const id = `unt_${slug}_${r.id}`;
        unitIds.push(id);
        units[id] = { floor: `flr_${slug}`, slot: r.id, code, slug: code.toLowerCase(), type: r.type, name: `${roomTypes[r.type]?.name || 'Room'} ${code}`, views: 'auto' };
      });
    }
    floors.push({
      id: `flr_${slug}`, slug, level, label: f.label, name: f.name || f.label, kind: f.kind || 'guest', plate, tagline: f.tagline || '',
      hotspot: [rectPoly([bx0, d.facade.lines[i], bx1, d.facade.lines[i + 1]])], unitIds,
    });
  });

  const [x0, y0, x1, y1] = d.facade.box;
  return {
    schemaVersion: 1,
    revision: d.revision || 1,
    updatedAt: (d.updatedAt || new Date().toISOString()).slice(0, 10),
    status: 'draft',
    sample: false,
    project: {
      id: `prj_${d.id}`, slug: d.id, name: d.name, subtitle: d.subtitle, fullName: [d.name, d.subtitle].filter(Boolean).join(' '),
      tagline: d.tagline, intro: d.intro, contact: d.contact,
      disclaimer: 'Built in the Elysian builder from uploaded images. Plans, areas and views are as entered.',
    },
    assets,
    building: {
      id: 'bld_main', name: 'Main building', facadeBearing: d.facadeBearing,
      elevation: { asset: 'ast_exterior', frame: d.exterior ? [d.exterior.w, d.exterior.h] : [1, 1], safeArea: [Math.max(0, x0 - 0.03), Math.max(0, y0 - 0.03), Math.min(1, x1 + 0.03), Math.min(1, y1 + 0.03)], focal: [(x0 + x1) / 2, (y0 + y1) / 2] },
      floors,
    },
    plates,
    roomTypes,
    units,
    viewSets,
    amenities,
  };
}

/** Replace "idb:" sources with object URLs so the experience can render them. */
export async function resolveFiles(doc, fileUrl) {
  for (const a of Object.values(doc.assets)) {
    if (a.src?.startsWith('idb:')) a.url = await fileUrl(a.src.slice(4));
  }
  return doc;
}

export const directionLabel = (b) => compassName(b);
