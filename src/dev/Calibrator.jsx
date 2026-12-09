import { useMemo, useRef, useState } from 'react';
import { useProject } from '../state/ProjectContext';
import { asset } from '../lib/project';
import ImageStage from '../components/stage/ImageStage';
import { toSvgPoints } from '../lib/geometry';
import './Calibrator.css';

/**
 * DEV ONLY (?calibrate=1). Drag hotspot vertices on the real image and copy
 * the result as a JSON patch for project.json. Arrow keys nudge the selected
 * vertex by 1 px (Shift: 10 px). This is the seed of the admin hotspot editor:
 * it reads and writes the same data shape the app renders.
 */
export default function Calibrator() {
  const p = useProject();
  const ext = asset(p, p.building.elevation.asset);
  const [shapes, setShapes] = useState(() => Object.fromEntries(p.floors.map((f) => [f.id, structuredClone(f.hotspot)])));
  const [sel, setSel] = useState(null); // [floorId, shapeIdx, pointIdx]
  const stage = useRef(null);
  const drag = useRef(null);

  const toNorm = (e) => {
    const { el, layout } = stage.current;
    const r = el.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left - layout.x + el.scrollLeft) / layout.dw)), Math.min(1, Math.max(0, (e.clientY - r.top - layout.y) / layout.dh))];
  };
  const setPoint = ([f, s, i], pt) => setShapes((all) => ({ ...all, [f]: all[f].map((poly, si) => (si !== s ? poly : poly.map((q, qi) => (qi === i ? pt.map((n) => Math.round(n * 10000) / 10000) : q)))) }));

  const patch = useMemo(() => JSON.stringify(Object.fromEntries(Object.entries(shapes).map(([id, h]) => [id, { hotspot: h }])), null, 1), [shapes]);

  const onKey = (e) => {
    if (!sel) return;
    const step = (e.shiftKey ? 10 : 1);
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const [x, y] = shapes[sel[0]][sel[1]][sel[2]];
    setPoint(sel, [x + d[0] / ext.w, y + d[1] / ext.h]);
  };

  return (
    <div className="calib" tabIndex={0} onKeyDown={onKey}>
      <ImageStage
        ref={stage}
        asset={ext}
        mode="contain"
        overlay={({ W, H }) => (
          <g onPointerMove={(e) => drag.current && setPoint(drag.current, toNorm(e))} onPointerUp={() => (drag.current = null)}>
            <rect width={W} height={H} fill="transparent" />
            {Object.entries(shapes).map(([fid, polys]) =>
              polys.map((poly, si) => (
                <g key={`${fid}-${si}`}>
                  <polygon points={toSvgPoints(poly, W, H)} className="calib__poly" vectorEffect="non-scaling-stroke" />
                  {poly.map(([x, y], pi) => (
                    <circle
                      key={pi}
                      cx={x * W}
                      cy={y * H}
                      r={W / 300}
                      className={`calib__pt ${sel && sel[0] === fid && sel[1] === si && sel[2] === pi ? 'is-sel' : ''}`}
                      onPointerDown={(e) => {
                        e.currentTarget.ownerSVGElement.setPointerCapture?.(e.pointerId);
                        drag.current = [fid, si, pi];
                        setSel([fid, si, pi]);
                      }}
                    />
                  ))}
                </g>
              ))
            )}
          </g>
        )}
      />
      <aside className="calib__panel">
        <p className="t-mono">Hotspot calibrator — dev only</p>
        <p className="calib__sel">{sel ? `${sel[0]} · shape ${sel[1]} · point ${sel[2]} → ${shapes[sel[0]][sel[1]][sel[2]].join(', ')}` : 'Drag a vertex. Arrow keys nudge 1 px (Shift: 10 px).'}</p>
        <button type="button" className="btn btn--ink" onClick={() => navigator.clipboard.writeText(patch)}>Copy JSON patch</button>
        <pre>{patch}</pre>
      </aside>
    </div>
  );
}
