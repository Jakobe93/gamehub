import { leveled, mixHidden, die, freshDice, hideFuture } from '../botkit.js';
import { h, btn, logEl, scoreStrip } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';

// Color Clash: shed your hand by matching colour or symbol. Our own take on the classic shedding game.
const COLS = ['r', 'y', 'g', 'b'];
const CNAME = { r: 'Coral', y: 'Gold', g: 'Teal', b: 'Violet' };
const POINTS = v => typeof v === 'number' ? v : v === 'w' || v === 'w4' ? 50 : 20;
const LABEL = { s: 'Skip', rv: 'Reverse', d2: 'Draw two', w: 'Wild', w4: 'Wild draw four' };
const name = c => (c.c ? CNAME[c.c] + ' ' : '') + (typeof c.v === 'number' ? c.v : LABEL[c.v]);

function newDeck() {
  let id = 0; const d = [];
  const add = (c, v) => d.push({ id: id++, c, v });
  for (const c of COLS) {
    add(c, 0);
    for (let n = 1; n <= 9; n++) { add(c, n); add(c, n); }
    for (const v of ['s', 'rv', 'd2']) { add(c, v); add(c, v); }
  }
  for (let k = 0; k < 4; k++) { add(null, 'w'); add(null, 'w4'); }
  return shuffle(d);
}
const top = st => st.pile[st.pile.length - 1];
const n = st => st.p.length;
const step = (st, s, k = 1) => ((s + st.dir * k) % n(st) + n(st) * 2) % n(st);
export function playable(st, c) {
  const t = top(st);
  if (st.pend) return st.stack && (c.v === st.pend.v); // stacking draws: only the same draw card answers
  return c.c == null || c.c === st.color || c.v === t.v;
}
function draw(st, s, k) {
  const got = [];
  for (let i = 0; i < k; i++) {
    if (!st.stock.length) {
      const keep = st.pile.pop();
      st.stock = shuffle(st.pile.map(c => (c.v === 'w' || c.v === 'w4') ? { ...c, c: null } : c));
      st.pile = [keep];
      if (!st.stock.length) break;
    }
    const c = st.stock.pop(); st.hands[s].push(c); got.push(c);
  }
  if (st.hands[s].length > 2) st.called[s] = false;
  return got;
}
function deal(st) {
  st.stock = newDeck(); st.pile = []; st.hands = st.p.map(() => []); st.called = st.p.map(() => false);
  for (let r = 0; r < 7; r++) st.p.forEach((_, i) => st.hands[i].push(st.stock.pop()));
  let c; while ((c = st.stock.pop()) && typeof c.v !== 'number') st.stock.unshift(c); // start on a number
  st.pile.push(c); st.color = c.c; st.dir = 1; st.pend = null; st.drawn = null;
  st.turn = (st.dealer + 1) % n(st); st.phase = 'play'; st.round = null;
  sortAll(st);
}
const ORDER = { r: 0, y: 1, g: 2, b: 3 };
function sortAll(st) { st.hands.forEach(hd => hd.sort((a, b) => (a.c == null) - (b.c == null) || (ORDER[a.c] ?? 9) - (ORDER[b.c] ?? 9) || String(a.v).localeCompare(String(b.v), 'en', { numeric: true }))); }

