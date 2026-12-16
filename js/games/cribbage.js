import { h, cardEl, logEl, btn, COLORS } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, removeCard, handRow, same } from '../cards.js';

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

// A real 121-hole board: each lane runs out along one row and back along the next, in groups of five
const HX = j => 46 + j * 8.6 + Math.floor(j / 5) * 6.5;
function holeXY(lane, hole, n) {
  const y0 = 22 + lane * 40;
  if (hole <= 0) return [18, y0 + 6];
  if (hole >= 121) return [618, 14 + n * 20];
  const k = hole - 1;
  return k < 60 ? [HX(k), y0] : [HX(119 - k), y0 + 13];
}
function boardEl(lanes, st, me) {
  const n = lanes.length, H = 26 + n * 40;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 640 ${H}`); svg.setAttribute('class', 'cboard');
  const add = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null) e.setAttribute(k, at[k]); svg.append(e); return e; };
  add('rect', { x: 2, y: 2, width: 636, height: H - 4, rx: 14, class: 'wood' });
  add('circle', { cx: 618, cy: 14 + n * 20, r: 7, class: 'hole fin' });
  lanes.forEach((seats, l) => {
    const col = COLORS[seats[0]], y0 = 22 + l * 40;
    add('rect', { x: 38, y: y0 - 8, width: 562, height: 29, rx: 6, fill: col, opacity: 0.16 });
    for (let k = 0; k < 120; k++) { const [x, y] = holeXY(l, k + 1, n); add('circle', { cx: x, cy: y, r: 2.2, class: 'hole' }); }
    for (const v of [st.prev[l], st.score[l]]) {
      const [x, y] = holeXY(l, v, n);
      add('circle', { cx: x, cy: y, r: 5, fill: col, class: 'cpeg' + (v === st.prev[l] && v !== st.score[l] ? ' back' : ''), 'data-k': v === st.score[l] ? `peg-${l}` : `pegb-${l}` });
    }
  });
  for (const m of [30, 60, 90]) { const [x] = holeXY(0, m <= 60 ? m : 121 - m, n); add('text', { x: x - 3, y: H - 6, class: 'mark' }).textContent = m; }
  const names = h('div', { class: 'cnames' }, lanes.map((seats, k) => h('span', null, h('i', { style: { background: COLORS[seats[0]] } }), seats.map(s => s === me ? 'You' : st.p[s].name).join(' & '), h('b', { 'data-k': `cs-${k}`, 'data-num': st.score[k] }, String(st.score[k])))));
  return h('div', { class: 'crib-board' }, svg, names);
}

export default {
  meta: { id: 'cribbage', name: 'Cribbage', min: 2, max: 4, hidden: true, blurb: 'Fifteen-two, fifteen-four… race to 121.',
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
  bot(st, seat) {
    if (st.phase === 'show') return st.showAt < st.show.length ? { type: 'claim', n: st.show[st.showAt].total } : { type: 'next' };
    if (st.phase === 'discard') {
      const need = st.p.length === 2 ? 2 : 1, hand = st.hands[seat];
      const mine = st.dealer === seat || (st.p.length === 4 && st.dealer % 2 === seat % 2);
      let best = -1e9, pick = null;
      for (const keepIdx of combos(range(0, hand.length - 1), hand.length - need)) {
        const keep = keepIdx.map(i => hand[i]), toss = hand.filter((_, i) => !keepIdx.includes(i));
        let v = handScore(keep, null).total + keep.filter(c => c.r === 5).length * 0.5;
        const cv = handScore(toss, null, true).total + toss.filter(c => c.r === 5).length * 1.5;
        v += mine ? cv : -cv;
        if (v > best) { best = v; pick = toss; }
      }
      return { cards: pick };
    }
    const opts = st.play[seat].filter(c => st.count + val(c) <= 31);
    let best = -1e9, pick = opts[0];
    for (const c of opts) {
      const cnt = st.count + val(c);
      let v = pegPoints([...st.pile, c], cnt).reduce((s, p) => s + p[1], 0) * 10;
      if (cnt === 5 || cnt === 21) v -= 6;
      if (cnt < 15 && cnt + 10 >= 15 && cnt !== 5) v -= 1;
      v += val(c) * 0.3;
      if (v > best) { best = v; pick = c; }
    }
    return { card: pick };
  },
  render(el, st, ctx) {
    const me = ctx.seat, n = st.p.length;
    // score pegs
    const lanes = n === 4 ? [[0, 2], [1, 3]] : st.p.map((_, i) => [i]);
    el.append(boardEl(lanes, st, me));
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
