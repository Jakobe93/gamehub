// Curling rules and ice. Metres on a real sheet: the far tee is (0, 0), x is right, y grows away from the thrower, so
// stones start near y = -34.7 and slide up to 0. The host runs every stone; screens only draw what it sends. Time runs
// a little over twice as fast as real curling, so a draw takes about ten seconds.
export const R = 0.1455, HALF = 2.375, HOG = -6.401, BACK = 1.829, HOUSE = 1.829, FT8 = 1.219, FT4 = 0.61, BTN = 0.152, START = -34.747, NEAR_HOG = -28.346, DT = 1 / 120;
const DECEL = 0.65, CURL = 0.051, E = 0.9, VMAX = 11.2, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- weight ----------
// The first 70% of the meter sets where a stone would stop, from short of the hog line to through the house; the rest is takeout weight.
export const KNEE = 0.7, stopAt = p => -9 + 11.2 * Math.min(p, KNEE) / KNEE, speedTo = y => Math.sqrt(2 * DECEL * Math.max(0.1, y - START)), powerTo = y => (y + 9) / 11.2 * KNEE;
export const speedOf = p => p <= KNEE ? speedTo(stopAt(p)) : speedTo(stopAt(KNEE)) + (p - KNEE) / (1 - KNEE) * (VMAX - speedTo(stopAt(KNEE)));
export const powerOf = v => { const k = speedTo(stopAt(KNEE)); return v <= k ? powerTo(v * v / 2 / DECEL + START) : KNEE + (v - k) / (VMAX - k) * (1 - KNEE); };

export const stone = (id, t, bx, v, sp) => { const l = hyp(bx, START); return { id, t, x: 0, y: START, vx: v * bx / l, vy: v * -START / l, sp, a: 0, on: true, live: true, hit: false }; };
// one small step for every stone. sweep 0..1 acts on the stone being delivered; ev collects knocks
export function slide(S, dt, sweep = 0, ev = null) {
  let moving = false;
  for (const s of S) {
    if (!s.on) continue; const v = hyp(s.vx, s.vy); if (v === 0) continue; moving = true;
    const sw = s.live ? sweep : 0, n = Math.max(0, v - DECEL * (1 - 0.11 * sw) * dt), m = (v + n) / 2 * dt, ux = s.vx / v, uy = s.vy / v;
    s.x += ux * m; s.y += uy * m; s.vx = ux * n; s.vy = uy * n;
    if (s.sp && n > 0) { const c = s.sp * CURL * (s.live ? 1 : 0.5) * (1 - 0.45 * sw) * n / (n + 0.35) * dt; s.vx += uy * c; s.vy -= ux * c; s.a -= s.sp * 2.1 * Math.min(1, 0.25 + n) * dt; }
  }
  if (!moving) return false;
  for (let i = 0; i < S.length; i++) { const a = S[i]; if (!a.on) continue; for (let j = i + 1; j < S.length; j++) {
    const b = S[j]; if (!b.on || !(a.vx || a.vy || b.vx || b.vy)) continue; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue; const k = rel * (1 + E) / 2; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; a.hit = b.hit = true;
    if (!a.live) a.sp = clamp((a.sp || 0) + rel * 0.04, -0.6, 0.6); if (!b.live) b.sp = clamp((b.sp || 0) - rel * 0.04, -0.6, 0.6); if (ev && rel > 0.02) ev.push(['hit', Math.round(rel * 100) / 100, (a.x + b.x) / 2, (a.y + b.y) / 2]);
  } }
  for (const s of S) if (s.on) { const w = Math.abs(s.x) + R > HALF ? 'side' : s.y - R > BACK ? 'back' : null; if (w) { s.on = false; s.out = w; } }
  return true;
}
// a delivered stone has to get past the far hog line, unless it hit something on the way
export const hogged = s => s.on && s.live && !s.hit && s.y - R <= HOG;
export function run(S, shot, dt = 1 / 50, sweep = 0) {
  const T = S.filter(s => s.on).map(s => ({ ...s, vx: 0, vy: 0, live: false, hit: false, sp: 0 })); if (shot) T.push(stone(shot.id ?? 99, shot.t, shot.bx, shot.v, shot.sp)); let n = 0; while (slide(T, dt, sweep) && n++ < 1600); const L = T[T.length - 1]; if (hogged(L)) { L.on = false; L.out = 'hog'; } return T;
}

