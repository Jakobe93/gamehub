// Dust Up rules, no screen: a maze chase in a house at night. Robot vacuums eat crumbs, dust bunnies hunt them, a
// battery turns the chase around for a few seconds. Every floor plan comes from a seed: mirrored left to right, no
// dead ends, a side tunnel, a dust pen in the middle. Positions are in tiles (x right, y down).
export const W = 21, H = 23, PEN = { x: 10, y: 11, door: [10, 10], exit: [10, 9] };
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const rng = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

export class Maze {
  constructor(seed) {
    this.seed = seed;
    for (let k = 0; ; k++) { this.build(rng(seed * 31 + k * 977 + 5)); if (this.ok()) break; }
    this.crumbs = []; this.crumbAt = new Int16Array(W * H).fill(-1);
    const corner = (x, y) => this.nearest(x, y), b = [[1, 3], [1, 19]].flatMap(([x, y]) => { const t = corner(x, y), tx = t % W, ty = (t / W) | 0; return [t, ty * W + (W - 1 - tx)]; });
    this.batteries = [...new Set(b)];
    for (let y = 0; y < H; y++) for (let x = 1; x < W - 1; x++) { const t = y * W + x; if (this.g[t] === 1 && !this.batteries.includes(t)) { this.crumbAt[t] = this.crumbs.length; this.crumbs.push(t); } }
    this.spawns = [[10, 17], [4, 21], [16, 21], [1, 15], [19, 15], [10, 21]].map(([x, y]) => this.nearest(x, y));
    this.snackAt = 13 * W + 10; this.memo = new Map();
  }
  // g: 0 wall, 1 floor, 2 the pen (dust bunnies only)
  build(r) {
    const pick = a => a[Math.floor(r() * a.length)];
    const left = [1, ...pick([[4], [3, 5], [4], [3, 5], [5]]), 7], mid = pick([[10], [9, 11], [10]]);
    const xs = [...left, ...mid, ...left.map(x => W - 1 - x).reverse()];
    const ys = [1, ...pick([[4, 6], [3, 6], [5, 7], [4, 7], [3, 5, 7]]), 9, 11, 13, ...pick([[16, 18], [15, 18], [17, 19], [16, 19], [15, 17, 19]]), 21];
    const N = xs.length, M = ys.length, id = (i, j) => j * N + i, edges = [], inPen = (x, y) => x > 7 && x < 13 && y > 9 && y < 13;
    const crosses = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (inPen(x, y)) return true; return false; };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      if (inPen(xs[i], ys[j])) continue;
      if (i + 1 < N && !crosses(xs[i], ys[j], xs[i + 1], ys[j])) edges.push({ a: id(i, j), b: id(i + 1, j), i, j, h: 1 });
      if (j + 1 < M && !crosses(xs[i], ys[j], xs[i], ys[j + 1])) edges.push({ a: id(i, j), b: id(i, j + 1), i, j, h: 0 });
    }
    const key = e => `${e.h}:${e.i}:${e.j}`, by = new Map(edges.map(e => [key(e), e]));
    const twin = e => by.get(e.h ? `1:${N - 2 - e.i}:${e.j}` : `0:${N - 1 - e.i}:${e.j}`);
    const deg = new Map(), add = (n, d) => deg.set(n, (deg.get(n) || 0) + d); for (const e of edges) { add(e.a, 1); add(e.b, 1); }
    const row = ys.indexOf(11); add(id(0, row), 1); add(id(N - 1, row), 1);
    const fixed = e => { const x0 = xs[e.i], y0 = ys[e.j], x1 = e.h ? xs[e.i + 1] : x0, y1 = e.h ? y0 : ys[e.j + 1]; return x0 >= 7 && x1 <= 13 && y0 >= 9 && y1 <= 13; };
    const live = new Set(edges), joined = () => { const adj = new Map(); for (const e of live) { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); }
      const first = adj.keys().next().value, seen = new Set([first]), st = [first]; while (st.length) for (const n of adj.get(st.pop())) if (!seen.has(n)) { seen.add(n); st.push(n); } return seen.size === adj.size; };
    const order = edges.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const goal = edges.length * (0.74 + r() * 0.08);
    for (const e of order) {
      if (live.size <= goal) break; if (!live.has(e) || fixed(e)) continue;
      const pair = [...new Set([e, twin(e)])]; for (const p of pair) { live.delete(p); add(p.a, -1); add(p.b, -1); }
      if (pair.some(p => deg.get(p.a) < 2 || deg.get(p.b) < 2) || !joined()) for (const p of pair) { live.add(p); add(p.a, 1); add(p.b, 1); }
    }
    this.g = new Uint8Array(W * H);
    for (const e of live) { const x0 = xs[e.i], y0 = ys[e.j], x1 = e.h ? xs[e.i + 1] : x0, y1 = e.h ? y0 : ys[e.j + 1]; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) this.g[y * W + x] = 1; }
    this.g[11 * W] = this.g[11 * W + W - 1] = 1;
    for (let x = 9; x <= 11; x++) this.g[11 * W + x] = 2; this.g[10 * W + 10] = 2;
  }
  ok() { let n = 0; for (const v of this.g) if (v === 1) n++; if (n < 170) return false;
    // no dead ends and no open 2x2 rooms
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (this.g[y * W + x] !== 1) continue; let k = 0; for (const [dx, dy] of DIRS) if (this.open(x + dx, y + dy)) k++; if (k < 2) return false;
      if (x + 1 < W && y + 1 < H && this.g[y * W + x + 1] === 1 && this.g[(y + 1) * W + x] === 1 && this.g[(y + 1) * W + x + 1] === 1) return false; }
    return true; }
  open(x, y, pen = false) { if (y < 0 || y >= H) return false; x = (x + W) % W; const v = this.g[y * W + x]; return v === 1 || (pen && v === 2); }
  nearest(x, y) { let b = -1, bd = 1e9; for (let t = 0; t < W * H; t++) if (this.g[t] === 1) { const d = Math.abs(t % W - x) + Math.abs(((t / W) | 0) - y); if (d < bd) { bd = d; b = t; } } return b; }
  // steps from a tile to everywhere (floor only), remembered
  from(t) { let d = this.memo.get(t); if (d) return d; d = new Uint8Array(W * H).fill(255); d[t] = 0; const q = [t]; for (let i = 0; i < q.length; i++) { const x = q[i] % W, y = (q[i] / W) | 0; for (const [dx, dy] of DIRS) if (this.open(x + dx, y + dy)) { const n = (y + dy) * W + (x + dx + W) % W; if (d[n] === 255) { d[n] = d[q[i]] + 1; q.push(n); } } } this.memo.set(t, d); return d; }
}

