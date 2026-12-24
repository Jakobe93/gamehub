// Blockfall: falling blocks for 1-6. Everyone gets the same pieces in the same order. Battle: clearing lines sends
// grey rows to an opponent, last one standing wins. Marathon: highest score. Sprint: first to 40 lines.
// Each human plays their well on their own screen (the controls can't wait for the network); the room routes the
// garbage between players and runs the bots' wells. Rules live in blockfall-core.js.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { Well, COLS, ROWS, VIS, CELLS, PIECES, bestPlacement } from './blockfall-core.js';

const MODES = { battle: 'Battle', marathon: 'Marathon', sprint: 'Sprint 40' };
// ---------- the room ----------
const BOT_PPS = [0, 0.7, 1.1, 1.7, 2.6, 3.8], BOT_NOISE = [0, 4, 2, 0.8, 0.25, 0];
function setup(p, o = {}) {
  const mode = MODES[o.mode] ? o.mode : 'battle', seed = (Math.random() * 2 ** 31) | 0, lv0 = +o.level || 1;
  const st = { p, mode: p.length === 1 && mode === 'battle' ? 'marathon' : mode, seed, lv0, t: 0, done: null, gid: 1, out: 0,
    rows: p.map(pl => ({ score: 0, lines: 0, lvl: lv0, alive: true, pic: '.'.repeat(200), sent: 0, inbox: [], place: 0, time: 0, bot: !!pl.bot, level: pl.level || 2, target: -1 })) };
  st.wells = p.map((pl, i) => pl.bot ? Object.assign(new Well(seed, { level: lv0 }), { next_t: 3.2 + Math.random() * 0.4 }) : null);
  return st;
}
function route(st, from, n) {
  if (st.mode !== 'battle' || n <= 0) return;
  const alive = st.rows.map((r, i) => i).filter(i => i !== from && st.rows[i].alive);
  if (!alive.length) return;
  const r = st.rows[from]; r.target = alive[(alive.indexOf(r.target) + 1) % alive.length] ?? alive[0];
  const hole = Math.floor(Math.random() * COLS), to = st.rows[r.target];
  if (st.wells[r.target]) st.wells[r.target].addGarbage(n, hole); else to.inbox.push([st.gid++, n, hole]);
}
function knockOut(st, i) {
  const r = st.rows[i]; if (!r.alive) return;
  r.alive = false; r.time = st.t; r.place = st.rows.filter(x => x.alive).length + 1;
}
function input(st, seat, i) {
  const r = st.rows[seat]; if (!r || st.done) return;
  if (typeof i.sc === 'number') r.score = Math.max(0, i.sc | 0);
  if (typeof i.ln === 'number') r.lines = Math.max(0, i.ln | 0);
  if (typeof i.lv === 'number') r.lvl = Math.max(1, i.lv | 0);
  if (typeof i.pic === 'string' && i.pic.length === 200) r.pic = i.pic.replace(/[^.1-8]/g, '.');
  if (typeof i.sent === 'number' && i.sent > r.sent) { route(st, seat, Math.min(20, (i.sent | 0) - r.sent)); r.sent = i.sent | 0; }
  if (typeof i.ack === 'number') r.inbox = r.inbox.filter(g => g[0] > i.ack);
  if (i.over && r.alive) knockOut(st, seat);
  if (i.fin && r.alive && st.mode === 'sprint') { r.time = st.t; r.fin = true; knockOut(st, seat); r.place = 0; }
}
function step(st, dt) {
  if (st.done) return;
  st.t += dt;
  // bots: one piece every so often, placed where it looks best
  st.wells.forEach((w, i) => {
    if (!w || !st.rows[i].alive) return;
    const r = st.rows[i];
    if (st.t >= w.next_t) {
      const pps = BOT_PPS[r.level] * (1 + 0.06 * (w.level - 1)), best = bestPlacement(w, BOT_NOISE[r.level] + Math.max(0, w.level - 9) * 0.5);
      if (best) { if (best.hold) w.doHold(); const c = { ...w.cur, rot: best.rot, x: best.x, y: 0 }; if (!w.fits(c)) c.y = -1; if (w.fits(c)) w.cur = c; } w.hard();
      w.next_t = st.t + 1 / pps * (0.7 + Math.random() * 0.6);
      const before = r.sent; r.sent = w.sent; route(st, i, r.sent - before);
      r.score = w.score; r.lines = w.lines; r.lvl = w.level; r.pic = w.pic(); w.events = [];
      if (w.over) knockOut(st, i);
      if (st.mode === 'sprint' && w.lines >= 40 && r.alive) { r.fin = true; r.time = st.t; knockOut(st, i); r.place = 0; }
    }
  });
  const alive = st.rows.filter(r => r.alive);
  const end = st.mode === 'battle' ? alive.length <= 1 : st.mode === 'sprint' ? st.rows.some(r => r.fin) || !alive.length : !alive.length;
  if (end) {
    let w;
    if (st.mode === 'battle') w = alive.length ? st.rows.indexOf(alive[0]) : st.rows.map((r, i) => [r.time, i]).sort((a, b) => b[0] - a[0])[0][1];
    else if (st.mode === 'sprint') { const f = st.rows.map((r, i) => [r, i]).filter(([r]) => r.fin).sort((a, b) => a[0].time - b[0].time); w = f.length ? f[0][1] : st.rows.map((r, i) => [r.lines, i]).sort((a, b) => b[0] - a[0])[0][1]; }
    else w = st.rows.map((r, i) => [r.score, i]).sort((a, b) => b[0] - a[0])[0][1];
    const table = st.rows.map((r, i) => ({ seat: i, name: st.p[i].name, score: r.score, lines: r.lines, time: r.time, fin: !!r.fin })).sort((a, b) => a.seat === w ? -1 : b.seat === w ? 1 : st.mode === 'marathon' ? b.score - a.score : st.mode === 'sprint' ? (b.fin - a.fin) || (a.fin ? a.time - b.time : b.lines - a.lines) : b.time - a.time);
    st.done = { w: [w], table, mode: st.mode };
  }
}
const botInput = () => null;
function snapshot(st, seat, frame) {
  const s = { mode: st.mode, seed: st.seed, lv0: st.lv0, t: Math.round(st.t * 10) / 10, rows: st.rows.map(r => [r.score, r.lines, r.lvl, r.alive ? 1 : 0, r.sent, r.fin ? 1 : 0]), inbox: st.rows[seat]?.inbox || [] };
  if (frame % 3 === 0) s.pics = st.rows.map(r => r.pic);
  if (st.done) s.done = st.done;
  return s;
}

