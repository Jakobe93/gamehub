import { leveled, level } from '../botkit.js';
import { h, btn, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';

// Stack Up: race to empty your stock pile by building shared piles 1 → 12. W (wild) is any number.
const W = 0;
function newDeck() { const d = []; let id = 0; for (let k = 0; k < 12; k++) for (let v = 1; v <= 12; v++) d.push({ id: id++, v }); for (let k = 0; k < 18; k++) d.push({ id: id++, v: W }); return shuffle(d); }
const need = pile => pile.length + 1; // next number a build pile takes
const fitsOn = (c, pile) => c && (c.v === W || c.v === need(pile));
const top = a => a[a.length - 1];
function draw(st, n, recycle = true) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (!st.deck.length) {
      if (!st.spent.length) { // nothing left: the unfinished building piles go back in (only between turns)
        if (!recycle) break;
        const back = st.build.flat().map(({ as, ...c }) => c);
        if (!back.length) break;
        st.build = [[], [], [], []]; st.spent = back; say(st, 'Out of cards: the building piles are shuffled back in');
      }
      st.deck = shuffle(st.spent); st.spent = []; say(st, 'Reshuffling the finished piles');
    }
    out.push(st.deck.pop());
  }
  return out;
}
function refill(st, s, recycle = true) { const n = 5 - st.hands[s].length; if (n > 0) st.hands[s].push(...draw(st, n, recycle)); }
// A whole lap of turns without a stock card played twice over: the game is stuck, fewest stock cards wins
function endOfTurn(st, seat) {
  st.stall = st.playedStock || st.deck.length || st.spent.length ? 0 : (st.stall || 0) + 1; st.playedStock = false;
  if (st.stall >= st.p.length * 4) { const n = st.stock.map(x => x.length), low = Math.min(...n); st.done = { w: n.map((v, i) => v === low ? i : -1).filter(i => i >= 0) }; say(st, `No one can move. Fewest stock cards wins: ${st.done.w.map(i => st.p[i].name).join(' & ')}`); return; }
  st.turn = (seat + 1) % st.p.length; refill(st, st.turn);
}

function source(st, s, a) {
  if (a.src === 'hand') return { card: st.hands[s][a.i | 0], take: () => st.hands[s].splice(a.i | 0, 1)[0] };
  if (a.src === 'stock') return { card: top(st.stock[s]), take: () => st.stock[s].pop() };
  if (a.src === 'disc') { const p = st.disc[s][a.i | 0]; return { card: p && top(p), take: () => p.pop() }; }
  return {};
}
function playTo(st, s, card, b) {
  const pile = st.build[b];
  pile.push({ ...card, as: card.v === W ? need(pile) : card.v });
  if (pile.length === 12) { st.spent.push(...pile.map(({ as, ...c }) => c)); st.build[b] = []; st.cleared = (st.cleared || 0) + 1; say(st, `${st.p[s].name} completes a pile!`); }
}

