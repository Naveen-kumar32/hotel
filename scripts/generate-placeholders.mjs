/**
 * Elysian asset generator.
 *
 *   npm run placeholders            (add -- --force to overwrite)
 *   node scripts/generate-placeholders.mjs --force --floors-only   (redraw the floor plans only)
 *
 * 1. Floor-plate drawings (final assets): public/images/floors/elysian-plate-*.svg
 *    Drawn from scripts/elysian-geometry.mjs, so the room polygons in
 *    project.json line up exactly with the drawing.
 * 2. Placeholders for images that will be generated later (rendered as
 *    illustrations and clearly marked "PLACEHOLDER"):
 *    - window views per orientation, day + night  → public/images/views/
 *    - room interiors per room type               → public/images/interiors/
 * Existing files are skipped unless --force is passed.
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, PLATE_Y, GUEST_SLOTS, SKY_SLOTS, GROUND_SLOTS } from './elysian-geometry.mjs';
import { LAYOUTS, PX_PER_M, DIRV } from './room-layouts.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images');
const force = process.argv.includes('--force');

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 10) / 10;
const pts = (arr) => arr.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

function write(rel, svg) {
  const file = resolve(root, rel);
  if (existsSync(file) && !force) return console.log('  · skip', rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, svg.replace(/\n\s+/g, '\n'));
  console.log('  ✓', rel, `(${(svg.length / 1024).toFixed(0)} KB)`);
}

const PLACEHOLDER_MARK = (W, H) => `
  <g font-family="Helvetica Neue, Arial, sans-serif" font-size="22" letter-spacing="5" fill="#fff" opacity="0.6">
    <rect x="${W - 330}" y="${H - 74}" width="290" height="40" fill="#000" opacity="0.35"/>
    <text x="${W - 185}" y="${H - 47}" text-anchor="middle">PLACEHOLDER</text>
  </g>`;

/* ================================================================== */
/* 1. FLOOR PLATES                                                     */
/* ================================================================== */
const INK = '#26231f';
const PAPER = '#f4f0e9';
const FONT = 'Helvetica Neue, Arial, sans-serif';

function bed(x, y, w, h) {
  return `<g fill="none" stroke="${INK}" stroke-width="1.2"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>
    <rect x="${x + 6}" y="${y + 5}" width="${w / 2 - 9}" height="14" rx="3"/><rect x="${x + w / 2 + 3}" y="${y + 5}" width="${w / 2 - 9}" height="14" rx="3"/>
    <line x1="${x}" x2="${x + w}" y1="${y + 30}" y2="${y + 30}"/></g>`;
}
function sofa(x, y, w) {
  return `<g fill="none" stroke="${INK}" stroke-width="1.2"><path d="M${x} ${y}h${w}v26h-${w}z"/><path d="M${x + 8} ${y + 8}h${w - 16}"/>
    <rect x="${x + w / 2 - 22}" y="${y - 40}" width="44" height="26" rx="3"/></g>`;
}
function bath(x, y, w, h) {
  return `<g fill="none" stroke="${INK}" stroke-width="1.1"><rect x="${x}" y="${y}" width="${w}" height="${h}"/>
    <rect x="${x + 6}" y="${y + 6}" width="${w * 0.45}" height="${h - 12}" rx="8"/><circle cx="${x + w - 16}" cy="${y + h / 2}" r="8"/></g>`;
}
function table(cx, cy, r, chairs = 4) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.1"/>`;
  for (let i = 0; i < chairs; i++) {
    const a = (i / chairs) * Math.PI * 2;
    s += `<rect x="${f(cx + Math.cos(a) * (r + 12) - 6)}" y="${f(cy + Math.sin(a) * (r + 12) - 6)}" width="12" height="12" fill="none" stroke="${INK}" stroke-width="1"/>`;
  }
  return s;
}
function door(x, y, dir) {
  // Quarter-circle swing from the corridor wall (dir -1: opens downward into a front room)
  const sweep = dir < 0 ? 0 : 1;
  return `<path d="M${x} ${y} l0 ${-26 * dir} a26 26 0 0 ${sweep} 26 ${26 * dir}" fill="none" stroke="${INK}" stroke-width="1"/>`;
}
const hatch = (id, op = 0.18, gap = 9) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${gap}" stroke="${INK}" stroke-opacity="${op}" stroke-width="1.2"/></pattern>`;

const xml = (s) => String(s).replace(/&(?!amp;|lt;|gt;)/g, '&amp;').replace(/</g, '&lt;');
function label(x, y, text, size = 12, weight = 500, op = 0.85, extra = '') {
  text = xml(text);
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" letter-spacing="2.2" fill="${INK}" fill-opacity="${op}" text-anchor="middle" ${extra}>${text}</text>`;
}


/*
 * Draw a room from its layout (scripts/room-layouts.mjs): the same numbers the 3D
 * rooms for the 360° panoramas are built from. Metres → plan pixels, mirrored for
 * end-of-wing suites.
 */