function advance(st, skip = false) { st.turn = step(st, st.turn, skip ? 2 : 1); st.drawn = null; }
function endRound(st, w) {
  const pts = st.hands.reduce((a, hd, i) => a + (i === w ? 0 : hd.reduce((x, c) => x + POINTS(c.v), 0)), 0);
  st.scores[w] += pts;
  st.round = { w, pts, hands: st.hands.map(hd => hd.slice()) };
  st.phase = 'round';
  say(st, `${st.p[w].name} goes out and scores ${pts}`);
  if (st.scores[w] >= st.target) { st.done = { w: [w] }; say(st, `${st.p[w].name} wins the game!`); }
}
function playCard(st, seat, i, color) {
  const c = st.hands[seat][i];
  if (!c) fail('No such card');
  if (!playable(st, c)) fail(st.pend ? `Answer with another ${LABEL[st.pend.v].toLowerCase()} or draw ${st.pend.k}` : `That doesn't match ${CNAME[st.color]} or ${name(top(st))}`);
  if (st.drawn != null && c.id !== st.drawn) fail('You can only play the card you just drew');
  if (c.c == null && !COLS.includes(color)) fail('Pick a colour');
  st.hands[seat].splice(i, 1);
  st.pile.push(c.c == null ? { ...c, c: color } : c);
  st.color = c.c ?? color; st.last = { seat, id: c.id };
  say(st, `${st.p[seat].name} plays ${name(c)}${c.c == null ? `, calls ${CNAME[color]}` : ''}`);
  if (st.hands[seat].length > 2) st.called[seat] = false;
  if (!st.hands[seat].length) { endRound(st, seat); return; }
  if (c.v === 'rv') { st.dir = -st.dir; if (n(st) === 2) { advance(st, true); return; } }
  if (c.v === 's') { advance(st, true); return; }
  if (c.v === 'd2' || c.v === 'w4') {
    const k = c.v === 'd2' ? 2 : 4;
    if (st.stack) { st.pend = { v: c.v, k: (st.pend?.k || 0) + k }; advance(st); return; }
    const victim = step(st, seat);
    draw(st, victim, k); sortAll(st);
    say(st, `${st.p[victim].name} draws ${k} and is skipped`);
    advance(st, true); return;
  }
  advance(st);
}