export default {
  meta: { levels: true, id: 'stackup', name: 'Stack Up', min: 2, max: 6, hidden: true, botDelay: 900,
    blurb: 'Build the shared piles 1 to 12 and race to empty your stock.',
    rules: 'Everyone has a face-down <b>stock</b> pile with its top card showing. First to play out their whole stock wins.<br><br>There are four shared <b>building piles</b> in the middle. Each starts with a 1 and goes up one at a time to 12, then it\'s cleared. <b>W</b> cards are wild and count as whatever number you need.<br><br>Start your turn by drawing up to 5 cards. Play onto the building piles from your hand, the top of your stock, or the top of your four <b>discard piles</b>, as much as you like. Empty your hand mid-turn and you draw 5 more. End your turn by putting one card from your hand on one of your discard piles. Only the top of each discard pile can be played, so stack them with care.',
    options: [{ key: 'stock', label: 'Stock pile', def: 20, choices: [['10 (quick)', 10], ['20', 20], ['30 (long)', 30]] }] },
  setup(p, o = {}) {
    const n = Math.min(o.stock || 20, Math.floor((162 - 5 * p.length - 20) / p.length));
    const st = { p, deck: newDeck(), spent: [], build: [[], [], [], []], hands: p.map(() => []), disc: p.map(() => [[], [], [], []]), stock: [], turn: 0, log: [], done: null, last: null };
    st.stock = p.map(() => st.deck.splice(st.deck.length - n, n));
    refill(st, 0);
    say(st, `${p[0].name} starts. ${n} cards in each stock`);
    return st;
  },
  view(st, seat) {
    return { ...st, deck: st.deck.length, spent: st.spent.length,
      hands: st.hands.map((hd, i) => i === seat ? hd : hd.length),
      stock: st.stock.map(s => ({ n: s.length, top: top(s) || null })) };
  },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'play') {
      const b = a.pile | 0; if (b < 0 || b > 3) fail('Pick a building pile');
      const src = source(st, seat, a);
      if (!src.card) fail('Nothing there');
      if (!fitsOn(src.card, st.build[b])) fail(`That pile needs a ${need(st.build[b])}`);
      const card = src.take();
      playTo(st, seat, card, b);
      st.last = { seat, id: card.id, src: a.src, pile: b };
      if (a.src === 'stock') {
        st.playedStock = true;
        if (!st.stock[seat].length) { st.done = { w: [seat] }; say(st, `${st.p[seat].name} empties their stock and wins!`); return; }
      }
      if (!st.hands[seat].length) { refill(st, seat, false); if (st.hands[seat].length) say(st, `${st.p[seat].name} empties their hand and draws ${st.hands[seat].length}`); }
      return;
    }
    if (a.type === 'pass') { if (st.hands[seat].length) fail('Discard a card to end your turn'); endOfTurn(st, seat); return; }
    if (a.type === 'discard') {
      const i = a.i | 0, d = a.pile | 0;
      if (!st.hands[seat][i]) fail('Pick a card from your hand');
      if (d < 0 || d > 3) fail('Pick one of your discard piles');
      const card = st.hands[seat].splice(i, 1)[0];
      st.disc[seat][d].push(card); st.last = { seat, id: card.id, src: 'hand', disc: d };
      endOfTurn(st, seat);
      return;
    }
    fail('Unknown move');
  },
  // levels: Easy random, Normal careless a third of the time, Hard now and then, Expert the clean old bot,
  // Godlike also looks at the next player's hand and never sets up anything they could play
  bot(st, seat) {
    const lv = level(st, seat);
    if (lv === 5) return botMove(st, seat, true);
    if (lv === 4) return botMove(st, seat);
    return leveled(this, { ...st, p: st.p.map((p, i) => i === seat ? { ...p, level: Math.min(lv, 2) === 1 ? 1 : lv === 3 ? 3 : 2 } : p) }, seat, () => (lv === 3 && Math.random() < 0.12 ? null : botMove(st, seat)) || this.randomMove(st, seat), {
      actions: () => this.allMoves(st, seat),
    });
  },
  randomMove(st, seat) { const a = this.allMoves(st, seat); return a[Math.floor(Math.random() * a.length)]; },
  allMoves(st, seat) {
    const hand = st.hands[seat], disc = st.disc[seat], a = [];
    const srcs = [['stock', 0, st.stock[seat][st.stock[seat].length - 1]], ...disc.map((p, i) => ['disc', i, p[p.length - 1]]), ...hand.map((c, i) => ['hand', i, c])];
    for (const [src, i, c] of srcs) if (c) for (let b = 0; b < 4; b++) if (fitsOn(c, st.build[b])) a.push({ type: 'play', src, i, pile: b });
    hand.forEach((c, i) => { for (let d = 0; d < 4; d++) a.push({ type: 'discard', i, pile: d }); });
    if (!hand.length) a.push({ type: 'pass' });
    return a;
  },
  oldBot(st, seat) { return botMove(st, seat); },
  render(el, st, ctx) { renderStack(el, st, ctx); },
};

