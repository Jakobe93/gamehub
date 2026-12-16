import { h, scoreStrip } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';

// Board: 64 chars, index r*8+c, r=0 is rank 8. Uppercase = white (seat 0), lowercase = black (seat 1).
const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const isW = p => p !== '.' && p === p.toUpperCase();
const colorOf = p => p === '.' ? -1 : isW(p) ? 0 : 1;
const KN = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KG = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const DIAG = [[-1,-1],[-1,1],[1,-1],[1,1]], ORTH = [[-1,0],[1,0],[0,-1],[0,1]];
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
export const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));

function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const pd = by === 0 ? 1 : -1; // white pawns attack upward, so they sit one row below
  for (const dc of [-1, 1]) { const rr = r + pd, cc = c + dc; if (inb(rr, cc) && b[rr * 8 + cc] === (by === 0 ? 'P' : 'p')) return true; }
  for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && b[rr * 8 + cc] === (by === 0 ? 'N' : 'n')) return true; }
  for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && b[rr * 8 + cc] === (by === 0 ? 'K' : 'k')) return true; }
  for (const [dirs, set] of [[DIAG, 'BQ'], [ORTH, 'RQ']]) for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (inb(rr, cc)) {
      const p = b[rr * 8 + cc];
      if (p !== '.') { if (colorOf(p) === by && set.includes(p.toUpperCase())) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}
const kingSq = (b, col) => b.indexOf(col === 0 ? 'K' : 'k');
export const inCheck = (st, col = st.turn) => attacked(st.b, kingSq(st.b, col), 1 - col);

function pseudo(st) {
  const b = st.b, me = st.turn, out = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (colorOf(p) !== me) continue;
    const r = i >> 3, c = i & 7, t = p.toUpperCase();
    const add = (to, extra) => out.push({ from: i, to, ...extra });
    if (t === 'P') {
      const d = me === 0 ? -1 : 1, last = me === 0 ? 0 : 7, startR = me === 0 ? 6 : 1;
      const push = (to, extra = {}) => { if ((to >> 3) === last) for (const pr of 'QRBN') add(to, { ...extra, promo: pr }); else add(to, extra); };
      const f = (r + d) * 8 + c;
      if (inb(r + d, c) && b[f] === '.') { push(f); if (r === startR && b[(r + 2 * d) * 8 + c] === '.') add((r + 2 * d) * 8 + c, { dbl: true }); }
      for (const dc of [-1, 1]) {
        if (!inb(r + d, c + dc)) continue;
        const to = (r + d) * 8 + c + dc;
        if (b[to] !== '.' && colorOf(b[to]) !== me) push(to);
        else if (to === st.ep) add(to, { ep: true });
      }
    } else if (t === 'N' || t === 'K') {
      for (const [dr, dc] of t === 'N' ? KN : KG) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && colorOf(b[rr * 8 + cc]) !== me) add(rr * 8 + cc); }
      if (t === 'K') {
        const home = me === 0 ? 60 : 4, opp = 1 - me;
        if (i === home && !attacked(b, i, opp)) {
          if (st.castle.includes(me === 0 ? 'K' : 'k') && b[i + 1] === '.' && b[i + 2] === '.' && !attacked(b, i + 1, opp) && !attacked(b, i + 2, opp)) add(i + 2, { castle: 'K' });
          if (st.castle.includes(me === 0 ? 'Q' : 'q') && b[i - 1] === '.' && b[i - 2] === '.' && b[i - 3] === '.' && !attacked(b, i - 1, opp) && !attacked(b, i - 2, opp)) add(i - 2, { castle: 'Q' });
        }
      }
    } else {
      const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : [...DIAG, ...ORTH];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inb(rr, cc)) { const q = b[rr * 8 + cc]; if (q === '.') add(rr * 8 + cc); else { if (colorOf(q) !== me) add(rr * 8 + cc); break; } rr += dr; cc += dc; }
      }
    }
  }
  return out;
}

