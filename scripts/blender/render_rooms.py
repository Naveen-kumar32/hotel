"""Build each Elysian room type in 3D from its layout and render its 360° panoramas.

The layout (scripts/room-layouts.mjs, exported to assets-src/rooms/layouts.json by
scripts/export-room-layouts.mjs) is the same data the floor plans are drawn from, so a
panorama shows exactly the room on the plan: the walls, doors, windows, bathroom fittings
and furniture are where the plan draws them. Each tour viewpoint gets an equirectangular
camera at its plan position, its image centre turned to the viewpoint's compass bearing.

Run (Blender 4.2+):
  blender -b --factory-startup -P scripts/blender/render_rooms.py -- corner-suite \
      [--spots living,bedroom] [--res 4096x2048] [--samples 128] [--blend]
Output: assets-src/rooms/renders/<room>-<spot>.png

Materials and decor models are CC0 from Poly Haven (the blueprint skill's asset cache,
~/.blueprint/polyhaven). Room geometry, furniture, bathrooms and kitchens are modelled here.
"""
import json
import math
import os
import sys
import time

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(HERE, "..", ".."))
KIT = os.environ.get("BLUEPRINT_KIT", os.path.join(os.path.expanduser("~"), ".claude", "skills", "blueprint", "kit"))
sys.path.insert(0, KIT)
import bkit as K  # noqa: E402  (box, cyl, materials, Poly Haven models)

DATA = json.load(open(os.path.join(ROOT_DIR, "assets-src", "rooms", "layouts.json")))
BACKDROP = os.path.join(ROOT_DIR, "assets-src", "rooms", "backdrop.png")
OUT = os.path.join(ROOT_DIR, "assets-src", "rooms", "renders")
os.makedirs(OUT, exist_ok=True)

OPTS, ARGS = K.args(("corner-suite",))
ROOM = ARGS[0]
L = DATA["rooms"][ROOM]
RW, RH = L["w"], L["h"]
SKY = ROOM == "sky-suite"
CEIL = 3.3 if SKY else DATA["ceiling"]
DOOR_H = DATA["doorHead"]
WALL_T = 0.2  # perimeter walls (outside the room box)
PART_T = 0.12  # partitions (centred on their line)
EYE = 1.55
GROUND = -17.0 if SKY else -11.0  # ground level below this floor (sky level 5 / a middle guest floor)
t0 = time.time()


# ---------------------------------------------------------------- scene, Metal GPU, colour
def setup():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    K.OPTS = OPTS
    K.ROOT = sc.collection
    sc.render.engine = "CYCLES"
    try:
        cp = bpy.context.preferences.addons["cycles"].preferences
        cp.compute_device_type = "METAL"
        cp.get_devices()
        for d in cp.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception as e:  # CPU fallback
        print("GPU setup failed, CPU render:", e)
    sc.cycles.samples = int(OPTS.get("samples", 128))
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 6
    sc.cycles.transparent_max_bounces = 16
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    sc.cycles.sample_clamp_indirect = 8.0
    rx, ry = map(int, str(OPTS.get("res", "4096x2048")).split("x"))
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.view_settings.exposure = float(OPTS.get("exposure", 0.9))
    return sc


SC = setup()


# plan (x east, y south) → Blender (X east, Y north)
def P(x, y):
    return (x, -y)


def bx(name, x0, x1, y0, y1, z0, z1, mat, **kw):
    """A box given in plan coordinates (x0..x1 east, y0..y1 south)."""
    return K.box(name, min(x0, x1), max(x0, x1), -max(y0, y1), -min(y0, y1), z0, z1, mat, **kw)


DIRS = {"n": (0, -1), "s": (0, 1), "e": (1, 0), "w": (-1, 0)}


# ---------------------------------------------------------------- materials
def build_materials():
    M = {}
    M["floor"] = K.textured("oak_floor", "herringbone_parquet", 3.4, value=1.05, sat=0.75, tint=(1.0, 0.95, 0.88), rough=(0.6, 0.25))
    M["oak"] = K.textured("oak", "oak_veneer_01", 1.0, value=0.95, tint=(1.0, 0.9, 0.78), rough=(0.5, 0.28))
    M["walnut"] = K.textured("walnut", "teak_veneer", 1.0, value=0.75, rough=(0.5, 0.3))
    M["ceiling_wood"] = K.boards(K.textured("ceiling_wood", "teak_veneer", 1.2, value=1.05, tint=(1.0, 0.86, 0.7), rough=(0.6, 0.3)), 0.12, 3.0, axis="x", shade=0.9)
    wall = K.principled("wall", (0.86, 0.82, 0.76), rough=0.85)
    wN, wL, wb = wall.node_tree.nodes, wall.node_tree.links, wall.node_tree.nodes["Principled BSDF"]
    wtc = wN.new("ShaderNodeTexCoord")
    K.bump_into(wN, wL, wb, K.noise_tex(wN, wL, K.ocoord(wN, wL, wtc), 1.8, detail=6.0, rough=0.6), 0.25, 0.004)
    M["wall"] = wall
    M["ceiling"] = K.principled("ceiling", (0.95, 0.93, 0.89), rough=0.9)
    M["stone"] = K.textured("travertine", "marble_01", 1.6, value=0.98, sat=0.55, tint=(0.96, 0.88, 0.76), rough=(0.5, 0.2))
    M["marble"] = K.textured("marble", "marble_01", 1.2, value=1.0, sat=0.4, tint=(0.97, 0.93, 0.87), rough=(0.4, 0.12))
    M["deck"] = K.boards(K.textured("deck", "wood_floor_deck", 1.5, value=0.9, rough=(0.6, 0.3)), 0.14, 2.4, axis="x", shade=0.85)
    M["terrace_stone"] = K.textured("terrace_stone", "marble_01", 1.6, value=1.0, sat=0.5, tint=(0.93, 0.85, 0.74), rough=(0.6, 0.3))
    M["linen"] = K.fabric("linen", (0.93, 0.91, 0.87))
    M["linen_greige"] = K.fabric("linen_greige", (0.72, 0.65, 0.56))
    M["throw"] = K.fabric("throw", (0.55, 0.42, 0.3))
    M["boucle"] = K.fabric("boucle", (0.9, 0.86, 0.8), nmap="wool_boucle", size=0.25, bump=0.7)
    M["upholstery"] = K.fabric("upholstery", (0.78, 0.71, 0.62))
    M["sofa"] = K.fabric("sofa", (0.78, 0.73, 0.66), nmap="wool_boucle", size=0.3, bump=0.5)
    M["rug"] = K.principled("rug", (0.36, 0.31, 0.26), rough=0.97)
    M["black"] = K.principled("black", (0.025, 0.024, 0.022), rough=0.45, metal=0.5)
    M["bronze"] = K.principled("bronze", (0.22, 0.17, 0.12), rough=0.35, metal=0.85)
    M["brass"] = K.principled("brass", (0.78, 0.58, 0.32), rough=0.28, metal=1.0)
    M["ceramic"] = K.principled("ceramic", (0.94, 0.93, 0.91), rough=0.12)
    M["steel"] = K.principled("steel", (0.75, 0.75, 0.74), rough=0.25, metal=1.0)
    M["mirror"] = K.principled("mirror", (0.92, 0.92, 0.9), rough=0.02, metal=1.0)
    M["glass"] = K.glass("glass", (0.94, 0.96, 0.95))
    M["shower_glass"] = K.glass("shower_glass", (0.96, 0.97, 0.97))
    M["tv"] = K.principled("tv", (0.01, 0.01, 0.012), rough=0.08)
    M["shade"] = K.paper("shade", (0.95, 0.9, 0.8), strength=2.5)
    M["led"] = K.emissive("led", (1.0, 0.78, 0.52), 6.0)
    M["downlight"] = K.emissive("downlight", (1.0, 0.85, 0.66), 20.0)
    M["sage"] = K.principled("sage", (0.55, 0.57, 0.5), rough=0.5)
    M["door"] = M["oak"]
    M["entrance"] = M["walnut"]
    M["art"] = K.principled("art", (0.62, 0.5, 0.38), rough=0.8)
    M["art2"] = K.principled("art2", (0.82, 0.76, 0.66), rough=0.8)
    M["cushion"] = K.fabric("cushion", (0.66, 0.55, 0.42))
    for k in ("rug", "sofa", "boucle"):  # sheen on soft fabric at grazing angles reads as white
        try:
            K.inp(M[k].node_tree.nodes["Principled BSDF"], ["Sheen Weight", "Sheen"], 0.06)
        except KeyError:
            pass
    return M


