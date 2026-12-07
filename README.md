# Aurelis Residences

An immersive, scroll-driven website for a fictional luxury waterfront development.
Built with React, Vite, GSAP and ScrollTrigger (JavaScript, no TypeScript).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the production build
```

## Structure

```
src/
  animations/animations.js   GSAP setup, shared media queries, useScrollReveals()
  config/assets.js           every image path (swap placeholders here)
  data/                      building, floor plans, residences, amenities, location
  components/                one component (+ CSS) per section
  components/ui/             Media, SectionHeading
  styles/global.css          design tokens and base styles
scripts/generate-placeholders.mjs   art-directed SVG placeholder images
```

## Scroll animation markup

Add these attributes to elements inside a section that calls `useScrollReveals(ref)`:
`data-reveal="up" | "lines" | "image" | "rule"`, `data-reveal-stagger`, `data-parallax="0.15"`.
All motion is turned off when the visitor prefers reduced motion.

See `ASSETS.md` for the image brief.
