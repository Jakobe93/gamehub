# Packs the renders for the game: python3 pack.py <renders>. Writes whichever of the board, the discs and the covers are rendered there.
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
R = sys.argv[1]; TOP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); A = TOP + '/assets/reversi/'
TEX = os.environ.get('RV_TEX', '/tmp/rvtex')
os.makedirs(A, exist_ok=True)
if os.path.exists(f'{R}/board.png'): Image.open(f'{R}/board.png').convert('RGB').resize((1200, 1200), Image.LANCZOS).save(A + 'board.webp', quality=84, method=6)

if os.path.exists(f'{R}/d12.png'):
    N, PX = 13, 208
    fade = Image.new('L', (PX, PX), 0); ImageDraw.Draw(fade).rectangle((9, 9, PX - 10, PX - 10), fill=255); fade = fade.filter(ImageFilter.GaussianBlur(4))   # a long shadow ends softly, not at the edge
    sheet = Image.new('RGBA', (N * PX, PX))
    for k in range(N):
        d = Image.open(f'{R}/d{k:02}.png').convert('RGBA').resize((PX, PX), Image.LANCZOS); r, g, b, al = d.split()
        d = Image.merge('RGBA', (r.point(lambda v: min(255, v * 1.11)), g.point(lambda v: min(255, v * 1.07)), b, al))   # a little warmer: ivory, not grey
        d.putalpha(ImageChops.multiply(d.getchannel('A'), fade)); sheet.paste(d, (k * PX, 0))
    sheet.save(A + 'discs.webp', quality=88, alpha_quality=90, method=6)

t = Image.open(f'{TEX}/dark_wood_d.jpg').convert('RGB').resize((1400, 1400), Image.LANCZOS).crop((0, 200, 1400, 1075))
t = ImageEnhance.Color(ImageEnhance.Brightness(t).enhance(.95)).enhance(.8).filter(ImageFilter.GaussianBlur(1.2))
pool = Image.new('L', t.size, 60); ImageDraw.Draw(pool).ellipse((180, -120, 1220, 800), fill=255); pool = pool.filter(ImageFilter.GaussianBlur(170))
Image.composite(t, Image.new('RGB', t.size, (9, 6, 5)), pool).save(A + 'table.webp', quality=66, method=6)

for name, size in (('reversi', (314, 354)), ('wide-reversi', (1280, 720))):
    if os.path.exists(f'{R}/{name}.png'): Image.open(f'{R}/{name}.png').convert('RGB').resize(size, Image.LANCZOS).save(f'{TOP}/assets/covers/{name}.webp', quality=82, method=6)
for f in sorted(os.listdir(A)): print(f, os.path.getsize(A + f) // 1024, 'KB')
