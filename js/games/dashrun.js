// Dash Run: a three-lane runner for 1-6. Swipe to change lanes, jump and slide through temple ruins and a metro rail
// yard; every 1000 m a boss stands on the track ahead and throws attacks at marked lanes. Everyone runs the same course
// (same seed) on their own screen and sees the others as ghosts; the room keeps the scores and runs the bots.
// Rules live in dashrun-core.js.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds, loopSound } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { Course, Runner, botMove, rng, LANE_W, SEG, speedAt, worldAt } from './dashrun-core.js';

// ---------- the room ----------
function setup(p, o = {}) {
  const world = ['mix', 'temple', 'metro'].includes(o.world) ? o.world : 'mix', seed = (Math.random() * 2 ** 31) | 0;
  const st = { p, seed, world, t: 0, done: null, rows: p.map(pl => ({ d: 0, score: 0, coins: 0, alive: true, lane: 0, y: 0, sl: 0, time: 0, bot: !!pl.bot, level: pl.level || 2, at: 0 })) };
  st.course = new Course(seed, world);
  st.bots = p.map((pl, i) => pl.bot ? Object.assign(new Runner(st.course), { rand: rng(seed + i * 101), wait: 3 }) : null);
  return st;
}
function input(st, seat, i) {
  const r = st.rows[seat]; if (!r || st.done || !r.alive) return;
  if (typeof i.d === 'number' && isFinite(i.d)) { const max = r.d + 34 * Math.max(0.1, st.t - r.at) + 6; r.d = Math.max(r.d, Math.min(max, i.d)); r.at = st.t; }
  if (typeof i.sc === 'number') r.score = Math.max(0, Math.min(i.sc | 0, Math.round(r.d * 2.2 + 50000)));
  if (typeof i.co === 'number') r.coins = Math.max(0, i.co | 0);
  if (typeof i.ln === 'number') r.lane = Math.max(-1, Math.min(1, Math.round(i.ln)));
  if (typeof i.y === 'number') r.y = Math.max(0, Math.min(4, i.y));
  r.sl = i.sl ? 1 : 0;
  if (i.over) { r.alive = false; r.time = st.t; }
}
function step(st, dt) {
  if (st.done) return;
  st.t += dt;
  st.bots.forEach((b, i) => {
    const r = st.rows[i]; if (!b || !r.alive) return;
    if (b.wait > 0) { b.wait -= dt; return; }
    for (let n = 0; n < 6; n++) { const m = botMove(b, r.level, b.rand); if (m) b.input(m); b.step(dt / 6); if (!b.alive) break; }
    b.events = [];
    Object.assign(r, { d: b.d, score: Math.floor(b.score), coins: b.coins, lane: b.lane, y: b.y, sl: b.slide > 0 ? 1 : 0 });
    if (!b.alive) { r.alive = false; r.time = st.t; }
  });
  if (st.rows.some(r => r.alive)) return;
  const table = st.rows.map((r, i) => ({ seat: i, name: st.p[i].name, score: r.score, d: Math.floor(r.d), coins: r.coins })).sort((a, b) => b.score - a.score);
  st.done = { w: [table[0].seat], table };
}
const botInput = () => null;
function snapshot(st, seat) {
  const s = { seed: st.seed, world: st.world, t: Math.round(st.t * 10) / 10, rows: st.rows.map(r => [Math.round(r.d * 10) / 10, r.score, r.coins, r.alive ? 1 : 0, r.lane, Math.round(r.y * 10) / 10, r.sl]) };
  if (st.done) s.done = st.done;
  return s;
}

// ---------- the screen ----------
const ART = {};
const img = p => { if (!ART[p]) { const im = new Image(); im.src = asset(`assets/runner/${p}`); ART[p] = im; } return ART[p]; };
const ok = im => im && im.complete && im.naturalWidth > 0;
const SHADED = {};
const shaded = p => {   // the wall texture with its shade baked in, so each column is one draw
  if (SHADED[p]) return SHADED[p]; const im = img(p); if (!ok(im)) return null;
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, 0, c.width, c.height); c.naturalWidth = c.width; c.naturalHeight = c.height; c.complete = true;
  return SHADED[p] = c;
};
const SPR = {   // width in metres of each billboard
  log: 2.1, fire: 2.1, beam: 2.2, block: 1.5, hurdle: 2.1, sign: 2.2, train: 2.1, bin: 1.9,
  boulder: 2.7, rock: 2.4, crate: 2.3, coin: 0.55, magnet: 0.75, shield: 0.8, boots: 0.8, x2: 0.8,
  palm: 2.6, pillar: 1.2, jaguar: 1.4, lamp: 0.55, pallets: 1.7, signal: 0.5,
};
const FILE = { log: 't-log', fire: 't-fire', beam: 't-beam', block: 't-block', hurdle: 'm-hurdle', sign: 'm-sign', train: 'm-train', bin: 'm-bin',
  boulder: 'b-boulder', rock: 'b-rock', crate: 'b-crate', orb: 'b-orb', coin: 'p-coin', magnet: 'p-magnet', shield: 'p-shield', boots: 'p-boots', x2: 'p-x2',
  palm: 's-palm', pillar: 's-pillar', jaguar: 's-jaguar', lamp: 's-lamp', pallets: 's-pallets', signal: 's-signal' };
