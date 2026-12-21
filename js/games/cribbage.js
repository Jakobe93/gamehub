import { h, cardEl, logEl, btn, COLORS } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, removeCard, handRow, same } from '../cards.js';
import { board as drawBoard, SKINS } from './cribbage-boards.js';

const WIN = 121;
const val = c => Math.min(c.r, 10);
const rk = c => c.r;

export function handScore(hand, starter, crib = false) {
  const all = starter ? [...hand, starter] : hand.slice();
  const parts = [];
  let fifteens = 0;
  for (let m = 1; m < 1 << all.length; m++) { let s = 0; for (let i = 0; i < all.length; i++) if (m & 1 << i) s += val(all[i]); if (s === 15) fifteens++; }
  if (fifteens) parts.push([`Fifteen ×${fifteens}`, fifteens * 2]);
  const cnt = {}; all.forEach(c => cnt[c.r] = (cnt[c.r] || 0) + 1);
  let pairs = 0; for (const r in cnt) pairs += cnt[r] * (cnt[r] - 1) / 2;
  if (pairs) parts.push([pairs === 1 ? 'Pair' : `${pairs} pairs`, pairs * 2]);
  let r = 1;
  while (r <= 13) {
    if (!cnt[r]) { r++; continue; }
    let len = 0, mult = 1;
    while (cnt[r + len]) { mult *= cnt[r + len]; len++; }
    if (len >= 3) parts.push([`Run of ${len}${mult > 1 ? ` ×${mult}` : ''}`, len * mult]);
    r += len;
  }
  if (hand.length === 4 && hand.every(c => c.s === hand[0].s)) {
    if (starter && starter.s === hand[0].s) parts.push(['Flush (5)', 5]);
    else if (!crib) parts.push(['Flush', 4]);
  }
  if (starter && hand.some(c => c.r === 11 && c.s === starter.s)) parts.push(['Nobs', 1]);
  return { total: parts.reduce((s, p) => s + p[1], 0), parts };
}
export function pegPoints(pile, count) {
  const parts = [];
  if (count === 15) parts.push(['Fifteen', 2]);
  if (count === 31) parts.push(['Thirty-one', 2]);
  let k = 1; while (k < pile.length && pile[pile.length - 1 - k].r === pile[pile.length - 1].r) k++;
  if (k >= 2) parts.push([['', '', 'Pair', 'Three of a kind', 'Four of a kind'][k], [0, 0, 2, 6, 12][k]]);
  for (let n = pile.length; n >= 3; n--) {
    const rs = pile.slice(-n).map(rk).sort((a, b) => a - b);
    if (rs.every((x, i) => i === 0 || x === rs[i - 1] + 1)) { parts.push([`Run of ${n}`, n]); break; }
  }
  return parts;
}

