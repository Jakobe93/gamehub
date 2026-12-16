// Poker helpers shared by Texas Hold'em and Five Card Draw: hand ranking and a no-limit betting round.
import { fail, say } from './engine.js';

export const HAND_NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];

// Rank exactly five cards ({r: 2..14, s}). Returns an array that compares lexicographically: higher is better.
export function rank5(cs) {
  const rs = cs.map(c => c.r).sort((a, b) => b - a);
  const flush = cs.every(c => c.s === cs[0].s);
  const uniq = [...new Set(rs)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (rs[0] - rs[4] === 4) straightHigh = rs[0];
    else if (rs[0] === 14 && rs[1] === 5) straightHigh = 5; // A-2-3-4-5
  }
  const counts = {}; rs.forEach(r => counts[r] = (counts[r] || 0) + 1);
  const groups = Object.entries(counts).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const byGroup = groups.map(g => g[1]);
  if (straightHigh && flush) return [8, straightHigh];
  if (groups[0][0] === 4) return [7, ...byGroup];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...byGroup];
  if (flush) return [5, ...rs];
  if (straightHigh) return [4, straightHigh];
  if (groups[0][0] === 3) return [3, ...byGroup];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...byGroup];
  if (groups[0][0] === 2) return [1, ...byGroup];
  return [0, ...rs];
}
export function cmp(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
// Best five of 5–7 cards
const COMBOS = {};
function combos(n) {
  if (COMBOS[n]) return COMBOS[n];
  const out = [];
  const rec = (start, pick) => { if (pick.length === 5) { out.push(pick.slice()); return; } for (let i = start; i < n; i++) { pick.push(i); rec(i + 1, pick); pick.pop(); } };
  rec(0, []);
  return COMBOS[n] = out;
}
export function best(cards) {
  let top = null;
  for (const idx of combos(cards.length)) {
    const five = idx.map(i => cards[i]), r = rank5(five);
    if (!top || cmp(r, top.rank) > 0) top = { rank: r, cards: five };
  }
  return top;
}

// ---------- betting ----------
// Table state fields used here: p, stacks[], inHand[] (dealt in), folded[], allin[], bet[] (this round), put[] (whole hand),
// cur (bet to match), minRaise, turn, acted[] (since the last raise), button.
export const live = st => st.p.map((_, i) => i).filter(i => st.inHand[i] && !st.folded[i]);
export const canAct = (st, i) => st.inHand[i] && !st.folded[i] && !st.allin[i];
export function nextSeat(st, from, pred) { const n = st.p.length; for (let k = 1; k <= n; k++) { const s = (from + k) % n; if (pred(s)) return s; } return -1; }

export function startRound(st, first) {
  st.acted = st.p.map(() => false);
  st.turn = canAct(st, first) ? first : nextSeat(st, first, s => canAct(st, s));
}
export function post(st, seat, amt) {
  const a = Math.min(amt, st.stacks[seat]);
  st.stacks[seat] -= a; st.bet[seat] += a; st.put[seat] += a;
  if (!st.stacks[seat]) st.allin[seat] = true;
  return a;
}
// Apply fold / check / call / raise {to} / allin. Returns true when the betting round is over.
export function betAction(st, seat, a) {
  if (seat !== st.turn) fail('Not your turn');
  const toCall = st.cur - st.bet[seat];
  const name = st.p[seat].name;
  switch (a.type) {
    case 'fold': st.folded[seat] = true; say(st, `${name} folds`); break;
    case 'check': if (toCall > 0) fail('You have to call or fold'); say(st, `${name} checks`); break;
    case 'call': if (toCall <= 0) fail('Nothing to call'); { const p = post(st, seat, toCall); say(st, `${name} calls ${p}${st.allin[seat] ? ' (all in)' : ''}`); } break;
    case 'raise': case 'allin': {
      const max = st.bet[seat] + st.stacks[seat];
      if (a.type === 'allin' && max <= st.cur) { post(st, seat, st.stacks[seat]); say(st, `${name} calls all in`); break; }
      let to = a.type === 'allin' ? max : Math.floor(+a.to || 0);
      if (to > max) fail('Not enough chips');
      if (to <= st.cur) fail('Raise must be above the current bet');
      if (to - st.cur < st.minRaise && to < max) fail(`Minimum raise is to ${st.cur + st.minRaise}`);
      const raiseBy = to - st.cur;
      post(st, seat, to - st.bet[seat]);
      if (raiseBy >= st.minRaise) { st.minRaise = raiseBy; st.acted = st.p.map(() => false); }
      st.cur = Math.max(st.cur, to);
      say(st, `${name} ${st.allin[seat] ? 'goes all in for' : st.cur === to && toCall === 0 && !st.raised ? 'bets' : 'raises to'} ${to}`);
      st.raised = true;
      break;
    }
    default: fail('Unknown action');
  }
  st.acted[seat] = true;
  if (live(st).length <= 1) return true;
  const pending = st.p.map((_, i) => i).filter(i => canAct(st, i) && (!st.acted[i] || st.bet[i] < st.cur));
  if (!pending.length) return true;
  st.turn = nextSeat(st, seat, s => pending.includes(s));
  return false;
}
export function endRound(st) { st.bet = st.p.map(() => 0); st.cur = 0; st.minRaise = st.bigBlind; st.raised = false; }

// Split the chips into a main pot and side pots and pay each to its best hands.
// handOf(seat) -> rank array. Returns lines describing who won what.
export function payout(st, handOf) {
  const lines = [];
  const contrib = st.put.slice();
  const levels = [...new Set(contrib.filter(x => x > 0))].sort((a, b) => a - b);
  let prev = 0;
  for (const lv of levels) {
    const layer = lv - prev;
    const payers = contrib.map((c, i) => c >= lv ? i : -1).filter(i => i >= 0);
    const amount = layer * payers.length;
    const eligible = payers.filter(i => !st.folded[i] && st.inHand[i]);
    prev = lv;
    if (!eligible.length) { payers.forEach(i => st.stacks[i] += layer); continue; } // nobody left to win it: hand it back
    let win = [eligible[0]];
    if (eligible.length > 1) {
      let bestRank = handOf(eligible[0]);
      for (const i of eligible.slice(1)) { const r = handOf(i), c = cmp(r, bestRank); if (c > 0) { win = [i]; bestRank = r; } else if (c === 0) win.push(i); }
    }
    const share = Math.floor(amount / win.length);
    let odd = amount - share * win.length;
    // odd chips go to the first winners left of the button
    const order = win.slice().sort((a, b) => ((a - st.button - 1 + st.p.length) % st.p.length) - ((b - st.button - 1 + st.p.length) % st.p.length));
    for (const i of order) { st.stacks[i] += share + (odd > 0 ? 1 : 0); odd--; }
    lines.push({ amount, win, side: lines.length > 0 });
  }
  return lines;
}

// Rough preflop strength 0..1 for two hole cards
export function preflopStrength([a, b]) {
  const hi = Math.max(a.r, b.r), lo = Math.min(a.r, b.r);
  let s = (hi + lo) / 28;
  if (a.r === b.r) s = 0.5 + a.r / 28;
  if (a.s === b.s) s += 0.06;
  if (hi - lo === 1) s += 0.04; else if (hi - lo > 4) s -= 0.06;
  return Math.max(0, Math.min(1, s));
}
// Monte Carlo chance to win at showdown against `opp` random hands
export function equity(hole, board, opp, sims = 160) {
  const used = new Set([...hole, ...board].map(c => c.r + c.s));
  const deck = []; for (const s of 'SHDC') for (let r = 2; r <= 14; r++) if (!used.has(r + s)) deck.push({ r, s });
  let score = 0;
  for (let t = 0; t < sims; t++) {
    for (let i = deck.length - 1; i > deck.length - 1 - (5 - board.length + opp * 2) && i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    let k = deck.length - 1;
    const bd = board.slice(); while (bd.length < 5) bd.push(deck[k--]);
    const mine = best([...hole, ...bd]).rank;
    let result = 1;
    for (let o = 0; o < opp; o++) { const r = best([deck[k--], deck[k--], ...bd]).rank; const c = cmp(mine, r); if (c < 0) { result = 0; break; } if (c === 0) result = Math.min(result, 0.5); }
    score += result;
  }
  return score / sims;
}
