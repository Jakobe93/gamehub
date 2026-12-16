import { h, btn, logEl, COLORS } from '../ui.js';
import { fail, say, rnd } from '../engine.js';
import { fmt } from '../casino.js';
import { sfx, buzz } from '../sfx.js';
import { SYM } from './slots-art.js';

// Slots: everyone gets their own 5-reel machine, 10 paylines, wilds, and a free-spins bonus. Play chips only.
const ROWS = 3, REELS = 5;
// symbol -> pays for 3, 4, 5 in a row (times the line bet)
export const PAY = { seven: [50, 200, 1000], gem: [30, 100, 400], bell: [22, 65, 250], bar: [18, 55, 200], melon: [11, 32, 110], grape: [9, 22, 80], lemon: [7, 18, 55], cherry: [5, 14, 45] };
const NAMES = { seven: 'Lucky 7', gem: 'Diamond', bell: 'Bell', bar: 'Gold bar', melon: 'Melon', grape: 'Grapes', lemon: 'Lemon', cherry: 'Cherry', wild: 'Wild', bonus: 'Bonus' };
// reel strips: how often each symbol shows up (tuned by simulation to return about 95%)
const WEIGHT = { seven: 4, gem: 6, bell: 8, bar: 10, melon: 12, grape: 14, lemon: 16, cherry: 20, wild: 6, bonus: 3 };
export const STRIP = Object.entries(WEIGHT).flatMap(([s, n]) => Array(n).fill(s));
export const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
];
const BETS = [1, 2, 5, 10, 25], FREE = 8;

export function spinGrid(r = rnd) { return Array.from({ length: REELS }, () => Array.from({ length: ROWS }, () => STRIP[r(STRIP.length)])); }
// Score a grid: line wins left to right (wilds substitute) and bonus scatters anywhere
export function score(grid, lineBet) {
  const wins = [];
  LINES.forEach((ln, li) => {
    const syms = ln.map((row, reel) => grid[reel][row]);
    const base = syms.find(s => s !== 'wild') ?? 'seven';
    if (base === 'bonus') return;
    let n = 0; while (n < REELS && (syms[n] === base || syms[n] === 'wild')) n++;
    if (n >= 3 && PAY[base]) wins.push({ line: li, sym: base, n, pay: PAY[base][n - 3] * lineBet });
  });
  const scat = grid.flat().filter(s => s === 'bonus').length;
  const scatterPay = scat >= 3 ? [2, 10, 50][Math.min(scat, 5) - 3] * lineBet * LINES.length / 5 : 0;
  return { wins, total: wins.reduce((a, w) => a + w.pay, 0) + scatterPay, scat, scatterPay };
}

export default {
  meta: { id: 'slots', name: 'Slots', min: 1, max: 6, botDelay: 2600, wide: true,
    blurb: 'Five reels, ten lines, wilds and free spins. Play chips only.',
    rules: 'Everyone plays their own machine at the same table. Pick a line bet and spin: you bet it on all 10 lines. Three or more matching symbols from the left reel along a line pay out (the paytable shows how much). The <b>Wild</b> star stands in for any symbol except Bonus. Three or more <b>Bonus</b> crowns anywhere pay a scatter prize and start <b>8 free spins</b> with every win doubled. Play chips only, no real money.' },
  setup(p) {
    return { p, chips: p.map(() => 1000), start: 1000, grids: p.map(() => spinGrid()), last: p.map(() => null), free: p.map(() => 0), spins: p.map(() => 0), best: null, log: [], done: null };
  },
  turn(st) { return st.p.map((_, i) => i).filter(i => !st.p[i].bot || st.chips[i] >= 10 || st.free[i]); },
  act(st, s, a) {
    if (a.type === 'rebuy') { if (st.chips[s] >= 10) fail('You still have chips'); st.chips[s] += st.start; return; }
    if (a.type !== 'spin') fail('Spin!');
    const freeSpin = st.free[s] > 0, lb = freeSpin ? (st.last[s]?.lineBet || 1) : a.bet | 0;
    if (!freeSpin) { if (!BETS.includes(lb)) fail('Pick a bet'); if (lb * LINES.length > st.chips[s]) fail('Not enough chips'); st.chips[s] -= lb * LINES.length; }
    else st.free[s]--;
    const grid = spinGrid(), r = score(grid, lb), mult = freeSpin ? 2 : 1, won = r.total * mult;
    st.chips[s] += won; st.grids[s] = grid; st.spins[s]++;
    let bonus = 0; if (r.scat >= 3) { bonus = FREE; st.free[s] += FREE; }
    st.last[s] = { id: st.spins[s], lineBet: lb, won, wins: r.wins, scat: r.scat, bonus, freeSpin, mult };
    const stake = freeSpin ? 0 : lb * LINES.length;
    if (won >= stake * 10 && won >= 200) { say(st, `${st.p[s].name} hits ${fmt(won)}!`); if (!st.best || won > st.best.won) st.best = { seat: s, won }; }
    if (bonus) say(st, `${st.p[s].name} lands ${r.scat} bonus crowns: ${FREE} free spins!`);
    if (st.p.every((p, i) => p.bot && st.chips[i] < 10 && !st.free[i])) st.done = { w: [] };
  },
  bot(st, s) {
    if (st.chips[s] < 10 && !st.free[s]) return { type: 'rebuy' };
    const lb = [...BETS].reverse().find(b => b * LINES.length <= st.chips[s] / 15) || 1;
    return { type: 'spin', bet: lb };
  },
  render(el, st, ctx) { renderSlots(el, st, ctx); },
};

