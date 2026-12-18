// Pinball: five painted tables, each with its own layout, rules and difficulty. Every player runs the table on their
// own screen (flippers can't wait for the network); the room only collects scores, so friends play the same table at
// the same time and the best score wins. Two people on one device take turns ball by ball, like a real machine.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { Pinball, PW, PH, R } from './pinball-sim.js';
import { TABLES, buildTable } from './pinball-tables.js';

// ---------- the room: scores only ----------
const BOT_RATE = [0, 1500, 3000, 5000, 8000, 13000], BOT_BALL = [0, 25, 45, 70, 100, 150];
function setup(p, o = {}) {
  const tb = TABLES.findIndex(t => t.id === o.table); const table = tb >= 0 ? tb : 0, balls = +o.balls || 3;
  return { p, table, balls, t: 0, done: null, rows: p.map(pl => ({ score: 0, ball: 1, done: false, bot: pl.bot, level: pl.level || 2, end: 0 })) };
}
function input(st, seat, i) {
  const r = st.rows[seat]; if (!r || r.done) return;
  if (typeof i.sc === 'number' && isFinite(i.sc)) r.score = Math.max(0, Math.round(i.sc));
  if (typeof i.b === 'number') r.ball = Math.max(1, Math.min(9, i.b | 0));
  if (i.over) r.done = true;
}
function step(st, dt) {
  if (st.done) return;
  st.t += dt;
  // bots play a pretend game: points trickle in at their level's pace and each ball lasts a while
  st.rows.forEach(r => {
    if (!r.bot || r.done) return;
    if (!r.end) r.end = st.t + BOT_BALL[r.level] * (0.4 + Math.random() * 1.2) * (1 - st.table * 0.12);
    r.score += Math.round(BOT_RATE[r.level] * dt * (0.5 + Math.random()) * (1 + st.table * 0.15) / 10) * 10;
    if (st.t > r.end) { if (r.ball >= st.balls) r.done = true; else { r.ball++; r.end = 0; } }
  });
  if (st.rows.every(r => r.done)) {
    const table = st.rows.map((r, s) => ({ seat: s, name: st.p[s].name, score: r.score })).sort((a, b) => b.score - a.score);
    st.done = { w: [table[0].seat], table };
  }
}
const botInput = () => null;
function snapshot(st) { return { tb: st.table, balls: st.balls, rows: st.rows.map(r => [r.score, r.ball, r.done ? 1 : 0]), done: st.done || undefined }; }

// ---------- high scores on this device ----------
const HS = 'gn.pinball.hs';
const loadHS = () => { try { return JSON.parse(localStorage.getItem(HS)) || {}; } catch { return {}; } };
function saveHS(table, name, score) {
  const all = loadHS(), list = all[table] || []; list.push({ n: name, s: score, d: Date.now() }); list.sort((a, b) => b.s - a.s);
  all[table] = list.slice(0, 5); try { localStorage.setItem(HS, JSON.stringify(all)); } catch { }
  return all[table].findIndex(x => x.s === score && x.n === name);
}

// ---------- art ----------
const ART = {};
const img = p => { if (!ART[p]) { const im = new Image(); im.src = asset(p); ART[p] = im; } return ART[p]; };
const ok = im => im && im.complete && im.naturalWidth > 0;

