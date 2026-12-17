import { h, btn, cardEl, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';
import { SUITS } from '../cards.js';
import { fmt, betPicker } from '../casino.js';

const DECKS = 6, MIN_BET = 10;
const val = c => c.r >= 10 ? 10 : c.r === 1 ? 1 : c.r;
export function total(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { t += val(c); if (c.r === 1) aces++; }
  const soft = aces > 0 && t + 10 <= 21;
  return { t: soft ? t + 10 : t, soft };
}
const isBJ = hand => hand.cards.length === 2 && !hand.fromSplit && total(hand.cards).t === 21;
function shoe() { const d = []; for (let k = 0; k < DECKS; k++) for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push({ r, s }); return shuffle(d); }
function draw(st) { if (st.shoe.length < 15) { st.shoe = shoe(); say(st, 'New shoe'); } return st.shoe.pop(); }

function deal(st) {
  if (st.shoe.length < DECKS * 52 * 0.25) { st.shoe = shoe(); say(st, 'Shuffling a fresh shoe'); }
  st.hands = st.p.map((_, i) => st.bets[i] ? [{ cards: [draw(st), draw(st)], bet: st.bets[i] }] : []);
  st.dealer = [draw(st), draw(st)];
  st.phase = 'play';
  st.hands.forEach(hs => hs.forEach(hd => { if (isBJ(hd)) hd.done = true; }));
  const up = st.dealer[0];
  st.ins = st.p.map(() => 0);
  if (up.r === 1 && st.hands.some(hs => hs.length)) { st.phase = 'insure'; st.insWait = st.p.map((_, i) => st.hands[i].length > 0); say(st, 'Dealer shows an Ace. Insurance?'); return; }
  peek(st);
}
function peek(st) {
  st.phase = 'play';
  const up = st.dealer[0];
  if ((up.r === 1 || val(up) === 10) && total(st.dealer).t === 21) { say(st, 'Dealer has blackjack'); return settle(st); }
  if (up.r === 1) say(st, 'No dealer blackjack');
  nextHand(st, -1, 0);
}
// Basic strategy for a hand against the dealer's up card (also used for the hint)
export function basic(hd, upCard, { money = true, canSplit = true } = {}) {
  const up = upCard ? val(upCard) : 10, u = up === 1 ? 11 : up;
  const { t, soft } = total(hd.cards), two = hd.cards.length === 2;
  if (two && !hd.fromSplit && !soft && ((t === 16 && u >= 9) || (t === 15 && u === 10))) return 'surrender';
  if (two && money && canSplit && val(hd.cards[0]) === val(hd.cards[1])) {
    const v = val(hd.cards[0]);
    if (v === 1 || v === 8 || ([2, 3, 6, 7, 9].includes(v) && u >= 2 && u <= 7 && !(v === 9 && u === 7)) || (v === 9 && (u === 8 || u === 9)) || (v === 4 && (u === 5 || u === 6))) return 'split';
  }
  if (soft) {
    if (t >= 19 || (t === 18 && u <= 8 && !(two && money && u >= 3 && u <= 6))) return 'stand';
    if (two && money && ((t >= 17 && t <= 18 && u >= 3 && u <= 6) || (t >= 15 && t <= 16 && u >= 4 && u <= 6) || (t >= 13 && t <= 14 && u >= 5 && u <= 6))) return 'double';
    return 'hit';
  }
  if (two && money && ((t === 11 && u <= 10) || (t === 10 && u <= 9) || (t === 9 && u >= 3 && u <= 6))) return 'double';
  if (t >= 17) return 'stand';
  if (t >= 13 && u <= 6) return 'stand';
  if (t === 12 && u >= 4 && u <= 6) return 'stand';
  return 'hit';
}
function nextHand(st, seat, hi) {
  // continue with the next unfinished hand, in seat order
  const n = st.p.length;
  for (let s = Math.max(seat, 0); s < n; s++) {
    const hs = st.hands[s];
    for (let k = s === seat ? hi : 0; k < hs.length; k++) if (!hs[k].done) { st.cur = { seat: s, h: k }; return; }
  }
  dealerPlays(st);
}
function dealerPlays(st) {
  st.cur = null;
  const anyLive = st.hands.some(hs => hs.some(hd => total(hd.cards).t <= 21 && !isBJ(hd)));
  if (anyLive) while (true) { const { t, soft } = total(st.dealer); if (t > 17 || (t === 17 && !soft)) break; if (t === 17 && soft) break; st.dealer.push(draw(st)); }
  settle(st);
}
function settle(st) {
  st.cur = null; st.phase = 'settled';
  const d = total(st.dealer).t, dBJ = st.dealer.length === 2 && d === 21;
  st.hands.forEach((hs, s) => hs.forEach(hd => {
    const t = total(hd.cards).t;
    let pay = 0, res;
    if (hd.surr) { res = 'Surrender'; pay = -hd.bet / 2; }
    else if (t > 21) { res = 'Bust'; pay = -hd.bet; }
    else if (isBJ(hd) && !dBJ) { res = 'Blackjack'; pay = hd.bet * 1.5; }
    else if (dBJ && !isBJ(hd)) { res = 'Lose'; pay = -hd.bet; }
    else if (d > 21 || t > d) { res = 'Win'; pay = hd.bet; }
    else if (t === d) { res = 'Push'; pay = 0; }
    else { res = 'Lose'; pay = -hd.bet; }
    hd.res = res; hd.pay = Math.floor(pay);
    st.chips[s] += hd.bet + hd.pay; // bet was taken when placed
  }));
  (st.ins || []).forEach((amt, s) => { if (!amt) return; const won = dBJ ? amt * 2 : -amt; st.insRes = st.insRes || []; st.insRes[s] = won; if (dBJ) st.chips[s] += amt * 3; });
  st.p.forEach((p, s) => { const net = (st.hands[s] || []).reduce((a, hd) => a + hd.pay, 0) + (st.insRes?.[s] || 0); if (st.hands[s]?.length) say(st, `${p.name}: ${net > 0 ? '+' : ''}${fmt(net)}`); });
  if (st.p.every((p, i) => p.bot && st.chips[i] < MIN_BET)) st.done = { w: [] };
}

export default {
  meta: { id: 'blackjack', name: 'Blackjack', min: 1, max: 6, hidden: false, blurb: 'Beat the dealer to 21. Play chips only.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000], ['10,000', 10000]] }],
    rules: 'Everyone plays against the dealer. Place a bet, then get two cards. <b>Hit</b> to take another card or <b>stand</b>. Go over 21 and you bust. Number cards count as shown, face cards 10 and Aces 1 or 11.<br><br><b>Double</b> doubles your bet for exactly one more card. <b>Split</b> two matching cards into two hands (up to 4; split Aces get one card each). A two-card 21 is <b>blackjack</b> and pays 3:2. The dealer draws to 17 and stands on all 17s. Six-deck shoe. Out of chips? Tap Rebuy. Play chips only, no real money.<br><br><b>Insurance:</b> when the dealer shows an Ace you can put up half your bet; it pays 2:1 if the dealer has blackjack. <b>Surrender:</b> on your first two cards, give up the hand and get half your bet back. The <b>hint</b> line shows what basic strategy would do.' },
  setup(p, opts) {
    const chips = opts.chips || 1000;
    return { p, chips: p.map(() => chips), start: chips, shoe: shoe(), bets: p.map(() => null), hands: p.map(() => []), dealer: [], phase: 'bet', cur: null, round: 0, log: [], done: null };
  },
  view(st) {
    const v = { ...st, shoe: st.shoe.length };
    if (st.phase === 'play' || st.phase === 'insure') v.dealer = [st.dealer[0], null];
    return v;
  },
  turn(st) {
    if (st.phase === 'bet') return st.p.map((_, i) => i).filter(i => st.bets[i] == null && (st.chips[i] >= MIN_BET || !st.p[i].bot));
    if (st.phase === 'settled') return humanSeats(st);
    if (st.phase === 'insure') return st.p.map((_, i) => i).filter(i => st.insWait[i]);
    return st.cur ? [st.cur.seat] : [];
  },
  act(st, seat, a) {
    if (a.type === 'rebuy') { if (st.chips[seat] >= MIN_BET) fail('You still have chips'); if (st.phase !== 'bet' && st.phase !== 'settled') fail('Wait for the round to end'); st.chips[seat] += st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'insure') {
      if (!st.insWait[seat]) fail('Waiting for others');
      if (a.type !== 'insure') fail('Insurance: yes or no');
      const hd = st.hands[seat][0], amt = a.yes ? Math.floor(hd.bet / 2) : 0;
      if (amt > st.chips[seat]) fail('Not enough chips');
      st.chips[seat] -= amt; st.ins[seat] = amt; st.insWait[seat] = false;
      if (amt) say(st, `${st.p[seat].name} takes insurance`);
      if (!st.insWait.some(Boolean)) peek(st);
      return;
    }
    if (st.phase === 'settled') { if (a.type !== 'next') fail('Round over'); st.insRes = null; st.phase = 'bet'; st.bets = st.p.map(() => null); st.hands = st.p.map(() => []); st.dealer = []; st.round++; return; }
    if (st.phase === 'bet') {
      if (st.bets[seat] != null) fail('Bet already placed');
      if (a.type === 'sit') st.bets[seat] = 0;
      else if (a.type === 'bet') {
        const amt = Math.floor(+a.amount || 0);
        if (amt < MIN_BET) fail(`Minimum bet is ${MIN_BET}`);
        if (amt > st.chips[seat]) fail('Not enough chips');
        st.bets[seat] = amt; st.chips[seat] -= amt;
      } else fail('Place a bet');
      const waiting = st.p.map((_, i) => i).filter(i => st.bets[i] == null && st.chips[i] >= MIN_BET);
      if (!waiting.length) {
        if (!st.bets.some(b => b > 0)) {
          st.bets = st.p.map(() => null);
          if (st.p.every((p, i) => p.bot && st.chips[i] < MIN_BET)) st.done = { w: [] };
          return;
        }
        deal(st);
      }
      return;
    }
    if (!st.cur || st.cur.seat !== seat) fail('Not your turn');
    const hs = st.hands[seat], hd = hs[st.cur.h];
    const done = () => { hd.done = true; nextHand(st, seat, st.cur.h + 1); };
    switch (a.type) {
      case 'hit': hd.cards.push(draw(st)); if (total(hd.cards).t >= 21) done(); return;
      case 'stand': done(); return;
      case 'surrender': if (hd.cards.length !== 2 || hd.fromSplit) fail('Surrender only on your first two cards'); hd.surr = true; say(st, `${st.p[seat].name} surrenders`); done(); return;
      case 'double':
        if (hd.cards.length !== 2) fail('Double only on your first two cards');
        if (st.chips[seat] < hd.bet) fail('Not enough chips to double');
        st.chips[seat] -= hd.bet; hd.bet *= 2; hd.doubled = true; hd.cards.push(draw(st)); done(); return;
      case 'split': {
        if (hd.cards.length !== 2 || val(hd.cards[0]) !== val(hd.cards[1])) fail('Split needs two matching cards');
        if (hs.length >= 4) fail('Up to 4 hands');
        if (st.chips[seat] < hd.bet) fail('Not enough chips to split');
        st.chips[seat] -= hd.bet;
        const aces = hd.cards[0].r === 1;
        const second = { cards: [hd.cards.pop(), draw(st)], bet: hd.bet, fromSplit: true };
        hd.cards.push(draw(st)); hd.fromSplit = true;
        hs.splice(st.cur.h + 1, 0, second);
        if (aces) { hd.done = true; second.done = true; nextHand(st, seat, st.cur.h); }
        else if (total(hd.cards).t === 21) done();
        return;
      }
    }
    fail('Unknown action');
  },
  bot(st, seat) {
    if (st.phase === 'settled') return { type: 'next' };
    if (st.phase === 'bet') {
      if (st.chips[seat] < MIN_BET) return { type: 'sit' };
      const unit = Math.max(MIN_BET, Math.round(st.chips[seat] / 20 / 5) * 5);
      return { type: 'bet', amount: Math.min(st.chips[seat], unit * (1 + Math.floor(Math.random() * 3))) };
    }
    if (st.phase === 'insure') return { type: 'insure', yes: false };
    const hd = st.hands[seat][st.cur.h];
    return { type: basic(hd, st.dealer[0], { money: st.chips[seat] >= hd.bet, canSplit: st.hands[seat].length < 4 }) };
  },
  render(el, st, ctx) {
    const me = ctx.seat;
    el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.cur?.seat === i ? ' active' : ''), style: { borderColor: COLORS[i] } },
      h('div', { class: 'sname' }, i === me ? 'You' : p.name), h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
    const dealerShown = st.dealer.filter(Boolean);
    // dealing order: one card to each seat in turn, then the dealer, twice round
    const inPlay = st.p.map((_, i) => i).filter(i => (st.hands[i] || []).length), m = inPlay.length;
    const fresh = st.phase === 'settled' && ctx.store.settled !== st.round; if (st.phase === 'settled') ctx.store.settled = st.round;
    const draws = Math.max(0, st.dealer.length - 2), revealMs = fresh ? 450 + draws * 650 : 0;
    const reveal = revealMs ? { animation: `appear .3s ease-out ${revealMs}ms backwards` } : null;
    const dealIdx = (i, hk, n) => hk === 0 && n < 2 ? n * (m + 1) + inPlay.indexOf(i) : null;
    const dt = dealerShown.length ? total(dealerShown) : null;
    const table = h('div', { class: 'table bj', 'data-anchor': 'shoe' },
      h('div', { class: 'bj-dealer' }, h('span', { class: 'tag off' }, 'Dealer'), h('div', { class: 'bj-cards' }, st.dealer.map((c, k) => cardEl(c, { back: !c, k: `bjd-${st.round}-${k}`, from: 'shoe', to: '', v: c ? 'up' : 'down', flip: true, deal: k < 2 ? k * (m + 1) + m : fresh ? (450 + (k - 2) * 650) / 240 + 0.01 : null }))),
        dt ? h('span', { class: 'bj-total', style: reveal }, st.phase === 'play' ? `${dt.t}` : dt.t > 21 ? 'Bust' : `${dt.t}`) : h('span', { class: 'muted small' }, 'Place your bets')),
      h('div', { class: 'bj-seats' }, st.p.map((p, i) => {
        const hs = st.hands[i] || [];
        return h('div', { class: 'bj-seat' + (st.cur?.seat === i ? ' on' : '') },
          h('div', { class: 'pname' + (st.cur?.seat === i ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` } }, i === me ? 'You' : p.name),
          st.phase === 'bet' ? h('div', { class: 'small muted' }, st.bets[i] == null ? 'Betting…' : st.bets[i] ? `Bet ${fmt(st.bets[i])}` : 'Sitting out') : null,
          hs.map((hd, k) => {
            const tt = total(hd.cards);
            return h('div', { class: 'bj-hand' + (st.cur?.seat === i && st.cur.h === k ? ' cur' : '') },
              h('div', { class: 'bj-cards sm' }, hd.cards.map((c, n) => cardEl(c, { small: true, k: `bj-${st.round}-${i}-${k}-${n}`, from: 'shoe', to: '', deal: dealIdx(i, k, n) }))),
              h('div', { class: 'small' }, h('b', null, tt.t > 21 ? 'Bust' : isBJ(hd) ? 'BJ' : (tt.soft ? 'Soft ' : '') + tt.t), ` · ${fmt(hd.bet)}`),
              hd.res ? h('span', { style: reveal, class: 'tag ' + (hd.pay > 0 ? 'ok' : hd.pay < 0 ? 'bad' : 'off') }, hd.res + (hd.pay ? ` ${hd.pay > 0 ? '+' : ''}${fmt(hd.pay)}` : '')) : null);
          }));
      })));
    el.append(table);
    const S = ctx.store;
    if (st.phase === 'bet' && me >= 0 && st.bets[me] == null) {
      if (st.chips[me] < MIN_BET) el.append(h('div', { class: 'row center' }, btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn')));
      else {
        S.bet = Math.min(st.chips[me], S.bet ?? Math.min(st.chips[me], 50));
        el.append(betPicker({ value: S.bet, max: st.chips[me], onChange: v => { S.bet = v; ctx.rerender(); } }));
        el.append(h('div', { class: 'row center' }, btn(`Deal · bet ${fmt(S.bet)}`, () => ctx.send({ type: 'bet', amount: S.bet }), 'primary big', S.bet < MIN_BET), btn('Sit out', () => ctx.send({ type: 'sit' }), 'ghost')));
      }
    } else if (st.phase === 'bet') el.append(h('div', { class: 'status' }, 'Waiting for bets…'));
    if (st.phase === 'play' && st.cur?.seat === me) {
      const hd = st.hands[me][st.cur.h], two = hd.cards.length === 2, money = st.chips[me] >= hd.bet;
      el.append(h('div', { class: 'status' }, st.hands[me].length > 1 ? `Your hand ${st.cur.h + 1} of ${st.hands[me].length}` : 'Your move'));
      el.append(h('div', { class: 'row center' }, btn('Hit', () => ctx.send({ type: 'hit' }), 'on big'), btn('Stand', () => ctx.send({ type: 'stand' }), 'big'),
        two ? btn('Double', () => ctx.send({ type: 'double' }), '', !money) : null,
        two && val(hd.cards[0]) === val(hd.cards[1]) && st.hands[me].length < 4 ? btn('Split', () => ctx.send({ type: 'split' }), '', !money) : null,
        two && !hd.fromSplit ? btn('Surrender', () => ctx.send({ type: 'surrender' }), 'ghost') : null));
      const tip = basic(hd, st.dealer[0], { money, canSplit: st.hands[me].length < 4 });
      el.append(h('div', { class: 'muted center small' }, 'Hint: basic strategy says ', h('b', null, { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' }[tip])));
      el.append(h('div', { class: 'hbar' }, h('span', null, h('span', { class: 'hk' }, 'H'), 'Hit'), h('span', null, h('span', { class: 'hk' }, 'S'), 'Stand'), h('span', null, h('span', { class: 'hk' }, 'D'), 'Double')));
    } else if (st.phase === 'play') el.append(h('div', { class: 'status' }, `${st.p[st.cur?.seat]?.name || 'Dealer'} is playing…`));
    if (st.phase === 'insure') {
      if (st.insWait[me]) {
        const half = Math.floor(st.hands[me][0].bet / 2);
        el.append(h('div', { class: 'status' }, 'Dealer shows an Ace. Insurance?'));
        el.append(h('div', { class: 'row center' }, btn(`Insure ${fmt(half)}`, () => ctx.send({ type: 'insure', yes: true }), '', st.chips[me] < half), btn('No insurance', () => ctx.send({ type: 'insure', yes: false }), 'primary')));
        el.append(h('div', { class: 'muted center small' }, 'Hint: basic strategy never takes insurance'));
      } else el.append(h('div', { class: 'status' }, 'Waiting for insurance decisions'));
    }
    if (st.phase === 'settled' && st.insRes?.[me] != null) el.append(h('div', { class: 'center small', style: reveal }, `Insurance ${st.insRes[me] > 0 ? 'pays +' + fmt(st.insRes[me]) : 'lost ' + fmt(-st.insRes[me])}`));
    if (st.phase === 'settled') el.append(h('div', { class: 'row center', style: reveal }, btn('Next round', () => ctx.send({ type: 'next' }), 'primary'), st.chips[me] < MIN_BET ? btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn') : null));
    el.append(h('div', { class: 'muted center small' }, `${st.shoe} cards left in the shoe · minimum bet ${MIN_BET}`));
    const lg = logEl(st.log); if (reveal) Object.assign(lg.style, reveal); el.append(lg);
    if (!S.keys) { S.keys = true; window.addEventListener('keydown', e => { const k = { h: 'hit', s: 'stand', d: 'double', p: 'split' }[e.key.toLowerCase()]; if (k && S.send && document.querySelector('.g-blackjack') && e.target.tagName !== 'INPUT') S.send({ type: k }); }); }
    S.send = st.phase === 'play' && st.cur?.seat === me ? ctx.send : null;
  }
};
