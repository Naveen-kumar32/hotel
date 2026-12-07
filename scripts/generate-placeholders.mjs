/**
 * Generates art-directed SVG placeholder images so development can continue
 * before the final AI-generated photography is ready.
 *
 *   npm run placeholders
 *
 * Output files use the `.placeholder.svg` suffix. Real assets (.jpg / .webp)
 * are swapped in through src/config/assets.js — no component changes needed.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images');

// Deterministic PRNG so placeholders are stable between runs.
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
const WARM = ['#ffcf86', '#f3ae5c', '#ffdca6', '#f7bd72'];

function write(rel, svg) {
  const file = resolve(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, svg.replace(/\n\s*/g, '\n'));
  console.log('  ✓', rel, `(${(svg.length / 1024).toFixed(0)} KB)`);
}

/* ------------------------------------------------------------------ */
/* Tower facade                                                        */
/* ------------------------------------------------------------------ */
function tower(r, { x, top, base, w, side, floorH, cols, sideCols, litChance, glass, crown = true }) {
  const out = [];
  const lit = [];
  const floors = Math.floor((base - top) / floorH);
  const colW = w / cols;
  const sColW = side / sideCols;
  const skew = side * 0.32; // perspective drop of the side face

  // Faces
  out.push(`<rect x="${x}" y="${top}" width="${w}" height="${base - top}" fill="url(#${glass})"/>`);
  out.push(`<polygon points="${x + w},${top} ${x + w + side},${top + skew} ${x + w + side},${base} ${x + w},${base}" fill="url(#sideGlass)"/>`);
  out.push(`<rect x="${x}" y="${top}" width="${w}" height="${base - top}" fill="url(#sheen)" opacity="0.55"/>`);

  for (let i = 0; i < floors; i++) {
    const y = top + i * floorH;
    const depth = i / floors;
    // Residential floors are livelier in the middle of the tower
    const chance = litChance * (0.55 + Math.sin(depth * Math.PI) * 0.75);
    for (let c = 0; c < cols; c++) {
      if (r() < chance) {
        const col = WARM[Math.floor(r() * WARM.length)];
        const span = Math.min(cols - c, 1 + Math.floor(r() * 3));
        lit.push(`<rect x="${f(x + c * colW + 1)}" y="${f(y + 3)}" width="${f(colW * span - 2)}" height="${f(floorH - 5)}" fill="${col}" opacity="${f(0.35 + r() * 0.45)}"/>`);
        c += span - 1;
      }
    }
    for (let c = 0; c < sideCols; c++) {
      if (r() < chance * 0.6) {
        const sx = x + w + c * sColW;
        const dy = skew * ((c + 0.5) / sideCols);
        lit.push(`<rect x="${f(sx + 1)}" y="${f(y + 3 + dy)}" width="${f(sColW - 2)}" height="${f(floorH - 5)}" fill="${WARM[1]}" opacity="${f(0.2 + r() * 0.3)}"/>`);
      }
    }
    // Slab edge / terrace lip — catches the last light
    const lip = i % 2 === 0 ? 9 : 4;
    out.push(`<rect x="${x - lip}" y="${f(y)}" width="${w + lip + 2}" height="2" fill="#8392ad" opacity="0.55"/>`);
  }
  out.push(`<g filter="url(#glow)">${lit.join('')}</g>`);
  // Mullions
  for (let c = 1; c < cols; c++) {
    out.push(`<rect x="${f(x + c * colW - 0.4)}" y="${top}" width="0.8" height="${base - top}" fill="#03060c" opacity="0.5"/>`);
  }
  // Edge highlight
  out.push(`<rect x="${x + w - 1}" y="${top}" width="1.4" height="${base - top}" fill="#9fb0cc" opacity="0.35"/>`);

  if (crown) {
    // Sculpted crown: glowing fins rising above the roof
    out.push(`<rect x="${x - 6}" y="${top - 4}" width="${w + 12}" height="4" fill="#6a7896"/>`);
    for (let k = 0; k < 7; k++) {
      const fx = x + 8 + k * ((w - 16) / 6);
      const h = 34 + Math.sin((k / 6) * Math.PI) * 38;
      out.push(`<rect x="${f(fx - 1.2)}" y="${f(top - 4 - h)}" width="2.4" height="${f(h)}" fill="url(#fin)"/>`);
    }
    out.push(`<ellipse cx="${x + w / 2}" cy="${top - 6}" rx="${w * 0.7}" ry="22" fill="url(#crownGlow)"/>`);
  }
  return out.join('');
}

