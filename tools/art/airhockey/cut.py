import numpy as np
from PIL import Image
im = np.asarray(Image.open('/tmp/ah/sheet.png').convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
k = g - 1.4 * np.maximum(r, b); a = np.clip(1 - (k - 60) / 110, 0, 1)
out = im.copy(); edge = a < .999; out[..., 1][edge] = np.minimum(g, np.maximum(r, b) * 1.05)[edge]
rgba = np.dstack([out, a * 255]).astype(np.uint8)
col = (a > .3).sum(0) > 0; segs, s0 = [], None
for x, v in enumerate(list(col) + [False]):
    if v and s0 is None: s0 = x
    if not v and s0 is not None: segs.append((s0, x)); s0 = None
segs = [s for s in segs if s[1] - s[0] > 20]; print(segs)
for (x0, x1), n in zip(segs, ['m_red', 'm_blue', 'm_green', 'm_gold', 'puck', 'puck_pink']):
    rows = np.where((a[:, x0:x1] > .3).sum(1) > 0)[0]
    Image.fromarray(rgba[rows[0] - 2:rows[-1] + 3, x0 - 2:x1 + 2]).save(f'/tmp/ah/{n}.png')
