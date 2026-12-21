// Bubble Shooter rules, no screen: a hex grid of bubbles (radius 1, 11 across), a launcher at the bottom, shots that
// bounce off the side walls, matches of three or more, and whatever is left hanging drops. Everything comes from a
// seed, so in a race every player gets the same board and the same stream of luck.
export const COLS = 11, R = 1, RH = Math.sqrt(3), FW = COLS * 2, DEATH = 13, SHOOT = [FW / 2, 27.2], FH = 29;
// cell values: 0 empty, 1..8 colours, 9 stone (never matches), 10 star (clears every bubble of a colour matched next to it)
// shot types: 1..8 a colour, 11 bomb (blows a hole), 12 rainbow (takes the colour of what it touches)
export const STONE = 9, STAR = 10, BOMB = 11, RAINBOW = 12;
export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Board {
  // opts: { seed, colours, rows, reserve (rows waiting to push in; Infinity = endless), every (misses before a push), stones, stars }
  constructor(o) {
    this.o = o; this.rand = rng(o.seed); this.shift = 0; this.g = [];
    this.score = 0; this.shots = 0; this.miss = 0; this.combo = 0; this.over = false; this.cleared = false; this.reserve = o.reserve ?? 6;
    this.popped = 0; this.dropped = 0; this.events = [];
    for (let r = 0; r < o.rows; r++) { this.g.push(Array(COLS).fill(0)); this.fillRow(r); }
    this.queue = [this.pick(), this.pick()];
  }
  width(r) { return (r + this.shift) % 2 ? COLS - 1 : COLS; }
  pos(r, c) { return [R + 2 * c + ((r + this.shift) % 2 ? R : 0), R + r * RH]; }
  // fill row r (already in the grid, empty) a cell at a time: some bubbles copy a neighbour so there are pairs and
  // threes to aim at, the rest avoid their neighbours' colours so a board never starts as one big blob
  fillRow(r) {
    const row = this.g[r], w = this.width(r);
    for (let c = 0; c < w; c++) {
      const x = this.rand();
      if (this.o.stars && x < this.o.stars) { row[c] = STAR; continue; }
      if (this.o.stones && x < (this.o.stars || 0) + this.o.stones) { row[c] = STONE; continue; }
      const near = this.neighbours(r, c).map(([a, b]) => this.get(a, b)).filter(v => v >= 1 && v <= 8);
      if (near.length && this.rand() < 0.42) { const v = near[Math.floor(this.rand() * near.length)]; if (this.flood2(r, c, v) < 3) { row[c] = v; continue; } }
      const free = []; for (let k = 1; k <= this.o.colours; k++) if (!near.includes(k)) free.push(k);
      row[c] = free.length ? free[Math.floor(this.rand() * free.length)] : 1 + Math.floor(this.rand() * this.o.colours);
    }
  }
  // the size of the group a colour would join at (r, c), counting the cell itself
  flood2(r, c, v) { const was = this.g[r][c]; this.g[r][c] = v; const n = this.flood(r, c, v).length; this.g[r][c] = was; return n; }
  get(r, c) { return r >= 0 && r < this.g.length && c >= 0 && c < this.width(r) ? this.g[r][c] : 0; }
  neighbours(r, c) {
    const odd = (r + this.shift) % 2, out = [[r, c - 1], [r, c + 1]];
    for (const dr of [-1, 1]) { const rr = r + dr; if (odd) out.push([rr, c], [rr, c + 1]); else out.push([rr, c - 1], [rr, c]); }
    return out.filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < this.width(rr));
  }
  coloursLeft() { const s = new Set(); for (const row of this.g) for (const v of row) if (v >= 1 && v <= 8) s.add(v); return [...s]; }
  count() { let n = 0; for (const row of this.g) for (const v of row) if (v) n++; return n; }
  pick() {
    const left = this.coloursLeft(), x = this.rand();
    if (!left.length) return 1 + Math.floor(x * this.o.colours);
    return left[Math.floor(x * left.length)];
  }
  // shots before a new row: endless gets quicker the longer it lasts
  every() { return this.o.always ? Math.max(3, this.o.every - Math.floor(this.shots / 30)) : this.o.every; }
  swap() { if (!this.over) [this.queue[0], this.queue[1]] = [this.queue[1], this.queue[0]]; }
  give(kind) { this.queue[1] = kind; }   // a power bubble lands in the "next" slot

  // where a shot at `angle` (radians, 0 = right, PI/2 = straight up) ends: the path (for drawing) and the cell it sticks in
  trace(angle) {
    let [x, y] = SHOOT, dx = Math.cos(angle), dy = -Math.sin(angle);
    const path = [[x, y]], step = 0.12;
    for (let i = 0; i < 3000; i++) {
      x += dx * step; y += dy * step;
      if (x < R) { x = 2 * R - x; dx = -dx; path.push([x, y]); }
      if (x > FW - R) { x = 2 * (FW - R) - x; dx = -dx; path.push([x, y]); }
      let hit = y <= R;
      if (!hit) {
        const r0 = Math.max(0, Math.floor((y - R) / RH) - 1), r1 = Math.min(this.g.length - 1, r0 + 3);
        outer: for (let r = r0; r <= r1; r++) for (let c = 0; c < this.width(r); c++) if (this.g[r][c]) { const [bx, by] = this.pos(r, c); if ((bx - x) ** 2 + (by - y) ** 2 < (2 * R * 0.86) ** 2) { hit = true; break outer; } }
      }
      if (hit) { path.push([x, y]); return { path, cell: this.snap(x, y) }; }
      if (y > FH + 5) break;
    }
    return { path, cell: null };
  }
  // the empty cell nearest a point, next to the ceiling or another bubble
  snap(x, y) {
    let best = null;
    const rr = Math.max(0, Math.round((y - R) / RH));
    for (let r = Math.max(0, rr - 2); r <= rr + 2; r++) for (let c = 0; c < this.width(r); c++) {
      if (this.get(r, c)) continue;
      if (r > 0 && !this.neighbours(r, c).some(([a, b]) => this.get(a, b))) continue;
      const [bx, by] = this.pos(r, c), d = (bx - x) ** 2 + (by - y) ** 2;
      if (!best || d < best.d) best = { r, c, d };
    }
    return best ? [best.r, best.c] : null;
  }
  // shoot the bubble in the launcher; returns what happened, for the screen to show
  shoot(angle) {
    if (this.over || this.cleared) return null;
    const kind = this.queue[0], { path, cell } = this.trace(angle);
    this.shots++;
    this.queue = [this.queue[1], this.pick()];
    const out = { kind, path, cell, pops: [], drops: [], push: false, bomb: false };
    if (!cell) { this.miss++; return out; }
    const [r, c] = cell;
    while (this.g.length <= r) this.g.push(Array(COLS).fill(0));
    let placed = kind;
    if (kind === RAINBOW) { const n = this.neighbours(r, c).map(([a, b]) => this.get(a, b)).find(v => v >= 1 && v <= 8); placed = n || 1 + Math.floor(this.rand() * this.o.colours); }
    if (kind === BOMB) {
      // blow a hole: every bubble within two cells
      const [bx, by] = this.pos(r, c);
      for (let a = 0; a < this.g.length; a++) for (let b = 0; b < this.width(a); b++) if (this.g[a][b]) { const [px, py] = this.pos(a, b); if ((px - bx) ** 2 + (py - by) ** 2 <= 4.3 ** 2) { out.pops.push([a, b, this.g[a][b]]); this.g[a][b] = 0; } }
      out.bomb = true;
    } else {
      this.g[r][c] = placed;
      const group = this.flood(r, c, placed);
      if (group.length >= 3) {
        // a star touching the group clears that colour everywhere
        const stars = new Set(); for (const [a, b] of group) for (const [p, q] of this.neighbours(a, b)) if (this.get(p, q) === STAR) stars.add(p + ',' + q);
        const all = stars.size ? this.allOf(placed) : group;
        for (const s of stars) { const [p, q] = s.split(',').map(Number); all.push([p, q]); }
        for (const [a, b] of all) { if (this.g[a][b]) { out.pops.push([a, b, this.g[a][b]]); this.g[a][b] = 0; } }
      }
    }
    if (out.pops.length) {
      out.drops = this.dropFloating();
      this.combo++; if (this.o.always) { if (++this.miss >= this.every()) { this.miss = 0; out.push = this.push(); } } else this.miss = 0;
      const mult = Math.min(5, this.combo);
      this.score += out.pops.length * 10 * mult + out.drops.length * 20 * mult * (out.drops.length >= 6 ? 2 : 1);
      this.popped += out.pops.length; this.dropped += out.drops.length;
      if (out.drops.length >= 6 && kind !== BOMB) { this.give(BOMB); out.reward = BOMB; }
      else if (out.pops.length >= 6 && kind !== RAINBOW) { this.give(RAINBOW); out.reward = RAINBOW; }
    } else {
      this.combo = 0; this.miss++;
      if (this.miss >= this.every()) { this.miss = 0; out.push = this.push(); }
    }
    while (this.g.length && this.g[this.g.length - 1].every(v => !v)) this.g.pop();
    if (!this.count()) { this.cleared = true; this.score += 1000 + Math.max(0, 40 - this.shots) * 50; }
    else if (this.g.length > DEATH) this.over = true;
    // keep the queue to colours still on the board
    const left = this.coloursLeft();
    this.queue = this.queue.map(q => q <= 8 && left.length && !left.includes(q) ? this.pick() : q);
    return out;
  }
  flood(r, c, v) {
    const seen = new Set([r + ',' + c]), out = [[r, c]], st = [[r, c]];
    while (st.length) { const [a, b] = st.pop(); for (const [p, q] of this.neighbours(a, b)) { const k = p + ',' + q; if (!seen.has(k) && this.get(p, q) === v) { seen.add(k); out.push([p, q]); st.push([p, q]); } } }
    return out;
  }
  allOf(v) { const out = []; this.g.forEach((row, a) => row.forEach((x, b) => { if (x === v) out.push([a, b]); })); return out; }
  dropFloating() {
    const seen = new Set(), st = [];
    for (let c = 0; c < this.width(0); c++) if (this.get(0, c)) { seen.add('0,' + c); st.push([0, c]); }
    while (st.length) { const [a, b] = st.pop(); for (const [p, q] of this.neighbours(a, b)) { const k = p + ',' + q; if (!seen.has(k) && this.get(p, q)) { seen.add(k); st.push([p, q]); } } }
    const out = [];
    for (let a = 0; a < this.g.length; a++) for (let b = 0; b < this.width(a); b++) if (this.g[a][b] && !seen.has(a + ',' + b)) { out.push([a, b, this.g[a][b]]); this.g[a][b] = 0; }
    return out;
  }
  // rows sent by an opponent (battle): they come in at once, whatever is left in reserve
  garbage(n) { for (let i = 0; i < n; i++) { this.reserve++; this.push(); } this.events.push(['garbage', n]); if (this.g.length > DEATH) this.over = true; }
  // a new row comes in from the top and everything moves down one
  push() {
    if (this.reserve <= 0) return false;
    this.reserve--; this.shift = 1 - this.shift;
    // shifting the parity keeps every existing bubble's position; the new row is laid out for row 0
    this.g.unshift(Array(COLS).fill(0));
    this.fillRow(0);
    return true;
  }
  // the board as a short string for the other players' mini views
  pic() { let s = ''; for (let r = 0; r < Math.min(this.g.length, DEATH + 1); r++) for (let c = 0; c < COLS; c++) s += (this.g[r][c] || 0).toString(16); return (this.shift ? '1' : '0') + s; }
}

