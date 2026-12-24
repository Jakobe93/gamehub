import { h, scoreStrip } from '../ui.js';
import { fail, say, rnd, humanSeats } from '../engine.js';

const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const winner = b => { for (const [a, c, d] of LINES) if (b[a] != null && b[a] === b[c] && b[a] === b[d]) return [b[a], [a, c, d]]; return null; };

function minimax(b, me, turn) {
  const w = winner(b);
  if (w) return w[0] === me ? 10 : -10;
  if (b.every(x => x != null)) return 0;
  const scores = [];
  for (let i = 0; i < 9; i++) if (b[i] == null) { b[i] = turn; scores.push(minimax(b, me, 1 - turn) * 0.9); b[i] = null; }
  return turn === me ? Math.max(...scores) : Math.min(...scores);
}

// ---------- Ultimate ----------
const freshU = () => ({ g: Array.from({ length: 9 }, () => Array(9).fill(null)), big: Array(9).fill(null), force: null, lastU: null });
const full = b => b.every(x => x != null);
const open = (st, k) => st.big[k] == null && !full(st.g[k]);
function legalU(st) { const boards = st.force != null && open(st, st.force) ? [st.force] : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(k => open(st, k)); return boards.flatMap(k => st.g[k].map((x, i) => x == null ? [k, i] : null).filter(Boolean)); }
function playU(st, seat, k, i) {
  if (!legalU(st).some(([a, b]) => a === k && b === i)) fail(st.force != null && open(st, st.force) ? 'Play in the highlighted board' : 'Can\'t play there');
  st.g[k][i] = seat; st.lastU = [k, i];
  const w = winner(st.g[k]); if (w) st.big[k] = seat; else if (full(st.g[k])) st.big[k] = -1;
  const W = winner(st.big.map(x => x === -1 ? null : x));
  if (W) { st.wins[seat]++; st.done = { w: seat, line: W[1] }; say(st, `${st.p[seat].name} wins the big board!`); return; }
  if (st.big.every(x => x != null)) { st.draws++; st.done = { w: null }; say(st, 'Draw.'); return; }
  st.force = i; st.turn = 1 - seat;
}
function botU(st, seat, noise = 2) {
  const moves = legalU(st);
  const lineGain = (b, who) => LINES.filter(l => l.filter(x => b[x] === who).length === 2 && l.some(x => b[x] == null)).length;
  let best = -1e9, pick = moves[0];
  for (const [k, i] of moves) {
    let v = Math.random() * noise;
    const g = st.g[k].slice(); g[i] = seat;
    if (winner(g)) { v += 40; const big = st.big.slice(); big[k] = seat; if (winner(big.map(x => x === -1 ? null : x))) v += 1000; v += [4, 0, 4, 0, 8, 0, 4, 0, 4][k]; }
    const o = st.g[k].slice(); o[i] = 1 - seat; if (winner(o)) v += 30; // block
    v += lineGain(g, seat) * 3;
    if (i === 4) v += 2;
    // where it sends the opponent
    if (st.big[i] != null || full(st.g[i]) || (k === i && winner(g))) v -= 12; // free choice for them
    else { v -= lineGain(st.g[i], 1 - seat) * 9; }
    if (v > best) { best = v; pick = [k, i]; }
  }
  return { g: pick[0], i: pick[1] };
}
// Ultimate, Expert and Godlike: try each move, then finish the game many times with random moves; keep the move that wins most
function playoutU(st, seat, ms) {
  const moves = legalU(st), stop = performance.now() + ms, wins = moves.map(() => 0), runs = moves.map(() => 0);
  const quiet = { ...st, log: [] };
  for (let round = 0; performance.now() < stop || round < 4; round++) for (let m = 0; m < moves.length; m++) {
    const w = { ...quiet, g: st.g.map(b => b.slice()), big: st.big.slice(), wins: [0, 0], draws: 0, done: null, log: [] };
    try {
      playU(w, seat, ...moves[m]);
      for (let k = 0; !w.done && k < 81; k++) { const lm = legalU(w); const [a, b] = lm[Math.floor(Math.random() * lm.length)]; playU(w, w.turn, a, b); }
    } catch { continue; }
    runs[m]++; wins[m] += w.done?.w === seat ? 1 : w.done?.w == null ? 0.4 : 0;
  }
  let best = -1, pick = moves[0];
  moves.forEach((mv, m) => { const v = wins[m] / Math.max(1, runs[m]); if (v > best) { best = v; pick = mv; } });
  return { g: pick[0], i: pick[1] };
}
// Ultimate, Godlike: a search tree (UCT) grown from many random games for about a second
function treeU(st, seat, ms) {
  const copy = w => ({ ...w, g: w.g.map(b => b.slice()), big: w.big.slice(), wins: [0, 0], draws: 0, done: null, log: [] });
  const root = { kids: [], untried: legalU(st), n: 0, w: 0, who: 1 - seat };
  const stop = performance.now() + ms;
  while (performance.now() < stop) {
    const w = copy(st); let node = root; const path = [root];
    try {
      while (!node.untried.length && node.kids.length && !w.done) {
        const ln = Math.log(node.n);
        node = node.kids.reduce((b, k) => { const u = k.w / k.n + 1.25 * Math.sqrt(ln / k.n); return u > b[0] ? [u, k] : b; }, [-1, null])[1];
        playU(w, w.turn, ...node.mv); path.push(node);
      }
      if (node.untried.length && !w.done) {
        const mv = node.untried.splice(Math.floor(Math.random() * node.untried.length), 1)[0], who = w.turn;
        playU(w, who, ...mv);
        const kid = { mv, kids: [], untried: w.done ? [] : legalU(w), n: 0, w: 0, who }; node.kids.push(kid); node = kid; path.push(kid);
      }
      for (let k = 0; !w.done && k < 81; k++) { const lm = legalU(w); playU(w, w.turn, ...lm[Math.floor(Math.random() * lm.length)]); }
    } catch { continue; }
    const win = w.done?.w;
    for (const nd of path) { nd.n++; nd.w += win == null ? 0.5 : win === nd.who ? 1 : 0; }
  }
  const best = root.kids.reduce((b, k) => k.n > b.n ? k : b, root.kids[0] || { mv: legalU(st)[0] });
  return { g: best.mv[0], i: best.mv[1] };
}
function renderU(el, st, ctx, mine, marks) {
  const legal = mine ? legalU(st) : [];
  const big = h('div', { class: 'uttt' });
  st.g.forEach((b, k) => {
    const live = legal.some(([a]) => a === k);
    const sb = h('div', { class: 'ub' + (live ? ' live' : '') + (st.big[k] != null && st.big[k] >= 0 ? ' won m' + st.big[k] : '') + (st.done?.line?.includes(k) ? ' win' : '') });
    b.forEach((x, i) => sb.append(h('div', { class: 'uc' + (live && x == null ? ' clickable' : '') + (st.lastU && st.lastU[0] === k && st.lastU[1] === i ? ' last' : ''), 'data-k': x != null ? `u${k}-${i}` : null, onclick: live && x == null ? () => ctx.send({ g: k, i }) : null }, x == null ? '' : h('span', { class: 'mk m' + x }, marks[x]))));
    if (st.big[k] != null && st.big[k] >= 0) sb.append(h('div', { class: 'ubig mk m' + st.big[k] }, marks[st.big[k]]));
    big.append(sb);
  });
  el.append(big);
  if (mine) el.append(h('div', { class: 'muted center small' }, st.force != null && open(st, st.force) ? 'Play in the highlighted board' : 'Play in any open board'));
  if (st.done) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'Next round')));
  el.append(h('div', { class: 'muted center' }, `Draws: ${st.draws}`));
}

