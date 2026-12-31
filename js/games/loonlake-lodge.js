// Reel Lakes: the Lodge. Fish you landed hang on the wall and sing, and swim in My Pond, where they are fed once a day.
import { h, toast } from '../ui.js';
import { audio, isMuted, buzz } from '../sfx.js';
import { LAKES } from './loonlake-core.js';
import { FISH, PONDS, THINGS, MEAL, load, landed, starTotal, pondOf, fedToday, feed, buy, place } from './loonlake-save.js';
import { Choir, SONGS, DOES, learn, forget, knows } from './loonlake-song.js';
import { pic, img, bg, button, chart, snd, still } from './loonlake-view.js';

// a fish is a sheet of eight frames, four across. sing: 0 at rest, 1 to 3 turning to you, 4 and 5 mouth open, 6 and 7 with a flick of the tail
const frame = (el, i) => { el.style.backgroundPosition = `${i % 4 / 3 * 100}% ${i >> 2 ? 100 : 0}%`; };
export const fishPic = (id, how, at = 0) => { const el = h('i', { class: 'fish', style: bg(`fish/${id}-${how}`) }); frame(el, at); return el; };
const a = n => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n.toLowerCase();

export class Lodge {
  constructor(lake, tab = 'wall', news) { this.lake = lake; this.song = SONGS[0]; this.root = lake.root; lake.mode = 'lodge'; this[tab](news); }
  frame(kind, name, ...kids) {
    this.quiet(); this.dry(); this.lake.close(); this.root.className = `loon at-lodge ${kind}`;
    this.root.replaceChildren(kind === 'wall' ? h('div', { class: 'loon-back', style: bg(kind) }) : null, ...kids, h('div', { class: 'loon-top' }, this.lake.hud(['coin', 'star']), h('button', { class: 'loon-bar round', 'aria-label': 'Back to the map', onclick: () => this.leave() }, '✕')), h('div', { class: 'loon-name' }, h('h2', null, name[0]), this.sub = h('p', null, name[1]))); this.lake.worms();
  }
  leave() { this.quiet(); this.dry(); forget(this.song.id); snd('tap'); this.lake.map(); }
  tab(art, name, on, cls) { return h('button', { class: 'loon-thing ' + cls, onclick: () => { snd('tap'); on(); } }, h('span', null, art), name); }

