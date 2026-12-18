# Builds the Lake Superior board art: the real shoreline (Natural Earth 1:10m, public domain) placed on the board,
# and stacked depth bands. The bands are drawn from distance-to-shore shaped by where the lake is really deep
# (the eastern basin north of Munising is deepest, the far west and Thunder Bay are shallow): an artistic
# bathymetry, not survey data.
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import shape, Polygon, MultiPolygon
from skimage import measure

g = shape(json.load(open('superior.json')))
LAT0 = 47.7
kx = math.cos(math.radians(LAT0))
minx, miny, maxx, maxy = g.bounds
BOX = dict(x=130, y=74, w=400)                     # where the lake sits on the 640×420 board
sc = BOX['w'] / ((maxx - minx) * kx)
def P(lon, lat): return (BOX['x'] + (lon - minx) * kx * sc, BOX['y'] + (maxy - lat) * sc)
def unP(x, y): return (minx + (x - BOX['x']) / sc / kx, maxy - (y - BOX['y']) / sc)
proj = Polygon([P(*c) for c in g.exterior.coords], [[P(*c) for c in r.coords] for r in g.interiors])
H_lake = (maxy - miny) * sc
print('lake box', proj.bounds, 'height', round(H_lake, 1), file=sys.stderr)

# ---- depth field on a raster (4 px per board px)
R = 4
x0, y0, x1, y1 = proj.bounds
W, H = int((x1 - x0 + 4) * R), int((y1 - y0 + 4) * R)
ox, oy = x0 - 2, y0 - 2
img = Image.new('L', (W, H), 0); d = ImageDraw.Draw(img)
d.polygon([((x - ox) * R, (y - oy) * R) for x, y in proj.exterior.coords], fill=255)
for r in proj.interiors: d.polygon([((x - ox) * R, (y - oy) * R) for x, y in r.coords], fill=0)
mask = np.array(img) > 127
dist = ndimage.distance_transform_edt(mask) / R            # board px to the nearest shore
yy, xx = np.mgrid[0:H, 0:W]
bx, by = xx / R + ox, yy / R + oy
lon, lat = unP(bx, by)
def gauss(lo, la, s_lo, s_la): return np.exp(-(((lon - lo) / s_lo) ** 2 + ((lat - la) / s_la) ** 2))
# how deep each part of the lake can get (0..1): deepest trough in the east-central basin, a deep central basin,
# a shallower western arm, shallow bays
basin = (0.30 + 0.70 * gauss(-86.8, 47.45, 1.6, 0.55) + 0.55 * gauss(-88.6, 47.75, 1.3, 0.5)
         + 0.25 * gauss(-90.3, 47.4, 1.0, 0.4) - 0.35 * gauss(-89.0, 48.55, 0.5, 0.25) - 0.3 * gauss(-84.9, 46.6, 0.4, 0.3))
rng = np.random.default_rng(7)
noise = sum(ndimage.gaussian_filter(rng.standard_normal((H, W)), s * R) * w for s, w in [(16, 34), (7, 22), (3.5, 6), (2, 1.2)])
noise = noise / np.abs(noise).max()
shelf = np.clip(dist / 22, 0, 1) ** 0.8                    # depth grows away from shore, then levels off
depth = shelf * np.clip(basin, 0.12, 1.4) * (1 + 0.32 * noise) + 0.1 * noise * np.clip(dist / 8, 0, 1)
depth[~mask] = -1
depth = ndimage.gaussian_filter(depth, 1.2 * R) * mask + (~mask) * -1

LEVELS = [0.09, 0.24, 0.40, 0.57, 0.76, 0.97]                   # five steps below the shore layer
def contour_paths(level):
    cs = measure.find_contours(np.pad(depth, 1, constant_values=-1), level)
    polys = []
    for c in cs:
        pts = [((p[1] - 1) / R + ox, (p[0] - 1) / R + oy) for p in c]
        if len(pts) < 8: continue
        pg = Polygon(pts)
        if not pg.is_valid: pg = pg.buffer(0)
        if pg.area < 6: continue                           # drop specks
        polys.append(pg)
    # nested rings become holes (even-odd fill does that for us)
    return polys
def d_of(pg, tol=0.35):
    out = ''
    geoms = pg.geoms if isinstance(pg, MultiPolygon) else [pg]
    for gg in geoms:
        gg = gg.simplify(tol)
        for ring in [gg.exterior, *gg.interiors]:
            c = list(ring.coords)
            if len(c) < 4: continue
            out += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in c[:-1]) + 'Z'
    return out

layers = [d_of(proj, 0.25)]
for lv in LEVELS:
    ds = ''.join(d_of(pg) for pg in contour_paths(lv))
    layers.append(ds)
    print('level', lv, 'chars', len(ds), file=sys.stderr)
json.dump({'layers': layers, 'box': [round(v, 1) for v in proj.bounds]}, open('lake-art.json', 'w'))
