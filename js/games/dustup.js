// Dust Up: a maze chase for 1-6. You are a robot vacuum loose in a house at night: eat every crumb, stay away from the
// dust bunnies, grab a battery and suck them up instead. Clean-up: play as a team, three lives each, new house every
// level. Dust-off: two minutes, most points, turbo vacuums knock the others out. Bunny hunt: everyone takes a turn as
// the vacuum while the rest are the bunnies. Each person's own screen moves their character (so turning feels instant);
// the room checks the moves, runs the bunnies and bots and decides who caught whom. Rules live in dustup-core.js.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds, loopSound } from '../sfx.js';
import { fitCanvas } from '../rt.js';
import { World, Maze, Mover, W, H, DIRS, BUNNIES, vacSpeed, bunSpeed, RULES } from './dustup-core.js';

const MODES = { team: 'Clean-up', versus: 'Dust-off', hunt: 'Bunny hunt' };
const FURS = ['#b79bff', '#6fe3b0', '#f2c46b', '#6fa8ff', '#ff9e8a', '#e6e9f5'];
const STATES = ['pen', 'hunt', 'scared', 'gone'];

// ---------- the room ----------
function setup(p, o = {}) {
  const mode = p.length < 2 ? 'team' : MODES[o.mode] ? o.mode : 'team';
  const w = new World(p, { mode, seed: (Math.random() * 1e9) | 0 }), lv = typeof location === 'undefined' ? 0 : +new URLSearchParams(location.search).get('dulvl');   // testing aid: start at a later house
  if (lv > 1 && lv < 99) { w.lvl = lv | 0; w.begin(true); }
  return { p, w, t: 0, done: null };
}
function input(st, seat, i) { st.w.report(seat, +i.x, +i.y, i.d | 0, i.tr, i.e); }
function step(st, dt) { st.t += dt; for (let n = Math.max(1, Math.ceil(dt / 0.034)), k = 0; k < n && !st.w.done; k++) st.w.step(dt / n); st.done = st.w.done; }
const botInput = () => null;
const r2 = v => Math.round(v * 100) / 100, r3d = v => Math.round(v * 1000) / 1000;
function bits(a) { let s = ''; for (let i = 0; i < a.length; i += 4) s += ((a[i] || 0) | (a[i + 1] || 0) << 1 | (a[i + 2] || 0) << 2 | (a[i + 3] || 0) << 3).toString(16); return s; }
function snapshot(st) {
  const w = st.w, s = { t: r3d(st.t), m: w.mode, sd: w.maze.seed, l: w.lvl, r: w.round, ph: w.ph, pt: r2(w.pt), c: Math.ceil(w.clock), cr: bits(w.left), ba: w.batt.join(''), sn: w.snack > 0 ? 1 : 0, ev: w.events,
    v: w.v.map(v => [r3d(v.m.x), r3d(v.m.y), v.m.dir, v.alive ? 1 : 0, v.lives, v.score, r2(v.turbo), r2(v.down), r2(v.safe), v.ep, v.bunny]),
    b: w.b.map(b => [r3d(b.m.x), r3d(b.m.y), b.m.dir, STATES.indexOf(b.state), b.seat]) };
  if (st.done) s.done = st.done;
  return s;
}

// ---------- the screen ----------
const SOUNDS = ['dust-eat1', 'dust-eat2', 'dust-turbo', 'dust-suck1', 'dust-suck2', 'dust-down', 'dust-clear', 'dust-yum1', 'dust-yum2', 'dust-hum'], MIX = 0.5;
const snd = (n, vol = 1, rate = 1, fb) => { if (!playSound(n, { vol: vol * MIX, rate }) && fb) sfx(fb); };
const BEST = 'gn.dustup.best', loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch { return {}; } };
const KEYS = [{ ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 }, { KeyD: 0, KeyS: 1, KeyA: 2, KeyW: 3 }, { KeyL: 0, KeyK: 1, KeyJ: 2, KeyI: 3 }, { Numpad6: 0, Numpad5: 1, Numpad4: 2, Numpad8: 3 }];

