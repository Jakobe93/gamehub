// Nine Pots (the Canadian pots-and-runs classic, sold under its own brand name): everyone antes a chip into each of
// nine pots. Cards are dealt to every player plus a spare hand (the widow), which the dealer may take, or auction.
// A round of poker (best five of your hand) wins the Poker pot, and the winner leads the run: lowest card first, then
// whoever holds the next card of that suit plays it, and so on. Play the 10♠, J♦, Q♣, K♥ or A♠ and take its pot;
// K♦ then A♦ in a row takes that pot, a 7-8-9 of one suit in a row takes the 7-8-9 pot. Empty your hand first to take
// the centre pot and a chip from everyone for each card they still hold. Pots no one wins stay for the next round.
import { h, btn, cardEl, COLORS, suitSym, rankLabel } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, same, removeCard } from '../cards.js';
import { best, cmp, HAND_NAMES } from '../poker.js';
import { sfx } from '../sfx.js';
import { asset } from '../assets.js';

export const POTS = [
  { k: 'poker', label: 'Poker' }, { k: 's10', label: '10♠', card: { r: 10, s: 'S' } }, { k: 'dJ', label: 'J♦', card: { r: 11, s: 'D' } },
  { k: 'cQ', label: 'Q♣', card: { r: 12, s: 'C' } }, { k: 'hK', label: 'K♥', card: { r: 13, s: 'H' } }, { k: 'sA', label: 'A♠', card: { r: 14, s: 'S' } },
  { k: 'dAK', label: 'A-K♦' }, { k: 'run', label: '7-8-9' }, { k: 'centre', label: 'Go out' }];
const RED = { H: 1, D: 1 }, isRed = s => !!RED[s];
const START_CHIPS = 100, BET = 2, MAX_RAISES = 3;
const byRank = (a, b) => a.r - b.r || 'SHDC'.indexOf(a.s) - 'SHDC'.indexOf(b.s);
const hasPay = hand => POTS.some(p => p.card && hand.some(c => same(c, p.card))) || (hand.some(c => same(c, { r: 13, s: 'D' })) && hand.some(c => same(c, { r: 14, s: 'D' })))
  || 'SHDC'.split('').some(s => [7, 8, 9].every(r => hand.some(c => c.r === r && c.s === s)));
// people play every card of theirs in the run themselves; bots' cards (and everyone's with Runs on automatic) play on their own
const manual = (st, s) => !st.auto && !st.p[s].bot;
const cardName = c => `${rankLabel(c.r)}${suitSym(c.s)}`;
const active = st => st.p.map((_, i) => i).filter(i => !st.out[i]);
const nextActive = (st, from) => { for (let k = 1; k <= st.p.length; k++) { const s = (from + k) % st.p.length; if (!st.out[s]) return s; } return from; };

