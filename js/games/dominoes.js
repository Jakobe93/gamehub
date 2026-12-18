import { level, pickRandom, mcPick } from '../botkit.js';
import { h, btn, logEl, scoreStrip, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';

// Dominoes, double-six set. Draw game (pull from the boneyard when stuck) or Block game (pass).
function set() { const t = []; let id = 0; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) t.push({ id: id++, a, b }); return shuffle(t); }
const pipsOf = t => t.a + t.b;
const handPips = hd => hd.reduce((s, t) => s + pipsOf(t), 0);
const ends = st => st.chain.length ? [st.chain[0].a, st.chain[st.chain.length - 1].b] : null;
function sides(st, t) {
  const e = ends(st); if (!e) return ['R'];
  const out = []; if (t.a === e[0] || t.b === e[0]) out.push('L'); if (t.a === e[1] || t.b === e[1]) out.push('R');
  return out;
}
const canPlay = (st, s) => st.hands[s].some(t => sides(st, t).length);

function deal(st) {
  const tiles = set(), n = st.p.length === 2 ? 7 : 5;
  st.hands = st.p.map(() => tiles.splice(0, n)); st.bone = tiles; st.chain = []; st.passes = 0; st.result = null; st.last = null; st.phase = 'play';
  if (st.handNo === 0 || st.lead == null) {
    // highest double leads (and must be played first); otherwise the heaviest tile
    let best = -1, who = 0, tile = null;
    st.hands.forEach((hd, s) => hd.forEach(t => { const v = t.a === t.b ? 100 + t.a : pipsOf(t); if (v > best) { best = v; who = s; tile = t; } }));
    st.turn = who; st.mustLead = tile.id;
  } else { st.turn = st.lead; st.mustLead = null; }
  st.handNo++;
}
function endHand(st, w, blocked) {
  const others = st.p.reduce((s, _, i) => s + (i === w ? 0 : handPips(st.hands[i])), 0);
  const pts = Math.max(0, blocked ? others - handPips(st.hands[w]) : others);
  st.scores[w] += pts; st.lead = w;
  st.result = { w, pts, blocked, hands: st.hands.map(hd => hd.slice()) };
  st.phase = 'scored';
  say(st, blocked ? `Blocked! ${st.p[w].name} has the lightest hand: +${pts}` : `${st.p[w].name} dominoes! +${pts}`);
  if (st.scores[w] >= st.target) { st.done = { w: [w] }; say(st, `${st.p[w].name} wins the game!`); }
}
function nextTurn(st) { st.turn = (st.turn + 1) % st.p.length; }

