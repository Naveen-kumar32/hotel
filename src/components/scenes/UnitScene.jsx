import { useMemo, useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Eye, Rotate3d } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { asset, facadeLocation, findFloor, findUnit, floorRooms, plateOf, unitDetails, unitViews, viewImages } from '../../lib/project';
import { bbox, padBox, compassName } from '../../lib/geometry';
import { href, navigate, setQuery } from '../../lib/router';
import { travel } from '../../motion/origin';
import { useMedia } from '../../lib/useMedia';
import { prefetch } from '../../lib/preload';
import ImageStage from '../stage/ImageStage';
import HotspotLayer, { Spotlight } from '../stage/HotspotLayer';
import Compass from '../ui/Compass';
import NotFound from './NotFound';
import './UnitScene.css';

const TABS = [
  { id: 'interior', label: 'Interior' },
  { id: 'plan', label: 'Floor plan' },
  { id: 'facade', label: 'On the building' },
];

export default function UnitScene({ route }) {
  const p = useProject();
  const floor = findFloor(p, route.params.floor);
  const unit = findUnit(p, floor, route.params.unit);
  if (!floor || !unit) return <NotFound what="room" />;
  return <Unit p={p} floor={floor} unit={unit} route={route} />;
}

function Unit({ p, floor, unit, route }) {
  const stage = useRef(null);
  const d = useMemo(() => unitDetails(p, unit), [p, unit]);
  const views = useMemo(() => unitViews(p, unit), [p, unit]);
  const tab = TABS.some((t) => t.id === route.query.tab) ? route.query.tab : d.interiors.length ? 'interior' : 'plan';
  const imgIndex = Math.max(0, Math.min(Math.trunc(Number(route.query.i)) || 0, d.interiors.length - 1));
  const interior = d.interiors[imgIndex];
  const plate = plateOf(p, floor);
  const slot = plate.slots[unit.slot];
  const loc = useMemo(() => facadeLocation(p, floor, unit), [p, floor, unit]);
  const narrow = useMedia('(max-width: 820px)'); // phones: crop the plan close to the room so doors stay readable

  const siblings = floorRooms(p, floor);
  const at = siblings.indexOf(unit);
  const prev = siblings[(at - 1 + siblings.length) % siblings.length];
  const next = siblings[(at + 1) % siblings.length];
  const unitRoute = (u) => ({ name: 'unit', params: { floor: floor.slug, unit: u.slug }, query: tab !== 'interior' ? { tab } : {} });

  const viewRoute = (v) => ({ name: 'view', params: route.params, query: { d: v.id } });
  const lookOut = (v = views[0]) => {
    if (!v) return;
    const win = tab === 'interior' && interior?.window;
    travel(viewRoute(v), win ? stage.current?.rectOf(win) : null);
  };
  const warmViews = () => prefetch(views.flatMap((v) => viewImages(p, v, 'day')));

  const placeholder = tab === 'interior' && interior?.status === 'placeholder';
  const tour = p.roomTypes[unit.type]?.tour;
  const tourRoute = { name: 'tour', params: route.params };
  const startTour = () => travel(tourRoute, stage.current?.el?.getBoundingClientRect());
  const warmTour = () => tour && prefetch([asset(p, tour.spots[tour.start].pano)]);

  return (
    <section className="unit" aria-labelledby="unit-title">
      <title>{`Room ${unit.code} · ${d.typeName} — ${p.meta.fullName}`}</title>

      <div className="unit__media">
        <div
          className="unit__tabs"
          role="tablist"
          aria-label="Room views"
          onKeyDown={(e) => {
            const at = TABS.findIndex((t) => t.id === tab);
            const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[e.key];
            if (to == null) return;
            e.preventDefault();
            const next = TABS[(to + TABS.length) % TABS.length].id;
            setQuery({ tab: next === 'interior' ? undefined : next, i: undefined });
            requestAnimationFrame(() => document.getElementById(`unit-tab-${next}`)?.focus());
          }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`unit-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="unit-panel"
              tabIndex={tab === t.id ? 0 : -1}
              className={`unit__tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setQuery({ tab: t.id === 'interior' ? undefined : t.id, i: undefined })}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className={`unit__stage unit__stage--${tab}`} role="tabpanel" id="unit-panel" aria-labelledby={`unit-tab-${tab}`}>
          {tab === 'interior' && (
            <ImageStage
              ref={stage}
              key={interior?.id}
              asset={interior}
              mode="cover"
              html={() =>
                interior?.window && views.length ? (
                  <button
                    type="button"
                    className="unit__window"
                    style={{ left: `${interior.window[0] * 100}%`, top: `${interior.window[1] * 100}%`, width: `${(interior.window[2] - interior.window[0]) * 100}%`, height: `${(interior.window[3] - interior.window[1]) * 100}%` }}
                    onClick={() => lookOut()}
                    onPointerEnter={warmViews}
                    aria-label="Look out of the window"
                  >
                    <span className="unit__window-tag t-mono">
                      <Eye size={14} strokeWidth={1.5} /> Look out · {views.map((v) => v.direction).join(' & ')}
                    </span>
                  </button>
                ) : null
              }
            />
          )}
          {tab === 'plan' && (
            <ImageStage
              asset={asset(p, plate.asset)}
              mode="region"
              region={narrow ? padBox(bbox(slot.points), 0.3, 0.12) : padBox(bbox(slot.points), 1.1, 0.6)}
              inset={24}
              overlay={({ W, H, layout }) => (
                <>
                <HotspotLayer
                  className="hotspots--plan"
                  W={W}
                  H={H}
                  labelSize={22}
                  items={floorRooms(p, floor).map((u) => ({
                    id: u.id,
                    shapes: [plate.slots[u.slot].points],
                    label: u.id === unit.id && tour ? undefined : u.code,
                    labelAt: plate.slots[u.slot].labelAt,
                    state: u.id === unit.id ? 'active' : 'muted',
                  }))}
                />
                {tour && <PlanSpots W={W} H={H} scale={layout.s} slot={slot} tour={tour} onSpot={(id) => travel({ ...tourRoute, query: id === tour.start ? {} : { spot: id } }, null)} />}
                </>
              )}
            />
          )}
          {tab === 'facade' && (
            <ImageStage
              asset={asset(p, p.building.elevation.asset)}
              mode="region"
              region={padBox(bbox(floor.hotspot), 0.04, 1.6)}
              overlay={({ W, H }) => (
                <>
                  <Spotlight W={W} H={H} shapes={loc.shapes} visible />
                  <HotspotLayer className={`hotspots--locate ${loc.exact ? '' : 'is-behind'}`} W={W} H={H} items={[{ id: unit.id, shapes: loc.shapes, state: 'active' }]} />
                </>
              )}
            >
              {!loc.exact && (
                <p className="unit__note t-mono">
                  Faces {d.aspect.toLowerCase()}: not visible on this elevation.{' '}
                  {loc.behind ? `It sits directly behind room ${loc.behind.code} (dashed outline).` : 'It is on the far side of the highlighted floor.'}
                </p>
              )}
            </ImageStage>
          )}
          {placeholder && <span className="badge">Placeholder interior — final render pending</span>}
          {tab === 'interior' && tour && (
            <button type="button" className="unit__tour-chip t-mono" onClick={startTour} onPointerEnter={warmTour}>
              <Rotate3d size={14} strokeWidth={1.5} /> 360° tour · {Object.keys(tour.spots).length} spots
            </button>
          )}
          {tab === 'interior' && d.interiors.length > 1 && (
            <div className="unit__gallery">
              {d.interiors.map((a, i) => (
                <button key={a.id} type="button" aria-label={`Image ${i + 1}`} aria-current={i === imgIndex} onClick={() => setQuery({ i: i || undefined })} />
              ))}
            </div>
          )}
        </div>
      </div>

      <aside className="unit__info">
        <p className="t-mono t-muted">
          {floor.label} · Room {unit.code}
        </p>
        <h1 className="unit__title t-display" id="unit-title" tabIndex={-1} data-scene-title>
          {d.typeName}
        </h1>
        <p className="unit__summary">{d.summary}</p>

        <dl className="specs unit__specs">
          <div><dt>Interior</dt><dd>{d.areaM2} m²</dd></div>
          <div><dt>{d.category === 'suite' ? 'Terrace / balcony' : 'Balcony'}</dt><dd>{d.outdoorM2 ? `${d.outdoorM2} m²` : '—'}</dd></div>
          <div><dt>Beds</dt><dd>{d.beds}</dd></div>
          <div><dt>Sleeps</dt><dd>{d.guests}</dd></div>
          <div><dt>Bathrooms</dt><dd>{d.bathrooms}</dd></div>
          <div><dt>Level</dt><dd>{floor.label}</dd></div>
        </dl>

        <div className="unit__aspect">
          <Compass bearings={d.bearings} />
          <div>
            <p className="t-mono t-muted">Windows face</p>
            <p className="unit__aspect-dir t-display">{d.bearings.map(compassName).join(' & ')}</p>
            <ul className="unit__views">
              {views.map((v) => (
                <li key={v.id}>
                  <a
                    href={href(viewRoute(v))}
                    onClick={(e) => {
                      e.preventDefault();
                      lookOut(v);
                    }}
                    onPointerEnter={warmViews}
                  >
                    {v.label} <ArrowRight size={14} strokeWidth={1.5} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul className="unit__features">
          {(d.features || []).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>

        <div className="unit__actions">
          {tour && (
            <button type="button" className="btn btn--ink" onClick={startTour} onPointerEnter={warmTour} onFocus={warmTour}>
              <Rotate3d size={16} strokeWidth={1.5} /> 360° home tour
            </button>
          )}
          <button type="button" className={`btn ${tour ? 'btn--line' : 'btn--ink'}`} onClick={() => lookOut()} onPointerEnter={warmViews} disabled={!views.length}>
            Look out of the window <ArrowRight size={16} strokeWidth={1.5} />
          </button>
          <button type="button" className="btn btn--line" onClick={() => setQuery({ enquire: '1' })}>
            Enquire about {unit.code}
          </button>
        </div>

        <nav className="unit__pager" aria-label="Other rooms on this floor">
          <button type="button" onClick={() => navigate(unitRoute(prev))}>
            <ChevronLeft size={16} strokeWidth={1.5} /> {prev.code}
          </button>
          <span className="t-mono t-muted">
            {at + 1} / {siblings.length}
          </span>
          <button type="button" onClick={() => navigate(unitRoute(next))}>
            {next.code} <ChevronRight size={16} strokeWidth={1.5} />
          </button>
        </nav>
      </aside>
    </section>
  );
}

/** Numbered 360° viewpoints drawn on the plan, in the plan's own pixel space. */
function PlanSpots({ W, H, scale = 1, slot, tour, onSpot }) {
  const xs = slot.points.map((q) => q[0]);
  const ys = slot.points.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // ~15 px markers on screen whatever the zoom, smaller in a small room so its doors stay visible;
  // names only when the room is drawn large enough to hold them
  const roomPx = Math.min((x1 - x0) * W, (y1 - y0) * H) * scale;
  const r = Math.min(15, Math.max(12, roomPx / 14)) / scale;
  const named = roomPx > 150;
  return (
    <g className="plan-spots">
      {Object.entries(tour.spots).map(([id, s], i) => {
        if (!s.pos) return null;
        const cx = (x0 + (slot.mirror ? 1 - s.pos[0] : s.pos[0]) * (x1 - x0)) * W;
        const cy = (y0 + s.pos[1] * (y1 - y0)) * H;
        return (
          <g key={id} className="plan-spots__spot" onClick={() => onSpot(id)}>
            <title>{`360° view: ${s.label}`}</title>
            <circle cx={cx} cy={cy} r={r} />
            <text x={cx} y={cy + r * 0.38} textAnchor="middle" fontSize={r * 1.05}>{i + 1}</text>
            {named && <text className="plan-spots__label" x={cx} y={cy + r * 2.1} textAnchor="middle" fontSize={r * 0.75} strokeWidth={r * 0.32}>{s.label}</text>}
          </g>
        );
      })}
    </g>
  );
}
