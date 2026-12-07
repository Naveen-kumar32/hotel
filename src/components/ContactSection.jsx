import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { gsap, useScrollReveals, prefersReducedMotion } from '../animations/animations';
import { assets } from '../config/assets';
import { contact } from '../data/navigation';
import { residenceOptions } from '../data/residences';
import Media from './ui/Media';
import Button from './Button';
import './ContactSection.css';

const EMPTY = { name: '', email: '', phone: '', residence: '', message: '' };

// Floor-plan unit types → residence collection names
const TYPE_TO_OPTION = {
  '1 Bedroom': 'One Bedroom',
  '2 Bedroom': 'Two Bedroom',
  '3 Bedroom': 'Three Bedroom',
  Penthouse: 'Penthouse',
};

function validate(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (v.phone.trim() && !/^\+?[\d\s()-]{7,20}$/.test(v.phone.trim())) e.phone = 'Please enter a valid phone number, or leave it blank.';
  if (!v.residence) e.residence = 'Please choose a residence type.';
  if (v.message.length > 1000) e.message = 'Please keep your message under 1000 characters.';
  return e;
}

function Field({ id, label, error, optional, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id} className="label field__label">
        {label}
        {optional && <span className="field__optional">Optional</span>}
      </label>
      {children}
      <p className="field__error" id={`${id}-error`} role={error ? 'alert' : undefined}>
        {error}
      </p>
    </div>
  );
}

