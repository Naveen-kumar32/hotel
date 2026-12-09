import { useEffect, useRef, useState } from 'react';
import { X, Check } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { findFloor, findUnit } from '../../lib/project';
import { setQuery } from '../../lib/router';
import './EnquiryDialog.css';

// Local calendar date (not UTC), so "today" is correct in every time zone
const today = () => new Date().toLocaleDateString('en-CA');

function validate(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (v.phone.trim() && !/^\+?[\d\s()-]{7,20}$/.test(v.phone.trim())) e.phone = 'Enter a valid phone number, or leave it blank.';
  if (!v.arrival) e.arrival = 'Choose an arrival date.';
  else if (v.arrival < today()) e.arrival = 'Arrival can’t be in the past.';
  if (!(Number(v.nights) >= 1 && Number(v.nights) <= 60)) e.nights = 'Between 1 and 60 nights.';
  if (!v.roomType) e.roomType = 'Choose a room type.';
  if (v.message.length > 1000) e.message = 'Please keep it under 1000 characters.';
  return e;
}

/** Demo enquiry form — validated in the browser, nothing is sent. */
export default function EnquiryDialog({ route }) {
  const p = useProject();
  const ref = useRef(null);
  const timer = useRef(null);
  const downOnBackdrop = useRef(false);
  const open = route.query.enquire === '1';
  const floor = route.params.floor && findFloor(p, route.params.floor);
  const unit = floor && route.params.unit && findUnit(p, floor, route.params.unit);

  const blank = () => ({ name: '', email: '', phone: '', arrival: '', nights: '2', guests: '2', roomType: unit?.type || '', message: unit ? `Interested in room ${unit.code}.` : '' });
  const [v, setV] = useState(blank);
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    clearTimeout(timer.current);
    if (open && !d.open) {
      setV(blank());
      setTouched({});
      setStatus('idle');
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(timer.current), []);

  // Keep focus inside the dialog when the form is replaced by the confirmation
  useEffect(() => {
    if (status === 'sent') ref.current?.querySelector('.enq__done .btn')?.focus();
  }, [status]);

  const close = () => setQuery({ enquire: undefined });
  const errors = validate(v);
  const show = (k) => touched[k] && errors[k];
  const field = (k) => ({
    id: `enq-${k}`,
    name: k,
    value: v[k],
    onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
    'aria-invalid': show(k) ? 'true' : 'false',
    'aria-describedby': show(k) ? `enq-${k}-err` : undefined,
  });

  // Error text sits outside the <label> so it is not part of the field's name
  const Field = ({ k, label, optional, children }) => (
    <div className="enq__field">
      <label htmlFor={`enq-${k}`}>
        {label}
        {optional && <em>optional</em>}
      </label>
      {children}
      <span className="enq__err" id={`enq-${k}-err`}>{show(k) || ''}</span>
    </div>
  );

  const submit = (e) => {
    e.preventDefault();
    setTouched(Object.fromEntries(Object.keys(v).map((k) => [k, true])));
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById(`enq-${first}`)?.focus();
      return;
    }
    setStatus('sending');
    timer.current = setTimeout(() => setStatus('sent'), 900); // demo only
  };

  return (
    <dialog
      ref={ref}
      className="enq"
      aria-labelledby="enq-title"
      onClose={() => open && close()}
      onPointerDown={(e) => (downOnBackdrop.current = e.target === ref.current)}
      onClick={(e) => e.target === ref.current && downOnBackdrop.current && close()}
    >
      <div className="enq__inner">
        <button type="button" className="enq__close" onClick={close} aria-label="Close">
          <X size={18} strokeWidth={1.5} />
        </button>
        <p className="t-mono t-muted">{p.meta.fullName}</p>
        <h2 className="enq__title t-display" id="enq-title">
          {status === 'sent' ? 'Thank you' : 'Plan your stay'}
        </h2>

        {status === 'sent' ? (
          <div className="enq__done" role="status">
            <span className="enq__tick"><Check size={20} strokeWidth={1.5} /></span>
            <p>
              Thank you, {v.name.trim().split(' ')[0]}. We would normally reply to <strong>{v.email}</strong> about a {p.roomTypes[v.roomType]?.name || 'stay'} from {v.arrival} for {v.nights} night{v.nights > 1 ? 's' : ''}.
            </p>
            <p className="enq__demo">Demo form: nothing was sent and nothing was stored.</p>
            <button type="button" className="btn btn--line" onClick={close}>Close</button>
          </div>
        ) : (
          <form className="enq__form" onSubmit={submit} noValidate>
            <p className="enq__demo">Demo enquiry form — validated in your browser, not sent anywhere.</p>
            <div className="enq__row">
              {Field({ k: 'name', label: 'Full name', children: <input {...field('name')} autoComplete="name" /> })}
              {Field({ k: 'email', label: 'Email', children: <input {...field('email')} type="email" autoComplete="email" /> })}
            </div>
            <div className="enq__row">
              {Field({ k: 'phone', label: 'Phone', optional: true, children: <input {...field('phone')} type="tel" autoComplete="tel" /> })}
              {Field({
                k: 'roomType',
                label: 'Room type',
                children: (
                  <select {...field('roomType')}>
                    <option value="">Select…</option>
                    {Object.entries(p.roomTypes).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
                  </select>
                ),
              })}
            </div>
            <div className="enq__row enq__row--3">
              {Field({ k: 'arrival', label: 'Arrival', children: <input {...field('arrival')} type="date" min={today()} /> })}
              {Field({ k: 'nights', label: 'Nights', children: <input {...field('nights')} type="number" min="1" max="60" inputMode="numeric" /> })}
              {Field({ k: 'guests', label: 'Guests', children: <select {...field('guests')}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select> })}
            </div>
            {Field({ k: 'message', label: 'Message', optional: true, children: <textarea {...field('message')} rows={3} /> })}
            <button type="submit" className="btn btn--ink" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
          </form>
        )}
      </div>
    </dialog>
  );
}
