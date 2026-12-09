import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Eye, Upload, Wand2, Trash2, Plus, Download, AlertTriangle } from 'lucide-react';
import { getDraft, saveDraft, putFile, fileUrl, setActiveProject, uid } from '../lib/localStore';
import { compileDraft, syncFloors, DIRECTIONS, bearingOf } from '../lib/compile';
import { validateProject } from '../lib/validateProject';
import { snapFloorLines, autoLayout } from '../lib/detect';
import { compassName } from '../lib/geometry';
import { navigate } from '../lib/router';
import { useFileAsset } from './useFileUrl';
import { FacadeEditor, PlanEditor } from './editors';

const STEPS = [
  { id: 'project', label: 'Project' },
  { id: 'building', label: 'Building & floors' },
  { id: 'plans', label: 'Floor plans & rooms' },
  { id: 'types', label: 'Room types & tours' },
  { id: 'views', label: 'Window views' },
  { id: 'publish', label: 'Review & preview' },
];

function UploadButton({ label, onFiles, multiple = false, accept = 'image/*' }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  return (
    <span className="up">
      <button type="button" className="btn btn--line" disabled={busy} onClick={() => input.current.click()}>
        <Upload size={15} strokeWidth={1.5} /> {busy ? 'Uploading…' : label}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={async (e) => {
          const files = [...e.target.files];
          e.target.value = '';
          if (!files.length) return;
          setBusy(true);
          setErr(null);
          try {
            onFiles(await Promise.all(files.map(putFile)));
          } catch (x) {
            setErr(x.message);
          } finally {
            setBusy(false);
          }
        }}
      />
      {err && <span className="up__err" role="alert">{err}</span>}
    </span>
  );
}

export default function Builder({ id }) {
  const [draft, setDraft] = useState(null);
  const [step, setStep] = useState('project');
  const [saved, setSaved] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    getDraft(id).then((d) => (d ? setDraft(d) : setMissing(true)));
  }, [id]);

  // Autosave (debounced)
  useEffect(() => {
    if (!draft) return;
    setSaved(false);
    const t = setTimeout(() => saveDraft(draft).then(() => setSaved(true)), 400);
    return () => clearTimeout(t);
  }, [draft]);

  const update = (patch) => setDraft((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch), revision: (d.revision || 1) + 1 }));
  const report = useMemo(() => (draft ? check(draft) : null), [draft]);

  if (missing) return <p className="admin__empty">This project isn’t in this browser. <a href="#/admin/projects">Back to projects</a></p>;
  if (!draft) return <p className="admin__empty t-mono">Loading…</p>;

  const preview = () => {
    setActiveProject(draft.id);
    window.location.hash = '#/';
    window.location.reload();
  };

  return (
    <div className="builder">
      <aside className="builder__nav">
        <a href="#/admin/projects" className="builder__back t-mono"><ArrowLeft size={14} /> Projects</a>
        <p className="builder__name t-display">{draft.name || 'Untitled'}</p>
        <p className="t-mono t-muted">{saved ? 'Saved in this browser' : 'Saving…'}</p>
        <ol className="builder__steps">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button type="button" className={step === s.id ? 'is-active' : ''} aria-current={step === s.id ? 'step' : undefined} onClick={() => setStep(s.id)}>
                <span className="t-mono">{String(i + 1).padStart(2, '0')}</span> {s.label}
                {report.done[s.id] && <Check size={14} className="builder__ok" aria-label="complete" />}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn--ink builder__preview" onClick={preview} disabled={report.errors.length > 0}>
          <Eye size={16} strokeWidth={1.5} /> Preview experience
        </button>
        {report.errors.length > 0 && <p className="builder__hint">Fix {report.errors.length} issue{report.errors.length > 1 ? 's' : ''} to preview (see Review).</p>}
      </aside>

      <section className="builder__main" aria-live="polite">
        {step === 'project' && <StepProject draft={draft} update={update} />}
        {step === 'building' && <StepBuilding draft={draft} update={update} />}
        {step === 'plans' && <StepPlans draft={draft} update={update} />}
        {step === 'types' && <StepTypes draft={draft} update={update} />}
        {step === 'views' && <StepViews draft={draft} update={update} />}
        {step === 'publish' && <StepPublish draft={draft} report={report} onPreview={preview} />}
      </section>
    </div>
  );
}