M = build_materials()


# ---------------------------------------------------------------- openings on walls
def door_span(d):
    """(axis, along0, along1, line) of a door or opening: axis 'x' = the wall runs east-west."""
    if d["t"] == "opening":
        (ax, ay), (bx_, by) = d["a"], d["b"]
        if abs(ay - by) < 1e-6:
            return "x", min(ax, bx_), max(ax, bx_), ay
        return "y", min(ay, by), max(ay, by), ax
    hx, hy = d["hinge"]
    ux, uy = DIRS[d["along"]]
    if uy == 0:
        a, b = hx, hx + ux * d["w"]
        return "x", min(a, b), max(a, b), hy
    a, b = hy, hy + uy * d["w"]
    return "y", min(a, b), max(a, b), hx


DOORS = [i for i in L["items"] if i["t"] in ("door", "opening")]
GLASS = [i for i in L["items"] if i["t"] == "glass"]


def cuts_on(axis, line, a0, a1, tol=0.08):
    """Door/opening spans that sit on this wall segment."""
    out = []
    for d in DOORS:
        ax, s0, s1, ln = door_span(d)
        if ax == axis and abs(ln - line) < tol and s1 > a0 + 1e-6 and s0 < a1 - 1e-6:
            out.append((max(s0, a0), min(s1, a1), d))
    return sorted(out, key=lambda c: c[0])


def wall_run(axis, line, a0, a1, t, offset, mat, cuts, glass=()):
    """A wall along `axis` at `line` from a0 to a1, thickness t (offset: where it sits relative to the line),
    with door cuts (lintel above) and glazing spans (sill below, glass, frames)."""
    events = [(c0, c1, "door", d) for c0, c1, d in cuts] + [(g0, g1, "glass", g) for g0, g1, g in glass]
    events.sort(key=lambda e: e[0])
    lo, hi = line + offset - t / 2, line + offset + t / 2

    def piece(p0, p1, z0, z1, m=mat):
        if p1 - p0 < 0.005 or z1 - z0 < 0.005:
            return
        if axis == "x":
            bx("wall", p0, p1, lo, hi, z0, z1, m, bevel=0.0)
        else:
            bx("wall", lo, hi, p0, p1, z0, z1, m, bevel=0.0)

    cur = a0
    for e0, e1, kind, it in events:
        piece(cur, e0, 0, CEIL)
        if kind == "door":
            piece(e0, e1, DOOR_H, CEIL)
        else:
            sill = it.get("sill", 0.0)
            head = CEIL - 0.04
            piece(e0, e1, 0, sill)
            piece(e0, e1, head, CEIL)
            glazing(axis, e0, e1, (lo + hi) / 2, sill, head, it)
        cur = e1
    piece(cur, a1, 0, CEIL)


def frame(axis, a0, a1, c, z0, z1, depth=0.06):
    if axis == "x":
        return bx("frame", a0, a1, c - depth / 2, c + depth / 2, z0, z1, M["bronze"], bevel=0.003)
    return bx("frame", c - depth / 2, c + depth / 2, a0, a1, z0, z1, M["bronze"], bevel=0.003)


def glazing(axis, a0, a1, c, z0, z1, g):
    """Floor-to-ceiling (or sill-height) glass with slim bronze frames; a slider stands half open."""
    if axis == "x":
        bx("glass", a0, a1, c - 0.006, c + 0.006, z0, z1, M["glass"], bevel=0.0)
    else:
        bx("glass", c - 0.006, c + 0.006, a0, a1, z0, z1, M["glass"], bevel=0.0)
    frame(axis, a0, a1, c, z0, z0 + 0.05)
    frame(axis, a0, a1, c, z1 - 0.05, z1)
    n = max(1, round((a1 - a0) / 1.5))
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        frame(axis, a - 0.025, a + 0.025, c, z0, z1)
    if g.get("slider"):
        s0, s1 = g["slider"]
        frame(axis, s0 - 0.03, s0 + 0.03, c - 0.05, z0, z1, depth=0.05)
        frame(axis, s1 - 0.03, s1 + 0.03, c - 0.05, z0, z1, depth=0.05)
        cyl_h = (s0 + s1) / 2
        if axis == "x":
            K.box("handle", cyl_h - 0.01, cyl_h + 0.01, -(c - 0.09) - 0.01, -(c - 0.09) + 0.01, 0.95, 1.35, M["bronze"], bevel=0.004)


# ---------------------------------------------------------------- shell: floor, ceiling, walls
K.STAGE[0] = "shell"
bx("floor", -WALL_T, RW + WALL_T, -WALL_T, RH + WALL_T, -0.25, 0.0, M["floor"], bevel=0.0)
for f in L["items"]:
    if f["t"] == "floor":
        bx("floor_" + f["mat"], f["x0"], f["x1"], f["y0"], f["y1"], 0.0, 0.006, M["stone" if f["mat"] == "marble" else f["mat"]], bevel=0.001)
bx("ceiling", -WALL_T, RW + WALL_T, -WALL_T, RH + WALL_T, CEIL, CEIL + 0.25, M["ceiling_wood" if SKY else "ceiling"], bevel=0.0)
# a recessed cove of warm light around the ceiling edge (the hotel's signature light)
for (x0, x1, y0, y1) in ((0, RW, 0, 0.05), (0, RW, RH - 0.05, RH), (0, 0.05, 0, RH), (RW - 0.05, RW, 0, RH)):
    bx("cove", x0, x1, y0, y1, CEIL - 0.03, CEIL - 0.01, M["led"], bevel=0.0)