// Returns a new light state; does not touch the original
function make(st, m) {
  const b = st.b.slice(), p = b[m.from], me = st.turn;
  const cap = m.ep ? b[m.to + (me === 0 ? 8 : -8)] : b[m.to];
  b[m.to] = m.promo ? (me === 0 ? m.promo : m.promo.toLowerCase()) : p; b[m.from] = '.';
  if (m.ep) b[m.to + (me === 0 ? 8 : -8)] = '.';
  if (m.castle === 'K') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = '.'; }
  if (m.castle === 'Q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = '.'; }
  let castle = st.castle;
  const strip = s => { castle = castle.replace(s, ''); };
  if (p === 'K') { strip('K'); strip('Q'); } if (p === 'k') { strip('k'); strip('q'); }
  for (const [sq, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) strip(ch);
  return { b, turn: 1 - me, castle, ep: m.dbl ? (m.from + m.to) / 2 : -1, half: (p.toUpperCase() === 'P' || cap !== '.') ? 0 : st.half + 1, cap: cap !== '.' ? cap : null };
}
export function legal(st) { return pseudo(st).filter(m => { const n = make(st, m); return !attacked(n.b, kingSq(n.b, st.turn), n.turn); }); }

const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const CENTER = [0, 1, 2, 3, 3, 2, 1, 0];
function evalB(b, me) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (p === '.') continue;
    const t = p.toUpperCase(), r = i >> 3, c = i & 7, w = isW(p);
    let v = VAL[t];
    if (t === 'N' || t === 'B') v += (CENTER[r] + CENTER[c]) * 4;
    if (t === 'P') v += (w ? 6 - r : r - 1) * 6 + (c > 1 && c < 6 ? CENTER[r] * 3 : 0);
    s += (w ? 1 : -1) * v * (me === 0 ? 1 : -1);
  }
  return s;
}
function ab(st, depth, a, bb, me) {
  const ms = legal(st);
  if (!ms.length) return inCheck(st) ? (st.turn === me ? -99999 - depth : 99999 + depth) : 0;
  if (depth === 0) return evalB(st.b, me);
  ms.sort((x, y) => (st.b[y.to] !== '.') - (st.b[x.to] !== '.') || (y.promo ? 1 : 0) - (x.promo ? 1 : 0));
  const max = st.turn === me;
  let best = max ? -1e9 : 1e9;
  for (const m of ms) {
    const v = ab(make(st, m), depth - 1, a, bb, me);
    if (max) { if (v > best) best = v; if (v > a) a = v; } else { if (v < best) best = v; if (v < bb) bb = v; }
    if (a >= bb) break;
  }
  return best;
}

function insufficient(b) {
  const pcs = b.filter(p => p !== '.' && p.toUpperCase() !== 'K').map(p => p.toUpperCase());
  return pcs.length === 0 || (pcs.length === 1 && 'NB'.includes(pcs[0]));
}
const key = s => s.b.join('') + s.turn + s.castle + s.ep;
function newGame(st) { Object.assign(st, { b: START.split(''), turn: 0, castle: 'KQkq', ep: -1, half: 0, done: null, last: null, caps: [[], []], reps: {}, moves: [] }); st.reps[key(st)] = 1; }

const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };

