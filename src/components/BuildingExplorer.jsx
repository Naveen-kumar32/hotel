import { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { gsap, useGSAP, useScrollReveals, MEDIA, prefersReducedMotion } from '../animations/animations';
import { building, zones, floorInfo } from '../data/building';
import { plateById } from '../data/floorplans';
import SectionHeading from './ui/SectionHeading';
import FloorPlan from './FloorPlan';
import Button from './Button';
import './BuildingExplorer.css';

/* ------------------------------------------------------------------ */
/* Elevation geometry (SVG units)                                      */
/* ------------------------------------------------------------------ */
const G = {
  w: 520,
  h: 1000,
  cx: 268,
  ground: 948,
  podiumTop: 860,
  floorH: 19.5,
  first: building.residentialFrom,
  last: building.levels,
};
const FLOORS = G.last - G.first + 1;

const halfWidth = (t) => 112 + 22 * Math.sin(Math.PI * t) - 20 * t * t;
const offsetX = (t) => 14 * Math.sin(Math.PI * t * 0.9) - 4;

function floorPoints(level, lip = 0) {
  const i = level - G.first;
  const t0 = i / FLOORS;
  const t1 = (i + 1) / FLOORS;
  const y0 = G.podiumTop - i * G.floorH;
  const y1 = y0 - G.floorH;
  const l0 = G.cx + offsetX(t0) - halfWidth(t0) - lip;
  const r0 = G.cx + offsetX(t0) + halfWidth(t0) + lip;
  const l1 = G.cx + offsetX(t1) - halfWidth(t1) - lip;
  const r1 = G.cx + offsetX(t1) + halfWidth(t1) + lip;
  return { y0, y1, l0, r0, l1, r1, str: `${l0},${y0} ${r0},${y0} ${r1},${y1} ${l1},${y1}` };
}

// Deterministic "lit window" pattern so the elevation feels inhabited
function litWindows() {
  let a = 1337;
  const rand = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let level = G.first; level <= G.last; level++) {
    const { y1, l1, r1 } = floorPoints(level);
    const cols = 9;
    const w = (r1 - l1 - 12) / cols;
    for (let c = 0; c < cols; c++) {
      if (rand() < 0.28) {
        const span = Math.min(cols - c, 1 + Math.floor(rand() * 2));
        out.push({ x: l1 + 6 + c * w, y: y1 + 5, w: w * span - 2, o: 0.25 + rand() * 0.45 });
        c += span;
      }
    }
  }
  return out;
}