function mountDust(el, ctx) {
  const wrap = h('div', { class: 'bf-wrap du-wrap' }), cv = h('canvas', { class: 'bf-cv' }), hud = h('div', { class: 'du-hud' }), big = h('div', { class: 'du-big' }), over = h('div', { class: 'bf-over' });
  wrap.append(cv, hud, big, over); el.append(wrap);
  const g = cv.getContext('2d'), resize = fitCanvas(cv, wrap, g, 2e6), ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  preloadSounds(SOUNDS);
  // who this screen steers: its own seat, or every person when they share one device
  const mine = ctx.mode === 'local' ? ctx.players.map((p, i) => i).filter(i => !ctx.players[i].bot) : [ctx.seat], couch = mine.length > 1;
  const auto = new URLSearchParams(location.search).has('dubot');   // testing aid: the game steers itself
  let r3 = null, dead = false, no3 = false;
  if (new URLSearchParams(location.search).has('du2d')) no3 = true;
  else import('./dustup3d.js').then(m => { if (dead) return; r3 = m.make3D(wrap, { coarse: matchMedia('(pointer: coarse)').matches, colors: COLORS, whole: couch }); if (!r3) no3 = true; else if (maze) load3(); }).catch(e => { no3 = true; console.warn('Dust Up 3D unavailable', e); });

  let snap = null, maze = null, mazeKey = '', shown = 0, gap = 0.04, last = performance.now(), lastEv = -1, lastSend = 0, eatK = 0, hum = null, overKey = '', hudKey = '', bigKey = '', newBest = false;
  const me = new Map(mine.map(i => [i, { mv: new Mover(0), ep: -1, wantAt: 0, held: -1 }])), track = [], eaten = new Map(), pops = [];
  let left = new Uint8Array(0);
  const load3 = () => { r3.build(maze, snap.l + snap.r); r3.tiles(maze.crumbs); for (let i = 0; i < left.length; i++) if (!left[i]) r3.crumb(i, false); };

  // ---- controls ----
  const steer = (i, d) => { const m = me.get(i); if (!m || d < 0) return; m.mv.want = d; m.wantAt = performance.now(); };
  const pad = code => { for (let k = 0; k < KEYS.length; k++) if (code in KEYS[k]) { const i = couch ? mine[k] : mine[0]; if (i != null && (couch || k < 2)) return [i, KEYS[k][code]]; } return null; };
  const kd = e => { const p = pad(e.code); if (!p) return; e.preventDefault(); if (!e.repeat) { steer(...p); me.get(p[0]).held = p[1]; } }, ku = e => { const p = pad(e.code); if (p && me.get(p[0]).held === p[1]) me.get(p[0]).held = -1; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  // swipe, and keep swiping without lifting: every bit of movement in a new direction steers again
  const touch = new Map();
  const pd = e => { if (e.target.closest('.bf-over.on')) return; const b = wrap.getBoundingClientRect(); touch.set(e.pointerId, { x: e.clientX, y: e.clientY, i: couch ? mine[e.clientX - b.left < b.width / 2 ? 0 : 1] : mine[0] }); };
  const pm = e => { const t = touch.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; const ax = Math.abs(dx), ay = Math.abs(dy); if (Math.max(ax, ay) < 11 || Math.max(ax, ay) < 1.25 * Math.min(ax, ay)) { if (Math.max(ax, ay) > 40) { t.x = e.clientX; t.y = e.clientY; } return; } steer(t.i, ax > ay ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3)); t.x = e.clientX; t.y = e.clientY; };
  const pu = e => touch.delete(e.pointerId);
  wrap.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);

  const pop = (x, y, text, color = '#fff', size = 16) => pops.push({ x, y, text, color, size, t: 0 });
  const say = (key, title, sub = '') => { if (bigKey === key) return; bigKey = key; big.replaceChildren(); big.classList.toggle('on', !!title); if (title) big.append(h('b', null, title), sub ? h('span', null, sub) : ''); };

  // ---- every frame ----
  let raf;
  const isBun = i => snap.v[i][10] >= 0;
  function own(now, dt) {
    for (const [i, m] of me) {
      const v = snap.v[i]; if (!v) continue;
      if (m.ep !== v[9]) { m.ep = v[9]; const x = Math.round(v[0]), y = Math.round(v[1]); m.mv.place(y * W + (x + W) % W, v[2]); m.mv.dir = -1; }
      const ease = Math.exp(-dt * 16); m.mv.jx *= ease; m.mv.jy *= ease;   // a late turn slides into the new corridor instead of jumping
      const b = isBun(i) ? snap.b[v[10]] : null; if (snap.ph !== 'play' || !v[3] || v[7] > 0 || (b && (b[3] === 0 || b[3] === 3))) continue;
      if (m.held >= 0 && m.mv.dir !== m.held) m.mv.want = m.held; else if (m.mv.want >= 0 && now - m.wantAt > 900) m.mv.want = -1;
      const sp = b ? bunSpeed(STATES[b[3]], snap.l, false) * 1.05 : vacSpeed(v[6] > 0, snap.l);
      m.mv.step(maze, sp * dt, { pen: !!b, at: t => {
        if (b) { if (maze.g[t] === 2) { const x = t % W; m.mv.want = (t / W | 0) === 11 ? (x < 10 ? 0 : x > 10 ? 2 : 3) : 3; } return; }
        const c = maze.crumbAt[t]; if (c >= 0 && left[c] && !eaten.has(c)) { eaten.set(c, now); r3?.crumb(c, false); snd(eatK++ % 2 ? 'dust-eat1' : 'dust-eat2', 0.5, 0.95 + (eatK % 4) * 0.04, 'tick'); if (Math.random() < 0.5) r3?.puff(t % W, t / W | 0, 1, 0xffd08a, { sp: 1, life: 0.3 }); }
        if (auto) m.mv.want = pilot(i, t);
      } });
      if (auto && m.mv.dir < 0) m.mv.want = pilot(i, m.mv.tile());
    }
    if (now - lastSend > 45 && snap.ph === 'play') { lastSend = now; for (const [i, m] of me) { const d = { x: r3d(m.mv.x), y: r3d(m.mv.y), d: m.mv.dir, tr: m.mv.trail.slice(-8), e: m.ep }; if (i !== ctx.seat && ctx.inputAs) ctx.inputAs(i, d); else ctx.input(d); } }
  }
  // the testing aid's simple driver: nearest crumb or battery not close to a hunting bunny
  function pilot(i, t) {
    const hs = snap.b.filter(b => b[3] === 1).map(b => maze.from(Math.round(b[1]) * W + (Math.round(b[0]) + W) % W)), dg = n => hs.reduce((a, f) => Math.min(a, f[n]), 99), first = new Map(), q = [], d = new Map([[t, 0]]); const nb = n => DIRS.map(([dx, dy], k) => [k, n % W + dx, (n / W | 0) + dy]).filter(([, x, y]) => maze.open(x, y)).map(([k, x, y]) => [k, y * W + (x + W) % W]);
    for (const [k, n] of nb(t)) if (dg(n) > 3) { first.set(n, k); d.set(n, 1); q.push(n); }
    for (let a = 0; a < q.length; a++) { const n = q[a], c = maze.crumbAt[n]; if ((c >= 0 && left[c] && !eaten.has(c)) || (maze.batteries.includes(n) && snap.ba[maze.batteries.indexOf(n)] === '1')) return first.get(n); for (const [, m] of nb(n)) if (!d.has(m) && dg(m) > d.get(n) + 3) { d.set(m, d.get(n) + 1); first.set(m, first.get(n)); q.push(m); } }
    let bd = -1, r = -1; for (const [k, n] of nb(t)) if (dg(n) > bd) { bd = dg(n); r = k; } return r;
  }
  // everyone else is drawn a moment in the past, between two known positions on the room's own clock, so an update that
  // arrives early or late does not make them stutter
  const glide = (kind, i, x, y) => { let b = track.length - 1; if (b < 1) return [x, y]; while (b > 1 && track[b - 1].t >= shown) b--; const A = track[b - 1], B = track[b], p = A[kind][i], n = B[kind][i]; if (!p || !n) return [x, y]; const dx = n[0] - p[0], dy = n[1] - p[1]; if (Math.abs(dx) + Math.abs(dy) > 2.5) return [n[0], n[1]]; const q = Math.max(0, Math.min(1.5, (shown - A.t) / Math.max(1e-3, B.t - A.t))); return [p[0] + dx * q, p[1] + dy * q]; };
  const clock = real => { const e = track[track.length - 1]; if (!e) return; const goal = e.t + Math.min(0.2, (performance.now() - e.at) / 1000) - gap * 1.25, off = goal - shown; shown = Math.abs(off) > 0.3 ? goal : shown + Math.max(0, real + off * Math.min(1, real * 5)); };
  function draw() {
    raf = requestAnimationFrame(draw); const now = performance.now(), real = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, real); last = now; if (!snap || !maze) return;
    own(now, real); clock(real); const lx = m => m.mv.x + m.mv.jx, ly = m => m.mv.y + m.mv.jy;
    const vac = [], bun = []; let ending = false;
    snap.v.forEach((v, i) => { if (v[10] >= 0 || (snap.m === 'hunt' && i !== snap.r)) return; const m = me.get(i), live = m && v[7] <= 0 && m.ep === v[9], [x, y] = live ? [lx(m), ly(m)] : glide('v', i, v[0], v[1]); if (v[6] > 0 && v[6] < 2) ending = true; vac.push({ i, x, y, dir: live ? m.mv.dir < 0 ? 1 : m.mv.dir : v[2], turbo: v[6], down: v[7], safe: v[8], alive: !!v[3], me: !!m, moving: snap.ph === 'play' && !(live && m.mv.stopped) }); });
    snap.b.forEach((b, k) => { const m = b[4] >= 0 ? me.get(b[4]) : null, live = m && (b[3] === 1 || b[3] === 2), [x, y] = live ? [lx(m), ly(m)] : glide('b', k, b[0], b[1]); bun.push({ k, x, y, dir: live ? m.mv.dir : b[2], state: STATES[b[3]], seat: b[4] }); });
    const k = cv.width / Math.max(1, wrap.clientWidth); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
    let P;
    if (r3) { r3.render({ now, dt, real, fill: left.length ? 1 - left.reduce((n, x) => n + x, 0) / left.length : 0, vac, bun, snackOn: !!snap.sn, battOn: [...snap.ba].map(Number), ending, clear: snap.ph === 'clear' }); P = r3.project; }
    else if (no3) P = flat(vac, bun, now); else return;
    // names over people's characters, and points floating up
    g.textAlign = 'center'; g.lineJoin = 'round'; const tag = (t, x, y, c, s = 13) => { g.font = `700 ${s}px Rajdhani`; g.lineWidth = 4; g.strokeStyle = '#000b'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    if (ctx.players.length > 1) { for (const v of vac) if (v.alive) { const [x, y] = P(v.x, v.y, 0.95); tag(v.me && !couch ? 'You' : ctx.players[v.i].name, x, y - 9, COLORS[v.i % COLORS.length]); } for (const b of bun) if (b.seat >= 0 && (b.state === 'hunt' || b.state === 'scared')) { const [x, y] = P(b.x, b.y, 1.15); tag(me.has(b.seat) && !couch ? 'You' : ctx.players[b.seat].name, x, y - 6, COLORS[b.seat % COLORS.length]); } }
    // bunnies past the edge of a phone screen: an arrow says where
    const ww = wrap.clientWidth; for (const b of bun) if (b.state === 'hunt' || b.state === 'scared') { const [x, y] = P(b.x, b.y, 0.4); if (x > 2 && x < ww - 2) continue; const s = x <= 2 ? 1 : -1, X = x <= 2 ? 5 : ww - 5; g.fillStyle = b.state === 'scared' ? '#f4f7ff' : FURS[b.k % 6]; g.strokeStyle = '#000b'; g.lineWidth = 3; g.beginPath(); g.moveTo(X, y); g.lineTo(X + s * 13, y - 9); g.lineTo(X + s * 13, y + 9); g.closePath(); g.stroke(); g.fill(); }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 1.1) { pops.splice(i, 1); continue; } const [x, y] = P(p.x, p.y, 0.8); g.globalAlpha = Math.min(1, (1.1 - p.t) * 3); tag(p.text, x, y - p.t * 34, p.color, p.size * (1 + Math.max(0, 0.16 - p.t) * 3)); g.globalAlpha = 1; }
    // motor hum follows whether you're moving and turbo
    if (!hum) hum = loopSound('dust-hum'); if (hum) { let v = 0, r = 1; for (const [i, m] of me) if (!isBun(i) && snap.ph === 'play' && snap.v[i][3] && snap.v[i][7] <= 0) { v = m.mv.stopped ? 0.1 : 0.2; if (snap.v[i][6] > 0) { v = 0.34; r = 1.35; } } hum.set(v * MIX, r); }
  }
  // the flat view, for devices without 3D
  function flat(vac, bun, now) {
    const w = wrap.clientWidth, hh = wrap.clientHeight, s = Math.min(w / W, (hh - 60) / H), ox = (w - s * W) / 2, oy = 50 + (hh - 60 - s * H) / 2, P = (x, y) => [ox + (x + 0.5) * s, oy + (y + 0.5) * s];
    g.fillStyle = '#0a1020'; g.fillRect(0, 0, w, hh); g.fillStyle = '#2b5f75'; for (let t = 0; t < W * H; t++) if (!maze.g[t]) g.fillRect(ox + (t % W) * s, oy + (t / W | 0) * s, s + 0.6, s + 0.6);
    const dot = (x, y, r, c) => { const [a, b] = P(x, y); g.fillStyle = c; g.beginPath(); g.arc(a, b, r * s, 0, 7); g.fill(); };
    maze.crumbs.forEach((t, i) => { if (left[i] && !eaten.has(i)) dot(t % W, t / W | 0, 0.1, '#ffd08a'); }); maze.batteries.forEach((t, i) => { if (snap.ba[i] === '1') dot(t % W, t / W | 0, 0.3, '#22c55e'); }); if (snap.sn) dot(10, 13, 0.34, '#c98a4b');
    for (const v of vac) if (v.alive) { dot(v.x, v.y, 0.46, COLORS[v.i % COLORS.length]); dot(v.x, v.y, 0.34, v.turbo > 0 ? '#fde047' : '#0b1120'); }
    for (const b of bun) if (b.state !== 'gone') { const c = b.state === 'scared' ? '#f4f7ff' : FURS[b.k % 6]; dot(b.x, b.y, 0.42, c); dot(b.x - 0.2, b.y - 0.48, 0.14, c); dot(b.x + 0.2, b.y - 0.48, 0.14, c); dot(b.x - 0.14, b.y - 0.05, 0.08, '#111'); dot(b.x + 0.14, b.y - 0.05, 0.08, '#111'); }
    return P;
  }

  // ---- what the room says happened ----
  function events(s) {
    for (const [id, k, a, b, c, x, y] of s.ev) {
      if (id <= lastEv) continue; const fresh = lastEv >= 0; lastEv = id; if (!fresh) continue; const at2 = i => { const m = me.get(i); return m && !isBun(i) ? [m.mv.x, m.mv.y] : [s.v[i][0], s.v[i][1]]; }, mineA = me.has(a) || couch;
      if (k === 'turbo') { snd('dust-turbo', me.has(a) ? 0.9 : 0.45, 1, 'power'); const [px, py] = at2(a); r3?.puff(px, py, 18, 0x4ade80); if (me.has(a)) { buzz(30); r3?.kick(0.25); } else if ([...me.keys()].some(isBun)) { pop(px, py, 'RUN!', '#fca5a5', 22); buzz(60); } }
      else if (k === 'suck') { snd(Math.random() < 0.5 ? 'dust-suck1' : 'dust-suck2', 0.9, 1, 'pop'); pop(x, y, `+${c}`, '#fde047', 22); r3?.puff(x, y, 34, [0xb79bff, 0x6fe3b0, 0xf2c46b, 0x6fa8ff, 0xff9e8a, 0xe6e9f5][b % 6], { to: () => at2(a), life: 0.55 }); r3?.kick(0.35); if (me.has(a)) buzz(40); }
      else if (k === 'down') { const [px, py] = at2(a); snd('dust-down', me.has(a) ? 1 : 0.5, 1, 'bad'); r3?.puff(px, py, 40, 0x9ca3af, { sp: 3 }); r3?.kick(me.has(a) ? 1 : 0.4); if (me.has(a)) buzz([80, 40, 120]); const who = b >= 100 ? ctx.players[b - 100]?.name : s.b[b]?.[4] >= 0 ? ctx.players[s.b[b][4]].name : BUNNIES[b]; pop(px, py, `Caught by ${who}`, '#fca5a5', 17); }
      else if (k === 'yum') { snd(Math.random() < 0.5 ? 'dust-yum1' : 'dust-yum2', 0.8, 1, 'ping'); pop(10, 13, `+${b}`, '#ff9ecb', 22); r3?.puff(10, 13, 14, 0xffc27a); }
      else if (k === 'life') { const [px, py] = at2(a); pop(px, py, 'EXTRA LIFE', '#a7f3d0', 20); sfx('win'); }
      else if (k === 'clear') { snd('dust-clear', 1, 1, 'win'); buzz([30, 40, 80]); for (let i = 0; i < 60; i++) r3?.puff(Math.random() * W, Math.random() * H, 2, COLORS[i % COLORS.length], { life: 1.2 }); }
      else if (k === 'round') { if (a) snd('dust-clear', 0.8, 1, 'win'); }
    }
  }
  function showHud(s) {
    const lives = v => '●'.repeat(Math.max(0, Math.min(5, v[4]))), best = loadBest().score || 0, key = JSON.stringify([s.m, s.l, s.r, s.m === 'team' ? 0 : s.c, s.v.map(v => [v[5], v[4], v[3], v[6] > 0])]); if (key === hudKey) return; hudKey = key;
    const mid = s.m === 'team' ? h('div', { class: 'du-mid' }, h('b', null, `Level ${s.l}`), best && ctx.players.length === 1 ? h('span', null, `Best ${best.toLocaleString()}`) : '') : h('div', { class: 'du-mid' + (s.c <= 10 ? ' hot' : '') }, h('b', null, `${s.c / 60 | 0}:${String(s.c % 60).padStart(2, '0')}`), h('span', null, s.m === 'hunt' ? `Round ${s.r + 1} of ${s.v.length}` : `House ${s.l}`));
    const chip = i => { const v = s.v[i]; return h('div', { class: 'du-chip' + (!v[3] ? ' out' : '') + (v[6] > 0 ? ' turbo' : '') + (me.has(i) ? ' me' : ''), style: { '--c': COLORS[i % COLORS.length] } }, h('i'), h('span', null, ctx.players.length === 1 ? 'Score' : ctx.players[i].name), h('b', null, v[5].toLocaleString()), s.m === 'team' ? h('em', null, lives(v)) : s.m === 'hunt' && i === s.r ? h('em', null, 'VACUUM') : ''); };
    const n = s.v.length, half = Math.ceil(n / 2); hud.replaceChildren(h('div', { class: 'du-side' }, s.v.map((_, i) => i).slice(0, half).map(chip)), mid, h('div', { class: 'du-side r' }, s.v.map((_, i) => i).slice(half).map(chip)));
  }
  function banner(s) {
    if (s.done) return say('', '');
    const rm = r3?.room()?.name || 'Ready';
    if (s.ph === 'ready') { if (s.m === 'hunt') { const v = me.has(s.r); return say(`rd${s.r}`, v ? 'You are the vacuum' : couch ? `${ctx.players[s.r].name} is the vacuum` : 'You are a dust bunny', v ? 'Eat crumbs. Survive the minute.' : `Catch ${ctx.players[s.r].name}. Run when it goes turbo.`); } return say(`rd${s.l}${rm}`, s.l === 1 ? 'Ready?' : `Level ${s.l}`, s.l > 1 ? rm : couch ? 'First player arrows, second WASD' : matchMedia('(pointer: coarse)').matches ? 'Swipe anywhere to steer' : 'Steer with the arrow keys or WASD'); }
    if (s.ph === 'clear') return say(`cl${s.l}${s.r}`, s.m === 'hunt' ? (s.c <= 0 ? `${ctx.players[s.r].name} survived!` : s.cr.replace(/0/g, '') ? `${ctx.players[s.r].name} got caught` : 'Spotless!') : 'Spotless!', s.m === 'hunt' ? `${s.v[s.r][5].toLocaleString()} points` : '+500');
    const all = mine.every(i => !s.v[i][3]); if (all && s.m === 'team') return say('watch', 'Out of lives', 'Watching the others');
    say('', '');
  }
  function card(s) {
    const d = s.done, key = d ? 'done' : ''; if (key === overKey) return; overKey = key; over.replaceChildren(); over.className = 'bf-over' + (key ? ' on' : ''); if (!key) return;
    const solo = ctx.players.length === 1; if (solo) { const b = loadBest(), sc = d.table[0].score; if (!b.score || sc > b.score) { newBest = true; try { localStorage.setItem(BEST, JSON.stringify({ score: sc, lvl: d.lvl })); } catch { } } snd('dust-down', 0.5, 0.8); } else snd('dust-clear', 0.9, 1, 'win');
    const win = d.w.includes(ctx.seat) && !couch, names = d.w.map(i => ctx.players[i].name).join(' & ');
    over.append(h('div', { class: 'bf-card' }, h('h2', null, solo ? 'Game over' : d.mode === 'team' ? `Reached level ${d.lvl}` : win ? 'You win!' : `${names} wins!`),
      solo ? h('div', { class: 'dr-score' }, d.table[0].score.toLocaleString()) : h('div', { class: 'bf-table' }, d.table.map((r, i) => h('div', { class: r.seat === ctx.seat ? 'me' : '' }, h('i', { style: { background: COLORS[r.seat % COLORS.length] } }), `${i + 1}. ${r.name}`, h('span', null, r.score.toLocaleString())))),
      solo ? h('p', { class: 'bf-best' }, newBest ? `New best! Level ${d.lvl}` : `Level ${d.lvl} · Best ${(loadBest().score || 0).toLocaleString()}`) : null,
      ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another round')));
  }
  raf = requestAnimationFrame(draw);
  return {
    update(s) {
      const now = performance.now();
      const key = `${s.sd}:${s.l}:${s.r}`; const fresh = key !== mazeKey; snap = s;
      if (fresh) { mazeKey = key; maze = new Maze(s.sd); eaten.clear(); track.length = 0; left = new Uint8Array(maze.crumbs.length).fill(1); if (r3) load3(); }
      const e = track[track.length - 1]; if (e && s.t < e.t) track.length = 0; if (!e || s.t > e.t) { if (e && s.t > e.t) gap += (Math.min(0.25, s.t - e.t) - gap) * 0.15; track.push({ t: s.t, at: now, v: s.v, b: s.b }); if (track.length > 12) track.shift(); }
      for (let i = 0; i < left.length; i++) { const on = (parseInt(s.cr[i >> 2], 16) >> (i & 3)) & 1; if (!on) { if (left[i]) { left[i] = 0; eaten.delete(i); r3?.crumb(i, false); } } else if (eaten.has(i) && now - eaten.get(i) > 1200) { eaten.delete(i); r3?.crumb(i, true); } }
      events(s); showHud(s); banner(s); card(s);
    },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); hum?.stop(); r3?.destroy(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); },
  };
}