// ---------- bot ----------
// Look for a chain of plays (hand, discard tops) that lets the stock card go down. Returns the first play or null.
function chainToStock(st, seat) {
  const sc = top(st.stock[seat]); if (!sc) return null;
  const hand = st.hands[seat], disc = st.disc[seat];
  let best = null;
  for (let b = 0; b < 4; b++) {
    const pile = st.build[b];
    if (fitsOn(sc, pile)) return { type: 'play', src: 'stock', pile: b };
    if (sc.v === W) continue;
    const gap = sc.v - need(pile); // numbers we must supply first
    if (gap <= 0) continue;
    // greedy: for each needed number use a hand card, then a discard top, then a wild
    const usedH = new Set(), usedD = new Set(); let wilds = hand.map((c, i) => c.v === W ? i : -1).filter(i => i >= 0);
    const plan = [];
    let ok = true;
    for (let v = need(pile); v < sc.v; v++) {
      const hi = hand.findIndex((c, i) => c.v === v && !usedH.has(i));
      if (hi >= 0) { usedH.add(hi); plan.push({ src: 'hand', i: hi }); continue; }
      const di = disc.findIndex((p, j) => !usedD.has(j) && top(p)?.v === v);
      if (di >= 0) { usedD.add(di); plan.push({ src: 'disc', i: di }); continue; }
      const wi = wilds.find(i => !usedH.has(i));
      if (wi != null) { usedH.add(wi); plan.push({ src: 'hand', i: wi }); continue; }
      ok = false; break;
    }
    if (ok && plan.length && (!best || plan.length < best.n)) best = { n: plan.length, move: { type: 'play', ...plan[0], pile: b } };
  }
  return best?.move || null;
}
function botMove(st, seat, sees = false) {
  const m = chainToStock(st, seat); if (m) return m;
  const hand = st.hands[seat], disc = st.disc[seat];
  const nextStock = top(st.stock[(seat + 1) % st.p.length]);
  const nx = (seat + 1) % st.p.length, theirs = sees ? [nextStock, ...st.hands[nx], ...st.disc[nx].map(top)].filter(c => c && c.v !== W) : [];
  const helpsNext = (b, c) => { const v = c.v === W ? need(st.build[b]) : c.v; return (nextStock && nextStock.v !== W && v === nextStock.v - 1) || (sees && theirs.some(x => x.v === v + 1)); };
  // play number cards from discard tops, then hand, when it doesn't hand the next player their stock card
  for (const [src, list] of [['disc', disc.map(top)], ['hand', hand]]) {
    for (let i = 0; i < list.length; i++) { const c = list[i]; if (!c || c.v === W) continue;
      for (let b = 0; b < 4; b++) if (fitsOn(c, st.build[b]) && !helpsNext(b, c)) return { type: 'play', src, i, pile: b }; }
  }
  // free a wild buried on a discard pile when it doesn't set up the next player
  for (let i = 0; i < 4; i++) { const c = top(disc[i]); if (c?.v !== W) continue; for (let b = 0; b < 4; b++) if (!helpsNext(b, c)) return { type: 'play', src: 'disc', i, pile: b }; }
  if (!hand.length) return { type: 'pass' };
  // discard: build descending runs, keep wilds, avoid burying low cards
  let best = -1e9, pick = { i: 0, d: 0 };
  hand.forEach((c, i) => {
    if (c.v === W && hand.some(x => x.v !== W)) return;
    disc.forEach((p, d) => {
      const t = top(p); let v = c.v;
      if (!t) v += 8; else if (t.v === c.v + 1) v += 20; else if (t.v === c.v) v += 12; else if (t.v > c.v) v += 4; else v -= 10 + (c.v - t.v);
      if (v > best) { best = v; pick = { i, d }; }
    });
  });
  return { type: 'discard', i: pick.i, pile: pick.d };
}

