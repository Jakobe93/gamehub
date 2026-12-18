import { h, btn, dieEl, logEl, COLORS } from '../ui.js';
import { fail, say, rnd, clone, humanSeats } from '../engine.js';
import { trackPieces } from '../anim.js';

// Board: pts[0..23] signed counts (+ seat 0, − seat 1). Seat 0 moves 23→0 and bears off below 0;
// seat 1 moves 0→23 and bears off above 23. bar[s], off[s] count checkers.
const START = () => { const p = Array(24).fill(0); p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5; p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5; return p; };
const sgn = s => s === 0 ? 1 : -1;
const mine = (b, s, i) => b.pts[i] * sgn(s) > 0;
const home = (s, i) => s === 0 ? i <= 5 : i >= 18;
const allHome = (b, s) => !b.bar[s] && b.pts.every((v, i) => !(v * sgn(s) > 0) || home(s, i));
export const pips = (b, s) => b.pts.reduce((a, v, i) => a + (v * sgn(s) > 0 ? Math.abs(v) * (s === 0 ? i + 1 : 24 - i) : 0), 0) + b.bar[s] * 25;

// One checker step with die d. from: index or 'bar'. Returns the target ('off' or index) or null.
function target(b, s, from, d) {
  const dir = s === 0 ? -1 : 1;
  const start = from === 'bar' ? (s === 0 ? 24 : -1) : from;
  const to = start + dir * d;
  if (to < 0 || to > 23) {
    if (from === 'bar' || !allHome(b, s)) return null;
    if (to === -1 || to === 24) return 'off';
    // higher die: only if no checker sits farther from home
    const farther = s === 0 ? b.pts.slice(from + 1, 6).some(v => v > 0) : b.pts.slice(18, from).some(v => v < 0);
    return farther ? null : 'off';
  }
  if (b.pts[to] * sgn(s) <= -2) return null;
  return to;
}
function apply(b, s, from, to) {
  const g = sgn(s); let hit = false;
  if (from === 'bar') b.bar[s]--; else b.pts[from] -= g;
  if (to === 'off') b.off[s]++;
  else { if (b.pts[to] === -g) { b.pts[to] = 0; b.bar[1 - s]++; hit = true; } b.pts[to] += g; }
  return hit;
}
function steps(b, s, d) {
  const out = [];
  if (b.bar[s]) { const t = target(b, s, 'bar', d); if (t != null) out.push(['bar', t]); return out; }
  for (let i = 0; i < 24; i++) if (mine(b, s, i)) { const t = target(b, s, i, d); if (t != null) out.push([i, t]); }
  return out;
}
// All ways to play the dice; keeps only those using as many dice as possible (and the larger die when only one fits)
export function sequences(b, s, dice) {
  const all = [], seen = new Set();
  const rec = (bb, left, seq) => {
    const key = bb.pts.join(',') + '|' + bb.bar + '|' + bb.off + '|' + left.join('') + '|' + (seq[0] ? seq[0].from + '>' + seq[0].to : '');
    if (seen.has(key)) return; seen.add(key);
    let moved = false;
    const tried = new Set();
    for (let k = 0; k < left.length; k++) {
      const d = left[k]; if (tried.has(d)) continue; tried.add(d);
      for (const [f, t] of steps(bb, s, d)) {
        moved = true;
        const nb = { pts: bb.pts.slice(), bar: bb.bar.slice(), off: bb.off.slice() };
        const hit = apply(nb, s, f, t);
        rec(nb, left.filter((_, j) => j !== k), [...seq, { from: f, to: t, d, hit }]);
      }
    }
    if (!moved) all.push({ seq, b: bb });
  };
  rec(b, dice, []);
  const max = Math.max(...all.map(x => x.seq.length));
  let best = all.filter(x => x.seq.length === max);
  if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) { const hi = Math.max(...dice); const big = best.filter(x => x.seq[0].d === hi); if (big.length) best = big; }
  return best;
}
const sameStep = (a, f, t) => String(a.from) === String(f) && String(a.to) === String(t);

