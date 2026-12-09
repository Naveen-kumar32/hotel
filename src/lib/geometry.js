/**
 * Geometry helpers. Hotspot points are fractions (0–1) of the natural size of
 * the image they were traced on, so they survive any responsive scaling.
 */

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Bounding box [x0, y0, x1, y1] of one or more polygons. */
export function bbox(polys) {
  const list = Array.isArray(polys[0][0]) ? polys.flat() : polys;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of list) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

export const toSvgPoints = (poly, W, H) => poly.map(([x, y]) => `${(x * W).toFixed(1)},${(y * H).toFixed(1)}`).join(' ');

export function centroid(poly) {
  const [x0, y0, x1, y1] = bbox(poly);
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

export function pointInPolygon([px, py], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Grow a [x0,y0,x1,y1] box by a fraction of its size (clamped to 0–1). */
export function padBox([x0, y0, x1, y1], px, py = px) {
  const w = x1 - x0;
  const h = y1 - y0;
  return [clamp(x0 - w * px, 0, 1), clamp(y0 - h * py, 0, 1), clamp(x1 + w * px, 0, 1), clamp(y1 + h * py, 0, 1)];
}

/**
 * Fit an image of natural size W×H into a container cw×ch.
 *  - contain: whole image visible
 *  - cover:   container filled, cropped around `focal`
 *  - safe:    as large as possible (up to cover) while `safe` box stays visible
 *  - region:  zoom so the `region` box fills the container (context shown around it)
 *  - height:  fill the container height (for horizontally panned stages)
 * Returns the displayed size and the offset of the image's top-left corner.
 */
export function fitStage({ cw, ch, W, H, mode = 'contain', focal = [0.5, 0.5], safe, region, inset = 0 }) {
  if (!cw || !ch || !W || !H) return null;
  const contain = Math.min(cw / W, ch / H);
  const cover = Math.max(cw / W, ch / H);
  let s = contain;
  let center = focal;

  if (mode === 'cover') s = cover;
  if (mode === 'height') s = ch / H;
  if (mode === 'safe' && safe) {
    const [x0, y0, x1, y1] = safe;
    const fitSafe = Math.min((cw - inset * 2) / ((x1 - x0) * W), (ch - inset * 2) / ((y1 - y0) * H));
    s = clamp(fitSafe, contain, cover);
    center = [(x0 + x1) / 2, (y0 + y1) / 2];
  }
  if (mode === 'region' && region) {
    const [x0, y0, x1, y1] = region;
    s = Math.min((cw - inset * 2) / ((x1 - x0) * W), (ch - inset * 2) / ((y1 - y0) * H));
    center = [(x0 + x1) / 2, (y0 + y1) / 2];
  }

  const dw = W * s;
  const dh = H * s;
  const place = (size, box, c) => {
    if (mode === 'region') return box / 2 - c * size; // allow showing outside context
    if (size <= box) return (box - size) / 2;
    return clamp(box / 2 - c * size, box - size, 0);
  };
  return { s, dw, dh, x: mode === 'height' ? 0 : place(dw, cw, center[0]), y: place(dh, ch, center[1]) };
}

/** Viewport rect of a normalized box inside a stage element + layout. */
export function boxToRect(box, el, layout) {
  if (!el || !layout) return null;
  const r = el.getBoundingClientRect();
  const [x0, y0, x1, y1] = box;
  const left = r.left + layout.x + x0 * layout.dw - (el.scrollLeft || 0);
  const top = r.top + layout.y + y0 * layout.dh;
  return { left, top, width: (x1 - x0) * layout.dw, height: (y1 - y0) * layout.dh };
}

/** Is a compass bearing inside a [from, to] range (ranges may wrap past 360)? */
export function bearingIn(b, [from, to]) {
  const n = ((b % 360) + 360) % 360;
  return from <= to ? n >= from && n < to : n >= from || n < to;
}

export const compassName = (b) => ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'][Math.round((((b % 360) + 360) % 360) / 45) % 8];
