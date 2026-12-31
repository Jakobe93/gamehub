import { fail, say, humanSeats } from '../engine.js';
import { fresh, movesFor, tally, think } from './reversi-core.js';
import { render } from './reversi-view.js';

function finish(st, w, score) { st.done = { w, score }; if (w != null) st.wins[w]++; }
function play(st, m) {
  const me = st.turn, foe = 1 - me;
  st.b[m.to] = me; for (const i of m.flips) st.b[i] = me;
  st.last = m.to; st.flips = m.flips; st.passed = null;
  if (movesFor(st.b, foe).length) { st.turn = foe; return; }
  if (movesFor(st.b, me).length) { st.passed = foe; say(st, `${st.p[foe].name} has no move and passes.`); return; }
  const score = tally(st.b), w = score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1;
  finish(st, w, score);
  say(st, w == null ? `Draw, ${score[0]} each.` : `${st.p[w].name} wins ${score[w]} to ${score[1 - w]}!`);
}

export default {
  meta: { levels: true, id: 'reversi', name: 'Reversi', min: 2, max: 2, blurb: 'Trap a line, flip it all.',
    rules: 'Black goes first. Put a disc on an empty square so that a straight line of the other player’s discs (across, down or diagonal) is trapped between your new disc and another of yours. Every trapped disc <b>flips</b> to your colour, in all directions at once. Every move must flip at least one disc.<br><br>If you have no move, you <b>pass</b> and the other player goes again. The game ends when neither of you can move, and the most discs wins. You swap colours each game.<br><br><b>Show moves</b> (option): marks the squares you can play.<br><br><b>Tip:</b> a disc in a <b>corner</b> can never be flipped, so go for the corners, and stay off the squares next to an empty one. Having the most discs early on means very little.',
    options: [{ key: 'hints', label: 'Show moves', def: true, choices: [['On', true], ['Off', false]] }] },
  setup(p, o = {}) { return { p, level: o.level || 'normal', hints: o.hints !== false, b: fresh(0), turn: 0, first: 0, black: 0, last: null, flips: [], passed: null, wins: [0, 0], done: null, log: [] }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (seat !== 0 && seat !== 1) fail('Not your game');
    if (a?.type === 'next') {
      if (!st.done) fail('Game still going');
      const black = 1 - st.black;
      Object.assign(st, { b: fresh(black), black, first: black, turn: black, last: null, flips: [], passed: null, done: null });
      return;
    }
    if (st.done) fail('Game over');
    if (a?.type === 'resign') { finish(st, 1 - seat, tally(st.b)); say(st, `${st.p[seat].name} resigns.`); return; }
    if (seat !== st.turn) fail('Not your turn');
    if (!Number.isInteger(a?.to) || a.to < 0 || a.to > 63) fail('Illegal move');
    if (st.b[a.to] != null) fail('That square is taken');
    const m = movesFor(st.b, seat).find(m => m.to === a.to);
    if (!m) fail('That flips nothing');
    play(st, m);
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    return { to: think(st.b, seat, st.p[seat].level || { easy: 1, normal: 2, hard: 3 }[st.level] || 2) };
  },
  render
};