function drawLayout(slot, L) {
  const [[X0, Y0], , [X1]] = slot.poly;
  const m = !!slot.mirror;
  const k = PX_PER_M;
  const X = (x) => (m ? X1 - x * k : X0 + x * k);
  const Yp = (y) => Y0 + y * k;
  const sx = m ? -1 : 1;
  const ln = (x1, y1, x2, y2, w = 1.1, extra = '') => `<line x1="${f(X(x1))}" y1="${f(Yp(y1))}" x2="${f(X(x2))}" y2="${f(Yp(y2))}" stroke="${INK}" stroke-width="${w}" ${extra}/>`;
  // `extra` attributes override the defaults (an SVG element may not repeat an attribute)
  const attrs = (base, extra) => {
    const o = { ...base };
    for (const [, kk, v] of extra.matchAll(/([\w-]+)="([^"]*)"/g)) o[kk] = v;
    return Object.entries(o).map(([kk, v]) => `${kk}="${v}"`).join(' ');
  };
  const rect = (x0, y0, x1, y1, extra = '') => { const a = X(x0), b = X(x1); return `<rect ${attrs({ x: f(Math.min(a, b)), y: f(Yp(y0)), width: f(Math.abs(b - a)), height: f((y1 - y0) * k), fill: 'none', stroke: INK, 'stroke-width': 1.1 }, extra)}/>`; };
  const circ = (x, y, r, extra = '') => `<circle ${attrs({ cx: f(X(x)), cy: f(Yp(y)), r: f(r * k), fill: 'none', stroke: INK, 'stroke-width': 1 }, extra)}/>`;
  const wallSide = (side) => ({ n: [0, 0, L.w, 0], s: [0, L.h, L.w, L.h], w: [0, 0, 0, L.h], e: [L.w, 0, L.w, L.h] })[side];
  const along = (side, a) => (side === 'n' || side === 's' ? [a, side === 'n' ? 0 : L.h] : [side === 'w' ? 0 : L.w, a]);
  const out = [];
  const furn = [];
  const doors = [];

  for (const it of L.items) {
    switch (it.t) {
      case 'floor':
        out.push(rect(it.x0, it.y0, it.x1, it.y1, `fill="${INK}" fill-opacity="0.045" stroke="none"`));
        break;
      case 'rug':
        furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'stroke-width="0.6" stroke-dasharray="3 3" stroke-opacity="0.5"'));
        break;
      case 'wall':
        out.push(ln(it.a[0], it.a[1], it.b[0], it.b[1], 2));
        break;
      case 'glass': {
        // Window: cut the wall, then the glass line (and the sliding leaf's gap)
        const [a0, a1] = [along(it.side, it.from), along(it.side, it.to)];
        out.push(`<line x1="${f(X(a0[0]))}" y1="${f(Yp(a0[1]))}" x2="${f(X(a1[0]))}" y2="${f(Yp(a1[1]))}" stroke="${PAPER}" stroke-width="5.5"/>`);
        out.push(ln(a0[0], a0[1], a1[0], a1[1], 0.9));
        const [nx, ny] = DIRV[it.side];
        const o = 0.07;
        out.push(ln(a0[0] - nx * o, a0[1] - ny * o, a1[0] - nx * o, a1[1] - ny * o, 0.6));
        if (it.slider) {
          const [s0, s1] = [along(it.side, it.slider[0]), along(it.side, it.slider[1])];
          out.push(ln(s0[0] - nx * 0.14, s0[1] - ny * 0.14, s1[0] - nx * 0.14, s1[1] - ny * 0.14, 1.4));
        }
        break;
      }
      case 'door': {
        const [ux, uy] = DIRV[it.along];
        const [vx, vy] = DIRV[it.into];
        const A = [X(it.hinge[0]), Yp(it.hinge[1])];
        const r = it.w * k;
        const B = [A[0] + ux * sx * r, A[1] + uy * r];
        const C = [A[0] + vx * sx * r, A[1] + vy * r];
        const cross = (C[0] - A[0]) * (B[1] - A[1]) - (C[1] - A[1]) * (B[0] - A[0]);
        doors.push(`<line x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}" stroke="${PAPER}" stroke-width="${it.entry ? 9 : 5}"/>` +
          `<path d="M${f(A[0])} ${f(A[1])} L${f(C[0])} ${f(C[1])} A${f(r)} ${f(r)} 0 0 ${cross > 0 ? 1 : 0} ${f(B[0])} ${f(B[1])}" fill="none" stroke="${INK}" stroke-width="1"/>`);
        if (it.entry) {
          // arrow outside the entrance, pointing in
          const mx = (A[0] + B[0]) / 2 - vx * sx * 12, my = (A[1] + B[1]) / 2 - vy * 12;
          const tip = [mx + vx * sx * 7, my + vy * 7], b1 = [mx - vx * sx * 3 - vy * 6, my - vy * 3 + vx * sx * 6], b2 = [mx - vx * sx * 3 + vy * 6, my - vy * 3 - vx * sx * 6];
          doors.push(`<path d="M${f(tip[0])} ${f(tip[1])}L${f(b1[0])} ${f(b1[1])}L${f(b2[0])} ${f(b2[1])}Z" fill="${INK}"/>`);
        }
        break;
      }
      case 'opening': {
        const vert = Math.abs(it.a[0] - it.b[0]) < 1e-6;
        doors.push(`<line x1="${f(X(it.a[0]))}" y1="${f(Yp(it.a[1]))}" x2="${f(X(it.b[0]))}" y2="${f(Yp(it.b[1]))}" stroke="${PAPER}" stroke-width="5"/>`);
        for (const p of [it.a, it.b]) doors.push(vert ? ln(p[0] - 0.1, p[1], p[0] + 0.1, p[1], 1.4) : ln(p[0], p[1] - 0.1, p[0], p[1] + 0.1, 1.4));
        break;
      }
      case 'bed': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'rx="3"'));
        const w = it.x1 - it.x0, h = it.y1 - it.y0;
        if (it.head === 'n' || it.head === 's') {
          const y = it.head === 'n' ? it.y0 + 0.12 : it.y1 - 0.62;
          furn.push(rect(it.x0 + 0.12, y, it.x0 + w / 2 - 0.06, y + 0.5, 'rx="2"'), rect(it.x0 + w / 2 + 0.06, y, it.x1 - 0.12, y + 0.5, 'rx="2"'));
          const fy = it.head === 'n' ? it.y0 + 0.85 : it.y1 - 0.85;
          furn.push(ln(it.x0, fy, it.x1, fy, 0.8));
        } else {
          const x = it.head === 'w' ? it.x0 + 0.12 : it.x1 - 0.62;
          furn.push(rect(x, it.y0 + 0.12, x + 0.5, it.y0 + h / 2 - 0.06, 'rx="2"'), rect(x, it.y0 + h / 2 + 0.06, x + 0.5, it.y1 - 0.12, 'rx="2"'));
          const fx_ = it.head === 'w' ? it.x0 + 0.85 : it.x1 - 0.85;
          furn.push(ln(fx_, it.y0, fx_, it.y1, 0.8));
        }
        break;
      }
      case 'nightstand': furn.push(rect(it.at[0] - 0.22, it.at[1] - 0.2, it.at[0] + 0.22, it.at[1] + 0.2), circ(it.at[0], it.at[1], 0.09)); break;
      case 'wardrobe': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1));
        const hor = it.x1 - it.x0 >= it.y1 - it.y0;
        furn.push(hor ? ln(it.x0 + 0.05, (it.y0 + it.y1) / 2, it.x1 - 0.05, (it.y0 + it.y1) / 2, 0.6, 'stroke-dasharray="2 2"') : ln((it.x0 + it.x1) / 2, it.y0 + 0.05, (it.x0 + it.x1) / 2, it.y1 - 0.05, 0.6, 'stroke-dasharray="2 2"'));
        break;
      }
      case 'sofa': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'rx="3"'));
        const b = { n: [it.x0, it.y1 - 0.22, it.x1, it.y1 - 0.22], s: [it.x0, it.y0 + 0.22, it.x1, it.y0 + 0.22], e: [it.x0 + 0.22, it.y0, it.x0 + 0.22, it.y1], w: [it.x1 - 0.22, it.y0, it.x1 - 0.22, it.y1] }[it.face];
        furn.push(ln(...b, 0.9));
        break;
      }
      case 'armchair': case 'chair': {
        const s_ = it.t === 'armchair' ? 0.42 : 0.24;
        furn.push(rect(it.at[0] - s_, it.at[1] - s_, it.at[0] + s_, it.at[1] + s_, 'rx="2"'));
        const [fx_, fy_] = DIRV[it.face];
        furn.push(ln(it.at[0] - fx_ * s_ * 0.6 - fy_ * s_, it.at[1] - fy_ * s_ * 0.6 - fx_ * s_, it.at[0] - fx_ * s_ * 0.6 + fy_ * s_, it.at[1] - fy_ * s_ * 0.6 + fx_ * s_, 0.8));
        break;
      }
      case 'lounge_chair': furn.push(circ(it.at[0], it.at[1], 0.42), circ(it.at[0], it.at[1], 0.26, 'stroke-width="0.6"')); break;
      case 'coffee_table': case 'side_table': furn.push(circ(it.at[0], it.at[1], it.r)); break;
      case 'dining_table': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'rx="2"'));
        const n = (it.chairs || 4) / 2;
        for (let i = 0; i < n; i++) {
          const x = it.x0 + ((i + 0.5) * (it.x1 - it.x0)) / n;
          furn.push(rect(x - 0.2, it.y0 - 0.5, x + 0.2, it.y0 - 0.1), rect(x - 0.2, it.y1 + 0.1, x + 0.2, it.y1 + 0.5));
        }
        break;
      }
      case 'console': case 'desk': case 'bench': case 'island':
        furn.push(rect(it.x0, it.y0, it.x1, it.y1));
        break;
      case 'tv_console': furn.push(rect(it.x0, it.y0, it.x1, it.y1)); break;
      case 'kitchen_run': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1));
        for (const y of [it.y0 + 1.2, it.y0 + 1.75]) furn.push(circ((it.x0 + it.x1) / 2, y, 0.14));
        furn.push(rect(it.x0 + 0.08, it.y1 - 1.1, it.x1 - 0.08, it.y1 - 0.5, 'rx="3"'));
        break;
      }
      case 'stool': furn.push(circ(it.at[0], it.at[1], 0.2)); break;
      case 'vanity': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1));
        const hor = it.x1 - it.x0 >= it.y1 - it.y0;
        const n = it.basins || 1;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          furn.push(hor ? circ(it.x0 + t * (it.x1 - it.x0), (it.y0 + it.y1) / 2, 0.17) : circ((it.x0 + it.x1) / 2, it.y0 + t * (it.y1 - it.y0), 0.17));
        }
        break;
      }
      case 'bathtub': furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'rx="6"'), rect(it.x0 + 0.1, it.y0 + 0.1, it.x1 - 0.1, it.y1 - 0.1, 'rx="5" stroke-width="0.7"')); break;
      case 'shower': {
        furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'stroke-width="0.8"'), ln(it.x0, it.y0, it.x1, it.y1, 0.5), ln(it.x1, it.y0, it.x0, it.y1, 0.5));
        const g = { x0: [it.x0, it.y0, it.x0, it.y1], x1: [it.x1, it.y0, it.x1, it.y1], y0: [it.x0, it.y0, it.x1, it.y0], y1: [it.x0, it.y1, it.x1, it.y1] }[it.glass];
        furn.push(ln(...g, 1.6));
        break;
      }
      case 'toilet': {
        const [fx_, fy_] = DIRV[it.face];
        furn.push(`<ellipse cx="${f(X(it.at[0] + fx_ * 0.06))}" cy="${f(Yp(it.at[1] + fy_ * 0.06))}" rx="${f((fx_ ? 0.26 : 0.19) * k)}" ry="${f((fy_ ? 0.26 : 0.19) * k)}" fill="none" stroke="${INK}" stroke-width="0.9"/>`);
        furn.push(rect(it.at[0] - fx_ * 0.3 - Math.abs(fy_) * 0.2 - Math.abs(fx_) * 0.06, it.at[1] - fy_ * 0.3 - Math.abs(fx_) * 0.2 - Math.abs(fy_) * 0.06, it.at[0] - fx_ * 0.3 + Math.abs(fy_) * 0.2 + Math.abs(fx_) * 0.06, it.at[1] - fy_ * 0.3 + Math.abs(fx_) * 0.2 + Math.abs(fy_) * 0.06));
        break;
      }
      case 'plant': furn.push(circ(it.at[0], it.at[1], Math.max(0.22, it.size * 0.22), `fill="#9fb08f" fill-opacity="0.5" stroke-width="0.7"`)); break;
      case 'outdoor_set': furn.push(circ(it.at[0], it.at[1], 0.4), ...[[0, -0.75], [0, 0.75], [-0.75, 0], [0.75, 0]].map(([dx, dy]) => rect(it.at[0] + dx - 0.2, it.at[1] + dy - 0.2, it.at[0] + dx + 0.2, it.at[1] + dy + 0.2))); break;
      case 'lounger': furn.push(rect(it.x0, it.y0, it.x1, it.y1, 'rx="3"'), ln(it.x0, it.y0 + 0.6, it.x1, it.y0 + 0.6, 0.7)); break;
      default: break;
    }
  }
  // Room names (small, in the clear part of each room)
  for (const t of L.tags || []) out.push(label(X(t.at[0]), Yp(t.at[1]), t.text, t.size || 7, 600, 0.45));
  return out.join('') + furn.join('') + doors.join('');
}
/*
 * Room layouts are drawn to match the generated photos and 360° panoramas of each
 * room type (furniture positions were read off the panoramas' compass angles).
 * Coordinates are fractions of the room box; `mirror` flips end-of-wing suites.
 */
