import { useRef } from 'react';
import { gsap, useGSAP, MEDIA, EASE } from '../animations/animations';
import { assets } from '../config/assets';
import Button from './Button';
import './Hero.css';

export default function Hero({ ready }) {
  const root = useRef(null);
  const intro = useRef(null);

  /* Build the intro (paused) + scroll-linked parallax ------------------- */
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add({ motion: MEDIA.motion, mobile: MEDIA.mobile }, (ctx) => {
        const { motion, mobile } = ctx.conditions;
        if (!motion) return; // Reduced motion: everything is visible via CSS

        // Intro — slow "camera settle" on the building, then the type rises
        intro.current = gsap
          .timeline({ paused: true })
          .fromTo('[data-hero-zoom]', { scale: 1.22 }, { scale: 1, duration: 3.2, ease: EASE.cinematic }, 0)
          .fromTo('[data-hero-shade]', { opacity: 0.4 }, { opacity: 1, duration: 2.4, ease: 'power2.out' }, 0)
          .fromTo('[data-hero-line]', { yPercent: 115 }, { yPercent: 0, duration: 1.5, stagger: 0.14, ease: EASE.reveal }, 0.55)
          .fromTo('[data-hero-rule]', { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: EASE.inOut }, 0.9)
          .fromTo(
            '[data-hero-fade]',
            { autoAlpha: 0, y: 24 },
            { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.1, ease: 'power3.out', clearProps: 'transform' },
            1.1
          );

        // Scroll — the image drifts slower than the page, the type lifts away
        gsap.to('[data-hero-media]', {
          yPercent: mobile ? 8 : 18,
          scale: mobile ? 1.04 : 1.1,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
        });

        gsap.to('[data-hero-content]', {
          y: mobile ? -40 : -120,
          autoAlpha: 0,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: mobile ? '55% top' : '65% top', scrub: true },
        });

        gsap.to('[data-hero-aside]', {
          autoAlpha: 0,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: '25% top', scrub: true },
        });

        return () => {
          intro.current = null;
        };
      });

      return () => mm.revert();
    },
    { scope: root }
  );

  /* Play once the loader lifts ------------------------------------------ */
  useGSAP(
    () => {
      if (ready) intro.current?.play();
    },
    { dependencies: [ready] }
  );

  const { hero } = assets;

  return (
    <section className={`hero hero--shade-${hero.shade || 'soft'}`} id="top" ref={root} aria-labelledby="hero-title">
      <div className="hero__media" data-hero-media>
        <div className="hero__zoom" data-hero-zoom style={{ transformOrigin: hero.zoomOrigin }}>
          <img
            className="hero__image"
            src={hero.src}
            alt={hero.alt}
            style={{ objectPosition: hero.focal }}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className="hero__shade" data-hero-shade aria-hidden="true" />
      </div>

      {/* Architectural framing marks */}
      <div className="hero__frame" aria-hidden="true" data-hero-aside>
        <span /><span /><span /><span />
      </div>

      <div className="hero__aside" aria-hidden="true" data-hero-aside>
        <span className="label hero__aside-item" data-hero-fade>
          <span className="hero__aside-num">01</span>
          <span className="hero__aside-bar" />
          <span>10</span>
        </span>
        <span className="label hero__aside-vertical" data-hero-fade>Waterfront — Sunset</span>
      </div>

      <div className="hero__content container" data-hero-content>
        <p className="label hero__eyebrow" data-hero-fade>
          <span className="hero__eyebrow-dot" />
          Private Waterfront Residences
        </p>

        <h1 className="hero__title display" id="hero-title">
          <span className="line-mask">
            <span data-hero-line>An Elevated</span>
          </span>
          <span className="line-mask">
            <span data-hero-line>
              Way of <em>Living.</em>
            </span>
          </span>
        </h1>

        <div className="hero__footer">
          <span className="hero__rule" data-hero-rule aria-hidden="true" />
          <p className="hero__lede" data-hero-fade>
            Discover a new perspective on waterfront living. Architecture, nature and refined interiors come
            together to create a residence unlike any other.
          </p>
          <div className="hero__actions" data-hero-fade>
            <Button href="#residences" variant="solid">
              Explore Residences
            </Button>
            <Button href="#architecture" variant="text">
              Discover the Architecture
            </Button>
          </div>
        </div>
      </div>

      <a href="#architecture" className="hero__scroll" data-hero-fade aria-label="Scroll to the architecture">
        <span className="hero__scroll-track">
          <span className="hero__scroll-thumb" />
        </span>
        <span className="label">Scroll</span>
      </a>
    </section>
  );
}
