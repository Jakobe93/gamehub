import { h, btn, scoreStrip, logEl } from '../ui.js';
import { fail, say, shuffle } from '../engine.js';

// ---------- dictionary (loaded once on the host) ----------
let WORDS = null, LIST = null, MASK = null;
const maskOf = w => { let m = 0; for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - 97); return m; };
export function setWords(text) {
  LIST = text.split('\n').filter(w => w.length >= 2 && w.length <= 15);
  WORDS = new Set(LIST);
  MASK = new Uint32Array(LIST.length);
  LIST.forEach((w, i) => MASK[i] = maskOf(w));
}
export const hasWords = () => !!WORDS;

// ---------- board ----------
const N = 15, CENTER = 112;
const PREM = Array(225).fill('');
const mark = (t, list) => list.forEach(([r, c]) => PREM[r * N + c] = t);
mark('TW', [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]]);
mark('DW', [[1,1],[2,2],[3,3],[4,4],[1,13],[2,12],[3,11],[4,10],[13,1],[12,2],[11,3],[10,4],[13,13],[12,12],[11,11],[10,10],[7,7]]);
mark('TL', [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],[9,1],[9,5],[9,9],[9,13],[13,5],[13,9]]);
mark('DL', [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],[6,2],[6,6],[6,8],[6,12],[7,3],[7,11],[8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],[12,6],[12,8],[14,3],[14,11]]);
const DIST = 'A9B2C2D4E12F2G3H2I9J1K1L4M2N6O8P2Q1R6S4T6U4V2W2X1Y2Z1?2';
const VAL = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, '?': 0 };
function bag() { const b = []; for (const [, l, n] of DIST.matchAll(/([A-Z?])(\d+)/g)) for (let i = 0; i < +n; i++) b.push(l); return shuffle(b); }

// tiles: [{i, l, blank}] where l is the letter shown (blank = the letter it stands for)
// Returns {score, words:[...], err}
export function evaluate(board, tiles, first) {
  if (!tiles.length) return { err: 'Place some tiles' };
  const at = new Map(tiles.map(t => [t.i, t]));
  if (at.size !== tiles.length) return { err: 'Two tiles on one square' };
  for (const t of tiles) if (t.i < 0 || t.i >= 225 || board[t.i]) return { err: 'That square is taken' };
  const get = i => at.get(i) || board[i];
  const rows = new Set(tiles.map(t => Math.floor(t.i / N))), cols = new Set(tiles.map(t => t.i % N));
  if (rows.size > 1 && cols.size > 1) return { err: 'Tiles must be in one line' };
  const wordAt = (i, horiz) => {
    const step = horiz ? 1 : N, r = Math.floor(i / N);
    const ok = k => k >= 0 && k < 225 && (!horiz || Math.floor(k / N) === r) && get(k);
    let s = i; while (ok(s - step)) s -= step;
    const cells = []; for (let k = s; ok(k); k += step) cells.push(k);
    return cells;
  };
  let horiz = rows.size === 1 && (cols.size > 1 || wordAt(tiles[0].i, true).length > 1);
  if (tiles.length === 1 && !horiz && wordAt(tiles[0].i, false).length < 2 && wordAt(tiles[0].i, true).length < 2) return { err: first ? 'Words need at least 2 letters' : 'Must connect to the board' };
  const main = wordAt(tiles[0].i, horiz);
  if (!tiles.every(t => main.includes(t.i))) return { err: 'Leave no gaps between tiles' };
  const words = [main];
  for (const t of tiles) { const cw = wordAt(t.i, !horiz); if (cw.length > 1) words.push(cw); }
  if (first) { if (!tiles.some(t => t.i === CENTER)) return { err: 'First word must cover the ★ center' }; }
  else if (!words.some(w => w.some(i => board[i]))) return { err: 'Must connect to the board' };
  if (main.length < 2) return { err: 'Words need at least 2 letters' };
  let score = 0; const out = [];
  for (const w of words) {
    let s = 0, mult = 1;
    for (const i of w) {
      const t = get(i), v = t.blank ? 0 : VAL[t.l];
      if (at.has(i)) { const p = PREM[i]; s += v * (p === 'DL' ? 2 : p === 'TL' ? 3 : 1); if (p === 'DW') mult *= 2; if (p === 'TW') mult *= 3; }
      else s += v;
    }
    score += s * mult;
    out.push(w.map(i => get(i).l).join(''));
  }
  if (tiles.length === 7) score += 50;
  return { score, words: out };
}

