// Reel Lakes: the Lodge song. Eight fish, eight parts, sung and played with Web Audio on the spot, so any mix of fish on the wall works.
// Words are sounds only. A note is [beat, pitch, beats long, vowel].
const BPM = 116, BEAT = 60 / BPM;
export const BARS = 16, LONG = BARS * 4 * BEAT;
const G = [55, 59, 62], C = [48, 52, 55], D = [50, 54, 57], CHORDS = [G, C, G, D, G, C, D, G, C, G, D, G, C, G, D, G];
const run = (bar, ...n) => { let at = bar * 4; return n.flatMap(([p, len, v = 'ah']) => { const e = p ? [[at, p, len, v]] : []; at += len; return e; }); };
const lead = [
  run(0, [71, 1], [71, .5], [69, .5], [67, 1, 'oh'], [62, 1, 'oh']), run(1, [64, 1], [67, .5], [69, .5], [67, 1.5, 'oh'], [0, .5]),
  run(2, [71, .5], [72, .5], [74, 1], [71, 1], [67, 1, 'oh']), run(3, [69, 1.5], [71, .5], [69, 1.5], [0, .5]),
  run(4, [74, 1], [74, .5], [71, .5], [67, 1, 'oh'], [71, 1]), run(5, [72, 1], [71, .5], [69, .5], [67, 1, 'oh'], [64, 1, 'oh']),
  run(6, [66, .5], [67, .5], [69, 1], [71, .5], [69, .5], [66, 1, 'oh']), run(7, [67, 2.5, 'oh'], [0, 1.5]),
  run(8, [76, 2, 'ee'], [74, 1], [72, 1]), run(9, [71, 1], [74, 1], [71, 1.5], [0, .5]), run(10, [69, .5], [71, .5], [72, 1], [69, 1], [66, 1, 'oh']), run(11, [67, 1, 'oh'], [71, 1], [74, 1.5, 'ee'], [0, .5]),
  run(12, [76, 1.5, 'ee'], [76, .5, 'ee'], [74, 1], [72, 1]), run(13, [74, 1], [71, 1], [67, 1.5, 'oh'], [0, .5]), run(14, [69, 1], [71, .5], [69, .5], [66, 1, 'oh'], [62, 1, 'oh']), run(15, [79, 3, 'ah']),
].flat();
const under = ([at, p, len, v]) => { const tones = CHORDS[at / 4 | 0].flatMap(n => [n, n + 12, n + 24]).filter(n => n <= p - 3); return [at, Math.max(...tones), len, v]; };
const each = f => CHORDS.flatMap((c, bar) => f(c, bar, bar > 7).map(([b, ...r]) => [bar * 4 + b, ...r]));
export const PARTS = {
  brook: { does: 'Lead voice', by: 'voice', vol: .3, notes: lead },
  lake: { does: 'Harmony', by: 'voice', vol: .2, notes: lead.filter(([b]) => b >= 16).map(under) },
  perch: { does: 'High voice', by: 'voice', vol: .24, notes: each((c, bar, big) => big ? [[0, c[bar % 2 ? 0 : 1] + 24, 1.8, 'oo'], [2, c[2] + 24, 1.6, 'oo']] : bar % 2 ? [[2.5, c[2] + 24, .4, 'ee'], [3, c[1] + 24, .4, 'ee'], [3.5, c[2] + 24, .4, 'ee']] : []) },
  bass: { does: 'Bass voice', by: 'voice', vol: .34, notes: each(([r, t, f], bar, big) => bar === 15 ? [[0, r - 12, 3, 'oh']] : big ? [[0, r - 12, .8, 'oh'], [1, t - 12, .8, 'oh'], [2, f - 12, .8, 'oh'], [3, t - 12, .4, 'oh'], [3.5, r - 12, .4, 'oh']] : [[0, r - 12, .9, 'oh'], [1.5, r - 12, .35, 'oh'], [2, f - 12, .9, 'oh']]) },
  walleye: { does: 'Harmonica', by: 'reed', vol: .06, notes: each((c, bar, big) => (big ? [[0, 1.8], [2, 1.7]] : [[1, .35], [3, .35], [3.5, .3]]).map(([b, len]) => [b, c.map(n => n + 12), len])) },
  white: { does: 'Banjo', by: 'pluck', vol: .2, notes: each((c, bar) => bar === 15 ? [[0, c[0] + 12, 1], [.25, c[1] + 12, 1], [.5, c[2] + 12, 1], [.75, c[0] + 24, 2]] : [0, 2, 1, 3, 0, 2, 1, 3].map((k, i) => [i / 2, (k === 3 ? c[0] + 12 : c[k]) + 12, .5])) },
  pike: { does: 'Stomps and claps', by: 'drum', vol: .5, notes: each((c, bar, big) => bar === 15 ? [[0, 'stomp', .2], [0, 'clap', .2], [3, 'stomp', .2]] : [[0, 'stomp', .2], [1, 'clap', .2], [2, 'stomp', .2], [3, 'clap', .2], ...big ? [[.5, 'tick', .1], [1.5, 'tick', .1], [2.5, 'stomp', .15], [3.5, 'tick', .1]] : [[3.5, 'tick', .1]]]) },
  sturgeon: { does: 'Jug', by: 'jug', vol: .34, notes: each(([r, t, f], bar) => bar === 15 ? [[0, r - 12, 1.5]] : [[0, r - 12, .6], [1.5, f - 24 < 26 ? f - 12 : f - 24, .4], [2, r - 12, .5], [3.5, t - 12, .35]]) },
};

