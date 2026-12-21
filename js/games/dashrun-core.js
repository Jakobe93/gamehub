// Dash Run rules, no screen. Distances are metres. A course comes from a seed, a chunk at a time, so every player in a
// room runs the same obstacles; a boss stands on the track every SEG metres and throws attacks that land at fixed points
// of the course (the screen only shows them flying in). Lanes are -1, 0, 1.
export const LANE_W = 2.2, ROAD_W = 6.6, SEG = 1000, CH = 24, BOSS_AT = 640;
export const rng = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const speedAt = d => Math.min(31, 13 + d * 0.0105);
export const worldAt = (d, mode) => mode === 'temple' || mode === 'metro' ? mode : Math.floor(Math.max(0, d) / SEG) % 2 ? 'metro' : 'temple';
// what each world's obstacles are: [kind, type, length]; type jump: hop over, slide: duck under, block: change lanes
const OBS = { temple: { jump: [['log', 1], ['fire', 1.2]], slide: [['beam', 0.8]], block: [['block', 1.2]] },
  metro: { jump: [['hurdle', 0.6]], slide: [['sign', 0.6]], block: [['bin', 1.4]], train: [['train', 10]] } };
const POWERS = ['magnet', 'shield', 'boots', 'x2'];

export class Course {
  constructor(seed, mode = 'mix') { this.seed = seed >>> 0; this.mode = mode; this.cache = new Map(); this.bosses = new Map(); }
  world(d) { return worldAt(d, this.mode); }
  // boss k stands on the course from start to end; its attacks land at fixed distances
  boss(k) {
    if (this.bosses.has(k)) return this.bosses.get(k);
    const start = k * SEG + BOSS_AT, v = speedAt(start), world = this.world(start), r = rng(this.seed ^ (0x9E3779B9 * (k + 1)));
    const n = 4 + Math.min(k, 4), gap = Math.max(1.05, 2.1 - 0.18 * k) * v, warn = Math.max(0.75, 1.35 - 0.12 * k);
    const team = k >= 3, atk = [];
    const kinds = { temple: ['boulder', 'slam', 'rock'], metro: ['crate', 'laser', 'zap'] };
    for (let i = 0; i < n; i++) {
      const z = start + 70 + i * gap, w = team ? (i % 2 ? 'metro' : 'temple') : world, pick = kinds[w][Math.floor(r() * 3)];
      const wide = pick === 'slam' || pick === 'laser' || pick === 'zap';
      const lanes = wide ? [-1, 0, 1] : (() => { const free = Math.floor(r() * 3) - 1; return k >= 2 ? [-1, 0, 1].filter(l => l !== free) : [[-1, 0, 1][Math.floor(r() * 3)]]; })();
      atk.push({ i, z, kind: pick, world: w, lanes, type: pick === 'laser' ? 'slide' : wide ? 'jump' : 'block', warnZ: z - warn * speedAt(z), len: pick === 'boulder' ? 1.6 : 1.2 });
    }
    const b = { k, start, end: atk[atk.length - 1].z + 40, world, team, atk };
    this.bosses.set(k, b); return b;
  }
  bossNear(d) { const k = Math.floor((d - BOSS_AT + 200) / SEG); if (k < 0) return null; const b = this.boss(k); return d >= b.start - 60 && d <= b.end + 30 ? b : null; }
  chunk(i) {
    if (this.cache.has(i)) return this.cache.get(i);
    const z0 = i * CH, out = [], r = rng(this.seed + i * 7919), w = this.world(z0 + CH / 2);
    const k = Math.floor((z0 - BOSS_AT + 200) / SEG), b = k >= 0 ? this.boss(k) : null;
    let id = 0; const add = o => out.push({ id: `${i}.${id++}`, ...o });
    if (b && z0 + CH > b.start - 30 && z0 < b.end + 20) {
      for (const a of b.atk) if (a.z >= z0 && a.z < z0 + CH) for (const l of a.lanes) add({ z: a.z, len: a.len, lane: l, type: a.type, kind: a.kind, boss: b.k, atk: a.i, warnZ: a.warnZ, world: a.world });
      // coins between attacks keep it lively
      if (r() < 0.6) { const l = Math.floor(r() * 3) - 1; for (let j = 0; j < 5; j++) add({ z: z0 + 2 + j * 2.2, lane: l, type: 'coin', y: 0.5 }); }
    } else if (z0 >= 60) {
      const diff = Math.min(1, z0 / 3000), roll = r(), blocked = new Set();
      const pick = t => { const list = OBS[w][t] || OBS[w].block; return list[Math.floor(r() * list.length)]; };
      const z = z0 + 4 + r() * 10;
      const put = (lane, t) => { const [kind, len] = pick(t); add({ z, len, lane, type: t === 'train' ? 'block' : t, kind }); if (t === 'block' || t === 'train') blocked.add(lane); };
      if (roll < 0.12 + 0.1 * diff && w === 'metro') {   // trains in one or two lanes
        const free = Math.floor(r() * 3) - 1; for (const l of [-1, 0, 1]) if (l !== free && (blocked.size < 1 + (r() < diff ? 1 : 0))) put(l, 'train');
      } else if (roll < 0.35 + 0.25 * diff) {             // two lanes closed, the third needs a hop or a duck or is open
        const free = Math.floor(r() * 3) - 1;
        for (const l of [-1, 0, 1]) if (l !== free) put(l, r() < 0.6 ? 'block' : r() < 0.5 ? 'jump' : 'slide');
        if (r() < diff * 0.6) put(free, r() < 0.5 ? 'jump' : 'slide');
      } else if (roll < 0.5 + 0.2 * diff) {               // a full row to hop or duck
        const t = r() < 0.5 ? 'jump' : 'slide'; for (const l of [-1, 0, 1]) put(l, t);
      } else if (roll < 0.92) put(Math.floor(r() * 3) - 1, ['jump', 'slide', 'block'][Math.floor(r() * 3)]);
      // coins: a line in an open lane, an arc over a hurdle
      if (r() < 0.75) {
        const open = [-1, 0, 1].filter(l => !blocked.has(l)), l = open[Math.floor(r() * open.length)] ?? 0;
        const hop = out.find(o => o.lane === l && o.type === 'jump');
        for (let j = 0; j < 6; j++) { const cz = z0 + 1 + j * 2.6, y = hop ? 0.5 + 1.4 * Math.max(0, 1 - ((cz - hop.z) / 4.5) ** 2) : 0.5; if (!out.some(o => o.lane === l && o.type !== 'coin' && o.type !== 'jump' && cz > o.z - 1 && cz < o.z + o.len + 1)) add({ z: cz, lane: l, type: 'coin', y }); }
      }
      if (r() < 0.045) { const open = [-1, 0, 1].filter(l => !blocked.has(l)); add({ z: z0 + 21, lane: open[Math.floor(r() * open.length)] ?? 0, type: 'power', kind: POWERS[Math.floor(r() * POWERS.length)], y: 0.7 }); }
    }
    this.cache.set(i, out);
    if (this.cache.size > 60) for (const key of this.cache.keys()) { if (key < i - 20) this.cache.delete(key); else break; }
    return out;
  }
  near(z0, z1) { const out = []; for (let i = Math.max(0, Math.floor(z0 / CH) - 1); i <= Math.floor(z1 / CH); i++) for (const o of this.chunk(i)) if (o.z + (o.len || 0) >= z0 && o.z <= z1) out.push(o); return out; }
}