// the best shot a bot can find: every angle in small steps, judged by what pops, what drops and how the board is left
export function botAim(b, noise = 0, swap = false) {
  let best = null;
  const tryKind = (useSwap) => {
    if (useSwap) b.swap();
    for (let deg = 12; deg <= 168; deg += 1.25) {
      const a = deg * Math.PI / 180, { cell } = b.trace(a);
      if (!cell) continue;
      const [r, c] = cell, kind = b.queue[0];
      let v = -r * 0.6;   // higher up is safer
      if (kind === BOMB) { let n = 0; const [bx, by] = b.pos(r, c); for (let p = 0; p < b.g.length; p++) for (let q = 0; q < b.width(p); q++) if (b.g[p][q]) { const [px, py] = b.pos(p, q); if ((px - bx) ** 2 + (py - by) ** 2 <= 4.3 ** 2) n++; } v += n * 10; }
      else {
        const col = kind === RAINBOW ? b.neighbours(r, c).map(([p, q]) => b.get(p, q)).find(x => x >= 1 && x <= 8) || 1 : kind;
        const save = b.g.map(row => row.slice());
        while (b.g.length <= r) b.g.push(Array(COLS).fill(0));
        b.g[r][c] = col; const grp = b.flood(r, c, col);
        if (grp.length >= 3) { for (const [p, q] of grp) b.g[p][q] = 0; v += grp.length * 10 + b.dropFloating().length * 25; }
        else v += (grp.length - 1) * 6 - 4 - (r >= DEATH - 1 ? 200 : 0);
        b.g = save;
      }
      if (!best || v > best.v) best = { v, a, swap: useSwap };
    }
    if (useSwap) b.swap();
  };
  tryKind(false); if (swap) tryKind(true);
  if (!best) return { a: Math.PI / 2, swap: false };
  return { a: best.a + (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * noise * Math.PI / 180, swap: best.swap };
}