const hz = n => 440 * 2 ** ((n - 69) / 12), VOWEL = { ah: [760, 1180, 2550], oh: [470, 880, 2400], oo: [330, 820, 2300], ee: [330, 2050, 2800] };
let hiss = null; const strings = {};
function noise(c) { if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = hiss; return s; }
const shape = (c, t, top, attack, len, fall) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top, t + attack); g.gain.setValueAtTime(top, t + Math.max(attack, len - .02)); g.gain.exponentialRampToValueAtTime(.0004, t + len + fall); return g; };
const PLAY = {
  // a buzzy voice shaped by three resonances, with a "b" at the front
  voice(c, out, t, p, len, v, vol) {
    const g = shape(c, t, vol, .025, len, .07), f = hz(p), low = p < 52, end = t + len + .1, shake = c.createOscillator(), depth = c.createGain(); shake.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.setTargetAtTime(f * .011, t + .16, .1); shake.connect(depth);
    const mix = c.createGain(); mix.gain.value = 1; for (const cents of [-5, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .045); o.detune.value = cents; depth.connect(o.frequency); o.connect(mix); o.start(t); o.stop(end); }
    VOWEL[v].forEach((hzs, i) => { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.Q.value = [5, 8, 9][i]; const at = hzs * (low ? .82 : 1); b.frequency.setValueAtTime(at * (i ? .8 : .45), t); b.frequency.linearRampToValueAtTime(at, t + .06); a.gain.value = [1.5, .8, .32][i]; mix.connect(b); b.connect(a); a.connect(g); });
    const body = c.createBiquadFilter(), thick = c.createGain(); body.type = 'lowpass'; body.frequency.value = Math.max(260, f * 1.6); thick.gain.value = low ? .5 : .2; mix.connect(body); body.connect(thick); thick.connect(g); g.connect(out); shake.start(t); shake.stop(end);
  },
  reed(c, out, t, chord, len, _, vol) { const g = shape(c, t, vol, .03, len, .06), b = c.createBiquadFilter(), flap = c.createOscillator(), k = c.createGain(), w = c.createGain(); b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = .7; flap.frequency.value = 6.4; k.gain.value = .35; w.gain.value = .75; flap.connect(k); k.connect(w.gain); flap.start(t); flap.stop(t + len + .1); for (const p of chord) for (const cents of [0, 9]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = hz(p); o.detune.value = cents; o.connect(b); o.start(t); o.stop(t + len + .1); } b.connect(w); w.connect(g); g.connect(out); },
  // a plucked string: a burst of noise going round a short loop, softening each time
  pluck(c, out, t, p, len, _, vol) {
    const key = p + '@' + c.sampleRate; if (!strings[key]) { const n = Math.round(c.sampleRate / hz(p)), size = Math.round(c.sampleRate * 1.1), b = strings[key] = c.createBuffer(1, size, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < size; i++) d[i] = i < n ? Math.random() * 2 - 1 : (d[i - n] + d[i - n + (i > n ? -1 : 0)]) * .4965; }
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = strings[key]; f.type = 'peaking'; f.frequency.value = 900; f.gain.value = 7; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(out); s.start(t);
  },
  jug(c, out, t, p, len, _, vol) { const o = c.createOscillator(), g = shape(c, t, vol, .02, len * .8, .12), n = noise(c), b = c.createBiquadFilter(), a = shape(c, t, vol * .5, .01, .05, .1); o.type = 'triangle'; o.frequency.setValueAtTime(hz(p) * 1.35, t); o.frequency.exponentialRampToValueAtTime(hz(p), t + .06); o.connect(g); g.connect(out); b.type = 'bandpass'; b.frequency.value = 420; n.connect(b); b.connect(a); a.connect(out); o.start(t); o.stop(t + len + .2); n.start(t); n.stop(t + .25); },
  drum(c, out, t, kind, len, _, vol) {
    if (kind === 'stomp') { const o = c.createOscillator(), g = shape(c, t, vol, .003, .03, .16); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + .12); o.connect(g); g.connect(out); o.start(t); o.stop(t + .25); return; }
    const clap = kind === 'clap'; for (const d of clap ? [0, .011, .023] : [0]) { const n = noise(c), b = c.createBiquadFilter(), g = shape(c, t + d, vol * (clap ? .55 : .16), .001, .008, clap ? .1 : .03); b.type = 'bandpass'; b.frequency.value = clap ? 1500 : 5200; b.Q.value = clap ? 1.1 : 2; n.connect(b); b.connect(g); g.connect(out); n.start(t + d, Math.random() * .5); n.stop(t + d + .2); }
  },
};