function roomFurniture(slot) {
  const [[X0, Y0], , [X1, Y1]] = slot.poly;
  const W = X1 - X0;
  const H = Y1 - Y0;
  const m = !!slot.mirror;
  // fraction → absolute (mirrored horizontally when needed)
  const fx = (f) => X0 + W * (m ? 1 - f : f);
  const fy = (f) => Y0 + H * f;
  const R = (a, b, c, d) => { const xa = fx(a), xb = fx(c); return [Math.min(xa, xb), fy(b), Math.abs(xb - xa), fy(d) - fy(b)]; };
  const box = (a, b, c, d, extra = '') => { const [x, y, w, h] = R(a, b, c, d); return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="none" stroke="${INK}" stroke-width="1.1" ${extra}/>`; };
  const wall = (a, b, c, d) => `<line x1="${f(fx(a))}" y1="${f(fy(b))}" x2="${f(fx(c))}" y2="${f(fy(d))}" stroke="${INK}" stroke-width="2"/>`;
  const circle = (a, b, r, fill = 'none') => `<circle cx="${f(fx(a))}" cy="${f(fy(b))}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="1"/>`;
  // Bed with its headboard on the given side ('w' | 'n' | 'e'); pillows at the headboard
  const bedH = (a, b, c, d, head) => {
    const [x, y, w, h] = R(a, b, c, d);
    const west = (head === 'w') !== m; // a mirrored room puts a west headboard on the east
    let pil = '';
    if (head === 'n') pil = `<rect x="${f(x + 5)}" y="${f(y + 5)}" width="${f(w / 2 - 8)}" height="12" rx="3"/><rect x="${f(x + w / 2 + 3)}" y="${f(y + 5)}" width="${f(w / 2 - 8)}" height="12" rx="3"/><line x1="${f(x)}" x2="${f(x + w)}" y1="${f(y + 24)}" y2="${f(y + 24)}"/>`;
    else {
      const px = west ? x + 5 : x + w - 17;
      pil = `<rect x="${f(px)}" y="${f(y + 5)}" width="12" height="${f(h / 2 - 8)}" rx="3"/><rect x="${f(px)}" y="${f(y + h / 2 + 3)}" width="12" height="${f(h / 2 - 8)}" rx="3"/><line x1="${f(west ? x + 22 : x + w - 22)}" x2="${f(west ? x + 22 : x + w - 22)}" y1="${f(y)}" y2="${f(y + h)}"/>`;
    }
    return `<g fill="none" stroke="${INK}" stroke-width="1.2"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="3"/>${pil}</g>`;
  };
  const tub = (a, b, c, d) => { const [x, y, w, h] = R(a, b, c, d); return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(Math.min(w, h) / 2.4)}" fill="none" stroke="${INK}" stroke-width="1.1"/>`; };
  const shower = (a, b, c, d) => { const [x, y, w, h] = R(a, b, c, d); return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="none" stroke="${INK}" stroke-width="1"/><line x1="${f(x)}" y1="${f(y)}" x2="${f(x + w)}" y2="${f(y + h)}" stroke="${INK}" stroke-width="0.6"/><line x1="${f(x + w)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + h)}" stroke="${INK}" stroke-width="0.6"/>`; };
  const doorArc = (a, b, dir) => { const x = fx(a), y = fy(b), r = 22, sx = m ? -1 : 1; return `<path d="M${f(x)} ${f(y)} l${f(sx * r)} 0 a${r} ${r} 0 0 ${(dir > 0) !== m ? 1 : 0} ${f(-sx * r)} ${f(dir * r)}" fill="none" stroke="${INK}" stroke-width="0.9"/>`; };
  // Door in any wall: hinge at (a, b); `along` = direction of the closed leaf along the wall,
  // `into` = side it swings to (each one of 'n' | 's' | 'e' | 'w'). Cuts the wall and draws leaf + swing.
  const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  const swing = (a, b, along, into, r = 20) => {
    const sx = m ? -1 : 1;
    const [ux, uy] = DIR[along], [vx, vy] = DIR[into];
    const A = [fx(a), fy(b)];
    const B = [A[0] + ux * sx * r, A[1] + uy * r]; // closed position (the opening)
    const C = [A[0] + vx * sx * r, A[1] + vy * r]; // open leaf
    const cross = (C[0] - A[0]) * (B[1] - A[1]) - (C[1] - A[1]) * (B[0] - A[0]);
    return `<line x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}" stroke="${PAPER}" stroke-width="9"/>` +
      `<path d="M${f(A[0])} ${f(A[1])} L${f(C[0])} ${f(C[1])} A${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${f(B[0])} ${f(B[1])}" fill="none" stroke="${INK}" stroke-width="1"/>`;
  };
  // Doorless opening in a wall (paper gap with thin jambs)
  const gap = (a, b, c, d) => {
    const [x1, y1, x2, y2] = [fx(a), fy(b), fx(c), fy(d)];
    const vert = Math.abs(x1 - x2) < 0.5;
    const j = (x, y) => (vert ? `<line x1="${f(x - 3)}" y1="${f(y)}" x2="${f(x + 3)}" y2="${f(y)}" stroke="${INK}" stroke-width="1.4"/>` : `<line x1="${f(x)}" y1="${f(y - 3)}" x2="${f(x)}" y2="${f(y + 3)}" stroke="${INK}" stroke-width="1.4"/>`);
    return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${PAPER}" stroke-width="7"/>` + j(x1, y1) + j(x2, y2);
  };
  const tag = (a, b, text, size = 7) => label(fx(a), fy(b), text, size, 600, 0.45);
  // Main entrance: a door plus a solid arrow outside it pointing in
  const entry = (a, b, along, into) => {
    const sx = m ? -1 : 1;
    const [ux, uy] = DIR[along], [vx, vy] = DIR[into];
    const mx = fx(a) + ux * sx * 11 - vx * sx * 12, my = fy(b) + uy * 11 - vy * 12; // centre of the opening, outside
    const tip = [mx + vx * sx * 7, my + vy * 7], b1 = [mx - vx * sx * 3 + -vy * 6, my - vy * 3 + vx * sx * 6], b2 = [mx - vx * sx * 3 + vy * 6, my - vy * 3 - vx * sx * 6];
    return swing(a, b, along, into, 22) + `<path d="M${f(tip[0])} ${f(tip[1])}L${f(b1[0])} ${f(b1[1])}L${f(b2[0])} ${f(b2[1])}Z" fill="${INK}"/>`;
  };
  const out = [];
  if (LAYOUTS[slot.type]) return drawLayout(slot, LAYOUTS[slot.type]);
  switch (slot.type) {
    case 'space': {
      const [x0, y0, x1, y1] = [X0, Y0, X1, Y1];
      const w = W, h = H;
      const front = y0 >= PLATE_Y.corrBot;
      if (slot.id === 'restaurant') for (let i = 0; i < 6; i++) out.push(table(x0 + 60 + i * 95, y0 + 70, 18, 4));
      if (slot.id === 'dining') out.push(`<rect x="${x0 + 90}" y="${y0 + 55}" width="${w - 180}" height="40" fill="none" stroke="${INK}" stroke-width="1.1"/>`);
      if (slot.id === 'lounge') out.push(sofa(x0 + 40, y0 + 80, 140) + sofa(x0 + 260, y0 + 80, 140));
      if (slot.id === 'spa') out.push(`<rect x="${x0 + 60}" y="${y0 + 30}" width="${w - 200}" height="90" rx="6" fill="#bcd3d6" fill-opacity="0.45" stroke="${INK}" stroke-width="1.1"/>`);
      if (slot.id === 'gym') for (let i = 0; i < 4; i++) out.push(`<rect x="${x0 + 40}" y="${y0 + 40 + i * 70}" width="90" height="26" rx="4" fill="none" stroke="${INK}" stroke-width="1"/>`);
      if (slot.id === 'lobby') out.push(`<circle cx="${x0 + w / 2}" cy="${y0 + 240}" r="34" fill="none" stroke="${INK}" stroke-width="1.1"/>`);
      if (slot.id === 'terrace') for (let i = 0; i < 3; i++) out.push(`<circle cx="${x0 + 50 + i * 40}" cy="${y0 + 80}" r="14" fill="#9fb08f" fill-opacity="0.5" stroke="${INK}" stroke-width="0.8"/>`);
      const ly = slot.id === 'lobby' ? y0 + 300 : y1 - 16;
      out.push(label(x0 + w / 2, front ? ly : ly, slot.label.toUpperCase(), 11, 600, 0.6));
      break;
    }
  }
  return out.join('');
}

