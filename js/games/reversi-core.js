// Reversi rules, shared by the game and its screen. Board: 64 cells, null or the seat (0 or 1) whose disc is there.
const DIRS = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];
// RAYS[i]: the squares on each line out from i, nearest first
const RAYS = Array.from({ length: 64 }, (_, i) => DIRS.map(([dr, dc]) => {
  const out = [];
  for (let r = (i >> 3) + dr, c = (i & 7) + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) out.push(r * 8 + c);
  return out;
}));

// The start: `black` is the seat with the dark discs, which go on 28 and 35
export function fresh(black = 0) { const b = Array(64).fill(null); b[28] = b[35] = black; b[27] = b[36] = 1 - black; return b; }
export function movesFor(b, who) {
  const out = [];
  for (let i = 0; i < 64; i++) if (b[i] == null) {
    const flips = [];
    for (const ray of RAYS[i]) {
      let k = 0; while (k < ray.length && b[ray[k]] === 1 - who) k++;
      if (k && k < ray.length && b[ray[k]] === who) flips.push(...ray.slice(0, k));
    }
    if (flips.length) out.push({ to: i, flips });
  }
  return out;
}
export function tally(b) { const n = [0, 0]; for (const v of b) if (v != null) n[v]++; return n; }

// ---- Bots ----
// The search works on bitboards: the board as two 32-bit halves, squares 0-31 (l) and 32-63 (h), one pair for the
// side to move (p) and one for the other side (o). moves() and flip() leave their answer in ML/MH and FL/FH.
let ML = 0, MH = 0, FL = 0, FH = 0;
const INNER = 0x7e7e7e7e;   // no a or h column, so lines can't wrap round the edge
function pop(x) { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; }
function moves(pl, ph, ol, oh) {
  const il = ol & INNER, ih = oh & INNER;
  let el = 0, eh = 0, wl = 0, wh = 0, sl = 0, sh = 0, nl = 0, nh = 0, al = 0, ah = 0, bl = 0, bh = 0, cl = 0, ch = 0, dl = 0, dh = 0, xl, xh;
  for (let k = 0; k < 6; k++) {
    xl = el | pl; xh = eh | ph; el = (xl << 1) & il; eh = (xh << 1) & ih;
    xl = wl | pl; xh = wh | ph; wl = (xl >>> 1) & il; wh = (xh >>> 1) & ih;
    xl = sl | pl; xh = sh | ph; sl = (xl << 8) & ol; sh = (xh << 8 | xl >>> 24) & oh;
    xl = nl | pl; xh = nh | ph; nl = (xl >>> 8 | xh << 24) & ol; nh = (xh >>> 8) & oh;
    xl = al | pl; xh = ah | ph; al = (xl << 9) & il; ah = (xh << 9 | xl >>> 23) & ih;
    xl = bl | pl; xh = bh | ph; bl = (xl << 7) & il; bh = (xh << 7 | xl >>> 25) & ih;
    xl = cl | pl; xh = ch | ph; cl = (xl >>> 9 | xh << 23) & il; ch = (xh >>> 9) & ih;
    xl = dl | pl; xh = dh | ph; dl = (xl >>> 7 | xh << 25) & il; dh = (xh >>> 7) & ih;
  }
  ML = (el << 1 | wl >>> 1 | sl << 8 | nl >>> 8 | nh << 24 | al << 9 | bl << 7 | cl >>> 9 | ch << 23 | dl >>> 7 | dh << 25) & ~(pl | ol);
  MH = (eh << 1 | wh >>> 1 | sh << 8 | sl >>> 24 | nh >>> 8 | ah << 9 | al >>> 23 | bh << 7 | bl >>> 25 | ch >>> 9 | dh >>> 7) & ~(ph | oh);
}
// Lines as masks, eight per square: the four that run to higher squares first, then the four that run to lower ones
const RL = new Int32Array(512), RH = new Int32Array(512);
RAYS.forEach((rays, i) => [2, 3, 4, 5, 6, 7, 0, 1].forEach((d, k) => { for (const j of rays[d]) if (j < 32) RL[i * 8 + k] |= 1 << j; else RH[i * 8 + k] |= 1 << (j & 31); }));
function flip(i, pl, ph, ol, oh) {
  let fl = 0, fh = 0, k = i * 8, x, b;
  const nl = ~ol, nh = ~oh;
  for (const e = k + 4; k < e; k++) {
    const l = RL[k], h = RH[k];
    if ((x = l & nl)) { b = x & -x; if (b & pl) fl |= l & (b - 1); }
    else if ((x = h & nh)) { b = x & -x; if (b & ph) { fl |= l; fh |= h & (b - 1); } }
  }
  for (const e = k + 4; k < e; k++) {
    const l = RL[k], h = RH[k];
    if ((x = h & nh)) { b = 1 << (31 - Math.clz32(x)); if (b & ph) fh |= h & -(b << 1); }
    else if ((x = l & nl)) { b = 1 << (31 - Math.clz32(x)); if (b & pl) { fh |= h; fl |= l & -(b << 1); } }
  }
  FL = fl; FH = fh;
}

