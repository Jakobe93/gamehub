// Shared helpers for bot difficulty levels (1 Easy … 5 Godlike, picked per bot in the lobby).
// mcPick: play each option out to the end of the hand many times and keep the one that scores best.
// Expert first deals the cards it can't see into random hands (it only knows its own); Godlike plays out the real deal.
import { shuffle } from './engine.js';

export const level = (st, seat) => st.p[seat]?.level || 2;
export const pickRandom = a => a[Math.floor(Math.random() * a.length)];

function redeal(st, seat, key) {
  const pool = shuffle(st[key].flatMap((hd, i) => i === seat || !Array.isArray(hd) ? [] : hd));
  let k = 0;
  st[key] = st[key].map((hd, i) => i === seat || !Array.isArray(hd) ? hd : pool.slice(k, k += hd.length));
}

// game: the game module (act, turn, bot). actions: what this seat could do now.
// over(st): the hand is finished. score(st, seat): how good the finished hand was for this seat (higher is better).
export function mcPick(game, st, seat, actions, { rollouts = 24, peek = false, hand = 'hands', over, score, maxSteps = 400 }) {
  if (actions.length < 2) return actions[0];
  // the same sampled deals for every option, so options are compared fairly
  const worlds = Array.from({ length: rollouts }, () => {
    const w = structuredClone(st); w.p = w.p.map(p => ({ ...p, level: 2 })); w.log = [];
    if (!peek) redeal(w, seat, hand);
    return w;
  });
  let best = -Infinity, pick = actions[0];
  for (const a of actions) {
    let tot = 0, n = 0;
    for (const w0 of worlds) {
      const w = structuredClone(w0);
      try {
        game.act(w, seat, a);
        for (let g = 0; g < maxSteps && !w.done && !over(w); g++) { const t = game.turn(w); if (!t.length) break; game.act(w, t[0], game.bot(w, t[0])); }
        tot += score(w, seat); n++;
      } catch { }
    }
    const v = n ? tot / n : -Infinity;
    if (v > best) { best = v; pick = a; }
  }
  return pick;
}