function setup(p, o = {}) {
  const rounds = [5, 8, 12, 0].includes(+o.rounds) ? +o.rounds : 8;
  const st = { p, chips: p.map(() => START_CHIPS), pots: Object.fromEntries(POTS.map(x => [x.k, 0])), dealer: Math.floor(Math.random() * p.length), round: 0, rounds, betting: o.betting !== 'off', auto: o.runs === 'auto' || (!!o.local && p.filter(x => !x.bot).length > 1), need: null,   // sharing one device would mean passing it for every card
   
    out: p.map(() => false), phase: 'deal', hands: [], widow: [], run: [], msg: '', log: [], done: null, runN: 0 };
  newRound(st);
  return st;
}
function newRound(st) {
  // anyone who can't ante the nine chips is out
  st.p.forEach((_, i) => { if (!st.out[i] && st.chips[i] < POTS.length) { st.out[i] = true; say(st, `${st.p[i].name} is out of chips`); } });
  const act = active(st);
  if (act.length < 2 || st.round >= (st.rounds || 40)) return finale(st);   // "until one is left" still stops after 40 rounds
  st.round++; st.dealer = nextActive(st, st.dealer);
  for (const i of act) { st.chips[i] -= POTS.length; for (const x of POTS) st.pots[x.k]++; }
  // deal to every player and the widow, starting left of the dealer
  const d = deck(range(2, 14)), n = act.length, order = []; let s = st.dealer;
  for (let k = 0; k < n; k++) { s = nextActive(st, s); order.push(s); }
  st.hands = st.p.map(() => []); st.widow = [];
  d.forEach((c, k) => { const slot = k % (n + 1); if (slot === n) st.widow.push(c); else st.hands[order[slot]].push(c); });
  st.hands.forEach(hd => hd.sort(byRank)); st.widow.sort(byRank);
  st.run = []; st.runN = 0; st.lead = null; st.need = null; st.showdown = null; st.summary = null; st.swapped = null;
  st.folded = st.p.map((_, i) => st.out[i]);
  if (hasPay(st.hands[st.dealer])) { st.msg = `${st.p[st.dealer].name} holds a pay card, so the widow goes to auction`; startAuction(st); }
  else { st.phase = 'widow'; st.turn = st.dealer; st.msg = `Round ${st.round}: ${st.p[st.dealer].name} deals and may swap for the widow`; }
  say(st, `Round ${st.round}: everyone antes ${POTS.length}`);
}
function startAuction(st) {
  st.phase = 'auction'; st.bid = { high: 0, by: -1, start: st.dealer, at: st.dealer, done: false };
  advanceAuction(st);
}
function advanceAuction(st) {
  // one lap from the dealer's left: anyone without a pay card may bid more than the last bid, or pass
  for (;;) {
    st.bid.at = nextActive(st, st.bid.at);
    if (st.bid.at === st.dealer) return closeAuction(st);
    const s = st.bid.at;
    if (!hasPay(st.hands[s]) && st.chips[s] > st.bid.high) { st.turn = s; return; }
  }
}
function closeAuction(st) {
  if (st.bid.by >= 0) {
    const b = st.bid.by; st.chips[b] -= st.bid.high; st.chips[st.dealer] += st.bid.high;
    [st.hands[b], st.widow] = [st.widow, st.hands[b]]; st.swapped = b;
    say(st, `${st.p[b].name} buys the widow for ${st.bid.high}`);
  } else say(st, 'Nobody buys the widow');
  startBetting(st);
}
function startBetting(st) {
  st.phase = 'bet';
  if (!st.betting) return showdown(st);
  st.bets = st.p.map(() => 0); st.cur = 0; st.raises = 0; st.acted = st.p.map(() => false);
  st.turn = nextActive(st, st.dealer);
  st.msg = `Poker: ${st.p[st.turn].name} opens (bets are ${BET})`;
}
const inPoker = st => active(st).filter(i => !st.folded[i]);
function betDone(st) { const live = inPoker(st); return live.length < 2 || live.every(i => st.acted[i] && (st.bets[i] === st.cur || st.chips[i] === 0)); }
function showdown(st) {
  const live = inPoker(st);
  let win = live[0], top = null;
  st.showdown = live.map(i => { const b = best(st.hands[i]); return { seat: i, cards: b.cards, rank: b.rank, name: HAND_NAMES[b.rank[0]] }; });
  if (live.length > 1) for (const s of st.showdown) if (!top || cmp(s.rank, top.rank) > 0) { top = s; win = s.seat; }
  const pot = st.pots.poker; st.chips[win] += pot; st.pots.poker = 0;
  const why = live.length > 1 ? ` with ${st.showdown.find(s => s.seat === win).name.toLowerCase()}` : ' (everyone else folded)';
  say(st, `${st.p[win].name} wins the Poker pot (${pot})${why}`);
  st.msg = `${st.p[win].name} wins the Poker pot${why} and leads the run`;
  st.phase = 'run'; st.lead = { seat: win, need: 'low', colour: null };
  runOn(st);
}

