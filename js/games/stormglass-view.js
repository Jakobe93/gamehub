// The Stormglass screen. It stays up between updates and plays back what happened (st.ev) one step at a time.
import { Feed } from './stormglass-feed.js';
import { h, btn } from '../ui.js';
import { asset } from '../assets.js';
import { buzz } from '../sfx.js';
import { Water } from './stormglass-water.js';
import { captain, W, H, N, CAP, GLASS, HEROES, KIT, MOON, NIGHT, POWDER, can, textOf, groups, moves, near, waterRows, tideIn, isPowder, kindOf, pairOf } from './stormglass-core.js';
import { snd, preload, Loops, fightLoops, musicOn, setMusic, noteBtn } from './stormglass-sound.js';
import { STOPS, loadSave, store } from './stormglass-voyage.js';
import { prepare, has, cutIn, waitOf, endCut } from './stormglass-cut.js';
import { panel, renderVoyage, result, gi, mark } from './stormglass-port.js';
import { firstGuide } from './stormglass-guide.js';
import { piece, firstOdd, boomAt, shake, centre, sockets, moonrise, nightLeft, nightHaul, nightLoot, nightNote, nightOver } from './stormglass-odd.js';
export { loadSave };

// "reduce motion" (Windows: animation effects off) drops the shaking, the flashes and the big attack shots. The turn itself always
// plays out, or nobody could follow what happened.
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIME = { swap: 190, clear: 330, fall: 300, orb: 180, hit: 430, miss: 420, down: 800, heal: 420, shield: 380, steal: 420, drain: 360, bind: 500, free: 400, smoke: 380, turn: 460, stir: 700, tide: 1350, turnto: 260, again: 420, stuck: 700, storm: 480, end: 200, gun: 420, saved: 600, fuse: 150, drift: 420, curse: 420, dusk: 4300, lantern: 330, pay: 1000, more: 900, deal: 760, loot: 500, dawn: 300 };
const ms = e => still() && ['cast', 'uncork'].includes(e.k) ? 900 : e.k === 'cast' ? waitOf(e.id) : e.k === 'uncork' ? waitOf('uncork') : e.k === 'clear' && e.boom ? 760 : e.k === 'clear' && e.dub ? 620 : e.k === 'pay' && !e.pay ? 200 : TIME[e.k];   // an attack shot runs on under what follows it
const pace = st => st.night || st.ev.some(e => e.night) ? 1 : st.ev.length > 40 ? .62 : st.ev.length > 22 ? .8 : 1;   // long chains play faster
const SLOW = 1.6, slow = (st, e, foe) => foe && !['cast', 'uncork', 'tide', 'dusk'].includes(e.k) ? Math.max(1.25, SLOW * pace(st)) : pace(st);   // the monster's go plays slower, so you can follow it
const foeActs = (st, e, was) => ['turnto', 'cast', 'uncork', 'stuck'].includes(e.k) ? !!st.f[e.who]?.foe : was;
export const playTime = st => { let foe = false, t = 0; for (const e of st.ev) { foe = foeActs(st, e, foe); t += ms(e) * slow(st, e, foe); } return t; };

const DIR = 'assets/stormglass/', wait = ms => new Promise(r => setTimeout(r, ms));
const CAST = { swing: 'anchor', burn: 'fire', oilskin: 'shield', flare: 'bolt', harpoon: 'anchor', broadside: 'cannon', haul: 'tangle', blubber: 'heal', spring: 'water', undertow: 'water', mend: 'heal', bind: 'tangle', pick: 'coins', blades: 'slide', smoke: 'fire', melt: 'fire', crush: 'cannon', crust: 'shield', toll: 'bell', drag: 'tangle', lure: 'bell', bite: 'anchor', arc: 'bolt', surge: 'water', shed: 'tangle', jab: 'anchor', whistle: 'level', steam: 'fire', spill: 'water', blunder: 'cannon', round: 'heal', parrot: 'parrot', pistol: 'cannon', flask: 'heal', cinder: 'fire', house: 'fire', wild: 'fire', barb: 'anchor', stand: 'shield', whale: 'cannon', rip: 'water', mist: 'water', wave: 'water', short: 'coins', dash: 'slide', clean: 'coins' };
const spr = (g, cls = '') => h('i', { class: `sg-g g${g} ${cls}` });
const costEl = (c, m) => h('span', { class: 'sg-cost' }, c.map((n, i) => n ? h('span', { class: m && m[i] < n ? 'no' : '' }, spr(i), String(n)) : null));
const short = (c, m) => c.map((n, i) => [Math.max(0, n - m[i]), i]).filter(x => x[0]);
const SEAS = ['calm', 'rough', 'wild'];
function keep(st, seat) {
  const s = loadSave(); s.gold += st.f[seat]?.gold || 0;
  if (st.mode === 'hunt' && st.done.w.length) s.beat[st.foe] = SEAS[Math.max(SEAS.indexOf(st.sea), SEAS.indexOf(s.beat[st.foe]))];
  store(s);
}