export default {
  meta: { levels: true, id: 'dominoes', name: 'Dominoes', min: 2, max: 4, hidden: true, botDelay: 900,
    blurb: 'Match the ends, empty your hand, count the pips.',
    rules: 'A double-six set. Everyone draws 7 tiles (5 each with 3 or 4 players). The highest double opens the first hand. On your turn, play a tile that matches either open end of the line. Doubles sit crossways.<br><br><b>Draw game:</b> can\'t play? Draw from the boneyard until you can; pass once it\'s empty. <b>Block game:</b> can\'t play? Pass.<br><br>First to play their last tile scores the pips left in everyone else\'s hands. If nobody can move, the lightest hand wins and scores the difference. The previous winner leads the next hand. First to the target wins.',
    options: [
      { key: 'mode', label: 'Game', def: 'draw', choices: [['Draw', 'draw'], ['Block', 'block']] },
      { key: 'target', label: 'Play to', def: 100, choices: [['One hand', 1], ['100', 100], ['150', 150]] },
    ] },
  setup(p, o = {}) {
    const st = { p, mode: o.mode || 'draw', target: o.target || 100, scores: p.map(() => 0), handNo: 0, lead: null, log: [], done: null };
    deal(st); say(st, `${p[st.turn].name} leads`);
    return st;
  },
  view(st, seat) { return { ...st, bone: st.bone.length, hands: st.hands.map((hd, i) => i === seat || st.phase === 'scored' ? hd : hd.length) }; },
  turn: st => st.done || st.phase === 'scored' ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'scored') { if (a.type !== 'next') fail('Hand over'); deal(st); say(st, `${st.p[st.turn].name} leads hand ${st.handNo}`); return; }
    if (seat !== st.turn) fail('Not your turn');
    const hand = st.hands[seat];
    if (a.type === 'play') {
      const k = hand.findIndex(t => t.id === a.id); if (k < 0) fail('You don\'t have that tile');
      const t = hand[k];
      if (st.mustLead != null && t.id !== st.mustLead) fail('Open with your highest double');
      const ok = sides(st, t); const side = a.side === 'L' ? 'L' : 'R';
      if (!ok.includes(side)) fail('That doesn\'t match');
      hand.splice(k, 1); st.mustLead = null;
      const e = ends(st);
      let placed;
      if (!e) placed = { ...t };
      else if (side === 'L') placed = t.b === e[0] ? { ...t } : { ...t, a: t.b, b: t.a };
      else placed = t.a === e[1] ? { ...t } : { ...t, a: t.b, b: t.a };
      if (side === 'L') st.chain.unshift(placed); else st.chain.push(placed);
      st.last = { seat, id: t.id }; st.passes = 0;
      if (!hand.length) { endHand(st, seat, false); return; }
      nextTurn(st); return;
    }
    if (a.type === 'draw') {
      if (st.mode !== 'draw') fail('No drawing in the block game');
      if (canPlay(st, seat)) fail('You have a tile that fits');
      if (!st.bone.length) fail('The boneyard is empty: pass');
      hand.push(st.bone.pop()); st.drew = (st.drew || 0) + 1; return;
    }
    if (a.type === 'pass') {
      if (canPlay(st, seat)) fail('You have a tile that fits');
      if (st.mode === 'draw' && st.bone.length) fail('Draw from the boneyard first');
      say(st, `${st.p[seat].name} passes`);
      st.passes++;
      if (st.passes >= st.p.length) {
        const lo = Math.min(...st.hands.map(handPips)), w = st.hands.findIndex(hd => handPips(hd) === lo);
        endHand(st, w, true); return;
      }
      nextTurn(st); return;
    }
    fail('Unknown move');
  },
  bot(st, seat) {
    if (st.phase === 'scored') return { type: 'next' };
    const hand = st.hands[seat], lv = level(st, seat);
    if (lv === 1 || lv >= 4) {
      const acts = [];
      for (const t of hand) for (const side of sides(st, t)) if (st.mustLead == null || t.id === st.mustLead) acts.push({ type: 'play', id: t.id, side });
      if (!acts.length) acts.push(st.mode === 'draw' && st.bone.length ? { type: 'draw' } : { type: 'pass' });
      if (lv === 1 || acts.length === 1) return pickRandom(acts);
      // Expert: shuffle the tiles it can't see (other hands and the boneyard) and play each option out; Godlike plays out the real deal
      const mix = (w, s) => { const pool = w.hands.flatMap((hd, i) => i === s ? [] : hd).concat(w.bone).sort(() => Math.random() - .5); let k = 0; w.hands = w.hands.map((hd, i) => i === s ? hd : pool.slice(k, k += hd.length)); w.bone = pool.slice(k); };
      return mcPick(this, st, seat, acts, { rollouts: lv === 4 ? 24 : 32, peek: lv === 5, redeal: mix, over: w => w.phase === 'scored', score: (w, s) => w.scores[s] - Math.max(...w.scores.filter((_, i) => i !== s)) * 0.5 });
    }
    let best = -1e9, pick = null;
    for (const t of hand) for (const side of sides(st, t)) {
      if (st.mustLead != null && t.id !== st.mustLead) continue;
      const e = ends(st), open = !e ? [t.a, t.b] : side === 'L' ? [t.a === e[0] ? t.b : t.a, e[1]] : [e[0], t.a === e[1] ? t.b : t.a];
      const follow = hand.filter(x => x.id !== t.id && (open.includes(x.a) || open.includes(x.b))).length;
      const v = pipsOf(t) + (t.a === t.b ? 6 : 0) + follow * 3 + Math.random() * (lv === 2 ? 10 : 1);
      if (v > best) { best = v; pick = { type: 'play', id: t.id, side }; }
    }
    if (pick) return pick;
    return st.mode === 'draw' && st.bone.length ? { type: 'draw' } : { type: 'pass' };
  },
  render(el, st, ctx) { renderDominoes(el, st, ctx); },
};

