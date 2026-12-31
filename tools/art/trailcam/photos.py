# Fetches the Trail Cam's photos from the public AMMonitor set, takes the camera maker's strip and badge off, and crops each to
# its animal. Add a line to photos.txt and to PHOTOS in js/games/loonlake-wild.js for a new one, then: python3 photos.py
import io, os, urllib.request as R
from PIL import Image, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../assets/loonlake/wild/'); FROM = 'https://storage.googleapis.com/public-datasets-lila/ammonitor-camera-traps/'
for line in open(os.path.join(HERE, 'photos.txt')):
    if line[0] == '#' or not line.strip(): continue
    left, src = line.strip().split(' | ' if ' | ' in line else '|', 1); key, *at = left.split()
    if os.path.exists(OUT + key + '.webp'): continue
    m = Image.open(io.BytesIO(R.urlopen(FROM + R.quote(src.strip()), timeout=90).read())).convert('RGB'); w, h = m.size; cx, cy, z = map(float, at) if at else (.5, .5, 1)
    top = h * .05 if key == 'oops15' else 0; low = h * (1 - (.118 if w / h > 1.5 else .086)); high = min(low - top, w * .75 * z); wide = high * 4 / 3
    x = min(max(0, cx * w - wide / 2), w - wide); y = min(max(top, top + cy * h - high / 2), low - high)
    ImageOps.autocontrast(m.crop((int(x), int(y), int(x + wide), int(y + high))).resize((720, 540), Image.LANCZOS), cutoff=(.2, .4), preserve_tone=True).save(OUT + key + '.webp', quality=62, method=6); print(key)
