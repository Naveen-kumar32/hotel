# Aurelis Residences — Image Asset Brief

All images are registered in `src/config/assets.js`. To replace a placeholder:
drop the file into the matching `public/images/<group>/` folder, then update
its `src` in `assets.js`. No component changes are needed.

**Common art direction for every image:** dusk or blue hour, deep shadows, warm
3000K interior light, cool blue exterior ambience, minimal props, no people (or
at most distant silhouettes), no visible text or logos, and a photographic, not
"CGI-glossy", finish. Keep the **same tower design** in every exterior shot.

**Export:** JPG or WebP, quality ~80. Supply desktop and mobile crops where listed.

| # | File | Size (desktop / mobile) | Content |
|---|------|------------------------|---------|
| **Hero** |||
| 1 | `hero/hero-waterfront-building.jpg` | 2880×1620 / 1080×1920 | Slender residential tower on the waterfront at blue hour, shot from across the water. Tower right of centre, calm reflections, dark open sky on the left for the headline. |
| **Architecture** |||
| 2 | `architecture/tower-exterior-blue-hour.jpg` | 2400×3000 (portrait) | Low-angle view up the facade: terraces, glass, the crown lit. |
| 3 | `architecture/facade-detail.jpg` | 1600×2000 | Close-up of the balcony edges and glass with warm interiors behind. |
| **Building explorer** (must be pixel-aligned) |||
| 4 | `architecture/building-elevation.jpg` | 2000×3200 | Straight-on elevation of the whole tower on a near-black background. A neutral, orthographic-feeling view so the SVG floor overlay can line up with the floor slabs. |
| **Cutaway** |||
| 5 | `architecture/building-cutaway.jpg` | 2400×1600 | Section cutaway of the tower showing furnished floors, warm light, on a dark background. |
| 6 | `floors/floor-plan-level-08.jpg` … `level-42.jpg` | 1600×1200 | One plan per floor group: top-down 3D floor plan, furnished, dark background. Start with 4: podium, mid-level, upper, penthouse. |
| **Exterior → interior transition** (one camera path; same light in every frame) |||
| 7 | `interiors/transition-01-approach.jpg` | 2400×1350 | The tower from mid distance, one floor's windows glowing. |
| 8 | `interiors/transition-02-facade.jpg` | 2400×1350 | Close on that floor's glazing, the interior softly visible. |
| 9 | `interiors/transition-03-threshold.jpg` | 2400×1350 | Standing at the window inside, looking in: the reverse view. |
| **Interior** |||
| 10 | `interiors/interior-living-room.jpg` | 2880×1620 / 1080×1920 | Open living space, panoramic glazing, water view, natural stone, oak, linen, warm lamps. |
| 11 | `interiors/interior-bedroom.jpg` | 2000×1333 | Principal bedroom with a view. |
| 12 | `interiors/interior-kitchen.jpg` | 2000×1333 | Kitchen and dining area. |
| **Residences** (4:5 portrait) |||
| 13 | `interiors/residence-1-bed.jpg` | 1600×2000 | Compact, intimate living area. |
| 14 | `interiors/residence-2-bed.jpg` | 1600×2000 | |
| 15 | `interiors/residence-3-bed.jpg` | 1600×2000 | |
| 16 | `interiors/residence-penthouse.jpg` | 1600×2000 | Double height, terrace, the most dramatic view. |
| **Amenities** |||
| 17 | `amenities/infinity-pool.jpg` | 2400×1350 | Pool edge meeting the water at dusk. |
| 18 | `amenities/private-gym.jpg` | 1600×2000 | |
| 19 | `amenities/residents-lounge.jpg` | 2000×1333 | |
| 20 | `amenities/landscaped-gardens.jpg` | 1600×2000 | |
| 21 | `amenities/private-dining.jpg` | 2000×1333 | |
| 22 | `amenities/wellness-spa.jpg` | 1600×2000 | |
| **Location** |||
| 23 | `location/waterfront-aerial.jpg` | 2400×1350 | Aerial view of the coastline at dusk. Generic: no real, recognisable city. |

## Current status: what is used today

Every image is set in `src/config/assets.js`. To use a final asset, save the file
and change that entry's `src` (and `width`/`height`).

| Key in `assets.js` | Used in | Currently showing | Replace with |
|---|---|---|---|
| `hero` | Hero | `hero/hero-clifftop-residences.jpg` (your image, 1584 px wide) | a larger export of the same image |
| `architecture.tower` | Architecture, interior transition | `architecture/tower-waterfront-blue-hour.jpg` (your image) | #2 |
| `architecture.facade` | Architecture detail | zoomed crop of the tower image | #3 |
| `interiors.living` | Interior transition | `.placeholder.svg` | #10 |
| `interiors.bedroom` / `kitchen` | Interior details | `.placeholder.svg` | #11, #12 |
| `residences.*` | Residence collection + dialog | `.placeholder.svg` | #13–16 |
| `amenities.pool` | Amenities feature | clifftop image, framed on the pool | #17 |
| `amenities.*` (others) | Amenities list | `.placeholder.svg` | #18–22 |
| `contact.background` | Closing section | clifftop image | any dusk exterior |

The building elevation, floor plans, section diagram and map are drawn in
SVG from `src/data/*.js`, so they need no image files. Images #4–6 are only
needed if you later want rendered versions of those drawings.

Regenerate the SVG placeholders with `npm run placeholders`.

## Notes on the transition (Section 5)

Section 5 is built from layered stills (scroll-driven scale, masking and
crossfade), not video. Frames 7–9 must:

- share one camera axis (each shot is a step closer along the same line),
- use the same time of day and colour grade, and
- keep the target window in the same place in the frame.

If you can generate a short video along that path instead, export it as a
**JPG image sequence** (~60–90 frames, 1600w, `transition-####.jpg`), and the
section can scrub through it on a canvas.