// ---------- counting ----------
const far = s => hyp(s.x, s.y);
export const inHouse = s => s.on && far(s) <= HOUSE + R, guard = s => s.on && s.y > HOG && s.y < 0 && !inHouse(s);
// { t: who counts (null for a blank), n: how many, ids }
export function count(S) {
  const h = S.filter(inHouse).sort((a, b) => far(a) - far(b)); if (!h.length) return { t: null, n: 0, ids: [] };
  const t = h[0].t, ids = []; for (const s of h) { if (s.t !== t) break; ids.push(s.id); } return { t, n: ids.length, ids };
}
// the guard rules, checked once everything has stopped: returns the reason a shot is taken back, or null
export function broke(before, after, t, k, o) {
  if (k >= o.fgz && !(o.tick && k < 5)) return null; const now = id => after.find(s => s.id === id);
  for (const b of before) if (b.t !== t && guard(b)) { const a = now(b.id); if (k < o.fgz && !a?.on) return 'guard'; if (o.tick && k < 5 && Math.abs(b.x) < R && !(a?.on && Math.abs(a.x) < R)) return 'tick'; }
  return null;
}

// ---------- bots ----------
// They try draws, guards, freezes and takeouts on the same ice, score what is left lying, then throw with a wobble that depends on the level.
const LV = { 1: [0.44, 1.6], 2: [0.3, 1.1], 3: [0.2, 0.75], 4: [0.11, 0.42], 5: [0.05, 0.2] };
const drift = {}; // how far a clear stone has curled by the time it reaches y
function lateral(v, y) { const k = Math.round(v * 40) + ':' + Math.round(y * 10); if (drift[k] !== undefined) return drift[k]; const s = stone(0, 0, 0, v, 1), S = [s]; let n = 0; while (s.y < y && n++ < 1600) { const x = s.x; s.on = true; if (!slide(S, 1 / 50)) break; s.on = true; if (Math.abs(s.x) > 9) { s.x = x; break; } } return drift[k] = s.x; }
export const aimFor = (x, y, v, sp) => (x - sp * lateral(v, y)) * -START / (y - START);
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());