function mountPinball(el, ctx) {
  const wrap = h('div', { class: 'pb-wrap' });
  const cv = h('canvas', { class: 'pb-cv' });
  const launchBtn = h('button', { class: 'pb-launch' }, 'PULL');
  const nudgeBtn = h('button', { class: 'pb-nudge' }, 'NUDGE');
  const board = h('div', { class: 'pb-board' });
  const over = h('div', { class: 'pb-over' });
  wrap.append(cv, board, launchBtn, nudgeBtn, over); el.append(wrap);
  const g = cv.getContext('2d');
  const resize = fitCanvas(cv, wrap, g, 2.6e6);
  let cache = null, cacheKey = '';
  const ro = new ResizeObserver(() => { resize(); cache = null; }); ro.observe(wrap); resize();
  const seat = ctx.seat, fine = matchMedia('(pointer: fine)').matches;
  // the humans at this screen take turns, one ball each, each with their own game
  const couch = ctx.mode === 'local' && ctx.inputAs ? ctx.players.map((p, i) => i).filter(i => !ctx.players[i].bot) : [seat];
  let tb = -1, def = null, games = [], cur = 0, roomSnap = null, started = false, finished = false;
  const start = (table, balls) => {
    tb = table; def = buildTable(table);
    games = couch.map(() => new Pinball(def, { balls }));
    cur = 0; started = true; finished = false; cache = null;
    if (couch.length > 1) games[0].say('PLAYER 1 UP', 2, true);
    img(`assets/pinball/pf_${def.id}.jpg`); img(`assets/pinball/bg_${def.id}.jpg`);
  };
  const G = () => games[cur];

  // ---- layout: backglass with the score display above the table on a tall screen, beside it on a wide one ----
  let L = null;
  const layout = () => {
    const cw = wrap.clientWidth, ch = wrap.clientHeight, land = cw > ch * 0.95;
    if (!land) {
      const bgH = 300, s = Math.min(cw / PW, ch / (PH + bgH + 10)), ox = (cw - PW * s) / 2, oy = Math.max(0, (ch - (PH + bgH + 10) * s) / 2);
      L = { land, s, tx: ox, ty: oy + (bgH + 10) * s, bx: ox, by: oy, bw: PW * s, bh: bgH * s };
    } else {
      const bw = 900, bh = 900 * 0.5625 + 300, s = Math.min(cw / (PW + bw + 30), ch / Math.max(PH, bh)), total = (PW + bw + 30) * s, ox = (cw - total) / 2;
      L = { land, s, tx: ox + (bw + 30) * s, ty: (ch - PH * s) / 2, bx: ox, by: (ch - bh * s) / 2, bw: bw * s, bh: bh * s };
    }
  };

  // ---- controls ----
  const flip = (side, on) => { if (!started || finished) return; G().setFlip(side, on); };
  const pull = on => { if (!started || finished) return; G().pull(on); };
  const nudge = () => { if (!started || finished) return; G().nudge((Math.random() - 0.5) * 2); };
  const keys = { KeyA: 'L', ArrowLeft: 'L', ShiftLeft: 'L', KeyD: 'R', ArrowRight: 'R', ShiftRight: 'R' };
  const kd = e => {
    if (e.repeat) { if (keys[e.code] || e.code === 'Space') e.preventDefault(); return; }
    if (keys[e.code]) { flip(keys[e.code], true); e.preventDefault(); }
    else if (['Space', 'KeyS', 'ArrowDown', 'Enter'].includes(e.code)) { pull(true); e.preventDefault(); }
    else if (['KeyW', 'ArrowUp'].includes(e.code)) { nudge(); e.preventDefault(); }
  };
  const ku = e => { if (keys[e.code]) flip(keys[e.code], false); else if (['Space', 'KeyS', 'ArrowDown', 'Enter'].includes(e.code)) pull(false); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  // touch: the left and right halves of the screen are the flippers
  const held = new Map();
  const pd = e => {
    if (e.target.closest('button, .pb-over.on')) return;
    const r = wrap.getBoundingClientRect(), side = e.clientX - r.left < r.width / 2 ? 'L' : 'R';
    held.set(e.pointerId, side); flip(side, true); e.preventDefault();
  };
  const pu = e => { const side = held.get(e.pointerId); if (side) { held.delete(e.pointerId); if (![...held.values()].includes(side)) flip(side, false); } };
  wrap.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
  launchBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pull(true); });
  launchBtn.addEventListener('pointerup', e => { e.stopPropagation(); pull(false); }); launchBtn.addEventListener('pointerleave', () => { if (G()?.pulling) pull(false); });
  nudgeBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); nudge(); });

  // ---- the static picture: painted playfield, walls, slingshots, ramps' rails, apron ----
  const bake = () => {
    const key = `${cv.width}x${cv.height}:${tb}`;
    if (cache && cacheKey === key) return cache;
    const pf = img(`assets/pinball/pf_${def.id}.jpg`); if (!ok(pf)) return null;
    cache ||= document.createElement('canvas'); cache.width = Math.ceil(PW * L.s * dpx()); cache.height = Math.ceil(PH * L.s * dpx()); cacheKey = key;
    const c = cache.getContext('2d'), k = L.s * dpx(), th = def.theme;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.drawImage(pf, 0, 0, PW, PH);
    const vg = c.createRadialGradient(PW / 2, PH * 0.55, 100, PW / 2, PH * 0.55, 700); vg.addColorStop(0, 'rgba(0,0,0,0.42)'); vg.addColorStop(1, 'rgba(0,0,0,0.2)'); c.fillStyle = vg; c.fillRect(0, 0, PW, PH);
    // plunger lane
    const lx = def.left ? 0 : 556; c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(lx + (def.left ? 4 : 0), 330, 40, PH - 330);
    // slingshot plastics
    for (const w of def.walls) if (w.kind === 'sling' && w.id.startsWith('sling')) {
      const other = def.walls.filter(v => v.kind === 'wall' && (same(v.a, w.a) || same(v.b, w.a) || same(v.a, w.b) || same(v.b, w.b)));
      const pts = new Set([w.a, w.b, ...other.flatMap(v => [v.a, v.b])].map(p => p.join(',')));
      const P = [...pts].map(s => s.split(',').map(Number));
      if (P.length === 3) { c.fillStyle = th.cap + 'cc'; c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); c.fill(); }
    }
    // rails and walls
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const w of def.walls) {
      if (w.kind === 'drop' || w.kind === 'target') continue;
      c.strokeStyle = w.kind === 'sling' ? '#fafafa' : '#0b0b10'; c.lineWidth = w.kind === 'sling' ? 6 : 10; c.beginPath(); c.moveTo(...w.a); c.lineTo(...w.b); c.stroke();
      if (w.kind !== 'sling') { c.strokeStyle = th.rail; c.lineWidth = 3.5; c.shadowColor = th.rail; c.shadowBlur = 8; c.beginPath(); c.moveTo(...w.a); c.lineTo(...w.b); c.stroke(); c.shadowBlur = 0; }
    }
    for (const p of def.circles) if (p.kind === 'post') { c.fillStyle = '#e5e7eb'; c.beginPath(); c.arc(p.x, p.y, p.r + 2, 0, 6.28); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(p.x, p.y, p.r - 2, 0, 6.28); c.fill(); }
    // bumper bases
    for (const b of def.circles) if (b.kind === 'bumper') { c.fillStyle = '#000a'; c.beginPath(); c.arc(b.x + 4, b.y + 6, b.r + 6, 0, 6.28); c.fill(); c.fillStyle = '#1f2937'; c.beginPath(); c.arc(b.x, b.y, b.r + 5, 0, 6.28); c.fill(); }
    // scoops
    for (const s of def.sensors) if (s.kind === 'scoop') { const gr = c.createRadialGradient(s.x, s.y, 2, s.x, s.y, 24); gr.addColorStop(0, '#000'); gr.addColorStop(0.7, '#111'); gr.addColorStop(1, th.rail); c.fillStyle = gr; c.beginPath(); c.arc(s.x, s.y, 24, 0, 6.28); c.fill(); }
    // apron across the bottom
    c.fillStyle = '#0b0b12'; c.beginPath(); c.moveTo(0, 1050); c.lineTo(150, 1050); c.lineTo(200, PH); c.lineTo(0, PH); c.fill(); c.beginPath(); c.moveTo(PW, 1050); c.lineTo(410, 1050); c.lineTo(360, PH); c.lineTo(PW, PH); c.fill();
    c.strokeStyle = th.rail; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 1050); c.lineTo(150, 1050); c.lineTo(200, PH); c.moveTo(PW, 1050); c.lineTo(410, 1050); c.lineTo(360, PH); c.stroke();
    c.fillStyle = th.accent; c.font = '700 22px Rajdhani, sans-serif'; c.textAlign = 'center'; c.fillText(def.name.toUpperCase(), 150, 1084); c.fillText(def.level.toUpperCase(), 440, 1084);
    return cache;
  };
  const same = (a, b) => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5;
  const dpx = () => cv.width / wrap.clientWidth;

  // ---- dot-matrix score display ----
  const dmd = document.createElement('canvas'); dmd.width = 128; dmd.height = 32;
  const dg = dmd.getContext('2d', { willReadFrequently: true });
  let gridPat = null;
  const drawDMD = (x, y, w, hh) => {
    const game = G(), th = def.theme;
    dg.fillStyle = '#000'; dg.fillRect(0, 0, 128, 32); dg.fillStyle = '#fff'; dg.textBaseline = 'middle'; dg.textAlign = 'center';
    const msg = game.msgs[game.msgs.length - 1];
    if (msg && msg.big) {
      const parts = msg.text.split(' · ');
      if (parts.length > 1) { dg.font = 'bold 11px monospace'; dg.fillText(parts[0], 64, 10, 126); dg.fillText(parts[1], 64, 23, 126); }
      else { dg.font = `bold ${msg.text.length > 12 ? 12 : 16}px monospace`; dg.fillText(msg.text, 64, 16, 126); }
    } else {
      dg.font = 'bold 8px monospace'; dg.textAlign = 'left';
      dg.fillText(couch.length > 1 ? `P${cur + 1} ${ctx.players[couch[cur]]?.name.slice(0, 8)}` : `BALL ${game.ballNo}/${game.ballsTotal}`, 2, 5);
      dg.textAlign = 'right'; dg.fillText(couch.length > 1 ? `BALL ${game.ballNo}` : game.mult > 1 ? `${game.mult}X` : '', 126, 5);
      dg.textAlign = 'center'; dg.font = 'bold 15px monospace'; dg.fillText(game.score.toLocaleString(), 64, 19, 126);
      dg.font = 'bold 7px monospace'; if (msg) dg.fillText(msg.text, 64, 29, 126);
      else if (game.balls.some(b => b.inLane && b.vy === 0)) dg.fillText(G().pulling ? 'LET GO TO LAUNCH' : fine ? 'HOLD SPACE TO PULL' : 'HOLD PULL TO LAUNCH', 64, 29);
    }
    // threshold to on/off dots
    const id = dg.getImageData(0, 0, 128, 32), d = id.data, [cr, cg, cb] = hex(th.dmd);
    for (let i = 0; i < d.length; i += 4) { const on = d[i] > 90; d[i] = on ? cr : 34; d[i + 1] = on ? cg : 16; d[i + 2] = on ? cb : 8; d[i + 3] = 255; }
    dg.putImageData(id, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(dmd, x, y, w, hh); g.imageSmoothingEnabled = true;
    // the dot grid
    const cell = w / 128;
    if (!gridPat || gridPat.cell !== cell) {
      const pc = document.createElement('canvas'), n = Math.max(2, Math.round(cell)); pc.width = pc.height = n; const pg = pc.getContext('2d');
      pg.fillStyle = '#000'; pg.fillRect(0, 0, n, n); pg.globalCompositeOperation = 'destination-out'; pg.beginPath(); pg.arc(n / 2, n / 2, n * 0.4, 0, 6.28); pg.fill();
      gridPat = g.createPattern(pc, 'repeat'); gridPat.cell = cell;
    }
    g.save(); g.translate(x, y); g.fillStyle = gridPat; g.fillRect(0, 0, w, hh); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; g.filter = 'blur(4px)'; g.drawImage(dmd, x, y, w, hh); g.restore();
  };
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

  // ---- per-frame drawing ----
  let raf, last = performance.now(), lastReport = 0;
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!started || cv.width < 2) return;
    const now = performance.now(), dt = Math.min(0.033, (now - last) / 1000); last = now;
    const game = G();
    if (!finished) { game.step(dt); handle(game); }
    layout();
    const k = dpx(), s = L.s, th = def.theme, t = game.t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050508'; g.fillRect(0, 0, cv.width, cv.height);
    // backglass
    const bg = img(`assets/pinball/bg_${def.id}.jpg`);
    g.setTransform(k, 0, 0, k, 0, 0);
    const artH = L.land ? L.bw * 0.5625 : L.bh - 112 * s;
    if (ok(bg)) { g.save(); g.beginPath(); g.rect(L.bx, L.by, L.bw, artH); g.clip(); const sc = Math.max(L.bw / bg.naturalWidth, artH / bg.naturalHeight); g.drawImage(bg, L.bx + (L.bw - bg.naturalWidth * sc) / 2, L.by + (artH - bg.naturalHeight * sc) / 2, bg.naturalWidth * sc, bg.naturalHeight * sc); g.restore(); }
    g.strokeStyle = th.rail; g.lineWidth = 2; g.strokeRect(L.bx, L.by, L.bw, L.bh);
    const dH = L.bh - artH - 12 * s, dW = Math.min(L.bw - 20 * s, dH * 4);
    g.fillStyle = '#000'; g.fillRect(L.bx, L.by + artH, L.bw, L.bh - artH);
    drawDMD(L.bx + (L.bw - dW) / 2, L.by + artH + 6 * s, dW, dW / 4);
    // the table
    g.setTransform(k * s, 0, 0, k * s, L.tx * k, L.ty * k);
    const base = bake();
    if (base) { g.save(); g.setTransform(1, 0, 0, 1, L.tx * k, L.ty * k); g.drawImage(base, 0, 0); g.restore(); }
    // lights and parts that change
    for (const ln of game.lanes) ln.xs.forEach((x, i) => {
      const lit = ln.lit[i]; glowDot(x, ln.y + 4, 13, lit ? th.accent : '#33333a', lit ? 1 : 0.6);
      g.fillStyle = lit ? '#111' : '#aaa'; g.font = '700 15px Rajdhani'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ln.labels?.[i] || '', x, ln.y + 5);
    });
    for (const bank of game.drops) bank.targets.forEach((w, i) => {
      const down = bank.down[i];
      g.lineCap = 'butt'; g.strokeStyle = down ? '#ffffff22' : th.cap; g.lineWidth = down ? 3 : 11; g.beginPath(); g.moveTo(...w.a); g.lineTo(...w.b); g.stroke();
      if (!down) { g.strokeStyle = '#ffffff99'; g.lineWidth = 2; g.beginPath(); g.moveTo(...w.a); g.lineTo(...w.b); g.stroke(); }
    });
    for (const w of def.walls) if (w.kind === 'target') { const f = game.flash[w.id] > t; g.lineCap = 'round'; g.strokeStyle = f ? '#fff' : th.accent; g.lineWidth = 10; g.beginPath(); g.moveTo(...w.a); g.lineTo(...w.b); g.stroke(); }
    for (const w of def.walls) if (w.kind === 'sling' && game.flash[w.id] > t) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.shadowColor = th.glow; g.shadowBlur = 20; g.beginPath(); g.moveTo(...w.a); g.lineTo(...w.b); g.stroke(); g.shadowBlur = 0; }
    for (const b of def.circles) if (b.kind === 'bumper') {
      const f = game.flash[b.id] > t, gr = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 2, b.x, b.y, b.r);
      gr.addColorStop(0, f ? '#fff' : '#ffffffaa'); gr.addColorStop(0.35, f ? th.glow : th.cap); gr.addColorStop(1, '#000000aa');
      if (f) { g.shadowColor = th.glow; g.shadowBlur = 30; }
      g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.28); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = f ? '#fff' : th.glow; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, b.r + 3, 0, 6.28); g.stroke();
    }
    for (const sn of def.sensors) {
      if (sn.kind === 'spinner') { const a = game.spinners[sn.id]?.a || 0; g.strokeStyle = '#e5e7eb'; g.lineWidth = 4 + Math.abs(Math.sin(a)) * 6; g.beginPath(); g.moveTo(sn.sx - sn.w / 2, sn.sy); g.lineTo(sn.sx + sn.w / 2, sn.sy); g.stroke(); }
      if (sn.kind === 'scoop') { const lit = game.lockLit || game.multi; glowDot(sn.x, sn.y - 40, 11, lit ? '#facc15' : '#3f3f46', lit ? (Math.sin(t * 8) > 0 ? 1 : 0.4) : 0.5); g.fillStyle = '#ddd'; g.font = '700 13px Rajdhani'; g.textAlign = 'center'; g.fillText(game.multi ? 'SUPER' : lit ? 'LOCK' : sn.label, sn.x, sn.y - 60); }
      if (sn.kind === 'outlane' && sn.kickback) glowDot((sn.x0 + sn.x1) / 2, 960, 9, game.kick ? '#22c55e' : '#3f3f46', game.kick ? 1 : 0.5);
    }
    // multiplier and shoot-again inserts above the flippers
    [2, 3, 4, 5].forEach((m, i) => { const x = 232 + i * 32; glowDot(x, 905, 11, game.mult >= m ? th.accent : '#2a2a30', game.mult >= m ? 1 : 0.6); g.fillStyle = game.mult >= m ? '#000' : '#888'; g.font = '700 11px Rajdhani'; g.textAlign = 'center'; g.fillText(m + 'X', x, 906); });
    const saving = game.saveUntil > t; glowDot(280, 1085, 12, saving ? '#f43f5e' : '#2a2a30', saving ? (game.saveUntil - t < 2 ? (Math.sin(t * 14) > 0 ? 1 : 0.3) : 1) : 0.5);
    if (game.x2Until > t) { g.fillStyle = th.accent; g.font = '700 20px Rajdhani'; g.textAlign = 'center'; g.fillText('2X SCORING', 280, 860); }
    // ramps: translucent plastic with rails, the ball rides on top
    for (const rp of game.ramps) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = rp.col + '55'; g.lineWidth = 40; path(rp.path); g.stroke();
      g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; offsetPath(rp.path, 19); offsetPath(rp.path, -19);
      const e = rp.path[0], blink = game.multi ? Math.sin(t * 10) > 0 : Math.sin(t * 3) > 0.3; glowDot(e[0], e[1] + 34, 9, game.multi ? '#facc15' : rp.col, blink ? 1 : 0.4);
    }
    // flippers
    for (const f of game.flip) {
      const tx = f.x + Math.cos(f.ang) * f.len, ty = f.y + Math.sin(f.ang) * f.len, nx = -Math.sin(f.ang), ny = Math.cos(f.ang);
      g.fillStyle = '#f8fafc'; g.beginPath(); g.arc(f.x, f.y, f.r0 + 1, 0, 6.28); g.arc(tx, ty, f.r1 + 1, 0, 6.28); g.fill();
      g.beginPath(); g.moveTo(f.x + nx * (f.r0 + 1), f.y + ny * (f.r0 + 1)); g.lineTo(tx + nx * (f.r1 + 1), ty + ny * (f.r1 + 1)); g.lineTo(tx - nx * (f.r1 + 1), ty - ny * (f.r1 + 1)); g.lineTo(f.x - nx * (f.r0 + 1), f.y - ny * (f.r0 + 1)); g.fill();
      g.fillStyle = th.cap; g.beginPath(); g.arc(f.x, f.y, f.r0 - 3, 0, 6.28); g.arc(tx, ty, f.r1 - 2.5, 0, 6.28); g.fill();
      g.beginPath(); g.moveTo(f.x + nx * (f.r0 - 3), f.y + ny * (f.r0 - 3)); g.lineTo(tx + nx * (f.r1 - 2.5), ty + ny * (f.r1 - 2.5)); g.lineTo(tx - nx * (f.r1 - 2.5), ty - ny * (f.r1 - 2.5)); g.lineTo(f.x - nx * (f.r0 - 3), f.y - ny * (f.r0 - 3)); g.fill();
      g.fillStyle = '#e5e7eb'; g.beginPath(); g.arc(f.x, f.y, 4, 0, 6.28); g.fill();
    }
    // plunger
    const px = def.launch.x, pull = game.plunger, py = def.launch.y + R + 4 + pull * 60;
    g.fillStyle = '#9ca3af'; g.fillRect(px - 4, py, 8, PH - py); g.fillStyle = th.cap; g.fillRect(px - 15, py, 30, 10);
    g.strokeStyle = '#d1d5db'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 9; i++) { const yy = py + 12 + i * (PH - py - 12) / 9; g.moveTo(px - 10, yy); g.lineTo(px + 10, yy + 4); } g.stroke();
    // balls: the ones on the table, then the ones riding a ramp (higher, bigger shadow)
    for (const up of [false, true]) for (const b of game.balls) {
      if (!!b.rail !== up) continue;
      const lift = up ? 1.12 : 1;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(b.x + (up ? 9 : 4), b.y + (up ? 12 : 5), R * lift, 0, 6.28); g.fill();
      const gr = g.createRadialGradient(b.x - 4, b.y - 5, 1, b.x, b.y, R * lift); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#d4d4d8'); gr.addColorStop(0.8, '#52525b'); gr.addColorStop(1, '#18181b');
      g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, R * lift, 0, 6.28); g.fill();
    }
    if (game.tilted) { g.fillStyle = '#ef4444'; g.font = '700 70px Rajdhani'; g.textAlign = 'center'; g.fillText('TILT', PW / 2, 520); }
    launchBtn.classList.toggle('on', !finished && game.balls.some(b => b.inLane && b.vy === 0));
    if (now - lastReport > 250) { lastReport = now; report(); }
  };
  const path = P => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); };
  const offsetPath = (P, d) => { g.beginPath(); P.forEach((p, i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L2 = Math.hypot(dx, dy) || 1; g[i ? 'lineTo' : 'moveTo'](p[0] - dy / L2 * d, p[1] + dx / L2 * d); }); g.stroke(); };
  const glowDot = (x, y, r, col, a) => { g.globalAlpha = a; if (a > 0.9) { g.shadowColor = col; g.shadowBlur = 18; } g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); g.shadowBlur = 0; g.globalAlpha = 1; };

  // ---- sounds, turns and reporting ----
  let lastWall = 0;
  const handle = game => {
    for (const e of game.events) {
      const k = e[0];
      if (k === 'bumper') sfx('pop'); else if (k === 'sling') sfx('clack', 4); else if (k === 'flip') sfx('tock', 2);
      else if (k === 'fhit') { if (e[1] > 3) buzz(10); } else if (k === 'wall') { if (performance.now() - lastWall > 80) { lastWall = performance.now(); sfx('tock', Math.min(4, e[1])); } }
      else if (k === 'drop' || k === 'target' || k === 'lane') sfx('tick'); else if (k === 'bank' || k === 'mult' || k === 'lock') sfx('taskdone');
      else if (k === 'launch') sfx('whistle'); else if (k === 'ramp' || k === 'orbit') sfx('power'); else if (k === 'scoop' || k === 'kick') sfx('clack', 6);
      else if (k === 'jackpot' || k === 'multi' || k === 'extra') { sfx('win'); buzz([40, 30, 80]); } else if (k === 'drain') sfx('bad'); else if (k === 'save') sfx('ping');
      else if (k === 'tilt') { sfx('alarm'); buzz(300); } else if (k === 'nudge') buzz(25);
      if (k === 'drain' || k === 'over') nextTurn(k === 'over');
    }
    game.events = [];
  };
  const nextTurn = wasOver => {
    if (couch.length < 2) { if (wasOver) finish(); return; }
    const order = couch.map((_, i) => (cur + 1 + i) % couch.length).filter(i => !games[i].over);
    if (!order.length) return finish();
    report(); cur = order[0]; G().say(`PLAYER ${cur + 1} UP`, 2, true);
  };
  const report = () => games.forEach((game, i) => { const s = couch[i], msg = { sc: game.score, b: game.ballNo }; if (s === seat) ctx.input(msg); else ctx.inputAs(s, msg); });
  const finish = () => {
    if (finished) return; finished = true;
    games.forEach((game, i) => { const s = couch[i], msg = { sc: game.score, b: game.ballNo, over: 1 }; if (s === seat) ctx.input(msg); else ctx.inputAs(s, msg); saveHS(def.id, ctx.players[s]?.name || '?', game.score); });
    const list = loadHS()[def.id] || [];
    games.forEach((game, i) => { game.rank = list.findIndex(x => x.s === game.score && x.n === (ctx.players[couch[i]]?.name || '?')); });
    renderOver();
  };

  // the room's standings beside the table
  const renderBoard = () => {
    if (!roomSnap || ctx.players.length < 2) { board.replaceChildren(); return; }
    board.replaceChildren(h('b', null, 'ROOM'), ...roomSnap.rows.map((r, i) => [r, i]).sort((a, b) => b[0][0] - a[0][0]).map(([r, i]) =>
      h('div', { class: i === seat ? 'me' : '' }, h('i', { style: { background: COLORS[i % COLORS.length] } }), `${ctx.players[i]?.name || '?'}`, h('span', null, `${r[0].toLocaleString()}${r[2] ? ' ✓' : ` · B${r[1]}`}`))));
  };
  let overKey = '';
  const renderOver = () => {
    const done = roomSnap?.done, key = finished ? 'fin' + (done ? 'done' : '') : '';
    if (key === overKey) return; overKey = key;
    over.replaceChildren(); over.className = 'pb-over' + (key ? ' on' : '');
    if (!key) return;
    const hs = (loadHS()[def.id] || []);
    over.append(h('div', { class: 'pb-card' },
      h('h2', null, 'GAME OVER'),
      ...games.map((game, i) => h('p', { class: 'pb-final' }, `${couch.length > 1 ? (ctx.players[couch[i]]?.name || '?') + ': ' : ''}${game.score.toLocaleString()}`, game.rank === 0 ? h('b', null, ' · NEW HIGH SCORE!') : game.rank > 0 ? h('b', null, ` · #${game.rank + 1} on this table`) : null)),
      done ? h('div', { class: 'pb-room' }, h('b', null, `${done.table[0].name} wins the room`), ...done.table.map((r, k) => h('div', null, `${k + 1}. ${r.name}`, h('span', null, r.score.toLocaleString())))) : ctx.players.length > couch.length ? h('p', { class: 'muted' }, 'Waiting for the others to finish…') : null,
      h('div', { class: 'pb-hs' }, h('b', null, `${def.name} high scores`), ...hs.map((x, k) => h('div', null, `${k + 1}. ${x.n}`, h('span', null, x.s.toLocaleString())))),
      ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another game')));
  };

  raf = requestAnimationFrame(draw);
  return {
    update(snap) {
      roomSnap = snap;
      if (!started) start(snap.tb, snap.balls);
      renderBoard();
      if (finished) renderOver();
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); },
  };
}

