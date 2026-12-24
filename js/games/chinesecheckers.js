// Chinese Checkers: race your ten marbles across the star into the opposite point. Step to a neighbouring hole,
// or jump over any single marble into the empty hole beyond, as many jumps in a row as you like.
import { h, scoreStrip, COLORS } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { asset } from '../assets.js';
import { level } from '../botkit.js';

// ---------- the board: 121 holes in cube coordinates (q, r, s with q + r + s = 0) ----------
// The star is the union of two big triangles: every coordinate ≤ 4, or every coordinate ≥ −4.
const CELLS = [], AT = new Map();
for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) {
  const s = -q - r;
  if (Math.abs(s) > 8) continue;
  if ((q <= 4 && r <= 4 && s <= 4) || (q >= -4 && r >= -4 && s >= -4)) { AT.set(q + ',' + r, CELLS.length); CELLS.push({ q, r, s }); }
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const cellAt = (q, r) => AT.get(q + ',' + r);
const NB = CELLS.map(c => DIRS.map(([dq, dr]) => cellAt(c.q + dq, c.r + dr)));
const JUMP = CELLS.map(c => DIRS.map(([dq, dr]) => [cellAt(c.q + dq, c.r + dr), cellAt(c.q + 2 * dq, c.r + 2 * dr)]));
// the six points, clockwise from the top
const CORNER = c => c.r < -4 ? 0 : c.q > 4 ? 1 : c.s < -4 ? 2 : c.r > 4 ? 3 : c.q < -4 ? 4 : c.s > 4 ? 5 : -1;
const POINTS = [0, 1, 2, 3, 4, 5].map(k => CELLS.map((c, i) => CORNER(c) === k ? i : -1).filter(i => i >= 0));
const TIP = [cellAt(4, -8), cellAt(8, -4), cellAt(4, 4), cellAt(-4, 8), cellAt(-8, 4), cellAt(-4, -4)];
const dist = (a, b) => { const A = CELLS[a], B = CELLS[b]; return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.s - B.s)); };
const SEATS = { 2: [0, 3], 3: [0, 2, 4], 4: [1, 2, 4, 5], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
const homeOf = (st, s) => st.home[s], goalOf = (st, s) => (st.home[s] + 3) % 6;

// every hole a marble can reach this turn, with the path that gets there (steps, or a chain of jumps)
export function reach(b, from) {
  const out = new Map();
  for (const n of NB[from]) if (n != null && b[n] == null) out.set(n, [from, n]);
  const seen = new Set([from]), queue = [[from, [from]]];
  while (queue.length) {
    const [x, path] = queue.shift();
    for (const [mid, land] of JUMP[x]) if (mid != null && land != null && b[mid] != null && b[land] == null && !seen.has(land)) {
      seen.add(land); const p = [...path, land]; if (!out.has(land) || out.get(land).length > p.length) out.set(land, p); queue.push([land, p]);
    }
  }
  out.delete(from);
  return out;
}
const inGoal = (st, s, i) => POINTS[goalOf(st, s)].includes(i);
const done = (st, s) => st.b.every((o, i) => o !== s || inGoal(st, s, i));

// ---------- bots ----------
// a position's worth for one player: how far its marbles still have to go (to the far tip of the goal point),
// with stragglers counting extra so nobody gets left behind
function worth(b, st, s) {
  const tip = TIP[goalOf(st, s)]; let tot = 0, worst = 0;
  for (let i = 0; i < b.length; i++) if (b[i] === s) { const d = dist(i, tip); tot += d; if (d > worst) worst = d; }
  return -tot - worst * 0.6;
}
function movesOf(b, s) { const out = []; for (let i = 0; i < b.length; i++) if (b[i] === s) for (const [to, path] of reach(b, i)) out.push({ from: i, to, path }); return out; }
const apply = (b, m) => { const n = b.slice(); n[m.to] = n[m.from]; n[m.from] = null; return n; };
// look a few of my own moves ahead (others stand still), keeping the best few lines at each step
function plan(b, st, s, depth, width) {
  let best = -Infinity;
  const ms = movesOf(b, s).map(m => ({ m, nb: apply(b, m) })).map(x => ({ ...x, v: worth(x.nb, st, s) })).sort((a, c) => c.v - a.v).slice(0, width);
  for (const x of ms) { const v = depth > 1 ? Math.max(x.v, plan(x.nb, st, s, depth - 1, width)) : x.v; if (v > best) best = v; }
  return best;
}
function botMove(st, s) {
  const lv = level(st, s), all = movesOf(st.b, s);
  const back = m => st.last && st.last.seat === s && m.from === st.last.to && m.to === st.last.from;   // don't undo your last move
  const ms = all.filter(m => !back(m) && !(inGoal(st, s, m.from) && !inGoal(st, s, m.to)));
  const pool = ms.length ? ms : all;
  const base = worth(st.b, st, s);
  const L = { 1: { d: 1, w: 1, noise: 6 }, 2: { d: 1, w: 1, noise: 1.5 }, 3: { d: 1, w: 1, noise: 0.2 }, 4: { d: 2, w: 10, noise: 0.05 }, 5: { d: 2, w: 12, noise: 0 } }[lv];
  if (lv === 5) return godMove(st, s, pool, base);
  let best = -Infinity, pick = pool[0];
  for (const m of pool) {
    const nb = apply(st.b, m);
    let v = worth(nb, st, s) - base;
    if (L.d > 1) v = Math.max(v, (plan(nb, st, s, L.d - 1, L.w) - base) * 0.92);   // the move plus what it sets up
    if (inGoal(st, s, m.to) && !inGoal(st, s, m.from)) v += 0.4;
    v += Math.random() * L.noise;
    if (v > best) { best = v; pick = m; }
  }
  return { from: pick.from, to: pick.to };
}

// Godlike: for its best few moves, let every other player answer with their best move, then plan its own follow-up;
// keep the move that leaves it furthest ahead of the best opponent
function godMove(st, s, pool, base) {
  const n = st.p.length, top = pool.map(m => ({ m, nb: apply(st.b, m) })).map(x => ({ ...x, v: worth(x.nb, st, s) })).sort((a, c) => c.v - a.v).slice(0, 14);
  let best = -Infinity, pick = top[0].m;
  for (const x of top) {
    let b = x.nb;
    for (let k = 1; k < n; k++) { const o = (s + k) % n, om = movesOf(b, o); let bv = -Infinity, bb = b; for (const m of om) { const nb = apply(b, m), v = worth(nb, st, o); if (v > bv) { bv = v; bb = nb; } } b = bb; }
    const mine = Math.max(worth(b, st, s), plan(b, st, s, 2, 10));
    const rival = Math.max(...st.p.map((_, o) => o === s ? -Infinity : worth(b, st, o)));
    const v = mine - rival * 0.3 + (inGoal(st, s, x.m.to) && !inGoal(st, s, x.m.from) ? 0.4 : 0);
    if (v > best) { best = v; pick = x.m; }
  }
  return { from: pick.from, to: pick.to };
}
export default {
  meta: { levels: true, id: 'chinesecheckers', name: 'Chinese Checkers', min: 2, max: 6, botDelay: 700,
    blurb: 'Race your ten marbles across the star. Chain jumps for big moves.',
    rules: 'Each player starts with 10 marbles in one point of the star. The goal is to move all of them into the <b>opposite point</b>.<br><br>On your turn move one marble: either one step to an empty neighbouring hole, or <b>jump</b> over a single marble (anyone\'s) into the empty hole straight beyond it. You can keep jumping in the same turn as long as there is another jump to make. Tap a marble to see every hole it can reach.<br><br>Marbles aren\'t captured; they just get in the way, or give you something to jump over. The first player with all ten marbles home wins.' },
  setup(p) {
    const home = SEATS[p.length].slice();
    const b = CELLS.map(() => null);
    const id = CELLS.map(() => null); let n = 0;
    home.forEach((pt, s) => POINTS[pt].forEach(i => { b[i] = s; id[i] = n++; }));
    return { p, home, b, id, turn: 0, last: null, moves: 0, wins: p.map(() => 0), done: null, log: [] };
  },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (a.type === 'next') {
      if (!st.done) fail('Game still going');
      st.b = CELLS.map(() => null); st.id = CELLS.map(() => null); let n = 0; st.home.forEach((pt, s) => POINTS[pt].forEach(i => { st.b[i] = s; st.id[i] = n++; }));
      Object.assign(st, { turn: (st.first = ((st.first || 0) + 1) % st.p.length), last: null, moves: 0, done: null }); return;
    }
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const from = a.from | 0, to = a.to | 0;
    if (st.b[from] !== seat) fail('That isn\'t your marble');
    const path = reach(st.b, from).get(to);
    if (!path) fail('You can\'t get there from that marble');
    st.b[to] = seat; st.b[from] = null; st.id[to] = st.id[from]; st.id[from] = null; st.last = { seat, from, to, path }; st.moves++;
    if (done(st, seat)) { st.done = { w: [seat] }; st.wins[seat]++; say(st, `${st.p[seat].name} gets every marble home and wins!`); return; }
    if (st.moves >= 220 * st.p.length) {   // very long games end on who has most marbles home
      const home = st.p.map((_, s) => st.b.filter((o, i) => o === s && inGoal(st, s, i)).length), top = Math.max(...home);
      st.done = { w: home.map((v, s) => v === top ? s : -1).filter(s => s >= 0) }; st.done.w.forEach(s => st.wins[s]++);
      say(st, 'Move limit reached: most marbles home wins.'); return;
    }
    st.turn = (seat + 1) % st.p.length;
  },
  bot(st, seat) { return st.done ? { type: 'next' } : botMove(st, seat); },
  render(el, st, ctx) {
    const me = ctx.seat, S = ctx.store, mine = !st.done && st.turn === me;
    const homeCount = s => st.b.filter((o, i) => o === s && inGoal(st, s, i)).length;
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, s) => `${homeCount(s)}/10 home${v ? ` · ${v} won` : ''}`));
    el.append(h('div', { class: 'status' }, st.done ? `${st.done.w.map(s => s === me ? 'You' : st.p[s].name).join(' & ')} win${st.done.w.length === 1 && st.done.w[0] !== me ? 's' : ''}!` : mine ? (S.sel != null ? 'Tap a lit hole to move there' : 'Your move: tap a marble') : `${st.p[st.turn].name}'s move`));
    if (S.sel != null && st.b[S.sel] !== me) S.sel = null;
    const targets = mine && S.sel != null ? reach(st.b, S.sel) : new Map();
    // geometry: x = q + r/2, y = r·√3/2, turned so the viewer's home point is at the bottom
    const myPt = me >= 0 && me < st.p.length ? st.home[me] : 3, rot = (3 - myPt) * Math.PI / 3;
    const U = 26, pos = i => { const c = CELLS[i], x = c.q + c.r / 2, y = c.r * 0.8660254; return [(x * Math.cos(rot) - y * Math.sin(rot)) * U, (x * Math.sin(rot) + y * Math.cos(rot)) * U]; };
    const R = 8.6 * U, VB = `${-R} ${-R} ${2 * R} ${2 * R}`, NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', VB); svg.setAttribute('class', 'cc-svg');
    const CONC = [[4, -4], [4, 0], [0, 4], [-4, 4], [-4, 0], [0, -4]].map(([q, r]) => cellAt(q, r));
    let star = ''; for (let k = 0; k < 6; k++) { const [x, y] = pos(TIP[k]), [cx, cy] = pos(CONC[k]); star += `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}`; }
    let tri = '';
    // each player's home point in their colour, and their goal point faintly
    st.home.forEach((pt, s) => { for (const k of [pt, (pt + 3) % 6]) {
      const row = POINTS[k].filter(i => dist(i, TIP[k]) === 3), far = (x, list) => list.reduce((m, i) => dist(i, x) > dist(m, x) ? i : m, list[0]);
      const e1 = far(row[0], row), e2 = far(e1, row);   // the two ends of the point's base row
      const P = [TIP[k], e1, e2].map(i => pos(i).map(v => v.toFixed(1)).join(',')).join(' ');
      tri += `<polygon points="${P}" fill="${COLORS[s]}" stroke="${COLORS[s]}" stroke-width="${U * 1.05}" stroke-linejoin="round" opacity="${k === pt ? 0.32 : 0.16}"/>`;
    } });
    const path = st.last ? st.last.path.map(i => pos(i).map(v => v.toFixed(1)).join(',')).join(' ') : '';
    svg.innerHTML = `<defs><pattern id="cc-maple" patternUnits="userSpaceOnUse" width="${2 * R}" height="${2 * R}" x="${-R}" y="${-R}"><image href="${asset('assets/boards/maple.jpg')}" width="${2 * R}" height="${2 * R}" preserveAspectRatio="xMidYMid slice"/></pattern>
      <radialGradient id="cc-hole" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#2a1708"/><stop offset="1" stop-color="#5b3a1e"/></radialGradient></defs>
      <path d="${star}Z" fill="#3a2412" stroke="#3a2412" stroke-width="${U * 1.6}" stroke-linejoin="round"/>
      <path d="${star}Z" fill="url(#cc-maple)" stroke="url(#cc-maple)" stroke-width="${U * 1.3}" stroke-linejoin="round"/>${tri}
      ${path ? `<polyline points="${path}" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round" opacity=".9"/>` : ''}
      ${CELLS.map((_, i) => { const [x, y] = pos(i); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${U * 0.3}" fill="url(#cc-hole)"/>`; }).join('')}`;
    const wrap = h('div', { class: 'cc-board' }, svg);
    const pct = ([x, y]) => ({ left: ((x + R) / (2 * R) * 100).toFixed(3) + '%', top: ((y + R) / (2 * R) * 100).toFixed(3) + '%' });
    st.b.forEach((o, i) => {
      if (o == null) return;
      const can = mine && o === me;
      wrap.append(h('div', { class: 'cc-m' + (S.sel === i ? ' sel' : '') + (can ? ' can' : '') + (st.last?.to === i ? ' last' : ''), style: { ...pct(pos(i)), backgroundColor: COLORS[o] }, 'data-k': 'cc-' + st.id[i], 'data-to': '',
        onclick: can ? () => { S.sel = S.sel === i ? null : i; ctx.rerender(); } : null }));
    });
    for (const [t] of targets) wrap.append(h('div', { class: 'cc-t', style: pct(pos(t)), onclick: () => { const from = S.sel; S.sel = null; ctx.send({ from, to: t }); } }));
    el.append(wrap);
    if (st.done) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'Play again')));
  },
};
