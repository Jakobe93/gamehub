// Reel Lakes: the Lodge song. Eight fish, eight parts, each its own recording (`assets/sfx/rl-s-*`), so any mix of fish on the wall works.
// The notes are the score the recordings were made from; here they move the fish's mouths. A note is [beat, pitch, beats long, vowel].
import { soundBuffer } from '../sfx.js';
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
  brook: { does: 'Lead voice', vol: .271, notes: lead },
  lake: { does: 'Harmony', vol: .184, notes: lead.filter(([b]) => b >= 16).map(under) },
  perch: { does: 'High voice', vol: .098, notes: each((c, bar, big) => big ? [[0, c[bar % 2 ? 0 : 1] + 24, 1.8, 'oo'], [2, c[2] + 24, 1.6, 'oo']] : bar % 2 ? [[2.5, c[2] + 24, .4, 'ee'], [3, c[1] + 24, .4, 'ee'], [3.5, c[2] + 24, .4, 'ee']] : []) },
  bass: { does: 'Bass voice', vol: .28, notes: each(([r, t, f], bar, big) => bar === 15 ? [[0, r - 12, 3, 'oh']] : big ? [[0, r - 12, .8, 'oh'], [1, t - 12, .8, 'oh'], [2, f - 12, .8, 'oh'], [3, t - 12, .4, 'oh'], [3.5, r - 12, .4, 'oh']] : [[0, r - 12, .9, 'oh'], [1.5, r - 12, .35, 'oh'], [2, f - 12, .9, 'oh']]) },
  walleye: { does: 'Harmonica', vol: .115, notes: each((c, bar, big) => (big ? [[0, 1.8], [2, 1.7]] : [[1, .35], [3, .35], [3.5, .3]]).map(([b, len]) => [b, c.map(n => n + 12), len])) },
  white: { does: 'Strumstick', vol: .166, notes: each((c, bar) => bar === 15 ? [[0, c[0] + 12, 1], [.25, c[1] + 12, 1], [.5, c[2] + 12, 1], [.75, c[0] + 24, 2]] : [0, 2, 1, 3, 0, 2, 1, 3].map((k, i) => [i / 2, (k === 3 ? c[0] + 12 : c[k]) + 12, .5])) },
  pike: { does: 'Stomps and claps', vol: .174, notes: each((c, bar, big) => bar === 15 ? [[0, 'stomp', .2], [0, 'clap', .2], [3, 'stomp', .2]] : [[0, 'stomp', .2], [1, 'clap', .2], [2, 'stomp', .2], [3, 'clap', .2], ...big ? [[.5, 'tick', .1], [1.5, 'tick', .1], [2.5, 'stomp', .15], [3.5, 'tick', .1]] : [[3.5, 'tick', .1]]]) },
  sturgeon: { does: 'Tuba', vol: .137, notes: each(([r, t, f], bar) => bar === 15 ? [[0, r - 12, 1.5]] : [[0, r - 12, .6], [1.5, f - 24 < 26 ? f - 12 : f - 24, .4], [2, r - 12, .5], [3.5, t - 12, .35]]) },
};
export const stem = id => `rl-s-${id}`;
const LEAD = .1;   // seconds in each recording before the first beat

// who: which fish are singing. from, to: bars. c: the sound, or null when it is off (the fish still move)
export function sing(c, who, from = 0, to = BARS) {
  const start = from * 4 * BEAT, stop = to * 4 * BEAT, clock = () => c ? c.currentTime : performance.now() / 1000, zero = clock() + .12 - start, now = () => clock() - zero, parts = [];
  let out;
  if (c) {
    out = c.createGain(); const lid = c.createDynamicsCompressor(); lid.threshold.value = -6; lid.ratio.value = 8; out.connect(lid); lid.connect(c.destination);
    out.gain.setValueAtTime(0, zero + start); out.gain.linearRampToValueAtTime(1.4, zero + start + .03); if (to < BARS) out.gain.setTargetAtTime(0, zero + stop, .07);
    for (const id of who) { const b = soundBuffer(stem(id)); if (!b) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = who.length === 1 ? .5 : PARTS[id].vol; s.connect(g); g.connect(out); s.start(zero + start, LEAD + start); parts.push(s); }
  }
  return { now, start, stop, beat: () => now() / BEAT, over: () => now() > stop + .5, end() { if (out) { out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => { parts.forEach(s => s.stop()); out.disconnect(); }, 400); } },
    // the note a fish is on right now: how long it has been on it, or null between notes
    on(id) { const t = now(); let hit = null; for (const [b, , len] of PARTS[id].notes) { const a = b * BEAT; if (a > t) break; if (a >= start - .001 && t < a + Math.max(.13, len * BEAT * .82)) hit = t - a; } return hit; } };
}