function plate({ title, subtitle, slots, kind }) {
  const { w: W, h: H } = PLAN;
  const Y = PLATE_Y;
  const out = [];
  const railY = kind === 'sky' ? Y.front + 90 : Y.balcony;

  // Terraces & balconies
  if (kind === 'guest' || kind === 'sky') {
    const depth = kind === 'sky' ? 90 : Y.balcony - Y.front;
    out.push(`<rect x="250" y="${Y.front}" width="450" height="${depth}" fill="url(#hatch)"/><rect x="900" y="${Y.front}" width="450" height="${depth}" fill="url(#hatch)"/>`);
    out.push(`<line x1="250" x2="700" y1="${railY}" y2="${railY}" stroke="${INK}" stroke-width="1.4"/><line x1="900" x2="1350" y1="${railY}" y2="${railY}" stroke="${INK}" stroke-width="1.4"/>`);
  }
  if (kind === 'sky') {
    out.push(`<rect x="80" y="${Y.rear}" width="170" height="${Y.front - Y.rear}" fill="url(#hatch)"/><rect x="1350" y="${Y.rear}" width="170" height="${Y.front - Y.rear}" fill="url(#hatch)"/>`);
    for (const x of [120, 210, 1390, 1480]) for (const y of [Y.rear + 50, Y.front - 50]) out.push(`<circle cx="${x}" cy="${y}" r="20" fill="#9fb08f" fill-opacity="0.55" stroke="${INK}" stroke-width="0.8"/>`);
    for (const x of [165, 1435]) out.push(label(x, Y.rear + 165, 'ROOF', 10, 600, 0.55) + label(x, Y.rear + 181, 'TERRACE', 10, 600, 0.55));
  }
  if (kind === 'ground') {
    out.push(`<rect x="560" y="${Y.front}" width="480" height="140" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="8 6"/>`);
    out.push(label(800, Y.front + 80, 'PORTE-COCHÈRE', 10, 600, 0.5));
  }

  // Corridor (the sky level only has the lift lobby between the two suites)
  if (kind !== 'sky') out.push(`<rect x="250" y="${Y.corrTop}" width="1100" height="${Y.corrBot - Y.corrTop}" fill="${INK}" fill-opacity="0.05"/>`);
  else out.push(`<rect x="700" y="${Y.corrTop}" width="200" height="${Y.corrBot - Y.corrTop}" fill="${INK}" fill-opacity="0.05"/>` + label(800, Y.corrTop + 24, 'LIFT LOBBY', 8, 600, 0.5));

  // Atrium: lifts + stair at the rear, void at the front
  out.push(`<rect x="700" y="${Y.corrBot}" width="200" height="${Y.front - Y.corrBot}" fill="url(#hatchLight)"/>`);
  if (kind !== 'ground') out.push(label(800, Y.corrBot + 80, 'ATRIUM VOID', 10, 600, 0.5));
  for (let i = 0; i < 3; i++) {
    const x = 716 + i * 58;
    out.push(`<rect x="${x}" y="${Y.rear + 18}" width="48" height="48" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M${x} ${Y.rear + 18}L${x + 48} ${Y.rear + 66}M${x + 48} ${Y.rear + 18}L${x} ${Y.rear + 66}" stroke="${INK}" stroke-width="0.8"/>`);
  }
  for (let i = 0; i < 7; i++) out.push(`<line x1="712" x2="888" y1="${Y.rear + 84 + i * 8}" y2="${Y.rear + 84 + i * 8}" stroke="${INK}" stroke-width="0.8"/>`);
  out.push(label(800, Y.rear + 150, 'LIFTS · STAIR', 9, 600, 0.5));

  // Rooms (outlines first, so doors drawn with the furniture can cut openings in them)
  for (const s of slots) out.push(`<polygon points="${pts(s.poly)}" fill="none" stroke="${INK}" stroke-width="2.4"/>`);

  // Exterior walls with glazing marks
  for (const [a, b] of [[80, 700], [900, 1520]]) {
    const x0 = kind === 'sky' && a === 80 ? 250 : a;
    const x1 = kind === 'sky' && b === 1520 ? 1350 : b;
    out.push(`<rect x="${x0}" y="${Y.rear}" width="${x1 - x0}" height="${Y.front - Y.rear}" fill="none" stroke="${INK}" stroke-width="7"/>`);
    // Ground floor: decorative glazing. Guest + sky floors: each room draws its own windows (room-layouts.mjs)
    if (kind === 'ground') for (let x = x0 + 30; x < x1 - 20; x += 50) out.push(`<line x1="${x}" x2="${x + 30}" y1="${Y.front}" y2="${Y.front}" stroke="${PAPER}" stroke-width="3"/><line x1="${x}" x2="${x + 30}" y1="${Y.rear}" y2="${Y.rear}" stroke="${PAPER}" stroke-width="3"/>`);
  }
  out.push(`<rect x="700" y="${Y.rear}" width="200" height="${Y.front - Y.rear}" fill="none" stroke="${INK}" stroke-width="3"/>`);
  // Room interiors last: their door openings cut through every wall line drawn above
  for (const s of slots) out.push(roomFurniture(s));

  // Orientation, north arrow, scale bar, title block
  out.push(label(800, kind === 'ground' ? Y.front + 175 : railY + 40, 'SOUTH · GARDENS &amp; FORECOURT', 11, 600, 0.55));
  out.push(label(800, Y.rear - 34, 'NORTH · MOUNTAIN VALLEY', 11, 600, 0.55));
  out.push(label(44, Y.rear + 170, 'WEST', 11, 600, 0.55, `transform="rotate(-90 44 ${Y.rear + 170})"`));
  out.push(label(1556, Y.rear + 170, 'EAST', 11, 600, 0.55, `transform="rotate(90 1556 ${Y.rear + 170})"`));
  out.push(`<g transform="translate(1500 84)"><circle r="26" fill="none" stroke="${INK}" stroke-width="1"/><path d="M0 -20 L7 8 L0 3 L-7 8 Z" fill="${INK}"/>${label(0, 46, 'N', 11, 600, 0.8)}</g>`);
  out.push(`<g transform="translate(80 ${H - 44})" font-family="${FONT}" font-size="10" fill="${INK}" fill-opacity="0.7">
    <rect width="50" height="6" fill="${INK}"/><rect x="50" width="50" height="6" fill="none" stroke="${INK}"/><rect x="100" width="100" height="6" fill="${INK}"/>
    <text y="22">0</text><text x="96" y="22">4</text><text x="188" y="22">8 m</text></g>`);
  out.push(`<g font-family="${FONT}" fill="${INK}"><text x="${W - 80}" y="${H - 50}" font-size="13" font-weight="600" letter-spacing="3" text-anchor="end">${title}</text>
    <text x="${W - 80}" y="${H - 30}" font-size="10" letter-spacing="2" fill-opacity="0.6" text-anchor="end">${subtitle}</text></g>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>${hatch('hatch')}${hatch('hatchLight', 0.1, 7)}
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="${INK}" stroke-opacity="0.045" stroke-width="1"/></pattern></defs>
  <rect width="${W}" height="${H}" fill="${PAPER}"/><rect width="${W}" height="${H}" fill="url(#grid)"/>
  ${out.join('\n')}
</svg>`;
}

/* ================================================================== */
/* 2. WINDOW VIEWS (placeholders)                                       */
/* ================================================================== */
const SKY = {
  south: { day: ['#6f95c4', '#bcd0e0', '#f2d3a2', '#f6c27f'], night: ['#060b18', '#121c36', '#2a3354', '#4b4462'] },
  north: { day: ['#5d8fc9', '#9cc0de', '#d6e6ee', '#e9efe9'], night: ['#03060f', '#0b1428', '#18233f', '#25304b'] },
  east: { day: ['#7aa2cf', '#c4d5e2', '#f3dcc1', '#fbcf9a'], night: ['#050915', '#101a33', '#25304f', '#3a3a58'] },
  west: { day: ['#4f6fa8', '#c58f78', '#f0a35e', '#f7c46c'], night: ['#060914', '#1a1a33', '#5a3340', '#c05f34'] },
};

function ridge(r, y, amp, color, step = 40) {
  let d = `M0 1080 L0 ${y}`;
  for (let x = 0; x <= 1960; x += step) d += ` L${x} ${f(y + Math.sin(x / (180 + amp * 3)) * amp + (r() - 0.5) * amp * 0.6)}`;
  return `<path d="${d} L1960 1080 Z" fill="${color}"/>`;
}
function tree(x, y, s, color, kind = 'olive') {
  if (kind === 'palm') {
    let p = `<path d="M${f(x)} ${f(y)} q ${6 * s} ${-90 * s} ${2 * s} ${-180 * s}" stroke="${color}" stroke-width="${5 * s}" fill="none"/>`;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + (i / 6) * Math.PI;
      p += `<path d="M${f(x + 2 * s)} ${f(y - 180 * s)} q ${f(Math.cos(a) * 40 * s)} ${f(-30 * s)} ${f(Math.cos(a) * 80 * s)} ${f(Math.abs(Math.sin(a)) * 30 * s + 10 * s)}" stroke="${color}" stroke-width="${4 * s}" fill="none" stroke-linecap="round"/>`;
    }
    return p;
  }
  if (kind === 'cypress') return `<ellipse cx="${f(x)}" cy="${f(y - 60 * s)}" rx="${f(10 * s)}" ry="${f(60 * s)}" fill="${color}"/>`;
  return `<rect x="${f(x - 2 * s)}" y="${f(y - 40 * s)}" width="${f(4 * s)}" height="${f(40 * s)}" fill="${color}"/><ellipse cx="${f(x)}" cy="${f(y - 55 * s)}" rx="${f(34 * s)}" ry="${f(24 * s)}" fill="${color}"/>`;
}

