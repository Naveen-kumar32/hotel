import { useRef } from 'react';
import { gsap, useGSAP, useScrollReveals, MEDIA } from '../animations/animations';
import { assets } from '../config/assets';
import { building } from '../data/building';
import SectionHeading from './ui/SectionHeading';
import Media from './ui/Media';
import Button from './Button';
import './ArchitectureSection.css';

const specs = [
  { label: 'Residences', value: building.residences },
  { label: 'Height', value: building.height, unit: 'm' },
  { label: 'Levels', value: building.levels },
  { label: 'Completion', text: building.completion },
];

export default function ArchitectureSection() {
  const root = useRef(null);
  useScrollReveals(root);

  // Count the specification figures up as they come into view
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MEDIA.motion, () => {
        gsap.utils.toArray('[data-count]', root.current).forEach((el) => {
          const end = Number(el.dataset.count);
          const obj = { v: 0 };
          gsap.to(obj, {
            v: end,
            duration: 2,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            onUpdate: () => (el.textContent = Math.round(obj.v)),
          });
        });
      });
      return () => mm.revert();
    },
    { scope: root }
  );

  const { tower, facade } = assets.architecture;

  return (
    <section className="architecture section" id="architecture" ref={root} aria-labelledby="architecture-title">
      <div className="container">
        <div className="architecture__intro">
          <SectionHeading
            index="02"
            label="The Architecture"
            id="architecture-title"
            lines={['Sculpted by light,', <>shaped by <em>water.</em></>]}
          />
          <div className="architecture__lede">
            <p className="lead" data-reveal="up">
              Rising from a private waterfront peninsula, Aurelis is a slender tower wrapped in curved glass and planted
              terraces. Two sculpted fins sweep the full height of the facade, catching the last light of the day.
            </p>
            <div data-reveal="up">
              <Button href="#explore" variant="text">
                Explore the Tower
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="architecture__visual container">
        <figure className="architecture__main frame" data-reveal="image">
          <div className="frame__inner" data-parallax="0.12">
            <Media image={tower} sizes="(min-width: 1100px) 75vw, 100vw" />
          </div>
          <figcaption className="architecture__caption label">Aurelis Residences — Waterfront elevation at blue hour</figcaption>
        </figure>

        <figure className="architecture__detail frame" data-parallax="0.25">
          <Media image={facade} sizes="(min-width: 1100px) 25vw, 50vw" />
        </figure>
      </div>

      <div className="container">
        <dl className="architecture__specs" data-reveal-stagger>
          {specs.map((s) => (
            <div className="architecture__spec" key={s.label} data-reveal="up">
              <dt className="label">{s.label}</dt>
              <dd className="spec-value">
                {s.text ?? (
                  <>
                    <span data-count={s.value}>{s.value}</span>
                    {s.unit && <small>{s.unit}</small>}
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div className="architecture__concept">
          <span className="architecture__rule" data-reveal="rule" aria-hidden="true" />
          <div className="architecture__concept-grid" data-reveal-stagger>
            <div data-reveal="up">
              <p className="label architecture__concept-label">Location</p>
              <p>A private peninsula on the waterfront, with gardens that run down to a residents’ marina.</p>
            </div>
            <div data-reveal="up">
              <p className="label architecture__concept-label">Concept</p>
              <p>Every floor plate turns slightly, so the terraces follow the sun and frame a different view of the sea.</p>
            </div>
            <div data-reveal="up">
              <p className="label architecture__concept-label">Materials</p>
              <p>Low-iron glass, warm travertine and bronze-toned fins, softened by planting on every level.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
