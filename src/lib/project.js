/**
 * Loads the project document, validates it and builds lookup indexes.
 * Components never read the raw JSON: they use the indexed project and the
 * selectors below, so the data shape can evolve behind one module.
 */
import { config } from '../config/app';
import { validateProject } from './validateProject';
import { bearingIn, compassName } from './geometry';

export async function fetchProject(url = config.dataUrl) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load project data (${res.status} ${res.statusText})`);
  return prepareProject(await res.json());
}

/** Validate + index any project document (fetched sample or a compiled builder draft). */
export function prepareProject(doc) {
  const { errors, warnings } = validateProject(doc);
  if (warnings.length && import.meta.env.DEV) console.info(`[project] ${warnings.length} warning(s)`, warnings);
  if (errors.length) {
    const e = new Error(`Project data has ${errors.length} error(s)`);
    e.details = errors;
    throw e;
  }
  return indexProject(doc);
}

function resolveAsset(a, id) {
  if (!a) return null;
  const srcSet = a.variants?.map((v) => `${config.imageBase}${v.src} ${v.w}w`).join(', ');
  return { id, ...a, url: a.url || config.imageBase + a.src, srcSet: srcSet || undefined };
}

export function indexProject(doc) {
  const assets = Object.fromEntries(Object.entries(doc.assets).map(([id, a]) => [id, resolveAsset(a, id)]));
  // Floors top → bottom, as they appear on the building
  const floors = [...doc.building.floors].sort((a, b) => b.level - a.level);
  const floorBySlug = Object.fromEntries(floors.map((f) => [f.slug, f]));
  const floorById = Object.fromEntries(floors.map((f) => [f.id, f]));
  const units = Object.fromEntries(Object.entries(doc.units).map(([id, u]) => [id, { id, ...u }]));
  return { doc, meta: doc.project, sample: doc.sample, revision: doc.revision, assets, building: doc.building, floors, floorBySlug, floorById, units, plates: doc.plates, roomTypes: doc.roomTypes, viewSets: doc.viewSets, amenities: doc.amenities || {} };
}

/* ---------------- selectors ---------------- */
export const asset = (p, id) => (id ? p.assets[id] || null : null);

export const findFloor = (p, slug) => p.floorBySlug[slug] || null;

export function findUnit(p, floor, slug) {
  if (!floor) return null;
  const id = floor.unitIds.find((uid) => p.units[uid]?.slug === slug);
  return id ? p.units[id] : null;
}

export const plateOf = (p, floor) => p.plates[floor.plate];
export const slotOf = (p, unit) => plateOf(p, p.floorById[unit.floor]).slots[unit.slot];

/** Room type merged with per-unit overrides. */
export function unitDetails(p, unit) {
  const type = p.roomTypes[unit.type] || {};
  const slot = slotOf(p, unit);
  const bearings = unit.bearings || slot.bearings || [];
  return {
    ...type,
    ...unit,
    typeName: type.name,
    bearings,
    aspect: bearings.map(compassName).join(' & '),
    interiors: (unit.interiors || type.interiors || []).map((id) => asset(p, id)).filter(Boolean),
  };
}

/** View sets a unit looks onto: explicit list, or chosen automatically from its window bearings. */
export function unitViews(p, unit) {
  const level = p.floorById[unit.floor].level;
  if (Array.isArray(unit.views)) {
    return unit.views.map((id) => {
      const v = p.viewSets[id];
      const [a, b] = v.bearingRange;
      return { id, ...v, bearing: Math.round((a + (((b - a) % 360) + 360) % 360 / 2) % 360) };
    });
  }
  const { bearings } = unitDetails(p, unit);
  const seen = new Set();
  const out = [];
  for (const b of bearings) {
    const hit = Object.entries(p.viewSets).find(([, v]) => bearingIn(b, v.bearingRange) && (!v.levels || (level >= v.levels[0] && level <= v.levels[1])));
    if (hit && !seen.has(hit[0])) {
      seen.add(hit[0]);
      out.push({ id: hit[0], ...hit[1], bearing: b });
    }
  }
  return out;
}

export function viewImages(p, view, time) {
  const list = view.variants[time] || view.variants.day || [];
  return list.map((id) => asset(p, id)).filter(Boolean);
}

export const floorRooms = (p, floor) => floor.unitIds.map((id) => p.units[id]).filter(Boolean);

export function floorSummary(p, floor) {
  if (floor.kind === 'public') {
    const spaces = Object.values(plateOf(p, floor).slots).filter((s) => s.type === 'space');
    return `${spaces.length} public spaces`;
  }
  const rooms = floorRooms(p, floor);
  const suites = rooms.filter((u) => p.roomTypes[u.type]?.category === 'suite').length;
  const plain = rooms.length - suites;
  return [plain && `${plain} room${plain > 1 ? 's' : ''}`, suites && `${suites} suite${suites > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'No rooms yet';
}

/**
 * Where a room appears on the building elevation.
 * - A room on the visible facade has its own outline (`exact`).
 * - A room on the far side (e.g. north rooms behind a south elevation) is shown
 *   at the visible room it sits directly behind: the facade room on the same
 *   floor whose plan footprint overlaps it most left-to-right (`behind`).
 *   Plans are drawn with the elevation side at the bottom, so plan x = facade x.
 * - Otherwise the whole floor band.
 */
export function facadeLocation(p, floor, unit) {
  if (!unit) return { shapes: floor.hotspot, exact: false, behind: null };
  if (unit.facade) return { shapes: [unit.facade], exact: true, behind: null };
  const slots = plateOf(p, floor).slots;
  const span = (u) => {
    const xs = (slots[u.slot]?.points || []).map((q) => q[0]);
    return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
  };
  const mine = span(unit);
  let behind = null;
  let most = 0;
  if (mine) {
    for (const u of floorRooms(p, floor)) {
      if (u.id === unit.id || !u.facade) continue;
      const s = span(u);
      const overlap = s ? Math.min(mine[1], s[1]) - Math.max(mine[0], s[0]) : 0;
      if (overlap > most) [most, behind] = [overlap, u];
    }
  }
  return behind ? { shapes: [behind.facade], exact: false, behind } : { shapes: floor.hotspot, exact: false, behind: null };
}
