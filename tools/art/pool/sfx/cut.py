import numpy as np, subprocess
SR = 44100
def load(f):
    raw = subprocess.run(['ffmpeg','-v','quiet','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def save(x, name):
    subprocess.run(['ffmpeg','-v','quiet','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-q:a','4',f'/home/claude/gamehub/assets/sfx/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
def one_shot(f, name, length, skip=0.0, peak=0.89):
    x = load(f); env = np.abs(x)
    s = int(skip * SR); on = s + np.argmax(env[s:] > env[s:].max() * 0.1); a = max(0, on - int(0.004 * SR))
    y = x[a:a + int(length * SR)].copy()
    n = len(y); fade = int(n * 0.45); y[-fade:] *= np.linspace(1, 0, fade) ** 2
    y[:32] *= np.linspace(0, 1, 32)
    y *= peak / max(1e-6, np.abs(y).max())
    save(y, name); return len(y) / SR
for src, name, L in [('cue3.mp3','pool-cue1',0.35), ('cue2.mp3','pool-cue2',0.12), ('brk3.mp3','pool-break',1.7),
                     ('click1.mp3','pool-hit1',0.2), ('click2.mp3','pool-hit2',0.2), ('click3.mp3','pool-hit3',0.2), ('click4.mp3','pool-hit4',0.2),
                     ('rail2.mp3','pool-rail1',0.22), ('rail3.mp3','pool-rail2',0.22), ('rail4.mp3','pool-rail3',0.22),
                     ('pot1.mp3','pool-pot1',1.8), ('pot3.mp3','pool-pot2',1.8)]:
    print(name, round(one_shot(src, name, L), 2))
# the rolling loop: a steady stretch of the felt rumble, its ends crossfaded so it repeats without a seam
x = load('roll2.mp3'); seg = x[int(1.3*SR):int(4.6*SR)].copy(); xf = int(0.35*SR)
body = seg[:-xf].copy(); body[:xf] = body[:xf] * np.linspace(0,1,xf) + seg[-xf:] * np.linspace(1,0,xf)
body *= 0.25 / max(1e-6, np.sqrt((body**2).mean()))
body = np.clip(body, -0.95, 0.95); save(body, 'pool-roll'); print('pool-roll', round(len(body)/SR, 2))
