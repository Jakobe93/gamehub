import { leveled, mixHidden, die, freshDice, hideFuture } from '../botkit.js';
import { h, cardEl, logEl, btn, suitSym, scoreStrip } from '../ui.js';
import { fail, say } from '../engine.js';
import { deck, range, removeCard, handRow, same } from '../cards.js';

// Podkidnoy (throw-in) Durak with a 36-card deck. Last player holding cards is the durak (fool).
const beats = (d, a, trump) => (d.s === a.s && d.r > a.r) || (d.s === trump && a.s !== trump);
const sortT = trump => hand => hand.sort((a, b) => (a.s === trump) - (b.s === trump) || 'SHCD'.indexOf(a.s) - 'SHCD'.indexOf(b.s) || a.r - b.r);

function inPlay(st) { return st.p.map((_, i) => i).filter(i => !st.out[i]); }
function nextIn(st, s) { const n = st.p.length; for (let k = 1; k <= n; k++) { const t = (s + k) % n; if (!st.out[t]) return t; } return s; }
function draw(st) {
  // attacker first, then others clockwise, defender last
  const order = [st.attacker];
  for (let s = nextIn(st, st.attacker); s !== st.attacker; s = nextIn(st, s)) if (s !== st.defender) order.push(s);
  order.push(st.defender);
  for (const s of order) while (st.hands[s].length < 6 && st.stock.length) st.hands[s].push(st.stock.pop());
  st.hands.forEach(sortT(st.trump));
}
function checkOut(st) {
  if (st.stock.length) return;
  st.p.forEach((p, i) => { if (!st.out[i] && !st.hands[i].length) { st.out[i] = true; st.finish.push(i); say(st, `${p.name} is out safe!`); } });
  const left = inPlay(st);
  if (left.length <= 1) {
    st.done = { durak: left[0] ?? null, w: st.p.map((_, i) => i).filter(i => i !== left[0]) };
    say(st, left.length ? `${st.p[left[0]].name} is the DURAK!` : 'Everyone got out: a draw!');
  }
}
function beginBout(st, attacker) {
  st.attacker = attacker; st.defender = nextIn(st, attacker);
  st.table = []; st.limit = Math.min(6, st.hands[st.defender].length);
  st.phase = 'attack'; st.queue = attackersFrom(st); st.turn = attacker;
}
function attackersFrom(st) { const q = [st.attacker]; for (let s = nextIn(st, st.attacker); s !== st.attacker; s = nextIn(st, s)) if (s !== st.defender) q.push(s); return q; }
const ranksOnTable = st => new Set(st.table.flatMap(p => p.d ? [p.a.r, p.d.r] : [p.a.r]));
export function canAttackWith(st, c) { return !st.table.length || ranksOnTable(st).has(c.r); }
export function canTransfer(st, c) {
  if (!st.transfer || st.phase !== 'defend' || !st.table.length || st.table.some(p => p.d) || st.table.some(p => p.a.r !== c.r)) return false;
  const nd = nextIn(st, st.defender);
  return nd !== st.attacker && nd !== st.defender && st.hands[nd].length >= st.table.length + 1;
}
const roomLeft = st => st.table.length < st.limit && st.table.filter(p => !p.d).length < st.hands[st.defender].length;

function endBout(st, took) {
  const def = st.defender;
  if (took) { st.hands[def].push(...st.table.flatMap(p => p.d ? [p.a, p.d] : [p.a])); say(st, `${st.p[def].name} picks up ${st.table.length * 2 - st.table.filter(p => !p.d).length} cards`); }
  else say(st, `${st.p[def].name} beats off the attack. Bito!`);
  st.lastTable = st.table; st.lastBout = { took, def };
  draw(st); checkOut(st);
  if (st.done) return;
  const nextAtt = took ? nextIn(st, def) : (st.out[def] ? nextIn(st, def) : def);
  beginBout(st, st.out[nextAtt] ? nextIn(st, nextAtt) : nextAtt);
}