export default {
  meta: { levels: true, id: 'tictactoe', name: 'Tic Tac Toe', min: 2, max: 2, blurb: 'Three in a row. Best of as many as you like.',
    rules: 'Take turns placing your mark. Three in a row (across, down or diagonal) wins the round. Tap <b>Next round</b> to keep a running score; the loser goes first.<br><br><b>Ultimate</b> (option): nine small boards make one big board. The square you play in sends your opponent to the matching small board. Win a small board to claim that square of the big one. Sent to a board that is already won or full? Play anywhere. Three small boards in a row wins.',
    options: [{ key: 'mode', label: 'Mode', def: 'classic', choices: [['Classic', 'classic'], ['Ultimate', 'ultimate']] }] },
  setup(p, o = {}) { return { p, ult: o.mode === 'ultimate', ...(o.mode === 'ultimate' ? freshU() : {}), b: Array(9).fill(null), turn: 0, wins: [0, 0], draws: 0, first: 0, done: null, log: [] }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (a.type === 'next') { if (!st.done) fail('Round still going'); st.first = st.done.w != null ? 1 - st.done.w : 1 - st.first; st.turn = st.first; st.b = Array(9).fill(null); if (st.ult) Object.assign(st, freshU()); st.done = null; return; }
    if (st.done) fail('Round over');
    if (seat !== st.turn) fail('Not your turn');
    if (st.ult) { playU(st, seat, a.g | 0, a.i | 0); return; }
    if (st.b[a.i] != null) fail('Taken');
    st.b[a.i] = seat;
    const w = winner(st.b);
    if (w) { st.wins[seat]++; st.done = { w: seat, line: w[1] }; say(st, `${st.p[seat].name} wins the round!`); }
    else if (st.b.every(x => x != null)) { st.draws++; st.done = { w: null }; say(st, 'Draw.'); }
    else st.turn = 1 - seat;
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    const lv = st.p[seat].level || 2;
    if (st.ult) return lv === 1 ? (([g, i]) => ({ g, i }))(legalU(st)[rnd(legalU(st).length)]) : lv === 5 ? treeU(st, seat, 1000) : lv === 4 ? playoutU(st, seat, 250) : botU(st, seat, lv === 2 ? 14 : 2);
    const free = st.b.map((x, i) => x == null ? i : -1).filter(i => i >= 0);
    // classic: Easy often plays anywhere, Hard rarely slips, Expert and Godlike never lose
    if (Math.random() < { 1: 0.7, 2: 0.35, 3: 0.12, 4: 0, 5: 0 }[lv]) return { i: free[rnd(free.length)] };
    let best = -99, pick = free[0];
    for (const i of free) { st.b[i] = seat; const s = minimax(st.b, seat, 1 - seat); st.b[i] = null; if (s > best) { best = s; pick = i; } }
    return { i: pick };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    const marks = ['✕', '◯'];
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, i) => h('span', null, h('b', { class: 'mk-mini m' + i }), ` ${v}`)));
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins!` : 'Draw!') : mine ? 'Your move' : `${st.p[st.turn].name}'s move`));
    if (st.ult) { renderU(el, st, ctx, mine, marks); return; }
    const grid = h('div', { class: 'ttt' });
    st.b.forEach((x, i) => grid.append(h('div', {
      class: 'cell' + (st.done?.line?.includes(i) ? ' win' : '') + (x == null && mine ? ' clickable' : ''),
      onclick: x == null && mine ? () => ctx.send({ i }) : null }, x == null ? '' : h('span', { class: 'mk m' + x }, marks[x]))));
    el.append(grid);
    if (st.done) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'Next round')));
    el.append(h('div', { class: 'muted center' }, `Draws: ${st.draws}`));
  }
};
