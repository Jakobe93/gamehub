// The wreck dive's screen: the fight's frame and glass, with a diving bell where the sailor stands. Rules in stormglass-dive.js.
import { h, btn } from '../ui.js';
import { buzz } from '../sfx.js';
import { Water } from './stormglass-water.js';
import { W, H, N, near } from './stormglass-core.js';
import { WRECKS, loadSave, store } from './stormglass-voyage.js';
import { CHEST, CRUST, AIR, DECKS, KINDS, start, swap, comeUp } from './stormglass-dive.js';
import { panel, salv } from './stormglass-port.js';
import { asset } from '../assets.js';
import { snd, musicOn, setMusic, noteBtn } from './stormglass-sound.js';

const pic = (n, cls = '') => h('img', { src: asset(`assets/stormglass/d_${n}.webp`), class: cls, alt: '', draggable: 'false' });
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, still() ? 0 : ms));
const at = i => `translate(${i % W * 100}%, ${Math.floor(i / W) * 100}%)`, place = (c, i) => { c.style.transform = at(i); c.style.setProperty('--x', i % W); };
const TIPS = [['chest', 'Chests are heavy. They sink a row with every swap, and the bell winches them in from the bottom row.'], ['crust', 'Barnacles hold chests up. Match right next to them to break them.'], [1, 'Every swap costs a breath. Match Tide to get air back, or four of anything for a free swap.']];
const tips = () => TIPS.map(([p, t]) => h('div', { class: 'dv-tip' }, typeof p === 'number' ? h('i', { class: 'sg-g g' + p }) : pic(p), h('span', null, t)));

// one dive at a time; it is kept in the save, so a reload carries on where it was
export function diving(ctx, X, ui) { const d = ctx.store.dive ||= new Dive(ui.dive || X.s.dive?.id); d.X = X; d.ui = ui; d.back = () => { ctx.store.dive = null; X.go('sea'); }; if (!d.root.isConnected) setTimeout(() => d.first()); return d.root; }

