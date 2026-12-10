# Elysian — image assets

All images are registered in `public/data/projects/elysian/project.json → assets`.
`npm run validate` checks every file exists at its declared size.

| Asset | File | Source |
|---|---|---|
| Exterior (navigation image) | `architecture/hotel-exterior.png` (master) → `.jpg` + `-1600.jpg` | Higgsfield GPT Image 2.6, job `232206f3…` (supplied by you) |
| Floor plans ×3 | `floors/elysian-plate-{guest,sky,ground}.svg` | Drawn by `npm run placeholders` from the measured geometry |
| Room photos ×4 | `interiors/elysian-<type>-3d.jpg` + `-1600.jpg` | **Rendered from the 3D room** (Blender, see below) |
| Window views ×8 | `views/elysian-view-{south,north,east,west}-{day,night}.jpg` | Nano Banana Pro; night = edit of the matching day image |
| 360° tour panoramas ×15 | `tours/elysian-<type>-<spot>-3d-360.jpg` (4096×2048) + `-2048.jpg` | **Rendered from the 3D room** at each viewpoint (Blender, see below) |
| Amenities ×7 | `amenities/elysian-*.jpg` | Nano Banana Pro, exterior as reference |

Every prompt, model, job id and output path is recorded in
`assets-src/generation-log.json`; the batch files are in `assets-src/`.

Earlier AI images (`interiors/elysian-*.jpg`, `tours/elysian-*-360.jpg`) are kept on disk but no
longer used: AI rooms could not match the floor plans.

## Rooms: one layout → plan, 3D room, 360° tour

`scripts/room-layouts.mjs` is the single source of truth for every room type's interior: walls,
doors, openings, glazing, bathroom fittings, furniture and the tour viewpoints, in metres. From it:

1. `npm run placeholders -- --force --floors-only` draws the floor plans,
2. `node scripts/export-room-layouts.mjs` hands the same numbers to Blender,
3. `python3 scripts/blender/make_backdrop.py` stitches the four window-view photos into the 360° landscape
   seen through every window,
4. `assets-src/rooms/render-all.sh` (Blender 4.2+, ≈45 min on an M4) builds each room in 3D and renders a
   panorama at every viewpoint plus a room photo (`scripts/blender/render_rooms.py`),
5. `node scripts/apply-room-renders.mjs` converts the renders into `public/images/` and rewrites the tours:
   viewpoints at their plan positions, every doorway marker computed from the door it walks through.

So a door on the plan is the door in the panorama, and moving a wall means re-running the steps, not
re-prompting an image model. Materials and decor models are CC0 from Poly Haven.

## Replacing or adding an image

1. Save the file under `public/images/<folder>/` with a new name.
2. Point the asset's `src`, `w`, `h` at it (and `variants` if you add a 1600 px copy).
3. For an interior, update `window: [x0, y0, x1, y1]` — the glazing as fractions of
   the image — so the "look out of the window" zoom starts from the right place.
4. Replacing the **exterior** with a different framing hides the floor hotspots
   until they are recalibrated with `?calibrate=1`.
5. `npm run validate`.

All imagery is AI-generated and labelled as such in the window-view screen. Views
are illustrative and do not represent a real site.
