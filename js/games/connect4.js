import { h, scoreStrip } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';

const W = 7, H = 6;
function drop(b, c) { for (let r = H - 1; r >= 0; r--) if (b[r * W + c] == null) return r; return -1; }
function lineAt(b, r, c) {
  const p = b[r * W + c];
  for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
    const cells = [[r, c]];
    for (const s of [1, -1]) for (let k = 1; k < 4; k++) {
      const rr = r + dr * k * s, cc = c + dc * k * s;
      if (rr < 0 || rr >= H || cc < 0 || cc >= W || b[rr * W + cc] !== p) break;
      cells.push([rr, cc]);
    }
    if (cells.length >= 4) return cells.map(([a, d]) => a * W + d);
  }
  return null;
}
function evalBoard(b, me) {
  let s = 0;
  for (let r = 0; r < H; r++) if (b[r * W + 3] === me) s += 3; else if (b[r * W + 3] != null) s -= 3;
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of dirs) {
    let m = 0, o = 0, ok = true;
    for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= H || cc < 0 || cc >= W) { ok = false; break; } const v = b[rr * W + cc]; if (v === me) m++; else if (v != null) o++; }
    if (!ok || (m && o)) continue;
    s += [0, 1, 5, 40, 1000][m] - [0, 1, 6, 50, 1000][o];
  }
  return s;
}
function search(b, depth, turn, me, a, bb, stop) {
  if (stop && performance.now() > stop) throw STOP;
  const moves = [3, 2, 4, 1, 5, 0, 6].filter(c => drop(b, c) >= 0);
  if (!moves.length) return 0;
  if (depth === 0) return evalBoard(b, me);
  let best = turn === me ? -1e9 : 1e9;
  for (const c of moves) {
    const r = drop(b, c); b[r * W + c] = turn;
    const v = lineAt(b, r, c) ? (turn === me ? 1e6 + depth : -1e6 - depth) : search(b, depth - 1, 1 - turn, me, a, bb, stop);
    b[r * W + c] = null;
    if (turn === me) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); bb = Math.min(bb, v); }
    if (a >= bb) break;
  }
  return best;
}

const STOP = new Error('time');
export default {
  meta: { levels: true, id: 'connect4', name: 'Connect Four', min: 2, max: 2, blurb: 'Drop discs, line up four.',
    rules: 'Tap a column to drop your disc. First to line up four in a row (across, down or diagonal) wins the round.',
    options: [] },
  setup(p, o = {}) { return { p, level: o.level || 'normal', b: Array(W * H).fill(null), turn: 0, first: 0, wins: [0, 0], done: null, last: null, log: [] }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (a.type === 'next') { if (!st.done) fail('Round still going'); st.first = 1 - st.first; st.turn = st.first; st.b = Array(W * H).fill(null); st.done = null; st.last = null; return; }
    if (st.done) fail('Round over');
    if (seat !== st.turn) fail('Not your turn');
    const r = drop(st.b, a.c); if (r < 0) fail('Column full');
    st.b[r * W + a.c] = seat; st.last = r * W + a.c;
    const line = lineAt(st.b, r, a.c);
    if (line) { st.wins[seat]++; st.done = { w: seat, line }; say(st, `${st.p[seat].name} connects four!`); }
    else if (st.b.every(x => x != null)) st.done = { w: null };
    else st.turn = 1 - seat;
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    // levels (per bot, from the lobby): how many moves ahead it reads; Godlike keeps reading deeper for a second
    const lv = st.p[seat].level || { easy: 1, normal: 2, hard: 3 }[st.level] || 2;
    const L = { 1: [1, 400], 2: [3, 25], 3: [5, 3], 4: [7, 1], 5: [0, 0] }[lv];
    const cols = [3, 2, 4, 1, 5, 0, 6].filter(c => drop(st.b, c) >= 0);
    const scoreAll = (depth, stop) => cols.map(c => {
      const b = st.b.slice(), r = drop(b, c); b[r * W + c] = seat;
      return lineAt(b, r, c) ? 1e7 : search(b, depth, 1 - seat, seat, -1e9, 1e9, stop);
    });
    let scores;
    if (lv === 5) { const stop = performance.now() + 1000; scores = scoreAll(6); for (let d = 8; d <= 42; d++) { try { scores = scoreAll(d, stop); } catch (e) { if (e !== STOP) throw e; break; } } }
    else scores = scoreAll(L[0]);
    let best = -1e9, pick = cols[0];
    cols.forEach((c, k) => { const v = scores[k] + Math.random() * L[1]; if (v > best) { best = v; pick = c; } });
    return { c: pick };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, i) => h('span', null, h('b', { class: 'disc-mini d' + i }), ' ' + v)));
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins!` : 'Board full: draw') : mine ? 'Your move' : `${st.p[st.turn].name}'s move`));
    const g = h('div', { class: 'c4' });   // the discs sit behind the frame, which is drawn over each hole
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const i = r * W + c, v = st.b[i];
      g.append(h('div', { class: 'slot' + (mine && drop(st.b, c) >= 0 ? ' clickable' : ''), onclick: mine ? () => ctx.send({ c }) : null },
        v != null ? h('div', { class: 'disc d' + v + (st.done?.line?.includes(i) ? ' win' : '') + (st.last === i ? ' drop' : '') }) : null));
    }
    el.append(g);
    if (st.done) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'Next round')));
  }
};