function outdoorView(orient, time, seed) {
  const r = rng(seed);
  const W = 1920, H = 1080;
  const night = time === 'night';
  const [c0, c1, c2, c3] = SKY[orient][time];
  const hill = night ? ['#141a26', '#0f141d', '#0b0f16'] : orient === 'north' ? ['#7f9fae', '#5f8170', '#466b4b'] : ['#9aa6a4', '#7e9474', '#5c7b4f'];
  const ground = night ? '#0c100f' : '#5a7447';
  const foliage = night ? '#0d1410' : '#40573a';
  const out = [];

  out.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="0.45" stop-color="${c1}"/><stop offset="0.8" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#ffd08a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);

  if (night) for (let i = 0; i < 120; i++) out.push(`<circle cx="${f(r() * W)}" cy="${f(r() * 480)}" r="${f(0.6 + r() * 1.3)}" fill="#fff" opacity="${f(0.2 + r() * 0.6)}"/>`);
  const mx = orient === 'east' ? 1500 : 420;
  if (night && orient !== 'west') out.push(`<circle cx="${mx}" cy="170" r="34" fill="#f4efdc" opacity="0.9"/><circle cx="${mx}" cy="170" r="90" fill="#f4efdc" opacity="0.06"/>`);
  const sx = orient === 'east' ? 460 : 1380;
  if (!night && (orient === 'east' || orient === 'west')) out.push(`<circle cx="${sx}" cy="520" r="200" fill="url(#glow)"/><circle cx="${sx}" cy="545" r="42" fill="#fff3d6"/>`);
  if (!night) for (let i = 0; i < 6; i++) out.push(`<ellipse cx="${f(r() * W)}" cy="${f(80 + r() * 260)}" rx="${f(120 + r() * 220)}" ry="${f(14 + r() * 22)}" fill="#fff" opacity="${f(0.12 + r() * 0.2)}"/>`);

  const horizon = orient === 'north' ? 520 : 600;
  out.push(ridge(r, horizon - (orient === 'north' ? 180 : 90), orient === 'north' ? 70 : 34, hill[0]));
  out.push(ridge(r, horizon - (orient === 'north' ? 90 : 40), orient === 'north' ? 50 : 26, hill[1]));
  out.push(ridge(r, horizon, 18, hill[2]));
  out.push(`<rect y="${horizon + 30}" width="${W}" height="${H - horizon}" fill="${ground}"/>`);

  if (orient === 'south') {
    out.push(`<ellipse cx="960" cy="930" rx="760" ry="190" fill="${night ? '#1d1f22' : '#a39d92'}"/>`);
    for (let i = 0; i < 14; i++) out.push(`<ellipse cx="960" cy="930" rx="${f(760 - i * 50)}" ry="${f(190 - i * 12.5)}" fill="none" stroke="${night ? '#2a2c30' : '#8f897e'}" stroke-width="1.5"/>`);
    out.push(`<ellipse cx="960" cy="925" rx="300" ry="70" fill="${night ? '#14201a' : '#4f6b3d'}"/><ellipse cx="960" cy="925" rx="300" ry="70" fill="none" stroke="${night ? '#ffcf86' : '#ddd5c4'}" stroke-width="4" opacity="${night ? 0.8 : 1}"/>`);
    out.push(`<ellipse cx="980" cy="900" rx="70" ry="34" fill="${night ? '#3a3a38' : '#bab3a6'}"/>`);
    for (let i = 0; i < 22; i++) out.push(`<circle cx="${f(700 + r() * 520)}" cy="${f(900 + r() * 50)}" r="${f(6 + r() * 6)}" fill="${night ? '#3a4a3a' : '#f1f0ea'}"/>`);
    for (let i = 0; i < 8; i++) out.push(tree(60 + i * 260 + r() * 40, horizon + 140, 1.2 + r() * 0.4, foliage, i % 3 === 1 ? 'palm' : 'olive'));
  }
  if (orient === 'north') {
    for (let row = 0; row < 7; row++) for (let i = 0; i < 26; i++) out.push(`<circle cx="${f(i * 78 + (row % 2) * 39 + r() * 10)}" cy="${f(horizon + 60 + row * 52)}" r="${f(8 + row * 2)}" fill="${foliage}" opacity="0.9"/>`);
    for (let i = 0; i < 8; i++) out.push(tree(240 + i * 210 + r() * 40, horizon + 120 + r() * 40, 0.9 + r() * 0.5, night ? '#070b09' : '#2c4430', 'cypress'));
    out.push(`<rect x="1240" y="${horizon + 44}" width="110" height="56" fill="${night ? '#2b2620' : '#d8c9ad'}"/><polygon points="1230,${horizon + 46} 1295,${horizon + 12} 1360,${horizon + 46}" fill="${night ? '#3a2a22' : '#a25d3e'}"/>`);
    if (night) out.push(`<rect x="1262" y="${horizon + 62}" width="14" height="16" fill="#ffc977"/><rect x="1312" y="${horizon + 62}" width="14" height="16" fill="#ffc977"/>`);
    out.push(`<path d="M0 ${horizon + 300} C 500 ${horizon + 220}, 900 ${horizon + 330}, 1920 ${horizon + 210}" stroke="${night ? '#1c1d1c' : '#cdbf9f'}" stroke-width="16" fill="none"/>`);
  }
  if (orient === 'east' || orient === 'west') {
    for (let i = 0; i < 9; i++) out.push(tree(80 + i * 220 + r() * 60, 1000 + r() * 40, 1.6 + r() * 0.8, foliage, orient === 'west' && i % 3 === 0 ? 'palm' : 'olive'));
    if (orient === 'east') out.push(`<polygon points="0,880 520,860 560,900 0,930" fill="${night ? '#1a1611' : '#7b6c58'}"/>`);
  }
  if (night) for (let i = 0; i < 26; i++) out.push(`<circle cx="${f(r() * W)}" cy="${f(horizon + 60 + r() * 400)}" r="${f(10 + r() * 20)}" fill="url(#glow)" opacity="${f(0.4 + r() * 0.5)}"/>`);

  if (orient === 'south') out.push(`<rect y="980" width="${W}" height="100" fill="#cfe0e4" opacity="0.12"/><rect y="976" width="${W}" height="7" fill="#5a4630"/>`);
  else out.push(`<rect x="0" width="34" height="${H}" fill="#2b241c"/><rect x="${W - 34}" width="34" height="${H}" fill="#2b241c"/>`);

  out.push(PLACEHOLDER_MARK(W, H));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">${out.join('')}</svg>`;
}