// something that runs along the corridors: it turns only at tile centres (reversing any time) and remembers a turn
// asked for early, so corners are easy to hit
const LATE = 0.42;   // how far past a corner (in tiles) a turn still counts
export class Mover {
  constructor(t, dir = -1) { this.place(t, dir); }
  place(t, dir = -1) { this.x = t % W; this.y = (t / W) | 0; this.dir = dir; this.want = -1; this.trail = []; this.jx = this.jy = 0; }
  // asked for a turn just after passing the corner: take it anyway. jx, jy: how far that moved it, for the screen to smooth
  late(maze, inside) {
    if (this.want < 0 || this.dir < 0 || (this.want + this.dir) % 2 === 0) return;
    const [dx, dy] = DIRS[this.dir], p = dx ? this.x : this.y, c = dx + dy > 0 ? Math.floor(p + 1e-6) : Math.ceil(p - 1e-6), over = Math.abs(p - c); if (over < 1e-6 || over > LATE) return;
    const x = dx ? c : this.x, y = dx ? this.y : c, [wx, wy] = DIRS[this.want]; if (x < 0 || x >= W || !maze.open(x + wx, y + wy, inside)) return;
    this.jx += this.x - (x + wx * over); this.jy += this.y - (y + wy * over); this.x = x + wx * over; this.y = y + wy * over; this.dir = this.want; this.want = -1;
  }
  tile() { return Math.max(0, Math.min(H - 1, Math.round(this.y))) * W + (Math.round(this.x) + W) % W; }
  // pen: whether it may be inside the pen (it can leave but not go back in). at: called at every tile centre
  step(maze, dist, { pen = false, at = null } = {}) {
    this.late(maze, pen && maze.g[this.tile()] === 2);
    for (let guard = 0; dist > 1e-9 && guard < 40; guard++) {
      if (this.want >= 0 && this.dir >= 0 && this.want === (this.dir + 2) % 4) { this.dir = this.want; this.want = -1; }
      const cx = Math.round(this.x), cy = Math.round(this.y);
      if (Math.abs(this.x - cx) + Math.abs(this.y - cy) < 1e-6) {
        this.x = cx; this.y = cy; if (cx < 0) this.x = W - 1; else if (cx >= W) this.x = 0;
        const t = this.tile(); if (this.trail[this.trail.length - 1] !== t) { this.trail.push(t); if (this.trail.length > 8) this.trail.shift(); }
        at?.(t);
        const inside = pen && maze.g[t] === 2, can = d => d >= 0 && maze.open(this.x + DIRS[d][0], this.y + DIRS[d][1], inside);
        if (can(this.want)) { this.dir = this.want; this.want = -1; }
        if (!can(this.dir)) { this.stopped = true; return; }
      }
      this.stopped = false;
      const [dx, dy] = DIRS[this.dir], v = dx || dy, p = dx ? this.x : this.y, next = v > 0 ? Math.floor(p + 1e-6) + 1 : Math.ceil(p - 1e-6) - 1, m = Math.min(dist, Math.abs(next - p));
      if (dx) this.x += dx * m; else this.y += dy * m;
      if (m >= Math.abs(next - p) - 1e-9) { if (dx) this.x = next; else this.y = next; }
      dist -= m;
    }
  }
}

