import numpy as np
# Sources: the sheets in this folder (saved as .jpg); copy them to /tmp/ss/<name>.png before running.
from PIL import Image
from scipy import ndimage
im = np.asarray(Image.open('/tmp/ss/bosses.png').convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
k = g - 1.4 * np.maximum(r, b); a = np.clip(1 - (k - 60) / 110, 0, 1)
out = im.copy(); edge = a < .999; out[..., 1][edge] = np.minimum(g, np.maximum(r, b) * 1.05)[edge]
colsum = (a > .3).sum(0)
cuts = [380 + int(np.argmin(colsum[380:480])), 800 + int(np.argmin(colsum[800:900]))]
print('cuts', cuts, colsum[cuts])
bounds = [(0, cuts[0]), (cuts[0], cuts[1]), (cuts[1], im.shape[1])]
for (x0, x1), n in zip(bounds, ['queen', 'leviathan', 'overmind']):
    sub = a[:, x0:x1].copy()
    lab, cnt = ndimage.label(sub > .05)
    sizes = ndimage.sum(np.ones_like(sub), lab, range(1, cnt + 1))
    # keep the main body and anything big near it; drop slivers of the neighbour that cross the cut
    keep = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.02]
    m = np.isin(lab, keep); sub = sub * m
    rgba = np.dstack([out[:, x0:x1], sub * 255]).astype(np.uint8)
    ys, xs = np.where(sub > .3)
    Image.fromarray(rgba[ys.min() - 2:ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]).save(f'/tmp/ss/out/{n}.png')
    print(n, xs.max() - xs.min(), ys.max() - ys.min())
