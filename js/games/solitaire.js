// Solitaire: Klondike (draw 1 or 3) and Spider (1, 2 or 4 suits). Everyone in the room gets the same deal and plays
// it at the same time; the first to clear it wins (if nobody can, most cards home wins). One player is plain solitaire.
// Tap a card to send it where it fits best; if it fits nowhere it stays picked so you can tap where it should go.
import { h, btn, cardEl, COLORS } from '../ui.js';
import { fail, say } from '../engine.js';
import { level } from '../botkit.js';
import { confetti } from '../anim.js';

const SUITS = ['S', 'H', 'D', 'C'], RED = { H: 1, D: 1 };
const suitOf = c => SUITS[Math.floor(c / 13) % 4], rankOf = c => c % 13 + 1, red = c => !!RED[suitOf(c)];
const toCard = c => ({ r: rankOf(c), s: suitOf(c) });
function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const VARIANTS = { k1: 'Klondike · draw 1', k3: 'Klondike · draw 3', s1: 'Spider · 1 suit', s2: 'Spider · 2 suits', s4: 'Spider · 4 suits' };
const spider = v => v[0] === 's';

function deal(v, seed) {
  const r = rng(seed);
  if (!spider(v)) {
    const deck = shuffle([...Array(52).keys()], r), t = [];
    for (let i = 0; i < 7; i++) { t.push([]); for (let j = 0; j <= i; j++) t[i].push({ c: deck.pop(), u: j === i }); }
    return { t, stock: deck, waste: [], f: [[], [], [], []], runs: 0 };
  }
  // spider: two decks; with fewer suits the cards repeat the same one or two suits
  const suits = +v[1], deck = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 13; k++) deck.push((d % suits) * 13 + k);
  shuffle(deck, r);
  const t = [];
  for (let i = 0; i < 10; i++) { const n = i < 4 ? 6 : 5; t.push([]); for (let j = 0; j < n; j++) t[i].push({ c: deck.pop(), u: j === n - 1 }); }
  return { t, stock: deck, waste: [], f: [], runs: 0 };
}
function setup(p, o = {}) {
  const v = VARIANTS[o.v] ? o.v : 'k1', seed = (Math.random() * 2 ** 31) | 0;
  return { p, v, seed, B: p.map(() => ({ ...deal(v, seed), moves: 0, done: false, won: false, at: 0, hist: [] })), t0: Date.now(), order: [], log: [], over: false, wins: p.map(() => 0) };
}
const home = (st, B) => spider(st.v) ? B.runs * 13 : B.f.reduce((a, f) => a + f.length, 0);
const turn = st => st.over ? [] : st.p.map((_, i) => i).filter(i => !st.B[i].done);