export default {
  meta: { levels: true, id: 'clash', name: 'Color Clash', min: 2, max: 6, hidden: true, botDelay: 900,
    blurb: 'Match colour or symbol, shed your hand, and call your last card.',
    rules: 'Everyone starts with 7 cards. On your turn play a card that matches the top card\'s <b>colour</b> or its <b>number or symbol</b>, or any <b>Wild</b>. Can\'t (or won\'t)? Draw one. If it fits you may play it straight away.<br><br><b>Skip</b>: next player misses a turn. <b>Reverse</b>: play changes direction (with 2 players it acts as Skip). <b>Draw two</b>: next player draws 2 and misses their turn. <b>Wild</b>: pick the colour. <b>Wild draw four</b>: pick the colour, next player draws 4 and misses their turn.<br><br><b>Last card!</b> When you\'re down to one card, press <b>Last card</b>. If someone catches you first, you draw 2.<br><br>The first player out scores the cards left in everyone\'s hands: numbers at face value, action cards 20, wilds 50. First to the target wins.',
    options: [
      { key: 'target', label: 'Play to', def: 500, choices: [['One round', 1], ['200', 200], ['500', 500]] },
      { key: 'stack', label: 'Stack draw cards', def: false, choices: [['Off', false], ['On', true]] },
    ] },
  setup(p, opts = {}) {
    const st = { p, scores: p.map(() => 0), target: opts.target || 500, stack: !!opts.stack, dealer: p.length - 1, log: [], done: null };
    deal(st); say(st, `${st.p[st.turn].name} starts. Top card: ${name(top(st))}`);
    return st;
  },
  turn: st => st.done || st.phase === 'round' ? humanSeats(st) : [st.turn],
  view(st, seat) {
    return { ...st, stock: st.stock.length, hands: st.hands.map((hd, i) => i === seat ? hd : hd.length),
      round: st.round, pile: st.pile.slice(-4) };
  },
  act(st, seat, a) {
    if (a.type === 'call') {
      if (st.hands[seat].length > 2) fail('Only with two cards or fewer');
      st.called[seat] = true; say(st, `${st.p[seat].name}: "Last card!"`); return;
    }
    if (a.type === 'catch') {
      const t = a.target;
      if (t === seat || !st.hands[t] || st.hands[t].length !== 1 || st.called[t]) fail('Nobody to catch');
      draw(st, t, 2); sortAll(st); say(st, `${st.p[seat].name} catches ${st.p[t].name}! +2 cards`); return;
    }
    if (st.done) fail('Game over');
    if (st.phase === 'round') {
      if (a.type !== 'next') fail('Round over');
      st.dealer = (st.dealer + 1) % n(st); deal(st); say(st, `New round. ${st.p[st.turn].name} starts`); return;
    }
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'play') { playCard(st, seat, st.hands[seat].findIndex(c => c.id === a.id), a.color); sortAll(st); return; }
    if (a.type === 'draw') {
      if (st.drawn != null) fail('You already drew');
      if (st.pend) { const k = st.pend.k; draw(st, seat, k); st.pend = null; sortAll(st); say(st, `${st.p[seat].name} draws ${k}`); advance(st); return; }
      const [c] = draw(st, seat, 1); sortAll(st);
      if (c && playable(st, c)) { st.drawn = c.id; say(st, `${st.p[seat].name} draws a card`); }
      else { say(st, `${st.p[seat].name} draws and passes`); advance(st); }
      return;
    }
    if (a.type === 'keep') { if (st.drawn == null) fail('Draw first'); say(st, `${st.p[seat].name} keeps it`); advance(st); return; }
    fail('Unknown move');
  },
  bot(st, seat) { return leveled(this, st, seat, () => this.oldBot(st, seat), {
      actions: () => {
        if (st.phase === 'round' || st.done) return null;
        const hand = st.hands[seat];
        if (st.p.some((_, i) => i !== seat && st.hands[i].length === 1 && !st.called[i]) || (hand.length <= 2 && !st.called[seat])) return null;   // calling and catching: the old bot's habits
        const count = c => hand.filter(x => x.c === c).length, color = [...COLS].sort((a, b) => count(b) - count(a))[0];
        const opts = hand.filter(c => playable(st, c) && (st.drawn == null || c.id === st.drawn)).map(c => ({ type: 'play', id: c.id, color }));
        opts.push(st.drawn != null ? { type: 'keep' } : { type: 'draw' });
        return opts;
      },
      over: w => w.phase === 'round', redeal: (w, s) => mixHidden(w, s, ['stock']),
      score: (w, s) => { const o = w.scores.filter((_, i) => i !== s); return w.scores[s] - Math.max(...o); }, rollouts: [10, 24],
    }); },
  oldBot(st, seat) {
    if (st.phase === 'round' || st.done) return { type: 'next' };
    // catch anyone who forgot to call
    const slow = st.p.findIndex((_, i) => i !== seat && st.hands[i].length === 1 && !st.called[i]);
    if (slow >= 0 && Math.random() < 0.8) return { type: 'catch', target: slow };
    const hand = st.hands[seat];
    if (hand.length <= 2 && !st.called[seat] && Math.random() < 0.85) return { type: 'call' };
    let opts = hand.filter(c => playable(st, c) && (st.drawn == null || c.id === st.drawn));
    if (!opts.length) return st.drawn != null ? { type: 'keep' } : { type: 'draw' };
    const count = c => hand.filter(x => x.c === c).length;
    const best = [...COLS].sort((a, b) => count(b) - count(a))[0];
    const nextLeft = st.hands[step(st, seat)].length;
    const score = c => (c.c == null ? (hand.length <= 2 || nextLeft <= 2 ? 30 : -40) + (c.v === 'w4' ? -5 : 0) : 0)
      + (['s', 'd2', 'rv'].includes(c.v) ? (nextLeft <= 3 ? 25 : 4) : 0) + (c.c ? count(c.c) * 3 : 0) + (typeof c.v === 'number' ? c.v * 0.3 : 0);
    opts = opts.sort((a, b) => score(b) - score(a));
    return { type: 'play', id: opts[0].id, color: best };
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    const counts = st.hands.map(hd => typeof hd === 'number' ? hd : hd.length);
    el.append(scoreStrip(st.p, st.scores, st.done || st.phase === 'round' ? [] : [st.turn], v => `${v} pts`));
    const myTurn = !st.done && st.phase === 'play' && st.turn === me;
    let status;
    if (st.done) status = st.done.w[0] === me ? 'You win the game!' : `${st.p[st.done.w[0]].name} wins the game`;
    else if (st.phase === 'round') status = st.round.w === me ? `You go out! +${st.round.pts}` : `${st.p[st.round.w].name} goes out, +${st.round.pts}`;
    else if (myTurn) status = st.pend ? `Your turn: stack or draw ${st.pend.k}` : st.drawn != null ? 'Play the card you drew, or keep it' : 'Your turn';
    else status = `${st.p[st.turn].name}'s turn`;
    el.append(h('div', { class: 'status' }, status));

    // table: opponents around, draw pile and discard in the middle
    const opp = h('div', { class: 'cc-opps' });
    st.p.forEach((p, i) => {
      if (i === me) return;
      const k = counts[i];
      opp.append(h('div', { class: 'cc-opp' + (st.turn === i && st.phase === 'play' && !st.done ? ' turn' : ''), 'data-anchor': `seat-${i}` },
        h('div', { class: 'fan' }, Array.from({ length: Math.min(k, 7) }, (_, j) => h('i', { style: { rotate: `${(j - (Math.min(k, 7) - 1) / 2) * 7}deg` } }))),
        h('div', { class: 'on' }, p.name), h('div', { class: 'oc', 'data-k': 'cnt-' + i, 'data-v': String(k) }, k === 1 ? (st.called[i] ? 'Last card!' : '1 card') : `${k} cards`),
        k === 1 && !st.called[i] && !st.done && st.phase === 'play' ? btn('Catch!', () => ctx.send({ type: 'catch', target: i }), 'danger small') : null));
    });
    const t = top(st);
    const dirEl = h('div', { class: 'cc-dir' + (st.dir < 0 ? ' ccw' : ''), title: st.dir > 0 ? 'Clockwise' : 'Counter-clockwise' });
    dirEl.innerHTML = '<svg viewBox="0 0 100 100"><path d="M20 50a30 30 0 0 1 52-20" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M80 50a30 30 0 0 1-52 20" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M64 22l12 8-12 6z M36 78l-12-8 12-6z" fill="currentColor"/></svg>';
    const mid = h('div', { class: 'cc-mid' },
      h('div', { class: 'cc-stock' + (myTurn && st.drawn == null ? ' clickable' : ''), 'data-anchor': 'deck', onclick: myTurn && st.drawn == null ? () => ctx.send({ type: 'draw' }) : null },
        ccBack(), h('div', { class: 'cnt' }, `${st.stock}`)),
      h('div', { class: 'cc-pile', 'data-anchor': 'pile' }, st.pile.map((c, j) => {
        const isTop = j === st.pile.length - 1;
        const el2 = ccCard(c, { k: 'cc' + c.id, from: st.last?.id === c.id ? `seat-${st.last.seat}` : null });
        el2.style.rotate = `${((c.id * 37) % 21) - 10}deg`;
        if (!isTop) el2.classList.add('under');
        return el2;
      })),
      h('div', { class: 'cc-color c-' + st.color }, dirEl, h('span', null, CNAME[st.color])));
    el.append(h('div', { class: 'table cc-table' }, opp, mid));

    if (st.phase === 'round' || st.done) {
      const r = st.round;
      el.append(h('div', { class: 'cc-round' }, st.p.map((p, i) => i === r.w ? null : h('div', { class: 'rr' }, h('b', null, p.name),
        h('div', { class: 'rcards' }, (r.hands[i] || []).map(c => ccCard(c, { small: true }))),
        h('span', { class: 'muted small' }, `${(r.hands[i] || []).reduce((x, c) => x + POINTS(c.v), 0)} pts`)))));
      if (!st.done) el.append(h('div', { class: 'row center' }, btn('Next round', () => ctx.send({ type: 'next' }), 'primary')));
    }

    const row = h('div', { class: 'row center' });
    if (myTurn && st.drawn != null) row.append(btn('Keep it', () => ctx.send({ type: 'keep' })));
    if (myTurn && st.pend) row.append(btn(`Draw ${st.pend.k}`, () => ctx.send({ type: 'draw' }), 'danger'));
    if (!st.done && st.phase === 'play' && hand.length && hand.length <= 2 && !st.called[me]) row.append(btn('Last card!', () => ctx.send({ type: 'call' }), 'warn'));
    if (row.childNodes.length) el.append(row);

    const any = myTurn && hand.some(c => playable(st, c) && (st.drawn == null || c.id === st.drawn));
    const handEl = h('div', { class: 'cc-hand' });
    handEl.style.setProperty('--ov', hand.length > 12 ? '-38px' : hand.length > 8 ? '-30px' : '-16px');
    hand.forEach(c => {
      const ok = myTurn && playable(st, c) && (st.drawn == null || c.id === st.drawn);
      handEl.append(ccCard(c, { k: 'cc' + c.id, from: 'deck', dim: any && !ok, onclick: ok ? () => {
        if (c.c == null) ctx.choose('Pick a colour', COLS.map(col => [CNAME[col], col]), col => ctx.send({ type: 'play', id: c.id, color: col }));
        else ctx.send({ type: 'play', id: c.id });
      } : null }));
    });
    if (st.phase === 'play' && !st.done) el.append(handEl);
    el.append(logEl(st.log));
  }
};

