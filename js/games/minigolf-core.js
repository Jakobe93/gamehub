// Mini Golf rules, no screen: the ball's physics, the 18 holes and the bots. A hole is a flat plan (x right, y away from
// the tee) made of joined shapes, a height for every spot, and things on it. Everything that moves is a plain function of
// the hole's clock, so every screen sees the same windmill at the same moment.
export const BALL = 0.15, CUP = 0.28, RAIL = 0.32, MAXV = 9.6, G = 9.8, DT = 1 / 120, MAX_STROKES = 10;
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rng = seed => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// ---------- shapes: distance to the edge, negative inside ----------
const cap = (x0, y0, x1, y1, r) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-9; return (x, y) => { const q = clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1); return Math.hypot(x - x0 - dx * q, y - y0 - dy * q) - r; }; };
const circ = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
const box = (cx, cy, w, h, r = 0.4) => (x, y) => { const a = Math.abs(x - cx) - w + r, b = Math.abs(y - cy) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const path = (pts, r) => { const s = pts.slice(1).map((p, i) => cap(...pts[i], ...p, r)); return (x, y) => { let d = 1e9; for (const f of s) d = Math.min(d, f(x, y)); return d; }; };
const arc = (cx, cy, R, a0, a1, r, n = 12) => path(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; }), r);
const minus = (a, b) => (x, y) => Math.max(a(x, y), -b(x, y));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const hill = (cx, cy, r, h) => (x, y) => { const d = Math.hypot(x - cx, y - cy) / r; return d >= 1 ? 0 : h * (0.5 + 0.5 * Math.cos(Math.PI * d)); };

