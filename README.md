# Elysian Hotel & Resort — interactive building

The building is the navigation. Choose a floor on the facade, a room on the
floor plan, then look out of that room's actual window.

Building → Floor → Room (interior · plan · position on the facade) → 360° home tour · Window view (day / night)

Plus a **project builder** (`#/admin`, demo passcode `elysian-admin`) that turns uploaded images into the same experience.

React 19 + Vite + GSAP, plain JavaScript, no other runtime dependencies.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the production build
npm run validate   # check project.json + that every image exists at its declared size
```

Deep links work: `#/floor/3`, `#/floor/3/room/302?tab=plan`, `#/floor/3/room/302/view?t=night`,
`#/floor/3/room/302/tour?spot=balcony`.
Append `?enquire=1` to any route to open the enquiry form.

## How a property is defined

Everything property-specific lives in **`public/data/projects/elysian/project.json`**,
not in components. A new property is a new JSON file + images — no code changes.

| Collection  | What it holds |
|-------------|---------------|
| `project`   | name, intro, contact, disclaimer |
| `assets`    | every image: `src`, size `w/h`, `alt`, `status` (placeholder/final), responsive `variants`, interior `window` rect |
| `building`  | facade image, its safe area, and `floors[]` with a **hotspot** (polygons) per floor |
| `plates`    | floor-plan drawings and their room **slots** (polygon, room type, window **bearings**) |
| `roomTypes` | name, area, beds, guests, features, interior images |
| `units`     | each room: floor, slot, code, optional facade bay polygon, view override |
| `viewSets`  | window views by compass bearing range, with `day` / `night` variants |
| `amenities` | public spaces on the ground floor |

**Coordinates** are fractions (0–1) of the natural size of the image they were
traced on, so hotspots stay aligned at any screen size. If an image is replaced
with one of a different aspect ratio, its hotspots are hidden until recalibrated.

**Window views** are chosen automatically from each room's window bearings
(`views: "auto"`), or set explicitly per room (`views: ["vs_south"]`).

## 360° home tours

Each room type can have a `tour`: spots (an equirectangular 2:1 panorama each) joined by
links placed at a compass yaw. The viewer (`src/components/tour/PanoViewer.jsx`) is plain
WebGL — no 3D library — with drag/inertia, pinch/scroll zoom, arrow keys, a crossfading
"walk" between spots, and a flat fallback when WebGL is unavailable.

## Project builder (admin)

`#/admin` → sign in → **New project**, then six steps:

1. **Project** — name, intro, contact, which way the facade faces.
2. **Building & floors** — upload the building image, drag the building box, set the floor
   count; **Snap to slab lines** detects the floor slabs in the image.
3. **Floor plans & rooms** — upload plans, draw rooms (or **Auto-layout**), set each room's
   type and window directions.
4. **Room types & tours** — specs, interior photos, 360° panoramas.
5. **Window views** — upload views and tag their direction and day/night.
6. **Review & preview** — the draft is compiled to the project schema, validated, and
   previewed as the live experience; export `project.json`.

Drafts and uploads are stored in the browser (IndexedDB) — the login is a demo gate, not
security. A backend would replace `src/lib/localStore.js` and the passcode check.

## Tools

- **Hotspot calibrator** (dev only): open `http://localhost:5173/?calibrate=1#/`.
  Drag the vertices of each floor polygon on the real facade, nudge with arrow
  keys, then "Copy JSON patch". This is the seed of the admin hotspot editor.
- `npm run validate` — the same validator the app uses, plus file/size checks.
- `npm run placeholders` — redraws the floor-plan SVGs (from `scripts/elysian-geometry.mjs`).
- `npm run seed` — one-time bootstrap of project.json from the measured geometry
  (refuses to overwrite; the JSON is the source of truth after that).
- `node scripts/hf-generate.mjs <batch.json>` — runs an approved Higgsfield batch,
  downloads results and switches the assets in project.json. **Spends credits.**

## Structure

```
public/data/projects/elysian/project.json   property data
public/images/{architecture,floors,interiors,views,amenities,...}
src/config/app.js           data URL, image base, motion timings
src/lib/                    router, project loader + selectors, validator, geometry, preload
src/motion/                 scene transitions + zoom origins
src/components/shell/       TopBar, SceneStack (transitions), boot/error states
src/components/stage/       ImageStage (image + aligned overlay), HotspotLayer
src/components/scenes/      Building, Floor, Unit (room), View
src/components/{ui,enquiry} Locator, Compass, Wordmark, EnquiryDialog
src/dev/Calibrator.jsx      hotspot editor (dev only)
assets-src/                 Higgsfield batch files + generation log (prompts, job ids)
```
# hotel
