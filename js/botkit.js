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
export function mcPick(game, st, seat, actions, { rollouts = 24, peek = false, hand = 'hands', over, score, maxSteps = 400, redeal: custom, rolloutLevel = 2 }) {
  if (actions.length < 2) return actions[0];
  // the same sampled deals for every option, so options are compared fairly
  const worlds = Array.from({ length: rollouts }, () => {
    const w = structuredClone(st); w.p = w.p.map(p => ({ ...p, level: rolloutLevel })); w.log = [];
    if (!peek) custom ? custom(w, seat) : redeal(w, seat, hand);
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

// Poker (Hold'em and Draw): the betting options this seat has now
export function betOptions(st, seat) {
  const toCall = st.cur - st.bet[seat], stack = st.stacks[seat], pot = st.put.reduce((a, b) => a + b, 0), max = st.bet[seat] + stack;
  const o = toCall > 0 ? [{ type: 'fold' }, toCall >= stack ? { type: 'allin' } : { type: 'call' }] : [{ type: 'check' }];
  if (max > st.cur) for (const m of [0.5, 1]) { const to = Math.max(st.cur + st.minRaise, st.cur + Math.round(pot * m)); o.push(to >= max ? { type: 'allin' } : { type: 'raise', to }); }
  return o.filter((a, i) => o.findIndex(b => b.type === a.type && b.to === a.to) === i);
}
// Expert poker: guess everyone else's cards from what it can't see, play each option to the end of the hand, keep the most chips
export function pokerMC(game, st, seat, holeKey, overFn, rollouts = 20) {
  const mix = (w, s) => {
    const pool = w[holeKey].flatMap((hd, i) => i === s || !Array.isArray(hd) ? [] : hd).concat(w.deck);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    let k = 0; w[holeKey] = w[holeKey].map((hd, i) => i === s || !Array.isArray(hd) ? hd : pool.slice(k, k += hd.length)); w.deck = pool.slice(k);
  };
  return mcPick(game, st, seat, betOptions(st, seat), { rollouts, redeal: mix, rolloutLevel: 3, over: overFn, score: (w, s) => w.stacks[s] });
}

// Dice games: faces come from a hidden queue rolled ahead of time, so Godlike can see what's coming
// (view() strips st.future, so players never get it). Expert gets a fresh random queue in its playouts.
export function die(st) {
  if (!Array.isArray(st.future)) st.future = [];
  while (st.future.length < 40) st.future.push(1 + Math.floor(Math.random() * 6));
  return st.future.shift();
}
export const freshDice = w => { w.future = []; };
export const hideFuture = st => { const { future, ...v } = st; return v; };