// ---------- the run ----------
// the cards a seat may lead now: its lowest card overall, or its lowest of the colour asked for
function leadOptions(st, seat) {
  let hand = st.hands[seat]; if (st.lead.colour !== null) hand = hand.filter(c => isRed(c.s) === st.lead.colour);
  if (!hand.length) return [];
  const low = Math.min(...hand.map(c => c.r));
  return hand.filter(c => c.r === low);
}
function holderOf(st, card) { for (const i of active(st)) if (st.hands[i].some(c => same(c, card))) return i; return -1; }
function play(st, seat, card) {
  removeCard(st.hands[seat], card);
  const got = [];
  const prev = st.run[st.run.length - 1], prev2 = st.run[st.run.length - 2];
  for (const x of POTS) if (x.card && same(x.card, card)) got.push(x.k);
  if (card.s === 'D' && card.r === 14 && prev && prev.seat === seat && same(prev.card, { r: 13, s: 'D' })) got.push('dAK');
  if (card.r === 9 && prev && prev2 && prev.seat === seat && prev2.seat === seat && same(prev.card, { r: 8, s: card.s }) && same(prev2.card, { r: 7, s: card.s })) got.push('run');
  let take = 0; for (const k of got) { take += st.pots[k]; st.pots[k] = 0; }
  st.chips[seat] += take;
  st.run.push({ seat, card, got, take });
  if (got.length) say(st, `${st.p[seat].name} plays ${rankLabel(card.r)}${suitSym(card.s)} and takes ${take}`);
}
// play on until someone must choose a card (or the round ends)
function runOn(st) {
  for (let guard = 0; guard < 200; guard++) {
    if (st.lead) {
      // someone leads: find who can (passing round from the leader if they lack the colour)
      let s = st.lead.seat, opts = leadOptions(st, s), tries = 0;
      while (!opts.length && tries < st.p.length) { s = nextActive(st, s); opts = leadOptions(st, s); tries++; }
      if (!opts.length) return endRound(st, null);   // nobody holds the colour: stuck
      st.lead.seat = s;
      st.turn = s;
      if (opts.length > 1 || manual(st, s)) return;   // a choice, or a person's own card to play
      st.lead = null; play(st, s, opts[0]);
    } else {
      const last = st.run[st.run.length - 1];
      if (!st.hands[last.seat].length) return endRound(st, last.seat);
      const next = { r: last.card.r + 1, s: last.card.s }, holder = last.card.r === 14 ? -1 : holderOf(st, next);
      if (holder >= 0) { if (manual(st, holder)) { st.need = next; st.turn = holder; return; } play(st, holder, next); }
      else { st.lead = { seat: last.seat, colour: !isRed(last.card.s) }; st.msg = `The run stops at the ${cardName(last.card)}`; }   // stop: the last player leads the other colour
    }
    const last = st.run[st.run.length - 1];
    if (!st.hands[last.seat].length) return endRound(st, last.seat);
  }
}
function endRound(st, winner) {
  st.phase = 'summary'; st.turn = null;
  const pay = st.p.map(() => 0);
  if (winner === null) {
    // stuck: everyone pays a chip a card into the centre pot, which waits for the next round
    for (const i of active(st)) { const n = Math.min(st.chips[i], st.hands[i].length); st.chips[i] -= n; st.pots.centre += n; pay[i] = n; }
    st.msg = 'Nobody could play on: every card left costs a chip into the centre pot';
  } else {
    let take = st.pots.centre; st.pots.centre = 0;
    for (const i of active(st)) if (i !== winner) { const n = Math.min(st.chips[i], st.hands[i].length); st.chips[i] -= n; pay[i] = n; take += n; }
    st.chips[winner] += take;
    st.msg = `${st.p[winner].name} goes out and takes ${take} (the centre pot and a chip a card)`;
  }
  st.summary = { winner, pay, left: st.hands.map(hd => hd.length) };
  say(st, st.msg);
}
// the end: whatever is left on the board goes to one last showdown of five cards each
function finale(st) {
  const act = active(st), board = Object.values(st.pots).reduce((a, b) => a + b, 0);
  st.phase = 'over'; st.turn = null;
  if (board > 0 && act.length) {
    const d = deck(range(2, 14)); let top = null, w = act[0];
    st.finale = act.map(i => { const cards = d.splice(0, 5); const r = best(cards); return { seat: i, cards, rank: r.rank, name: HAND_NAMES[r.rank[0]] }; });
    for (const f of st.finale) if (!top || cmp(f.rank, top.rank) > 0) { top = f; w = f.seat; }
    st.chips[w] += board; for (const k in st.pots) st.pots[k] = 0;
    say(st, `Final showdown: ${st.p[w].name} takes the last ${board} on the board with ${top.name.toLowerCase()}`);
    st.finaleWin = w;
  }
  const most = Math.max(...st.chips);
  st.done = { w: st.p.map((_, i) => i).filter(i => st.chips[i] === most) };
  st.msg = `${st.done.w.map(i => st.p[i].name).join(' & ')} win${st.done.w.length > 1 ? '' : 's'} with ${most} chips`;
  say(st, st.msg);
}