// who: which fish are singing. from, to: bars. c: the sound, or null when it is off (the fish still move)
export function sing(c, who, from = 0, to = BARS) {
  const start = from * 4 * BEAT, stop = to * 4 * BEAT, zero = (c ? c.currentTime : performance.now() / 1000) + .12 - start, now = () => (c ? c.currentTime : performance.now() / 1000) - zero;
  const list = who.flatMap(id => PARTS[id].notes.filter(([b]) => b * BEAT >= start - .001 && b * BEAT < stop - .001).map(n => [id, ...n])).sort((a, b) => a[1] - b[1]); let i = 0, out, timer;
  if (c) { out = c.createGain(); const lid = c.createDynamicsCompressor(); lid.threshold.value = -14; lid.ratio.value = 6; out.gain.value = who.length === 1 ? 1 : .5; out.connect(lid); lid.connect(c.destination); const feed = () => { while (i < list.length && list[i][1] * BEAT < now() + .35) { const [id, b, p, len, v] = list[i++], { by, vol } = PARTS[id]; PLAY[by](c, out, Math.max(c.currentTime, zero + b * BEAT), p, len * BEAT * .94, v, vol); } }; feed(); timer = setInterval(feed, 90); }
  return { now, start, stop, beat: () => now() / BEAT, over: () => now() > stop + .5, end() { clearInterval(timer); if (out) { out.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => out.disconnect(), 400); } },
    // the note a fish is on right now: how long it has been on it, or null between notes
    on(id) { const t = now(); let hit = null; for (const [b, , len] of PARTS[id].notes) { const a = b * BEAT; if (a > t) break; if (a >= start - .001 && t < a + Math.max(.13, len * BEAT * .82)) hit = t - a; } return hit; } };
}
