// Reel Lakes: the screen round Pull!, the clay shooting. The clays themselves are in loonlake-clays.js.
import { h } from '../ui.js';
import { playSound, preloadSounds, dropSound } from '../sfx.js';
import { CLAYS, DAILY, load, dayNo, shot, startPull, notePull, pullRun } from './loonlake-save.js';
import { LAKES } from './loonlake-core.js';
import { img, button, snd, dayName, tell } from './loonlake-view.js';

const SND = { shot: .55, break: .5, pull: .5, gnome: .6, gold: .5, combo: .5, rabbit: .5, boom: .8, buzz: .5, splat: .6, dark: .6, shell: .55 }, MANY = { shot: 2, break: 3 };   // MANY: how many recordings of it to pick from
const FILES = Object.keys(SND).flatMap(k => MANY[k] ? Array.from({ length: MANY[k] }, (_, i) => `pl-${k}${i + 1}`) : `pl-${k}`);
const play = k => { if (!SND[k]) { snd(k); return; } const many = MANY[k]; playSound(`pl-${k}${many ? 1 + Math.floor(Math.random() * many) : ''}`, { vol: SND[k], rate: many ? .92 + Math.random() * .18 : 1 }); };
const NAMES = { 2: 'Double!', 3: 'Triple!', 4: 'Quad!', 5: 'Five!', 6: 'Six!' }, BAD = { gnome: 'Not the gnome!', boot: 'Mud!', nest: 'Wasps! No bonuses', tank: 'Boom!', lantern: 'Lights out!' };
const HINT = { gnome: 'Leave the gnome alone', boot: 'Muddy boots: don’t hit them', nest: 'Wasp nest: don’t hit it', tank: 'Propane: costs two shells', lantern: 'Leave the lantern lit' }, told = new Set();
export const WOODS = LAKES.find(l => l.id === 'woods');

