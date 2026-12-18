import { h, btn, cardEl, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';
import { SUITS, range } from '../cards.js';
import { best, HAND_NAMES, live, canAct, nextSeat, startRound, post, betAction, endRound, payout, preflopStrength, equity } from '../poker.js';
import { ring, fmt, chipTag } from '../casino.js';

const STREETS = ['pre', 'flop', 'turn', 'river'];
function freshDeck() { const d = []; for (const s of SUITS) for (const r of range(2, 14)) d.push({ r, s }); return shuffle(d); }

function newHand(st) {
  const seated = st.p.map((_, i) => i).filter(i => st.stacks[i] > 0);
  if (seated.length < 2) {
    if (st.rebuys && st.p.some((p, i) => !p.bot && !st.stacks[i])) fail('Waiting for a busted player to rebuy');
    st.done = { w: seated }; say(st, `${st.p[seated[0]].name} wins the table!`); return;
  }
  st.handNo++;
  if (st.rise && st.handNo > 1 && (st.handNo - 1) % st.rise === 0) { st.bigBlind *= 2; st.smallBlind = st.bigBlind / 2; say(st, `Blinds go up to ${fmt(st.smallBlind)}/${fmt(st.bigBlind)}`); }
  st.button = nextSeat(st, st.button, s => st.stacks[s] > 0);
  st.deck = freshDeck();
  st.inHand = st.p.map((_, i) => st.stacks[i] > 0);
  st.folded = st.p.map(() => false); st.allin = st.p.map(() => false);
  st.bet = st.p.map(() => 0); st.put = st.p.map(() => 0);
  st.hole = st.p.map((_, i) => st.inHand[i] ? [st.deck.pop(), st.deck.pop()] : []);
  st.board = []; st.result = null; st.street = 'pre'; st.raised = false;
  const sb = seated.length === 2 ? st.button : nextSeat(st, st.button, s => st.inHand[s]);
  const bb = nextSeat(st, sb, s => st.inHand[s]);
  post(st, sb, st.smallBlind); post(st, bb, st.bigBlind);
  st.sb = sb; st.bb = bb;
  st.cur = st.bigBlind; st.minRaise = st.bigBlind;
  startRound(st, nextSeat(st, bb, s => st.inHand[s]));
  const actors = st.p.map((_, i) => i).filter(i => canAct(st, i));
  if (!actors.length || (actors.length === 1 && st.bet[actors[0]] >= st.cur)) runOut(st); // blinds put everyone all in
}
function nextStreet(st) {
  endRound(st);
  if (live(st).length <= 1) return showdown(st);
  if (st.street === 'river') return showdown(st);
  st.street = STREETS[STREETS.indexOf(st.street) + 1];
  st.deck.pop(); // burn
  const n = st.street === 'flop' ? 3 : 1;
  for (let k = 0; k < n; k++) st.board.push(st.deck.pop());
  if (st.p.filter((_, i) => canAct(st, i)).length < 2) return nextStreet(st); // nobody left to bet: run it out
  startRound(st, nextSeat(st, st.button, s => canAct(st, s)));
}
function runOut(st) { while (st.street !== 'river' && live(st).length > 1) { st.street = STREETS[STREETS.indexOf(st.street) + 1]; st.deck.pop(); const n = st.street === 'flop' ? 3 : 1; for (let k = 0; k < n; k++) st.board.push(st.deck.pop()); } showdown(st); }
const cmpRank = (a, b) => { for (let k = 0; k < Math.max(a.length, b.length); k++) { const d = (a[k] || 0) - (b[k] || 0); if (d) return d; } return 0; };
// Godlike: deal the rest of the board from the real deck order and see who actually wins
function godSees(st, seat) {
  const d = st.deck.slice(), b = st.board.slice();
  while (b.length < 5) { d.pop(); const n = b.length === 0 ? 3 : 1; for (let k = 0; k < n; k++) b.push(d.pop()); }
  const mine = best([...st.hole[seat], ...b]).rank;
  return live(st).every(i => i === seat || cmpRank(mine, best([...st.hole[i], ...b]).rank) >= 0);
}
// Expert: tight on calls, firm with strong hands (tuned by bot-vs-bot matches)
let EXPERT = { big: 0.78, mid: 0.65, often: 0.5, bluff: 0.02, slack: 0.25 };
export const _tune = v => { EXPERT = v; };
function showdown(st) {
  const players = live(st);
  const shown = players.length > 1 ? players : [];
  const ranks = {};
  for (const i of players) ranks[i] = best([...st.hole[i], ...st.board]);
  const pots = payout(st, i => ranks[i].rank);
  const top = pots[0]?.win[0];
  st.result = { five: shown.length && top != null ? ranks[top].cards : null, shown, names: Object.fromEntries(players.map(i => [i, players.length > 1 ? HAND_NAMES[ranks[i].rank[0]] : ''])), pots };
  for (const pt of pots) say(st, `${pt.win.map(i => st.p[i].name).join(' & ')} win${pt.win.length > 1 ? '' : 's'} ${fmt(pt.amount)}${pt.side ? ' (side pot)' : ''}${players.length > 1 ? ' with ' + HAND_NAMES[ranks[pt.win[0]].rank[0]].toLowerCase() : ''}`);
  st.street = 'result'; st.turn = -1;
  const alive = st.p.map((_, i) => i).filter(i => st.stacks[i] > 0);
  if (alive.length < 2 && !st.rebuys) { st.done = { w: alive }; say(st, `${st.p[alive[0]].name} wins the table!`); }
}

export default {
  meta: { levels: true, id: 'holdem', name: "Texas Hold'em", min: 2, max: 6, hidden: true, blurb: 'No-limit poker with blinds and side pots. Play chips only.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000], ['10,000', 10000]] },
      { key: 'blinds', label: 'Blinds', def: 10, choices: [['5/10', 10], ['10/20', 20], ['25/50', 50]] },
      { key: 'rebuys', label: 'Rebuys', def: true, choices: [['On', true], ['Off', false]] },
      { key: 'rise', label: 'Rising blinds', def: 0, choices: [['Off', 0], ['Every 10 hands', 10], ['Every 5 hands', 5]] }],
    rules: 'Everyone gets two private cards. Five shared cards come out in stages: the <b>flop</b> (3), the <b>turn</b> and the <b>river</b>. A betting round happens before each stage and after the river. Make the best five-card hand from your two cards and the five on the table.<br><br>The two players after the dealer button post the <b>blinds</b>. On your turn: <b>fold</b>, <b>check</b> (if nothing to call), <b>call</b>, or <b>raise</b> (no limit). Go all in and you can only win what you matched from each player; the rest becomes a <b>side pot</b>.<br><br>Hands, best first: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. <b>Rising blinds</b> (option) double every 5 or 10 hands, like a tournament. Play chips only, no real money.' },
  setup(p, opts) {
    const chips = opts.chips || 1000, big = opts.blinds || 10;
    const st = { p, rise: opts.rise || 0, stacks: p.map(() => chips), start: chips, bigBlind: big, smallBlind: big / 2, button: p.length - 1, handNo: 0, rebuys: opts.rebuys !== false, log: [], done: null };
    newHand(st);
    return st;
  },
  view(st, seat) {
    const v = { ...st, deck: null };
    v.hole = st.hole.map((hd, i) => i === seat || st.result?.shown.includes(i) ? hd : hd.length ? [null, null] : []);
    return v;
  },
  turn: st => st.done ? [] : st.street === 'result' ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (a.type === 'rebuy') { if (!st.rebuys) fail('Rebuys are off'); if (st.stacks[seat] > 0) fail('You still have chips'); if (st.street !== 'result') fail('Wait for the hand to finish'); st.stacks[seat] = st.start; say(st, `${st.p[seat].name} rebuys for ${fmt(st.start)}`); return; }
    if (st.street === 'result') { if (a.type !== 'next') fail('Hand over'); newHand(st); return; }
    if (betAction(st, seat, a)) nextStreet(st);
  },
  bot(st, seat) {
    if (st.street === 'result') return { type: 'next' };
    const toCall = st.cur - st.bet[seat], pot = st.put.reduce((a, b) => a + b, 0);
    const opp = live(st).length - 1, lv = st.p[seat].level || 2;
    const stack = st.stacks[seat];
    const raiseTo = mult => Math.min(st.bet[seat] + stack, Math.max(st.cur + st.minRaise, st.cur + Math.round((pot * mult) / st.bigBlind) * st.bigBlind));
    const raise = mult => { const to = raiseTo(mult); return to >= st.bet[seat] + stack ? { type: 'allin' } : { type: 'raise', to }; };
    const canRaise = st.bet[seat] + stack > st.cur;
    const callOrAll = () => toCall >= stack ? { type: 'allin' } : { type: 'call' };
    if (lv === 1) { const r = Math.random(); return toCall === 0 ? (r < 0.15 && canRaise ? raise(0.5) : { type: 'check' }) : r < 0.12 ? { type: 'fold' } : r < 0.25 && canRaise ? raise(0.5) : callOrAll(); }
    if (lv === 5) {   // Godlike knows how the hand ends
      if (godSees(st, seat)) return canRaise ? (st.street === 'river' || Math.random() < 0.4 ? raise(1.2) : raise(0.7)) : toCall ? callOrAll() : { type: 'check' };
      return toCall === 0 ? { type: 'check' } : { type: 'fold' };
    }
    let e = st.board.length ? equity(st.hole[seat], st.board, Math.min(opp, 3), lv === 4 ? 400 : 120) : Math.max(0.05, preflopStrength(st.hole[seat]) - 0.08 * (opp - 1));
    e += (Math.random() - 0.5) * ({ 2: 0.3, 3: 0.12, 4: 0.04 }[lv] ?? 0.12);
    const odds = toCall / (pot + toCall || 1);
    // style by level: Normal is timid (calls less, rarely raises); Hard is the old bot; Expert presses its edges and bluffs
    const S = { 2: { big: 0.9, mid: 0.78, often: 0.2, bluff: 0, slack: -0.12 }, 3: { big: 0.8, mid: 0.62, often: 0.6, bluff: 0.06, slack: 0.05 }, 4: EXPERT }[lv] || { big: 0.8, mid: 0.62, often: 0.6, bluff: 0.06, slack: 0.05 };
    if (e > S.big && canRaise) return raise(1);
    if (e > S.mid && canRaise && Math.random() < S.often) return raise(0.6);
    if (toCall === 0) return Math.random() < S.bluff && stack > st.bigBlind * 4 && canRaise ? raise(0.5) : { type: 'check' };
    if (e > odds + S.slack || (toCall <= st.bigBlind && e > 0.3)) return toCall >= stack ? { type: 'allin' } : { type: 'call' };
    return { type: 'fold' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, myTurn = !st.done && st.turn === me && st.street !== 'result';
    const pot = st.put.reduce((a, b) => a + b, 0);
    const five = st.street === 'result' ? st.result?.five : null;
    const mark = (el2, c) => { if (five && c) el2.classList.add(five.some(x => x.r === c.r && x.s === c.s) ? 'win5' : 'not5'); return el2; };
    const seatEl = i => {
      const out = !st.inHand[i], folded = st.folded[i];
      const hole = st.hole[i] || [];
      const win = st.result?.pots.some(p => p.win.includes(i));
      return h('div', { class: 'pseat' + (st.turn === i ? ' on' : '') + (folded || out ? ' out' : '') + (win ? ' win' : '') },
        h('div', { class: 'pcards' }, i === me ? null : hole.map((c, k) => mark(cardEl(c, { small: true, back: !c, k: `h-${st.handNo}-${i}-${k}`, from: 'deck', to: '', v: c ? 'up' : 'down', flip: true, deal: k * st.p.length + ((i - st.button - 1 + st.p.length) % st.p.length) }), c))),
        h('div', { class: 'pname' + (st.turn === i ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` } }, (i === me ? 'You' : st.p[i].name) + (i === st.button ? ' · D' : '')),
        h('div', { class: 'pstack', 'data-anchor': `seat-${i}` }, st.stacks[i] > 0 || st.inHand[i] ? h('span', { 'data-k': `stack-${i}`, 'data-num': st.stacks[i] }, fmt(st.stacks[i])) : 'BUST', st.allin[i] ? h('span', { class: 'tag warn' }, 'All in') : null),
        st.bet[i] ? h('span', { 'data-k': `bet-${i}`, 'data-to': 'pot', 'data-from': `seat-${i}` }, chipTag(st.bet[i])) : null,
        st.result?.names[i] && st.result.shown.includes(i) ? h('div', { class: 'small good' }, st.result.names[i]) : folded && st.inHand[i] ? h('div', { class: 'small muted' }, 'Folded') : null);
    };
    const center = h('div', null, h('div', { class: 'board5' }, Array.from({ length: 5 }, (_, k) => st.board[k] ? mark(cardEl(st.board[k], { small: true, k: `b-${st.handNo}-${k}`, from: 'deck', to: '', deal: k < 3 ? k : 0 }), st.board[k]) : h('div', { class: 'card small ghostc' }))),
      h('div', { class: 'pot', 'data-anchor': 'deck pot', 'data-sink': 'pot' }, 'Pot ', h('b', { 'data-k': 'pot', 'data-num': pot }, fmt(pot))));
    el.append(ring(st.p.length, me, seatEl, center));
    const mine = Array.isArray(st.hole[me]) && st.hole[me][0] ? st.hole[me] : null;
    let handName = '';
    if (mine && st.board.length >= 3) handName = HAND_NAMES[best([...mine, ...st.board]).rank[0]];
    el.append(h('div', { class: 'status' }, st.done ? `${st.p[st.done.w[0]].name} wins the table!` : st.street === 'result' ? (st.log.at(-1) || 'Hand over') : myTurn ? 'Your turn' : `${st.p[st.turn]?.name || ''} is thinking…`));
    if (mine) el.append(h('div', { class: 'row center' }, mine.map((c, k) => mark(cardEl(c, { k: `m-${st.handNo}-${k}`, from: 'deck', to: '', deal: k * st.p.length + ((me - st.button - 1 + st.p.length) % st.p.length) }), c)), handName ? h('span', { class: 'tag cy' }, handName) : null));
    if (myTurn) {
      const toCall = st.cur - st.bet[me], stack = st.stacks[me], maxTo = st.bet[me] + stack;
      const minTo = Math.min(maxTo, st.cur + st.minRaise);
      const S = ctx.store; if (S.hand !== st.handNo + st.street) { S.hand = st.handNo + st.street; S.to = minTo; }
      S.to = Math.max(minTo, Math.min(maxTo, S.to));
      el.append(h('div', { class: 'row center' },
        btn('Fold', () => ctx.send({ type: 'fold' }), 'danger'),
        toCall > 0 ? btn(toCall >= stack ? `All in ${fmt(stack)}` : `Call ${fmt(toCall)}`, () => ctx.send({ type: toCall >= stack ? 'allin' : 'call' }), 'on') : btn('Check', () => ctx.send({ type: 'check' }), 'on')));
      if (stack > toCall) {
        const presets = [['Min', minTo], ['½ pot', st.cur + Math.round(pot / 2)], ['Pot', st.cur + pot], ['All in', maxTo]];
        const slider = h('input', { type: 'range', class: 'slider', min: minTo, max: maxTo, step: st.smallBlind, value: S.to, oninput: e => { S.to = +e.target.value; lab.textContent = fmt(S.to); } });
        const lab = h('b', null, fmt(S.to));
        el.append(h('div', { class: 'raisebox' },
          h('div', { class: 'row' }, presets.map(([l, v]) => btn(l, () => { S.to = Math.max(minTo, Math.min(maxTo, v)); ctx.rerender(); }, 'small'))),
          slider,
          btn(h('span', null, st.cur > 0 ? 'Raise to ' : 'Bet ', lab), () => ctx.send(S.to >= maxTo ? { type: 'allin' } : { type: 'raise', to: S.to }), 'primary')));
      }
    }
    if (st.street === 'result' && !st.done) {
      const row = h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary'));
      if (st.rebuys && st.stacks[me] === 0) row.append(btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn'));
      el.append(row);
    }
    el.append(h('div', { class: 'muted center small' }, `Hand ${st.handNo} · Blinds ${fmt(st.smallBlind)}/${fmt(st.bigBlind)}` + (st.rise ? ` · up in ${st.rise - ((st.handNo - 1) % st.rise)}` : '')));
    el.append(logEl(st.log));
  }
};