# perimeter: glazing on exterior sides, door cuts (the entrance) wherever a door sits on it
for side in ("n", "s", "w", "e"):
    axis = "x" if side in ("n", "s") else "y"
    line = {"n": 0.0, "s": RH, "w": 0.0, "e": RW}[side]
    length = RW if axis == "x" else RH
    out = {"n": -1, "s": 1, "w": -1, "e": 1}[side]
    glass = [(g["from"], g["to"], g) for g in GLASS if g["side"] == side]
    wall_run(axis, line, -WALL_T, length + WALL_T, WALL_T, out * WALL_T / 2, M["wall"], cuts_on(axis, line, 0, length), glass)

# partitions, cut where the plan puts doors and openings. Their ends stop just inside the wall they meet:
# an end face exactly in the plane of that wall's face renders as a black sliver.
EXT = PART_T / 2 - 0.006
for w in [i for i in L["items"] if i["t"] == "wall"]:
    (ax, ay), (bx_, by) = w["a"], w["b"]
    if abs(ay - by) < 1e-6:
        wall_run("x", ay, min(ax, bx_) - EXT, max(ax, bx_) + EXT, PART_T, 0.0, M["wall"], cuts_on("x", ay, min(ax, bx_), max(ax, bx_)))
    else:
        wall_run("y", ax, min(ay, by) - EXT, max(ay, by) + EXT, PART_T, 0.0, M["wall"], cuts_on("y", ax, min(ay, by), max(ay, by)))

# bathroom walls clad in stone to 2.4 m (their faces inside the marble-floored area)
for f in [i for i in L["items"] if i["t"] == "floor" and i["mat"] == "marble"]:
    x0, y0, x1, y1 = f["x0"], f["y0"], f["x1"], f["y1"]
    t = 0.012
    for axis, line, a0, a1, off in (("x", y0, x0, x1, 1), ("x", y1, x0, x1, -1), ("y", x0, y0, y1, 1), ("y", x1, y0, y1, -1)):
        perimeter = (axis == "x" and line in (0.0, RH)) or (axis == "y" and line in (0.0, RW))
        half = 0.0 if perimeter else PART_T / 2  # outer walls stand outside the room box
        c = line + off * (half + t / 2)
        gl = [(g["from"], g["to"], g) for g in GLASS if (g["side"] in ("n", "s")) == (axis == "x") and abs({"n": 0, "s": RH, "w": 0, "e": RW}[g["side"]] - line) < 1e-6]
        cur = a0
        spans = sorted([(c0, c1) for c0, c1, _ in cuts_on(axis, line, a0, a1)] + [(g0, g1) for g0, g1, _ in gl])
        for s0, s1 in spans + [(a1, a1)]:
            if s0 - cur > 0.01:
                if axis == "x":
                    bx("clad", cur, s0, c - t / 2, c + t / 2, 0.0, 2.4, M["stone"], bevel=0.0)
                else:
                    bx("clad", c - t / 2, c + t / 2, cur, s0, 0.0, 2.4, M["stone"], bevel=0.0)
            cur = max(cur, s1)


# ---------------------------------------------------------------- doors (interior doors stand open, the front door is shut)
def door_leaf(d):
    hx, hy = d["hinge"]
    w = d["w"]
    if d.get("entry"):
        ax, s0, s1, ln = door_span(d)
        if ax == "x":
            bx("entrance_door", s0 + 0.02, s1 - 0.02, ln - 0.025, ln + 0.025, 0.0, DOOR_H - 0.01, M["entrance"], bevel=0.004)
            hx_ = s1 - 0.12 if d["along"] == "e" else s0 + 0.12
            vx, vy = DIRS[d["into"]]
            K.box("door_handle", hx_ - 0.07, hx_ + 0.07, -(ln + vy * 0.06) - 0.012, -(ln + vy * 0.06) + 0.012, 1.02, 1.05, M["brass"], bevel=0.005)
        else:
            bx("entrance_door", ln - 0.025, ln + 0.025, s0 + 0.02, s1 - 0.02, 0.0, DOOR_H - 0.01, M["entrance"], bevel=0.004)
            hy_ = s1 - 0.12 if d["along"] == "s" else s0 + 0.12
            vx, vy = DIRS[d["into"]]
            bx("door_handle", ln + vx * 0.06 - 0.012, ln + vx * 0.06 + 0.012, hy_ - 0.07, hy_ + 0.07, 1.02, 1.05, M["brass"], bevel=0.005)
        return
    # open leaf: from the hinge into the room it swings to
    vx, vy = DIRS[d["into"]]
    ex, ey = hx + vx * w, hy + vy * w
    if vx == 0:
        bx("door_leaf", hx - 0.02, hx + 0.02, min(hy, ey), max(hy, ey), 0.0, DOOR_H - 0.01, M["door"], bevel=0.004)
    else:
        bx("door_leaf", min(hx, ex), max(hx, ex), hy - 0.02, hy + 0.02, 0.0, DOOR_H - 0.01, M["door"], bevel=0.004)


K.STAGE[0] = "doors"
for d in DOORS:
    if d["t"] == "door":
        door_leaf(d)
    ax, s0, s1, ln = door_span(d)
    t = WALL_T if d.get("entry") else PART_T
    # slim oak casings around every opening
    for a in (s0, s1):
        if ax == "x":
            bx("casing", a - 0.02, a + 0.02, ln - t / 2 - 0.01, ln + t / 2 + 0.01, 0.0, DOOR_H, M["oak"], bevel=0.003)
        else:
            bx("casing", ln - t / 2 - 0.01, ln + t / 2 + 0.01, a - 0.02, a + 0.02, 0.0, DOOR_H, M["oak"], bevel=0.003)


# ---------------------------------------------------------------- furniture
PARTS_ = []  # partitions as (axis, line, a0, a1)
for w in [i for i in L["items"] if i["t"] == "wall"]:
    (ax_, ay_), (bx2, by2) = w["a"], w["b"]
    PARTS_.append(("x", ay_, min(ax_, bx2), max(ax_, bx2)) if abs(ay_ - by2) < 1e-6 else ("y", ax_, min(ay_, by2), max(ay_, by2)))
CLAD = 0.02  # stone cladding + a hair of clearance


def clear_of_walls(f):
    """Plan rects drawn against a partition's centre line move out of the wall's thickness."""
    if "x0" not in f:
        return f
    f = dict(f)
    for axis, line, a0, a1 in PARTS_:
        if axis == "y" and f["y1"] > a0 and f["y0"] < a1:
            if abs(f["x0"] - line) < 0.08:
                f["x0"] = line + PART_T / 2 + CLAD
            if abs(f["x1"] - line) < 0.08:
                f["x1"] = line - PART_T / 2 - CLAD
        if axis == "x" and f["x1"] > a0 and f["x0"] < a1:
            if abs(f["y0"] - line) < 0.08:
                f["y0"] = line + PART_T / 2 + CLAD
            if abs(f["y1"] - line) < 0.08:
                f["y1"] = line - PART_T / 2 - CLAD
    return f


