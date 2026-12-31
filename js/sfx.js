// Sound effects: recorded samples (made with ElevenLabs) with Web Audio fallbacks made on the fly, plus a buzz on phones.
let ctx = null, muted = false;
try { muted = localStorage.getItem('gn.muted') === '1'; } catch { }
export const isMuted = () => muted;
export const audio = () => ac();   // for a game that plays its own notes; null while muted
export function setMuted(m) { muted = m; try { localStorage.setItem('gn.muted', m ? '1' : '0'); } catch { } }

function ac() {
  if (muted || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state !== 'running') ctx.resume().catch(() => { });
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
  payout: c => { const t = c.currentTime; [0, .06, .12].forEach(k => { tone(c, 2100, t + k, 0.06, 'triangle', 0.1); tone(c, 2650, t + k + 0.03, 0.08, 'triangle', 0.08); }); },
  alarm: c => { const t = c.currentTime; for (let k = 0; k < 2; k++) { tone(c, 520, t + k * .45, .35, 'sawtooth', .07); tone(c, 780, t + k * .45 + .12, .25, 'sawtooth', .05); } },
  zap: c => { const t = c.currentTime; tone(c, 1400, t, .08, 'square', .08); tone(c, 140, t + .05, .2, 'triangle', .2); },
  taskdone: c => { const t = c.currentTime; [660, 880, 1175].forEach((f, k) => tone(c, f, t + k * .08, .14, 'triangle', .12)); },
  spin: c => { for (let k = 0; k < 24; k++) tone(c, 1900, c.currentTime + k * (0.05 + k * 0.004), 0.02, 'square', 0.025); },
  domino: c => { const t = c.currentTime; tone(c, 1200, t, 0.05, 'triangle', 0.2); swish(c, t, 0.1, 0.04, 1800); },
  shuffle: (c) => { for (let k = 0; k < 10; k++) swish(c, c.currentTime + k * 0.05, 0.1, 0.05, 3000); },
  // naval: incoming shell whistle, explosion, water splash, sonar ping, torpedo run
  whistle: c => { const t = c.currentTime, o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.32); env(c, o, t, 0.05, 0.02, 0.32); o.start(t); o.stop(t + 0.4); },
  boom: (c, big) => {
    const t = c.currentTime + 0.3, d = big ? 1.4 : 0.8;
    const n = noise(c, d + 0.1), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(big ? 1400 : 1800, t); f.frequency.exponentialRampToValueAtTime(80, t + d);
    n.connect(f); env(c, f, t, big ? 0.9 : 0.6, 0.005, d); n.start(t); n.stop(t + d + 0.1);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.5); env(c, o, t, big ? 0.7 : 0.5, 0.005, 0.5); o.start(t); o.stop(t + 0.6);
    if (big) [0.25, 0.5].forEach(k => { const m = noise(c, 0.5), g = c.createBiquadFilter(); g.type = 'lowpass'; g.frequency.value = 700; m.connect(g); env(c, g, t + k, 0.35, 0.005, 0.45); m.start(t + k); m.stop(t + k + 0.5); });
  },
  splash: c => {
    const t = c.currentTime + 0.3, n = noise(c, 0.7), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3500, t + 0.25); f.Q.value = 0.6;
    n.connect(f); env(c, f, t, 0.4, 0.01, 0.6); n.start(t); n.stop(t + 0.7);
  },
  // Star Swarm: a short burst for small explosions, a rising chime for power-ups
  pop: c => { const t = c.currentTime, n = noise(c, 0.18), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.16); n.connect(f); env(c, f, t, 0.22, 0.003, 0.15); n.start(t); n.stop(t + 0.2); },
  // Air Hockey: a hard plastic clack for mallet hits and a duller knock off the rails (louder for harder hits)
  clack: (c, n = 3) => { const t = c.currentTime; tone(c, 1700 + n * 60, t, 0.035, 'square', 0.03 + n * 0.012); const s = noise(c, 0.05), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500; s.connect(f); env(c, f, t, 0.1 + n * 0.03, 0.001, 0.04); s.start(t); s.stop(t + 0.06); },
  tock: (c, n = 2) => { const t = c.currentTime; tone(c, 420, t, 0.05, 'triangle', 0.05 + n * 0.02); },
  power: c => { const t = c.currentTime; [660, 990, 1320].forEach((f, k) => tone(c, f, t + k * 0.05, 0.12, 'square', 0.05)); },
  ping: c => { const t = c.currentTime; [0, 0.45].forEach((k, j) => tone(c, 1320, t + k, 0.9, 'sine', j ? 0.05 : 0.12)); },
  torpedo: c => { const t = c.currentTime, n = noise(c, 0.9), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1600, t + 0.8); n.connect(f); env(c, f, t, 0.25, 0.2, 0.7); n.start(t); n.stop(t + 0.95); },
};
// Recorded sounds (made with ElevenLabs) take over from the synthesized ones once loaded
import { asset } from './assets.js';
const SAMPLES = { card: 'card', chip: 'chip', payout: 'payout', shuffle: 'shuffle', ping: 'sonar', win: 'win',
  dice: 'dice', spin: 'roulette', move: 'piece', domino: 'domino', turn: 'turn', bad: 'lose',
  whistle: 'cannon', boom: 'explosion', splash: 'splash', torpedo: 'torpedo', sink: 'sink',
  alarm: 'alarm', zap: 'zap', taskdone: 'taskdone' };
