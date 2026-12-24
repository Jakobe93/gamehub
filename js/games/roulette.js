import { h, btn, logEl, COLORS } from '../ui.js';
import { fail, say, rnd, humanSeats } from '../engine.js';
import { fmt, chipCls } from '../casino.js';
import { sfx } from '../sfx.js';

// Roulette, single-zero (European) or double-zero (American) wheel. Play chips only.
const EU = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const US = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const MIN = 5, CHIPS = [5, 25, 100, 500];
const colorOf = n => n === 0 || n === '00' ? 'g' : RED.has(n) ? 'r' : 'b';
const OUT = { red: ['Red', 1], black: ['Black', 1], odd: ['Odd', 1], even: ['Even', 1], low: ['1–18', 1], high: ['19–36', 1], d1: ['1st 12', 2], d2: ['2nd 12', 2], d3: ['3rd 12', 2], c1: ['Column 1', 2], c2: ['Column 2', 2], c3: ['Column 3', 2] };
export function wins(key, n) {
  if (key.startsWith('n')) return String(n) === key.slice(1);
  if (n === 0 || n === '00') return false;
  switch (key) {
    case 'red': return RED.has(n); case 'black': return !RED.has(n);
    case 'odd': return n % 2 === 1; case 'even': return n % 2 === 0;
    case 'low': return n <= 18; case 'high': return n >= 19;
    case 'd1': return n <= 12; case 'd2': return n > 12 && n <= 24; case 'd3': return n > 24;
    case 'c1': return n % 3 === 1; case 'c2': return n % 3 === 2; case 'c3': return n % 3 === 0;
  }
  return false;
}
const payOf = key => key.startsWith('n') ? 35 : OUT[key][1];
const validKey = (st, k) => OUT[k] || (/^n(\d+|00)$/.test(k) && (k === 'n00' ? st.wheel === 'us' : +k.slice(1) <= 36));
const label = k => k.startsWith('n') ? k.slice(1) : OUT[k][0];