// ---------- the screen ----------
const ART = {};
const img = p => { if (!ART[p]) { const im = new Image(); im.src = asset(p); ART[p] = im; } return ART[p]; };
const ok = im => im && im.complete && im.naturalWidth > 0;
const BEST = 'gn.blockfall.best';
const loadBest = () => { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch { return {}; } };
const CALL = { 1: 'SINGLE', 2: 'DOUBLE', 3: 'TRIPLE', 4: 'QUAD!' };

function mountBlockfall(el, ctx) {
  const wrap = h('div', { class: 'bf-wrap' });
  const cv = h('canvas', { class: 'bf-cv' });
  const pad = h('div', { class: 'bf-pad' }, ...[['HOLD', 'hold'], ['⟲', 'ccw'], ['⟳', 'cw'], ['DROP', 'drop']].map(([l, a]) => h('button', { 'data-a': a }, l)));
  const over = h('div', { class: 'bf-over' });
  wrap.append(cv, pad, over); el.append(wrap);
  const g = cv.getContext('2d');
  const resize = fitCanvas(cv, wrap, g, 2.4e6);
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const seat = ctx.seat, coarse = matchMedia('(pointer: coarse)').matches;
  let well = null, room = null, startAt = 0, ackId = 0, lastReport = 0, finished = false, pics = [], mode = 'battle';
  const fx = []; let shake = 0, flashRows = null, callout = null;
  for (let k = 1; k <= 8; k++) img(`assets/blockfall/b${k}.png`); img('assets/blockfall/bg.jpg');

  // ---- controls ----
  const held = new Set(); let das = { dir: 0, t: 0, rep: 0 }, softHeld = false;
  const act = a => {
    if (!well || well.over || finished || performance.now() < startAt) return;
    if (a === 'left') well.move(-1); else if (a === 'right') well.move(1); else if (a === 'cw') well.rotate(1); else if (a === 'ccw') well.rotate(-1);
    else if (a === 'drop') well.hard(); else if (a === 'hold') well.doHold(); else if (a === 'down') well.soft();
  };
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'cw', KeyX: 'cw', KeyW: 'cw', KeyZ: 'ccw', ControlLeft: 'ccw', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold', ArrowDown: 'down', KeyS: 'down' };
  const kd = e => {
    const a = KEY[e.code]; if (!a) return; e.preventDefault(); if (e.repeat) return;
    held.add(a);
    if (a === 'left' || a === 'right') { das = { dir: a === 'left' ? -1 : 1, t: 0, rep: 0 }; act(a); }
    else if (a === 'down') softHeld = true; else act(a);
  };
  const ku = e => { const a = KEY[e.code]; if (!a) return; held.delete(a); if (a === 'down') softHeld = false; if ((a === 'left' && das.dir < 0) || (a === 'right' && das.dir > 0)) das.dir = held.has('left') ? -1 : held.has('right') ? 1 : 0; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  // touch: drag sideways to slide, drag down to drop faster, flick down to slam, tap to turn (left half: back), flick up to hold
  let touch = null;
  const cellPx = () => L ? L.cell : 30;
  const pd = e => { if (e.target.closest('button, .bf-over.on')) return; touch = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), cx: 0, cy: 0, moved: false }; e.preventDefault(); };
  const pm = e => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y, c = cellPx() * 0.85;
    const nx = Math.trunc(dx / c); while (touch.cx < nx) { act('right'); touch.cx++; touch.moved = true; } while (touch.cx > nx) { act('left'); touch.cx--; touch.moved = true; }
    const ny = Math.max(0, Math.trunc(dy / c)); while (touch.cy < ny) { act('down'); touch.cy++; touch.moved = true; }
    e.preventDefault();
  };
  const pu = e => {
    if (!touch || e.pointerId !== touch.id) return;
    const dt = performance.now() - touch.t, dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (dt < 260 && dy > cellPx() * 2.5 && Math.abs(dy) > Math.abs(dx) * 1.5) act('drop');
    else if (dt < 260 && dy < -cellPx() * 2 && Math.abs(dy) > Math.abs(dx)) act('hold');
    else if (!touch.moved && Math.hypot(dx, dy) < 12) { const r = wrap.getBoundingClientRect(); act(e.clientX - r.left < r.width / 2 ? 'ccw' : 'cw'); }
    touch = null;
  };
  wrap.addEventListener('pointerdown', pd); wrap.addEventListener('pointermove', pm, { passive: false }); window.addEventListener('pointerup', pu);
  pad.addEventListener('pointerdown', e => { const a = e.target.closest('button')?.dataset.a; if (a) { e.preventDefault(); e.stopPropagation(); act(a); } });

  // ---- layout: the well in the middle, hold and stats on the left, next pieces on the right, rivals above or beside ----
  let L = null;
  const layout = () => {
    const cw = wrap.clientWidth, ch = wrap.clientHeight - (coarse ? 64 : 0), others = ctx.players.length - 1, wide = cw > ch * 0.9;
    const top = !wide && others ? Math.min(110, ch * 0.16) : 12;
    const side = wide && others ? Math.min(260, cw * 0.24) : 0;
    const narrow = cw - side < 560, pw = narrow ? 3.1 : 4, gap = narrow ? 0.35 : 0.7; // side panel width and gap, in cells
    const cell = Math.floor(Math.min((ch - top - 16) / VIS, (cw - side - 16) / (COLS + 2 * (pw + gap) + 0.4)));
    const bw = cell * COLS, bh = cell * VIS, x = Math.round((cw - side - bw) / 2), y = Math.round(top + (ch - top - bh) / 2);
    L = { cw, ch, cell, x, y, bw, bh, top, side, wide, pw, gap, narrow };
  };
  // ---- drawing ----
  const block = (k, x, y, s, a = 1) => { const im = img(`assets/blockfall/b${k}.png`); if (a !== 1) g.globalAlpha = a; if (ok(im)) g.drawImage(im, x, y, s, s); else { g.fillStyle = ['#000', '#22d3ee', '#facc15', '#a855f7', '#22c55e', '#ef4444', '#3b82f6', '#f97316', '#64748b'][k]; g.fillRect(x + 1, y + 1, s - 2, s - 2); } if (a !== 1) g.globalAlpha = 1; };
  const piecePreview = (p, cx, cy, s) => { const cells = CELLS[p][0], xs = cells.map(c => c[1]), ys = cells.map(c => c[0]); const w = (Math.max(...xs) - Math.min(...xs) + 1) * s, hh = (Math.max(...ys) - Math.min(...ys) + 1) * s; for (const [yy, xx] of cells) block(PIECES.indexOf(p) + 1, cx - w / 2 + (xx - Math.min(...xs)) * s, cy - hh / 2 + (yy - Math.min(...ys)) * s, s); };
  const mini = (pic, x, y, s, name, col, alive, inc) => {
    g.fillStyle = '#05070dcc'; g.fillRect(x - 2, y - 2, s * COLS + 4, s * VIS + 4);
    for (let i = 0; i < 200; i++) { const v = pic?.charCodeAt(i) - 48; if (v > 0 && v < 9) { g.fillStyle = ['', '#22d3ee', '#facc15', '#a855f7', '#22c55e', '#ef4444', '#3b82f6', '#f97316', '#64748b'][v]; g.fillRect(x + (i % 10) * s, y + Math.floor(i / 10) * s, s - 0.5, s - 0.5); } }
    if (!alive) { g.fillStyle = '#000a'; g.fillRect(x, y, s * COLS, s * VIS); }
    g.fillStyle = col; g.font = `700 ${Math.max(14, s * 1.6)}px Rajdhani`; g.textAlign = 'center'; g.fillText(name.replace(/^Bot /, ''), x + s * 5, y + s * VIS + Math.max(14, s * 2.2), L.wide ? s * (COLS + 1) : L.cw / Math.max(1, ctx.players.length - 1) - 8);
  };
  let raf, last = performance.now();
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!well || cv.width < 2) return;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    layout(); const k = cv.width / wrap.clientWidth, { cell: c, x: bx, y: by } = L;
    // play
    if (!finished && now >= startAt && !well.over) {
      if (das.dir) { das.t += dt; if (das.t > 0.15) { das.rep += dt; while (das.rep > 0.035) { das.rep -= 0.035; act(das.dir < 0 ? 'left' : 'right'); } } }
      well.step(dt, softHeld);
      // garbage that arrived from the room
      for (const [id, n, hole] of room?.inbox || []) if (id > ackId) { well.addGarbage(n, hole); ackId = id; }
      handle();
      if (mode === 'sprint' && well.lines >= 40) finish(true);
    }
    if (well.over && !finished) { handle(); finish(false); }
    if (now - lastReport > 200) report();
    // background
    g.setTransform(1, 0, 0, 1, 0, 0);
    const bg = img('assets/blockfall/bg.jpg');
    if (ok(bg)) { const sc = Math.max(cv.width / bg.naturalWidth, cv.height / bg.naturalHeight); g.drawImage(bg, (cv.width - bg.naturalWidth * sc) / 2, (cv.height - bg.naturalHeight * sc) / 2, bg.naturalWidth * sc, bg.naturalHeight * sc); }
    else { g.fillStyle = '#060814'; g.fillRect(0, 0, cv.width, cv.height); }
    shake = Math.max(0, shake - dt * 3);
    g.setTransform(k, 0, 0, k, shake ? (Math.random() - 0.5) * shake * 10 * k : 0, shake ? (Math.random() - 0.5) * shake * 10 * k : 0);
    // the well
    g.fillStyle = '#050810dd'; g.fillRect(bx - 4, by - 4, L.bw + 8, L.bh + 8);
    g.strokeStyle = '#7dd3fc55'; g.lineWidth = 2; g.strokeRect(bx - 4, by - 4, L.bw + 8, L.bh + 8);
    g.strokeStyle = '#ffffff0c'; g.lineWidth = 1; g.beginPath(); for (let x = 1; x < COLS; x++) { g.moveTo(bx + x * c, by); g.lineTo(bx + x * c, by + L.bh); } for (let y = 1; y < VIS; y++) { g.moveTo(bx, by + y * c); g.lineTo(bx + L.bw, by + y * c); } g.stroke();
    const off = ROWS - VIS;
    for (let y = off; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (well.g[y][x]) block(well.g[y][x], bx + x * c, by + (y - off) * c, c);
    if (!well.over && now >= startAt) {
      const gy = well.ghostY(), p = PIECES.indexOf(well.cur.p) + 1;
      for (const [y, x] of well.cells({ ...well.cur, y: gy })) if (y >= off) block(p, bx + x * c, by + (y - off) * c, c, 0.22);
      for (const [y, x] of well.cells()) if (y >= off) block(p, bx + x * c, by + (y - off) * c, c);
    }
    // line clear flash
    if (flashRows) { flashRows.t -= dt; g.fillStyle = `rgba(255,255,255,${Math.max(0, flashRows.t / 0.25) * 0.8})`; for (const y of flashRows.rows) g.fillRect(bx, by + (y - off) * c, L.bw, c); if (flashRows.t <= 0) flashRows = null; }
    // incoming garbage meter
    const inc = well.incoming(); if (inc) { g.fillStyle = '#ef4444'; g.fillRect(bx - 12, by + L.bh - Math.min(VIS, inc) * c, 6, Math.min(VIS, inc) * c); }
    // hold, stats, next
    const lx = bx - c * (L.pw + L.gap), rx = bx + L.bw + c * L.gap, pw = L.pw, ps = L.narrow ? 0.62 : 0.8;
    g.fillStyle = '#e2e8f0'; g.font = `700 ${Math.round(c * 0.55)}px Rajdhani`; g.textAlign = 'left';
    g.fillText('HOLD', lx, by + c * 0.6); g.fillStyle = '#050810aa'; g.fillRect(lx, by + c * 0.9, c * pw, c * 3);
    if (well.hold) { g.globalAlpha = well.held ? 0.4 : 1; piecePreview(well.hold, lx + c * pw / 2, by + c * 2.4, c * ps); g.globalAlpha = 1; }
    g.fillStyle = '#050810aa'; g.fillRect(lx, by + c * 4.25, c * pw, c * 6.5);
    const stat = (label, val, i) => { g.fillStyle = '#94a3b8'; g.font = `600 ${Math.round(c * 0.48)}px Rajdhani`; g.fillText(label, lx + c * 0.2, by + c * (5 + i * 1.6)); g.fillStyle = '#fff'; g.font = `700 ${Math.round(c * 0.72)}px Rajdhani`; g.fillText(val, lx + c * 0.2, by + c * (5.75 + i * 1.6)); };
    stat('SCORE', well.score.toLocaleString(), 0); stat('LINES', mode === 'sprint' ? `${well.lines}/40` : String(well.lines), 1); stat('LEVEL', String(well.level), 2);
    const tt = Math.max(0, (Math.min(now, finished || now) - startAt) / 1000); stat('TIME', `${Math.floor(tt / 60)}:${String(Math.floor(tt % 60)).padStart(2, '0')}`, 3);
    g.fillStyle = '#e2e8f0'; g.font = `700 ${Math.round(c * 0.55)}px Rajdhani`; g.fillText('NEXT', rx, by + c * 0.6);
    g.fillStyle = '#050810aa'; g.fillRect(rx, by + c * 0.9, c * pw, c * 12.5);
    well.peek(5).forEach((p, i) => piecePreview(p, rx + c * pw / 2, by + c * (2.3 + i * 2.4), c * ps * (i ? 0.8 : 1)));
    // rivals
    const others = ctx.players.map((p, i) => i).filter(i => i !== seat);
    if (others.length) {
      const rows = room?.rows || [];
      if (L.wide) { const s = Math.min(L.side / (COLS + 2) / 2.2, (L.ch - 40) / (VIS + 4) / Math.ceil(others.length / 2)); others.forEach((i, n) => { const col = n % 2, row = Math.floor(n / 2); mini(pics[i], L.cw - L.side + 10 + col * (COLS + 2) * s, 20 + row * (VIS + 4) * s, s, ctx.players[i].name, COLORS[i % COLORS.length], rows[i]?.[3] !== 0); }); }
      else { const s = Math.min((L.top - 22) / VIS, (L.cw - 20) / others.length / (COLS + 2)); others.forEach((i, n) => mini(pics[i], L.cw / others.length * (n + 0.5) - COLS * s / 2, 6, s, ctx.players[i].name, COLORS[i % COLORS.length], rows[i]?.[3] !== 0)); }
    }
    // particles and callouts
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t > f.life) { fx.splice(i, 1); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; g.globalAlpha = 1 - f.t / f.life; g.fillStyle = f.col; g.fillRect(f.x, f.y, f.s, f.s); g.globalAlpha = 1; }
    if (callout) { callout.t += dt; if (callout.t > 1.4) callout = null; else { const a = callout.t < 1 ? 1 : (1.4 - callout.t) / 0.4, s = 1 + Math.max(0, 0.3 - callout.t) * 2; g.globalAlpha = a; g.textAlign = 'center'; g.font = `700 ${Math.round(c * 1.1 * s)}px Rajdhani`; g.lineWidth = 5; g.strokeStyle = '#000a'; callout.lines.forEach((t, i) => { g.strokeText(t, bx + L.bw / 2, by + L.bh * 0.4 + i * c * 1.1); g.fillStyle = callout.col; g.fillText(t, bx + L.bw / 2, by + L.bh * 0.4 + i * c * 1.1); }); g.globalAlpha = 1; } }
    if (now < startAt) { const n = Math.ceil((startAt - now) / 1000); g.textAlign = 'center'; g.font = `700 ${c * 3}px Rajdhani`; g.fillStyle = '#fff'; g.fillText(String(n), bx + L.bw / 2, by + L.bh / 2); }
    if (well.over && !room?.done) { g.textAlign = 'center'; g.font = `700 ${c * 1.4}px Rajdhani`; g.fillStyle = '#fca5a5'; g.fillText(mode === 'sprint' && well.lines >= 40 ? 'FINISHED!' : 'TOPPED OUT', bx + L.bw / 2, by + L.bh / 2); }
  };
  const handle = () => {
    for (const e of well.events) {
      const k = e[0];
      if (k === 'move') sfx('tick'); else if (k === 'rotate') sfx('tock', 1); else if (k === 'lock') sfx('clack', 2); else if (k === 'hold') sfx('flip');
      else if (k === 'drop') { sfx('clack', 5); buzz(10); }
      else if (k === 'clear') {
        const [, n, tspin, rows, perfect] = e;
        flashRows = { rows: rows.map(y => y + 0), t: 0.25 };
        for (const y of rows) for (let x = 0; x < COLS; x++) for (let j = 0; j < 2; j++) fx.push({ x: L.x + (x + 0.5) * L.cell, y: L.y + (y - (ROWS - VIS) + 0.5) * L.cell, vx: (Math.random() - 0.5) * 400, vy: -Math.random() * 300, life: 0.6, t: 0, s: 3 + Math.random() * 3, col: ['#fff', '#7dd3fc', '#fde68a'][j + (x % 2)] });
        const lines = [tspin ? `T-SPIN ${CALL[n] || ''}`.trim() : CALL[n]];
        if (well.b2b && (n === 4 || tspin)) lines.push('BACK-TO-BACK'); if (well.combo > 0) lines.push(`COMBO ×${well.combo + 1}`); if (perfect) lines.unshift('PERFECT CLEAR');
        callout = { lines, t: 0, col: n === 4 || tspin || perfect ? '#fde68a' : '#e0f2fe' };
        if (n === 4 || perfect) { shake = 1; sfx('win'); buzz([30, 30, 60]); } else sfx('taskdone');
      }
      else if (k === 'garbage') { sfx('bad'); shake = Math.max(shake, 0.5); buzz(60); }
      else if (k === 'level') { callout = { lines: [`LEVEL ${e[1]}`], t: 0, col: '#a7f3d0' }; sfx('power'); }
    }
    well.events = [];
  };
  const report = () => {
    lastReport = performance.now(); if (!well) return;
    ctx.input({ sc: well.score, ln: well.lines, lv: well.level, pic: well.pic(), sent: well.sent, ack: ackId, over: well.over && !(mode === 'sprint' && well.lines >= 40) ? 1 : 0, fin: mode === 'sprint' && well.lines >= 40 ? 1 : 0 });
  };
  const finish = done => {
    if (finished) return; finished = performance.now();
    if (done) { sfx('win'); callout = { lines: ['40 LINES!'], t: 0, col: '#fde68a' }; }
    // personal bests on this device
    const b = loadBest(), key = mode;
    const val = mode === 'sprint' ? (done ? (finished - startAt) / 1000 : null) : well.score;
    if (val != null && (b[key] == null || (mode === 'sprint' ? val < b[key] : val > b[key]))) { b[key] = val; well.newBest = true; try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { } }
    report();
  };
  let overKey = '';
  const renderOver = () => {
    const d = room?.done, key = d ? 'done' : '';
    if (key === overKey) return; overKey = key; over.replaceChildren(); over.className = 'bf-over' + (key ? ' on' : ''); if (!d) return;
    const w = d.w[0], best = loadBest()[mode];
    over.append(h('div', { class: 'bf-card' }, h('h2', null, ctx.players.length > 1 ? (w === seat ? 'YOU WIN!' : `${ctx.players[w]?.name || '?'} wins`) : mode === 'sprint' && well?.lines >= 40 ? 'FINISHED!' : 'GAME OVER'),
      h('p', { class: 'muted' }, MODES[d.mode]),
      h('div', { class: 'bf-table' }, d.table.map((r, i) => h('div', { class: r.seat === seat ? 'me' : '' }, h('i', { style: { background: COLORS[r.seat % COLORS.length] } }), `${i + 1}. ${r.name}`, h('span', null, d.mode === 'sprint' && r.fin ? `${r.time.toFixed(1)}s` : `${r.score.toLocaleString()} · ${r.lines} lines`)))),
      best != null ? h('p', { class: 'bf-best' }, well?.newBest ? 'NEW PERSONAL BEST! ' : 'Your best: ', mode === 'sprint' ? `${best.toFixed(1)}s` : best.toLocaleString()) : null,
      ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another round')));
  };
  raf = requestAnimationFrame(draw);
  return {
    update(snap) {
      room = snap; if (snap.pics) pics = snap.pics;
      if (!well) { mode = snap.mode; well = new Well(snap.seed, { level: snap.lv0 }); startAt = performance.now() + 3000; well.events = []; }
      renderOver();
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', pu); },
  };
}

export default {
  meta: { levels: true, id: 'blockfall', name: 'Blockfall', min: 1, max: 6, realtime: true, hz: 10, wide: true,
    blurb: 'Falling blocks. Battle friends with garbage rows, or chase a high score.',
    rules: 'Fit the falling pieces together. A full row clears; clear more at once for more points (four at once is a <b>Quad</b>). The game speeds up every 10 lines. If the stack reaches the top, you\'re out.<br><br><b>Keys:</b> ← → move (hold to slide), ↓ soft drop, Space hard drop, ↑ or X turn right, Z turn left, C or Shift hold a piece for later.<br><b>Touch:</b> drag left or right to slide, drag down to drop faster, flick down to slam it, flick up to hold. Tap the right half of the screen to turn right, the left half to turn left. The buttons along the bottom do the same.<br><br><b>Modes.</b> <b>Battle</b>: clearing two or more rows (or a T-spin, or a combo) sends grey rows with one gap to an opponent; your own clears cancel rows heading your way first. Last one standing wins. <b>Marathon</b>: play until you top out, highest score wins. <b>Sprint 40</b>: first to clear 40 rows. Everyone gets the same pieces in the same order. Your best score and fastest sprint are kept on this device.',
    options: [
      { key: 'mode', label: 'Mode', def: 'battle', choices: [['Battle', 'battle'], ['Marathon', 'marathon'], ['Sprint 40', 'sprint']] },
      { key: 'level', label: 'Start level', def: 1, choices: [['1', 1], ['5', 5], ['10', 10]] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountBlockfall(el, ctx); },
};