function act(st, seat, a) {
  if (!a || typeof a !== 'object') fail('Bad move');
  if (st.done) fail('Game over');
  if (a.type === 'next') { if (st.phase !== 'summary') fail('Not now'); st.runMark = 0; newRound(st); return; }
  if (seat !== st.turn) fail('Not your turn');
  st.runMark = st.run.length;
  if (st.phase === 'widow') {
    if (a.type !== 'widow') fail('Swap or keep');
    if (a.take) { [st.hands[seat], st.widow] = [st.widow, st.hands[seat]]; st.swapped = seat; say(st, `${st.p[seat].name} takes the widow`); startBetting(st); }
    else startAuction(st);
    return;
  }
  if (st.phase === 'auction') {
    if (a.type === 'pass') return advanceAuction(st);
    if (a.type !== 'bid') fail('Bid or pass');
    const amt = Math.floor(+a.amt);
    if (!(amt > st.bid.high) || amt > st.chips[seat]) fail(`Bid more than ${st.bid.high}, up to your chips`);
    st.bid.high = amt; st.bid.by = seat; say(st, `${st.p[seat].name} bids ${amt} for the widow`);
    return advanceAuction(st);
  }
  if (st.phase === 'bet') {
    const owe = st.cur - st.bets[seat];
    if (a.type === 'fold') { st.folded[seat] = true; say(st, `${st.p[seat].name} folds`); }
    else if (a.type === 'check') { if (owe > 0) fail('You have to call, raise or fold'); }
    else if (a.type === 'call') { if (owe <= 0) fail('Nothing to call'); const n = Math.min(owe, st.chips[seat]); st.chips[seat] -= n; st.bets[seat] += n; st.pots.poker += n; }
    else if (a.type === 'bet' || a.type === 'raise') {
      if (st.raises >= MAX_RAISES) fail('No more raises this round');
      const n = Math.min(owe + BET, st.chips[seat]); if (n <= owe) fail('Not enough chips to raise');
      st.chips[seat] -= n; st.bets[seat] += n; st.pots.poker += n; st.cur = st.bets[seat]; st.raises++;
      st.acted = st.acted.map(() => false); say(st, `${st.p[seat].name} ${st.raises > 1 ? 'raises' : 'bets'} ${BET}`);
    } else fail('Check, bet, call, raise or fold');
    st.acted[seat] = true;
    if (betDone(st)) return showdown(st);
    let s = seat; do { s = nextActive(st, s); } while (st.folded[s] || st.chips[s] === 0 && st.bets[s] === st.cur);
    st.turn = s; return;
  }
  if (st.phase === 'run') {
    if (st.need) { if (a.type !== 'card' || !a.card || !same(a.card, st.need)) fail(`The run needs the ${cardName(st.need)}`); const c = st.need; st.need = null; play(st, seat, c); if (!st.hands[seat].length) return endRound(st, seat); runOn(st); return; }
    if (a.type !== 'lead' || !st.lead || !a.card) fail('Not your lead');
    const opts = leadOptions(st, seat);
    if (!opts.some(c => same(c, a.card))) fail('Lead your lowest card' + (st.lead.colour === null ? '' : ` of the ${st.lead.colour ? 'red' : 'black'} suits`));
    st.lead = null; play(st, seat, a.card); if (!st.hands[seat].length) return endRound(st, seat); runOn(st); return;
  }
  fail('Not now');
}