const PROPS = { temple: ['palm', 'pillar', 'palm', 'jaguar'], metro: ['lamp', 'signal', 'lamp', 'pallets'] };
const HAZE = { temple: '233,192,143', metro: '217,143,122' }, WALK = { temple: '#4a4a2c', metro: '#3d3a3a' };
const POWER_NAME = { magnet: 'MAGNET', shield: 'SHIELD', boots: 'SPRING BOOTS', x2: 'DOUBLE' };
const SOUNDS = ['run-steps', 'run-coin', 'run-coin2', 'run-jump', 'run-slide', 'run-power', 'run-crash', 'run-roar', 'run-alarm', 'run-roll', 'run-laser', 'run-slam', 'run-win', 'run-warn'];
const MIX = 0.5;
const snd = (name, vol = 1, rate = 1, fallback) => { if (!playSound(name, { vol: vol * MIX, rate }) && fallback) sfx(fallback); };
const BEST = 'gn.dashrun.best';
const loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch { return {}; } };
const CAM_D = 5, WALL_X = 4.6, WALK_X = 3.3, WALL_H = 4.6, BOSS_Z = 44, BOSS_H = 28, FAR = 90;

function mountDash(el, ctx) {
  const wrap = h('div', { class: 'bf-wrap dr-wrap' });
  const cv = h('canvas', { class: 'bf-cv' });
  const over = h('div', { class: 'bf-over' });
  wrap.append(cv, over); el.append(wrap);
  const g = cv.getContext('2d');
  // the 3D view loads in the background; the flat view draws until it's ready, or for good where WebGL is missing
  let r3 = null, labels = [];
  if (!new URLSearchParams(location.search).has('dr2d')) import('./dashrun3d.js').then(m => m.make3D(wrap, { coarse: matchMedia('(pointer: coarse)').matches })).then(r => { if (r) r3 = r; }).catch(e => console.warn('Dash Run 3D unavailable', e));
  const resize = fitCanvas(cv, wrap, g, 1.2e6);
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const seat = ctx.seat;
  preloadSounds(SOUNDS);
  for (const f of Object.values(FILE)) img(f + '.png');
  for (const f of ['run-run1', 'run-run2', 'run-jump', 'run-slide', 'c-golem', 'c-robot']) img(f + '.png');
  for (const w of ['temple', 'metro']) for (const f of ['sky', 'ground', 'wall']) img(`${f}-${w}.jpg`);

  let room = null, course = null, rn = null, startAt = 0, lastReport = 0, finished = 0, crashAt = 0, shake = 0, streak = 0, streakT = 0;
  let steps = null, autopilot = 0, botRand = rng(7), cam = 0, skyMix = 0, banner = null;
  const heard = new Set(), fx = [];

  // ---- controls: swipe, or arrows / WASD / space ----
  const act = a => { if (rn && rn.alive && performance.now() >= startAt && !finished) rn.input(a); };
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide' };
  const kd = e => { const a = KEY[e.code]; if (!a) return; e.preventDefault(); if (!e.repeat) act(a); };
  window.addEventListener('keydown', kd);
  let sw = null;
  const pd = e => { if (e.target.closest('.bf-over.on')) return; sw = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false }; e.preventDefault(); };
  const pm = e => {
    if (!sw || sw.id !== e.pointerId || sw.done) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y, m = Math.max(24, Math.min(60, wrap.clientWidth * 0.06));
    if (Math.abs(dx) < m && Math.abs(dy) < m) return;
    sw.done = true; act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'slide'));
  };
  const pu = e => { if (sw && sw.id === e.pointerId) { if (!sw.done && e.pointerType === 'mouse') act('jump'); sw = null; } };
  cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);

  // ---- camera ----
  let V = null;
  const view = () => {
    const W = wrap.clientWidth, H = wrap.clientHeight;
    const F = Math.min(1.05 * W, 1.1 * H) * CAM_D / 6.6;
    const camH = Math.max(2.2, Math.min(7, 0.42 * H * CAM_D / F)), feet = 0.86 * H, hY = feet - camH * F / CAM_D;
    V = { W, H, F, camH, hY };
  };
  // world point (x metres across, y metres up, z metres along the course) to the screen
  const P = (x, y, z) => { const zc = z - (rn.d - CAM_D); if (zc < 0.35) return null; const s = V.F / zc; return [V.W / 2 + (x - cam) * s, V.hY + (V.camH - y) * s, s, zc]; };
  const billboard = (file, x, z, wM, y = 0, alpha = 1, rot = 0, sx = 1) => {
    const im = img(file + '.png'); if (!ok(im)) return;
    const p = P(x, y, z); if (!p || p[3] > FAR) return;
    const w = wM * p[2], hh = w * im.naturalHeight / im.naturalWidth;
    const fog = Math.max(0, (p[3] - 55) / (FAR - 55));
    g.globalAlpha = alpha * (1 - fog * 0.85);
    if (rot || sx !== 1) { g.save(); g.translate(p[0], p[1] - hh / 2); g.rotate(rot); g.scale(sx, 1); g.drawImage(im, -w / 2, -hh / 2, w, hh); g.restore(); }
    else g.drawImage(im, p[0] - w / 2, p[1] - hh, w, hh);
    g.globalAlpha = 1;
    return [p[0], p[1] - hh, w, hh];
  };

  // ---- drawing ----
  let raf, last = performance.now();
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (cv.width < 2 || !rn) return;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    view(); const k = cv.width / wrap.clientWidth, { W, H, F, camH, hY } = V;
    if (!(W > 10)) return;
    // run
    if (rn.alive && now >= startAt && !finished) { const n = Math.ceil(dt / 0.009); for (let i = 0; i < n; i++) { if (autopilot) { const m = botMove(rn, autopilot, botRand); if (m) rn.input(m); } rn.step(dt / n); if (!rn.alive) break; } handle(now); }
    if (!rn.alive && !finished && now - crashAt > 1100) finish();
    if (now - lastReport > 120) report();
    cam += (rn.x * LANE_W * 0.55 - cam) * Math.min(1, dt * 6);
    const w0 = worldAt(rn.d, course.mode), w1 = worldAt(rn.d + 120, course.mode);
    skyMix += ((w1 === 'metro' ? 1 : 0) - skyMix) * Math.min(1, dt * 1.2);
    shake = Math.max(0, shake - dt * 2.2);
    if (r3) {
      labels = r3.render({ rn, course, rows: room?.rows || [], seat, players: ctx.players, now, shake, crashAt }).labels;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
      g.textAlign = 'center'; g.font = '700 14px Rajdhani';
      for (const l of labels) { g.lineWidth = 3; g.strokeStyle = '#000a'; g.strokeText(l.name, l.x, l.y); g.fillStyle = COLORS[l.i % COLORS.length]; g.fillText(l.name, l.x, l.y); }
      drawFx(dt); hud(now, course.bossNear(rn.d)); return;
    }
    g.setTransform(k, 0, 0, k, shake ? (Math.random() - 0.5) * shake * 12 * k : 0, shake ? (Math.random() - 0.5) * shake * 12 * k : 0);
    // sky, crossfading between the worlds
    for (const [w, a] of [['temple', 1 - skyMix], ['metro', skyMix]]) {
      if (a < 0.01) continue; const im = img(`sky-${w}.jpg`); if (!ok(im)) continue;
      const sc = Math.max(W / im.naturalWidth, (hY + 40) / (im.naturalHeight * 0.72)), iw = im.naturalWidth * sc, ih = im.naturalHeight * sc;
      g.globalAlpha = a; g.drawImage(im, (W - iw) / 2 - cam * 4, hY + 40 - ih * 0.98, iw, ih); g.globalAlpha = 1;
    }
    // ground, row by row: road texture in the middle, walkways either side
    const step = Math.max(2, Math.round(W / 420)), fogAt = zc => zc < 38 ? 0 : Math.min(0.92, (zc - 38) / (FAR - 38) * 1.1);
    for (let y = Math.ceil(hY + 1); y < H; y += step) {
      const zc = camH * F / (y - hY); if (zc > FAR) continue;
      const z = rn.d - CAM_D + zc, w = worldAt(z, course.mode), im = img(`ground-${w}.jpg`), s = F / zc;
      const x0 = W / 2 + (-WALK_X - cam) * s, rw = 2 * WALK_X * s;
      g.fillStyle = WALK[w]; g.fillRect(W / 2 + (-WALL_X - cam) * s, y, (WALL_X - WALK_X) * s, step + 0.6); g.fillRect(x0 + rw, y, (WALL_X - WALK_X) * s, step + 0.6);
      if (ok(im)) { const tl = 6.6 * im.naturalHeight / im.naturalWidth, f = ((z / tl) % 1 + 1) % 1, sy = (1 - f) * (im.naturalHeight - 1); g.drawImage(im, 0, sy, im.naturalWidth, 1, x0, y, rw, step + 0.6); }
      const fa = fogAt(zc); if (fa) { g.fillStyle = `rgba(${HAZE[w]},${fa})`; g.fillRect(W / 2 + (-WALL_X - cam) * s, y, 2 * WALL_X * s, step + 0.6); }
    }
    // walls, column by column
    for (const side of [-1, 1]) {
      for (let sx = side < 0 ? 0 : W - 1; side < 0 ? sx < W / 2 : sx > W / 2; sx += side < 0 ? step : -step) {
        const rel = sx - W / 2; if (Math.abs(rel) < 1) continue;
        const zc = (side * WALL_X - cam) * F / rel; if (zc < 0.4 || zc > FAR) continue;
        const z = rn.d - CAM_D + zc, w = worldAt(z, course.mode), im = shaded(`wall-${w}.jpg`), s = F / zc;
        const top = hY + (camH - WALL_H) * s, bot = hY + camH * s;
        if (ok(im)) {
          // sample as much of the texture as this column covers, so near walls don't look blocky
          const tw = WALL_H * im.naturalWidth / im.naturalHeight, f = ((z / tw) % 1 + 1) % 1, dz = zc * zc * step / Math.abs((side * WALL_X - cam) * F);
          const sw = Math.max(1, Math.min(60, dz / tw * im.naturalWidth)), u = Math.min(im.naturalWidth - sw, f * im.naturalWidth);
          g.drawImage(im, u, 0, sw, im.naturalHeight, sx - (side < 0 ? 0 : step), top, step + 0.6, bot - top);
        }
        const fa = fogAt(zc); if (fa) { g.fillStyle = `rgba(${HAZE[w]},${fa})`; g.fillRect(sx - (side < 0 ? 0 : step), top, step + 0.6, bot - top); }
      }
    }
    // what's on the course, far to near
    const items = [], b = course.bossNear(rn.d);
    for (const o of course.near(rn.d - CAM_D, rn.d + FAR)) {
      if (rn.taken.has(o.id) && o.type !== 'block' && o.type !== 'jump' && o.type !== 'slide') continue;
      if (rn.taken.has(o.id)) continue;
      items.push(o);
    }
    // walkway props
    const pz0 = Math.floor((rn.d - CAM_D) / 13);
    for (let i = pz0; i < pz0 + 8; i++) for (const side of [-1, 1]) {
      const z = i * 13 + (side > 0 ? 6 : 0), w = worldAt(z, course.mode), r = (Math.imul(i * 2 + (side > 0 ? 1 : 0), 2654435761) >>> 0) % 997;
      if (r % 3 === 0) continue; items.push({ prop: PROPS[w][r % 4], z, x: side * 3.95 });
    }
    items.sort((a, b2) => b2.z - a.z);
    // boss first: it stands furthest away
    if (b) drawBoss(b, now);
    // ground warnings for attacks on their way
    for (const o of items) if (o.boss != null && rn.d >= o.warnZ && rn.d < o.z + 1) {
      const a = 0.35 + 0.3 * Math.sin(now / 70), p1 = P(o.lane * LANE_W - 1, 0, o.z - 0.6), p2 = P(o.lane * LANE_W + 1, 0, o.z - 0.6), p3 = P(o.lane * LANE_W + 1, 0, o.z + 1.4), p4 = P(o.lane * LANE_W - 1, 0, o.z + 1.4);
      if (p1 && p2 && p3 && p4) { g.fillStyle = `rgba(239,68,68,${a})`; g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(p3[0], p3[1]); g.lineTo(p4[0], p4[1]); g.fill(); }
    }
    for (const o of items) {
      if (o.prop) { billboard(FILE[o.prop], o.x, o.z, SPR[o.prop]); continue; }
      const x = o.lane * LANE_W;
      if (o.type === 'coin') { billboard(FILE.coin, x, o.z, SPR.coin, o.y, 1, 0, Math.cos(now / 160 + o.z)); continue; }
      if (o.type === 'power') { billboard(FILE[o.kind], x, o.z, SPR[o.kind], o.y + Math.sin(now / 250) * 0.12); continue; }
      if (o.boss != null) { drawAttack(o, x, now); continue; }
      if (o.kind === 'train') { drawTrain(x, o.z, o.len); continue; }
      billboard(FILE[o.kind], x, o.z, SPR[o.kind]);
    }
    // the other runners, as ghosts
    const rows = room?.rows || [];
    rows.forEach((r, i) => {
      if (i === seat || !r[3]) return; const dz = r[0] - rn.d; if (dz < -CAM_D + 1.5 || dz > 70) return;
      const box = billboard(r[6] ? 'run-slide' : r[5] > 0.2 ? 'run-jump' : (Math.floor(now / 130) % 2 ? 'run-run1' : 'run-run2'), r[4] * LANE_W, r[0], r[6] ? 1.0 : 0.85, r[5], 0.45);
      if (box) { g.font = `700 ${Math.max(10, Math.min(16, box[2] * 0.3))}px Rajdhani`; g.textAlign = 'center'; g.fillStyle = COLORS[i % COLORS.length]; g.fillText(ctx.players[i]?.name || '', box[0], box[1] - 4); }
    });
    // me
    drawRunner(now);
    drawFx(dt); hud(now, b);
  };
  const drawFx = dt => { for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t > f.life) { fx.splice(i, 1); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; g.globalAlpha = 1 - f.t / f.life; g.fillStyle = f.col; g.beginPath(); g.arc(f.x, f.y, f.s, 0, 7); g.fill(); g.globalAlpha = 1; } };
  const drawTrain = (x, z, len) => {
    // a long car: its roof and side as a dark box going back, the front as the picture
    const hw = 1.05, ht = 3.1, a = P(x - hw, ht, z + len), b2 = P(x + hw, ht, z + len), c = P(x + hw, ht, z), d = P(x - hw, ht, z);
    if (a && b2 && c && d) { g.fillStyle = '#4b5563'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.fill(); }
    const side = x > cam ? -1 : 1, s1 = P(x + side * hw, 0, z), s2 = P(x + side * hw, 0, z + len), s3 = P(x + side * hw, ht, z + len), s4 = P(x + side * hw, ht, z);
    if (s1 && s2 && s3 && s4) { g.fillStyle = '#374151'; g.beginPath(); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]); g.lineTo(s3[0], s3[1]); g.lineTo(s4[0], s4[1]); g.fill(); }
    billboard(FILE.train, x, z, SPR.train);
  };
  const bossX = (b, now) => { const nxt = b.atk.find(a => a.z > rn.d); return (nxt && nxt.lanes.length === 1 ? nxt.lanes[0] * LANE_W : 0) * 0.7 + Math.sin(now / 600) * 0.6; };
  const drawBoss = (b, now) => {
    const sprites = b.team ? [['c-golem', -2.4], ['c-robot', 2.4]] : [[b.world === 'metro' ? 'c-robot' : 'c-golem', 0]];
    let y = 0, alpha = 1, rot = 0;
    if (rn.d < b.start) y = Math.max(0, (b.start - rn.d) / 60) * 30;                  // drops in from the sky
    if (rn.d > b.end - 10) { const q = Math.min(1, (rn.d - b.end + 10) / 30); rot = q * 0.9; y = -q * 8; alpha = 1 - q; }   // knocked down
    const bx = bossX(b, now), z = rn.d + BOSS_Z;
    for (const [f, ox] of sprites) {
      const im = img(f + '.png'); if (!ok(im)) continue; const p = P(bx + ox, y, z); if (!p) continue;
      const hh = Math.min(V.H * 0.4, BOSS_H * p[2]) * (b.team ? 0.8 : 1), w = hh * im.naturalWidth / im.naturalHeight, bob = Math.abs(Math.sin(now / 180)) * hh * 0.025;
      g.globalAlpha = alpha; g.save(); g.translate(p[0], p[1] - bob); g.rotate(rot); g.drawImage(im, -w / 2, -hh, w, hh); g.restore(); g.globalAlpha = 1;
    }
  };
  const drawAttack = (o, x, now) => {
    if (rn.d < o.warnZ) return;
    const f = Math.min(1, (rn.d - o.warnZ) / Math.max(1, o.z - o.warnZ)), bz = o.warnZ + BOSS_Z;
    if (o.kind === 'boulder' || o.kind === 'orb') {
      const z = bz + (o.z - bz) * f, y = f < 0.25 ? 6 * (1 - f / 0.25) : 0;
      billboard(FILE.boulder, x, z, SPR.boulder, y, 1, -now / 120);
    } else if (o.kind === 'rock' || o.kind === 'crate') {
      const fall = Math.min(1, f / 0.7), y = 16 * (1 - fall) ** 1.6;
      const sh = P(x, 0, o.z); if (sh) { g.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * fall})`; g.beginPath(); g.ellipse(sh[0], sh[1], 0.9 * sh[2] * (0.4 + 0.6 * fall), 0.25 * sh[2], 0, 0, 7); g.fill(); }
      billboard(FILE[o.kind], x, o.z, SPR[o.kind], y, 1, o.kind === 'rock' ? (1 - fall) * 3 : 0);
    } else {
      // waves along the ground (jump them) and a beam at chest height (slide under it), drawn across the lane
      const z = bz + (o.z - bz) * f, laser = o.kind === 'laser', y0 = laser ? 1.05 : 0, y1 = laser ? 1.45 : 0.7;
      const a = P(x - 1.1, y1, z), b2 = P(x + 1.1, y1, z), c = P(x + 1.1, y0, z), d = P(x - 1.1, y0, z); if (!a || !b2 || !c || !d) return;
      const col = laser ? '239,68,68' : o.kind === 'zap' ? '56,189,248' : '251,146,60', gl = laser ? 0.9 : 0.75;
      g.save(); g.shadowColor = `rgb(${col})`; g.shadowBlur = 14; g.fillStyle = `rgba(${col},${gl})`;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.fill();
      g.fillStyle = `rgba(255,255,255,${0.6 + 0.3 * Math.sin(now / 40)})`; const m1 = (a[1] + d[1]) / 2; g.fillRect(a[0], m1 - (d[1] - a[1]) * 0.12, b2[0] - a[0], (d[1] - a[1]) * 0.24);
      g.restore();
    }
  };
  const drawRunner = now => {
    const sliding = rn.slide > 0, air = rn.y > 0.15;
    const f = !rn.alive ? 'run-slide' : sliding ? 'run-slide' : air ? 'run-jump' : (Math.floor(rn.t * rn.speed() / 3.2) % 2 ? 'run-run1' : 'run-run2');
    const x = rn.x * LANE_W, z = rn.d;
    const sh = P(x, 0, z); if (sh) { g.fillStyle = `rgba(0,0,0,${0.35 / (1 + rn.y)})`; g.beginPath(); g.ellipse(sh[0], sh[1], 0.5 * sh[2], 0.14 * sh[2], 0, 0, 7); g.fill(); }
    const blink = rn.stumble > 0 && Math.floor(now / 90) % 2;
    const box = billboard(f, x, z, sliding ? 1.05 : 0.9, rn.y, blink ? 0.45 : 1, !rn.alive ? Math.min(1.3, (now - crashAt) / 300) * (rn.x >= 0 ? 1 : -1) * 0.8 : 0);
    if (box && rn.pw.shield > 0) { g.strokeStyle = `rgba(56,189,248,${0.5 + 0.3 * Math.sin(now / 150)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(box[0], box[1] + box[3] / 2, box[2] * 0.75, box[3] * 0.6, 0, 0, 7); g.stroke(); }
  };
  const hud = (now, b) => {
    const { W, H } = V, s = Math.max(14, Math.min(22, W * 0.04));
    g.textAlign = 'left'; g.font = `700 ${s * 1.4}px Rajdhani`; g.lineWidth = 4; g.strokeStyle = '#000a';
    const txt = (t, x, y, col = '#fff', al = 'left', size = s * 1.4) => { g.textAlign = al; g.font = `700 ${size}px Rajdhani`; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    txt(Math.floor(rn.score).toLocaleString(), 14, s * 1.7);
    txt(`${Math.floor(rn.d)} m`, 14, s * 2.9, '#cbd5e1', 'left', s);
    const ci = img('p-coin.png'); if (ok(ci)) g.drawImage(ci, 14, s * 3.4, s * 1.1, s * 1.1); txt(String(rn.coins), 14 + s * 1.4, s * 4.3, '#fde68a', 'left', s * 1.1);
    // power-ups with their time left
    let py = s * 5.2;
    for (const [kk, t] of Object.entries(rn.pw)) if (t > 0) { const im = img(FILE[kk] + '.png'); if (ok(im)) g.drawImage(im, 14, py, s * 1.2, s * 1.2); g.fillStyle = '#0008'; g.fillRect(14 + s * 1.5, py + s * 0.45, s * 4, s * 0.3); g.fillStyle = '#a7f3d0'; g.fillRect(14 + s * 1.5, py + s * 0.45, s * 4 * Math.min(1, t / (kk === 'shield' ? 30 : kk === 'magnet' ? 10 : 9)), s * 0.3); py += s * 1.5; }
    if (rn.pw.x2 > 0) txt('x2', 14 + s * 1.6, s * 1.7, '#c4b5fd', 'left', s);
    // others: name and distance
    const rows = room?.rows || [];
    if (rows.length > 1) { let y = s * 1.3; rows.map((r, i) => [r, i]).sort((a, b2) => b2[0][0] - a[0][0]).forEach(([r, i]) => { txt(`${i === seat ? 'You' : ctx.players[i]?.name || ''}  ${Math.floor(i === seat ? rn.d : r[0])} m${(i === seat ? !rn.alive : !r[3]) ? ' ✕' : ''}`, W - 12, y, i === seat ? '#fff' : COLORS[i % COLORS.length], 'right', s * 0.85); y += s * 1.05; }); }
    // boss: what's coming
    if (b && rn.alive && rn.d > b.start - 60 && rn.d < b.end - 10) {
      const left = b.atk.filter(a => a.z > rn.d).length, bw = Math.min(230, W * 0.34), bx = (W - bw) / 2, by = s * 1.7;   // at the very top, clear of the boss's face
      txt(b.team ? 'BOSS DUO' : b.world === 'metro' ? 'SECURITY BOT' : 'STONE GOLEM', W / 2, by - 6, '#fca5a5', 'center', s * 0.95);
      g.fillStyle = '#0009'; g.fillRect(bx, by, bw, s * 0.45); g.fillStyle = '#ef4444'; g.fillRect(bx, by, bw * left / b.atk.length, s * 0.45);
      const nxt = b.atk.find(a => a.z > rn.d && rn.d >= a.warnZ);
      if (nxt) { const t = nxt.type === 'jump' ? 'JUMP!' : nxt.type === 'slide' ? 'SLIDE!' : 'DODGE!'; txt(t, W / 2, V.H * 0.5, '#fde68a', 'center', s * 2 * (1 + 0.08 * Math.sin(now / 60))); }
    }
    if (banner) { banner.at ||= now; if (now - banner.at > 1800) banner = null; else txt(banner.text, W / 2, V.H * 0.56, banner.col, 'center', s * 1.8); }
    if (now < startAt) { const n = Math.ceil((startAt - now) / 1000); txt(String(n), W / 2, V.H * 0.42, '#fff', 'center', s * 5); txt('Swipe to move · up to jump · down to slide', W / 2, V.H * 0.5, '#e2e8f0', 'center', s * 0.95); }
    if (!rn.alive && finished && !room?.done && ctx.players.length > 1) txt('OUT · WATCHING', W / 2, V.H * 0.4, '#fca5a5', 'center', s * 2);
  };
  // ---- what the runner's step did ----
  const handle = now => {
    if (!steps) { const l = loopSound('run-steps'); if (l) steps = l; }
    if (steps) steps.set(rn.alive && rn.y === 0 && rn.slide === 0 && now >= startAt ? 0.32 * MIX : 0, Math.min(1.5, 0.8 + rn.speed() / 40));
    streakT -= 1 / 60; if (streakT < 0) streak = 0;
    for (const e of rn.events) {
      const kd2 = e[0];
      if (kd2 === 'coin') { streak = Math.min(12, streak + 1); streakT = 0.6; snd('run-coin', 0.5, 1 + streak * 0.03, 'tick'); }
      else if (kd2 === 'jump') snd('run-jump', 0.6, 1, 'flip');
      else if (kd2 === 'slide') snd('run-slide', 0.6, 1.1, 'tock');
      else if (kd2 === 'lane') snd('run-slide', 0.25, 1.8, null);
      else if (kd2 === 'power') { snd('run-power', 0.8, 1, 'power'); banner = { text: POWER_NAME[e[1]] || '', col: '#a7f3d0', t: 0 }; }
      else if (kd2 === 'shield') { snd('run-crash', 0.5, 1.4, 'clack'); shake = 0.5; banner = { text: 'SHIELD SAVED YOU', col: '#7dd3fc', t: 0 }; buzz(40); }
      else if (kd2 === 'bump') { snd('run-crash', 0.45, 1.3, 'clack'); shake = 0.4; buzz(30); }
      else if (kd2 === 'crash') { snd('run-crash', 1, 1, 'bad'); shake = 1.2; crashAt = now; buzz([60, 40, 120]); }
      else if (kd2 === 'bossDown') { snd('run-win', 0.9, 1, 'win'); banner = { text: 'BOSS DOWN! +500', col: '#fde68a', t: 0 }; burst(); buzz([30, 40, 80]); }
    }
    rn.events = [];
    // boss cues
    const b = course.bossNear(rn.d);
    if (b) {
      const key = 'b' + b.k;
      if (!heard.has(key) && rn.d > b.start - 60) { heard.add(key); snd(b.world === 'metro' && !b.team ? 'run-alarm' : 'run-roar', 0.9, 1, 'bad'); shake = 0.8; banner = { text: b.team ? 'THEY TEAMED UP!' : 'BOSS AHEAD!', col: '#fca5a5', t: 0 }; }
      for (const a of b.atk) {
        const kk = `${b.k}.${a.i}`;
        if (rn.d >= a.warnZ && !heard.has(kk)) { heard.add(kk); snd('run-warn', 0.55, 1, 'tick'); setTimeout(() => snd(a.kind === 'boulder' ? 'run-roll' : a.kind === 'laser' ? 'run-laser' : a.kind === 'slam' || a.kind === 'zap' ? 'run-slam' : 'run-roll', 0.7, a.kind === 'zap' ? 1.3 : 1, null), 250); }
      }
    }
  };
  const burst = () => { for (let i = 0; i < 40; i++) fx.push({ x: V.W / 2, y: V.H * 0.35, vx: (Math.random() - 0.5) * 600, vy: -Math.random() * 500, t: 0, life: 1.2, s: 3 + Math.random() * 4, col: ['#fde68a', '#facc15', '#fff'][i % 3] }); };
  const report = () => { lastReport = performance.now(); if (!rn) return; ctx.input({ d: Math.round(rn.d * 10) / 10, sc: Math.floor(rn.score), co: rn.coins, ln: rn.lane, y: Math.round(rn.y * 10) / 10, sl: rn.slide > 0 ? 1 : 0, over: rn.alive ? 0 : 1 }); };
  const finish = () => {
    if (finished) return; finished = performance.now();
    const best = loadBest(); if (!best.score || rn.score > best.score) { best.score = Math.floor(rn.score); best.d = Math.floor(rn.d); rn.newBest = true; try { localStorage.setItem(BEST, JSON.stringify(best)); } catch { } }
    report(); renderOver(true);
  };
  let overKey = '';
  const renderOver = force => {
    const d = room?.done, key = ctx.players.length === 1 ? (finished ? 'mine' : '') : d ? 'done' : '';
    if (key === overKey && !force) return; overKey = key; over.replaceChildren(); over.className = 'bf-over' + (key ? ' on' : ''); if (!key) return;
    const best = loadBest();
    if (key === 'mine') {
      over.append(h('div', { class: 'bf-card' }, h('h2', null, 'CAUGHT!'),
        h('p', { class: 'muted' }, `${Math.floor(rn.d)} m · ${rn.coins} coins · ${rn.bossDone + 1} boss${rn.bossDone === 0 ? '' : 'es'} beaten`),
        h('div', { class: 'dr-score' }, Math.floor(rn.score).toLocaleString()),
        best.score ? h('p', { class: 'bf-best' }, rn.newBest ? 'NEW PERSONAL BEST!' : `Your best: ${best.score.toLocaleString()}`) : null,
        ctx.host ? h('div', { class: 'row center' }, btn('Run again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : null));
      return;
    }
    const w = d.w[0];
    over.append(h('div', { class: 'bf-card' }, h('h2', null, w === seat ? 'YOU WIN!' : `${ctx.players[w]?.name || '?'} wins`),
      h('div', { class: 'bf-table' }, d.table.map((r, i) => h('div', { class: r.seat === seat ? 'me' : '' }, h('i', { style: { background: COLORS[r.seat % COLORS.length] } }), `${i + 1}. ${r.name}`, h('span', null, `${r.score.toLocaleString()} · ${r.d} m`)))),
      ctx.host ? h('div', { class: 'row center' }, btn('Run again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another run')));
  };
  raf = requestAnimationFrame(draw);
  return {
    update(snap) {
      room = snap;
      if (!rn) {
        course = new Course(snap.seed, snap.world); rn = new Runner(course); startAt = performance.now() + 3000;
        // testing aids: ?dr=<metres> starts further along, ?drbot=<1-5> lets a bot steer
        const q = new URLSearchParams(location.search); if (+q.get('dr') > 0) { rn.d = +q.get('dr'); for (const o of course.near(rn.d - 3, rn.d + 40)) rn.taken.add(o.id); } autopilot = Math.max(0, Math.min(5, +q.get('drbot') || 0));
      }
      renderOver();
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); steps?.stop(); r3?.destroy(); window.removeEventListener('keydown', kd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); },
  };
}

export default {
  meta: { levels: true, id: 'dashrun', name: 'Dash Run', min: 1, max: 6, realtime: true, hz: 10, wide: true,
    blurb: 'Three-lane runner through temple ruins and a rail yard. Dodge the boss that blocks the track.',
    rules: 'You run on your own; it keeps getting faster. Swipe left or right to change lanes, up to jump, down to slide (keys: ← → or A D, ↑ / W / Space to jump, ↓ / S to slide). Jump logs, fire and hurdles; slide under beams and signs; change lanes around blocks and trains. Clip the side of something while changing lanes and you bounce back and stumble; run into it head on and the run is over.<br><br><b>Pickups.</b> Coins (10 points each). <b>Magnet</b> pulls in coins from every lane. <b>Shield</b> takes one hit for you. <b>Spring boots</b> jump high enough to clear blocks. <b>x2</b> doubles points and coins for a while.<br><br><b>Bosses.</b> Every 1000 m a boss stands on the track ahead and attacks: the lane it is aiming at lights up red on the ground first. Dodge boulders, falling rocks and crates; jump the shockwaves; slide under the laser. Get through every attack to knock it down for 500 points. Each boss is faster than the last, and later they team up.<br><br>With friends, everyone runs the same course and sees the others as ghosts. Highest score when the last runner is caught wins.',
    options: [{ key: 'world', label: 'World', def: 'mix', choices: [['Both (switch every 1000 m)', 'mix'], ['Temple', 'temple'], ['Metro', 'metro']] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountDash(el, ctx); },
};