/* ================================================================== */
/* 3. INTERIORS (placeholders) — one-point perspective rooms           */
/* ================================================================== */
const VP = { x: 960, y: 500 };
const toVP = (x, y, k) => [VP.x + (x - VP.x) * (1 - k), VP.y + (y - VP.y) * (1 - k)];

function box(x0, x1, yb, h, k, { front = '#3d342b', top = '#cbbca6', side = '#2a231c', rim = '#f3d9ae', rimO = 0.5 } = {}) {
  const yt = yb - h;
  const [bx0, by0] = toVP(x0, yt, k);
  const [bx1] = toVP(x1, yt, k);
  const [, bb] = toVP(x0, yb, k);
  const out = [];
  if (x1 < VP.x) out.push(`<polygon points="${pts([[x1, yt], [bx1, by0], [bx1, bb], [x1, yb]])}" fill="${side}"/>`);
  if (x0 > VP.x) out.push(`<polygon points="${pts([[x0, yt], [bx0, by0], [bx0, bb], [x0, yb]])}" fill="${side}"/>`);
  out.push(`<polygon points="${pts([[x0, yt], [x1, yt], [bx1, by0], [bx0, by0]])}" fill="${top}"/>`);
  out.push(`<rect x="${f(x0)}" y="${f(yt)}" width="${f(x1 - x0)}" height="${f(h)}" fill="${front}"/>`);
  out.push(`<rect x="${f(x0)}" y="${f(yt)}" width="${f(x1 - x0)}" height="1.6" fill="${rim}" opacity="${rimO}"/>`);
  return out.join('');
}
const lamp = (x, y) => `<circle cx="${x}" cy="${y}" r="160" fill="url(#warm)" opacity="0.7"/><ellipse cx="${x}" cy="${y}" rx="30" ry="12" fill="#fbe3b8"/>`;