// one runner: steering, jumping, sliding, pickups and what it runs into
export const JUMP_V = 9.6, BOOT_V = 13.5, G = 30, SLIDE_T = 0.7;
export class Runner {
  constructor(course) {
    this.c = course; this.d = 0; this.x = 0; this.lane = 0; this.from = 0; this.y = 0; this.vy = 0; this.slide = 0;
    this.alive = true; this.coins = 0; this.score = 0; this.t = 0; this.stumble = 0;
    this.pw = { magnet: 0, shield: 0, boots: 0, x2: 0 }; this.taken = new Set(); this.events = []; this.bossDone = -1; this.bossHit = -1;
  }
  speed() { return speedAt(this.d) * (this.stumble > 0 ? 0.78 : 1); }
  input(a) {
    if (!this.alive) return;
    if (a === 'left' || a === 'right') { const n = Math.max(-1, Math.min(1, this.lane + (a === 'left' ? -1 : 1))); if (n !== this.lane) { this.from = this.lane; this.lane = n; this.events.push(['lane']); } }
    else if (a === 'jump' && this.y <= 0.001) { this.vy = this.pw.boots > 0 ? BOOT_V : JUMP_V; this.slide = 0; this.events.push(['jump']); }
    else if (a === 'slide') { if (this.y > 0.001) this.vy = Math.min(this.vy, -18); this.slide = SLIDE_T; this.events.push(['slide']); }
  }
  step(dt) {
    if (!this.alive) return;
    this.t += dt; const v = this.speed(), mul = this.pw.x2 > 0 ? 2 : 1;
    this.d += v * dt; this.score += v * dt * mul;
    for (const k in this.pw) if (this.pw[k] > 0) { this.pw[k] = Math.max(0, this.pw[k] - dt); if (!this.pw[k]) this.events.push(['powerEnd', k]); }
    this.stumble = Math.max(0, this.stumble - dt);
    const dx = this.lane - this.x, sx = 11 * dt; this.x = Math.abs(dx) <= sx ? this.lane : this.x + Math.sign(dx) * sx;
    if (this.y > 0 || this.vy > 0) { this.vy -= G * dt; this.y = Math.max(0, this.y + this.vy * dt); if (this.y === 0) { this.vy = 0; this.events.push(['land']); } }
    this.slide = Math.max(0, this.slide - dt);
    // boss: passing its last attack beats it
    const b = this.c.bossNear(this.d);
    if (b && this.d > b.end - 10 && this.bossDone < b.k) { this.bossDone = b.k; this.score += 500 * mul; this.events.push(['bossDown', b.k]); }
    for (const o of this.c.near(this.d - 2, this.d + (this.pw.magnet > 0 ? 9 : 2))) {
      if (this.taken.has(o.id)) continue;
      if (o.type === 'coin') {
        const inLane = Math.abs(this.x - o.lane) < 0.6 && Math.abs(this.d - o.z) < 0.9 && Math.abs(this.y + 0.5 - o.y) < 1.1;
        if (inLane || (this.pw.magnet > 0 && o.z > this.d - 1 && o.z < this.d + 9)) { this.taken.add(o.id); this.coins += mul; this.score += 10 * mul; this.events.push(['coin', o.id]); }
        continue;
      }
      if (o.type === 'power') {
        if (Math.abs(this.x - o.lane) < 0.6 && Math.abs(this.d - o.z) < 1) { this.taken.add(o.id); this.pw[o.kind] = o.kind === 'shield' ? 30 : o.kind === 'magnet' ? 10 : 9; this.events.push(['power', o.kind]); }
        continue;
      }
      if (!(this.d + 0.4 >= o.z && this.d - 0.4 <= o.z + (o.len || 1)) || Math.abs(this.x - o.lane) >= 0.55) continue;
      if (o.type === 'jump' && this.y > 0.6) continue;
      if (o.type === 'slide' && this.slide > 0) continue;
      if (o.type === 'block' && o.kind !== 'train' && this.y > 1.9) continue;   // spring boots clear a block
      this.taken.add(o.id);
      if (this.pw.shield > 0) { this.pw.shield = 0; this.events.push(['shield', o.id]); continue; }
      // running into the side of something while changing lanes: bounce back and stumble
      if (o.type === 'block' && Math.abs(this.x - this.lane) > 0.18 && this.d > o.z + 0.5) { this.lane = this.from; this.stumble = 1.2; this.events.push(['bump', o.id]); continue; }
      this.alive = false; if (o.boss != null) this.bossHit = o.boss; this.events.push(['crash', o.id, o.kind]); return;
    }
  }
}

