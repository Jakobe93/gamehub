# Reads a Stormglass sea map and prints which parts a ship can sail: one hex row per line of a 64 x 36 grid (1 = open water).
# python3 tools/art/sea_chart.py assets/stormglass/v_sea.webp [check.png]
import sys
import numpy as np
from PIL import Image

W, H = 64, 36
im = Image.open(sys.argv[1]).convert('RGB').resize((W * 16, H * 16))
p = np.asarray(im).astype(int)
r, g, b = p[..., 0], p[..., 1], p[..., 2]
wet = (b > r + 45) & (g > r + 10) & (b > 70)
share = wet.reshape(H, 16, W, 16).mean((1, 3))
sea = share > .8
if len(sys.argv) > 2:
    q = p.copy()
    q[np.kron(~sea, np.ones((16, 16), bool))] = q[np.kron(~sea, np.ones((16, 16), bool))] // 2 + [110, 0, 0]
    Image.fromarray(q.clip(0, 255).astype('uint8')).save(sys.argv[2])
print(' '.join(f'{int("".join("1" if c else "0" for c in row), 2):016x}' for row in sea))