export default {
  meta: { id: 'chess', name: 'Chess', icon: '♞', min: 2, max: 2, blurb: 'The classic. Full rules and a bot.',
    rules: 'Standard chess: castling, en passant and promotion included. Tap a piece to see its moves, then tap where to go. Checkmate wins; stalemate, threefold repetition, the 50-move rule and insufficient material are draws. Colors swap each game.' },
  setup(p) { const st = { p, white: 0, wins: [0, 0], log: [] }; newGame(st); return st; },
  // st.turn is the color to move; st.white is which seat plays white
  turn: st => st.done ? humanSeats(st) : [st.turn === 0 ? st.white : 1 - st.white],
  act(st, seat, a) {
    if (a.type === 'next') { if (!st.done) fail('Game still going'); st.white = 1 - st.white; newGame(st); return; }
    const color = seat === st.white ? 0 : 1;
    if (a.type === 'resign') { if (st.done) fail('Over'); st.done = { w: 1 - seat, why: 'resignation' }; st.wins[1 - seat]++; return; }
    if (a.type === 'draw') { if (st.done) fail('Over'); if (st.drawOffer != null && st.drawOffer !== seat) { st.done = { w: null, why: 'agreement' }; st.drawOffer = null; } else { st.drawOffer = seat; say(st, `${st.p[seat].name} offers a draw.`); } return; }
    if (st.done) fail('Game over');
    if (color !== st.turn) fail('Not your turn');
    const m = legal(st).find(m => m.from === a.from && m.to === a.to && (m.promo || null) === (a.promo || null));
    if (!m) fail('Illegal move');
    const n = make(st, m);
    st.drawOffer = null;
    if (n.cap) st.caps[color].push(n.cap);
    st.moves.push((st.b[m.from].toUpperCase() === 'P' ? '' : st.b[m.from].toUpperCase()) + (n.cap ? 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo : ''));
    Object.assign(st, { b: n.b, turn: n.turn, castle: n.castle, ep: n.ep, half: n.half, last: [m.from, m.to] });
    const k = key(st); st.reps[k] = (st.reps[k] || 0) + 1;
    const moves = legal(st);
    const moverSeat = seat;
    if (!moves.length) {
      if (inCheck(st)) { st.done = { w: moverSeat, why: 'checkmate' }; st.wins[moverSeat]++; }
      else st.done = { w: null, why: 'stalemate' };
    } else if (st.half >= 100) st.done = { w: null, why: '50-move rule' };
    else if (st.reps[k] >= 3) st.done = { w: null, why: 'threefold repetition' };
    else if (insufficient(st.b)) st.done = { w: null, why: 'insufficient material' };
    if (st.done) say(st, st.done.w != null ? `${st.p[st.done.w].name} wins by ${st.done.why}!` : `Draw by ${st.done.why}.`);
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    if (st.drawOffer != null && st.drawOffer !== seat && evalB(st.b, st.turn) < -150) return { type: 'draw' };
    const me = st.turn, ms = legal(st);
    const depth = ms.length > 30 ? 2 : 3;
    let best = -1e9, pick = ms[0];
    for (const m of ms) {
      const v = ab(make(st, m), depth - 1, -1e9, 1e9, me) + Math.random() * 12;
      if (v > best) { best = v; pick = m; }
    }
    return { from: pick.from, to: pick.to, promo: pick.promo || null };
  },
  render(el, st, ctx) {
    const myColor = ctx.seat === st.white ? 0 : ctx.seat === 1 - st.white ? 1 : -1;
    const mine = !st.done && myColor === st.turn;
    const flip = myColor === 1 && !ctx.local;
    const ms = mine ? legal(st) : [];
    const sel = ctx.store.sel != null && ms.some(m => m.from === ctx.store.sel) ? ctx.store.sel : null;
    const check = !st.done && inCheck(st);
    const ks = kingSq(st.b, st.turn);
    const capStr = arr => arr.map(p => GLYPH[p.toUpperCase()]).join('');
    el.append(scoreStrip(st.p, st.wins, st.done ? [] : [st.turn === 0 ? st.white : 1 - st.white], (v, i) => `${i === st.white ? '⚪' : '⚫'} ${v} won`));
    const toMoveSeat = st.turn === 0 ? st.white : 1 - st.white;
    el.append(h('div', { class: 'status' }, st.done ? (st.done.w != null ? `${st.p[st.done.w].name} wins by ${st.done.why}` : `Draw by ${st.done.why}`) : (mine ? 'Your move' : `${st.p[toMoveSeat].name} to move`) + (check ? ' (check!)' : '')));
    if (st.drawOffer != null && !st.done) el.append(h('div', { class: 'muted center' }, `${st.p[st.drawOffer].name} offered a draw`));
    el.append(h('div', { class: 'caps' }, capStr(st.caps[flip ? 0 : 1])));
    const g = h('div', { class: 'board8 chess' });
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, p = st.b[i];
      const tgts = sel != null ? ms.filter(m => m.from === sel && m.to === i) : [];
      const canPick = ms.some(m => m.from === i);
      const go = () => {
        ctx.store.sel = null;
        if (tgts[0].promo) ctx.choose('Promote to', [['♛ Queen', 'Q'], ['♜ Rook', 'R'], ['♝ Bishop', 'B'], ['♞ Knight', 'N']], pr => ctx.send({ from: sel, to: i, promo: pr }));
        else ctx.send({ from: sel, to: i });
      };
      g.append(h('div', {
        class: 'sq ' + ((r + c) % 2 ? 'dk' : 'lt') + (st.last?.includes(i) ? ' last' : '') + (sel === i ? ' sel' : '') + (tgts.length ? (p !== '.' ? ' tgt cap' : ' tgt') : '') + (check && i === ks ? ' check' : '') + (canPick ? ' clickable' : ''),
        onclick: tgts.length ? go : canPick ? () => { ctx.store.sel = i; ctx.rerender(); } : null
      }, p !== '.' ? h('span', { class: 'pc ' + (isW(p) ? 'pw' : 'pb') }, GLYPH[p.toUpperCase()]) : null,
        (c === (flip ? 7 : 0)) ? h('i', { class: 'rk' }, 8 - r) : null, (r === (flip ? 0 : 7)) ? h('i', { class: 'fl' }, 'abcdefgh'[c]) : null));
    }
    el.append(g);
    el.append(h('div', { class: 'caps' }, capStr(st.caps[flip ? 1 : 0])));
    const row = h('div', { class: 'row center' });
    if (st.done) row.append(h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'New game (swap colors)'));
    else if (myColor >= 0) {
      row.append(h('button', { class: 'btn ghost', onclick: () => ctx.send({ type: 'draw' }) }, st.drawOffer != null && st.drawOffer !== ctx.seat ? 'Accept draw' : 'Offer draw'));
      row.append(h('button', { class: 'btn ghost', onclick: () => ctx.confirm('Resign this game?', () => ctx.send({ type: 'resign' })) }, 'Resign'));
    }
    el.append(row);
    if (st.moves.length) el.append(h('div', { class: 'muted small center' }, st.moves.slice(-10).join('  ')));
  }
};