function worth(S, me, c) {   // c: { left, ham (we have the last stone), last (final end), diff (our lead before this end) }
  const q = count(S), s = q.t === null ? 0 : q.t === me ? q.n : -q.n;
  if (c.left === 0) { if (c.last) { const d = c.diff + s; return d > 0 ? 9 + d * 0.05 : d < 0 ? -9 + d * 0.05 : c.ham === (s > 0) && s ? -1 : s < 0 ? 1 : c.ham ? 1 : -1; } return s > 0 ? s - (c.ham && s === 1 ? 0.75 : 0.45) : s < 0 ? s + 0.45 : c.ham ? 0.5 : -0.5; }
  let v = s * (0.42 + 0.5 / (1 + c.left * 0.5)); const best = [9, 9];
  for (const a of S) if (a.on) { const m = a.t === me ? 1 : -1, d = far(a); if (inHouse(a)) { v += m * (0.34 - 0.13 * d); best[a.t] = Math.min(best[a.t], d); } else if (guard(a)) { const mid = Math.abs(a.x) < 0.75; const early = c.left > 9 ? 4.5 : 1; v += early * m * (c.ham === (a.t === me) ? mid ? -0.03 : 0.12 : mid ? 0.15 : 0.03); } }
  // a counting stone hidden behind a guard is hard to remove
  for (const a of S) if (a.on && q.ids.includes(a.id) && S.some(g => g.on && g !== a && g.y < a.y - 0.6 && Math.abs(g.x - a.x) < 0.24)) v += (a.t === me ? 1 : -1) * 0.22;
  return v;
}
export class Brain {
  constructor(S, me, k, c, o, lv, rnd = Math.random) {
    Object.assign(this, { S: S.filter(s => s.on), me, k, c, o, lv, rnd, best: null, i: 0, stage: 0 }); const L = this.list = [], add = (x, y, v, hit) => { for (const sp of [1, -1]) { const bx = aimFor(x, y, v, sp); if (Math.abs(bx) < 2.7) L.push({ bx, v, sp, hit }); } };
    const draw = (x, y) => add(x, y, speedTo(y) * 1.0006);
    for (const [x, y] of [[0, 0], [0, -0.45], [0.5, 0.1], [-0.5, 0.1], [0, 0.7], [1.05, -0.3], [-1.05, -0.3], [0.7, -0.95], [-0.7, -0.95]]) draw(x, y);
    if (c.left > 0) for (const [x, y] of [[0, -3.1], [0, -4.3], [1.15, -3.4], [-1.15, -3.4]]) draw(x, y);
    for (const s of this.S) { if (s.t === me) { if (inHouse(s) && c.left > 1) draw(s.x * 0.97, Math.min(-2.5, s.y - 2.6)); if (lv > 3 && s.y < -1) for (const v of [7.2, 7.7]) add(s.x, s.y - 0.25, v, 1); continue; }
      if (s.y > -2.2) draw(s.x, s.y - 2 * R - 0.05); for (const v of lv > 2 ? [7.3, 8.3, 10] : [8.3]) for (const f of lv > 2 ? [-1.1, -0.5, 0, 0.5, 1.1] : [0]) add(s.x + f * R, s.y - 0.2, v, 1); }
    if (c.left > 0 && c.ham) L.push({ bx: 2.2, v: VMAX, sp: 1, hit: 1 });   // let one go by to keep the ice empty
  }
  wobble(q, n = 1) { const [a, w] = LV[this.lv], v = q.v + (q.hit ? gauss(this.rnd) * w * 0.12 : (speedTo(1) - speedTo(0)) * w * gauss(this.rnd)) * n; return { ...q, bx: q.bx + gauss(this.rnd) * a * n, v }; }
  judge(q) { const T = run(this.S, { ...q, t: this.me }); return broke(this.S, T, this.me, this.k, this.o) ? worth(this.S, this.me, this.c) - 0.3 : worth(T, this.me, this.c); }
  // call until it returns a shot; each call works for about ms milliseconds
  think(ms = 5) {
    const t = Date.now() + ms, L = this.list;
    while (this.stage === 0 && Date.now() <= t) { if (this.i >= L.length) { L.sort((a, b) => b.w - a.w); this.top = L.slice(0, this.lv > 2 ? 9 : 3); this.stage = 1; this.i = 0; break; } const q = L[this.i++]; q.w = this.judge(q) + (this.lv < 3 ? this.rnd() * (3 - this.lv) * 0.7 : 0); }
    // the likeliest shots again with this bot's own wobble: a shot that only works when perfect isn't a good one
    const N = this.lv > 2 ? 10 : 0; while (this.stage === 1 && Date.now() <= t) { if (this.i >= this.top.length * N) { this.top.sort((a, b) => (b.r ?? b.w) - (a.r ?? a.w)); this.stage = 2; break; } const q = this.top[this.i++ % this.top.length]; q.r = (q.r ?? q.w / N) + this.judge(this.wobble(q, 0.8)) / N; }
    if (this.stage < 2) return null; const q = this.top[0], want = run(this.S, { ...q, t: this.me }).map(s => [s.id, s.on, s.x, s.y]); return { ...this.wobble(q), want, perfect: q };
  }
}
// how far a layout is from the one that was planned
export const offPlan = (T, want) => want.reduce((a, [id, on, x, y]) => { const s = T.find(q => q.id === id); return a + (!s ? 1 : s.on !== on ? 1.2 : on ? Math.min(1.2, hyp(s.x - x, s.y - y)) : 0) * (id === 99 ? 1 : 0.8); }, 0);

// ---------- colours and the painted rings, shared by the 3D ice, the small map and the flat view ----------
export const COL = ['#d92b35', '#f5b817'], ICE = '#dfeaef', RING = '#2f63cf', RED = '#d5343c', LINE = '#3c5a9c';

// one end of the sheet from above, tee at (0, 0), back line at the top; used on the ice and on the small map
export function paintEnd(g, s, X, Y, opts = {}) {   // s = pixels per metre, X/Y = where the tee goes
  const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X, Y, r * s, 0, 7); g.fill(); }, L = (x0, y0, x1, y1, w, c = LINE) => { g.strokeStyle = c; g.lineWidth = Math.max(opts.thin || 1, w * s); g.beginPath(); g.moveTo(X + x0 * s, Y - y0 * s); g.lineTo(X + x1 * s, Y - y1 * s); g.stroke(); };
  disc(HOUSE, RING); disc(FT8, '#f7fbfb'); disc(FT4, RED); disc(BTN, '#fbfdfd');
  L(-HALF, 0, HALF, 0, 0.03); L(-HALF, BACK, HALF, BACK, 0.03); L(0, 4, 0, -60, 0.03); L(-HALF, HOG, HALF, HOG, 0.1, '#33509a');
}
