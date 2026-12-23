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
// ice: how worn each of ten lanes is, 0 (fresh) to 1. Worn ice runs faster and straighter
export const worn = (ice, x) => { if (!ice) return 0; const q = clamp((x + HALF) / (2 * HALF), 0, 1) * 9, i = Math.min(8, q | 0); return ice[i] + (ice[i + 1] - ice[i]) * (q - i); };
export function wear(ice, x, dt) { const q = clamp((x + HALF) / (2 * HALF), 0, 1) * 9; for (let i = 0; i < 10; i++) { const k = Math.max(0, 1 - Math.abs(q - i) / 1.6); if (k) ice[i] += (1 - ice[i]) * 0.0042 * k * dt; } }
export function slide(S, dt, sweep = 0, ev = null, ice = null) {
  let moving = false;
  for (const s of S) {
    if (!s.on) continue; const v = hyp(s.vx, s.vy); if (v === 0) continue; moving = true;
    const sw = s.live ? sweep : 0, w = worn(ice, s.x), n = Math.max(0, v - DECEL * (1 - 0.11 * sw) * (1 - 0.05 * w) * dt), m = (v + n) / 2 * dt, ux = s.vx / v, uy = s.vy / v;
    s.x += ux * m; s.y += uy * m; s.vx = ux * n; s.vy = uy * n;
    if (s.sp && n > 0) { const c = s.sp * CURL * (s.live ? 1 : 0.5) * (1 - 0.45 * sw) * (1 - 0.32 * w) * n / (n + 0.35) * dt; s.vx += uy * c; s.vy -= ux * c; s.a -= s.sp * 2.1 * Math.min(1, 0.25 + n) * dt; }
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
export function run(S, shot, dt = 1 / 50, sweep = 0, ice = null) {
  const T = S.filter(s => s.on).map(s => ({ ...s, vx: 0, vy: 0, live: false, hit: false, sp: 0 })); if (shot) T.push(stone(shot.id ?? 99, shot.t, shot.bx, shot.v, shot.sp)); let n = 0; const L = T[T.length - 1];
  if (shot) { let y0 = 9; for (const q of T) if (q !== L) y0 = Math.min(y0, q.y); const one = [L]; while (L.on && L.y < y0 - 1.1 && slide(one, 1 / 22, sweep, null, ice) && n++ < 400); }   // nothing in the way yet: bigger steps
  while (slide(T, dt, sweep, null, ice) && n++ < 1600); if (hogged(L)) { L.on = false; L.out = 'hog'; } return T;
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
// They open an end the way people do, then try guards, draws, freezes, takeouts and raises on the same ice and keep what works
// best with their own wobble, which depends on the level.
const LV = { 1: [0.44, 1.6], 2: [0.3, 1.1], 3: [0.2, 0.7], 4: [0.135, 0.42], 5: [0.085, 0.24] }, DEEP = { 1: [0, 0], 2: [0, 0], 3: [8, 10], 4: [10, 14], 5: [12, 18] };   // how many of the best shots are tried again, and how often
const drift = {}; // how far a clear stone has curled by the time it reaches y
function lateral(v, y) { const k = Math.round(v * 40) + ':' + Math.round(y * 10); if (drift[k] !== undefined) return drift[k]; const s = stone(0, 0, 0, v, 1), S = [s]; let n = 0; while (s.y < y && n++ < 1600) { const x = s.x; s.on = true; if (!slide(S, 1 / 50)) break; s.on = true; if (Math.abs(s.x) > 9) { s.x = x; break; } } return drift[k] = s.x; }
export const aimFor = (x, y, v, sp) => (x - sp * lateral(v, y)) * -START / (y - START);
// on worn ice: slide one down an empty sheet and correct the broom and the weight by the miss
function onIce(q, x, y, ice, draw) {
  let { bx, v } = q; for (let i = 0; i < 2; i++) { const s = stone(0, 0, bx, v, q.sp), S = [s]; let n = 0; while (n++ < 900 && (draw || s.y < y)) { s.on = true; if (!slide(S, 1 / 25, 0, null, ice)) break; } bx += (x - s.x) * -START / (s.y - START); if (draw) v += speedTo(y) - speedTo(s.y); } return { ...q, bx, v };
}
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());

// c: { left: stones still to come, ham: we have the last one, last: final end, diff: our lead before this end, ends: ends after this one }
function worth(S, me, c) {
  const q = count(S), s = q.t === null ? 0 : q.t === me ? q.n : -q.n;
  if (c.left === 0) { if (c.last) { const d = c.diff + s; return d > 0 ? 9 + d * 0.05 : d < 0 ? -9 + d * 0.05 : s > 0 ? -1 : s < 0 ? 1 : c.ham ? 1 : -1; } return s > 0 ? s - (c.ham && s === 1 ? 0.8 : 0.4) : s < 0 ? s + 0.4 : c.ham ? 0.45 : -0.45; }
  const f = 0.42 + 0.5 / (1 + c.left * 0.5), chase = clamp(-c.diff / (1 + (c.ends || 0)), -1, 1), early = c.left > 9 ? 2.4 : c.left > 5 ? 1.5 : 1;   // chase: behind wants stones in play, ahead wants them gone
  let v = c.last ? 3 * Math.tanh((c.diff + s * f) / 1.6) : s * f, house = [0, 0], line = 0;
  for (const a of S) if (a.on) { const m = a.t === me ? 1 : -1, d = far(a); if (inHouse(a)) { v += m * (0.34 - 0.13 * d); house[a.t]++; }
    else if (guard(a)) { const mid = Math.abs(a.x) < 0.7, wide = Math.abs(a.x) > 0.75 && Math.abs(a.x) < 1.7, close = clamp((a.y + 6.4) / 4.4, 0.3, 1); if (mid) line++; v += early * close * (mid ? c.ham ? -0.11 : 0.13 : wide ? c.ham ? 0.11 : -0.07 : 0) * (1 + 0.6 * chase * (c.ham ? 1 : 1)); } }
  if (c.ham && house[me] > 1) v += 0.16; if (!c.ham && house[1 - me] > 1) v -= 0.16;   // the hammer wants two
  v += chase * 0.05 * S.filter(a => a.on).length;
  // a counting stone hidden behind a guard is hard to remove
  for (const a of S) if (a.on && q.ids.includes(a.id) && S.some(g => g.on && g !== a && g.y < a.y - 0.6 && g.y > -6 && Math.abs(g.x - a.x) < 0.24)) v += (a.t === me ? 1 : -1) * 0.24;
  return v;
}
export class Brain {
  constructor(S, me, k, c, o, lv, rnd = Math.random, ice = null) { Object.assign(this, { S: S.filter(s => s.on), me, k, c, o, lv, rnd, ice, i: 0, stage: 0, sims: 0 }); const all = this.shots(this.S, me, c, lv > 2); this.list = (lv > 2 && !c.val && k < 8 && c.left > 5 && this.opening()) || all; }
  // the way real ends start: a centre guard without the hammer, a corner guard with it, then a draw behind one
  opening() {
    const { S, me, k, c } = this, p = this.rnd() * (this.lv === 5 ? 1.8 : 1) * (c.diff < 0 ? 0.8 : 1), j = k >> 1, lead = c.diff > 1, G = S.filter(guard), mid = G.filter(s => Math.abs(s.x) < 0.7), wide = G.filter(s => Math.abs(s.x) > 0.7), theirs = S.some(s => s.t !== me && inHouse(s)), L = [];
    const to = (x, y) => { for (const sp of [1, -1]) { let q = { bx: aimFor(x, y, speedTo(y), sp), v: speedTo(y), sp }; if (this.ice) q = onIce(q, x, y, this.ice, true); if (Math.abs(q.bx) < 2.7) L.push(q); } }, around = g => { for (const y of [-0.35, 0, 0.4]) to(g.x * (Math.abs(g.x) > 0.7 ? 0.9 : 0.6), y); };
    if (!c.ham) { if (j === 0 && p < (lead ? 0.25 : 0.72)) for (const y of [-2.9, -3.5, -4.2]) to((this.rnd() - 0.5) * 0.3, y); else if (j < 3 && mid.length && !theirs && p < 0.75) around(mid[0]); else if (j === 1 && !mid.length && !theirs && p < 0.4) for (const y of [-2.8, -3.6]) to(0, y); }
    else { if (j < 2 && !wide.length && p < (lead ? 0.12 : mid.length ? 0.35 : 0.55)) for (const x of [1.05, -1.05]) to(x, -3 - this.rnd() * 0.8); else if (j < 4 && wide.length && p < 0.55) around(wide[wide.length - 1]); else if (j < 3 && mid.length && !theirs && p < 0.6) around(mid[0]); }
    return L.length ? L : null;
  }
  shots(S, me, c, full) {
    const L = [], add = (x, y, v, hit) => { for (const sp of [1, -1]) { let q = { bx: aimFor(x, y, v, sp), v, sp, hit }; if (this.ice && full) q = onIce(q, x, y, this.ice, !hit); if (Math.abs(q.bx) < 2.7) L.push(q); } }, draw = (x, y) => add(x, y, speedTo(y) * 1.0006);
    for (const [x, y] of [[0, 0], [0, -0.45], [0.5, 0.1], [-0.5, 0.1], [0, 0.7], [1.05, -0.3], [-1.05, -0.3], [0.7, -0.95], [-0.7, -0.95]]) draw(x, y);
    if (c.left > 0) for (const [x, y] of [[0, -2.7], [0, -3.7], [0, -4.8], [1.1, -3], [-1.1, -3], [1.2, -4.3], [-1.2, -4.3]]) draw(x, y);
    for (const s of S) {
      if (guard(s) && s.y < -2.2) for (const x of [s.x, s.x * 0.5]) { draw(x, -0.3); draw(x, 0.35); }   // come around it
      if (s.t === me) { if (inHouse(s) && c.left > 1) draw(s.x * 0.97, Math.min(-2.5, s.y - 2.6)); if (full && s.y < -1) { const c0 = Math.sqrt(2 * DECEL * hyp(s.x, s.y)) / ((1 + E) / 2); for (const x of [-0.5, 0, 0.5]) add(s.x + x * R, s.y - 0.25, Math.sqrt(c0 * c0 + 2 * DECEL * (s.y - 2 * R - START)), 1); } continue; }   // bump one of ours into the middle
      if (s.y > -2.2) draw(s.x, s.y - 2 * R - 0.05); for (const v of full ? [7.3, 8.3, 10] : [8.3]) for (const f of full ? [-1.1, -0.5, 0, 0.5, 1.1] : [0]) add(s.x + f * R, s.y - 0.2, v, 1);
    }
    if (c.left > 0 && c.ham) L.push({ bx: 2.2, v: VMAX, sp: 1, hit: 1 });   // let one go by to keep the ice empty
    return L;
  }
  val(T) { return this.c.val ? this.c.val(T) : worth(T, this.me, this.c); }
  wobble(q, n = 1) { const [a, w] = LV[this.lv], v = q.v + (q.hit ? gauss(this.rnd) * w * 0.12 : (speedTo(1) - speedTo(0)) * w * gauss(this.rnd)) * n; return { ...q, bx: q.bx + gauss(this.rnd) * a * n, v }; }
  // call until it returns a shot; each call works for about ms milliseconds
  think(ms = 5) {
    const t = Date.now() + ms, L = this.list, [M, W] = DEEP[this.lv], foul = q => { const T = run(this.S, { ...q, t: this.me }, 1 / 45, 0, this.ice); this.sims++; return broke(this.S, T, this.me, this.k, this.o) ? null : T; };
    while (this.stage === 0 && Date.now() <= t) { if (this.i >= L.length) { L.sort((a, b) => b.w - a.w); const kinds = !M ? L : L.filter((q, i) => i < M || (q.v < speedTo(-2.2) && L.slice(0, i).filter(z => z.v < speedTo(-2.2)).length < 3)); this.top = kinds.slice(0, M ? M + 3 : 1); this.stage = M ? 1 : 2; this.i = 0; break; } const q = L[this.i++], T = foul(q); q.w = (T ? this.val(T) : this.val(this.S) - 0.3) + (this.lv < 3 ? this.rnd() * (3 - this.lv) * 0.7 : 0); }
    // each good shot again and again with this bot's own wobble: one that only works when perfect isn't a good one
    while (this.stage === 1 && Date.now() <= t) { if (this.i >= this.top.length * W) { this.top.sort((a, b) => b.r - a.r); this.stage = 2; break; } const q = this.top[this.i++ % this.top.length], T = foul(this.wobble(q, 0.9)); q.r = (q.r || 0) + (T ? this.val(T) : this.val(this.S) - 0.4) / W; }
    if (this.stage < 2) return null; const q = this.top[0], want = run(this.S, { ...q, t: this.me }, 1 / 50, 0, this.ice).map(s => [s.id, s.on, s.x, s.y]); return { ...this.wobble(q), want, perfect: q };
  }
}
// how far a layout is from the one that was planned
export const offPlan = (T, want) => want.reduce((a, [id, on, x, y]) => { const s = T.find(q => q.id === id); return a + (!s ? 1 : s.on !== on ? 1.2 : on ? Math.min(1.2, hyp(s.x - x, s.y - y)) : 0) * (id === 99 ? 1 : 0.8); }, 0);

// ---------- colours and the painted rings, shared by the 3D ice, the small map and the flat view ----------
export const PAL = [['Red', '#d92b35'], ['Yellow', '#f5b817'], ['Blue', '#2b62d9'], ['Green', '#1f9d57'], ['Orange', '#f07a1c'], ['Purple', '#8040c9'], ['Teal', '#16a5a8'], ['Pink', '#ef5a9d'], ['Black', '#2a2f36'], ['White', '#e9edf0']], ICE = '#dfeaef', RING = '#2f63cf', RED = '#d5343c', LINE = '#3c5a9c';

// one end of the sheet from above, tee at (0, 0), back line at the top; used on the ice and on the small map
export function paintEnd(g, s, X, Y, opts = {}) {   // s = pixels per metre, X/Y = where the tee goes
  const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X, Y, r * s, 0, 7); g.fill(); }, L = (x0, y0, x1, y1, w, c = LINE) => { g.strokeStyle = c; g.lineWidth = Math.max(opts.thin || 1, w * s); g.beginPath(); g.moveTo(X + x0 * s, Y - y0 * s); g.lineTo(X + x1 * s, Y - y1 * s); g.stroke(); };
  disc(HOUSE, RING); disc(FT8, '#f7fbfb'); disc(FT4, RED); disc(BTN, '#fbfdfd');
  L(-HALF, 0, HALF, 0, 0.03); L(-HALF, BACK, HALF, BACK, 0.03); L(0, 4, 0, -60, 0.03); L(-HALF, HOG, HALF, HOG, 0.1, '#33509a');
}

