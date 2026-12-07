import { useEffect, useRef, useState, useCallback } from 'react';
import { gsap, ScrollTrigger, useGSAP, MEDIA, EASE } from '../animations/animations';
import { navLinks, contact } from '../data/navigation';
import Logo from './Logo';
import Button from './Button';
import './Navbar.css';

const DESKTOP_NAV = '(min-width: 1100px)';

export default function Navbar({ ready }) {
  const navRef = useRef(null);
  const menuRef = useRef(null);
  const menuTl = useRef(null);
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  const close = useCallback(() => setOpen(false), []);

  /* Entrance + hide-on-scroll ------------------------------------------- */
  useGSAP(
    () => {
      const nav = navRef.current;
      const mm = gsap.matchMedia();

      mm.add(MEDIA.motion, () => {
        gsap.set('[data-nav-item]', { autoAlpha: 0, y: -14 });
      });

      // Toggling classes (not React state) keeps scrolling free of rerenders
      const st = ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate(self) {
          const y = self.scroll();
          nav.classList.toggle('is-scrolled', y > 40);
          const hide = self.direction === 1 && y > window.innerHeight * 0.5 && !openRef.current;
          nav.classList.toggle('is-hidden', hide);
        },
      });

      return () => {
        st.kill();
        mm.revert();
      };
    },
    { scope: navRef }
  );

  useGSAP(
    () => {
      if (!ready) return;
      gsap.to('[data-nav-item]', {
        autoAlpha: 1,
        y: 0,
        duration: 1.2,
        stagger: 0.07,
        ease: EASE.reveal,
        delay: 0.5,
        clearProps: 'transform',
      });
    },
    { scope: navRef, dependencies: [ready] }
  );

  /* Mobile menu timeline ------------------------------------------------ */
  useGSAP(
    () => {
      const reduce = window.matchMedia(MEDIA.reduce).matches;
      const tl = gsap.timeline({ paused: true, defaults: { ease: EASE.inOut } });

      tl.set(menuRef.current, { visibility: 'visible' })
        .fromTo(
          menuRef.current,
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: reduce ? 0.01 : 0.9 }
        )
        .fromTo(
          '[data-menu-link]',
          { yPercent: 110 },
          { yPercent: 0, duration: reduce ? 0.01 : 0.9, stagger: 0.06, ease: EASE.reveal },
          '-=0.45'
        )
        .fromTo(
          '[data-menu-fade]',
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: reduce ? 0.01 : 0.6 },
          '-=0.6'
        );

      menuTl.current = tl;
    },
    { scope: menuRef }
  );

  useEffect(() => {
    const tl = menuTl.current;
    if (!tl) return;
    document.documentElement.classList.toggle('is-locked', open);

    if (open) {
      navRef.current.classList.remove('is-hidden');
      tl.timeScale(1).play();
      menuRef.current.querySelector('a')?.focus({ preventScroll: true });
    } else {
      tl.timeScale(1.6).reverse();
    }

    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Close the overlay if the viewport grows into the desktop layout
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_NAV);
    const onChange = (e) => e.matches && setOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <header className={`nav ${open ? 'is-open' : ''}`} ref={navRef}>
        <div className="nav__inner container">
          <a href="#top" className="nav__logo" data-nav-item aria-label="Aurelis Residences — home" onClick={close}>
            <Logo />
          </a>

          <nav className="nav__links" aria-label="Primary">
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} className="nav__link label" data-nav-item>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="nav__actions">
            <Button href="#contact" variant="outline" icon={null} className="nav__cta" data-nav-item>
              Private Viewing
            </Button>
            <button
              type="button"
              className="nav__toggle label"
              data-nav-item
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="nav__toggle-text">{open ? 'Close' : 'Menu'}</span>
              <span className="nav__toggle-icon" aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div id="site-menu" className="menu" ref={menuRef} inert={!open} aria-label="Site menu">
        <div className="menu__inner container">
          <ol className="menu__list">
            {navLinks.map((link, i) => (
              <li key={link.href} className="line-mask">
                <a href={link.href} className="menu__link" data-menu-link onClick={close}>
                  <span className="menu__index label">{String(i + 1).padStart(2, '0')}</span>
                  <span className="menu__text">{link.label}</span>
                </a>
              </li>
            ))}
          </ol>

          <div className="menu__footer" data-menu-fade>
            <Button href="#contact" variant="solid" onClick={close}>
              Request a Private Viewing
            </Button>
            <div className="menu__contact">
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
              <a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
