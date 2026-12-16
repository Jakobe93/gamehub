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
  if ((up.r === 1 || val(up) === 10) && total(st.dealer).t === 21) { say(st, 'Dealer has blackjack'); return settle(st); }
  nextHand(st, -1, 0);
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
    if (t > 21) { res = 'Bust'; pay = -hd.bet; }
    else if (isBJ(hd) && !dBJ) { res = 'Blackjack'; pay = hd.bet * 1.5; }
    else if (dBJ && !isBJ(hd)) { res = 'Lose'; pay = -hd.bet; }
    else if (d > 21 || t > d) { res = 'Win'; pay = hd.bet; }
    else if (t === d) { res = 'Push'; pay = 0; }
    else { res = 'Lose'; pay = -hd.bet; }
    hd.res = res; hd.pay = Math.floor(pay);
    st.chips[s] += hd.bet + hd.pay; // bet was taken when placed
  }));
  st.p.forEach((p, s) => { const net = (st.hands[s] || []).reduce((a, hd) => a + hd.pay, 0); if (st.hands[s]?.length) say(st, `${p.name}: ${net > 0 ? '+' : ''}${fmt(net)}`); });
  st.round++;
  if (st.p.every((p, i) => p.bot && st.chips[i] < MIN_BET)) st.done = { w: [] };
}

