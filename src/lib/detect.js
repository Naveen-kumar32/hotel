/**
 * Image assists for the builder (run locally in the browser, no AI service).
 * snapFloorLines: moves floor dividers onto the strongest horizontal edges
 * (slab lines) inside the building box.
 */
export async function snapFloorLines(url, box, lines) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const W = 900;
  const H = Math.round((img.naturalHeight / img.naturalWidth) * W);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const { data } = g.getImageData(0, 0, W, H);
  const lum = (x, y) => {
    const k = (y * W + x) * 4;
    return 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2];
  };
  const [x0, , x1] = box;
  const xa = Math.round(x0 * W);
  const xb = Math.round(x1 * W);
  // Horizontal-edge energy per row
  const energy = new Float32Array(H);
  for (let y = 1; y < H - 1; y++) {
    let e = 0;
    for (let x = xa; x < xb; x += 2) e += Math.abs(lum(x, y + 1) - lum(x, y - 1));
    energy[y] = e;
  }
  const smooth = energy.map((_, y) => (energy[y - 1] || 0) * 0.25 + energy[y] * 0.5 + (energy[y + 1] || 0) * 0.25);
  const out = [...lines];
  for (let i = 1; i < lines.length - 1; i++) {
    const band = (lines[i + 1] - lines[i - 1]) / 2;
    const lo = Math.round((lines[i] - band * 0.35) * H);
    const hi = Math.round((lines[i] + band * 0.35) * H);
    let best = Math.round(lines[i] * H);
    for (let y = Math.max(1, lo); y <= Math.min(H - 2, hi); y++) if (smooth[y] > smooth[best]) best = y;
    out[i] = Math.round((best / H) * 10000) / 10000;
  }
  return out;
}

/** Double-loaded corridor layout: `front` rooms along the facade side, `rear` rooms behind. */
export function autoLayout(area, front, rear, frontBearing) {
  const [x0, y0, x1, y1] = area;
  const h = y1 - y0;
  const corridor = h * 0.12;
  const rows = [];
  const mid = y0 + (h - corridor) / 2;
  const back = (frontBearing + 180) % 360;
  for (let i = 0; i < rear; i++) rows.push({ rect: [x0 + ((x1 - x0) * i) / rear, y0, x0 + ((x1 - x0) * (i + 1)) / rear, mid], bearings: [back] });
  for (let i = 0; i < front; i++) rows.push({ rect: [x0 + ((x1 - x0) * i) / front, mid + corridor, x0 + ((x1 - x0) * (i + 1)) / front, y1], bearings: [frontBearing] });
  return rows.map((r) => ({ ...r, rect: r.rect.map((n) => Math.round(n * 10000) / 10000) }));
}
