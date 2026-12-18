import { boardSkin, sqStyle, skinPicker, pieceSet, piecePicker } from '../boards.js';
import { h, btn, COLORS } from '../ui.js';
import { fail, say, humanSeats, rnd } from '../engine.js';
import * as SF from '../sf.js';
import { asset } from '../assets.js';
import { trackPieces } from '../anim.js';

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
function newGame(st) {
  Object.assign(st, { b: START.split(''), turn: 0, castle: 'KQkq', ep: -1, half: 0, done: null, last: null, caps: [[], []], reps: {}, moves: [], hist: [], undoReq: null, drawOffer: null });
  st.reps[key(st)] = 1;
  st.clock = st.tc ? [st.tc[0] * 1000, st.tc[0] * 1000] : null; st.tickAt = 0;
}
export function fen(st) {
  const rows = [];
  for (let r = 0; r < 8; r++) { let row = '', e = 0; for (let c = 0; c < 8; c++) { const p = st.b[r * 8 + c]; if (p === '.') e++; else { if (e) row += e; e = 0; row += p; } } if (e) row += e; rows.push(row); }
  return `${rows.join('/')} ${st.turn ? 'b' : 'w'} ${st.castle || '-'} ${st.ep >= 0 ? sqName(st.ep) : '-'} ${st.half} ${Math.floor(st.moves.length / 2) + 1}`;
}
const fromUci = u => { const sq = t => (8 - +t[1]) * 8 + 'abcdefgh'.indexOf(t[0]); return { from: sq(u.slice(0, 2)), to: sq(u.slice(2, 4)), promo: u[4] ? u[4].toUpperCase() : null }; };
function san(st, m, n) {
  const p = st.b[m.from].toUpperCase();
  if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
  const cap = n.cap ? 'x' : '';
  let s = p === 'P' ? (cap ? 'abcdefgh'[m.from & 7] : '') : p;
  if (p !== 'P' && p !== 'K') { // disambiguate
    const twins = legal(st).filter(o => o.to === m.to && o.from !== m.from && st.b[o.from] === st.b[m.from]);
    if (twins.length) s += twins.some(o => (o.from & 7) === (m.from & 7)) ? sqName(m.from)[1] : 'abcdefgh'[m.from & 7];
  }
  s += cap + sqName(m.to) + (m.promo ? '=' + m.promo : '');
  const after = { b: n.b, turn: n.turn, castle: n.castle, ep: n.ep };
  if (attacked(n.b, kingSq(n.b, n.turn), 1 - n.turn)) s += legal(after).length ? '+' : '#';
  return s;
}
const VAL_PTS = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
// bot levels, picked per bot in the lobby (1 Easy … 5 Godlike: full-strength Stockfish thinking longer)
const LEVELS = { 1: { own: 1, noise: 160, name: 'easy' }, 2: { sf: 3, ms: 250, own: 2, name: 'normal' }, 3: { sf: 8, ms: 500, own: 3, name: 'hard' }, 4: { sf: 14, ms: 1000, own: 3, name: 'expert' }, 5: { sf: 20, ms: 2500, own: 3, name: 'godlike' } };
const OLD = { easy: 1, medium: 2, hard: 3, max: 5 };
const botLevel = (st, seat) => LEVELS[st.p[seat]?.level || OLD[st.level] || 2];
const seatOf = (st, color) => color === 0 ? st.white : 1 - st.white;
function snapshot(st) { return { b: st.b.join(''), turn: st.turn, castle: st.castle, ep: st.ep, half: st.half, last: st.last, caps: st.caps.map(c => c.length), moves: st.moves.length, clock: st.clock?.slice() }; }
function restore(st, sn) {
  const k = key(st); st.reps[k] = Math.max(0, (st.reps[k] || 1) - 1);
  Object.assign(st, { b: sn.b.split(''), turn: sn.turn, castle: sn.castle, ep: sn.ep, half: sn.half, last: sn.last, done: null, drawOffer: null, undoReq: null });
  st.caps = st.caps.map((c, i) => c.slice(0, sn.caps[i])); st.moves.length = sn.moves;
  if (sn.clock) st.clock = sn.clock;
}


