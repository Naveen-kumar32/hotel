/**
 * Publish the 3D room renders (scripts/blender/render_rooms.py) into the project.
 *
 *   node scripts/apply-room-renders.mjs [--dry]
 *
 * For every room type in scripts/room-layouts.mjs:
 *  - converts assets-src/rooms/renders/<type>-<spot>.png to JPEG panoramas (+ 2048 px variant)
 *    and <type>-hero.png to the room's interior photo (+ 1600 px variant) in public/images/
 *    (new "-3d" file names: earlier images are kept, never overwritten);
 *  - registers them as assets;
 *  - rewrites the room type's tour from the layout: viewpoints at their plan positions, each
 *    link's marker yaw computed from the door it walks through (so markers sit on the doors).
 * Only files this script made ("-3d" in the name) are ever replaced.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYOUTS, viaPoint, yawTo } from './room-layouts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const renders = resolve(root, 'assets-src/rooms/renders');
const imgs = resolve(root, 'public/images');
const projectFile = resolve(root, 'public/data/projects/elysian/project.json');
const dry = process.argv.includes('--dry');
const TYPE_KEY = { 'deluxe-balcony': 'deluxe', 'valley-room': 'valley', 'corner-suite': 'corner', 'sky-suite': 'sky' };

const sips = (...a) => execFileSync('sips', a, { stdio: 'pipe' });
function toJpeg(src, out, width) {
  if (!out.includes('-3d')) throw new Error(`refusing to write ${out}: only "-3d" files are managed here`);
  if (dry) return;
  const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', '84'];
  if (width) args.push('--resampleWidth', String(width));
  sips(...args, src, '--out', out);
}
const size = (file) => {
  const o = sips('-g', 'pixelWidth', '-g', 'pixelHeight', file).toString();
  return [Number(/pixelWidth: (\d+)/.exec(o)[1]), Number(/pixelHeight: (\d+)/.exec(o)[1])];
};

const p = JSON.parse(readFileSync(projectFile, 'utf8'));
let changed = 0;

for (const [type, L] of Object.entries(LAYOUTS)) {
  const key = TYPE_KEY[type];
  const rt = p.roomTypes[type];
  if (!rt) continue;
  const missing = L.spots.filter((s) => !existsSync(resolve(renders, `${type}-${s.id}.png`)));
  if (missing.length) {
    console.log(`· ${type}: skipped, no render yet for ${missing.map((s) => s.id).join(', ')}`);
    continue;
  }
  const byId = Object.fromEntries(L.spots.map((s) => [s.id, s]));
  const spots = {};
  for (const s of L.spots) {
    const png = resolve(renders, `${type}-${s.id}.png`);
    const [w, h] = size(png);
    const base = `tours/elysian-${key}-${s.id}-3d-360`;
    toJpeg(png, resolve(imgs, `${base}.jpg`));
    toJpeg(png, resolve(imgs, `${base}-2048.jpg`), 2048);
    const assetId = `ast_pano3d_${key}_${s.id}`;
    p.assets[assetId] = {
      src: `${base}.jpg`,
      w,
      h,
      alt: `360° view: ${s.label.toLowerCase()}`,
      status: 'final',
      projection: 'equirectangular',
      display: 'exact', // true geometry: free to look up and down
      variants: [{ src: `${base}-2048.jpg`, w: 2048 }, { src: `${base}.jpg`, w }],
      generated: { tool: 'blender', from: 'scripts/room-layouts.mjs' },
    };
    const link = (l) => {
      const target = byId[l.to];
      const at = l.via ? viaPoint(L, l.via) : target.at;
      return { to: l.to, yaw: yawTo(s, at), pitch: l.via ? -8 : -12, label: target.label };
    };
    spots[s.id] = {
      label: s.label,
      pano: assetId,
      yaw: s.yaw || 0,
      pos: [+(s.at[0] / L.w).toFixed(4), +(s.at[1] / L.h).toFixed(4)],
      bearing: s.bearing,
      links: (s.links || []).map(link),
      ...(s.marks?.length ? { marks: s.marks.map((m) => ({ label: m.label, yaw: yawTo(s, viaPoint(L, m.via)), pitch: -2 })) } : {}),
    };
  }
  rt.tour = { start: L.start, spots };

  // the room page photo, rendered from the same 3D room
  const heroPng = resolve(renders, `${type}-hero.png`);
  if (existsSync(heroPng)) {
    const meta = JSON.parse(readFileSync(resolve(renders, `${type}-hero.json`), 'utf8'));
    const [w, h] = size(heroPng);
    const base = `interiors/elysian-${type}-3d`;
    toJpeg(heroPng, resolve(imgs, `${base}.jpg`));
    toJpeg(heroPng, resolve(imgs, `${base}-1600.jpg`), 1600);
    const id = `ast_int3d_${key}`;
    p.assets[id] = {
      src: `${base}.jpg`,
      w,
      h,
      alt: `${rt.name}, rendered from its floor plan`,
      status: 'final',
      ...(meta.window ? { window: meta.window } : {}),
      variants: [{ src: `${base}-1600.jpg`, w: 1600 }, { src: `${base}.jpg`, w }],
      generated: { tool: 'blender', from: 'scripts/room-layouts.mjs' },
    };
    rt.interiors = [id];
  }
  changed++;
  console.log(`✓ ${type}: ${L.spots.length} panoramas${existsSync(heroPng) ? ' + room photo' : ''}`);
}

if (changed && !dry) {
  p.revision += 1;
  p.updatedAt = new Date().toISOString();
  writeFileSync(projectFile, JSON.stringify(p, null, 2) + '\n');
  console.log(`project.json → revision ${p.revision}`);
}
