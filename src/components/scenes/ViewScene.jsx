import { useMemo, useState } from 'react';
import { Moon, Sun, ArrowLeft } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { findFloor, findUnit, unitDetails, unitViews, viewImages } from '../../lib/project';
import { goUp, setQuery } from '../../lib/router';
import { compassName } from '../../lib/geometry';
import NotFound from './NotFound';
import './ViewScene.css';

export default function ViewScene({ route }) {
  const p = useProject();
  const floor = findFloor(p, route.params.floor);
  const unit = findUnit(p, floor, route.params.unit);
  if (!floor || !unit) return <NotFound what="room" />;
  return <View p={p} floor={floor} unit={unit} route={route} />;
}

function View({ p, floor, unit, route }) {
  const d = useMemo(() => unitDetails(p, unit), [p, unit]);
  const views = useMemo(() => unitViews(p, unit), [p, unit]);
  const view = views.find((v) => v.id === route.query.d) || views[0];
  // The night image is only fetched once night is requested (or hinted by hovering the toggle)
  const [wantNight, setWantNight] = useState(route.query.t === 'night');
  if (!view) return <NotFound what="view" />;

  const hasNight = !!view.variants.night?.length;
  const time = route.query.t === 'night' && hasNight ? 'night' : 'day';
  const day = viewImages(p, view, 'day')[0];
  const night = hasNight ? viewImages(p, view, 'night')[0] : null;
  const shown = time === 'night' ? night : day;

  return (
    <section className="view" aria-labelledby="view-title">
      <title>{`View from room ${unit.code} — ${p.meta.fullName}`}</title>

      {/* Both variants stay mounted so day ↔ night is a true crossfade */}
      {[day, (wantNight || time === 'night') && night].filter(Boolean).map((img) => (
        <img key={img.id} className={`view__img ${img === shown ? 'is-on' : ''}`} src={img.url} srcSet={img.srcSet} sizes="100vw" alt={img === shown ? img.alt : ''} aria-hidden={img !== shown || undefined} decoding="async" />
      ))}
      <div className="view__frame" aria-hidden="true" />

      <header className="view__head">
        <p className="t-mono">
          Room {unit.code} · {d.typeName} · {floor.label}
        </p>
        <h1 className="view__title t-display" id="view-title" tabIndex={-1} data-scene-title>
          {view.label}
        </h1>
        <p className="t-mono view__dir">
          Facing {(view.direction || compassName(view.bearing ?? 0)).toLowerCase()}
          {view.bearing != null && ` · ${view.bearing}°`}
        </p>
      </header>

      <footer className="view__bar">
        <button type="button" className="btn btn--light" onClick={() => goUp(route)}>
          <ArrowLeft size={16} strokeWidth={1.5} /> Back inside
        </button>

        {views.length > 1 && (
          <div className="view__seg" role="group" aria-label="Window">
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={v.id === view.id} onClick={() => setQuery({ d: v.id })}>
                {v.direction}
              </button>
            ))}
          </div>
        )}

        <div className="view__seg" role="group" aria-label="Time of day">
          <button type="button" aria-pressed={time === 'day'} onClick={() => setQuery({ t: undefined })}>
            <Sun size={15} strokeWidth={1.5} /> Day
          </button>
          <button type="button" aria-pressed={time === 'night'} disabled={!hasNight} onPointerEnter={() => setWantNight(true)} onFocus={() => setWantNight(true)} onClick={() => { setWantNight(true); setQuery({ t: 'night' }); }}>
            <Moon size={15} strokeWidth={1.5} /> Night
          </button>
        </div>

        <p className="view__note">
          {shown?.status === 'placeholder' ? 'Placeholder illustration — final view pending. ' : 'AI-generated visualisation. '}
          Not a photograph of the site.
        </p>
      </footer>
    </section>
  );
}
