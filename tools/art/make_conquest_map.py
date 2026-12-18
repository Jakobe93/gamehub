# Builds the original world map for Conquest: six continents shaped by noise, cut into territories with relaxed
# Voronoi cells, neighbours from shared borders, sea lanes between nearby coasts. Writes js/games/conquest-map.js.
import json, math, random
import numpy as np
from scipy.spatial import Voronoi
from shapely.geometry import Polygon, Point, MultiPolygon, LineString, box
from shapely.ops import unary_union, nearest_points

random.seed(11); np.random.seed(11)
W, H = 1000, 562                                   # 16:9, the same shape as the painted map
CONT = [  # name, centre, radius, territories, colour
    ('Frostmark', (190, 140), 112, 7, '#7dd3fc'),
    ('Sunreach', (195, 425), 92, 5, '#fbbf24'),
    ('Heartlands', (495, 290), 112, 8, '#a3e635'),
    ('Ironpeaks', (805, 125), 98, 6, '#cbd5e1'),
    ('Duskwood', (835, 375), 88, 5, '#c084fc'),
    ('Ember Coast', (540, 478), 66, 5, '#fb7185'),
]
NAMES = {
    'Frostmark': ['Rimeholt', 'Glacier Gate', 'Wolfden', 'Pale Shore', 'Snowcrest', 'Hollow Fjord', 'Icewatch'],
    'Sunreach': ['Dunemoor', 'Goldfield', 'Saltpan', 'Mirage Bay', 'Sunspire'],
    'Heartlands': ['Crossroads', 'Millbrook', 'Greenhaven', 'Stonebridge', 'Old Keep', 'Riverbend', 'Highmeadow', 'Lantern Hill'],
    'Ironpeaks': ['Anvil Rock', 'Forge Hollow', 'Copper Ridge', 'Skyhold', 'Cinder Pass', 'Deepdelve'],
    'Duskwood': ['Shade Hollow', 'Mosswater', 'Owl Reach', 'Thornwood', 'Gloam'],
    'Ember Coast': ['Ashport', 'Lava Steps', 'Red Cove', 'Smoulder', 'Flint Point'],
}
def blob(c, r, seed):
    rng = np.random.default_rng(seed)
    freqs = [2, 3, 4, 5, 7, 9, 13, 17, 23, 31]; am = [0.15, 0.10, 0.07, 0.05, 0.035, 0.025, 0.018, 0.012, 0.008, 0.006]
    ph = rng.uniform(0, 2 * np.pi, len(freqs))
    bays = [(rng.uniform(0, 2 * np.pi), rng.uniform(0.2, 0.32), 0.2) for _ in range(3)] + [(rng.uniform(0, 2 * np.pi), -rng.uniform(0.18, 0.3), 0.11) for _ in range(2)]  # bays cut in, peninsulas stick out
    pts = []
    for k in range(360):
        t = 2 * np.pi * k / 360
        rr = r * (1 + sum(a * np.sin(f * t + p) for f, a, p in zip(freqs, am, ph)))
        for bt, depth, wd in bays: rr *= 1 - depth * np.exp(-((np.angle(np.exp(1j * (t - bt)))) / wd) ** 2)
        pts.append((c[0] + rr * np.cos(t) * 1.15, c[1] + rr * np.sin(t) * 0.85))
    return Polygon(pts).buffer(0)
lands = [blob(c, r, i * 7 + 3) for i, (_, c, r, _, _) in enumerate(CONT)]
for i in range(len(lands)):
    for j in range(i + 1, len(lands)):
        d = lands[i].distance(lands[j])
        assert d > 18, (CONT[i][0], CONT[j][0], d)

def lloyd(poly, n, iters=40):
    minx, miny, maxx, maxy = poly.bounds
    pts = []
    while len(pts) < n:
        p = (random.uniform(minx, maxx), random.uniform(miny, maxy))
        if poly.contains(Point(p)): pts.append(p)
    pts = np.array(pts)
    for _ in range(iters):
        cells = cells_of(pts, poly)
        pts = np.array([[c.centroid.x, c.centroid.y] for c in cells])
    return pts, cells_of(pts, poly)
