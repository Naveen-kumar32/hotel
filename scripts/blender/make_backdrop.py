"""Stitch the four window-view photos into one 360° landscape strip for the 3D rooms.

The strip wraps the rooms as a distant backdrop (seen through their glazing), so every
window in every panorama looks onto the same hotel grounds: valley to the north, gardens
to the east, the forecourt to the south, the sunset over the olive groves to the west.

Output: assets-src/rooms/backdrop.png, RGBA, 8192 px = 360°, heading 0 (north) at x = 0,
increasing to the right. Rows run from +ELEV_TOP (top) to ELEV_BOT (bottom) degrees of
elevation; the top fades to transparent so the real sky shows above the photos.

Run: python3 scripts/blender/make_backdrop.py
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
VIEWS = os.path.join(ROOT, "public", "images", "views")
OUT = os.path.join(ROOT, "assets-src", "rooms", "backdrop.png")

W = 8192
PPD = W / 360.0  # pixels per degree
ELEV_TOP, ELEV_BOT = 80.0, -62.0
H = round((ELEV_TOP - ELEV_BOT) * PPD)
SPAN = 104.0  # degrees each view is stretched over (90° + blend overlap)
FEATHER = 14.0  # degrees of cross-fade at each side

# crop boxes on the 1600-px-wide versions (inside the photographed window frames) and the
# horizon row (the eye-level line: where the distant hills meet the land) in that crop
CROPS = {
    "north": dict(heading=0, box=(165, 0, 1435, 893), horizon=300),
    "east": dict(heading=90, box=(0, 0, 1220, 893), horizon=330),
    # south: through the photographed balcony's glass rail, with the rail's top bar cut out
    "south": dict(heading=180, box=(370, 65, 1210, 805), horizon=350, cut=(496, 514)),
    "west": dict(heading=270, box=(65, 0, 1060, 893), horizon=410),
}


def view(name):
    im = Image.open(os.path.join(VIEWS, f"elysian-view-{name}-day.jpg")).convert("RGB")
    k = im.width / 1600.0
    c = CROPS[name]
    x0, y0, x1, y1 = (round(v * k) for v in c["box"])
    crop = im.crop((x0, y0, x1, y1))
    hz = (c["horizon"] - c["box"][1]) * k  # horizon row inside the crop
    if "cut" in c:  # drop a band of rows (e.g. a railing bar) and close the gap
        c0, c1 = (round((v - c["box"][1]) * k) for v in c["cut"])
        top_, bot_ = crop.crop((0, 0, crop.width, c0)), crop.crop((0, c1, crop.width, crop.height))
        crop = Image.new("RGB", (crop.width, top_.height + bot_.height))
        crop.paste(top_, (0, 0))
        crop.paste(bot_, (0, top_.height))
    s = SPAN * PPD / crop.width
    crop = crop.resize((round(crop.width * s), round(crop.height * s)), Image.LANCZOS)
    hz *= s
    # extend the ground downwards (the last rows stretched) so looking down never runs off the photo
    need_below = (0 - ELEV_BOT) * PPD - (crop.height - hz)
    if need_below > 0:
        band = crop.crop((0, crop.height - max(8, crop.height // 10), crop.width, crop.height))
        ext = band.resize((crop.width, round(need_below) + 4), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2))
        full = Image.new("RGB", (crop.width, crop.height + ext.height))
        full.paste(crop, (0, 0))
        full.paste(ext, (0, crop.height - 2))
        crop = full
    # alpha: feathered sides, the top fades into the real sky
    a = Image.new("L", crop.size, 255)
    px = a.load()
    fw = FEATHER * PPD
    fade_top = 0.22 * hz
    for x in range(crop.width):
        sx = min(1.0, x / fw, (crop.width - 1 - x) / fw)
        for y in range(0, round(fade_top) + 1):
            px[x, y] = round(255 * sx * (y / max(1.0, fade_top)) ** 1.5)
        if sx < 1.0:
            for y in range(round(fade_top) + 1, crop.height):
                px[x, y] = round(255 * sx)
    crop.putalpha(a)
    left = c["heading"] * PPD - crop.width / 2
    top = (ELEV_TOP * PPD) - hz
    return crop, left, top


def fill_sky(strip):
    """Continue each photo's own sky up to the zenith (a smooth gradient from the colour at the top of the
    photo in that direction), so the camera never sees a second, different sky behind the photographs."""
    a = np.asarray(strip).astype(np.float32)
    h, w = a.shape[:2]
    alpha = a[:, :, 3]
    top = np.argmax(alpha > 128, axis=0)  # first mostly-solid row per column (seams are two half-faded photos)
    # the sky colour just below that row, weighted by opacity so transparent pixels never darken it
    idx = [np.clip(top + k, 0, h - 1) for k in range(4, 60, 4)]
    rgb = np.stack([a[i, np.arange(w), :3] for i in idx])
    wgt = np.stack([a[i, np.arange(w), 3] for i in idx])[..., None] + 1e-3
    cols = (rgb * wgt).sum(0) / wgt.sum(0)

    def smooth(v, sigma):
        k = np.exp(-0.5 * (np.arange(-3 * sigma, 3 * sigma + 1) / sigma) ** 2)
        k /= k.sum()
        pad = np.concatenate([v[-3 * sigma:], v, v[:3 * sigma]])  # wraps round 360°
        return np.stack([np.convolve(pad[:, c], k, mode="valid") for c in range(v.shape[1])], 1) if v.ndim == 2 else np.convolve(pad, k, mode="valid")

    cols = smooth(cols, 90)
    topf = smooth(top.astype(np.float32), 90)
    zenith = cols.mean(0) * np.array([0.92, 0.97, 1.08])  # a touch bluer and lighter overhead
    rows = np.arange(h)[:, None]
    t = np.clip(rows / np.maximum(topf[None, :], 1), 0, 1) ** 0.85
    sky = zenith[None, None, :] * (1 - t[..., None]) + cols[None, :, :] * t[..., None]
    out = sky.copy()
    m = alpha[..., None] / 255.0
    out = a[:, :, :3] * m + sky * (1 - m)
    below = rows > topf[None, :] + 0.5 * (h - topf[None, :])  # far below the photos: keep what is there
    out = np.where(below[..., None] & (m < 0.01), a[:, :, :3], out)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def main():
    strip = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for name in ("north", "east", "south", "west"):
        crop, left, top = view(name)
        for dx in (-W, 0, W):  # wrap around 0°/360°
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            layer.paste(crop, (round(left + dx), round(top)))
            strip = Image.alpha_composite(strip, layer)
    strip = fill_sky(strip)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    strip.save(OUT)
    strip.convert("RGB").resize((2048, round(2048 * H / W))).save(OUT.replace(".png", "-preview.jpg"), quality=85)
    print("wrote", OUT, strip.size)


if __name__ == "__main__":
    main()