export default {
  meta: { id: 'roulette', name: 'Roulette', min: 1, max: 6, wide: true, botDelay: 1100,
    blurb: 'Place your chips, spin the wheel. Play chips only.',
    rules: 'Everyone bets at the same time. Pick a chip, then tap the table to put it down: on a <b>number</b> (pays 35 to 1), a <b>dozen</b> or <b>column</b> (2 to 1), or <b>red/black</b>, <b>odd/even</b>, <b>1–18/19–36</b> (1 to 1). When everyone taps <b>Spin</b>, the wheel spins and the ball drops. Zero (and double zero on the American wheel) loses every bet except one placed straight on it.<br><br>The single-zero wheel gives the house a 2.7% edge, the double-zero wheel 5.26%. Play chips only, no real money.',
    options: [{ key: 'wheel', label: 'Wheel', def: 'eu', choices: [['Single zero', 'eu'], ['Double zero', 'us']] },
      { key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000]] }] },
  setup(p, o = {}) {
    const chips = o.chips || 1000;
    return { p, wheel: o.wheel === 'us' ? 'us' : 'eu', chips: p.map(() => chips), start: chips, bets: p.map(() => []), lastBets: p.map(() => []), ready: p.map(() => false),
      phase: 'bet', result: null, spin: 0, history: [], won: null, log: [], done: null };
  },
  turn(st) {
    if (st.phase === 'result') return humanSeats(st);
    return st.p.map((_, i) => i).filter(i => !st.ready[i]);
  },
  act(st, seat, a) {
    if (a.type === 'rebuy') { if (st.chips[seat] >= MIN) fail('You still have chips'); st.chips[seat] += st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'result') { if (a.type !== 'next') fail('Wait for the next round'); st.phase = 'bet'; st.ready = st.p.map((_, i) => false); st.won = null; return; }
    if (st.ready[seat]) fail('You\'re set. Wait for the spin');
    const mine = st.bets[seat];
    if (a.type === 'bet') {
      const k = String(a.key), amt = a.amt | 0;
      if (!validKey(st, k)) fail('Not a bet');
      if (!CHIPS.includes(amt)) fail('Pick a chip');
      if (amt > st.chips[seat]) fail('Not enough chips');
      st.chips[seat] -= amt;
      const b = mine.find(x => x.k === k); if (b) b.amt += amt; else mine.push({ k, amt });
      return;
    }
    if (a.type === 'undo') { const b = mine.pop(); if (b) st.chips[seat] += b.amt; return; }
    if (a.type === 'clear') { mine.forEach(b => st.chips[seat] += b.amt); st.bets[seat] = []; return; }
    if (a.type === 'repeat') {
      const tot = st.lastBets[seat].reduce((s, b) => s + b.amt, 0);
      if (!tot) fail('No previous bet'); if (tot > st.chips[seat]) fail('Not enough chips');
      mine.forEach(b => st.chips[seat] += b.amt);
      st.bets[seat] = st.lastBets[seat].map(b => ({ ...b })); st.chips[seat] -= tot; return;
    }
    if (a.type === 'spin') {
      st.ready[seat] = true;
      if (!st.ready.every(Boolean)) return;
      // spin
      if (!st.bets.some(b => b.length)) { st.ready = st.p.map((_, i) => st.p[i].bot && st.chips[i] < MIN); say(st, 'No bets on the table yet'); if (st.p.every((p, i) => p.bot && st.chips[i] < MIN)) st.done = { w: [] }; return; }
      const wheel = st.wheel === 'us' ? US : EU, n = wheel[rnd(wheel.length)];
      st.result = n; st.spin++; st.history.unshift(n); if (st.history.length > 14) st.history.pop();
      st.won = st.bets.map((bs, s) => {
        let back = 0;
        for (const b of bs) if (wins(b.k, n)) back += b.amt * (payOf(b.k) + 1);
        st.chips[s] += back;
        return { back, stake: bs.reduce((x, b) => x + b.amt, 0) };
      });
      st.lastBets = st.bets.map(bs => bs.map(b => ({ ...b }))); st.bets = st.p.map(() => []);
      say(st, `${n} ${{ r: 'red', b: 'black', g: 'green' }[colorOf(n)]}`);
      st.won.forEach((w, s) => { if (w.stake) say(st, `${st.p[s].name}: ${w.back - w.stake >= 0 ? '+' : ''}${fmt(w.back - w.stake)}`); });
      st.phase = 'result';
      if (st.p.every((p, i) => p.bot && st.chips[i] < MIN)) st.done = { w: [] };
      return;
    }
    fail('Unknown move');
  },
  bot(st, seat) {
    if (st.phase === 'result') return { type: 'next' };
    const mine = st.bets[seat], spent = mine.reduce((s, b) => s + b.amt, 0), budget = Math.max(MIN, Math.floor(st.chips[seat] / 20 / 5) * 5);
    if (st.chips[seat] < MIN || spent >= budget || mine.length >= 4) return { type: 'spin' };
    const amt = [...CHIPS].reverse().find(c => c <= Math.min(budget - spent, st.chips[seat])) || MIN;
    if (amt > st.chips[seat]) return { type: 'spin' };
    const r = Math.random();
    const key = r < 0.35 ? ['red', 'black', 'odd', 'even', 'low', 'high'][rnd(6)] : r < 0.6 ? ['d1', 'd2', 'd3', 'c1', 'c2', 'c3'][rnd(6)] : 'n' + rnd(37);
    return { type: 'bet', key, amt };
  },
  render(el, st, ctx) { renderRoulette(el, st, ctx); },
};