// How good a position is for the side to move, in hundredths of a disc at the end. Each line of W is one thing it looks
// at, weighted by how full the board is: w[0] + w[1] * t + w[2] * t * t, t from 0 (start) to 1 (full).
const W = [
  [8.27, -3.32, -7.31], [-3.49, 1.64, -0.1], [-2.11, -0.59, 1.72], [1.31, -2.89, -0.16],
  [2.7, -3.73, -1.19], [6.11, -8.56, 3.75], [5.48, -1.33, -3.18],   // edges, see edgeLook
  [-0.83, 2.1, 0.32], [1.18, 1.58, -0.36], [0.58, 1.25, -3.26],   // moves, moves as a share, empty squares beside the other side’s discs
  [-12.52, 3.79, 7.8], [4.3, -0.59, -2.08], [-0.29, -1.14, 2.87],   // squares diagonal to an empty corner, corners to take now, discs
  [-3.48, -2.19, 2.32], [2.65, 0.58, 2.35],   // having the move, an odd number of squares left
  [-0.97, -0.36, 0.59], [0.14, -0.61, -0.44],   // the ring inside the edge, the middle sixteen
];
// One edge, both sides' discs as bytes: corners, squares beside an empty corner, beside a taken one, next in, middle, safe for good, open to capture
function edgeLook(p, o) {
  const f = [0, 0, 0, 0, 0, 0, 0], at = i => (p >> i & 1) - (o >> i & 1), full = (p | o) === 255;
  f[0] = (at(0) + at(7)) / 2;
  for (const [c, x, a] of [[0, 1, 2], [7, 6, 5]]) { f[at(c) ? 2 : 1] += at(x); f[3] += at(a); }
  f[4] = at(3) + at(4);
  let safe = 0;
  for (const [c, d] of [[0, 1], [7, -1]]) if (at(c)) for (let i = c; i >= 0 && i < 8 && at(i) === at(c); i += d) safe |= 1 << i;
  for (let i = 0; i < 8; i++) if (full || safe >> i & 1) f[5] += at(i);
  for (let i = 0; i < 8; i++) if (!at(i)) for (const d of [1, -1]) {
    let j = i + d; const v = at(j);
    if (j < 0 || j > 7 || !v) continue;
    while (j >= 0 && j < 8 && at(j) === v) j += d;
    if (j >= 0 && j < 8 && at(j)) f[6] -= v;
  }
  return f;
}
const T3 = new Int16Array(256), EDGE = new Float64Array(6561), w = new Float64Array(W.length);
let looks = null;
function tune(discs) {   // set the weights for a search from a board with this many discs
  const t = Math.min(discs + 2, 60) / 60;
  W.forEach((v, k) => { w[k] = 100 * (v[0] + v[1] * t + v[2] * t * t); });
  if (!looks) {
    for (let i = 0; i < 256; i++) for (let k = 0, m = 1; k < 8; k++, m *= 3) if (i >> k & 1) T3[i] += m;
    looks = []; for (let p = 0; p < 256; p++) for (let o = 0; o < 256; o++) if (!(p & o)) looks[T3[p] + 2 * T3[o]] = edgeLook(p, o);
  }
  for (let i = 0; i < 6561; i++) { let s = 0; for (let k = 0; k < 7; k++) s += w[k] * looks[i][k]; EDGE[i] = s; }
}
const column = (l, h) => Math.imul(l & 0x01010101, 0x01020408) >>> 24 | Math.imul(h & 0x01010101, 0x01020408) >>> 24 << 4;
function open(l, h, el, eh) {   // empty squares touching any of these discs
  let a = l | (l & ~0x01010101) >>> 1 | (l & ~0x80808080) << 1, b = h | (h & ~0x01010101) >>> 1 | (h & ~0x80808080) << 1;
  return pop((a | a << 8 | a >>> 8 | b << 24) & el) + pop((b | b << 8 | b >>> 8 | a >>> 24) & eh);
}
function look(pl, ph, ol, oh) {
  const el = ~(pl | ol), eh = ~(ph | oh);
  moves(pl, ph, ol, oh); const ml = ML, mh = MH;
  moves(ol, oh, pl, ph); const nl = ML, nh = MH;
  const m = pop(ml) + pop(mh), n = pop(nl) + pop(nh);
  // diagonal neighbours of corners that are still empty
  const xl = (el & 1) << 9 | (el & 0x80) << 7, xh = (eh & 0x01000000) >>> 7 | (eh >>> 31) << 22;
  const s = EDGE[T3[pl & 255] + 2 * T3[ol & 255]] + EDGE[T3[ph >>> 24] + 2 * T3[oh >>> 24]]
    + EDGE[T3[column(pl, ph)] + 2 * T3[column(ol, oh)]] + EDGE[T3[column(pl >>> 7, ph >>> 7)] + 2 * T3[column(ol >>> 7, oh >>> 7)]]
    + w[7] * (m - n) + w[8] * 10 * (m - n) / (m + n + 2)
    + w[9] * (open(ol, oh, el, eh) - open(pl, ph, el, eh))
    + w[10] * (pop(pl & xl) + pop(ph & xh) - pop(ol & xl) - pop(oh & xh))
    + w[11] * (pop(ml & 0x81) + pop(mh & 0x81000000) - pop(nl & 0x81) - pop(nh & 0x81000000))
    + w[12] * (pop(pl) + pop(ph) - pop(ol) - pop(oh))
    + w[13] + w[14] * ((pop(el) + pop(eh)) & 1)
    + w[15] * (pop(pl & 0x42423c00) + pop(ph & 0x003c4242) - pop(ol & 0x42423c00) - pop(oh & 0x003c4242))
    + w[16] * (pop(pl & 0x3c3c0000) + pop(ph & 0x00003c3c) - pop(ol & 0x3c3c0000) - pop(oh & 0x00003c3c));
  return Math.round(s);
}

