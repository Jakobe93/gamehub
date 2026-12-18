import { h, btn, dieEl, COLORS, logEl, modal } from '../ui.js';
import { uiIcon } from '../icons.js';
import { sfx } from '../sfx.js';
import { fail, say, rnd, shuffle } from '../engine.js';
import { die } from '../botkit.js';

// ---------- board ----------
const G = { br: '#8b5a2b', lb: '#7dd3fc', pk: '#f472b6', or: '#fb923c', rd: '#ef4444', ye: '#facc15', gr: '#22c55e', db: '#2563eb' };
const P = (name, g, price, rent, house) => ({ t: 'prop', name, g, price, rent, house });
const RR = name => ({ t: 'rr', name, price: 200 }), UT = name => ({ t: 'ut', name, price: 150 });
export const BOARD = [
  { t: 'go', name: 'GO' }, P('Mill Lane', 'br', 60, [2, 10, 30, 90, 160, 250], 50), { t: 'cc', name: 'Community' }, P('Cannery Rd', 'br', 60, [4, 20, 60, 180, 320, 450], 50), { t: 'tax', name: 'Income Tax', amt: 200 },
  RR('North Station'), P('Birch St', 'lb', 100, [6, 30, 90, 270, 400, 550], 50), { t: 'ch', name: 'Chance' }, P('Maple Ave', 'lb', 100, [6, 30, 90, 270, 400, 550], 50), P('Cedar Blvd', 'lb', 120, [8, 40, 100, 300, 450, 600], 50),
  { t: 'jail', name: 'Jail' }, P('Harbour Way', 'pk', 140, [10, 50, 150, 450, 625, 750], 100), UT('Power Co.'), P('Lighthouse Rd', 'pk', 140, [10, 50, 150, 450, 625, 750], 100), P('Pier St', 'pk', 160, [12, 60, 180, 500, 700, 900], 100),
  RR('East Line'), P('Market St', 'or', 180, [14, 70, 200, 550, 750, 950], 100), { t: 'cc', name: 'Community' }, P('Union Sq', 'or', 180, [14, 70, 200, 550, 750, 950], 100), P('Bakery Row', 'or', 200, [16, 80, 220, 600, 800, 1000], 100),
  { t: 'free', name: 'Free Parking' }, P('Theatre Ave', 'rd', 220, [18, 90, 250, 700, 875, 1050], 150), { t: 'ch', name: 'Chance' }, P('Gallery St', 'rd', 220, [18, 90, 250, 700, 875, 1050], 150), P('Opera Pl', 'rd', 240, [20, 100, 300, 750, 925, 1100], 150),
  RR('South Depot'), P('Sunset Blvd', 'ye', 260, [22, 110, 330, 800, 975, 1150], 150), P('Vista Dr', 'ye', 260, [22, 110, 330, 800, 975, 1150], 150), UT('Water Works'), P('Golden Way', 'ye', 280, [24, 120, 360, 850, 1025, 1200], 150),
  { t: 'gojail', name: 'Go to Jail' }, P('Parkside', 'gr', 300, [26, 130, 390, 900, 1100, 1275], 200), P('Garden Terr', 'gr', 300, [26, 130, 390, 900, 1100, 1275], 200), { t: 'cc', name: 'Community' }, P('Emerald Ave', 'gr', 320, [28, 150, 450, 1000, 1200, 1400], 200),
  RR('West Express'), { t: 'ch', name: 'Chance' }, P('Skyline Hts', 'db', 350, [35, 175, 500, 1100, 1300, 1500], 200), { t: 'tax', name: 'Luxury Tax', amt: 100 }, P('Summit Point', 'db', 400, [50, 200, 600, 1400, 1700, 2000], 200),
];
const OWNABLE = BOARD.map((b, i) => b.price ? i : -1).filter(i => i >= 0);
const GROUP = g => BOARD.map((b, i) => b.g === g ? i : -1).filter(i => i >= 0);

const CHANCE = [
  ['Advance to GO. Collect $200.', { to: 0 }], ['Advance to Opera Pl.', { to: 24 }], ['Advance to Harbour Way.', { to: 11 }], ['Take a trip to Summit Point.', { to: 39 }],
  ['Advance to the nearest station. Pay double rent if owned.', { near: 'rr' }], ['Advance to the nearest utility.', { near: 'ut' }], ['Bank pays you a dividend of $50.', { cash: 50 }],
  ['Get Out of Jail Free.', { card: 1 }], ['Go back 3 spaces.', { back: 3 }], ['Go to Jail.', { jail: 1 }], ['Repairs: $25 per house, $100 per hotel.', { repair: [25, 100] }],
  ['Speeding fine: $15.', { cash: -15 }], ['You\'ve been elected chairperson. Pay each player $50.', { each: -50 }], ['Your building loan matures. Collect $150.', { cash: 150 }]];
const COMMUNITY = [
  ['Advance to GO. Collect $200.', { to: 0 }], ['Bank error in your favour. Collect $200.', { cash: 200 }], ['Doctor\'s fee. Pay $50.', { cash: -50 }], ['Sale of stock: collect $50.', { cash: 50 }],
  ['Get Out of Jail Free.', { card: 1 }], ['Go to Jail.', { jail: 1 }], ['Holiday fund matures. Collect $100.', { cash: 100 }], ['Tax refund. Collect $20.', { cash: 20 }],
  ['It\'s your birthday! Collect $10 from every player.', { each: 10 }], ['Life insurance matures. Collect $100.', { cash: 100 }], ['Hospital fees. Pay $100.', { cash: -100 }],
  ['School fees. Pay $50.', { cash: -50 }], ['Street repairs: $40 per house, $115 per hotel.', { repair: [40, 115] }], ['You inherit $100.', { cash: 100 }]];

