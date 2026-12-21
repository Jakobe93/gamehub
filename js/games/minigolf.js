// Mini Golf: 18 holes on floating islands, 1-6 players, everybody putting at once. Each person's own screen rolls their
// ball (so a putt feels instant); the room keeps the clock that moves the windmills, runs the bots' balls and keeps
// score. Rules, holes and physics live in minigolf-core.js, drawing in minigolf3d.js.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds } from '../sfx.js';
import { fitCanvas } from '../rt.js';
import { HOLES, WORLDS, MODS, DT, MAX_STROKES, BALL, newBall, putt, stepBall, field, solids, Planner, rng } from './minigolf-core.js';
import { paint } from './minigolf-paint.js';

const COURSES = { quick: [0, 2, 5, 7, 9, 11, 13, 14, 17], all: HOLES.map(x => x.id), sky: [0, 1, 2, 3, 4, 5], candy: [6, 7, 8, 9, 10, 11], neon: [12, 13, 14, 15, 16, 17] };
const INTRO = 4, LIMIT = 100, r3d = v => Math.round(v * 1000) / 1000;

// ---------- the room ----------
function setup(p, o = {}) {
  const url = typeof location === 'undefined' ? null : new URLSearchParams(location.search), only = +url?.get('mghole');   // testing aid: play one hole, or start late
  const order = only >= 1 && only <= 18 ? COURSES.all.slice(only - 1) : COURSES[o.course] || COURSES.quick, r = rng((Math.random() * 1e9) | 0), keys = Object.keys(MODS).slice(1); let last = '';
  const mods = order.map(() => { if (o.chaos !== 'on') return 'none'; let k; do k = keys[Math.floor(r() * keys.length)]; while (k === last); return last = k; });
  const st = { p, order, mods, n: -1, r, timed: !o.local && p.filter(x => !x.bot).length > 1, t: 0, T: 0, pl: p.map(x => ({ bot: !!x.bot, lv: x.level || 2, card: [] })), done: null }; next(st); return st;
}
function next(st) {
  st.n++; if (st.n >= st.order.length) { st.n--; const par = st.order.reduce((a, i) => a + HOLES[i].par, 0), table = st.pl.map((q, i) => ({ seat: i, name: st.p[i].name, score: q.card.reduce((a, b) => a + b, 0), card: q.card })).sort((a, b) => a.score - b.score); st.ph = 'done'; st.done = { w: table.filter(r => r.score === table[0].score).map(r => r.seat), table, par }; return; }
  st.ph = 'intro'; st.pt = INTRO; st.t = 0; st.sim = 0; st.lim = LIMIT; const H = HOLES[st.order[st.n]];
  st.pl.forEach((q, i) => { q.b = newBall(H); q.s = 0; q.fin = false; q.plan = null; q.wait = 0.8 + st.r() * 2.2 + i * 0.3; });
}
const mod = st => MODS[st.mods[st.n]], near = (st, x, y) => { const c = HOLES[st.order[st.n]].cup; return Math.hypot(x - c[0], y - c[1]) < 1.6; };
function finish(st, i, s) { const q = st.pl[i]; if (q.fin) return; q.fin = true; q.s = Math.min(MAX_STROKES, Math.max(1, s)); q.card[st.n] = q.s; }
function input(st, seat, i) {
  const q = st.pl[seat]; if (!q || q.bot || q.fin || st.ph !== 'play' || i.n !== st.n) return; const { x, y, z } = i, s = i.s | 0; if (![x, y, z].every(Number.isFinite) || s < q.s || s > MAX_STROKES || s > q.s + 3) return;
  q.s = s; q.b.x = Math.max(-20, Math.min(20, x)); q.b.y = Math.max(-10, Math.min(35, y)); q.b.z = Math.max(-8, Math.min(12, z)); q.b.st = i.g ? 'back' : 'roll';
  if (i.c && s > 0 && near(st, x, y)) finish(st, seat, s); else if (i.u && s >= MAX_STROKES) finish(st, seat, MAX_STROKES);
}
function step(st, dt) {
  st.T += dt; st.t += dt; const H = HOLES[st.order[st.n]], m = mod(st);
  if (st.ph === 'intro') { st.pt -= dt; if (st.pt <= 0) st.ph = 'play'; st.sim = st.t; return; }
  if (st.ph === 'score') { st.pt -= dt; if (st.pt <= 0) next(st); return; }
  if (st.ph !== 'play') return;
  st.pl.forEach((q, i) => { if (!q.bot || q.fin) return; const b = q.b;
    if (b.st === 'rest') { q.wait -= dt; if (q.s >= MAX_STROKES) return finish(st, i, MAX_STROKES); if (!q.plan && q.wait < 1.6) { q.at = st.t + Math.max(1.6, q.wait); q.plan = new Planner(H, b, q.at, m, q.lv, st.r); } if (q.plan && !q.shot) q.shot = q.plan.next(Math.max(2, 7 / st.pl.length)) || (st.t > q.at + 3 ? q.plan.shot() : null); if (q.shot && st.t >= q.at) { putt(b, q.shot.a, q.shot.p); q.s++; q.plan = q.shot = null; } } });
  for (let k = 0; st.sim + DT <= st.t && k < 60; k++) { for (const q of st.pl) if (q.bot && !q.fin) { const was = q.b.st; stepBall(q.b, H, st.sim, DT, m); q.b.ev.length = 0; if (was !== 'rest' && q.b.st === 'rest') q.wait = 1.7 + st.r() * 1.8; } st.sim += DT; } if (st.t - st.sim > 0.3) st.sim = st.t;
  st.pl.forEach((q, i) => { if (q.bot && !q.fin && q.b.st === 'cup') finish(st, i, q.s); });
  if (st.timed && (st.lim -= dt) <= 0) st.pl.forEach((q, i) => finish(st, i, Math.max(q.s + 1, H.par + 2)));
  if (st.pl.every(q => q.fin)) { st.ph = 'score'; st.pt = st.pl.length > 1 ? 6 : 4; }
}
function snapshot(st) { const s = { n: st.n, h: st.order[st.n], N: st.order.length, ph: st.ph, pt: r3d(st.pt), t: r3d(st.t), m: st.mods[st.n], lim: st.timed ? Math.ceil(st.lim) : 0, b: st.pl.map(q => [r3d(q.b.x), r3d(q.b.y), r3d(q.b.z), q.s, q.fin ? 1 : 0, q.b.st === 'back' ? 1 : 0]), c: st.pl.map(q => q.card), o: st.order }; if (st.done) s.done = st.done; return s; }