const STOP = new Error('time');
const INF = 1e9, WIN = 1e6, SLOTS = 1 << 17, EXACT = 64;
// Moves being tried, 32 to a level: square, flips, order. A solve and a look ahead never go past 64 levels plus passes.
const MV = new Int32Array(4096), FLIPL = new Int32Array(4096), FLIPH = new Int32Array(4096), MO = new Int32Array(4096);
// Positions already searched: the board, the value, and depth | bound | best move packed together
let KEY = null, VAL, INFO;
let stop = 0, tick = 0;
const slot = (pl, ph, ol, oh) => { let x = Math.imul(pl, 0x9e3779b1) ^ Math.imul(ph, 0x85ebca6b) ^ Math.imul(ol, 0xc2b2ae35) ^ Math.imul(oh, 0x27d4eb2f); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); return (x ^ x >>> 13) & (SLOTS - 1); };
function find(k, pl, ph, ol, oh) { const j = k * 4; return KEY[j] === pl && KEY[j + 1] === ph && KEY[j + 2] === ol && KEY[j + 3] === oh ? INFO[k] : 0; }
function keep(k, pl, ph, ol, oh, d, v, a, b, m) { const j = k * 4; KEY[j] = pl; KEY[j + 1] = ph; KEY[j + 2] = ol; KEY[j + 3] = oh; VAL[k] = v; INFO[k] = (d + 1) << 8 | (v <= a ? 1 : v >= b ? 2 : 3) << 6 | m; }
function clock() { tick = 400; if (performance.now() > stop) throw STOP; }

