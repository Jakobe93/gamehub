import { level, pickRandom, mcPick, die, freshDice, hideFuture } from '../botkit.js';
import { h, dieEl, scoreStrip } from '../ui.js';
import { fail, say, rnd } from '../engine.js';

export const CATS = [
  ['ones', 'Ones'], ['twos', 'Twos'], ['threes', 'Threes'], ['fours', 'Fours'], ['fives', 'Fives'], ['sixes', 'Sixes'],
  ['k3', '3 of a kind'], ['k4', '4 of a kind'], ['fh', 'Full house'], ['sm', 'Small straight'], ['lg', 'Large straight'], ['five', 'FIVE DICE'], ['ch', 'Chance']];
const UPPER = CATS.slice(0, 6).map(c => c[0]);
const sum = d => d.reduce((a, b) => a + b, 0);
const counts = d => { const n = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => n[v]++); return n; };
const hasRun = (d, len) => { const s = new Set(d); for (let a = 1; a + len - 1 <= 6; a++) { let ok = true; for (let k = a; k < a + len; k++) if (!s.has(k)) ok = false; if (ok) return true; } return false; };

export function scoreFor(cat, d, card) {
  const n = counts(d), mx = Math.max(...n);
  const joker = mx === 5 && card.five != null; // extra FIVE DICE acts as a joker
  const ui = UPPER.indexOf(cat);
  if (ui >= 0) return n[ui + 1] * (ui + 1);
  switch (cat) {
    case 'k3': return mx >= 3 ? sum(d) : 0;
    case 'k4': return mx >= 4 ? sum(d) : 0;
    case 'fh': return (n.includes(3) && n.includes(2)) || joker ? 25 : 0;
    case 'sm': return hasRun(d, 4) || joker ? 30 : 0;
    case 'lg': return hasRun(d, 5) || joker ? 40 : 0;
    case 'five': return mx === 5 ? 50 : 0;
    case 'ch': return sum(d);
  }
}
// how good a scorecard is: points against what each box usually scores, plus progress to the upper bonus
const BASE = { ones: 2.1, twos: 5.3, threes: 8.6, fours: 12.2, fives: 15.7, sixes: 19.2, k3: 21.7, k4: 13.1, fh: 22.6, sm: 29.5, lg: 32.7, five: 16.9, ch: 22 };
const hardPick = (g, st, seat) => g.bot({ ...st, p: st.p.map((p, i) => i === seat ? { ...p, level: 3 } : p) }, seat);
function cardValue(card) {
  let v = card.extra || 0, up = 0, par = 0;
  for (const [c] of CATS) if (card[c] != null) { v += card[c] - (BASE[c] ?? 10); const ui = UPPER.indexOf(c); if (ui >= 0) { up += card[c]; par += 3 * (ui + 1); } }
  return v + (up >= 63 ? 35 : Math.max(-10, Math.min(15, (up - par) * 0.8)));
}
export function totals(card) {
  const up = UPPER.reduce((a, c) => a + (card[c] || 0), 0);
  const bonus = up >= 63 ? 35 : 0;
  const low = CATS.slice(6).reduce((a, [c]) => a + (card[c] || 0), 0);
  return { up, bonus, total: up + bonus + low + (card.extra || 0) };
}

// The box that scores best against what it usually scores (used by bots and the hint)
function bestBox(card, d) {
  let best = -1e9, cat = null;
  for (const [c] of CATS) {
    if (card[c] != null) continue;
    let v = scoreFor(c, d, card) - EXPECT[c];
    const ui = UPPER.indexOf(c);
    if (ui >= 0 && counts(d)[ui + 1] >= 3) v += 6;
    if (v > best) { best = v; cat = c; }
  }
  return cat;
}
const EXPECT = { ones: 2, twos: 5, threes: 8, fours: 11, fives: 14, sixes: 17, k3: 21, k4: 13, fh: 22, sm: 26, lg: 30, five: 16, ch: 22 };

