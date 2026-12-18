import { h, btn, cardEl, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';
import { SUITS, range } from '../cards.js';
import { rank5, HAND_NAMES, live, canAct, nextSeat, startRound, post, betAction, endRound, payout } from '../poker.js';
import { ring, fmt, chipTag } from '../casino.js';

function freshDeck() { const d = []; for (const s of SUITS) for (const r of range(2, 14)) d.push({ r, s }); return shuffle(d); }
const sortHand = hd => hd.sort((a, b) => b.r - a.r);

function newHand(st) {
  const seated = st.p.map((_, i) => i).filter(i => st.stacks[i] > 0);
  if (seated.length < 2) {
    if (st.rebuys && st.p.some((p, i) => !p.bot && !st.stacks[i])) fail('Waiting for a busted player to rebuy');
    st.done = { w: seated }; say(st, `${st.p[seated[0]].name} wins the table!`); return;
  }
  st.handNo++;
  st.button = nextSeat(st, st.button, s => st.stacks[s] > 0);
  st.deck = freshDeck();
  st.inHand = st.p.map((_, i) => st.stacks[i] > 0);
  st.folded = st.p.map(() => false); st.allin = st.p.map(() => false);
  st.bet = st.p.map(() => 0); st.put = st.p.map(() => 0);
  st.hand = st.p.map((_, i) => st.inHand[i] ? sortHand(st.deck.splice(-5)) : []);
  st.drew = st.p.map(() => null); st.result = null; st.raised = false;
  seated.forEach(i => post(st, i, st.ante));
  endRound(st);
  st.phase = 'bet1';
  begin(st);
}
function begin(st) {
  if (live(st).length <= 1) return showdown(st);
  if (st.p.filter((_, i) => canAct(st, i)).length < 2) return st.phase === 'bet1' ? (st.phase = 'draw') : showdown(st);
  startRound(st, nextSeat(st, st.button, s => canAct(st, s)));
}
let TIGHT = -0.9;   // Expert plays tighter than Hard (tuned by bot-vs-bot matches)
export const _tune = v => { TIGHT = v; };
const cmpRank = (a, b) => { for (let k = 0; k < Math.max(a.length, b.length); k++) { const d = (a[k] || 0) - (b[k] || 0); if (d) return d; } return 0; };
function showdown(st) {
  const players = live(st), shown = players.length > 1 ? players : [];
  const ranks = {}; for (const i of players) ranks[i] = rank5(st.hand[i]);
  const pots = payout(st, i => ranks[i]);
  st.result = { shown, names: Object.fromEntries(players.map(i => [i, HAND_NAMES[ranks[i][0]]])), pots };
  for (const pt of pots) say(st, `${pt.win.map(i => st.p[i].name).join(' & ')} win${pt.win.length > 1 ? '' : 's'} ${fmt(pt.amount)}${shown.length ? ' with ' + HAND_NAMES[ranks[pt.win[0]][0]].toLowerCase() : ''}`);
  st.phase = 'result'; st.turn = -1;
}
const maxDraw = hand => hand.some(c => c.r === 14) ? 4 : 3;

export default {
  meta: { levels: true, id: 'drawpoker', name: 'Five Card Draw', min: 2, max: 6, hidden: true, blurb: 'Classic poker: bet, swap cards once, bet again. Play chips only.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000]] },
      { key: 'ante', label: 'Ante', def: 10, choices: [['5', 5], ['10', 10], ['25', 25]] },
      { key: 'rebuys', label: 'Rebuys', def: true, choices: [['On', true], ['Off', false]] }],
    rules: 'Everyone antes and gets five private cards. After a betting round, each player still in can <b>swap</b> up to 3 cards (4 if you keep an Ace). Then there is a second betting round and the best five-card hand wins. Betting is no limit, with side pots for all-in players. Play chips only, no real money.' },
  setup(p, opts) {
    const chips = opts.chips || 1000, ante = opts.ante || 10;
    const st = { p, stacks: p.map(() => chips), start: chips, ante, bigBlind: ante * 2, button: p.length - 1, handNo: 0, rebuys: opts.rebuys !== false, log: [], done: null };
    newHand(st);
    return st;
  },
  view(st, seat) {
    const v = { ...st, deck: null };
    v.hand = st.hand.map((hd, i) => i === seat || st.result?.shown.includes(i) ? hd : hd.map(() => null));
    return v;
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'result') return humanSeats(st);
    if (st.phase === 'draw') return live(st).filter(i => st.drew[i] == null);
    return [st.turn];
  },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (a.type === 'rebuy') { if (!st.rebuys) fail('Rebuys are off'); if (st.stacks[seat] > 0) fail('You still have chips'); if (st.phase !== 'result') fail('Wait for the hand to finish'); st.stacks[seat] = st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'result') { if (a.type !== 'next') fail('Hand over'); newHand(st); return; }
    if (st.phase === 'draw') {
      if (a.type !== 'draw') fail('Pick cards to swap');
      if (!live(st).includes(seat) || st.drew[seat] != null) fail('Already drawn');
      const idx = [...new Set(a.idx || [])].filter(i => i >= 0 && i < 5);
      if (idx.length > maxDraw(st.hand[seat])) fail(`You can swap at most ${maxDraw(st.hand[seat])}`);
      st.hand[seat] = sortHand(st.hand[seat].filter((_, i) => !idx.includes(i)).concat(st.deck.splice(-idx.length || st.deck.length, idx.length)));
      st.drew[seat] = idx.length;
      say(st, `${st.p[seat].name} ${idx.length ? `draws ${idx.length}` : 'stands pat'}`);
      if (live(st).every(i => st.drew[i] != null)) { st.phase = 'bet2'; begin(st); }
      return;
    }
    if (betAction(st, seat, a)) {
      endRound(st);
      if (live(st).length <= 1 || st.phase === 'bet2') showdown(st);
      else { st.phase = 'draw'; }
    }
  },
  bot(st, seat) {
    if (st.phase === 'result') return { type: 'next' };
    const hand = st.hand[seat], r = rank5(hand), lv = st.p[seat].level || 2;
    if (lv === 5) {   // Godlike knows the deck order: it draws the best possible hand and knows who wins
      if (st.phase === 'draw') {
        let bestR = null, pick = [];
        for (let m = 0; m < 32; m++) {
          const idx = [0, 1, 2, 3, 4].filter(i => m & 1 << i); if (idx.length > maxDraw(hand)) continue;
          const w = structuredClone(st); w.log = []; try { this.act(w, seat, { type: 'draw', idx }); } catch { continue; }
          const rr = rank5(w.hand[seat]); if (!bestR || cmpRank(rr, bestR) > 0) { bestR = rr; pick = idx; }
        }
        return { type: 'draw', idx: pick };
      }
      const toCall = st.cur - st.bet[seat], stack = st.stacks[seat], pot = st.put.reduce((a, b) => a + b, 0), canRaise = st.bet[seat] + stack > st.cur;
      const wins = live(st).every(i => i === seat || cmpRank(r, rank5(st.hand[i])) >= 0);
      if (wins) { if (canRaise) { const to = st.cur + Math.max(st.minRaise, pot); return to >= st.bet[seat] + stack ? { type: 'allin' } : { type: 'raise', to }; } return toCall ? (toCall >= stack ? { type: 'allin' } : { type: 'call' }) : { type: 'check' }; }
      return toCall === 0 ? { type: 'check' } : st.phase === 'bet1' && toCall <= st.ante * 2 ? { type: 'call' } : { type: 'fold' };
    }
    if (lv === 1 && st.phase === 'draw') return { type: 'draw', idx: [0, 1, 2, 3, 4].filter(() => Math.random() < 0.4).slice(0, maxDraw(hand)) };
    if (st.phase === 'draw') {
      const counts = {}; hand.forEach(c => counts[c.r] = (counts[c.r] || 0) + 1);
      if (r[0] >= 4 && r[0] !== 7) return { type: 'draw', idx: [] };
      if (r[0] >= 1) return { type: 'draw', idx: hand.map((c, i) => counts[c.r] >= 2 || (r[0] === 7) ? -1 : i).filter(i => i >= 0).slice(0, maxDraw(hand)) };
      const suits = {}; hand.forEach(c => suits[c.s] = (suits[c.s] || 0) + 1);
      const fs = Object.keys(suits).find(s => suits[s] === 4);
      if (fs) return { type: 'draw', idx: hand.map((c, i) => c.s !== fs ? i : -1).filter(i => i >= 0) };
      return { type: 'draw', idx: hand.length === 5 && hand[0].r === 14 ? [1, 2, 3, 4] : [2, 3, 4] };
    }
    const toCall = st.cur - st.bet[seat], stack = st.stacks[seat], pot = st.put.reduce((a, b) => a + b, 0);
    // Normal is timid, Hard is the old bot, Expert bets its good hands harder and bluffs now and then
    const strength = r[0] + (r[1] || 0) / 15 + (Math.random() - 0.5) * 0.6 + (st.phase === 'bet1' ? 0.4 : 0) + ({ 1: (Math.random() - 0.5) * 3, 4: TIGHT }[lv] ?? 0);
    const canRaise = st.bet[seat] + stack > st.cur;
    const raise = () => { const to = st.cur + Math.max(st.minRaise, Math.round(pot / 2)); return to >= st.bet[seat] + stack ? { type: 'allin' } : { type: 'raise', to }; };
    if (lv === 2 && Math.random() < 0.3) return [{ type: 'check' }, { type: 'call' }, { type: 'fold' }][Math.floor(Math.random() * 3)].type === 'fold' && toCall ? { type: 'fold' } : toCall ? (toCall >= stack ? { type: 'allin' } : { type: 'call' }) : { type: 'check' };   // Normal: a careless call or fold now and then
    if (strength >= 2.4 && canRaise) return raise();
    if (toCall === 0) return strength >= 1.6 && canRaise && Math.random() < 0.5 ? raise() : { type: 'check' };
    if (strength >= 1.2 || (toCall <= st.ante * 2 && strength > 0.7)) return toCall >= stack ? { type: 'allin' } : { type: 'call' };
    return { type: 'fold' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, pot = st.put.reduce((a, b) => a + b, 0);
    const myBet = !st.done && st.turn === me && (st.phase === 'bet1' || st.phase === 'bet2');
    const seatEl = i => h('div', { class: 'pseat' + (st.turn === i ? ' on' : '') + (st.folded[i] || !st.inHand[i] ? ' out' : '') + (st.result?.pots.some(p => p.win.includes(i)) ? ' win' : '') },
      h('div', { class: 'pcards' }, i === me ? null : (st.hand[i] || []).map((c, k) => cardEl(c, { small: true, back: !c, k: `h-${st.handNo}-${i}-${k}`, from: 'deck', to: '', v: c ? 'up' : 'down', flip: true, deal: k * st.p.length + ((i - st.button - 1 + st.p.length) % st.p.length) }))),
      h('div', { class: 'pname' + (st.turn === i ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` } }, (i === me ? 'You' : st.p[i].name) + (i === st.button ? ' · D' : '')),
      h('div', { class: 'pstack', 'data-anchor': `seat-${i}` }, st.stacks[i] > 0 || st.inHand[i] ? h('span', { 'data-k': `stack-${i}`, 'data-num': st.stacks[i] }, fmt(st.stacks[i])) : 'BUST', st.allin[i] ? h('span', { class: 'tag warn' }, 'All in') : null),
      st.bet[i] ? h('span', { 'data-k': `bet-${i}`, 'data-to': 'pot', 'data-from': `seat-${i}` }, chipTag(st.bet[i])) : null,
      st.phase === 'draw' && st.drew[i] != null ? h('div', { class: 'small muted' }, st.drew[i] ? `Drew ${st.drew[i]}` : 'Pat') : null,
      st.result?.shown.includes(i) ? h('div', { class: 'small good' }, st.result.names[i]) : st.folded[i] && st.inHand[i] ? h('div', { class: 'small muted' }, 'Folded') : null);
    el.append(ring(st.p.length, me, seatEl, h('div', { class: 'pot', 'data-anchor': 'deck pot', 'data-sink': 'pot' }, 'Pot ', h('b', { 'data-k': 'pot', 'data-num': pot }, fmt(pot)))));
    const mine = st.hand[me]?.[0] ? st.hand[me] : null;
    const S = ctx.store; if (S.key !== st.handNo + st.phase) { S.key = st.handNo + st.phase; S.pick = []; }
    const drawing = st.phase === 'draw' && live(st).includes(me) && st.drew[me] == null;
    let status = st.done ? `${st.p[st.done.w[0]].name} wins the table!` : st.phase === 'result' ? (st.log.at(-1) || '') : drawing ? 'Tap cards to swap, then draw' : myBet ? 'Your turn' : st.phase === 'draw' ? 'Waiting for others to draw…' : `${st.p[st.turn]?.name || ''} is thinking…`;
    el.append(h('div', { class: 'status' }, status));
    if (mine) el.append(h('div', { class: 'row center hand5' }, mine.map((c, i) => cardEl(c, { k: `dm-${st.handNo}-${c.r}${c.s}`, from: 'deck', to: '', sel: S.pick.includes(i), onclick: drawing ? () => { const k = S.pick.indexOf(i); k >= 0 ? S.pick.splice(k, 1) : S.pick.length < maxDraw(mine) && S.pick.push(i); ctx.rerender(); } : null })),
      h('span', { class: 'tag cy' }, HAND_NAMES[rank5(mine)[0]])));
    if (drawing) el.append(h('div', { class: 'row center' }, btn(S.pick.length ? `Swap ${S.pick.length}` : 'Stand pat', () => ctx.send({ type: 'draw', idx: S.pick.slice() }), 'primary')));
    if (myBet) {
      const toCall = st.cur - st.bet[me], stack = st.stacks[me], maxTo = st.bet[me] + stack, minTo = Math.min(maxTo, st.cur + st.minRaise);
      S.to = Math.max(minTo, Math.min(maxTo, S.to || minTo));
      const lab = h('b', null, fmt(S.to));
      el.append(h('div', { class: 'row center' }, btn('Fold', () => ctx.send({ type: 'fold' }), 'danger'),
        toCall > 0 ? btn(toCall >= stack ? `All in ${fmt(stack)}` : `Call ${fmt(toCall)}`, () => ctx.send({ type: toCall >= stack ? 'allin' : 'call' }), 'on') : btn('Check', () => ctx.send({ type: 'check' }), 'on')));
      if (stack > toCall) el.append(h('div', { class: 'raisebox' },
        h('input', { type: 'range', class: 'slider', min: minTo, max: maxTo, step: st.ante, value: S.to, oninput: e => { S.to = +e.target.value; lab.textContent = fmt(S.to); } }),
        btn(h('span', null, st.cur > 0 ? 'Raise to ' : 'Bet ', lab), () => ctx.send(S.to >= maxTo ? { type: 'allin' } : { type: 'raise', to: S.to }), 'primary')));
    }
    if (st.phase === 'result' && !st.done) {
      const row = h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary'));
      if (st.rebuys && st.stacks[me] === 0) row.append(btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn'));
      el.append(row);
    }
    el.append(h('div', { class: 'muted center small' }, `Hand ${st.handNo} · Ante ${fmt(st.ante)}`));
    el.append(logEl(st.log));
  }
};