function Elevation({ selected, hovered, onSelect, onHover }) {
  const floors = useMemo(() => {
    const list = [];
    for (let l = G.first; l <= G.last; l++) list.push({ level: l, ...floorPoints(l) });
    return list;
  }, []);
  const windows = useMemo(litWindows, []);

  const bottom = floorPoints(G.first);
  const top = floorPoints(G.last);
  const left = floors.map((f) => `${f.l0},${f.y0}`).concat(`${top.l1},${top.y1}`);
  const right = floors.map((f) => `${f.r0},${f.y0}`).concat(`${top.r1},${top.y1}`).reverse();
  const silhouette = left.concat(right).join(' ');

  const sel = floorPoints(selected, 6);
  const hov = hovered ? floorPoints(hovered) : null;

  return (
    <svg className="tower" viewBox={`0 0 ${G.w} ${G.h}`} aria-hidden="true">
      <defs>
        <linearGradient id="tower-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1b2335" />
          <stop offset="0.45" stopColor="#2a354d" />
          <stop offset="1" stopColor="#0e131e" />
        </linearGradient>
        <linearGradient id="tower-fin" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#c8a774" stopOpacity="0.9" />
          <stop offset="1" stopColor="#f1ece3" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="tower-reflection" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a354d" stopOpacity="0.5" />
          <stop offset="1" stopColor="#2a354d" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="tower-glow">
          <stop offset="0" stopColor="#c8a774" stopOpacity="0.28" />
          <stop offset="1" stopColor="#c8a774" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient glow + ground */}
      <ellipse cx={G.cx} cy={G.ground} rx="260" ry="40" fill="url(#tower-glow)" />
      <rect x="0" y={G.ground} width={G.w} height={G.h - G.ground} fill="url(#tower-reflection)" opacity="0.4" />
      <line className="tower__ground" x1="0" x2={G.w} y1={G.ground} y2={G.ground} />

      {/* Podium */}
      <rect className="tower__podium" x={G.cx - 200} y={G.podiumTop + 42} width="400" height={G.ground - G.podiumTop - 42} />
      <rect className="tower__lobby" x={G.cx - 180} y={G.ground - 26} width="360" height="14" />
      <rect className="tower__podium tower__podium--upper" x={G.cx - 170} y={G.podiumTop} width="340" height="42" />
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={i} className="tower__planting" cx={G.cx - 160 + i * 21.3} cy={G.podiumTop - 2} r={3 + (i % 3)} />
      ))}

      {/* Tower body */}
      <polygon points={silhouette} fill="url(#tower-glass)" />
      {windows.map((w, i) => (
        <rect key={i} className="tower__window" x={w.x} y={w.y} width={w.w} height={G.floorH - 9} opacity={w.o} />
      ))}
      {floors.map((f) => (
        <line key={f.level} className="tower__slab" x1={f.l0 - 5} x2={f.r0 + 5} y1={f.y0} y2={f.y0} />
      ))}

      {/* Crown */}
      <path
        className="tower__crown"
        d={`M${top.l1 + 2} ${top.y1} C ${top.l1 - 8} ${top.y1 - 46}, ${top.r1 - 30} ${top.y1 - 58}, ${top.r1 + 2} ${top.y1 - 30} L ${top.r1 + 2} ${top.y1}`}
      />

      {/* Sculptural fins */}
      <path
        className="tower__fin"
        d={`M${bottom.l0 + 30} ${G.podiumTop} C ${G.cx - 40} ${G.podiumTop - 260}, ${G.cx + 70} ${G.podiumTop - 380}, ${G.cx + 62} ${top.y1 - 30}`}
      />
      <path
        className="tower__fin"
        d={`M${bottom.r0 - 10} ${G.podiumTop} C ${G.cx + 70} ${G.podiumTop - 200}, ${G.cx + 40} ${G.podiumTop - 330}, ${G.cx + 62} ${G.podiumTop - 470}`}
      />

      {/* Selection band (animated between floors) */}
      <polygon className="tower__selected" points={sel.str} data-selected-band />
      {hov && hovered !== selected && <polygon className="tower__hover" points={hov.str} />}

      {/* Floor hit areas */}
      {floors.map((f) => (
        <polygon
          key={f.level}
          className="tower__hit"
          points={floorPoints(f.level, 8).str}
          onClick={() => onSelect(f.level)}
          onPointerEnter={() => onHover(f.level)}
          onPointerLeave={() => onHover(null)}
        />
      ))}

      {/* Zone brackets */}
      {zones.map((z) => {
        const yTop = floorPoints(z.to).y1;
        const yBot = floorPoints(z.from).y0;
        return (
          <g key={z.id} className="tower__zone" onClick={() => onSelect(z.from)}>
            <line x1="22" x2="22" y1={yTop + 3} y2={yBot - 3} />
            <line x1="22" x2="30" y1={yTop + 3} y2={yTop + 3} />
            <line x1="22" x2="30" y1={yBot - 3} y2={yBot - 3} />
            <text x="14" y={(yTop + yBot) / 2} transform={`rotate(-90 14 ${(yTop + yBot) / 2})`} textAnchor="middle">
              {z.short}
            </text>
          </g>
        );
      })}

      {/* Level indicator (animated) */}
      <g className="tower__indicator" data-indicator transform={`translate(0 ${sel.y1 + G.floorH / 2})`}>
        <line x1={G.cx + 150} x2={G.w - 56} y1="0" y2="0" />
        <circle cx={G.w - 56} cy="0" r="3" />
        <text x={G.w - 8} y="5" textAnchor="end">
          L{String(selected).padStart(2, '0')}
        </text>
      </g>

      {hov && hovered !== selected && (
        <text className="tower__hover-label" x={hov.l1 - 16} y={hov.y1 + G.floorH / 2 + 4} textAnchor="end">
          L{String(hovered).padStart(2, '0')}
        </text>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export default function BuildingExplorer() {
  const root = useRef(null);
  const [level, setLevel] = useState(24);
  const [hovered, setHovered] = useState(null);
  const prevLevel = useRef(level);
  useScrollReveals(root);

  const info = floorInfo(level);
  const plate = plateById(info.zone.plate);

  const select = useCallback((l) => setLevel(Math.min(G.last, Math.max(G.first, l))), []);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      select(level + 1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      select(level - 1);
    }
  };

  // Floor-change animation: band glides like a lift, panel content refreshes
  useGSAP(
    () => {
      const from = prevLevel.current;
      prevLevel.current = level;
      if (from === level || prefersReducedMotion()) return;

      const a = floorPoints(from, 6);
      const b = floorPoints(level, 6);
      const distance = Math.min(1, Math.abs(level - from) / 12);
      const duration = 0.45 + distance * 0.55;

      gsap.fromTo('[data-selected-band]', { attr: { points: a.str } }, { attr: { points: b.str }, duration, ease: 'power3.inOut' });
      gsap.fromTo(
        '[data-indicator]',
        { attr: { transform: `translate(0 ${a.y1 + G.floorH / 2})` } },
        { attr: { transform: `translate(0 ${b.y1 + G.floorH / 2})` }, duration, ease: 'power3.inOut' }
      );

      const dir = level > from ? 1 : -1;
      gsap.fromTo('[data-level-num]', { yPercent: 60 * dir, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out' });
      gsap.fromTo('[data-panel-anim]', { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true });
    },
    { scope: root, dependencies: [level] }
  );

  // Gentle entrance for the tower drawing itself
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MEDIA.motion, () => {
        gsap.from('.tower__slab', {
          scaleX: 0,
          transformOrigin: '50% 50%',
          duration: 1,
          stagger: { each: 0.02, from: 'end' },
          ease: 'power2.out',
          scrollTrigger: { trigger: '.explorer__stage', start: 'top 75%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: root }
  );

  const viewPlans = () => {
    window.dispatchEvent(new CustomEvent('aurelis:plate', { detail: info.zone.plate }));
  };

  return (
    <section className="explorer section" id="explore" ref={root} aria-labelledby="explorer-title">
      <div className="container">
        <div className="explorer__head">
          <SectionHeading index="03" label="Explore the Tower" id="explorer-title" lines={['Choose your', <><em>elevation.</em></>]} />
          <p className="explorer__hint" data-reveal="up">
            Select a level on the elevation, use the arrows, or jump between residential collections. Availability shown is
            sample data.
          </p>
        </div>

        <div className="explorer__grid">
          <div
            className="explorer__stage"
            tabIndex={0}
            role="group"
            aria-label={`Tower elevation. Level ${level} selected. Use arrow keys to change level.`}
            onKeyDown={onKeyDown}
          >
            <Elevation selected={level} hovered={hovered} onSelect={select} onHover={setHovered} />
            <p className="explorer__note label">Architectural elevation — illustrative</p>
          </div>

          <div className="explorer__panel" aria-live="polite">
            <div className="explorer__zones" role="tablist" aria-label="Residential collections">
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  role="tab"
                  aria-selected={info.zone.id === z.id}
                  className={`explorer__zone label ${info.zone.id === z.id ? 'is-active' : ''}`}
                  onClick={() => select(z.from)}
                >
                  {z.short}
                </button>
              ))}
            </div>

            <div className="explorer__level">
              <span className="label explorer__level-label">Level</span>
              <span className="explorer__level-num-wrap">
                <span className="explorer__level-num" data-level-num>
                  {String(level).padStart(2, '0')}
                </span>
              </span>
              <div className="explorer__stepper">
                <button type="button" onClick={() => select(level + 1)} disabled={level === G.last} aria-label="Next level up">
                  <ChevronUp size={18} strokeWidth={1.25} />
                </button>
                <button type="button" onClick={() => select(level - 1)} disabled={level === G.first} aria-label="Next level down">
                  <ChevronDown size={18} strokeWidth={1.25} />
                </button>
              </div>
            </div>

            <h3 className="explorer__zone-name" data-panel-anim>
              {info.zone.name}
            </h3>
            <p className="explorer__zone-desc" data-panel-anim>
              {info.zone.description}
            </p>

            <dl className="explorer__facts" data-panel-anim>
              <div>
                <dt className="label">Residences on floor</dt>
                <dd>{info.residences}</dd>
              </div>
              <div>
                <dt className="label">Availability</dt>
                <dd className={info.available ? 'is-available' : 'is-reserved'}>{info.status}</dd>
              </div>
              <div>
                <dt className="label">Ceiling height</dt>
                <dd>{info.zone.ceiling}</dd>
              </div>
              <div>
                <dt className="label">Outlook</dt>
                <dd>{info.zone.view}</dd>
              </div>
            </dl>

            <div className="explorer__types" data-panel-anim>
              {info.zone.types.map((t) => (
                <span key={t} className="explorer__type label">
                  {t}
                </span>
              ))}
              <span className="explorer__elev label">≈ {info.elevation} above the water</span>
            </div>

            <div className="explorer__preview" data-panel-anim>
              <div className="explorer__preview-plan">
                <FloorPlan plate={plate} compact />
              </div>
              <div className="explorer__preview-meta">
                <p className="label">{plate.name}</p>
                <p>{plate.summary}</p>
                <Button href="#floorplans" variant="text" onClick={viewPlans}>
                  View floor plans
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
