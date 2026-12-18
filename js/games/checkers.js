import { boardSkin, sqStyle, skinPicker } from '../boards.js';
import { h, scoreStrip } from '../ui.js';
import { fail, say, humanSeats, clone } from '../engine.js';
import { trackPieces } from '../anim.js';

// Board: 64 cells, null or {o: owner, k: king}. Seat 0 starts at the bottom and moves up.
function fresh() {
  const b = Array(64).fill(null);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) {
    if (r < 3) b[r * 8 + c] = { o: 1, k: false };
    if (r > 4) b[r * 8 + c] = { o: 0, k: false };
  }
  return b;
}
function stepsFor(pc) { const f = pc.o === 0 ? -1 : 1; return pc.k ? [[1,1],[1,-1],[-1,1],[-1,-1]] : [[f,1],[f,-1]]; }
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function captures(b, i, fly) {
  const pc = b[i], r = i >> 3, c = i & 7, out = [];
  if (fly && pc.k) { // flying king: jump one enemy piece from any distance, land on any empty square beyond
    for (const [dr, dc] of stepsFor(pc)) {
      let k = 1; while (inb(r + dr * k, c + dc * k) && !b[(r + dr * k) * 8 + c + dc * k]) k++;
      const mr = r + dr * k, mc = c + dc * k;
      if (!inb(mr, mc) || b[mr * 8 + mc].o === pc.o) continue;
      for (let j = k + 1; inb(r + dr * j, c + dc * j) && !b[(r + dr * j) * 8 + c + dc * j]; j++) out.push({ from: i, to: (r + dr * j) * 8 + c + dc * j, cap: mr * 8 + mc });
    }
    return out;
  }
  for (const [dr, dc] of stepsFor(pc)) {
    const mr = r + dr, mc = c + dc, tr = r + 2 * dr, tc = c + 2 * dc;
    if (inb(tr, tc) && b[mr * 8 + mc] && b[mr * 8 + mc].o !== pc.o && !b[tr * 8 + tc]) out.push({ from: i, to: tr * 8 + tc, cap: mr * 8 + mc });
  }
  return out;
}
export function legal(st) {
  const b = st.b, me = st.turn;
  if (st.chain != null) return captures(b, st.chain, st.fly);
  let caps = [], moves = [];
  for (let i = 0; i < 64; i++) if (b[i]?.o === me) {
    caps.push(...captures(b, i, st.fly));
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of stepsFor(b[i])) for (let k = 1; inb(r + dr * k, c + dc * k) && !b[(r + dr * k) * 8 + c + dc * k]; k++) {
      moves.push({ from: i, to: (r + dr * k) * 8 + c + dc * k });
      if (!(st.fly && b[i].k)) break;
    }
  }
  return st.force ? (caps.length ? caps : moves) : [...caps, ...moves];   // house rule: jumps can be optional
}
function apply(st, m) {
  const pc = st.b[m.from];
  st.b[m.to] = pc; st.b[m.from] = null;
  let crowned = false;
  if (m.cap != null) { st.b[m.cap] = null; st.quiet = 0; } else st.quiet++;
  const row = m.to >> 3;
  if (!pc.k && ((pc.o === 0 && row === 0) || (pc.o === 1 && row === 7))) { pc.k = true; crowned = true; }
  st.last = [m.from, m.to];
  if (m.cap != null && !crowned && captures(st.b, m.to, st.fly).length) { st.chain = m.to; return; }
  st.chain = null; st.turn = 1 - st.turn;
  if (!legal(st).length) st.done = { w: 1 - st.turn };
  else if (st.quiet >= 80) st.done = { w: null };
}
function evalB(b, me, deep) {
  let s = 0, pieces = 0;
  for (let i = 0; i < 64; i++) if (b[i]) {
    const r = i >> 3, c = i & 7, adv = b[i].o === 0 ? 7 - r : r;
    let v = (b[i].k ? 30 : 10 + adv * 0.4) + (c > 1 && c < 6 ? 0.5 : 0);
    if (deep) {   // Expert and up: guard the back row, keep pieces together, kings like the centre
      if (!b[i].k && adv === 0) v += 1.2;
      if (b[i].k) v += 1 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) * 0.2;
      for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = (r + dr) * 8 + c + dc; if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8 && b[j]?.o === b[i].o) v += 0.15; }
    }
    s += b[i].o === me ? v : -v; pieces++;
  }
  return s;
}
function search(st, depth, me, a, bb, deep, stop) {
  if (st.done) return st.done.w === me ? 1000 + depth : st.done.w == null ? 0 : -1000 - depth;
  if (stop && performance.now() > stop) throw STOP;
  if (depth <= 0 && st.chain == null) return evalB(st.b, me, deep);
  const max = st.turn === me;
  let best = max ? -1e9 : 1e9;
  for (const m of legal(st)) {
    const n = { b: st.b.map(x => x && { ...x }), turn: st.turn, chain: st.chain, quiet: st.quiet, fly: st.fly, force: st.force };
    apply(n, m);
    const v = search(n, depth - 1, me, a, bb, deep, stop);
    if (max) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); bb = Math.min(bb, v); }
    if (a >= bb) break;
  }
  return best;
}

