import { boardSkin, sqStyle, skinPicker } from '../boards.js';
import { h, scoreStrip } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { trackPieces } from '../anim.js';

// Mega Checkers: checkers for 2-4 on a 14x14 cross. Each player owns one arm (8 wide, 3 deep, 12 pieces)
// and plays toward the arm across from them. Everyone is everyone's enemy; last one with a move wins.
const N = 14;
const ok = (r, c) => r >= 0 && r < N && c >= 0 && c < N && !((r < 3 || r > 10) && (c < 3 || c > 10));
// arms, clockwise from the bottom: forward direction, home cells, and the row/column that crowns a man
const ARMS = [
  { f: [-1, 0], home: (r, c) => r > 10, crown: (r) => r === 0 },
  { f: [0, 1], home: (r, c) => c < 3, crown: (r, c) => c === N - 1 },
  { f: [1, 0], home: (r, c) => r < 3, crown: (r) => r === N - 1 },
  { f: [0, -1], home: (r, c) => c > 10, crown: (r, c) => c === 0 }];
const SEATS = { 2: [0, 2], 3: [0, 1, 3], 4: [0, 1, 2, 3] };
const NAMES = ['Red', 'White', 'Blue', 'Gold'];
const ALL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const stepsFor = (st, pc) => { if (pc.k) return ALL; const [fr, fc] = ARMS[st.arm[pc.o]].f; return fr ? [[fr, 1], [fr, -1]] : [[1, fc], [-1, fc]]; };

function fresh(n) {
  const b = Array(N * N).fill(null), arm = SEATS[n];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (ok(r, c) && (r + c) % 2 === 1)
    arm.forEach((a, o) => { if (ARMS[a].home(r, c)) b[r * N + c] = { o, k: false }; });
  return b;
}
function captures(st, i) {
  const b = st.b, pc = b[i], r = (i / N) | 0, c = i % N, out = [];
  for (const [dr, dc] of stepsFor(st, pc)) {
    const mr = r + dr, mc = c + dc, tr = r + 2 * dr, tc = c + 2 * dc;
    if (ok(tr, tc) && b[mr * N + mc] && b[mr * N + mc].o !== pc.o && !b[tr * N + tc]) out.push({ from: i, to: tr * N + tc, cap: mr * N + mc });
  }
  return out;
}
function movesOf(st, me) {
  if (st.chain != null) return captures(st, st.chain);
  const caps = [], moves = [];
  for (let i = 0; i < N * N; i++) if (st.b[i]?.o === me) {
    caps.push(...captures(st, i));
    const r = (i / N) | 0, c = i % N;
    for (const [dr, dc] of stepsFor(st, st.b[i])) if (ok(r + dr, c + dc) && !st.b[(r + dr) * N + c + dc]) moves.push({ from: i, to: (r + dr) * N + c + dc });
  }
  return st.force ? (caps.length ? caps : moves) : [...caps, ...moves];
}
export const legal = st => movesOf(st, st.turn);
const worth = pc => pc.k ? 1.5 : 1;
const material = (st, o) => st.b.reduce((s, x) => s + (x?.o === o ? worth(x) : 0), 0);
const alive = st => st.out.map((x, i) => !x ? i : -1).filter(i => i >= 0);

function apply(st, m) {
  const pc = st.b[m.from];
  st.b[m.to] = pc; st.b[m.from] = null;
  let crowned = false;
  if (m.cap != null) { st.b[m.cap] = null; st.quiet = 0; } else st.quiet++;
  if (!pc.k && ARMS[st.arm[pc.o]].crown((m.to / N) | 0, m.to % N)) { pc.k = true; crowned = true; }
  st.last = [m.from, m.to];
  if (m.cap != null && !crowned && captures(st, m.to).length) { st.chain = m.to; return; }
  st.chain = null;
  advance(st);
}
// next player clockwise who can still move; anyone with no pieces or no moves is out (their pieces stay as obstacles)
function advance(st) {
  const n = st.out.length;
  for (let k = 1; k <= n; k++) {
    const s = (st.turn + k) % n;
    if (st.out[s]) continue;
    if (!movesOf(st, s).length) { st.out[s] = true; st.knocked.push(s); continue; }
    st.turn = s; break;
  }
  for (let s = 0; s < n; s++) if (!st.out[s] && !st.b.some(x => x?.o === s)) { st.out[s] = true; st.knocked.push(s); }
  const left = alive(st);
  if (left.length <= 1) st.done = { w: left.length ? left[0] : null };
  else if (st.out[st.turn]) advance(st);
  else if (st.quiet >= 40 * left.length) {   // nobody has captured in 40 rounds: most material wins
    const m = left.map(s => material(st, s)), top = Math.max(...m), w = left.filter((s, k) => m[k] === top);
    st.done = { w: w.length === 1 ? w[0] : null, count: true };
  }
}

