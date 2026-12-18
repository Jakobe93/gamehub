// Air Hockey: real-time 1v1 on the js/rt.js engine. The host runs the table at 60 Hz in small physics steps;
// each screen draws the painted table turned so its own goal is nearest (bottom on a phone, left on a wide screen).
// Two people can share one screen (couch mode): each touch steers the mallet on the half where it started.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';

export const W = 540, H = 1000, RP = 20, RM = 34, GOAL = 140;
const MAXV = 2600, MALLET_V = 3600, SUB = 4;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// painted tables: where the playing surface sits inside each picture (pixels of the 1280x720 painting)
export const TABLES = {
  midnight: { name: 'Midnight', inner: [35, 35, 1243, 682], puck: 'puck' },
  ice: { name: 'Ice Rink', inner: [30, 30, 1247, 684], puck: 'puck' },
  synth: { name: 'Synthwave', inner: [50, 47, 1230, 670], puck: 'puck_pink' },
  wood: { name: 'Classic Wood', inner: [50, 50, 1225, 662], puck: 'puck' },
  galaxy: { name: 'Galaxy', inner: [42, 45, 1235, 672], puck: 'puck_pink' },
};
const TKEY = 'gn.ahTable';
const tableId = () => { try { const v = localStorage.getItem(TKEY); return TABLES[v] ? v : 'midnight'; } catch { return 'midnight'; } };
const MALLETS = ['m_red', 'm_blue'];