// ---------- helpers ----------
const owns = (st, seat) => OWNABLE.filter(i => st.own[i] === seat);
const fullGroup = (st, g, seat) => GROUP(g).every(i => st.own[i] === seat);
function rentFor(st, i, dice) {
  const b = BOARD[i], o = st.own[i];
  if (o == null || st.mort[i]) return 0;
  if (b.t === 'rr') return 25 * 2 ** (OWNABLE.filter(k => BOARD[k].t === 'rr' && st.own[k] === o).length - 1);
  if (b.t === 'ut') return (OWNABLE.filter(k => BOARD[k].t === 'ut' && st.own[k] === o).length === 2 ? 10 : 4) * dice;
  const n = st.houses[i];
  if (n) return b.rent[n];
  return fullGroup(st, b.g, o) ? b.rent[0] * 2 : b.rent[0];
}
export function netWorth(st, seat) {
  return st.cash[seat] + owns(st, seat).reduce((s, i) => s + (st.mort[i] ? BOARD[i].price / 2 : BOARD[i].price) + st.houses[i] * (BOARD[i].house || 0), 0);
}
const alive = st => st.p.map((_, i) => i).filter(i => !st.broke[i]);
function nextPlayer(st) { st.turnNo = (st.turnNo || 0) + 1; const n = st.p.length; let s = st.turn; do s = (s + 1) % n; while (st.broke[s]); st.turn = s; st.phase = 'roll'; st.dbl = 0; }
function canBuild(st, seat, i) {
  const b = BOARD[i];
  if (b.t !== 'prop' || st.own[i] !== seat || !fullGroup(st, b.g, seat)) return false;
  const grp = GROUP(b.g);
  if (grp.some(k => st.mort[k])) return false;
  return st.houses[i] < 5 && st.houses[i] === Math.min(...grp.map(k => st.houses[k])) && st.cash[seat] >= b.house;
}
function canSell(st, seat, i) { const b = BOARD[i]; return b.t === 'prop' && st.own[i] === seat && st.houses[i] > 0 && st.houses[i] === Math.max(...GROUP(b.g).map(k => st.houses[k])); }
function canMortgage(st, seat, i) { return st.own[i] === seat && !st.mort[i] && (BOARD[i].t !== 'prop' || GROUP(BOARD[i].g).every(k => !st.houses[k])); }

function charge(st, seat, amt, to, why) {
  // to: seat number or -1 for the bank
  if (st.cash[seat] >= amt) {
    st.cash[seat] -= amt; if (to >= 0) st.cash[to] += amt; else toPot(st, amt);
    say(st, `${st.p[seat].name} pays ${to >= 0 ? st.p[to].name + ' ' : ''}$${amt}${why ? ' (' + why + ')' : ''}`);
    return true;
  }
  st.debt = { amt, to, why, back: st.phase };
  st.phase = 'debt';
  say(st, `${st.p[seat].name} owes $${amt} and needs to raise cash!`);
  return false;
}
function toPot(st, amt) { if (st.rules.freepark) st.pot = (st.pot || 0) + amt; }
function goJail(st, seat) { st.walk = { seat, from: st.pos[seat], to: 10, id: (st.walk?.id || 0) + 1, jump: true }; st.pos[seat] = 10; st.jail[seat] = 1; st.dbl = 0; say(st, `${st.p[seat].name} goes to jail!`); }
function move(st, seat, to, passGo = true) {
  if (passGo && to < st.pos[seat]) {
    const pay = to === 0 && st.rules.godouble ? 400 : 200;
    st.cash[seat] += pay; say(st, `${st.p[seat].name} ${to === 0 ? 'lands on' : 'passes'} GO: +$${pay}`);
  }
  st.walk = { seat, from: st.pos[seat], to, id: (st.walk?.id || 0) + 1, jump: !passGo };
  st.pos[seat] = to;
}
function land(st, seat, dice, mult = 1) {
  const i = st.pos[seat], b = BOARD[i];
  if (b.price) {
    const o = st.own[i];
    if (o == null) { st.phase = 'buy'; return; }
    if (o !== seat && !st.mort[i]) { const r = rentFor(st, i, dice) * mult; if (!charge(st, seat, r, o, `rent on ${b.name}`)) return; }
  } else if (b.t === 'tax') { if (!charge(st, seat, b.amt, -1, b.name)) return; }
  else if (b.t === 'gojail') { goJail(st, seat); st.phase = 'end'; return; }
  else if (b.t === 'free' && st.rules.freepark && st.pot) { st.cash[seat] += st.pot; say(st, `${st.p[seat].name} collects the Free Parking pot: $${st.pot}`); st.pot = 0; }
  else if (b.t === 'ch' || b.t === 'cc') { drawCard(st, seat, b.t, dice); return; }
  afterLand(st);
}
function afterLand(st) { if (st.phase === 'debt' || st.phase === 'buy') return; st.phase = st.dbl && !st.jail[st.turn] ? 'roll' : 'end'; }
function drawCard(st, seat, kind, dice) {
  const pile = kind === 'ch' ? 'chDeck' : 'ccDeck', list = kind === 'ch' ? CHANCE : COMMUNITY;
  if (!st[pile].length) st[pile] = shuffle(list.map((_, i) => i));
  const [text, e] = list[st[pile].pop()];
  st.card = { kind, text, seat };
  say(st, `${st.p[seat].name} draws: ${text}`);
  if (e.to != null) { move(st, seat, e.to); land(st, seat, dice); return; }
  if (e.near) { let k = st.pos[seat]; do k = (k + 1) % 40; while (BOARD[k].t !== e.near); move(st, seat, k); land(st, seat, dice, e.near === 'rr' ? 2 : 1); return; }
  if (e.back) { const to = (st.pos[seat] + 37) % 40; st.walk = { seat, from: st.pos[seat], to, id: (st.walk?.id || 0) + 1, back: true }; st.pos[seat] = to; land(st, seat, dice); return; }
  if (e.jail) { goJail(st, seat); st.phase = 'end'; return; }
  if (e.card) { st.free[seat]++; afterLand(st); return; }
  if (e.cash > 0) { st.cash[seat] += e.cash; afterLand(st); return; }
  if (e.cash < 0) { if (charge(st, seat, -e.cash, -1, 'card')) afterLand(st); return; }
  if (e.each > 0) { for (const o of alive(st)) if (o !== seat) { const amt = Math.min(e.each, st.cash[o]); st.cash[o] -= amt; st.cash[seat] += amt; } afterLand(st); return; }
  if (e.each < 0) { const others = alive(st).filter(o => o !== seat); const tot = -e.each * others.length; if (charge(st, seat, tot, -1, 'paid players')) { others.forEach(o => st.cash[o] += -e.each); afterLand(st); } else st.debt.split = others; return; }
  if (e.repair) { const hs = owns(st, seat).reduce((s, i) => s + (st.houses[i] === 5 ? e.repair[1] : st.houses[i] * e.repair[0]), 0); if (!hs || charge(st, seat, hs, -1, 'repairs')) afterLand(st); return; }
}
function bankrupt(st, seat, to) {
  say(st, `${st.p[seat].name} goes bankrupt!`);
  for (const i of owns(st, seat)) {
    st.houses[i] = 0;
    if (to >= 0) st.own[i] = to; else { st.own[i] = null; st.mort[i] = false; }
  }
  if (to >= 0) { st.cash[to] += st.cash[seat]; st.free[to] += st.free[seat]; }
  st.cash[seat] = 0; st.free[seat] = 0; st.broke[seat] = true; st.debt = null;
  const left = alive(st);
  if (left.length === 1) { st.done = { w: left }; say(st, `${st.p[left[0]].name} owns the town!`); return; }
  if (st.trade && (st.trade.from === seat || st.trade.to === seat)) st.trade = null;
  nextPlayer(st);
}
const tradeValue = (st, props, cash) => props.reduce((s, i) => s + BOARD[i].price * (st.mort[i] ? 0.5 : 1), 0) + cash;

