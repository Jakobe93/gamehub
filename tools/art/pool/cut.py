import numpy as np
from PIL import Image
im = np.asarray(Image.open('cues.png').convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
k = g - 1.4 * np.maximum(r, b)
a = np.clip(1 - (k - 60) / 110, 0, 1)
desp = a < 0.999
g2 = np.where(desp, np.minimum(g, np.maximum(r, b)), g)
out = np.dstack([r, g2, b, a * 255]).clip(0, 255).astype(np.uint8)
rows = np.where((a > 0.5).sum(1) > 20)[0]
segs, s0 = [], rows[0]
for p, q in zip(rows, rows[1:]):
    if q - p > 3: segs.append((s0, p + 1)); s0 = q
segs.append((s0, rows[-1] + 1)); print(segs)
for i, (y0, y1) in enumerate(segs):
    cols = np.where((a[y0:y1] > 0.5).sum(0) > 0)[0]
    t = Image.fromarray(out[max(0, y0 - 2):y1 + 2, cols[0]:cols[-1] + 1])
    t.save(f'/home/claude/gamehub/assets/pool/cue{i + 1}.png'); print(t.size)