// ---------- the course ----------
// zones: sand, ice, water, boost (dir, pow). obs: things you hit. pads: loop, cannon, tele, jump
export const WORLDS = { sky: 'Sky Garden', candy: 'Candy Kingdom', neon: 'Neon Orbit' };
const PI = Math.PI;
export const HOLES = [
  { name: 'First Tee', world: 'sky', par: 2, tee: [0, 0], cup: [0.5, 13], tip: 'Pull back from the ball, let go', green: [cap(0, 0, 0, 13, 1.4), circ(0, 12.8, 2)], H: (x, y) => 0.42 * Math.exp(-((y - 6.5) ** 2) / 1.6) },
  { name: 'The Garden Bend', world: 'sky', par: 3, tee: [0, 0], cup: [7, 14.2], green: [path([[0, 0], [0, 8], [7, 8], [7, 14.2]], 1.35), circ(7, 14, 1.8)], zones: [{ k: 'sand', s: circ(3.4, 7.4, 0.8) }], obs: [{ k: 'box', x: -0.95, y: 8.95, w: 1.1, h: 0.18, a: PI / 4 }, { k: 'box', x: 7.95, y: 7.05, w: 1.1, h: 0.18, a: PI / 4 }], H: (x, y) => 0.5 * sm((y - 9) / 3) },
  { name: 'Old Windmill', world: 'sky', par: 3, tee: [0, 0], cup: [0.7, 16.3], tip: 'Wait for the sails', green: [cap(0, 0, 0, 16, 1.5), circ(0, 16, 2.2)], obs: [{ k: 'mill', x: 0, y: 8.5, W: 1.6, gap: 0.5, w: 0.62 }], H: (x, y) => 0.35 * sm((y - 5) / 2) - 0.35 * sm((y - 10) / 2.5) },
  { name: 'Duck Pond', world: 'sky', par: 3, tee: [0, -1], cup: [-1.1, 16.3], tip: 'Over the bridge or all the way round', green: [cap(0, -1, 0, 16.2, 1.3), circ(0, 7.8, 5.2), circ(0, 16, 1.8)], zones: [{ k: 'water', s: minus(circ(0, 7.8, 3.3), cap(0, 3, 0, 13, 0.62)) }], bridge: [0, 4.4, 11.2, 0.62], H: (x, y) => 0.3 * Math.exp(-((y - 7.8) ** 2) / 5) * sm((0.95 - Math.abs(x)) / 0.35) },
  { name: 'Rollercoaster', world: 'sky', par: 3, tee: [0, 0], cup: [1, 20.7], tip: 'Give it some speed', green: [cap(0, 0, 0, 20.5, 1.3), circ(0, 20.5, 1.9)], H: (x, y) => y < 3 || y > 18 ? 0 : [0.45, 0.75, 0.55][Math.min(2, (y - 3) / 5 | 0)] * (1 - Math.cos((y - 3) / 5 * TAU)) / 2 },
  { name: 'Loop de Loop', world: 'sky', par: 2, tee: [0, 0], cup: [0.2, 14.4], tip: 'Too slow and it rolls back', green: [cap(0, 0, 0, 14, 1.3), circ(0, 14.2, 2)], pads: [{ k: 'loop', y: 6.5, x0: -0.55, x1: 0.55, R: 1.25, need: 5 }], obs: [{ k: 'box', x: 0.75, y: 6.1, w: 0.75, h: 0.16 }, { k: 'box', x: -0.75, y: 6.95, w: 0.75, h: 0.16 }] },

  { name: 'Gumdrop Pinball', world: 'candy', par: 3, tee: [0, 0], cup: [0, 16.4], green: [cap(0, 0, 0, 5, 1.2), box(0, 9.5, 3.7, 5.2, 0.9), cap(0, 14, 0, 16.4, 1.2), circ(0, 16.2, 1.7)], obs: [[0, 6.6], [-1.9, 7.9], [1.9, 7.9], [0, 9.7], [-2, 11.4], [2, 11.4], [0, 12.7]].map(([x, y], i) => ({ k: 'bump', x, y, r: 0.55, i })), H: (x, y) => -0.35 * sm((y - 5) / 9) },
  { name: 'The Big Donut', world: 'candy', par: 3, tee: [0, -1], cup: [0, 16], green: [cap(0, -1, 0, 3, 1.25), circ(0, 8, 5.3), cap(0, 12, 0, 16, 1.25), circ(0, 16, 1.8)], cut: [circ(0, 8, 2.5)], donut: [0, 8, 2.5], zones: [{ k: 'boost', s: box(-3.45, 5.4, 0.5, 0.6, 0.1), x: -3.45, y: 5.4, w: 0.5, h: 0.6, d: [-0.3, 0.95], pow: 11 }, { k: 'boost', s: box(3.45, 5.4, 0.5, 0.6, 0.1), x: 3.45, y: 5.4, w: 0.5, h: 0.6, d: [0.3, 0.95], pow: 11 }], obs: [{ k: 'move', x: -3.9, y: 8.4, w: 0.62, h: 0.2, dx: 0.75, dy: 0, per: 3.4, ph: 0 }, { k: 'move', x: 3.9, y: 8.4, w: 0.62, h: 0.2, dx: 0.75, dy: 0, per: 3.4, ph: 0.5 }], H: (x, y) => { const r = Math.hypot(x, y - 8); return y > 1.5 && y < 13.5 ? 0.34 * sm((r - 4.2) / 1.1) * sm((Math.abs(x) - 1.2) / 1.2) : 0; } },
  { name: 'Lollipop Lane', world: 'candy', par: 3, tee: [0, 0], cup: [0, 19.6], green: [cap(0, 0, 0, 19.6, 1.9)], obs: [{ k: 'spin', x: 0, y: 5, l: 1.45, n: 2, w: 1.5 }, { k: 'spin', x: 0, y: 10, l: 1.45, n: 2, w: -1.9 }, { k: 'spin', x: 0, y: 15, l: 1.45, n: 2, w: 1.7 }] },
  { name: 'Chocolate River', world: 'candy', par: 3, tee: [0, 0], cup: [-0.9, 17.4], tip: 'Jump it, or take the long way', green: [cap(0, 0, 0, 17, 1.35), path([[0, 3.6], [5.2, 3.6], [5.2, 14.6], [0, 14.6]], 0.95), circ(0, 17, 1.8)], zones: [{ k: 'water', s: box(0, 9.5, 1.9, 1.5, 0.05), choc: 1 }], obs: [{ k: 'box', x: 5.95, y: 2.85, w: 0.8, h: 0.16, a: -PI / 4 }, { k: 'box', x: 5.95, y: 15.35, w: 0.8, h: 0.16, a: PI / 4 }], H: (x, y) => x < 2 && y > 5.6 && y < 7.95 ? 0.85 * ((y - 5.6) / 2.35) ** 1.6 : 0 },
  { name: 'Candy Cane', world: 'candy', par: 3, tee: [0, 0], cup: [-6.4, 6.6], tip: 'It is icy up there', green: [cap(0, 0, 0, 12, 1.25), arc(-3.2, 12, 3.2, 0, PI, 1.25), cap(-6.4, 12, -6.4, 6.6, 1.25), circ(-6.4, 6.8, 1.7)], zones: [{ k: 'ice', s: (x, y) => Math.min(cap(0, 5, 0, 12, 1.4)(x, y), arc(-3.2, 12, 3.2, 0, PI, 1.4)(x, y)) }], H: (x, y) => y > 11 ? 0.5 * Math.max(0, Math.hypot(x + 3.2, y - 12) - 3.1) ** 2 * sm((y - 11) / 1.5) : 0 },
  { name: 'Gumball Cannon', world: 'candy', par: 2, tee: [0, 0], cup: [0, 20], tip: 'The barrel swings. Time it', green: [cap(0, 0, 0, 5.6, 1.2), circ(0, 20, 4)], pads: [{ k: 'cannon', x: 0, y: 5.4, r: 0.62, to: t => [2.5 * Math.sin(t * 1.3), 19.4], T: 1.5, up: 4.6, v: 1.6 }], H: (x, y) => y > 12 ? 0.055 * ((x * x) + (y - 20) ** 2) - 0.1 : 0 },

  { name: 'Hyperlane', world: 'neon', par: 3, tee: [0, 0], cup: [0, 17], green: [path([[0, 0], [0, 8.5], [7, 8.5], [7, 17], [0, 17]], 1.2), circ(0, 17, 1.6)], zones: [{ k: 'boost', s: box(0, 4, 0.7, 0.8, 0.1), x: 0, y: 4, w: 0.7, h: 0.8, d: [0, 1], pow: 14 }, { k: 'boost', s: box(3.4, 8.5, 0.8, 0.7, 0.1), x: 3.4, y: 8.5, w: 0.8, h: 0.7, d: [1, 0], pow: 12 }, { k: 'boost', s: box(7, 12.6, 0.7, 0.8, 0.1), x: 7, y: 12.6, w: 0.7, h: 0.8, d: [0, 1], pow: 8 }], obs: [{ k: 'box', x: -0.62, y: 9.12, w: 1.15, h: 0.16, a: PI / 4 }, { k: 'box', x: 7.62, y: 7.88, w: 1.15, h: 0.16, a: PI / 4 }, { k: 'box', x: 7.62, y: 17.62, w: 1.15, h: 0.16, a: -PI / 4 }] },
  { name: 'Three Moons', world: 'neon', par: 3, tee: [0, 0], cup: [0, 17.2], tip: 'The moons pull your ball', green: [cap(0, 0, 0, 4, 1.2), box(0, 9.6, 3.8, 5.8, 1.2), cap(0, 14, 0, 17, 1.2), circ(0, 17, 1.7)], obs: [{ k: 'post', x: 0.3, y: 7, r: 0.62, moon: 0 }, { k: 'post', x: -1.9, y: 10.6, r: 0.5, moon: 1 }, { k: 'post', x: 1.8, y: 12.2, r: 0.55, moon: 2 }], wells: [[0.3, 7, 5.5, 2.6], [-1.9, 10.6, 4.5, 2.3], [1.8, 12.2, 5, 2.4]] },
  { name: 'Wormholes', world: 'neon', par: 3, tee: [0, 0], cup: [3.4, 16], tip: 'One of them goes nowhere', green: [box(0, 2, 3.3, 3.3, 0.9), box(-3.6, 13, 2.2, 3, 0.9), box(3.6, 13.6, 2.4, 3.8, 0.9)], pads: [{ k: 'tele', x: -2.1, y: 4.2, r: 0.5, to: [-3.6, 11], d: [0, 1], c: 0 }, { k: 'tele', x: 0, y: 4.5, r: 0.5, to: [0, -0.6], d: [0, 1], c: 1 }, { k: 'tele', x: 2.1, y: 4.2, r: 0.5, to: [4.9, 10.8], d: [-0.35, 0.94], c: 2 }, { k: 'tele', x: -3.6, y: 15, r: 0.5, to: [3.4, 14.4], d: [0, 1], c: 3 }], obs: [{ k: 'post', x: -3.6, y: 13, r: 0.34 }, { k: 'spin', x: 3.8, y: 12.6, l: 1.2, n: 2, w: 1.4 }] },
  { name: 'Laser Gates', world: 'neon', par: 3, tee: [0, 0], cup: [0, 18.6], green: [cap(0, 0, 0, 18.5, 1.7)], obs: [{ k: 'gate', x: 0, y: 4.5, w: 1.75, per: 3, on: 0.45, ph: 0 }, { k: 'gate', x: 0, y: 8, w: 1.75, per: 3, on: 0.45, ph: 0.72 }, { k: 'gate', x: 0, y: 11.5, w: 1.75, per: 3, on: 0.45, ph: 0.4 }, { k: 'gate', x: 0, y: 15, w: 1.75, per: 3, on: 0.45, ph: 0.05 }] },
  { name: 'Asteroid Hop', world: 'neon', par: 4, rail: 0, tee: [0, 0], cup: [0.6, 23], tip: 'No rails. Hit the jump pads', green: [circ(0, 0.4, 2.1), circ(3, 7.8, 2.3), circ(-1.6, 15, 2.3), circ(0.4, 22.6, 2.7)], pads: [{ k: 'jump', x: 0.7, y: 1.75, r: 0.55, to: [2.7, 7.1], T: 1, up: 2.6 }, { k: 'jump', x: 1.9, y: 9.1, r: 0.55, to: [-1.4, 14.2], T: 1, up: 2.6 }, { k: 'jump', x: -1.1, y: 16.6, r: 0.55, to: [0.3, 21.6], T: 1, up: 2.6 }], H: (x, y) => { let h = 0; for (const [a, b, r] of [[0, 0.4, 2.1], [3, 7.8, 2.3], [-1.6, 15, 2.3], [0.4, 22.6, 2.7]]) { const d = Math.hypot(x - a, y - b); if (d < r + 0.6) h = 0.045 * d * d; } return h; } },
  { name: 'The Black Hole', world: 'neon', par: 3, tee: [0, -1.5], cup: [0, 9.5], tip: 'Everything ends up in the middle. Probably', green: [cap(0, -1.5, 0, 4, 1.2), circ(0, 9.5, 5.6)], obs: [{ k: 'orbit', x: 0, y: 9.5, R: 2.1, r: 0.48, n: 5, w: 1 }, { k: 'orbit', x: 0, y: 9.5, R: 3.9, r: 0.36, n: 5, w: -0.5 }], H: (x, y) => { const d = Math.hypot(x, y - 9.5); return d < 5.6 ? -0.75 * (1 - sm(d / 5.4)) : 0; } },
];
HOLES.forEach((h, i) => { h.id = i; h.zones ||= []; h.obs ||= []; h.pads ||= []; h.wells ||= []; h.cut ||= []; if (h.rail == null) h.rail = RAIL; const base = h.H || (() => 0), wat = h.zones.filter(z => z.k === 'water').map(z => z.s);
  h.sdf = (x, y) => { let d = 1e9; for (const f of h.green) d = smin(d, f(x, y), 0.3); for (const f of h.cut) d = Math.max(d, -f(x, y)); return d; };
  h.ground = wat.length ? (x, y) => { let z = base(x, y); for (const f of wat) { const d = f(x, y); if (d < 0) z = Math.min(z, 0) - 0.32 * sm(-d / 0.12); } return z; } : base;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let x = -14; x <= 14; x += 0.25) for (let y = -6; y <= 30; y += 0.25) if (h.sdf(x, y) < 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } h.box = [x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3]; });

