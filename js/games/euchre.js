import { h, cardEl, scoreStrip, logEl, btn, suitSym } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, sortHand, removeCard, trickTable, handRow, same } from '../cards.js';
import { level, pickRandom, mcPick } from '../botkit.js';

const RED = { H: 1, D: 1 };
const partnerSuit = s => ({ S: 'C', C: 'S', H: 'D', D: 'H' }[s]);
const isRight = (c, t) => c.r === 11 && c.s === t;
const isLeft = (c, t) => c.r === 11 && c.s === partnerSuit(t);
export const eSuit = (c, t) => isLeft(c, t) ? t : c.s;
function power(c, t, lead) {
  if (isRight(c, t)) return 100;
  if (isLeft(c, t)) return 99;
  if (c.s === t) return 50 + c.r;
  if (eSuit(c, t) === lead) return c.r;
  return 0;
}
const team = s => s % 2;
const sorter = t => hand => hand.sort((a, b) => {
  const sa = eSuit(a, t), sb = eSuit(b, t);
  if (sa !== sb) return (sa === t) - (sb === t) || 'SHCD'.indexOf(sa) - 'SHCD'.indexOf(sb);
  return power(a, t, sa) - power(b, t, sb);
});

function deal(st) {
  const d = deck(range(9, 14));
  st.hands = [0, 1, 2, 3].map(i => sortHand(d.slice(i * 5, i * 5 + 5)));
  st.up = d[20]; st.trump = null; st.maker = null; st.alone = false; st.out = -1;
  st.tricks = [0, 0, 0, 0]; st.trick = []; st.lastTrick = null;
  st.phase = 'call1'; st.turn = (st.dealer + 1) % 4; st.passes = 0;
}
const nextActive = (st, s) => { let n = (s + 1) % 4; if (n === st.out) n = (n + 1) % 4; return n; };
export function legalPlays(st, seat) {
  const hand = st.hands[seat];
  if (!st.trick.length) return hand;
  const lead = eSuit(st.trick[0].c, st.trump);
  const f = hand.filter(c => eSuit(c, st.trump) === lead);
  return f.length ? f : hand;
}
const winnerOf = (trick, t) => { const lead = eSuit(trick[0].c, t); return trick.slice().sort((a, b) => power(b.c, t, lead) - power(a.c, t, lead))[0].seat; };
function strength(hand, t) {
  return hand.reduce((s, c) => s + (isRight(c, t) ? 3 : isLeft(c, t) ? 2.5 : c.s === t ? (c.r === 14 ? 2 : c.r === 13 ? 1.6 : 1.2) : c.r === 14 ? 0.8 : 0), 0);
}
function startPlay(st) {
  st.phase = 'play';
  st.hands.forEach(hd => sorter(st.trump)(hd));
  st.turn = nextActive(st, st.dealer);
}