// --- bots: paranoid search (every rival plays against me), deeper and more careful per level
function evalFor(st, me) {
  let mine = 0, rivals = 0, nr = 0;
  const left = alive(st);
  for (let i = 0; i < N * N; i++) {
    const pc = st.b[i]; if (!pc || st.out[pc.o]) continue;
    const r = (i / N) | 0, c = i % N, [fr, fc] = ARMS[st.arm[pc.o]].f;
    const adv = fr ? (fr < 0 ? N - 1 - r : r) : (fc > 0 ? c : N - 1 - c);   // how far the man has come
    let v = pc.k ? 26 - (Math.abs(6.5 - r) + Math.abs(6.5 - c)) * 0.3 : 10 + adv * 0.35;
    if (pc.o === me) mine += v; else rivals += v;
  }
  for (const s of left) if (s !== me) nr++;
  let chase = 0;   // ahead on the board: send my kings after the nearest rival piece instead of shuffling
  if (mine > rivals / Math.max(1, nr)) for (let i = 0; i < N * N; i++) if (st.b[i]?.o === me && st.b[i].k) {
    let d = 99; for (let j = 0; j < N * N; j++) if (st.b[j] && st.b[j].o !== me && !st.out[st.b[j].o]) d = Math.min(d, Math.max(Math.abs(((i / N) | 0) - ((j / N) | 0)), Math.abs(i % N - j % N)));
    chase += d * 0.4;
  }
  return mine - rivals / Math.max(1, nr) - nr * 4 - chase;
}
const STOP = new Error('time');
const copy = st => ({ b: st.b.map(x => x && { ...x }), turn: st.turn, chain: st.chain, quiet: st.quiet, out: [...st.out], arm: st.arm, force: st.force, knocked: [], done: null, last: null });
function search(st, depth, me, a, bb, stop) {
  if (st.done) return st.done.w === me ? 1e4 + depth : st.done.w == null ? 0 : -1e4 - depth;
  if (st.out[me]) return -1e4;
  if (stop && performance.now() > stop) throw STOP;
  if (depth <= 0 && st.chain == null) return evalFor(st, me);
  const max = st.turn === me;
  let best = max ? -1e9 : 1e9;
  const ms = legal(st);
  if (st.chain == null) ms.sort((x, y) => (y.cap != null) - (x.cap != null));
  for (const m of ms) {
    const n = copy(st); apply(n, m);
    const v = search(n, st.chain != null ? depth : depth - 1, me, a, bb, stop);
    if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); bb = Math.min(bb, v); }
    if (a >= bb) break;
  }
  return best;
}
// depth counts single moves (any player); Expert reads 4 ahead (a full round with 4 players), Godlike keeps going until its time is up
const LV = { 1: { depth: 0, noise: 1e3 }, 2: { depth: 1, noise: 6 }, 3: { depth: 2, noise: 1 }, 4: { depth: 4, noise: 0.2 }, 5: { ms: 1200, noise: 0 } };