// ---------- screen ----------
const tone = v => v === W ? 'w' : v <= 4 ? 'lo' : v <= 8 ? 'md' : 'hi';
function cardEl2(c, o = {}) {
  if (!c) return h('div', { class: 'su-card empty' + (o.small ? ' small' : '') + (o.cls ? ' ' + o.cls : ''), onclick: o.onclick || null }, o.label || '');
  const v = c.as != null && c.v === W ? c.as : c.v;
  return h('div', { class: `su-card t-${tone(c.v)}` + (o.sel ? ' sel' : '') + (o.can ? ' can' : '') + (o.small ? ' small' : '') + (o.cls ? ' ' + o.cls : ''), 'data-k': o.k === false ? null : 'su' + c.id, 'data-from': o.from || null, onclick: o.onclick || null },
    h('span', { class: 'ci' }, c.v === W ? 'W' : String(c.v)), h('b', null, c.v === W ? (c.as != null ? String(c.as) : 'W') : String(v)), c.v === W && c.as != null ? h('i', { class: 'wtag' }, 'wild') : null);
}
function renderStack(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['s' + me] ||= {});
  const myTurn = !st.done && st.turn === me;
  const hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
  // opponents
  el.append(h('div', { class: 'su-opps' }, st.p.map((p, i) => i === me ? null : h('div', { class: 'su-opp' + (st.turn === i ? ' on' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, `${p.name} · ${typeof st.hands[i] === 'number' ? st.hands[i] : st.hands[i].length} in hand`),
    h('div', { class: 'su-orow' }, h('div', { class: 'su-stk' }, cardEl2(st.stock[i].top, { small: true }), h('em', null, String(st.stock[i].n))),
      st.disc[i].map(pl => cardEl2(top(pl), { small: true, cls: 'dpile', label: '' })))))));
  let status;
  if (st.done) status = st.done.w[0] === me ? 'You emptied your stock. You win!' : `${st.p[st.done.w[0]].name} wins!`;
  else if (myTurn) status = S.sel ? (S.sel.src === 'hand' ? 'Tap a building pile, or one of your discard piles to end your turn' : 'Tap a building pile') : 'Your turn: play onto the middle, then discard to end';
  else status = `${st.p[st.turn].name}'s turn`;
  el.append(h('div', { class: 'status' }, status));
  // selection
  const selCard = S.sel && (S.sel.src === 'hand' ? hand[S.sel.i] : S.sel.src === 'stock' ? st.stock[me]?.top : top(st.disc[me][S.sel.i] || []));
  if (S.sel && !selCard) S.sel = null;
  const pick = sel => { S.sel = S.sel && S.sel.src === sel.src && S.sel.i === sel.i ? null : sel; ctx.rerender(); };
  // building piles
  const builds = h('div', { class: 'su-mid' },
    h('div', { class: 'su-deck', 'data-anchor': 'deck' }, h('div', { class: 'su-card back' }, h('span', null, 'STACK'), h('span', null, 'UP')), h('em', null, `${st.deck} left`)),
    st.build.map((pile, b) => {
      const can = myTurn && selCard && fitsOn(selCard, pile);
      const t = top(pile);
      return h('div', { class: 'su-build' + (can ? ' can' : ''), onclick: can ? () => { const s2 = S.sel; S.sel = null; ctx.send({ type: 'play', src: s2.src, i: s2.i, pile: b }); } : null },
        t ? cardEl2(t, { from: st.last?.id === t.id && st.last.seat !== me ? `seat-${st.last.seat}` : null }) : cardEl2(null, { label: 'Start 1' }),
        h('em', null, pile.length ? `next ${pile.length + 1}` : ''));
    }));
  el.append(builds);
  // my area: stock + discards
  const myStock = st.stock[me] || { n: 0, top: null };
  const mineEl = h('div', { class: 'su-mine', 'data-anchor': `seat-${me}` },
    h('div', { class: 'su-stk big' }, h('div', { class: 'su-lab' }, `Stock ${myStock.n}`), cardEl2(myStock.top, { sel: S.sel?.src === 'stock', can: myTurn && st.build.some(p => fitsOn(myStock.top, p)), onclick: myTurn && myStock.top ? () => pick({ src: 'stock', i: 0 }) : null })),
    h('div', { class: 'su-discs' }, h('div', { class: 'su-lab' }, 'Discard piles'), h('div', { class: 'su-drow' }, st.disc[me].map((pl, d) => {
      const discTarget = myTurn && S.sel?.src === 'hand';
      const t = top(pl);
      return h('div', { class: 'su-dpile' + (discTarget ? ' target' : ''), onclick: discTarget ? () => { const s2 = S.sel; S.sel = null; ctx.send({ type: 'discard', i: s2.i, pile: d }); } : null },
        pl.slice(-4, -1).map(c => h('i', { class: 'under t-' + tone(c.v) }, c.v === W ? 'W' : String(c.v))),
        cardEl2(t, { sel: S.sel?.src === 'disc' && S.sel.i === d, can: myTurn && t && st.build.some(p => fitsOn(t, p)), onclick: !discTarget && myTurn && t ? () => pick({ src: 'disc', i: d }) : null, label: '' }));
    }))));
  el.append(mineEl);
  // hand
  el.append(h('div', { class: 'su-hand' }, hand.map((c, i) => cardEl2(c, { from: 'deck', sel: S.sel?.src === 'hand' && S.sel.i === i, can: myTurn && st.build.some(p => fitsOn(c, p)), onclick: myTurn ? () => pick({ src: 'hand', i }) : null }))));
  el.append(logEl(st.log));
}