export default {
  meta: { levels: true, id: 'euchre', name: 'Euchre', min: 4, max: 4, hidden: true, blurb: 'Call trump, partner up, take 3 of 5 tricks.',
    rules: 'Teams: you and the player across. A card is turned up. Going around, anyone can <b>order it up</b> to make that suit trump (the dealer picks it up and discards). If everyone passes, name any other suit, and the dealer must pick one if it comes back around. The Jack of trump (<b>right bower</b>) is highest, then the other Jack of the same color (<b>left bower</b>). The team that called trump needs 3 tricks: 1 point, all 5 is 2 (4 if alone). Fall short and you\'re <b>euchred</b>, giving the other team 2. First to 10.<br><br><b>Stick the dealer</b> (option, on by default): turn it off and a hand where everyone passes twice is thrown in and redealt.',
    options: [{ key: 'stick', label: 'Stick the dealer', def: true, choices: [['On', true], ['Off', false]] }] },
  setup(p, o = {}) { const st = { p, stick: o.stick !== false, scores: [0, 0], dealer: 0, log: [], done: null }; deal(st); return st; },
  view(st, seat) { const v = { ...st }; v.hands = st.hands.map((hd, i) => i === seat ? hd : hd.length); return v; },
  turn: st => st.done ? [] : st.phase === 'scored' ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'scored') { if (a.type !== 'next') fail('Waiting'); st.dealer = (st.dealer + 1) % 4; deal(st); return; }
    if (seat !== st.turn) fail('Not your turn');
    if (st.phase === 'call1') {
      if (a.type === 'pass') {
        say(st, `${st.p[seat].name} passes`);
        if (seat === st.dealer) { st.phase = 'call2'; say(st, `${suitSym(st.up.s)} turned down`); }
        st.turn = (seat + 1) % 4; return;
      }
      if (a.type !== 'order') fail('Order up or pass');
      st.trump = st.up.s; st.maker = seat; st.alone = !!a.alone;
      if (st.alone) st.out = (seat + 2) % 4;
      say(st, `${st.p[seat].name} orders up ${suitSym(st.trump)}${st.alone ? ' and goes ALONE' : ''}`);
      if (st.out === st.dealer) { startPlay(st); return; }
      st.hands[st.dealer].push(st.up);
      st.phase = 'discard'; st.turn = st.dealer; return;
    }
    if (st.phase === 'call2') {
      if (a.type === 'pass') {
        if (seat === st.dealer && st.stick !== false) fail('Stick the dealer: you have to pick a suit');
        if (seat === st.dealer) { say(st, 'Everyone passed. Throw it in and redeal.'); st.dealer = (st.dealer + 1) % 4; deal(st); return; } say(st, `${st.p[seat].name} passes`); st.turn = (seat + 1) % 4; return; }
      if (a.type !== 'name' || !'SHDC'.includes(a.suit) || a.suit === st.up.s) fail('Name a different suit');
      st.trump = a.suit; st.maker = seat; st.alone = !!a.alone; if (st.alone) st.out = (seat + 2) % 4;
      say(st, `${st.p[seat].name} calls ${suitSym(st.trump)}${st.alone ? ' and goes ALONE' : ''}`);
      startPlay(st); return;
    }
    if (st.phase === 'discard') {
      removeCard(st.hands[seat], a.card); say(st, `${st.p[seat].name} picks up and discards`);
      startPlay(st); return;
    }
    if (!legalPlays(st, seat).some(c => same(c, a.card))) fail('You must follow suit (the left bower counts as trump)');
    st.trick.push({ seat, c: removeCard(st.hands[seat], a.card) });
    const need = st.alone ? 3 : 4;
    if (st.trick.length < need) { st.turn = nextActive(st, seat); return; }
    const w = winnerOf(st.trick, st.trump);
    st.tricks[w]++; st.lastTrick = st.trick; st.trick = []; st.turn = w;
    if (st.tricks.reduce((a, b) => a + b, 0) < 5) return;
    const mt = team(st.maker), made = st.tricks[mt] + st.tricks[mt + 2];
    let msg;
    if (made === 5) { const pts = st.alone ? 4 : 2; st.scores[mt] += pts; msg = `March! ${st.p[st.maker].name}'s team takes all 5: +${pts}`; }
    else if (made >= 3) { st.scores[mt] += 1; msg = `${st.p[st.maker].name}'s team makes it with ${made}: +1`; }
    else { st.scores[1 - mt] += 2; msg = `EUCHRED! ${st.p[1 - mt].name}'s team gets +2`; }
    say(st, msg); st.result = msg; st.phase = 'scored';
    const win = st.scores.findIndex(s => s >= 10);
    if (win >= 0) { st.done = { w: [win, win + 2] }; say(st, `${st.p[win].name} & ${st.p[win + 2].name} win!`); }
  },
  bot(st, seat) {
    if (st.phase === 'scored') return { type: 'next' };
    const hand = st.hands[seat], lv = level(st, seat);
    if (lv === 1) {
      if (st.phase === 'call1') return Math.random() < 0.25 ? { type: 'order' } : { type: 'pass' };
      if (st.phase === 'call2') { const suits = [...'SHDC'].filter(x => x !== st.up.s); return seat === st.dealer && st.stick !== false || Math.random() < 0.25 ? { type: 'name', suit: pickRandom(suits) } : { type: 'pass' }; }
      if (st.phase === 'discard') return { card: pickRandom(hand) };
      return { card: pickRandom(legalPlays(st, seat)) };
    }
    if (lv >= 3) {
      // Hard+: play each option out to the end of the hand (Godlike with the real hands); Expert+ also decide trump this way
      const t = team(seat), d0 = st.dealer, mc = { rollouts: lv === 3 ? 16 : lv === 4 ? 28 : 32, peek: lv === 5, over: w => w.phase === 'scored' || w.dealer !== d0, score: w => w.scores[t] - w.scores[1 - t] };
      if (st.phase === 'play') return mcPick(this, st, seat, legalPlays(st, seat).map(card => ({ card })), mc);
      if (st.phase === 'discard') return mcPick(this, st, seat, hand.map(card => ({ card })), mc);
      if (lv >= 4 && st.phase === 'call1') return mcPick(this, st, seat, [{ type: 'pass' }, { type: 'order' }, { type: 'order', alone: true }], { ...mc, rollouts: lv === 4 ? 20 : 28 });
      if (lv >= 4 && st.phase === 'call2') {
        const acts = [...'SHDC'].filter(x => x !== st.up.s).flatMap(suit => [{ type: 'name', suit }, { type: 'name', suit, alone: true }]);
        if (!(seat === st.dealer && st.stick !== false)) acts.push({ type: 'pass' });
        return mcPick(this, st, seat, acts, { ...mc, rollouts: lv === 4 ? 16 : 24 });
      }
    }
    if (st.phase === 'call1') {
      const t = st.up.s;
      let s = strength(hand, t);
      if (seat === st.dealer) s += strength([st.up], t) * 0.9;
      else if (team(seat) === team(st.dealer)) s += 0.6; else s -= 0.6;
      return s >= 5.2 ? { type: 'order', alone: s >= 9 } : { type: 'pass' };
    }
    if (st.phase === 'call2') {
      let best = null, bs = -1;
      for (const t of 'SHDC') if (t !== st.up.s) { const s = strength(hand, t); if (s > bs) { bs = s; best = t; } }
      if (bs >= 5 || (seat === st.dealer && st.stick !== false)) return { type: 'name', suit: best, alone: bs >= 9 };
      return { type: 'pass' };
    }
    if (st.phase === 'discard') {
      const t = st.trump;
      const off = hand.filter(c => eSuit(c, t) !== t && c.r !== 14);
      const counts = {}; off.forEach(c => counts[c.s] = (counts[c.s] || 0) + 1);
      const pick = off.sort((a, b) => counts[a.s] - counts[b.s] || a.r - b.r)[0] || hand.slice().sort((a, b) => power(a, t, null) - power(b, t, null))[0];
      return { card: pick };
    }
    const t = st.trump, legal = legalPlays(st, seat);
    const low = arr => arr.slice().sort((a, b) => power(a, t, eSuit(a, t)) - power(b, t, eSuit(b, t)))[0];
    if (!st.trick.length) {
      const trumps = legal.filter(c => eSuit(c, t) === t);
      if (team(seat) === team(st.maker) && trumps.some(c => isRight(c, t))) return { card: trumps.find(c => isRight(c, t)) };
      const aces = legal.filter(c => c.r === 14 && eSuit(c, t) !== t); if (aces.length) return { card: aces[0] };
      return { card: low(legal.filter(c => eSuit(c, t) !== t).length ? legal.filter(c => eSuit(c, t) !== t) : legal) };
    }
    const cur = winnerOf(st.trick, t);
    const beats = c => winnerOf([...st.trick, { seat, c }], t) === seat;
    if (team(cur) === team(seat)) return { card: low(legal) };
    const winners = legal.filter(beats);
    if (winners.length) return { card: low(winners) };
    return { card: low(legal) };
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    el.append(scoreStrip([{ name: `${st.p[0].name} & ${st.p[2].name}` }, { name: `${st.p[1].name} & ${st.p[3].name}` }], st.scores, [], v => `${v} / 10`));
    const myTurn = st.turn === me && !st.done;
    let status;
    if (st.done) status = `${st.p[st.done.w[0]].name} & ${st.p[st.done.w[1]].name} win!`;
    else if (st.phase === 'call1') status = myTurn ? (me === st.dealer ? 'Pick it up?' : 'Order it up?') : `${st.p[st.turn].name} is deciding…`;
    else if (st.phase === 'call2') status = myTurn ? 'Name trump or pass' : `${st.p[st.turn].name} is deciding…`;
    else if (st.phase === 'discard') status = myTurn ? 'Discard one card' : `${st.p[st.turn].name} is discarding…`;
    else if (st.phase === 'scored') status = st.result;
    else status = myTurn ? 'Your turn' : `${st.p[st.turn].name} to play`;
    el.append(h('div', { class: 'status' }, status));
    el.append(h('div', { class: 'info-line' }, h('span', null, 'Dealer: ', h('b', null, st.p[st.dealer].name)),
      st.trump ? h('span', null, 'Trump: ', h('b', { class: RED[st.trump] ? 'bad' : '' }, suitSym(st.trump)), ` called by ${st.p[st.maker].name}${st.alone ? ' (alone)' : ''}`) : null));
    const tag = i => st.trump ? `${st.tricks[i]} tricks` : i === st.dealer ? 'dealer' : '';
    const showTrick = st.trick.length ? st.trick : (st.lastTrick && st.phase === 'play' ? st.lastTrick : []);
    const center = st.phase === 'call1' ? h('div', null, cardEl(st.up, { to: `deal` }), h('div', { class: 'small' }, 'turned up')) : st.phase === 'call2' ? h('div', { class: 'muted small' }, `${suitSym(st.up.s)} was turned down`) : null;
    el.append(trickTable({ players: st.p, viewer: me, trick: showTrick, turn: st.done || st.phase === 'scored' ? [] : [st.turn], tag, center, hidden: st.out >= 0 && st.phase === 'play' ? [st.out] : [], sink: st.trick[0]?.seat ?? st.turn }));
    if (myTurn && st.phase === 'call1') el.append(h('div', { class: 'row center' }, btn(me === st.dealer ? 'Pick up' : 'Order up', () => ctx.send({ type: 'order' }), 'primary'), btn('Alone', () => ctx.send({ type: 'order', alone: true })), btn('Pass', () => ctx.send({ type: 'pass' }), 'ghost')));
    if (myTurn && st.phase === 'call2') {
      const alone = ctx.store.alone;
      el.append(h('div', { class: 'row center' }, 'SHDC'.split('').filter(s => s !== st.up.s).map(s => btn(suitSym(s), () => ctx.send({ type: 'name', suit: s, alone }), 'big')),
        me !== st.dealer || st.stick === false ? btn(me === st.dealer ? 'Pass (redeal)' : 'Pass', () => ctx.send({ type: 'pass' }), 'ghost') : null));
      el.append(h('label', { class: 'center small', style: { display: 'block' } }, h('input', { type: 'checkbox', checked: alone, onchange: e => { ctx.store.alone = e.target.checked; } }), ' Go alone'));
    }
    const legal = myTurn && st.phase === 'play' ? legalPlays(st, me) : myTurn && st.phase === 'discard' ? hand : [];
    el.append(handRow(hand, { ok: c => legal.some(x => same(x, c)), onTap: c => ctx.send({ card: c }) }));
    if (st.phase === 'scored' && !st.done) el.append(h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary')));
    el.append(logEl(st.log));
  }
};
