// Bot-vs-bot run of every game with bots: node tools/sim.mjs [game,game] [runs]
import { clone } from '../js/engine.js';
const only = process.argv[2];
const ids = only ? only.split(',') : ['loonlake','stormglass','tictactoe','connect4','checkers','reversi','chess','fivedice','farkle','ludo','hearts','spades','euchre','cribbage','liars','durak','landlord','wordsmith','trivia','holdem','drawpoker','blackjack','baccarat','clash','curling','fleet','backgammon','stackup','dominoes','roulette','craps','slots','snakepit','conquest','susstation','mahjong','chinesecheckers','megacheckers','starswarm','airhockey','solitaire','blockfall','pool','shuffle','ninepots','bubbles','dashrun','dustup','minigolf','frontier','goose','dreadgate'];
const runs = +(process.argv[3] || 3);
{ const fs = await import('fs'); const v = JSON.parse(fs.readFileSync(new URL('./version.json', import.meta.url))).version, app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').match(/BUILD = '([^']+)'/)?.[1];
  if (v !== app) { console.log(`VERSION MISMATCH: tools/version.json ${v} vs js/app.js BUILD ${app}`); process.exit(1); } }
for (const id of ids) {
  const mod = await import(`../js/games/${id}.js`); const g = mod.default;
  if (mod.setWords) mod.setWords((await import('fs')).readFileSync(new URL('../words.txt', import.meta.url), 'utf8'));
  if (g.meta.realtime) { // real-time: everyone a bot, fixed-step a short round
    for (let n = g.meta.min; n <= g.meta.max; n++) {
      const players = Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true }));
      const st = g.setup(players, { dur: 40 }); let errs = 0, f = 0; const t0 = Date.now();
      while (!st.done && f < 40 * (g.meta.hz || 15) + 10) { f++;
        try { players.forEach((p, s) => { const i = g.botInput(st, s, f); if (i) g.input(st, s, i); }); g.step(st, 1 / (g.meta.hz || 15), f); for (let s = 0; s < n; s++) JSON.stringify(g.snapshot(st, s, f)); } catch (e) { errs++; if (errs < 4) console.log(id, n, 'THREW', e.message); if (errs > 50) break; } }
      console.log(`${id} n=${n}: frames=${f} errs=${errs} ${Date.now()-t0}ms done=${JSON.stringify(st.done)?.slice(0,80)}`);
    }
    continue;
  }
  for (let n = g.meta.min; n <= g.meta.max; n++) for (let r = 0; r < runs; r++) {
    const players = Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true }));
    let st = g.setup(players, {});
    let steps = 0, errs = 0; const t0 = Date.now();
    while (!st.over && !(st.done && g.meta.endOnDone !== false && st.done) && steps < 20000) {
      if (st.done) break;
      const seats = g.turn(st); if (!seats.length) { console.log(id, 'no seats to act'); break; }
      const s = seats[0];
      const a = g.botSync ? g.botSync(clone(st), s) : g.bot(clone(st), s); // botSync: games whose bot waits for an animation
      const next = clone(st);
      try { g.act(next, s, a); st = next; } catch (e) { errs++; if (errs < 4) console.log(id, n, 'REJECTED', JSON.stringify(a), e.message); if (errs > 50) break; }
      steps++;
    }
    console.log(`${id} n=${n} run${r}: steps=${steps} errs=${errs} ${Date.now()-t0}ms done=${JSON.stringify(st.done||st.over)?.slice(0,80)}`);
  }
}
