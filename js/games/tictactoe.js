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

export default {
  meta: { id: 'tictactoe', name: 'Tic Tac Toe', icon: '❌', min: 2, max: 2, blurb: 'Three in a row. Best of as many as you like.',
    rules: 'Take turns placing your mark. Three in a row (across, down or diagonal) wins the round. Tap <b>Next round</b> to keep a running score; the loser goes first.' },
  setup(p) { return { p, b: Array(9).fill(null), turn: 0, wins: [0, 0], draws: 0, first: 0, done: null, log: [] }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (a.type === 'next') { if (!st.done) fail('Round still going'); st.first = st.done.w != null ? 1 - st.done.w : 1 - st.first; st.turn = st.first; st.b = Array(9).fill(null); st.done = null; return; }
    if (st.done) fail('Round over');
    if (seat !== st.turn) fail('Not your turn');
    if (st.b[a.i] != null) fail('Taken');
    st.b[a.i] = seat;
    const w = winner(st.b);
    if (w) { st.wins[seat]++; st.done = { w: seat, line: w[1] }; say(st, `${st.p[seat].name} wins the round!`); }
    else if (st.b.every(x => x != null)) { st.draws++; st.done = { w: null }; say(st, 'Draw.'); }
    else st.turn = 1 - seat;
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    const free = st.b.map((x, i) => x == null ? i : -1).filter(i => i >= 0);
    if (Math.random() < 0.2) return { i: free[rnd(free.length)] };
    let best = -99, pick = free[0];
    for (const i of free) { st.b[i] = seat; const s = minimax(st.b, seat, 1 - seat); st.b[i] = null; if (s > best) { best = s; pick = i; } }
    return { i: pick };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    const marks = ['✕', '◯'];
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, i) => `${marks[i]}  ${v}`));
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins!` : 'Draw!') : mine ? 'Your move' : `${st.p[st.turn].name}'s move`));
    const grid = h('div', { class: 'ttt' });
    st.b.forEach((x, i) => grid.append(h('div', {
      class: 'cell' + (st.done?.line?.includes(i) ? ' win' : '') + (x == null && mine ? ' clickable' : ''),
      onclick: x == null && mine ? () => ctx.send({ i }) : null }, x == null ? '' : h('span', { class: 'mk m' + x }, marks[x]))));
    el.append(grid);
    if (st.done) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'Next round')));
    el.append(h('div', { class: 'muted center' }, `Draws: ${st.draws}`));
  }
};