def local_box(name, at, d, lx0, lx1, ly0, ly1, z0, z1, mat, **kw):
    """A box in a frame that faces d (plan vector): lx forward, ly sideways."""
    dx, dy = d
    px, py = -dy, dx
    cs = [(at[0] + dx * lx + px * ly, at[1] + dy * lx + py * ly) for lx in (lx0, lx1) for ly in (ly0, ly1)]
    return bx(name, min(c[0] for c in cs), max(c[0] for c in cs), min(c[1] for c in cs), max(c[1] for c in cs), z0, z1, mat, **kw)


def rect_frame(f, face):
    d = DIRS[face]
    c = ((f["x0"] + f["x1"]) / 2, (f["y0"] + f["y1"]) / 2)
    w, h = f["x1"] - f["x0"], f["y1"] - f["y0"]
    return c, d, (w if d[0] else h), (h if d[0] else w)


def bed(f):
    d = DIRS[f["head"]]
    c = ((f["x0"] + f["x1"]) / 2, (f["y0"] + f["y1"]) / 2)
    Lb = (f["x1"] - f["x0"]) if d[0] else (f["y1"] - f["y0"])
    Wb = (f["y1"] - f["y0"]) if d[0] else (f["x1"] - f["x0"])
    hd, ft = Lb / 2, -Lb / 2
    local_box("bed_frame", c, d, ft, hd - 0.08, -Wb / 2, Wb / 2, 0.08, 0.36, M["upholstery"], bevel=0.03, seg=4)
    local_box("bed_plinth", c, d, ft + 0.08, hd - 0.16, -Wb / 2 + 0.08, Wb / 2 - 0.08, 0.0, 0.09, M["black"], bevel=0.004)
    local_box("headboard", c, d, hd - 0.1, hd, -Wb / 2 - 0.35, Wb / 2 + 0.35, 0.0, 1.25, M["upholstery"], bevel=0.05, seg=5)
    local_box("headboard_panel", c, d, hd - 0.16, hd - 0.08, -Wb / 2 + 0.05, Wb / 2 - 0.05, 0.4, 1.18, M["linen_greige"], bevel=0.04, seg=4)
    local_box("mattress", c, d, ft + 0.03, hd - 0.14, -Wb / 2 + 0.03, Wb / 2 - 0.03, 0.36, 0.6, M["linen"], bevel=0.05, seg=5)
    local_box("duvet", c, d, ft - 0.02, hd - 0.7, -Wb / 2 - 0.03, Wb / 2 + 0.03, 0.32, 0.66, M["linen"], bevel=0.06, seg=6)
    local_box("duvet_fold", c, d, hd - 0.84, hd - 0.64, -Wb / 2 - 0.03, Wb / 2 + 0.03, 0.62, 0.69, M["linen"], bevel=0.035, seg=5)
    local_box("throw", c, d, ft + 0.12, ft + 0.6, -Wb / 2 - 0.04, Wb / 2 + 0.04, 0.64, 0.68, M["throw"], bevel=0.02, seg=4)
    gap = 0.04
    pw = (Wb - 0.16 - gap) / 2
    for s_ in (-1, 1):
        a0 = (gap / 2) if s_ > 0 else -(gap / 2) - pw
        local_box("pillow", c, d, hd - 0.6, hd - 0.16, a0, a0 + pw, 0.6, 0.8, M["linen"], bevel=0.07, seg=6)
    local_box("cushion", c, d, hd - 0.7, hd - 0.5, -0.36, 0.36, 0.6, 0.92, M["cushion"], bevel=0.07, seg=6)


def nightstand(f):
    x, y = f["at"]
    bx("nightstand", x - 0.24, x + 0.24, y - 0.2, y + 0.2, 0.16, 0.55, M["oak"], bevel=0.006)
    bx("nightstand_seam", x - 0.22, x + 0.22, y - 0.205, y + 0.205, 0.36, 0.363, M["black"], bevel=0.0)
    K.cyl("lamp_base", x, -y, 0.075, 0.55, 0.76, M["ceramic"], bevel=0.02, seg=4)
    K.cyl("lamp_shade", x, -y, 0.17, 0.74, 0.98, M["shade"], bevel=0.004)
    K.light("lamp", "POINT", (x, -y, 0.86), 18, color=(1.0, 0.74, 0.48), size=0.08)


def wardrobe(f):
    bx("wardrobe", f["x0"], f["x1"], f["y0"], f["y1"], 0.0, 2.6, M["oak"], bevel=0.004)
    long_x = f["x1"] - f["x0"] >= f["y1"] - f["y0"]
    a0, a1 = (f["x0"], f["x1"]) if long_x else (f["y0"], f["y1"])
    n = max(1, round((a1 - a0) / 0.55))
    for k in range(1, n):
        a = a0 + (a1 - a0) * k / n
        if long_x:
            bx("wardrobe_seam", a - 0.003, a + 0.003, f["y0"] - 0.003, f["y1"] + 0.003, 0.03, 2.57, M["black"], bevel=0.0)
        else:
            bx("wardrobe_seam", f["x0"] - 0.003, f["x1"] + 0.003, a - 0.003, a + 0.003, 0.03, 2.57, M["black"], bevel=0.0)
    for k in range(n):
        a = a0 + (a1 - a0) * (k + 0.5) / n + ((a1 - a0) / n) * 0.35 * (1 if k % 2 else -1)
        for side_ in (0, 1):  # the face against a wall hides its pulls
            if long_x:
                yy = f["y0"] if side_ == 0 else f["y1"]
                bx("wardrobe_pull", a - 0.008, a + 0.008, yy - 0.012, yy + 0.012, 0.9, 1.5, M["brass"], bevel=0.003)
            else:
                xx = f["x0"] if side_ == 0 else f["x1"]
                bx("wardrobe_pull", xx - 0.012, xx + 0.012, a - 0.008, a + 0.008, 0.9, 1.5, M["brass"], bevel=0.003)


def sofa(f):
    c, d, D, Lg = rect_frame(f, f["face"])
    fr, bk = D / 2, -D / 2
    local_box("sofa_base", c, d, bk, fr, -Lg / 2, Lg / 2, 0.06, 0.36, M["sofa"], bevel=0.035, seg=4)
    local_box("sofa_back", c, d, bk, bk + 0.22, -Lg / 2, Lg / 2, 0.36, 0.78, M["sofa"], bevel=0.07, seg=5)
    for s_ in (-1, 1):
        local_box("sofa_arm", c, d, bk, fr, s_ * Lg / 2 - (0.22 if s_ > 0 else 0), s_ * Lg / 2 + (0.22 if s_ < 0 else 0), 0.36, 0.62, M["sofa"], bevel=0.07, seg=5)
    inner0, inner1 = -Lg / 2 + 0.22, Lg / 2 - 0.22
    n = max(2, round((inner1 - inner0) / 0.9))
    for k in range(n):
        a0 = inner0 + (inner1 - inner0) * k / n + 0.008
        a1 = inner0 + (inner1 - inner0) * (k + 1) / n - 0.008
        local_box("sofa_seat", c, d, bk + 0.2, fr - 0.01, a0, a1, 0.36, 0.52, M["sofa"], bevel=0.07, seg=6)
        local_box("sofa_cushion", c, d, bk + 0.2, bk + 0.42, a0, a1, 0.5, 0.88, M["sofa"], bevel=0.09, seg=6)
    for a0, mat in ((inner0 + 0.08, M["cushion"]), (inner1 - 0.52, M["linen_greige"])):
        local_box("sofa_pillow", c, d, bk + 0.4, bk + 0.54, a0, a0 + 0.44, 0.52, 0.94, mat, bevel=0.06, seg=5)


