// Reel Lakes on screen: the maps of the real lakes, a level, and the wooden signs that open over both.
import { h, modal, toast } from '../ui.js';
import { asset } from '../assets.js';
import { playSound, preloadSounds, loopSound, dropSound, isMuted, setMuted, buzz } from '../sfx.js';
import { W, H, N, TROUT, LILY, BOOT, FROZEN, HOLE, LURES, LAKES, keyOf, find, kindOf, legal, movesOf, worth, beside } from './loonlake-core.js';
import { FULL, SETS, WIN, STAR, SPARE, DAILY, MEAL, MORE, CLAYS, NEWBEAST, AGAIN, load, nextIn, takeWorm, winLevel, reached, starTotal, adsLeft, adWorm, pickLures, pickLake, dayNo, dayRun, startDay, endDay, spend, landed, fedToday, PONDS, LAND, isOpen, licence, stamp } from './loonlake-save.js';
import { Lodge, fishPic } from './loonlake-lodge.js';
import { Range, WOODS } from './loonlake-range.js';
import { TrailCam } from './loonlake-cam.js';
import { camReady } from './loonlake-wild.js';
import { MAPS } from './loonlake-map.js';
import { SONGS, forget } from './loonlake-song.js';
import { showAd, loadAds } from './loonlake-ads.js';