// ---- rules ----
function canFound(B, c) { const f = B.f.find(f => f.length && suitOf(f[f.length - 1]) === suitOf(c)) || B.f.find(f => !f.length); if (!f) return null; const top = f[f.length - 1]; return (top == null ? rankOf(c) === 1 : suitOf(top) === suitOf(c) && rankOf(c) === rankOf(top) + 1) ? f : null; }
function runOk(st, col, i) {   // can the cards from index i to the end move together?
  for (let k = i; k < col.length; k++) if (!col[k].u) return false;
  for (let k = i; k < col.length - 1; k++) {
    const a = col[k].c, b = col[k + 1].c;
    if (rankOf(a) !== rankOf(b) + 1) return false;
    if (spider(st.v) ? suitOf(a) !== suitOf(b) : red(a) === red(b)) return false;
  }
  return true;
}
function fits(st, card, dest) {
  if (!dest.length) return spider(st.v) || rankOf(card) === 13;
  const top = dest[dest.length - 1]; if (!top.u) return false;
  return rankOf(top.c) === rankOf(card) + 1 && (spider(st.v) || red(top.c) !== red(card));
}
function flipTop(col) { if (col.length && !col[col.length - 1].u) col[col.length - 1].u = true; }
function checkRuns(st, B, col) {   // spider: a full K..A run of one suit goes home
  if (col.length < 13) return;
  const i = col.length - 13; if (!col[i].u || rankOf(col[i].c) !== 13 || !runOk(st, col, i)) return;
  col.splice(i, 13); B.runs++; flipTop(col);
}
const snap = B => JSON.stringify({ t: B.t, stock: B.stock, waste: B.waste, f: B.f, runs: B.runs, moves: B.moves });
function act(st, seat, a) {
  if (a.type === 'next') { if (!st.over) fail('Game still going'); const n = setup(st.p, { v: st.v }); n.wins = st.wins; Object.assign(st, n); return; }
  const B = st.B[seat]; if (!B || B.done || st.over) fail('Not playing');
  const before = snap(B);
  if (a.type === 'giveup') { B.done = true; finish(st); return; }
  if (a.type === 'undo') { const prev = B.hist.pop(); if (!prev) fail('Nothing to undo'); Object.assign(B, JSON.parse(prev)); B.moves++; return; }
  if (a.type === 'draw') {
    if (spider(st.v)) {
      if (B.stock.length < 10) fail('No more deals');
      if (B.t.some(c => !c.length)) fail('Fill every column before dealing');
      for (const col of B.t) col.push({ c: B.stock.pop(), u: true });
      for (const col of B.t) checkRuns(st, B, col);
    } else {
      const n = st.v === 'k3' ? 3 : 1;
      if (!B.stock.length) { if (!B.waste.length) fail('Nothing left to draw'); B.stock = B.waste.reverse(); B.waste = []; B.passes = (B.passes || 0) + 1; }
      else for (let k = 0; k < n && B.stock.length; k++) B.waste.push(B.stock.pop());
    }
  } else if (a.type === 'move') {
    const { from, i, to, j } = a;
    let cards;
    if (from === 'w') { if (spider(st.v) || !B.waste.length) fail('Empty'); cards = [{ c: B.waste[B.waste.length - 1], u: true }]; }
    else if (from === 'f') { const f = B.f[i]; if (!f?.length || spider(st.v)) fail('Empty'); cards = [{ c: f[f.length - 1], u: true }]; }
    else if (from === 't') { const col = B.t[i]; const k = a.k ?? col?.length - 1; if (!col || k < 0 || k >= col.length || !runOk(st, col, k)) fail("Those cards can't move together"); cards = col.slice(k); }
    else fail('Bad move');
    if (to === 'f') {
      if (cards.length !== 1 || spider(st.v)) fail('One card at a time to the foundation');
      const f = canFound(B, cards[0].c); if (!f) fail("It doesn't go there yet"); f.push(cards[0].c);
    } else if (to === 't') {
      const dest = B.t[j]; if (!dest || (from === 't' && i === j)) fail('Bad move');
      if (!fits(st, cards[0].c, dest)) fail(dest.length ? `Needs a ${spider(st.v) ? '' : red(cards[0].c) ? 'black ' : 'red '}${['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rankOf(cards[0].c) + 1] || 'higher card'}` : 'Only a King goes in an empty column');
      dest.push(...cards.map(x => ({ c: x.c, u: true })));
    } else fail('Bad move');
    if (from === 'w') B.waste.pop(); else if (from === 'f') B.f[i].pop(); else { B.t[i].splice(B.t[i].length - cards.length); flipTop(B.t[i]); }
    if (spider(st.v) && to === 't') checkRuns(st, B, B.t[j]);
  } else if (a.type === 'auto') {   // send everything that can go home
    let moved = true, any = false;
    while (moved) {
      moved = false;
      if (B.waste.length && canFound(B, B.waste[B.waste.length - 1])) { canFound(B, B.waste[B.waste.length - 1]).push(B.waste.pop()); moved = any = true; }
      for (const col of B.t) if (col.length && col[col.length - 1].u && canFound(B, col[col.length - 1].c)) { canFound(B, col[col.length - 1].c).push(col.pop().c); flipTop(col); moved = any = true; }
    }
    if (!any) fail('Nothing can go home right now');
  } else fail('Unknown move');
  B.moves++; B.hist.push(before); if (B.hist.length > 40) B.hist.shift();
  if (spider(st.v)) B.peak = a.type === 'draw' || a.type === 'undo' ? sValue(st, B) : Math.max(B.peak ?? -1e9, sValue(st, B));   // bots must beat this to keep moving
  const total = spider(st.v) ? 104 : 52;
  if (home(st, B) === total) { B.done = B.won = true; B.at = Date.now() - st.t0; st.order.push(seat); say(st, `${st.p[seat].name} cleared it in ${fmt(B.at)}!`); }
  finish(st);
}
function finish(st) {
  // the first to clear it wins at once; if nobody does, it's over when everyone has given up (most cards home wins)
  if (!st.order.length && !st.B.every(B => B.done)) return;
  const w = st.order.length ? st.order[0] : st.B.map((B, i) => [home(st, B), -B.moves, i]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0][2];
  st.over = true; st.done = { w: [w] }; st.wins[w]++;
  if (!st.order.length) say(st, st.p.length > 1 ? `Nobody cleared it. ${st.p[w].name} got the most cards home.` : 'Out of moves.');
}
const fmt = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
function view(st, seat) {
  return { ...st, B: st.B.map((B, i) => i === seat || seat == null || seat < 0 ? { ...B, hist: B.hist.length } : { done: B.done, won: B.won, at: B.at, moves: B.moves, home: home(st, B), runs: B.runs, hidden: true }) };
}