export default {
  meta: { levels: true, id: 'megacheckers', name: 'Mega Checkers', min: 2, max: 4, blurb: 'Checkers free-for-all for up to 4 on a giant cross board.',
    rules: 'Checkers on a big cross-shaped board. Each player starts with 12 pieces in their own arm and plays toward the arm across from them. Pieces move diagonally forward one square and capture by jumping an enemy piece, chaining jumps if they can. Every other player is an enemy. Reach the far edge of the board in front of you to become a king, which moves and jumps both ways.<br><br>A player with no pieces or no moves is out, and their stuck pieces stay on the board as obstacles you can still jump. The last player who can move wins. If nobody captures for 40 full rounds, whoever has the most pieces (kings count 1½) wins.<br><br>By default jumping is your choice; set <b>Jumps: Must jump</b> in the lobby for the official rule.',
    options: [{ key: 'force', label: 'Jumps', def: false, choices: [['Optional', false], ['Must jump', true]] }] },
  setup(p, o = {}) {
    const n = p.length;
    return { p, arm: SEATS[n], force: !!o.force, b: fresh(n), turn: 0, first: 0, chain: null, quiet: 0, out: Array(n).fill(false), knocked: [], wins: Array(n).fill(0), done: null, last: null, log: [] };
  },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    const n = st.p.length;
    if (a.type === 'next') {
      if (!st.done) fail('Game still going');
      st.first = (st.first + 1) % n;
      Object.assign(st, { b: fresh(n), turn: st.first, chain: null, quiet: 0, out: Array(n).fill(false), knocked: [], done: null, last: null });
      return;
    }
    if (a.type === 'resign') {
      if (st.done || st.out[seat]) fail('Not in the game');
      st.out[seat] = true; say(st, `${st.p[seat].name} resigns.`);
      if (st.turn === seat) { st.chain = null; advance(st); } else { const left = alive(st); if (left.length <= 1) st.done = { w: left[0] ?? null }; }
    } else {
      if (st.done) fail('Game over');
      if (seat !== st.turn) fail('Not your turn');
      const m = legal(st).find(m => m.from === a.from && m.to === a.to);
      if (!m) fail(st.force && legal(st).some(x => x.cap != null) ? 'You must capture' : 'Illegal move');
      st.knocked = [];
      apply(st, m);
      for (const s of st.knocked) say(st, `${st.p[s].name} is out.`);
    }
    if (st.done) {
      if (st.done.w != null) { st.wins[st.done.w]++; say(st, st.done.count ? `No captures for 40 rounds: ${st.p[st.done.w].name} wins on pieces.` : `${st.p[st.done.w].name} wins!`); }
      else say(st, st.done.count ? 'No captures for 40 rounds and a tie on pieces: draw.' : 'Draw.');
    }
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    const ms = legal(st);
    if (ms.length === 1) return { from: ms[0].from, to: ms[0].to };
    const L = LV[st.p[seat].level || 2];
    const scoreAll = (depth, stop) => ms.map(m => { const n = copy(st); apply(n, m); return search(n, n.chain != null ? depth : depth - 1, seat, -1e9, 1e9, stop); });
    let scores;
    if (L.ms) {   // Godlike: read deeper and deeper until the time is up, keep the deepest finished answer
      const stop = performance.now() + L.ms, n = alive(st).length;
      scores = scoreAll(n);
      for (let d = n + 1; d <= 16; d++) { try { scores = scoreAll(d, stop); } catch (e) { if (e !== STOP) throw e; break; } }
    } else scores = scoreAll(L.depth);
    let best = -1e9, pick = ms[0];
    ms.forEach((m, k) => { const v = scores[k] + Math.random() * L.noise; if (v > best) { best = v; pick = m; } });
    return { from: pick.from, to: pick.to };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    if (ctx.local && !st.p[st.turn]?.bot) ctx.store.view = st.turn;   // pass-and-play: face whoever is playing, not the bots
    const me = ctx.local ? (ctx.store.view ?? st.p.findIndex(x => !x.bot)) : ctx.seat;
    // turn the board so the viewer's arm is at the bottom (a quarter turn per arm)
    const q = me >= 0 && me < st.p.length ? st.arm[me] : 0;
    const view = k => { let r = (k / N) | 0, c = k % N; for (let t = 0; t < q; t++) [r, c] = [c, N - 1 - r]; return r * N + c; };
    const ms = mine ? legal(st) : [];
    const sel = ctx.store.sel != null && ms.some(m => m.from === ctx.store.sel) ? ctx.store.sel : (st.chain ?? null);
    const count = o => st.b.filter(x => x?.o === o).length;
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, i) => `${NAMES[i]} ${st.out[i] ? 'out' : count(i)}${v ? ` · ${v} won` : ''}`));
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins!` : 'Draw')
      : mine ? (st.chain != null ? 'Keep jumping!' : st.force && ms.some(m => m.cap != null) ? 'You must capture' : `Your move (${NAMES[st.turn]})`) : `${st.p[st.turn].name}'s move (${NAMES[st.turn]})`));
    const ids = trackPieces(ctx.store, st.b.map(p => p ? p.o + (p.k ? 'K' : '') : null), undefined, N);
    const g = h('div', { class: 'board8 mega skin-' + boardSkin() });
    for (let k = 0; k < N * N; k++) {
      const i = view(k), r = (i / N) | 0, c = i % N;
      if (!ok(r, c)) { g.append(h('div', { class: 'sq void' })); continue; }
      const dark = (r + c) % 2 === 1, pc = st.b[i];
      const target = sel != null && ms.find(m => m.from === sel && m.to === i);
      const canPick = ms.some(m => m.from === i);
      g.append(h('div', {
        class: 'sq ' + (dark ? 'dk' : 'lt') + (st.last?.includes(i) ? ' last' : '') + (sel === i ? ' sel' : '') + (target ? ' tgt' : '') + (canPick ? ' clickable' : ''),
        style: sqStyle(i), onclick: target ? () => { ctx.store.sel = null; ctx.send({ from: sel, to: i }); } : canPick ? () => { ctx.store.sel = i; ctx.rerender(); } : null
      }, pc ? h('div', { class: 'ck m' + pc.o + (pc.k ? ' king' : '') + (st.out[pc.o] ? ' gone' : ''), 'data-k': 'ck' + ids[i], 'data-to': '' }, pc.k ? '♛' : '') : null));
    }
    el.append(g);
    const row = h('div', { class: 'row center' });
    if (st.done) row.append(h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'New game'));
    else if (ctx.seat >= 0 && ctx.seat < st.p.length && !st.out[ctx.seat] && !ctx.local) row.append(h('button', { class: 'btn ghost', onclick: () => ctx.confirm('Resign this game?', () => ctx.send({ type: 'resign' })) }, 'Resign'));
    el.append(row);
    el.append(skinPicker(ctx, ctx.store));
  }
};