export default {
  meta: { levels: true, id: 'durak', name: 'Durak', min: 2, max: 6, hidden: true, blurb: 'Russian classic. Don\'t be the last one holding cards.',
    rules: 'Uses a 36-card deck (6 to Ace). The bottom card sets <b>trump</b>. Everyone holds 6 cards and refills after each bout while the deck lasts.<br><br><b>Attack:</b> play any card at the next player. The defender must <b>beat</b> it with a higher card of the same suit, or any trump (unless it\'s also trump). Attackers can then <b>throw in</b> more cards matching any rank already on the table, up to 6.<br><br>If the defender beats everything, the cards are discarded and the defender attacks next. If they can\'t (or won\'t), they <b>take</b> the whole pile and lose their turn to attack.<br><br>Once the deck is empty, players who run out of cards are safe. The last one left holding cards is the <b>durak</b>: the fool.<br><br><b>Transfer</b> (option, 3+ players): before beating anything, the defender can add a card of the same rank to pass the whole attack on to the next player.',
    options: [{ key: 'transfer', label: 'Transfer (perevodnoy)', def: false, choices: [['Off', false], ['On', true]] }] },
  setup(p, opts = {}) {
    const d = deck(range(6, 14));
    const st = { p, transfer: !!opts?.transfer, stock: d, trump: d[0].s, trumpCard: d[0], hands: p.map(() => []), out: p.map(() => false), finish: [], log: [], done: null, fools: p.map(() => 0) };
    p.forEach((_, i) => { st.hands[i] = d.splice(d.length - 6, 6); });
    st.stock = d; // trump card stays at index 0, drawn last
    st.hands.forEach(sortT(st.trump));
    // lowest trump starts
    let first = 0, low = 99;
    st.hands.forEach((hd, i) => hd.forEach(c => { if (c.s === st.trump && c.r < low) { low = c.r; first = i; } }));
    beginBout(st, first);
    say(st, `Trump is ${suitSym(st.trump)}. ${p[first].name} attacks first.`);
    return st;
  },
  view(st, seat) { const v = { ...st }; v.hands = st.hands.map((hd, i) => i === seat ? hd : hd.length); v.stock = st.stock.length; return v; },
  turn: st => st.done ? [] : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    if (st.phase === 'attack') {
      if (a.type === 'pass') {
        if (!st.table.length) fail('You have to lead a card');
        st.queue.shift();
        if (!st.queue.length) { endBout(st, false); return; }
        st.turn = st.queue[0]; return;
      }
      if (a.type !== 'play') fail('Play a card or pass');
      if (!roomLeft(st)) fail('No room to attack with more');
      const c = st.hands[seat].find(x => same(x, a.card));
      if (!c) fail('You don\'t have that card');
      if (!canAttackWith(st, c)) fail('Throw-ins must match a rank on the table');
      removeCard(st.hands[seat], c);
      st.table.push({ a: c, d: null, by: seat });
      st.phase = 'defend'; st.turn = st.defender;
      return;
    }
    // defend
    if (a.type === 'take') { endBout(st, true); return; }
    if (a.type === 'transfer') {
      const c = st.hands[seat].find(x => same(x, a.card));
      if (!c) fail('You don\'t have that card');
      if (!canTransfer(st, c)) fail('Transfer with a card of the same rank, before beating anything');
      removeCard(st.hands[seat], c);
      st.table.push({ a: c, d: null, by: seat });
      const nd = nextIn(st, seat);
      say(st, `${st.p[seat].name} transfers to ${st.p[nd].name}`);
      st.attacker = seat; st.defender = nd; st.limit = Math.min(6, st.hands[nd].length + st.table.length);
      st.turn = nd; st.phase = 'defend';
      return;
    }
    if (a.type !== 'beat') fail('Beat a card or take');
    const pair = st.table[a.i];
    if (!pair || pair.d) fail('Pick an unbeaten card');
    const c = st.hands[seat].find(x => same(x, a.card));
    if (!c) fail('You don\'t have that card');
    if (!beats(c, pair.a, st.trump)) fail('That card doesn\'t beat it');
    removeCard(st.hands[seat], c);
    pair.d = c;
    if (st.table.every(p => p.d)) {
      if (!st.hands[seat].length || st.table.length >= st.limit) { endBout(st, false); return; }
      st.phase = 'attack'; st.queue = attackersFrom(st); st.turn = st.queue[0];
    }
  },
  bot(st, seat) { return leveled(this, st, seat, () => this.oldBot(st, seat), {
      actions: () => {
        const hand = st.hands[seat];
        if (st.phase === 'defend') {
          const i = st.table.findIndex(p => !p.d), a = [{ type: 'take' }];
          for (const c of hand) { if (st.transfer && canTransfer(st, c)) a.push({ type: 'transfer', card: c }); if (i >= 0 && beats(c, st.table[i].a, st.trump)) a.push({ type: 'beat', i, card: c }); }
          return a;
        }
        const a = roomLeft(st) ? hand.filter(c => canAttackWith(st, c)).map(card => ({ type: 'play', card })) : [];
        if (st.table.length) a.push({ type: 'pass' });
        return a;
      },
      redeal: (w, s) => { const t = w.stock.shift(); mixHidden(w, s, ['stock']); if (t) w.stock.unshift(t); },   // the trump at the bottom is face up
      score: (w, s) => w.done ? (w.done.durak === s ? -1 - w.hands[s].length / 40 : w.done.durak == null ? 0 : 1 + w.hands[w.done.durak].length / 40) : -w.hands[s].length / 10, rollouts: [20, 40],   // win or lose, by how much
    }); },
  oldBot(st, seat) {
    const hand = st.hands[seat], T = st.trump;
    const cost = c => c.r + (c.s === T ? 20 : 0);
    if (st.phase === 'defend') {
      const tr = hand.filter(c => canTransfer(st, c) && c.s !== T).sort((x, y) => cost(x) - cost(y))[0];
      if (tr) return { type: 'transfer', card: tr };
      const i = st.table.findIndex(p => !p.d);
      const opts = hand.filter(c => beats(c, st.table[i].a, T)).sort((x, y) => cost(x) - cost(y));
      if (!opts.length) return { type: 'take' };
      if (st.stock.length > 6 && opts[0].s === T && opts[0].r >= 12 && st.table.length <= 2) return { type: 'take' };
      return { type: 'beat', i, card: opts[0] };
    }
    const legal = hand.filter(c => canAttackWith(st, c) && roomLeft(st)).sort((x, y) => cost(x) - cost(y));
    if (!st.table.length) {
      // lead the lowest card, doubling up a pair if we have one
      return { type: 'play', card: legal[0] };
    }
    const cheap = legal.filter(c => c.s !== T && (c.r < 11 || !st.stock.length));
    if (cheap.length) return { type: 'play', card: cheap[0] };
    return { type: 'pass' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    const counts = st.hands.map(hd => typeof hd === 'number' ? hd : hd.length);
    el.append(scoreStrip(st.p, counts, st.done ? [] : [st.turn], (v, i) => st.out[i] ? 'Safe' : `${v} cards` + (i === st.attacker ? ' · attack' : i === st.defender ? ' · defend' : '')));
    const myTurn = !st.done && st.turn === me;
    let status;
    if (st.done) status = st.done.durak == null ? 'Draw!' : st.done.durak === me ? 'You\'re the DURAK' : `${st.p[st.done.durak].name} is the durak`;
    else if (st.phase === 'defend') status = myTurn ? 'Defend! Tap a card, then the attack to beat' : `${st.p[st.defender].name} is defending`;
    else status = myTurn ? (st.table.length ? 'Throw in a matching rank, or pass' : `Attack ${st.p[st.defender].name}`) : `${st.p[st.turn].name} is attacking`;
    el.append(h('div', { class: 'status' }, status));
    const pick = ctx.store.pick;
    const tableEl = h('div', { class: 'durak-table' }, st.table.map((p, i) => h('div', {
      class: 'dpair' + (myTurn && st.phase === 'defend' && !p.d && pick && beats(pick, p.a, st.trump) ? ' can clickable' : ''),
      onclick: myTurn && st.phase === 'defend' && !p.d && pick ? () => { ctx.store.pick = null; ctx.send({ type: 'beat', i, card: pick }); } : null
    }, cardEl(p.a, { small: true, from: `seat-${p.by}`, to: 'bout' }), p.d ? h('div', { class: 'dcover' }, cardEl(p.d, { small: true, from: `seat-${st.defender}`, to: 'bout' })) : null)));
    const sinkSeat = st.lastBout?.took ? st.lastBout.def : null;
    if (sinkSeat != null) { const seatEl = el.querySelector(`[data-anchor~="seat-${sinkSeat}"]`); if (seatEl) seatEl.dataset.sink = 'bout'; }
    el.append(h('div', { class: 'table', 'data-anchor': 'deck', 'data-sink': sinkSeat == null ? 'bout' : null },
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('div', { class: 'center small' }, st.stock ? cardEl(st.trumpCard, { small: true, k: 'trump' }) : h('div', { class: 'face' }, suitSym(st.trump)), h('div', null, `Trump ${suitSym(st.trump)} · deck ${st.stock}`)),
        h('div', { class: 'small muted' }, `Bout: ${st.table.length}/${st.limit}`)),
      st.table.length ? tableEl : h('div', { class: 'center muted pad' }, 'Table is empty')));
    if (myTurn) {
      const row = h('div', { class: 'row center' });
      if (st.phase === 'defend') row.append(btn('Take the cards', () => ctx.send({ type: 'take' }), 'danger'));
      if (st.phase === 'defend') hand.filter(c => canTransfer({ ...st, hands: st.hands.map((x, i) => i === me ? hand : Array(typeof x === 'number' ? x : x.length)) }, c)).forEach(c => row.append(btn(`Transfer with ${c.r > 10 ? 'JQKA'[c.r - 11] : c.r}${suitSym(c.s)}`, () => ctx.send({ type: 'transfer', card: c }), 'warn')));
      else if (st.table.length) row.append(btn('Pass (Bito)', () => ctx.send({ type: 'pass' })));
      el.append(row);
    }
    const ok = c => myTurn && (st.phase === 'defend' ? st.table.some(p => !p.d && beats(c, p.a, st.trump)) : canAttackWith(st, c) && roomLeft(st));
    el.append(handRow(hand, {
      ok, sel: pick ? [hand.findIndex(x => same(x, pick))] : [],
      onTap: c => {
        if (st.phase === 'attack') { ctx.send({ type: 'play', card: c }); return; }
        const open = st.table.map((p, i) => !p.d && beats(c, p.a, st.trump) ? i : -1).filter(i => i >= 0);
        if (open.length === 1) { ctx.store.pick = null; ctx.send({ type: 'beat', i: open[0], card: c }); }
        else { ctx.store.pick = same(pick, c) ? null : c; ctx.rerender(); }
      }
    }));
    el.append(logEl(st.log));
  }
};