// ---------- the table (host) ----------
function setup(p, o = {}) {
  const st = { p, to: +o.to || 7, score: [0, 0], ph: 'ready', pt: 1.2, t: 0, done: null, events: [],
    puck: { x: W / 2, y: H / 2, vx: 0, vy: 0 }, m: [{ x: W / 2, y: H - 120, vx: 0, vy: 0, tx: W / 2, ty: H - 120 }, { x: W / 2, y: 120, vx: 0, vy: 0, tx: W / 2, ty: 120 }],
    serve: Math.random() < 0.5 ? 0 : 1, idle: 0, hits: [0, 0], shots: [0, 0], best: 0 };
  place(st);
  return st;
}
// the puck waits in the half of whoever is serving (the one who was just scored on)
function place(st) { st.puck = { x: W / 2, y: st.serve === 0 ? H * 0.68 : H * 0.32, vx: 0, vy: 0 }; }
const half = (s, y) => s === 0 ? clamp(y, H / 2 + RM, H - RM) : clamp(y, RM, H / 2 - RM);
function input(st, seat, i) {
  const m = st.m[seat]; if (!m) return;
  if (typeof i.x === 'number' && isFinite(i.x)) m.tx = clamp(i.x * W, RM, W - RM);
  if (typeof i.y === 'number' && isFinite(i.y)) m.ty = half(seat, i.y * H);
}
function step(st, dt) {
  if (st.done) return;
  st.t += dt; st.events = [];
  if (st.ph !== 'play') { st.pt -= dt; moveMallets(st, dt); if (st.pt <= 0) { if (st.ph === 'goal') place(st); st.ph = st.ph === 'goal' ? 'ready' : 'play'; st.pt = st.ph === 'ready' ? 0.9 : 0; } return; }
  const d = dt / SUB;
  for (let k = 0; k < SUB && st.ph === 'play'; k++) {
    moveMallets(st, d);
    const p = st.puck;
    p.x += p.vx * d; p.y += p.vy * d;
    const fr = 1 - 0.22 * d; p.vx *= fr; p.vy *= fr;
    // side rails
    if (p.x < RP) { p.x = RP; p.vx = Math.abs(p.vx) * 0.9; wall(st, p); } else if (p.x > W - RP) { p.x = W - RP; p.vx = -Math.abs(p.vx) * 0.9; wall(st, p); }
    // ends: a goal if it's inside the mouth, otherwise the end rail; the mouth's corners are posts
    const inMouth = Math.abs(p.x - W / 2) < GOAL / 2;
    if (p.y < RP && !inMouth) { p.y = RP; p.vy = Math.abs(p.vy) * 0.9; wall(st, p); }
    if (p.y > H - RP && !inMouth) { p.y = H - RP; p.vy = -Math.abs(p.vy) * 0.9; wall(st, p); }
    for (const py of [0, H]) for (const px of [W / 2 - GOAL / 2, W / 2 + GOAL / 2]) post(st, p, px, py);
    if (p.y < -RP) return goal(st, 0);
    if (p.y > H + RP) return goal(st, 1);
    for (let s = 0; s < 2; s++) hit(st, s, p);
  }
  // nobody can reach a dead puck on the line for long: nudge it
  const P = st.puck, moved = Math.hypot(P.x - (st.lx ?? P.x), P.y - (st.ly ?? P.y));
  st.lx = P.x; st.ly = P.y;
  st.idle = moved < 0.5 ? st.idle + dt : 0;   // stuck or resting where nobody can reach it
  if (st.idle > 4) { P.x = clamp(P.x, RP + 30, W - RP - 30); P.y = clamp(P.y, RP + 40, H - RP - 40); P.vx = (Math.random() - 0.5) * 300; P.vy = (P.y < H / 2 ? 1 : -1) * 260; st.idle = 0; }
}
function moveMallets(st, d) {
  st.m.forEach((m, s) => {
    const ox = m.x, oy = m.y, dx = m.tx - m.x, dy = half(s, m.ty) - m.y, dist = Math.hypot(dx, dy), v = MALLET_V * d;
    if (dist <= v) { m.x = m.tx; m.y = half(s, m.ty); } else { m.x += dx / dist * v; m.y += dy / dist * v; }
    m.vx = (m.x - ox) / d; m.vy = (m.y - oy) / d;
  });
}
function wall(st, p) { const sp = Math.hypot(p.vx, p.vy); if (sp > 260) st.events.push(['w', Math.min(9, Math.round(sp / 300))]); }
function post(st, p, px, py) {
  const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy);
  if (d < RP && d > 0) { const nx = dx / d, ny = dy / d; p.x = px + nx * RP; p.y = py + ny * RP; const vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 1.85 * vn * nx; p.vy -= 1.85 * vn * ny; wall(st, p); } }
}
function hit(st, s, p) {
  const m = st.m[s], dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
  if (d >= RP + RM) return;
  const nx = d ? dx / d : 0, ny = d ? dy / d : (s === 0 ? -1 : 1);
  p.x = m.x + nx * (RP + RM + 0.5); p.y = m.y + ny * (RP + RM + 0.5);
  const rvx = p.vx - m.vx, rvy = p.vy - m.vy, vn = rvx * nx + rvy * ny;
  if (vn < 0) { p.vx -= 1.88 * vn * nx; p.vy -= 1.88 * vn * ny; }
  const sp = Math.hypot(p.vx, p.vy); if (sp > MAXV) { p.vx *= MAXV / sp; p.vy *= MAXV / sp; }
  // pinned against a rail: squeeze it out along the rail instead of through it
  if (p.x < RP || p.x > W - RP) { p.x = clamp(p.x, RP, W - RP); p.vy += (p.y > m.y ? 1 : -1) * 200; }
  if (Math.abs(p.x - W / 2) >= GOAL / 2 && (p.y < RP || p.y > H - RP)) { p.y = clamp(p.y, RP, H - RP); p.vx += (p.x > m.x ? 1 : -1) * 200; }
  // still overlapping after the rail pushed the puck back: the mallet can't go through it, so the mallet gives way
  const ex = p.x - m.x, ey = p.y - m.y, ed = Math.hypot(ex, ey);
  if (ed < RP + RM - 0.5 && ed > 0) { m.x = p.x - ex / ed * (RP + RM); m.y = p.y - ey / ed * (RP + RM); m.vx = m.vy = 0; }
  if (-vn > 120) { st.hits[s]++; st.events.push(['h', s, Math.min(9, Math.round(-vn / 300))]); st.best = Math.max(st.best, Math.round(Math.hypot(p.vx, p.vy))); }
}
function goal(st, scorer) {
  st.score[scorer]++; st.events.push(['g', scorer]); st.serve = 1 - scorer; st.idle = 0;
  st.puck.vx = st.puck.vy = 0;
  if (st.score[scorer] >= st.to) { st.ph = 'over'; st.done = { w: [scorer], score: [...st.score], best: st.best }; return; }
  st.ph = 'goal'; st.pt = 1.4;
}

