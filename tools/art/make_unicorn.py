# Unicorn-shaped cribbage board: trace the ElevenLabs unicorn (painted on a green screen), keep its outline as the board's
# shape, and run the peg track around the inside of the outline (thin parts like legs and horn are left as decoration).
# Writes js/games/cribbage-unicorn.js and assets/cribbage/unicorn-board.jpg.  Run from tools/art: python3 make_unicorn.py
import json, sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage import measure
from shapely.geometry import Polygon, Point, LineString
im = Image.open('unicorn-src.png').convert('RGB'); a = np.asarray(im).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
green = (g - np.maximum(r, b)) > 70
mask = ~green
mask = ndimage.binary_opening(mask, iterations=2)
lab, n = ndimage.label(mask); sizes = ndimage.sum(mask, lab, range(1, n + 1)); mask = lab == (1 + int(np.argmax(sizes)))
mask = ndimage.binary_fill_holes(mask)
ys, xs = np.where(mask); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
W_IMG = x1 - x0 + 1
def build(scale, pad=14):
    cs = measure.find_contours(np.pad(mask, 1).astype(float), 0.5); c = max(cs, key=len)
    pts = [((p[1] - 1 - x0) * scale + pad, (p[0] - 1 - y0) * scale + pad) for p in c]
    poly = Polygon(pts).buffer(0).simplify(0.4)
    return poly
INSET = 32
def track_ring(poly):
    core = poly.buffer(-INSET, quad_segs=16)
    if core.geom_type == 'MultiPolygon': core = max(core.geoms, key=lambda q: q.area)
    core = core.buffer(-44, quad_segs=16).buffer(44, quad_segs=16)      # round off tight corners so lanes stay clean
    if core.geom_type == 'MultiPolygon': core = max(core.geoms, key=lambda q: q.area)
    return Polygon(core.exterior)
# pick the scale whose track is about 1300 long (hole spacing ~9)
lo, hi = 0.3, 1.2
for _ in range(30):
    mid = (lo + hi) / 2; L = track_ring(build(mid)).exterior.length
    if L < 1300: lo = mid
    else: hi = mid
scale = (lo + hi) / 2; poly = build(scale); ring = track_ring(poly)
print('scale', round(scale, 3), 'track', round(ring.exterior.length), file=sys.stderr)
def resample(r, step):
    ls = LineString(r.coords); L = ls.length; k = int(L / step)
    return np.array([[ls.interpolate(i * L / k).x, ls.interpolate(i * L / k).y] for i in range(k)])
pts = resample(ring.exterior, 1.5)
for _ in range(80): pts = (np.roll(pts, 1, 0) + 2 * pts + np.roll(pts, -1, 0)) / 4
area = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
if area < 0: pts = pts[::-1]
# start at the bottom of the belly
cx = Polygon(pts).centroid.x
k0 = int(np.argmin([abs(p[0] - cx) + (0 if p[1] > Polygon(pts).centroid.y else 1e6) for p in pts])); pts = np.roll(pts, -k0, 0)
seg = np.linalg.norm(np.roll(pts, -1, 0) - pts, axis=1); s_at = np.concatenate([[0], np.cumsum(seg)[:-1]]); P = seg.sum()
tang = np.roll(pts, -1, 0) - np.roll(pts, 1, 0); tang /= np.linalg.norm(tang, axis=1)[:, None]
norm = np.stack([tang[:, 1], -tang[:, 0]], 1)
if Polygon(pts).contains(Point(*(pts[0] + norm[0] * 5))): norm = -norm
def at(s, d):
    s %= P; i = int(np.searchsorted(s_at, s, side='right') - 1); t = (s - s_at[i]) / seg[i]
    p = pts[i] * (1 - t) + pts[(i + 1) % len(pts)] * t; nv = norm[i] * (1 - t) + norm[(i + 1) % len(pts)] * t; nv /= np.linalg.norm(nv)
    return p + nv * d
GAP, START = 0.9, 34
sp = (P - START - 14) / (119 + 23 * GAP)
track = {}
for nl in (2, 3):
    offs = [(nl - 1 - l - (nl - 1) / 2) * 12.5 for l in range(nl)]
    lanes = []
    for d in offs:
        hs = [at(16, d)] + [at(START + (k + (k // 5) * GAP) * sp, d) for k in range(120)]
        lanes.append([[round(float(x), 1), round(float(y), 1)] for x, y in hs])
    edge = lambda d: 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in (at(s, d) for s in np.arange(0, P, 3))) + 'Z'
    track[nl] = dict(lanes=lanes, fin=[round(float(v), 1) for v in at(0, 0)], outer=edge(offs[0] + 8.5), inner=edge(offs[-1] - 8.5),
                     seps=[edge((offs[l] + offs[l + 1]) / 2) for l in range(nl - 1)])
    out_min = min(poly.exterior.distance(Point(*at(s, offs[0] + 8.5))) for s in np.arange(0, P, 4))
    hole_min = min(np.linalg.norm(np.array(lanes[-1][k + 1]) - np.array(lanes[-1][k])) for k in range(1, 120))
    print('lanes', nl, 'outer edge min distance to outline', round(out_min, 1), 'inner lane min hole gap', round(hole_min, 1), 'spacing', round(sp, 2), file=sys.stderr)
minx, miny, maxx, maxy = poly.bounds
W, H = int(maxx + 14), int(maxy + 14)
outline = 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in poly.exterior.coords) + 'Z'
# the painting, cropped to the unicorn, with the green replaced by pink and the edge despilled
img = a.copy(); img[..., 1] = np.minimum(g, np.maximum(r, b) * 1.02 + 6)
soft = ndimage.gaussian_filter((mask & ~green).astype(float), 1.2)[..., None]   # green pockets inside the outline turn pink too
img = img * soft + np.array([251, 207, 232]) * (1 - soft)
crop = Image.fromarray(img.clip(0, 255).astype(np.uint8)).crop((x0, y0, x1 + 1, y1 + 1))
cw = int(round(W_IMG * scale * 2)); crop = crop.resize((cw, int(round(crop.size[1] * cw / crop.size[0]))), Image.LANCZOS)
crop.save('../../assets/cribbage/unicorn-board.jpg', quality=86)
js = ('// Generated by tools/art/make_unicorn.py: the unicorn-shaped board (outline traced from the ElevenLabs painting)\n'
      '// and its peg track, which runs around the inside of the outline. Lanes are offsets of one centre line.\n'
      f'export const UNI = {json.dumps(dict(w=W, h=H, outline=outline, img=[14, 14, round(W_IMG * scale, 1), round(crop.size[1] / 2, 1)], track=track), separators=(",", ":"))};\n')
open('../../js/games/cribbage-unicorn.js', 'w').write(js)
print('board', W, H, file=sys.stderr)
