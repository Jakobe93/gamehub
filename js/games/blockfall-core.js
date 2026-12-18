// Blockfall rules: a 10 x 20 well (plus 2 hidden rows above), seven pieces from a shuffled bag, rotation with wall
// kicks, hold, ghost, lock delay, scoring with combos and back-to-back bonuses, garbage rows for battles, and a bot.
// Pure logic, no drawing: the screen (blockfall.js) and the room's bots both run it.
export const COLS = 10, ROWS = 22, VIS = 20;
export const PIECES = 'IOTSZJL';
// shapes as [row, col] cells for rotation 0; the others are made by rotating inside the piece's box
const SHAPE = { I: [[1, 0], [1, 1], [1, 2], [1, 3]], O: [[0, 1], [0, 2], [1, 1], [1, 2]], T: [[0, 1], [1, 0], [1, 1], [1, 2]], S: [[0, 1], [0, 2], [1, 0], [1, 1]],
  Z: [[0, 0], [0, 1], [1, 1], [1, 2]], J: [[0, 0], [1, 0], [1, 1], [1, 2]], L: [[0, 2], [1, 0], [1, 1], [1, 2]] };
const BOX = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };
export const CELLS = {};
for (const p of PIECES) { CELLS[p] = []; let c = SHAPE[p]; for (let r = 0; r < 4; r++) { CELLS[p].push(c); c = c.map(([y, x]) => [x, BOX[p] - 1 - y]); } }
// wall kicks (standard rotation system): offsets tried in order when a turn is blocked; [x, y] with y up
const KJ = { '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]] };
const KI = { '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]] };

export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// seconds per row at each level (the usual curve: level 1 is gentle, level 15 is a blur)
export const gravity = lvl => Math.pow(Math.max(0.05, 0.8 - (lvl - 1) * 0.007), lvl - 1);

export class Well {
  constructor(seed, opts = {}) {
    this.g = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    this.r = rng(seed); this.bag = []; this.queue = [];
    this.score = 0; this.lines = 0; this.level = opts.level || 1; this.startLevel = this.level; this.combo = -1; this.b2b = false;
    this.hold = null; this.held = false; this.over = false; this.events = []; this.t = 0; this.fall = 0; this.lockT = 0; this.resets = 0;
    this.pendingGarbage = []; this.sent = 0; this.pieces = 0;
    this.spawn();
  }
  next() { if (this.bag.length === 0) { this.bag = [...PIECES]; for (let i = 6; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); }
  peek(n) { while (this.queue.length < n) this.queue.push(this.next()); return this.queue.slice(0, n); }
  spawn(kind) {
    this.peek(6);
    const p = kind || this.queue.shift();
    // appear at the top of the visible well, nudged up into the hidden rows if the stack is in the way
    this.cur = { p, rot: 0, x: 3, y: ROWS - VIS, spin: false };
    this.fall = 0; this.lockT = 0; this.resets = 0;
    while (!this.fits(this.cur) && this.cur.y > -1) this.cur.y--;
    if (!this.fits(this.cur)) { this.over = true; this.events.push(['over']); }
  }
  cells(c = this.cur) { return CELLS[c.p][c.rot].map(([y, x]) => [c.y + y, c.x + x]); }
  fits(c) { for (const [y, x] of this.cells(c)) { if (x < 0 || x >= COLS || y >= ROWS) return false; if (y >= 0 && this.g[y][x]) return false; } return true; }
  ghostY() { const c = { ...this.cur }; while (this.fits({ ...c, y: c.y + 1 })) c.y++; return c.y; }
  onGround() { return !this.fits({ ...this.cur, y: this.cur.y + 1 }); }
  // ---- player actions ----
  move(dx) { if (this.over) return false; const c = { ...this.cur, x: this.cur.x + dx }; if (!this.fits(c)) return false; this.cur = c; this.cur.spin = false; this.touchLock(); this.events.push(['move']); return true; }
  rotate(dir) {
    if (this.over || this.cur.p === 'O') return false;
    const from = this.cur.rot, to = (from + dir + 4) % 4, kicks = (this.cur.p === 'I' ? KI : KJ)[`${from}>${to}`] || [[0, 0]];
    for (const [kx, ky] of kicks) {
      const c = { ...this.cur, rot: to, x: this.cur.x + kx, y: this.cur.y - ky };
      if (this.fits(c)) { this.cur = c; this.cur.spin = this.cur.p === 'T'; this.touchLock(); this.events.push(['rotate']); return true; }
    }
    return false;
  }
  touchLock() { if (this.onGround() && this.resets < 15) { this.lockT = 0; this.resets++; } }
  soft() { if (this.over) return false; const c = { ...this.cur, y: this.cur.y + 1 }; if (!this.fits(c)) return false; this.cur = c; this.cur.spin = false; this.score += 1; this.fall = 0; return true; }
  hard() { if (this.over) return; const y = this.ghostY(), d = y - this.cur.y; this.cur.y = y; this.score += d * 2; this.events.push(['drop', d]); this.lock(); }
  doHold() {
    if (this.over || this.held) return;
    const p = this.cur.p; this.held = true; this.events.push(['hold']);
    if (this.hold) { const h = this.hold; this.hold = p; this.spawn(h); } else { this.hold = p; this.spawn(); }
    this.held = true;
  }
  // ---- time ----
  step(dt, softHeld = false) {
    if (this.over) return;
    this.t += dt;
    const g = gravity(this.level) / (softHeld ? 20 : 1);
    this.fall += dt;
    while (this.fall >= g && !this.onGround()) { this.fall -= g; this.cur.y++; this.cur.spin = false; if (softHeld) this.score += 1; }
    if (this.onGround()) { this.fall = 0; this.lockT += dt; if (this.lockT >= 0.5) this.lock(); } else this.lockT = 0;
  }
  lock() {
    // T-spin: a T that just turned with three of its four box corners filled
    let tspin = false;
    if (this.cur.p === 'T' && this.cur.spin) { let n = 0; for (const [dy, dx] of [[0, 0], [0, 2], [2, 0], [2, 2]]) { const y = this.cur.y + dy, x = this.cur.x + dx; if (x < 0 || x >= COLS || y >= ROWS || (y >= 0 && this.g[y][x])) n++; } tspin = n >= 3; }
    let above = true;
    for (const [y, x] of this.cells()) { if (y >= 0) this.g[y][x] = PIECES.indexOf(this.cur.p) + 1; if (y >= ROWS - VIS) above = false; }
    this.pieces++;
    const full = []; for (let y = 0; y < ROWS; y++) if (this.g[y].every(v => v)) full.push(y);
    const n = full.length;
    if (n) { for (const y of full) { this.g.splice(y, 1); this.g.unshift(Array(COLS).fill(0)); } }
    // score: singles to quads, T-spins worth more, back-to-back for repeated quads/T-spins, combos for streaks
    let pts = tspin ? [400, 800, 1200, 1600][n] : [0, 100, 300, 500, 800][n];
    const big = n === 4 || (tspin && n > 0);
    const chain = n > 0 && big && this.b2b;
    if (n) { if (chain) pts *= 1.5; this.b2b = big; this.combo++; pts += 50 * Math.max(0, this.combo); }
    else this.combo = -1;
    const perfect = n && this.g.every(r => r.every(v => !v));
    if (perfect) pts += 2000;
    this.score += Math.round(pts * this.level);
    const lvlBefore = this.level;
    this.lines += n; this.level = Math.max(this.startLevel, 1 + Math.floor(this.lines / 10));
    // attack for battles: what this clear sends to the others
    let atk = tspin ? [0, 2, 4, 6][n] || 0 : [0, 0, 1, 2, 4][n];
    if (chain) atk += 1;
    if (this.combo > 0) atk += [0, 1, 1, 2, 2, 3, 3, 4][Math.min(7, this.combo)];
    if (perfect) atk += 6;
    // incoming garbage is cancelled by what you send, the rest rises up now
    while (atk > 0 && this.pendingGarbage.length) { const gb = this.pendingGarbage[0]; const k = Math.min(atk, gb.n); gb.n -= k; atk -= k; if (!gb.n) this.pendingGarbage.shift(); }
    if (atk > 0) this.sent += atk;
    if (n) this.events.push(['clear', n, tspin, full, perfect, atk]);
    else { this.events.push(['lock']); this.riseGarbage(); }
    if (this.level > lvlBefore) this.events.push(['level', this.level]);
    this.held = false;
    if (above && !n) { this.over = true; this.events.push(['over']); return; }
    this.spawn();
  }
  addGarbage(n, hole) { this.pendingGarbage.push({ n, hole }); this.events.push(['incoming', n]); }
  riseGarbage() {
    let total = 0;
    while (this.pendingGarbage.length && total < 8) {
      const gb = this.pendingGarbage[0], k = Math.min(gb.n, 8 - total);
      for (let i = 0; i < k; i++) { this.g.shift(); const row = Array(COLS).fill(8); row[gb.hole] = 0; this.g.push(row); }
      gb.n -= k; total += k; if (!gb.n) this.pendingGarbage.shift();
    }
    if (total) { this.events.push(['garbage', total]); if (this.g[0].some(v => v) || this.g[1].some(v => v)) { this.over = true; this.events.push(['over']); } }
  }
  incoming() { return this.pendingGarbage.reduce((a, g) => a + g.n, 0); }
  // a compact picture of the well for other players' mini boards: one character per visible cell
  pic() { let s = ''; for (let y = ROWS - VIS; y < ROWS; y++) for (let x = 0; x < COLS; x++) s += this.g[y][x] ? String(this.g[y][x]) : '.'; return s; }
}

// ---- the bot: try every place for this piece (and the held one), keep the best-looking result ----
const W = { lines: 0.76, holes: -0.36, bump: -0.18, height: -0.51, wells: -0.1 };
function evaluate(g, cleared) {
  const h = Array(COLS).fill(0); let holes = 0, wells = 0;
  for (let x = 0; x < COLS; x++) { let seen = false; for (let y = 0; y < ROWS; y++) { if (g[y][x]) { if (!seen) { h[x] = ROWS - y; seen = true; } } else if (seen) holes++; } }
  let bump = 0; for (let x = 0; x < COLS - 1; x++) bump += Math.abs(h[x] - h[x + 1]);
  for (let x = 0; x < COLS; x++) { const l = x ? h[x - 1] : 99, r = x < COLS - 1 ? h[x + 1] : 99; const d = Math.min(l, r) - h[x]; if (d > 2) wells += d; }
  const agg = h.reduce((a, b) => a + b, 0), max = Math.max(...h);
  return W.lines * cleared * (cleared === 4 ? 2 : 1) + W.holes * holes * 2.4 + W.bump * bump + W.height * agg / 3 - (max > 14 ? (max - 14) * 3 : 0) + W.wells * wells;
}
export function bestPlacement(well, noise = 0) {
  let best = null;
  const tryPiece = (p, useHold) => {
    for (let rot = 0; rot < 4; rot++) for (let x = -2; x < COLS; x++) {
      const c = { p, rot, x, y: 0 };
      if (!well.fits(c)) { c.y = -1; if (!well.fits(c)) continue; }
      while (well.fits({ ...c, y: c.y + 1 })) c.y++;
      const g = well.g.map(r => [...r]); let ok = true;
      for (const [dy, dx] of CELLS[p][rot]) { const y = c.y + dy, xx = c.x + dx; if (y < 0) { ok = false; break; } g[y][xx] = 1; }
      if (!ok) continue;
      let n = 0; for (let y = ROWS - 1; y >= 0; y--) if (g[y].every(v => v)) { g.splice(y, 1); g.unshift(Array(COLS).fill(0)); n++; y++; }
      const v = evaluate(g, n) + (noise ? (Math.random() - 0.5) * noise : 0);
      if (!best || v > best.v) best = { v, rot, x, p, hold: useHold };
    }
  };
  tryPiece(well.cur.p, false);
  if (!well.held) tryPiece(well.hold || well.peek(1)[0], true);
  return best;
}
