import gsap from 'gsap';
import { config } from '../config/app';

const T = config.motion;

/** Convert a viewport rect into an inset() clip relative to the stack bounds. */
function insetOf(rect, b) {
  const top = Math.max(0, rect.top - b.top);
  const left = Math.max(0, rect.left - b.left);
  const right = Math.max(0, b.right - (rect.left + rect.width));
  const bottom = Math.max(0, b.bottom - (rect.top + rect.height));
  return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
}

/**
 * Builds the timeline between two scene layers.
 *  dir > 0  deeper: the old scene zooms toward the origin while the new one opens out of it
 *  dir < 0  up:     the child closes back into its origin while the parent settles
 *  dir = 0  sideways (e.g. next floor): vertical slide in the direction of travel
 */
export function sceneTransition({ fromEl, toEl, dir, rect, bounds, reduced, side = 1 }) {
  const tl = gsap.timeline();
  const full = 'inset(0px 0px 0px 0px)';

  if (reduced) {
    tl.fromTo(toEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: T.reduced }).to(fromEl, { autoAlpha: 0, duration: T.reduced }, 0);
    return tl;
  }

  const ox = rect ? rect.left - bounds.left + rect.width / 2 : bounds.width / 2;
  const oy = rect ? rect.top - bounds.top + rect.height / 2 : bounds.height / 2;
  const origin = `${ox}px ${oy}px`;

  if (dir > 0) {
    const d = T.deeper;
    tl.to(fromEl, { scale: 1.18, transformOrigin: origin, duration: d, ease: 'power3.in' }, 0)
      .to(fromEl, { autoAlpha: 0, duration: d * 0.45, ease: 'power1.in' }, d * 0.5);
    if (rect) {
      tl.fromTo(toEl, { clipPath: insetOf(rect, bounds), autoAlpha: 1 }, { clipPath: full, duration: d, ease: 'expo.inOut' }, 0.05);
    } else {
      tl.fromTo(toEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * 0.7, ease: 'power2.out' }, d * 0.3);
    }
    tl.fromTo(toEl, { scale: 1.06 }, { scale: 1, transformOrigin: origin, duration: d * 1.1, ease: 'expo.out' }, 0.05);
  } else if (dir < 0) {
    const d = T.up;
    tl.fromTo(toEl, { scale: 1.16, transformOrigin: origin, autoAlpha: 0.35 }, { scale: 1, autoAlpha: 1, duration: d, ease: 'expo.out' }, 0);
    if (rect) {
      tl.fromTo(fromEl, { clipPath: full }, { clipPath: insetOf(rect, bounds), duration: d * 0.85, ease: 'expo.inOut' }, 0)
        .to(fromEl, { autoAlpha: 0, duration: 0.2 }, d * 0.7);
    } else {
      tl.to(fromEl, { autoAlpha: 0, scale: 0.97, duration: d * 0.6, ease: 'power2.in' }, 0);
    }
  } else {
    const d = T.sideways;
    tl.fromTo(toEl, { autoAlpha: 0, yPercent: -6 * side }, { autoAlpha: 1, yPercent: 0, duration: d, ease: 'power3.out' }, 0.05)
      .to(fromEl, { autoAlpha: 0, yPercent: 6 * side, duration: d * 0.7, ease: 'power2.in' }, 0);
  }
  return tl;
}