// ---------- bots ----------
// Easy plays at random. Normal and Hard judge their poker hand and how well their cards will run; Expert also counts
// the pay cards and runs it can feed; Godlike sees every hand and the widow and plays the run out before it chooses.
const runPower = hand => { let s = 0; for (const c of hand) if (!hand.some(x => x.s === c.s && x.r === c.r + 1)) s++; return -s; }; // fewer breaks = better
function botPlan(st, seat) {
  const lv = st.p[seat].level || 2, hand = st.hands[seat];
  if (st.phase === 'summary') return { type: 'next' };
  if (st.phase === 'widow') {
    if (lv === 1) return { type: 'widow', take: Math.random() < 0.5 };
    if (lv === 5) return { type: 'widow', take: cmp(best(st.widow).rank, best(hand).rank) > 0 || runPower(st.widow) > runPower(hand) + 2 };
    return { type: 'widow', take: best(hand).rank[0] === 0 && runPower(hand) < -hand.length * 0.75 };
  }
  if (st.phase === 'auction') {
    const want = lv === 5 ? (cmp(best(st.widow).rank, best(hand).rank) > 0 ? 6 : 0) : best(hand).rank[0] === 0 ? (lv >= 3 ? 3 : 2) : 0;
    const amt = st.bid.high + 1;
    return want >= amt && Math.random() < (lv === 1 ? 0.3 : 0.9) ? { type: 'bid', amt } : { type: 'pass' };
  }
  if (st.phase === 'bet') {
    const owe = st.cur - st.bets[seat], r = best(hand).rank;
    let strength = r[0] + (r[1] || 0) / 20;
    if (lv === 5) { const others = inPoker(st).filter(i => i !== seat).map(i => best(st.hands[i]).rank); strength = others.every(o => cmp(r, o) > 0) ? 9 : 0; }
    if (lv === 1) strength = Math.random() * 4;
    const canRaise = st.raises < MAX_RAISES && st.chips[seat] > owe;
    if (strength >= (lv === 5 ? 9 : 3) && canRaise) return { type: owe ? 'raise' : 'bet' };
    if (owe === 0) return { type: 'check' };
    if (strength >= (lv >= 3 ? 1.4 : 1) || owe <= BET && strength >= 1) return { type: 'call' };
    return { type: lv === 5 && strength < 9 ? 'fold' : strength < 1 && lv >= 3 ? 'fold' : 'call' };
  }
  if (st.phase === 'run') {
    if (st.need) return { type: 'card', card: st.need };   // took over a seat in the middle of a run
    const opts = leadOptions(st, seat);
    if (lv === 1) return { type: 'lead', card: opts[Math.floor(Math.random() * opts.length)] };
    let pick = opts[0], bestV = -Infinity;
    for (const c of opts) {
      let v;
      if (lv === 5) {
        // play the rest of the round out from here (the others choosing the same way, greedily)
        const sim = JSON.parse(JSON.stringify(st)); sim.auto = true; sim.lead = null; play(sim, seat, c); runOn(sim);
        let guard = 0; while (sim.phase === 'run' && guard++ < 30) { const o = leadOptions(sim, sim.turn); const cc = o.sort((x, y) => chain(sim.hands[sim.turn], y) - chain(sim.hands[sim.turn], x))[0]; sim.lead = null; play(sim, sim.turn, cc); runOn(sim); }
        v = sim.chips[seat] - st.chips[seat];
      } else {
        v = chain(hand, c) * 2 + (lv >= 4 ? payAhead(hand, c) * 3 : 0);
      }
      if (v > bestV) { bestV = v; pick = c; }
    }
    return { type: 'lead', card: pick };
  }
  return { type: 'next' };
}
const chain = (hand, c) => { let n = 0, r = c.r + 1; while (hand.some(x => x.s === c.s && x.r === r)) { n++; r++; } return n; };
const payAhead = (hand, c) => POTS.filter(p => p.card && p.card.s === c.s && p.card.r > c.r && hand.some(x => same(x, p.card))).length;

