import { h, btn, dieEl, COLORS, logEl, modal } from '../ui.js';
import { fail, say, rnd, shuffle } from '../engine.js';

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
    st.cash[seat] -= amt; if (to >= 0) st.cash[to] += amt;
    say(st, `${st.p[seat].name} pays ${to >= 0 ? st.p[to].name + ' ' : ''}$${amt}${why ? ' (' + why + ')' : ''}`);
    return true;
  }
  st.debt = { amt, to, why, back: st.phase };
  st.phase = 'debt';
  say(st, `${st.p[seat].name} owes $${amt} and needs to raise cash!`);
  return false;
}
function goJail(st, seat) { st.pos[seat] = 10; st.jail[seat] = 1; st.dbl = 0; say(st, `${st.p[seat].name} goes to jail!`); }
function move(st, seat, to, passGo = true) {
  if (passGo && to < st.pos[seat]) { st.cash[seat] += 200; say(st, `${st.p[seat].name} passes GO: +$200`); }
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
  if (e.back) { st.pos[seat] = (st.pos[seat] + 37) % 40; land(st, seat, dice); return; }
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
  meta: { id: 'landlord', name: 'Landlord', icon: '🏦', min: 2, max: 6, blurb: 'Buy streets, build houses, bankrupt your friends.',
    rules: 'Roll and move around the board. Buy unowned properties you land on (or skip them). Land on someone else\'s and you pay rent. Own a whole <b>color group</b> to double the rent and build houses evenly, up to a hotel. Stations pay more the more you own; utilities pay a multiple of the dice.<br><br>Doubles roll again, and three doubles in a row sends you to jail. In jail, pay $50, use a card, or try for doubles (you pay automatically on the third try). Pass GO for $200.<br><br>Tap any property to build, sell or mortgage it. Use <b>Trade</b> to swap properties and cash. Can\'t pay? Sell houses and mortgage to raise cash, or go bankrupt. Last player standing wins, or the host can end early: highest net worth wins. No auctions.' },
  setup(p) {
    return { p, cash: p.map(() => 1500), pos: p.map(() => 0), jail: p.map(() => 0), free: p.map(() => 0), broke: p.map(() => false),
      own: Array(40).fill(null), houses: Array(40).fill(0), mort: Array(40).fill(false), turn: 0, phase: 'roll', dice: [1, 1], dbl: 0,
      chDeck: [], ccDeck: [], card: null, debt: null, trade: null, log: [], done: null, rollId: 0 };
  },
  view(st) { const v = { ...st }; delete v.chDeck; delete v.ccDeck; return v; },
  turn(st) { if (st.done) return []; if (st.trade) return [st.trade.to]; return [st.turn]; },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (a.type === 'endgame') {
      const w = alive(st).map(i => [i, netWorth(st, i)]).sort((x, y) => y[1] - x[1]);
      st.done = { w: [w[0][0]], early: true }; say(st, `Game ended. ${st.p[w[0][0]].name} is richest with $${w[0][1]}.`); return;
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
        const d = [rnd(6) + 1, rnd(6) + 1], dbl = d[0] === d[1], sum = d[0] + d[1];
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
      case 'payjail': if (!st.jail[me] || st.phase !== 'roll') fail('Not in jail'); if (st.cash[me] < 50) fail('Not enough cash'); st.cash[me] -= 50; st.jail[me] = 0; say(st, `${st.p[me].name} pays $50 to get out`); return;
      case 'usecard': if (!st.jail[me] || !st.free[me] || st.phase !== 'roll') fail('No card to use'); st.free[me]--; st.jail[me] = 0; say(st, `${st.p[me].name} uses a Get Out of Jail Free card`); return;
      case 'buy': {
        if (st.phase !== 'buy') fail('Nothing to buy');
        const i = st.pos[me];
        if (st.cash[me] < BOARD[i].price) fail('Not enough cash');
        st.cash[me] -= BOARD[i].price; st.own[i] = me; say(st, `${st.p[me].name} buys ${BOARD[i].name} for $${BOARD[i].price}`);
        st.phase = 'x'; afterLand(st); return;
      }
      case 'skip': if (st.phase !== 'buy') fail('Nothing to skip'); st.phase = 'x'; afterLand(st); return;
      case 'end': if (st.phase !== 'end') fail(st.phase === 'roll' ? 'Roll first' : 'Finish your move'); nextPlayer(st); return;
      case 'build': if (!canBuild(st, me, a.i)) fail('Can\'t build there'); st.cash[me] -= BOARD[a.i].house; st.houses[a.i]++; say(st, `${st.p[me].name} builds on ${BOARD[a.i].name}`); return;
      case 'sell': if (!canSell(st, me, a.i)) fail('Sell evenly, starting with the most built'); st.houses[a.i]--; st.cash[me] += BOARD[a.i].house / 2; return;
      case 'mortgage': if (!canMortgage(st, me, a.i)) fail('Can\'t mortgage (sell its group\'s houses first)'); st.mort[a.i] = true; st.cash[me] += BOARD[a.i].price / 2; say(st, `${st.p[me].name} mortgages ${BOARD[a.i].name}`); return;
      case 'unmortgage': { if (st.own[a.i] !== me || !st.mort[a.i]) fail('Not mortgaged'); const c = Math.ceil(BOARD[a.i].price * 0.55); if (st.cash[me] < c) fail('Not enough cash'); st.cash[me] -= c; st.mort[a.i] = false; return; }
      case 'pay': {
        if (st.phase !== 'debt') fail('No debt');
        const d = st.debt; if (st.cash[me] < d.amt) fail(`You need $${d.amt}`);
        st.cash[me] -= d.amt; if (d.to >= 0) st.cash[d.to] += d.amt;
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
  bot(st, seat) {
    if (st.trade) {
      const t = st.trade;
      const gain = tradeValue(st, t.mine, t.give), loss = tradeValue(st, t.theirs, t.get);
      const completes = t.mine.some(i => BOARD[i].g && GROUP(BOARD[i].g).every(k => k === i || st.own[k] === seat));
      const breaks = t.theirs.some(i => BOARD[i].g && GROUP(BOARD[i].g).every(k => k === i || st.own[k] === t.from));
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
        const offer = Math.min(cash - 150, Math.round(BOARD[k].price * 2.6 + 150));
        if (offer > BOARD[k].price * 1.8) return { type: 'trade', to: o, mine: [], theirs: [k], give: offer, get: 0 };
      }
    }
    return { type: 'end' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, myTurn = !st.done && !st.trade && st.turn === me;
    // money strip
    el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.turn === i && !st.done ? ' active' : ''), style: { borderColor: COLORS[i] } },
      h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (st.jail[i] ? ' · jail' : '') + (st.free[i] ? ' · free card' : '')), h('div', { class: 'sval', 'data-k': `cash-${i}`, 'data-num': st.broke[i] ? null : st.cash[i], 'data-prefix': '$' }, st.broke[i] ? 'out' : `$${st.cash[i]}`)))));
    // board
    const board = h('div', { class: 'mono' });
    const coord = i => i <= 10 ? [10 - i, 10] : i <= 20 ? [0, 20 - i] : i <= 30 ? [i - 20, 0] : [10, i - 30];
    BOARD.forEach((b, i) => {
      const [x, y] = coord(i);
      const tokens = st.p.map((_, s) => !st.broke[s] && st.pos[s] === i ? h('i', { class: 'tkn', style: { background: COLORS[s] }, 'data-k': `tok-${s}` }) : null);
      const side = i < 10 ? 'b' : i < 20 ? 'l' : i < 30 ? 't' : 'r';
      board.append(h('div', {
        class: `msq ${side}` + (i % 10 === 0 ? ' corner' : '') + (st.mort[i] ? ' mort' : '') + (ctx.store.sel === i ? ' on' : ''),
        style: { gridColumn: x + 1, gridRow: y + 1 }, onclick: () => { ctx.store.sel = i; ctx.rerender(); }
      },
        b.g ? h('div', { class: 'band', style: { background: G[b.g] } }, st.houses[i] === 5 ? h('i', { class: 'hotel' }) : Array.from({ length: st.houses[i] }, () => h('i', { class: 'house' }))) : null,
        h('div', { class: 'mname' }, { go: 'GO', jail: 'JAIL', free: 'FREE PARKING', gojail: 'GO TO JAIL', ch: 'CHANCE', cc: 'COMMUNITY', tax: b.name.toUpperCase(), rr: b.name, ut: b.name }[b.t] || b.name),
        st.own[i] != null ? h('div', { class: 'owner', style: { background: COLORS[st.own[i]] } }) : null,
        h('div', { class: 'tkns' }, tokens)));
    });
    // center panel
    const center = h('div', { class: 'mcenter' });
    const fresh = ctx.store.rid !== st.rollId; ctx.store.rid = st.rollId;
    center.append(h('div', { class: 'dice-row' }, st.dice.map(v => dieEl(v, { roll: fresh }))));
    let status;
    if (st.done) status = `${st.p[st.done.w[0]].name} wins!`;
    else if (st.trade) status = st.trade.to === me ? 'Trade offer for you!' : `${st.p[st.trade.to].name} is considering a trade…`;
    else if (st.phase === 'debt') status = st.turn === me ? `You owe $${st.debt.amt}. Raise cash!` : `${st.p[st.turn].name} is raising cash…`;
    else status = myTurn ? { roll: st.jail[me] ? 'You\'re in jail' : 'Your roll', buy: `Buy ${BOARD[st.pos[me]].name}?`, end: 'Build, trade, or end your turn' }[st.phase] : `${st.p[st.turn].name}'s turn`;
    center.append(h('div', { class: 'mstatus' }, status));
    if (st.card) center.append(h('div', { class: 'mcard ' + st.card.kind }, h('b', null, st.card.kind === 'ch' ? 'Chance: ' : 'Community: '), st.card.text));
    const acts = h('div', { class: 'row center' });
    if (myTurn) {
      if (st.phase === 'roll') {
        acts.append(btn(st.jail[me] ? 'Roll for doubles' : st.dbl ? 'Roll again (doubles!)' : 'Roll', () => ctx.send({ type: 'roll' }), 'primary'));
        if (st.jail[me]) { acts.append(btn('Pay $50', () => ctx.send({ type: 'payjail' }), 'small', st.cash[me] < 50)); if (st.free[me]) acts.append(btn('Use card', () => ctx.send({ type: 'usecard' }), 'small')); }
      }
      if (st.phase === 'buy') { const b = BOARD[st.pos[me]]; acts.append(btn(`Buy $${b.price}`, () => ctx.send({ type: 'buy' }), 'primary', st.cash[me] < b.price), btn('Skip', () => ctx.send({ type: 'skip' }), 'ghost')); }
      if (st.phase === 'end') acts.append(btn('End turn', () => ctx.send({ type: 'end' }), 'primary'));
      if (st.phase === 'debt') acts.append(btn(`Pay $${st.debt.amt}`, () => ctx.send({ type: 'pay' }), 'primary', st.cash[me] < st.debt.amt), btn('Go bankrupt', () => ctx.confirm('Declare bankruptcy? You\'re out.', () => ctx.send({ type: 'bankrupt' })), 'danger small'));
      if (st.phase !== 'debt' && alive(st).length > 1) acts.append(btn('Trade', () => tradeDialog(st, ctx), 'small'));
    }
    if (st.trade && st.trade.to === me) {
      const t = st.trade, names = l => l.map(i => BOARD[i].name).join(', ') || 'nothing';
      center.append(h('div', { class: 'mcard' }, h('b', null, `${st.p[t.from].name} offers:`), h('div', null, `${names(t.mine)}${t.give ? ` + $${t.give}` : ''}`), h('b', null, 'for your:'), h('div', null, `${names(t.theirs)}${t.get ? ` + $${t.get}` : ''}`)));
      acts.append(btn('Accept', () => ctx.send({ type: 'accept' }), 'primary'), btn('Decline', () => ctx.send({ type: 'decline' }), 'ghost'));
    }
    center.append(acts);
    board.append(center);
    el.append(h('div', { class: 'mono-wrap' }, board));
    // selected square details
    const i = ctx.store.sel;
    if (i != null) {
      const b = BOARD[i], o = st.own[i];
      const info = h('div', { class: 'pick-info static' }, h('h3', { style: { color: b.g ? G[b.g] : '' } }, b.name), b.price ? h('div', null,
        `Price $${b.price} · `, o != null ? `Owner: ${o === me ? 'you' : st.p[o].name}` : 'Unowned', st.mort[i] ? ' (mortgaged)' : '',
        b.t === 'prop' ? h('div', { class: 'small muted' }, `Rent ${b.rent[0]} · set ${b.rent[0] * 2} · houses ${b.rent.slice(1, 5).join('/')} · hotel ${b.rent[5]} · house cost $${b.house}`) :
          b.t === 'rr' ? h('div', { class: 'small muted' }, 'Rent 25/50/100/200 by stations owned') : h('div', { class: 'small muted' }, 'Rent 4× dice, 10× with both utilities')) : null);
      if (o === me && st.turn === me && !st.trade && !st.done) {
        const r = h('div', { class: 'row' });
        if (canBuild(st, me, i)) r.append(btn(`Build $${b.house}`, () => ctx.send({ type: 'build', i }), 'small primary'));
        if (canSell(st, me, i)) r.append(btn(`Sell house +$${b.house / 2}`, () => ctx.send({ type: 'sell', i }), 'small'));
        if (canMortgage(st, me, i)) r.append(btn(`Mortgage +$${b.price / 2}`, () => ctx.send({ type: 'mortgage', i }), 'small'));
        if (st.mort[i]) r.append(btn(`Unmortgage $${Math.ceil(b.price * 0.55)}`, () => ctx.send({ type: 'unmortgage', i }), 'small'));
        info.append(r);
      }
      el.append(info);
    }
    // portfolio
    el.append(h('details', { class: 'portfolio' }, h('summary', null, 'Who owns what'), st.p.map((p, s) => h('div', { class: 'small' }, h('b', { style: { color: COLORS[s] } }, p.name + ': '),
      owns(st, s).map(k => h('span', { class: 'ptag', style: { borderColor: G[BOARD[k].g] || '#888' } }, BOARD[k].name + (st.houses[k] ? ` ${st.houses[k] === 5 ? 'hotel' : st.houses[k] + 'h'}` : '') + (st.mort[k] ? ' (m)' : ''))), ` · worth $${netWorth(st, s)}`))));
    if (ctx.mode !== 'client' && !st.done) el.append(h('div', { class: 'row center' }, btn('End game & count net worth', () => ctx.confirm('End now? Highest net worth wins.', () => ctx.sendAs(st.turn, { type: 'endgame' })), 'ghost small')));
    el.append(logEl(st.log));
  }
};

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