  // ---------- the singing wall ----------
  wall(news) {
    const s = load(), have = landed(s), stars = starTotal(s, LAKES[0]), next = FISH[have.length]; this.have = have.map(f => f.id); this.mounts = {}; if (!isMuted()) learn(this.song.id, this.have);
    const grid = h('div', { class: 'mounts' }, FISH.map((f, k) => {
      const on = k < have.length, fish = fishPic(f.id, 'sing'); fish.style.setProperty('--size', f.size);
      return this.mounts[f.id] = h('button', { class: 'mount' + (on ? '' : ' none'), 'aria-label': on ? `${f.name}, ${DOES[f.id]}. Tap to hear it` : `${f.name}, landed at ${f.stars} stars`, onclick: () => on ? this.tap(f.id) : this.tell(f, stars) }, img('plaque'), on ? h('u') : null, fish, h('b', null, on ? f.name : `${f.stars} ★`), on ? h('small', null, DOES[f.id]) : null);
    }));
    this.go = button('Everybody!', have.length ? () => this.show ? this.quiet() : this.add(this.have) : null); this.hint = next ? `${have.length} of 8 · next is ${a(next.name)} at ${next.stars} ★` : 'Tap a fish to hear its tune';
    const step = (d, sign, label) => h('button', { class: 'loon-bar round', 'aria-label': label, onclick: () => this.turn(d) }, sign); this.title = h('span', null, this.song.name);
    this.frame('wall', [[step(-1, '‹', 'Song before'), this.title, step(1, '›', 'Next song')], this.hint], h('div', { class: 'beams' }, h('i'), h('i'), h('i')), grid, h('div', { class: 'loon-foot' }, this.tab([img('tankicon')], 'My Pond', () => this.pond('loon'), 'tankicon'), this.go, this.tab(chart(this.lake.lake), 'Map', () => this.leave(), 'chart')));
    const el = news && this.mounts[news]; if (el) { el.scrollIntoView?.({ block: 'nearest' }); if (!still()) el.animate([{ scale: 1.9, rotate: '-9deg', opacity: 0 }, { scale: .95, rotate: '2deg', opacity: 1, offset: .7 }, { scale: 1, rotate: '0deg', opacity: 1 }], { duration: 620, easing: 'ease-in' }); setTimeout(() => { snd('boot', .7); buzz(20); }, 430); setTimeout(() => { if (el.isConnected && !this.show) this.tap(news); }, 900); }
  }
  tell(f, stars) { snd('no'); toast(`${f.name}: ${f.stars - stars} more star${f.stars - stars > 1 ? 's' : ''} on Loon Lake`); }
  // another song; whoever was singing carries on with it
  turn(d) { const who = this.show?.who, was = this.song; snd('tap'); this.quiet(); forget(was.id); this.song = SONGS[(SONGS.indexOf(was) + d + SONGS.length) % SONGS.length]; this.title.textContent = this.song.name; if (who) this.add(who); else if (!isMuted()) learn(this.song.id, this.have); }
  tap(id) { if (!this.show?.parts[id]) { this.add([id]); return; } this.show.leave(id); this.rest(id); if (this.show.who.length) this.count(); else this.quiet(); }
  // these fish join in. The first time a song is picked its recordings have to arrive first
  async add(ids) {
    const song = this.song.id; if (isMuted()) { if (!this.show) toast('The sound is off, so they are only miming'); } else if (!knows(song, ids)) { this.sub.textContent = 'Warming up…'; await learn(song, ids); if (!this.go.isConnected || this.song.id !== song) return; }
    if (!this.show) { this.lake.choir = true; this.lake.music(); this.show = new Choir(audio(), song); this.came = {}; this.last = {}; this.root.classList.add('singing'); this.go.firstChild.textContent = 'Stop'; this.dance(this.show); }
    for (const id of ids) this.show.join(id); this.count();
  }
  count() { const n = this.show.who.length; this.sub.textContent = ['', 'Solo', 'Duet', 'Trio', 'Quartet', 'Five of them', 'Six of them', 'Seven of them', 'The whole wall!'][n]; this.root.classList.toggle('giant', n === FISH.length); }
  rest(id) { const el = this.mounts[id]; el.classList.remove('loud', 'in'); frame(el.querySelector('.fish'), 0); }
  dance(show) {
    const step = () => {
      if (this.show !== show) return; if (!this.root.isConnected || document.hidden || !this.go.isConnected) { this.quiet(); return; }
      const { who } = show, now = show.now(), beat = Math.max(0, now / show.beat), big = who.length === FISH.length;
      who.forEach((id, k) => {
        const el = this.mounts[id], age = show.on(id), base = Math.min(3, Math.max(0, Math.floor((now - show.parts[id].from + .2) / .07))), flick = big && Math.floor(beat * 2 + k) % 2;
        const f = base < 3 ? base : age == null ? flick ? 6 : 3 : age < .06 ? 4 : flick ? 7 : 5; if (this.last[id] !== f) { this.last[id] = f; frame(el.querySelector('.fish'), f); }
        el.classList.add('in'); el.classList.toggle('loud', age != null); if (age != null && !still()) { const n = now - age; if (Math.abs((this.came[id] ?? -9) - n) > .05) { this.came[id] = n; if (who.length === 1 || (Math.floor(n * 7) + k) % (who.length > 4 ? 4 : 2) === 0) this.note(el, k); } }
      });
      if (!still()) this.root.style.setProperty('--beat', (1 - (beat % 1)).toFixed(2)); requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
  note(el, k) { const n = h('i', { class: 'note', style: { color: ['#ffe27a', '#9fe8ff', '#ffb0a0', '#b8f59a'][k % 4] } }, '♪♫'[Math.random() * 2 | 0]); el.append(n); n.animate([{ translate: '0 0', opacity: 0, scale: .5 }, { opacity: 1, scale: 1, offset: .2 }, { translate: `${-10 - Math.random() * 26}px ${-46 - Math.random() * 26}px`, rotate: `${Math.random() * 40 - 20}deg`, opacity: 0, scale: 1.1 }], { duration: 1100, easing: 'ease-out', fill: 'both' }).finished.then(() => n.remove(), () => n.remove()); }
  quiet() {
    if (!this.show) return; const { who } = this.show; this.show.end(); this.show = null; this.lake.choir = false; this.root.classList.remove('singing', 'giant'); who.forEach(id => this.rest(id));
    if (this.go.isConnected) { this.go.firstChild.textContent = 'Everybody!'; this.sub.textContent = this.hint; }
  }

  // ---------- My Pond ----------
  async pond(id = PONDS[this.lake.lake.id] ? this.lake.lake.id : 'loon') {
    const s = load(), have = landed(s, id), next = PONDS[id][have.length], fed = fedToday(s, id), ids = Object.keys(PONDS), step = d => h('button', { class: 'loon-bar round', 'aria-label': 'The other pond', onclick: () => { snd('tap'); this.pond(ids[(ids.indexOf(id) + d + ids.length) % ids.length]); } }, d < 0 ? '‹' : '›'), name = LAKES.find(l => l.id === id).name;
    const water = h('div', { class: 'water' }, h('p', { role: 'status' }, 'Filling the pond…')); this.at = id; this.meal = button(fed ? 'Fed today' : 'Feed the fish', have.length ? () => this.dinner() : null);
    this.frame('pond', [[step(-1), h('span', null, 'My Pond'), step(1)], `${name} · ${!have.length ? `your first fish is ${a(next.name)} at ${next.stars} ★` : !fed ? `feed them to earn ${have.length * MEAL} coins` : next ? `next is ${a(next.name)} at ${next.stars} ★` : 'all eight are home'}`], water, h('div', { class: 'loon-foot' }, this.tab([img('plaque'), fishPic(landed(s).at(-1)?.id || 'perch', 'sing', 4)], 'Wall', () => this.wall(), 'lodge'), this.meal, this.tab([img('box')], 'Decorate', () => this.shop(), 'box')));
    this.water = water; const say = t => { if (water.isConnected) water.firstChild.textContent = t; };
    try {
      const { makePond } = await import('./loonlake-pond.js'); if (!water.isConnected) return;
      const pond = makePond(water, { lake: id, coarse: matchMedia('(pointer: coarse)').matches, onMove: (t, x) => { place(t, x, id); snd('land'); }, onEat: f => this.ate(f) }); if (!pond) { say('This phone or browser has 3D switched off, so the pond can’t be drawn. The fish still eat.'); return; }
      this.pool = pond; await Promise.all([pond.ready, ...have.map(f => pond.addFish(f.id)), pond.things(this.out(s))]); await pond.pictures(); if (this.pool !== pond) return;
      pond.start(); water.classList.add('full');
    } catch { if (this.water === water) this.dry(); say('The pond couldn’t be filled. Check your connection, then come back.'); }
  }
  out(s) { return Object.entries(pondOf(s, this.at).put || {}).filter(([id]) => THINGS.some(t => t.id === id)).map(([id, x]) => ({ id, x })); }
  dry() { this.pool?.stop(); this.pool = null; }
  ate({ coin, x, y }) {
    snd('land', 1.5); if (!coin) return; snd('star', 1 + Math.random() * .3); const el = h('b', { class: 'earn', style: { left: `${x * 100}%`, top: `${y * 100}%` } }, img('coin'), `+${MEAL}`); this.water.append(el);
    el.animate([{ translate: '-50% -50%', opacity: 0, scale: .6 }, { translate: '-50% -110%', opacity: 1, scale: 1.1, offset: .25 }, { translate: '-50% -230%', opacity: 0, scale: 1 }], { duration: 1300, easing: 'ease-out', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
  // the coins are in the purse the moment they are fed; the crumbs are for show
  dinner() {
    const paid = feed(this.at), n = paid / MEAL, { pool } = this; snd('lily'); if (pool) for (let i = 0; i < (paid ? n + 8 : 6); i++) setTimeout(() => { if (this.pool === pool) pool.drop(.12 + Math.random() * .76, paid && i < n); }, i * 90);
    if (paid) { this.meal.firstChild.textContent = 'Fed today'; this.sub.textContent = `+${paid} coins. See you tomorrow`; this.lake.worms(); }
  }
  shop() {
    const s = load(), own = s.tank.own || [], put = pondOf(s, this.at).put || {}, again = () => { const top = this.lake.sheet.querySelector('.shop').scrollTop; this.pool?.things(this.out(load())); this.lake.worms(); this.shop(); this.lake.sheet.querySelector('.shop').scrollTop = top; };
    this.lake.open(h('h3', null, 'Decorate'), h('p', null, h('span', { class: 'have' }, img('coin'), s.coins.toLocaleString())), h('div', { class: 'shop' }, THINGS.filter(t => !t.only || t.only === this.at).map(t => { const mine = own.includes(t.id), out = put[t.id] != null; return h('button', { class: mine ? 'mine' : '', disabled: !mine && s.coins < t.cost, onclick: () => { if (mine) { place(t.id, out ? null : .5, this.at); snd('tap'); } else { if (!buy(t.id, this.at)) return; snd('win'); } again(); } }, img(`3d/i-${t.id}`), h('b', null, t.name), mine ? h('small', null, out ? 'Put away' : 'Put out') : h('small', { class: 'price' }, img('coin'), String(t.cost))); })), h('p', null, 'Slide things along the bottom to move them'), button('Done', () => this.lake.close(), 'blue', 'low'));
  }
}