function refill(st, seat) { while (st.racks[seat].length < 7 && st.bag.length) st.racks[seat].push(st.bag.pop()); }
function finish(st, outSeat) {
  const left = st.racks.map(r => r.reduce((s, l) => s + VAL[l], 0));
  st.racks.forEach((_, i) => { st.scores[i] -= left[i]; });
  if (outSeat != null) st.scores[outSeat] += left.reduce((a, b) => a + b, 0);
  const best = Math.max(...st.scores);
  st.done = { w: st.scores.map((s, i) => s === best ? i : -1).filter(i => i >= 0) };
  say(st, `Game over! ${st.done.w.map(i => st.p[i].name).join(' & ')} wins with ${best}.`);
}

// ---------- bot move search ----------
// what the tiles left on the rack are worth for next turn (Expert): blanks and S good, Q and duplicates bad, vowels balanced
function leave(rack, tiles) {
  const left = rack.slice(); for (const t of tiles) { const i = left.indexOf(t.blank ? '?' : t.l); if (i >= 0) left.splice(i, 1); }
  let v = 0; const cnt = {}; left.forEach(l => cnt[l] = (cnt[l] || 0) + 1);
  for (const [l, n] of Object.entries(cnt)) { v += { '?': 12, S: 6, E: 1.5, R: 1, A: 0.5, Q: -7, V: -3, J: -2, X: 1, Z: 1, U: -2, W: -2 }[l] || 0; if (n > 1) v -= (n - 1) * 2.5; }
  const vow = left.filter(l => 'AEIOU'.includes(l)).length; if (left.length) v -= Math.abs(vow / left.length - 0.42) * 8;
  return v;
}
// Godlike knows the bag and every rack: for the best few plays, it looks at its exact next rack and the best answer the next player has
function godMove(st, seat, moves) {
  const nx = (seat + 1) % st.p.length;
  let best = -1e9, pick = moves[0];
  for (const m of moves.slice(0, 5)) {
    const w = structuredClone(st); w.log = [];
    try { this_.act(w, seat, { type: 'play', tiles: m.tiles }); } catch { continue; }
    const reply = w.done ? 0 : (findMoves(w, nx, 1)[0]?.score || 0);
    const mine = w.done ? 0 : (findMoves({ ...w, turn: seat }, seat, 1)[0]?.score || 0);
    const v = m.score - reply * 0.9 + mine * 0.5;
    if (v > best) { best = v; pick = m; }
  }
  return pick;
}
let this_ = null;
function findMoves(st, seat, limit = 400) {
  const board = st.board, rack = st.racks[seat], first = !board.some(Boolean);
  const blanks = rack.filter(l => l === '?').length;
  const rackCount = {}; rack.forEach(l => { if (l !== '?') rackCount[l] = (rackCount[l] || 0) + 1; });
  const found = [];
  for (let line = 0; line < 30; line++) {
    const horiz = line < 15, idx = k => horiz ? line * N + k : k * N + (line - 15);
    const cells = Array.from({ length: N }, (_, k) => board[idx(k)]);
    if (first && line !== 7 && line !== 22) continue;
    // a line is only useful if it or a neighbour line has tiles
    if (!first) {
      let near = false;
      for (let k = 0; k < N && !near; k++) for (const d of [-1, 0, 1]) {
        const ln = line - (horiz ? 0 : 15) + d; if (ln < 0 || ln >= N) continue;
        if (board[horiz ? ln * N + k : k * N + ln]) { near = true; break; }
      }
      if (!near) continue;
    }
    let avail = 0; Object.keys(rackCount).forEach(l => avail |= 1 << (l.charCodeAt(0) - 65)); cells.forEach(c => { if (c) avail |= 1 << (c.l.charCodeAt(0) - 65); });
    for (let w = 0; w < LIST.length; w++) {
      const m = MASK[w] & ~avail;
      if (m && (!blanks || (m & (m - 1)) && blanks < 2)) continue;
      const word = LIST[w].toUpperCase(), L = word.length;
      for (let s = 0; s + L <= N; s++) {
        if ((s > 0 && cells[s - 1]) || (s + L < N && cells[s + L])) continue;
        const need = {}; let blanksUsed = 0, ok = true, placed = [], touches = false;
        for (let k = 0; k < L; k++) {
          const c = cells[s + k], ch = word[k];
          if (c) { if (c.l !== ch) { ok = false; break; } touches = true; continue; }
          need[ch] = (need[ch] || 0) + 1;
          if (need[ch] > (rackCount[ch] || 0)) { if (++blanksUsed > blanks) { ok = false; break; } placed.push({ i: idx(s + k), l: ch, blank: true }); need[ch]--; }
          else placed.push({ i: idx(s + k), l: ch });
        }
        if (!ok || !placed.length || placed.length > rack.length) continue;
        if (!first && !touches && !placed.some(t => [t.i - 1, t.i + 1, t.i - N, t.i + N].some(j => j >= 0 && j < 225 && board[j] && (Math.abs((j % N) - (t.i % N)) <= 1)))) continue;
        const ev = evaluate(board, placed, first);
        if (ev.err || !ev.words.every(x => WORDS.has(x.toLowerCase()))) continue;
        found.push({ tiles: placed, score: ev.score - blanksUsed * 8 });
        if (found.length > 6000) break;
      }
    }
  }
  found.sort((a, b) => b.score - a.score);
  return found.slice(0, limit);
}