export const RULES = { ready: 2.6, clear: 2.8, versus: 120, hunt: 60, lives: 3, down: 1.7, safe: 2.2 };
export const vacSpeed = (turbo, lvl) => (turbo ? 6.7 : 5.8) + Math.min(0.6, lvl * 0.05);
export const bunSpeed = (state, lvl, tunnel) => state === 'scared' ? 3.2 : (4.7 + Math.min(1.4, (lvl - 1) * 0.18)) * (tunnel ? 0.6 : 1);
export const turboTime = lvl => Math.max(3, 7.4 - lvl * 0.4);
export const BUNNIES = ['Fluff', 'Lint', 'Mopsy', 'Tumble', 'Scruff', 'Puff'];
const CATCH = [100, 300, 700, 1500, 2500, 4000];

export class World {
  constructor(players, { mode = 'team', seed = 1, dur } = {}) {
    this.p = players; this.mode = mode; this.seed = seed; this.lvl = 1; this.r = rng(seed ^ 0x51ED); this.done = null; this.eid = 1; this.events = [];
    this.v = players.map(pl => ({ score: 0, lives: RULES.lives, turbo: 0, down: 0, safe: 0, combo: 0, alive: true, ep: 1, bot: !!pl.bot, level: pl.level || 2, m: new Mover(0), at: 0, bunny: -1, caught: 0, extra: false }));
    this.round = 0; this.limit = dur || (mode === 'versus' ? RULES.versus : RULES.hunt); this.t = 0; this.begin(true);
  }
  emit(...e) { this.events.push([this.eid++, ...e]); if (this.events.length > 16) this.events.shift(); }
  // who drives vacuums now: everyone, or in a hunt just one player
  isVac(i) { return this.mode !== 'hunt' || i === this.round; }
  begin(first) {
    const mz = this.maze = new Maze(this.seed + (this.lvl - 1) * 101 + this.round * 13); this.left = new Uint8Array(mz.crumbs.length).fill(1); this.count = mz.crumbs.length; this.batt = mz.batteries.map(() => 1);
    this.ph = 'ready'; this.pt = RULES.ready; if (first || this.mode === 'hunt') this.clock = this.limit; this.wave = 0; this.snack = 0; this.snacks = 0;
    let n = this.mode === 'hunt' ? Math.max(3, this.p.length - 1) : Math.min(6, 4 + Math.floor((this.p.length - 1) / 2));
    this.b = Array.from({ length: n }, (_, k) => ({ k, m: new Mover(11 * W + 9 + (k % 3)), state: 'pen', wait: this.mode === 'hunt' ? 3 + k * 1.4 : 0.6 + k * 2.6, seat: -1, dash: 0, tired: 0 }));
    let sp = 0;
    this.v.forEach((v, i) => { v.ep++; v.turbo = 0; v.combo = 0; v.down = 0; v.safe = 0; v.bunny = -1; if (this.isVac(i)) { v.m.place(mz.spawns[sp++ % 6]); if (this.mode !== 'hunt') v.alive = v.lives > 0; else v.alive = true; } });
    if (this.mode === 'hunt') { let k = 0; this.v.forEach((v, i) => { if (i === this.round) return; v.bunny = k; this.b[k].seat = i; v.alive = true; v.m = this.b[k].m; k++; }); const me = this.v[this.round]; if (this.b.some(b => b.m === me.m)) me.m = new Mover(0); me.m.place(mz.spawns[5]); }
  }
  // a player's own screen moves their character; the room checks it could have got there
  report(i, x, y, dir, trail, ep) {
    const v = this.v[i]; if (!v || ep !== v.ep || this.ph !== 'play' || v.down > 0 || !v.alive) return;
    if (![x, y].every(Number.isFinite)) return; const bun = v.bunny >= 0, b = bun ? this.b[v.bunny] : null; if (b && (b.state === 'gone' || b.wait > 0)) return;
    x = Math.max(-1, Math.min(W, x)); y = Math.max(0, Math.min(H - 1, y)); const nt = Math.round(y) * W + (Math.round(x) + W) % W; if (!this.maze.open(nt % W, (nt / W) | 0, bun)) return;
    const sp = bun ? bunSpeed(b.state, this.lvl, false) * 1.05 : vacSpeed(v.turbo > 0, this.lvl), ot = v.m.tile(), far = this.maze.g[ot] === 1 && this.maze.g[nt] === 1 ? this.maze.from(ot)[nt] : 1;
    if (far > sp * Math.min(1.5, this.t - v.at) * 1.35 + 2.5) return;
    v.at = this.t; v.m.x = x; v.m.y = y; v.m.dir = DIRS[dir] ? dir : v.m.dir;
    if (!bun && Array.isArray(trail)) for (const t of trail.slice(-8)) if (Number.isInteger(t) && this.maze.g[t] === 1 && this.maze.from(nt)[t] <= 6) this.eat(i, t);
  }
  eat(i, t) {
    const v = this.v[i], mz = this.maze, c = mz.crumbAt[t];
    if (c >= 0 && this.left[c]) { this.left[c] = 0; this.count--; v.score += 10; const ate = mz.crumbs.length - this.count; if ((ate === Math.floor(mz.crumbs.length * 0.3) || ate === Math.floor(mz.crumbs.length * 0.68)) && !this.snack) { this.snack = 10; this.emit('snack'); } }
    const k = mz.batteries.indexOf(t);
    if (k >= 0 && this.batt[k]) { this.batt[k] = 0; v.score += 50; v.turbo = turboTime(this.lvl); v.combo = 0; this.emit('turbo', i); for (const b of this.b) if (b.state === 'hunt') { b.state = 'scared'; if (b.seat < 0 || this.v[b.seat].bot) b.m.want = (b.m.dir + 2) % 4; } }
    if (t === mz.snackAt && this.snack > 0) { this.snack = 0; const n = 200 + 100 * this.lvl; v.score += n; this.snacks++; this.emit('yum', i, n); }
    if (!v.extra && v.score >= 10000 && this.mode === 'team') { v.extra = true; v.lives++; this.emit('life', i); }
  }
  hit(i, by) {
    const v = this.v[i]; v.down = RULES.down; v.turbo = 0; v.combo = 0; this.emit('down', i, by);
    if (this.mode === 'team') { v.lives--; } else if (this.mode === 'versus') v.score = Math.max(0, v.score - Math.min(500, Math.round(v.score * 0.02) * 10));
    v.caught++;
  }
  step(dt) {
    if (this.done) return; this.t += dt; const mz = this.maze;
    if (this.ph === 'ready') { this.pt -= dt; if (this.pt <= 0) { this.ph = 'play'; this.emit('go'); } return; }
    if (this.ph === 'clear') { this.pt -= dt; if (this.pt <= 0) this.next(); return; }
    if (this.mode !== 'team') this.clock = Math.max(0, this.clock - dt);
    this.wave += dt; if (this.snack > 0) this.snack = Math.max(0, this.snack - dt);
    const roam = this.wave % 27 < 5;
    // vacuums
    this.v.forEach((v, i) => {
      if (v.bunny >= 0 || !v.alive) return;
      if (v.down > 0) { v.down -= dt; if (v.down <= 0) { v.down = 0; if (this.mode === 'team' && v.lives <= 0) { v.alive = false; this.emit('out', i); return; } if (this.mode === 'hunt') return; v.ep++; v.m.place(this.safest()); v.safe = RULES.safe; v.at = this.t; } return; }
      v.safe = Math.max(0, v.safe - dt); if (v.turbo > 0) { v.turbo -= dt; if (v.turbo <= 0) { v.turbo = 0; v.combo = 0; } }
      if (v.bot) v.m.step(mz, vacSpeed(v.turbo > 0, this.lvl) * dt, { at: t => { this.eat(i, t); v.m.want = botVac(this, i, t); } });
      else this.eat(i, v.m.tile());
    });
    const turbo = this.v.some(v => v.bunny < 0 && v.alive && v.turbo > 0);
    // dust bunnies
    for (const b of this.b) {
      if (b.state === 'gone') { b.wait -= dt; if (b.wait <= 0) { b.state = 'pen'; b.wait = 0.5; b.m.place(11 * W + 10); if (b.seat >= 0) { this.v[b.seat].ep++; this.v[b.seat].at = this.t; } } continue; }
      if (b.state === 'pen') { b.wait -= dt; if (b.wait > 0) continue; b.wait = 0; b.state = 'hunt'; if (b.seat >= 0) this.v[b.seat].at = this.t; }
      if (b.state === 'scared' && !turbo) b.state = 'hunt';
      if (b.seat >= 0 && !this.v[b.seat].bot) continue;   // a person's bunny moves with their reports
      b.dash = Math.max(0, b.dash - dt); b.tired = Math.max(0, b.tired - dt);
      const ty = Math.round(b.m.y), tunnel = ty === 11 && (b.m.x < 3 || b.m.x > W - 4), sp = bunSpeed(b.state, this.lvl, tunnel) * (b.dash > 0 ? 1.22 : b.tired > 0 ? 0.8 : 1);
      b.m.step(mz, sp * dt, { pen: true, at: t => { b.m.want = -1; const d = bunnyPick(this, b, t, roam && this.mode !== 'hunt'); if (d >= 0) b.m.dir = d; } });
    }
    // who ran into whom
    const near = (a, c, r) => { let dx = Math.abs(a.x - c.x); dx = Math.min(dx, W - dx); return dx * dx + (a.y - c.y) ** 2 < r * r; };
    this.v.forEach((v, i) => {
      if (v.bunny >= 0 || !v.alive || v.down > 0) return;
      for (const b of this.b) { if (b.state !== 'hunt' && b.state !== 'scared') continue; if (!near(v.m, b.m, b.state === 'scared' ? 0.8 : 0.6)) continue;   // easy to suck one up, forgiving when one brushes past
        if (v.turbo > 0 && b.state === 'scared') { const n = CATCH[Math.min(v.combo++, 5)]; v.score += n; b.state = 'gone'; b.wait = 3.6; this.emit('suck', i, b.k, n, Math.round(b.m.x * 10) / 10, Math.round(b.m.y * 10) / 10); if (b.seat >= 0) this.v[b.seat].ep++; }
        else if (v.safe <= 0 && b.state === 'hunt') { this.hit(i, b.k); if (b.seat >= 0) { this.v[b.seat].score += 400; } break; } }
      // turbo vacuums knock out the others in versus
      if (this.mode === 'versus' && v.turbo > 0 && v.down <= 0) this.v.forEach((o, j) => { if (j !== i && o.alive && o.down <= 0 && o.safe <= 0 && o.turbo <= 0 && near(v.m, o.m, 0.8)) { v.score += 500; this.hit(j, 100 + i); this.emit('bump', i, j); } });
    });
    if (this.count <= 0 && this.batt.every(b => !b)) { this.ph = 'clear'; this.pt = RULES.clear; this.emit('clear'); this.v.forEach((v, i) => { if (this.isVac(i) && v.alive) v.score += this.mode === 'hunt' ? 1000 : 500; }); return; }
    if (this.mode === 'hunt') { const v = this.v[this.round]; if (this.clock <= 0 || (v.down > 0 && v.down < 0.2)) { if (this.clock <= 0) v.score += 500; this.ph = 'clear'; this.pt = 2.4; this.emit('round', this.clock <= 0 ? 1 : 0); } }
    else if (this.mode === 'versus') { if (this.clock <= 0) this.finish(); }
    else if (!this.v.some(v => v.alive)) this.finish();
  }
  next() { if (this.mode === 'hunt') { this.round++; if (this.round >= this.p.length) { this.round--; return this.finish(); } } else this.lvl++; this.begin(false); }
  finish() { const table = this.v.map((v, i) => ({ seat: i, name: this.p[i].name, score: v.score })).sort((a, b) => b.score - a.score); this.done = { w: table.filter(r => r.score === table[0].score).map(r => r.seat), table, lvl: this.lvl, mode: this.mode }; }
  safest() { let best = this.maze.spawns[0], bd = -1; for (const t of this.maze.spawns) { let d = 99; for (const b of this.b) if (b.state === 'hunt') { const bt = b.m.tile(); if (this.maze.g[bt] === 1) d = Math.min(d, this.maze.from(t)[bt]); } if (d > bd) { bd = d; best = t; } } return best; }
}

