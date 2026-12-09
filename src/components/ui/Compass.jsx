import { compassName } from '../../lib/geometry';

/** Plan-north compass with an arrow for each direction the room's windows face. */
export default function Compass({ bearings, size = 92 }) {
  const r = size / 2;
  return (
    <svg className="compass" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Windows face ${bearings.map(compassName).join(' and ')}`}>
      <circle cx={r} cy={r} r={r - 1} fill="none" stroke="var(--rule-strong)" />
      <circle cx={r} cy={r} r={r - 12} fill="none" stroke="var(--rule)" strokeDasharray="2 4" />
      {['N', 'E', 'S', 'W'].map((l, i) => {
        const a = (i * 90 * Math.PI) / 180;
        return (
          <text key={l} x={r + Math.sin(a) * (r - 6)} y={r - Math.cos(a) * (r - 6) + 3.5} textAnchor="middle" fontSize="9" fontFamily="var(--f-mono)" fill="var(--ink-3)">
            {l}
          </text>
        );
      })}
      {bearings.map((b) => {
        const a = (b * Math.PI) / 180;
        const x = r + Math.sin(a) * (r - 18);
        const y = r - Math.cos(a) * (r - 18);
        return (
          <g key={b}>
            <line x1={r} y1={r} x2={x} y2={y} stroke="var(--brass)" strokeWidth="1.6" />
            <circle cx={x} cy={y} r="3.5" fill="var(--brass)" />
          </g>
        );
      })}
      <rect x={r - 7} y={r - 5} width="14" height="10" fill="var(--ink)" />
    </svg>
  );
}