export default {
  meta: { levels: true, couch: true, id: 'dustup', name: 'Dust Up', min: 1, max: 6, realtime: true, hz: 30, wide: true,
    blurb: 'You are a robot vacuum. Eat every crumb before the dust bunnies get you.',
    rules: 'Steer your vacuum through the house and eat every crumb. The dust bunnies are after you: <b>Fluff</b> comes straight at you, <b>Lint</b> cuts you off, <b>Mopsy</b> guards the batteries, and <b>Tumble</b> wanders until you are close, then sprints. Grab a <b>battery</b> to go turbo for a few seconds: the bunnies turn pale and you can suck them up for 100, 300, 700, then 1,500 points. Snacks show up by the dust pile twice per house. The tunnel at the sides takes you across; bunnies are slow in it. No two houses are the same.<br><br><b>Controls.</b> Swipe the way you want to go (you can keep your finger down), or arrow keys / WASD. Ask for a turn early, or just after the corner: it still counts. Sharing one computer: first person arrows, second WASD, third IJKL, fourth number pad 8456. Sharing one phone: left half and right half of the screen.<br><br><b>Modes.</b> <b>Clean-up</b>: together, three lives each, a new and faster house every time you finish one; extra life at 10,000. <b>Dust-off</b>: two minutes, most points wins; while turbo you can knock other vacuums out for 500. <b>Bunny hunt</b>: each player gets one minute as the vacuum while everyone else plays the bunnies (400 points for the catch). Solo is always Clean-up.',
    options: [{ key: 'mode', label: 'Mode', def: 'team', choices: [['Clean-up (co-op)', 'team'], ['Dust-off (versus)', 'versus'], ['Bunny hunt', 'hunt']] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountDust(el, ctx); },
};
