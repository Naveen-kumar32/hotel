/**
 * Validates a project document. Pure JS with no browser APIs, so the same
 * function runs in the app (dev overlay), in scripts/validate-project.mjs and,
 * later, on admin save. Returns { errors, warnings } as readable strings.
 */
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 1);
const isPoly = (poly) => Array.isArray(poly) && poly.length >= 3 && poly.every(isPoint);
const isBearing = (b) => Number.isFinite(b) && b >= 0 && b < 360;
const aspectOk = (frame, a) => !a || !a.w || !frame || Math.abs(frame[0] / frame[1] - a.w / a.h) <= 0.005 * (a.w / a.h);

export function validateProject(doc) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  if (!doc || typeof doc !== 'object') return { errors: ['Project document is empty or not an object'], warnings };
  if (doc.schemaVersion !== 1) err(`Unsupported schemaVersion ${doc.schemaVersion} (expected 1)`);
  for (const key of ['project', 'assets', 'building', 'plates', 'roomTypes', 'units', 'viewSets']) {
    if (!doc[key]) err(`Missing top-level "${key}"`);
  }
  if (errors.length) return { errors, warnings };

  const assets = doc.assets;
  const needAsset = (id, where) => {
    if (!id) return err(`${where}: missing asset id`);
    const a = assets[id];
    if (!a) return err(`${where}: unknown asset "${id}"`);
    if (a.status === 'placeholder') warn(`${where}: asset "${id}" is still a placeholder`);
  };

  for (const [id, a] of Object.entries(assets)) {
    if (!a.src) err(`assets.${id}: missing src`);
    if (!a.alt && a.alt !== '') warn(`assets.${id}: missing alt text`);
    if (a.w != null && !(a.w > 0 && a.h > 0)) err(`assets.${id}: invalid size ${a.w}×${a.h}`);
    if (a.window && !(a.window.length === 4 && a.window.every((n) => n >= 0 && n <= 1))) err(`assets.${id}: window must be [x0,y0,x1,y1] in 0–1`);
  }

  // Building + floors
  const b = doc.building;
  needAsset(b.elevation?.asset, 'building.elevation');
  if (!aspectOk(b.elevation?.frame, assets[b.elevation?.asset])) err('building.elevation: frame does not match the exterior image aspect — floor hotspots need recalibrating');
  const levels = new Set();
  const floorIds = new Set();
  const floorSlugs = new Set();
  for (const f of b.floors || []) {
    const where = `floor ${f.id}`;
    if (floorIds.has(f.id)) err(`${where}: duplicate id`);
    if (floorSlugs.has(f.slug)) err(`${where}: duplicate slug "${f.slug}"`);
    floorIds.add(f.id);
    floorSlugs.add(f.slug);
    if (!doc.plates[f.plate]) err(`${where}: unknown plate "${f.plate}"`);
    if (!['guest', 'public'].includes(f.kind)) err(`${where}: kind must be "guest" or "public"`);
    if (!Number.isFinite(f.level) || levels.has(f.level)) err(`${where}: level must be a unique number`);
    levels.add(f.level);
    for (const u of f.unitIds || []) if (doc.units[u] && doc.units[u].floor !== f.id) err(`${where}: lists unit "${u}" that belongs to ${doc.units[u].floor}`);
    if (!Array.isArray(f.hotspot) || !f.hotspot.length || !f.hotspot.every(isPoly)) err(`${where}: hotspot must be a list of polygons with 0–1 points`);
    for (const u of f.unitIds || []) if (!doc.units[u]) err(`${where}: unknown unit "${u}"`);
  }

  // Plates
  for (const [id, p] of Object.entries(doc.plates)) {
    needAsset(p.asset, `plate ${id}`);
    if (!aspectOk(p.frame, assets[p.asset])) err(`plate ${id}: frame does not match the plan image aspect — room polygons need recalibrating`);
    for (const [sid, s] of Object.entries(p.slots || {})) {
      if (!isPoly(s.points)) err(`plate ${id} slot ${sid}: invalid polygon`);
      if (s.type !== 'space' && !doc.roomTypes[s.type]) err(`plate ${id} slot ${sid}: unknown room type "${s.type}"`);
      if (s.type === 'space' && s.amenity && !doc.amenities?.[s.amenity]) err(`plate ${id} slot ${sid}: unknown amenity "${s.amenity}"`);
      if ((s.bearings || []).some((b) => !isBearing(b))) err(`plate ${id} slot ${sid}: bearings must be numbers in 0–359`);
      if (s.type !== 'space' && !(s.bearings || []).length) warn(`plate ${id} slot ${sid}: no bearings, so no window views can be chosen`);
    }
  }

  // Room types
  for (const [id, t] of Object.entries(doc.roomTypes)) {
    if (!t.name) err(`roomType ${id}: missing name`);
    for (const a of t.interiors || []) needAsset(a, `roomType ${id} interiors`);
  }

  // Home tours (optional per room type)
  for (const [id, t] of Object.entries(doc.roomTypes)) {
    if (!t.tour) continue;
    const spots = t.tour.spots || {};
    if (!spots[t.tour.start]) err(`roomType ${id} tour: start spot "${t.tour.start}" does not exist`);
    for (const [sid, s] of Object.entries(spots)) {
      needAsset(s.pano, `roomType ${id} tour spot ${sid}`);
      const a = assets[s.pano];
      if (a && a.w && Math.abs(a.w / a.h - 2) > 0.01) err(`roomType ${id} tour spot ${sid}: panorama must be 2:1 equirectangular (is ${a.w}×${a.h})`);
      if (s.pos && !(s.pos.length === 2 && s.pos.every(Number.isFinite))) err(`roomType ${id} tour spot ${sid}: pos must be [x, y] (fractions of the room)`);
      if (s.bearing != null && !isBearing(s.bearing)) err(`roomType ${id} tour spot ${sid}: bearing must be 0–359`);
      if (s.flip != null && typeof s.flip !== 'boolean') err(`roomType ${id} tour spot ${sid}: flip must be true or false`);
      for (const mk of s.marks || []) if (!mk.label || !Number.isFinite(mk.yaw) || Math.abs(mk.yaw) > 180) err(`roomType ${id} tour spot ${sid}: each mark needs a label and a yaw −180…180`);
      for (const l of s.links || []) {
        if (!spots[l.to]) err(`roomType ${id} tour spot ${sid}: link to unknown spot "${l.to}"`);
        if (!Number.isFinite(l.yaw) || Math.abs(l.yaw) > 180) err(`roomType ${id} tour spot ${sid}: link yaw must be −180…180`);
      }
    }
  }

  // Units
  const slugsByFloor = {};
  const occupied = new Set();
  for (const [id, u] of Object.entries(doc.units)) {
    const where = `unit ${id}`;
    const floor = (b.floors || []).find((f) => f.id === u.floor);
    if (!floor) {
      err(`${where}: unknown floor "${u.floor}"`);
      continue;
    }
    const slot = doc.plates[floor.plate]?.slots?.[u.slot];
    if (!slot) err(`${where}: slot "${u.slot}" not on plate "${floor.plate}"`);
    if (!doc.roomTypes[u.type]) err(`${where}: unknown room type "${u.type}"`);
    if (slot?.type === 'space') err(`${where}: slot "${u.slot}" is a public space, not a room`);
    else if (slot && slot.type !== u.type) warn(`${where}: type "${u.type}" differs from its slot type "${slot.type}"`);
    if (occupied.has(`${u.floor}/${u.slot}`)) err(`${where}: another unit already occupies ${u.floor}/${u.slot}`);
    occupied.add(`${u.floor}/${u.slot}`);
    if ((u.bearings || []).some((x) => !isBearing(x))) err(`${where}: bearings must be numbers in 0–359`);
    if (!floor.unitIds?.includes(id)) warn(`${where}: not listed in ${floor.id}.unitIds`);
    slugsByFloor[u.floor] ??= new Set();
    if (slugsByFloor[u.floor].has(u.slug)) err(`${where}: duplicate slug "${u.slug}" on ${u.floor}`);
    slugsByFloor[u.floor].add(u.slug);
    if (u.facade && !isPoly(u.facade)) err(`${where}: invalid facade polygon`);
    if (Array.isArray(u.views)) for (const v of u.views) if (!doc.viewSets[v]) err(`${where}: unknown view set "${v}"`);
    for (const a of u.interiors || []) needAsset(a, `${where} interiors`);
  }

  // View sets
  for (const [id, v] of Object.entries(doc.viewSets)) {
    if (!v.variants?.day?.length) err(`viewSet ${id}: needs at least one day image`);
    for (const list of Object.values(v.variants || {})) for (const a of list) needAsset(a, `viewSet ${id}`);
    if (!(Array.isArray(v.bearingRange) && v.bearingRange.length === 2 && v.bearingRange.every((n) => Number.isFinite(n) && n >= 0 && n <= 360))) err(`viewSet ${id}: bearingRange must be [from, to] in 0–360`);
    if (!v.direction) err(`viewSet ${id}: missing direction label`);
  }

  for (const [id, a] of Object.entries(doc.amenities || {})) if (a.asset) needAsset(a.asset, `amenity ${id}`);

  return { errors, warnings };
}
