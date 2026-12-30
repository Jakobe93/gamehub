// Loon Lake on screen: the map of lakes, a level, and the wooden signs that open over both.
import { h, modal } from '../ui.js';
import { asset } from '../assets.js';
import { playSound, preloadSounds, loopSound, dropSound, isMuted, buzz } from '../sfx.js';
import { W, H, N, TROUT, LILY, BOOT, HOLE, LURES, LEVELS, legal, movesOf, worth, beside } from './loonlake-core.js';
import { FULL, load, nextIn, takeWorm, winLevel, reached, starTotal } from './loonlake-save.js';
import { TALL, WIDE } from './loonlake-map.js';

const pic = n => asset(`assets/loonlake/${n}.webp`), img = (n, cls = '', alt = '') => h('img', { src: pic(n), class: cls, alt, draggable: 'false' });
const KIND = [...LURES, 'trout', 'lily', 'boot'], GOAL = { lily: 'lily', ice: 'ice1', boot: 'boot' }, NAMES = { 0: 'bobbers', 1: 'minnows', 2: 'frogs', 3: 'spoons', 4: 'squid', 5: 'crayfish', lily: 'lily pads', ice: 'ice', boot: 'old boots' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
const SND = { swap: ['bub-tap1', .5], no: ['golf-wall1', .5], pop1: ['bub-pop1', .55], pop2: ['bub-pop2', .55], pop3: ['bub-pop3', .55], land: ['bub-tap2', .3], fish: ['golf-boost', .4], made: ['run-power', .4], big: ['splash', .5], ice: ['sg-glass1', .5], pad: ['bub-drop1', .35], boot: ['golf-cup1', .6], win: ['golf-cheer', .5], lose: ['lose', .4], star: ['run-coin', .5], tap: ['turn', .25] };
const snd = (k, rate = 1) => playSound(SND[k][0], { vol: SND[k][1], rate });
const bg = n => ({ backgroundImage: `url("${pic(n)}")` });
const button = (label, on, color = 'green', cls = '') => h('button', { class: 'loon-btn ' + cls, style: bg('b_' + color), onclick: on, disabled: !on }, h('span', null, label));
const clock = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const goalEls = left => Object.entries(left).map(([k, n]) => h('div', { class: 'loon-goal' + (n ? '' : ' ok'), 'data-goal': k, title: NAMES[k] }, img(GOAL[k] || KIND[k], '', NAMES[k]), h('b', null, n ? String(n) : '✓')));
const starRow = n => h('span', { class: 'loon-stars', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(i => h('i', { class: i <= n ? 'on' : '' }, '★')));

const TIPS = {
  0: 'Swap two lures that sit side by side. Three in a row and they’re off the hook!', 1: 'Line up four, or make an L, a T or a plus, and you get a rainbow trout. Swap it with a lure to reel in every one of that kind.', 2: 'Lily pads don’t budge. Match lures right beside them and they float away.',
  4: 'Somebody lost their boots. Clear the lures under a boot until it sinks to the bottom.', 5: 'Match lures on top of the ice to crack it.', 9: 'Thick ice takes two cracks. Swap two trout together and the whole lake jumps.',
};
const ASIDE = ['Nice evening for it.', 'Don’t mind me, I’m just floating.', 'Fours make trout. Trout make friends.', 'The big ones hide in the corners.', 'Moves left over at the end are worth points.', 'I had a cousin on this lake. Great diver.'];

export class Lake {
  constructor(ctx) {
    this.root = h('div', { class: 'loon' }); this.evn = -1; this.run = -1; this.busy = false; this.sel = -1;
    this.tick = setInterval(() => { this.music(); if (!this.root.isConnected) { if (this.seen) { clearInterval(this.tick); dropSound('loon-music'); } return; } this.seen = true; this.worms(); }, 500);
    preloadSounds(Object.values(SND).map(s => s[0])); for (const n of [...KIND, 't_a', 't_b', 'ice1', 'ice2', 'plank', 'frame', 'sign', 'ringw', 'drop']) new Image().src = pic(n);
  }
  update(st, ctx) {
    this.st = st; this.ctx = ctx;
    if (st.lv == null) { if (this.mode !== 'map') this.map(); return; }
    if (st.run !== this.run) { this.level(); this.evn = st.evn; return; }
    if (st.evn !== this.evn) { this.evn = st.evn; this.play(st.ev); }
  }
  // the tune runs under the map and the levels, and stops with the sound button, a hidden tab or leaving the game
  music() {
    if (this.root.isConnected && !document.hidden && !isMuted()) (this.tune ||= loopSound('loon-music'))?.set(.13, 1);
    else { this.tune?.stop(); this.tune = null; }
  }
  wormBar() { return this.bait = h('div', { class: 'loon-bar worm' }); }
  worms() {
    const s = load(), t = nextIn(s); if (this.bait) this.bait.replaceChildren(img('worm'), h('b', { 'aria-label': `${s.worms} of ${FULL} worms` }, String(s.worms)), h('small', null, t ? `next in ${clock(t)}` : 'full'));
    if (this.timer) { if (s.worms && this.outOpen) this.close(); else this.timer.textContent = clock(t); }
  }

  // ---------- the map ----------
  map() {
    this.mode = 'map'; this.run = -1; const s = load(), at = reached(s, LEVELS.length), ns = pts => pts.map(([x, y], i) => {
      const open = i <= at, n = s.stars[i] || 0;
      return h('button', { class: 'loon-node ' + (i === at ? 'now' : open ? 'done' : 'lock'), style: { left: `${x * 100}%`, top: `${y * 100}%`, ...bg(i === at ? 'n_now' : open ? 'n_done' : 'n_lock') }, disabled: !open, 'aria-label': `Level ${i + 1}${open ? n ? `, ${n} stars` : '' : ', locked'}`, onclick: () => this.card(i) }, h('b', null, String(i + 1)), n ? h('span', null, '★'.repeat(n)) : null);
    });
    const lake = (k, pts) => h('div', { class: 'loon-land ' + k, style: { backgroundImage: `url("${pic('map-' + k)}")` } }, ns(pts), this.perch(pts, at, k)), a = lake('tall', TALL), b = lake('wide', WIDE);
    this.root.className = 'loon at-map'; this.sheet = null; this.outOpen = false; this.timer = null;
    const under = () => this.root.classList.toggle('up', scroll.scrollTop < 60), scroll = h('div', { class: 'loon-scroll', onscroll: under }, a, b), total = starTotal(s);
    this.root.replaceChildren(scroll, h('div', { class: 'loon-top' }, this.wormBar(), h('h2', null, 'Loon Lake'), h('div', { class: 'loon-bar' }, h('i', null, '★'), h('b', null, `${total}`), h('small', null, `of ${LEVELS.length * 3}`)))); this.worms();
    requestAnimationFrame(() => { const [land, [x, y]] = a.clientHeight ? [a, TALL[at]] : [b, WIDE[at]]; scroll.scrollTo(land.clientWidth * x - scroll.clientWidth / 2, land.clientHeight * y - scroll.clientHeight * .55); under(); });
  }
  // the loon floats beside the level you are on, wherever it hides the fewest of the others
  perch(pts, at, k) {
    const [w, t] = k === 'tall' ? [390, 862] : [1366, 768], [x, y] = pts[at].map((v, i) => v * [w, t][i]), by = pts.slice(Math.max(0, at - 2), at + 3), mid = [0, 1].map(i => by.reduce((a, q) => a + q[i], 0) / by.length * [w, t][i]); let best = null, far = -1e9;
    for (let a = 0; a < 12; a++) { const p = x + Math.cos(a * Math.PI / 6) * 88, q = y + Math.sin(a * Math.PI / 6) * 76, d = p < 44 || p > w - 44 ? 0 : Math.min(...pts.map(([m, n], i) => i === at ? 99 : Math.hypot(m * w - p, n * t - q))), v = Math.min(d, 74) - Math.hypot(p - mid[0], q - mid[1]) * .25; if (v > far) { far = v; best = [p, q]; } }
    const el = img('loon', 'loon-here' + (best[0] < x ? ' mirror' : '')); Object.assign(el.style, { left: `${best[0] / w * 100}%`, top: `${best[1] / t * 100}%` }); return el;
  }
  card(lv) {
    snd('tap'); const s = load(), L = LEVELS[lv], n = s.stars[lv] || 0;
    this.open(h('h3', null, `Level ${lv + 1}`), starRow(n), TIPS[lv] ? h('p', { class: 'tip' }, TIPS[lv]) : null, h('p', null, `Bring in these in ${L.moves} moves`), h('div', { class: 'loon-goals' }, goalEls(L.goal)), s.best[lv] ? h('p', { class: 'best' }, `Your best: ${s.best[lv].toLocaleString()}`) : null, button('Cast off', () => this.go(lv), 'green'), button('Back to the map', () => this.close(), 'blue', 'low'));
  }
  go(lv) { if (!takeWorm()) { this.out(); return; } this.close(); this.ctx.send({ type: 'play', lv }); }
  out() {
    this.open(img('loon', 'perch'), h('h3', null, 'Out of worms'), h('div', { class: 'loon-five' }, Array.from({ length: FULL }, () => img('worm'))), h('p', null, 'Next worm in ', h('b', { class: 'time' })),
      button('I’ll wait', () => { this.close(); if (this.st.lv != null) this.ctx.send({ type: 'map' }); }, 'blue'),
      h('div', { class: 'loon-buy' }, h('h4', null, img('worm'), 'Bottomless Bait'), h('p', null, 'Unlimited worms, for good. One payment, nothing else to buy.'), button('$5', null, 'green'), h('small', null, 'Not for sale yet')));
    this.outOpen = true; this.timer = this.sheet.querySelector('.time'); this.worms();
  }
  open(...kids) { this.close(); this.sheet = h('div', { class: 'loon-sheet' }, h('div', { class: 'loon-sign', role: 'dialog', style: bg('sign') }, kids)); this.root.append(this.sheet); this.sheet.querySelector('.loon-btn:not(:disabled)')?.focus({ preventScroll: true }); }
  close() { this.sheet?.remove(); this.sheet = this.timer = null; this.outOpen = false; }

  // ---------- a level ----------
  level() {
    const { st } = this; this.mode = 'level'; this.run = st.run; this.busy = false; this.sel = -1; this.close(); this.root.className = 'loon at-level';
    this.grid = h('div', { class: 'loon-grid', tabindex: '0', role: 'application', 'aria-label': 'The board. Arrow keys move, Enter picks a lure, then an arrow swaps it.' }); this.fx = h('div', { class: 'loon-fx' }); this.tiles = []; this.cells = Array(N).fill(null);
    const under = h('div', { class: 'loon-tiles' }, st.b.map((g, i) => this.tiles[i] = h('i')));
    this.board = h('div', { class: 'loon-board', style: bg('frame') }, h('div', { class: 'loon-in' }, under, this.grid, this.fx));
    this.goals = h('div', { class: 'loon-goals' }); this.moves = h('b'); this.score = h('b'); this.fill = h('i'); this.tip = h('p', null, TIPS[st.lv] || ASIDE[st.lv % ASIDE.length]);
    this.meter = h('div', { class: 'loon-meter' }, this.fill, LEVELS[st.lv].stars.map(n => h('u', { style: { left: `${this.along(n)}%` }, 'data-at': n }, '★')));
    this.root.replaceChildren(h('div', { class: 'loon-back wide', style: bg('back') }), h('div', { class: 'loon-back tall', style: bg('back-tall') }),
      h('div', { class: 'loon-top' }, this.wormBar(), h('h2', null, `Level ${st.lv + 1}`), h('button', { class: 'loon-bar quit', onclick: () => this.quit() }, 'Map')),
      h('div', { class: 'loon-side' }, h('div', { class: 'loon-wood tall', style: bg('sign') }), h('div', { class: 'loon-wood wide', style: bg('plate') }),
        h('h3', null, `Level ${st.lv + 1}`), this.goals, h('div', { class: 'loon-moves', style: bg('hud') }, this.moves, h('small', null, 'moves')), h('div', { class: 'loon-score' }, this.score, this.meter)),
      this.board, h('div', { class: 'loon-loon' }, img('loon'), this.tip)); this.worms();
    this.paint(st); this.shown(st.score, st.left, st.moves); this.listen(); this.idle();
    if (!still()) this.cells.forEach((c, i) => c?.animate([{ translate: `${i % W * 100}% ${((i / W | 0) - H) * 100}%` }, { translate: c.style.translate }], { duration: 420, delay: (i % W) * 22 + (H - (i / W | 0)) * 18, easing: 'cubic-bezier(.3,.1,.4,1.15)', fill: 'backwards' }));
    if (st.end) this.finish();
  }
  along(score) { const [a, b] = LEVELS[this.st.lv].stars; return score < a ? score / a * 50 : Math.min(100, 50 + (score - a) / (b - a) * 42); }   // the two stars sit at the same spots on every level
  place(el, i) { el.style.translate = `${i % W * 100}% ${(i / W | 0) * 100}%`; }
  piece(g, i) { const el = h('div', { class: 'loon-p k' + g }, img(KIND[g])); el.g = g; this.place(el, i); this.grid.append(el); return el; }
  tile(i, g, ice) { this.tiles[i].style.backgroundImage = `url("${pic(g === HOLE ? 'plank' : ice ? 'ice' + ice : (i + (i / W | 0)) % 2 ? 't_a' : 't_b')}")`; }
  paint(st) { this.grid.replaceChildren(); this.ice = st.ice.slice(); this.cells = st.b.map((g, i) => { this.tile(i, g, st.ice[i]); return g === HOLE ? null : this.piece(g, i); }); }
  shown(score, left, moves) {
    const old = this.left || {}; this.goals.replaceChildren(...goalEls(left)); this.left = left; if (moves != null) { this.moves.textContent = String(moves); this.root.classList.toggle('low', moves <= 5 && !this.st.end); }
    this.score.textContent = score.toLocaleString(); this.fill.style.width = `${this.along(score)}%`; for (const u of this.meter.querySelectorAll('u')) u.classList.toggle('on', score >= +u.dataset.at);
    for (const g of this.goals.children) if (old[g.dataset.goal] > left[g.dataset.goal]) g.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 260 });
  }
  quit() { if (this.st.end) { this.ctx.send({ type: 'map' }); return; } modal('Leave this level?', 'You lose the worm you baited for it.', [['Keep fishing', null], ['Leave', () => this.ctx.send({ type: 'map' }), 'danger']]); }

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
  pick(i) { if (this.busy || this.st.end) return; const g = this.st.b[i]; this.cells[this.sel]?.classList.remove('sel'); if (this.sel === i || g === HOLE || g === LILY) { this.sel = -1; return; } this.sel = i; this.cells[i]?.classList.add('sel'); this.idle(); }
  async swap(x, y) {
    const a = this.cells[x], b = this.cells[y]; this.cells[this.sel]?.classList.remove('sel'); this.sel = -1; if (this.busy || this.st.end) return;
    if (legal(this.st.b, x, y)) { this.ctx.send({ type: 'swap', x, y }); return; }
    snd('no'); const dx = y % W - x % W, dy = (y / W | 0) - (x / W | 0);
    for (const [el, k] of [[a, 1], [b, -1]]) el?.firstChild.animate([{ translate: '0 0' }, { translate: `${dx * k * 34}% ${dy * k * 34}%` }, { translate: '0 0' }], { duration: 230, easing: 'ease-in-out' });
  }
  // a nudge after a while without a move
  idle() { clearTimeout(this.nudge); this.nudge = setTimeout(() => { if (!this.root.isConnected || this.busy || this.st.end || this.st.lv == null || this.sheet) return; const m = movesOf(this.st.b).map(([x, y]) => [worth(this.st, x, y), x, y]).sort((p, q) => q[0] - p[0])[0]; if (m) for (const i of m.slice(1)) this.cells[i]?.firstChild.animate([{ rotate: '0deg' }, { rotate: '-9deg', scale: 1.1 }, { rotate: '9deg', scale: 1.1 }, { rotate: '0deg' }], { duration: 480, iterations: 2 }); this.idle(); }, 9000); }

  // ---------- playing a move back ----------
  async play(ev) {
    const run = this.run; this.busy = true; clearTimeout(this.nudge); this.root.classList.add('busy'); await null;   // the app puts the screen back on the page right after this call
    for (const e of ev) { if (this.run !== run || !this.root.isConnected && this.seen) break; await (e.k === 'swap' ? this.swapStep(e.x, e.y) : this[e.k](e)); }
    if (this.run !== run) return;
    this.busy = false; this.root.classList.remove('busy'); if (this.cells.some((c, i) => (c ? c.g : HOLE) !== this.st.b[i])) this.paint(this.st);
    this.shown(this.st.score, this.st.left, this.st.moves); this.idle();
  }
  async swapStep(x, y) { this.moves.textContent = String(this.st.moves); const a = this.cells[x], b = this.cells[y]; [this.cells[x], this.cells[y]] = [b, a]; snd('swap', 1.05); await Promise.all([[a, x, y], [b, y, x]].map(([el, from, to]) => this.slide(el, from, to, 170, 'ease-in-out'))); }
  slide(el, from, to, ms, ease, delay = 0) { const at = i => `${i % W * 100}% ${Math.floor(i / W) * 100}%`; el.style.translate = at(to); return el.animate([{ translate: at(from) }, { translate: at(to) }], { duration: ms, delay, easing: ease, fill: 'backwards' }).finished.catch(() => { }); }
  async clear(e) {
    const calm = still(), fish = e.by != null, all = e.cells.length > 30, order = fish ? e.cells.slice().sort((a, b) => dist(a[0], e.by) - dist(b[0], e.by)) : e.cells, lag = fish ? Math.min(45, 700 / order.length) : 0;
    if (fish) { snd('fish'); this.cells[e.by]?.animate([{ scale: 1 }, { scale: 1.5, rotate: '-14deg' }, { scale: 1.35, rotate: '10deg' }], { duration: 300, fill: 'forwards' }); await wait(260); snd('big'); if (all && !calm) this.board.animate([{ translate: '0 0' }, { translate: '7px 3px' }, { translate: '-6px -3px' }, { translate: '0 0' }], { duration: 260 }); }
    else { snd('pop' + Math.min(3, e.chain), 1 + Math.min(6, e.chain - 1) * .07); buzz(12); }
    if (e.ice.length) snd('ice'); if (e.pads.length) snd('pad');
    const out = [], want = this.left;
    order.forEach(([i, g], k) => {
      const el = this.cells[i], d = k * lag; if (!el) return; this.cells[i] = null; const goal = g < 6 && want[g] && this.goals.querySelector(`[data-goal="${g}"] img`);
      out.push(el.animate([{ scale: 1, opacity: 1 }, { scale: 1.22, opacity: 1, offset: .4 }, { scale: .1, opacity: 0 }], { duration: 270, delay: d, easing: 'ease-in', fill: 'both' }).finished.then(() => el.remove(), () => el.remove()));
      if (!calm) { this.splash(i, d); if (goal && k < 14) this.haul(i, g, goal, d + 60); }
    });
    for (const i of e.pads) { const el = this.cells[i]; if (!el) continue; this.cells[i] = null; if (!calm) this.splash(i, 0); out.push(el.animate([{ scale: 1, rotate: '0deg', opacity: 1 }, { scale: 1.15, rotate: '30deg', opacity: 1, offset: .35 }, { scale: .2, rotate: '160deg', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'both' }).finished.then(() => el.remove(), () => el.remove())); }
    for (const i of e.ice) { this.ice[i]--; setTimeout(() => this.tile(i, 0, this.ice[i]), 120); this.tiles[i].animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 300 }); }
    this.points(e); await wait(230 + lag * order.length); this.shown(e.score, e.left); await Promise.all(out);
    if (e.made.length) snd('made');
    for (const i of e.made) { const el = this.cells[i] = this.piece(TROUT, i); el.animate([{ scale: .2, rotate: '-50deg' }, { scale: 1.35, rotate: '12deg', offset: .6 }, { scale: 1, rotate: '0deg' }], { duration: 340, easing: 'ease-out' }); }
    const word = all ? 'The whole lake!' : e.made.length ? 'Nice catch!' : e.chain === 3 ? 'Reel good!' : e.chain === 5 ? 'What a haul!' : ''; if (word) this.shout(word); if (e.made.length) await wait(200);
  }
  async fall(e) {
    const runs = [], took = e.down.map(([a]) => this.cells[a]); let far = 0; e.down.forEach(([a]) => { this.cells[a] = null; });
    const drop = (el, from, to) => { const d = Math.floor(to / W) - from, ms = 110 + 62 * d; far = Math.max(far, d); runs.push(this.slide(el, from * W + to % W, to, ms, 'cubic-bezier(.45,.05,.8,.75)').then(() => el.firstChild.animate([{ scale: '1 1' }, { scale: '1.12 .84', translate: '0 7%' }, { scale: '.97 1.04' }, { scale: '1 1' }], { duration: 210, easing: 'ease-out' }))); };
    e.down.forEach(([a, b], k) => { if (took[k]) { this.cells[b] = took[k]; drop(took[k], Math.floor(a / W), b); } });
    for (const [i, g, k] of e.fresh) { const el = this.cells[i] = this.piece(g, i); drop(el, -1 - k, i); }
    await Promise.all(runs); if (far) snd('land', .9 + Math.random() * .2); await wait(40);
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
    const { st } = this, { won, stars, spare } = st.end, r = won ? winLevel(st.lv, stars, st.score, st.seed) : {};
    this.worms(); snd(won ? 'win' : 'lose'); const last = st.lv === LEVELS.length - 1, map = () => this.ctx.send({ type: 'map' });
    if (won) {
      const row = starRow(stars); this.open(img('loon', 'perch'), h('h3', null, last ? 'You fished every lake!' : `Level ${st.lv + 1} cleared`), row, h('p', { class: 'big' }, st.score.toLocaleString()), h('p', null, [r.record ? 'Your best yet' : '', spare ? `${spare} move${spare > 1 ? 's' : ''} to spare` : ''].filter(Boolean).join(' · ') || 'Down to the last cast'),
        last ? button('Back to the map', map) : button('Next level', () => this.go(st.lv + 1)), last ? null : button('Map', map, 'blue', 'low'));
      row.querySelectorAll('.on').forEach((s, i) => { s.animate([{ scale: 0, rotate: '-90deg' }, { scale: 1.5, offset: .7 }, { scale: 1, rotate: '0deg' }], { duration: 380, delay: 250 + i * 260, fill: 'backwards', easing: 'ease-out' }); setTimeout(() => snd('star', 1 + i * .15), 430 + i * 260); });
    } else this.open(img('loon', 'perch'), h('h3', null, 'It got away'), h('p', null, 'Out of moves. You still needed'), h('div', { class: 'loon-goals' }, goalEls(Object.fromEntries(Object.entries(st.left).filter(x => x[1])))), button('Try again', () => this.go(st.lv)), button('Map', map, 'blue', 'low'));
  }

  // ---------- water ----------
  spot(i, n, size) { const el = img(n); Object.assign(el.style, { left: `${(i % W + .5) / W * 100}%`, top: `${((i / W | 0) + .5) / H * 100}%`, width: `${size / W * 100}%` }); this.fx.append(el); return el; }
  splash(i, delay) {
    const r = this.spot(i, 'ringw', 1.5); r.animate([{ scale: .2, opacity: .95 }, { scale: 1, opacity: 0 }], { duration: 420, delay, easing: 'ease-out', fill: 'both' }).finished.then(() => r.remove(), () => r.remove());
    for (let k = 0; k < 3; k++) { const d = this.spot(i, 'drop', .26 + Math.random() * .14), a = Math.random() * 6.28, x = Math.cos(a) * 160, y = Math.sin(a) * 120; d.animate([{ translate: '-50% -50%', opacity: 1 }, { translate: `${x - 50}% ${y - 170}%`, opacity: 1, offset: .45, easing: 'ease-in' }, { translate: `${x * 1.6 - 50}% ${y + 150}%`, opacity: 0 }], { duration: 560 + Math.random() * 160, delay, easing: 'ease-out', fill: 'both' }).finished.then(() => d.remove(), () => d.remove()); }
  }
  // a lure you needed swims up to its place on the sign
  haul(i, g, goal, delay) {
    const a = this.grid.getBoundingClientRect(), c = a.width / W, b = goal.getBoundingClientRect(), el = img(KIND[g], 'loon-fly'), x = a.left + (i % W + .5) * c, y = a.top + ((i / W | 0) + .5) * c; Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${c * .8}px` }); this.root.append(el);
    const X = b.left + b.width / 2 - x, Y = b.top + b.height / 2 - y; el.animate([{ translate: '-50% -50%', scale: 1 }, { translate: `calc(-50% + ${X * .35}px) calc(-50% + ${Y * .35 + 40}px)`, scale: 1.1, offset: .4 }, { translate: `calc(-50% + ${X}px) calc(-50% + ${Y}px)`, scale: .6 }], { duration: 520, delay, easing: 'ease-in-out', fill: 'both' }).finished.then(() => el.remove(), () => el.remove());
  }
  points(e) { const n = e.cells.length || 1, x = e.cells.reduce((a, [i]) => a + i % W, 0) / n, y = e.cells.reduce((a, [i]) => a + (i / W | 0), 0) / n, el = h('b', { class: 'loon-pts', style: { left: `${(x + .5) / W * 100}%`, top: `${(y + .5) / H * 100}%` } }, `+${e.pts}`); this.fx.append(el); el.animate([{ translate: '-50% -30%', opacity: 0 }, { translate: '-50% -60%', opacity: 1, offset: .25 }, { translate: '-50% -60%', opacity: 1, offset: .7 }, { translate: '-50% -110%', opacity: 0 }], { duration: 800, fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }
  shout(t) { this.fx.querySelector('.loon-say')?.remove(); const el = h('b', { class: 'loon-say' }, t); this.fx.append(el); el.animate([{ scale: .4, opacity: 0, rotate: '-10deg' }, { scale: 1.08, opacity: 1, rotate: '-4deg', offset: .2 }, { scale: 1, opacity: 1, rotate: '-4deg', offset: .78 }, { scale: 1.05, opacity: 0, rotate: '-4deg' }], { duration: 1150, fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); }
}
const dist = (a, b) => Math.hypot(a % W - b % W, (a / W | 0) - (b / W | 0));

export function render(el, st, ctx) { const v = ctx.store.lake ||= new Lake(ctx); el.append(v.root); v.update(st, ctx); }