// ---------- choosing a sailor ----------
function picker(el, st, ctx) {
  ctx.store.sg = null; preload();
  const mine = st.picks[ctx.seat], sel = mine || ctx.store.hero || 'lamplighter', H0 = HEROES[sel];
  el.append(h('div', { class: 'sg-pick' }, h('div', { class: 'status' }, mine ? `Waiting for ${st.p.filter((_, i) => !st.picks[i]).map(p => p.name).join(', ')}` : ctx.local && st.p.length > 1 ? `${st.p[ctx.seat].name}, choose your sailor` : 'Choose your sailor'),
    h('div', { class: 'sg-crew' }, Object.entries(HEROES).map(([k, x]) => h('button', { class: k === sel ? 'on' : '', 'aria-pressed': String(k === sel), disabled: !!mine, onclick: () => { ctx.store.hero = k; ctx.rerender(); } },
      h('img', { src: asset(`${DIR}s_${k}.webp`), alt: '' }), h('b', null, x.name), h('span', null, x.line)))),
    h('div', { class: 'sg-kit' }, h('div', { class: 'sg-gift' }, h('b', null, `${H0.hp} health`), H0.gift), H0.spells.map(s => h('div', { class: 'sg-sp' }, spr(s.icon), h('div', null, h('b', null, s.name), h('p', null, s.text)), costEl(s.cost)))),
    mine ? null : h('div', { class: 'row center dock' }, btn(`Sail as the ${H0.name}`, () => ctx.send({ type: 'pick', hero: sel }), 'primary big'))));
}

// ---------- the fight ----------
class Fight {
  constructor() {
    this.cells = Array(N).fill(null); this.queue = Promise.resolve(); this.busy = 0; this.sel = -1; this.aim = null; this.tell = null; this.combo = 0;
    const side = s => ({ head: h('div', { class: `sg-head ${s}` }), fig: h('div', { class: `sg-fig ${s}` }), met: h('div', { class: `sg-met ${s}` }), sp: h('div', { class: `sg-spells ${s}` }) });
    this.L = side('l'); this.R = side('r');
    this.water = new Water(still()); this.gems = h('div', { class: 'sg-gems' }); this.mark = h('div', { class: 'sg-row' }); this.say = h('div', { class: 'sg-say', 'aria-live': 'polite' });
    this.board = h('div', { class: 'sg-board', onpointerdown: e => this.down(e), onpointermove: e => this.move(e), onpointerup: () => { this.drag = null; }, onpointercancel: () => { this.drag = null; } }, this.water.el, this.gems, this.water.front, this.mark, this.say);
    this.bar = h('div', { class: 'sg-bar' }); this.quiet = !musicOn(); this.feed = new Feed(); this.loops = new Loops(() => fightLoops(this.st, this.quiet ? 0 : this.st.done || this.st.end ? .07 : .17), () => this.root.isConnected);
    this.next = h('div', { class: 'sg-next', 'aria-hidden': 'true' }); this.tip = h('div', { class: 'sg-tell' });
    this.root = h('div', { class: 'sg' }, h('div', { class: 'so-night' }), ['l', 'r'].flatMap(s => [h('div', { class: `sg-low ${s}` }), h('div', { class: `sg-pan ${s}` })]), this.L.head, this.L.fig, this.L.met, this.L.sp, h('div', { class: 'sg-mid' }, this.bar, this.next, this.board, this.feed.line), this.R.head, this.R.fig, this.R.met, this.R.sp, this.feed.el, this.tip);
  }
  update(st, ctx) {
    const first = this.evn == null; this.ctx = ctx; this.feed.set(st, ctx); if (first && !st.done && !st.end) setTimeout(() => this.root.isConnected && firstGuide(), 400); if (first && !still()) for (const f of st.f) prepare(f.kind, [...KIT(f).spells.map(s => s.id), ...(f.kind === 'baron' ? ['uncork'] : [])]); this.loops.start(); this.root.classList.toggle('voy', !!st.voy);
    if (!first && st.evn === this.evn) { this.st = st; if (!this.busy) this.settle(); return; }
    const before = this.st; this.evn = st.evn; this.st = st;
    if (first && !st.intro) { this.night = st.night; this.shown = snap(st); this.who = this.leftOf(st); this.sync(st.b); this.settle(); if (first && st.done) this.kept = true; return; }
    if (first) { this.shown = snap(st); this.who = this.leftOf(st); this.sync(st.b); this.rows(waterRows(st)); setTimeout(() => this.root.isConnected && snd('v-' + st.f.at(-1).kind, .6), 900); }
    if (!this.tell || this.aim || this.tellOf !== this.leftOf(st) || st.f[this.tellOf]?.foe) this.clearAsk(); this.busy++; this.draw();
    this.queue = this.queue.then(() => this.play(st, before)).catch(e => console.error(e)).then(() => { this.busy--; if (!this.busy) { this.night = this.st.night; this.x = 0; this.shown = snap(this.st); this.sync(this.st.b); this.settle(); } });
  }
  hush() { this.quiet = !this.quiet; setMusic(!this.quiet); this.draw(); }
  // whose panel is on the left: in a duel you (on a shared screen, player one); in a hunt the sailor whose turn it is
  leftOf(st) { return st.mode === 'duel' ? (this.ctx.local ? 0 : Math.max(0, this.ctx.seat)) : st.turn; }
  get right() { return this.st.mode === 'duel' ? 1 - this.who : this.st.p.length; }
  get myTurn() { const { st, ctx } = this; return !this.busy && !st.done && !st.end && st.turn === ctx.seat; }
  settle() { this.who = this.leftOf(this.st); this.rows(waterRows(this.st)); this.draw(); if (this.st.done || this.st.end) this.finish(); else { this.root.querySelector('.sg-end')?.remove(); if (this.myTurn && !this.night) firstOdd(this.st.b); } this.hint(); }

