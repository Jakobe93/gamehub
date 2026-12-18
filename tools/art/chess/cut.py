import numpy as np, sys
from PIL import Image
from scipy import ndimage
for name, col in (('ivory','w'),('ebony','b')):
    im = np.asarray(Image.open(f'/tmp/pc/{name}.png').convert('RGB')).astype(np.float32)
    r,g,b = im[...,0],im[...,1],im[...,2]
    k = g - np.maximum(r,b)
    a = np.clip(1 - (k-25)/(90-25), 0, 1)
    out = im.copy(); out[...,1] = np.minimum(g, np.maximum(r,b)*1.02)
    rgba = np.dstack([out, a*255]).astype(np.uint8)
    mask = a > .5
    lab, n = ndimage.label(mask)
    objs = [(s, (lab[s]>0).sum()) for s in ndimage.find_objects(lab)]
    objs = [s for s,c in objs if c > 2000]
    objs.sort(key=lambda s: s[1].start)
    assert len(objs)==6, len(objs)
    kingh = objs[0][0].stop - objs[0][0].start
    S=256
    for s, p in zip(objs, 'KQRBNP'):
        y0,y1,x0,x1 = s[0].start-2, s[0].stop+2, s[1].start-2, s[1].stop+2
        crop = Image.fromarray(rgba[y0:y1, x0:x1])
        w,h = crop.size; th = S*0.95*((h/kingh)**0.55); nh = round(th); nw = round(w*th/h)
        if nw > S*0.96: f = S*0.96/nw; nw, nh = round(nw*f), round(nh*f)
        crop = crop.resize((nw,nh), Image.LANCZOS)
        cell = Image.new('RGBA',(S,S),(0,0,0,0))
        cell.paste(crop, ((S-nw)//2, S-nh-int(S*0.02)), crop)
        cell.save(f'/tmp/pc/out/{col}{p}.png')
    print(name, kingh)
