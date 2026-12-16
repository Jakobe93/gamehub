// Bot-vs-bot run of every game with bots: node tools/sim.mjs [game,game] [runs]
import { clone } from '../js/engine.js';
const only = process.argv[2];
const ids = only ? only.split(',') : ['tictactoe','connect4','checkers','chess','fivedice','farkle','ludo','hearts','spades','euchre','cribbage','liars','durak','landlord','wordsmith','trivia','holdem','drawpoker','blackjack','baccarat','clash','fleet','backgammon','stackup','dominoes','roulette','craps'];
const runs = +(process.argv[3] || 3);
for (const id of ids) {
  const mod = await import(`../js/games/${id}.js`); const g = mod.default;
  if (mod.setWords) mod.setWords((await import('fs')).readFileSync(new URL('../words.txt', import.meta.url), 'utf8'));
  for (let n = g.meta.min; n <= g.meta.max; n++) for (let r = 0; r < runs; r++) {
    const players = Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true }));
    let st = g.setup(players, {});
    let steps = 0, errs = 0; const t0 = Date.now();
    while (!st.over && !(st.done && g.meta.endOnDone !== false && st.done) && steps < 20000) {
      if (st.done) break;
      const seats = g.turn(st); if (!seats.length) { console.log(id, 'no seats to act'); break; }
      const s = seats[0];
      const a = g.bot(clone(st), s);
      const next = clone(st);
      try { g.act(next, s, a); st = next; } catch (e) { errs++; if (errs < 4) console.log(id, n, 'REJECTED', JSON.stringify(a), e.message); if (errs > 50) break; }
      steps++;
    }
    console.log(`${id} n=${n} run${r}: steps=${steps} errs=${errs} ${Date.now()-t0}ms done=${JSON.stringify(st.done||st.over)?.slice(0,80)}`);
  }
}
