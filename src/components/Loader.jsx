import { useRef, useState } from 'react';
import { gsap, useGSAP, prefersReducedMotion, EASE } from '../animations/animations';
import { assets } from '../config/assets';
import './Loader.css';

const MIN_DURATION = 1400; // ms — long enough to read as intentional, short enough not to annoy
const MAX_WAIT = 4000; // ms — never block the site on a slow asset

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = src;
  });
}

/**
 * Opening curtain. Waits for the hero image + fonts, then lifts away and
 * calls `onReveal` so the hero intro overlaps the curtain movement.
 */
export default function Loader({ onReveal }) {
  const root = useRef(null);
  const [done, setDone] = useState(false);

  useGSAP(
    () => {
      document.documentElement.classList.add('is-locked');
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);

      const reduce = prefersReducedMotion();
      let cancelled = false;

      const finish = () => {
        document.documentElement.classList.remove('is-locked');
        setDone(true);
      };

      if (reduce) {
        Promise.race([preload(assets.hero.src), wait(MAX_WAIT)]).then(() => {
          if (cancelled) return;
          onReveal();
          gsap.to(root.current, { autoAlpha: 0, duration: 0.3, onComplete: finish });
        });
        return () => {
          cancelled = true;
        };
      }

      const progress = gsap.to('[data-loader-bar]', { scaleX: 0.72, duration: MIN_DURATION / 1000, ease: 'power2.inOut' });
      gsap.fromTo('[data-loader-letter]', { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.05, ease: EASE.reveal });

      const ready = Promise.all([preload(assets.hero.src), document.fonts?.ready, wait(MIN_DURATION)]);

      Promise.race([ready, wait(MAX_WAIT)]).then(() => {
        if (cancelled) return;
        progress.kill();
        gsap
          .timeline({ onComplete: finish })
          .to('[data-loader-bar]', { scaleX: 1, duration: 0.45, ease: 'power2.out' })
          .to('[data-loader-letter]', { yPercent: -110, duration: 0.7, stagger: 0.03, ease: 'power3.in' }, '+=0.05')
          .to('[data-loader-meta]', { autoAlpha: 0, duration: 0.4 }, '<')
          .call(onReveal)
          .to(root.current, { yPercent: -100, duration: 1.2, ease: 'expo.inOut' }, '-=0.15');
      });

      return () => {
        cancelled = true;
        document.documentElement.classList.remove('is-locked');
      };
    },
    { scope: root }
  );

  if (done) return null;

  return (
    <div className="loader" ref={root} aria-hidden="true">
      <div className="loader__center">
        <span className="loader__word line-mask">
          {'AURELIS'.split('').map((ch, i) => (
            <span key={i} data-loader-letter>
              {ch}
            </span>
          ))}
        </span>
        <span className="loader__track">
          <span className="loader__bar" data-loader-bar />
        </span>
      </div>
      <div className="loader__meta container label" data-loader-meta>
        <span>Private Waterfront Residences</span>
        <span>Loading experience</span>
      </div>
    </div>
  );
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
