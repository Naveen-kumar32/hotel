import { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { asset, findFloor, floorRooms, floorSummary, plateOf, unitDetails, unitViews } from '../../lib/project';
import { bbox, compassName } from '../../lib/geometry';
import { href, navigate, setQuery } from '../../lib/router';
import { travel } from '../../motion/origin';
import { prefetch } from '../../lib/preload';
import ImageStage from '../stage/ImageStage';
import HotspotLayer from '../stage/HotspotLayer';
import Locator from '../ui/Locator';
import NotFound from './NotFound';
import './FloorScene.css';

/** Group rooms by what their windows look onto (derived from data, never drops a room). */
function groupRooms(p, rooms) {
  const groups = new Map();
  for (const r of rooms) {
    const views = unitViews(p, r.u);
    const key = views.length > 1 ? 'multi' : views[0]?.id || 'other';
    const label = views.length > 1 ? 'Multi-aspect' : views[0] ? `${views[0].direction} · ${views[0].label}` : 'Other';
    if (!groups.has(key)) groups.set(key, { key, label, list: [] });
    groups.get(key).list.push(r);
  }
  for (const g of groups.values()) g.list.sort((a, b) => a.u.code.localeCompare(b.u.code, undefined, { numeric: true }));
  return [...groups.values()];
}

export default function FloorScene({ route }) {
  const p = useProject();
  const floor = findFloor(p, route.params.floor);
  const stage = useRef(null);
  const [hover, setHover] = useState(null);
  if (!floor) return <NotFound what="floor" />;
  return <Floor p={p} floor={floor} route={route} stage={stage} hover={hover} setHover={setHover} />;
}

function Floor({ p, floor, route, stage, hover, setHover }) {
  const plate = plateOf(p, floor);
  const plan = asset(p, plate.asset);
  const isPublic = floor.kind === 'public';
  const rooms = useMemo(() => floorRooms(p, floor).map((u) => ({ u, d: unitDetails(p, u) })), [p, floor]);
  const spaces = useMemo(() => Object.entries(plate.slots).filter(([, s]) => s.type === 'space').map(([id, s]) => ({ id, ...s })), [plate]);

  // Selection lives in the URL (?r=302 or ?s=spa) so it survives reloads and Back
  const selectedRoom = rooms.find((r) => r.u.slug === route.query.r) || null;
  const selectedSpace = spaces.find((s) => s.id === route.query.s) || null;
  const select = (id) => (isPublic ? setQuery({ s: id }) : setQuery({ r: p.units[id]?.slug }));

  const idx = p.floors.indexOf(floor);
  const up = p.floors[idx - 1];
  const down = p.floors[idx + 1];

  const unitRoute = (u) => ({ name: 'unit', params: { floor: floor.slug, unit: u.slug } });
  const explore = (u) => travel(unitRoute(u), stage.current?.rectOf(bbox(plate.slots[u.slot].points)));
  const warm = (u) => {
    const d = unitDetails(p, u);
    prefetch([d.interiors[0]]);
  };

  // Plan overlay items
  const selectedSlot = isPublic ? selectedSpace?.id : selectedRoom?.u.slot;
  const hoverSlot = hover && (isPublic ? hover : p.units[hover]?.slot);
  const items = isPublic
    ? spaces.map((s) => ({ id: s.id, shapes: [s.points], state: s.id === selectedSlot ? 'active' : s.id === hoverSlot ? 'hover' : 'idle' }))
    : rooms.map(({ u }) => {
        const s = plate.slots[u.slot];
        return { id: u.id, shapes: [s.points], label: u.code, labelAt: s.labelAt, state: u.slot === selectedSlot ? 'active' : u.slot === hoverSlot ? 'hover' : 'idle' };
      });

  const card = isPublic ? (selectedSpace || (hover && spaces.find((s) => s.id === hover))) : (selectedRoom || (hover && rooms.find((r) => r.u.id === hover)));

  return (
    <section className="floor" aria-labelledby="floor-title">
      <title>{`${floor.label} — ${p.meta.fullName}`}</title>

      <div className="floor__main">
        <header className="floor__head">
          <div>
            <p className="t-mono t-muted">
              {floor.label} · {floorSummary(p, floor)}
            </p>
            <h1 className="floor__title t-display" id="floor-title" tabIndex={-1} data-scene-title>
              {floor.name}
            </h1>
            <p className="floor__tagline">{floor.tagline}</p>
          </div>
          <div className="floor__steps" role="group" aria-label="Change floor">
            <button type="button" disabled={!up} onClick={() => navigate({ name: 'floor', params: { floor: up.slug } })} aria-label={up ? `Up to ${up.label}` : 'Top floor'}>
              <ChevronUp size={18} strokeWidth={1.5} />
            </button>
            <button type="button" disabled={!down} onClick={() => navigate({ name: 'floor', params: { floor: down.slug } })} aria-label={down ? `Down to ${down.label}` : 'Lowest floor'}>
              <ChevronDown size={18} strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div className="floor__plan">
          <ImageStage
            ref={stage}
            asset={plan}
            mode="contain"
            inset={8}
            overlay={({ W, H }) => (
              <HotspotLayer
                className="hotspots--plan"
                items={items}
                W={W}
                H={H}
                labelSize={22}
                onEnter={(id) => {
                  setHover(id);
                  if (!isPublic) warm(p.units[id]);
                }}
                onLeave={() => setHover(null)}
                onSelect={select}
              />
            )}
          />
        </div>
      </div>

      <aside className="floor__side">
        <Locator p={p} floor={floor} unit={selectedRoom?.u} />

        {isPublic ? (
          <ul className="floor__list" aria-label="Spaces on this floor">
            {spaces.map((s) => (
              <li key={s.id}>
                <button type="button" className={`floor__row ${s.id === selectedSlot ? 'is-active' : ''}`} aria-pressed={s.id === selectedSlot} onClick={() => select(s.id)} onPointerEnter={() => setHover(s.id)} onPointerLeave={() => setHover(null)}>
                  <span className="floor__row-name">{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="floor__groups">
            {groupRooms(p, rooms).map(({ key, label, list }) => {
              const g = { key, label };
              return (
                <div key={g.key} className="floor__group">
                  <p className="t-mono t-muted">{g.label}</p>
                  <ul className="floor__codes">
                    {list.map(({ u, d }) => (
                      <li key={u.id}>
                        <button
                          type="button"
                          className={`floor__code ${u.slot === selectedSlot ? 'is-active' : ''}`}
                          aria-pressed={u.slot === selectedSlot}
                          aria-label={`${d.typeName} ${u.code}, facing ${d.aspect.toLowerCase()}`}
                          onClick={() => select(u.id)}
                          onPointerEnter={() => {
                            setHover(u.id);
                            warm(u);
                          }}
                          onPointerLeave={() => setHover(null)}
                        >
                          {u.code}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        <div className="floor__card" aria-live="polite">
          {!card && <p className="t-mono t-muted">{isPublic ? 'Select a space on the plan' : 'Select a room on the plan'}</p>}
          {card && isPublic && <SpaceCard p={p} space={card} />}
          {card && !isPublic && <RoomCard p={p} unit={card.u} d={card.d} selected={card === selectedRoom} onExplore={() => explore(card.u)} href={href(unitRoute(card.u))} />}
        </div>
      </aside>
    </section>
  );
}

function RoomCard({ p, unit, d, selected, onExplore, href: link }) {
  const views = unitViews(p, unit);
  return (
    <>
      <p className="t-mono t-muted">Room {unit.code}</p>
      <p className="floor__card-title t-display">{d.typeName}</p>
      <dl className="specs specs--compact">
        <div><dt>Area</dt><dd>{d.areaM2} m²</dd></div>
        <div><dt>Guests</dt><dd>{d.guests}</dd></div>
        <div><dt>Beds</dt><dd>{d.beds}</dd></div>
        <div><dt>Faces</dt><dd>{d.bearings.map(compassName).join(' & ')}</dd></div>
      </dl>
      <p className="floor__card-text">{views.map((v) => v.label).join(' · ')}</p>
      <a
        className={`btn ${selected ? 'btn--ink' : 'btn--line'}`}
        href={link}
        onClick={(e) => {
          e.preventDefault();
          onExplore();
        }}
      >
        Explore room {unit.code} <ArrowRight size={16} strokeWidth={1.5} />
      </a>
    </>
  );
}

function SpaceCard({ p, space }) {
  const a = p.amenities[space.amenity];
  const img = a && asset(p, a.asset);
  return (
    <>
      {img && (
        <div className="floor__card-media">
          <img src={img.url} srcSet={img.srcSet} sizes="(max-width: 960px) 100vw, 380px" alt={img.alt} loading="lazy" style={a.zoom ? { objectPosition: `${a.focal[0] * 100}% ${a.focal[1] * 100}%`, transform: `scale(${a.zoom})`, transformOrigin: `${a.focal[0] * 100}% ${a.focal[1] * 100}%` } : undefined} />
          {img.status === 'placeholder' && <span className="badge">Placeholder image</span>}
        </div>
      )}
      <p className="floor__card-title t-display">{a?.name || space.label}</p>
      <p className="floor__card-text">{a?.summary}</p>
    </>
  );
}