// ---------- the screen ----------
const BOARD = 'assets/ninepots/board.jpg';
// pocket centres on the board picture, as fractions of its size: the centre pot, then the eight around it
const POCKETS = [[0.498, 0.477], [0.494, 0.173], [0.729, 0.274], [0.811, 0.484], [0.727, 0.685], [0.493, 0.779], [0.26, 0.684], [0.184, 0.484], [0.264, 0.274]];
const RING = ['poker', 's10', 'dJ', 'cQ', 'hK', 'sA', 'dAK', 'run'];
function potEl(st, k, [fx, fy], centre, flash) {
  const x = POTS.find(p => p.k === k), n = st.pots[k];
  const chipImg = n >= 40 ? 'c100' : n >= 15 ? 'c25' : 'c5';
  const lab = x.card ? h('span', { class: 'np-lab' + (isRed(x.card.s) ? ' red' : '') }, x.label) : h('span', { class: 'np-lab' + (k === 'dAK' ? ' red' : '') }, x.label);
  return h('div', { class: 'np-pot' + (centre ? ' centre' : '') + (flash ? ' flash' : ''), style: { left: `${fx * 100}%`, top: `${fy * 100}%` } },
    lab, n ? h('div', { class: 'np-pile' }, ...Array.from({ length: Math.min(5, 1 + Math.floor(n / 6)) }, (_, i) => h('img', { src: asset(`assets/chips/${chipImg}.png`), alt: '', style: { transform: `translate(${(i % 2) * 3 - 1}px, ${-i * 3}px)` } }))) : null,
    h('b', { class: 'np-n' }, String(n)));
}
function render(el, st, ctx) {
  const me = ctx.seat, S = ctx.store, now = Date.now();
  // the run plays out on screen a card at a time
  if (S.runKey !== `${st.round}-${st.phase === 'deal' ? 0 : 1}`) { S.runKey = `${st.round}-1`; S.shown = S.shown && S.round === st.round ? S.shown : 0; S.round = st.round; }
  const total = st.run.length; S.shown = Math.min(S.shown ?? 0, total);
  if (S.shown < total && !S.timer) S.timer = setTimeout(() => { S.timer = null; S.shown++; const e = st.run[S.shown - 1]; if (e) sfx(e.got.length ? 'payout' : 'card'); ctx.rerender(); }, S.shown === 0 && st.showdown ? 1400 : 380);
  const shownRun = st.run.slice(0, S.shown), catching = S.shown < total;
  const lastGot = shownRun.length ? shownRun[shownRun.length - 1].got : [];
  const wrap = h('div', { class: 'np' });
  // the board
  const board = h('div', { class: 'np-board', style: { backgroundImage: `url(${asset(BOARD)})` } },
    potEl(st, 'centre', POCKETS[0], true, lastGot.includes('centre')), ...RING.map((k, i) => potEl(st, k, POCKETS[i + 1], false, lastGot.includes(k))));
  // the players
  const seats = h('div', { class: 'np-seats' }, st.p.map((p, i) => h('div', { class: 'np-seat' + (st.turn === i && !catching ? ' on' : '') + (st.out[i] ? ' out' : '') + (st.folded?.[i] && st.phase === 'bet' ? ' folded' : '') },
    h('i', { style: { background: COLORS[i] } }), h('span', { class: 'np-nm' }, i === me ? 'You' : p.name), st.dealer === i ? h('small', { class: 'np-dl' }, 'D') : null,
    h('span', { class: 'np-ch' }, `${st.chips[i]}`), h('span', { class: 'np-cc' }, st.out[i] ? 'out' : `${(st.hands[i] || []).length} cards`))));
  wrap.append(h('div', { class: 'np-top' }, board, seats));
  // status
  let status = st.msg;
  const mineNow = st.turn === me && !catching && !st.done, need = st.phase === 'run' ? st.need : null, opts = mineNow && st.phase === 'run' && !need ? leadOptions(st, me) : [];
  if (catching) status = 'The run…';
  else if (need) status = st.turn === me ? `You have the ${cardName(need)}: play it` : `${st.p[st.turn].name} has the ${cardName(need)}`;
  else if (opts.length) status = `${st.run.length ? st.msg + '. ' : ''}You lead: ${opts.length > 1 ? 'pick one of your lowest' : 'play your lowest'} ${st.lead?.colour == null ? '' : st.lead.colour ? 'red ' : 'black '}card${opts.length > 1 ? 's' : ''}`;
  else if (st.phase === 'run' && st.turn != null) status = `${st.run.length ? st.msg + '. ' : ''}${st.p[st.turn].name} leads`;
  else if (!st.done && st.turn === me) status = st.phase === 'widow' ? 'Swap your hand for the widow (unseen), or keep it?' : st.phase === 'auction' ? `Bid for the widow? High bid: ${st.bid.high || 'none'}` : st.phase === 'bet' ? `Poker: ${st.cur - st.bets[me] > 0 ? `${st.cur - st.bets[me]} to call` : 'check or bet'}` : status;
  wrap.append(h('div', { class: 'status' }, status));
  // poker showdown, then the run
  if (st.showdown && st.phase !== 'bet' && (S.shown === 0 || st.phase === 'summary')) wrap.append(h('div', { class: 'np-show' }, st.showdown.map(s => h('div', { class: 'np-sh' }, h('span', null, `${s.seat === me ? 'You' : st.p[s.seat].name}: ${s.name}`), h('div', { class: 'np-five' }, s.cards.map(c => cardEl(c, { small: true, k: null })))))));
  if (st.run.length || st.phase === 'run') {
    const tail = shownRun.slice(innerWidth < 640 ? -8 : -14);
    wrap.append(h('div', { class: 'np-run' }, tail.map((e, i) => h('div', { class: 'np-rc' + (e.got.length ? ' got' : '') }, cardEl(e.card, { small: true, k: null }), h('i', { style: { background: COLORS[e.seat] } }), e.got.length ? h('b', null, `+${e.take}`) : null))));
  }
  if (st.phase === 'summary' && !catching) {
    const sm = st.summary;
    wrap.append(h('div', { class: 'np-sum' }, h('b', null, st.msg), h('div', null, st.p.map((p, i) => st.out[i] ? null : h('span', null, `${i === me ? 'You' : p.name}: ${sm.left[i]} left${sm.pay[i] ? `, paid ${sm.pay[i]}` : ''}`)))));
  }
  if (st.done) {
    if (st.finale) wrap.append(h('div', { class: 'np-show' }, h('b', null, 'Final showdown for the board'), st.finale.map(f => h('div', { class: 'np-sh' + (f.seat === st.finaleWin ? ' win' : '') }, h('span', null, `${f.seat === me ? 'You' : st.p[f.seat].name}: ${f.name}`), h('div', { class: 'np-five' }, f.cards.map(c => cardEl(c, { small: true, k: null })))))));
  }
  // my hand and my choices
  const hand = st.hands[me] || [], myTurn = st.turn === me && !catching && !st.done;
  const leadOk = myTurn && need ? [need] : opts, playIt = c => ctx.send({ type: need ? 'card' : 'lead', card: c });
  if (Array.isArray(hand) && hand.length && hand[0]) {
    // two rows, reds and blacks, suits kept together; each row overlaps its cards just enough to fit the screen
    const suit = s => hand.filter(c => c.s === s).sort((a, b) => a.r - b.r);
    const rows = [[...suit('H'), ...suit('D')], [...suit('S'), ...suit('C')]].filter(x => x.length);
    wrap.append(h('div', { class: 'np-hand' }, rows.map(row => h('div', { class: 'np-suit', style: { '--n': row.length } }, row.map(c => { const ok = leadOk.some(x => same(x, c)); const e = cardEl(c, { small: true, k: null, dim: leadOk.length && !ok, onclick: ok ? () => playIt(c) : null }); if (ok) e.classList.add('np-go'); return e; })))));
  } else if (st.hands[me] && !st.done) wrap.append(h('p', { class: 'muted center' }, 'No cards left'));
  const bar = h('div', { class: 'row center np-act' });
  if (leadOk.length) bar.append(...leadOk.map(c => btn(`Play ${cardName(c)}`, () => playIt(c), 'primary')));
  if (myTurn && st.phase === 'widow') bar.append(btn('Take the widow', () => ctx.send({ type: 'widow', take: true }), 'primary'), btn('Keep my hand', () => ctx.send({ type: 'widow', take: false }), 'ghost'));
  if (myTurn && st.phase === 'auction') { const amt = st.bid.high + 1; bar.append(btn(`Bid ${amt}`, () => ctx.send({ type: 'bid', amt }), 'primary', st.chips[me] < amt), btn(`Bid ${amt + 4}`, () => ctx.send({ type: 'bid', amt: amt + 4 }), 'ghost', st.chips[me] < amt + 4), btn('Pass', () => ctx.send({ type: 'pass' }), 'ghost')); }
  if (myTurn && st.phase === 'bet') {
    const owe = st.cur - st.bets[me], can = st.raises < MAX_RAISES && st.chips[me] > owe;
    if (owe > 0) bar.append(btn(`Call ${owe}`, () => ctx.send({ type: 'call' }), 'primary'), btn(`Raise ${BET}`, () => ctx.send({ type: 'raise' }), 'ghost', !can), btn('Fold', () => ctx.send({ type: 'fold' }), 'ghost'));
    else bar.append(btn('Check', () => ctx.send({ type: 'check' }), 'primary'), btn(`Bet ${BET}`, () => ctx.send({ type: 'bet' }), 'ghost', !can));
  }
  if (st.phase === 'summary' && !catching && !st.done) bar.append(btn(st.round >= (st.rounds || 40) ? 'Final showdown' : 'Next round', () => ctx.send({ type: 'next' }), 'primary'));
  if (bar.childNodes.length) wrap.append(bar);
  el.append(wrap);
}

