import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useProject } from '../../state/ProjectContext';
import { asset, floorSummary, plateOf } from '../../lib/project';
import { bbox } from '../../lib/geometry';
import { href } from '../../lib/router';
import { travel } from '../../motion/origin';
import { prefetch } from '../../lib/preload';
import { useMedia, useReducedMotion } from '../../lib/useMedia';
import ImageStage from '../stage/ImageStage';
import HotspotLayer, { Spotlight } from '../stage/HotspotLayer';
import './BuildingScene.css';

let introPlayed = false;
const floorRoute = (f) => ({ name: 'floor', params: { floor: f.slug } });

export default function BuildingScene() {
  const p = useProject();
  const ext = asset(p, p.building.elevation.asset);
  const { safeArea, focal } = p.building.elevation;
  const floors = p.floors; // top → bottom
  const root = useRef(null);
  const stage = useRef(null);
  const [layout, setLayout] = useState(null);
  const [hover, setHover] = useState(null);
  const [picked, setPicked] = useState(null);
  const mobile = useMedia('(max-width: 820px)');
  const coarse = useMedia('(pointer: coarse)');
  const reduced = useReducedMotion();
  const focusId = hover || picked;
  const focusFloor = floors.find((f) => f.id === focusId) || null;

  const boxes = useMemo(() => Object.fromEntries(floors.map((f) => [f.id, bbox(f.hotspot)])), [floors]);

  const preview = useCallback(
    (id) => {
      setHover(id);
      if (!id) return;
      setPicked(id); // remember it: the card keeps showing this floor after the pointer leaves
      const f = floors.find((x) => x.id === id);
      prefetch([asset(p, plateOf(p, f).asset)]);
    },
    [floors, p]
  );

  const hoverTimer = useRef(null);
  const previewSoon = useCallback(
    (id) => {
      clearTimeout(hoverTimer.current);
      if (!id) return setHover(null);
      hoverTimer.current = setTimeout(() => preview(id), 90);
    },
    [preview]
  );
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const enter = useCallback(
    (f) => travel(floorRoute(f), stage.current?.rectOf(boxes[f.id])),
    [boxes]
  );

  const onSelect = (id) => {
    const f = floors.find((x) => x.id === id);
    if (coarse || mobile) setPicked(id); // touch: preview first, then confirm
    else enter(f);
  };

  // Touch scrub: drag vertically over the facade to move between floors
  const scrub = useRef(null);
  const floorAt = (clientY) => {
    if (!layout || !stage.current?.el) return null;
    const r = stage.current.el.getBoundingClientRect();
    const v = (clientY - r.top - layout.y) / layout.dh;
    let best = null;
    let dist = Infinity;
    for (const f of floors) {
      const [, y0, , y1] = boxes[f.id];
      const d = v < y0 ? y0 - v : v > y1 ? v - y1 : 0;
      if (d < dist) [best, dist] = [f, d];
    }
    return dist < 0.06 ? best : null;
  };
  const onPointerDown = (e) => {
    if (e.pointerType !== 'touch') return;
    scrub.current = { x: e.clientX, y: e.clientY, active: false };
  };
  const onPointerMove = (e) => {
    const s = scrub.current;
    if (!s) return;
    if (!s.active && Math.abs(e.clientY - s.y) > 10 && Math.abs(e.clientY - s.y) > Math.abs(e.clientX - s.x)) s.active = true;
    if (s.active) {
      const f = floorAt(e.clientY);
      if (f) setPicked(f.id);
    }
  };
  const onPointerUp = () => (scrub.current = null);

  // Entrance: the print settles, the floor ladder draws in
  useGSAP(
    () => {
      if (introPlayed || reduced || !layout) return;
      introPlayed = true;
      const q = gsap.utils.selector(root);
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from(q('.building__stage .stage__canvas'), { scale: 1.035, autoAlpha: 0, duration: 1.6 });
      if (q('.ladder__item').length) {
        tl.from(q('.ladder__item'), { autoAlpha: 0, x: -12, duration: 0.9, stagger: 0.06 }, 0.5)
          .from(q('.ladder__line'), { scaleX: 0, transformOrigin: '0 50%', duration: 1.1, stagger: 0.06, ease: 'power3.inOut' }, 0.6);
      }
      tl.from(q('.building__foot > *'), { autoAlpha: 0, y: 16, duration: 1, stagger: 0.08 }, 0.7);
    },
    { scope: root, dependencies: [!!layout] }
  );

  const items = floors.map((f) => ({
    id: f.id,
    shapes: f.hotspot,
    state: f.id === focusId ? 'active' : 'idle',
  }));

  // Ladder rows align with each floor's band on the facade
  const stageLeft = mobile ? 0 : 248;
  const ladder = layout
    ? floors.map((f) => {
        const [x0, y0, , y1] = boxes[f.id];
        return { f, y: layout.y + ((y0 + y1) / 2) * layout.dh, x: stageLeft + layout.x + x0 * layout.dw };
      })
    : [];

  return (
    <section className="building" ref={root} aria-labelledby="building-title">
      <title>{`${p.meta.fullName} — Explore the building`}</title>
      <h1 className="visually-hidden" id="building-title" tabIndex={-1} data-scene-title>
        {p.meta.fullName}: choose a floor
      </h1>

      <div
        className="building__stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <ImageStage
          ref={stage}
          asset={ext}
          mode="safe"
          safe={safeArea}
          focal={focal}
          pan={mobile}
          inset={mobile ? 0 : 12}
          priority
          onLayout={setLayout}
          overlay={({ W, H }) => (
            <>
              <Spotlight W={W} H={H} shapes={focusFloor?.hotspot} visible={!!focusFloor} />
              <HotspotLayer className="hotspots--facade" items={items} W={W} H={H} onEnter={previewSoon} onLeave={() => previewSoon(null)} onSelect={onSelect} />
            </>
          )}
        />
      </div>

      {/* Floor ladder: the accessible way to choose a floor, aligned with the facade */}
      {!mobile && (
        <nav className="ladder" aria-label="Floors">
          <ol>
            {ladder.map(({ f, y, x }) => (
              <li key={f.id} className={`ladder__item ${f.id === focusId ? 'is-active' : ''}`} style={{ top: y }}>
                <a
                  href={href(floorRoute(f))}
                  onClick={(e) => {
                    e.preventDefault();
                    enter(f);
                  }}
                  onPointerEnter={() => preview(f.id)}
                  onPointerLeave={() => preview(null)}
                  onFocus={() => preview(f.id)}
                  onBlur={(e) => !e.relatedTarget?.closest('.building__card, .ladder') && preview(null)}
                >
                  <span className="ladder__num t-display">{f.level === 0 ? 'G' : f.level}</span>
                  <span className="ladder__name">{f.name}</span>
                </a>
                <span className="ladder__line" style={{ width: Math.max(0, x - 196) }} aria-hidden="true" />
              </li>
            ))}
          </ol>
        </nav>
      )}

      {mobile && (
        <nav className="chips" aria-label="Floors">
          {floors.map((f) => (
            <button key={f.id} type="button" className={`chips__item ${f.id === focusId ? 'is-active' : ''}`} aria-pressed={f.id === focusId} onClick={() => setPicked(f.id)}>
              <span className="t-display">{f.level === 0 ? 'G' : f.level}</span>
              <span className="visually-hidden">{f.label}</span>
            </button>
          ))}
        </nav>
      )}

      <footer className="building__foot">
        <div className="building__intro">
          <p className="t-mono t-muted">{p.sample ? 'Illustrative project' : 'Explore'}</p>
          <p className="building__title t-display">
            {p.meta.fullName.includes('&') ? (
              <>
                {p.meta.fullName.split('&')[0]}
                <em>&amp;{p.meta.fullName.split('&').slice(1).join('&')}</em>
              </>
            ) : (
              p.meta.fullName
            )}
          </p>
          <p className="building__lede">{p.meta.intro}</p>
          <a className="building__admin t-mono" href="#/admin">Builder login →</a>
        </div>

        <div className={`building__card ${focusFloor ? 'is-on' : ''}`} aria-live="polite" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && !e.relatedTarget?.closest('.ladder') && setHover(null)}>
          {focusFloor ? (
            <>
              <p className="t-mono t-muted">{focusFloor.label}</p>
              <p className="building__card-name t-display">{focusFloor.name}</p>
              <p className="building__card-text">{focusFloor.tagline}</p>
              <p className="building__card-meta t-mono">{floorSummary(p, focusFloor)}</p>
              <button type="button" className="btn btn--ink" onClick={() => enter(focusFloor)}>
                Enter {focusFloor.level === 0 ? 'the ground floor' : focusFloor.label.toLowerCase()} <ArrowRight size={16} strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <p className="building__hint t-mono">{mobile ? 'Drag up or down on the facade, or pick a floor' : 'Hover the facade or the floor list to preview a level'}</p>
          )}
        </div>
      </footer>
    </section>
  );
}