// ---------- bots ----------
// levels: how often they rethink, how fast their hand is, whether they read bank shots, how well they aim
const LV = { 1: { err: 220, think: 0.3, speed: 0.32, bounce: 0, aim: 140, guard: 0.6 }, 2: { err: 110, think: 0.15, speed: 0.55, bounce: 0, aim: 80, guard: 0.8 }, 3: { err: 80, think: 0.09, speed: 0.68, bounce: 1, aim: 40, guard: 1 },
  4: { err: 60, think: 0.05, speed: 0.85, bounce: 1, aim: 15, guard: 1 }, 5: { err: 45, think: 0.025, speed: 1, bounce: 1, aim: 0, guard: 1, bank: 1 } };
function botInput(st, seat) {
  const L = LV[st.p[seat].level || 2] || LV[2];
  const m = st.m[seat];
  if (st.t < (m.next || 0)) return null;
  m.next = st.t + L.think;
  // work in the bot's own frame: its goal at the bottom (y = H)
  const f = seat === 1, P = st.puck, px = f ? W - P.x : P.x, py = f ? H - P.y : P.y, pvx = f ? -P.vx : P.vx, pvy = f ? -P.vy : P.vy;
  const mx = f ? W - m.x : m.x, my = f ? H - m.y : m.y;
  let tx, ty;
  const reach = RP + RM;
  if (st.ph !== 'play') { tx = W / 2; ty = H - 130; }
  else if (py > H / 2 - 10) {
    if (pvy > 450 && py < H - 140) {   // shot coming: get in its way in front of the goal
      // reading a fast shot is hard: the faster it comes, the further off the guess can be
      const at = predictX(px, py, pvx, pvy, H - 140, L.bounce) + (Math.random() - 0.5) * L.err * Math.hypot(pvx, pvy) / 1000; tx = at; ty = H - 140;
    } else {
      // attack: line up behind the puck on the line from the target, then drive through it
      // aim for a corner of the mouth (the middle is where the goalie stands), better players bank it off a rail
      if (!m.aimAt || st.t > m.aimAt) { m.aimAt = st.t + 0.8; m.gx = W / 2 + (Math.random() < 0.5 ? -1 : 1) * (GOAL / 2 - RP - 6) + (Math.random() - 0.5) * L.aim * 2; m.bankNow = L.bounce && Math.random() < (L.bank ? 0.45 : 0.2); }
      let gx = m.gx, gy = -40;
      if (m.bankNow) gx = gx < W / 2 ? -gx : 2 * W - gx;   // mirror the target through a side rail
      const ax = px + pvx * 0.06, ay = py + pvy * 0.06, dx = ax - gx, dy = ay - gy, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      const behind = (mx - ax) * ux + (my - ay) * uy;
      if (behind < reach * 0.6 || Math.hypot(mx - ax, my - ay) > reach * 2.6) { tx = ax + ux * (reach + 26); ty = ay + uy * (reach + 26); }
      else { tx = ax - ux * 60; ty = ay - uy * 60; }
      if (ty > H - RM - 4 && py > H - 70) { tx = px + (px < W / 2 ? -30 : 30); ty = py - 50; }   // puck behind me in a corner: hook it out
    }
  } else {   // puck away: guard the goal on the line toward the puck
    const gx = W / 2, gy = H, dx = px - gx, dy = py - gy, dl = Math.hypot(dx, dy) || 1, r = 170 * L.guard + 60;
    tx = gx + dx / dl * r; ty = gy + dy / dl * r;
    if (L.guard < 1) tx += Math.sin(st.t * 1.3 + seat) * 60;
  }
  // a slower hand can only get part of the way there before the next look
  const step = 1800 * L.speed * L.think * 1.6,   // a hand is slower than a smashed puck: even Godlike can be beaten to a corner
    ddx = tx - mx, ddy = ty - my, dd = Math.hypot(ddx, ddy);
  if (dd > step) { tx = mx + ddx / dd * step; ty = my + ddy / dd * step; }
  tx = clamp(tx, RM, W - RM); ty = clamp(ty, H / 2 + RM, H - RM);
  return f ? { x: (W - tx) / W, y: (H - ty) / H } : { x: tx / W, y: ty / H };
}
function predictX(x, y, vx, vy, lineY, bounce) {
  if (vy <= 0) return x;
  let t = (lineY - y) / vy, nx = x + vx * t;
  if (!bounce) return clamp(nx, RM, W - RM);
  const span = W - 2 * RP; let u = nx - RP; u = ((u % (2 * span)) + 2 * span) % (2 * span); if (u > span) u = 2 * span - u;
  return u + RP;
}
function snapshot(st, seat, frame) {
  const r = v => Math.round(v);
  const s = { ph: st.ph, pt: Math.round(st.pt * 10) / 10, sc: st.score, to: st.to, p: [r(st.puck.x), r(st.puck.y), r(st.puck.vx), r(st.puck.vy)], m: st.m.map(m => [r(m.x), r(m.y)]), ev: st.events, serve: st.serve };
  if (st.done) s.done = st.done;
  return s;
}