// a rough worth for each square, to try good moves first
const Q = [90, 10, 60, 50, 10, 0, 30, 30, 60, 30, 40, 40, 50, 30, 40, 40], SQ = Int32Array.from({ length: 64 }, (_, i) => { const f = x => x < 4 ? x : 7 - x; return Q[f(i >> 3) * 4 + f(i & 7)]; });
// List the moves in ML/MH at this level, best looking first; `deep` also counts the replies each one leaves
function list(pl, ph, ol, oh, at, first, deep) {
  let n = at, l = ML, h = MH;
  while (l | h) {
    let i; if (l) { i = 31 - Math.clz32(l & -l); l &= l - 1; } else { i = 63 - Math.clz32(h & -h); h &= h - 1; }
    flip(i, pl, ph, ol, oh); const fl = FL, fh = FH;
    let s = i === first ? 1e6 : SQ[i];
    if (deep && i !== first) {
      moves(ol & ~fl, oh & ~fh, pl | fl | (i < 32 ? 1 << i : 0), ph | fh | (i < 32 ? 0 : 1 << i));
      s -= deep * (pop(ML) + pop(MH) + pop(ML & 0x81) + pop(MH & 0x81000000));
    }
    let k = n++; while (k > at && MO[k - 1] < s) { MV[k] = MV[k - 1]; FLIPL[k] = FLIPL[k - 1]; FLIPH[k] = FLIPH[k - 1]; MO[k] = MO[k - 1]; k--; }
    MV[k] = i; FLIPL[k] = fl; FLIPH[k] = fh; MO[k] = s;
  }
  return n;
}