YAW_OF = {"n": 180, "s": 0, "e": 90, "w": -90}  # model yaw so a chair faces that way (models face -Y)


def plan_yaw(face):
    # a Poly Haven chair faces +Y (north in Blender) by default; turn it to face `face`
    return {"n": 0, "w": 90, "s": 180, "e": -90}[face]


def armchair(f):
    x, y = f["at"]
    K.place("modern_arm_chair_01", x, -y, yaw=plan_yaw(f["face"]), height=0.82)


def lounge_chair(f):
    x, y = f["at"]
    K.place("mid_century_lounge_chair", x, -y, yaw=-f.get("yaw", 0), height=0.85)


def coffee_table(f):
    x, y = f["at"]
    K.cyl("table_top", x, -y, f["r"], f["h"] - 0.04, f["h"], M["stone"], bevel=0.01, seg=3)
    K.cyl("table_base", x, -y, f["r"] * 0.6, 0.0, f["h"] - 0.04, M["oak"], bevel=0.006)
    K.place("ceramic_vase_01", x + f["r"] * 0.3, -y, z=f["h"], height=0.24)


def side_table(f):
    x, y = f["at"]
    K.cyl("side_top", x, -y, f["r"], f["h"] - 0.025, f["h"], M["oak"], bevel=0.006)
    K.cyl("side_stem", x, -y, 0.025, 0.012, f["h"] - 0.025, M["bronze"], bevel=0.0)
    K.cyl("side_foot", x, -y, f["r"] * 0.6, 0.0, 0.014, M["bronze"], bevel=0.003)


def chair(at, face):
    d = DIRS[face]
    for sx_ in (-1, 1):
        for sy_ in (-1, 1):
            local_box("chair_leg", at, d, sx_ * 0.18 - 0.017, sx_ * 0.18 + 0.017, sy_ * 0.19 - 0.017, sy_ * 0.19 + 0.017, 0.0, 0.43, M["oak"], bevel=0.006)
    local_box("chair_seat", at, d, -0.22, 0.22, -0.225, 0.225, 0.42, 0.49, M["boucle"], bevel=0.025, seg=4)
    local_box("chair_back", at, d, -0.245, -0.19, -0.21, 0.21, 0.5, 0.86, M["boucle"], bevel=0.03, seg=4)


def dining_table(f):
    bx("dining_top", f["x0"], f["x1"], f["y0"], f["y1"], 0.72, 0.76, M["oak"], bevel=0.01, seg=3)
    for x in (f["x0"] + 0.12, f["x1"] - 0.12):
        for y in (f["y0"] + 0.12, f["y1"] - 0.12):
            bx("dining_leg", x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0.0, 0.72, M["oak"], bevel=0.006)
    n = f.get("chairs", 4) // 2
    for i in range(n):
        x = f["x0"] + (i + 0.5) * (f["x1"] - f["x0"]) / n
        chair((x, f["y0"] - 0.32), "s")
        chair((x, f["y1"] + 0.32), "n")
    K.place("ceramic_vase_01", (f["x0"] + f["x1"]) / 2, -(f["y0"] + f["y1"]) / 2, z=0.76, height=0.3)


def console(f):
    h = f.get("h", 0.75)
    bx("console", f["x0"], f["x1"], f["y0"], f["y1"], 0.0 if h < 0.7 else 0.1, h, M["walnut"], bevel=0.006)
    if f.get("tv"):
        tv_on(f, f.get("face", "w"))
    else:
        cx, cy = (f["x0"] + f["x1"]) / 2, (f["y0"] + f["y1"]) / 2
        K.place("ceramic_vase_01", cx - 0.3, -cy, z=h, height=0.4)
        K.place("potted_plant_04", cx + 0.4, -cy, z=h, height=0.3)


def tv_on(f, face):
    c, d, D, Lg = rect_frame(f, face)
    w = min(1.4, Lg - 0.2)
    local_box("tv", c, d, -D / 2 + 0.02, -D / 2 + 0.06, -w / 2, w / 2, 1.05, 1.05 + w * 0.5625, M["tv"], bevel=0.004)


def tv_console(f):
    c, d, D, Lg = rect_frame(f, f["face"])
    local_box("tv_console", c, d, -D / 2, D / 2, -Lg / 2, Lg / 2, 0.15, 0.5, M["walnut"], bevel=0.006)
    if f.get("tv"):
        tv_on(f, f["face"])


def desk(f):
    c, d, D, Lg = rect_frame(f, f["face"])
    local_box("desk_top", c, d, -D / 2, D / 2, -Lg / 2, Lg / 2, 0.72, 0.75, M["walnut"], bevel=0.006)
    for s_ in (-1, 1):
        local_box("desk_side", c, d, -D / 2, D / 2, s_ * Lg / 2 - 0.03, s_ * Lg / 2 + 0.03, 0.0, 0.72, M["walnut"], bevel=0.004)
    K.cyl("desk_lamp", c[0], -c[1], 0.06, 0.75, 1.15, M["brass"], bevel=0.004)


def rug(f):
    bx("rug", f["x0"], f["x1"], f["y0"], f["y1"], 0.006, 0.022, M["rug"], bevel=0.008, seg=2)


def vanity(f):
    c, d, D, Lg = rect_frame(f, f["face"])
    local_box("vanity", c, d, -D / 2, D / 2, -Lg / 2, Lg / 2, 0.3, 0.82, M["oak"], bevel=0.005)
    local_box("vanity_top", c, d, -D / 2, D / 2 + 0.02, -Lg / 2, Lg / 2, 0.82, 0.86, M["marble"], bevel=0.004)
    n = f.get("basins", 1)
    for k in range(n):
        a = -Lg / 2 + Lg * (k + 0.5) / n
        bc = (c[0] + d[0] * 0.04 - d[1] * a, c[1] + d[1] * 0.04 + d[0] * a)
        K.cyl("basin", bc[0], -bc[1], 0.2, 0.86, 1.0, M["ceramic"], bevel=0.03, seg=4, r2=0.17)
        local_box("tap", c, d, -D / 2 + 0.03, -D / 2 + 0.07, a - 0.015, a + 0.015, 0.86, 1.12, M["brass"], bevel=0.006)
        local_box("mirror", c, d, -D / 2 - 0.0, -D / 2 + 0.02, a - Lg / n * 0.4, a + Lg / n * 0.4, 1.1, 2.0, M["mirror"], bevel=0.004)
        local_box("mirror_glow", c, d, -D / 2 - 0.005, -D / 2 + 0.008, a - Lg / n * 0.43, a + Lg / n * 0.43, 1.07, 2.03, M["led"], bevel=0.0)