// ---------- the screen ----------
const SOUNDS = ['golf-putt1', 'golf-putt2', 'golf-cup1', 'golf-cup2', 'golf-wall1', 'golf-wall2', 'golf-boing1', 'golf-boing2', 'golf-warp', 'golf-boost', 'golf-cheer', 'splash', 'explosion'], MIX = 0.5;
const snd = (n, vol = 1, rate = 1, fb) => { if (!playSound(n, { vol: vol * MIX, rate }) && fb) sfx(fb); }, any = (n, k = 2) => n + (1 + Math.floor(Math.random() * k));
const BEST = 'gn.golf.best', loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch { return {}; } };
const word = (s, par) => s === 1 ? 'Hole in one!' : s >= MAX_STROKES ? 'Picked up' : ['Albatross!', 'Eagle!', 'Birdie!', 'Par', 'Bogey', 'Double bogey'][s - par + 3] || `${s} strokes`, rel = v => v === 0 ? 'E' : v > 0 ? `+${v}` : `${v}`;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

function mountGolf(el, ctx) {
  const wrap = h('div', { class: 'bf-wrap mg-wrap' }), cv = h('canvas', { class: 'bf-cv' }), hud = h('div', { class: 'du-hud mg-hud' }), foot = h('div', { class: 'mg-foot' }), big = h('div', { class: 'du-big mg-big' }), over = h('div', { class: 'bf-over' }); wrap.append(cv, hud, foot, big, over); el.append(wrap);
  const g = cv.getContext('2d'), resize = fitCanvas(cv, wrap, g, 2e6), ro = new ResizeObserver(resize); ro.observe(wrap); resize(); preloadSounds(SOUNDS);
  const q0 = new URLSearchParams(location.search), touchy = matchMedia('(pointer: coarse)').matches, mine = ctx.mode === 'local' ? ctx.players.map((p, i) => i).filter(i => !ctx.players[i].bot) : [ctx.seat], couch = mine.length > 1;
  let r3 = null, no3 = q0.has('mg2d'), dead = false; if (!no3) import('./minigolf3d.js').then(m => { if (dead) return; r3 = m.make3D(wrap, { coarse: touchy, colors: COLORS }); if (!r3) no3 = true; else if (H) r3.build(H); }).catch(e => { no3 = true; console.warn('Mini Golf 3D unavailable', e); });

  let snap = null, H = null, hn = -1, md = null, clock = 0, simT = 0, last = performance.now(), track = [], shown = 0, gap = 0.05, lastSend = 0, turn = mine[0], hudKey = '', overKey = '', bigKey = '', bigT = 0, flat = null, newBest = false, skipped = false, prevS = [];
  const me = new Map(), pops = [], cam = { yaw: Math.PI / 2, pitch: 0.62, dist: 7.5, user: 0, x: 0, y: 0, z: 0 }; const freshCam = () => { cam.pitch = 0.6; cam.dist = wrap.clientWidth < wrap.clientHeight ? 8.6 : 7.2; };
  const active = () => { const m = me.get(turn); return m && !m.fin ? m : null; }, ready = () => { const m = active(); return m && snap?.ph === 'play' && m.b.st === 'rest' && m.s < MAX_STROKES ? m : null; };
  // the way to go from here: a few steps along the shortest way to the cup
  const heading = (x, y) => { const f = field(H); if (Math.hypot(H.cup[0] - x, H.cup[1] - y) < 4) return Math.atan2(H.cup[1] - y, H.cup[0] - x); let a = x, b = y; for (let k = 0; k < 9; k++) { let bd = f(a, b), n = null; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2, u = a + Math.cos(t) * 0.55, v = b + Math.sin(t) * 0.55; if (H.sdf(u, v) > -0.1) continue; const d = f(u, v); if (d < bd - 0.05) { bd = d; n = [u, v]; } } if (!n) break; [a, b] = n; } return Math.hypot(a - x, b - y) < 0.4 ? Math.atan2(H.cup[1] - y, H.cup[0] - x) : Math.atan2(b - y, a - x); };
  let goal = Math.PI / 2;

  // ---- controls: pull back from the ball and let go; drag anywhere else to look around ----
  const pts = new Map(); let aim = null, orbit = null, pinch = 0, keyAim = null;
  const project = (x, y, z) => r3 ? r3.project(x, y, z) : flat ? flat.P(x, y) : [0, 0];
  const local = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = e => { if (e.target.closest('.bf-over.on, button')) return; const p = local(e); pts.set(e.pointerId, p); if (snap?.ph === 'intro') skipped = true; if (e.button === 2 || pts.size === 2) { aim = null; const [a, b] = [...pts.values()]; pinch = b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; orbit = { id: e.pointerId, p }; return; }
    const m = ready(); if (m) { const [x, y] = project(m.b.x, m.b.y, m.b.z + BALL); if (Math.hypot(p[0] - x, p[1] - y) < (touchy ? 88 : 64)) { aim = { id: e.pointerId, from: p, a: 0, p: 0 }; keyAim = null; return; } } orbit = { id: e.pointerId, p }; };
  const move = e => { const o = pts.get(e.pointerId); if (!o) return; const p = local(e); pts.set(e.pointerId, p); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.dist = clamp(cam.dist * pinch / Math.max(20, d), 3.5, 22); pinch = d; }
    if (aim?.id === e.pointerId) { const dx = p[0] - aim.from[0], dy = p[1] - aim.from[1], len = Math.hypot(dx, dy), full = Math.min(210, Math.min(wrap.clientWidth, wrap.clientHeight) * 0.42); aim.p = clamp((len - 10) / full, 0, 1); if (len > 6) { const yaw = r3 ? cam.yaw : Math.PI / 2; aim.a = yaw + Math.atan2(dx, dy); } }
    else if (orbit?.id === e.pointerId) { cam.yaw += (p[0] - o[0]) * 0.0062; cam.pitch = clamp(cam.pitch + (p[1] - o[1]) * 0.004, 0.22, 1.45); cam.user = performance.now(); } };
  const up = e => { if (!pts.delete(e.pointerId)) return; if (aim?.id === e.pointerId) { const a = aim; aim = null; if (e.type === 'pointerup' && a.p > 0.025) shoot(a.a, a.p); } if (orbit?.id === e.pointerId) orbit = null; if (pts.size < 2) pinch = 0; };
  const wheel = e => { cam.dist = clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), 3.5, 22); e.preventDefault(); }, ctxm = e => e.preventDefault();
  const kd = e => { const m = ready(); if (e.code === 'Escape' && (aim || keyAim)) { aim = keyAim = null; e.preventDefault(); return; } if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) return; e.preventDefault(); if (snap?.ph === 'intro' && !e.repeat) skipped = true; if (!m) return; keyAim ||= { a: cam.yaw, p: 0, hold: 0 }; if (e.code === 'Space') { if (!e.repeat) { keyAim.hold = performance.now(); } } else keyAim[e.code] = 1; };
  const ku = e => { if (!keyAim) return; if (e.code === 'Space' && keyAim.hold) { const k = keyAim; keyAim = null; if (ready() && k.p > 0.02) shoot(k.a, k.p); } else keyAim[e.code] = 0; };
  wrap.addEventListener('pointerdown', down); wrap.addEventListener('wheel', wheel, { passive: false }); wrap.addEventListener('contextmenu', ctxm); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  function shoot(a, p) { const m = ready(); if (!m) return; m.s++; putt(m.b, a, Math.max(0.03, p ** 1.15)); m.moved = true; snd(any('golf-putt'), 0.35 + p * 0.75, 0.95 + Math.random() * 0.1, 'tock'); buzz(12); send(true); }
  function send(now) { const t = performance.now(); if (!now && t - lastSend < 50) return; lastSend = t; for (const [i, m] of me) { if (m.done) continue; const b = m.b, d = { n: hn, x: r3d(b.x), y: r3d(b.y), z: r3d(b.z), s: m.s, c: b.st === 'cup' ? 1 : 0, g: b.st === 'back' ? 1 : 0, u: b.st === 'rest' && m.s >= MAX_STROKES ? 1 : 0 }; if (i !== ctx.seat && ctx.inputAs) ctx.inputAs(i, d); else ctx.input(d); } }

  const pop = (x, y, z, text, color = '#fff', size = 22) => pops.push({ x, y, z, text, color, size, t: 0 });
  const say = (key, title, sub = '', t = 0) => { if (bigKey === key) return; bigKey = key; bigT = t; big.replaceChildren(); big.classList.toggle('on', !!title); if (title) big.append(h('b', null, title), sub ? h('span', null, sub) : ''); };
  function events(i, m) { const b = m.b; for (const [k, a, c] of b.ev) {
    if (k === 'wall') { if (a > 0.5) snd(any('golf-wall'), clamp(a / 7, 0.08, 0.85), 0.94 + Math.random() * 0.12, 'tock'); } else if (k === 'land') { if (a > 1.6) { snd('golf-wall1', clamp(a / 9, 0.08, 0.5), 0.8); r3?.puff(b.x, b.y, b.z, 8, H.world === 'neon' ? 0x9d8bff : H.world === 'candy' ? 0xffd6ea : 0x9be08a, { sp: 1.2, up: 1.2, life: 0.4 }); } }
    else if (k === 'bump') { snd(any('golf-boing'), 0.7, 0.92 + Math.random() * 0.2, 'pop'); r3?.bump(H.obs.find(o => o.k === 'bump' && o.i === a)); r3?.puff(b.x, b.y, b.z + 0.2, 10, 0xffffff, { life: 0.4 }); }
    else if (k === 'boost') snd('golf-boost', 0.6, 1.1, 'power'); else if (k === 'loop') snd('golf-boost', 0.7, 0.85); else if (k === 'tele') { snd('golf-warp', 0.8, 1, 'zap'); r3?.puff(b.x, b.y, 0.1, 22, 0x9ff3ff, { up: 3 }); } else if (k === 'out') r3?.puff(b.x, b.y, 0.1, 22, 0x9ff3ff, { up: 3 });
    else if (k === 'jump') { snd('golf-boing2', 0.8, 0.8, 'pop'); r3?.puff(b.x, b.y, 0.1, 18, 0x7cff6b, { up: 3 }); } else if (k === 'cannon') { snd('golf-warp', 0.4, 0.7); setTimeout(() => { if (dead) return; snd('explosion', 0.75, 1.35, 'boom'); r3?.shake(1); r3?.bump(H.pads[0]); r3?.puff(b.x, b.y + 0.9, 1.4, 34, [0xffffff, 0xffd6ea, 0xffb3d1], { sp: 3, up: 2.4 }); buzz(60); }, 690); }
    else if (k === 'splash') { snd('splash', 0.7, 1.2, 'splash'); r3?.puff(a, c, 0, 34, H.world === 'candy' ? [0x8a4a24, 0xb87443] : [0xbfe9ff, 0x5cbcf0, 0xffffff], { sp: 1.6, up: 4 }); pop(a, c, 0.4, 'Splash!', '#bfe9ff'); buzz(40); } else if (k === 'lost') { pop(a, c, 0.2, 'Out!', '#fca5a5'); buzz(40); } else if (k === 'lip') { snd('golf-wall2', 0.5, 1.5); pop(b.x, b.y, 0.4, 'Too fast!', '#fde68a', 18); }
    else if (k === 'cup') { const ace = m.s === 1; snd(any('golf-cup'), 1, 1, 'win'); r3?.puff(H.cup[0], H.cup[1], H.ground(...H.cup) + 0.2, ace ? 150 : m.s <= H.par ? 60 : 24, [0xffd447, 0xff5d8f, 0x5dd3ff, 0x8be36b, 0xffffff], { sp: ace ? 3.4 : 2, up: ace ? 7 : 4.5, life: 1.3 }); if (m.s < H.par) setTimeout(() => dead || snd('golf-cheer', ace ? 1 : 0.55), 250); say(`cup${hn}:${i}`, word(m.s, H.par), couch ? ctx.players[i].name : m.s === 1 ? '' : `${m.s} strokes`, 2.4); buzz(ace ? [60, 40, 60, 40, 160] : [30, 40, 60]); m.fin = true; } } b.ev.length = 0; }

  // others are drawn a moment in the past, between two known positions
  const glide = i => { const n = snap.b[i]; let b = track.length - 1; if (b < 1) return n; while (b > 1 && track[b - 1].t >= shown) b--; const A = track[b - 1], B = track[b], p = A.b[i], q = B.b[i]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.2) return q; const k = clamp((shown - A.t) / Math.max(1e-3, B.t - A.t), 0, 1.3); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; };
  let raf;
  function draw() {
    raf = requestAnimationFrame(draw); const now = performance.now(), real = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, real); last = now; if (!snap || !H) return;
    // the hole's clock, the same on every screen, never running backwards
    const e = track[track.length - 1]; if (e) { const est = e.t + Math.min(0.25, (now - e.at) / 1000), off = est - clock; clock = Math.abs(off) > 0.4 ? est : clock + Math.max(0, real + off * Math.min(1, real * 3)); const to = est - gap * 1.25, o2 = to - shown; shown = Math.abs(o2) > 0.3 ? to : shown + Math.max(0, real + o2 * Math.min(1, real * 5)); }
    if (snap.ph === 'play' || snap.ph === 'score') { if (clock - simT > 0.3) simT = clock - 0.3; while (simT + DT <= clock) { for (const [i, m] of me) if (!m.done) { const was = m.b.st; stepBall(m.b, H, simT, DT, md); if (m.b.ev.length) events(i, m); if (was !== 'rest' && m.b.st === 'rest') rested(i, m); } simT += DT; } send(); } else simT = clock;
    if (keyAim) { const k = keyAim, sp = dt * 1.5; if (k.ArrowLeft) k.a += sp; if (k.ArrowRight) k.a -= sp; if (k.hold) { const q = (now - k.hold) / 1300 % 2; k.p = q < 1 ? q : 2 - q; } if (!ready()) keyAim = null; else cam.yaw += wrapA(k.a - cam.yaw) * Math.min(1, dt * 5); } if (aim && !ready()) aim = null;
    const list = snap.b.map((b, i) => { const m = me.get(i); if (m) { const v = m.b; return { i, x: v.x, y: v.y, z: v.st === 'cup' ? v.z - 0.2 : v.z, vis: v.st !== 'cup' && !(v.st === 'warp') && !(v.st === 'fly' && v.t < 0) && !m.done, ghost: couch && i !== turn && !m.done, me: 1 }; } const p = glide(i); return { i, x: p[0], y: p[1], z: p[2], vis: !b[4] && snap.ph !== 'done', ghost: true }; });
    // camera: fly from the cup back to the tee, then stay behind the ball
    const m = active(), f = m ? m.b : (() => { const o = snap.b.findIndex((b, i) => !b[4] && !me.has(i)); if (o >= 0) { const p = glide(o); return { x: p[0], y: p[1], z: p[2] }; } return { x: H.cup[0], y: H.cup[1], z: H.ground(...H.cup) }; })();
    let c; const intro = snap.ph === 'intro' && !skipped; if (intro) { const q = clamp((INTRO - snap.pt + (e ? Math.min(0.2, (now - e.at) / 1000) : 0) - 0.2) / (INTRO - 0.9), 0, 1), k = q * q * (3 - 2 * q), [x0, y0, x1, y1] = H.box, mid = Math.sin(k * Math.PI) * 0.7, X = H.cup[0] + (H.tee[0] - H.cup[0]) * k, Y = H.cup[1] + (H.tee[1] - H.cup[1]) * k; c = { x: X + ((x0 + x1) / 2 - X) * mid, y: Y + ((y0 + y1) / 2 - Y) * mid, z: 0, yaw: goal + (1 - k) * 2.4, pitch: 0.42 + 0.5 * mid + 0.18 * k, ahead: 0.05, dist: 6 + mid * Math.max(x1 - x0, y1 - y0) * 0.75 + k * (cam.dist - 6), ease: q < 0.03 ? 0 : 7 }; cam.yaw = goal; }
    else { const idle = now - cam.user > 2500 && !aim && !keyAim && !orbit; if (idle && m && m.b.st === 'rest') { const d = wrapA(goal - cam.yaw); if (m.moved !== false && Math.abs(d) > 0.01) cam.yaw += d * Math.min(1, dt * 3.4); else m.moved = false; } if (!m && !orbit && now - cam.user > 2500) cam.yaw += dt * 0.12; c = { x: f.x, y: f.y, z: Math.max(-1, f.z), yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist * (snap.ph === 'done' ? 1.5 : 1), ease: 9 }; }
    const k = cv.width / Math.max(1, wrap.clientWidth); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
    if (r3) r3.render({ now, dt, real, t: clock * (md?.t || 1), balls: list, cam: c, cupBig: md?.cup }); else if (no3) drawFlat(list); else return;
    overlay(now, dt, list); if (bigT > 0 && (bigT -= dt) <= 0) say('', '');
  }
  function rested(i, m) { cam.user = 0; m.moved = true; goal = heading(m.b.x, m.b.y); send(true); if (m.s >= MAX_STROKES) { m.fin = true; say(`up${hn}${i}`, 'Picked up', 'Ten strokes is the limit', 2.2); } if (couch) pass(i); }
  function pass(i) { const k = mine.indexOf(i); for (let q = 1; q <= mine.length; q++) { const n = mine[(k + q) % mine.length], m = me.get(n); if (m && !m.fin) { if (n === turn && q < mine.length) break; const chg = n !== turn; turn = n; goal = heading(m.b.x, m.b.y); m.moved = true; if (chg) say(`turn${hn}:${n}:${m.s}`, `${ctx.players[n].name}'s putt`, m.s ? `Stroke ${m.s + 1}` : '', 1.5); return; } } }
  const tag = (t, x, y, c, s = 13) => { g.font = `700 ${s}px Rajdhani`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#000b'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
  function overlay(now, dt, list) {
    if (ctx.players.length > 1) for (const b of list) if (b.vis && !(b.me && !couch)) { const [x, y, on = true] = project(b.x, b.y, b.z + 0.5); if (on) tag(ctx.players[b.i].name, x, y, COLORS[b.i % COLORS.length], 12); }
    const m = ready(), A = aim && aim.p > 0.005 ? aim : keyAim; if (m) { const b = m.b, [x, y] = project(b.x, b.y, b.z + BALL); if (!A) { const q = (now / 900) % 1; g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 14 + q * 24, 0, 7); g.stroke(); }
      if (A) { // where it starts: dots to the first wall and a little past it
        const p = A.p, hue = 130 - 130 * p, col = `hsl(${hue} 95% 60%)`; let px = b.x, py = b.y, dx = Math.cos(A.a), dy = Math.sin(A.a), left = 1.6 + p * 7.5, hit = 0, n = 0; g.fillStyle = col; while (left > 0 && hit < 2) { px += dx * 0.1; py += dy * 0.1; left -= hit ? 0.2 : 0.1; if (H.rail && H.sdf(px, py) > -BALL) { const e = 0.03, nx = H.sdf(px + e, py) - H.sdf(px - e, py), ny = H.sdf(px, py + e) - H.sdf(px, py - e), l = Math.hypot(nx, ny) || 1, v = (dx * nx + dy * ny) / l; dx -= 2 * v * nx / l; dy -= 2 * v * ny / l; hit++; px += dx * 0.1; py += dy * 0.1; } if (n++ % 4 === 3) { const [u, w, on = true] = project(px, py, H.ground(px, py) + 0.06); if (on) { g.globalAlpha = clamp(left / 2.5, 0.12, 0.95); g.beginPath(); g.arc(u, w, 3.4, 0, 7); g.fill(); } } } g.globalAlpha = 1;
        const [tx, ty] = project(b.x + Math.cos(A.a) * (0.7 + p * 1.5), b.y + Math.sin(A.a) * (0.7 + p * 1.5), b.z + 0.1), L = Math.hypot(tx - x, ty - y) || 1, ux = (tx - x) / L, uy = (ty - y) / L, w = 5 + p * 5; g.fillStyle = col; g.strokeStyle = '#000a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + ux * 12 - uy * w * 0.5, y + uy * 12 + ux * w * 0.5); g.lineTo(tx - ux * 12 - uy * w, ty - uy * 12 + ux * w); g.lineTo(tx - ux * 14 - uy * w * 2.1, ty - uy * 14 + ux * w * 2.1); g.lineTo(tx + ux * 4, ty + uy * 4); g.lineTo(tx - ux * 14 + uy * w * 2.1, ty - uy * 14 - ux * w * 2.1); g.lineTo(tx - ux * 12 + uy * w, ty - uy * 12 - ux * w); g.lineTo(x + ux * 12 + uy * w * 0.5, y + uy * 12 - ux * w * 0.5); g.closePath(); g.stroke(); g.fill();
        const W = Math.min(260, wrap.clientWidth * 0.6), X = (wrap.clientWidth - W) / 2, Y = wrap.clientHeight - 58; g.fillStyle = '#070b16cc'; g.beginPath(); g.roundRect(X - 6, Y - 6, W + 12, 22, 8); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(X, Y, Math.max(4, W * p), 10, 5); g.fill(); } }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 1.3) { pops.splice(i, 1); continue; } const [x, y] = project(p.x, p.y, p.z); g.globalAlpha = Math.min(1, (1.3 - p.t) * 3); tag(p.text, clamp(x, 70, wrap.clientWidth - 70), Math.max(84, y - p.t * 40), p.color, p.size); g.globalAlpha = 1; }
  }
  // the flat view, for devices without 3D
  function drawFlat(list) {
    const w = wrap.clientWidth, hh = wrap.clientHeight, [x0, y0, x1, y1] = H.box, s = Math.min((w - 20) / (x1 - x0), (hh - 130) / (y1 - y0)), ox = (w - s * (x1 - x0)) / 2, oy = 62 + (hh - 130 - s * (y1 - y0)) / 2; if (!flat || flat.H !== H) flat = { H, im: paint(H, 24) }; flat.P = (x, y) => [ox + (x - x0) * s, oy + (y1 - y) * s]; const P = flat.P; g.fillStyle = { sky: '#8fd0ff', candy: '#ffc9e4', neon: '#0d0726' }[H.world]; g.fillRect(0, 0, w, hh); g.drawImage(flat.im, ox, oy, s * (x1 - x0), s * (y1 - y0));
    for (const o of solids(H, clock * (md?.t || 1), [])) { g.fillStyle = g.strokeStyle = o.blade ? '#fff' : '#e5486d'; if (o.bar) { g.lineCap = 'round'; g.lineWidth = o.r * 2 * s; g.beginPath(); g.moveTo(...P(o.x0, o.y0)); g.lineTo(P(o.x1, o.y1)[0] + 0.01, P(o.x1, o.y1)[1]); g.stroke(); } else { g.save(); g.translate(...P(o.x, o.y)); g.rotate(-o.a); g.fillRect(-o.w * s, -o.h * s, o.w * 2 * s, o.h * 2 * s); g.restore(); } }
    for (const o of H.pads) { const [x, y] = P(o.x ?? o.x0, o.y); g.strokeStyle = '#35f0ff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, (o.r || 0.5) * s, 0, 7); g.stroke(); }
    for (const b of list) if (b.vis) { const [x, y] = P(b.x, b.y); g.fillStyle = '#0006'; g.beginPath(); g.arc(x, y, 0.2 * s, 0, 7); g.fill(); g.fillStyle = COLORS[b.i % COLORS.length]; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - b.z * s * 0.5, Math.max(5, 0.19 * s), 0, 7); g.fill(); g.stroke(); }
  }

  // ---- scores ----
  const total = i => { const c = snap.c[i], k = c.filter(v => v).length; return { sum: c.reduce((a, b) => a + (b || 0), 0), par: c.reduce((a, b, j) => a + (b ? HOLES[snap.o[j]].par : 0), 0), k }; };
  function showHud(s) {
    const st = i => me.get(i) ? me.get(i).s : s.b[i][3], key = JSON.stringify([s.n, s.ph === 'play' ? s.lim : -1, turn, s.b.map((b, i) => [st(i), b[4]]), s.c]); if (key === hudKey) return; hudKey = key;
    const chip = i => { const t = total(i), fin = s.b[i][4]; return h('div', { class: 'du-chip' + (me.has(i) && (!couch || i === turn) ? ' me' : '') + (fin ? ' fin' : ''), style: { '--c': COLORS[i % COLORS.length] } }, h('span', null, ctx.players.length === 1 ? 'Strokes' : ctx.players[i].name), h('b', null, String(st(i))), h('em', null, t.k ? rel(t.sum - t.par) : 'E')); }, half = Math.ceil(s.b.length / 2), hot = s.lim && s.lim <= 20 && s.ph === 'play';
    hud.replaceChildren(h('div', { class: 'du-side' }, s.b.map((_, i) => i).slice(0, half).map(chip)), h('div', { class: 'du-mid' + (hot ? ' hot' : '') }, h('b', null, `Hole ${s.n + 1}`), h('span', null, `Par ${H.par}` + (s.lim && s.ph === 'play' && s.lim <= 45 ? ` · ${s.lim}s` : ''))), h('div', { class: 'du-side r' }, s.b.map((_, i) => i).slice(half).map(chip)));
  }
  function card(s) {
    const key = s.ph === 'score' ? `s${s.n}` : s.done ? 'done' : ''; if (key === overKey) return; if (key[0] === 's' && !overKey && bigT > 0.6) { return; } overKey = key; over.replaceChildren(); over.className = 'bf-over' + (key ? ' on' : ''); if (!key) return; say('', '');
    const rows = s.b.map((_, i) => ({ i, ...total(i), now: s.c[i][s.n] })).sort((a, b) => a.sum - b.sum), solo = rows.length === 1, dot = i => h('i', { style: { background: COLORS[i % COLORS.length] } });
    if (!s.done) { over.classList.add('mg-between'); over.append(h('div', { class: 'bf-card' }, h('h2', null, solo ? word(rows[0].now, H.par) : `Hole ${s.n + 1}`), h('p', { class: 'muted' }, `${H.name} · Par ${H.par}`), h('div', { class: 'bf-table mg-table' }, rows.map(r => h('div', { class: me.has(r.i) ? 'me' : '' }, dot(r.i), ctx.players[r.i].name, h('u', null, solo ? `${r.now} strokes` : word(r.now, H.par)), h('span', null, rel(r.sum - r.par))))), h('p', { class: 'muted small' }, s.n + 1 < s.N ? `Next: ${HOLES[s.o[s.n + 1]].name}` : 'Last hole done'))); return; }
    const d = s.done, bk = s.o.join(), best = loadBest(); if (solo && s.m === 'none') { const b = best[bk]; if (!b || d.table[0].score < b) { newBest = true; best[bk] = d.table[0].score; try { localStorage.setItem(BEST, JSON.stringify(best)); } catch { } } } snd('golf-cheer', 0.9, 1, 'win');
    const win = d.w.includes(ctx.seat) && !couch, names = d.w.map(i => ctx.players[i].name).join(' & ');
    over.append(h('div', { class: 'bf-card mg-final' }, h('h2', null, solo ? `${d.table[0].score} strokes` : win ? 'You win!' : `${names} wins!`), h('p', { class: 'muted' }, solo ? `${rel(d.table[0].score - d.par)} for ${s.N} holes` + (newBest ? ' · New best!' : best[bk] ? ` · Best ${best[bk]}` : '') : `${s.N} holes, par ${d.par}`),
      h('div', { class: 'mg-scroll' }, h('table', { class: 'mg-card' }, h('tr', null, h('th', null, 'Hole'), s.o.map((_, k) => h('th', null, String(k + 1))), h('th', null, 'Total')), h('tr', { class: 'par' }, h('td', null, 'Par'), s.o.map(o => h('td', null, String(HOLES[o].par))), h('td', null, String(d.par))), d.table.map(r => h('tr', { class: r.seat === ctx.seat ? 'me' : '' }, h('td', null, dot(r.seat), r.name), s.o.map((o, k) => h('td', { class: r.card[k] === 1 ? 'ace' : r.card[k] < HOLES[o].par ? 'under' : r.card[k] > HOLES[o].par ? 'over' : '' }, String(r.card[k]))), h('td', { class: 'tot' }, `${r.score} (${rel(r.score - d.par)})`))))),
      ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another round')));
  }
  function banner(s) {
    if (s.ph === 'intro') { foot.textContent = ''; return say(`in${s.n}`, H.name, [`${WORLDS[H.world]} · Par ${H.par}`, md?.name].filter(Boolean).join(' · ')); } if (bigKey === `in${s.n}`) { say('', ''); if (couch) say(`first${s.n}`, `${ctx.players[turn].name} goes first`, '', 1.5); }
    const m = active(), t = s.ph !== 'play' ? '' : !m ? (s.b.some(b => !b[4]) ? 'Watching the others finish' : '') : m.s === 0 && m.b.st === 'rest' ? (H.tip || (touchy ? 'Pull back from the ball and let go' : 'Pull back from the ball and let go, or arrows and hold space')) : md?.name || ''; if (foot.textContent !== t) foot.textContent = t;
  }
  raf = requestAnimationFrame(draw);
  const api = {
    update(s) {
      const now = performance.now(), fresh = s.n !== hn || (snap && s.t < snap.t - 1); snap = s;
      if (fresh) { hn = s.n; H = HOLES[s.h]; md = MODS[s.m]; track = []; clock = simT = shown = s.t; me.clear(); aim = keyAim = null; skipped = false; prevS = []; for (const i of mine) me.set(i, { b: newBall(H), s: 0, fin: false, done: false, moved: true }); turn = mine[s.n % mine.length]; goal = heading(...H.tee); cam.yaw = goal; cam.user = 0; freshCam(); if (r3) r3.build(H); if (s.ph !== 'intro') s.b.forEach((b, i) => { const m = me.get(i); if (m && b[3]) { m.s = b[3]; m.b.x = m.b.lx = b[0]; m.b.y = m.b.ly = b[1]; m.b.z = b[2]; } }); }
      const e = track[track.length - 1]; if (!e || s.t > e.t) { if (e) gap += (Math.min(0.25, s.t - e.t) - gap) * 0.15; track.push({ t: s.t, at: now, b: s.b }); if (track.length > 12) track.shift(); }
      s.b.forEach((b, i) => { const m = me.get(i), p = prevS[i]; if (m) { if (b[4] && !m.done) { if (!m.fin && !couch) say(`time${hn}`, "Time's up", '', 1.6); m.done = m.fin = true; if (couch && turn === i) pass(i); } } else if (p) { if (b[3] > p[0]) snd(any('golf-putt'), 0.16); if (b[4] && !p[1]) { snd(any('golf-cup'), 0.3); const [x, y] = H.cup; pop(x, y, H.ground(x, y) + 1, `${ctx.players[i].name}: ${word(b[3], H.par)}`, COLORS[i % COLORS.length], 16); if (b[3] === 1) snd('golf-cheer', 0.5); } } prevS[i] = [b[3], b[4]]; });
      showHud(s); banner(s); card(s);
    },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); r3?.destroy(); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
  };
  if (q0.has('mgdebug')) window.MG = { api, get s() { return { snap, me, H, cam, clock, turn }; }, shoot, project };   // testing aid
  return api;
}

