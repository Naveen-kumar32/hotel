import { toSvgPoints } from '../../lib/geometry';
import './HotspotLayer.css';

/**
 * Pointer-only hotspot polygons (the SVG is aria-hidden; every scene also has
 * an accessible list that drives the same state).
 * items: [{ id, shapes: [[[x,y]…]…], state: 'idle'|'hover'|'active'|'dim'|'muted', label?, labelAt? }]
 */
export default function HotspotLayer({ items, W, H, onEnter, onLeave, onSelect, className = '', labelSize = 18 }) {
  return (
    <g className={`hotspots ${className}`}>
      {items.map((it) => (
        <g
          key={it.id}
          className={`hotspot is-${it.state || 'idle'}`}
          onPointerEnter={(e) => e.pointerType === 'mouse' && onEnter?.(it.id)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && onLeave?.(it.id)}
          onClick={(e) => onSelect?.(it.id, e)}
        >
          {it.shapes.map((poly, i) => (
            <polygon key={i} points={toSvgPoints(poly, W, H)} vectorEffect="non-scaling-stroke" />
          ))}
          {it.label && it.labelAt && (
            <text className="hotspot__label" x={it.labelAt[0] * W} y={it.labelAt[1] * H} textAnchor="middle" fontSize={labelSize}>
              {it.label}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/** Darkens everything except the focused shapes (even-odd cut-out). */
export function Spotlight({ shapes, W, H, visible }) {
  const d = `M0 0H${W}V${H}H0Z ` + (shapes || []).map((poly) => `M${toSvgPoints(poly, W, H).replace(/ /g, 'L')}Z`).join(' ');
  return <path className={`spotlight ${visible ? 'is-on' : ''}`} d={d} fillRule="evenodd" />;
}
