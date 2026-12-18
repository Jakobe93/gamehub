import { h, scoreStrip, logEl, btn } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, sortHand, removeCard, hideHands, trickTable, handRow, same } from '../cards.js';
import { level, pickRandom, mcPick } from '../botkit.js';

const team = s => s % 2;
function deal(st) {
  const d = deck(range(2, 14));
  st.hands = [0, 1, 2, 3].map(i => sortHand(d.slice(i * 13, i * 13 + 13)));
  st.bids = [null, null, null, null]; st.tricks = [0, 0, 0, 0]; st.seen = [false, false, false, false]; st.blind = [false, false, false, false];
  st.trick = []; st.broken = false; st.lastTrick = null;
  st.phase = 'bid'; st.turn = (st.dealer + 1) % 4;
}
const canBlind = (st, s) => st.blindOk && st.bids[s] == null && st.scores[team(s) ^ 1] - st.scores[team(s)] >= 100;
export function legalPlays(st, seat) {
  const hand = st.hands[seat];
  if (st.trick.length) { const f = hand.filter(c => c.s === st.trick[0].c.s); return f.length ? f : hand; }
  if (!st.broken) { const ns = hand.filter(c => c.s !== 'S'); if (ns.length) return ns; }
  return hand;
}
function trickWinner(trick) {
  const sp = trick.filter(x => x.c.s === 'S');
  const pool = sp.length ? sp : trick.filter(x => x.c.s === trick[0].c.s);
  return pool.sort((a, b) => b.c.r - a.c.r)[0].seat;
}
function estimate(hand) {
  let b = 0;
  for (const c of hand) {
    if (c.s === 'S') { if (c.r >= 12) b += 1; else if (c.r >= 10) b += 0.5; }
    else { const len = hand.filter(x => x.s === c.s).length; if (c.r === 14) b += len <= 5 ? 1 : 0.6; else if (c.r === 13) b += len >= 2 && len <= 4 ? 0.7 : 0.2; }
  }
  const sp = hand.filter(c => c.s === 'S').length;
  if (sp > 3) b += (sp - 3) * 0.7;
  for (const s of ['H', 'D', 'C']) { const n = hand.filter(c => c.s === s).length; if (n === 0 && sp >= 2) b += 0.8; else if (n === 1 && sp >= 3) b += 0.4; }
  return Math.max(0, Math.round(b));
}