// Look d moves ahead: value for the side to move, between a and b
function ahead(pl, ph, ol, oh, d, a, b, at) {
  if (--tick < 0) clock();
  if (d <= 0) return look(pl, ph, ol, oh);
  const k = slot(pl, ph, ol, oh), was = find(k, pl, ph, ol, oh), t = was >> 6 & 3;
  if (was >> 8 > d && was >> 8 <= EXACT) { const v = VAL[k]; if (t === 3 || (t === 1 && v <= a) || (t === 2 && v >= b)) return v; }
  moves(pl, ph, ol, oh);
  if (!(ML | MH)) {
    moves(ol, oh, pl, ph);
    if (ML | MH) return -ahead(ol, oh, pl, ph, d, -b, -a, at);
    const v = pop(pl) + pop(ph) - pop(ol) - pop(oh); return v > 0 ? WIN + v : v < 0 ? v - WIN : 0;
  }
  const n = list(pl, ph, ol, oh, at, was ? was & 63 : -1, d > 2 ? 8 : 0), a0 = a;
  let best = -INF, pick = 0;
  for (let j = at; j < n; j++) {
    const i = MV[j], fl = FLIPL[j], fh = FLIPH[j], ql = pl | fl | (i < 32 ? 1 << i : 0), qh = ph | fh | (i < 32 ? 0 : 1 << i), rl = ol & ~fl, rh = oh & ~fh;
    let v;
    if (j > at && d > 1) { v = -ahead(rl, rh, ql, qh, d - 1, -a - 1, -a, at + 32); if (v > a && v < b) v = -ahead(rl, rh, ql, qh, d - 1, -b, -a, at + 32); }
    else v = -ahead(rl, rh, ql, qh, d - 1, -b, -a, at + 32);
    if (v > best) { best = v; pick = i; if (v > a) a = v; if (a >= b) break; }
  }
  keep(k, pl, ph, ol, oh, d, best, a0, b, pick);
  return best;
}
// Play the game out exactly with e squares empty: value is the final difference in discs
function solve(pl, ph, ol, oh, e, a, b, at, passed) {
  if (--tick < 0) clock();
  let best = -INF, pick = 0;
  if (e < 5) {   // few left: just try each square, those in odd corners of the board first
    const el = ~(pl | ol), eh = ~(ph | oh);
    let odd = 0;
    if (e > 1) { if (pop(el & 0x0f0f0f0f) & 1) odd |= 1; if (pop(el & 0xf0f0f0f0) & 1) odd |= 2; if (pop(eh & 0x0f0f0f0f) & 1) odd |= 4; if (pop(eh & 0xf0f0f0f0) & 1) odd |= 8; }
    for (let turn = e > 1 ? 0 : 1; turn < 2; turn++) for (let l = el, h = eh; l | h;) {
      let i; if (l) { i = 31 - Math.clz32(l & -l); l &= l - 1; } else { i = 63 - Math.clz32(h & -h); h &= h - 1; }
      if (e > 1 && (odd >> ((i >> 5) * 2 + (i >> 2 & 1)) & 1) === turn) continue;
      flip(i, pl, ph, ol, oh); const fl = FL, fh = FH;
      if (!(fl | fh)) continue;
      const v = e === 1 ? pop(pl) + pop(ph) - pop(ol) - pop(oh) + 2 * (pop(fl) + pop(fh)) + 1
        : -solve(ol & ~fl, oh & ~fh, pl | fl | (i < 32 ? 1 << i : 0), ph | fh | (i < 32 ? 0 : 1 << i), e - 1, -b, -a, at, false);
      if (v > best) { best = v; if (v > a) a = v; if (a >= b) return best; }
    }
    if (best > -INF) return best;
    return passed ? pop(pl) + pop(ph) - pop(ol) - pop(oh) : -solve(ol, oh, pl, ph, e, -b, -a, at, true);
  }
  const k = slot(pl, ph, ol, oh), was = find(k, pl, ph, ol, oh), t = was >> 6 & 3;
  if (was >> 8 > EXACT) { const v = VAL[k]; if (t === 3 || (t === 1 && v <= a) || (t === 2 && v >= b)) return v; }
  moves(pl, ph, ol, oh);
  if (!(ML | MH)) return passed ? pop(pl) + pop(ph) - pop(ol) - pop(oh) : -solve(ol, oh, pl, ph, e, -b, -a, at, true);
  const n = list(pl, ph, ol, oh, at, was ? was & 63 : -1, e > 6 ? 20 : 0), a0 = a;
  for (let j = at; j < n; j++) {
    const i = MV[j], fl = FLIPL[j], fh = FLIPH[j], ql = pl | fl | (i < 32 ? 1 << i : 0), qh = ph | fh | (i < 32 ? 0 : 1 << i), rl = ol & ~fl, rh = oh & ~fh;
    let v;
    if (j > at) { v = -solve(rl, rh, ql, qh, e - 1, -a - 1, -a, at + 32, false); if (v > a && v < b) v = -solve(rl, rh, ql, qh, e - 1, -b, -a, at + 32, false); }
    else v = -solve(rl, rh, ql, qh, e - 1, -b, -a, at + 32, false);
    if (v > best) { best = v; pick = i; if (v > a) a = v; if (a >= b) break; }
  }
  keep(k, pl, ph, ol, oh, EXACT, best, a0, b, pick);
  return best;
}