// ---- bots ----
function moves(st, B) {
  const out = [];
  if (!spider(st.v)) {
    if (B.waste.length) { const c = B.waste[B.waste.length - 1]; if (canFound(B, c)) out.push({ a: { type: 'move', from: 'w', to: 'f' }, why: 'home', rank: rankOf(c) }); B.t.forEach((d, j) => { if (fits(st, c, d)) out.push({ a: { type: 'move', from: 'w', to: 't', j }, why: 'waste' }); }); }
    B.t.forEach((col, i) => { if (col.length && col[col.length - 1].u && canFound(B, col[col.length - 1].c)) out.push({ a: { type: 'move', from: 't', i, to: 'f' }, why: 'home', rank: rankOf(col[col.length - 1].c), reveal: col.length > 1 && !col[col.length - 2].u }); });
  }
  B.t.forEach((col, i) => {
    const k0 = col.findIndex(x => x.u); if (k0 < 0) return;
    for (let k = k0; k < col.length; k++) {
      if (!runOk(st, col, k)) continue;
      B.t.forEach((d, j) => {
        if (i === j || !fits(st, col[k].c, d)) return;
        const reveal = k > 0 && !col[k - 1].u, empties = k === 0, toEmpty = !d.length;
        // same-suit links made minus links broken: a move that only breaks a run is a step backwards
        const breaks = k > 0 && col[k - 1].u && suitOf(col[k - 1].c) === suitOf(col[k].c) && rankOf(col[k - 1].c) === rankOf(col[k].c) + 1 ? 1 : 0;
        const joins = d.length && suitOf(d[d.length - 1].c) === suitOf(col[k].c) ? 1 : 0;
        out.push({ a: { type: 'move', from: 't', i, k, to: 't', j }, why: 'tab', reveal, empties, toEmpty, delta: joins - breaks, joinSuit: joins - breaks > 0, run: col.length - k });
      });
    }
  });
  return out;
}
// Spider search: score a position, then look one or two moves ahead (using empty columns as a parking spot)
function sValue(st, B) {
  let v = B.runs * 300, down = 0, links = 0, empty = 0;
  for (const col of B.t) {
    if (!col.length) { empty++; continue; }
    for (let k = 0; k < col.length; k++) { if (!col[k].u) down++; else if (k + 1 < col.length && suitOf(col[k].c) === suitOf(col[k + 1].c) && rankOf(col[k].c) === rankOf(col[k + 1].c) + 1) links++; }
  }
  return v - down * 18 + links * 6 + empty * 14;
}
function sApply(st, B, m) {
  const n = { t: B.t.map(c => c.map(x => ({ ...x }))), runs: B.runs, stock: B.stock };
  const col = n.t[m.i], cards = col.splice(m.k); flipTop(col); n.t[m.j].push(...cards); checkRuns(st, n, n.t[m.j]);
  return n;
}
function spiderSearch(st, B, depth) {
  const tabMoves = X => moves(st, X).filter(m => m.why === 'tab').map(m => m.a);
  const base = Math.max(sValue(st, B), B.peak ?? -1e9);
  let best = null, bv = base + 0.5;
  for (const m of tabMoves(B)) {
    const n1 = sApply(st, B, m); let v = sValue(st, n1);
    if (depth > 1) for (const m2 of tabMoves(n1)) {
      const n2 = sApply(st, n1, m2); let v2 = sValue(st, n2) - 0.5;
      if (depth > 2) for (const m3 of tabMoves(n2)) { const v3 = sValue(st, sApply(st, n2, m3)) - 1; if (v3 > v2) v2 = v3; }
      if (v2 > v) v = v2;
    }
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}
function bot(st, seat) {
  if (st.over) return { type: 'next' };
  const B = st.B[seat], lv = level(st, seat), all = moves(st, B);
  if (B.moves > 1500) return { type: 'giveup' };
  if (spider(st.v) && lv >= 3) {
    const m = spiderSearch(st, B, lv >= 4 ? 2 : 1);
    if (m) return m;
  }
  const score = m => {
    if (m.why === 'home') return m.rank <= 2 ? 100 : 60 + (m.reveal ? 20 : 0) - (lv >= 4 && m.rank > 4 ? 25 : 0);
    if (m.why === 'waste') return 40;
    if (m.toEmpty) return m.reveal && (spider(st.v) || rankOf(B.t[m.a.i][m.a.k].c) === 13) ? 30 : -50;   // don't shuffle cards into empty columns for nothing
    if (m.reveal) return 55 + (spider(st.v) ? m.delta * 10 + m.run : 0);
    if (m.empties && !m.toEmpty && (!spider(st.v) || m.delta >= 0)) return 45;
    if (spider(st.v) && m.delta > 0) return 35 + m.run;
    return -40;   // a pointless shuffle between columns
  };
  let best = null, bs = 0;
  for (const m of all) { const s = score(m) + (lv <= 2 ? Math.random() * 60 - 20 : Math.random() * 4); if (s > bs) { bs = s; best = m; } }
  if (best && !(lv === 1 && Math.random() < 0.25)) return best.a;
  // nothing useful on the table: deal/draw, or give up when the stock is spent
  if (spider(st.v)) {
    if (B.stock.length >= 10 && !B.t.some(c => !c.length)) return { type: 'draw' };
    // an empty column must be filled before dealing: put the end of the deepest pile there
    if (B.stock.length >= 10) { const f = all.filter(m => m.toEmpty).sort((a, b) => (b.reveal - a.reveal) || (B.t[b.a.i].length - B.t[a.a.i].length))[0]; if (f) return f.a; }
    return { type: 'giveup' };
  }
  if (B.stock.length || B.waste.length) { if ((B.passes || 0) > (st.v === 'k3' ? 8 : 3) && !B.stock.length) return { type: 'giveup' }; return { type: 'draw' }; }
  return { type: 'giveup' };
}

// ---- drawing ----
function render(el, st, ctx) {
  const me = ctx.seat, B = st.B[me], sp = spider(st.v), S = ctx.store;
  const playing = B && !B.hidden && !B.done && !st.over;
  // the race strip
  if (st.p.length > 1) el.append(h('div', { class: 'sol-race' }, st.p.map((p, i) => { const b = st.B[i], n = b.hidden ? b.home : home(st, b), total = sp ? 104 : 52;
    return h('div', { class: 'sol-runner' + (i === me ? ' me' : '') }, h('span', { style: { color: COLORS[i % COLORS.length] } }, p.name), h('div', { class: 'sol-bar' }, h('i', { style: { width: (n / total * 100) + '%', background: COLORS[i % COLORS.length] } })), h('small', null, b.won ? `✓ ${fmt(b.at)}` : b.done ? 'out' : `${n}/${total}`)); })));
  if (!B || B.hidden) { el.append(h('p', { class: 'muted center' }, 'Watching the race.')); return; }
  const tap = fn => playing ? fn : null;
  const send = a => { S.sel = null; ctx.send(a); };
  // best place for a card (or the run starting at it): home first, then a column that takes it
  const autoMove = (from, i, k) => {
    const col = from === 't' ? B.t[i] : null, card = from === 'w' ? B.waste[B.waste.length - 1] : from === 'f' ? B.f[i][B.f[i].length - 1] : col[k].c;
    const top = from !== 't' || k === col.length - 1;
    if (!sp && top && from !== 'f' && canFound(B, card)) return { type: 'move', from, i, k, to: 'f' };
    if (from === 't' && !runOk(st, col, k)) return null;
    const order = B.t.map((d, j) => j).filter(j => !(from === 't' && j === i) && fits(st, card, B.t[j]));
    // prefer a column with cards (same suit first in Spider), then an empty one
    order.sort((a, b) => (!B.t[a].length) - (!B.t[b].length) || (sp ? (suitOf(B.t[b].at(-1)?.c ?? -1) === suitOf(card)) - (suitOf(B.t[a].at(-1)?.c ?? -1) === suitOf(card)) : 0));
    return order.length ? { type: 'move', from, i, k, to: 't', j: order[0] } : null;
  };
  const pick = (from, i, k) => {
    const sel = S.sel;
    if (sel && !(sel.from === from && sel.i === i)) {   // second tap: move the picked cards here
      if (from === 't') return send({ type: 'move', from: sel.from, i: sel.i, k: sel.k, to: 't', j: i });
      if (from === 'f') return send({ type: 'move', from: sel.from, i: sel.i, k: sel.k, to: 'f' });
    }
    const m = autoMove(from, i, k);
    if (m) return send(m);
    S.sel = sel && sel.from === from && sel.i === i && sel.k === k ? null : { from, i, k }; ctx.rerender();
  };
  const isSel = (from, i, k) => S.sel && S.sel.from === from && S.sel.i === i && (from !== 't' || k >= S.sel.k);
  const board = h('div', { class: 'table sol' + (sp ? ' spider' : '') });
  // top row
  const top = h('div', { class: 'sol-top' });
  const stockEl = h('div', { class: 'sol-slot clickable', onclick: tap(() => send({ type: 'draw' })) }, B.stock.length ? cardEl(null, { back: true, k: null }) : h('div', { class: 'sol-empty' }, sp ? '' : '↻'));
  if (sp) stockEl.append(h('small', { class: 'sol-count' }, `${Math.floor(B.stock.length / 10)} deals`));
  top.append(stockEl);
  if (!sp) {
    const w = B.waste.slice(st.v === 'k3' ? -3 : -1);
    top.append(h('div', { class: 'sol-waste' + (st.v === 'k3' ? ' fan' : '') }, w.map((c, n) => { const last = n === w.length - 1; return h('div', { class: 'sol-wc' }, cardEl(toCard(c), { k: 'c' + c, sel: last && isSel('w', 0), onclick: last ? tap(() => pick('w', 0)) : null })); })));
    top.append(h('div', { class: 'sol-gap' }));
    B.f.forEach((f, i) => top.append(h('div', { class: 'sol-slot found', onclick: tap(() => S.sel ? pick('f', i) : f.length && pick('f', i)) }, f.length ? cardEl(toCard(f[f.length - 1]), { k: 'c' + f[f.length - 1], sel: isSel('f', i) }) : h('div', { class: 'sol-empty' }, 'A'))));
  } else top.append(h('div', { class: 'sol-gap' }), h('div', { class: 'sol-runs' }, Array.from({ length: 8 }, (_, i) => h('i', { class: i < B.runs ? 'on' : '' }, i < B.runs ? '♠' : ''))));
  board.append(top);
  // tableau
  const tab = h('div', { class: 'sol-tab' });
  B.t.forEach((col, i) => {
    const c = h('div', { class: 'sol-col' + (S.sel && !col.length ? ' target' : ''), onclick: tap(e => { if (e.target === e.currentTarget && S.sel) pick('t', i, 0); }) });
    let y = 0; const step = col.length > 12 ? 0.6 : 1;
    col.forEach((x, k) => {
      const face = x.u ? cardEl(toCard(x.c), { k: 'c' + x.c + '-' + i + '-' + k, sel: isSel('t', i, k), onclick: tap(e => { e.stopPropagation(); pick('t', i, k); }) }) : cardEl(null, { back: true, k: null });
      // a big rank and suit in the corner: stacked cards only show their top strip
      if (x.u) face.append(h('span', { class: 'sol-idx' + (red(x.c) ? ' r' : '') }, ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rankOf(x.c) - 1], { S: '♠', H: '♥', D: '♦', C: '♣' }[suitOf(x.c)]));
      const node = h('div', { class: 'sol-card', style: { top: `calc(var(--cw) * ${y.toFixed(3)})` } }, face);
      c.append(node); y += (x.u ? 0.36 : 0.16) * step;
    });
    c.style.minHeight = `calc(var(--cw) * ${(1.4 + y).toFixed(3)})`;
    tab.append(c);
  });
  board.append(tab);
  el.append(board);
  // buttons
  const elapsed = (B.won ? B.at : Date.now() - st.t0);
  el.append(h('div', { class: 'row center sol-btns' },
    h('span', { class: 'muted small' }, `${VARIANTS[st.v]} · ${B.moves} moves · ${fmt(elapsed)}`),
    playing ? btn('Undo', () => send({ type: 'undo' }), 'small', !B.hist) : null,
    playing && !sp ? btn('Auto', () => send({ type: 'auto' }), 'small') : null,
    playing ? btn('Give up', () => ctx.confirm('Give up this deal?', () => send({ type: 'giveup' })), 'small ghost') : null));
  if (st.over) {
    const w = st.done.w[0];
    el.append(h('div', { class: 'center' }, h('h3', null, st.B[w].won ? (w === me ? `You cleared it in ${fmt(st.B[w].at)}!` : `${st.p[w].name} cleared it first`) : `${st.p[w].name} got the most cards home`),
      btn('New deal', () => ctx.send({ type: 'next' }), 'primary')));
    if (B.won && !S.party) { S.party = true; try { confetti(); } catch { } }
  } else S.party = false;
}