def bathtub(f):
    x0, x1, y0, y1 = f["x0"], f["x1"], f["y0"], f["y1"]
    bx("tub_outer", x0, x1, y0, y1, 0.0, 0.58, M["ceramic"], bevel=0.12, seg=8)
    bx("tub_water", x0 + 0.08, x1 - 0.08, y0 + 0.08, y1 - 0.08, 0.5, 0.585, M["shower_glass"], bevel=0.05)
    long_x = x1 - x0 > y1 - y0
    tx, ty = (x1 - 0.12, (y0 + y1) / 2) if long_x else ((x0 + x1) / 2, y1 - 0.12)
    K.cyl("tub_filler", tx + (0.18 if long_x else 0), -(ty + (0 if long_x else 0.18)), 0.02, 0.0, 1.05, M["brass"], bevel=0.0)


def shower(f):
    x0, x1, y0, y1 = f["x0"], f["x1"], f["y0"], f["y1"]
    bx("shower_tray", x0, x1, y0, y1, 0.0, 0.03, M["stone"], bevel=0.004)
    g = f["glass"]
    if g in ("y0", "y1"):
        y = f[g]
        bx("shower_glass", x0, x1, y - 0.005, y + 0.005, 0.03, 2.1, M["shower_glass"], bevel=0.0)
        bx("shower_rail", x0, x1, y - 0.01, y + 0.01, 2.08, 2.11, M["brass"], bevel=0.003)
    else:
        x = f[g]
        bx("shower_glass", x - 0.005, x + 0.005, y0, y1, 0.03, 2.1, M["shower_glass"], bevel=0.0)
        bx("shower_rail", x - 0.01, x + 0.01, y0, y1, 2.08, 2.11, M["brass"], bevel=0.003)
    K.cyl("shower_head", (x0 + x1) / 2, -(y0 + y1) / 2, 0.15, 2.25, 2.27, M["brass"], bevel=0.003)


def toilet(f):
    at, d = f["at"], DIRS[f["face"]]
    local_box("toilet", at, d, -0.2, 0.32, -0.19, 0.19, 0.28, 0.42, M["ceramic"], bevel=0.07, seg=5)
    local_box("toilet_seat", at, d, -0.18, 0.3, -0.18, 0.18, 0.42, 0.44, M["ceramic"], bevel=0.015, seg=3)
    local_box("cistern", at, d, -0.3, -0.18, -0.2, 0.2, 0.2, 0.86, M["stone"], bevel=0.004)


def kitchen_run(f):
    c, d, D, Lg = rect_frame(f, f["face"])
    local_box("tall_units", c, d, -D / 2, D / 2, -Lg / 2, -Lg / 2 + 1.1, 0.0, 2.6, M["oak"], bevel=0.004)
    local_box("base_units", c, d, -D / 2, D / 2 - 0.02, -Lg / 2 + 1.1, Lg / 2, 0.1, 0.88, M["sage"], bevel=0.004)
    local_box("worktop", c, d, -D / 2, D / 2, -Lg / 2 + 1.1, Lg / 2, 0.88, 0.92, M["marble"], bevel=0.004)
    local_box("splashback", c, d, -D / 2, -D / 2 + 0.02, -Lg / 2 + 1.1, Lg / 2, 0.92, 1.55, M["marble"], bevel=0.002)
    local_box("shelf", c, d, -D / 2, -D / 2 + 0.3, -Lg / 2 + 1.3, Lg / 2 - 0.2, 1.85, 1.89, M["oak"], bevel=0.003)
    local_box("hob", c, d, -D / 2 + 0.1, D / 2 - 0.1, 0.3, 0.9, 0.92, 0.925, M["tv"], bevel=0.002)
    local_box("sink", c, d, -D / 2 + 0.1, D / 2 - 0.12, -0.9, -0.4, 0.86, 0.925, M["steel"], bevel=0.01)


def island(f):
    h = f.get("h", 0.9)
    bx("island", f["x0"] + 0.05, f["x1"] - 0.05, f["y0"] + 0.05, f["y1"] - 0.05, 0.0, h - 0.05, M["oak"], bevel=0.005)
    bx("island_top", f["x0"], f["x1"], f["y0"], f["y1"], h - 0.05, h, M["marble"] if f.get("kitchen") else M["walnut"], bevel=0.006)
    if f.get("kitchen"):
        for k in range(3):
            x = f["x0"] + (f["x1"] - f["x0"]) * (k + 1) / 4
            K.cyl("pendant_shade", x, -(f["y0"] + f["y1"]) / 2, 0.16, CEIL - 1.05, CEIL - 0.85, M["brass"], bevel=0.004, r2=0.05)
            K.cyl("pendant_cord", x, -(f["y0"] + f["y1"]) / 2, 0.004, CEIL - 0.85, CEIL, M["black"], bevel=0.0)
            K.light("pendant", "POINT", (x, -(f["y0"] + f["y1"]) / 2, CEIL - 1.08), 25, size=0.06)


def stool(f):
    x, y = f["at"]
    K.cyl("stool_seat", x, -y, 0.2, 0.68, 0.74, M["boucle"], bevel=0.02, seg=4)
    K.cyl("stool_stem", x, -y, 0.03, 0.0, 0.68, M["bronze"], bevel=0.0)
    K.cyl("stool_foot", x, -y, 0.18, 0.0, 0.02, M["bronze"], bevel=0.004)


def bench(f):
    h = f.get("h", 0.45)
    bx("bench", f["x0"], f["x1"], f["y0"], f["y1"], 0.0, h - 0.08, M["oak"], bevel=0.006)
    bx("bench_cushion", f["x0"] + 0.02, f["x1"] - 0.02, f["y0"] + 0.02, f["y1"] - 0.02, h - 0.08, h, M["upholstery"], bevel=0.03, seg=4)


def plant(f):
    x, y = f["at"]
    K.place(f.get("model", "potted_plant_02"), x, -y, yaw=(x * 37 + y * 53) % 360, height=f["size"])


def outdoor_set(f):
    x, y = f["at"]
    K.place("outdoor_table_chair_set_01", x, -y, yaw=f.get("yaw", 0), scale=1.0)


def lounger(f):
    bx("lounger_frame", f["x0"], f["x1"], f["y0"], f["y1"], 0.0, 0.3, M["walnut"], bevel=0.01)
    bx("lounger_pad", f["x0"] + 0.03, f["x1"] - 0.03, f["y0"] + 0.5, f["y1"] - 0.03, 0.3, 0.38, M["linen"], bevel=0.03, seg=4)
    bx("lounger_back", f["x0"] + 0.03, f["x1"] - 0.03, f["y0"] + 0.02, f["y0"] + 0.55, 0.3, 0.72, M["linen"], bevel=0.04, seg=4)


def pendant(f):
    x, y = f["at"]
    K.place("modern_ceiling_lamp_01", x, -y, z=CEIL - 1.25, height=0.45)
    K.cyl("pendant_cord", x, -y, 0.004, CEIL - 0.8, CEIL, M["black"], bevel=0.0)
    K.light("pendant", "POINT", (x, -y, CEIL - 1.15), 35, size=0.08)