const moves = (mz, t, pen) => { const x = t % W, y = (t / W) | 0, out = []; for (let d = 0; d < 4; d++) if (mz.open(x + DIRS[d][0], y + DIRS[d][1], pen)) out.push([d, (y + DIRS[d][1]) * W + (x + DIRS[d][0] + W) % W]); return out; };
// a dust bunny at a tile centre: where next? Each has its own way of hunting.
function bunnyPick(w, b, t, roam) {
  const mz = w.maze;
  if (mz.g[t] === 2) { const x = t % W, y = (t / W) | 0; return y === 11 ? (x < 10 ? 0 : x > 10 ? 2 : 3) : 3; }
  const back = b.m.dir < 0 ? -1 : (b.m.dir + 2) % 4; let opts = moves(mz, t).filter(([d]) => d !== back); if (!opts.length) opts = moves(mz, t);
  if (opts.length === 1) return opts[0][0];
  const prey = w.v.map((v, i) => [v, i]).filter(([v]) => v.bunny < 0 && v.alive && v.down <= 0), rnd = () => opts[Math.floor(w.r() * opts.length)][0];
  if (!prey.length) return rnd();
  let near = null, nd = 999; for (const [v] of prey) { const d = mz.from(t)[v.m.tile()]; if (d < nd) { nd = d; near = v; } }
  const pt = near.m.tile();
  if (b.state === 'scared') { let bd = -1, bestD = opts[0][0]; for (const [d, n] of opts) { const q = mz.from(n)[pt] + w.r() * 2.5; if (q > bd) { bd = q; bestD = d; } } return bestD; }
  const toward = goal => { let bd = 1e9, r = opts[0][0]; const f = mz.from(goal); for (const [d, n] of opts) if (f[n] < bd) { bd = f[n]; r = d; } return r; };
  const seat = b.seat >= 0 ? w.v[b.seat] : null; if (seat && w.r() < [0, 0.4, 0.25, 0.12, 0.05, 0][seat.level]) return rnd();   // a bot player's bunny
  if (roam) return toward(mz.spawns[(b.k * 2 + 1 + Math.floor(w.wave / 27)) % 6]);
  const ahead = n => { let x = Math.round(near.m.x), y = Math.round(near.m.y); if (near.m.dir >= 0) for (let i = 0; i < n; i++) { const [dx, dy] = DIRS[near.m.dir]; if (!mz.open(x + dx, y + dy)) break; x = (x + dx + W) % W; y += dy; } return y * W + x; };
  switch (b.k % 4) {
    case 0: return toward(pt);                                                    // Fluff: straight at you
    case 1: return toward(nd < 4 ? pt : ahead(6));                                // Lint: cuts you off
    case 2: { if (nd < 7) return toward(pt); let g = -1, gd = 999; mz.batteries.forEach((q, i) => { if (w.batt[i] && mz.from(q)[pt] < gd) { gd = mz.from(q)[pt]; g = q; } }); return g < 0 ? toward(pt) : t === g ? rnd() : toward(g); }   // Mopsy: guards the batteries
    default: if (nd < 7 && !b.dash && !b.tired) { b.dash = 1.6; b.tired = 4.2; } return nd < 8 ? toward(pt) : w.r() < 0.55 ? rnd() : toward(pt);   // Tumble: wanders, then sprints
  }
}
// a bot's vacuum at a tile centre: the nearest worthwhile thing it can reach before any bunny reaches it
function botVac(w, i, t) {
  const v = w.v[i], mz = w.maze, lv = v.level, opts = moves(mz, t); if (!opts.length) return -1;
  if (w.r() < [0, 0.16, 0.07, 0.025, 0.008, 0][lv]) return opts[Math.floor(w.r() * opts.length)][0];
  const margin = [0, 0, 1, 1.6, 2.2, 2.6][lv], hunters = w.b.filter(b => b.state === 'hunt' && mz.g[b.m.tile()] === 1).map(b => mz.from(b.m.tile())); if (w.b.some(b => b.state === 'pen' && b.wait < 1.2)) hunters.push(mz.from(PEN.exit[1] * W + PEN.exit[0]));
  if (w.mode === 'versus') w.v.forEach((o, j) => { if (j !== i && o.alive && o.turbo > 0 && v.turbo <= 0) hunters.push(mz.from(o.m.tile())); });
  const danger = n => { let d = 99; for (const h of hunters) if (h[n] < d) d = h[n]; return d; }, safe = v.safe > 1;
  const prey = v.turbo > 0.6 ? w.b.filter(b => b.state === 'scared').map(b => b.m.tile()) : [];
  const first = new Int8Array(W * H).fill(-1), dist = new Int16Array(W * H).fill(-1), q = []; dist[t] = 0;
  for (const [d, n] of opts) if (safe || danger(n) > 1 + margin) { first[n] = d; dist[n] = 1; q.push(n); }
  let best = -1, bs = -1e9;
  for (let k = 0; k < q.length; k++) {
    const n = q[k], dn = dist[n]; let val = 0;
    if (mz.crumbAt[n] >= 0 && w.left[mz.crumbAt[n]]) val = 10 + Math.min(6, danger(n) - dn);
    const bi = mz.batteries.indexOf(n); if (bi >= 0 && w.batt[bi]) { const close = w.b.filter(b => b.state === 'hunt' && mz.g[b.m.tile()] === 1 && mz.from(n)[b.m.tile()] < 9).length; val = close >= 2 || w.count < 12 ? 34 : lv < 3 ? 12 : 3; }
    if (n === mz.snackAt && w.snack > dn / 6) val = 40;
    if (prey.includes(n) && dn < v.turbo * 6 - 2) val = 60;
    if (val) { const s = val - dn * 1.6 + (danger(n) > 8 ? 2 : 0); if (s > bs) { bs = s; best = first[n]; } }
    for (const [, m] of moves(mz, n)) if (dist[m] < 0 && (safe || danger(m) > dn + 1 + margin)) { dist[m] = dn + 1; first[m] = first[n]; q.push(m); }
  }
  if (best >= 0) return best;
  // nothing safe to eat: head for the safest place it can still reach, or just away
  let bd = -1e9, r = -1; for (const n of q) { const g = danger(n) - dist[n] * 1.2 + (moves(mz, n).length > 2 ? 1.5 : 0); if (g > bd) { bd = g; r = first[n]; } } if (r >= 0) return r;
  for (const [d, n] of opts) { const g = danger(n) + (moves(mz, n).length > 2 ? 0.5 : 0); if (g > bd) { bd = g; r = d; } } return r;
}