// a bot's next move: look ahead in its lane and react, missing now and then
const LOOK = [0, 0.55, 0.7, 0.85, 1.0, 1.15], MISS = [0, 0.2, 0.1, 0.045, 0.018, 0.006];
export function botMove(rn, level, rand) {
  const v = rn.speed(), d = rn.d, ahead = rn.c.near(d + 0.5, d + v * LOOK[level] + 2).filter(o => o.type !== 'coin' && o.type !== 'power' && !rn.taken.has(o.id));
  rn.seen = rn.seen || new Set();
  const threat = ahead.filter(o => o.lane === rn.lane).sort((a, b) => a.z - b.z)[0];
  if (!threat) {
    // drift toward coins when it's safe
    if (rand() < 0.02) { const c = rn.c.near(d + 3, d + 20).find(o => o.type === 'coin' && !rn.taken.has(o.id)); if (c && c.lane !== rn.lane && laneClear(rn, c.lane, v)) return c.lane < rn.lane ? 'left' : 'right'; }
    return null;
  }
  if (!rn.seen.has(threat.id)) { rn.seen.add(threat.id); if (rand() < MISS[level] * (1 + d / 2500)) rn.blind = threat.id; }
  if (rn.blind === threat.id) return null;
  const dist = threat.z - d;
  if (threat.type === 'jump') return dist < v * 0.2 + 0.6 && rn.y === 0 ? 'jump' : null;
  if (threat.type === 'slide') return dist < v * 0.25 + 0.6 && !rn.slide ? 'slide' : null;
  // a block: move to a lane that is clear, or hop/duck if that lane needs it
  const opts = [rn.lane - 1, rn.lane + 1, rn.lane - 2, rn.lane + 2].filter(l => l >= -1 && l <= 1 && laneClear(rn, l, v));
  if (opts.length) return opts[0] < rn.lane ? 'left' : 'right';
  return null;
}
function laneClear(rn, lane, v) { return !rn.c.near(rn.d - 1, rn.d + v * 0.6 + 3).some(o => o.lane === lane && o.type === 'block' && !rn.taken.has(o.id)); }