BUILD = {"bed": bed, "nightstand": nightstand, "wardrobe": wardrobe, "sofa": sofa, "armchair": armchair,
         "lounge_chair": lounge_chair, "coffee_table": coffee_table, "side_table": side_table,
         "dining_table": dining_table, "console": console, "tv_console": tv_console, "desk": desk,
         "chair": lambda f: chair(f["at"], f["face"]), "rug": rug, "vanity": vanity, "bathtub": bathtub,
         "shower": shower, "toilet": toilet, "kitchen_run": kitchen_run, "island": island, "stool": stool,
         "bench": bench, "plant": plant, "outdoor_set": outdoor_set, "lounger": lounger, "pendant": pendant}
K.STAGE[0] = "furniture"
for f in L["items"]:
    if f["t"] in BUILD:
        try:
            BUILD[f["t"]](clear_of_walls(f))
        except Exception as e:  # a missing model must not stop the render
            print("furniture", f["t"], "failed:", e)

# sheer curtains at the ends of each glazed wall
SHEER = None


def sheer():
    m, N, Ln, b = K.new_mat("sheer")
    K.inp(b, "Base Color", (0.93, 0.9, 0.85, 1))
    K.inp(b, "Roughness", 0.95)
    tl = N.new("ShaderNodeBsdfTranslucent")
    tl.inputs["Color"].default_value = (0.95, 0.9, 0.82, 1)
    mix = N.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.55
    Ln.new(b.outputs[0], mix.inputs[1])
    Ln.new(tl.outputs[0], mix.inputs[2])
    Ln.new(mix.outputs[0], N["Material Output"].inputs["Surface"])
    return m


SHEER = sheer()
for g in GLASS:
    if g.get("sill", 0) > 0.3:
        continue
    side = g["side"]
    inward = {"n": 1, "s": -1, "w": 1, "e": -1}[side]
    line = {"n": 0.0, "s": RH, "w": 0.0, "e": RW}[side]
    for a0, a1 in ((g["from"] + 0.02, g["from"] + 0.45), (g["to"] - 0.45, g["to"] - 0.02)):
        c = line + inward * 0.16
        if side in ("n", "s"):
            o = bx("curtain", a0, a1, c - 0.05, c + 0.05, 0.02, CEIL - 0.06, SHEER, bevel=0.03, seg=3)
        else:
            o = bx("curtain", c - 0.05, c + 0.05, a0, a1, 0.02, CEIL - 0.06, SHEER, bevel=0.03, seg=3)

# ---------------------------------------------------------------- outside: balcony / terrace, rail
K.STAGE[0] = "outside"
od = L.get("outdoor")
if od:
    dep = od["depth"]
    mat = M["deck"] if od["kind"] == "balcony" else M["terrace_stone"]
    bx("outdoor_floor", -WALL_T, RW + WALL_T, RH + WALL_T, RH + dep, -0.3, -0.06, mat, bevel=0.0)
    bx("rail_glass", -WALL_T, RW + WALL_T, RH + dep - 0.04, RH + dep - 0.02, -0.06, 1.05, M["glass"], bevel=0.0)
    bx("rail_top", -WALL_T, RW + WALL_T, RH + dep - 0.06, RH + dep, 1.05, 1.1, M["bronze"], bevel=0.004)
    for sx_ in (-WALL_T - 0.2, RW + WALL_T):  # side walls (the neighbours' balconies)
        bx("balcony_wall", sx_, sx_ + 0.2, RH, RH + dep, -0.06, CEIL, M["stone"], bevel=0.0)
    if SKY:  # the roof over the terrace's back part (pergola beams)
        for k in range(int(RW / 0.6)):
            x = 0.3 + k * 0.6
            bx("pergola", x - 0.04, x + 0.04, RH, RH + 1.8, CEIL - 0.12, CEIL, M["walnut"], bevel=0.004)
if SKY:  # planted roof terrace beyond the west glass
    for k, (yy, sz) in enumerate(((1.5, 1.8), (5.0, 2.2), (9.0, 1.9), (12.5, 2.1))):
        K.place("potted_plant_02", -2.2, -yy, yaw=k * 70, height=sz)
    bx("roof_terrace", -7.0, -WALL_T, -WALL_T, RH + WALL_T, -0.3, -0.06, M["terrace_stone"], bevel=0.0)


# ---------------------------------------------------------------- the landscape backdrop + sky
BACKDROP_EM = []


def backdrop():
    """A cylinder (radius R) around the room carrying the stitched view photos, seen only by the camera."""
    import bmesh
    R = 140.0
    cx, cy = RW / 2, -RH / 2
    img = bpy.data.images.load(BACKDROP)
    top, bot = 80.0, -62.0  # degrees (make_backdrop.py)
    bm = bmesh.new()
    seg, rings = 256, 48
    uvl = bm.loops.layers.uv.new("UVMap")
    verts = []
    for r in range(rings + 1):
        e = math.radians(top + (bot - top) * r / rings)
        z = EYE + R * math.tan(e)
        row = []
        for s in range(seg + 1):
            hdg = 2 * math.pi * s / seg  # compass heading, clockwise from north
            row.append(bm.verts.new((cx + R * math.sin(hdg), cy + R * math.cos(hdg), z)))
        verts.append(row)
    for r in range(rings):
        for s in range(seg):
            f = bm.faces.new((verts[r][s], verts[r + 1][s], verts[r + 1][s + 1], verts[r][s + 1]))
            for lp, (rr, ss) in zip(f.loops, ((r, s), (r + 1, s), (r + 1, s + 1), (r, s + 1))):
                lp[uvl].uv = (ss / seg, 1 - rr / rings)
    m, N, Ln, b = K.new_mat("backdrop")
    N.remove(b)
    tex = N.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "EXTEND"
    uvn = N.new("ShaderNodeUVMap")
    Ln.new(uvn.outputs[0], tex.inputs["Vector"])
    em = N.new("ShaderNodeEmission")
    # the photos keep their own look whatever the exposure: strength compensates for it
    em.inputs["Strength"].default_value = float(OPTS.get("backdrop", 1.45)) * 2 ** (-SC.view_settings.exposure)
    BACKDROP_EM.append(em)
    Ln.new(tex.outputs["Color"], em.inputs["Color"])
    tr = N.new("ShaderNodeBsdfTransparent")
    lp_ = N.new("ShaderNodeLightPath")
    # visible to camera rays only (through the glass), transparent where the photo fades out
    k = N.new("ShaderNodeMath")
    k.operation = "MULTIPLY"
    Ln.new(tex.outputs["Alpha"], k.inputs[0])
    Ln.new(lp_.outputs["Is Camera Ray"], k.inputs[1])
    mix = N.new("ShaderNodeMixShader")
    Ln.new(k.outputs[0], mix.inputs[0])
    Ln.new(tr.outputs[0], mix.inputs[1])
    Ln.new(em.outputs[0], mix.inputs[2])
    Ln.new(mix.outputs[0], N["Material Output"].inputs["Surface"])
    o = K._obj("backdrop", bm, [m])
    o.visible_shadow = False
    return o


backdrop()

