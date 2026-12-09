/**
 * Image loading with a small decoded-image cache.
 * Resolves with { ok, width, height } — never rejects, so a missing asset can
 * be shown as an error state instead of breaking the scene.
 */
import { config } from '../config/app';

const cache = new Map();

export function loadImage(src) {
  if (!src) return Promise.resolve({ ok: false });
  if (cache.has(src)) {
    const p = cache.get(src);
    cache.delete(src); // refresh LRU position
    cache.set(src, p);
    return p;
  }
  const p = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const done = () => resolve({ ok: true, width: img.naturalWidth, height: img.naturalHeight });
      img.decode ? img.decode().then(done, done) : done();
    };
    img.onerror = () => resolve({ ok: false });
    img.src = src;
  });
  cache.set(src, p);
  while (cache.size > config.prefetch.cacheSize) cache.delete(cache.keys().next().value);
  return p;
}

const saveData = () => typeof navigator !== 'undefined' && navigator.connection?.saveData;

/** Warm the cache for images the visitor is likely to open next. */
export function prefetch(items) {
  if (saveData()) return;
  for (const it of items.filter(Boolean)) {
    if (typeof it === 'string') loadImage(it);
    else if (it.srcSet) {
      // Let the browser pick the same candidate the scene's <img sizes="100vw"> will use
      const img = new Image();
      img.sizes = '100vw';
      img.srcset = it.srcSet;
      img.src = it.url;
    } else loadImage(it.url);
  }
}

/** Wait for an image, but never longer than `ms` (transitions shouldn't stall). */
export const ready = (src, ms = 500) => Promise.race([loadImage(src), new Promise((r) => setTimeout(r, ms))]);
