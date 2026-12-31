// Reel Lakes: the Trail Cam. Strap it to a tree, come back tomorrow, and see who walked past. Who does is worked out in loonlake-wild.js.
import { h } from '../ui.js';
import { load, dayNo } from './loonlake-save.js';
import { BEASTS, SPOTS, BAITS, beast, countOf, pic as photo, seasonOf, signAt, setCam, camReady, openCard, closeCard, sayOf } from './loonlake-wild.js';
import { LAKES } from './loonlake-core.js';
import { pic, img, button, snd, still, clock, midnight } from './loonlake-view.js';

const time = t => { const m = t % 1440, a = Math.floor(m / 60); return `${a % 12 || 12}:${String(m % 60).padStart(2, '0')} ${a < 12 ? 'AM' : 'PM'}`; }, times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

export class TrailCam {
  constructor(lake) { this.lake = lake; lake.mode = 'cam'; this.root = lake.root; this.spot = SPOTS[0]; this.bait = 'none'; this.open(); }
  open() { const s = load(); if (camReady(s)) this.card(openCard(), 0); else if (s.cam.set) this.wait(s.cam.set); else this.pick(); }
  frame(cls, title, sub, ...kids) {
    clearInterval(this.tick); this.lake.close(); this.root.className = `loon at-cam ${cls}`;
    this.root.replaceChildren(...kids.flat().filter(Boolean), h('div', { class: 'loon-top' }, this.lake.hud(['coin']), h('button', { class: 'loon-bar round', 'aria-label': 'Back to the map', onclick: () => this.leave() }, '✕')), h('div', { class: 'loon-name' }, h('h2', null, title), h('p', null, sub))); this.lake.worms();
  }
  leave() { clearInterval(this.tick); snd('tap'); this.lake.map(); }
  back(name) { return h('img', { src: pic(photo(name)), class: 'cam-back', alt: '', draggable: 'false' }); }