export const pic = n => asset(`assets/loonlake/${n}.webp`), img = (n, cls = '', alt = '') => h('img', { src: pic(n), class: cls, alt, draggable: 'false' });
const KIND = [...LURES, 'trout', 'lily', 'boot'], CARVED = new Set([...LURES, 'trout', 'lily']);
let set = '';   // the lure set in use
const lure = (n, cls, alt) => img(set && CARVED.has(n) ? `${set}/${n}` : n, cls, alt);
const GOAL = { lily: 'lily', ice: 'ice1', boot: 'boot' }, ONE = ['a bobber', 'a minnow', 'a frog', 'a spoon', 'a squid', 'a crayfish'], NAMES = { 0: 'bobbers', 1: 'minnows', 2: 'frogs', 3: 'spoons', 4: 'squid', 5: 'crayfish', lily: 'lily pads', ice: 'ice', boot: 'old boots' };
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
// All of them are set to the same loudness through a phone speaker, so the numbers here only trim them
const SND = Object.fromEntries(Object.entries({ tap: .6, pick: .6, swap: .63, no: .53, pop1: .57, pop2: .57, pop3: .57, pop4: .57, pop5: .57, pop6: .57, land: .53, made: .53, reel: .53, splash: .6, wave: .6, ice: .53, freeze: .6, lily: .6, boot: .6, star: .53, win: .47, lose: .53 }).map(([k, vol]) => [k, [`rl-${k}`, vol]]));
const TUNE = { loon: 40.8511, sup: 34.2857, ice: 34.2857, woods: 35.5556, ness: 39.1837 };   // how long each lake's tune is, in seconds
export const snd = (k, rate = 1) => playSound(SND[k][0], { vol: SND[k][1], rate });
export const bg = n => ({ backgroundImage: `url("${pic(n)}")` });
// send a line about how it went to somebody, with a link to the game
export function tell(line) {
  const text = `${line}\n${location.origin + location.pathname}#/game/loonlake`;
  if (navigator.share) navigator.share({ text }).catch(() => { }); else navigator.clipboard?.writeText(text).then(() => toast('Copied. Paste it anywhere'), () => toast('Couldn’t copy it'));
}
export const button = (label, on, color = 'green', cls = '') => h('button', { class: 'loon-btn ' + cls, style: bg('b_' + color), onclick: on, disabled: !on }, h('span', null, label));
const SWIMS = { loon: [.43, .68], sup: [.69, .56], woods: [.59, .215] };   // one loon on the map, on a quiet bit of water. None on the ice or in Scotland
const PAGE = 20;
export const dayName = n => new Date(2026, 11, 30 + n).toLocaleDateString('en-CA', { weekday: 'long', day: 'numeric', month: 'long' });
export const midnight = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; };
export const clock = ms => { const s = Math.ceil(ms / 1000); const two = n => String(n).padStart(2, '0'); return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
// all: what the level asked for, so the ring round each goal can fill as it is brought in
const goalEls = (left, all = left) => Object.entries(left).map(([k, n]) => h('button', { class: 'loon-goal' + (n ? '' : ' ok'), 'data-goal': k, 'aria-label': `${NAMES[k]}, ${n ? `${n} to go` : 'done'}. How do I get them?` }, h('i', { style: { background: `conic-gradient(#8df05a ${(1 - n / all[k]) * 100}%, #04182c80 0)` } }), lure(GOAL[k] || KIND[k]), h('b', null, n ? String(n) : '✓')));
// tap something on the sign to read how it is brought in
const HOW = { ice: 'Match the lures sitting on the icy squares. Every match cracks the ice once, and thick ice takes two.', lily: 'Lily pads can’t be moved. Match lures right beside one and it floats away.', boot: 'Boots can’t be matched. Clear the lures underneath, so a boot sinks and drops off the bottom row.' };
const how = k => HOW[k] || `Line up three or more ${NAMES[k]} and they count. Swap a rainbow trout with ${ONE[k]} to reel in every one on the board.`;
export const chart = ({ id }) => { const { w, h: t, d } = MAPS[id].shore; return [img('chart'), h('u', { html: `<svg viewBox="-4 -4 ${w + 8} ${t + 8}" aria-hidden="true"><path d="${d}"/></svg>` })]; };   // a lake drawn on a folded chart
// a thing you can press on the map: a picture, and its name under it
const thing = (art, name, on, cls = '', label = name, dot = false) => h('button', { class: 'loon-thing ' + cls, 'aria-label': label, onclick: on }, h('span', null, art), name, dot ? h('i', { class: dot === true ? '' : 'n' }, dot === true ? null : dot) : null);
const icon = d => h('span', { class: 'ico', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>` }), PAUSE = '<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>', LOCK = '<path d="M6 10V8a6 6 0 0 1 12 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm3 0h6V8a3 3 0 0 0-6 0z"/>', FILM = '<rect x="1.5" y="4" width="21" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 8.4v7.2l6-3.6z"/>';
const starRow = n => h('span', { class: 'loon-stars', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(i => h('i', { class: i <= n ? 'on' : '' }, '★')));

const TIPS = {
  0: 'Swap two lures that sit side by side. Three in a row and they’re off the hook!', 1: 'Line up four, or make an L, a T or a plus, and you get a rainbow trout. Swap it with a lure to reel in every one of that kind.', 2: 'Lily pads don’t budge. Match lures right beside them and they float away.',
  4: 'Somebody lost their boots. Clear the lures under a boot until it sinks to the bottom.', 5: 'Match lures on top of the ice to crack it.', 9: 'Thick ice takes two cracks. Swap two trout together and the whole lake jumps.',
  20: 'Superior has waves. The marked row slides one step along when the count runs out, so plan for it!',
  ice0: 'The marked squares freeze solid when the count runs out. Match a frozen lure, or match beside it, to set it free.', woods0: 'That pelican steals the lure in her square, and up to three like it from your catch. Feed her one you don’t need!',
  ness0: 'Something lives in this loch. It eats the marked column when the count runs out, and none of that counts for you.',
};

// a smooth line through the levels
const curve = p => p.slice(1).reduce((d, b, i) => { const a = p[i], z = p[i - 1] || a, c = p[i + 2] || b, n = v => v.toFixed(1); return d + `C${n(a[0] + (b[0] - z[0]) / 6)} ${n(a[1] + (b[1] - z[1]) / 6)} ${n(b[0] - (c[0] - a[0]) / 6)} ${n(b[1] - (c[1] - a[1]) / 6)} ${n(b[0])} ${n(b[1])}`; }, `M${p[0].map(v => v.toFixed(1)).join(' ')}`);
// a mouse can pull the map about too; fingers scroll it by themselves
function drag(el) {
  let from = null, moved = false;
  el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; from = [e.clientX + el.scrollLeft, e.clientY + el.scrollTop, e.clientX, e.clientY]; moved = false; });
  el.addEventListener('pointermove', e => { if (!from) return; if (!(e.buttons & 1)) { from = null; return; } if (Math.hypot(e.clientX - from[2], e.clientY - from[3]) > 6) moved = true; if (moved) el.scrollTo(from[0] - e.clientX, from[1] - e.clientY); });
  el.addEventListener('click', e => { from = null; if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}

export class Lake {
  constructor(ctx) {
    this.root = h('div', { class: 'loon' }); this.evn = -1; this.run = -1; this.busy = false; this.sel = -1;
    this.tick = setInterval(() => { this.music(); if (!this.root.isConnected) { if (this.seen) { clearInterval(this.tick); dropSound('rl-m-' + this.tuneOf); SONGS.forEach(x => forget(x.id)); } return; } this.seen = true; this.worms(); }, 500);
    this.root.addEventListener('click', e => { const g = e.target.closest?.('.loon-goal'), was = this.root.querySelector('.loon-how'), same = was?.dataset.k === g?.dataset.goal; was?.remove(); if (g && !same) this.how(g); });
    const s = load(); set = s.lure; this.lake = LAKES.find(l => l.id === s.lake && isOpen(s, l)) || LAKES[0]; loadAds();
    preloadSounds(Object.values(SND).map(s => s[0])); for (const n of [...KIND, 't_a', 't_b', 'ice1', 'ice2', 'plank', 'frame', 'sign', 'ringw', 'drop', 'wave', 'frost', 'pelican', 'nessie']) new Image().src = pic(n);
  }
  update(st, ctx) {
    this.st = st; this.ctx = ctx;
    if (st.lv == null) { if (!this.mode) this.title(); else if (this.mode === 'level') { if (this.hang) this.lodge(...this.hang); else this.map(); this.hang = null; } return; }
    if (st.run !== this.run) { this.level(); this.evn = st.evn; return; }
    if (st.evn !== this.evn) { this.evn = st.evn; this.play(st.ev); }
  }
  // each lake has its own tune, under its map and its levels. It stops with the sound button, a hidden tab or leaving the game
  music() {
    const { id } = this.mode === 'level' ? this.at.lake : this.mode === 'range' ? WOODS : this.lake; if (this.tuneOf !== id) { this.tune?.stop(); this.tune = null; if (this.tuneOf) dropSound('rl-m-' + this.tuneOf); this.tuneOf = id; }
    if (this.root.isConnected && !document.hidden && !isMuted() && !this.choir) (this.tune ||= loopSound('rl-m-' + id, TUNE[id]))?.set(.26, 1);
    else { this.tune?.stop(); this.tune = null; }
  }
  // worms, coins and stars, with nothing behind them so the painting shows
  hud(only) {
    const cell = (k, art, label, on, small) => h('button', { class: 'hc ' + k, 'aria-label': label, onclick: () => { if (!this.busy) on(); } }, h('span', { class: 'hi' }, img(art), k === 'worm' ? h('em', null, '+') : null), h('span', { class: 'ht' }, h('b'), small ? h('small') : null)), all = { worm: () => cell('worm', 'worm', 'Worms', () => { if (load().worms < FULL) this.out(); }, true), coin: () => cell('coin', 'coin', 'Coins', () => this.purse()), star: () => cell('star', 'star', 'Stars', () => this.lodge()) };
    return this.counts = h('div', { class: 'hud' }, (only || ['worm', 'coin', 'star']).map(k => all[k]()));
  }
  purse() {
    snd('tap'); const line = (n, t) => h('div', { class: 'pay' }, h('span', null, t), h('b', null, img('coin'), `+${n}`));
    this.open(img('coin', 'prize'), h('h3', null, `${load().coins.toLocaleString()} coins`), line(WIN, 'Clear a level'), line(STAR, 'Every new star'), line(SPARE, 'Each move left over'), line(DAILY, 'Win the Daily Catch'), line(DAILY, 'Shoot the Daily Pull'), line(MEAL, 'Each fish you feed, daily'), line(NEWBEAST, 'A new animal on the Trail Cam'), line(CLAYS, 'Pull!, at most a day'), h('p', { class: 'tip' }, `Spend them on five more moves (${MORE}), or on things for your pond.`), button('Close', () => this.close(), 'blue', 'low'));
  }
  how(goal) {
    const k = goal.dataset.goal, a = goal.getBoundingClientRect(), r = this.root.getBoundingClientRect(), wide = Math.min(300, r.width - 24), x = Math.max(12, Math.min(r.width - wide - 12, a.left - r.left + a.width / 2 - wide / 2)), n = +(goal.querySelector('b').textContent) || 0; snd('tap');
    this.root.append(h('div', { class: 'loon-how', role: 'status', 'data-k': k, style: `left: ${x}px; top: ${a.bottom - r.top + 12}px; width: ${wide}px; --at: ${a.left - r.left + a.width / 2 - x}px` }, h('b', null, `${NAMES[k][0].toUpperCase() + NAMES[k].slice(1)}: ${n ? `${n} to go` : 'done!'}`), h('p', null, how(k))));
    const hit = k === 'ice' ? this.tiles?.filter((_, i) => this.ice[i]) : this.cells?.filter(c => c && String({ [LILY]: 'lily', [BOOT]: 'boot' }[c.g] ?? kindOf(c.g)) === k).map(c => c.firstChild);   // and they wave at you from the board
    if (this.mode === 'level' && !this.sheet && !still()) for (const el of hit || []) el.animate(k === 'ice' ? [{ filter: 'brightness(1)' }, { filter: 'brightness(1.5)' }, { filter: 'brightness(1)' }] : [{ scale: 1 }, { scale: 1.22, rotate: '-7deg' }, { scale: 1.22, rotate: '7deg' }, { scale: 1 }], { duration: 480, iterations: 2 });
  }
  lodge(tab, news) { this.close(); snd('tap'); new Lodge(this, tab, news); }
  pauseBtn() { return h('button', { class: 'loon-bar round', 'aria-label': 'Pause', onclick: () => this.pause() }, icon(PAUSE)); }
  // the Game Night bar is hidden in this game, so its buttons are pressed from here
  pause() {
    const bar = [...document.querySelectorAll('.topbar .btn')], inLevel = this.st.lv != null && !this.st.end, sound = button('', () => { setMuted(!isMuted()); say(); if (!isMuted()) snd('tap'); }, 'blue', 'low'), say = () => { sound.firstChild.textContent = isMuted() ? 'Sound: off' : 'Sound: on'; }; say();
    this.open(h('h3', null, 'Paused'), button(inLevel ? 'Keep fishing' : this.mode === 'map' ? 'Back to the map' : 'Back', () => this.close()), sound, button('How to play', () => bar.at(-1).click(), 'blue', 'low'), inLevel ? button('Leave the level', () => this.quit(), 'blue', 'low') : null, button('Game Night', () => bar[0].click(), 'blue', 'low'));
  }
  worms() {
    const s = load(), t = nextIn(s); for (const [k, v] of [['.worm b', s.worms], ['.worm small', t ? clock(t) : 'Full'], ['.coin b', s.coins.toLocaleString()], ['.star b', starTotal(s)]]) { const el = this.counts?.querySelector(k); if (el && el.textContent !== String(v)) el.textContent = v; }
    if (this.timer) { if (s.worms && this.outOpen) this.close(); else this.timer.textContent = clock(this.tomorrow ? midnight() : t); }
  }

  // ---------- the title screen ----------
  title() {
    this.mode = 'title'; const { lake } = this, s = load(), left = this.dailies(s).filter(d => !d.done).length; this.root.className = 'loon at-title';
    this.root.replaceChildren(...this.backs(lake), h('h2', null, img('logo', '', 'Reel Lakes')), ...SWIMS[lake.id] ? [img('loon-lake', 'swims')] : [], h('div', { class: 'loon-top' }, this.hud(), this.pauseBtn()),
      h('div', { class: 'loon-start' }, button('Play', () => { snd('tap'); this.map(); }), h('p', null, `${lake.name} · Level ${reached(s, lake) + 1}`), h('div', { class: 'daily' }, button('Dailies', () => this.today(), 'blue'), left ? h('i', null, String(left)) : null))); this.worms();
  }
  backs(lake) { return [h('div', { class: 'loon-back wide', style: bg('back-' + lake.id) }), h('div', { class: 'loon-back tall', style: bg(`back-${lake.id}-tall`) })]; }

  // ---------- the map ----------
  map() {
    this.mode = 'map'; this.run = -1; const { lake } = this, s = load(), at = reached(s, lake), all = lake.levels.length, page = this.page ??= Math.floor(at / PAGE), first = page * PAGE, spots = MAPS[lake.id].spots.slice(0, all - first), here = at - first, on = here >= 0 && here < spots.length;
    const ns = spots.map(([x, y], k) => {
      const i = first + k, open = i <= at, n = s.stars[keyOf(lake, i)] || 0;
      return h('button', { class: 'loon-node ' + (i === at ? 'now' : open ? 'done' : 'lock'), style: { left: `${x * 100}%`, top: `${y * 100}%`, ...bg(i === at ? 'n_now' : open ? 'n_done' : 'n_lock') }, disabled: !open, 'aria-label': `Level ${i + 1}${open ? n ? `, ${n} stars` : '' : ', locked'}`, onclick: () => this.card(keyOf(lake, i)) }, h('b', null, String(i + 1)), n ? h('span', null, '★'.repeat(n)) : null);
    });
    this.root.className = 'loon at-map'; this.sheet = null; this.outOpen = false; this.timer = null; const line = curve(spots.map(([x, y]) => [x * 300, y * 200]));
    const trail = `<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/><path class="dots" d="${line}"/></svg>`;
    const land = h('div', { class: 'loon-land', style: bg('map-' + lake.id) }, h('div', { class: 'trail', html: trail }), ns, this.loon(lake)), scroll = h('div', { class: 'loon-scroll' }, land), to = (x, y, how) => scroll.scrollTo({ left: land.clientWidth * x - scroll.clientWidth / 2, top: land.clientHeight * y - scroll.clientHeight / 2, behavior: how });
    drag(scroll);
    this.root.replaceChildren(scroll, h('div', { class: 'loon-top' }, this.hud(), this.pauseBtn()), h('div', { class: 'loon-name' }, h('h2', null, lake.name), h('p', null, lake.place), this.pages(page, first, all)), this.small(spots, on ? here : here < 0 ? 0 : spots.length, to), h('div', { class: 'loon-shelf' }, thing([img('plaque'), landed(s).length ? fishPic(landed(s).at(-1).id, 'sing', 4) : null], 'Lodge', () => this.lodge(), 'lodge'), this.dayTile(s)),
      h('div', { class: 'loon-foot' }, thing(chart(lake), 'Lakes', () => this.lakes(), 'chart'), button(`Play level ${at + 1}`, () => this.card(keyOf(lake, at))), thing(img('box'), 'Tackle', () => this.tackle(), 'box'))); this.worms();
    requestAnimationFrame(() => to(...spots[on ? here : here < 0 ? 0 : spots.length - 1])); const opened = stamp(); if (opened) this.granted(opened);
  }
  // a lake is fished twenty levels at a time, round the same shore
  pages(page, first, all) {
    const go = (n, sign, label) => h('button', { 'aria-label': label, disabled: n < 0 || n * PAGE >= all, onclick: () => { this.page = n; snd('tap'); this.map(); } }, sign);
    return all > PAGE ? h('div', { class: 'loon-pages' }, go(page - 1, '‹', 'Earlier levels'), h('span', null, `Levels ${first + 1} to ${Math.min(all, first + PAGE)}`), go(page + 1, '›', 'Later levels')) : null;
  }
  // the whole lake in the corner of a small screen, with your levels on it. Tap it to look there
  small(spots, at, to) {
    const { w, h: t, box: [l, u, r, b], d } = MAPS[this.lake.id].shore, me = Math.min(at, spots.length - 1), spot = ([x, y]) => [(x - l) / (r - l) * w, (y - u) / (b - u) * t], dot = spots.map(spot), [cx, cy] = dot[me];
    return h('button', { class: 'loon-small', style: bg('paper'), 'aria-label': 'The whole lake. Tap a place to look there', onclick: e => { const q = e.currentTarget.querySelector('svg').getBoundingClientRect(), x = (e.clientX - q.left) / q.width, y = (e.clientY - q.top) / q.height; if (e.detail) to(l + x * (r - l), u + y * (b - u), 'smooth'); else to(...spots[me], 'smooth'); },
      html: `<svg viewBox="0 0 ${w} ${t}" width="${w}" height="${t}" aria-hidden="true"><path d="${d}"/>${dot.slice(0, at).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('')}${at === me ? `<circle class="me" cx="${cx}" cy="${cy}" r="6"/>` : ''}</svg>` });
  }
  loon(lake) { if (!SWIMS[lake.id]) return null; const [x, y] = SWIMS[lake.id], el = img('loon', 'loon-here'); Object.assign(el.style, { left: `${x * 100}%`, top: `${y * 100}%` }); return el; }
  // ---------- picking a lake, and lures ----------
  lakes() {
    const s = load(), card = (l, i) => {
      const open = isOpen(s, l), next = !open && isOpen(s, LAKES[i - 1]), { wall, pond } = next ? licence(s, l) : {};
      return h('button', { class: 'loon-card' + (open ? '' : ' shut'), onclick: () => { if (open) this.fish(l); else if (next) this.permit(l); else { snd('no'); toast(`Open ${LAKES[i - 1].name} first`); } }, style: bg('card-' + l.id) }, h('span', null, h('b', null, l.name), h('small', null, open ? `${l.place} · ${l.levels.length} levels` : next ? 'Needs a fishing licence' : `Fish ${LAKES[i - 1].name} first`)), h('em', { class: 'loon-bar' }, ...open ? [h('i', null, '★'), `${starTotal(s, l)} of ${l.levels.length * 3}`] : next ? [`${wall + pond} of 2 stamps`] : [icon(LOCK)]));
    };
    this.close(); this.sheet = h('div', { class: 'loon-sheet page', role: 'dialog', 'aria-label': 'Pick a lake' }, h('div', { class: 'loon-pick' }, h('button', { class: 'loon-bar round', 'aria-label': 'Close', onclick: () => this.close() }, '✕'), h('h2', null, 'Pick a lake'), LAKES.map(card)));
    this.root.append(this.sheet); this.sheet.querySelector('.round').focus({ preventScroll: true });
  }
  fish(l) { pickLake(l.id); this.lake = l; this.page = null; snd('tap'); this.map(); }
  // the licence for a lake: what it takes, and how far along you are
  paper(l, s = load()) {
    const { from, stars, need, out, put, wall, pond } = licence(s, l), fish = PONDS[from.id], row = (say, ok, n) => h('p', null, say, h('b', { class: ok ? 'ok' : '' }, ok ? '✓ Stamped' : n)), slot = (on, art) => h('i', { class: on ? 'y' : '' }, art);
    return h('div', { class: 'licence' }, img('logo'), h('h4', null, 'Fishing Licence'), h('small', null, l.name), h('small', null, l.place),
      row(fish ? `Wall: land ${LAND} fish` : `Stars: ${need} on ${from.name}`, wall, fish ? `${landed(s, from.id).length} of ${LAND}` : `${stars} of ${need}`), fish ? h('div', null, fish.slice(0, LAND).map(f => slot(stars >= f.stars, img('fish/' + f.id)))) : null,
      row(`Pond: put ${put} things in`, pond, `${out.length} of ${put}`), h('div', null, Array.from({ length: put }, (_, i) => slot(out[i], out[i] ? img('3d/i-' + out[i]) : '?'))));
  }
  permit(l) {
    snd('tap'); const { from, wall } = licence(load(), l);
    this.open(h('h3', null, 'Next lake'), this.paper(l), h('p', null, 'Get both stamps and the lake opens'), wall ? button('Go to my pond', () => this.lodge('pond', PONDS[from.id] ? from.id : 'loon')) : button('Keep fishing', () => this.fish(from)), button('Back', () => this.lakes(), 'blue', 'low'));
  }
  granted(l) { this.open(h('h3', null, 'Licence granted!'), this.paper(l), h('p', null, `${l.name} is open`), button('Fish it now', () => this.fish(l)), button('Not yet', () => this.close(), 'blue', 'low')); snd('win'); }
  tackle() {
    const total = starTotal(load()), use = id => { pickLures(id); set = id; snd('tap'); this.map(); this.tackle(); };
    this.open(h('h3', null, 'Tackle box'), h('p', null, 'Same lures, different look'), SETS.map(x => { const open = total >= x.stars, on = set === x.id; return h('button', { class: 'loon-set' + (on ? ' on' : ''), disabled: !open, 'aria-pressed': String(on), onclick: () => use(x.id) }, h('b', null, x.name, h('small', null, on ? 'In use' : open ? 'Use these' : `${x.stars} ★ to open`)), h('span', null, LURES.slice(0, 5).map(n => img(x.id ? `${x.id}/${n}` : n)))); }), button('Back to the map', () => this.close(), 'blue', 'low'));
  }
  // ---------- the Daily Catch ----------
  // everything that comes round once a day: what it is, whether it is done, and where a tap takes you
  dailies(s = load()) {
    const n = dayNo(), { end } = s.day, ponds = Object.keys(PONDS).filter(id => landed(s, id).length), go = To => () => { this.close(); new To(this); };
    return [
      { name: 'Daily Catch', back: 'card-loon', art: 'trout', done: s.day.n === n && (end?.won ? '★'.repeat(end.stars) : 'Got away'), pay: DAILY, todo: `one go, ${DAILY} coins for a win`, go: () => this.day() },
      { name: 'Daily Pull', back: 'card-woods', art: 'shell', done: s.pull.n === n && s.pull.score.toLocaleString(), pay: `${DAILY}+`, todo: `one go, ${DAILY} coins and up`, go: go(Range) },
      { name: 'Trail Cam', back: 'wild/moose10', done: !camReady(s) && !!s.cam.set && 'Set', pay: camReady(s) ? null : `${AGAIN}+`, todo: camReady(s) ? 'there are photos to see' : 'set it for tonight', go: go(TrailCam) },
      ...ponds.map(id => ({ name: ponds.length > 1 ? `Feed ${LAKES.find(l => l.id === id).name}` : 'Feed your fish', back: '3d/pond-' + id, done: fedToday(s, id) && 'Fed', pay: landed(s, id).length * MEAL, todo: `earns you ${landed(s, id).length * MEAL} coins`, go: () => this.lodge('pond', id) }))];
  }
  today() {
    const all = this.dailies(), left = all.filter(d => !d.done).length; snd('tap');
    this.open(h('h3', null, 'Today'), h('p', null, left ? `${all.length - left} of ${all.length} done` : 'All done! See you tomorrow'), h('div', { class: 'dailies' }, all.map(d => h('button', { class: d.done ? 'done' : '', style: bg(d.back), onclick: d.go, 'aria-label': `${d.name}, ${d.done ? 'done, ' + d.done : d.todo}` }, d.art ? img(d.art) : null, h('b', null, d.name), h('i', null, ...d.done ? ['✓ ' + d.done] : d.pay ? [img('coin'), String(d.pay)] : ['New photos!'])))), h('p', null, 'New ones in ', h('b', { class: 'time' })), button(this.mode === 'title' ? 'Back' : 'Back to the map', () => this.close(), 'blue', 'low'));
    this.tomorrow = true; this.timer = this.sheet.querySelector('.time'); this.worms();
  }
  dayTile(s) { const left = this.dailies(s).filter(d => !d.done).length; return thing([img('cal'), h('b', null, String(new Date().getDate()))], 'Daily', () => this.today(), 'cal', `Today’s dailies, ${left ? `${left} to do` : 'all done'}`, left && String(left)); }
  day() {
    const n = dayNo(), s = load(), run = dayRun(s, n), { L } = find('day' + n), fished = s.day.n === n, end = s.day.end; snd('tap');
    this.open(h('h3', null, 'Daily Catch'), h('p', null, dayName(n)), ...fished ? [end?.won ? [starRow(end.stars), h('p', { class: 'big' }, end.score.toLocaleString())] : h('p', { class: 'tip' }, end ? 'It got away today.' : 'You left before the end today.'), h('p', null, 'Next one in ', h('b', { class: 'time' }))] : [h('p', { class: 'tip' }, 'The same lures for everybody, one go a day. It costs no worm, and a win earns you one.'), h('p', null, `Bring in these in ${L.moves} moves`), h('div', { class: 'loon-goals' }, goalEls(L.goal))],
      run > 1 ? h('p', { class: 'best' }, `${run} days in a row`) : null, fished ? end?.won ? button('Share', () => this.share(n, end)) : null : button('Cast off', () => { if (startDay(n)) { this.close(); this.ctx.send({ type: 'play', lv: 'day' + n }); } }), button('Today’s dailies', () => this.today(), 'blue', 'low'));
    if (fished) { this.tomorrow = true; this.timer = this.sheet.querySelector('.time'); this.worms(); }
  }
  share(n, { stars, score }) {
    tell(`Reel Lakes Daily Catch, ${dayName(n)}: ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${score.toLocaleString()}`);
  }
  card(lv) {
    snd('tap'); const s = load(), { L, i } = find(lv), n = s.stars[lv] || 0;
    this.open(h('h3', null, `Level ${i + 1}`), starRow(n), TIPS[lv] ? h('p', { class: 'tip' }, TIPS[lv]) : null, h('p', null, `Bring in these in ${L.moves} moves`), h('div', { class: 'loon-goals' }, goalEls(L.goal)), s.best[lv] ? h('p', { class: 'best' }, `Your best: ${s.best[lv].toLocaleString()}`) : null, button('Cast off', () => this.go(lv), 'green'), button('Back to the map', () => this.close(), 'blue', 'low'));
  }
  go(lv) { if (!takeWorm()) { this.out(); return; } this.close(); this.ctx.send({ type: 'play', lv }); }
  // out of worms, or just short of a full box
  out() {
    const w = load().worms, more = adsLeft();
    this.open(img('loon', 'perch'), h('h3', null, w ? 'Your worms' : 'Out of worms'), h('div', { class: 'loon-five' }, Array.from({ length: FULL }, (_, i) => img('worm', i < w ? '' : 'gone'))), h('p', null, 'Next worm in ', h('b', { class: 'time' })),
      button([icon(FILM), 'Watch an ad'], more > 0 ? () => this.watch() : null, 'green', 'wide'), h('small', { class: 'left' }, more > 0 ? `15 seconds for 1 worm · ${more} left today` : 'No more ads today. New ones tomorrow'),
      button(w ? 'Close' : 'I’ll wait', () => { this.close(); if (!w && this.st.lv != null) this.ctx.send({ type: 'map' }); }, 'blue', 'low'),
      h('div', { class: 'loon-buy' }, h('div', null, h('h4', null, 'Bottomless Bait'), h('small', null, 'Pay once, fish forever.'), h('small', null, 'Not for sale yet')), button('$5', null, 'green')));
    this.outOpen = !w; this.timer = this.sheet.querySelector('.time'); this.worms();
  }
  watch() {
    this.close(); showAd(this.root, img('worm'), won => {
      if (!won || !adWorm()) { this.out(); return; }
      this.worms(); snd('star'); const lost = this.st.lv != null && this.st.end && !this.st.end.won && !find(this.st.lv).day;
      this.open(img('loon', 'perch'), h('h3', null, 'Fresh bait!'), img('worm', 'prize'), h('p', null, 'One worm, earned the hard way.'), lost ? button('Try again', () => this.go(this.st.lv)) : button(this.st.lv == null ? 'Go fishing' : 'Keep fishing', () => this.close()), lost ? button('Map', () => this.ctx.send({ type: 'map' }), 'blue', 'low') : null);
    });
  }
  open(...kids) { this.close(); this.sheet = h('div', { class: 'loon-sheet' }, h('div', { class: 'loon-sign', role: 'dialog', style: bg('sign') }, kids)); this.root.append(this.sheet); this.sheet.querySelector('.loon-btn:not(:disabled)')?.focus({ preventScroll: true }); }
  close() { this.sheet?.remove(); this.sheet = this.timer = null; this.outOpen = this.tomorrow = false; }

  // ---------- a level ----------
  level() {
    const { st } = this, { lake, i: nth, L, day } = this.at = find(st.lv), no = day ? 'Daily Catch' : `Level ${nth + 1}`; if (!day) { this.lake = lake; this.page = null; } this.mode = 'level'; this.run = st.run; this.busy = false; this.sel = -1; this.close(); this.root.className = 'loon at-level';
    this.grid = h('div', { class: 'loon-grid', tabindex: '0', role: 'application', 'aria-label': 'The board. Arrow keys move, Enter picks a lure, then an arrow swaps it.' }); this.fx = h('div', { class: 'loon-fx' }); this.tiles = []; this.cells = Array(N).fill(null);
    const under = h('div', { class: 'loon-tiles' }, st.b.map((g, i) => this.tiles[i] = h('i'))); this.next = h('div', { class: 'loon-next' }); this.marks = h('div', { class: 'loon-next', role: 'img' });
    this.deep = h('div', { class: 'loon-next deep' }); this.board = h('div', { class: 'loon-board', style: bg('frame') }, h('div', { class: 'loon-in' }, under, this.next, this.grid, this.marks, this.deep, this.fx));
    this.goals = h('div', { class: 'loon-goals' }); this.moves = h('b'); this.score = h('b'); this.fill = h('i'); this.tip = h('p', null, this.saying());
    this.meter = h('div', { class: 'loon-meter' }, this.fill, h('u', { class: 'clear', style: { left: '9%' } }, '★'), L.stars.map(n => h('u', { style: { left: `${this.along(n)}%` }, 'data-at': n }, '★')));
    this.root.replaceChildren(...this.backs(lake),
      h('div', { class: 'loon-top' }, this.pauseBtn(), h('div', { class: 'loon-name' }, h('h2', null, no), h('p', null, day ? dayName(nth) : lake.name)), this.hud(['coin'])),
      h('div', { class: 'loon-side' }, h('div', { class: 'loon-wood tall', style: bg('sign') }), h('div', { class: 'loon-wood wide', style: bg('plate') }),
        h('h3', null, no), this.goals, h('div', { class: 'loon-moves', style: bg('hud') }, this.moves, h('small', null, 'moves')), h('div', { class: 'loon-score' }, this.score, this.meter)),
      this.board, h('div', { class: 'loon-tip' }, this.tip)); this.worms();
    this.paint(st); this.shown(st.score, st.left, st.moves); this.coming(st.next); this.listen(); this.idle();
    if (!still()) this.cells.forEach((c, i) => c?.animate([{ translate: `${i % W * 100}% ${((i / W | 0) - H) * 100}%` }, { translate: c.style.translate }], { duration: 420, delay: (i % W) * 22 + (H - (i / W | 0)) * 18, easing: 'cubic-bezier(.3,.1,.4,1.15)', fill: 'backwards' }));
    if (st.end) this.finish();
  }
  saying() { return TIPS[this.st.lv] || ''; }
  along(score) { const [a, b] = this.at.L.stars; return score < a ? score / a * 50 : Math.min(100, 50 + (score - a) / (b - a) * 42); }   // the two stars sit at the same spots on every level
  place(el, i) { el.style.translate = `${i % W * 100}% ${(i / W | 0) * 100}%`; }
  piece(g, i) { const k = kindOf(g), el = h('div', { class: 'loon-p k' + k }, lure(KIND[k]), g >= FROZEN ? img('frost', 'block') : null); el.g = g; this.place(el, i); this.grid.append(el); return el; }
  tile(i, g, ice) { this.tiles[i].style.backgroundImage = `url("${pic(g === HOLE ? 'plank' : ice ? 'ice' + ice : (i + (i / W | 0)) % 2 ? 't_a' : 't_b')}")`; }
  paint(st) { this.grid.replaceChildren(); this.ice = st.ice.slice(); this.cells = st.b.map((g, i) => { this.tile(i, g, st.ice[i]); return g === HOLE ? null : this.piece(g, i); }); }
  shown(score, left, moves) {
    const old = this.left || {}; this.goals.replaceChildren(...goalEls(left, this.at.L.goal)); this.left = left; if (moves != null) { this.moves.textContent = String(moves); this.root.classList.toggle('low', moves <= 5 && !this.st.end); }
    this.score.textContent = score.toLocaleString(); this.fill.style.width = `${this.along(score)}%`; for (const u of this.meter.querySelectorAll('u')) u.classList.toggle('on', u.dataset.at ? score >= +u.dataset.at : Object.values(left).every(n => !n));
    for (const g of this.goals.children) if (old[g.dataset.goal] > left[g.dataset.goal]) g.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 260 });
  }
  // what is coming: the row, the squares or the column it will hit, and in how many moves
  coming(w) {
    this.next.replaceChildren(); this.marks.replaceChildren(); if (!w || this.st.end) return;
    const soon = w.in === 1 ? ' soon' : '', n = () => h('b', null, String(w.in)), put = (on, cls, style, ...kids) => on.append(h('div', { class: cls + soon, style }, kids)), cell = i => ({ left: `${i % W / W * 100}%`, top: `${(i / W | 0) / H * 100}%` }), square = i => `row ${(i / W | 0) + 1}, column ${i % W + 1}`; let what;
    if (w.k === 'wave') { const cls = 'loon-swell' + (w.dir < 0 ? ' left' : ''), at = { top: `${w.row / H * 100}%` }; put(this.next, cls, at, h('i')); put(this.marks, cls, at, h('span', null, img('wave'), n())); what = `A wave pushes row ${w.row + 1} to the ${w.dir < 0 ? 'left' : 'right'}`; }
    if (w.k === 'frost') { for (const i of w.cells) { put(this.next, 'loon-spot cold', cell(i)); put(this.marks, 'loon-spot cold', cell(i), img('frost'), n()); } what = `The lures at ${w.cells.map(square).join(' and ')} freeze`; }
    if (w.k === 'pelican') { put(this.next, 'loon-spot', cell(w.i)); put(this.marks, 'loon-spot bird', cell(w.i), img('pelican'), n()); what = `A pelican steals the lure at ${square(w.i)}`; }
    if (w.k === 'ness') { const at = { left: `${w.col / W * 100}%` }; put(this.next, 'loon-swell down', at, h('i')); put(this.marks, 'loon-swell down', at, h('span', null, img('nessie'), n())); what = `Column ${w.col + 1} gets eaten`; }
    this.marks.setAttribute('aria-label', `${what} in ${w.in} move${w.in > 1 ? 's' : ''}`);
  }
  quit() { if (this.st.end) { this.ctx.send({ type: 'map' }); return; } modal('Leave this level?', this.at.day ? 'It’s your one go at today’s Daily Catch.' : 'You lose the worm you baited for it.', [['Keep fishing', null], ['Leave', () => this.ctx.send({ type: 'map' }), 'danger']]); }

  // ---------- picking and swapping ----------
  listen() {
    const g = this.grid, at = e => { const r = g.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
    g.onpointerdown = e => { if (e.button) return; e.preventDefault(); g.focus({ preventScroll: true }); this.key = false; const i = at(e); if (i < 0) return; if (this.sel >= 0 && beside(this.sel, i)) { this.swap(this.sel, i); return; } this.pick(i); this.from = { i, x: e.clientX, y: e.clientY }; g.setPointerCapture?.(e.pointerId); };
    g.onpointermove = e => { const f = this.from; if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y, c = g.clientWidth / W * .38; if (Math.max(Math.abs(dx), Math.abs(dy)) < c) return; this.from = null; const side = Math.abs(dx) > Math.abs(dy), j = f.i + (side ? Math.sign(dx) : Math.sign(dy) * W); if (j >= 0 && j < N && beside(f.i, j)) this.swap(f.i, j); };
    g.onpointerup = g.onpointercancel = () => { this.from = null; };
    g.onkeydown = e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], c = this.cur ?? 27;
      if (d) { e.preventDefault(); const x = c % W + d[0], y = (c / W | 0) + d[1]; if (x < 0 || y < 0 || x >= W || y >= H) return; const j = y * W + x; if (this.key && this.sel === c) this.swap(c, j); this.cur = j; this.cursor(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.key = true; this.cur = c; this.cursor(); this.pick(c); }
    };
    g.onblur = () => this.mark?.remove();
  }
  cursor() { this.mark ||= h('div', { class: 'loon-cur' }); this.place(this.mark, this.cur); this.grid.append(this.mark); }
  pick(i) { if (this.busy || this.st.end) return; const g = this.st.b[i]; this.cells[this.sel]?.classList.remove('sel'); if (this.sel === i || g === HOLE || g === LILY || g >= FROZEN) { if (g >= FROZEN) { snd('ice', 1.3); this.cells[i]?.animate([{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '0deg' }], { duration: 200 }); } this.sel = -1; return; } this.sel = i; this.cells[i]?.classList.add('sel'); snd('pick'); this.idle(); }
  async swap(x, y) {
    const a = this.cells[x], b = this.cells[y]; this.cells[this.sel]?.classList.remove('sel'); this.sel = -1; if (this.busy || this.st.end) return;
    if (legal(this.st.b, x, y)) { this.ctx.send({ type: 'swap', x, y }); return; }
    snd('no'); const dx = y % W - x % W, dy = (y / W | 0) - (x / W | 0);
    for (const [el, k] of [[a, 1], [b, -1]]) el?.firstChild.animate([{ translate: '0 0' }, { translate: `${dx * k * 34}% ${dy * k * 34}%` }, { translate: '0 0' }], { duration: 230, easing: 'ease-in-out' });
  }
  // a nudge after a while without a move
  idle() { clearTimeout(this.nudge); this.nudge = setTimeout(() => { if (!this.root.isConnected || this.busy || this.st.end || this.st.lv == null || this.sheet) return; const m = movesOf(this.st.b).map(([x, y]) => [worth(this.st, x, y), x, y]).sort((p, q) => q[0] - p[0])[0]; if (m) for (const i of m.slice(1)) this.cells[i]?.firstChild.animate([{ rotate: '0deg' }, { rotate: '-9deg', scale: 1.1 }, { rotate: '9deg', scale: 1.1 }, { rotate: '0deg' }], { duration: 480, iterations: 2 }); this.idle(); }, 9000); }

  // the loon points out a trout, and the lure worth swapping it with
  hintTrout() {
    const { b, left, end } = this.st, i = b.indexOf(TROUT), near = i < 0 || end ? [] : [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].map(j => b[j]).filter(g => g >= 0 && g < 6), g = near.sort((p, q) => (left[q] || 0) - (left[p] || 0))[0];
    this.tip.textContent = g == null ? this.saying() : `There’s a trout on the board. Swap it with ${ONE[g]}!`;
  }

  // ---------- playing a move back ----------
  async play(ev) {
    const run = this.run; this.busy = true; this.skip = false; clearTimeout(this.nudge); this.root.classList.add('busy'); await null;   // the app puts the screen back on the page right after this call
    for (const e of ev) { if (this.run !== run || !this.root.isConnected && this.seen) break; if (this.skip && e.k !== 'end') continue; if (this.skip) { this.fx.replaceChildren(); this.paint(this.st); } await (e.k === 'swap' ? this.swapStep(e.x, e.y) : this[e.k](e)); }
    if (this.run !== run) return;
    this.busy = false; this.root.classList.remove('busy'); if (this.cells.some((c, i) => (c ? c.g : HOLE) !== this.st.b[i])) this.paint(this.st);
    this.shown(this.st.score, this.st.left, this.st.moves); this.coming(this.st.next); this.idle(); this.hintTrout();
  }
  async swapStep(x, y) { const { end } = this.st; this.moves.textContent = String(end?.won ? end.spare : this.st.moves); const a = this.cells[x], b = this.cells[y]; [this.cells[x], this.cells[y]] = [b, a]; snd('swap'); await Promise.all([[a, x, y], [b, y, x]].map(([el, from, to]) => this.slide(el, from, to, 170, 'ease-in-out'))); }
  slide(el, from, to, ms, ease, delay = 0) { const at = i => `${i % W * 100}% ${Math.floor(i / W) * 100}%`; el.style.translate = at(to); return el.animate([{ translate: at(from) }, { translate: at(to) }], { duration: ms, delay, easing: ease, fill: 'backwards' }).finished.catch(() => { }); }
  async clear(e) {
    const calm = still(), fish = e.by != null, all = e.cells.length > 30, order = fish ? e.cells.slice().sort((a, b) => dist(a[0], e.by) - dist(b[0], e.by)) : e.cells, lag = fish ? Math.min(45, 700 / order.length) : 0;
    if (fish) { snd('reel'); this.cells[e.by]?.animate([{ scale: 1 }, { scale: 1.5, rotate: '-14deg' }, { scale: 1.35, rotate: '10deg' }], { duration: 300, fill: 'forwards' }); await wait(260); snd('splash'); if (all && !calm) this.board.animate([{ translate: '0 0' }, { translate: '7px 3px' }, { translate: '-6px -3px' }, { translate: '0 0' }], { duration: 260 }); }
    else { snd('pop' + Math.min(6, e.chain)); buzz(12); }
    if (e.ice.length) snd('ice'); if (e.pads.length) snd('lily');
    const out = [], want = this.left;
    order.forEach(([i, g], k) => {
      const el = this.cells[i], d = k * lag; if (!el) return; this.cells[i] = null; const goal = g < 6 && want[g] && this.goals.querySelector(`[data-goal="${g}"] img`);
      out.push(el.animate([{ scale: 1, opacity: 1 }, { scale: 1.22, opacity: 1, offset: .4 }, { scale: .1, opacity: 0 }], { duration: 270, delay: d, easing: 'ease-in', fill: 'both' }).finished.then(() => el.remove(), () => el.remove()));
      if (!calm) { this.splash(i, d); if (goal && k < 14) this.haul(i, g, goal, d + 60); }
    });
    for (const i of e.pads) { const el = this.cells[i]; if (!el) continue; this.cells[i] = null; if (!calm) this.splash(i, 0); out.push(el.animate([{ scale: 1, rotate: '0deg', opacity: 1 }, { scale: 1.15, rotate: '30deg', opacity: 1, offset: .35 }, { scale: .2, rotate: '160deg', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'both' }).finished.then(() => el.remove(), () => el.remove())); }
    if (e.thaw?.length) snd('ice', 1.2); for (const i of e.thaw || []) { const el = this.cells[i], ice = el?.querySelector('.block'); if (!ice) continue; el.g -= FROZEN; ice.animate([{ scale: 1, opacity: 1 }, { scale: 1.35, opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'both' }).finished.then(() => ice.remove(), () => ice.remove()); }
    for (const i of e.ice) { this.ice[i]--; setTimeout(() => this.tile(i, 0, this.ice[i]), 120); this.tiles[i].animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 300 }); }
    this.points(e); await wait(230 + lag * order.length); this.shown(e.score, e.left); await Promise.all(out);
    if (e.made.length) snd('made');
    for (const i of e.made) { const el = this.cells[i] = this.piece(TROUT, i); el.animate([{ scale: .2, rotate: '-50deg' }, { scale: 1.35, rotate: '12deg', offset: .6 }, { scale: 1, rotate: '0deg' }], { duration: 340, easing: 'ease-out' }); }
    const word = all ? 'The whole lake!' : e.made.length ? 'Nice catch!' : e.chain === 3 ? 'Reel good!' : e.chain === 5 ? 'What a haul!' : ''; if (word) this.shout(word); if (e.made.length) await wait(200);
  }
  // the frenzy after a win: every move left over jumps out as a rainbow trout, and each trout reels in a kind. A tap skips it
  async school({ cells, moves }) {
    this.shout('Feeding frenzy!'); this.root.addEventListener('pointerdown', () => { this.skip = true; }, { once: true }); const ms = still() ? 0 : Math.min(130, 1100 / cells.length);
    for (const [k, i] of cells.entries()) {
      if (this.skip) return; this.cells[i]?.remove(); const el = this.cells[i] = this.piece(TROUT, i); this.moves.textContent = String(Math.max(0, k === cells.length - 1 ? 0 : moves - k - 1)); snd('made', .9 + k * .05); if (!still()) this.splash(i, 0);
      el.animate([{ scale: .2, rotate: '-50deg' }, { scale: 1.4, rotate: '12deg', offset: .6 }, { scale: 1, rotate: '0deg' }], { duration: 300, easing: 'ease-out' }); await wait(ms);
    } await wait(350);
  }
  async reel(e) {
    const calm = still(), far = e.cells.slice().sort((a, b) => dist(a[0], e.by) - dist(b[0], e.by)); snd('splash', .9 + Math.random() * .3); buzz(15);
    far.forEach(([i], k) => { const el = this.cells[i]; if (!el) return; this.cells[i] = null; const d = calm ? 0 : k * 14; if (!calm) this.splash(i, d); el.animate([{ scale: 1, opacity: 1 }, { scale: 1.3, opacity: 1, offset: .4 }, { scale: .1, opacity: 0 }], { duration: 260, delay: d, easing: 'ease-in', fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); });
    if (e.pts) this.points({ cells: [[e.by]], pts: e.pts }); this.shown(e.score, e.left); await wait(calm ? 60 : e.cells.length > 1 ? 230 : 90);
  }
  async fall(e) {
    const runs = [], took = e.down.map(([a]) => this.cells[a]); let far = 0; e.down.forEach(([a]) => { this.cells[a] = null; });
    const drop = (el, from, to) => { const d = Math.floor(to / W) - from, ms = 110 + 62 * d; far = Math.max(far, d); runs.push(this.slide(el, from * W + to % W, to, ms, 'cubic-bezier(.45,.05,.8,.75)').then(() => el.firstChild.animate([{ scale: '1 1' }, { scale: '1.12 .84', translate: '0 7%' }, { scale: '.97 1.04' }, { scale: '1 1' }], { duration: 210, easing: 'ease-out' }))); };
    e.down.forEach(([a, b], k) => { if (took[k]) { this.cells[b] = took[k]; drop(took[k], Math.floor(a / W), b); } });
    for (const [i, g, k] of e.fresh) { const el = this.cells[i] = this.piece(g, i); drop(el, -1 - k, i); }
    await Promise.all(runs); if (far) snd('land', .9 + Math.random() * .2); await wait(40);
  }
  // a wave runs along its row and shoves everything one step; what goes over the side comes back in on the other
  async wave({ row: y, dir }) {
    this.coming(null); snd('wave'); buzz(20); const was = this.cells.slice(y * W, y * W + W), at = x => `${x * 100}% ${y * 100}%`, ms = still() ? 1 : 520, runs = [];
    if (!still()) { const el = img('wave', 'loon-wave'); el.style.top = `${(y + .28) / H * 100}%`; this.fx.append(el); const turn = `${dir} 1`; el.animate([{ left: dir > 0 ? '-16%' : '116%', scale: turn }, { left: dir > 0 ? '116%' : '-16%', scale: turn }], { duration: ms + 330, easing: 'linear', fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }
    was.forEach((el, x) => {
      const to = (x + dir + W) % W, wrap = to !== x + dir, delay = still() ? 0 : (dir > 0 ? x : W - 1 - x) * 62 + 60, move = (from, end, fill) => el.animate([{ translate: at(from) }, { translate: at(end) }], { duration: ms * .5, delay, easing: 'ease-out', fill }).finished.catch(() => { });
      this.cells[y * W + to] = el; if (!el) return;
      runs.push(wrap ? move(x, x + dir, 'both').then(() => { this.place(el, y * W + to); for (const a of el.getAnimations()) a.cancel(); return el.animate([{ translate: at(to - dir) }, { translate: at(to) }], { duration: ms * .4, easing: 'ease-out' }).finished.catch(() => { }); }) : (this.place(el, y * W + to), move(x, to, 'backwards')));
    });
    await Promise.all(runs); await wait(60);
  }
  // the cold: ice closes over the marked lures
  async freeze({ cells }) {
    this.coming(null); snd('freeze');
    await Promise.all(cells.map(i => { const el = this.cells[i]; if (!el) return null; el.g += FROZEN; const ice = img('frost', 'block'); el.append(ice); return ice.animate([{ scale: 1.7, opacity: 0 }, { scale: .96, opacity: 1, offset: .7 }, { scale: 1, opacity: 1 }], { duration: still() ? 1 : 380, easing: 'ease-in' }).finished.catch(() => { }); })); await wait(80);
  }
  // the pelican swoops across, takes the lure in her square, and shakes the rest out of your catch
  async steal({ i, g, back, left, score }) {
    this.coming(null); const el = this.cells[i]; this.cells[i] = null; snd('swap', .6); if (still()) { el?.remove(); this.shown(score, left); return; }
    const at = (x, y) => ({ left: `${(i % W + .5 + x) / W * 100}%`, top: `${((i / W | 0) + .5 + y) / H * 100}%` }), bird = img('pelican', 'loon-bird'); this.fx.append(bird);
    await bird.animate([{ ...at(6, -5), rotate: '8deg' }, { ...at(.55, -.1), rotate: '-6deg' }], { duration: 620, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'forwards' }).finished; snd('lily'); this.splash(i, 0);
    el?.animate([{ scale: 1, translate: el.style.translate }, { scale: .2, translate: `${(i % W - .9) * 100}% ${((i / W | 0) - .1) * 100}%` }], { duration: 150, fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
    this.shown(score, left); if (back) { this.shout(`She ate ${back + 1} ${back ? NAMES[g] : ONE[g]}!`); this.goals.querySelector(`[data-goal="${g}"]`)?.animate([{ scale: 1 }, { scale: 1.3, rotate: '-8deg' }, { scale: 1, rotate: '0deg' }], { duration: 420 }); }
    await bird.animate([{ ...at(.55, -.1), rotate: '-6deg' }, { ...at(-7, -5), rotate: '10deg' }], { duration: 640, easing: 'cubic-bezier(.5,0,.8,.8)', fill: 'forwards' }).finished; bird.remove();
  }
  // what lives in the loch comes up through its column, and goes down again
  async gulp({ col, cells }) {
    this.coming(null); snd('wave', .7); buzz(40); const calm = still(), ms = calm ? 1 : 760, el = img('nessie', 'loon-ness'), y = p => `${p * 100}%`; el.style.left = `${(col + .5) / W * 100}%`; this.deep.append(el);
    if (!calm) this.board.animate([{ translate: '0 0' }, { translate: '4px 2px' }, { translate: '-4px -2px' }, { translate: '3px -1px' }, { translate: '0 0' }], { duration: 420, delay: 160 });
    const up = el.animate([{ top: y(1.15) }, { top: y(.04) }], { duration: ms, easing: 'cubic-bezier(.3,.2,.5,1)', fill: 'forwards' }).finished;
    for (const [i] of cells) { const c = this.cells[i]; this.cells[i] = null; if (c) { c.animate([{ scale: 1, opacity: 1 }, { scale: .3, opacity: 0 }], { duration: 160, delay: (1 - (i / W | 0) / H) * ms * .75, fill: 'both' }).finished.then(() => c.remove(), () => c.remove()); if (!calm) this.splash(i, (1 - (i / W | 0) / H) * ms * .75); } }
    await up; this.shout('Gulp!'); await el.animate([{ top: y(.04) }, { top: y(1.25) }], { duration: ms * .75, delay: calm ? 0 : 160, easing: 'ease-in', fill: 'forwards' }).finished; el.remove();
  }
  async boot(e) {
    snd('boot'); await Promise.all(e.cells.map(i => { const el = this.cells[i]; if (!el) return null; this.cells[i] = null; const goal = this.goals.querySelector('[data-goal="boot"] img'); if (!still()) { this.splash(i, 0); if (goal) this.haul(i, BOOT, goal, 0); } return el.animate([{ scale: 1, opacity: 1 }, { scale: 1.3, opacity: 1, offset: .5 }, { scale: .3, opacity: 0 }], { duration: 340, fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }));
    this.shown(e.score, e.left); this.shout('That’s where it went!');
  }
  async mix(e) {
    this.shout('Stirring the lake'); const g = this.grid; await g.animate([{ opacity: 1, rotate: '0deg', scale: 1 }, { opacity: 0, rotate: '12deg', scale: .8 }], { duration: 300, fill: 'forwards' }).finished; this.grid.replaceChildren(); this.cells = e.b.map((k, i) => k === HOLE ? null : this.piece(k, i));
    const back = g.animate([{ opacity: 0, rotate: '-12deg', scale: .8 }, { opacity: 1, rotate: '0deg', scale: 1 }], { duration: 300, fill: 'forwards' }); await back.finished; for (const a of g.getAnimations()) a.cancel();
  }
  async end(e) { this.shown(e.score, e.left); await wait(e.won ? 350 : 500); this.finish(); }
  finish() {
    const { st } = this, { won, stars, spare } = st.end, { lake, i, day, L } = this.at, r = won && !day ? winLevel(st.lv, stars, st.score, st.seed, spare) : {}; if (day) endDay(i, { won, stars, score: st.score });
    this.worms(); snd(won ? 'win' : 'lose'); const last = i === lake.levels.length - 1, map = () => this.ctx.send({ type: 'map' });
    if (won) {
      const row = starRow(stars); this.open(img('loon', 'perch'), h('h3', null, day ? 'Caught it!' : last ? `You fished all of ${lake.name}!` : `Level ${i + 1} cleared`), row, h('p', { class: 'big' }, st.score.toLocaleString()), h('p', null, [r.record ? 'Your best yet' : '', spare ? `${spare} move${spare > 1 ? 's' : ''} to spare` : ''].filter(Boolean).join(' · ') || 'Down to the last cast'),
        r.coins ? h('div', { class: 'got' }, img('coin'), h('b', null, `+${r.coins}`)) : null, r.fish?.map(f => [h('div', { class: 'new-fish' }, img(`fish/${f.id}`)), h('p', { class: 'tip' }, `You landed a ${f.name.toLowerCase()}!`), button(lake.id === 'loon' ? 'Hang it up' : 'See it swim', () => { this.hang = lake.id === 'loon' ? ['wall', f.id] : ['pond', lake.id]; map(); }, 'blue', 'wide')]),
        day ? button('Share', () => this.share(i, { stars, score: st.score })) : last ? button('Back to the map', map) : button('Next level', () => this.go(keyOf(lake, i + 1))), last && !day ? null : button('Map', map, 'blue', 'low'));
      row.querySelectorAll('.on').forEach((s, i) => { s.animate([{ scale: 0, rotate: '-90deg' }, { scale: 1.5, offset: .7 }, { scale: 1, rotate: '0deg' }], { duration: 380, delay: 250 + i * 260, fill: 'backwards', easing: 'ease-out' }); setTimeout(() => snd('star', 1 + i * .15), 430 + i * 260); });
    } else this.open(img('loon', 'perch'), h('h3', null, 'It got away'), h('p', null, 'Out of moves. You still needed'), h('div', { class: 'loon-goals' }, goalEls(Object.fromEntries(Object.entries(st.left).filter(x => x[1])), L.goal)), day ? h('p', null, 'There’s a new one tomorrow.') : button([h('span', null, '5 more moves'), img('coin'), String(MORE)], load().coins >= MORE ? () => { if (spend(MORE)) { this.close(); snd('star'); this.ctx.send({ type: 'more' }); } } : null, 'green', 'wide cost'), day ? null : button('Try again', () => this.go(st.lv), 'blue', 'low'), button('Map', map, 'blue', 'low'));
  }

  // ---------- water ----------
  spot(i, n, size) { const el = img(n); Object.assign(el.style, { left: `${(i % W + .5) / W * 100}%`, top: `${((i / W | 0) + .5) / H * 100}%`, width: `${size / W * 100}%` }); this.fx.append(el); return el; }
  splash(i, delay) {
    const r = this.spot(i, 'ringw', 1.5); r.animate([{ scale: .2, opacity: .95 }, { scale: 1, opacity: 0 }], { duration: 420, delay, easing: 'ease-out', fill: 'both' }).finished.then(() => r.remove(), () => r.remove());
    for (let k = 0; k < 3; k++) { const d = this.spot(i, 'drop', .26 + Math.random() * .14), a = Math.random() * 6.28, x = Math.cos(a) * 160, y = Math.sin(a) * 120; d.animate([{ translate: '-50% -50%', opacity: 1 }, { translate: `${x - 50}% ${y - 170}%`, opacity: 1, offset: .45, easing: 'ease-in' }, { translate: `${x * 1.6 - 50}% ${y + 150}%`, opacity: 0 }], { duration: 560 + Math.random() * 160, delay, easing: 'ease-out', fill: 'both' }).finished.then(() => d.remove(), () => d.remove()); }
  }
  // a lure you needed swims up to its place on the sign
  haul(i, g, goal, delay) {
    const a = this.grid.getBoundingClientRect(), c = a.width / W, b = goal.getBoundingClientRect(), el = lure(KIND[g], 'loon-fly'), x = a.left + (i % W + .5) * c, y = a.top + ((i / W | 0) + .5) * c; Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${c * .8}px` }); this.root.append(el);
    const X = b.left + b.width / 2 - x, Y = b.top + b.height / 2 - y; el.animate([{ translate: '-50% -50%', scale: 1 }, { translate: `calc(-50% + ${X * .35}px) calc(-50% + ${Y * .35 + 40}px)`, scale: 1.1, offset: .4 }, { translate: `calc(-50% + ${X}px) calc(-50% + ${Y}px)`, scale: .6 }], { duration: 520, delay, easing: 'ease-in-out', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
  points(e) { const n = e.cells.length || 1, x = e.cells.reduce((a, [i]) => a + i % W, 0) / n, y = e.cells.reduce((a, [i]) => a + (i / W | 0), 0) / n, el = h('b', { class: 'loon-pts', style: { left: `${(x + .5) / W * 100}%`, top: `${(y + .5) / H * 100}%` } }, `+${e.pts}`); this.fx.append(el); el.animate([{ translate: '-50% -30%', opacity: 0 }, { translate: '-50% -60%', opacity: 1, offset: .25 }, { translate: '-50% -60%', opacity: 1, offset: .7 }, { translate: '-50% -110%', opacity: 0 }], { duration: 800, fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }
  shout(t) { this.fx.querySelector('.loon-say')?.remove(); const el = h('b', { class: 'loon-say' }, t); this.fx.append(el); el.animate([{ scale: .4, opacity: 0, rotate: '-10deg' }, { scale: 1.08, opacity: 1, rotate: '-4deg', offset: .2 }, { scale: 1, opacity: 1, rotate: '-4deg', offset: .78 }, { scale: 1.05, opacity: 0, rotate: '-4deg' }], { duration: 1150, fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }
}
const dist = (a, b) => Math.hypot(a % W - b % W, (a / W | 0) - (b / W | 0));

export function render(el, st, ctx) { const v = ctx.store.lake ||= new Lake(ctx); el.append(v.root); v.update(st, ctx); }