world = bpy.data.worlds.new("sky")
SC.world = world
world.use_nodes = True
WN, WL = world.node_tree.nodes, world.node_tree.links
bg = WN["Background"]
env = WN.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(K.ASSETS["kloppenheim_06_puresky"])
wtc = WN.new("ShaderNodeTexCoord")
wmp = WN.new("ShaderNodeMapping")
wmp.inputs["Rotation"].default_value = (0, 0, math.radians(float(OPTS.get("skyrot", 200))))
WL.new(wtc.outputs["Generated"], wmp.inputs["Vector"])
WL.new(wmp.outputs["Vector"], env.inputs["Vector"])
WL.new(env.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = float(OPTS.get("sky", 1.6))

# low golden sun from the west-south-west (the views' sunset), through the glazing
sun = bpy.data.lights.new("sun", "SUN")
sun.energy = float(OPTS.get("sun", 4.0))
sun.angle = math.radians(1.0)
sun.color = (1.0, 0.82, 0.62)
so = K.link(bpy.data.objects.new("sun", sun))
az, el = math.radians(float(OPTS.get("sunaz", 238))), math.radians(float(OPTS.get("sunel", 18)))
to_sun = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))  # heading az, clockwise from north
so.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()

# warm recessed downlights on a grid in every part of the room
K.STAGE[0] = "lights"
step = 2.2
nx, ny = max(1, round(RW / step)), max(1, round(RH / step))
def clear_light(x, y):
    """Move a downlight off any partition (a light inside a wall lights nothing)."""
    for axis, line, a0, a1 in PARTS_:
        if axis == "y" and a0 - 0.3 < y < a1 + 0.3 and abs(x - line) < 0.45:
            x = line + (0.6 if x >= line else -0.6)
        if axis == "x" and a0 - 0.3 < x < a1 + 0.3 and abs(y - line) < 0.45:
            y = line + (0.6 if y >= line else -0.6)
    return min(max(x, 0.4), RW - 0.4), min(max(y, 0.4), RH - 0.4)


SPOTS_XY = [tuple(sp["at"]) for sp in L["spots"] if 0 < sp["at"][1] < RH]
grid = [((i + 0.5) * RW / nx, (j + 0.5) * RH / ny) for i in range(nx) for j in range(ny)]
for x, y in [clear_light(*p) for p in grid] + [clear_light(sx_ + 0.5, sy_ - 0.5) for sx_, sy_ in SPOTS_XY]:
    if True:
        K.cyl("downlight_trim", x, -y, 0.06, CEIL - 0.012, CEIL - 0.002, M["ceiling"], bevel=0.002)
        K.cyl("downlight", x, -y, 0.042, CEIL - 0.014, CEIL - 0.011, M["downlight"], bevel=0.0)
        sl = bpy.data.lights.new("downlight_spot", "SPOT")
        sl.energy = float(OPTS.get("down", 30))
        sl.color = (1.0, 0.82, 0.6)
        sl.spot_size = math.radians(100)
        sl.spot_blend = 0.8
        sl.shadow_soft_size = 0.05
        o = K.link(bpy.data.objects.new("downlight_spot", sl))
        o.location = (x, -y, CEIL - 0.03)
print(f"built {ROOM} in {time.time() - t0:.1f} s, {len(bpy.data.objects)} objects")


# ---------------------------------------------------------------- 360° cameras at the tour viewpoints
def pano_camera(spot):
    cd = bpy.data.cameras.new("pano_" + spot["id"])
    cd.type = "PANO"
    try:
        cd.panorama_type = "EQUIRECTANGULAR"
    except AttributeError:
        cd.cycles.panorama_type = "EQUIRECTANGULAR"
    cd.clip_start = 0.05
    cd.clip_end = 1000
    co = K.link(bpy.data.objects.new("pano_" + spot["id"], cd))
    x, y = spot["at"]
    co.location = (x, -y, EYE)
    # looks along +Y (north) at rotation (90°, 0, 0); compass bearings turn clockwise = −Z rotation
    co.rotation_euler = (math.radians(90), 0, -math.radians(spot["bearing"]))
    return co


def hero_still():
    """A perspective photograph of the room for the room page, plus where its main glazing sits in the frame."""
    from bpy_extras.object_utils import world_to_camera_view
    h = L["hero"]
    (x, y), (lx, ly) = h["at"], h["look"]
    cam = K.camera("hero", (x, -y, 1.45), (lx, -ly, 1.3), h.get("lens", 16))
    cam.data.sensor_width = 36
    SC.camera = cam
    rx, ry = map(int, str(OPTS.get("still", "2752x1536")).split("x"))
    SC.render.resolution_x, SC.render.resolution_y = rx, ry
    SC.view_settings.exposure = float(OPTS.get("exposure", 0.9)) + h.get("exposure", 0.0)
    for em in BACKDROP_EM:
        em.inputs["Strength"].default_value = float(OPTS.get("backdrop", 1.45)) * 2 ** (-SC.view_settings.exposure)
    bpy.context.view_layer.update()
    win = None
    for g in GLASS:
        if h.get("window") not in (None, "any", g["side"]):
            continue
        line = {"n": 0.0, "s": RH, "w": 0.0, "e": RW}[g["side"]]
        pts = []
        for a in (g["from"], g["to"]):
            for z in (g.get("sill", 0.0), CEIL - 0.04):
                px, py = (a, line) if g["side"] in ("n", "s") else (line, a)
                v = world_to_camera_view(SC, cam, Vector((px, -py, z)))
                if v.z > 0:
                    pts.append((min(max(v.x, 0), 1), min(max(1 - v.y, 0), 1)))
        if len(pts) >= 2:
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            box_ = [round(min(xs), 3), round(min(ys), 3), round(max(xs), 3), round(max(ys), 3)]
            if win is None or (box_[2] - box_[0]) * (box_[3] - box_[1]) > (win[2] - win[0]) * (win[3] - win[1]):
                win = box_
    SC.render.filepath = os.path.join(OUT, f"{ROOM}-hero.png")
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    json.dump({"window": win, "w": rx, "h": ry}, open(os.path.join(OUT, f"{ROOM}-hero.json"), "w"))
    print(f"rendered {ROOM}/hero in {time.time() - t1:.1f} s, window {win}")


if OPTS.get("blend"):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{ROOM}.blend"))
want = set(str(OPTS["spots"]).split(",")) if OPTS.get("spots") else None
if OPTS.get("hero") or (want and "hero" in want):
    hero_still()
    rx, ry = map(int, str(OPTS.get("res", "4096x2048")).split("x"))
    SC.render.resolution_x, SC.render.resolution_y = rx, ry
for spot in L["spots"]:
    if want and spot["id"] not in want:
        continue
    SC.camera = pano_camera(spot)
    # windowless rooms get a little more exposure; the view photos keep their own brightness
    SC.view_settings.exposure = float(OPTS.get("exposure", 0.9)) + spot.get("exposure", 0.0)
    for em in BACKDROP_EM:
        em.inputs["Strength"].default_value = float(OPTS.get("backdrop", 1.45)) * 2 ** (-SC.view_settings.exposure)
    SC.render.filepath = os.path.join(OUT, f"{ROOM}-{spot['id']}.png")
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"rendered {ROOM}/{spot['id']} in {time.time() - t1:.1f} s -> {SC.render.filepath}")
