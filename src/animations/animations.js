import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

gsap.defaults({ ease: 'power3.out', duration: 1 });

// Avoid jarring refreshes when the mobile URL bar shows / hides
ScrollTrigger.config({ ignoreMobileResize: true });

// Web fonts change text metrics — recalculate trigger positions once loaded
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/** Shared matchMedia conditions so every component degrades the same way. */
export const MEDIA = {
  motion: '(prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
  mobile: '(max-width: 767px)',
  desktop: '(min-width: 768px)',
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia(MEDIA.reduce).matches;

export const EASE = {
  reveal: 'power4.out',
  cinematic: 'expo.out',
  inOut: 'power3.inOut',
};

export { gsap, ScrollTrigger, useGSAP };

/**
 * Declarative scroll animations for a section. Mark up elements with:
 *
 *   data-reveal="up"        fade + rise when entering the viewport
 *   data-reveal="lines"     children `.line-mask > span` rise in sequence
 *   data-reveal="image"     clip-path wipe reveal (use on the image frame)
 *   data-reveal="rule"      horizontal line draws from the left
 *   data-reveal-stagger     on a parent: its direct [data-reveal="up"] children stagger
 *   data-parallax="0.15"    element drifts vertically while its section scrolls
 *
 * Reduced motion: nothing is hidden and nothing moves.
 */
export function useScrollReveals(scope, deps = []) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add({ motion: MEDIA.motion, mobile: MEDIA.mobile }, (ctx) => {
        const { motion, mobile } = ctx.conditions;
        if (!motion) return;

        const trigger = (el, start = 'top 85%') => ({ trigger: el, start, once: true });

        q('[data-reveal="up"]').forEach((el) => {
          if (el.parentElement?.hasAttribute('data-reveal-stagger')) return;
          gsap.from(el, { autoAlpha: 0, y: 40, duration: 1.2, ease: EASE.reveal, scrollTrigger: trigger(el) });
        });

        q('[data-reveal-stagger]').forEach((group) => {
          const items = group.querySelectorAll(':scope > [data-reveal="up"]');
          gsap.from(items, { autoAlpha: 0, y: 40, duration: 1.1, stagger: 0.1, ease: EASE.reveal, scrollTrigger: trigger(group) });
        });

        q('[data-reveal="lines"]').forEach((el) => {
          gsap.from(el.querySelectorAll('.line-mask > span'), {
            yPercent: 110,
            duration: 1.3,
            stagger: 0.1,
            ease: EASE.reveal,
            scrollTrigger: trigger(el, 'top 88%'),
          });
        });

        q('[data-reveal="image"]').forEach((el) => {
          const inner = el.querySelector('img, svg');
          gsap
            .timeline({ scrollTrigger: trigger(el, 'top 80%') })
            .fromTo(el, { clipPath: 'inset(12% 8% 12% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: EASE.inOut })
            .from(inner, { scale: 1.25, duration: 2, ease: EASE.cinematic }, 0);
        });

        q('[data-reveal="rule"]').forEach((el) => {
          gsap.from(el, { scaleX: 0, transformOrigin: '0 50%', duration: 1.4, ease: EASE.inOut, scrollTrigger: trigger(el, 'top 90%') });
        });

        q('[data-parallax]').forEach((el) => {
          const amount = parseFloat(el.dataset.parallax) || 0.15;
          const travel = (mobile ? 0.45 : 1) * amount * 100;
          gsap.fromTo(
            el,
            { yPercent: -travel / 2 },
            {
              yPercent: travel / 2,
              ease: 'none',
              scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
            }
          );
        });
      });

      return () => mm.revert();
    },
    { scope, dependencies: deps }
  );
}