// ---------- screen ----------
function symEl(s, cls = '') {
  const el = h('div', { class: 'sl-sym s-' + s + (cls ? ' ' + cls : '') });
  if (s === 'seven') { el.append(h('b', { class: 'seven' }, '7')); return el; }
  const [col, body] = SYM[s];
  el.innerHTML = `<svg viewBox="0 0 512 512" style="color:${col}"><g fill="${col}">${body}</g></svg>`;
  if (s === 'wild' || s === 'bonus') el.append(h('i', null, s === 'wild' ? 'WILD' : 'BONUS'));
  return el;
}
function buildCabinet(st, me, L, fresh, STOP) {
  const reels = h('div', { class: 'sl-reels' });
  const grid = st.grids[me];
  grid.forEach((col, r) => {
    const strip = h('div', { class: 'sl-strip' });
    if (fresh) for (let k = 0; k < 14 + r * 4; k++) strip.append(symEl(STRIP[rnd(STRIP.length)], 'blur'));
    col.forEach((s, row) => strip.append(symEl(s, 'cell r' + row)));
    const win = h('div', { class: 'sl-reel' }, strip);
    if (fresh && strip.animate) {
      const n = strip.children.length - ROWS;
      strip.animate([{ transform: `translateY(calc(-${n} * var(--cell)))` }, { transform: 'translateY(6px)', offset: 0.93 }, { transform: 'translateY(0)' }], { duration: STOP[r], easing: 'cubic-bezier(.2,.65,.35,1)', fill: 'backwards' });
      setTimeout(() => { strip.querySelectorAll('.blur').forEach(e => e.remove()); sfx('chip'); }, STOP[r]);
    }
    reels.append(win);
  });
  // win lines overlay
  const lines = h('div', { class: 'sl-lines' });
  const later = (e, ms) => { if (fresh && e.animate) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: ms, fill: 'backwards' }); };
  later(lines, 1800);
  if (L?.wins?.length) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 500 300'); svg.setAttribute('preserveAspectRatio', 'none');
    L.wins.forEach((w, k) => {
      const pts = LINES[w.line].slice(0, w.n).map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('points', pts); pl.setAttribute('class', 'wl'); pl.style.setProperty('--d', `${k * 0.35}s`);
      svg.append(pl);
    });
    lines.append(svg);
    // light up winning cells
    L.wins.forEach(w => LINES[w.line].slice(0, w.n).forEach((row, reel) => { const c = reels.children[reel].querySelector('.r' + row); if (c && !c.classList.contains('hit')) { c.classList.add('hit'); if (fresh && c.animate) c.animate([{ background: 'transparent' }, { background: '#fde68a' }, { background: 'transparent' }], { duration: 800, delay: 1800, iterations: 3 }); } }));
  }
  const winText = !L ? 'Good luck!' : L.won ? `${L.freeSpin ? 'Free spin ×2 · ' : ''}Win ${fmt(L.won)}` : L.freeSpin ? 'Free spin' : 'No win';
  const big = L && L.won >= L.lineBet * LINES.length * 10;
  const cabinet = h('div', { class: 'sl-cab' + (st.free[me] ? ' freebie' : '') },
    h('div', { class: 'sl-marquee' }, h('span', null, 'LUCKY'), h('b', null, 'NIGHT'), h('span', null, '777')),
    h('div', { class: 'sl-window' }, reels, lines),
    h('div', { class: 'sl-win' + (big ? ' big' : '') }, winText + (L?.bonus ? ` · ${L.bonus} FREE SPINS!` : '')));
  later(cabinet.querySelector('.sl-win'), 1800);
  if (fresh && L) setTimeout(() => { if (L.won) { sfx(big ? 'win' : 'payout'); if (big) buzz([60, 40, 120]); } }, STOP[4] + 100);
  return cabinet;
}
function renderSlots(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['sl' + me] ||= {});
  S.bet ||= 1;
  const L = st.last[me], fresh = L && S.seen !== L.id; if (L) S.seen = L.id;
  const STOP = [700, 950, 1200, 1450, 1700];
  if (fresh) { S.busyUntil = Date.now() + 1900; setTimeout(() => ctx.rerender(), 1950); }
  el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score', style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (st.free[i] ? ` · ${st.free[i]} free` : '') + (st.last[i]?.won ? ` · won ${fmt(st.last[i].won)}` : '')),
    h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
  // the machine (kept as-is while other players spin, so your reels keep rolling)
  const cabKey = `${L?.id}|${st.free[me]}`;
  const cabinet = S.cabKey === cabKey && S.cabEl ? S.cabEl : buildCabinet(st, me, L, fresh, STOP);
  S.cabKey = cabKey; S.cabEl = cabinet;
  // controls
  const busy = Date.now() < (S.busyUntil || 0);
  const ctl = h('div', { class: 'sl-ctl' });
  if (st.free[me]) ctl.append(btn(`Free spin (${st.free[me]} left)`, () => ctx.send({ type: 'spin' }), 'primary big', busy));
  else if (st.chips[me] < 10) ctl.append(btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn big'));
  else {
    ctl.append(h('div', { class: 'sl-bet' }, h('span', { class: 'muted small' }, 'LINE BET'), h('div', { class: 'seg' }, BETS.map(b => h('button', { class: S.bet === b ? 'on' : '', disabled: b * LINES.length > st.chips[me], onclick: () => { S.bet = b; ctx.rerender(); } }, String(b))))),
      h('div', { class: 'muted small' }, `Total bet ${fmt(S.bet * LINES.length)} on ${LINES.length} lines`),
      btn('SPIN', () => { if (S.bet * LINES.length > st.chips[me]) S.bet = 1; ctx.send({ type: 'spin', bet: S.bet }); }, 'primary big sl-spin', busy));
  }
  // paytable
  const pt = h('details', { class: 'sl-pay', open: S.pay ? true : null, ontoggle: e => { S.pay = e.currentTarget.open; } }, h('summary', null, 'Paytable'),
    h('div', { class: 'sl-ptab' }, Object.entries(PAY).map(([s, p]) => h('div', { class: 'pr' }, symEl(s, 'mini'), h('span', null, NAMES[s]), h('b', null, `${p[0]} · ${p[1]} · ${p[2]}`))),
      h('div', { class: 'pr' }, symEl('wild', 'mini'), h('span', null, 'Wild: stands in for anything but Bonus')),
      h('div', { class: 'pr' }, symEl('bonus', 'mini'), h('span', null, '3+ anywhere: scatter prize and 8 free spins at ×2'))),
    h('p', { class: 'muted small' }, 'Pays for 3 · 4 · 5 in a row from the left, times your line bet.'));
  el.append(h('div', { class: 'sl-layout' }, cabinet, h('div', { class: 'sl-side' }, ctl, pt)));
  el.append(logEl(st.log));
}
