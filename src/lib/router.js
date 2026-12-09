/**
 * Minimal hash router. The URL is the only navigation state:
 *
 *   #/                                       building
 *   #/floor/3                                floor
 *   #/floor/3/room/302?tab=plan              room (tab: interior | plan | facade)
 *   #/floor/3/room/302/view?t=night&d=…      window view
 *   #/floor/3/room/302/tour?spot=bedroom     home tour
 *   #/admin, #/admin/builder                 project builder (behind a login)
 *   any route + ?enquire=1                   enquiry dialog
 *
 * Each history entry carries an index (history.state.idx) so we can tell Back
 * from Forward and decide whether "up" can simply be the browser's Back.
 */
import { useSyncExternalStore } from 'react';

const DEPTH = { building: 0, floor: 1, unit: 2, view: 3, tour: 3, admin: 0 };
export const depthOf = (route) => DEPTH[route.name] ?? 0;

const seg = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export function parse(hash) {
  const raw = (hash || '').replace(/^#/, '') || '/';
  const q = raw.indexOf('?');
  const path = q === -1 ? raw : raw.slice(0, q);
  const query = Object.fromEntries(new URLSearchParams(q === -1 ? '' : raw.slice(q + 1)));
  const parts = path.split('/').filter(Boolean).map(seg);

  if (parts[0] === 'admin') return { name: 'admin', params: { page: parts[1] || 'login' }, query };
  if (parts[0] === 'floor' && parts[1]) {
    if (parts[2] === 'room' && parts[3]) {
      const params = { floor: parts[1], unit: parts[3] };
      const name = parts[4] === 'view' ? 'view' : parts[4] === 'tour' ? 'tour' : 'unit';
      return { name, params, query };
    }
    return { name: 'floor', params: { floor: parts[1] }, query };
  }
  return { name: 'building', params: {}, query };
}

const enc = encodeURIComponent;
export function pathOf(route) {
  const { name, params = {} } = route;
  if (name === 'admin') return `/admin${params.page && params.page !== 'login' ? `/${enc(params.page)}` : ''}`;
  if (name === 'floor') return `/floor/${enc(params.floor)}`;
  if (name === 'unit') return `/floor/${enc(params.floor)}/room/${enc(params.unit)}`;
  if (name === 'view') return `/floor/${enc(params.floor)}/room/${enc(params.unit)}/view`;
  if (name === 'tour') return `/floor/${enc(params.floor)}/room/${enc(params.unit)}/tour`;
  return '/';
}

export function href(route) {
  const q = new URLSearchParams(Object.entries(route.query || {}).filter(([, v]) => v != null && v !== '')).toString();
  return `#${pathOf(route)}${q ? `?${q}` : ''}`;
}

export function parentOf(route) {
  if (route.name === 'view' || route.name === 'tour') return { name: 'unit', params: route.params };
  if (route.name === 'unit') return { name: 'floor', params: { floor: route.params.floor } };
  if (route.name === 'floor') return { name: 'building', params: {} };
  return null;
}

/* ---------------- store ---------------- */
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const isRouteHash = (h) => !h || h === '#' || h.startsWith('#/');

let current = parse(typeof location !== 'undefined' && isRouteHash(location.hash) ? location.hash : '');
let idx = 0;
const entries = new Map(); // history index → url (this session)
let pendingBack = false;

if (typeof window !== 'undefined') {
  idx = history.state?.idx ?? 0;
  history.replaceState({ ...history.state, idx }, '');
  entries.set(idx, href(current));

  const sync = () => {
    pendingBack = false;
    if (!isRouteHash(location.hash)) return; // e.g. an in-page anchor
    idx = history.state?.idx ?? idx;
    const next = parse(location.hash);
    entries.set(idx, href(next));
    if (href(next) === href(current)) return;
    current = next;
    emit();
  };
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
}

export function navigate(route, { replace = false } = {}) {
  const url = href(route);
  if (url === href(current)) return;
  if (replace) {
    history.replaceState({ idx }, '', url);
  } else {
    for (const k of [...entries.keys()]) if (k > idx) entries.delete(k); // forward entries are gone
    idx += 1;
    history.pushState({ idx }, '', url);
  }
  entries.set(idx, url);
  current = parse(url);
  emit();
}

export const getRoute = () => current;

/** Update query params on the current route without adding a history entry. */
export function setQuery(patch) {
  navigate({ ...current, query: { ...current.query, ...patch } }, { replace: true });
}

/** Go to the parent: use the browser's Back when the previous entry is the parent (keeps its selection). */
export function goUp(route = current) {
  const parent = parentOf(route);
  if (!parent || pendingBack) return;
  const prev = entries.get(idx - 1);
  if (prev && pathOf(parse(prev)) === pathOf(parent)) {
    pendingBack = true;
    history.back();
  } else {
    navigate(parent);
  }
}

export function useRoute() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current
  );
}
