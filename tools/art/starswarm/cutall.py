# cut every ElevenLabs green-screen sheet for Star Swarm into transparent sprites, split by empty columns
# Sources: the sheets in this folder (saved as .jpg); copy them to /tmp/ss/<name>.png before running.
import numpy as np, sys
from PIL import Image
SHEETS = {'sheet': ['ship', 'squid', 'crab', 'beetle', 'saucer', 'boom'],
          'mobs2': ['drone', 'turret', 'blob', 'rock'],
          'mobs3': ['charger', 'sweeper', 'cloaker', 'spawner'],
          'bosses': ['queen', 'leviathan', 'overmind'],
          'powerups': ['p_spread', 'p_rapid', 'p_laser', 'p_shield', 'p_homing', 'p_slow', 'p_drone', 'p_bomb'],
          'ships': ['striker', 'bulwark', 'phantom', 'wing']}
for sheet, names in SHEETS.items():
    im = np.asarray(Image.open(f'/tmp/ss/{sheet}.png').convert('RGB')).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    k = g - 1.4 * np.maximum(r, b)
    a = np.clip(1 - (k - 60) / (170 - 60), 0, 1)
    out = im.copy(); edge = a < .999; out[..., 1][edge] = np.minimum(g, np.maximum(r, b) * 1.05)[edge]
    rgba = np.dstack([out, a * 255]).astype(np.uint8)
    col = (a > .3).sum(0) > 0
    segs, start = [], None
    for x, v in enumerate(list(col) + [False]):
        if v and start is None: start = x
        if not v and start is not None:
            if segs and start - segs[-1][1] < 3: segs[-1] = (segs[-1][0], x)
            else: segs.append((start, x))
            start = None
    segs = [s for s in segs if s[1] - s[0] > 20]
    print(sheet, segs)
    if len(segs) != len(names): print('  MISMATCH', len(segs), len(names)); continue
    for (x0, x1), n in zip(segs, names):
        rows = np.where((a[:, x0:x1] > .3).sum(1) > 0)[0]
        y0, y1 = rows[0], rows[-1] + 1
        Image.fromarray(rgba[max(0, y0 - 3):y1 + 3, max(0, x0 - 3):x1 + 3]).save(f'/tmp/ss/out/{n}.png')