export default {
  meta: { levels: true, id: 'fivedice', name: 'Five Dice', min: 1, max: 6, blurb: 'Roll, hold, and fill your score card.',
    rules: 'Each turn you get up to 3 rolls. Tap dice to hold them between rolls, then pick a box on your card to score. Every box gets used once, so sometimes you have to scratch a 0. Upper section 63+ earns a 35 bonus. FIVE DICE (five of a kind) is 50, and each extra one earns +100 and works as a joker.' },
  view: st => hideFuture(st),
  setup(p) { return { p, cards: p.map(() => ({})), turn: 0, dice: [1, 2, 3, 4, 5], held: [0, 0, 0, 0, 0], rolls: 0, round: 1, done: null, log: [], rollId: 0 }; },
  turn: st => st.done ? [] : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'hold') { if (!st.rolls || st.rolls >= 3) fail('Roll first'); st.held[a.i] ^= 1; return; }
    if (a.type === 'roll') {
      if (st.rolls >= 3) fail('No rolls left');
      if (a.held) st.held = a.held.map(x => x ? 1 : 0);
      if (!st.rolls) st.held = [0, 0, 0, 0, 0];
      st.dice = st.dice.map((v, i) => st.held[i] ? v : die(st));
      st.rolls++; st.rollId++;
      return;
    }
    if (a.type === 'score') {
      if (!st.rolls) fail('Roll first');
      const card = st.cards[seat];
      if (!CATS.some(c => c[0] === a.cat)) fail('No such box');
      if (card[a.cat] != null) fail('Already used');
      const n = counts(st.dice);
      if (Math.max(...n) === 5 && card.five === 50) { card.extra = (card.extra || 0) + 100; say(st, `${st.p[seat].name} rolls another FIVE DICE! +100`); }
      card[a.cat] = scoreFor(a.cat, st.dice, card);
      say(st, `${st.p[seat].name}: ${CATS.find(c => c[0] === a.cat)[1]} for ${card[a.cat]}`);
      st.rolls = 0; st.held = [0, 0, 0, 0, 0];
      st.turn = (seat + 1) % st.p.length;
      if (st.turn === 0) st.round++;
      if (st.round > 13) {
        const t = st.cards.map(c => totals(c).total), best = Math.max(...t);
        st.done = { w: t.map((v, i) => v === best ? i : -1).filter(i => i >= 0), t };
        say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins with ${best}!`);
      }
      return;
    }
    fail('Unknown action');
  },
  bot(st, seat) {
    const card = st.cards[seat], d = st.dice, lv = level(st, seat);
    if (!st.rolls) return { type: 'roll' };
    const open = CATS.map(c => c[0]).filter(c => card[c] == null);
    if (lv === 1) return st.rolls >= 3 || Math.random() < 0.3 ? { type: 'score', cat: pickRandom(open) } : { type: 'roll', held: d.map(() => Math.random() < 0.5 ? 1 : 0) };
    if ((lv === 2 || lv === 3) && st.rolls < 3 && Math.random() < (lv === 2 ? 0.25 : 0.1)) return { type: 'roll', held: d.map(() => Math.random() < 0.4 ? 1 : 0) };
    if (lv >= 4) {
      // Expert: try every hold and every box, finish the turn many times; Godlike knows the dice that are coming
      const acts = lv === 5 || st.rolls >= 3 ? open.map(cat => ({ type: 'score', cat })) : [hardPick(this, st, seat)];
      if (st.rolls < 3) for (let m = 0; m < 32; m++) acts.push({ type: 'roll', held: [0, 1, 2, 3, 4].map(i => m >> i & 1) });
      if (lv === 4 && st.rolls >= 3) return hardPick(this, st, seat);
      return mcPick(this, st, seat, acts, { rollouts: lv === 4 ? 30 : 1, peek: lv === 5, redeal: freshDice, rolloutLevel: 3, over: w => w.turn !== seat || !!w.done, score: (w, s) => cardValue(w.cards[s]) });
    }
    const pickScore = () => ({ type: 'score', cat: bestBox(card, d) || open[0] });
    if (st.rolls >= 3) return pickScore();
    const n = counts(d), mx = Math.max(...n);
    if (mx === 5 && (card.five == null || card.five === 50)) return pickScore();
    if (hasRun(d, 5) && card.lg == null) return pickScore();
    if (n.includes(3) && n.includes(2) && card.fh == null) return pickScore();
    // chase a straight
    if ((card.sm == null || card.lg == null) && (hasRun(d, 4) || new Set(d).size >= 4 && mx < 3)) {
      for (const run of [[2, 3, 4, 5], [1, 2, 3, 4], [3, 4, 5, 6], [2, 3, 4], [3, 4, 5]]) {
        if (run.every(v => d.includes(v))) {
          const used = new Set(); const held = d.map(v => { if (run.includes(v) && !used.has(v)) { used.add(v); return 1; } return 0; });
          return { type: 'roll', held };
        }
      }
    }
    // keep the most common face (prefer high, prefer faces still open up top)
    let face = 6, bestScore = -1;
    for (let f = 1; f <= 6; f++) { const s = n[f] * 10 + f + (card[UPPER[f - 1]] == null ? 8 : 0); if (n[f] && s > bestScore) { bestScore = s; face = f; } }
    return { type: 'roll', held: d.map(v => v === face ? 1 : 0) };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    const tot = st.cards.map(c => totals(c).total);
    el.append(scoreStrip(st.p, tot, st.done ? st.done.w : [st.turn]));
    el.append(h('div', { class: 'status' }, st.done ? `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!` :
      `Round ${st.round}/13 · ` + (mine ? (st.rolls ? `${3 - st.rolls} roll${3 - st.rolls === 1 ? '' : 's'} left` : 'Roll the dice!') : `${st.p[st.turn].name} is rolling…`)));
    const fresh = ctx.store.lastRoll !== st.rollId; ctx.store.lastRoll = st.rollId;
    const dice = h('div', { class: 'dice-row' });
    st.dice.forEach((v, i) => dice.append(dieEl(st.rolls ? v : 0, { held: st.held[i], roll: fresh && !st.held[i] && st.rolls, onclick: mine && st.rolls && st.rolls < 3 ? () => ctx.send({ type: 'hold', i }) : null })));
    el.append(dice);
    if (mine && st.rolls < 3) el.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary big', onclick: () => ctx.send({ type: 'roll' }) }, st.rolls ? 'Roll again' : 'Roll')));
    if (mine && st.rolls && st.rolls < 3) el.append(h('div', { class: 'muted center small' }, 'Tap dice to hold them'));
    // score card: one column per player
    const tbl = h('table', { class: 'card-tbl' + (st.p.length > 4 ? ' many' : '') });
    tbl.append(h('tr', null, h('th', null, ''), st.p.map((p, i) => h('th', { class: i === st.turn ? 'on' : '' }, p.name.slice(0, st.p.length > 4 ? 5 : 8)))));
    const row = (label, fn, cls = '') => h('tr', { class: cls }, h('td', null, label), st.p.map((_, i) => fn(i)));
    const hint = mine && st.rolls ? bestBox(st.cards[ctx.seat], st.dice) : null;
    if (hint) el.append(h('div', { class: 'muted center small' }, `Best box right now: ${CATS.find(x => x[0] === hint)[1]} (${scoreFor(hint, st.dice, st.cards[ctx.seat])})`));
    CATS.forEach(([c, label], ci) => {
      tbl.append(row(label, i => {
        const v = st.cards[i][c];
        const can = mine && i === st.turn && st.rolls && v == null;
        return h('td', { 'data-k': `fd-${i}-${c}`, 'data-v': v ?? '', class: (can ? 'pick clickable' : '') + (can && c === hint ? ' best' : '') + (v != null ? ' used' : ''), onclick: can ? () => ctx.send({ type: 'score', cat: c }) : null },
          v != null ? v : can ? h('span', { class: 'preview' }, scoreFor(c, st.dice, st.cards[i])) : '');
      }));
      if (ci === 5) tbl.append(row('Bonus (63+)', i => { const t = totals(st.cards[i]); return h('td', { class: 'sub' }, t.bonus ? 35 : `${t.up}/63`); }, 'subrow'));
    });
    tbl.append(row('Extra', i => h('td', { class: 'sub' }, st.cards[i].extra || 0), 'subrow'));
    tbl.append(row('Total', i => h('td', { class: 'tot' }, tot[i]), 'totrow'));
    el.append(h('div', { class: 'tbl-wrap' }, tbl));
  }
};
