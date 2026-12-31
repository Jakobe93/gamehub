// Reel Lakes: the singing wall. Every fish has its own tune in every song, each its own recording, and all eight fit together,
// so any mix of fish works. They go round until told to stop.
import { soundBuffer, soundsReady, dropSound } from '../sfx.js';
import { TUNES } from './loonlake-tunes.js';

export const SONGS = [{ id: 'party', name: 'Kitchen Party' }, { id: 'camp', name: 'Campfire' }, { id: 'waltz', name: 'Sailor’s Waltz' }, { id: 'giant', name: 'The Giant Song' }];
export const DOES = { brook: 'Lead voice', lake: 'Harmony', perch: 'High voice', bass: 'Bass voice', walleye: 'Harmonica', white: 'Strumstick', pike: 'Stomps and claps', sturgeon: 'Tuba' };
const files = (song, ids = Object.keys(DOES)) => ids.map(id => `rl-${song}-${id}`);
export const learn = (song, ids) => soundsReady(files(song, ids)), forget = song => files(song).forEach(dropSound), knows = (song, ids) => files(song, ids).every(soundBuffer);
const LEAD = .1;   // seconds in each recording before the first beat

// c: the sound, or null when it is off (the fish still move)
export class Choir {
  constructor(c, song) {
    this.c = c; this.song = song; const t = TUNES[song]; this.beat = 60 / t.bpm; this.long = t.beats * this.beat; this.fish = t.fish; this.parts = {}; this.zero = this.clock() + .12;
    if (c) { this.out = c.createGain(); this.out.gain.value = 1.4; const lid = c.createDynamicsCompressor(); lid.threshold.value = -6; lid.ratio.value = 8; this.out.connect(lid); lid.connect(c.destination); }
  }
  clock() { return this.c ? this.c.currentTime : performance.now() / 1000; }
  now() { return this.clock() - this.zero; }
  get who() { return Object.keys(this.parts); }
  // comes in on the next beat, in time with the rest
  join(id) {
    if (this.parts[id]) return; const from = Math.max(0, Math.ceil((this.now() + .04) / this.beat)) * this.beat, b = this.c && soundBuffer(`rl-${this.song}-${id}`), part = this.parts[id] = { from };
    if (b) { const s = part.s = this.c.createBufferSource(), g = part.g = this.c.createGain(), at = this.zero + from; s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + this.long; g.gain.value = 0; s.connect(g); g.connect(this.out); s.start(at, LEAD + from % this.long); }
    this.level();
  }
  leave(id) { const { s, g } = this.parts[id]; delete this.parts[id]; if (s) { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, this.c.currentTime, .05); s.stop(this.c.currentTime + .4); } this.level(); }
  // a fish on its own sings up; in a crowd each keeps to its place in the mix
  level() { const n = this.who.length; for (const id of this.who) { const { g, from } = this.parts[id]; if (!g) continue; const v = this.fish[id].vol, near = Math.max(0, (4 - n) / 3), t = Math.max(this.c.currentTime, this.zero + from); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v + (.5 - v) * near, t, .02); } }
  end() { this.who.forEach(id => this.leave(id)); if (this.out) setTimeout(() => this.out.disconnect(), 500); }
  // the note a fish is on right now: how long it has been on it, or null between notes and before it comes in
  on(id) {
    const now = this.now(), { from } = this.parts[id]; if (now < from) return null; const t = now % this.long, { notes } = this.fish[id]; let hit = null;
    for (let i = 0; i < notes.length; i += 2) { const at = notes[i] * this.beat; if (at > t) break; if (t < at + Math.max(.13, notes[i + 1] * this.beat * .82)) hit = t - at; } return hit;
  }
}