// ---------- screen ----------
const PIP = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const half = (n, cls = '') => h('div', { class: 'dh ' + cls }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIP[n].includes(i) ? 'p' : '' })));
function tileEl(t, o = {}) {
  const dbl = t && t.a === t.b;
  const cls = ['dm', o.flat && !dbl ? 'flat' : 'up', o.can ? 'can' : '', o.sel ? 'sel' : '', o.back ? 'back' : '', o.small ? 'small' : ''].filter(Boolean).join(' ');
  if (o.back || !t) return h('div', { class: cls });
  return h('div', { class: cls, 'data-k': o.k ?? 'dm' + t.id, 'data-from': o.from || null, onclick: o.onclick || null }, half(t.a), h('b'), half(t.b));
}
function renderDominoes(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['d' + me] ||= {});
  const hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
  const counts = st.hands.map(hd => typeof hd === 'number' ? hd : hd.length);
  el.append(scoreStrip(st.p, st.scores, st.done || st.phase === 'scored' ? [] : [st.turn], (v, i) => `${v} · ${counts[i]} tile${counts[i] === 1 ? '' : 's'}`));
  const myTurn = !st.done && st.phase === 'play' && st.turn === me;
  let status;
  if (st.done) status = st.done.w[0] === me ? 'You win the game!' : `${st.p[st.done.w[0]].name} wins the game`;
  else if (st.phase === 'scored') status = st.result.w === me ? `You ${st.result.blocked ? 'win the block' : 'domino'}! +${st.result.pts}` : `${st.p[st.result.w].name} ${st.result.blocked ? 'wins the block' : 'dominoes'}, +${st.result.pts}`;
  else if (myTurn) status = st.mustLead != null ? 'You lead: play your highest double' : canPlay(st, me) ? 'Your turn' : st.mode === 'draw' && st.bone ? 'No match: draw from the boneyard' : 'No match: pass';
  else status = `${st.p[st.turn].name}'s turn`;
  el.append(h('div', { class: 'status' }, status));
  // the line of play
  const e = ends(st);
  const sel = S.sel != null ? hand.find(t => t.id === S.sel) : null;
  const selSides = sel ? sides(st, sel) : [];
  const endBtn = side => h('div', { class: 'dm-end' + (selSides.includes(side) ? ' can' : ''), onclick: selSides.includes(side) ? () => { S.sel = null; ctx.send({ type: 'play', id: sel.id, side }); } : null }, e ? String(side === 'L' ? e[0] : e[1]) : '');
  const line = h('div', { class: 'dm-line' }, e ? endBtn('L') : null,
    st.chain.length ? st.chain.map(t => tileEl(t, { flat: true, from: st.last?.id === t.id && st.last.seat !== me ? `seat-${st.last.seat}` : null })) : h('div', { class: 'muted small' }, 'The table is empty'),
    e ? endBtn('R') : null);
  el.append(h('div', { class: 'dm-table', 'data-anchor': 'bone' }, line,
    h('div', { class: 'dm-info' }, h('span', null, st.mode === 'draw' ? `Boneyard ${st.bone}` : 'Block game'), e ? h('span', null, `Ends ${e[0]} · ${e[1]}`) : null)));
  // opponents' tiles (backs) or revealed hands at the end of a hand
  if (st.phase === 'scored') {
    el.append(h('div', { class: 'dm-reveal' }, st.p.map((p, i) => h('div', { class: 'rr' }, h('b', { style: { color: COLORS[i] } }, i === me ? 'You' : p.name), h('div', { class: 'dm-row' }, st.result.hands[i].map(t => tileEl(t, { small: true, k: null }))), h('span', { class: 'muted small' }, `${handPips(st.result.hands[i])} pips`)))));
    if (!st.done) el.append(h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary')));
  } else {
    el.append(h('div', { class: 'dm-opps' }, st.p.map((p, i) => i === me ? null : h('div', { class: 'dm-opp' + (st.turn === i ? ' on' : ''), 'data-anchor': `seat-${i}` }, h('span', null, p.name), h('div', { class: 'dm-row' }, Array.from({ length: counts[i] }, () => tileEl(null, { back: true, small: true })))))));
  }
  if (myTurn) {
    const row = h('div', { class: 'row center' });
    if (!canPlay(st, me)) row.append(st.mode === 'draw' && st.bone ? btn('Draw a tile', () => ctx.send({ type: 'draw' }), 'primary') : btn('Pass', () => ctx.send({ type: 'pass' }), 'primary'));
    if (row.childNodes.length) el.append(row);
  }
  if (st.phase === 'play') {
    el.append(h('div', { class: 'dm-hand', 'data-anchor': `seat-${me}` }, hand.map(t => {
      const ss = myTurn ? sides(st, t) : [];
      const ok = ss.length && (st.mustLead == null || st.mustLead === t.id);
      return tileEl(t, { can: ok, sel: S.sel === t.id, from: 'bone', onclick: ok ? () => {
        if (ss.length === 1 || !e || e[0] === e[1]) { S.sel = null; ctx.send({ type: 'play', id: t.id, side: ss[0] }); return; }
        S.sel = S.sel === t.id ? null : t.id; ctx.rerender();
      } : null });
    })));
    if (sel) el.append(h('div', { class: 'muted center small' }, 'It fits both ends: tap the end to play it on'));
  }
  el.append(logEl(st.log));
}