  // ---------- setting it ----------
  pick() {
    const s = load(), day = dayNo(), season = seasonOf(), sign = beast(signAt(this.spot, s.cam, day, season)).sign, cost = BAITS.find(b => b.id === this.bait).cost, choose = (k, v) => { this[k] = v; snd('tap'); const at = document.activeElement?.dataset?.k; this.pick(); this.root.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true }); };
    this.frame('set', 'Trail Cam', 'Set it today, check it tomorrow', this.back(this.spot.pic[season]), h('div', { class: 'cam-shade' }), img('cam', 'cam-hero'),
      h('div', { class: 'cam-panel' }, h('div', { class: 'cam-spots' }, SPOTS.map(x => h('button', { class: x === this.spot ? 'on' : '', 'data-k': x.id, 'aria-pressed': String(x === this.spot), onclick: () => choose('spot', x) }, img(photo(x.pic[season])), h('span', null, x.name)))),
        h('p', { class: 'cam-sign' }, sign[0], h('b', null, sign[1])), h('h3', null, 'Leave something out?'),
        h('div', { class: 'cam-baits' }, BAITS.map(b => h('button', { class: b.id === this.bait ? 'on' : '', 'data-k': b.id, 'aria-pressed': String(b.id === this.bait), disabled: b.cost > s.coins, onclick: () => choose('bait', b.id) }, b.name, h('small', null, b.cost ? [img('coin'), String(b.cost)] : 'Free'))))),
      h('div', { class: 'loon-foot' }, h('div', { class: 'cam-go' }, button('Set the camera', cost <= s.coins ? () => { if (setCam(this.spot.id, this.bait, this.lake.lake.id)) { snd('boot'); this.bait = 'none'; this.open(); } } : null), this.albumLink())));
  }
  albumLink() { const n = BEASTS.filter(b => load().cam.seen[b.id]).length; return h('button', { class: 'cam-link', onclick: () => { snd('tap'); this.album(); } }, `Photo album · ${n} of ${BEASTS.length}`); }
  wait({ spot, season, bait }) {
    const at = SPOTS.find(x => x.id === spot), left = h('strong'), say = () => { left.textContent = clock(midnight()); if (camReady(load())) this.open(); };
    this.frame('wait', 'It’s out there', [`${at.name}. Check the card in`, left], this.back(at.pic[season]), img('cam', 'cam-hero'), h('i', { class: 'cam-light' }), h('div', { class: 'cam-shade' }), h('div', { class: 'loon-foot' }, h('div', { class: 'cam-go' }, h('p', null, bait === 'none' ? 'Fingers crossed' : `${BAITS.find(b => b.id === bait).name} left out`), button('Photo album', () => { snd('tap'); this.album(); }, 'blue'))));
    say(); this.tick = setInterval(() => this.root.isConnected && this.lake.mode === 'cam' ? say() : clearInterval(this.tick), 1000);
  }

  // ---------- the card, one photo at a time ----------
  card(c, i, upTo = i) {
    const x = c.shots[i], b = beast(x.who), last = i === c.shots.length - 1, go = k => { if (k < 0 || k >= c.shots.length) return; snd(k > upTo ? 'swap' : 'tap'); this.card(c, k, Math.max(upTo, k)); }; upTo = Math.max(upTo, i); for (const y of c.shots) new Image().src = pic(photo(y.p));
    let from = null; const screen = h('div', { class: 'cam-screen', onpointerdown: e => { from = e.clientX; }, onpointerup: e => { const d = from == null ? 0 : e.clientX - from; from = null; if (Math.abs(d) > 30) go(i - Math.sign(d)); } }, h('div', { class: 'glass' }, h('img', { src: pic(photo(x.p)), alt: b ? b.name : 'No animal in this one', draggable: 'false' }), x.fresh ? h('b', { class: 'stamp' }, 'NEW!') : null), h('div', { class: 'strip' }, h('span', null, LAKES.find(l => l.id === c.lake).name), h('span', null, `${x.c}°C`), h('span', null, time(x.t))));
    this.frame('view', `Photo ${i + 1} of ${c.shots.length}`, SPOTS.find(s => s.id === c.spot).name, screen, h('div', { class: 'cam-say', role: 'status' }, h('h3', null, b ? b.name : x.who ? 'Somebody' : 'Nobody'), h('p', null, x.say), x.pay ? h('div', { class: 'got' }, img('coin'), h('b', null, `+${x.pay}`)) : null),
      h('div', { class: 'cam-reel' }, c.shots.map((y, k) => h('button', { class: k === i ? 'on' : '', disabled: k > upTo, 'aria-label': `Photo ${k + 1}`, onclick: () => go(k) }, k > upTo ? '?' : img(photo(y.p))))),
      h('div', { class: 'loon-foot' }, button(last ? 'Into the album' : 'Next photo', () => { if (!last) { go(i + 1); return; } closeCard(); snd('made'); this.album('beasts', new Set(c.shots.filter(y => y.fresh).map(y => y.who))); })));
    if (upTo === i) { const el = screen.querySelector('.glass img'); if (!still()) el.animate([{ filter: 'brightness(3) blur(6px)', opacity: .2 }, { filter: 'brightness(1) blur(0)', opacity: 1 }], { duration: 380, easing: 'ease-out' }); if (x.fresh) setTimeout(() => { if (screen.isConnected) snd('win'); }, 260); else if (x.pay) snd('star'); }
  }

  // ---------- the album ----------
  album(tab = 'beasts', fresh = new Set()) {
    const { cam } = load(), n = BEASTS.filter(b => cam.seen[b.id]).length, oops = cam.pics.oops || [], all = countOf('oops'), snap = (id, name, sub, on, isNew) => h('button', { class: 'pola', onclick: on }, h('img', { src: pic(photo(id)), alt: '', class: 'ph', loading: 'lazy', draggable: 'false' }), h('b', null, name), sub ? h('small', null, sub) : null, isNew ? h('em', null, 'NEW') : null);
    const blank = (name, sub, cls = '') => h('div', { class: 'pola none ' + cls }, h('div', { class: 'ph' }, '?'), name ? h('b', null, name) : null, sub ? h('small', null, sub) : null), order = [...BEASTS].sort((a, b) => fresh.has(b.id) - fresh.has(a.id));
    const page = tab === 'beasts' ? order.map(b => { const mine = cam.pics[b.id] || []; return mine.length ? snap(mine.at(-1), b.name, `Seen ${times(cam.seen[b.id])} · ${mine.length} of ${countOf(b.id)} photos`, () => this.big(b.name, mine, b), fresh.has(b.id)) : blank(b.name, b.hint, b.legend ? 'legend' : ''); }) : [...oops.map(id => snap(id, sayOf(id), '', () => this.big('', [id]))), ...Array.from({ length: all - oops.length }, () => blank('', 'Not yet'))];
    const t = (id, name) => h('button', { class: tab === id ? 'on' : '', 'aria-pressed': String(tab === id), onclick: () => { snd('tap'); this.album(id, fresh); } }, name), out = load().cam.set;
    this.frame('album', 'Photo album', tab === 'beasts' ? `${n} of ${BEASTS.length} animals` : `${oops.length} of ${all} bloopers`, h('div', { class: 'cam-tabs' }, t('beasts', 'Animals'), t('oops', 'Bloopers')), h('div', { class: 'cam-page' }, h('div', { class: 'cam-grid' }, page)), h('div', { class: 'loon-foot' }, button(out ? 'Back to the camera' : 'Set the camera', () => { snd('tap'); this.open(); })));
  }
  // one animal's photos, held up close
  big(name, pics, b, k = pics.length - 1) {
    snd('tap'); this.root.querySelector('.cam-big')?.remove(); const shut = () => { snd('tap'); el.remove(); }, step = (d, sign, label) => h('button', { class: 'loon-bar round', 'aria-label': label, onclick: () => this.big(name, pics, b, (k + d + pics.length) % pics.length) }, sign);
    const el = h('div', { class: 'cam-big', role: 'dialog', 'aria-label': name || 'Photo', onclick: e => { if (e.target === el) shut(); } }, h('div', { class: 'pola' }, h('img', { src: pic(photo(pics[k])), alt: name, class: 'ph', draggable: 'false' }), h('b', null, name || sayOf(pics[k])), b ? h('small', null, sayOf(pics[k]) || b.say[k % b.say.length]) : null), pics.length > 1 ? h('div', { class: 'cam-flip' }, step(-1, '‹', 'Photo before'), h('span', null, `${k + 1} of ${pics.length}`), step(1, '›', 'Next photo')) : null, h('p', null, 'A real photo, from a real trail camera'), button('Close', shut, 'blue', 'low'));
    this.root.append(el); el.querySelector('.loon-btn').focus({ preventScroll: true });
  }
}