/** The window rectangle each interior placeholder uses (also stored in project.json). */
export const INTERIOR_WINDOW = { 'sky-suite': [420, 180, 1500, 740], default: [420, 230, 1500, 740] };

function interior(type, seed) {
  const r = rng(seed);
  const W = 1920, H = 1080;
  const [x0, y0, x1, y1] = INTERIOR_WINDOW[type] || INTERIOR_WINDOW.default;
  const scenery = type === 'valley-room' ? 'north' : type === 'corner-suite' ? 'west' : 'south';
  const [c0, c1, c2] = SKY[scenery].day;
  const out = [];
  out.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="0.6" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="wallL" x1="0" x2="1"><stop offset="0" stop-color="#b9ab95"/><stop offset="1" stop-color="#e4d9c6"/></linearGradient>
    <linearGradient id="wallR" x1="1" x2="0"><stop offset="0" stop-color="#b9ab95"/><stop offset="1" stop-color="#e4d9c6"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b48d63"/><stop offset="1" stop-color="#7a5a3c"/></linearGradient>
    <linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8ccb8"/><stop offset="1" stop-color="#efe7da"/></linearGradient>
    <radialGradient id="warm"><stop offset="0" stop-color="#ffd59a" stop-opacity="0.8"/><stop offset="1" stop-color="#ffd59a" stop-opacity="0"/></radialGradient></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="#e9dfcf"/>`);
  out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#sky)"/>`);
  const hy = y0 + (y1 - y0) * 0.62;
  out.push(`<path d="M${x0} ${hy} C ${x0 + 300} ${hy - 70}, ${x0 + 600} ${hy - 20}, ${x1} ${hy - 50} L${x1} ${y1} L${x0} ${y1} Z" fill="${scenery === 'north' ? '#6a8a74' : '#8a9a80'}"/>`);
  out.push(`<path d="M${x0} ${hy + 40} C ${x0 + 400} ${hy + 10}, ${x0 + 700} ${hy + 60}, ${x1} ${hy + 20} L${x1} ${y1} L${x0} ${y1} Z" fill="#5d7a4c"/>`);
  for (let i = 0; i < 10; i++) out.push(tree(x0 + 60 + r() * (x1 - x0 - 120), y1 - 10, 0.8 + r() * 0.5, '#3f5a37', scenery === 'west' && i % 3 === 0 ? 'palm' : 'olive'));
  for (let i = 1; i < 6; i++) out.push(`<rect x="${f(x0 + i * ((x1 - x0) / 6) - 3)}" y="${y0}" width="6" height="${y1 - y0}" fill="#3b3128"/>`);
  out.push(`<rect x="${x0 - 10}" y="${y0 - 10}" width="${x1 - x0 + 20}" height="14" fill="#3b3128"/>`);
  if (type !== 'valley-room') out.push(`<rect x="${x0}" y="${y1 - 120}" width="${x1 - x0}" height="4" fill="#5a4630"/>`);
  out.push(`<polygon points="0,0 ${W},0 ${x1},${y0 - 10} ${x0},${y0 - 10}" fill="url(#ceil)"/>`);
  out.push(`<polygon points="0,0 ${x0 - 10},${y0 - 10} ${x0 - 10},${y1} 0,${H}" fill="url(#wallL)"/>`);
  out.push(`<polygon points="${W},0 ${x1 + 10},${y0 - 10} ${x1 + 10},${y1} ${W},${H}" fill="url(#wallR)"/>`);
  out.push(`<polygon points="${x0 - 10},${y1} ${x1 + 10},${y1} ${W},${H} 0,${H}" fill="url(#floor)"/>`);
  for (let i = 0; i < 16; i++) out.push(`<line x1="${f(-300 + i * 160)}" y1="${H}" x2="${f(x0 + i * ((x1 - x0) / 15))}" y2="${y1}" stroke="#5c4330" stroke-opacity="0.25"/>`);
  for (let i = 0; i < 5; i++) out.push(`<circle cx="${560 + i * 200}" cy="${y0 - 70}" r="5" fill="#fff4dc"/>`);
  if (type === 'deluxe-balcony' || type === 'valley-room') {
    out.push(box(1080, 1620, 960, 90, 0.3, { front: '#cdbfa8', top: '#f4efe6' }));
    out.push(box(1110, 1590, 900, 40, 0.18, { front: '#efe8dc', top: '#fbf8f2', rim: '#fff', rimO: 0.3 }));
    out.push(lamp(260, 640));
    out.push(box(180, 420, 990, 110, 0.08, { front: '#8a6d52', top: '#b89a7a' }));
  } else {
    out.push(`<ellipse cx="960" cy="930" rx="560" ry="110" fill="#d9cdb9" opacity="0.8"/>`);
    out.push(box(560, 1240, 900, 80, 0.1, { front: '#d2c3ad', top: '#ece3d4' }));
    out.push(box(560, 1240, 850, 80, 0.04, { front: '#bfae95', top: '#d8cab4' }));
    out.push(box(820, 1100, 1010, 36, 0.08, { front: '#cfc4b2', top: '#e9e2d6', rimO: 0.6 }));
    out.push(lamp(1680, 600));
  }
  out.push(PLACEHOLDER_MARK(W, H));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">${out.join('')}</svg>`;
}