// ---------- things you hit, at a moment ----------
export const gateOn = (o, t) => (((t / o.per + o.ph) % 1) + 1) % 1 < o.on;
export const millAngle = (o, t) => t * o.w * TAU / 4;
// each: [x0, y0, x1, y1, r, vx, vy, spin, bounce, tall, cx, cy] a rounded bar; or a box as { x, y, w, h, a, vx, vy, tall }
export function solids(h, t, out = []) {
  out.length = 0; const bar = (x0, y0, x1, y1, r, vx, vy, w, e, tall, cx, cy, o) => out.push({ bar: 1, x0, y0, x1, y1, r, vx, vy, w, e, tall, cx, cy, o });
  for (const o of h.obs) {
    if (o.k === 'box') out.push({ x: o.x, y: o.y, w: o.w, h: o.h, a: o.a || 0, vx: 0, vy: 0, tall: 0.7, o });
    else if (o.k === 'post') bar(o.x, o.y, o.x, o.y, o.r, 0, 0, 0, 0.75, 1.2, o.x, o.y, o);
    else if (o.k === 'bump') bar(o.x, o.y, o.x, o.y, o.r, 0, 0, 0, 1.15, 1, o.x, o.y, o);
    else if (o.k === 'spin') for (let i = 0; i < o.n; i++) { const a = t * o.w + i * TAU / o.n, c = Math.cos(a) * o.l, s = Math.sin(a) * o.l; bar(o.x, o.y, o.x + c, o.y + s, 0.13, 0, 0, o.w, 0.8, 0.6, o.x, o.y, o); }
    else if (o.k === 'orbit') for (let i = 0; i < o.n; i++) { const a = t * o.w + i * TAU / o.n, x = o.x + Math.cos(a) * o.R, y = o.y + Math.sin(a) * o.R; bar(x, y, x, y, o.r, 0, 0, o.w, 0.8, 0.8, o.x, o.y, o); }
    else if (o.k === 'move') { const f = TAU * (t / o.per + o.ph), s = Math.sin(f), c = Math.cos(f) * TAU / o.per; out.push({ x: o.x + o.dx * s, y: o.y + o.dy * s, w: o.w, h: o.h, a: 0, vx: o.dx * c, vy: o.dy * c, tall: 0.7, o }); }
    else if (o.k === 'gate') { if (gateOn(o, t)) out.push({ x: o.x, y: o.y, w: o.w, h: 0.07, a: 0, vx: 0, vy: 0, tall: 1.2, o }); }
    else if (o.k === 'mill') { const s = (o.W - o.gap) / 2, off = o.gap + s; for (const q of [-1, 1]) out.push({ x: o.x + q * off, y: o.y, w: s, h: 0.75, a: 0, vx: 0, vy: 0, tall: 3, o }); const a = (((millAngle(o, t) % (TAU / 4)) + TAU / 4) % (TAU / 4)) - TAU / 8; if (Math.abs(a) < 0.27) out.push({ x: o.x, y: o.y - 0.95, w: o.gap + 0.1, h: 0.06, a: 0, vx: 0, vy: 0, tall: 2, o, blade: 1 }); }
  }
  return out;
}

