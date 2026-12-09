import { useRef, useState } from 'react';
import ImageStage from '../components/stage/ImageStage';

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const r4 = (n) => Math.round(n * 10000) / 10000;

/** Pointer position as image fractions, from the stage's HTML overlay box. */
function useImagePointer() {
  const box = useRef(null);
  const at = (e) => {
    const r = box.current.getBoundingClientRect();
    return [clamp01((e.clientX - r.left) / r.width), clamp01((e.clientY - r.top) / r.height)];
  };
  return [box, at];
}

/**
 * Facade editor: a building box (two corner handles) split into floor bands by
 * draggable divider lines. Lines are fractions of the image height, top → bottom.
 */
export function FacadeEditor({ asset, box, lines, floors, active, onChange, onActive }) {
  const [boxRef, at] = useImagePointer();
  const drag = useRef(null);

  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = at(e);
    if (d.kind === 'tl' || d.kind === 'br') {
      const nb = [...box];
      if (d.kind === 'tl') [nb[0], nb[1]] = [Math.min(x, nb[2] - 0.02), Math.min(y, nb[3] - 0.02)];
      else [nb[2], nb[3]] = [Math.max(x, nb[0] + 0.02), Math.max(y, nb[1] + 0.02)];
      // Keep outer lines on the box edges, scale inner lines proportionally
      const nl = lines.map((l) => r4(nb[1] + ((l - box[1]) / (box[3] - box[1])) * (nb[3] - nb[1])));
      onChange({ box: nb.map(r4), lines: nl });
    } else {
      const i = d.index;
      const nl = [...lines];
      nl[i] = r4(Math.min(nl[i + 1] - 0.01, Math.max(nl[i - 1] + 0.01, y)));
      onChange({ box, lines: nl });
    }
  };
  const start = (kind, index) => (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind, index };
  };
  const end = () => (drag.current = null);

  return (
    <ImageStage
      asset={asset}
      mode="contain"
      inset={16}
      html={() => (
        <div className="ed" ref={boxRef} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          <div className="ed__box" style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, height: `${(box[3] - box[1]) * 100}%` }} />
          {lines.slice(0, -1).map((l, i) => (
            <button
              key={`band${i}`}
              type="button"
              className={`ed__band ${active === i ? 'is-active' : ''}`}
              style={{ left: `${box[0] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, top: `${l * 100}%`, height: `${(lines[i + 1] - l) * 100}%` }}
              onClick={() => onActive(i)}
            >
              <span>{floors[i]?.label}</span>
            </button>
          ))}
          {lines.slice(1, -1).map((l, k) => (
            <div key={`line${k}`} className="ed__line" style={{ left: `${box[0] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, top: `${l * 100}%` }} onPointerDown={start('line', k + 1)} role="slider" aria-label={`Divider ${k + 1}`} aria-valuenow={Math.round(l * 100)} tabIndex={0}
              onKeyDown={(e) => {
                const dy = { ArrowUp: -0.002, ArrowDown: 0.002 }[e.key];
                if (!dy) return;
                e.preventDefault();
                const nl = [...lines];
                nl[k + 1] = r4(Math.min(nl[k + 2] - 0.01, Math.max(nl[k] + 0.01, nl[k + 1] + dy * (e.shiftKey ? 5 : 1))));
                onChange({ box, lines: nl });
              }}
            />
          ))}
          <span className="ed__handle" style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%` }} onPointerDown={start('tl')} aria-label="Building top-left corner" />
          <span className="ed__handle" style={{ left: `${box[2] * 100}%`, top: `${box[3] * 100}%` }} onPointerDown={start('br')} aria-label="Building bottom-right corner" />
        </div>
      )}
    />
  );
}

/**
 * Plan editor: draw rooms by dragging on empty plan, move a room by dragging it,
 * resize from its corner handle. Rooms are rects in image fractions.
 */
export function PlanEditor({ asset, rooms, selected, onChange, onSelect, labelOf }) {
  const [boxRef, at] = useImagePointer();
  const drag = useRef(null);
  const [draft, setDraft] = useState(null);

  const down = (e) => {
    if (e.target !== boxRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    drag.current = { kind: 'new', from: p };
    setDraft([...p, ...p]);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = at(e);
    if (d.kind === 'new') setDraft([Math.min(d.from[0], x), Math.min(d.from[1], y), Math.max(d.from[0], x), Math.max(d.from[1], y)]);
    else {
      const r = rooms.find((q) => q.id === d.id);
      const [x0, y0, x1, y1] = d.rect;
      const dx = x - d.from[0];
      const dy = y - d.from[1];
      const rect = d.kind === 'move'
        ? [x0 + dx, y0 + dy, x1 + dx, y1 + dy].map(clamp01)
        : [x0, y0, Math.max(x0 + 0.01, x1 + dx), Math.max(y0 + 0.01, y1 + dy)].map(clamp01);
      onChange(rooms.map((q) => (q === r ? { ...q, rect: rect.map(r4) } : q)));
    }
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === 'new' && draft && draft[2] - draft[0] > 0.01 && draft[3] - draft[1] > 0.01) {
      const id = `room_${Math.random().toString(36).slice(2, 8)}`;
      onChange([...rooms, { id, rect: draft.map(r4), type: null, bearings: [] }], id);
    }
    setDraft(null);
  };
  const grab = (r, kind) => (e) => {
    e.stopPropagation();
    boxRef.current.setPointerCapture(e.pointerId);
    onSelect(r.id);
    drag.current = { kind, id: r.id, from: at(e), rect: r.rect };
  };

  return (
    <ImageStage
      asset={asset}
      mode="contain"
      inset={16}
      html={() => (
        <div className="ed ed--plan" ref={boxRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {rooms.map((r) => (
            <div
              key={r.id}
              className={`ed__room ${r.id === selected ? 'is-active' : ''} ${!r.type ? 'is-untyped' : ''}`}
              style={{ left: `${r.rect[0] * 100}%`, top: `${r.rect[1] * 100}%`, width: `${(r.rect[2] - r.rect[0]) * 100}%`, height: `${(r.rect[3] - r.rect[1]) * 100}%` }}
              onPointerDown={grab(r, 'move')}
            >
              <span className="ed__room-label">{labelOf(r)}</span>
              <span className="ed__resize" onPointerDown={grab(r, 'resize')} aria-hidden="true" />
            </div>
          ))}
          {draft && <div className="ed__room is-drawing" style={{ left: `${draft[0] * 100}%`, top: `${draft[1] * 100}%`, width: `${(draft[2] - draft[0]) * 100}%`, height: `${(draft[3] - draft[1]) * 100}%` }} />}
        </div>
      )}
    />
  );
}
