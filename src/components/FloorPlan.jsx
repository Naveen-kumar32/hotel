import { memo, useId } from 'react';
import { PLATE, TEMPLATES, roomsForUnit } from '../data/floorplans';
import './FloorPlan.css';

const rectPath = ({ x, y, w, h }) => `M${x} ${y}h${w}v${h}h${-w}Z`;

/* Minimal furniture glyphs — just enough to read each room's purpose */
function Glyph({ room }) {
  const { x, y, w, h, glyph } = room;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const s = Math.min(w, h);
  if (!glyph || s < 40) return null;

  switch (glyph) {
    case 'bed': {
      const bw = Math.min(w * 0.5, 70);
      const bh = Math.min(h * 0.55, 80);
      return (
        <g className="plan__glyph">
          <rect x={cx - bw / 2} y={cy - bh / 2 + 6} width={bw} height={bh} rx="3" />
          <line x1={cx - bw / 2 + 6} x2={cx + bw / 2 - 6} y1={cy - bh / 2 + 20} y2={cy - bh / 2 + 20} />
        </g>
      );
    }
    case 'sofa': {
      const sw = Math.min(w * 0.55, 110);
      return (
        <g className="plan__glyph">
          <path d={`M${cx - sw / 2} ${cy + 6}v18h${sw}v-18`} />
          <rect x={cx - sw * 0.28} y={cy - 26} width={sw * 0.56} height={20} rx="3" />
        </g>
      );
    }
    case 'table':
      return (
        <g className="plan__glyph">
          <rect x={cx - w * 0.28} y={cy - 12} width={w * 0.56} height={24} rx="12" />
        </g>
      );
    case 'island':
      return (
        <g className="plan__glyph">
          <rect x={cx - w * 0.3} y={cy + 4} width={w * 0.6} height={14} />
        </g>
      );
    case 'bath':
      return (
        <g className="plan__glyph">
          <rect x={cx - Math.min(w * 0.3, 22)} y={cy - 10} width={Math.min(w * 0.6, 44)} height={20} rx="8" />
        </g>
      );
    default:
      return null;
  }
}

function Unit({ unit, rooms, state, interactive, onSelect, onHover, showLabels }) {
  const [bx, by, bw, bh] = unit.box;
  const handlers = interactive
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-pressed': state === 'selected',
        'aria-label': `Residence ${unit.id}, ${unit.type}, ${unit.area} square metres`,
        onClick: () => onSelect?.(unit.id),
        onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(unit.id)),
        onPointerEnter: () => onHover?.(unit.id),
        onPointerLeave: () => onHover?.(null),
        onFocus: () => onHover?.(unit.id),
        onBlur: () => onHover?.(null),
      }
    : {};

  return (
    <g className={`plan__unit ${state ? `is-${state}` : ''} ${interactive ? 'is-interactive' : ''}`} {...handlers}>
      <rect className="plan__unit-fill" x={bx} y={by} width={bw} height={bh} />
      {rooms.map((room, i) => (
        <g key={i}>
          <path className="plan__room" d={rectPath(room)} pathLength="1" />
          <Glyph room={room} />
          {showLabels && room.w > 64 && room.h > 34 && (
            <text className="plan__label" x={room.x + room.w / 2} y={room.y + 18} textAnchor="middle">
              {room.label}
            </text>
          )}
        </g>
      ))}
      <path className="plan__unit-edge" d={rectPath({ x: bx, y: by, w: bw, h: bh })} pathLength="1" />
      <g className="plan__badge" transform={`translate(${bx + bw / 2} ${by + bh / 2 + (bh > 300 ? 40 : 22)})`}>
        <circle r="17" />
        <text textAnchor="middle" dy="5">
          {unit.id}
        </text>
      </g>
    </g>
  );
}

/**
 * Architectural plan of a full floor plate.
 * `selected` / `hovered` are unit ids; `compact` hides labels for previews.
 */
function FloorPlan({ plate, selected, hovered, onSelect, onHover, interactive = false, compact = false, className = '' }) {
  const { terrace, envelope, spine, core } = PLATE;
  const isPenthouse = plate.id === 'penthouse';
  // Unique per instance: several plans can be on the page at once
  const hatch = `hatch-${useId().replace(/:/g, '')}`;

  return (
    <svg
      className={`plan ${compact ? 'plan--compact' : ''} ${className}`}
      viewBox={`0 0 ${PLATE.width} ${PLATE.height}`}
      role="img"
      aria-label={`${plate.name} floor plan, ${plate.units.length} residence${plate.units.length > 1 ? 's' : ''}`}
    >
      <defs>
        <pattern id={hatch} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" className="plan__hatch-line" />
        </pattern>
      </defs>

      {/* Terrace band + glass line */}
      <rect className="plan__terrace" fill={`url(#${hatch})`} x={terrace.x} y={terrace.y} width={terrace.w} height={terrace.h} rx={terrace.r} />
      <rect className="plan__envelope" x={envelope.x} y={envelope.y} width={envelope.w} height={envelope.h} />

      {!isPenthouse && <rect className="plan__spine" x={spine.x} y={spine.y} width={spine.w} height={spine.h} />}

      {plate.units.map((u) => (
        <Unit
          key={u.id}
          unit={u}
          rooms={roomsForUnit(u)}
          state={selected === u.id ? 'selected' : hovered === u.id ? 'hovered' : selected ? 'dimmed' : null}
          interactive={interactive}
          onSelect={onSelect}
          onHover={onHover}
          showLabels={!compact}
        />
      ))}

      {/* Core: lifts + stair */}
      <g className="plan__core">
        <rect x={core.x} y={core.y} width={core.w} height={core.h} />
        {[0, 1, 2].map((i) => (
          <rect key={i} className="plan__lift" x={core.x + 10 + i * 27} y={core.y + 10} width="22" height="22" />
        ))}
        <rect x={core.x + 10} y={core.y + 46} width={core.w - 20} height={core.h - 56} fill={`url(#${hatch})`} />
      </g>

      {!compact && (
        <g className="plan__north" transform="translate(905 612)">
          <path d="M0 -14 L6 6 L0 2 L-6 6 Z" />
          <text x="14" y="5">N</text>
        </g>
      )}
    </svg>
  );
}

/** Single residence plan, drawn at its own scale (used in the residence dialog). */
export function UnitPlan({ template, className = '' }) {
  const [w, h] = TEMPLATES[template].size;
  const pad = 24;
  const unit = { id: '', template, box: [pad, pad, w, h], flipX: false, flipY: false };
  const rooms = roomsForUnit(unit);

  return (
    <svg className={`plan plan--unit ${className}`} viewBox={`0 0 ${w + pad * 2} ${h + pad * 2}`} role="img" aria-label="Residence floor plan">
      <rect className="plan__terrace" x="4" y="4" width={w + pad * 2 - 8} height={h + pad * 2 - 8} rx="18" />
      <g className="plan__unit is-selected">
        <rect className="plan__unit-fill" x={pad} y={pad} width={w} height={h} />
        {rooms.map((room, i) => (
          <g key={i}>
            <path className="plan__room" d={rectPath(room)} pathLength="1" />
            <Glyph room={room} />
            {room.w > 64 && room.h > 34 && (
              <text className="plan__label" x={room.x + room.w / 2} y={room.y + 18} textAnchor="middle">
                {room.label}
              </text>
            )}
          </g>
        ))}
        <path className="plan__unit-edge" d={rectPath({ x: pad, y: pad, w, h })} pathLength="1" />
      </g>
    </svg>
  );
}

export default memo(FloorPlan);