function skyline(r, y, color, maxH, density, litOpacity) {
  const out = [];
  let x = -20;
  while (x < 1940) {
    const bw = 18 + r() * 60;
    const bh = 6 + r() * maxH;
    out.push(`<rect x="${f(x)}" y="${f(y - bh)}" width="${f(bw)}" height="${f(bh)}" fill="${color}"/>`);
    for (let i = 0; i < bh / 9; i++) {
      if (r() < density) {
        out.push(`<rect x="${f(x + 2 + r() * (bw - 6))}" y="${f(y - bh + 3 + i * 9)}" width="2" height="2" fill="${WARM[0]}" opacity="${f(litOpacity * (0.4 + r() * 0.6))}"/>`);
      }
    }
    x += bw + r() * 26;
  }
  return out.join('');
}

/* ------------------------------------------------------------------ */
/* HERO — waterfront tower at blue hour                                */
/* ------------------------------------------------------------------ */
function hero() {
  const r = rng(7);
  const W = 1920;
  const H = 1080;
  const horizon = 812;

  const stars = Array.from({ length: 90 }, () =>
    `<circle cx="${f(r() * W)}" cy="${f(r() * 420)}" r="${f(0.4 + r() * 0.9)}" fill="#dfe6f5" opacity="${f(0.1 + r() * 0.45)}"/>`
  ).join('');

  const scene = [
    `<path d="M0 ${horizon} L0 ${horizon - 26} C 220 ${horizon - 48}, 420 ${horizon - 30}, 640 ${horizon - 22} S 980 ${horizon - 10}, 1200 ${horizon - 6} L ${W} ${horizon - 14} L ${W} ${horizon} Z" fill="#0b1324"/>`,
    skyline(r, horizon, '#0c1527', 46, 0.18, 0.55),
    // Secondary tower (further back, lower contrast)
    `<g opacity="0.72">${tower(r, { x: 1530, top: 450, base: horizon, w: 96, side: 28, floorH: 14, cols: 5, sideCols: 2, litChance: 0.12, glass: 'glassFar', crown: false })}</g>`,
    // Signature tower
    tower(r, { x: 1200, top: 178, base: horizon, w: 188, side: 58, floorH: 15, cols: 8, sideCols: 2, litChance: 0.16, glass: 'glass' }),
    // Podium + lobby glow
    `<rect x="1060" y="${horizon - 44}" width="470" height="44" fill="#0a1120"/>`,
    `<rect x="1080" y="${horizon - 30}" width="430" height="16" fill="url(#lobby)"/>`,
    `<rect x="1040" y="${horizon - 46}" width="510" height="2" fill="#5a6784" opacity="0.6"/>`,
  ].join('');

  const promenade = Array.from({ length: 46 }, (_, i) =>
    `<circle cx="${f(820 + i * 22 + r() * 6)}" cy="${horizon - 2}" r="1.6" fill="${WARM[0]}" opacity="${f(0.5 + r() * 0.5)}"/>`
  ).join('');

  const ripples = Array.from({ length: 160 }, () => {
    const y = horizon + 6 + Math.pow(r(), 1.6) * (H - horizon);
    const w = 20 + r() * 220;
    return `<rect x="${f(r() * W)}" y="${f(y)}" width="${f(w)}" height="${f(0.6 + r())}" fill="#9db0d0" opacity="${f(0.03 + r() * 0.08)}"/>`;
  }).join('');

  const shimmer = Array.from({ length: 70 }, () => {
    const y = horizon + 8 + r() * 230;
    const cx = 1290 + (r() - 0.5) * (120 + (y - horizon) * 0.9);
    const w = 6 + r() * 40;
    return `<rect x="${f(cx - w / 2)}" y="${f(y)}" width="${f(w)}" height="1.4" fill="${WARM[1]}" opacity="${f(0.15 + r() * 0.4)}"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#03050b"/><stop offset="0.38" stop-color="#0a1429"/>
      <stop offset="0.66" stop-color="#16294c"/><stop offset="0.84" stop-color="#2c4369"/>
      <stop offset="0.95" stop-color="#5d6b88"/><stop offset="1" stop-color="#a48b7c"/>
    </linearGradient>
    <radialGradient id="dusk" cx="0.66" cy="0.76" r="0.5">
      <stop offset="0" stop-color="#c89a72" stop-opacity="0.35"/><stop offset="1" stop-color="#c89a72" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a3c5e"/><stop offset="0.5" stop-color="#16233b"/><stop offset="1" stop-color="#0c1424"/>
    </linearGradient>
    <linearGradient id="glassFar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#26385a"/><stop offset="1" stop-color="#111b2e"/>
    </linearGradient>
    <linearGradient id="sideGlass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#121c30"/><stop offset="1" stop-color="#070b14"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8aa0c4" stop-opacity="0"/><stop offset="0.42" stop-color="#8aa0c4" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#8aa0c4" stop-opacity="0.22"/><stop offset="0.6" stop-color="#8aa0c4" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fin" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#ffd9a0"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="crownGlow"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0.4"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
    <linearGradient id="lobby" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#f6bb6c" stop-opacity="0"/><stop offset="0.2" stop-color="#ffd598" stop-opacity="0.85"/>
      <stop offset="0.8" stop-color="#ffd598" stop-opacity="0.85"/><stop offset="1" stop-color="#f6bb6c" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#14223c"/><stop offset="0.4" stop-color="#0a1222"/><stop offset="1" stop-color="#02040a"/>
    </linearGradient>
    <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b9c3d6" stop-opacity="0"/><stop offset="0.5" stop-color="#b9c3d6" stop-opacity="0.1"/><stop offset="1" stop-color="#b9c3d6" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="reflFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="reflMask"><rect x="0" y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#reflFade)"/></mask>
    <filter id="glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.5 5"/></filter>
    <radialGradient id="vignette" cx="0.55" cy="0.5" r="0.75">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/>
    </radialGradient>
    <g id="scene">${scene}</g>
  </defs>
  <rect width="${W}" height="${horizon}" fill="url(#sky)"/>
  <rect width="${W}" height="${horizon}" fill="url(#dusk)"/>
  ${stars}
  <use href="#scene"/>
  ${promenade}
  <rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#water)"/>
  <g mask="url(#reflMask)" filter="url(#soft)"><use href="#scene" transform="translate(0 ${horizon * 2}) scale(1 -1)"/></g>
  ${shimmer}
  ${ripples}
  <rect y="${horizon - 50}" width="${W}" height="90" fill="url(#mist)"/>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
</svg>`;
}


/* ------------------------------------------------------------------ */
/* INTERIORS — one-point perspective rooms with a panoramic window     */
/* ------------------------------------------------------------------ */
const VP = { x: 960, y: 500 };
const toVP = (x, y, k) => [VP.x + (x - VP.x) * (1 - k), VP.y + (y - VP.y) * (1 - k)];
const pts = (arr) => arr.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

/** Furniture block resting on the floor: front face x0..x1, bottom yb, height h, depth k (0–1 toward VP). */
function box(x0, x1, yb, h, k, { front = '#15110d', top = '#3a2f25', side = '#0e0b09', rim = '#e9b77a', rimO = 0.55 } = {}) {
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

const glow = (cx, cy, r, o = 0.5, c = '#ffc77e') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#warmGlow)" opacity="${o}"/>`;

function pendant(x, len, w = 34) {
  return `<rect x="${x - 0.6}" y="0" width="1.2" height="${len}" fill="#3a3028"/>` +
    `<ellipse cx="${x}" cy="${len + 6}" rx="${w / 2}" ry="7" fill="#f4c27c"/>` + glow(x, len + 20, 130, 0.55);
}

function plant(x, yb, s = 1, r) {
  const out = [`<polygon points="${pts([[x - 26 * s, yb - 70 * s], [x + 26 * s, yb - 70 * s], [x + 20 * s, yb], [x - 20 * s, yb]])}" fill="#1b1612"/>`];
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
    const L = (90 + r() * 120) * s;
    const ex = x + Math.cos(a) * L;
    const ey = yb - 70 * s + Math.sin(a) * L;
    out.push(`<path d="M${f(x)} ${f(yb - 70 * s)} Q ${f((x + ex) / 2 + (r() - 0.5) * 40)} ${f(ey + 30)} ${f(ex)} ${f(ey)}" stroke="#16211a" stroke-width="${f(7 * s)}" fill="none" stroke-linecap="round"/>`);
  }
  return out.join('');
}

function windowView(r, { x0, x1, y0, y1, horizonY, night = false }) {
  const out = [];
  out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${horizonY - y0}" fill="url(#${night ? 'skyNight' : 'skyDusk'})"/>`);
  out.push(`<rect x="${x0}" y="${horizonY}" width="${x1 - x0}" height="${y1 - horizonY}" fill="url(#sea)"/>`);
  out.push(`<path d="M${x0} ${horizonY} C ${x0 + 160} ${horizonY - 26}, ${x0 + 320} ${horizonY - 18}, ${x0 + 460} ${horizonY - 6} L ${x0 + 460} ${horizonY} Z" fill="#0f1626" opacity="0.9"/>`);
  for (let i = 0; i < 40; i++) {
    const y = horizonY + 4 + r() * (y1 - horizonY - 6);
    out.push(`<rect x="${f(x0 + r() * (x1 - x0))}" y="${f(y)}" width="${f(10 + r() * 90)}" height="1" fill="#e9c193" opacity="${f(0.05 + r() * 0.15)}"/>`);
  }
  // Distant lights along the far shore
  for (let i = 0; i < 26; i++) out.push(`<circle cx="${f(x0 + 500 + r() * (x1 - x0 - 520))}" cy="${f(horizonY - 2 - r() * 4)}" r="1.3" fill="#ffd598" opacity="${f(0.4 + r() * 0.5)}"/>`);
  return out.join('');
}

function room(seed, variant, { night = false, tall = false } = {}) {
  const r = rng(seed);
  const W = 1920, H = 1080;
  const bw = { x0: 400, x1: 1520, y0: tall ? 120 : 230, y1: 720 };
  const horizonY = tall ? 520 : 560;
  const isGarden = variant === 'garden';
  const items = [];

  const furniture = {
    living() {
      items.push(`<polygon points="${pts([[560, 960], [1380, 960], [1200, 800], [720, 800]])}" fill="#2a221b" opacity="0.8"/>`);
      items.push(box(560, 1240, 900, 70, 0.1, { front: '#1c1712', top: '#4a3d31' }));
      items.push(box(560, 1240, 850, 70, 0.04, { front: '#14100c', top: '#3b3128' }));
      items.push(box(1330, 1560, 930, 95, 0.12, { front: '#18130f', top: '#463a2f' }));
      items.push(box(800, 1040, 1010, 34, 0.08, { front: '#0f0c0a', top: '#5a4a3b', rimO: 0.7 }));
      items.push(`<rect x="300" y="610" width="2" height="360" fill="#2a2018"/>` + `<ellipse cx="301" cy="608" rx="38" ry="14" fill="#f2bd74"/>` + glow(301, 640, 260, 0.6));
      items.push(plant(1700, 1040, 1.3, r));
    },
    bedroom() {
      items.push(box(470, 1450, 960, 110, 0.32, { front: '#1d1813', top: '#c9bba6', rimO: 0.3 }));
      items.push(box(500, 1420, 900, 40, 0.16, { front: '#d9cdb8', top: '#ece2d1', rim: '#fff', rimO: 0.2 }));
      items.push(box(250, 420, 980, 90, 0.06) + glow(335, 860, 200, 0.55));
      items.push(box(1500, 1670, 980, 90, 0.06) + glow(1585, 860, 200, 0.55));
      items.push(pendant(335, 250, 28) + pendant(1585, 250, 28));
    },
    kitchen() {
      items.push(box(520, 1400, 1000, 150, 0.2, { front: '#191512', top: '#d8d0c3', rim: '#fff', rimO: 0.35 }));
      for (let i = 0; i < 4; i++) items.push(box(600 + i * 200, 680 + i * 200, 1075, 120, 0.02, { front: '#0e0b09', top: '#2b231c' }));
      items.push(pendant(760, 300) + pendant(960, 300) + pendant(1160, 300));
    },
    dining() {
      items.push(box(480, 1440, 930, 26, 0.3, { front: '#2a2018', top: '#6a5440', rimO: 0.7 }));
      for (let i = 0; i < 6; i++) items.push(box(520 + i * 150, 600 + i * 150, 1010, 110, 0.04, { front: '#110d0a', top: '#2f261e' }));
      for (let i = 0; i < 5; i++) items.push(pendant(620 + i * 170, 260 + (i % 2) * 30, 26));
    },
    lounge() {
      items.push(`<polygon points="${pts([[420, 1000], [1500, 1000], [1300, 790], [620, 790]])}" fill="#2b231c" opacity="0.7"/>`);
      items.push(box(300, 560, 960, 90, 0.1) + box(1360, 1620, 960, 90, 0.1));
      items.push(box(700, 1220, 880, 80, 0.12, { front: '#1a1511', top: '#4a3d31' }));
      items.push(box(840, 1080, 1000, 30, 0.08, { front: '#0f0c0a', top: '#5e4c3c', rimO: 0.7 }));
      items.push(`<rect x="160" y="300" width="80" height="560" fill="#2a1f17"/>` + glow(200, 560, 300, 0.45));
      items.push(plant(1760, 1060, 1.4, r));
    },
    gym() {
      items.push(`<polygon points="${pts([[0, 1080], [1920, 1080], [1500, 720], [420, 720]])}" fill="#141210" opacity="0.6"/>`);
      for (let i = 0; i < 3; i++) {
        const x = 520 + i * 320;
        items.push(box(x, x + 220, 960, 46, 0.25, { front: '#121212', top: '#2f2f2f', rim: '#cfd6e2', rimO: 0.35 }));
        items.push(`<rect x="${x + 180}" y="760" width="8" height="160" fill="#202020"/><rect x="${x + 150}" y="756" width="70" height="8" fill="#333"/>`);
      }
      items.push(`<rect x="140" y="420" width="10" height="520" fill="#1d1d1d"/><rect x="1770" y="420" width="10" height="520" fill="#1d1d1d"/>`);
      for (let i = 0; i < 6; i++) items.push(`<rect x="150" y="${470 + i * 70}" width="1620" height="2" fill="#000" opacity="0"/>`);
    },
    spa() {
      items.push(`<polygon points="${pts([[340, 1080], [1580, 1080], [1300, 790], [620, 790]])}" fill="url(#pool)"/>`);
      items.push(`<polygon points="${pts([[340, 1080], [1580, 1080], [1300, 790], [620, 790]])}" fill="none" stroke="#e8d9c2" stroke-width="3" opacity="0.5"/>`);
      for (let i = 0; i < 18; i++) {
        const y = 800 + r() * 270;
        items.push(`<rect x="${f(600 + r() * 700)}" y="${f(y)}" width="${f(30 + r() * 120)}" height="1.4" fill="#cfe6ee" opacity="${f(0.1 + r() * 0.25)}"/>`);
      }
      items.push(glow(480, 720, 280, 0.35) + glow(1440, 720, 280, 0.35));
    },
    garden() {
      items.push(`<polygon points="${pts([[0, 1080], [1920, 1080], [1500, 720], [420, 720]])}" fill="#1b1814"/>`);
      items.push(`<polygon points="${pts([[760, 1080], [1160, 1080], [1010, 720], [910, 720]])}" fill="#3a332b" opacity="0.8"/>`);
      for (let i = 0; i < 5; i++) {
        items.push(plant(120 + i * 70, 1000 - i * 60, 1.6 - i * 0.2, r));
        items.push(plant(1800 - i * 70, 1000 - i * 60, 1.6 - i * 0.2, r));
      }
      for (let i = 0; i < 8; i++) {
        const x = 520 + i * 110;
        items.push(`<rect x="${x}" y="760" width="3" height="${40 + (i % 3) * 10}" fill="#2a241d"/>` + glow(x + 1, 762, 50, 0.5));
      }
    },
  };
  furniture[variant]();

  const backWall = isGarden
    ? `<rect x="0" y="0" width="${W}" height="${horizonY}" fill="url(#${night ? 'skyNight' : 'skyDusk'})"/><rect x="0" y="${horizonY}" width="${W}" height="${720 - horizonY}" fill="url(#sea)"/>`
    : windowView(r, { x0: bw.x0 + 20, x1: bw.x1 - 20, y0: bw.y0 + 18, y1: bw.y1 - 4, horizonY, night });

  const mullions = isGarden
    ? `<rect x="400" y="${horizonY + 60}" width="1120" height="3" fill="#cdbfa9" opacity="0.4"/>`
    : Array.from({ length: 7 }, (_, i) => `<rect x="${f(bw.x0 + 20 + (i + 1) * ((bw.x1 - bw.x0 - 40) / 8) - 2)}" y="${bw.y0 + 18}" width="4" height="${bw.y1 - bw.y0 - 22}" fill="#0b0907"/>`).join('') +
      `<rect x="${bw.x0}" y="${bw.y0}" width="${bw.x1 - bw.x0}" height="18" fill="#0b0907"/><rect x="${bw.x0}" y="${bw.y1 - 4}" width="${bw.x1 - bw.x0}" height="6" fill="#0b0907"/>`;

  const shell = isGarden ? '' : `
    <polygon points="0,0 ${W},0 ${bw.x1},${bw.y0} ${bw.x0},${bw.y0}" fill="url(#ceiling)"/>
    <rect x="${bw.x0}" y="${bw.y0 - 3}" width="${bw.x1 - bw.x0}" height="3" fill="#ffcf8a" opacity="0.8"/>
    <polygon points="0,0 ${bw.x0},${bw.y0} ${bw.x0},${bw.y1} 0,${H}" fill="url(#wallL)"/>
    <polygon points="${W},0 ${bw.x1},${bw.y0} ${bw.x1},${bw.y1} ${W},${H}" fill="url(#wallR)"/>
    ${Array.from({ length: 5 }, (_, i) => { const x = 80 + i * 70; const [vx, vy] = toVP(x, 0, 0); return ''; }).join('')}
    ${[0.25, 0.5, 0.75].map((k) => { const [x, y] = toVP(0, 0, k * 0.0); return ''; }).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<circle cx="${f(560 + i * 160)}" cy="${f(bw.y0 - 60 - (i % 2) * 20)}" r="4" fill="#ffe1ad"/>`).join('')}
    ${glow(200, 300, 340, 0.25)}${glow(1720, 300, 340, 0.25)}`;

  // Floor with window reflection and converging joints
  const joints = Array.from({ length: 14 }, (_, i) => {
    const xb = -400 + i * 210;
    const [xt, yt] = [bw.x0 + (xb + 400) * ((bw.x1 - bw.x0) / 2730), bw.y1];
    return `<line x1="${f(xb)}" y1="${H}" x2="${f(xt)}" y2="${yt}" stroke="#000" stroke-opacity="0.25" stroke-width="1"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="skyDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1630"/><stop offset="0.55" stop-color="#2a3a5e"/><stop offset="0.85" stop-color="#8c7a80"/><stop offset="1" stop-color="#e0a170"/></linearGradient>
    <linearGradient id="skyNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050912"/><stop offset="0.7" stop-color="#16243f"/><stop offset="1" stop-color="#4b5470"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5878"/><stop offset="0.3" stop-color="#1e2a44"/><stop offset="1" stop-color="#0b1020"/></linearGradient>
    <linearGradient id="ceiling" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0a08"/><stop offset="1" stop-color="#2a221b"/></linearGradient>
    <linearGradient id="wallL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0e0b09"/><stop offset="1" stop-color="#3a2f25"/></linearGradient>
    <linearGradient id="wallR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#0e0b09"/><stop offset="1" stop-color="#3a2f25"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3c2f"/><stop offset="1" stop-color="#140f0b"/></linearGradient>
    <linearGradient id="refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb0cf" stop-opacity="0.35"/><stop offset="1" stop-color="#9fb0cf" stop-opacity="0"/></linearGradient>
    <linearGradient id="pool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8696"/><stop offset="1" stop-color="#0d3440"/></linearGradient>
    <radialGradient id="warmGlow"><stop offset="0" stop-color="#ffc77e" stop-opacity="0.7"/><stop offset="0.4" stop-color="#ffb35e" stop-opacity="0.18"/><stop offset="1" stop-color="#ffb35e" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.65"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#0c0a08"/>
  ${backWall}
  ${mullions}
  ${shell}
  ${isGarden ? '' : `<polygon points="${bw.x0},${bw.y1} ${bw.x1},${bw.y1} ${W},${H} 0,${H}" fill="url(#floor)"/>
  <polygon points="${bw.x0 + 40},${bw.y1} ${bw.x1 - 40},${bw.y1} ${bw.x1 + 120},${H - 120} ${bw.x0 - 120},${H - 120}" fill="url(#refl)"/>
  ${joints}`}
  ${items.join('')}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;
}

console.log('Generating placeholders →', root);
write('hero/hero-waterfront-building.placeholder.svg', hero());

const rooms = [
  ['interiors/interior-living-room.placeholder.svg', 11, 'living'],
  ['interiors/interior-bedroom.placeholder.svg', 12, 'bedroom', { night: true }],
  ['interiors/interior-kitchen.placeholder.svg', 13, 'kitchen'],
  ['interiors/residence-1-bed.placeholder.svg', 21, 'lounge', { night: true }],
  ['interiors/residence-2-bed.placeholder.svg', 22, 'living'],
  ['interiors/residence-3-bed.placeholder.svg', 23, 'dining'],
  ['interiors/residence-penthouse.placeholder.svg', 24, 'living', { tall: true }],
  ['amenities/wellness-spa.placeholder.svg', 31, 'spa', { night: true }],
  ['amenities/private-gym.placeholder.svg', 32, 'gym', { night: true }],
  ['amenities/residents-lounge.placeholder.svg', 33, 'lounge'],
  ['amenities/landscaped-gardens.placeholder.svg', 34, 'garden'],
  ['amenities/private-dining.placeholder.svg', 35, 'dining', { night: true }],
];
for (const [file, seed, variant, opts] of rooms) write(file, room(seed, variant, opts));