class Dive {
  constructor(id) {
    const s = loadSave(); this.w = WRECKS.find(w => w.id === (s.dive?.id || id)) || WRECKS[0];
    if (s.dive) this.d = { ...s.dive.d, ev: [] }; else { this.d = start(this.w.kind); s.v.dived[this.w.id] = s.v.fights; store(s); this.keep(); }
    this.cells = Array(N).fill(null); this.sel = -1; this.busy = false; this.seen = { ...this.d.haul };
    this.water = new Water(still()); this.gems = h('div', { class: 'sg-gems' }); this.say = h('div', { class: 'sg-say', 'aria-live': 'polite' });
    this.board = h('div', { class: 'sg-board', onpointerdown: e => this.down(e), onpointermove: e => this.move(e), onpointerup: () => { this.drag = null; }, onpointercancel: () => { this.drag = null; } }, this.water.el, this.gems, this.water.front, h('div', { class: 'dv-line' }), this.say);
    const div = c => h('div', { class: c }); this.bar = div('sg-bar'); this.air = div('sg-head l'); this.bell = h('div', { class: 'sg-fig l' }, pic('bell', 'dv-bell')); this.haul = div('sg-met l'); this.go = div('sg-spells l'); this.where = div('sg-head r'); this.decks = div('sg-spells r');
    this.root = h('div', { class: 'sg voy dv' }, ['l', 'r'].flatMap(k => [div(`sg-low ${k}`), div(`sg-pan ${k}`)]), this.air, this.bell, this.haul, this.go, h('div', { class: 'sg-mid' }, this.bar, this.board), this.where, h('div', { class: 'sg-fig r' }), h('div', { class: 'sg-met r' }, h('div', { class: 'dv-h' }, 'How deep will you go?')), this.decks);
    this.sync(this.d.b); this.draw(); requestAnimationFrame(() => this.water.set(H, false));
  }
  keep() { const s = loadSave(), { ev, ...d } = this.d; store({ ...s, dive: this.d.end ? undefined : { id: this.w.id, d } }); }
  first() { const s = loadSave(); if (s.dived) return; store({ ...s, dived: true }); panel('How to dive', h('div', { class: 'dv-tips' }, tips()), [['Down we go', null, 'primary']]); }
  draw() {
    const d = this.d, D = DECKS[d.deck], n = Math.max(0, this.shownAir ?? d.air);
    this.bar.replaceChildren(h('b', { class: 'status' }, D.name), h('span', { class: 'in' }, `${D.fathoms} fathoms down`), noteBtn(h, !musicOn(), () => { setMusic(!musicOn()); this.draw(); }));
    this.air.replaceChildren(h('div', { class: 'nm' }, h('b', null, 'Diving bell'), h('small', null, 'Air')), h('div', { class: 'hp air' + (n <= 4 ? ' low' : '') }, h('i', { style: { width: `${Math.min(100, n / AIR * 100)}%` } }), h('span', null, `${n} breath${n === 1 ? '' : 's'}`)));
    this.where.replaceChildren(h('div', { class: 'nm' }, h('b', null, this.w.name.replace(/^The /, '')), h('small', null, 'Wreck dive')), h('div', { class: 'hp deck' }, h('i', { style: { width: `${(d.deck + 1 - d.left / D.chests) / DECKS.length * 100}%` } }), h('span', null, `Deck ${d.deck + 1} of ${DECKS.length}`)));
    this.haul.replaceChildren(h('div', { class: 'dv-h' }, 'Your haul so far'), ...Object.keys(KINDS).map(k => h('div', { class: 'dv-it', 'data-k': k, title: KINDS[k] }, salv(k), h('b', null, String(this.seen[k])))));
    const any = Object.values(d.haul).some(Boolean) || d.gold; this.go.replaceChildren(h('p', { class: 'dv-p' }, 'Come up now and keep it all, or go deeper. If the air runs out you lose half.'), btn(any ? 'Come up with it' : 'Come up', () => this.up(), 'primary big'));
    this.decks.replaceChildren(...DECKS.map((x, i) => h('div', { class: 'dv-deck' + (i === d.deck ? ' now' : i > d.deck ? ' off' : '') }, pic('chest'), h('div', null, h('b', null, x.name), i < d.deck ? 'All found' : i === d.deck ? `${x.chests - d.left} of ${x.chests} found` : x.chests === 1 ? 'One chest, worth the most' : `${x.chests} chests`), h('span', { class: 'v' }, i < d.deck ? 'Done' : i === d.deck ? 'Here' : 'Next'))), ...tips());
    this.root.classList.toggle('mine', !this.busy);
  }
  gem(i, g) { const c = h('div', { class: 'sg-c wet' + (g === CHEST ? ' ch' : g === CRUST ? ' cr' : '') }, g === CHEST ? pic('chest') : g === CRUST ? pic('crust') : h('i', { class: 'sg-g g' + g })); c.g = g; place(c, i); return c; }
  sync(b) { this.gems.replaceChildren(); this.cells = b.map((g, i) => g == null ? null : this.gem(i, g)); this.gems.append(...this.cells.filter(Boolean)); }
  pick(i) { this.cells[this.sel]?.classList.remove('sel'); this.sel = i; this.cells[i]?.classList.add('sel'); }
  where_(e) { const r = this.board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - this.board.clientLeft) / this.board.clientWidth * W), y = Math.floor((e.clientY - r.top - this.board.clientTop) / this.board.clientHeight * H); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; }
  down(e) {
    if (this.busy || this.d.end) return; e.preventDefault(); const i = this.where_(e); if (i < 0 || this.d.b[i] === CRUST) return;
    if (this.sel >= 0 && near(this.sel, i)) { this.swap(this.sel, i); return; }
    this.pick(this.sel === i ? -1 : i); this.drag = { i, x: e.clientX, y: e.clientY }; try { this.board.setPointerCapture(e.pointerId); } catch { }
  }
  move(e) {
    const d = this.drag; if (!d || this.busy) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < this.board.clientWidth / W * .42) return;
    this.drag = null; const j = Math.abs(dx) > Math.abs(dy) ? d.i + Math.sign(dx) : d.i + Math.sign(dy) * W; if (j >= 0 && j < N && near(d.i, j)) this.swap(d.i, j);
  }
  async swap(i, j) {
    this.pick(-1); this.drag = null;
    if (!swap(this.d, i, j)) { for (const [p, q] of [[i, j], [j, i]]) if (this.d.b[p] !== CRUST) this.cells[p]?.firstChild.animate([{ transform: 'none' }, { transform: `translate(${(q % W - p % W) * 38}%, ${(Math.floor(q / W) - Math.floor(p / W)) * 38}%)` }, { transform: 'none' }], 240); snd('slide', .3, .8); return; }
    this.keep(); await this.play();
  }
  async play() {
    this.busy = true; this.root.classList.remove('mine'); let combo = 0; const T = still() ? 1 : 0;
    for (const e of this.d.ev) {
      if (!this.root.isConnected) break;
      switch (e.k) {
        case 'swap': this.trade([[e.i, e.j]], 180); snd('slide', .5); await wait(190); break;
        case 'sink': this.trade(e.sunk, 260); snd('slide', .35, .6); await wait(270); break;
        case 'clear': combo++; for (const [i] of e.cells) this.gone(i); for (const i of e.crust) this.gone(i, true); if (e.crust.length) snd('anchor', .5, .8); snd(`glass${1 + combo % 2}`, .5, Math.min(1.7, .9 + combo * .1)); snd('water', .2, 1.2); if (combo > 2) this.shout(`${combo} in a row`); await wait(290); break;
        case 'orb': { const c = this.gem(e.i, 7); this.cells[e.i]?.remove(); this.cells[e.i] = c; this.gems.append(c); snd('orb', .5); this.shout('Storm orb!', 'orb'); await wait(160); break; }
        case 'fall': this.drop(e.b, 280); await wait(290); break;
        case 'air': this.shownAir = null; this.shout(`+${e.n} breath${e.n > 1 ? 's' : ''}`, 'tide'); snd('heal', .35, 1.3); break;
        case 'chest': await this.winch(e); break;
        case 'free': this.shout('Free swap'); snd('orb', .3, 1.3); await wait(300); break;
        case 'stir': this.shout('No moves left: the water stirs the glass'); this.sync(e.b); await wait(500); break;
        case 'deck': this.draw(); this.shout('Deeper', 'tide'); snd('tidein', .6); await wait(500); await this.gems.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }], { duration: 420 * (1 - T), easing: 'ease-in' }).finished; this.sync(e.b); this.gems.animate([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520 * (1 - T), easing: 'ease-out' }); await wait(520); break;
      }
    }
    this.shownAir = null; this.busy = false; this.seen = { ...this.d.haul }; this.sync(this.d.b); this.draw();
    if (this.d.air <= 4 && !this.d.end) { snd('bell', .3, 1.2); buzz(40); }
    if (this.d.end) this.over();
  }
  trade(pairs, ms) { for (const [i, j] of pairs) { const a = this.cells[i], b = this.cells[j]; this.cells[i] = b; this.cells[j] = a; for (const [c, to, from] of [[a, j, i], [b, i, j]]) if (c) { place(c, to); c.animate([{ transform: at(from) }, { transform: at(to) }], { duration: still() ? 0 : ms, easing: 'ease-in-out' }); } } }
  gone(i, crack) { const c = this.cells[i]; if (!c) return; this.cells[i] = null; c.classList.add('gone'); if (crack) c.firstChild.animate([{ transform: 'none', filter: 'brightness(1.8)' }, { transform: 'rotate(9deg) scale(1.1)', offset: .4 }, { transform: 'rotate(-14deg) scale(.3)', opacity: 0 }], { duration: 300, fill: 'forwards' }); setTimeout(() => c.remove(), 300); }
  drop(b, ms) {
    for (let x = 0; x < W; x++) {
      const col = []; for (let y = H - 1; y >= 0; y--) { const c = this.cells[y * W + x]; if (c) col.push([c, y]); this.cells[y * W + x] = null; }
      let up = 0; for (let y = H - 1, k = 0; y >= 0; y--, k++) { const i = y * W + x; let c, from; if (col[k]) [c, from] = col[k]; else { c = this.gem(i, b[i]); this.gems.append(c); from = -1 - up++; } this.cells[i] = c; place(c, i); if (y - from) c.animate([{ transform: `translate(${x * 100}%, ${from * 100}%)` }, { transform: at(i) }], { duration: still() ? 0 : ms * Math.min(1.15, .55 + (y - from) * .1), easing: 'cubic-bezier(.4,0,.7,1)' }); }
    }
  }
  // a chest goes up to the bell, and what was in it goes into the haul
  async winch(e) {
    const c = this.cells[e.i]; this.cells[e.i] = null; if (!c) return; const R = this.root.getBoundingClientRect(), a = c.getBoundingClientRect(), b = this.bell.getBoundingClientRect(), f = pic('chest', 'dv-fly'); Object.assign(f.style, { width: a.width + 'px', left: a.left - R.left + 'px', top: a.top - R.top + 'px' }); this.root.append(f); c.remove();
    snd('coins', .5); snd('tangle', .3, .8); const go = f.animate([{ transform: 'none' }, { transform: 'translateY(-18px) scale(1.25)', offset: .25 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height * .55 - a.top - a.height / 2}px) scale(.55)`, opacity: .9 }], { duration: still() ? 0 : 760, easing: 'ease-in-out', fill: 'forwards' }); await go.finished; f.remove();
    for (const k in e.got) this.seen[k] += e.got[k]; this.draw(); for (const k in e.got) this.haul.querySelector(`[data-k=${k}]`)?.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], 360); this.shout(Object.entries(e.got).map(([k, n]) => `+${n} ${KINDS[k].toLowerCase()}`).join(', ')); await wait(260);
  }
  shout(t, cls = '') { this.say.replaceChildren(h('b', { class: cls }, t)); this.say.firstChild.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: .25 }, { opacity: 1, transform: 'none', offset: .75 }, { opacity: 0 }], { duration: 900, fill: 'forwards' }); }
  up() { if (this.busy || this.d.end) return; comeUp(this.d); this.seen = { ...this.d.haul }; this.over(); }
  over() {
    if (this.root.querySelector('.sg-end')) return; const d = this.d, s = loadSave(); for (const k in d.haul) s.v.salvage[k] += d.haul[k]; s.gold += d.gold; s.dive = undefined; store(s); this.draw();
    const some = Object.keys(KINDS).filter(k => d.haul[k]), out = d.end === 'out'; snd(d.end === 'all' ? 'win' : out ? 'lose' : 'tideout', .6);
    this.root.append(h('div', { class: 'sg-end sv-end' }, h('h2', null, d.end === 'all' ? 'You’ve cleaned her out' : out ? 'Out of air' : 'Back on deck'), pic('sack', 'dv-sack'),
      h('p', null, d.end === 'all' ? 'Every chest, all three decks. The bell will want polishing.' : out ? 'They hauled you up in a hurry, and half of it went back down.' : d.air === 1 ? 'You came up with one breath to spare. Nobody needs to know.' : `You came up with ${d.air} breaths to spare. The bell only leaked a little.`),
      h('div', { class: 'sv-pay' }, some.map(k => h('span', { class: 'sv-tag' }, salv(k), `${d.haul[k]} ${KINDS[k].toLowerCase()}`)), d.gold ? h('span', { class: 'sv-tag' }, `${d.gold} gold`) : null, some.length || d.gold ? null : h('p', null, 'Nothing in the sack but water.')),
      h('p', null, 'Fight once more and you can dive here again.'),
      h('div', { class: 'sv-acts' }, btn('Refits', () => { this.ui.tab = 'wright'; this.ui.yard = 'refit'; const b = this.back; this.X.ctx.store.dive = null; b(); this.X.go('port'); }), btn('Sail on', () => this.back(), 'primary big'))));
  }
}