// ---------- screen ----------
function wheelEl(st) {
  const order = st.wheel === 'us' ? US : EU, N = order.length, NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-110 -110 220 220'); svg.setAttribute('class', 'rl-wheel');
  let s = '<circle r="108" fill="#3b2412"/><circle r="100" fill="#5a3820"/>';
  const rot = h('g');
  let g = '';
  order.forEach((n, i) => {
    const a0 = (i / N) * 2 * Math.PI - Math.PI / 2 - Math.PI / N, a1 = a0 + 2 * Math.PI / N;
    const p = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
    const col = { r: '#c0262d', b: '#16161c', g: '#13804a' }[colorOf(n)];
    g += `<path d="M${p(92, a0)} A92 92 0 0 1 ${p(92, a1)} L${p(60, a1)} A60 60 0 0 0 ${p(60, a0)}Z" fill="${col}" stroke="#d4af37" stroke-width=".6"/>`;
    const am = (a0 + a1) / 2;
    g += `<text x="${(81 * Math.cos(am)).toFixed(2)}" y="${(81 * Math.sin(am)).toFixed(2)}" transform="rotate(${(am * 180 / Math.PI + 90).toFixed(1)} ${(81 * Math.cos(am)).toFixed(2)} ${(81 * Math.sin(am)).toFixed(2)})" font-size="7.5" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="middle" font-family="Rajdhani, sans-serif">${n}</text>`;
  });
  g += '<circle r="60" fill="#2b1a0d"/><circle r="44" fill="#4a2f18" stroke="#d4af37" stroke-width="1.5"/>';
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g += `<path d="M0 0 L${(40 * Math.cos(a)).toFixed(1)} ${(40 * Math.sin(a)).toFixed(1)}" stroke="#d4af37" stroke-width="3" stroke-linecap="round"/>`; }
  g += '<circle r="9" fill="#d4af37"/>';
  svg.innerHTML = s + `<g class="rl-rot">${g}</g><g class="rl-ballg"><circle class="rl-ball" cx="0" cy="-70" r="4.6" fill="#fafafa" stroke="#999" stroke-width=".6"/></g><path d="M-6 -108 L6 -108 L0 -98Z" fill="#d4af37"/>`;
  return svg;
}
function renderRoulette(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['r' + me] ||= {});
  S.chip ||= 25;
  const mine = st.bets[me] || [];
  const myBet = k => mine.find(b => b.k === k)?.amt || 0;
  const others = k => st.p.map((_, i) => i !== me && st.bets[i].some(b => b.k === k) ? i : -1).filter(i => i >= 0);
  el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.ready[i] && st.phase === 'bet' ? ' active' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (st.phase === 'bet' ? (st.ready[i] ? ' · set' : ' · betting') : '')),
    h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
  // wheel + result
  const wheel = wheelEl(st);
  const fresh = S.spin !== st.spin; S.spin = st.spin;
  const order = st.wheel === 'us' ? US : EU;
  if (st.result != null) {
    const idx = order.findIndex(n => String(n) === String(st.result)), ang = -(idx / order.length) * 360;
    const rotEl = wheel.querySelector('.rl-rot'), ball = wheel.querySelector('.rl-ballg');
    rotEl.style.transform = `rotate(${ang}deg)`;
    if (fresh && st.phase === 'result') {
      rotEl.animate([{ transform: `rotate(${ang - 1080}deg)` }, { transform: `rotate(${ang}deg)` }], { duration: 3800, easing: 'cubic-bezier(.12,.6,.15,1)' });
      ball.animate([{ transform: 'rotate(0deg) translateY(-22px)' }, { transform: 'rotate(1440deg) translateY(-22px)', offset: .55 }, { transform: 'rotate(1800deg) translateY(0)' }], { duration: 3800, easing: 'cubic-bezier(.2,.5,.3,1)' });
      const w = st.won?.[me]; sfx('spin'); setTimeout(() => sfx(w && w.back > w.stake ? 'payout' : 'chip'), 3700);
    }
  }
  const resEl = st.result != null ? h('div', { class: 'rl-res c-' + colorOf(st.result) + (fresh ? ' late' : '') }, String(st.result)) : null;
  const hist = h('div', { class: 'rl-hist' }, h('span', { class: 'muted small' }, 'Last'), st.history.map((n, k) => h('i', { class: 'c-' + colorOf(n) + (k === 0 && fresh && st.phase === 'result' ? ' late' : '') }, String(n))));
  // status and winnings
  let status;
  if (st.phase === 'result') { const w = st.won?.[me]; status = !w?.stake ? 'You sat this one out' : w.back > w.stake ? `You win ${fmt(w.back - w.stake)}!` : w.back === w.stake ? 'You break even' : `You lose ${fmt(w.stake - w.back)}`; }
  else status = st.ready[me] ? 'Waiting for the others to finish betting…' : 'Place your bets';
  const statusEl = h('div', { class: 'status' + (fresh && st.phase === 'result' ? ' late' : '') }, status);
  // the betting table: across on wide screens (like a real layout), down on phones
  const wide = typeof matchMedia === 'function' && matchMedia('(min-width: 900px)').matches;
  const can = st.phase === 'bet' && !st.ready[me] && st.chips[me] >= S.chip;
  const place = k => can ? () => ctx.send({ type: 'bet', key: k, amt: S.chip }) : null;
  const winKey = k => st.phase === 'result' && st.result != null && wins(k, st.result);
  const cell = (k, text, cls, style) => h('div', { class: `rl-c ${cls || ''}` + (winKey(k) ? ' win' : '') + (can ? ' can' : ''), style, onclick: place(k) },
    h('span', null, text),
    myBet(k) ? h('b', { class: 'rl-chip ' + chipCls(myBet(k)), 'data-k': 'rb-' + k }, fmt(myBet(k))) : null,
    others(k).length ? h('i', { class: 'rl-dots' }, others(k).map(i => h('em', { style: { background: COLORS[i] } }))) : null);
  const grid = h('div', { class: 'rl-table' + (wide ? ' across' : '') + (st.wheel === 'us' ? ' us' : '') });
  const EVEN = ['low', 'even', 'red', 'black', 'odd', 'high'];
  const evenText = k => k === 'red' || k === 'black' ? '' : OUT[k][0];
  const evenCls = k => 'out' + (k === 'red' ? ' red' : k === 'black' ? ' blk' : '');
  if (wide) {
    if (st.wheel === 'us') { grid.append(cell('n00', '00', 'num g', { gridColumn: 1, gridRow: '1 / span 1' }), cell('n0', '0', 'num g', { gridColumn: 1, gridRow: '2 / span 2' })); }
    else grid.append(cell('n0', '0', 'num g zero', { gridColumn: 1, gridRow: '1 / span 3' }));
    for (let n = 1; n <= 36; n++) grid.append(cell('n' + n, String(n), 'num ' + colorOf(n), { gridColumn: Math.ceil(n / 3) + 1, gridRow: 3 - ((n - 1) % 3) }));
    ['c3', 'c2', 'c1'].forEach((k, j) => grid.append(cell(k, '2 to 1', 'out', { gridColumn: 14, gridRow: j + 1 })));
    ['d1', 'd2', 'd3'].forEach((k, j) => grid.append(cell(k, OUT[k][0], 'out', { gridColumn: `${j * 4 + 2} / span 4`, gridRow: 4 })));
    EVEN.forEach((k, j) => grid.append(cell(k, evenText(k), evenCls(k), { gridColumn: `${j * 2 + 2} / span 2`, gridRow: 5 })));
  } else {
    if (st.wheel === 'us') { grid.append(cell('n0', '0', 'num g', { gridColumn: '3 / span 1', gridRow: 1 })); grid.append(cell('n00', '00', 'num g', { gridColumn: '4 / span 2', gridRow: 1 })); }
    else grid.append(cell('n0', '0', 'num g', { gridColumn: '3 / span 3', gridRow: 1 }));
    for (let r = 0; r < 12; r++) for (let c = 0; c < 3; c++) { const n = r * 3 + c + 1; grid.append(cell('n' + n, String(n), 'num ' + colorOf(n), { gridColumn: c + 3, gridRow: r + 2 })); }
    EVEN.forEach((k, j) => grid.append(cell(k, evenText(k), evenCls(k) + ' v', { gridColumn: 1, gridRow: `${j * 2 + 2} / span 2` })));
    ['d1', 'd2', 'd3'].forEach((k, j) => grid.append(cell(k, OUT[k][0], 'out v', { gridColumn: 2, gridRow: `${j * 4 + 2} / span 4` })));
    ['c1', 'c2', 'c3'].forEach((k, j) => grid.append(cell(k, '2:1', 'out', { gridColumn: j + 3, gridRow: 14 })));
  }
  // chips and buttons
  const controls = h('div', { class: 'rl-ctl dock' });
  if (st.phase === 'bet' && !st.ready[me]) {
    const total = mine.reduce((s, b) => s + b.amt, 0);
    controls.append(h('div', { class: 'row center rl-chips' }, CHIPS.map(c => h('button', { class: 'pchip c' + c + (S.chip === c ? ' on' : ''), onclick: () => { S.chip = c; ctx.rerender(); } }, fmt(c)))));
    controls.append(h('div', { class: 'row center rl-undo' },
      btn('Undo', () => ctx.send({ type: 'undo' }), 'small', !mine.length), btn('Clear', () => ctx.send({ type: 'clear' }), 'small', !mine.length),
      st.lastBets[me]?.length ? btn('Repeat', () => ctx.send({ type: 'repeat' }), 'small') : null),
      h('div', { class: 'row center' }, btn(total ? `Spin · ${fmt(total)} on the table` : 'Spin (sit out)', () => ctx.send({ type: 'spin' }), 'primary big')));
    if (st.chips[me] < MIN && !mine.length) controls.append(h('div', { class: 'row center' }, btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn')));
  }
  if (st.phase === 'result') controls.append(h('div', { class: 'row center' }, btn('Next spin', () => ctx.send({ type: 'next' }), 'primary big'), st.chips[me] < MIN ? btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn') : null));
  el.append(h('div', { class: 'rl-layout' + (wide ? ' wide' : '') },
    h('div', { class: 'rl-left' }, h('div', { class: 'rl-wheelwrap' }, wheel, resEl), hist),
    h('div', { class: 'rl-right' }, statusEl, grid, controls.childNodes.length ? controls : null)));
  el.append(logEl(st.log));
}