function newGame(st) {
  st.b = { pts: START(), bar: [0, 0], off: [0, 0] };
  st.dice = []; st.left = []; st.cube = 1; st.cubeOwner = null; st.offer = null; st.lastMove = []; st.result = null;
  // opening roll: one die each, higher starts and plays both
  let a, c; do { a = rnd(6) + 1; c = rnd(6) + 1; } while (a === c);
  st.turn = a > c ? 0 : 1; st.dice = [a, c]; st.left = [a, c]; st.phase = 'move'; st.rollId++;
  st.start = { b: clone(st.b), left: st.left.slice() };
  say(st, `${st.p[st.turn].name} wins the opening roll (${a}–${c})`);
  checkStuck(st);
}
function checkStuck(st) {
  if (st.phase !== 'move') return;
  const seqs = sequences(st.b, st.turn, st.left);
  if (!seqs[0].seq.length) { if (st.left.length) say(st, `${st.p[st.turn].name} can't move`); endTurn(st); }
}
function endTurn(st) { st.turn = 1 - st.turn; st.phase = 'roll'; st.left = []; }
function winGame(st, w, why) {
  const l = 1 - w, b = st.b;
  let mult = 1;
  if (why !== 'drop' && !b.off[l]) mult = b.bar[l] || b.pts.some((v, i) => v * sgn(l) > 0 && home(w, i)) ? 3 : 2;
  const pts = st.cube * mult;
  st.score[w] += pts;
  st.result = { w, pts, kind: why === 'drop' ? 'Double declined' : ['', 'Single game', 'Gammon!', 'Backgammon!'][mult] };
  say(st, `${st.p[w].name} wins ${pts} point${pts > 1 ? 's' : ''} (${st.result.kind})`);
  st.phase = 'over';
  if (st.score[w] >= st.match) { st.done = { w: [w] }; say(st, `${st.p[w].name} wins the match!`); }
}