export default {
  meta: { levels: true, id: 'spades', name: 'Spades', min: 4, max: 4, hidden: true, blurb: 'Bid, then make your tricks. Partners sit across.',
    rules: 'Teams: you and the player across from you. Everyone bids how many tricks they\'ll take, and your team needs your combined bid. <b>Spades are always trump</b> and can\'t be led until one has been played. Making your bid scores 10 per trick, and each extra trick is a <b>bag</b> worth 1. Every 10 bags costs 100. Miss your bid and you lose 10 per trick bid. Bid <b>Nil</b> to take zero tricks for +100, or −100 if you take any. First team to 500 wins.<br><br><b>Blind nil</b> (option): if your team is 100 or more behind, you can bid nil before looking at your cards, for +200 or −200.',
    options: [{ key: 'blind', label: 'Blind nil', def: true, choices: [['On', true], ['Off', false]] }, { key: 'target', label: 'Play to', def: 500, choices: [['500', 500], ['300', 300]] }] },
  setup(p, o = {}) { const st = { p, blindOk: o.blind !== false, target: o.target || 500, scores: [0, 0], bags: [0, 0], dealer: 3, log: [], done: null }; deal(st); return st; },
  view: (st, seat) => { const v = hideHands(st, seat); if (st.phase === 'bid' && st.seen && !st.seen[seat] && canBlind(st, seat)) v.hands = v.hands.map((hd, i) => i === seat ? hd.length : hd); return v; },
  turn: st => st.done ? [] : st.phase === 'scored' ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'scored') { if (a.type !== 'next') fail('Waiting'); st.dealer = (st.dealer + 1) % 4; deal(st); return; }
    if (st.phase === 'bid' && a.type === 'look') { st.seen[seat] = true; return; }
    if (seat !== st.turn) fail('Not your turn');
    if (st.phase === 'bid') {
      if (a.type === 'blind') { if (!canBlind(st, seat) || st.seen[seat]) fail('Blind nil isn\'t allowed now'); st.bids[seat] = 0; st.blind[seat] = true; say(st, `${st.p[seat].name} bids BLIND NIL!`); st.turn = (seat + 1) % 4; if (st.bids.every(x => x != null)) st.phase = 'play'; return; }
      const b = a.bid | 0; if (a.type !== 'bid' || b < 0 || b > 13) fail('Bid 0–13');
      st.seen[seat] = true;
      st.bids[seat] = b; say(st, `${st.p[seat].name} bids ${b === 0 ? 'NIL' : b}`);
      st.turn = (seat + 1) % 4;
      if (st.bids.every(x => x != null)) st.phase = 'play';
      return;
    }
    if (!legalPlays(st, seat).some(c => same(c, a.card))) fail(st.trick.length ? 'You must follow suit' : 'Spades aren\'t broken yet');
    const c = removeCard(st.hands[seat], a.card);
    if (c.s === 'S') st.broken = true;
    st.trick.push({ seat, c });
    if (st.trick.length < 4) { st.turn = (seat + 1) % 4; return; }
    const w = trickWinner(st.trick);
    st.tricks[w]++; st.lastTrick = st.trick; st.trick = []; st.turn = w;
    if (st.hands[0].length) return;
    // score the hand
    const res = [];
    for (const t of [0, 1]) {
      const seats = [t, t + 2];
      let delta = 0;
      const contract = seats.reduce((s, i) => s + (st.bids[i] || 0), 0);
      const took = seats.reduce((s, i) => s + st.tricks[i], 0);
      for (const i of seats) if (st.bids[i] === 0) { const ok = st.tricks[i] === 0, v = st.blind?.[i] ? 200 : 100; delta += ok ? v : -v; res.push(`${st.p[i].name} ${ok ? 'makes' : 'busts'} ${st.blind?.[i] ? 'blind ' : ''}nil`); }
      if (contract > 0) {
        if (took >= contract) { delta += contract * 10 + (took - contract); st.bags[t] += took - contract; }
        else delta -= contract * 10;
      } else st.bags[t] += took;
      if (st.bags[t] >= 10) { delta -= 100; st.bags[t] -= 10; res.push(`Team ${t + 1} bags out: -100`); }
      st.scores[t] += delta;
      res.push(`${st.p[t].name} & ${st.p[t + 2].name}: ${took}/${contract} → ${delta >= 0 ? '+' : ''}${delta}`);
    }
    st.result = res; res.forEach(r => say(st, r));
    st.phase = 'scored';
    if (Math.max(...st.scores) >= (st.target || 500) || Math.min(...st.scores) <= -200) {
      const t = st.scores[0] === st.scores[1] ? null : st.scores[0] > st.scores[1] ? 0 : 1;
      if (t != null) { st.done = { w: [t, t + 2] }; say(st, `${st.p[t].name} & ${st.p[t + 2].name} win!`); }
    }
  },
  bot(st, seat) {
    if (st.phase === 'scored') return { type: 'next' };
    const hand = st.hands[seat], lv = level(st, seat);
    if (lv === 1) return st.phase === 'bid' ? { type: 'bid', bid: Math.max(1, Math.min(13, estimate(hand) + Math.floor(Math.random() * 5) - 2)) } : { card: pickRandom(legalPlays(st, seat)) };
    if (lv >= 3) {
      // Hard+: play each option out to the end of the hand (Godlike with the real hands) and keep what's best for my team
      const t = seat % 2, mc = { rollouts: lv === 3 ? 16 : lv === 4 ? 28 : 32, peek: lv === 5, over: w => w.phase === 'scored', score: w => w.scores[t] - w.scores[1 - t] };
      if (st.phase === 'play') return mcPick(this, st, seat, legalPlays(st, seat).map(card => ({ card })), mc);
      if (st.phase === 'bid' && lv >= 4) { const e = Math.max(1, estimate(hand)); const bids = [...new Set([e - 2, e - 1, e, e + 1, e + 2].filter(b => b >= 1 && b <= 13))]; if (st.bids[(seat + 2) % 4] !== 0 && !hand.some(c => c.s === 'S' && c.r > 10)) bids.push(0); return mcPick(this, st, seat, bids.map(bid => ({ type: 'bid', bid })), { ...mc, rollouts: lv === 4 ? 16 : 24 }); }
    }
    if (st.phase === 'bid') {
      let b = estimate(hand);
      const partnerBid = st.bids[(seat + 2) % 4];
      if (b === 0 && !hand.some(c => c.s === 'S' && c.r > 9) && !hand.some(c => c.r === 14) && partnerBid !== 0) return { type: 'bid', bid: 0 };
      return { type: 'bid', bid: Math.max(1, b) };
    }
    const legal = legalPlays(st, seat).slice().sort((a, b) => a.r - b.r);
    const nil = st.bids[seat] === 0;
    if (!st.trick.length) {
      if (nil) return { card: legal[0] };
      const aces = legal.filter(c => c.r === 14 && c.s !== 'S'); if (aces.length) return { card: aces[0] };
      return { card: legal.filter(c => c.s !== 'S')[0] || legal[0] };
    }
    const cur = trickWinner(st.trick);
    const beats = c => trickWinner([...st.trick, { seat, c }]) === seat;
    if (nil) { const safe = legal.filter(c => !beats(c)); return { card: (safe.length ? safe[safe.length - 1] : legal[0]) }; }
    const partnerWinning = team(cur) === team(seat) && st.bids[cur] !== 0;
    if (partnerWinning) return { card: legal.filter(c => c.s !== 'S')[0] || legal[0] };
    const winners = legal.filter(beats);
    const teamNeed = st.bids[seat] + st.bids[(seat + 2) % 4] - st.tricks[seat] - st.tricks[(seat + 2) % 4];
    if (winners.length && (teamNeed > 0 || st.trick.length === 3)) return { card: winners[0] };
    return { card: legal.filter(c => c.s !== 'S')[0] || legal[0] };
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    el.append(scoreStrip([{ name: `${st.p[0].name} & ${st.p[2].name}` }, { name: `${st.p[1].name} & ${st.p[3].name}` }], st.scores, [], (v, i) => `${v} · ${st.bags[i]} bags`));
    el.append(h('div', { class: 'status' }, st.done ? `${st.p[st.done.w[0]].name} & ${st.p[st.done.w[1]].name} win!` : st.phase === 'bid' ? (st.turn === me ? 'Your bid' : `${st.p[st.turn].name} is bidding…`) : st.phase === 'scored' ? 'Hand over' : st.turn === me ? 'Your turn' : `${st.p[st.turn].name} to play`));
    const tag = i => st.bids[i] == null ? '…' : `${st.tricks[i]}/${st.bids[i] === 0 ? (st.blind?.[i] ? 'blind nil' : 'nil') : st.bids[i]}`;
    const showTrick = st.trick.length ? st.trick : (st.lastTrick && st.phase === 'play' ? st.lastTrick : []);
    const center = st.phase === 'scored' ? h('div', { class: 'small' }, st.result.map(r => h('div', null, r))) : st.phase === 'play' && !st.broken ? h('div', { class: 'muted small' }, 'Spades not broken') : null;
    el.append(trickTable({ players: st.p, viewer: me, trick: showTrick, turn: st.done || st.phase === 'scored' ? [] : [st.turn], tag, center, sink: st.trick[0]?.seat ?? st.turn }));
    const hidden = st.phase === 'bid' && typeof st.hands[me] === 'number';
    if (hidden) el.append(h('div', { class: 'row center' }, h('span', { class: 'muted small' }, 'Your team is 100+ behind: you may bid blind nil before looking.'),
      st.turn === me ? btn('Blind nil (±200)', () => ctx.send({ type: 'blind' }), 'warn small') : null, btn('Look at my cards', () => ctx.send({ type: 'look' }), 'small')));
    else if (st.phase === 'bid' && st.turn === me) {
      el.append(h('div', { class: 'muted center small' }, `Suggested: ${estimate(hand)}`));
      el.append(h('div', { class: 'bid-row' }, btn('Nil', () => ctx.send({ type: 'bid', bid: 0 }), 'small'), range(1, 13).map(b => btn(String(b), () => ctx.send({ type: 'bid', bid: b }), 'small'))));
    }
    const legal = st.phase === 'play' && st.turn === me ? legalPlays(st, me) : [];
    el.append(handRow(hand, { ok: c => legal.some(x => same(x, c)), onTap: c => ctx.send({ card: c }) }));
    if (st.phase === 'scored' && !st.done) el.append(h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary')));
    el.append(logEl(st.log));
  }
};