const buffers = {}; let loading = false;
function loadSamples(c) {
  if (loading) return; loading = true;
  for (const f of new Set(Object.values(SAMPLES))) {
    fetch(asset(`assets/sfx/${f}.mp3`)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => c.decodeAudioData(b)).then(buf => { buffers[f] = buf; }).catch(() => { });
  }
}
function playSample(c, f, { rate = 1, vol = 1, at = 0 } = {}) {
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buffers[f]; src.playbackRate.value = rate; g.gain.value = vol;
  src.connect(g); g.connect(c.destination); src.start(c.currentTime + at);
}
const VOL = { card: 0.55, chip: 0.6, payout: 0.6, shuffle: 0.55, sonar: 0.5, win: 0.55, dice: 0.6, roulette: 0.5, piece: 0.45, domino: 0.5, turn: 0.35, lose: 0.4,
  cannon: 0.5, explosion: 0.55, splash: 0.5, torpedo: 0.5, sink: 0.5, alarm: 0.45, zap: 0.55, taskdone: 0.45 };
const STEADY = new Set(['win', 'sonar', 'turn', 'lose', 'roulette', 'alarm', 'taskdone']); // keep these at their recorded pitch
export function sfx(name, arg) {
  const c = ac(); if (!c) return;
  loadSamples(c);
  const f = SAMPLES[name];
  if (name === 'deal' && buffers.card) { for (let k = 0; k < Math.min(arg || 3, 8); k++) playSample(c, 'card', { rate: 0.94 + Math.random() * 0.12, vol: VOL.card, at: k * 0.07 }); return; }
  if (f && buffers[f]) {
    try { playSample(c, f, { rate: STEADY.has(f) ? 1 : 0.94 + Math.random() * 0.12, vol: VOL[f] }); if (name === 'boom' && arg && buffers.sink) playSample(c, 'sink', { vol: VOL.sink, at: 0.7 }); } catch { }
    return;
  }
  if (SOUNDS[name]) try { SOUNDS[name](c, arg); } catch { }
}
export function buzz(pattern = 40) { if (!muted && navigator.vibrate) try { navigator.vibrate(pattern); } catch { } }
// warm up audio on the first tap so the recorded sounds are ready when play starts
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { const c = ac(); if (c) loadSamples(c); }, { once: true });
  // iPhones only let sound start from the end of a tap, and stop it again after a call or a locked screen
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, () => { if (ctx?.state !== 'running') ac(); }, { capture: true, passive: true });
}

// A game's own recorded sounds (pool's, for now), loaded on first use. playSound returns false until the file has
// loaded, so the caller can play a made-up stand-in for that first moment; muted counts as played.
const named = {}, loads = {};
function loadNamed(c, n) {
  if (named[n]) return; named[n] = 'loading';
  loads[n] = fetch(asset(`assets/sfx/${n}.mp3`)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => c.decodeAudioData(b)).then(buf => { if (named[n] === 'loading') named[n] = buf; }).catch(() => { named[n] = 'failed'; });
}
// for a game that places long recordings itself: wait for them, then take them
export const soundsReady = names => { preloadSounds(names); return Promise.all(names.map(n => loads[n])); };
export const soundBuffer = n => named[n] instanceof AudioBuffer ? named[n] : null;
export const dropSound = n => { delete named[n]; };   // a long track takes 15 MB once loaded, so a game can let go of one it left behind
export function preloadSounds(names) { const c = ac(); if (c) names.forEach(n => loadNamed(c, n)); }
export function playSound(name, { vol = 1, rate = 1 } = {}) {
  const c = ac(); if (!c) return true;
  const b = named[name]; if (!(b instanceof AudioBuffer)) { loadNamed(c, name); return false; }
  try { const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol; src.connect(g); g.connect(c.destination); src.start(); } catch { }
  return true;
}
// a looping sound whose volume and pitch follow the game (pool's rolling balls); null until loaded or while muted.
// beat: a tune's exact length in seconds, for a file with a little of the tune wrapped round both ends, so it loops in time
export function loopSound(name, beat) {
  const c = ac(); if (!c) return null;
  const b = named[name]; if (!(b instanceof AudioBuffer)) { loadNamed(c, name); return null; }
  const src = c.createBufferSource(), g = c.createGain(), edge = beat ? .1 : Math.min(0.06, b.duration / 4);
  src.buffer = b; src.loop = true; src.loopStart = edge; src.loopEnd = beat ? edge + beat : b.duration - edge; g.gain.value = 0;
  src.connect(g); g.connect(c.destination); src.start(0, edge);
  return {
    set(vol, rate) { g.gain.setTargetAtTime(vol, c.currentTime, 0.06); src.playbackRate.setTargetAtTime(rate, c.currentTime, 0.06); },
    stop() { g.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => { try { src.stop(); } catch { } }, 500); },
  };
}