export default {
  meta: { levels: true, id: 'backgammon', name: 'Backgammon', min: 2, max: 2, botDelay: 900,
    blurb: 'Race your fifteen home, hit blots, play the cube.',
    rules: 'Move all 15 of your checkers around the board into your home board, then bear them off. Roll two dice and move one checker per die (doubles play four times). You can land on any point that has fewer than two enemy checkers. Landing on a lone enemy checker (a <b>blot</b>) <b>hits</b> it to the bar, and it has to re-enter in your home board before its owner can move anything else. You must use both dice if you can, or the larger one if only one fits.<br><br>Once all your checkers are home you <b>bear off</b>. First to bear off all 15 wins: 1 point, a <b>gammon</b> (2) if the loser bore off none, a <b>backgammon</b> (3) if the loser also still has a checker on the bar or in your home board.<br><br><b>Doubling cube</b> (option): before rolling you may offer to double the stakes. Your opponent accepts and takes the cube, or declines and loses the current value.',
    options: [
      { key: 'match', label: 'Match to', def: 1, choices: [['1 point', 1], ['3 points', 3], ['5 points', 5]] },
      { key: 'cube', label: 'Doubling cube', def: true, choices: [['On', true], ['Off', false]] },
    ] },
  view(st) { const { future, ...v } = st; return v; },   // the pre-rolled dice stay on the host
  setup(p, o = {}) {
    const st = { p, match: o.match || 1, useCube: o.cube !== false, score: [0, 0], rollId: 0, log: [], done: null };
    newGame(st);
    return st;
  },
  turn(st) {
    if (st.done) return [];
    if (st.offer != null) return [1 - st.offer];
    if (st.phase === 'over') return humanSeats(st);
    return [st.turn];
  },
  act(st, seat, a) {
    if (st.done) fail('Match over');
    if (st.phase === 'over') { if (a.type !== 'next') fail('Game over'); newGame(st); return; }
    if (st.offer != null) {
      if (seat !== 1 - st.offer) fail('Waiting for an answer');
      if (a.type === 'take') { st.cube *= 2; st.cubeOwner = seat; st.offer = null; say(st, `${st.p[seat].name} takes. The cube is on ${st.cube}`); return; }
      if (a.type === 'drop') { const w = st.offer; st.offer = null; say(st, `${st.p[seat].name} declines`); winGame(st, w, 'drop'); return; }
      fail('Take or drop');
    }
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'double') {
      if (st.phase !== 'roll' || !st.useCube) fail('Double before you roll');
      if (st.cubeOwner != null && st.cubeOwner !== seat) fail('Your opponent owns the cube');
      if (st.cube >= 64) fail('The cube is maxed');
      st.offer = seat; say(st, `${st.p[seat].name} offers to double to ${st.cube * 2}`); return;
    }
    if (a.type === 'roll') {
      if (st.phase !== 'roll') fail('Move first');
      const [d1, d2] = nextRoll(st);
      st.dice = [d1, d2]; st.left = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]; st.phase = 'move'; st.rollId++; st.lastMove = [];
      st.start = { b: clone(st.b), left: st.left.slice() };
      checkStuck(st); return;
    }
    if (a.type === 'undo') { if (st.phase !== 'move' || !st.start) fail('Nothing to undo'); st.b = clone(st.start.b); st.left = st.start.left.slice(); st.lastMove = []; return; }
    if (a.type === 'move') {
      if (st.phase !== 'move') fail('Roll first');
      const from = a.from === 'bar' ? 'bar' : a.from | 0, to = a.to === 'off' ? 'off' : a.to | 0;
      const seqs = sequences(st.b, seat, st.left);
      const ok = seqs.find(x => x.seq[0] && sameStep(x.seq[0], from, to));
      if (!ok) fail(st.b.bar[seat] ? 'Enter from the bar first' : 'That move isn\'t allowed');
      const step = ok.seq[0];
      const hit = apply(st.b, seat, from, to);
      st.left.splice(st.left.indexOf(step.d), 1);
      st.lastMove.push({ from, to });
      if (hit) say(st, `${st.p[seat].name} hits a blot!`);
      if (st.b.off[seat] === 15) { winGame(st, seat); return; }
      if (!st.left.length || !sequences(st.b, seat, st.left)[0].seq.length) endTurn(st);
      return;
    }
    fail('Unknown move');
  },
  bot(st, seat) {
    if (st.phase === 'over') return { type: 'next' };
    if (st.offer != null) return { type: (st.p[seat].level || 2) === 1 || winChance(st, seat) >= 0.25 ? 'take' : 'drop' };
    if (st.phase === 'roll') {
      if (st.useCube && (st.cubeOwner == null || st.cubeOwner === seat) && st.cube < 64 && st.score[seat] + st.cube < st.match) {
        const p = winChance(st, seat); if (p > 0.7 && p < 0.9) return { type: 'double' };
      }
      return { type: 'roll' };
    }
    const seqs = sequences(st.b, seat, st.left), lv = st.p[seat].level || 2;
    let best = -1e9, pick = seqs[0];
    if (lv === 1) pick = seqs[rnd(seqs.length)];
    else if (lv >= 4) pick = lookahead(st, seat, seqs, lv);
    else for (const x of seqs) { const v = evaluate(x.b, seat) + Math.random() * (lv === 2 ? 12 : 0.5); if (v > best) { best = v; pick = x; } }
    const s0 = pick.seq[0];
    return { type: 'move', from: s0.from, to: s0.to };
  },
  render(el, st, ctx) { renderBG(el, st, ctx); },
};