def cells_of(pts, poly):
    far = np.array([[-3000, -3000], [4000, -3000], [-3000, 4000], [4000, 4000]])
    vor = Voronoi(np.vstack([pts, far]))
    out = []
    for i in range(len(pts)):
        reg = vor.regions[vor.point_region[i]]
        c = Polygon([vor.vertices[v] for v in reg]).intersection(poly)
        if isinstance(c, MultiPolygon): c = max(c.geoms, key=lambda g: g.area)
        out.append(c)
    return out

terrs = []
for ci, (name, c, r, n, col) in enumerate(CONT):
    pts, cells = lloyd(lands[ci], n)
    # order west→east, north→south so ids read naturally
    order = sorted(range(n), key=lambda k: (round(cells[k].centroid.y / 90), cells[k].centroid.x))
    for k, idx in enumerate(order):
        cell = cells[idx].buffer(-1.2, join_style=2)          # a thin gap so borders read as lines
        terrs.append(dict(name=NAMES[name][k], cont=ci, poly=cells[idx], draw=cell))
# neighbours: cells that share a border
for a in terrs: a['adj'] = set()
for i, a in enumerate(terrs):
    for j in range(i + 1, len(terrs)):
        b = terrs[j]
        if a['cont'] != b['cont']: continue
        if a['poly'].buffer(0.6).intersection(b['poly'].buffer(0.6)).length > 0 or a['poly'].buffer(0.6).intersects(b['poly'].buffer(0.6)):
            inter = a['poly'].buffer(0.8).intersection(b['poly'].buffer(0.8)).area
            if inter > 6: a['adj'].add(j); b['adj'].add(i)
# sea lanes between continents whose coasts are close: link the closest pair of territories
SEA = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 5), (2, 3), (2, 4), (2, 5), (3, 4), (4, 5)]
sea = []
for ca, cb in SEA:
    best = None
    for i, a in enumerate(terrs):
        if a['cont'] != ca: continue
        for j, b in enumerate(terrs):
            if b['cont'] != cb: continue
            d = a['poly'].distance(b['poly'])
            if best is None or d < best[0]: best = (d, i, j)
    _, i, j = best
    terrs[i]['adj'].add(j); terrs[j]['adj'].add(i)
    pa, pb = nearest_points(terrs[i]['poly'], terrs[j]['poly'])
    sea.append((i, j, round(pa.x), round(pa.y), round(pb.x), round(pb.y)))
# continent bonuses: bigger and more exposed continents pay more
conts = []
for ci, (name, c, r, n, col) in enumerate(CONT):
    border = sum(1 for t in terrs if t['cont'] == ci and any(terrs[j]['cont'] != ci for j in t['adj']))
    conts.append(dict(name=name, color=col, bonus=max(2, round(n * 0.4 + border * 0.6 - 1))))
def d_of(p):
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in list(p.simplify(0.35).exterior.coords)[:-1]) + 'Z'
out = dict(w=W, h=H,
    continents=conts,
    land=[d_of(l) for l in lands],
    territories=[dict(name=t['name'], cont=t['cont'], d=d_of(t['draw']), x=round(t['poly'].representative_point().x), y=round(t['poly'].representative_point().y), adj=sorted(t['adj'])) for t in terrs],
    sea=sea)
# sanity: connected world, every territory has a neighbour
seen, stack = {0}, [0]
while stack:
    for j in terrs[stack.pop()]['adj']:
        if j not in seen: seen.add(j); stack.append(j)
assert len(seen) == len(terrs), 'map not connected'
js = '// Conquest world map, made by tools/art/make_conquest_map.py: an original map (six continents, 36 territories).\nexport const MAP = ' + json.dumps(out, separators=(',', ':')) + ';\n'
open('/home/claude/gamehub/js/games/conquest-map.js', 'w').write(js)
print(len(js), [(c['name'], c['bonus']) for c in conts], 'sea', sea)
print('min adj', min(len(t['adj']) for t in terrs), 'max', max(len(t['adj']) for t in terrs))
