# Elysian — image assets

All images are registered in `public/data/projects/elysian/project.json → assets`.
`npm run validate` checks every file exists at its declared size.

| Asset | File | Source |
|---|---|---|
| Exterior (navigation image) | `architecture/hotel-exterior.png` (master) → `.jpg` + `-1600.jpg` | Higgsfield GPT Image 2.6, job `232206f3…` (supplied by you) |
| Floor plans ×3 | `floors/elysian-plate-{guest,sky,ground}.svg` | Drawn by `npm run placeholders` from the measured geometry |
| Room interiors ×4 | `interiors/elysian-*.jpg` | Higgsfield Nano Banana Pro, 2K, exterior as reference |
| Window views ×8 | `views/elysian-view-{south,north,east,west}-{day,night}.jpg` | Nano Banana Pro; night = edit of the matching day image |
| 360° tour panoramas ×9 | `tours/elysian-*-360.jpg` (3840×1920) + `-360-2048.jpg` | GPT Image 2.6, 3840×1920 equirectangular, room interior as reference |
| Amenities ×7 | `amenities/elysian-*.jpg` | Nano Banana Pro, exterior as reference |

Every prompt, model, job id and output path is recorded in
`assets-src/generation-log.json`; the batch files are in `assets-src/`.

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