const GLYPH = {
  s: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="11"/><path d="M29 71L71 29" stroke="currentColor" stroke-width="11"/></svg>',
  rv: '<svg viewBox="0 0 100 100"><path d="M24 40h44" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="M60 24l18 16-18 16z" fill="currentColor"/><path d="M76 62H32" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="M40 46L22 62l18 16z" fill="currentColor"/></svg>',
  w: '<svg viewBox="0 0 100 100"><path d="M50 8L92 50H50z" fill="#f25f5c"/><path d="M92 50L50 92V50z" fill="#f6c343"/><path d="M50 92L8 50h42z" fill="#1fb5a5"/><path d="M8 50L50 8v42z" fill="#7b61ff"/></svg>',
};
const short = v => typeof v === 'number' ? String(v) : v === 'd2' ? '+2' : v === 'w4' ? '+4' : v === 's' ? '⊘' : v === 'rv' ? '⇄' : 'W';
export function ccCard(c, o = {}) {
  const wild = c.v === 'w' || c.v === 'w4';
  const cls = ['cc', 'c-' + (wild && !c.c ? 'k' : wild ? 'k' : c.c)];
  if (o.small) cls.push('small'); if (o.dim) cls.push('dim'); if (o.onclick) cls.push('clickable');
  const centre = h('div', { class: 'cm' + (wild ? ' wild' : '') });
  if (typeof c.v === 'number' || c.v === 'd2') centre.append(h('span', { class: c.v === 6 || c.v === 9 ? 'u' : null }, short(c.v)));
  else { centre.innerHTML = GLYPH[c.v === 'w4' ? 'w' : c.v]; if (c.v === 'w4') centre.append(h('b', { class: 'plus' }, '+4')); }
  const el = h('div', { class: cls.join(' '), onclick: o.onclick || null, 'data-k': o.k || null, 'data-from': o.from || null, title: name(c) },
    h('span', { class: 'ci tl' }, short(c.v)), centre, h('span', { class: 'ci br' }, short(c.v)));
  if (wild && c.c) el.append(h('i', { class: 'callc c-' + c.c }));
  return el;
}
function ccBack() {
  return h('div', { class: 'cc back' }, h('div', { class: 'bk' }, h('span', null, 'COLOR'), h('span', null, 'CLASH')));
}