// ---------- game ----------
export default {
  meta: { levels: true, id: 'landlord', name: 'Landlord', min: 2, max: 6, botDelay: 1100, blurb: 'Buy streets, build houses, bankrupt your friends.',
    rules: 'Roll and move around the board. Buy unowned properties you land on (or skip them). Land on someone else\'s and you pay rent. Own a whole <b>color group</b> to double the rent and build houses evenly, up to a hotel. Stations pay more the more you own; utilities pay a multiple of the dice.<br><br>Doubles roll again, and three doubles in a row sends you to jail. In jail, pay $50, use a card, or try for doubles (you pay automatically on the third try). Pass GO for $200.<br><br>Tap any property to build, sell or mortgage it. Use <b>Trade</b> to swap properties and cash. Can\'t pay? Sell houses and mortgage to raise cash, or go bankrupt. Last player standing wins, or the host can end early: highest net worth wins.<br><br><b>Auctions</b> (on by default): skip a property and everyone bids on it, going round until one bidder is left.<br><b>Free Parking jackpot</b> (house rule): taxes and fees go into a pot that whoever lands on Free Parking takes.<br><b>$400 on GO</b> (house rule): land exactly on GO to collect double.',
    options: [
      { key: 'auction', label: 'Auctions', def: true, choices: [['On', true], ['Off', false]] },
      { key: 'freepark', label: 'Free Parking jackpot', def: false, choices: [['Off', false], ['On', true]] },
      { key: 'godouble', label: '$400 for landing on GO', def: false, choices: [['Off', false], ['On', true]] },
      { key: 'cash', label: 'Starting cash', def: 1500, choices: [['$1,500', 1500], ['$2,500', 2500]] },
    ] },
  setup(p, opts = {}) {
    const rules = { auction: opts.auction !== false, freepark: !!opts.freepark, godouble: !!opts.godouble };
    return { p, rules, pot: 0, auc: null, cash: p.map(() => opts.cash || 1500), pos: p.map(() => 0), jail: p.map(() => 0), free: p.map(() => 0), broke: p.map(() => false),
      own: Array(40).fill(null), houses: Array(40).fill(0), mort: Array(40).fill(false), turn: 0, phase: 'roll', dice: [1, 1], dbl: 0,
      chDeck: [], ccDeck: [], card: null, debt: null, trade: null, log: [], done: null, rollId: 0 };
  },
  view(st) { const v = { ...st }; delete v.chDeck; delete v.ccDeck; delete v.future; return v; },
  turn(st) { if (st.done) return []; if (st.trade) return [st.trade.to]; if (st.auc) return [st.auc.turn]; return [st.turn]; },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (a.type === 'endgame') {
      const w = alive(st).map(i => [i, netWorth(st, i)]).sort((x, y) => y[1] - x[1]);
      st.done = { w: [w[0][0]], early: true }; say(st, `Game ended. ${st.p[w[0][0]].name} is richest with $${w[0][1]}.`); return;
    }
    if (st.auc) {
      const A = st.auc;
      if (seat !== A.turn) fail('Waiting for the auction');
      if (a.type === 'bid') {
        const amt = a.amt | 0;
        if (amt <= A.bid) fail(`Bid more than $${A.bid}`);
        if (amt > st.cash[seat]) fail('You don\'t have that much');
        A.bid = amt; A.high = seat; say(st, `${st.p[seat].name} bids $${amt}`);
      } else if (a.type === 'pass') { A.in = A.in.filter(s => s !== seat); say(st, `${st.p[seat].name} drops out`); }
      else fail('Bid or pass');
      if (A.in.length === 0 || (A.in.length === 1 && A.high === A.in[0])) {
        const i = A.i;
        if (A.high != null) { st.cash[A.high] -= A.bid; st.own[i] = A.high; say(st, `${st.p[A.high].name} wins ${BOARD[i].name} for $${A.bid}`); }
        else say(st, `Nobody wanted ${BOARD[i].name}`);
        st.auc = null; st.phase = 'x'; afterLand(st); return;
      }
      const o = A.order, k = o.indexOf(seat);
      for (let j = 1; j <= o.length; j++) { const t = o[(k + j) % o.length]; if (A.in.includes(t)) { A.turn = t; break; } }
      return;
    }
    // trade responses
    if (st.trade) {
      if (seat !== st.trade.to) fail('Waiting for a trade answer');
      const t = st.trade; st.trade = null;
      if (a.type !== 'accept') { say(st, `${st.p[t.to].name} declines the trade`); return; }
      if (st.cash[t.from] < t.give || st.cash[t.to] < t.get) { say(st, 'Trade failed: not enough cash'); return; }
      if (t.mine.some(i => st.own[i] !== t.from) || t.theirs.some(i => st.own[i] !== t.to)) { say(st, 'Trade failed: properties changed'); return; }
      t.mine.forEach(i => st.own[i] = t.to); t.theirs.forEach(i => st.own[i] = t.from);
      st.cash[t.from] += t.get - t.give; st.cash[t.to] += t.give - t.get;
      say(st, `${st.p[t.from].name} and ${st.p[t.to].name} make a trade`);
      return;
    }
    if (seat !== st.turn) fail('Not your turn');
    const me = seat;
    switch (a.type) {
      case 'roll': {
        if (st.phase !== 'roll') fail('You can\'t roll now');
        st.card = null;
        const d = [die(st), die(st)], dbl = d[0] === d[1], sum = d[0] + d[1];   // from the hidden dice queue (Godlike reads it)
        st.dice = d; st.rollId++;
        if (st.jail[me]) {
          if (dbl) { st.jail[me] = 0; say(st, `${st.p[me].name} rolls doubles and walks free!`); st.dbl = 0; move(st, me, (st.pos[me] + sum) % 40); land(st, me, sum); if (st.phase === 'roll') st.phase = 'end'; return; }
          st.jail[me]++;
          if (st.jail[me] > 3) { st.jail[me] = 0; if (!charge(st, me, 50, -1, 'jail fine')) { st.debt.after = { move: sum }; return; } move(st, me, (st.pos[me] + sum) % 40); land(st, me, sum); if (st.phase === 'roll') st.phase = 'end'; return; }
          say(st, `${st.p[me].name} stays in jail`); st.phase = 'end'; return;
        }
        if (dbl) { st.dbl++; if (st.dbl === 3) { goJail(st, me); st.phase = 'end'; return; } } else st.dbl = 0;
        move(st, me, (st.pos[me] + sum) % 40);
        land(st, me, sum);
        return;
      }
      case 'payjail': if (!st.jail[me] || st.phase !== 'roll') fail('Not in jail'); if (st.cash[me] < 50) fail('Not enough cash'); st.cash[me] -= 50; toPot(st, 50); st.jail[me] = 0; say(st, `${st.p[me].name} pays $50 to get out`); return;
      case 'usecard': if (!st.jail[me] || !st.free[me] || st.phase !== 'roll') fail('No card to use'); st.free[me]--; st.jail[me] = 0; say(st, `${st.p[me].name} uses a Get Out of Jail Free card`); return;
      case 'buy': {
        if (st.phase !== 'buy') fail('Nothing to buy');
        const i = st.pos[me];
        if (st.cash[me] < BOARD[i].price) fail('Not enough cash');
        st.cash[me] -= BOARD[i].price; st.own[i] = me; say(st, `${st.p[me].name} buys ${BOARD[i].name} for $${BOARD[i].price}`);
        st.phase = 'x'; afterLand(st); return;
      }
      case 'skip': {
        if (st.phase !== 'buy') fail('Nothing to skip');
        const bidders = alive(st);
        if (st.rules.auction && bidders.length > 1) {
          const order = bidders.map((_, k) => bidders[(bidders.indexOf(me) + 1 + k) % bidders.length]);
          st.auc = { i: st.pos[me], bid: 0, high: null, in: order, order, turn: order[0] }; st.phase = 'auction';
          say(st, `${BOARD[st.pos[me]].name} goes to auction`); return;
        }
        st.phase = 'x'; afterLand(st); return;
      }
      case 'end': if (st.phase !== 'end') fail(st.phase === 'roll' ? 'Roll first' : 'Finish your move'); nextPlayer(st); return;
      case 'build': if (!canBuild(st, me, a.i)) fail('Can\'t build there'); st.cash[me] -= BOARD[a.i].house; st.houses[a.i]++; say(st, `${st.p[me].name} builds on ${BOARD[a.i].name}`); return;
      case 'sell': if (!canSell(st, me, a.i)) fail('Sell evenly, starting with the most built'); st.houses[a.i]--; st.cash[me] += BOARD[a.i].house / 2; return;
      case 'mortgage': if (!canMortgage(st, me, a.i)) fail('Can\'t mortgage (sell its group\'s houses first)'); st.mort[a.i] = true; st.cash[me] += BOARD[a.i].price / 2; say(st, `${st.p[me].name} mortgages ${BOARD[a.i].name}`); return;
      case 'unmortgage': { if (st.own[a.i] !== me || !st.mort[a.i]) fail('Not mortgaged'); const c = Math.ceil(BOARD[a.i].price * 0.55); if (st.cash[me] < c) fail('Not enough cash'); st.cash[me] -= c; st.mort[a.i] = false; return; }
      case 'pay': {
        if (st.phase !== 'debt') fail('No debt');
        const d = st.debt; if (st.cash[me] < d.amt) fail(`You need $${d.amt}`);
        st.cash[me] -= d.amt; if (d.to >= 0) st.cash[d.to] += d.amt; else if (!d.split) toPot(st, d.amt);
        (d.split || []).forEach(o => st.cash[o] += d.amt / d.split.length);
        say(st, `${st.p[me].name} pays $${d.amt}`);
        st.debt = null; st.phase = 'x';
        if (d.after?.move) { move(st, me, (st.pos[me] + d.after.move) % 40); land(st, me, d.after.move); return; }
        afterLand(st);
        return;
      }
      case 'bankrupt': if (st.phase !== 'debt') fail('You\'re not in debt'); bankrupt(st, me, st.debt.to); return;
      case 'trade': {
        if (st.phase === 'debt') fail('Settle your debt first');
        const to = a.to | 0;
        if (to === me || st.broke[to] || to < 0 || to >= st.p.length) fail('Pick a player');
        const mine = (a.mine || []).filter(i => st.own[i] === me && !st.houses[i]), theirs = (a.theirs || []).filter(i => st.own[i] === to && !st.houses[i]);
        const give = Math.max(0, a.give | 0), get = Math.max(0, a.get | 0);
        if (!mine.length && !theirs.length && !give && !get) fail('Empty trade');
        if (give > st.cash[me]) fail('You don\'t have that much');
        st.trade = { from: me, to, mine, theirs, give, get }; st.offered = st.turnNo;
        say(st, `${st.p[me].name} offers ${st.p[to].name} a trade`);
        return;
      }
    }
    fail('Unknown action');
  },
  // levels: Easy buys on a coin flip and never builds; Normal hoards cash; Hard is the old bot;
  // Expert buys and builds hard; Godlike also reads the dice and builds on exactly the street the next player is about to land on
  bot(st, seat) {
    const lv = st.p[seat].level || 2, R = { 1: { buy: 0, build: 1e9, trade: false }, 2: { buy: 300, build: 600, trade: false }, 3: { buy: null, build: 250, trade: true }, 4: { buy: 40, build: 120, trade: true }, 5: { buy: 40, build: 100, trade: true } }[lv];
    if (lv === 1 && st.phase === 'buy' && !st.auc && !st.trade) return { type: Math.random() < 0.5 && st.cash[seat] >= BOARD[st.pos[seat]].price ? 'buy' : 'skip' };
    if (lv === 1 && st.trade) return { type: Math.random() < 0.5 ? 'accept' : 'decline' };
    if (lv !== 3 && !st.auc && !st.trade && st.phase === 'buy') { const b = BOARD[st.pos[seat]]; return { type: st.cash[seat] - b.price >= R.buy ? 'buy' : 'skip' }; }
    if (lv === 5 && !st.auc && !st.trade && st.phase !== 'roll' && st.phase !== 'buy' && st.phase !== 'debt') {
      // where will the next player land? (two dice from the queue)
      const nx = st.p.findIndex((_, k) => k > seat && !st.broke[k]) >= 0 ? st.p.findIndex((_, k) => k > seat && !st.broke[k]) : st.p.findIndex(( _, k) => !st.broke[k] && k !== seat);
      const q = Array.isArray(st.future) ? st.future : [];
      if (nx >= 0 && q.length >= 2 && !st.jail[nx]) {
        const spot = (st.pos[nx] + q[0] + q[1]) % 40;
        if (st.own[spot] === seat && canBuild(st, seat, spot) && st.cash[seat] - BOARD[spot].house > 60) return { type: 'build', i: spot };
      }
    }
    if (lv !== 3 && !st.auc && !st.trade && st.phase !== 'roll' && st.phase !== 'buy' && st.phase !== 'debt') {
      const props = owns(st, seat), cash = st.cash[seat];
      const b = props.filter(i => canBuild(st, seat, i) && cash - BOARD[i].house > R.build).sort((x, y) => st.houses[x] - st.houses[y])[0];
      if (b != null) return { type: 'build', i: b };
      if (!R.trade) { const um = props.find(i => st.mort[i] && cash - BOARD[i].price * 0.55 > 500); return um != null ? { type: 'unmortgage', i: um } : { type: 'end' }; }
    }
    return this.oldBot(st, seat);
  },
  oldBot(st, seat) {
    if (st.auc) {
      const A = st.auc, i = A.i, b = BOARD[i];
      const grp = b.g ? GROUP(b.g) : [];
      const completes = b.g && grp.every(k => k === i || st.own[k] === seat);
      const blocks = b.g && st.p.some((_, o) => o !== seat && grp.every(k => k === i || st.own[k] === o));
      const worth = Math.round(b.price * (completes ? 1.7 : blocks ? 1.4 : 0.95 + Math.random() * 0.2));
      const next = A.bid + (A.bid < 100 ? 10 : 20);
      if (A.high === seat || next > worth || next > st.cash[seat] - 60) return { type: 'pass' };
      return { type: 'bid', amt: next };
    }
    if (st.trade) {
      const t = st.trade;
      const gain = tradeValue(st, t.mine, t.give), loss = tradeValue(st, t.theirs, t.get);
      const completes = t.mine.some(i => BOARD[i].g && GROUP(BOARD[i].g).every(k => k === i || st.own[k] === seat));
      const breaks = t.theirs.some(i => BOARD[i].g && GROUP(BOARD[i].g).every(k => k === i || st.own[k] === t.from));
      const hard = (st.p[seat].level || 2) >= 4;   // Expert and Godlike never hand someone a full set cheaply
      const givesSet = t.theirs.some(i => BOARD[i].g && GROUP(BOARD[i].g).every(k => k === i || st.own[k] === t.from));
      if (hard && givesSet && gain < loss * 2.5) return { type: 'decline' };
      return { type: gain > loss * 1.25 + (breaks ? 400 : 0) - (completes ? 300 : 0) ? 'accept' : 'decline' };
    }
    const cash = st.cash[seat];
    if (st.phase === 'debt') {
      const props = owns(st, seat);
      const sell = props.find(i => canSell(st, seat, i)); if (sell != null) return { type: 'sell', i: sell };
      const m = props.filter(i => canMortgage(st, seat, i)).sort((a, b) => BOARD[a].price - BOARD[b].price)[0]; if (m != null && cash < st.debt.amt) return { type: 'mortgage', i: m };
      return cash >= st.debt.amt ? { type: 'pay' } : { type: 'bankrupt' };
    }
    if (st.phase === 'buy') { const b = BOARD[st.pos[seat]]; return { type: cash - b.price >= (cash > 600 ? 50 : 150) ? 'buy' : 'skip' }; }
    if (st.phase === 'roll') {
      if (st.jail[seat] && st.free[seat]) return { type: 'usecard' };
      if (st.jail[seat] && cash > 400 && OWNABLE.filter(i => st.own[i] == null).length > 8) return { type: 'payjail' };
      return { type: 'roll' };
    }
    // end of turn: unmortgage, build, then end
    const props = owns(st, seat);
    const um = props.find(i => st.mort[i] && cash - BOARD[i].price * 0.55 > 500); if (um != null) return { type: 'unmortgage', i: um };
    const b = props.filter(i => canBuild(st, seat, i) && cash - BOARD[i].house > 250).sort((x, y) => st.houses[x] - st.houses[y])[0];
    if (b != null) return { type: 'build', i: b };
    // try to complete a color group by buying the missing street (once per turn)
    if (st.offered !== st.turnNo) {
      for (const g of Object.keys(G)) {
        const grp = GROUP(g), missing = grp.filter(k => st.own[k] !== seat);
        if (missing.length !== 1 || !grp.some(k => st.own[k] === seat)) continue;
        const k = missing[0], o = st.own[k];
        if (o == null || st.broke[o] || st.houses[k]) continue;
        const offer = Math.min(cash - ((st.p[seat].level || 2) >= 4 ? 60 : 150), Math.round(BOARD[k].price * ((st.p[seat].level || 2) >= 4 ? 3.6 : 2.6) + 150));   // Expert and Godlike pay up to finish a set
        if (offer > BOARD[k].price * 1.8) return { type: 'trade', to: o, mine: [], theirs: [k], give: offer, get: 0 };
      }
    }
    return { type: 'end' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, S = ctx.store;
    const myTurn = !st.done && !st.trade && !st.auc && st.turn === me;
    if (S.big == null) S.big = typeof innerWidth === 'number' && innerWidth < 700;
    // money strip
    el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.turn === i && !st.done ? ' active' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
      h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (st.jail[i] ? ' · jail' : '') + (st.free[i] ? ' · free card' : '')),
      h('div', { class: 'sval', 'data-k': `cash-${i}`, 'data-num': st.broke[i] ? null : st.cash[i], 'data-prefix': '$' }, st.broke[i] ? 'out' : `$${st.cash[i]}`)))));

    // ---- board ----
    const board = h('div', { class: 'll' });
    const coord = i => i <= 10 ? [10 - i, 10] : i <= 20 ? [0, 20 - i] : i <= 30 ? [i - 20, 0] : [10, i - 30];
    const ICON = { rr: 'rr', ch: 'chance', cc: 'chest', tax: 'tax', go: 'go', jail: 'jail', free: 'park', gojail: 'gojail' };
    const short = { go: 'GO', jail: 'Jail', free: 'Free Parking', gojail: 'Go to Jail', ch: 'Chance', cc: 'Community' };
    BOARD.forEach((b, i) => {
      const [x, y] = coord(i), side = i % 10 === 0 ? 'c' : i < 10 ? 'b' : i < 20 ? 'l' : i < 30 ? 't' : 'r';
      const o = st.own[i];
      const icon = b.t === 'ut' ? (b.name.startsWith('Power') ? 'power' : 'water') : ICON[b.t];
      const sq = h('div', {
        class: `lsq s-${side} t-${b.t}` + (st.mort[i] ? ' mort' : '') + (S.sel === i ? ' on' : '') + (st.auc?.i === i ? ' auc' : ''),
        style: { gridColumn: x + 1, gridRow: y + 1 }, 'data-sq': i, onclick: () => { S.sel = S.sel === i ? null : i; ctx.rerender(); }
      },
        b.g ? h('div', { class: 'band', style: { background: G[b.g] } }, st.houses[i] === 5 ? h('i', { class: 'hotel' }) : Array.from({ length: st.houses[i] }, () => h('i', { class: 'house' }))) : null,
        h('div', { class: 'lbody' },
          icon ? h('div', { class: 'lic' }, uiIcon(icon)) : null,
          h('div', { class: 'lname' }, short[b.t] || b.name),
          b.price ? h('div', { class: 'lprice' }, `$${b.price}`) : b.t === 'tax' ? h('div', { class: 'lprice' }, `Pay $${b.amt}`) : b.t === 'go' ? h('div', { class: 'lprice' }, `Collect $${st.rules?.godouble ? '200 / 400' : 200}`) : null,
          b.t === 'free' && st.rules?.freepark ? h('div', { class: 'lprice pot', 'data-k': 'pot', 'data-num': st.pot || 0, 'data-prefix': '$' }, `$${st.pot || 0}`) : null),
        o != null ? h('div', { class: 'lown', style: { background: COLORS[o] } }) : null,
        h('div', { class: 'tkns' }, st.p.map((p, s) => !st.broke[s] && st.pos[s] === i ? h('i', { class: 'tkn', style: { background: COLORS[s] }, 'data-tok': s }, p.name.split(' ').pop()[0]) : null)));
      board.append(sq);
    });
    // centre: logo, card decks, dice, last card
    const fresh = S.rid !== st.rollId; S.rid = st.rollId;
    board.append(h('div', { class: 'lcenter' },
      h('div', { class: 'llogo' }, 'LANDLORD'),
      h('div', { class: 'ldeck ch' }, uiIcon('chance'), h('span', null, 'Chance')),
      h('div', { class: 'ldeck cc' }, uiIcon('chest'), h('span', null, 'Community')),
      h('div', { class: 'dice-row' }, st.dice.map((v, k) => dieEl(v, { roll: fresh, k: 'die' + k }))),
      st.card ? h('div', { class: 'lcard ' + st.card.kind, 'data-k': 'card' + st.log.length, 'data-from': st.card.kind === 'ch' ? 'deck-ch' : 'deck-cc' }, h('b', null, st.card.kind === 'ch' ? 'Chance' : 'Community'), h('p', null, st.card.text)) : null));
    board.querySelector('.ldeck.ch').dataset.anchor = 'deck-ch'; board.querySelector('.ldeck.cc').dataset.anchor = 'deck-cc';
    const wrap = h('div', { class: 'll-wrap' + (S.big ? ' big' : '') }, board);
    el.append(wrap);
    el.append(h('div', { class: 'row center ll-tools' }, btn(S.big ? 'Fit board to screen' : 'Bigger board', () => { S.big = !S.big; S.scrolled = null; ctx.rerender(); }, 'ghost small')));
    requestAnimationFrame(() => afterMount(wrap, st, S));

    // ---- controls under the board ----
    let status;
    if (st.done) status = `${st.p[st.done.w[0]].name} wins!`;
    else if (st.auc) status = st.auc.turn === me ? `Auction: your bid on ${BOARD[st.auc.i].name}` : `Auction: ${st.p[st.auc.turn].name} is bidding`;
    else if (st.trade) status = st.trade.to === me ? 'Trade offer for you!' : `${st.p[st.trade.to].name} is considering a trade`;
    else if (st.phase === 'debt') status = st.turn === me ? `You owe $${st.debt.amt}. Raise cash!` : `${st.p[st.turn].name} is raising cash`;
    else status = myTurn ? { roll: st.jail[me] ? 'You\'re in jail' : 'Your roll', buy: `Buy ${BOARD[st.pos[me]].name}?`, end: 'Build, trade, or end your turn' }[st.phase] || 'Your turn' : `${st.p[st.turn].name}'s turn`;
    el.append(h('div', { class: 'status' }, status));
    const acts = h('div', { class: 'row center' });
    if (myTurn) {
      if (st.phase === 'roll') {
        acts.append(btn(st.jail[me] ? 'Roll for doubles' : st.dbl ? 'Roll again (doubles!)' : 'Roll', () => ctx.send({ type: 'roll' }), 'primary'));
        if (st.jail[me]) { acts.append(btn('Pay $50', () => ctx.send({ type: 'payjail' }), 'small', st.cash[me] < 50)); if (st.free[me]) acts.append(btn('Use card', () => ctx.send({ type: 'usecard' }), 'small')); }
      }
      if (st.phase === 'buy') { const b = BOARD[st.pos[me]]; acts.append(btn(`Buy $${b.price}`, () => ctx.send({ type: 'buy' }), 'primary', st.cash[me] < b.price), btn(st.rules?.auction && alive(st).length > 1 ? 'Auction it' : 'Skip', () => ctx.send({ type: 'skip' }), 'ghost')); }
      if (st.phase === 'end') acts.append(btn('End turn', () => ctx.send({ type: 'end' }), 'primary'));
      if (st.phase === 'debt') acts.append(btn(`Pay $${st.debt.amt}`, () => ctx.send({ type: 'pay' }), 'primary', st.cash[me] < st.debt.amt), btn('Go bankrupt', () => ctx.confirm('Declare bankruptcy? You\'re out.', () => ctx.send({ type: 'bankrupt' })), 'danger small'));
      if (st.phase !== 'debt' && alive(st).length > 1) acts.append(btn('Trade', () => tradeDialog(st, ctx), 'small'));
    }
    if (st.auc) {
      const A = st.auc;
      el.append(h('div', { class: 'lauc' }, h('div', { class: 'abid' }, h('span', null, 'High bid'), h('b', { 'data-k': 'abid', 'data-num': A.bid, 'data-prefix': '$' }, `$${A.bid}`), h('span', null, A.high != null ? (A.high === me ? 'you' : st.p[A.high].name) : 'no bids yet')),
        h('div', { class: 'ain' }, A.order.map(s => h('span', { class: 'chip-f' + (A.in.includes(s) ? '' : ' out') + (A.turn === s ? ' on' : '') }, s === me ? 'You' : st.p[s].name)))));
      if (A.turn === me) {
        const steps = [10, 50, 100].map(d => A.bid + d).filter(v => v <= st.cash[me]);
        steps.forEach(v => acts.append(btn(`Bid $${v}`, () => ctx.send({ type: 'bid', amt: v }), v === steps[0] ? 'primary' : '')));
        acts.append(btn(A.high === me ? 'Hold' : 'Drop out', () => ctx.send({ type: 'pass' }), 'ghost'));
      }
    }
    if (st.trade && st.trade.to === me) {
      const t = st.trade, names = l => l.map(i => BOARD[i].name).join(', ') || 'nothing';
      el.append(h('div', { class: 'lcard offer' }, h('b', null, `${st.p[t.from].name} offers`), h('p', null, `${names(t.mine)}${t.give ? ` + $${t.give}` : ''}`), h('b', null, 'for your'), h('p', null, `${names(t.theirs)}${t.get ? ` + $${t.get}` : ''}`)));
      acts.append(btn('Accept', () => ctx.send({ type: 'accept' }), 'primary'), btn('Decline', () => ctx.send({ type: 'decline' }), 'ghost'));
    }
    if (acts.childNodes.length) el.append(acts);

    // deed for the selected square, the one being bought, or the one at auction
    const di = S.sel ?? st.auc?.i ?? (myTurn && st.phase === 'buy' ? st.pos[me] : null);
    if (di != null) {
      const deed = deedEl(st, di, me);
      if (S.sel === di && st.own[di] === me && st.turn === me && !st.trade && !st.auc && !st.done) {
        const r = h('div', { class: 'row center' }), b = BOARD[di];
        if (canBuild(st, me, di)) r.append(btn(st.houses[di] === 4 ? `Build hotel $${b.house}` : `Build house $${b.house}`, () => ctx.send({ type: 'build', i: di }), 'small primary'));
        if (canSell(st, me, di)) r.append(btn(`Sell +$${b.house / 2}`, () => ctx.send({ type: 'sell', i: di }), 'small'));
        if (canMortgage(st, me, di)) r.append(btn(`Mortgage +$${b.price / 2}`, () => ctx.send({ type: 'mortgage', i: di }), 'small'));
        if (st.mort[di]) r.append(btn(`Unmortgage $${Math.ceil(b.price * 0.55)}`, () => ctx.send({ type: 'unmortgage', i: di }), 'small'));
        if (r.childNodes.length) deed.append(r);
      }
      el.append(deed);
    }
    // holdings as mini deeds
    el.append(h('details', { class: 'portfolio', open: S.folio || null, ontoggle: e => { S.folio = e.currentTarget.open; } }, h('summary', null, 'Who owns what'), st.p.map((p, s) => h('div', { class: 'folio' },
      h('div', { class: 'fh' }, h('b', { style: { color: COLORS[s] } }, s === me ? 'You' : p.name), h('span', { class: 'muted small' }, `worth $${netWorth(st, s)}`)),
      h('div', { class: 'fd' }, owns(st, s).map(k => h('button', { class: 'mdeed' + (st.mort[k] ? ' mort' : ''), style: { borderLeftColor: G[BOARD[k].g] || '#64748b' }, onclick: () => { S.sel = k; ctx.rerender(); } },
        BOARD[k].name, st.houses[k] ? h('i', null, st.houses[k] === 5 ? 'H' : st.houses[k]) : null)))))));
    if (ctx.mode !== 'client' && !st.done) el.append(h('div', { class: 'row center' }, btn('End game & count net worth', () => ctx.confirm('End now? Highest net worth wins.', () => ctx.sendAs(st.turn, { type: 'endgame' })), 'ghost small')));
    el.append(logEl(st.log));
  }
};