/* ================================================================== */
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  console.log('Elysian assets →', root);
  write('floors/elysian-plate-guest.svg', plate({ title: 'ELYSIAN HOTEL &amp; RESORT — GUEST FLOOR', subtitle: 'LEVELS 1–4 · 14 ROOMS &amp; SUITES · ILLUSTRATIVE PLAN', slots: GUEST_SLOTS, kind: 'guest' }));
  write('floors/elysian-plate-sky.svg', plate({ title: 'ELYSIAN HOTEL &amp; RESORT — SKY LEVEL', subtitle: 'LEVEL 5 · 2 SKY SUITES &amp; ROOF TERRACES · ILLUSTRATIVE PLAN', slots: SKY_SLOTS, kind: 'sky' }));
  write('floors/elysian-plate-ground.svg', plate({ title: 'ELYSIAN HOTEL &amp; RESORT — GROUND FLOOR', subtitle: 'ARRIVAL, DINING &amp; WELLNESS · ILLUSTRATIVE PLAN', slots: GROUND_SLOTS, kind: 'ground' }));

  if (process.argv.includes('--floors-only')) process.exit(0); // redraw the plans without touching the placeholders
  let seed = 100;
  for (const o of ['south', 'north', 'east', 'west']) for (const t of ['day', 'night']) write(`views/elysian-view-${o}-${t}.placeholder.svg`, outdoorView(o, t, seed++));
  for (const [type, name] of [['deluxe-balcony', 'deluxe-balcony-room'], ['corner-suite', 'corner-suite'], ['valley-room', 'valley-room'], ['sky-suite', 'sky-suite']]) {
    write(`interiors/elysian-${name}.placeholder.svg`, interior(type, seed++));
  }
}