const sc = (st, seat) => st.p.length === 4 ? seat % 2 : seat;
function add(st, seat, pts, why) {
  if (!pts || st.done) return;
  const k = sc(st, seat);
  st.prev[k] = st.score[k]; st.score[k] += pts;
  say(st, `${st.p[seat].name}: ${why} +${pts}`);
  if (st.score[k] >= WIN) {
    st.score[k] = WIN;
    st.done = { w: st.p.map((_, i) => i).filter(i => sc(st, i) === k) };
    say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} win${st.done.w.length > 1 ? '' : 's'}!`);
  }
}
function deal(st) {
  const n = st.p.length, per = n === 2 ? 6 : 5;
  const d = deck(range(1, 13));
  st.hands = st.p.map((_, i) => d.slice(i * per, i * per + per).sort((a, b) => a.r - b.r));
  st.stock = d.slice(n * per);
  st.crib = n === 3 ? [st.stock.pop()] : [];
  st.discarded = st.p.map(() => false);
  st.starter = null; st.phase = 'discard'; st.show = null;
}
const canPlay = (st, s) => st.play[s].some(c => st.count + val(c) <= 31);
function nextPeg(st) {
  const n = st.p.length;
  for (let k = 1; k <= n; k++) { const s = (st.turn + k) % n; if (canPlay(st, s)) { st.turn = s; return; } }
  // nobody can play: go
  if (st.count !== 31) add(st, st.lastPlayer, 1, 'Go / last card');
  st.count = 0; st.pile = [];
  if (st.play.every(hd => !hd.length)) { startShow(st); return; }
  for (let k = 1; k <= n; k++) { const s = (st.lastPlayer + k) % n; if (st.play[s].length) { st.turn = s; return; } }
}
function startShow(st) {
  const n = st.p.length, order = range(1, n).map(k => (st.dealer + k) % n);
  st.show = [];
  for (const s of order) st.show.push({ seat: s, label: s === st.dealer ? 'Hand (dealer)' : 'Hand', cards: st.hands[s], ...handScore(st.hands[s], st.starter) });
  st.show.push({ seat: st.dealer, label: 'Crib', cards: st.crib, crib: true, ...handScore(st.crib, st.starter, true) });
  st.phase = 'show'; st.showAt = 0;
  runShow(st);
}
// Count the show in order. With muggins on, a human counts their own hand; points they miss go to the next opponent.
function runShow(st) {
  while (st.showAt < st.show.length && !st.done) {
    const it = st.show[st.showAt];
    if (st.muggins && !st.p[it.seat].bot && it.claim == null) return;
    add(st, it.seat, it.claim != null ? Math.min(it.claim, it.total) : it.total, it.crib ? 'crib' : 'hand');
    if (it.claim != null && it.claim < it.total) {
      const n = st.p.length; let opp = (it.seat + 1) % n; if (n === 4) opp = (it.seat + 1) % 4;
      it.mug = { by: opp, pts: it.total - it.claim };
      add(st, opp, it.total - it.claim, `Muggins! (${st.p[it.seat].name} missed ${it.total - it.claim})`);
    }
    st.showAt++;
  }
  st.showAt = st.show.length;
}
function combos(arr, k) { if (k === 0) return [[]]; if (arr.length < k) return []; const [x, ...rest] = arr; return [...combos(rest, k - 1).map(c => [x, ...c]), ...combos(rest, k)]; }

// The board: six skins from cribbage-boards.js, picked per device. The SVG is built from numbers and colours only
// (player names are separate text nodes below it), then parsed as SVG.
const BOARD_KEY = 'gn.cribBoard', DEFAULT_BOARD = 'classic';
const pickedBoard = () => { try { const b = localStorage.getItem(BOARD_KEY); return SKINS[b] ? b : DEFAULT_BOARD; } catch { return DEFAULT_BOARD; } };
function boardEl(lanes, st, me, ctx) {
  const skin = pickedBoard();
  const svgText = drawBoard(skin, { lanes: lanes.map(s => s[0]), score: st.score, prev: st.prev });
  const svg = document.importNode(new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement, true);
  const names = h('div', { class: 'cnames' }, lanes.map((seats, k) => h('span', null, h('i', { style: { background: COLORS[seats[0]] } }), seats.map(s => s === me ? 'You' : st.p[s].name).join(' & '), h('b', { 'data-k': `cs-${k}`, 'data-num': st.score[k] }, String(st.score[k])))));
  const pick = h('div', { class: 'crib-skins', role: 'group', 'aria-label': 'Board' }, Object.entries(SKINS).map(([id, sk]) =>
    h('button', { class: 'chip' + (id === skin ? ' on' : ''), 'aria-pressed': String(id === skin), onclick: () => { try { localStorage.setItem(BOARD_KEY, id); } catch { } ctx.rerender(); } }, sk.name)));
  return h('div', { class: 'crib-board skin-' + skin }, svg, names, h('details', { class: 'crib-pick', open: !!ctx.store.cribPick, ontoggle: e => { ctx.store.cribPick = e.target.open; } }, h('summary', null, `Board: ${SKINS[skin].name}`), pick));
}


// ---------- bots ----------
const mineCrib = (st, seat) => st.dealer === seat || (st.p.length === 4 && st.dealer % 2 === seat % 2);
const team = (st, a, b) => sc(st, a) === sc(st, b);
// cards this seat can't see: the deck minus its own hand, the pile, what's been played and the cut
function unseenFor(st, seat) {
  const seen = new Set([...(st.hands[seat] || []), ...(st.play?.[seat] || []), ...(st.played || []).flat(), st.starter].filter(Boolean).map(c => c.r + c.s));
  return deck(range(1, 13)).filter(c => !seen.has(c.r + c.s));
}
// expected points the next player scores in reply (by rank: pairs, 15s, 31s, runs), weighted by how likely they hold it
function replyRisk(st, seat, pile, cnt, unseen) {
  const n = st.p.length, next = (seat + 1) % n;
  if (team(st, seat, next)) return 0;
  const held = Math.max(1, st.play[next]?.length || 0), total = Math.max(1, unseen.length);
  const byRank = {}; unseen.forEach(c => byRank[c.r] = (byRank[c.r] || 0) + 1);
  let risk = 0;
  for (const r in byRank) {
    const c = { r: +r, s: 'x' }, nc = cnt + val(c); if (nc > 31) continue;
    const pts = pegPoints([...pile, c], nc).reduce((s, p) => s + p[1], 0); if (!pts) continue;
    risk += pts * Math.min(1, byRank[r] * held / total);
  }
  return risk;
}
// keeping cards that can answer 15s and 31s later
function keepBack(rest, cnt) { return rest.some(c => cnt + val(c) === 15 || cnt + val(c) === 31) ? 0.5 : 0; }
function botDiscard(st, seat, lv) {
  const need = st.p.length === 2 ? 2 : 1, hand = st.hands[seat], mine = mineCrib(st, seat);
  const splits = combos(range(0, hand.length - 1), hand.length - need).map(keepIdx => [keepIdx.map(i => hand[i]), hand.filter((_, i) => !keepIdx.includes(i))]);
  if (lv === 1) return splits[Math.floor(Math.random() * splits.length)][1];
  let cuts = null, cribOthers = [];
  if (lv >= 3) {
    if (lv === 5) {
      // Godlike: the cut is the top of the stock, and it knows what the others will throw
      cuts = [st.stock[st.stock.length - 1]];
      cribOthers = [...st.crib, ...st.p.flatMap((_, s) => s === seat || st.discarded[s] ? [] : guessToss(st, s))];
    } else {
      const seen = new Set(hand.map(c => c.r + c.s)); cuts = deck(range(1, 13)).filter(c => !seen.has(c.r + c.s));
    }
  }
  let best = -1e9, pick = splits[0][1];
  for (const [keep, toss] of splits) {
    let v;
    if (!cuts) {
      v = handScore(keep, null).total + keep.filter(c => c.r === 5).length * 0.5;
      const cv = handScore(toss, null, true).total + toss.filter(c => c.r === 5).length * 1.5;
      v += mine ? cv : -cv;
      if (lv === 2 && Math.random() < 0.2) v += Math.random() * 4;
    } else {
      let hs = 0, cs = 0;
      for (const cut of cuts) {
        hs += handScore(keep, cut).total;
        cs += lv === 5 ? handScore([...toss, ...cribOthers], cut, true).total : handScore(toss, cut, true).total + 2.4 * (4 - toss.length) / 2;
      }
      v = (hs + (mine ? cs : -cs)) / cuts.length;
      if (lv >= 4) v += keep.some(c => c.r <= 4) ? 0.3 : 0;   // low cards help in the pegging
    }
    if (v > best) { best = v; pick = toss; }
  }
  return pick;
}
// what another seat would throw (Normal's rules of thumb), for Godlike's crib reading
function guessToss(st, s) {
  const need = st.p.length === 2 ? 2 : 1, hand = st.hands[s], mine = mineCrib(st, s);
  let best = -1e9, pick = hand.slice(0, need);
  for (const keepIdx of combos(range(0, hand.length - 1), hand.length - need)) {
    const keep = keepIdx.map(i => hand[i]), toss = hand.filter((_, i) => !keepIdx.includes(i));
    const v = handScore(keep, null).total + (mine ? 1 : -1) * handScore(toss, null, true).total;
    if (v > best) { best = v; pick = toss; }
  }
  return pick;
}
// Godlike pegging: everyone's cards are known, so search the rest of the pegging and play the best line
// (points for my team minus points for the others; with more than two players the search is cut off after 8 cards)
function godPeg(st, seat) {
  const n = st.p.length, me = sc(st, seat);
  const g0 = { play: st.play.map(hd => hd.slice()), count: st.count, pile: st.pile.slice(), turn: seat, last: st.lastPlayer };
  const legalP = (g, s) => g.play[s].filter(c => g.count + val(c) <= 31);
  function advance(g) {   // after a card or at a go: find who plays next, scoring the go
    for (let k = 1; k <= n; k++) { const s = (g.turn + k) % n; if (legalP(g, s).length) { g.turn = s; return 0; } }
    let pts = 0; if (g.count !== 31) pts = (sc(st, g.last) === me ? 1 : -1);
    g.count = 0; g.pile = [];
    if (g.play.every(hd => !hd.length)) { g.turn = -1; return pts; }
    for (let k = 1; k <= n; k++) { const s = (g.last + k) % n; if (g.play[s].length) { g.turn = s; return pts; } }
    g.turn = -1; return pts;
  }
  function play(g, c) {
    const s = g.turn, ng = { play: g.play.map(hd => hd.slice()), count: g.count + val(c), pile: [...g.pile, c], turn: s, last: s };
    ng.play[s] = ng.play[s].filter(x => x !== c);
    let pts = pegPoints(ng.pile, ng.count).reduce((t, p) => t + p[1], 0);
    if (ng.count === 31) { ng.count = 0; ng.pile = []; }
    if (ng.play.every(hd => !hd.length)) { pts += ng.count === 0 ? 0 : 1; ng.turn = -1; return [ng, (sc(st, s) === me ? 1 : -1) * pts]; }
    const sign = sc(st, s) === me ? 1 : -1;
    return [ng, sign * pts + advance(ng)];
  }
  function search(g, depth) {
    if (g.turn < 0 || depth === 0) return 0;
    const opts = legalP(g, g.turn); if (!opts.length) return 0;
    const maxing = sc(st, g.turn) === me;
    let best = maxing ? -1e9 : 1e9;
    for (const c of opts) { const [ng, pts] = play(g, c); const v = pts + search(ng, depth - 1); best = maxing ? Math.max(best, v) : Math.min(best, v); }
    return best;
  }
  const depth = n === 2 ? 16 : 8;
  let best = -1e9, pick = legalP(g0, seat)[0];
  for (const c of legalP(g0, seat)) { const [ng, pts] = play(g0, c); const v = pts + search(ng, depth - 1) + val(c) * 0.001; if (v > best) { best = v; pick = c; } }
  return pick;
}

// Godlike with two players knows every card of the deal (both hands, the crib and the cut), so it plays the whole deal
// out before it chooses: the pegging searched to the end with both sides playing their best, then the show in counting
// order (the other hand, the dealer's hand, the crib). It plays to reach 121 first; when nobody can this deal, to finish
// it as far ahead as possible.
const BIG = 10000;
function showValue(st, seat, hands, crib, cut, sc0) {
  const d = st.dealer, pone = 1 - d, score = sc0.slice();
  for (const [s, cards, isCrib] of [[pone, hands[pone], false], [d, hands[d], false], [d, crib, true]]) {
    score[s] += handScore(cards, cut, isCrib).total;
    if (score[s] >= WIN) return s === seat ? BIG : -BIG;
  }
  return score[seat] - score[1 - seat];
}
function pegNext(g) {   // after a card: the other player if they can play, else the same one, else a go
  const can = s => g.play[s].some(c => g.count + val(c) <= 31);
  for (const s of [1 - g.turn, g.turn]) if (can(s)) { g.turn = s; return; }
  if (g.count !== 31) { g.sc[g.last] += 1; if (g.sc[g.last] >= WIN) { g.win = g.last; return; } }
  g.count = 0; g.pile = [];
  g.turn = g.play[1 - g.last].length ? 1 - g.last : g.last;
}
function pegStep(g, c) {
  const s = g.turn, ng = { play: g.play.map(hd => hd.slice()), count: g.count + val(c), pile: [...g.pile, c], turn: s, last: s, sc: g.sc.slice() };
  ng.play[s].splice(ng.play[s].indexOf(c), 1);
  ng.sc[s] += pegPoints(ng.pile, ng.count).reduce((t, p) => t + p[1], 0);
  if (ng.sc[s] >= WIN) { ng.win = s; return ng; }
  if (ng.count === 31) { ng.count = 0; ng.pile = []; }
  if (ng.play.every(hd => !hd.length)) {
    if (ng.count !== 0) { ng.sc[s] += 1; if (ng.sc[s] >= WIN) { ng.win = s; return ng; } }
    ng.turn = -1; return ng;
  }
  pegNext(ng); return ng;
}
function pegSearch(seat, g, fin) {
  if (g.win !== undefined) return g.win === seat ? BIG : -BIG;
  if (g.turn < 0) return fin(g.sc);
  const opts = g.play[g.turn].filter(c => g.count + val(c) <= 31), maxing = g.turn === seat, seen = new Set();
  let best = maxing ? -Infinity : Infinity;
  for (const c of opts) {
    if (seen.has(c.r)) continue; seen.add(c.r);   // in the pegging only the rank matters
    const v = pegSearch(seat, pegStep(g, c), fin);
    if (maxing ? v > best : v < best) best = v;
  }
  return best;
}
function scoresBySeat(st) { return [st.score[sc(st, 0)], st.score[sc(st, 1)]]; }
function godDiscard2(st, seat) {
  const opp = 1 - seat, hand = st.hands[seat], cut = st.stock[st.stock.length - 1], d = st.dealer;
  // the other player's throw: known if they have thrown, otherwise what a strong player would throw (they can't see the cut)
  const oppToss = st.discarded[opp] ? st.crib.slice() : botDiscard(st, opp, 3);
  const oppKeep = st.discarded[opp] ? st.hands[opp] : st.hands[opp].filter(c => !oppToss.includes(c));
  const sc0 = scoresBySeat(st);
  if (cut.r === 11) sc0[d] += 2;   // his heels
  let best = -Infinity, pick = null;
  for (const keepIdx of combos(range(0, hand.length - 1), hand.length - 2)) {
    const keep = keepIdx.map(i => hand[i]), toss = hand.filter((_, i) => !keepIdx.includes(i));
    const hands = []; hands[seat] = keep; hands[opp] = oppKeep;
    const crib = [...toss, ...oppToss];
    let v;
    if (sc0[d] >= WIN) v = d === seat ? BIG : -BIG;
    else v = pegSearch(seat, { play: [hands[0].slice(), hands[1].slice()], count: 0, pile: [], turn: 1 - d, last: 1 - d, sc: sc0 }, f => showValue(st, seat, hands, crib, cut, f));
    if (v > best) { best = v; pick = toss; }
  }
  return pick;
}
function godPeg2(st, seat) {
  const hands = st.hands, g = { play: st.play.map(hd => hd.slice()), count: st.count, pile: st.pile.slice(), turn: seat, last: st.lastPlayer ?? seat, sc: scoresBySeat(st) };
  const opts = st.play[seat].filter(c => st.count + val(c) <= 31);
  let best = -Infinity, pick = opts[0];
  for (const c of opts) {
    const v = pegSearch(seat, pegStep(g, c), f => showValue(st, seat, hands, st.crib, st.starter, f)) + val(c) * 0.001;
    if (v > best) { best = v; pick = c; }
  }
  return pick;
}

export default {
  meta: { levels: true, id: 'cribbage', name: 'Cribbage', min: 2, max: 4, hidden: true, blurb: 'Fifteen-two, fifteen-four… race to 121.',
    options: [{ key: 'muggins', label: 'Count your own hand (muggins)', def: false, choices: [['Off', false], ['On', true]] }],
    rules: 'Each player discards to the dealer\'s <b>crib</b> (2 cards with 2 players, 1 with 3–4). A starter card is cut; a Jack gives the dealer 2 (his heels).<br><br><b>Pegging:</b> take turns playing cards, keeping the running count to 31 or less. Score for hitting 15 or 31 (2), pairs (2, 6, 12), runs and the last card (1). If you can\'t play, it\'s a <b>Go</b> and play continues automatically.<br><br><b>The show:</b> hands are counted with the starter for fifteens, pairs, runs, flush and nobs (the Jack of the starter suit), then the dealer counts the crib. First to 121 wins. With 4 players, partners across the table share a score.<br><br><b>Muggins</b> (option): count your own hand and crib. Miss points and your opponent takes them.' },
  setup(p, o = {}) { const st = { p, muggins: !!o.muggins, score: p.length === 4 ? [0, 0] : p.map(() => 0), prev: p.length === 4 ? [0, 0] : p.map(() => 0), dealer: 0, log: [], done: null }; deal(st); return st; },
  view(st, seat) {
    const v = { ...st };
    v.hands = st.phase === 'show' ? st.hands : st.hands.map((hd, i) => i === seat ? hd : hd.length);
    if (st.play) v.play = st.play.map((hd, i) => i === seat ? hd : hd.length);
    v.crib = st.phase === 'show' ? st.crib : st.crib.length;
    v.stock = st.stock.length;
    if (st.phase === 'show') v.show = st.show.map((it, k) => k < st.showAt ? it : { ...it, total: null, parts: null });
    return v;
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'show' && st.showAt < st.show.length) return [st.show[st.showAt].seat];
    if (st.phase === 'discard') return st.p.map((_, i) => i).filter(i => !st.discarded[i]);
    if (st.phase === 'show') return humanSeats(st);
    return [st.turn];
  },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'discard') {
      const need = st.p.length === 2 ? 2 : 1;
      if (st.discarded[seat]) fail('Already discarded');
      if (!Array.isArray(a.cards) || a.cards.length !== need) fail(`Pick ${need} card${need > 1 ? 's' : ''} for the crib`);
      const hand = st.hands[seat].slice();
      a.cards.forEach(c => st.crib.push(removeCard(hand, c)));
      st.hands[seat] = hand; st.discarded[seat] = true;
      if (st.discarded.every(Boolean)) {
        st.starter = st.stock.pop();
        if (st.starter.r === 11) add(st, st.dealer, 2, 'His heels');
        st.play = st.hands.map(hd => hd.slice());
        st.count = 0; st.pile = []; st.played = st.p.map(() => []);
        st.turn = st.dealer; st.lastPlayer = st.dealer; st.phase = 'peg';
        if (!st.done) nextPeg(st);
      }
      return;
    }
    if (st.phase === 'show' && a.type === 'claim') {
      const it = st.show[st.showAt];
      if (!it || it.seat !== seat || it.claim != null) fail('Not your count');
      const n = Math.max(0, Math.min(29, a.n | 0));
      it.claim = n; if (n > it.total) say(st, `${st.p[seat].name} claims ${n} but it's ${it.total}`);
      runShow(st); return;
    }
    if (st.phase === 'show') { if (a.type !== 'next') fail('Waiting'); if (st.showAt < st.show.length) fail('Still counting'); st.dealer = (st.dealer + 1) % st.p.length; deal(st); return; }
    if (seat !== st.turn) fail('Not your turn');
    const c = st.play[seat].find(x => same(x, a.card));
    if (!c) fail('You don\'t have that card');
    if (st.count + val(c) > 31) fail('That would go over 31');
    removeCard(st.play[seat], c);
    st.count += val(c); st.pile.push(c); st.played[seat].push(c); st.lastPlayer = seat;
    for (const [why, p] of pegPoints(st.pile, st.count)) add(st, seat, p, why);
    if (st.done) return;
    if (st.count === 31) { st.count = 0; st.pile = []; if (st.play.every(hd => !hd.length)) { startShow(st); return; } st.turn = seat; for (let k = 1; k <= st.p.length; k++) { const s = (seat + k) % st.p.length; if (st.play[s].length) { st.turn = s; break; } } return; }
    if (st.play.every(hd => !hd.length)) { add(st, seat, 1, 'Last card'); if (!st.done) startShow(st); return; }
    nextPeg(st);
  },
  // Five levels (picked per bot in the lobby): Easy plays at random, Normal uses quick rules of thumb, Hard averages over
  // every possible cut, Expert also reads the pegging ahead, and Godlike cheats: it sees the cut card and everyone's hand,
  // and with two players plays out the whole deal (pegging and show) to reach 121 first.
  bot(st, seat) {
    const lv = st.p[seat].level || 2;
    if (st.phase === 'show') return st.showAt < st.show.length ? { type: 'claim', n: st.show[st.showAt].total } : { type: 'next' };
    if (st.phase === 'discard') return { cards: lv === 5 && st.p.length === 2 ? godDiscard2(st, seat) : botDiscard(st, seat, lv) };
    const opts = st.play[seat].filter(c => st.count + val(c) <= 31);
    if (lv === 1 || opts.length === 1) return { card: opts[Math.floor(Math.random() * opts.length)] };
    if (lv === 5) return { card: st.p.length === 2 ? godPeg2(st, seat) : godPeg(st, seat) };
    let best = -1e9, pick = opts[0];
    const unseen = lv >= 4 ? unseenFor(st, seat) : null;
    for (const c of opts) {
      const cnt = st.count + val(c), pile = [...st.pile, c];
      let v = pegPoints(pile, cnt).reduce((s, p) => s + p[1], 0) * 10;
      if (lv >= 4) v -= replyRisk(st, seat, pile, cnt, unseen) * 10;   // what the next player is likely to score off this
      else { if (cnt === 5 || cnt === 21) v -= 6; if (cnt < 15 && cnt + 10 >= 15 && cnt !== 5) v -= 1; }
      v += val(c) * 0.3;
      if (lv === 4) v += keepBack(st.play[seat].filter(x => x !== c), cnt) * 2;
      if (lv === 2 && Math.random() < 0.15) v += Math.random() * 30;      // Normal slips up now and then
      if (v > best) { best = v; pick = c; }
    }
    return { card: pick };
  },
  render(el, st, ctx) {
    const me = ctx.seat, n = st.p.length;
    // score pegs
    const lanes = n === 4 ? [[0, 2], [1, 3]] : st.p.map((_, i) => [i]);
    el.append(boardEl(lanes, st, me, ctx));
    const myTurn = !st.done && st.turn === me && st.phase === 'peg';
    let status;
    if (st.done) status = `${st.done.w.map(i => st.p[i].name).join(' & ')} win${st.done.w.length > 1 ? '' : 's'}!`;
    else if (st.phase === 'discard') status = st.discarded[me] ? 'Waiting for the others…' : `Pick ${n === 2 ? 2 : 1} for ${st.dealer === me ? 'your' : st.p[st.dealer].name + '\'s'} crib`;
    else if (st.phase === 'show') status = 'The show';
    else status = myTurn ? 'Your play' : `${st.p[st.turn].name} to play`;
    el.append(h('div', { class: 'status' }, status));
    if (st.phase === 'peg' || (st.phase === 'discard' && st.starter)) {
      el.append(h('div', { class: 'table crib-table' },
        h('div', { class: 'row center' }, h('div', { class: 'center small' }, cardEl(st.starter), h('div', null, 'starter')),
          h('div', { class: 'count' }, h('div', { class: 'big-count', 'data-k': 'count', 'data-v': st.count }, st.count), h('div', { class: 'small' }, 'count')),
          h('div', { class: 'center small' }, cardEl(null, { back: true }), h('div', null, `${st.p[st.dealer].name}'s crib`))),
        h('div', { class: 'pile', 'data-sink': 'count' }, st.pile.map(c => cardEl(c, { small: true, from: `seat-${st.played.findIndex(pl => pl.some(x => x.r === c.r && x.s === c.s))}`, to: 'count' }))),
        h('div', { class: 'played' }, st.p.map((p, i) => h('div', { class: 'pl' + (st.turn === i ? ' on' : '') }, h('span', { class: 'pname' + (st.turn === i ? ' turn' : ''), 'data-anchor': `seat-${i}` }, i === me ? 'You' : p.name), ' ', st.played[i].map(c => cardEl(c, { small: true, k: null, dim: !st.pile.some(x => same(x, c)) })))))));
    }
    if (st.phase === 'show') {
      el.append(h('div', { class: 'row center' }, cardEl(st.starter), h('span', { class: 'muted' }, ' starter')));
      st.show.forEach((sh, k) => {
        if (k > st.showAt) return;
        const who = sh.seat === me ? 'You' : st.p[sh.seat].name;
        if (k === st.showAt) {
          el.append(h('div', { class: 'show-row' }, h('div', null, h('b', null, `${who} · ${sh.label}`), h('span', { class: 'muted' }, sh.seat === me ? ' · count it yourself' : ' · counting…')),
            h('div', { class: 'hand mini' }, sh.cards.map(c => cardEl(c, { small: true }))),
            sh.seat === me ? h('div', { class: 'claim' }, range(0, 29).filter(x => x !== 19 && x !== 25 && x !== 26 && x !== 27).map(x => btn(String(x), () => ctx.send({ type: 'claim', n: x }), 'small'))) : null));
          return;
        }
        el.append(h('div', { class: 'show-row' },
          h('div', null, h('b', null, `${who} · ${sh.label}`), h('span', { class: 'good' }, ` +${sh.claim != null ? Math.min(sh.claim, sh.total) : sh.total}`), sh.mug ? h('span', { class: 'bad' }, ` · Muggins: ${st.p[sh.mug.by].name} +${sh.mug.pts}`) : null),
          h('div', { class: 'hand mini' }, sh.cards.map(c => cardEl(c, { small: true, k: `show-${sh.seat}-${sh.label}-${c.r}${c.s}` }))),
          h('div', { class: 'small muted' }, sh.parts.length ? sh.parts.map(p => `${p[0]} ${p[1]}`).join(' · ') : 'Nineteen (nothing!)')));
      });
      if (!st.done && st.showAt >= st.show.length) el.append(h('div', { class: 'row center' }, btn('Next deal', () => ctx.send({ type: 'next' }), 'primary')));
    } else {
      const sel = ctx.store.sel ||= [];
      if (st.phase === 'discard' && !st.discarded[me] && Array.isArray(st.hands[me])) {
        const hand = st.hands[me], need = n === 2 ? 2 : 1;
        el.append(handRow(hand, { ok: () => true, sel: sel.map(c => hand.findIndex(x => same(x, c))), onTap: c => { const k = sel.findIndex(x => same(x, c)); if (k >= 0) sel.splice(k, 1); else if (sel.length < need) sel.push(c); ctx.rerender(); } }));
        el.append(h('div', { class: 'row center' }, btn(`Send to crib (${sel.length}/${need})`, () => { ctx.send({ cards: sel.slice() }); ctx.store.sel = []; }, 'primary', sel.length !== need)));
      } else if (st.phase === 'peg' && Array.isArray(st.play[me])) {
        el.append(handRow(st.play[me], { ok: c => myTurn && st.count + val(c) <= 31, onTap: c => ctx.send({ card: c }) }));
      } else if (Array.isArray(st.hands[me])) el.append(handRow(st.hands[me]));
    }
    el.append(logEl(st.log));
  }
};
