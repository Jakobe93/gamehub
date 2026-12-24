// Stormglass's own sounds, and the sea, harbour and music that run under a screen.
import { playSound, preloadSounds, loopSound, isMuted } from '../sfx.js';
import { loadSave, store } from './stormglass-voyage.js';

export const snd = (n, vol = .5, rate = 1) => playSound('sg-' + n, { vol, rate: rate * (.96 + Math.random() * .08) });
const ALL = 'glass1 glass2 slide fall anchor cannon tidein tideout orb bolt fire water heal shield coins tangle bell sink sea music win lose level sail parrot port'.split(' ').map(s => 'sg-' + s);
export const preload = () => preloadSounds(ALL);
export const musicOn = () => loadSave().music !== false;
export const setMusic = on => store({ ...loadSave(), music: on });

// keeps the loops a screen wants running, and stops them once `here` says the screen is gone
export class Loops {
  constructor(want, here) { this.want = want; this.here = here; this.on = {}; preload(); this.start(); }
  start() { this.timer ||= setInterval(() => this.tick(), 300); }
  tick() {
    const here = this.here(), play = here && !document.hidden && !isMuted(), want = play ? this.want() : {};
    for (const n of new Set([...Object.keys(want), ...Object.keys(this.on)])) {
      if (want[n]) (this.on[n] ||= loopSound('sg-' + n))?.set(want[n], 1);
      else { this.on[n]?.stop(); delete this.on[n]; }
    }
    if (!here) { clearInterval(this.timer); this.timer = 0; }
  }
}
// the music switch, for a fight and for the port
export const noteBtn = (h, quiet, onclick) => h('button', { class: 'sg-note' + (quiet ? ' off' : ''), title: quiet ? 'Music is off' : 'Music is on', 'aria-label': 'Music', 'aria-pressed': String(!quiet), onclick }, '♪');