  // ---------- panels ----------
  draw() {
    const { st } = this; for (const [S, i, left] of [[this.L, this.who, true], [this.R, this.right, false]]) this.panel(S, i, left);
    const mine = this.myTurn, t = tideIn(st), rows = waterRows(st), n = st.f[st.turn]?.name, N8 = this.night, up = st.odd?.moon && !N8 ? this.cells.filter(c => c?.g === MOON).length : 0; this.root.classList.toggle('so-mid', !!N8);
    this.bar.replaceChildren(...[h('b', { class: 'status' + (mine ? ' me' : '') }, N8 ? st.p.length > 1 && !this.busy && !mine ? `${n}'s swap` : 'Midnight Tide' : st.done || st.end ? 'The fight is over' : this.busy ? (this.act || '') : mine ? (this.ctx.local && st.p.filter(p => !p.bot).length > 1 ? `${n}'s turn` : 'Your turn') : `${n}'s turn`),
      up ? sockets(up) : null, N8 ? h('span', { class: 'in' }, `Drop ${Math.min(N8.drop, N8.drops)} of ${N8.drops}`) : st.tide && !st.tide[1] && !rows ? h('span', null, 'No tide here') : h('span', { class: rows ? 'in' : '' }, rows && !t && st.spring <= 0 ? 'The tide stays in' : st.spring > 0 ? 'Spring tide: double underwater' : rows ? `High tide: ${t} turn${t > 1 ? 's' : ''} left` : `Tide in ${t} turn${t > 1 ? 's' : ''}`),
      st.voy && !st.end && captain(st) === this.ctx.seat ? h('button', { class: 'sg-leave', title: 'Leave the fight', 'aria-label': 'Leave the fight', onclick: () => this.leave() }, h('i', null, '⚑'), h('b', null, 'Leave')) : null,
      noteBtn(h, this.quiet, () => this.hush())].filter(Boolean));
    const sp = this.R.sp, last = sp.lastElementChild; this.feed.draw(this.root, last ? sp.offsetTop + sp.offsetHeight - 40 - last.offsetTop - last.offsetHeight - 6 : 0);
    const eyes = st.next && !st.end && !N8 && st.f[Math.max(0, this.ctx.seat)]?.k?.eyes; this.next.classList.toggle('on', !!eyes); if (eyes) this.next.replaceChildren(...st.next.map(g => piece(g)));
    this.root.classList.toggle('mine', mine);
  }
  panel(S, i, left) {
    const { st } = this, f = st.f[i], v = this.shown[i], kit = KIT(f), rule = st.voy && STOPS[st.voy.stop].rule, crew = st.mode === 'hunt' && left ? st.p.map((_, k) => k).filter(k => k !== i) : [];
    S.head.replaceChildren(h('div', { class: 'nm' }, h('b', null, f.name), h('small', null, st.voy ? f.foe ? STOPS[st.voy.stop].name : `Level ${f.lv} ${kit.name}` : f.foe ? st.sea === 'wild' ? 'Wild sea' : st.sea === 'calm' ? 'Calm sea' : 'Rough sea' : kit.name)),
      h('div', { class: 'hp' + (v.hp < f.max * .3 ? ' low' : '') }, h('i', { style: { width: `${v.hp / f.max * 100}%` } }), h('span', null, `${v.hp} / ${f.max}`)),
      h('div', { class: 'tags' }, f.foe ? rule && h('button', { class: 'sg-rule', title: rule[1], onclick: () => panel(rule[0], h('p', null, rule[1])) }, spr(rule[2]), h('b', null, rule[0]), h('small', null, rule[3])) : this.purse(S, v.gold),
        v.sh ? h('span', { class: 'sh', title: 'Shield' }, spr(6), String(v.sh)) : null, v.smoke ? h('span', null, 'Smoke') : null, v.bound ? h('span', { class: 'bad' }, 'Tangled') : null,
        !left && st.mode === 'hunt' && st.p.length > 1 ? h('span', { class: 'bad' }, `After ${st.f[st.aim].name}`) : null,
        crew.map(k => h('span', { class: 'mate' + (this.shown[k].hp <= 0 ? ' out' : '') }, `${st.f[k].name} ${this.shown[k].hp}`))));
    if (S.kind !== f.kind + i) {
      S.kind = f.kind + i; S.img = h('img', { src: asset(`${DIR}${f.kind}.webp`), alt: kit.name, draggable: 'false', class: 'k-' + f.kind });
      S.fig.replaceChildren(h('div', { class: 'sg-body' + (left !== !f.foe ? ' flip' : '') }, S.img)); S.fig.onclick = () => this.about(i);
    }
    S.img.classList.toggle('dead', v.hp <= 0); S.fig.classList.toggle('turn', !this.busy && !st.done && st.turn === i || this.actor === i);
    if (this.night) { S.met.replaceChildren(left ? nightLeft(this.night) : nightLoot(this.night)); S.sp.replaceChildren(...(left ? nightHaul(this.night, this.x) : nightNote())); return; }
    S.met.replaceChildren(...v.m.map((m, c) => h('div', { class: 'sg-m c' + c, title: GLASS[c], 'data-m': c }, spr(c), h('b', null, String(m)), h('span', null, h('i', { style: `--v:${m / CAP * 100}%` })))));
    this.plates(S, i, left, f, v, kit);
  }
  // Your plates: a line that fills as you collect the glass, gold when you can cast, plain while you wait for your turn.
  plates(S, i, left, f, v, kit) {
    const mine = this.myTurn && i === this.st.turn, lit = mine ? new Set() : null, was = this.lit;
    S.sp.replaceChildren(...kit.spells.map(s => {
      const ok = can(f, s, v.m), all = s.cost.reduce((a, b) => a + b, 0), got = s.cost.reduce((a, n, c) => a + Math.min(n, v.m[c]), 0), used = s.once && f.used?.includes(s.id);
      const go = ok && (mine || f.foe), fresh = mine && ok && !was?.has(s.id); if (mine && ok) lit.add(s.id);
      const b = h('button', { class: 'sg-sp' + (go ? ' ok' : ok ? ' soon' : '') + (fresh ? ' fresh' : '') + (this.tell === s.id ? ' on' : ''), style: `--got:${used ? 0 : all ? got / all * 100 : 100}%`, 'aria-label': `${s.name}: ${textOf(f, s)}${mine ? ok ? ' Ready.' : '' : ''}`, onclick: () => this.tapSpell(s, i, ok) },
        s.once ? gi({ longshot: 'pistol', cask: 'flask' }[s.id] || s.id) : mark(s), h('div', null, h('b', null, s.name), h('p', null, textOf(f, s))), s.once ? h('span', { class: 'sg-cost' }, used ? 'Used' : 'Free') : costEl(s.cost, v.m), h('u'));
      return b;
    }));
    if (!left || f.foe) return;
    if (mine) { const more = this.had && [...lit].some(id => !this.had.has(id)); if (more && !was) snd('orb', .3, 1.7); this.had = lit; }
    this.lit = lit; if (this.tell && this.tellOf === i) this.refresh();
  }
  purse(S, gold) {
    const el = h('span', { class: 'sg-purse', title: 'Gold picked up in this fight', 'aria-label': `${gold} gold picked up in this fight` }, gi('chest'), String(gold));
    if (S.gold != null && gold > S.gold && !still()) el.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 360, easing: 'ease-out' }); S.gold = gold; return el;
  }
  leave() {
    const { st, ctx } = this, got = st.f[ctx.seat]?.gold || 0, hub = ctx.store.hub ||= { at: 'sea', tab: 'market', sel: -1 }, stop = st.voy.stop;
    panel('Leave the fight?', h('div', null, h('p', null, 'You’ll sail back to the map with no experience and no gold from this fight.'), got ? h('p', null, `You’d leave ${got} gold behind.`) : null),
      [['Keep fighting', null], ['Leave', () => { hub.at = 'sea'; hub.sel = stop; hub.peek = false; snd('sail', .6); ctx.send({ type: 'leave' }); }, 'primary']]);
  }
  about(i) { const f = this.st.f[i], k = KIT(f); panel(k.name, h('div', { class: 'sg-kit' }, h('p', { class: 'muted' }, k.line), k.gift ? h('p', null, k.gift) : null, k.spells.map(s => h('div', { class: 'sg-sp' }, mark(s), h('div', null, h('b', null, s.name), h('p', null, textOf(f, s))), costEl(s.cost))))); }

  // ---------- your move ----------
  clearAsk() { this.foldAway(); this.tell = null; this.aim = null; this.pickSel(-1); this.mark.classList.remove('on'); this.board.classList.remove('row', 'gem'); this.tip.replaceChildren(); this.tip.classList.remove('on', 'aim'); clearTimeout(this.hinted); this.cells.forEach(c => c?.classList.remove('nudge')); }
  // An ability's own plate slides out longer, like a drawer: to the side, or up from behind the row of buttons on a phone.
  popOut(i, s, quiet) {
    const left = this.leftOf(this.st) === i, list = (left ? this.L : this.R).sp, el = list.children[KIT(this.st.f[i]).spells.findIndex(x => x.id === s.id)], tip = this.tip;
    const r = this.root.getBoundingClientRect(), b = el.getBoundingClientRect(), up = b.width < list.clientWidth / 2, p = el.querySelector('p');
    tip.classList.remove('brief'); tip.classList.toggle('up', up); tip.classList.toggle('back', !up && !left);
    tip.classList.toggle('brief', !up && tip.children.length > 2 && p.clientHeight > 0 && p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1);
    const bar = list.getBoundingClientRect(); tip.style.height = up ? '' : b.height + 'px';
    tip.style.left = (up ? bar.left - r.left : left ? b.right - r.left - 16 : b.left - r.left - tip.offsetWidth + 16) + 'px'; tip.style.width = up ? bar.width + 'px' : '';
    tip.style.top = (up ? bar.top - r.top - tip.offsetHeight + 4 : b.top - r.top) + 'px';
    this.shut = up ? [{ transform: 'translateY(100%)', clipPath: 'inset(-14px -14px 100% -14px)' }, { transform: 'none', clipPath: 'inset(-14px -14px 0% -14px)' }]
      : left ? [{ transform: 'translateX(-100%)', clipPath: 'inset(-14px -14px -14px 100%)' }, { transform: 'none', clipPath: 'inset(-14px -14px -14px 0%)' }]
        : [{ transform: 'translateX(100%)', clipPath: 'inset(-14px 100% -14px -14px)' }, { transform: 'none', clipPath: 'inset(-14px 0% -14px -14px)' }];
    if (!still() && !quiet) { tip.animate(this.shut, { duration: 340, easing: 'cubic-bezier(.16, 1, .3, 1)' }); el.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 420 }); }
  }
  foldAway() {
    if (!this.tip.classList.contains('on') || still()) return;
    const old = this.tip.cloneNode(true); old.style.pointerEvents = 'none'; old.setAttribute('aria-hidden', 'true'); old.inert = true; this.root.append(old);
    old.animate(this.shut, { duration: 170, easing: 'ease-out', direction: 'reverse' }).onfinish = () => old.remove();
  }
  tapSpell(s, i, ok) {
    if (this.tell === s.id && this.tellOf === i) { this.clearAsk(); this.draw(); return; }
    this.clearAsk(); this.tell = s.id; this.tellOf = i; this.said = ''; this.draw();
    const mine = this.myTurn && i === this.st.turn; this.fill(s, i); this.tip.classList.add('on');
    if (mine && ok && s.pick) { this.aim = s; this.board.classList.add(s.pick); this.tip.classList.add('aim'); }
    this.popOut(i, s);
  }
  fill(s, i) {
    const f = this.st.f[i], m = this.shown[i].m, mine = this.myTurn && i === this.st.turn, need = short(s.cost, m), used = s.once && f.used?.includes(s.id), ok = !need.length && !used;
    const cast = () => { this.clearAsk(); this.ctx.send({ type: 'cast', id: s.id }); };
    const say = f.foe ? null : used ? h('span', { class: 'muted' }, 'Already used') : need.length ? h('span', { class: 'need' }, 'Need', need.map(([n, c]) => h('b', null, String(n), spr(c)))) : !mine ? h('span', { class: 'need' }, 'Ready on your turn')
      : s.pick ? this.said ? btn('Cast', () => { this.tell = null; this.tapSpell(s, i, true); }, 'primary') : h('b', { class: 'ask' }, s.rows ? 'Tap the upper row' : s.pick === 'row' ? 'Tap a row' : 'Tap a colour') : btn('Cast', cast, 'primary');
    this.tip.replaceChildren(...(say ? [say] : []), btn('Close', () => { this.clearAsk(); this.draw(); }, 'small ghost'), h('div', null, h('b', null, s.name), h('p', null, textOf(f, s))));   // Cast comes first, so it is always in the same place
    this.said = [ok, mine, ...need].join();
  }
  // Left open, the plate keeps up with the fight.
  refresh() {
    const i = this.tellOf, s = KIT(this.st.f[i]).spells.find(x => x.id === this.tell); if (!s || !this.said || this.aim || !this.tip.classList.contains('on')) return;
    const f = this.st.f[i], need = short(s.cost, this.shown[i].m), now = [!need.length && !(s.once && f.used?.includes(s.id)), this.myTurn && i === this.st.turn, ...need].join(); if (now === this.said) return;
    this.fill(s, i); this.popOut(i, s, true);
  }
  at(e) { const r = this.board.getBoundingClientRect(), b = this.board.clientLeft, x = Math.floor((e.clientX - r.left - b) / this.board.clientWidth * W), y = Math.floor((e.clientY - r.top - b) / this.board.clientHeight * H); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; }
  pickSel(i) { this.cells[this.sel]?.classList.remove('sel'); this.sel = i; this.cells[i]?.classList.add('sel'); }
  down(e) {
    if (!this.myTurn) return; e.preventDefault(); const i = this.at(e); if (i < 0) return;
    if (this.aim) { const s = this.aim, a = s.pick === 'row' ? { row: Math.floor(i / W) } : { i }; if (s.pick === 'gem' && (this.st.b[i] === 4 || this.st.b[i] >= 7)) return; this.clearAsk(); this.ctx.send({ type: 'cast', id: s.id, ...a }); return; }
    if (this.tell) { this.clearAsk(); this.draw(); }
    if (this.sel >= 0 && near(this.sel, i)) { this.swap(this.sel, i); return; }
    this.pickSel(this.sel === i ? -1 : i); this.drag = { i, x: e.clientX, y: e.clientY }; try { this.board.setPointerCapture(e.pointerId); } catch { }
  }
  move(e) {
    if (this.aim?.pick === 'row') { const i = this.at(e); if (i >= 0) { const two = this.aim.rows, y = Math.floor(i / W); this.mark.style.top = `${(two ? pairOf(y) : y) / H * 100}%`; this.mark.style.height = two ? '25%' : ''; this.mark.classList.add('on'); } return; }
    const d = this.drag; if (!d || !this.myTurn) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, s = this.board.clientWidth / W * .42; if (Math.max(Math.abs(dx), Math.abs(dy)) < s) return;
    const x = d.i % W, y = Math.floor(d.i / W), nx = x + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0), ny = y + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy)); this.drag = null;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H) this.swap(d.i, ny * W + nx);
  }
  swap(i, j) {
    const b = this.st.b.slice(); [b[i], b[j]] = [b[j], b[i]]; this.pickSel(-1); clearTimeout(this.hinted);
    if (([i, j].some(k => this.st.b[k] === 7) ? b[i] === MOON || b[j] === MOON : !groups(b).length)) { for (const [p, q] of [[i, j], [j, i]]) { const dx = (q % W - p % W) * 38, dy = (Math.floor(q / W) - Math.floor(p / W)) * 38; this.cells[p]?.firstChild.animate([{ transform: 'none' }, { transform: `translate(${dx}%, ${dy}%)` }, { transform: 'none' }], { duration: 260, easing: 'ease-in-out' }); } snd('slide', .4, .7); this.hint(); return; }
    this.ctx.send({ type: 'swap', i, j });
  }
  hint() { clearTimeout(this.hinted); if (this.myTurn) this.hinted = setTimeout(() => { if (!this.myTurn || !this.root.isConnected) return; const m = moves(this.st.b)[0]; if (m) m.forEach(i => this.cells[i]?.classList.add('nudge')); }, 9000); }

  // ---------- the board ----------
  gem(i, g) { const el = h('div', { class: 'sg-c' }, piece(g)); el.g = g; place(el, i); return el; }
  sync(b) { this.cells.forEach((c, i) => { if (c && c.g === b[i]) { place(c, i); return; } c?.remove(); this.cells[i] = b[i] == null ? null : this.gem(i, b[i]); if (this.cells[i]) this.gems.append(this.cells[i]); }); for (const c of [...this.gems.children]) if (!this.cells.includes(c)) c.remove(); this.soak(); }
  rows(n, play) { this.water.set(n, play); this.soak(); }
  soak() { const top = H - this.water.rows; this.cells.forEach((c, i) => c?.classList.toggle('wet', i >= top * W)); }   // glass under water sways
  drop(b, ms) {
    for (let x = 0; x < W; x++) {
      const col = []; for (let y = H - 1; y >= 0; y--) { const c = this.cells[y * W + x]; if (c) col.push([c, y]); this.cells[y * W + x] = null; }
      let up = 0; for (let y = H - 1, k = 0; y >= 0; y--, k++) { const i = y * W + x; let c, from; if (col[k]) [c, from] = col[k]; else { c = this.gem(i, b[i]); this.gems.append(c); from = -1 - up++; } this.cells[i] = c; place(c, i); const d = y - from; if (d) c.animate([{ transform: `translate(${x * 100}%, ${from * 100}%)` }, { transform: `translate(${x * 100}%, ${y * 100}%)` }], { duration: ms * Math.min(1.15, .55 + d * .1), easing: 'cubic-bezier(.4,0,.7,1)' }); }
    }
    this.soak(); setTimeout(() => snd('fall', .3), ms * .6);
  }
  fly(from, to, g, ms) { const R = this.root.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!b.width) return; const p = h('div', { class: 'sg-fly' }, spr(g)), s = a.width * .62; Object.assign(p.style, { width: s + 'px', height: s + 'px' }); this.root.append(p); const at = r => `translate(${r.left - R.left + (r.width - s) / 2}px, ${r.top - R.top + (r.height - s) / 2}px)`; p.animate([{ transform: at(a), opacity: 1 }, { transform: at(b) + ' scale(.45)', opacity: .85 }], { duration: ms, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).onfinish = () => p.remove(); }
  sideOf(i) { return i === this.who ? this.L : i === this.right ? this.R : null; }
  pop(i, text, cls = '') { const S = this.sideOf(i); if (!S) return; const n = h('div', { class: 'sg-pop ' + cls }, text); S.fig.append(n); setTimeout(() => n.remove(), 1100); }
  pose(i, name) { const S = this.sideOf(i); if (!S) return; const dir = S === this.L ? 1 : -1, b = S.fig.firstChild;
    const K = { lunge: [{ transform: 'none' }, { transform: `translateX(${-6 * dir}%) rotate(${-3 * dir}deg)`, offset: .3 }, { transform: `translateX(${26 * dir}%) rotate(${5 * dir}deg)`, offset: .55 }, { transform: 'none' }], hurt: [{ transform: 'none', filter: 'brightness(2.4) saturate(.4)' }, { transform: `translateX(${-9 * dir}%) rotate(${-4 * dir}deg)`, filter: 'brightness(1.5)', offset: .3 }, { transform: 'none', filter: 'none' }], cast: [{ transform: 'none', filter: 'none' }, { transform: 'translateY(-4%) scale(1.06)', filter: 'brightness(1.5) drop-shadow(0 0 18px #ffe9a8)', offset: .4 }, { transform: 'none', filter: 'none' }] };
    b.animate(K[name], { duration: name === 'cast' ? 620 : 420, easing: 'ease-out' }); }
  shout(text, cls = '') { this.say.replaceChildren(h('b', { class: cls }, text)); this.say.firstChild.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: .25 }, { opacity: 1, transform: 'none', offset: .75 }, { opacity: 0 }], { duration: 820, fill: 'forwards' }); }

  // ---------- playback ----------
  async play(st, before) {
    let foe = false; this.combo = 0; if (st.mode === 'hunt' && before) this.who = before.turn; else this.who = this.leftOf(st); this.actor = before?.turn ?? null;
    if (!before || before.phase === 'pick') { this.shown = snap(st); this.sync(st.b); this.draw(); await wait(200); }
    for (const e of st.ev) {
      if (!this.root.isConnected) return;
      foe = foeActs(st, e, foe); const t = ms(e) * slow(st, e, foe); if (e.night) this.night = e.night; if (e.k === 'lantern' || e.k === 'pay') this.x = e.x; else if (e.k === 'deal') this.x = 0;
      if (e.k === 'dawn') { await wait(500); await nightOver(this.root, this.over); this.night = null; }
      this.feed.add(e, this.shown); this.show(e, t); this.shown = e.f.map(a => ({ hp: a[0], sh: a[1], m: a.slice(2, 6), bound: a[6], smoke: a[7], gold: a[8] })); this.draw(); await wait(t);
    }
    this.actor = null; this.act = '';
  }
  show(e, ms) {
    const { st } = this;
    switch (e.k) {
      case 'turnto': this.actor = e.who; this.combo = 0; if (st.mode === 'hunt' && !st.f[e.who].foe) this.who = e.who; this.act = `${st.f[e.who].name}'s turn`; break;
      case 'swap': case 'drift': { const { i, j } = e, a = this.cells[i], b = this.cells[j]; this.cells[i] = b; this.cells[j] = a; for (const [c, to, from] of [[a, j, i], [b, i, j]]) if (c) { place(c, to); c.animate([{ transform: tr(from) }, { transform: tr(to) }], { duration: ms, easing: 'ease-in-out' }); } snd('slide', .5); break; }
      case 'clear': {
        const S = this.sideOf(e.who) || this.L; this.combo++; let anchor = false;
        if (e.boom) this.boom(e); if (e.dub) { this.shout('x5', 'five'); snd('orb', .6); }
        for (const [i, raw] of e.cells) { const c = this.cells[i], g = kindOf(raw); if (!c) continue; this.cells[i] = null; if (e.night || g < 0) { /* it only breaks */ } else if (g < 4) this.fly(c, S.met.children[g], g, ms * 1.35); else if (g === 4) { anchor = true; this.fly(c, (this.sideOf(this.other(e.who)) || this.R).fig, g, ms * 1.1); } else this.fly(c, g === 5 && S.head.querySelector('.sg-purse') || S.head, g, ms * 1.35); c.classList.add('gone'); setTimeout(() => c.remove(), ms); }
        const wet = e.cells.filter(c => c[2]); wet.forEach(([i]) => this.water.splash(i % W + .5, H - Math.floor(i / W) - .5, .7)); if (wet.length) snd('water', .28, 1.2);
        snd(`glass${1 + this.combo % 2}`, .55, Math.min(1.7, .9 + this.combo * .1)); if (!e.night && e.cells.some(c => c[1] === 5)) snd('coins', .4); if (anchor) this.pose(e.who, 'lunge');
        if (this.combo > 2) this.shout(`${this.combo} in a row`); else if (e.big >= 5 && e.big !== 7) this.shout('Storm orb!', 'orb'); break; }
      case 'orb': { const c = this.gem(e.i, 7); this.cells[e.i]?.remove(); this.cells[e.i] = c; this.gems.append(c); c.animate([{ opacity: 0 }, { opacity: 1 }], ms); snd('orb', .5); break; }
      case 'fall': this.drop(e.b, ms); break;
      case 'fuse': { this.cells[e.i]?.remove(); const c = this.gem(e.i, e.g); this.cells[e.i] = c; this.gems.append(c); this.soak(); c.firstChild.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 340); if ((e.g - POWDER) % 5 === 0) snd('fire', .16, 1.5); break; }
      case 'curse': this.pop(e.who, `-${e.n}`); this.pose(e.who, 'hurt'); snd('tangle', .4, .8); break;
      case 'dusk': this.dusk(e); break;
      case 'lantern': { const c = this.cells[e.i]; if (!c) break; c.classList.add('lit'); c.firstChild.animate([{ scale: 1 }, { scale: 1.5, offset: .4 }, { scale: 1.08 }], 420); snd('orb', .5, Math.min(1.8, .9 + e.x * .03)); break; }
      case 'pay': if (e.pay) { this.shout(e.x ? `x${e.x}` : `+${e.pay}`, 'big'); snd('coins', .5); } break;
      case 'more': this.shout(`${e.n === 3 ? 'Three' : e.n} more drops`, 'orb'); snd('level', .5); break;
      case 'deal': if (st.mode === 'hunt') this.who = e.who; this.empty(); setTimeout(() => this.root.isConnected && this.drop(e.b, 420), 260); break;
      case 'loot': this.over = e; this.who = e.who; this.night = { ...e.night, drop: e.night.drops + 1 }; snd('coins', .5); break;
      case 'dawn': this.sync(e.b); break;
      case 'hit': { this.pose(e.to, 'hurt'); if (e.n) this.pop(e.to, `-${e.n}`, e.n >= 12 ? 'big' : ''); if (e.block) this.pop(e.to, `Blocked ${e.block}`, 'block'); snd(!e.n ? 'shield' : e.n >= 12 ? 'cannon' : 'anchor', e.n >= 12 ? .65 : .55); if (e.n >= 12) { this.rock([{ translate: '0 0' }, { translate: '5px -4px' }, { translate: '-5px 3px' }, { translate: '0 0' }], { duration: 220 }); if (e.to === this.ctx.seat) buzz(60); } break; }
      case 'gun': this.shout('Fire!', 'cast'); snd('cannon', .6); this.rock([{ translate: '0 0' }, { translate: '-6px 3px' }, { translate: '4px -2px' }, { translate: '0 0' }], { duration: 260 }); break;
      case 'saved': this.pop(e.to, 'Hanging on!', 'heal'); snd('level', .4); break;
      case 'uncork': if (this.cut(e.who, 'uncork', 'The Rum Storm')) break; this.pose(e.who, 'cast'); this.shout('He pulls the cork!', 'orb'); snd('bolt', .6); this.rock([{ filter: 'brightness(2.6)' }, { filter: 'none' }, { filter: 'brightness(1.8)' }, { filter: 'none' }], { duration: 700 }); break;
      case 'miss': this.pop(e.to, 'Missed', 'block'); snd('slide', .4, .8); break;
      case 'heal': this.pop(e.who, `+${e.n}`, 'heal'); snd('heal', .5); break;
      case 'shield': this.pop(e.who, `+${e.n} shield`, 'block'); snd('shield', .5); break;
      case 'steal': { const a = this.sideOf(e.to), b = this.sideOf(e.who); if (a && b) this.fly(a.met.children[e.c], b.met.children[e.c], e.c, ms); this.pop(e.who, `Took ${e.n} ${GLASS[e.c]}`, 'block'); snd('coins', .5); break; }
      case 'drain': this.pop(e.to, 'Meters drained', 'block'); snd('tideout', .3, 1.3); break;
      case 'bind': this.pop(e.to, 'Tangled', 'block'); snd('tangle', .5); break;
      case 'free': this.pop(e.to, 'Slipped free', 'block'); break;
      case 'smoke': this.pop(e.who, 'Smoke', 'block'); break;
      case 'stuck': this.actor = e.who; if (st.mode === 'hunt' && !st.f[e.who].foe) this.who = e.who; this.act = `${st.f[e.who].name} loses a turn`; this.shout('Tangled: turn lost'); break;
      case 'storm': this.pop(e.to, `Storm -${e.n}`); snd('bolt', .45); break;
      case 'turn': for (const i of e.cells) { this.cells[i]?.remove(); const c = this.gem(i, e.b[i]); this.cells[i] = c; this.gems.append(c); c.firstChild.animate([{ transform: 'rotateY(90deg) scale(1.3)' }, { transform: 'none' }], { duration: ms }); } snd('orb', .4, 1.2); break;
      case 'stir': this.shout('No moves left: the sea stirs the glass'); this.sync(e.b); this.gems.animate([{ opacity: 0 }, { opacity: 1 }], ms); snd('fall', .5, .8); break;
      case 'tide': snd(e.rows > this.water.rows ? 'tidein' : 'tideout', .6); this.rows(e.rows, true); this.shout(e.rows > 3 ? 'Spring tide' : e.rows ? 'The tide comes in' : 'The tide goes out', 'tide'); break;
      case 'cast': this.actor = e.who; if (st.f[e.who].foe) snd('v-' + st.f[e.who].kind, .6); this.pose(e.who, 'cast'); if (this.cut(e.who, e.id, e.name)) break; this.shout(e.name, 'cast'); snd(CAST[e.id] || 'orb', .5); break;
      case 'again': this.shout('Another turn'); snd('orb', .35, 1.3); break;
      case 'down': { const S = this.sideOf(e.to); S?.img.classList.add('dead'); snd(st.f[e.to].foe ? 'sink' : 'bell', .6); break; }
    }
  }
  rock(...a) { if (!still()) this.root.animate(...a); }
  // a powder anchor goes off: each one where it stood
  boom(e) {
    for (const [i, g] of e.cells) if (isPowder(g)) { const [x, y] = centre(i); boomAt(this.board, x, y, 78); }
    if (!still()) shake(this.root); snd('cannon', .7); buzz(50); if (e.fell) this.shout('Down it goes!', 'cast');
  }
  empty() { this.cells.forEach((c, i) => { if (!c) return; this.cells[i] = null; c.animate([{ transform: tr(i) }, { transform: tr(i + N) }], { delay: i % W * 14, duration: 280, easing: 'ease-in', fill: 'forwards' }).onfinish = () => c.remove(); }); }
  dusk(e) {
    this.clearAsk(); this.night = e.night; snd('tidein', .6); const lift = moonrise(this.board, this.cells.filter(c => c?.g === MOON), e.night.drops);
    setTimeout(() => { if (!this.root.isConnected) return; this.cells.forEach(c => c?.remove()); this.cells.fill(null); }, 1000);
    setTimeout(() => { if (this.root.isConnected) { lift(); this.drop(e.b, 480); } }, 3500);
  }
  // the big attack shot over the board; false when its pictures are not there yet
  cut(who, id, name) {
    const kind = this.st.f[who].kind, S = this.sideOf(who), T = this.sideOf(this.other(who)); if (!S || !T || !has(kind, id)) return false;
    cutIn({ who: kind, id, name, left: S === this.L, target: T.fig, board: this.board, root: this.root, speed: 1 / pace(this.st), snd }); return true;
  }
  other(who) { return this.st.mode === 'duel' ? 1 - who : who === this.st.p.length ? this.who : this.st.p.length; }
  finish() {
    if (this.root.querySelector('.sg-end')) return; endCut(); if (this.st.voy) { this.root.append(result(this.st, this.ctx)); return; }
    const { st, ctx } = this, w = st.done.w, won = [].concat(w).includes(ctx.seat), duel = st.mode === 'duel';
    if (!this.kept) { this.kept = true; keep(st, ctx.local ? Math.max(0, st.p.findIndex(p => !p.bot)) : ctx.seat); }
    this.board.append(h('div', { class: 'sg-end' }, h('h2', null, duel ? `${st.f[w].name} wins` : won ? `${st.f.at(-1).name} is beaten` : 'The sea takes the crew'),
      st.f.filter(f => !f.foe).map(f => h('div', null, h('span', null, f.name), h('span', null, `${f.dealt} damage`), h('span', { class: 'gold' }, `${f.gold} gold`)))));
  }
}
const tr = i => `translate(${i % W * 100}%, ${Math.floor(i / W) * 100}%)`, place = (el, i) => { el.style.transform = tr(i); el.style.setProperty('--x', i % W); };
const snap = st => st.f.map(f => ({ hp: f.hp, sh: f.sh, m: f.m.slice(), bound: f.bound, smoke: f.smoke, gold: f.gold }));

export function render(el, st, ctx) {
  if (st.phase === 'pick') return picker(el, st, ctx);
  if (st.phase === 'sail') return renderVoyage(el, st, ctx);
  const v = ctx.store.sg ||= new Fight(); el.append(v.root); v.update(st, ctx);
}