export const MODS = { none: null, moon: { name: 'Low gravity', g: 0.42 }, ice: { name: 'Frozen greens', fr: 0.3 }, big: { name: 'Giant cup', cup: 2.1 }, bouncy: { name: 'Bouncy walls', e: 1.12 }, fast: { name: 'Everything spins faster', t: 1.7 }, sticky: { name: 'Honey on the greens', fr: 2 } };

// ---------- one ball ----------
// st: rest, roll, air, cup, back (wet or lost, on its way back), loop, fly (cannon, jump), warp
export function newBall(h) { return { x: h.tee[0], y: h.tee[1], z: h.ground(...h.tee), vx: 0, vy: 0, vz: 0, st: 'rest', t: 0, roll: 0, lx: h.tee[0], ly: h.tee[1], cd: 0, ev: [] }; }
export function putt(b, a, p) { b.lx = b.x; b.ly = b.y; b.vx = Math.cos(a) * MAXV * p; b.vy = Math.sin(a) * MAXV * p; b.st = 'roll'; b.roll = 0; b.cd = 0; }
const S = [];
export function stepBall(b, h, t, dt = DT, mod = null) {
  if (b.st === 'rest' || b.st === 'cup') { if (b.st === 'rest' && h.obs.length) shove(b, h, t * (mod?.t || 1), dt, mod); return; }
  const g = G * (mod?.g || 1); t *= mod?.t || 1;
  if (b.st === 'back') { b.t -= dt; b.z -= dt * (b.wet ? 0.35 : 4); if (b.t <= 0) { b.x = b.lx; b.y = b.ly; b.z = h.ground(b.x, b.y); b.vx = b.vy = b.vz = 0; b.st = 'rest'; b.ev.push(['back']); } return; }
  if (b.st === 'loop') { const p = b.pad, R = p.R, s2 = b.v0 * b.v0 - (1 - Math.cos(b.th)) * (p.need * p.need - 1) / 2, dir = b.dir;
    if (s2 < 0.6 && dir > 0) b.dir = -1; const v = Math.sqrt(Math.max(0.6, s2)); b.th += dir * v / R * dt; const q = clamp(b.th / TAU, 0, 1); b.x = p.x0 + (p.x1 - p.x0) * q; b.y = p.y + Math.sin(b.th) * R; b.z = h.ground(0, p.y) + R * (1 - Math.cos(b.th));
    if (b.th >= TAU) { b.st = 'roll'; b.x = p.x1; b.y = p.y + 0.62; b.z = h.ground(b.x, b.y); b.vx = 0; b.vy = b.v0 * 0.86; b.cd = 0.4; } else if (b.th <= 0) { b.st = 'roll'; b.x = p.x0; b.y = p.y - 0.3; b.z = h.ground(b.x, b.y); b.vx = 0; b.vy = -b.v0 * 0.6; b.cd = 0.4; } return; }
  if (b.st === 'warp') { b.t -= dt; if (b.t <= 0) { const p = b.pad; b.x = p.to[0]; b.y = p.to[1]; b.z = h.ground(b.x, b.y); const v = clamp(b.v0, 1.6, 4.5) * 0.85; b.vx = p.d[0] * v; b.vy = p.d[1] * v; b.st = 'roll'; b.cd = 0.5; b.ev.push(['out']); } return; }
  if (b.st === 'fly') { b.t += dt; if (b.t < 0) return; const q = Math.min(1, b.t / b.T); b.x = b.fx + (b.tx - b.fx) * q; b.y = b.fy + (b.ty - b.fy) * q; b.z = b.fz + (b.tz - b.fz) * q + b.up * 4 * q * (1 - q) / 2; if (q >= 1) { const L = Math.hypot(b.tx - b.fx, b.ty - b.fy) || 1; b.vx = (b.tx - b.fx) / L * b.v0; b.vy = (b.ty - b.fy) / L * b.v0; b.vz = 1.4; b.z += 0.01; b.st = 'air'; b.cd = 0.5; b.ev.push(['land', 3]); } return; }

  b.cd = Math.max(0, b.cd - dt); b.roll += dt;
  if (b.st === 'roll') {
    const e = 0.01, z = h.ground(b.x, b.y), gx = (h.ground(b.x + e, b.y) - h.ground(b.x - e, b.y)) / (2 * e), gy = (h.ground(b.x, b.y + e) - h.ground(b.x, b.y - e)) / (2 * e), k = 1 + gx * gx + gy * gy;
    let fr = 1.5, ax = -g * gx / k * 0.86, ay = -g * gy / k * 0.86;
    for (const zn of h.zones) { if (zn.s(b.x, b.y) > 0) continue; if (zn.k === 'sand') fr = 7; else if (zn.k === 'ice') fr = 0.35; else if (zn.k === 'boost') { ax += zn.d[0] * zn.pow; ay += zn.d[1] * zn.pow; if (!b.bst) { b.bst = 1; b.ev.push(['boost']); } } }
    for (const [wx, wy, pw, R] of h.wells) { const dx = wx - b.x, dy = wy - b.y, d = Math.hypot(dx, dy); if (d < R && d > 0.01) { const f = pw * (1 - d / R); ax += dx / d * f; ay += dy / d * f; } }
    fr *= mod?.fr || 1;
    // the edge of the cup helps a slow ball in
    const cx = h.cup[0] - b.x, cy = h.cup[1] - b.y, cd = Math.hypot(cx, cy), cr = CUP * (mod?.cup || 1); let sp = Math.hypot(b.vx, b.vy);
    if (cd < cr * 1.5 && sp < 2.4) { ax += cx / (cd + 0.05) * 4; ay += cy / (cd + 0.05) * 4; }
    if (cd < cr) { if (sp < 5.4 * Math.sqrt(mod?.cup || 1)) { b.st = 'cup'; b.x = h.cup[0]; b.y = h.cup[1]; b.vx = b.vy = 0; b.ev.push(['cup']); return; } if (!b.lip) { b.lip = 1; b.ev.push(['lip']); const s = (cx * b.vy - cy * b.vx) > 0 ? -1 : 1, a = s * 0.22 * (cd / cr), c = Math.cos(a), n = Math.sin(a), vx = b.vx; b.vx = (vx * c - b.vy * n) * 0.72; b.vy = (vx * n + b.vy * c) * 0.72; } } else b.lip = 0;
    b.vx += ax * dt; b.vy += ay * dt; sp = Math.hypot(b.vx, b.vy); const dec = (fr + 0.05 * sp) * dt; if (sp <= dec || b.roll > 16) { const push = Math.hypot(ax, ay); if (push <= fr || b.roll > 16) { b.vx = b.vy = 0; b.st = 'rest'; b.z = z; b.bst = 0; return; } b.vx *= 0.2; b.vy *= 0.2; } else { b.vx *= 1 - dec / sp; b.vy *= 1 - dec / sp; } if (sp > 14) { b.vx *= 14 / sp; b.vy *= 14 / sp; }
    b.z = z; const px = b.x, py = b.y; b.vz = gx * b.vx + gy * b.vy; b.x += b.vx * dt; b.y += b.vy * dt; const z1 = h.ground(b.x, b.y), free = z + b.vz * dt - g * dt * dt / 2;
    if (z1 - z > 0.05 + 2.2 * sp * dt) { const l = Math.hypot(gx, gy); b.x = px; b.y = py; b.vx *= -0.5; b.vy *= -0.5; b.ev.push(['wall', sp]); }   // a step up is a wall
    else if (free > z1 + 0.0012) { b.st = 'air'; b.z = free; b.vz -= g * dt; } else b.z = z1;
  } else {
    const px = b.x, py = b.y, pz = b.z; b.vz -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const d = h.sdf(b.x, b.y), z = h.ground(b.x, b.y);
    if (b.z <= z) {
      if (d > 0.12) return lost(b, 'lost');
      if (z - b.z > 0.16 && pz > h.ground(px, py) - 0.02) { b.x = px; b.y = py; b.vx *= -0.45; b.vy *= -0.45; b.ev.push(['wall', 2]); }
      else { const e = 0.01, gx = (h.ground(b.x + e, b.y) - h.ground(b.x - e, b.y)) / (2 * e), gy = (h.ground(b.x, b.y + e) - h.ground(b.x, b.y - e)) / (2 * e), vn = b.vz - gx * b.vx - gy * b.vy; b.z = z; if (vn < -1.3) { b.vz = gx * b.vx + gy * b.vy - vn * 0.42; b.vx *= 0.94; b.vy *= 0.94; b.ev.push(['land', -vn]); } else b.st = 'roll'; }
    } else if (b.z < -5) return lost(b, 'lost');
  }
  const low = b.z - h.ground(b.x, b.y);
  for (const zn of h.zones) if (zn.k === 'water' && low < 0.05 && zn.s(b.x, b.y) < -0.13) return lost(b, 'splash');
  if (!h.zones.some(z => z.k === 'boost' && z.s(b.x, b.y) <= 0)) b.bst = 0;
  if (b.cd <= 0 && low < 0.3) for (const p of h.pads) {
    if (p.k === 'loop') { if (b.vy > 0 && b.y > p.y && b.y < p.y + 0.3 && b.x < 0.05) { b.pad = p; b.v0 = Math.hypot(b.vx, b.vy); b.th = 0; b.dir = 1; b.st = 'loop'; b.ev.push(['loop']); return; } continue; }
    if (Math.hypot(b.x - p.x, b.y - p.y) > p.r) continue; b.pad = p; b.v0 = Math.hypot(b.vx, b.vy); b.ev.push([p.k]);
    if (p.k === 'tele') { b.st = 'warp'; b.t = 0.45; b.x = p.x; b.y = p.y; return; }
    const to = typeof p.to === 'function' ? p.to(t + 0.7) : p.to; b.st = 'fly'; b.T = p.T; b.t = p.k === 'cannon' ? -0.7 : 0; b.fx = b.x = p.x; b.fy = b.y = p.y; b.fz = b.z; b.tx = to[0]; b.ty = to[1]; b.tz = h.ground(to[0], to[1]); b.up = p.up * (p.k === 'cannon' ? 1 : 1); b.v0 = p.v || Math.min(1.5, b.v0 * 0.35); return;
  }
  // the rails
  if (h.rail && low < h.rail) { const d = h.sdf(b.x, b.y); if (d > -BALL) { const e = 0.02, nx = h.sdf(b.x + e, b.y) - h.sdf(b.x - e, b.y), ny = h.sdf(b.x, b.y + e) - h.sdf(b.x, b.y - e), l = Math.hypot(nx, ny) || 1; if (d < 0.35) hit(b, -nx / l, -ny / l, d + BALL, 0, 0, 0.74 * (mod?.e || 1)); } }
  else if (!h.rail && b.st === 'roll' && h.sdf(b.x, b.y) > 0) { b.st = 'air'; b.z += 0.001; }
  if (h.obs.length) knock(b, h, t, low, mod);
}
function lost(b, why) { b.ev.push([why, b.x, b.y]); b.st = 'back'; b.wet = why === 'splash'; b.t = 0.95; }
function hit(b, nx, ny, deep, wx, wy, e, min = 0) {
  b.x += nx * deep; b.y += ny * deep; const vn = (b.vx - wx) * nx + (b.vy - wy) * ny; if (vn >= 0) return 0;
  const out = Math.max(min, -vn * e); b.vx += nx * (out - vn); b.vy += ny * (out - vn); if (-vn > 0.35) b.ev.push(['wall', -vn]); return -vn;
}
function knock(b, h, t, low, mod) {
  for (const s of solids(h, t, S)) {
    if (low > s.tall) continue;
    if (s.bar) { const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L = dx * dx + dy * dy, q = L ? clamp(((b.x - s.x0) * dx + (b.y - s.y0) * dy) / L, 0, 1) : 0, nx = b.x - s.x0 - dx * q, ny = b.y - s.y0 - dy * q, d = Math.hypot(nx, ny) || 1e-6; if (d >= s.r + BALL) continue;
      const wx = -(b.y - s.cy) * s.w, wy = (b.x - s.cx) * s.w, v = hit(b, nx / d, ny / d, s.r + BALL - d, wx, wy, s.e * (mod?.e || 1), s.o.k === 'bump' ? 3.4 : 0); if (s.o.k === 'bump' && v) b.ev.push(['bump', s.o.i]); }
    else { const c = Math.cos(s.a), n = Math.sin(s.a), dx = b.x - s.x, dy = b.y - s.y, lx = dx * c + dy * n, ly = -dx * n + dy * c, ax = clamp(lx, -s.w, s.w), ay = clamp(ly, -s.h, s.h); let nx = lx - ax, ny = ly - ay, d = Math.hypot(nx, ny), deep;
      if (d >= BALL) continue; if (d < 1e-6) { const ix = s.w - Math.abs(lx), iy = s.h - Math.abs(ly); if (ix < iy) { nx = Math.sign(lx) || 1; ny = 0; deep = ix + BALL; } else { nx = 0; ny = Math.sign(ly) || 1; deep = iy + BALL; } } else { nx /= d; ny /= d; deep = BALL - d; }
      hit(b, nx * c - ny * n, nx * n + ny * c, deep, s.vx, s.vy, 0.74 * (mod?.e || 1)); }
  }
}
// a moving thing can knock a ball that was lying still
function shove(b, h, t, dt, mod) { const x = b.x, y = b.y; b.vx = b.vy = 0; knock(b, h, t, 0, mod); if (Math.hypot(b.vx, b.vy) > 0.15 || Math.hypot(b.x - x, b.y - y) > 0.004) { b.st = 'roll'; b.roll = 8; b.cd = 0; } b.ev = b.ev.filter(e => e[0] !== 'wall'); }