export class Range {
  constructor(lake) {
    this.lake = lake; lake.mode = 'range'; preloadSounds(FILES); lake.close(); lake.root.className = 'loon at-range';
    this.field = h('div', { class: 'field' }); this.score = h('b', null, '0'); this.shells = h('span', { role: 'img' }, [1, 2, 3].map(() => img('shell'))); this.over = h('div', { class: 'range-over' }, h('p', { role: 'status' }, 'Loading the thrower…'));
    lake.root.replaceChildren(...lake.backs(WOODS), this.field, h('div', { class: 'range-top' }, h('div', null, this.score, this.best = h('small')), this.shells, h('button', { class: 'loon-bar round', 'aria-label': 'Back to the map', onclick: () => this.leave() }, '✕')), this.over); this.show({ score: 0, shells: 3 }); this.ready();
  }
  async ready() {
    const { field } = this;
    try {
      const { makeClays } = await import('./loonlake-clays.js'); if (!field.isConnected) return; const clays = this.clays = makeClays(field, { play, on: (what, s) => this.on(what, s) });
      if (!clays) { this.say(h('p', null, 'This phone or browser has 3D switched off, so the clays can’t be drawn.')); return; } await clays.ready; if (!field.isConnected) return;
      clays.run(); this.menu();
    } catch { if (field.isConnected) this.say(h('p', null, 'The clays didn’t arrive. Check your connection, then come back.')); }
  }
  say(...kids) { this.over.hidden = false; this.over.replaceChildren(...kids.filter(Boolean)); this.over.querySelector('button')?.focus({ preventScroll: true }); }
  menu() {
    const s = load(), n = dayNo(), done = s.pull.n === n, run = pullRun(s, n);
    this.say(h('h2', null, 'Pull!'), h('p', null, 'Swipe through the clays. They come from everywhere: the sides, the sky, even the far shore. Miss three and you’re done. Anything with a red glow, leave alone.'),
      done ? h('p', { class: 'today' }, 'Today’s Daily Pull: ', h('b', null, s.pull.score.toLocaleString())) : button('Daily Pull', () => this.go(n)), done ? button('Share', () => this.share(n, s.pull.score), 'blue', 'low') : h('p', { class: 'today' }, `Same clays for everybody, one go a day${run ? ` · ${run} day${run > 1 ? 's' : ''} in a row` : ''}`), button('Practice', () => this.go(), done ? 'green' : 'blue', done ? '' : 'low'));
  }
  share(n, score) { tell(`Reel Lakes Daily Pull, ${dayName(n)}: ${score.toLocaleString()} points`); }
  // day: this is the day's one go, and which day
  go(day) { if (day != null && !startPull(day)) { this.menu(); return; } this.day = day; snd('tap'); this.over.hidden = true; this.clays.start(day); this.live = true; this.show(this.clays.st); }
  show({ score, shells }) { const { best } = load().range; this.score.textContent = score.toLocaleString(); this.best.textContent = best ? `Best ${best.toLocaleString()}` : ''; [...this.shells.children].forEach((el, i) => el.classList.toggle('gone', i >= shells)); this.shells.setAttribute('aria-label', `${shells} shells left`); }
  // a word over the field that rises and is gone
  pop(x, y, text, cls = '') {
    const el = h('div', { class: 'pop ' + cls }, text), at = (dy, k) => `translate(${x}px, ${y - dy}px) translate(-50%, -50%) scale(${k})`; this.field.append(el); const w = el.offsetWidth * 1.14, W = this.field.clientWidth; x = Math.max(10 + w / 2, Math.min(W - 10 - w / 2, x)); y = Math.max(Math.min(150, this.field.clientHeight * .3), y);
    el.animate([{ transform: at(0, .4), opacity: 0 }, { transform: at(14, 1.12), opacity: 1, offset: .18 }, { transform: at(26, 1), opacity: 1, offset: .65 }, { transform: at(70, .95), opacity: 0 }], { duration: cls ? 1150 : 800, easing: 'ease-out', fill: 'both' }).onfinish = () => el.remove();
  }
  // the first time a thing to avoid turns up
  warn(id) {
    if (told.has(id)) return; told.add(id); const el = h('div', { class: 'warn', role: 'status' }, HINT[id]); this.field.append(el);
    el.animate([{ opacity: 0, transform: 'translate(-50%, -12px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: .08 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: .85 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 2600, fill: 'both' }).onfinish = () => el.remove();
  }
  on(what, s) {
    if (this.day != null && s?.score) notePull(this.day, s.score);
    if (what === 'hit') { this.show(s); if (s.pts > 10) this.pop(s.x, s.y, `+${s.pts}`); }
    if (what === 'combo') { this.show(s); this.pop(s.x, s.y - 40, `${NAMES[s.n] || `${s.n} in one!`} +${s.pts}`, 'big'); }
    if (what === 'lose') { this.show(s); if (s.why === 'miss' || s.why === 'away') this.pop(s.x, s.y, s.why === 'away' ? 'Got away' : 'Missed', 'bad'); }
    if (what === 'crack') this.pop(s.x, s.y, 'Again!');
    if (what === 'bad') this.pop(s.x, s.y - 30, BAD[s.id], 'big bad');
    if (what === 'spare') { this.show(s); this.pop(s.x, s.y - 20, 'Spare shell!', 'big'); }
    if (what === 'new') this.warn(s.id);
    if (what === 'blaze') this.pop(s.x, s.y - 40, 'Blaze orange!', 'big');
    if (what === 'over') this.done(s);
  }
  done(s) {
    if (!this.live) return; this.live = false; const { coins, record, left } = shot(s.score), won = record && s.score; this.field.querySelectorAll('.pop, .warn').forEach(e => e.remove()); this.show(s); if (won) snd('win');
    const { day } = this, run = pullRun(load()); if (day != null) notePull(day, s.score);
    this.say(h('p', null, day != null ? `Daily Pull · ${run} day${run > 1 ? 's' : ''} in a row` : won ? 'New best!' : 'Out of shells'), h('strong', null, s.score.toLocaleString()), h('p', null, `${s.broke} clays broken${s.best > 1 ? ` · best swipe ${s.best}` : ''}`), h('div', { class: 'got' }, img('coin'), h('b', null, `+${coins + (day != null ? DAILY : 0)}`)), h('p', null, day != null ? won ? 'Your best yet! New clays tomorrow' : 'New clays tomorrow' : left ? `${left} more coins to win today` : `That’s all ${CLAYS} of today’s coins. More tomorrow`), day != null ? button('Share', () => this.share(day, s.score)) : button('Pull again', () => this.go()), day != null ? button('Practice', () => this.go(), 'blue', 'low') : load().pull.n === dayNo() ? null : button('Daily Pull', () => this.menu(), 'blue', 'low'));
  }
  // walking off in the middle of a round still pays for it
  leave() { const { clays } = this; if (this.live && clays.st.score) shot(clays.st.score); this.live = false; clays?.stop(); FILES.forEach(dropSound); snd('tap'); this.lake.map(); }
}