export default function ContactSection() {
  const root = useRef(null);
  const formRef = useRef(null);
  const nameRef = useRef(null);
  const successRef = useRef(null);
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent
  useScrollReveals(root);

  const errors = validate(values);
  const show = (k) => touched[k] && errors[k];

  // Pre-fill from "Enquire" buttons elsewhere on the page
  useEffect(() => {
    const onEnquire = (e) => {
      const { type, note } = e.detail || {};
      const option = TYPE_TO_OPTION[type] || (residenceOptions.includes(type) ? type : '');
      setStatus('idle');
      setValues((v) => ({
        ...v,
        residence: option || v.residence,
        message: note && !v.message ? `I would like to know more about ${note}.` : v.message,
      }));
      setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 900);
    };
    window.addEventListener('aurelis:enquire', onEnquire);
    return () => window.removeEventListener('aurelis:enquire', onEnquire);
  }, []);

  const update = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  const submit = (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, phone: true, residence: true, message: true });
    if (Object.keys(errors).length) {
      formRef.current.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setStatus('sending');
    // Demo only — simulate a network request; nothing leaves the browser
    setTimeout(() => setStatus('sent'), 1100);
  };

  useEffect(() => {
    if (status !== 'sent') return;
    successRef.current?.focus();
    if (!prefersReducedMotion()) {
      gsap.fromTo(successRef.current.children, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.08, ease: 'power3.out' });
    }
  }, [status]);

  const reset = () => {
    setValues(EMPTY);
    setTouched({});
    setStatus('idle');
  };

  const inputProps = (k) => ({
    id: `enquiry-${k}`,
    name: k,
    value: values[k],
    onChange: update(k),
    onBlur: blur(k),
    'aria-invalid': show(k) ? 'true' : 'false',
    'aria-describedby': `enquiry-${k}-error`,
  });

  const viewing = () => {
    setValues((v) => ({ ...v, message: v.message || 'I would like to arrange a private viewing.' }));
    setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 900);
  };

  return (
    <section className="contact" id="contact" ref={root} aria-labelledby="contact-title">
      {/* Closing statement */}
      <div className="contact__hero">
        <div className="contact__hero-media frame">
          <div className="frame__inner" data-parallax="0.2">
            <Media image={assets.contact.background} sizes="100vw" />
          </div>
          <div className="contact__hero-shade" aria-hidden="true" />
        </div>
        <div className="container contact__hero-content">
          <p className="label contact__eyebrow" data-reveal="up">
            10 — Private Viewings
          </p>
          <h2 className="display contact__title" id="contact-title" data-reveal="lines">
            <span className="line-mask">
              <span>Your next chapter</span>
            </span>
            <span className="line-mask">
              <span>
                begins <em>here.</em>
              </span>
            </span>
          </h2>
          <div className="contact__actions" data-reveal="up">
            <Button href="#enquiry" variant="solid" onClick={viewing}>
              Request a Private Viewing
            </Button>
            <Button href={`mailto:${contact.email}`} variant="text">
              Contact the Residences
            </Button>
          </div>
        </div>
      </div>

      {/* Enquiry */}
      <div className="contact__body section" id="enquiry">
        <div className="container contact__grid">
          <div className="contact__info">
            <p className="label contact__info-label" data-reveal="up">
              Enquiries
            </p>
            <h3 className="contact__info-title" data-reveal="lines">
              <span className="line-mask">
                <span>Speak with our</span>
              </span>
              <span className="line-mask">
                <span>residence advisors.</span>
              </span>
            </h3>
            <p data-reveal="up">
              Tell us a little about what you are looking for and an advisor will arrange a private presentation at the sales
              gallery or online.
            </p>
            <dl className="contact__details" data-reveal-stagger>
              <div data-reveal="up">
                <dt className="label">Email</dt>
                <dd>
                  <a href={`mailto:${contact.email}`}>{contact.email}</a>
                </dd>
              </div>
              <div data-reveal="up">
                <dt className="label">Telephone</dt>
                <dd>
                  <a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>
                </dd>
              </div>
              <div data-reveal="up">
                <dt className="label">Sales Gallery</dt>
                <dd>Open daily, by appointment</dd>
              </div>
            </dl>
          </div>

          <div className="contact__form-wrap" data-reveal="up">
            {status === 'sent' ? (
              <div className="contact__success" ref={successRef} tabIndex={-1} role="status">
                <span className="contact__success-icon">
                  <Check size={22} strokeWidth={1.25} />
                </span>
                <h3>Thank you, {values.name.trim().split(' ')[0]}.</h3>
                <p>
                  Your enquiry about the <strong>{values.residence}</strong> residences has been received. An advisor would
                  normally reply to <strong>{values.email}</strong> within one working day.
                </p>
                <p className="contact__demo">This is a demo form: nothing was sent and no data was stored.</p>
                <Button variant="outline" onClick={reset} icon={null}>
                  Send another enquiry
                </Button>
              </div>
            ) : (
              <form className="contact__form" ref={formRef} onSubmit={submit} noValidate>
                <p className="contact__demo contact__demo--top">
                  Demo enquiry form — submissions are validated in the browser and not sent anywhere.
                </p>
                <div className="contact__row">
                  <Field id="enquiry-name" label="Full name" error={show('name')}>
                    <input {...inputProps('name')} ref={nameRef} type="text" autoComplete="name" required />
                  </Field>
                  <Field id="enquiry-email" label="Email" error={show('email')}>
                    <input {...inputProps('email')} type="email" autoComplete="email" required />
                  </Field>
                </div>
                <div className="contact__row">
                  <Field id="enquiry-phone" label="Phone" error={show('phone')} optional>
                    <input {...inputProps('phone')} type="tel" autoComplete="tel" />
                  </Field>
                  <Field id="enquiry-residence" label="Residence type" error={show('residence')}>
                    <select {...inputProps('residence')} required>
                      <option value="" disabled>
                        Select a residence
                      </option>
                      {residenceOptions.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                      <option value="Not sure yet">Not sure yet</option>
                    </select>
                  </Field>
                </div>
                <Field id="enquiry-message" label="Message" error={show('message')} optional>
                  <textarea {...inputProps('message')} rows={4} maxLength={1200} />
                </Field>
                <div className="contact__submit">
                  <Button type="submit" variant="solid" disabled={status === 'sending'}>
                    {status === 'sending' ? 'Sending…' : 'Send Enquiry'}
                  </Button>
                  <p className="contact__privacy">By sending, you agree to be contacted about Aurelis Residences.</p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
