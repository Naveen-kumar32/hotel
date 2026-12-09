/**
 * Where a transition should zoom from/to. A scene records the on-screen rect
 * of the thing that was clicked (a floor band, a room, a window) just before
 * navigating; the reverse transition reuses it when the visitor goes back.
 */
import { pathOf } from '../lib/router';

const byPath = new Map();

export function rememberOrigin(route, rect) {
  if (rect) byPath.set(pathOf(route), { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
}

export const originFor = (path) => byPath.get(path) || null;

import { navigate } from '../lib/router';

/** Navigate deeper, remembering the on-screen rect we zoom out of. */
export function travel(route, rect) {
  rememberOrigin(route, rect);
  navigate(route);
}
