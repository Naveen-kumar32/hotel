import { useRef } from 'react';
import { gsap, useGSAP, useScrollReveals, MEDIA, EASE } from '../animations/animations';
import { assets } from '../config/assets';
import Media from './ui/Media';
import './InteriorTransition.css';

/** Window rectangle (in % of the viewport) centred on a point of the facade. */
const windowRect = (cx, cy, hw, hh) => ({
  top: cy - hh,
  left: cx - hw,
  width: hw * 2,
  height: hh * 2,
  clip: `inset(${cy - hh}% ${100 - cx - hw}% ${100 - cy - hh}% ${cx - hw}%)`,
});

const materials = ['Travertine', 'European oak', 'Bronze', 'Linen', 'Low-iron glass'];

export default function InteriorTransition() {
  const root = useRef(null);
  const pinRef = useRef(null);
  useScrollReveals(root);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add({ motion: MEDIA.motion, mobile: MEDIA.mobile }, (ctx) => {
        const { motion, mobile } = ctx.conditions;
        if (!motion) return; // static fallback is handled in CSS (.journey without .is-animated)

        root.current.classList.add('is-animated');

        // The facade point we travel into — matches the exterior image framing
        const cx = mobile ? 50 : 80;
        const cy = 47;
        const start = windowRect(cx, cy, mobile ? 6 : 2.6, mobile ? 4 : 4.2);
        const mid = windowRect(cx, cy, mobile ? 18 : 8, mobile ? 12 : 13);
        const full = { top: 0, left: 0, width: 100, height: 100, clip: 'inset(0% 0% 0% 0%)' };

        gsap.set('[data-j-exterior]', { transformOrigin: `${cx}% ${cy}%` });
        gsap.set('[data-j-window]', { clipPath: start.clip });
        gsap.set('[data-j-frame]', { top: `${start.top}%`, left: `${start.left}%`, width: `${start.width}%`, height: `${start.height}%` });

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: pinRef.current,
            start: 'top top',
            end: mobile ? '+=160%' : '+=240%',
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
          },
        });

        tl
          // 1 — approach the facade
          .to('[data-j-exterior]', { scale: mobile ? 2.4 : 3.2, duration: 1, ease: 'power1.in' }, 0)
          .to('[data-j-shade]', { opacity: 0.55, duration: 1 }, 0)
          .to('[data-j-cap="1"]', { autoAlpha: 0, y: -30, duration: 0.35 }, 0.25)
          .fromTo('[data-j-frame]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, 0.3)
          // fromTo with explicit strings: browsers shorten symmetric inset() values,
          // which would otherwise give GSAP mismatched numbers to interpolate
          .fromTo('[data-j-window]', { clipPath: start.clip }, { clipPath: mid.clip, duration: 0.7, ease: 'power1.in', immediateRender: false }, 0.3)
          .to('[data-j-frame]', { top: `${mid.top}%`, left: `${mid.left}%`, width: `${mid.width}%`, height: `${mid.height}%`, duration: 0.7, ease: 'power1.in' }, 0.3)
          .fromTo('[data-j-interior]', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.3)
          .fromTo('[data-j-cap="2"]', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.55)
          // 2 — step through the glass
          .fromTo('[data-j-window]', { clipPath: mid.clip }, { clipPath: full.clip, duration: 0.8, ease: 'power2.inOut', immediateRender: false }, 1)
          .to('[data-j-frame]', { top: '0%', left: '0%', width: '100%', height: '100%', autoAlpha: 0, duration: 0.8, ease: 'power2.inOut' }, 1)
          .fromTo('[data-j-interior-img]', { scale: 1.45 }, { scale: 1.08, duration: 1.8, ease: 'power2.out' }, 0.3)
          .to('[data-j-cap="2"]', { autoAlpha: 0, y: -30, duration: 0.3 }, 1.15)
          .to('[data-j-exterior]', { autoAlpha: 0, duration: 0.3 }, 1.5)
          // 3 — arrive
          .fromTo('[data-j-shade-in]', { opacity: 0 }, { opacity: 1, duration: 0.5 }, 1.5)
          .fromTo('[data-j-line]', { yPercent: 110 }, { yPercent: 0, duration: 0.5, stagger: 0.12, ease: EASE.reveal }, 1.6)
          .fromTo('[data-j-final]', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.08 }, 1.85)
          .to('[data-j-interior-img]', { scale: 1, duration: 0.6 }, 2)
          .fromTo('[data-j-progress]', { scaleX: 0 }, { scaleX: 1, duration: 2.6 }, 0);

        return () => root.current?.classList.remove('is-animated');
      });

      return () => mm.revert();
    },
    { scope: root }
  );

  const { approach, living, bedroom, kitchen } = assets.interiors;

  return (
    <section className="journey" id="interiors" ref={root} aria-labelledby="interior-title">
      <div className="journey__pin" ref={pinRef}>
        <div className="journey__layer journey__exterior" data-j-exterior aria-hidden="true">
          <Media image={approach} eager />
          <div className="journey__shade" data-j-shade />
        </div>

        <div className="journey__layer journey__window" data-j-window>
          <div className="journey__interior" data-j-interior>
            <Media image={living} className="journey__interior-img" data-j-interior-img />
          </div>
          <div className="journey__shade-in" data-j-shade-in aria-hidden="true" />
        </div>

        <div className="journey__frame" data-j-frame aria-hidden="true" />

        <div className="journey__captions container" aria-hidden="true">
          <p className="journey__cap" data-j-cap="1">
            <span className="label">05 — The Journey</span>
            <span className="journey__cap-text">From the skyline…</span>
          </p>
          <p className="journey__cap" data-j-cap="2">
            <span className="journey__cap-text">…into the residence.</span>
          </p>
        </div>

        <div className="journey__final container">
          <p className="label journey__eyebrow" data-j-final>
            06 — Interiors
          </p>
          <h2 className="display journey__title" id="interior-title">
            <span className="line-mask">
              <span data-j-line>Space to</span>
            </span>
            <span className="line-mask">
              <span data-j-line>
                experience <em>more.</em>
              </span>
            </span>
          </h2>
          <p className="journey__lede" data-j-final>
            Every detail is considered. Every space is designed to elevate everyday living.
          </p>
        </div>

        <span className="journey__progress" data-j-progress aria-hidden="true" />
      </div>

      {/* Interior details */}
      <div className="interior-details section">
        <div className="container interior-details__grid">
          <figure className="interior-details__a">
            <div className="frame interior-details__frame" data-reveal="image">
              <div className="frame__inner" data-parallax="0.12">
                <Media image={bedroom} sizes="(min-width: 900px) 58vw, 100vw" />
              </div>
            </div>
            <figcaption className="label">Principal suite — Signature Residence</figcaption>
          </figure>

          <div className="interior-details__text">
            <p className="label interior-details__label" data-reveal="up">
              Interior Design
            </p>
            <h3 className="interior-details__title" data-reveal="lines">
              <span className="line-mask">
                <span>Natural materials,</span>
              </span>
              <span className="line-mask">
                <span>quietly composed.</span>
              </span>
            </h3>
            <p data-reveal="up">
              Warm travertine, wide oak boards and bronze details are balanced against the cool light from the water. Ceilings
              rise to 3.4 metres, and every principal room faces the glass.
            </p>
            <ul className="interior-details__materials" data-reveal-stagger>
              {materials.map((m) => (
                <li key={m} className="label" data-reveal="up">
                  {m}
                </li>
              ))}
            </ul>
          </div>

          <figure className="interior-details__b">
            <div className="frame interior-details__frame" data-reveal="image">
              <div className="frame__inner" data-parallax="0.18">
                <Media image={kitchen} sizes="(min-width: 900px) 40vw, 100vw" />
              </div>
            </div>
            <figcaption className="label">Kitchen &amp; dining</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