const PIECE = p => pieceSet() === 'carved' ? asset(`assets/carved/${isW(p) ? 'w' : 'b'}${p.toUpperCase()}.png`) : asset(`assets/pieces/${isW(p) ? 'w' : 'b'}${p.toUpperCase()}.svg`);

export default {
  meta: { levels: true, id: 'chess', name: 'Chess', min: 2, max: 2, blurb: 'Full rules, clocks, and a bot from beginner to grandmaster.',
    options: [
      { key: 'clock', label: 'Clock', def: 'none', choices: [['None', 'none'], ['3+2', '3+2'], ['5+0', '5+0'], ['10+5', '10+5']] },
      { key: 'color', label: 'First player plays', def: 'white', choices: [['White', 'white'], ['Black', 'black'], ['Random', 'random']] },
      { key: 'help', label: 'Hints & takebacks', def: true, choices: [['On', true], ['Off', false]] }],
    rules: 'Standard chess: castling, en passant and promotion included. Tap a piece to see its moves, then tap where to go. Checkmate wins. Stalemate, threefold repetition, the 50-move rule and insufficient material are draws. With a clock, running out of time loses. Colors swap each new game.<br><br><b>Bot level:</b> pick it per bot in the lobby. Easy is a beginner; Normal, Hard and Expert use the Stockfish engine at rising strength, and Godlike is full-strength Stockfish thinking longer (far beyond any human).<br><br><b>Board and pieces:</b> under the board, pick wood, marble or classic squares, and carved or flat pieces.<br><br><b>Hint</b> shows the engine\'s best move as an arrow, and <b>Takeback</b> undoes your last move (against a person, they have to accept). After the game, step through it with <b>Review</b> to see your mistakes.' },
  setup(p, opts) {
    const tc = opts.clock && opts.clock !== 'none' ? opts.clock.split('+').map(Number).map((x, i) => i ? x : x * 60) : null;
    const white = opts.color === 'black' ? 1 : opts.color === 'random' ? rnd(2) : 0;
    const st = { p, white, wins: [0, 0], level: opts.level || 'medium', help: opts.help !== false, tc, log: [] };
    newGame(st);
    return st;
  },
  view: st => ({ ...st, now: Date.now() }),
  turn(st) {
    if (st.done) return humanSeats(st);
    if (st.undoReq != null) return [1 - st.undoReq];
    return [seatOf(st, st.turn)];
  },
  tick(st, now) {
    if (st.done || !st.clock || !st.tickAt) return false;
    const left = st.clock[st.turn] - (now - st.tickAt);
    if (left > 0) return false;
    st.clock[st.turn] = 0;
    const loser = seatOf(st, st.turn);
    st.done = { w: 1 - loser, why: 'time' }; st.wins[1 - loser]++;
    say(st, `${st.p[1 - loser].name} wins on time!`);
    return true;
  },
  act(st, seat, a) {
    const now = Date.now();
    if (a.type === 'next') { if (!st.done) fail('Game still going'); st.white = 1 - st.white; newGame(st); return; }
    if (a.type === 'resign') { if (st.done) fail('Over'); st.done = { w: 1 - seat, why: 'resignation' }; st.wins[1 - seat]++; say(st, `${st.p[seat].name} resigns.`); return; }
    if (a.type === 'draw') { if (st.done) fail('Over'); if (st.drawOffer != null && st.drawOffer !== seat) { st.done = { w: null, why: 'agreement' }; st.drawOffer = null; say(st, 'Draw agreed.'); } else { st.drawOffer = seat; say(st, `${st.p[seat].name} offers a draw.`); } return; }
    if (a.type === 'undo') {
      if (!st.help) fail('Takebacks are off');
      if (st.done || !st.hist.length) fail('Nothing to take back');
      const vsBot = st.p[1 - seat].bot;
      if (!vsBot) { if (st.undoReq != null) fail('Already asked'); st.undoReq = seat; say(st, `${st.p[seat].name} asks for a takeback`); return; }
      // against a bot: back to my last turn
      let n = seatOf(st, st.turn) === seat ? 2 : 1;
      if (st.hist.length < n) n = st.hist.length;
      for (let k = 0; k < n; k++) restore(st, st.hist.pop());
      if (seatOf(st, st.turn) !== seat && st.hist.length) restore(st, st.hist.pop());
      st.tickAt = st.clock ? now : 0;
      say(st, `${st.p[seat].name} takes back a move`);
      return;
    }
    if (a.type === 'undoAnswer') {
      if (st.undoReq == null || seat === st.undoReq) fail('No takeback request');
      const asker = st.undoReq; st.undoReq = null;
      if (!a.yes) { say(st, 'Takeback declined'); return; }
      let n = seatOf(st, st.turn) === asker ? 2 : 1;
      for (let k = 0; k < n && st.hist.length; k++) restore(st, st.hist.pop());
      st.tickAt = st.clock ? now : 0;
      say(st, 'Takeback accepted');
      return;
    }
    if (st.done) fail('Game over');
    if (st.undoReq != null) fail('Answer the takeback request first');
    const color = seat === st.white ? 0 : 1;
    if (color !== st.turn) fail('Not your turn');
    const m = legal(st).find(m => m.from === a.from && m.to === a.to && (m.promo || null) === (a.promo || null));
    if (!m) fail('Illegal move');
    const n = make(st, m);
    st.hist.push(snapshot(st));
    if (st.clock) {
      if (st.tickAt) st.clock[color] = Math.max(0, st.clock[color] - (now - st.tickAt)) + st.tc[1] * 1000;
      st.tickAt = now;
    }
    st.drawOffer = null;
    if (n.cap) st.caps[color].push(n.cap);
    st.moves.push(san(st, m, n));
    Object.assign(st, { b: n.b, turn: n.turn, castle: n.castle, ep: n.ep, half: n.half, last: [m.from, m.to] });
    const k = key(st); st.reps[k] = (st.reps[k] || 0) + 1;
    if (!legal(st).length) {
      if (inCheck(st)) { st.done = { w: seat, why: 'checkmate' }; st.wins[seat]++; }
      else st.done = { w: null, why: 'stalemate' };
    } else if (st.half >= 100) st.done = { w: null, why: '50-move rule' };
    else if (st.reps[k] >= 3) st.done = { w: null, why: 'threefold repetition' };
    else if (insufficient(st.b)) st.done = { w: null, why: 'insufficient material' };
    if (st.done) { st.tickAt = 0; say(st, st.done.w != null ? `${st.p[st.done.w].name} wins by ${st.done.why}!` : `Draw by ${st.done.why}.`); }
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    if (st.undoReq != null) return { type: 'undoAnswer', yes: true };
    if (st.drawOffer != null && st.drawOffer !== seat && evalB(st.b, st.turn) < -150) return { type: 'draw' };
    const L = botLevel(st, seat);
    const own = () => {
      const me = st.turn, ms = legal(st);
      const depth = Math.min(L.own, ms.length > 30 ? 2 : 3);
      let bestV = -1e9, pick = ms[0];
      for (const m of ms) {
        const v = ab(make(st, m), depth - 1, -1e9, 1e9, me) + Math.random() * (L.noise || 12);
        if (v > bestV) { bestV = v; pick = m; }
      }
      return { from: pick.from, to: pick.to, promo: pick.promo || null };
    };
    if (!L.sf || !SF.available()) return own();
    let ms = L.ms;
    if (st.clock) ms = Math.min(ms, Math.max(100, st.clock[st.turn] / 40));
    return SF.bestMove(fen(st), { skill: L.sf, movetime: ms }).then(u => u ? { ...fromUci(u) } : own()).then(m => {
      const ok = legal(st).find(x => x.from === m.from && x.to === m.to && (x.promo || null) === (m.promo || null));
      return ok ? m : own();
    });
  },
  render(el, st, ctx) {
    const S = ctx.store;
    if (S.iv) clearInterval(S.iv);
    const myColor = ctx.seat === st.white ? 0 : ctx.seat === 1 - st.white ? 1 : -1;
    // replay mode after the game
    const reviewing = st.done && S.review != null;
    const plyCount = st.hist.length;
    const shown = reviewing ? (S.review >= plyCount ? { b: st.b, last: st.last } : { b: st.hist[S.review].b.split(''), last: st.hist[S.review].last }) : st;
    const mine = !st.done && myColor === st.turn && st.undoReq == null;
    const flip = (myColor === 1 && !ctx.local) !== !!S.flip;
    const ms = mine && !reviewing ? legal(st) : [];
    const sel = S.sel != null && ms.some(m => m.from === S.sel) ? S.sel : null;
    const check = !st.done && !reviewing && inCheck(st);
    const ks = kingSq(st.b, st.turn);
    const skew = Date.now() - st.now;
    // material difference
    const mat = c => st.caps[c].reduce((a, p) => a + (VAL_PTS[p.toUpperCase()] || 0), 0);
    const bar = color => {
      const seat = seatOf(st, color), diff = mat(color) - mat(1 - color);
      const running = st.clock && st.tickAt && st.turn === color && !st.done;
      const clk = st.clock ? h('div', { class: 'clock' + (running ? ' run' : '') + (st.clock[color] < 20000 ? ' low' : '') }) : null;
      if (clk) { const upd = () => { const left = Math.max(0, st.clock[color] - (running ? Date.now() - skew - st.tickAt : 0)); const s = Math.ceil(left / 1000); clk.textContent = left < 10000 ? (left / 1000).toFixed(1) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; upd(); if (running) (S.clocks ||= []).push(upd); }
      return h('div', { class: 'pbar' + (!st.done && st.turn === color ? ' on' : '') },
        h('span', { class: 'av', style: { background: COLORS[seat] } }, st.p[seat].name[0].toUpperCase()),
        h('div', { class: 'pn' }, h('b', null, seat === ctx.seat ? 'You' : st.p[seat].name), h('small', null, (color ? 'Black' : 'White') + (st.p[seat].bot ? ` · ${botLevel(st, seat).name}` : '') + ` · ${st.wins[seat]} won`)),
        h('div', { class: 'capt' }, st.caps[color].map(p => h('img', { src: PIECE(p), alt: '' })), diff > 0 ? h('em', null, `+${diff}`) : null), clk);
    };
    S.clocks = [];
    const top = flip ? 0 : 1, bottom = flip ? 1 : 0;
    el.append(bar(top));
    // board with eval bar
    const ids = trackPieces(S, shown.b);
    const g = h('div', { class: 'board8 chess skin-' + boardSkin() + ' pcs-' + pieceSet() });
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, p = shown.b[i];
      const tgts = sel != null ? ms.filter(m => m.from === sel && m.to === i) : [];
      const canPick = ms.some(m => m.from === i);
      const go = () => {
        S.sel = null; S.hint = null;
        if (tgts[0].promo) ctx.choose('Promote to', [['Queen', 'Q'], ['Rook', 'R'], ['Bishop', 'B'], ['Knight', 'N']], pr => ctx.send({ from: sel, to: i, promo: pr }));
        else ctx.send({ from: sel, to: i });
      };
      g.append(h('div', {
        class: 'sq ' + ((r + c) % 2 ? 'dk' : 'lt') + (shown.last?.includes(i) ? ' last' : '') + (sel === i ? ' sel' : '') + (tgts.length ? (p !== '.' ? ' tgt cap' : ' tgt') : '') + (check && i === ks ? ' check' : '') + (canPick ? ' clickable' : ''),
        style: sqStyle(i), onclick: tgts.length ? go : canPick ? () => { S.sel = i; ctx.rerender(); } : null
      }, p !== '.' ? h('img', { class: 'pc', src: PIECE(p), alt: p, draggable: 'false', 'data-k': 'pc' + ids[i], 'data-to': '' }) : null,
        (c === (flip ? 7 : 0)) ? h('i', { class: 'rk' }, 8 - r) : null, (r === (flip ? 0 : 7)) ? h('i', { class: 'fl' }, 'abcdefgh'[c]) : null));
    }
    // hint arrow
    const f = fen(st);
    if (S.hint?.move && S.hint.fen === f && !reviewing) {
      const m = fromUci(S.hint.move), xy = i => { const j = flip ? 63 - i : i; return [(j & 7) + 0.5, (j >> 3) + 0.5]; };
      const [x1, y1] = xy(m.from), [x2, y2] = xy(m.to);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('class', 'arrow');
      svg.innerHTML = `<defs><marker id="ah" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0 0L3 1.5L0 3z" fill="#34c9e8"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#34c9e8" stroke-opacity=".85" stroke-width=".2" marker-end="url(#ah)"/>`;
      g.append(svg);
    }
    const evalOn = st.help && SF.available();
    const ev = S.evals?.[f];
    const whiteShare = ev == null ? 50 : Math.max(3, Math.min(97, 50 + 50 * (2 / (1 + Math.exp(-ev / 250)) - 1)));
    el.append(h('div', { class: 'wrapb' }, evalOn ? h('div', { class: 'evalb' + (flip ? ' flip' : ''), title: ev == null ? '' : `${(ev / 100).toFixed(1)}` }, h('i', { style: { height: whiteShare + '%' } })) : null, g));
    if (evalOn && ev === undefined && !reviewing) { (S.evals ||= {})[f] = null; SF.evaluate(f, 10).then(v => { S.evals[f] = v; if (fen(st) === f) ctx.rerender(); }); }
    el.append(bar(bottom));
    // move list
    const mv = h('div', { class: 'mv' });
    st.moves.forEach((m, i) => { if (i % 2 === 0) mv.append(h('span', { class: 'mn' }, `${i / 2 + 1}.`)); mv.append(h('span', { class: 'm' + ((reviewing ? S.review - 1 : st.moves.length - 1) === i ? ' cur' : '') + (S.marks?.[i] ? ' ' + S.marks[i].cls : '') }, m + (S.marks?.[i]?.tag || ''))); });
    el.append(mv); setTimeout(() => { mv.scrollLeft = mv.scrollWidth; }, 0);
    // status
    let status;
    if (reviewing) status = `Review: move ${S.review} of ${plyCount}`;
    else if (st.done) status = st.done.w != null ? `${st.done.w === ctx.seat ? 'You win' : st.p[st.done.w].name + ' wins'} by ${st.done.why}` : `Draw by ${st.done.why}`;
    else if (st.undoReq != null) status = st.undoReq === ctx.seat ? 'Takeback asked…' : `${st.p[st.undoReq].name} asks for a takeback`;
    else status = (mine ? 'Your move' : `${st.p[seatOf(st, st.turn)].name} to move`) + (check ? ' · check' : '');
    el.append(h('div', { class: 'status' }, status));
    el.append(skinPicker(ctx, S), piecePicker(ctx, S));
    if (S.hint?.fen === f && S.hint.text) el.append(h('div', { class: 'center small hinttext' }, S.hint.text));
    // controls
    const ic = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.innerHTML = d; return s; };
    const ctl = (icon, label, fn, on = true) => h('button', { class: 'ctl', disabled: !on, onclick: on ? fn : null }, ic(icon), label);
    if (st.undoReq != null && st.undoReq !== ctx.seat && myColor >= 0) el.append(h('div', { class: 'row center' }, btn('Accept takeback', () => ctx.send({ type: 'undoAnswer', yes: true }), 'primary'), btn('Decline', () => ctx.send({ type: 'undoAnswer', yes: false }), 'danger')));
    if (!st.done && myColor >= 0) {
      el.append(h('div', { class: 'ctls' },
        ctl('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', 'Takeback', () => ctx.send({ type: 'undo' }), st.help && st.hist.length > 0),
        ctl('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>', 'Hint', () => {
          S.hint = { fen: f, move: null, text: 'Thinking…' }; ctx.rerender();
          SF.bestMove(f, { skill: 20, movetime: 700 }).then(u => { if (!u) { S.hint = { fen: f, text: 'Hints need the engine, which couldn\'t load here' }; } else { const m = fromUci(u); S.hint = { fen: f, move: u, text: `Hint: ${st.b[m.from].toUpperCase() === 'P' ? '' : st.b[m.from].toUpperCase()}${sqName(m.from)}–${sqName(m.to)}` }; } ctx.rerender(); });
        }, st.help && mine && SF.available()),
        ctl('<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>', 'Flip', () => { S.flip = !S.flip; ctx.rerender(); }),
        ctl('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', st.drawOffer != null && st.drawOffer !== ctx.seat ? 'Accept draw' : 'Draw', () => ctx.send({ type: 'draw' })),
        ctl('<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', 'Resign', () => ctx.confirm('Resign this game?', () => ctx.send({ type: 'resign' })))));
    }
    if (st.done) {
      const row = h('div', { class: 'row center' });
      if (plyCount) {
        if (!reviewing) row.append(btn('Review', () => { S.review = 0; ctx.rerender(); review(st, S, ctx); }, 'on'));
        else row.append(btn('◀', () => { S.review = Math.max(0, S.review - 1); ctx.rerender(); }, 'small'), btn('▶', () => { S.review = Math.min(plyCount, S.review + 1); ctx.rerender(); }, 'small'), btn('Exit review', () => { S.review = null; ctx.rerender(); }, 'small'));
      }
      row.append(btn('New game (swap colors)', () => { S.review = null; S.marks = null; ctx.send({ type: 'next' }); }, 'primary'));
      el.append(row);
      if (reviewing && S.reviewNote) el.append(h('div', { class: 'center small muted' }, S.reviewNote));
    }
    if (S.clocks.length) S.iv = setInterval(() => S.clocks.forEach(f => f()), 100);
  }
};