const GAME = {
  meta: { levels: true, id: 'wordsmith', name: 'Wordsmith', min: 2, max: 4, blurb: 'Crossword tile game with a 270,000-word dictionary.',
    rules: 'Build words crossword-style from your 7 tiles. Tap a tile in your rack, then tap a square to place it. Tap a placed tile to take it back. The first word must cover the ★ center. Every word your tiles form has to be valid.<br><br><b>DL/TL</b> double or triple a letter, and <b>DW/TW</b> double or triple the whole word. Using all 7 tiles in one turn is a <b>+50 bingo</b>. The two blank tiles can be any letter but are worth 0.<br><br>You can also exchange tiles or pass. The game ends when the bag is empty and someone plays out, or after 6 scoreless turns in a row. Leftover tiles count against you.',
    async preload() { if (!WORDS) setWords(globalThis.__GN?.words || await (await fetch('words.txt')).text()); } },
  setup(p) {
    const st = { p, board: Array(225).fill(null), bag: bag(), racks: p.map(() => []), scores: p.map(() => 0), turn: 0, scoreless: 0, last: [], log: [], done: null };
    p.forEach((_, i) => refill(st, i));
    return st;
  },
  view(st, seat) { const v = { ...st }; v.racks = st.racks.map((r, i) => i === seat ? r : r.length); v.bag = st.bag.length; return v; },
  turn: st => st.done ? [] : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const rack = st.racks[seat];
    const next = () => { st.turn = (seat + 1) % st.p.length; if (st.scoreless >= 6) finish(st, null); };
    if (a.type === 'pass') { st.scoreless++; say(st, `${st.p[seat].name} passes`); next(); return; }
    if (a.type === 'swap') {
      const letters = a.letters || [];
      if (!letters.length) fail('Pick tiles to exchange');
      if (st.bag.length < 7) fail('Fewer than 7 tiles left in the bag');
      const r = rack.slice();
      for (const l of letters) { const k = r.indexOf(l); if (k < 0) fail('You don\'t have those tiles'); r.splice(k, 1); }
      st.racks[seat] = r; refill(st, seat); st.bag.push(...letters); shuffle(st.bag);
      st.scoreless++; say(st, `${st.p[seat].name} exchanges ${letters.length} tile${letters.length > 1 ? 's' : ''}`); next(); return;
    }
    if (a.type !== 'play') fail('Unknown move');
    const tiles = (a.tiles || []).map(t => ({ i: t.i | 0, l: String(t.l).toUpperCase().slice(0, 1), blank: !!t.blank }));
    const r = rack.slice();
    for (const t of tiles) { if (!/^[A-Z]$/.test(t.l)) fail('Bad tile'); const k = r.indexOf(t.blank ? '?' : t.l); if (k < 0) fail('Those tiles aren\'t in your rack'); r.splice(k, 1); }
    const first = !st.board.some(Boolean);
    const ev = evaluate(st.board, tiles, first);
    if (ev.err) fail(ev.err);
    const bad = ev.words.filter(w => !WORDS.has(w.toLowerCase()));
    if (bad.length) fail(`Not in the dictionary: ${bad.join(', ')}`);
    tiles.forEach(t => st.board[t.i] = { l: t.l, blank: t.blank });
    st.racks[seat] = r; refill(st, seat);
    st.scores[seat] += ev.score; st.scoreless = 0; st.last = tiles.map(t => t.i);
    say(st, `${st.p[seat].name} plays ${ev.words.join(', ')} for ${ev.score}${tiles.length === 7 ? ' (BINGO!)' : ''}`);
    if (!st.racks[seat].length && !st.bag.length) { finish(st, seat); return; }
    next();
  },
  bot(st, seat) {
    const lv = st.p[seat].level || 2;
    const moves = findMoves(st, seat, lv === 3 ? 5 : 60);
    if (moves.length) {
      let m;
      if (lv === 1) { const low = moves.filter(x => x.tiles.length <= 3); const pool = (low.length ? low : moves).slice(Math.floor((low.length || moves.length) / 2)); m = pool[Math.floor(Math.random() * pool.length)] || moves[moves.length - 1]; }
      else if (lv === 2) m = moves[Math.floor(Math.random() * Math.min(10, moves.length))];
      else if (lv === 3) m = moves[Math.random() < 0.7 ? 0 : Math.min(moves.length - 1, 1 + Math.floor(Math.random() * 3))];
      else if (lv === 4) m = moves.map(x => [x.score + leave(st.racks[seat], x.tiles), x]).sort((a, b) => b[0] - a[0])[0][1];
      else m = godMove(st, seat, moves);
      return { type: 'play', tiles: m.tiles };
    }
    if (st.bag.length >= 7) { const r = st.racks[seat]; const junk = r.filter(l => 'QZXJKVW'.includes(l) || r.filter(x => x === l).length > 1); return { type: 'swap', letters: (junk.length ? junk : r).slice(0, 4) }; }
    return { type: 'pass' };
  },
  render(el, st, ctx) {
    const me = ctx.seat, myTurn = !st.done && st.turn === me;
    const rack = Array.isArray(st.racks[me]) ? st.racks[me] : [];
    const S = ctx.store;
    if (S.rackKey !== rack.join('') + st.turn) { S.rackKey = rack.join('') + st.turn; S.placed = []; S.pick = null; S.swap = null; S.order = rack.map((_, i) => i); }
    const placed = S.placed;
    const usedIdx = new Set(placed.map(p => p.ri));
    el.append(scoreStrip(st.p, st.scores, st.done ? st.done.w : [st.turn]));
    const ev = placed.length ? evaluate(st.board, placed, !st.board.some(Boolean)) : null;
    el.append(h('div', { class: 'status' }, st.done ? `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!` : myTurn ? (ev ? (ev.err ? ev.err : `${ev.words.join(', ')}: ${ev.score} pts`) : 'Your turn') : `${st.p[st.turn].name} is thinking…`));
    const g = h('div', { class: 'ws-board' });
    for (let i = 0; i < 225; i++) {
      const t = st.board[i], p = placed.find(x => x.i === i);
      const cell = h('div', {
        class: 'ws-cell ' + (PREM[i] ? 'p' + PREM[i] : '') + (i === CENTER ? ' star' : '') + (st.last.includes(i) ? ' last' : ''),
        onclick: !myTurn ? null : p ? () => { S.placed = placed.filter(x => x !== p); ctx.rerender(); } : (!t && S.pick != null) ? () => place(i) : null
      }, t || p ? h('div', { 'data-k': p ? `rk-${p.ri}` : `wt-${i}`, class: 'tile' + (p ? ' pending' : '') + ((t || p).blank ? ' blank' : '') }, (t || p).l, h('sub', null, (t || p).blank ? '' : VAL[(t || p).l])) : (PREM[i] ? h('span', null, i === CENTER ? '★' : PREM[i]) : ''));
      g.append(cell);
    }
    const place = i => {
      const ri = S.pick, l = rack[ri];
      const put = (letter, blank) => { S.placed.push({ i, l: letter, blank, ri }); S.pick = null; ctx.rerender(); };
      if (l === '?') ctx.choose('Blank tile is…', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(x => [x, x]), x => put(x, true));
      else put(l, false);
    };
    el.append(h('div', { class: 'ws-wrap' }, g));
    el.append(h('div', { class: 'muted center small', 'data-anchor': 'bag' }, `${st.bag} tiles in the bag`));
    const rackEl = h('div', { class: 'ws-rack' });
    S.order.forEach(ri => {
      if (ri >= rack.length || usedIdx.has(ri)) return;
      const l = rack[ri], swapping = S.swap;
      rackEl.append(h('div', {
        'data-k': `rk-${ri}`, 'data-from': 'bag',
        class: 'tile big' + (S.pick === ri ? ' sel' : '') + (swapping?.includes(ri) ? ' sel' : '') + (l === '?' ? ' blank' : ''),
        onclick: myTurn ? () => { if (swapping) { const k = swapping.indexOf(ri); k >= 0 ? swapping.splice(k, 1) : swapping.push(ri); } else S.pick = S.pick === ri ? null : ri; ctx.rerender(); } : null
      }, l === '?' ? ' ' : l, h('sub', null, VAL[l] || '')));
    });
    el.append(rackEl);
    if (myTurn) {
      const row = h('div', { class: 'row center' });
      if (S.swap) {
        row.append(btn(`Exchange ${S.swap.length}`, () => ctx.send({ type: 'swap', letters: S.swap.map(i => rack[i]) }), 'primary', !S.swap.length), btn('Cancel', () => { S.swap = null; ctx.rerender(); }, 'ghost'));
      } else {
        row.append(btn(`Play${ev && !ev.err ? ` (${ev.score})` : ''}`, () => ctx.send({ type: 'play', tiles: placed.map(({ i, l, blank }) => ({ i, l, blank })) }), 'primary', !ev || !!ev.err));
        if (placed.length) row.append(btn('Recall', () => { S.placed = []; ctx.rerender(); }, 'small'));
        row.append(btn('Shuffle', () => { S.order = shuffle(S.order.slice()); ctx.rerender(); }, 'small'));
        row.append(btn('Swap', () => { S.placed = []; S.swap = []; ctx.rerender(); }, 'small', st.bag < 7));
        row.append(btn('Pass', () => ctx.confirm('Pass your turn?', () => ctx.send({ type: 'pass' })), 'ghost small'));
      }
      el.append(row);
      if (ev && !ev.err && WORDS) el.append(h('div', { class: 'wchk' }, ev.words.map(w => h('span', { class: WORDS.has(w.toLowerCase()) ? 'ok' : 'no' }, (WORDS.has(w.toLowerCase()) ? '✓ ' : '✗ ') + w))));
    }
    // look a word up in the dictionary
    const out = h('span', { class: 'muted small' }, S.chk || '');
    const inp = h('input', { class: 'inp small', placeholder: 'Check a word', maxlength: 15, value: S.chkw || '', oninput: e => { S.chkw = e.target.value; } });
    const check = () => { const w = (inp.value || '').trim().toLowerCase(); if (!w || !WORDS) return; S.chk = `${w.toUpperCase()} ${WORDS.has(w) ? 'is a word' : 'is not in the dictionary'}`; out.textContent = S.chk; out.className = 'small ' + (WORDS.has(w) ? 'good' : 'bad'); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    el.append(h('div', { class: 'row center wlook' }, inp, btn('Check', check, 'small'), out));
    el.append(logEl(st.log));
  }
};
export { findMoves };
this_ = GAME;
export default GAME;
