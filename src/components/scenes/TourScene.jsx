import { useMemo, useRef } from 'react';
import { ArrowLeft, Eye, Move } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { asset, findFloor, findUnit, plateOf, unitDetails, unitViews } from '../../lib/project';
import { goUp, navigate, setQuery } from '../../lib/router';
import { compassName } from '../../lib/geometry';
import PanoViewer, { panoSrc } from '../tour/PanoViewer';
import NotFound from './NotFound';
import './TourScene.css';

export default function TourScene({ route }) {
  const p = useProject();
  const floor = findFloor(p, route.params.floor);
  const unit = findUnit(p, floor, route.params.unit);
  if (!floor || !unit) return <NotFound what="room" />;
  const tour = p.roomTypes[unit.type]?.tour;
  if (!tour) return <NotFound what="home tour" />;
  return <Tour p={p} floor={floor} unit={unit} tour={tour} route={route} />;
}

/**
 * A mirror-image room (e.g. the suite at the other end of the wing) shows the
 * same panoramas flipped, so left/right always match its floor plan.
 * Yaws below are in displayed space: mirrored rooms negate the stored yaws.
 * A spot can also set `flip: true` when its panorama only fits the room's plan
 * mirror-imaged; its stored yaws are then already in that flipped space.
 */
function Tour({ p, floor, unit, tour, route }) {
  const d = useMemo(() => unitDetails(p, unit), [p, unit]);
  const views = useMemo(() => unitViews(p, unit), [p, unit]);
  const slot = plateOf(p, floor).slots[unit.slot];
  const mirror = !!slot.mirror;
  const sign = mirror ? -1 : 1;
  const spotId = tour.spots[route.query.spot] ? route.query.spot : tour.start;
  const spot = tour.spots[spotId];
  const pano = asset(p, spot.pano);
  const viewer = useRef(null);
  const needle = useRef(null);
  const cone = useRef(null);
  const headingText = useRef(null);
  const mapRef = useRef(null);
  const barRef = useRef(null);

  // Compass bearing the image centre faces (mirrored rooms swap east and west)
  const rawBearing = spot.bearing ?? d.bearings[0] ?? 180;
  const bearing0 = mirror ? (360 - rawBearing) % 360 : rawBearing;

  const go = async (to, viaYaw, viaPitch) => {
    if (viaYaw != null) await viewer.current?.lookAt(viaYaw, viaPitch ?? -5);
    setQuery({ spot: to === tour.start ? undefined : to });
  };

  const onHeading = (yaw) => {
    const bearing = (((bearing0 + yaw) % 360) + 360) % 360;
    if (needle.current) needle.current.style.transform = `rotate(${-bearing}deg)`;
    if (cone.current) cone.current.setAttribute('transform', cone.current.dataset.base + ` rotate(${bearing})`);
    if (headingText.current) headingText.current.textContent = `Facing ${compassName(bearing).toLowerCase()}`;
  };

  const spots = Object.entries(tour.spots);

  return (
    <section className="tour" aria-labelledby="tour-title">
      <title>{`Home tour · Room ${unit.code} — ${p.meta.fullName}`}</title>

      <PanoViewer
        ref={viewer}
        src={panoSrc(pano)}
        projection={pano.display || 'perspective'}
        mirror={mirror !== !!spot.flip}
        startYaw={sign * (spot.yaw ?? 0)}
        viewKey={`${unit.id}:${spotId}`}
        avoid={() => [mapRef.current, barRef.current]}
        startPitch={spot.pitch ?? 0}
        label={`${d.typeName} ${unit.code}, ${spot.label}`}
        hotspots={[
          ...(spot.links || []).map((l) => ({ id: `${spotId}-${l.to}`, yaw: sign * l.yaw, pitch: l.pitch, label: l.label || tour.spots[l.to].label, to: l.to })),
          ...(spot.marks || []).map((mk, i) => ({ id: `${spotId}-mark-${i}`, yaw: sign * mk.yaw, pitch: mk.pitch, label: mk.label, info: true })),
        ]}
        onSelect={(hs) => go(hs.to, hs.yaw, hs.pitch)}
        onHeading={onHeading}
      />

      <header className="tour__head">
        <p className="t-mono">
          Room {unit.code} · {d.typeName} · {floor.label}
        </p>
        <h1 className="tour__title t-display" id="tour-title" tabIndex={-1} data-scene-title>
          {spot.label}
        </h1>
        <p className="tour__hint t-mono">
          <Move size={13} strokeWidth={1.5} /> Drag to look around the room · scroll or pinch to zoom · tap a marker to walk through
        </p>
      </header>

      <div className="tour__compass" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="30" />
          <g ref={needle} style={{ transformOrigin: '32px 32px' }}>
            <path d="M32 6 L37 32 L32 28 L27 32 Z" className="tour__north" />
            <text x="32" y="16" textAnchor="middle">N</text>
          </g>
          <path d="M32 22 L36 34 L32 31 L28 34 Z" className="tour__you" />
        </svg>
        <span ref={headingText} className="t-mono" />
      </div>

      <aside ref={mapRef} className="tour__map" aria-label="Where you are in the room">
        <p className="t-mono">{floor.label} · Room {unit.code} · {spot.label}</p>
        <MiniPlan p={p} floor={floor} slot={slot} tour={tour} current={spotId} coneRef={cone} onSpot={(id) => id !== spotId && go(id)} />
      </aside>

      <footer ref={barRef} className="tour__bar">
        <button type="button" className="btn btn--light" onClick={() => goUp(route)}>
          <ArrowLeft size={16} strokeWidth={1.5} /> Back to room
        </button>
        <div className="tour__spots" role="group" aria-label="Spots in this room">
          {spots.map(([id, s]) => (
            <button key={id} type="button" aria-pressed={id === spotId} onClick={() => id !== spotId && go(id)}>
              {s.label}
            </button>
          ))}
        </div>
        {views.length > 0 && (
          <button type="button" className="btn btn--light" onClick={() => navigate({ name: 'view', params: route.params, query: { d: views[0].id } })}>
            <Eye size={16} strokeWidth={1.5} /> Window view
          </button>
        )}
        <p className="tour__note">
          {pano.generated?.tool === 'blender'
            ? '3D visualisation rendered from the floor plan of this room type. Not a photograph of the property.'
            : 'AI-generated visualisation of this room type. Not a photograph of the property.'}
        </p>
      </footer>
    </section>
  );
}