// ---------- bot judgement ----------
function blotRisk(b, s, i) {
  // rough chance an enemy can hit a blot at i: count enemy checkers 1–12 pips "behind" it
  let shots = 0;
  for (let k = 1; k <= 12; k++) {
    const j = s === 0 ? i - k : i + k;
    const enemyThere = j < 0 || j > 23 ? (k <= 6 && b.bar[1 - s] ? 1 : 0) : (b.pts[j] * sgn(1 - s) > 0 ? 1 : 0);
    if (enemyThere) shots += k <= 6 ? 11 : k <= 11 ? 3 : 1;
  }
  return Math.min(1, shots / 36);
}
function evaluate(b, s) {
  const o = 1 - s, myP = pips(b, s), opP = pips(b, o);
  const contact = (() => { // anyone still has to get past the other side?
    let lastMine = -1, lastTheirs = 99;
    for (let i = 0; i < 24; i++) { const v = b.pts[i] * sgn(s); if (v > 0) lastMine = Math.max(lastMine, s === 0 ? i : 23 - i); if (v < 0) lastTheirs = Math.min(lastTheirs, s === 0 ? i : 23 - i); }
    return b.bar[0] || b.bar[1] || lastMine > lastTheirs;
  })();
  let v = (opP - myP) * 1.0 + b.off[s] * 4 - b.off[o] * 4;
  if (!contact) return v + b.off[s] * 6;
  v += b.bar[o] * 14 - b.bar[s] * 16;
  let prime = 0, run = 0;
  for (let i = 0; i < 24; i++) {
    const n = b.pts[i] * sgn(s);
    if (n >= 2) { run++; prime = Math.max(prime, run); v += home(s, i) ? 4 : 2; } else run = 0;
    if (n === 1) v -= 9 * blotRisk(b, s, i) + 1;
  }
  v += prime * prime * 0.8;
  return v;
}
// Dice come from a short queue rolled one throw ahead, so Godlike can see the next roll (players never do: view hides it)
function nextRoll(st) {
  if (!Array.isArray(st.future)) st.future = [];
  while (st.future.length < 2) st.future.push([rnd(6) + 1, rnd(6) + 1]);
  const r = st.future.shift(); st.future.push([rnd(6) + 1, rnd(6) + 1]); return r;
}
const ROLLS = []; for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push([a, b, a === b ? 1 : 2]);
// the opponent's best answer to a position with a given roll, scored from my side
function reply(b, seat, [d1, d2]) {
  const seqs = sequences(b, 1 - seat, d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]);
  if (!seqs.length) return evaluate(b, seat);
  let worst = Infinity; for (const x of seqs) { const v = evaluate(x.b, seat); if (v < worst) worst = v; } return worst;
}
// Expert: average the opponent's best reply over all 21 rolls. Godlike: it knows the roll that's coming.
function lookahead(st, seat, seqs, lv) {
  const top = seqs.map(x => [evaluate(x.b, seat), x]).sort((a, b) => b[0] - a[0]).slice(0, lv === 5 ? 14 : 6).map(x => x[1]);
  if (top.length === 1) return top[0];
  if (lv === 5 && !Array.isArray(st.future)) { st.future = []; while (st.future.length < 2) st.future.push([rnd(6) + 1, rnd(6) + 1]); }
  const known = lv === 5 && st.future?.[0];
  let best = -Infinity, pick = top[0];
  for (const x of top) {
    const v = known ? reply(x.b, seat, known) : ROLLS.reduce((s, r) => s + r[2] * reply(x.b, seat, r), 0) / 36;
    if (v > best) { best = v; pick = x; }
  }
  return pick;
}
function winChance(st, s) {
  const a = pips(st.b, s), c = pips(st.b, 1 - s);
  const lead = (c - a) / Math.max(40, a); // positive when ahead
  return 1 / (1 + Math.exp(-lead * 8 - (st.turn === s ? 0.2 : 0)));
}

