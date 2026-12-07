import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP, useScrollReveals, prefersReducedMotion } from '../animations/animations';
import { residences } from '../data/residences';
import SectionHeading from './ui/SectionHeading';
import Media from './ui/Media';
import Button from './Button';
import { UnitPlan } from './FloorPlan';
import './ResidenceCollection.css';

const sqft = (m2) => Math.round(m2 * 10.764).toLocaleString('en-GB');

function Specs({ r, className = '' }) {
  return (
    <dl className={`res-specs ${className}`}>
      <div>
        <dt className="label">Interior</dt>
        <dd>
          {r.area} m² <span>/ {sqft(r.area)} sq ft</span>
        </dd>
      </div>
      <div>
        <dt className="label">Bedrooms</dt>
        <dd>{r.beds}</dd>
      </div>
      <div>
        <dt className="label">Bathrooms</dt>
        <dd>{r.baths}</dd>
      </div>
      <div>
        <dt className="label">Terrace</dt>
        <dd>{r.terrace} m²</dd>
      </div>
    </dl>
  );
}

function ResidenceDialog({ residence, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!residence || !dialog) return;
    dialog.showModal();
    document.documentElement.classList.add('is-locked');
    if (!prefersReducedMotion()) {
      gsap.fromTo(dialog, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' });
      gsap.fromTo(dialog.querySelectorAll('[data-dialog-anim]'), { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.06, ease: 'power3.out', delay: 0.1 });
    }
    return () => document.documentElement.classList.remove('is-locked');
  }, [residence]);

  if (!residence) return null;

  const enquire = () => {
    window.dispatchEvent(new CustomEvent('aurelis:enquire', { detail: { type: residence.name } }));
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className="res-dialog"
      aria-labelledby="res-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="res-dialog__inner">
        <button type="button" className="res-dialog__close" onClick={onClose} aria-label="Close residence details">
          <X size={20} strokeWidth={1.25} />
        </button>

        <div className="res-dialog__media" data-dialog-anim>
          <Media image={residence.image} eager />
        </div>

        <div className="res-dialog__body">
          <p className="label res-dialog__eyebrow" data-dialog-anim>
            {residence.index} — {residence.levels}
          </p>
          <h3 className="res-dialog__title" id="res-dialog-title" data-dialog-anim>
            {residence.name}
          </h3>
          <p className="res-dialog__tagline" data-dialog-anim>
            {residence.tagline}
          </p>
          <div data-dialog-anim>
            <Specs r={residence} />
          </div>

          <div className="res-dialog__plan" data-dialog-anim>
            <p className="label">Typical layout</p>
            <UnitPlan template={residence.template} />
          </div>

          <ul className="res-dialog__features" data-dialog-anim>
            {residence.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>

          <div className="res-dialog__actions" data-dialog-anim>
            <Button href="#contact" variant="solid" onClick={enquire}>
              Request details
            </Button>
            <p className="res-dialog__note">Illustrative layout and sample specification.</p>
          </div>
        </div>
      </div>
    </dialog>
  );
}

export default function ResidenceCollection() {
  const root = useRef(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(null);
  useScrollReveals(root);

  // Track which residence is in view for the index
  useGSAP(
    () => {
      const triggers = gsap.utils.toArray('[data-residence]', root.current).map((el, i) =>
        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => self.isActive && setActive(i),
        })
      );
      return () => triggers.forEach((t) => t.kill());
    },
    { scope: root }
  );

  const goTo = (id) => {
    document.getElementById(`residence-${id}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <section className="residences section" id="residences" ref={root} aria-labelledby="residences-title">
      <div className="container">
        <div className="residences__head">
          <SectionHeading index="07" label="The Residences" id="residences-title" lines={['A collection of', <><em>one hundred</em> homes.</>]} />
          <p className="residences__intro" data-reveal="up">
            From intimate one-bedroom residences above the gardens to four full-floor penthouses, each home is planned around
            light, privacy and the view.
          </p>
        </div>

        <div className="residences__layout">
          <nav className="residences__index" aria-label="Residence types">
            <ol>
              {residences.map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={`residences__index-item ${active === i ? 'is-active' : ''}`}
                    aria-current={active === i ? 'true' : undefined}
                    onClick={() => goTo(r.id)}
                  >
                    <span className="label">{r.index}</span>
                    <span className="residences__index-name">{r.name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="residences__list">
            {residences.map((r, i) => (
              <article
                key={r.id}
                id={`residence-${r.id}`}
                className={`residence ${i % 2 ? 'residence--flip' : ''}`}
                data-residence
                aria-labelledby={`residence-${r.id}-title`}
              >
                <div className="residence__media frame" data-reveal="image">
                  <div className="frame__inner" data-parallax="0.12">
                    <Media image={r.image} sizes="(min-width: 1100px) 50vw, 100vw" />
                  </div>
                  <span className="residence__numeral" aria-hidden="true">
                    {r.index}
                  </span>
                </div>

                <div className="residence__body">
                  <p className="label residence__levels" data-reveal="up">
                    {r.levels}
                  </p>
                  <h3 className="display residence__title" id={`residence-${r.id}-title`} data-reveal="lines">
                    {r.title.map((line, k) => (
                      <span className="line-mask" key={k}>
                        <span>{k === r.title.length - 1 ? <em>{line}</em> : line}</span>
                      </span>
                    ))}
                  </h3>
                  <p className="residence__tagline" data-reveal="up">
                    {r.tagline}
                  </p>
                  <p className="residence__desc" data-reveal="up">
                    {r.description}
                  </p>
                  <div data-reveal="up">
                    <Specs r={r} />
                  </div>
                  <div data-reveal="up">
                    <Button variant="outline" onClick={() => setOpen(r)} aria-haspopup="dialog">
                      Explore residence
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      <ResidenceDialog residence={open} onClose={() => setOpen(null)} />
    </section>
  );
}