export default {
  meta: { levels: true, couch: true, id: 'pinball', name: 'Pinball', min: 1, max: 6, realtime: true, hz: 8, wide: true,
    blurb: 'Five painted tables from Easy to Expert. Ramps, multiball, jackpots.',
    rules: 'Flippers: <b>A</b> and <b>D</b> (or the arrow keys, or Shift), or on a phone tap the left and right half of the screen. Launch: hold <b>Space</b> (or S / ↓, or the PULL button) to pull the plunger back and let go to fire; the longer you pull, the harder the shot. Nudge the table with <b>W</b> (or ↑, or NUDGE), but nudge too much and it tilts.<br><br><b>The tables</b> (pick one in the lobby): Neon Nights (Easy), Deep Sea (Normal), Dragon\'s Keep (Normal+, plunger on the left), Haunted Manor (Hard) and Inferno (Expert, plunger on the left). Harder tables have a faster ball, shorter flippers, wider outlanes and a shorter ball save.<br><br><b>Scoring.</b> Light all the top lanes to raise the bonus multiplier (the flippers move the lit lanes). Clear a drop-target bank or hit the table\'s targets to light the lock, then shoot the scoop to lock balls; lock enough for <b>multiball</b>, where ramps score jackpots and the scoop a super jackpot. Ramps back to back score combos. The scoop also hands out mystery awards: points, double scoring, ball save, kickback or an extra ball.<br><br>Everyone plays their own table at the same time and the best score wins. Two people on one device take turns ball by ball. Each table keeps its top 5 scores on this device.',
    options: [
      { key: 'table', label: 'Table', def: 'neon', choices: TABLES.map(t => [`${t.name} (${t.level})`, t.id]) },
      { key: 'balls', label: 'Balls', def: 3, choices: [['3', 3], ['5', 5]] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountPinball(el, ctx); },
};