export default {
  meta: { id: 'ninepots', name: 'Nine Pots', min: 2, max: 6, levels: true, hidden: true, botDelay: 900,
    blurb: 'The Canadian pots-and-runs classic: poker, then a race to go out.',
    rules: 'Everyone starts with 100 chips and antes one into each of the <b>nine pots</b> every round. Cards are dealt to every player plus a spare hand, the <b>widow</b>: the dealer may swap for it unseen, or it goes to auction (you can\'t buy it while you hold a pay card).<br><br><b>Poker:</b> one round of betting (bets of 2, up to three raises), then the best five cards in a hand win the <b>Poker</b> pot. That player leads the run.<br><b>The run:</b> lead your lowest card. Whoever holds the next card of that suit plays it, and so on up to the ace. When it is yours it lights up: tap it to play it. When nobody has the next card (or after an ace), the last player leads their lowest card of the other colour (or the next player who has one does).<br><b>Pay cards:</b> play the <b>10♠, J♦, Q♣, K♥</b> or <b>A♠</b> to take its pot; <b>K♦ then A♦</b> in a row takes A-K♦; <b>7-8-9</b> of one suit in a row takes 7-8-9.<br><b>Go out</b> first to take the centre pot and a chip from everyone for each card they still hold. Pots nobody wins stay for the next round.<br><br>With several people on one device the runs always play by themselves, so it need not be passed around for every card.<br><br>After the last round, everything left on the board goes to a final five-card showdown. Most chips wins. Play chips only.',
    options: [{ key: 'rounds', label: 'Rounds', def: 8, choices: [['5', 5], ['8', 8], ['12', 12], ['Until one is left (40 max)', 0]] }, { key: 'runs', label: 'Your cards in a run', def: 'own', choices: [['I play them', 'own'], ['Automatic', 'auto']] }, { key: 'betting', label: 'Poker betting', def: 'on', choices: [['On', 'on'], ['Off', 'off']] }] },
  setup, act,
  turn: st => st.done ? [] : st.phase === 'summary' ? humanSeats(st) : st.turn == null ? [] : [st.turn],
  view(st, seat) {
    const v = JSON.parse(JSON.stringify(st));
    v.hands = st.hands.map((hd, i) => i === seat || st.phase === 'summary' || st.done ? hd : hd.map(() => null));
    v.widow = st.widow.map(() => null);
    return v;
  },
  bot(st, seat) {
    // let the run play out on screen before a bot's next choice (cards since the last move, plus the showdown)
    const fresh = st.run.length - (st.runMark || 0), wait = (st.phase === 'run' || st.phase === 'summary') ? 380 * fresh + (st.run.length === fresh && st.showdown ? 1400 : 0) : 0;
    return new Promise(res => setTimeout(() => res(botPlan(st, seat)), Math.min(9000, wait)));
  },
  botSync: botPlan,
  render,
};