const STOP = new Error('time');
// bot levels (per bot, from the lobby): how far ahead it reads, how carefully it scores a position, how often it slips
const LV = { 1: { depth: 1, noise: 25 }, 2: { depth: 3, noise: 4 }, 3: { depth: 5, noise: 1 }, 4: { depth: 7, noise: 0.2, deep: true }, 5: { ms: 900, noise: 0, deep: true } };
export default {
  meta: { levels: true, id: 'checkers', name: 'Checkers', min: 2, max: 2, blurb: 'Jump, chain, get kinged.',
    rules: 'Pieces move diagonally forward one square. Jump over an enemy piece to capture it, and keep jumping if you can. By default jumping is your choice; set <b>Jumps: Must jump</b> in the lobby for the official rule where any available capture must be taken. Reach the far row to become a king, which moves both directions. Take every piece or leave your opponent with no moves to win.<br><br><b>Flying kings</b> (option): kings slide any distance and capture from afar, as in international draughts.',
    options: [
      { key: 'force', label: 'Jumps', def: false, choices: [['Optional', false], ['Must jump', true]] },
      { key: 'fly', label: 'Flying kings', def: false, choices: [['Off', false], ['On', true]] }] },
  setup(p, o = {}) { return { p, level: o.level || 'normal', fly: !!o.fly, force: !!o.force, b: fresh(), turn: 0, first: 0, chain: null, quiet: 0, wins: [0, 0], done: null, last: null, log: [] }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (a.type === 'next') { if (!st.done) fail('Game still going'); Object.assign(st, { b: fresh(), first: 1 - st.first, chain: null, quiet: 0, done: null, last: null }); st.turn = st.first; return; }
    if (a.type === 'resign') { if (st.done) fail('Over'); st.done = { w: 1 - seat }; st.wins[1 - seat]++; say(st, `${st.p[seat].name} resigns.`); return; }
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const m = legal(st).find(m => m.from === a.from && m.to === a.to);
    if (!m) fail(legal(st).some(x => x.cap != null) ? 'You must capture' : 'Illegal move');
    apply(st, m);
    if (st.done) { if (st.done.w != null) { st.wins[st.done.w]++; say(st, `${st.p[st.done.w].name} wins!`); } else say(st, 'Draw: 40 moves without a capture.'); }
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    const ms = legal(st);
    if (ms.length === 1) return { from: ms[0].from, to: ms[0].to };
    const lv = st.p[seat].level || { easy: 1, normal: 2, hard: 3 }[st.level] || 2, L = LV[lv];
    const scoreAll = (depth, stop) => ms.map(m => { const n = clone(st); apply(n, m); return search(n, depth, seat, -1e9, 1e9, L.deep, stop); });
    let scores;
    if (L.ms) {   // Godlike: read deeper and deeper until the time is up, keep the deepest finished answer
      const stop = performance.now() + L.ms; scores = scoreAll(5);
      for (let d = 7; d <= 20; d += 2) { try { scores = scoreAll(d, stop); } catch (e) { if (e !== STOP) throw e; break; } }
    } else scores = scoreAll(L.depth);
    let best = -1e9, pick = ms[0];
    ms.forEach((m, k) => { const v = scores[k] + Math.random() * L.noise; if (v > best) { best = v; pick = m; } });
    return { from: pick.from, to: pick.to };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    const flip = ctx.seat === 1 && !ctx.local;
    const ms = mine ? legal(st) : [];
    const sel = ctx.store.sel != null && ms.some(m => m.from === ctx.store.sel) ? ctx.store.sel : (st.chain ?? null);
    const count = o => st.b.filter(x => x?.o === o).length;
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn], (v, i) => `${['Red', 'Black'][i]} · ${count(i)} left · ${v} won`));
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins!` : 'Draw') : mine ? (st.chain != null ? 'Keep jumping!' : st.force && ms.some(m => m.cap != null) ? 'You must capture' : 'Your move') : `${st.p[st.turn].name}'s move`));
    const ids = trackPieces(ctx.store, st.b.map(p => p ? p.o + (p.k ? 'K' : '') : null));
    const g = h('div', { class: 'board8 skin-' + boardSkin() });
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1, pc = st.b[i];
      const target = sel != null && ms.find(m => m.from === sel && m.to === i);
      const canPick = ms.some(m => m.from === i);
      g.append(h('div', {
        class: 'sq ' + (dark ? 'dk' : 'lt') + (st.last?.includes(i) ? ' last' : '') + (sel === i ? ' sel' : '') + (target ? ' tgt' : '') + (canPick ? ' clickable' : ''),
        style: sqStyle(i), onclick: target ? () => { ctx.store.sel = null; ctx.send({ from: sel, to: i }); } : canPick ? () => { ctx.store.sel = i; ctx.rerender(); } : null
      }, pc ? h('div', { class: 'ck o' + pc.o + (pc.k ? ' king' : ''), 'data-k': 'ck' + ids[i], 'data-to': '' }, pc.k ? '♛' : '') : null));
    }
    el.append(g);
    const row = h('div', { class: 'row center' });
    if (st.done) row.append(h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'New game'));
    else if (ctx.seat === 0 || ctx.seat === 1) row.append(h('button', { class: 'btn ghost', onclick: () => ctx.confirm('Resign this game?', () => ctx.send({ type: 'resign' })) }, 'Resign'));
    el.append(row);
    el.append(skinPicker(ctx, ctx.store));
  }
};