// ---------- bots ----------
// how far every spot is from the cup, walking around walls and water and through the pads
const Q = 0.35;
export function field(h) {
  if (h.field) return h.field; const [x0, y0, x1, y1] = h.box, W = Math.ceil((x1 - x0) / Q) + 1, H = Math.ceil((y1 - y0) / Q) + 1, d = new Float32Array(W * H).fill(1e9), ok = new Uint8Array(W * H), at = (x, y) => clamp(Math.round((y - y0) / Q), 0, H - 1) * W + clamp(Math.round((x - x0) / Q), 0, W - 1);
  const fixed = solids({ obs: h.obs.filter(o => o.k === 'box' || o.k === 'post' || o.k === 'bump') }, 0, []);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + i * Q, y = y0 + j * Q; let o = h.sdf(x, y) < -0.12; for (const z of h.zones) if (z.k === 'water' && z.s(x, y) < 0.05) o = false; for (const s of fixed) { if (s.bar ? Math.hypot(x - s.x0, y - s.y0) < s.r + 0.1 : (() => { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return Math.abs(dx * c + dy * n) < s.w + 0.1 && Math.abs(-dx * n + dy * c) < s.h + 0.12; })()) o = false; } ok[j * W + i] = o ? 1 : 0; }
  const links = []; for (const p of h.pads) links.push(p.k === 'loop' ? [at(p.x0, p.y - 0.4), at(p.x1, p.y + 0.9)] : [at(p.x, p.y), at(...(typeof p.to === 'function' ? [0, p.to(0)[1]] : p.to))]);
  if (h.name === 'Chocolate River') links.push([at(0, 5.2), at(0, 11.9)]);
  const c = at(...h.cup); d[c] = 0; for (let pass = 0, ch = true; ch && pass < 400; pass++) { ch = false; const go = (i, j) => { const k = j * W + i; if (!ok[k] && k !== c) return; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const I = i + a, J = j + e; if ((!a && !e) || I < 0 || J < 0 || I >= W || J >= H) continue; const v = d[J * W + I] + Q * (a && e ? 1.414 : 1); if (v < d[k] - 1e-4) { d[k] = v; ch = true; } } }; if (pass & 1) for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) go(i, j); else for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) go(i, j); for (const [a, b] of links) if (d[b] + 1 < d[a]) { d[a] = d[b] + 1; ok[a] = 1; ch = true; } }
  return h.field = (x, y) => { const v = d[at(x, y)]; if (v < 1e8) return v; let m = 1e9; for (let a = -2; a < 3; a++) for (let e = -2; e < 3; e++) m = Math.min(m, d[at(x + a * Q, y + e * Q)]); return m < 1e8 ? m + 0.5 : 60; };
}
const GHOST = {};
export function simulate(h, from, a, p, t, mod, trace = null, max = 14) {
  const b = Object.assign(GHOST, newBall(h), { x: from.x, y: from.y, z: from.z, ev: [] }); putt(b, a, p); let lost = 0, k = 0;
  for (const N = max / DT; k < N && b.st !== 'rest' && b.st !== 'cup'; k++) { stepBall(b, h, t + k * DT, DT, mod); if (b.st === 'back') { lost = 1; break; } if (trace && k % 4 === 0) trace.push([b.x, b.y, b.z]); }
  return { cup: b.st === 'cup', lost, x: b.x, y: b.y, T: k * DT };
}
// looks for a good shot a little at a time: call next(ms) until it returns the shot { a, p }
export class Planner {
  constructor(h, ball, t, mod, level, rand) {
    Object.assign(this, { h, mod, t, level, rand, b: { x: ball.x, y: ball.y, z: ball.z }, f: field(h), k: 0, best: null, top: [] });
    const f0 = this.f0 = this.f(ball.x, ball.y), angs = new Set(); this.shots = [];
    // directions that get closer to the cup first, then all around for banked shots
    const dirs = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU; let g = 0; for (const r of [0.6, 1.2, 2, 3.2, 5, 7.5]) { const x = ball.x + Math.cos(a) * r, y = ball.y + Math.sin(a) * r; if (h.sdf(x, y) > -0.05) break; g = Math.max(g, f0 - this.f(x, y)); } return [a, g]; }).sort((p, q) => q[1] - p[1]);
    const cup = Math.atan2(h.cup[1] - ball.y, h.cup[0] - ball.x), D = Math.hypot(h.cup[1] - ball.y, h.cup[0] - ball.x), pw = D < 3 ? [0.22, 0.3, 0.38, 0.48] : [0.45, 0.6, 0.78, 1];
    for (const p of pw) this.shots.push([cup, p]); for (const p of pw) for (const q of [-0.05, 0.05]) this.shots.push([cup + q, p]);
    for (const [a] of dirs.slice(0, [0, 6, 8, 11, 14, 16][level])) for (const p of [0.3, ...pw.slice(-3)]) this.shots.push([a, p]);
  }
  score(a, p) { const r = simulate(this.h, this.b, a, p, this.t, this.mod), s = r.cup ? -5 + r.T * 0.02 + p : r.lost ? this.f0 + 2 : this.f(r.x, r.y); const o = { a, p, s, cup: r.cup }; this.top.push(o); this.top.sort((x, y) => x.s - y.s); this.top.length = Math.min(this.top.length, 3); this.best = this.top[0]; }
  next(ms = 6) {
    const end = performance.now() + ms, fine = [0, 0, 8, 16, 26, 40][this.level];
    while (performance.now() < end) { if (this.k < this.shots.length && !(this.best?.cup && this.k > 14)) this.score(...this.shots[this.k++]); else if ((this.fine = (this.fine || 0) + 1) <= fine && !(this.best?.cup && this.fine > 5)) { const o = this.top[Math.floor(this.rand() * this.top.length)], w = 1 - this.fine / (fine + 4); this.score(o.a + (this.rand() - 0.5) * 0.3 * w, clamp(o.p * (1 + (this.rand() - 0.5) * 0.3 * w), 0.06, 1)); } else return this.shot(); }
    return null;
  }
  shot() { const L = this.level, n = () => this.rand() + this.rand() - 1, o = this.best || { a: 0, p: 0.4 }; return { a: o.a + n() * [0, 0.13, 0.065, 0.03, 0.011, 0.002][L], p: clamp(o.p * (1 + n() * [0, 0.24, 0.14, 0.07, 0.025, 0.004][L]), 0.05, 1) }; }
}