export default {
  meta: { levels: true, couch: true, id: 'minigolf', name: 'Mini Golf', min: 1, max: 6, realtime: true, hz: 20, wide: true,
    blurb: 'Eighteen wild holes on floating islands. Everybody putts at once.',
    rules: 'Get your ball in the cup in as few strokes as you can. Everyone plays the hole at the same time and balls pass through each other. <b>Pull back from your ball</b> like a slingshot and let go: the further back, the harder the putt. Drag anywhere else to look around, pinch or scroll to zoom. On a keyboard, left and right aim, hold space for power and let go. Escape cancels a putt.<br><br>Rails bounce you back. In the water or off the edge, you putt again from where you were. Come in too fast and the ball jumps the cup. Ten strokes is the limit on a hole. In an online game each hole has a time limit.<br><br><b>The course.</b> Sky Garden has a windmill, a pond and a loop. Candy Kingdom has gumdrop bumpers, a river of chocolate and a cannon. Neon Orbit has boost pads, moons that pull your ball, wormholes and a black hole. <b>Chaos</b> gives every hole a surprise, like low gravity, frozen greens or a giant cup.<br><br>Sharing one device: take turns, one putt each. Lowest total wins.',
    options: [{ key: 'course', label: 'Course', def: 'quick', choices: [['Quick 9', 'quick'], ['Full 18', 'all'], ['Sky Garden', 'sky'], ['Candy Kingdom', 'candy'], ['Neon Orbit', 'neon']] }, { key: 'chaos', label: 'Chaos', def: 'off', choices: [['Off', 'off'], ['On', 'on']] }] },
  setup, input, step, snapshot, botInput: () => null,
  mount(el, ctx) { return mountGolf(el, ctx); },
};