// ---------- drawing and controls ----------
const ART = {};
function loadArt() {
  if (ART.puck) return;
  for (const n of ['m_red', 'm_blue', 'puck', 'puck_pink']) { const im = new Image(); im.src = asset(`assets/airhockey/${n}.png`); ART[n] = im; }
  const bg = new Image(); bg.src = asset('assets/airhockey/arcade.jpg'); ART.arcade = bg;
}
const tableImg = id => { const k = 't_' + id; if (!ART[k]) { const im = new Image(); im.src = asset(`assets/airhockey/${id}.jpg`); ART[k] = im; } return ART[k]; };
const ok = im => im && im.complete && im.naturalWidth > 0;

function mountHockey(el, ctx) {
  loadArt();
  const wrap = h('div', { class: 'ah-wrap' });
  const cv = h('canvas', { class: 'ah-cv' });
  const top = h('div', { class: 'ah-top' });
  const pick = h('button', { class: 'ah-pick' });
  const over = h('div', { class: 'ah-over' });
  wrap.append(cv, top, pick, over); el.append(wrap);
  const g = cv.getContext('2d');
  const resize = fitCanvas(cv, wrap, g, 2.4e6);
  const ro = new ResizeObserver(() => { resize(); cache = null; }); ro.observe(wrap); resize();
  const seat = ctx.seat, couch = ctx.mode === 'local' && ctx.players.filter(p => !p.bot).length > 1 && !!ctx.inputAs;
  let theme = tableId();
  const setPick = () => { pick.textContent = `Table: ${TABLES[theme].name} ▸`; };
  setPick();
  pick.addEventListener('click', e => { e.stopPropagation(); const ids = Object.keys(TABLES); theme = ids[(ids.indexOf(theme) + 1) % ids.length]; try { localStorage.setItem(TKEY, theme); } catch { } setPick(); cache = null; });

  // view: table coordinates to screen. My goal is nearest me: at the bottom on a tall screen, on the left on a wide one.
  let M = [1, 0, 0, 1, 0, 0], inv = M, land = false, cache = null, cacheKey = '';
  const flip = seat === 1 && !couch;
  const layout = () => {
    const cw = wrap.clientWidth, ch = wrap.clientHeight; land = cw > ch * 1.1;
    const pad = 0.1, tw = land ? H * (1 + pad) : W * (1 + pad * 2), th = land ? W * (1 + pad * 2) : H * (1 + pad);
    const s = Math.min(cw / tw, (ch - (land ? 0 : 40)) / th), ox = (cw - (land ? H : W) * s) / 2, oy = (ch - (land ? W : H) * s) / 2 + (land ? 0 : 14);
    if (!land) M = flip ? [-s, 0, 0, -s, ox + W * s, oy + H * s] : [s, 0, 0, s, ox, oy];
    else M = flip ? [0, -s, s, 0, ox, oy + W * s] : [0, s, -s, 0, ox + H * s, oy];
    const [a, b, c, d, e, f] = M, det = a * d - b * c;
    inv = [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
  };
  const toTable = (sx, sy) => { const r = wrap.getBoundingClientRect(), x = sx - r.left, y = sy - r.top; return [inv[0] * x + inv[2] * y + inv[4], inv[1] * x + inv[3] * y + inv[5]]; };

  // controls: the mallet goes where you point (mouse) or touch; on a shared screen each touch drives the half it started in
  const mine = [null, null], touches = new Map(), lastSent = [0, 0];
  const send = (s, x, y) => {
    mine[s] = [clamp(x, RM, W - RM), half(s, y)];
    const now = performance.now(); if (now - lastSent[s] < 14) return; lastSent[s] = now;
    const msg = { x: mine[s][0] / W, y: mine[s][1] / H };
    if (couch && s !== seat) ctx.inputAs(s, msg); else ctx.input(msg);
  };
  const seatFor = (x, y) => couch ? (y > H / 2 ? 0 : 1) : seat;
  const down = e => { if (e.target.closest('button, .ah-over.on')) return; const [x, y] = toTable(e.clientX, e.clientY); const s = seatFor(x, y); if (s < 0 || s > 1) return; touches.set(e.pointerId, s); send(s, x, y); e.preventDefault(); };
  const move = e => {
    const [x, y] = toTable(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' && !couch) { if (seat === 0 || seat === 1) send(seat, x, y); return; }
    const s = touches.get(e.pointerId); if (s == null) return; send(s, x, y); e.preventDefault();
  };
  const up = e => touches.delete(e.pointerId);
  wrap.addEventListener('pointerdown', down); wrap.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);

  let cur = null, recvAt = 0, raf, alive = true, overKey = '', flash = 0, flashSeat = -1, shake = 0;
  const trail = [];
  // the backdrop and the turned table, painted once per size/theme into one picture
  const bake = () => {
    const key = cv.width + 'x' + cv.height + theme + land + flip;
    if (cache && cacheKey === key) return cache;
    const im = tableImg(theme); if (!ok(im)) return null;
    cache ||= document.createElement('canvas'); cache.width = cv.width; cache.height = cv.height; cacheKey = key;
    const c = cache.getContext('2d'), dpx = cv.width / wrap.clientWidth;
    if (ok(ART.arcade)) { const a = ART.arcade, sc = Math.max(cv.width / a.naturalWidth, cv.height / a.naturalHeight); c.drawImage(a, (cv.width - a.naturalWidth * sc) / 2, (cv.height - a.naturalHeight * sc) / 2, a.naturalWidth * sc, a.naturalHeight * sc); c.fillStyle = '#0006'; c.fillRect(0, 0, cv.width, cv.height); }
    else { c.fillStyle = '#05060c'; c.fillRect(0, 0, cv.width, cv.height); }
    c.setTransform(M[0] * dpx, M[1] * dpx, M[2] * dpx, M[3] * dpx, M[4] * dpx, M[5] * dpx);
    const [x0, y0, x1, y1] = TABLES[theme].inner, kx = W / (y1 - y0), ky = H / (x1 - x0);
    c.shadowColor = '#000'; c.shadowBlur = 40;
    c.transform(0, ky, -kx, 0, W + y0 * kx, -x0 * ky);   // the painting lies sideways: its long side runs along the table
    c.drawImage(im, 10, 10, im.naturalWidth - 20, im.naturalHeight - 20, 10, 10, im.naturalWidth - 20, im.naturalHeight - 20);   // trim the painting's outer edge
    return cache;
  };
  const sprite = (n, x, y, r) => { const im = ART[n]; if (ok(im)) g.drawImage(im, x - r, y - r, r * 2, r * 2); else { g.fillStyle = '#ccc'; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); } };
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!cur || cv.width < 2) return;
    const now = performance.now(), dpx = cv.width / wrap.clientWidth;
    layout();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const base = bake();
    if (base) g.drawImage(base, 0, 0); else { g.fillStyle = '#05060c'; g.fillRect(0, 0, cv.width, cv.height); }
    shake = Math.max(0, shake - 0.03);
    const sx = shake ? (Math.random() - 0.5) * shake * 14 : 0, sy = shake ? (Math.random() - 0.5) * shake * 14 : 0;
    g.setTransform(M[0] * dpx, M[1] * dpx, M[2] * dpx, M[3] * dpx, (M[4] + sx) * dpx, (M[5] + sy) * dpx);
    // goal glow after a score
    if (flash > 0) { flash -= 0.02; const gy = flashSeat === 0 ? 0 : H, gr = g.createRadialGradient(W / 2, gy, 0, W / 2, gy, 380); gr.addColorStop(0, `rgba(255,255,255,${flash * 0.8})`); gr.addColorStop(0.3, flashSeat === 0 ? `rgba(239,68,68,${flash * 0.6})` : `rgba(59,130,246,${flash * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, gy === 0 ? 0 : H - 380, W, 380); }
    // big faded score in each half, drawn upright on screen (on a shared screen the far one faces the far player)
    g.setTransform(dpx, 0, 0, dpx, 0, 0);
    for (let k = 0; k < 2; k++) {
      const tx = W / 2, ty = k === 0 ? H * 0.75 : H * 0.25, X = M[0] * tx + M[2] * ty + M[4], Y = M[1] * tx + M[3] * ty + M[5];
      g.save(); g.translate(X, Y); if (couch && k === 1) g.rotate(Math.PI);
      g.font = `700 ${Math.round(Math.abs(M[0] + M[1]) * 150)}px Rajdhani, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = k === 0 ? 'rgba(239,68,68,0.18)' : 'rgba(59,130,246,0.18)'; g.fillText(String(cur.sc[k]), 0, 0); g.restore();
    }
    g.setTransform(M[0] * dpx, M[1] * dpx, M[2] * dpx, M[3] * dpx, (M[4] + sx) * dpx, (M[5] + sy) * dpx);
    // puck: carry on along its velocity since the last snapshot (bouncing off the rails like the host does)
    const P = cur.p, age = cur.ph === 'play' ? Math.min(0.06, (now - recvAt) / 1000) : 0;
    let px = P[0] + P[2] * age, py = P[1] + P[3] * age;
    if (px < RP) px = 2 * RP - px; if (px > W - RP) px = 2 * (W - RP) - px;
    if (Math.abs(px - W / 2) >= GOAL / 2) { if (py < RP) py = 2 * RP - py; if (py > H - RP) py = 2 * (H - RP) - py; }
    const speed = Math.hypot(P[2], P[3]);
    trail.push([px, py, now]); while (trail.length && now - trail[0][2] > 120) trail.shift();
    if (cur.ph !== 'goal') {
      if (speed > 600) for (let i = 0; i < trail.length; i++) { const a = i / trail.length; g.globalAlpha = a * 0.35 * Math.min(1, speed / 2000); g.fillStyle = TABLES[theme].puck === 'puck' ? '#67e8f9' : '#f9a8d4'; g.beginPath(); g.arc(trail[i][0], trail[i][1], RP * (0.5 + a * 0.5), 0, 6.28); g.fill(); }
      g.globalAlpha = 1;
      g.fillStyle = '#0006'; g.beginPath(); g.arc(px + 4, py + 5, RP, 0, 6.28); g.fill();
      sprite(TABLES[theme].puck, px, py, RP * 1.06);
    }
    // mallets: mine (and on a shared screen both) drawn right where the finger is
    for (let s = 0; s < 2; s++) {
      let [x, y] = cur.m[s];
      if (mine[s] && (s === seat || couch)) [x, y] = mine[s];
      g.fillStyle = '#0007'; g.beginPath(); g.arc(x + 5, y + 7, RM, 0, 6.28); g.fill();
      sprite(MALLETS[s], x, y, RM * 1.06);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (cur.ph === 'ready' && cur.pt > 0) text(cur.serve === seat || couch ? 'YOUR SERVE' : 'GET READY', '#e2e8f0');
    if (cur.ph === 'goal') text(flashSeat === seat || (couch && flashSeat >= 0) ? 'GOAL!' : 'SCORED ON', flashSeat === seat || couch ? '#fde68a' : '#fca5a5');
  };
  const text = (t, col) => {
    const cw = cv.width, ch = cv.height, sz = Math.min(cw, ch) * 0.11;
    g.font = `700 ${sz}px Rajdhani, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = sz * 0.1; g.strokeStyle = '#000c'; g.strokeText(t, cw / 2, ch / 2); g.fillStyle = col; g.fillText(t, cw / 2, ch / 2);
  };
  raf = requestAnimationFrame(draw);

  const renderTop = () => {
    const n = i => ctx.players[i]?.name || '?';
    top.replaceChildren(
      h('span', { class: 'ah-name', style: { color: COLORS[0] } }, n(0)), h('b', { class: 'ah-sc' }, `${cur.sc[0]} – ${cur.sc[1]}`), h('span', { class: 'ah-name', style: { color: COLORS[1] } }, n(1)),
      h('small', null, `first to ${cur.to}`));
  };
  return {
    update(snap) {
      cur = snap; recvAt = performance.now();
      for (const e of snap.ev || []) {
        if (e[0] === 'h') { sfx('clack', e[2]); if (e[1] === seat) buzz(12); }
        else if (e[0] === 'w') sfx('tock', e[1]);
        else if (e[0] === 'g') { flash = 1; flashSeat = e[1]; shake = 1; sfx(e[1] === seat || couch ? 'win' : 'bad'); buzz(e[1] === seat ? [30, 30, 60] : 120); }
      }
      renderTop();
      const key = snap.done ? 'done' : '';
      if (key !== overKey) {
        overKey = key; over.replaceChildren(); over.className = 'ah-over' + (key ? ' on' : '');
        if (snap.done) {
          const w = snap.done.w[0], won = w === seat;
          over.append(h('div', { class: 'ah-card' }, h('h2', null, couch ? `${ctx.players[w]?.name} wins!` : won ? 'YOU WIN!' : `${ctx.players[w]?.name || '?'} wins`),
            h('p', { class: 'ah-final' }, `${snap.done.score[0]} – ${snap.done.score[1]}`), h('p', { class: 'muted' }, `Fastest shot: ${Math.round(snap.done.best * 0.012)} km/h`),
            ctx.host ? h('div', { class: 'row center' }, btn('Rematch', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'Waiting for the host…')));
        }
      }
    },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); },
  };
}

export default {
  meta: { levels: true, couch: true, id: 'airhockey', name: 'Air Hockey', min: 2, max: 2, realtime: true, hz: 60, wide: true,
    blurb: 'Real-time 1v1 on five painted tables. Smash it in before they do.',
    rules: 'Move your mallet with your finger or the mouse and knock the puck into the other goal. You can only play in your own half. First to the target score wins.<br><br>Two people can play on one phone or tablet: add a second player on this device and each of you touches your own half. Online, everyone plays on their own screen; against bots, pick how good each one is in the lobby.<br><br>The <b>Table</b> button switches between the five painted tables (Midnight, Ice Rink, Synthwave, Classic Wood, Galaxy). Your pick stays on this device.',
    options: [{ key: 'to', label: 'First to', def: 7, choices: [['5', 5], ['7', 7], ['10', 10]] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountHockey(el, ctx); },
};
