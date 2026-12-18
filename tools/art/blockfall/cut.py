# cut the eight gem blocks: background = near-pure green pixels connected to the image border (keeps the green gem solid)
import numpy as np
from PIL import Image
from scipy import ndimage
im = np.asarray(Image.open('/tmp/bf/blocks.png').convert('RGB')).astype(np.int32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
near = (g > 170) & (r < 90) & (b < 90)
lab, n = ndimage.label(near)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border))
alpha = ndimage.gaussian_filter((~bg).astype(float), 0.7)
cols = np.where((~bg).sum(0) > 0)[0]
segs, s0 = [], cols[0]
for a, c in zip(cols, cols[1:]):
    if c - a > 3: segs.append((s0, a + 1)); s0 = c
segs.append((s0, cols[-1] + 1)); print(segs)
rgba = np.dstack([im.astype(np.uint8), (alpha * 255).astype(np.uint8)])
for k, (x0, x1) in enumerate(segs):
    rows = np.where((~bg[:, x0:x1]).sum(1) > 0)[0]
    tile = Image.fromarray(rgba[rows[0]:rows[-1] + 1, x0:x1]).resize((96, 96), Image.LANCZOS)
    tile.save(f'/home/claude/gamehub/assets/blockfall/b{k + 1}.png')