/** Plan crop of the room with every viewpoint, the current one showing its view direction. */
export function MiniPlan({ p, floor, slot, tour, current, coneRef, onSpot, className = 'tour__plan' }) {
  const plan = asset(p, plateOf(p, floor).asset);
  const xs = slot.points.map((q) => q[0]);
  const ys = slot.points.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const W = plan.w;
  const H = plan.h;
  const pad = 0.05;
  const vb = [(x0 - pad) * W, (y0 - pad) * H, (x1 - x0 + pad * 2) * W, (y1 - y0 + pad * 3.4) * H];
  const at = (pos) => [(x0 + (slot.mirror ? 1 - pos[0] : pos[0]) * (x1 - x0)) * W, (y0 + pos[1] * (y1 - y0)) * H];
  const r = Math.max(vb[2], vb[3]) * 0.025;

  return (
    <svg className={className} viewBox={vb.join(' ')} role="img" aria-label="Viewpoints on the room plan">
      <image href={plan.url} width={W} height={H} />
      <polygon className="mp__room" points={slot.points.map(([x, y]) => `${x * W},${y * H}`).join(' ')} />
      {Object.entries(tour.spots).map(([id, s], i) => {
        if (!s.pos) return null;
        const [cx, cy] = at(s.pos);
        const isCur = id === current;
        return (
          <g key={id} className={`mp__spot ${isCur ? 'is-current' : ''}`} onClick={() => onSpot?.(id)} role="button" aria-label={`Go to ${s.label}`}>
            {isCur && coneRef && (
              <g ref={coneRef} data-base={`translate(${cx} ${cy})`} transform={`translate(${cx} ${cy})`}>
                <path className="mp__cone" d={`M0 0 L${-r * 2.4} ${-r * 5.2} A${r * 5.7} ${r * 5.7} 0 0 1 ${r * 2.4} ${-r * 5.2} Z`} />
              </g>
            )}
            <circle cx={cx} cy={cy} r={r} />
            <text x={cx} y={cy + r * 0.38} textAnchor="middle" fontSize={r * 1.1}>{i + 1}</text>
          </g>
        );
      })}
    </svg>
  );
}