/** Completion + validation of the compiled project. */
function check(draft) {
  const doc = compileDraft(draft);
  const { errors, warnings } = validateProject(doc);
  const rooms = draft.plates.flatMap((p) => p.rooms);
  const done = {
    project: !!draft.name,
    building: !!draft.exterior && draft.facade.lines.length > 1,
    plans: draft.plates.length > 0 && rooms.length > 0 && rooms.every((r) => r.type),
    types: draft.roomTypes.length > 0,
    views: draft.views.length > 0,
    publish: errors.length === 0,
  };
  const pre = [];
  if (!draft.exterior) pre.push('Upload a building image (step 2).');
  if (!draft.plates.length) pre.push('Upload at least one floor plan (step 3).');
  if (draft.plates.length && !rooms.length) pre.push('Draw or auto-layout at least one room on a floor plan (step 3).');
  if (rooms.some((r) => !r.type)) pre.push('Give every room on the plans a room type (step 3).');
  return { doc, errors: [...pre, ...(pre.length ? [] : errors)], warnings, done };
}

/* ------------------------------------------------------------------ */
function StepProject({ draft, update }) {
  const f = (k) => ({ value: draft[k] ?? '', onChange: (e) => update({ [k]: e.target.value }) });
  return (
    <div className="step">
      <header className="step__head">
        <h1 className="t-display">Project</h1>
        <p>Name and introduce the property. Everything here appears in the visitor experience.</p>
      </header>
      <div className="form">
        <label>Name<input {...f('name')} placeholder="e.g. Elysian" /></label>
        <label>Subtitle<input {...f('subtitle')} placeholder="e.g. Hotel & Resort" /></label>
        <label className="form__wide">Tagline<input {...f('tagline')} /></label>
        <label className="form__wide">Intro (shown on the building view)<textarea rows={2} {...f('intro')} /></label>
        <label>Contact email<input value={draft.contact.email} onChange={(e) => update((d) => ({ contact: { ...d.contact, email: e.target.value } }))} /></label>
        <label>Contact phone<input value={draft.contact.phone} onChange={(e) => update((d) => ({ contact: { ...d.contact, phone: e.target.value } }))} /></label>
        <label>
          The facade in the building image faces
          <select value={draft.facadeBearing} onChange={(e) => update({ facadeBearing: Number(e.target.value) })}>
            {DIRECTIONS.map((d) => <option key={d} value={bearingOf(d)}>{d}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

function StepBuilding({ draft, update }) {
  const ext = useFileAsset(draft.exterior, `${draft.name} exterior`);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const floors = syncFloors(draft);
  const n = floors.length;

  const setCount = (count) => {
    const c = Math.max(1, Math.min(60, count));
    const [, y0, , y1] = draft.facade.box;
    const lines = Array.from({ length: c + 1 }, (_, i) => Math.round((y0 + ((y1 - y0) * i) / c) * 10000) / 10000);
    update((d) => ({ facade: { ...d.facade, lines, floors: syncFloors({ ...d, facade: { ...d.facade, lines } }) } }));
  };
  const setFloor = (i, patch) => update((d) => {
    const fl = syncFloors(d);
    fl[i] = { ...fl[i], ...patch };
    return { facade: { ...d.facade, floors: fl } };
  });
  const snap = async () => {
    setBusy(true);
    try {
      const url = await fileUrl(draft.exterior.id);
      const lines = await snapFloorLines(url, draft.facade.box, draft.facade.lines);
      update((d) => ({ facade: { ...d.facade, lines } }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="step step--canvas">
      <header className="step__head">
        <h1 className="t-display">Building &amp; floors</h1>
        <p>Upload a straight-on image of the building. Drag the corner handles around the building, set the number of floors, then drag the dividers onto the floor lines — or let “Snap to slab lines” find them.</p>
        <div className="step__tools">
          <UploadButton label={draft.exterior ? 'Replace building image' : 'Upload building image'} onFiles={([f]) => update({ exterior: f })} />
          {draft.exterior && (
            <>
              <label className="inline">Floors <input type="number" min="1" max="60" value={n} onChange={(e) => setCount(Number(e.target.value))} /></label>
              <label className="inline"><input type="checkbox" checked={draft.groundFloor} onChange={(e) => update({ groundFloor: e.target.checked })} /> Lowest band is the ground floor</label>
              <button type="button" className="btn btn--line" onClick={snap} disabled={busy}><Wand2 size={15} strokeWidth={1.5} /> {busy ? 'Detecting…' : 'Snap to slab lines'}</button>
            </>
          )}
        </div>
      </header>
      {ext ? (
        <div className="step__split">
          <div className="canvas">
            <FacadeEditor asset={ext} box={draft.facade.box} lines={draft.facade.lines} floors={floors} active={active} onActive={setActive} onChange={(facade) => update((d) => ({ facade: { ...d.facade, ...facade } }))} />
          </div>
          <div className="props">
            <p className="t-mono t-muted">Floors (top → bottom)</p>
            <ul className="props__list">
              {floors.map((f, i) => (
                <li key={i} className={active === i ? 'is-active' : ''}>
                  <button type="button" className="props__pick" onClick={() => setActive(i)}>{f.label}</button>
                  <input aria-label={`${f.label} name`} value={f.name || ''} onChange={(e) => setFloor(i, { name: e.target.value })} />
                  <select aria-label={`${f.label} use`} value={f.kind || 'guest'} onChange={(e) => setFloor(i, { kind: e.target.value })}>
                    <option value="guest">Rooms</option>
                    <option value="public">Public spaces</option>
                  </select>
                  <select aria-label={`${f.label} floor plan`} value={f.plate || ''} onChange={(e) => setFloor(i, { plate: e.target.value || null })}>
                    <option value="">{draft.plates.length ? '(first plan)' : 'No plans yet'}</option>
                    {draft.plates.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="dropzone">Upload a building image to start mapping floors.</div>
      )}
    </div>
  );
}

function StepPlans({ draft, update }) {
  const [plateId, setPlateId] = useState(draft.plates[0]?.id || null);
  const [sel, setSel] = useState(null);
  const plate = draft.plates.find((p) => p.id === plateId) || draft.plates[0];
  const plan = useFileAsset(plate?.file, plate ? `${plate.name} plan` : '');
  const [front, setFront] = useState(6);
  const [rear, setRear] = useState(6);

  const setRooms = (rooms, select) => {
    update((d) => ({ plates: d.plates.map((p) => (p.id === plate.id ? { ...p, rooms } : p)) }));
    if (select) setSel(select);
  };
  const room = plate?.rooms.find((r) => r.id === sel);
  const setRoom = (patch) => setRooms(plate.rooms.map((r) => (r.id === sel ? { ...r, ...patch } : r)));
  const typeName = (t) => (t === 'space' ? 'Public space' : draft.roomTypes.find((x) => x.id === t)?.name || 'Untyped');
  const levelsUsing = (pid) => syncFloors(draft).map((f, i) => ({ f, i })).filter(({ f }) => (f.plate || draft.plates[0]?.id) === pid).map(({ f }) => f.label);

  return (
    <div className="step step--canvas">
      <header className="step__head">
        <h1 className="t-display">Floor plans &amp; rooms</h1>
        <p>Upload one plan per floor type (floors can share a plan). Drag on the plan to draw a room, drag a room to move it, use its corner to resize. Give each room a type and the direction its windows face — that picks its window views automatically.</p>
        <div className="step__tools">
          <UploadButton label="Upload floor plan" multiple onFiles={(files) => {
            const added = files.map((f, i) => ({ id: uid('plt'), name: f.name.replace(/\.[^.]+$/, '') || `Plan ${draft.plates.length + i + 1}`, file: f, rooms: [] }));
            update((d) => ({ plates: [...d.plates, ...added] }));
            setPlateId(added[0].id);
          }} />
          {draft.plates.length > 1 && (
            <select aria-label="Plan" value={plate?.id} onChange={(e) => { setPlateId(e.target.value); setSel(null); }}>
              {draft.plates.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
      </header>
      {plate ? (
        <div className="step__split">
          <div className="canvas canvas--paper">
            {plan && <PlanEditor asset={plan} rooms={plate.rooms} selected={sel} onSelect={setSel} onChange={setRooms} labelOf={(r) => (r.type === 'space' ? r.label || 'Space' : typeName(r.type))} />}
          </div>
          <div className="props">
            <label>Plan name<input value={plate.name} onChange={(e) => update((d) => ({ plates: d.plates.map((p) => (p.id === plate.id ? { ...p, name: e.target.value } : p)) }))} /></label>
            <p className="t-mono t-muted">Used by: {levelsUsing(plate.id).join(', ') || '—'}</p>
            <details className="props__assist">
              <summary><Wand2 size={14} /> Auto-layout rooms</summary>
              <p>Fills the plan (inside an 8% margin) with a double-loaded corridor. Front rooms face the facade direction.</p>
              <div className="props__row">
                <label>Front <input type="number" min="0" max="30" value={front} onChange={(e) => setFront(Number(e.target.value))} /></label>
                <label>Rear <input type="number" min="0" max="30" value={rear} onChange={(e) => setRear(Number(e.target.value))} /></label>
              </div>
              <button type="button" className="btn btn--line" onClick={() => setRooms(autoLayout([0.08, 0.2, 0.92, 0.8], front, rear, draft.facadeBearing).map((r) => ({ id: uid('room'), type: draft.roomTypes[0]?.id || null, ...r })))}>Replace rooms</button>
            </details>
            {room ? (
              <div className="props__room">
                <p className="t-mono t-muted">Selected room</p>
                <label>
                  Type
                  <select value={room.type || ''} onChange={(e) => setRoom({ type: e.target.value || null })}>
                    <option value="">Choose…</option>
                    {draft.roomTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    <option value="space">Public space (lobby, restaurant…)</option>
                  </select>
                </label>
                {room.type === 'space' ? (
                  <label>Space name<input value={room.label || ''} onChange={(e) => setRoom({ label: e.target.value })} /></label>
                ) : (
                  <fieldset>
                    <legend>Windows face</legend>
                    {DIRECTIONS.map((dir) => {
                      const b = bearingOf(dir);
                      const on = (room.bearings || []).includes(b);
                      return (
                        <label key={dir} className="inline">
                          <input type="checkbox" checked={on} onChange={() => setRoom({ bearings: on ? room.bearings.filter((x) => x !== b) : [...(room.bearings || []), b] })} /> {dir}
                        </label>
                      );
                    })}
                  </fieldset>
                )}
                <button type="button" className="btn btn--line" onClick={() => { setRooms(plate.rooms.filter((r) => r.id !== sel)); setSel(null); }}><Trash2 size={14} /> Delete room</button>
              </div>
            ) : (
              <p className="props__hint">{plate.rooms.length} room{plate.rooms.length === 1 ? '' : 's'}. Select one to edit it.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="dropzone">Upload a floor plan image to draw rooms on it.</div>
      )}
    </div>
  );
}

function Thumbs({ files }) {
  return (
    <div className="thumbs">
      {files.map((f) => <Thumb key={f.id} file={f} />)}
    </div>
  );
}
function Thumb({ file }) {
  const a = useFileAsset(file);
  return a ? <img src={a.url} alt={file.name} title={file.name} /> : <span className="thumbs__ph" />;
}

function StepTypes({ draft, update }) {
  const setType = (id, patch) => update((d) => ({ roomTypes: d.roomTypes.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  return (
    <div className="step">
      <header className="step__head">
        <h1 className="t-display">Room types &amp; tours</h1>
        <p>Describe each type of room once; every room of that type uses it. Add interior photos, and optionally 360° panoramas (2:1 equirectangular) to create a walk-through home tour.</p>
        <div className="step__tools">
          <button type="button" className="btn btn--line" onClick={() => update((d) => ({ roomTypes: [...d.roomTypes, { id: uid('rt'), name: 'New room type', category: 'room', areaM2: 30, beds: '1 king', guests: 2, bathrooms: 1, summary: '', features: [], interiors: [], tour: [] }] }))}>
            <Plus size={15} /> Add room type
          </button>
        </div>
      </header>
      <div className="types">
        {draft.roomTypes.map((t) => (
          <article key={t.id} className="type">
            <div className="form">
              <label className="form__wide">Name<input value={t.name} onChange={(e) => setType(t.id, { name: e.target.value })} /></label>
              <label>Category<select value={t.category} onChange={(e) => setType(t.id, { category: e.target.value })}><option value="room">Room</option><option value="suite">Suite</option><option value="apartment">Apartment</option></select></label>
              <label>Area (m²)<input type="number" value={t.areaM2} onChange={(e) => setType(t.id, { areaM2: e.target.value })} /></label>
              <label>Beds<input value={t.beds} onChange={(e) => setType(t.id, { beds: e.target.value })} /></label>
              <label>Sleeps<input type="number" value={t.guests} onChange={(e) => setType(t.id, { guests: e.target.value })} /></label>
              <label>Bathrooms<input type="number" step="0.5" value={t.bathrooms} onChange={(e) => setType(t.id, { bathrooms: e.target.value })} /></label>
              <label className="form__wide">Summary<textarea rows={2} value={t.summary} onChange={(e) => setType(t.id, { summary: e.target.value })} /></label>
              <label className="form__wide">Features (one per line)<textarea rows={2} value={(t.features || []).join('\n')} onChange={(e) => setType(t.id, { features: e.target.value.split('\n').filter(Boolean) })} /></label>
            </div>
            <div className="type__media">
              <p className="t-mono t-muted">Interior photos</p>
              <Thumbs files={t.interiors} />
              <UploadButton label="Add photos" multiple onFiles={(files) => setType(t.id, { interiors: [...t.interiors, ...files] })} />
              <p className="t-mono t-muted">360° tour spots</p>
              <ul className="type__spots">
                {t.tour.map((s, i) => (
                  <li key={s.file.id}>
                    <Thumb file={s.file} />
                    <input aria-label="Spot name" value={s.label} onChange={(e) => setType(t.id, { tour: t.tour.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                    {Math.abs(s.file.w / s.file.h - 2) > 0.02 && <span className="warn"><AlertTriangle size={13} /> not 2:1</span>}
                    <button type="button" aria-label="Remove spot" onClick={() => setType(t.id, { tour: t.tour.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
              <UploadButton label="Add 360° panoramas" multiple onFiles={(files) => setType(t.id, { tour: [...t.tour, ...files.map((f) => ({ file: f, label: f.name.replace(/\.[^.]+$/, '') }))] })} />
              {draft.roomTypes.length > 1 && <button type="button" className="type__del" onClick={() => update((d) => ({ roomTypes: d.roomTypes.filter((x) => x.id !== t.id) }))}><Trash2 size={14} /> Delete type</button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function StepViews({ draft, update }) {
  const setView = (id, patch) => update((d) => ({ views: d.views.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
  const used = new Set(draft.plates.flatMap((p) => p.rooms.flatMap((r) => r.bearings || [])));
  return (
    <div className="step">
      <header className="step__head">
        <h1 className="t-display">Window views</h1>
        <p>Upload what can be seen from the windows and say which direction each image looks. Rooms show the views matching the directions their windows face; add a night version for the day/night toggle.</p>
        <div className="step__tools">
          <UploadButton label="Upload view images" multiple onFiles={(files) => update((d) => ({ views: [...d.views, ...files.map((f) => ({ id: uid('view'), file: f, direction: compassName(d.facadeBearing), time: 'day', label: '' }))] }))} />
        </div>
        <p className="t-mono t-muted">Directions your rooms face: {[...used].map(compassName).join(', ') || 'none yet'}</p>
      </header>
      <ul className="views">
        {draft.views.map((v) => (
          <li key={v.id}>
            <Thumb file={v.file} />
            <select aria-label="Direction" value={v.direction} onChange={(e) => setView(v.id, { direction: e.target.value })}>{DIRECTIONS.map((d) => <option key={d}>{d}</option>)}</select>
            <select aria-label="Time" value={v.time} onChange={(e) => setView(v.id, { time: e.target.value })}><option value="day">Day</option><option value="night">Night</option></select>
            <input aria-label="Caption" placeholder="Caption, e.g. Gardens & forecourt" value={v.label} onChange={(e) => setView(v.id, { label: e.target.value })} />
            <button type="button" aria-label="Remove view" onClick={() => update((d) => ({ views: d.views.filter((x) => x.id !== v.id) }))}><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StepPublish({ draft, report, onPreview }) {
  const { doc, errors, warnings } = report;
  const exportJson = async () => {
    const out = structuredClone(doc);
    for (const a of Object.values(out.assets)) a.src = a.src.replace(/^idb:/, `uploads/${draft.id}/`);
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${draft.id}-project.json`;
    a.click();
  };
  const stats = [
    ['Floors', doc.building.floors.length],
    ['Rooms', Object.keys(doc.units).length],
    ['Room types', Object.keys(doc.roomTypes).length],
    ['Window view sets', Object.keys(doc.viewSets).length],
    ['Home tours', Object.values(doc.roomTypes).filter((t) => t.tour).length],
  ];
  return (
    <div className="step">
      <header className="step__head">
        <h1 className="t-display">Review &amp; preview</h1>
        <p>The project is compiled into the same data format as the sample property and checked by the same validator. When there are no errors, preview it as a visitor would see it.</p>
      </header>
      <dl className="stats">{stats.map(([k, v]) => <div key={k}><dt className="t-mono">{k}</dt><dd className="t-display">{v}</dd></div>)}</dl>
      {errors.length ? (
        <div className="issues issues--err" role="alert"><p className="t-mono">{errors.length} to fix</p><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>
      ) : (
        <p className="issues issues--ok"><Check size={16} /> Ready to preview.</p>
      )}
      {warnings.length > 0 && <details className="issues"><summary className="t-mono">{warnings.length} suggestion(s)</summary><ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul></details>}
      <div className="step__tools">
        <button type="button" className="btn btn--ink" disabled={errors.length > 0} onClick={onPreview}><Eye size={16} /> Preview experience</button>
        <button type="button" className="btn btn--line" onClick={exportJson}><Download size={16} /> Export project.json</button>
      </div>
      <p className="props__hint">Export writes image paths as <code>uploads/{draft.id}/…</code>, ready to publish alongside the images (a server upload step replaces this later).</p>
    </div>
  );
}