// Bot levels, 1 to 5 (per bot, from the lobby): how many moves ahead, how often it slips (in discs), from how many empty
// squares it works out the rest of the game exactly, and its time limit.
const LV = { 2: { depth: 1, slip: 4.5, end: 0, ms: 200 }, 3: { depth: 3, slip: 2, end: 8, ms: 250 }, 4: { depth: 6, slip: 0.5, end: 12, ms: 300 }, 5: { depth: 60, slip: 0, end: 20, ms: 900 } };
export function think(b, who, level) {
  const t0 = performance.now(), ms = movesFor(b, who);
  if (ms.length < 2) return ms[0]?.to;
  // Beginner: likes to flip a lot, and only sometimes notices a corner
  if (level < 2) return ms.map(m => ({ to: m.to, v: m.flips.length + Math.random() * 3 + (SQ[m.to] === 90 ? Math.random() * 4 : 0) })).reduce((x, y) => y.v > x.v ? y : x).to;
  const L = LV[level] || LV[5], bits = (v, h) => b.reduce((n, x, i) => x === v && i >> 5 === h ? n | 1 << i : n, 0);
  const pl = bits(who, 0), ph = bits(who, 1), ol = bits(1 - who, 0), oh = bits(1 - who, 1), empty = b.filter(x => x == null).length;
  if (!KEY) { KEY = new Int32Array(SLOTS * 4); VAL = new Int32Array(SLOTS); INFO = new Int32Array(SLOTS); }
  INFO.fill(0); tick = 0; stop = t0 + L.ms;
  tune(64 - empty);
  const slip = empty > 54 ? Math.max(L.slip, 1) : L.slip;   // the strongest still varies its openings
  let roots = ms.map(m => {
    let fl = 0, fh = 0; for (const i of m.flips) if (i < 32) fl |= 1 << i; else fh |= 1 << i;
    return { to: m.to, luck: Math.random(), v: 0, s: SQ[m.to], q: [ol & ~fl, oh & ~fh, pl | fl | (m.to < 32 ? 1 << m.to : 0), ph | fh | (m.to < 32 ? 0 : 1 << m.to)] };
  }).sort((x, y) => y.s - x.s);
  let pick = roots[0];
  // Score every move with `f`; `gap`: moves this far behind the best can't be picked, so they needn't be scored exactly
  const round = (f, gap, lo = -INF, hi = INF) => {
    let best = -INF, top = null;
    for (const m of roots) {
      const a = Math.max(lo, best - gap); let v;
      if (gap || best === -INF) v = -f(m.q, -hi, -a);
      else { v = -f(m.q, -a - 1, -a); if (v > a && v < hi) v = -f(m.q, -hi, -a); }
      m.v = v; if (v > best) best = v;
      m.s = v + m.luck * gap;
      if (!top || m.s > top.s) { top = m; if (!gap && v > lo) pick = m; }   // with no slips a better move counts even if time runs out
      if (v >= hi) break;
    }
    pick = top; roots = [top, ...roots.filter(m => m !== top).sort((x, y) => y.s - x.s)];
    return best;
  };
  const exact = empty <= L.end, timed = f => { try { f(); } catch (e) { if (e !== STOP) throw e; } };
  if (exact) stop = t0 + L.ms * 0.4;   // on a slow phone the solve may not finish, so a fair look ahead comes first
  timed(() => { for (let d = 1; d <= Math.min(L.depth, empty, exact ? 8 : 60); d++) round((q, a, b) => ahead(q[0], q[1], q[2], q[3], d - 1, a, b, 0), Math.round(slip * 100)); });
  if (exact) {
    stop = t0 + L.ms;
    timed(() => {
      const f = (q, a, b) => solve(q[0], q[1], q[2], q[3], empty - 1, a, b, 0, false), v = round(f, 0, -1, 1);   // first only win, draw or lose
      if (v) round(f, 0, v > 0 ? 0 : -INF, v > 0 ? INF : 0);   // then by as much as possible
    });
  }
  return pick.to;
}