function deedEl(st, i, me) {
  const b = BOARD[i], o = st.own[i];
  const own = o == null ? 'For sale' : `Owned by ${o === me ? 'you' : st.p[o].name}${st.mort[i] ? ' · mortgaged' : ''}`;
  const rows = [];
  if (b.t === 'prop') {
    rows.push(['Rent', b.rent[0]], ['With the full colour set', b.rent[0] * 2]);
    for (let k = 1; k <= 4; k++) rows.push([`With ${k} house${k > 1 ? 's' : ''}`, b.rent[k]]);
    rows.push(['With a hotel', b.rent[5]]);
  } else if (b.t === 'rr') rows.push(['1 station', 25], ['2 stations', 50], ['3 stations', 100], ['All 4', 200]);
  else if (b.t === 'ut') rows.push(['1 utility', '4× dice'], ['Both', '10× dice']);
  else if (b.t === 'tax') rows.push(['Pay the bank', b.amt]);
  const lvl = b.t === 'prop' && o != null && !st.mort[i] ? (st.houses[i] ? st.houses[i] + 1 : fullGroup(st, b.g, o) ? 1 : 0) : -1;
  return h('div', { class: 'deed' + (b.g ? '' : ' plain') },
    h('div', { class: 'dhead', style: b.g ? { background: G[b.g] } : null }, h('small', null, b.price ? 'Title deed' : 'Space'), h('b', null, b.name)),
    rows.length ? h('table', null, rows.map(([l, v], k) => h('tr', { class: k === lvl ? 'cur' : null }, h('td', null, l), h('td', null, typeof v === 'number' ? `$${v}` : v)))) : h('p', { class: 'muted small' }, {
      go: `Collect $200 each time you pass.${st.rules?.godouble ? ' Land exactly here for $400.' : ''}`, jail: 'Just visiting, unless you were sent here.', gojail: 'Go straight to jail. Do not pass GO.',
      free: st.rules?.freepark ? `Jackpot: $${st.pot || 0}. Land here to take it.` : 'Take a breather. Nothing happens here.', ch: 'Draw a Chance card.', cc: 'Draw a Community card.' }[b.t] || ''),
    b.t === 'prop' ? h('div', { class: 'dfoot' }, h('span', null, `Houses $${b.house} each`), h('span', null, `Mortgage $${b.price / 2}`)) : b.price ? h('div', { class: 'dfoot' }, h('span', null, `Price $${b.price}`), h('span', null, `Mortgage $${b.price / 2}`)) : null,
    b.price ? h('div', { class: 'downer' }, o != null ? h('i', { style: { background: COLORS[o] } }) : null, own) : null);
}