// Engine pass over the finished game: mark each move that lost a lot of evaluation
async function review(st, S, ctx) {
  if (S.marks || !SF.available()) { if (!SF.available()) S.reviewNote = 'Mistake marking needs the engine, which couldn\'t load here'; return; }
  S.marks = {}; S.reviewNote = 'Checking moves…'; ctx.rerender();
  const fens = st.hist.map(sn => fen({ b: sn.b.split(''), turn: sn.turn, castle: sn.castle, ep: sn.ep, half: sn.half, moves: Array(sn.moves) }));
  fens.push(fen(st));
  const evals = [];
  for (const f of fens) evals.push(await SF.evaluate(f, 10));
  let counts = [0, 0, 0];
  for (let i = 0; i < evals.length - 1; i++) {
    if (evals[i] == null || evals[i + 1] == null) continue;
    const mover = i % 2 === 0 ? 1 : -1; // White moved on even plies
    const drop = (evals[i] - evals[i + 1]) * mover;
    if (drop >= 300) { S.marks[i] = { tag: '??', cls: 'blunder' }; counts[2]++; }
    else if (drop >= 150) { S.marks[i] = { tag: '?', cls: 'mistake' }; counts[1]++; }
    else if (drop >= 70) { S.marks[i] = { tag: '?!', cls: 'inacc' }; counts[0]++; }
  }
  S.reviewNote = `${counts[2]} blunders · ${counts[1]} mistakes · ${counts[0]} inaccuracies`;
  ctx.rerender();
}