// ---------- the skills challenge: ten set shots, ten points each ----------
// lay: [0 yours or 1 theirs, x, y]; pts gets the stones afterwards (the thrown one last seen as live, id 99) and returns 0 to 10
const by = (d, full, none) => 10 * clamp((none - d) / (none - full), 0, 1), shot = T => T.find(s => s.id === 99), gone = (T, i) => !T.find(s => s.id === i + 1)?.on, at = (s, x, y) => s?.on ? hyp(s.x - x, s.y - y) : 9, still = (T, i, l) => { const s = T.find(q => q.id === i + 1); return !!s?.on && hyp(s.x - l[1], s.y - l[2]) < 0.06; };
export const SKILLS = [
  { n: 'Draw to the button', how: 'Stop it as close to the middle as you can', lay: [], pts: T => by(at(shot(T), 0, 0), 0.14, 1.9) },
  { n: 'Centre guard', how: 'Stop it on the line, short of the rings', lay: [], pts: T => { const s = shot(T); return s?.on && s.y < -HOUSE - R ? Math.min(by(Math.abs(s.x), 0.22, 1.2), by(Math.abs(s.y + 3.4), 1, 2.6)) : 0; } },
  { n: 'Takeout', how: 'Knock it out and stay in the rings', lay: [[1, 0.35, -0.4]], pts: T => gone(T, 0) ? inHouse(shot(T) || {}) ? 8 + by(at(shot(T), 0, 0), 0.5, 1.9) * 0.2 : 5 : shot(T)?.hit || !still(T, 0, [1, 0.35, -0.4]) ? 2 : 0 },
  { n: 'Come around', how: 'Curl in behind the guard', lay: [[1, 0, -3.1]], pts: T => { const s = shot(T), ok = still(T, 0, [1, 0, -3.1]); return Math.min(ok ? 10 : 3, by(at(s, 0, 0), 0.3, 1.9) * (s && Math.abs(s.x) < 0.3 ? 1 : 0.7)); } },
  { n: 'Freeze', how: 'Come to rest touching the front of their stone', lay: [[1, 0, 0]], pts: T => { const s = shot(T), o = T.find(q => q.id === 1); return s?.on && o?.on ? by(hyp(s.x - o.x, s.y - o.y) - 2 * R, 0.06, 1.4) * (s.y < o.y + 0.1 ? 1 : 0.5) : 0; } },
  { n: 'Hit and roll', how: 'Knock it out and roll into the four foot', lay: [[1, 0.95, -0.35]], pts: T => gone(T, 0) ? 4 + by(at(shot(T), 0, 0), FT4, 1.6) * 0.6 : 0 },
  { n: 'Raise', how: 'Bump your own guard onto the button', lay: [[0, 0, -2.6]], pts: T => by(at(T.find(q => q.id === 1), 0, 0), 0.25, 2.2) },
  { n: 'Double takeout', how: 'Knock both of them out', lay: [[1, -0.3, -0.3], [1, 0.32, 0.12]], pts: T => (gone(T, 0) ? 4 : 0) + (gone(T, 1) ? 4 : 0) + (gone(T, 0) && gone(T, 1) && inHouse(shot(T) || {}) ? 2 : 0) },
  { n: 'Through the port', how: 'Between the guards, and take out the stone behind', lay: [[1, -0.43, -3], [1, 0.43, -3], [1, 0, 0]], pts: T => gone(T, 2) ? still(T, 0, [1, -0.43, -3]) && still(T, 1, [1, 0.43, -3]) ? 10 : 5 : 0 },
  { n: 'Draw for the win', how: 'Finish closer to the middle than their stone', lay: [[1, 0.12, 0.42], [1, -0.7, -2.9]], pts: T => { const d = at(shot(T), 0, 0), o = at(T.find(q => q.id === 1), 0, 0); return d < o ? 10 : by(d, 0.44, 1.9) * 0.6; } },
];