// After the board is on screen: walk the token square by square, keep the action in view
function afterMount(wrap, st, S) {
  if (!wrap.isConnected) return;
  const w = st.walk, sqEl = i => wrap.querySelector(`[data-sq="${i}"]`);
  const focus = i => {
    if (!wrap.classList.contains('big')) return;
    const r = sqEl(i)?.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    if (r) wrap.scrollTo({ left: wrap.scrollLeft + r.left - wr.left - wr.width / 2 + r.width / 2, top: wrap.scrollTop + r.top - wr.top - wr.height / 2 + r.height / 2, behavior: 'smooth' });
  };
  if (!w) { if (S.scrolled == null) { S.scrolled = 'x'; focus(st.pos[st.turn]); } return; }
  if (S.walkId == null) { S.walkId = w.id; S.walkStart = -1e9; focus(w.to); return; } // first screen: no replay
  const now = performance.now();
  if (S.walkId !== w.id) { S.walkId = w.id; S.walkStart = now; S.walkSteps = null; focus(w.to); }
  const tok = wrap.querySelector(`.lsq[data-sq="${w.to}"] [data-tok="${w.seat}"]`);
  if (!tok || !tok.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // path of squares
  let path = [];
  if (w.jump || w.from === w.to) path = [w.from, w.to];
  else if (w.back) { for (let k = w.from; k !== w.to; k = (k + 39) % 40) path.push(k); path.push(w.to); }
  else { for (let k = w.from; k !== w.to; k = (k + 1) % 40) path.push(k); path.push(w.to); }
  const per = w.jump ? 420 : 115, dur = per * (path.length - 1);
  const elapsed = now - S.walkStart;
  if (elapsed >= dur) return;
  const end = tok.getBoundingClientRect(), ec = [end.left + end.width / 2, end.top + end.height / 2];
  const frames = path.map(k => {
    const r = sqEl(k).getBoundingClientRect();
    return { translate: `${r.left + r.width / 2 - ec[0]}px ${r.top + r.height / 2 - ec[1]}px` };
  });
  frames.forEach((f, k) => { f.offset = k / (frames.length - 1); });
  frames[frames.length - 1].translate = '0px 0px';
  const a = tok.animate(frames, { duration: dur, easing: 'linear', fill: 'backwards' });
  a.currentTime = elapsed;
  tok.classList.add('walking'); a.onfinish = () => tok.classList.remove('walking');
  if (!S.walkSteps) { S.walkSteps = true; if (!w.jump) for (let k = 1; k < path.length; k++) setTimeout(() => sfx('tick'), per * k - elapsed); }
}

function tradeDialog(st, ctx) {
  const me = ctx.seat;
  const others = alive(st).filter(s => s !== me);
  const sel = { to: others[0], mine: new Set(), theirs: new Set() };
  const body = h('div');
  const give = h('input', { class: 'inp small', type: 'number', min: 0, placeholder: 'Cash you give', value: '' });
  const get = h('input', { class: 'inp small', type: 'number', min: 0, placeholder: 'Cash you get', value: '' });
  const draw = () => {
    body.replaceChildren(
      h('div', { class: 'row' }, others.map(s => btn(st.p[s].name, () => { sel.to = s; sel.theirs.clear(); draw(); }, sel.to === s ? 'primary small' : 'small'))),
      h('h3', null, 'You give'), h('div', { class: 'row' }, owns(st, me).filter(i => !st.houses[i]).map(i => btn(BOARD[i].name, () => { sel.mine.has(i) ? sel.mine.delete(i) : sel.mine.add(i); draw(); }, (sel.mine.has(i) ? 'primary ' : '') + 'small'))), give,
      h('h3', null, `You get from ${st.p[sel.to].name}`), h('div', { class: 'row' }, owns(st, sel.to).filter(i => !st.houses[i]).map(i => btn(BOARD[i].name, () => { sel.theirs.has(i) ? sel.theirs.delete(i) : sel.theirs.add(i); draw(); }, (sel.theirs.has(i) ? 'primary ' : '') + 'small'))), get);
  };
  draw();
  modal('Propose a trade', body, [['Cancel', null], ['Send offer', () => ctx.send({ type: 'trade', to: sel.to, mine: [...sel.mine], theirs: [...sel.theirs], give: +give.value || 0, get: +get.value || 0 }), 'primary']]);
}