// ---------- screen ----------
function renderBG(el, st, ctx) {
  const me = ctx.seat >= 0 && ctx.seat < 2 ? ctx.seat : 0, S = ctx.store, b = st.b, opp = 1 - me;
  const myTurn = !st.done && st.turn === me && st.offer == null && st.phase !== 'over';
  el.append(h('div', { class: 'scores' }, st.p.map((p, i) => h('div', { class: 'score' + (st.turn === i && st.phase !== 'over' ? ' active' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + ` · ${i === 0 ? 'light' : 'dark'}`),
    h('div', { class: 'sval' }, `${st.score[i]}${st.match > 1 ? '/' + st.match : ''} · ${pips(b, i)} pips`)))));
  // status
  let status;
  if (st.done) status = `${st.p[st.done.w[0]].name} wins the match!`;
  else if (st.phase === 'over') status = `${st.p[st.result.w].name}: ${st.result.kind} +${st.result.pts}`;
  else if (st.offer != null) status = st.offer === me ? 'Waiting for an answer to your double…' : `${st.p[st.offer].name} doubles to ${st.cube * 2}. Take or drop?`;
  else if (myTurn) status = st.phase === 'roll' ? 'Your roll' : b.bar[me] ? 'Enter from the bar' : 'Your move';
  else status = `${st.p[st.turn].name} is ${st.phase === 'roll' ? 'rolling' : 'moving'}…`;
  el.append(h('div', { class: 'status' }, status));

  // legal first steps for the selected checker
  const seqs = myTurn && st.phase === 'move' ? sequences(b, me, st.left) : [];
  const firsts = seqs.map(x => x.seq[0]).filter(Boolean);
  const canFrom = new Set(firsts.map(x => String(x.from)));
  if (S.sel != null && !canFrom.has(String(S.sel))) S.sel = null;
  const dests = new Set(firsts.filter(x => String(x.from) === String(S.sel)).map(x => String(x.to)));
  const go = (from, to) => { S.sel = null; ctx.send({ type: 'move', from, to }); };
  const pick = from => {
    const ds = [...new Set(firsts.filter(x => String(x.from) === String(from)).map(x => String(x.to)))];
    if (ds.length === 1) return go(from, ds[0] === 'off' ? 'off' : +ds[0]);
    S.sel = S.sel === from ? null : from; ctx.rerender();
  };
  // checker ids
  const slots = [];
  for (let i = 0; i < 24; i++) for (let k = 0; k < 15; k++) slots.push(k < Math.abs(b.pts[i]) ? (b.pts[i] > 0 ? 'a' : 'b') : null);
  for (const s of [0, 1]) for (let k = 0; k < 15; k++) slots.push(k < b.bar[s] ? 'ab'[s] : null);
  for (const s of [0, 1]) for (let k = 0; k < 15; k++) slots.push(k < b.off[s] ? 'ab'[s] : null);
  const ids = trackPieces(S, slots, p => !p, 1000);
  const lastTo = new Set(st.lastMove.map(m => String(m.to))), lastFrom = new Set(st.lastMove.map(m => String(m.from)));
  // point index shown at a display position (bottom right is the viewer's 1-point)
  const idx = L => me === 0 ? L - 1 : 24 - L;
  const pointEl = (L, top) => {
    const i = idx(L), n = Math.abs(b.pts[i]), owner = b.pts[i] > 0 ? 0 : 1;
    const can = canFrom.has(String(i)), dest = dests.has(String(i));
    const pt = h('div', { class: 'bg-pt ' + (top ? 'top' : 'bot') + (L % 2 ? ' odd' : ' even') + (can ? ' can' : '') + (dest ? ' dest' : '') + (S.sel === i ? ' sel' : '') + (lastTo.has(String(i)) ? ' lastto' : '') + (lastFrom.has(String(i)) ? ' lastfrom' : ''),
      onclick: dest ? () => go(S.sel, i) : can ? () => pick(i) : null },
      h('span', { class: 'bg-num' }, String(L)));
    const stack = h('div', { class: 'bg-stack' });
    for (let k = 0; k < n; k++) {
      if (k >= 5) { stack.lastChild.textContent = String(n); break; }
      stack.append(h('i', { class: 'ck c' + owner, 'data-k': 'bg' + ids[i * 15 + k] }));
    }
    pt.append(stack);
    return pt;
  };
  const row = (Ls, top) => h('div', { class: 'bg-half' }, Ls.map(L => pointEl(L, top)));
  const barEl = s => {
    const n = b.bar[s], can = s === me && canFrom.has('bar');
    return h('div', { class: 'bg-barslot' + (can ? ' can' : '') + (S.sel === 'bar' && s === me ? ' sel' : ''), onclick: can ? () => pick('bar') : null },
      Array.from({ length: Math.min(n, 4) }, (_, k) => h('i', { class: 'ck c' + s, 'data-k': 'bg' + ids[360 + s * 15 + k] }, k === 3 && n > 4 ? String(n) : '')));
  };
  const offEl = s => h('div', { class: 'bg-off' + (s === me && dests.has('off') ? ' dest' : ''), onclick: s === me && dests.has('off') ? () => go(S.sel, 'off') : null },
    Array.from({ length: b.off[s] }, (_, k) => h('i', { class: 'slab c' + s, 'data-k': 'bg' + ids[390 + s * 15 + k] })));
  const topL = [13, 14, 15, 16, 17, 18], topR = [19, 20, 21, 22, 23, 24], botL = [12, 11, 10, 9, 8, 7], botR = [6, 5, 4, 3, 2, 1];
  const fresh = S.rid !== st.rollId; S.rid = st.rollId;
  const used = st.dice.length ? (st.dice[0] === st.dice[1] ? 4 : 2) - st.left.length : 0;
  const diceEl = st.dice.length && st.phase !== 'roll' && st.phase !== 'over' ? h('div', { class: 'bg-dice c' + st.turn }, (st.dice[0] === st.dice[1] ? [st.dice[0], st.dice[0], st.dice[0], st.dice[0]] : st.dice).map((v, k) => h('div', { class: k < used ? 'used' : '' }, dieEl(v, { roll: fresh })))) : null;
  const cubeEl = st.useCube ? h('div', { class: 'bg-cube' + (st.cubeOwner == null ? ' cmid' : st.cubeOwner === me ? ' cme' : ' cthem') }, String(st.cube === 1 ? 64 : st.cube)) : null;
  const board = h('div', { class: 'bg-board' },
    h('div', { class: 'bg-side' }, offEl(opp), cubeEl, offEl(me)),
    h('div', { class: 'bg-field' },
      h('div', { class: 'bg-row top' }, row(topL, true), h('div', { class: 'bg-bar' }, barEl(opp)), row(topR, true)),
      h('div', { class: 'bg-mid' }, diceEl),
      h('div', { class: 'bg-row bot' }, row(botL, false), h('div', { class: 'bg-bar' }, barEl(me)), row(botR, false))));
  el.append(board);
  // controls
  const acts = h('div', { class: 'row center' });
  if (myTurn && st.phase === 'roll') {
    acts.append(btn('Roll', () => ctx.send({ type: 'roll' }), 'primary big'));
    if (st.useCube && (st.cubeOwner == null || st.cubeOwner === me) && st.cube < 64) acts.append(btn(`Double to ${st.cube * 2}`, () => ctx.confirm(`Offer to double the stakes to ${st.cube * 2}?`, () => ctx.send({ type: 'double' })), 'warn'));
  }
  if (myTurn && st.phase === 'move' && st.lastMove.length) acts.append(btn('Undo', () => { S.sel = null; ctx.send({ type: 'undo' }); }, 'ghost'));
  if (st.offer != null && st.offer !== me && !st.done) acts.append(btn(`Take (play for ${st.cube * 2})`, () => ctx.send({ type: 'take' }), 'primary'), btn(`Drop (lose ${st.cube})`, () => ctx.send({ type: 'drop' }), 'danger'));
  if (st.phase === 'over' && !st.done) acts.append(btn('Next game', () => ctx.send({ type: 'next' }), 'primary'));
  if (acts.childNodes.length) el.append(acts);
  if (myTurn && st.phase === 'move') el.append(h('div', { class: 'muted center small' }, S.sel == null ? 'Tap a glowing checker to move it' : 'Tap a highlighted point' + (dests.has('off') ? ' or the tray to bear off' : '')));
  el.append(logEl(st.log));
}
