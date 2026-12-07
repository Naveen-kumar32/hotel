import { useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, useScrollReveals, prefersReducedMotion } from '../animations/animations';
import { plates, plateById } from '../data/floorplans';
import { zones } from '../data/building';
import SectionHeading from './ui/SectionHeading';
import FloorPlan from './FloorPlan';
import Button from './Button';
import './FloorExplorer.css';

/* Simplified building section: each tier is a selectable floor plate */
function SectionDiagram({ active, onSelect }) {
  // Top → bottom, matching the zones order
  const tiers = zones.map((z, i) => ({ ...z, y: 40 + i * 70, h: [46, 66, 66, 66][i] }));
  return (
    <svg className="cutaway" viewBox="0 0 200 360" aria-hidden="true">
      <path className="cutaway__crown" d="M62 40 C 60 14, 128 8, 140 26 L 140 40" />
      {tiers.map((t, i) => {
        const inset = [16, 4, 0, 6][i];
        const isActive = t.plate === active;
        return (
          <g key={t.id} className={`cutaway__tier ${isActive ? 'is-active' : ''}`} onClick={() => onSelect(t.plate)}>
            <rect x={44 + inset} y={t.y} width={112 - inset * 2} height={t.h - 4} />
            {Array.from({ length: Math.floor((t.h - 4) / 8) }, (_, k) => (
              <line key={k} x1={44 + inset} x2={156 - inset} y1={t.y + 8 + k * 8} y2={t.y + 8 + k * 8} />
            ))}
          </g>
        );
      })}
      <rect className="cutaway__podium" x="24" y="324" width="152" height="24" />
      <line className="cutaway__ground" x1="0" x2="200" y1="348" y2="348" />
    </svg>
  );
}

export default function FloorExplorer() {
  const root = useRef(null);
  const planRef = useRef(null);
  const [plateId, setPlateId] = useState('sky');
  const [unitId, setUnitId] = useState('C');
  const [hovered, setHovered] = useState(null);
  const first = useRef(true);
  useScrollReveals(root);

  const plate = plateById(plateId);
  const unit = plate.units.find((u) => u.id === unitId) || plate.units[0];

  const choosePlate = (id) => {
    if (id === plateId) return;
    const next = plateById(id);
    setPlateId(id);
    setUnitId(next.units[next.units.length - 1].id);
  };

  // "View floor plans" from the building explorer
  useEffect(() => {
    const onPlate = (e) => {
      const next = plateById(e.detail);
      setPlateId(next.id);
      setUnitId(next.units[next.units.length - 1].id);
    };
    window.addEventListener('aurelis:plate', onPlate);
    return () => window.removeEventListener('aurelis:plate', onPlate);
  }, []);

  // Redraw the plan like an architect's pen whenever the plate changes
  useGSAP(
    () => {
      if (first.current) {
        first.current = false;
        return;
      }
      if (prefersReducedMotion()) return;
      const q = gsap.utils.selector(planRef);
      gsap
        .timeline()
        .fromTo(planRef.current, { autoAlpha: 0.2, scale: 0.97 }, { autoAlpha: 1, scale: 1, duration: 0.8, ease: 'power3.out' }, 0)
        .fromTo(
          q('.plan__unit-edge, .plan__room'),
          { strokeDasharray: 1, strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 1.1, stagger: 0.012, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' },
          0.05
        )
        .from(q('.plan__badge, .plan__label, .plan__glyph'), { autoAlpha: 0, duration: 0.5, stagger: 0.01 }, 0.6);
    },
    { scope: root, dependencies: [plateId] }
  );

  // Refresh the residence details on selection
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo('[data-unit-anim]', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.05, ease: 'power3.out', overwrite: true });
    },
    { scope: root, dependencies: [plateId, unitId] }
  );

  const enquire = () => {
    window.dispatchEvent(new CustomEvent('aurelis:enquire', { detail: { type: unit.type, note: `${plate.name}, Residence ${unit.id}` } }));
  };

  return (
    <section className="floors section" id="floorplans" ref={root} aria-labelledby="floors-title">
      <div className="container">
        <div className="floors__head">
          <SectionHeading index="04" label="Floor Plans" id="floors-title" lines={['Inside the', <><em>floor plate.</em></>]} />
          <p className="floors__intro" data-reveal="up">
            Four floor plates, each drawn around a central core. Choose a level on the section, then select a residence on the
            plan.
          </p>
        </div>

        <div className="floors__layout">
          <nav className="floors__nav" aria-label="Floor plates" data-reveal="up">
            <SectionDiagram active={plateId} onSelect={choosePlate} />
            <ul className="floors__list">
              {plates.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`floors__plate ${p.id === plateId ? 'is-active' : ''}`}
                    aria-pressed={p.id === plateId}
                    onClick={() => choosePlate(p.id)}
                  >
                    <span className="floors__plate-name">{p.name}</span>
                    <span className="label floors__plate-levels">{p.levels}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="floors__stage" data-reveal="up">
            <div className="floors__stage-top">
              <span className="label">{plate.levels}</span>
              <span className="label floors__count">
                {plate.units.length} residence{plate.units.length > 1 ? 's' : ''} per floor
              </span>
            </div>
            <div className="floors__plan" ref={planRef}>
              <FloorPlan plate={plate} selected={unit.id} hovered={hovered} onSelect={setUnitId} onHover={setHovered} interactive />
            </div>
            <p className="floors__summary">{plate.summary}</p>
          </div>

          <aside className="floors__info" aria-live="polite" data-reveal="up">
            <p className="label floors__info-label" data-unit-anim>
              Residence {unit.id}
            </p>
            <h3 className="floors__info-title" data-unit-anim>
              {unit.type}
            </h3>
            <dl className="floors__info-specs" data-unit-anim>
              <div>
                <dt className="label">Interior</dt>
                <dd className="spec-value">
                  {unit.area}
                  <small>m²</small>
                </dd>
              </div>
              <div>
                <dt className="label">Terrace</dt>
                <dd className="spec-value">
                  {unit.terrace}
                  <small>m²</small>
                </dd>
              </div>
              <div>
                <dt className="label">Bedrooms</dt>
                <dd>{unit.beds}</dd>
              </div>
              <div>
                <dt className="label">Bathrooms</dt>
                <dd>{unit.baths}</dd>
              </div>
              <div className="floors__info-wide">
                <dt className="label">Aspect</dt>
                <dd>{unit.aspect}</dd>
              </div>
            </dl>
            <div className="floors__units" data-unit-anim>
              {plate.units.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className={`floors__unit ${u.id === unit.id ? 'is-active' : ''}`}
                  onClick={() => setUnitId(u.id)}
                  aria-label={`Residence ${u.id}`}
                  aria-pressed={u.id === unit.id}
                >
                  {u.id}
                </button>
              ))}
            </div>
            <div data-unit-anim>
              <Button href="#contact" variant="outline" onClick={enquire}>
                Enquire about this residence
              </Button>
            </div>
            <p className="floors__disclaimer">Plans and areas are illustrative sample data.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