export default {
  meta: { levels: true, id: 'solitaire', name: 'Solitaire', min: 1, max: 6, blurb: 'Klondike and Spider. Play alone, or race friends on the same deal.',
    rules: '<b>Klondike:</b> build the four foundations up by suit from Ace to King. In the columns, stack cards down in alternating colours; only a King goes in an empty column. Tap the deck to draw (1 or 3 at a time, as picked in the lobby); when it runs out, tap it to turn the pile over.<br><br><b>Spider:</b> two decks in ten columns. Stack any card on one a rank higher, but only runs of one suit move together. A full run from King down to Ace in one suit clears away. Tap the deck to deal a card onto every column (all columns need at least one card). Clear all eight runs to win. 1 suit is the gentle start, 4 suits is the real test.<br><br><b>Tap</b> a card and it jumps to the best place it can go. If it can\'t go anywhere it stays picked; tap the column (or foundation) you want instead. <b>Undo</b> takes back your last moves; <b>Auto</b> sends everything it can home.<br><br>With more players everyone gets the same deal at once. First to clear it wins; if nobody can, the most cards home wins.',
    options: [{ key: 'v', label: 'Game', def: 'k1', choices: Object.entries(VARIANTS).map(([k, v]) => [v, k]) }] },
  setup, turn, view, act, bot, render,
};
