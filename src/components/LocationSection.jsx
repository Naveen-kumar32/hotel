import { useRef, useState } from 'react';
import { useScrollReveals } from '../animations/animations';
import { pointsOfInterest, site, lifestyle } from '../data/location';
import SectionHeading from './ui/SectionHeading';
import './LocationSection.css';

const COAST =
  'M0 0 H1000 V330 C 930 360, 880 420, 860 470 C 840 520, 760 540, 690 520 C 620 500, 590 540, 560 560 C 520 590, 440 580, 400 600 C 350 625, 300 640, 280 640 H0 Z';

function MapArt({ active, onActive }) {
  return (
    <svg className="map" viewBox="0 0 1000 640" role="img" aria-label="Illustrative map of Aurelis Residences and nearby places. Not to scale.">
      <defs>
        <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" className="map__grid-line" />
        </pattern>
        <radialGradient id="map-site-glow">
          <stop offset="0" stopColor="#c8a774" stopOpacity="0.45" />
          <stop offset="1" stopColor="#c8a774" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect className="map__water" width="1000" height="640" />
      {/* Depth contours */}
      {[1, 2, 3, 4, 5, 6].map((k) => (
        <path key={k} className="map__contour" d={COAST} transform={`translate(${k * 16} ${k * 14})`} style={{ opacity: 0.5 - k * 0.07 }} />
      ))}
      <path className="map__land" d={COAST} />
      <rect width="1000" height="640" fill="url(#map-grid)" />

      {/* Roads */}
      <path className="map__road map__road--main" d="M0 470 C 180 450, 300 420, 420 470 S 620 470, 700 420 S 860 330, 1000 290" />
      <path className="map__road" d="M160 120 C 220 200, 250 260, 280 250 S 360 330, 420 470" />
      <path className="map__road" d="M280 250 C 420 220, 600 230, 760 210" />
      <path className="map__road" d="M760 210 C 780 280, 760 360, 700 420" />
      <path className="map__road" d="M0 250 C 100 250, 200 240, 280 250" />
      {/* Marina piers */}
      {[0, 1, 2, 3].map((i) => (
        <line key={i} className="map__pier" x1={608 + i * 18} y1={512 - i * 4} x2={616 + i * 18} y2={548 - i * 4} />
      ))}

      <text className="map__water-label" x="760" y="600">
        The Bay
      </text>

      {/* Points of interest */}
      {pointsOfInterest.map((p, i) => {
        const isActive = active === p.id;
        return (
          <g
            key={p.id}
            className={`map__poi ${isActive ? 'is-active' : ''}`}
            transform={`translate(${p.x} ${p.y})`}
            onPointerEnter={() => onActive(p.id)}
            onPointerLeave={() => onActive(null)}
          >
            <line className="map__poi-link" x1="0" y1="0" x2={site.x - p.x} y2={site.y - p.y} />
            <circle r="15" />
            <text className="map__poi-num" textAnchor="middle" dy="4.5">
              {i + 1}
            </text>
            <text className="map__poi-name" x={p.x > 760 ? -24 : 24} dy="4" textAnchor={p.x > 760 ? 'end' : 'start'}>
              {p.name}
            </text>
          </g>
        );
      })}

      {/* Site */}
      <g className="map__site" transform={`translate(${site.x} ${site.y})`}>
        <circle r="70" fill="url(#map-site-glow)" />
        <circle className="map__pulse" r="12" />
        <circle className="map__pulse map__pulse--late" r="12" />
        <circle className="map__site-dot" r="7" />
        <text className="map__site-label" x="0" y="-26" textAnchor="middle">
          Aurelis
        </text>
      </g>

      {/* North + scale note */}
      <g className="map__north" transform="translate(950 50)">
        <circle r="18" />
        <path d="M0 -12 L5 4 L0 1 L-5 4 Z" />
        <text y="34" textAnchor="middle">
          N
        </text>
      </g>
    </svg>
  );
}

export default function LocationSection() {
  const root = useRef(null);
  const [active, setActive] = useState(null);
  useScrollReveals(root);

  return (
    <section className="location section" id="location" ref={root} aria-labelledby="location-title">
      <div className="container location__grid">
        <div className="location__text">
          <SectionHeading index="09" label="Location" id="location-title" lines={['Where the', 'city meets', <>the <em>sea.</em></>]} />
          <p className="lead location__lede" data-reveal="up">
            Aurelis occupies its own peninsula on the waterfront: close enough to the city to be part of it, set far enough
            apart to feel like a retreat.
          </p>

          <div className="location__lifestyle" data-reveal-stagger>
            {lifestyle.map((l) => (
              <div key={l.title} className="location__pillar" data-reveal="up">
                <p className="label">{l.title}</p>
                <p>{l.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="location__map-wrap">
          <div className="location__map" data-reveal="up">
            <MapArt active={active} onActive={setActive} />
            <p className="location__map-note label">Illustrative map — not to scale</p>
          </div>

          <ol className="location__poi-list" data-reveal-stagger>
            {pointsOfInterest.map((p, i) => (
              <li key={p.id} data-reveal="up">
                <button
                  type="button"
                  className={`location__poi ${active === p.id ? 'is-active' : ''}`}
                  onPointerEnter={() => setActive(p.id)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(p.id)}
                  onBlur={() => setActive(null)}
                >
                  <span className="location__poi-num">{i + 1}</span>
                  <span className="location__poi-name">{p.name}</span>
                  <span className="label location__poi-meta">
                    {p.category} · {p.time}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