export default {
  meta: { id: 'blackjack', name: 'Blackjack', icon: '🂱', min: 1, max: 6, hidden: false, blurb: 'Beat the dealer to 21. Play chips only.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000], ['10,000', 10000]] }],
    rules: 'Everyone plays against the dealer. Place a bet, then get two cards. <b>Hit</b> to take another card or <b>stand</b>. Go over 21 and you bust. Number cards count as shown, face cards 10 and Aces 1 or 11.<br><br><b>Double</b> doubles your bet for exactly one more card. <b>Split</b> two matching cards into two hands (up to 4; split Aces get one card each). A two-card 21 is <b>blackjack</b> and pays 3:2. The dealer draws to 17 and stands on all 17s. Six-deck shoe. Out of chips? Tap Rebuy. Play chips only, no real money.' },
  setup(p, opts) {
    const chips = opts.chips || 1000;
    return { p, chips: p.map(() => chips), start: chips, shoe: shoe(), bets: p.map(() => null), hands: p.map(() => []), dealer: [], phase: 'bet', cur: null, round: 0, log: [], done: null };
  },
  view(st) {
    const v = { ...st, shoe: st.shoe.length };
    if (st.phase === 'play') v.dealer = [st.dealer[0], null];
    return v;
  },
  turn(st) {
    if (st.phase === 'bet') return st.p.map((_, i) => i).filter(i => st.bets[i] == null && (st.chips[i] >= MIN_BET || !st.p[i].bot));
    if (st.phase === 'settled') return humanSeats(st);
    return st.cur ? [st.cur.seat] : [];
  },
  act(st, seat, a) {
    if (a.type === 'rebuy') { if (st.chips[seat] >= MIN_BET) fail('You still have chips'); if (st.phase !== 'bet' && st.phase !== 'settled') fail('Wait for the round to end'); st.chips[seat] += st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'settled') { if (a.type !== 'next') fail('Round over'); st.phase = 'bet'; st.bets = st.p.map(() => null); st.hands = st.p.map(() => []); st.dealer = []; return; }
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
    const hd = st.hands[seat][st.cur.h], up = st.dealer[0] ? val(st.dealer[0]) : 10, u = up === 1 ? 11 : up;
    const { t, soft } = total(hd.cards), two = hd.cards.length === 2, money = st.chips[seat] >= hd.bet;
    if (two && money && st.hands[seat].length < 4 && val(hd.cards[0]) === val(hd.cards[1])) {
      const v = val(hd.cards[0]);
      if (v === 1 || v === 8 || ([2, 3, 6, 7, 9].includes(v) && u >= 2 && u <= 7 && !(v === 9 && u === 7))) return { type: 'split' };
    }
    if (soft) {
      if (t >= 19 || (t === 18 && u <= 8)) return { type: 'stand' };
      if (two && money && t >= 13 && t <= 18 && u >= 5 && u <= 6) return { type: 'double' };
      return { type: 'hit' };
    }
    if (two && money && ((t === 11 && u <= 10) || (t === 10 && u <= 9) || (t === 9 && u >= 3 && u <= 6))) return { type: 'double' };
    if (t >= 17) return { type: 'stand' };
    if (t >= 13 && u <= 6) return { type: 'stand' };
    if (t === 12 && u >= 4 && u <= 6) return { type: 'stand' };
    return { type: 'hit' };
  },
  render(el, st, ctx) {
    const me = ctx.seat;
    el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.cur?.seat === i ? ' active' : ''), style: { borderColor: COLORS[i] } },
      h('div', { class: 'sname' }, i === me ? 'You' : p.name), h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
    const dealerShown = st.dealer.filter(Boolean);
    const dt = dealerShown.length ? total(dealerShown) : null;
    const table = h('div', { class: 'table bj', 'data-anchor': 'shoe' },
      h('div', { class: 'bj-dealer' }, h('span', { class: 'tag off' }, 'Dealer'), h('div', { class: 'bj-cards' }, st.dealer.map((c, k) => cardEl(c, { back: !c, k: `bjd-${st.round}-${k}`, from: 'shoe', to: '', v: c ? 'up' : 'down', flip: true }))),
        dt ? h('span', { class: 'bj-total' }, st.phase === 'play' ? `${dt.t}` : dt.t > 21 ? 'Bust' : `${dt.t}`) : h('span', { class: 'muted small' }, 'Place your bets')),
      h('div', { class: 'bj-seats' }, st.p.map((p, i) => {
        const hs = st.hands[i] || [];
        return h('div', { class: 'bj-seat' + (st.cur?.seat === i ? ' on' : '') },
          h('div', { class: 'pname' + (st.cur?.seat === i ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` } }, i === me ? 'You' : p.name),
          st.phase === 'bet' ? h('div', { class: 'small muted' }, st.bets[i] == null ? 'Betting…' : st.bets[i] ? `Bet ${fmt(st.bets[i])}` : 'Sitting out') : null,
          hs.map((hd, k) => {
            const tt = total(hd.cards);
            return h('div', { class: 'bj-hand' + (st.cur?.seat === i && st.cur.h === k ? ' cur' : '') },
              h('div', { class: 'bj-cards sm' }, hd.cards.map((c, n) => cardEl(c, { small: true, k: `bj-${st.round}-${i}-${k}-${n}`, from: 'shoe', to: '' }))),
              h('div', { class: 'small' }, h('b', null, tt.t > 21 ? 'Bust' : isBJ(hd) ? 'BJ' : (tt.soft ? 'Soft ' : '') + tt.t), ` · ${fmt(hd.bet)}`),
              hd.res ? h('span', { class: 'tag ' + (hd.pay > 0 ? 'ok' : hd.pay < 0 ? 'bad' : 'off') }, hd.res + (hd.pay ? ` ${hd.pay > 0 ? '+' : ''}${fmt(hd.pay)}` : '')) : null);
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
        two && val(hd.cards[0]) === val(hd.cards[1]) && st.hands[me].length < 4 ? btn('Split', () => ctx.send({ type: 'split' }), '', !money) : null));
      el.append(h('div', { class: 'hbar' }, h('span', null, h('span', { class: 'hk' }, 'H'), 'Hit'), h('span', null, h('span', { class: 'hk' }, 'S'), 'Stand'), h('span', null, h('span', { class: 'hk' }, 'D'), 'Double')));
    } else if (st.phase === 'play') el.append(h('div', { class: 'status' }, `${st.p[st.cur?.seat]?.name || 'Dealer'} is playing…`));
    if (st.phase === 'settled') el.append(h('div', { class: 'row center' }, btn('Next round', () => ctx.send({ type: 'next' }), 'primary'), st.chips[me] < MIN_BET ? btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn') : null));
    el.append(h('div', { class: 'muted center small' }, `${st.shoe} cards left in the shoe · minimum bet ${MIN_BET}`));
    el.append(logEl(st.log));
    if (!S.keys) { S.keys = true; window.addEventListener('keydown', e => { const k = { h: 'hit', s: 'stand', d: 'double', p: 'split' }[e.key.toLowerCase()]; if (k && S.send && document.querySelector('.g-blackjack') && e.target.tagName !== 'INPUT') S.send({ type: k }); }); }
    S.send = st.phase === 'play' && st.cur?.seat === me ? ctx.send : null;
  }
};
