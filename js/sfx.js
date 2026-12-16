// Sound effects made on the fly with Web Audio (no sound files), plus a buzz on phones.
let ctx = null, muted = false;
try { muted = localStorage.getItem('gn.muted') === '1'; } catch { }
export const isMuted = () => muted;
export function setMuted(m) { muted = m; try { localStorage.setItem('gn.muted', m ? '1' : '0'); } catch { } }

function ac() {
  if (muted || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => { });
  return ctx;
}
function noise(c, dur) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b; return s;
}
function env(c, node, t, peak, attack, decay) {
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  node.connect(g); g.connect(c.destination); return g;
}
function tone(c, freq, t, dur, type = 'sine', peak = 0.15) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); env(c, o, t, peak, 0.005, dur); o.start(t); o.stop(t + dur + 0.05); return o; }
function swish(c, t, peak = 0.22, dur = 0.09, freq = 2400) {
  const n = noise(c, dur + 0.05), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * 0.4, t + dur); f.Q.value = 0.9;
  n.connect(f); env(c, f, t, peak, 0.01, dur); n.start(t); n.stop(t + dur + 0.05);
}

const SOUNDS = {
  card: c => swish(c, c.currentTime),
  deal: (c, n = 3) => { for (let k = 0; k < Math.min(n, 8); k++) swish(c, c.currentTime + k * 0.065, 0.16, 0.07, 2600 + Math.random() * 600); },
  chip: c => { const t = c.currentTime; tone(c, 2100, t, 0.06, 'triangle', 0.12); tone(c, 2650, t + 0.045, 0.08, 'triangle', 0.1); },
  dice: c => { const t = c.currentTime; for (let k = 0; k < 6; k++) { const tt = t + k * 0.05 + Math.random() * 0.02; const n = noise(c, 0.03), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; n.connect(f); env(c, f, tt, 0.3, 0.002, 0.03); n.start(tt); n.stop(tt + 0.05); } },
  move: c => { const t = c.currentTime; tone(c, 180, t, 0.08, 'sine', 0.25); swish(c, t, 0.06, 0.05, 900); },
  turn: c => { const t = c.currentTime; tone(c, 880, t, 0.12, 'sine', 0.09); tone(c, 1320, t + 0.09, 0.16, 'sine', 0.08); },
  win: c => { const t = c.currentTime; [523, 659, 784, 1047].forEach((f, k) => tone(c, f, t + k * 0.11, 0.3, 'triangle', 0.12)); },
  bad: c => { const t = c.currentTime; tone(c, 160, t, 0.25, 'sawtooth', 0.07); tone(c, 120, t + 0.12, 0.3, 'sawtooth', 0.06); },
  flip: c => swish(c, c.currentTime, 0.12, 0.06, 3500),
  tick: c => tone(c, 1500, c.currentTime, 0.03, 'square', 0.04),
};
export function sfx(name, arg) { const c = ac(); if (c && SOUNDS[name]) try { SOUNDS[name](c, arg); } catch { } }
export function buzz(pattern = 40) { if (!muted && navigator.vibrate) try { navigator.vibrate(pattern); } catch { } }
