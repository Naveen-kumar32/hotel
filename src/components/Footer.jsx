import { ArrowUp } from 'lucide-react';
import { navLinks, contact } from '../data/navigation';
import Logo from './Logo';
import './Footer.css';

const social = [
  { label: 'Instagram', href: '#' },
  { label: 'LinkedIn', href: '#' },
  { label: 'YouTube', href: '#' },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo />
            <p>Private waterfront residences. An elevated way of living.</p>
          </div>

          <nav className="footer__col" aria-label="Footer">
            <p className="label footer__heading">Explore</p>
            <ul>
              {navLinks.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="footer__col">
            <p className="label footer__heading">Contact</p>
            <ul>
              <li>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </li>
              <li>
                <a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>
              </li>
              <li>Sales Gallery — by appointment</li>
            </ul>
          </div>

          <div className="footer__col">
            <p className="label footer__heading">Follow</p>
            <ul>
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} aria-label={`${s.label} (placeholder link)`}>
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="footer__wordmark" aria-hidden="true">
          Aurelis
        </p>

        <div className="footer__bottom">
          <p>
            © {year} Aurelis Residences. A fictional development created as a portfolio project. Images and specifications are
            illustrative.
          </p>
          <a href="#top" className="footer__top-link label">
            Back to top <ArrowUp size={14} strokeWidth={1.25} />
          </a>
        </div>
      </div>
    </footer>
  );
}
