// Pop Shot: a bubble shooter for 1-6. Aim the launcher, match three or more of a colour, and whatever is left
// hanging drops. Race: everyone gets the same board, first to clear it wins. Battle: big drops push rows onto an
// opponent, last one standing wins. Endless: rows keep coming, highest score. Levels (solo): 30 boards with stars.
// Daily: one board a day, the same for everyone. Each human plays their own board on their own screen; the room keeps
// the scores, passes rows between players in battle and plays the bots' boards. Rules live in bubbles-core.js.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { Board, COLS, R, RH, FW, FH, DEATH, SHOOT, STONE, STAR, BOMB, RAINBOW, botAim } from './bubbles-core.js';

const MODES = { race: 'Race', battle: 'Battle', endless: 'Endless', levels: 'Levels', daily: 'Daily puzzle' };
const DIFF = {
  easy: { colours: 4, rows: 6, every: 7, stones: 0, stars: 0.02, reserve: 5 },
  normal: { colours: 5, rows: 7, every: 6, stones: 0, stars: 0.02, reserve: 6 },
  hard: { colours: 6, rows: 8, every: 5, stones: 0.03, stars: 0.015, reserve: 8 },
};
export const LEVELS = 30;
export function levelOpts(n) {
  return { seed: 7919 * n + 1013, colours: Math.min(7, 3 + Math.floor((n + 1) / 3)), rows: Math.min(9, 4 + Math.floor(n / 3)), every: Math.max(4, 8 - Math.floor(n / 6)),
    stars: n >= 4 ? 0.025 : 0, stones: n >= 8 ? Math.min(0.06, 0.005 * (n - 6)) : 0, reserve: 3 + Math.floor(n / 3) };
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hashSeed = s => { let x = 2166136261; for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); return x >>> 0; };
export function boardOpts(mode, diff, seed, level) {
  if (mode === 'levels') return levelOpts(level || 1);
  if (mode === 'daily') return { ...DIFF.normal, seed: hashSeed('popshot' + seed), stones: 0.02 };
  const d = DIFF[diff] || DIFF.normal;
  if (mode === 'battle') return { ...d, seed, reserve: Infinity, every: d.every + 1 };
  if (mode === 'endless') return { ...d, seed, reserve: Infinity, every: d.every + 2, always: true };
  return { ...d, seed };
}
// rows a shot sends to an opponent in battle
export const attackOf = out => out ? Math.min(4, Math.floor(out.drops.length / 4) + (out.pops.length >= 8 ? 1 : 0)) : 0;

// ---------- the room ----------
const BOT_GAP = [0, 3.2, 2.4, 1.8, 1.3, 0.95], BOT_NOISE = [0, 5, 3, 1.6, 0.7, 0.2];
function setup(p, o = {}) {
  let mode = MODES[o.mode] ? o.mode : (p.length > 1 ? 'race' : 'levels');
  if (p.length > 1 && mode === 'levels') mode = 'race';
  if (p.length === 1 && (mode === 'race' || mode === 'battle')) mode = 'levels';
  const diff = DIFF[o.diff] ? o.diff : 'normal', seed = mode === 'daily' ? today() : (Math.random() * 2 ** 31) | 0;
  const st = { p, mode, diff, seed, world: o.world || 'auto', t: 0, done: null, gid: 1,
    rows: p.map(pl => ({ score: 0, alive: true, pic: '', sent: 0, inbox: [], time: 0, cleared: false, shots: 0, bot: !!pl.bot, level: pl.level || 2, target: -1 })) };
  st.boards = p.map(pl => pl.bot ? Object.assign(new Board(boardOpts(mode, diff, seed, 1)), { next_t: 3.4 + Math.random() * 0.6 }) : null);
  return st;
}
function route(st, from, n) {
  if (st.mode !== 'battle' || n <= 0) return;
  const alive = st.rows.map((r, i) => i).filter(i => i !== from && st.rows[i].alive);
  if (!alive.length) return;
  const r = st.rows[from]; r.target = alive[(alive.indexOf(r.target) + 1) % alive.length] ?? alive[0];
  if (st.boards[r.target]) st.boards[r.target].garbage(n); else st.rows[r.target].inbox.push([st.gid++, n]);
}
const out = (st, i) => { const r = st.rows[i]; if (r.alive) { r.alive = false; r.time = st.t; } };
function input(st, seat, i) {
  const r = st.rows[seat]; if (!r || st.done) return;
  if (typeof i.sc === 'number') r.score = Math.max(0, i.sc | 0);
  if (typeof i.sh === 'number') r.shots = Math.max(0, i.sh | 0);
  if (typeof i.pic === 'string' && i.pic.length <= 160) r.pic = i.pic.replace(/[^0-9a-c]/g, '0');
  if (typeof i.sent === 'number' && i.sent > r.sent) { route(st, seat, Math.min(12, (i.sent | 0) - r.sent)); r.sent = i.sent | 0; }
  if (typeof i.ack === 'number') r.inbox = r.inbox.filter(g => g[0] > i.ack);
  if (st.mode === 'levels') return;   // solo levels run on the player's own screen; the room only shows the score
  if (i.clr && r.alive && !r.cleared) { r.cleared = true; r.time = st.t; }
  if (i.over && r.alive && !r.cleared) out(st, seat);
}
function step(st, dt) {
  if (st.done) return;
  st.t += dt;
  st.boards.forEach((b, i) => {
    const r = st.rows[i];
    if (!b || !r.alive || r.cleared || st.t < b.next_t) return;
    const lv = r.level, aim = botAim(b, BOT_NOISE[lv], lv >= 3);
    if (aim.swap) b.swap();
    const o = b.shoot(aim.a);
    b.next_t = st.t + BOT_GAP[lv] * (0.75 + Math.random() * 0.5) + (o && o.drops.length > 4 ? 0.6 : 0);
    if (st.mode === 'battle' || st.mode === 'endless') { const n = attackOf(o) + (b.cleared ? 3 : 0); if (n) route(st, i, n); if (b.cleared) { b.cleared = false; b.garbage(5); } }
    r.score = b.score; r.shots = b.shots; r.pic = b.pic(); b.events = [];
    if (b.cleared) { r.cleared = true; r.time = st.t; } else if (b.over) out(st, i);
  });
  // levels: the room only ends a game of bots (the sim); a person's levels never end the room
  if (st.mode === 'levels' && !st.rows.every(r => r.bot)) return;
  const alive = st.rows.filter(r => r.alive && !r.cleared), anyClear = st.rows.some(r => r.cleared);
  let end;
  if (st.mode === 'battle') end = st.rows.length > 1 ? alive.length <= 1 : !alive.length;
  else if (st.mode === 'endless') end = !alive.length;
  else end = anyClear || !alive.length;
  if (!end) return;
  let w;
  const by = f => st.rows.map((r, i) => [f(r), i]).sort((a, b) => b[0] - a[0])[0][1];
  if (st.mode === 'battle') w = alive.length ? st.rows.indexOf(alive[0]) : by(r => r.time);
  else if (st.mode === 'endless') w = by(r => r.score);
  else w = anyClear ? by(r => r.cleared ? 1e6 - r.time : -1) : by(r => r.score);
  const rank = (a, b) => a.seat === w ? -1 : b.seat === w ? 1 : st.mode === 'battle' ? b.time - a.time : (b.cleared - a.cleared) || b.score - a.score;
  const table = st.rows.map((r, i) => ({ seat: i, name: st.p[i].name, score: r.score, shots: r.shots, cleared: r.cleared, time: r.time })).sort(rank);
  st.done = { w: [w], table, mode: st.mode };
}
const botInput = () => null;
function snapshot(st, seat, frame) {
  const s = { mode: st.mode, diff: st.diff, seed: st.seed, world: st.world, t: Math.round(st.t * 10) / 10,
    rows: st.rows.map(r => [r.score, r.alive ? 1 : 0, r.sent, r.cleared ? 1 : 0, r.shots]), inbox: st.rows[seat]?.inbox || [] };
  if (frame % 3 === 0) s.pics = st.rows.map(r => r.pic);
  if (st.done) s.done = st.done;
  return s;
}

// ---------- the screen ----------
const ART = {};
const img = p => { if (!ART[p]) { const im = new Image(); im.src = asset(p); ART[p] = im; } return ART[p]; };
const ok = im => im && im.complete && im.naturalWidth > 0;
// colour 1, 2, 3 ... in the order that keeps a board with few colours easy to tell apart
const NAMES = ['', 'red', 'blue', 'green', 'yellow', 'purple', 'cyan', 'orange', 'pink'];
const HEX = ['', '#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#22d3ee', '#f97316', '#ec4899', '#94a3b8', '#fbbf24', '', '#111', '#fff'];
const SPRITE = k => k >= 1 && k <= 8 ? `assets/bubbles/b-${NAMES[k]}.png` : k === STONE ? 'assets/bubbles/s-stone.png' : k === STAR ? 'assets/bubbles/s-star.png' : k === BOMB ? 'assets/bubbles/s-bomb.png' : 'assets/bubbles/s-rainbow.png';
const WORLDS = ['lagoon', 'candy', 'forest'];
const LAUNCH = { lagoon: '', candy: '-candy', forest: '-forest' };
const SOUNDS = ['bub-pop1', 'bub-pop2', 'bub-pop3', 'bub-shoot1', 'bub-shoot2', 'bub-tap1', 'bub-tap2', 'bub-drop1', 'bub-drop2', 'bub-bomb', 'bub-clear'];
const MIX = 0.5;
const snd = (name, vol = 1, rate = 1, fallback) => { if (!playSound(name, { vol: vol * MIX, rate }) && fallback) sfx(fallback); };
const STORE = 'gn.popshot';
const loadSave = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const save = s => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { } };
const MIN_A = 10 * Math.PI / 180, MAX_A = 170 * Math.PI / 180, SPEED = 58;

function mountBubbles(el, ctx) {
  const wrap = h('div', { class: 'bf-wrap bs-wrap' });
  const cv = h('canvas', { class: 'bf-cv' });
  const over = h('div', { class: 'bf-over' });
  wrap.append(cv, over); el.append(wrap);
  const g = cv.getContext('2d');
  const resize = fitCanvas(cv, wrap, g, 2.2e6);
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const seat = ctx.seat;
  preloadSounds(SOUNDS);
  for (let k = 1; k <= 8; k++) img(SPRITE(k)); [STONE, STAR, BOMB, RAINBOW].forEach(k => img(SPRITE(k)));

  let room = null, mode = 'race', board = null, startAt = 0, ackId = 0, lastReport = 0, finished = 0, pics = [], world = 'lagoon';
  let level = 0, picking = false, sent = 0, startCount = 0, shotDots = 0;
  let angle = Math.PI / 2, mouth = 3.6, flying = null, slide = 0, shake = 0, aiming = false, keyDir = 0;
  const fx = [], texts = [];
  const settle = () => { for (const k of ['l-base', 'l-barrel']) img(`assets/bubbles/${k}${LAUNCH[world]}.png`); img(`assets/bubbles/bg-${world}.jpg`); };

  const begin = n => {
    level = n || 0;
    board = new Board(boardOpts(mode, room.diff, room.seed, level));
    startCount = board.count(); sent = 0; finished = 0; flying = null; fx.length = 0; texts.length = 0; slide = 0;
    if (room.world && room.world !== 'auto' && WORLDS.includes(room.world)) world = room.world;
    else world = mode === 'levels' ? WORLDS[Math.floor((level - 1) / 3) % 3] : WORLDS[(typeof room.seed === 'number' ? room.seed : hashSeed(String(room.seed))) % 3];
    settle();
    startAt = performance.now() + (mode === 'levels' ? 900 : 3000);
    picking = false; overKey = null; renderOver();
  };
  const live = () => board && !finished && !picking && performance.now() >= startAt && !board.over && !board.cleared;

  // ---- layout: the field in the middle, rivals beside it (wide) or above it (tall) ----
  let L = null;
  const layout = () => {
    const cw = wrap.clientWidth, ch = wrap.clientHeight, others = ctx.players.length - 1, wide = cw > ch * 0.95;
    const side = wide && others ? Math.min(240, cw * 0.22) : 0, top = !wide && others ? Math.min(96, ch * 0.13) : 0;
    const u = Math.min((ch - top - 8) / (FH + 3.4), (cw - side - 12) / (FW + 1));
    const fw = FW * u, fx0 = Math.round((cw - side - fw) / 2), fy0 = Math.round(top + 4 + u * 0.6 + Math.max(0, (ch - top - 8 - (FH + 3.4) * u) / 2));
    L = { cw, ch, u, fx: fx0, fy: fy0, fw, side, top, wide };
  };
  const P = (x, y) => [L.fx + x * L.u, L.fy + y * L.u];
  const NEXT = [SHOOT[0] - 5, SHOOT[1] - 0.1];

  // ---- controls ----
  const toField = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left - L.fx) / L.u, (cy - r.top - L.fy) / L.u]; };
  const aimAt = (x, y) => { if (y > SHOOT[1] - 0.6) y = SHOOT[1] - 0.6; angle = Math.max(MIN_A, Math.min(MAX_A, Math.atan2(SHOOT[1] - y, x - SHOOT[0]))); };
  const swap = () => { if (!live() || flying) return; board.swap(); snd('bub-tap1', 0.6, 1.3, 'tick'); };
  const shoot = () => {
    if (!live() || flying) return;
    const { path } = board.trace(angle);
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    flying = { kind: board.queue[0], path, len, d: Math.min(mouth, len), a: angle };
    snd(Math.random() < 0.5 ? 'bub-shoot1' : 'bub-shoot2', 0.55, 0.95 + Math.random() * 0.1, 'flip');
  };
  const pd = e => {
    if (e.target.closest('.bf-over.on') || !L) return;
    if (e.button === 2) { swap(); e.preventDefault(); return; }
    const [x, y] = toField(e.clientX, e.clientY);
    if (Math.hypot(x - NEXT[0], y - NEXT[1]) < 2 || Math.hypot(x - SHOOT[0], y - SHOOT[1]) < 1.5) { swap(); e.preventDefault(); return; }
    aiming = { id: e.pointerId, below: y > SHOOT[1] - 0.6 }; aimAt(x, y); e.preventDefault();
  };
  const pm = e => { if (!L) return; if (e.pointerType === 'mouse' || (aiming && aiming.id === e.pointerId)) { const [x, y] = toField(e.clientX, e.clientY); aimAt(x, y); if (aiming) aiming.below = y > SHOOT[1] - 0.6; } };
  const pu = e => { if (!aiming || aiming.id !== e.pointerId) return; const below = aiming.below; aiming = false; if (!below) shoot(); };
  const cm = e => e.preventDefault();
  cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); cv.addEventListener('contextmenu', cm);
  const kd = e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keyDir = 1; e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { keyDir = -1; e.preventDefault(); }
    else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') { if (!e.repeat) shoot(); e.preventDefault(); }
    else if (e.code === 'KeyX' || e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown' || e.code === 'KeyS') { if (!e.repeat) swap(); e.preventDefault(); }
  };
  const ku = e => { if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(e.code)) keyDir = 0; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  // ---- what a landed shot does on screen ----
  const land = () => {
    const f = flying; flying = null;
    const o = board.shoot(f.a); if (!o) return;
    const [cx, cy] = o.cell ? board.pos(...o.cell) : f.path[f.path.length - 1];
    if (o.bomb) { snd('bub-bomb', 0.9, 1, 'clack'); shake = 0.9; buzz([20, 30, 40]); for (let i = 0; i < 30; i++) fx.push({ p: 1, x: cx, y: cy, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, t: 0, life: 0.5 + Math.random() * 0.3, col: ['#fde68a', '#f97316', '#fff'][i % 3], s: 0.25 + Math.random() * 0.3 }); }
    if (o.pops.length) {
      o.pops.forEach(([r, c, k], i) => { const [x, y] = board.pos(r, c), d = Math.hypot(x - cx, y - cy); fx.push({ pop: 1, k, x, y, t: -d * 0.018, life: 0.2 }); });
      const n = Math.min(6, o.pops.length);
      for (let i = 0; i < n; i++) setTimeout(() => snd(`bub-pop${1 + (i % 3)}`, 0.7, 0.92 + i * 0.05 + Math.random() * 0.06, 'tock'), i * 55);
      if (o.drops.length) { setTimeout(() => snd(o.drops.length > 6 ? 'bub-drop1' : 'bub-drop2', Math.min(1, 0.45 + o.drops.length * 0.04), 1, 'clack'), 120); }
      o.drops.forEach(([r, c, k]) => { const [x, y] = board.pos(r, c); fx.push({ drop: 1, k, x, y, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 6, t: 0, life: 2 }); });
      const pts = o.pops.length + o.drops.length;
      texts.push({ x: cx, y: cy, t: 0, s: pts >= 10 ? 1.4 : 1, txt: o.drops.length >= 6 ? `DROP ×${o.drops.length}!` : board.combo > 1 ? `COMBO ×${Math.min(5, board.combo)}` : `+${pts}`, col: o.drops.length >= 6 ? '#fde68a' : '#fff' });
      if (o.reward) texts.push({ x: SHOOT[0], y: SHOOT[1] - 4, t: 0, s: 1.1, txt: o.reward === BOMB ? 'BOMB READY!' : 'RAINBOW READY!', col: '#a7f3d0' });
      if (pts >= 10) buzz(25);
    } else if (!o.bomb) snd(Math.random() < 0.5 ? 'bub-tap1' : 'bub-tap2', 0.8, 0.9 + Math.random() * 0.2, 'tick');
    if (o.push) { slide = RH; snd('bub-tap2', 0.6, 0.6, 'clack'); shake = Math.max(shake, 0.3); }
    if (mode === 'battle' || mode === 'endless') {
      let n = mode === 'battle' ? attackOf(o) : 0;
      if (board.cleared) { n += 3; board.cleared = false; board.garbage(5); slide = RH; texts.push({ x: FW / 2, y: 10, t: 0, s: 1.6, txt: 'BOARD CLEARED!', col: '#fde68a' }); snd('bub-clear', 0.7, 1, 'win'); }
      if (n) { sent += n; texts.push({ x: FW / 2, y: 14, t: 0, s: 1.1, txt: `→ ${n} ROW${n > 1 ? 'S' : ''} SENT`, col: '#fca5a5' }); }
    }
    board.events = [];
    if (board.cleared) win(); else if (board.over) lose();
    report();
  };
  const win = () => {
    if (finished) return; finished = performance.now();
    snd('bub-clear', 0.8, 1, 'win'); buzz([30, 40, 80]);
    for (let i = 0; i < 60; i++) fx.push({ p: 1, x: Math.random() * FW, y: -1, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 8, t: 0, life: 1.6, col: HEX[1 + (i % 8)], s: 0.3 + Math.random() * 0.25 });
    const sv = loadSave();
    if (mode === 'levels') { const st = stars(); sv.lv = sv.lv || {}; if ((sv.lv[level] || 0) < st) sv.lv[level] = st; }
    if (mode === 'daily') { sv.daily = sv.daily || {}; const d = String(room.seed); if (!sv.daily[d] || board.shots < sv.daily[d]) { sv.daily[d] = board.shots; board.newBest = true; } }
    save(sv); renderOver(true);
  };
  const lose = () => {
    if (finished) return; finished = performance.now();
    sfx('bad'); buzz(80);
    if (mode === 'endless') { const sv = loadSave(); if (!sv.endless || board.score > sv.endless) { sv.endless = board.score; board.newBest = true; save(sv); } }
    renderOver(true);
  };
  const par = () => Math.max(6, Math.ceil(startCount / 3.2));
  const stars = () => board.shots <= par() ? 3 : board.shots <= par() * 1.5 ? 2 : 1;
  const report = () => {
    lastReport = performance.now(); if (!board) return;
    ctx.input({ sc: board.score, sh: board.shots, pic: board.pic(), sent, ack: ackId, over: board.over ? 1 : 0, clr: board.cleared && mode !== 'battle' ? 1 : 0 });
  };

  // ---- drawing ----
  const bubble = (k, x, y, s = 1, a = 1) => {
    const im = img(SPRITE(k)), [px, py] = P(x, y); let d = 2.04 * L.u * s;
    if (k === BOMB) d *= 1.42 / 0.985;
    if (a !== 1) g.globalAlpha = a;
    if (ok(im)) g.drawImage(im, px - d / 2, py - d / 2, d, d);
    else { g.fillStyle = HEX[k] || '#888'; g.beginPath(); g.arc(px, py, L.u * s, 0, 7); g.fill(); }
    if (a !== 1) g.globalAlpha = 1;
  };
  const mini = (pic, x, y, s, name, col, state) => {
    if (!(s > 0.3)) return;
    g.fillStyle = '#05070dcc'; g.fillRect(x - 3, y - 3, s * FW + 6, s * (DEATH * RH + 2) + 6);
    if (pic && pic.length > 1) { const shift = +pic[0]; for (let i = 1; i < pic.length; i++) { const v = parseInt(pic[i], 16); if (!v) continue; const r = Math.floor((i - 1) / COLS), c = (i - 1) % COLS; const bx = 1 + 2 * c + ((r + shift) % 2 ? 1 : 0), by = 1 + r * RH; g.fillStyle = HEX[v] || '#888'; g.beginPath(); g.arc(x + bx * s, y + by * s, s * 0.92, 0, 7); g.fill(); } }
    if (state) { g.fillStyle = state === 'out' ? '#000a' : '#14532daa'; g.fillRect(x, y, s * FW, s * (DEATH * RH + 2)); g.fillStyle = '#fff'; g.font = `700 ${Math.max(11, s * 3)}px Rajdhani`; g.textAlign = 'center'; g.fillText(state === 'out' ? 'OUT' : 'CLEARED!', x + s * FW / 2, y + s * DEATH); }
    g.fillStyle = col; g.font = `700 ${Math.max(14, s * 2.6)}px Rajdhani`; g.textAlign = 'center'; g.strokeStyle = '#000a'; g.lineWidth = 3; const wide = L.wide ? s * FW : L.cw / Math.max(1, ctx.players.length - 1) - 8; for (const f of ['strokeText', 'fillText']) g[f](name.replace(/^Bot /, ''), x + s * FW / 2, y + s * (DEATH * RH + 2) + Math.max(16, s * 3.2), wide);
  };
  let raf, last = performance.now();
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (cv.width < 2) return;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    layout(); const k = cv.width / wrap.clientWidth, u = L.u;
    if (!(u > 1)) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const bg = img(`assets/bubbles/bg-${world}.jpg`);
    if (ok(bg)) { const sc = Math.max(cv.width / bg.naturalWidth, cv.height / bg.naturalHeight); g.drawImage(bg, (cv.width - bg.naturalWidth * sc) / 2, (cv.height - bg.naturalHeight * sc) / 2, bg.naturalWidth * sc, bg.naturalHeight * sc); }
    else { g.fillStyle = '#071827'; g.fillRect(0, 0, cv.width, cv.height); }
    if (!board) return;
    // play
    if (live() && keyDir) angle = Math.max(MIN_A, Math.min(MAX_A, angle + keyDir * dt * 1.4));
    if (flying) { flying.d += SPEED * dt; if (flying.d >= flying.len) land(); }
    if (live() && !flying) for (const [id, n] of room?.inbox || []) if (id > ackId) { ackId = id; board.garbage(n); slide = RH * Math.min(3, n); shake = Math.max(shake, 0.6); snd('bub-tap2', 0.8, 0.55, 'bad'); texts.push({ x: FW / 2, y: 12, t: 0, s: 1.2, txt: `+${n} ROW${n > 1 ? 'S' : ''} INCOMING`, col: '#fca5a5' }); buzz(60); if (board.over) lose(); report(); }
    if (now - lastReport > 250) report();
    slide = Math.max(0, slide - dt * RH * 5); shake = Math.max(0, shake - dt * 2.5);
    const sx = shake ? (Math.random() - 0.5) * shake * u * 0.5 : 0, sy = shake ? (Math.random() - 0.5) * shake * u * 0.5 : 0;
    g.setTransform(k, 0, 0, k, sx * k, sy * k);
    // the field
    const [x0, y0] = P(0, 0), fh = (FH + 0.3) * u;
    g.fillStyle = '#04081455'; g.fillRect(x0 - u * 0.3, y0 - u * 0.3, L.fw + u * 0.6, fh);
    g.strokeStyle = '#ffffff2a'; g.lineWidth = 2; g.strokeRect(x0 - u * 0.3, y0 - u * 0.3, L.fw + u * 0.6, fh);
    g.fillStyle = '#ffffff22'; g.fillRect(x0 - u * 0.3, y0 - u * 0.3, L.fw + u * 0.6, u * 0.3);
    // danger line
    const lowest = board.g.length, danger = lowest >= DEATH - 2;
    const [, dy] = P(0, R + (DEATH - 0.5) * RH);
    g.strokeStyle = danger ? `rgba(248,113,113,${0.55 + 0.4 * Math.sin(now / 120)})` : '#ffffff30'; g.lineWidth = danger ? 3 : 1.5; g.setLineDash([u * 0.6, u * 0.5]);
    g.beginPath(); g.moveTo(x0, dy); g.lineTo(x0 + L.fw, dy); g.stroke(); g.setLineDash([]);
    // bubbles (sliding down when a row comes in)
    const off = -slide;
    for (let r = 0; r < board.g.length; r++) for (let c = 0; c < board.width(r); c++) { const v = board.g[r][c]; if (v) { const [bx, by] = board.pos(r, c); bubble(v, bx, by + off); } }
    // the aim line: dots to the first wall and a little past it
    if (live() && !flying) {
      const { path } = board.trace(angle); let left = 0;
      for (let i = 1; i < path.length; i++) left += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      let firstBounce = left; { let acc = 0; for (let i = 1; i < path.length - 1; i++) { acc += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (Math.abs(path[i][0] - R) < 0.2 || Math.abs(path[i][0] - (FW - R)) < 0.2) { firstBounce = acc; break; } } }
      const show = Math.min(left, firstBounce + 7), step = 1.05; shotDots = (shotDots + dt * 3) % step;
      g.fillStyle = '#ffffffcc';
      for (let d = mouth + 1.3 + shotDots; d < show; d += step) { const [px, py] = along(path, d), [qx, qy] = P(px, py), fade = Math.min(1, (show - d) / 3); g.globalAlpha = fade * 0.85; g.beginPath(); g.arc(qx, qy, u * 0.16, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    // launcher: barrel behind the base, the loaded bubble on top
    const base = img(`assets/bubbles/l-base${LAUNCH[world]}.png`), barrel = img(`assets/bubbles/l-barrel${LAUNCH[world]}.png`), [lx, ly] = P(...SHOOT);
    if (ok(barrel)) { const bw = 2.2 * u, bh = bw * barrel.naturalHeight / barrel.naturalWidth; mouth = bh / u * 0.84; g.save(); g.translate(lx, ly); g.rotate(Math.PI / 2 - angle); g.drawImage(barrel, -bw / 2, -bh * 0.95, bw, bh); g.restore(); }
    if (ok(base)) { let bh = 4.1 * u, bw = bh * base.naturalWidth / base.naturalHeight; if (bw > 6.2 * u) { bw = 6.2 * u; bh = bw * base.naturalHeight / base.naturalWidth; } g.drawImage(base, lx - bw / 2, ly - u * 0.25, bw, bh); }
    if (board.queue && !board.over) {
      if (!flying) bubble(board.queue[0], SHOOT[0] + Math.cos(angle) * mouth, SHOOT[1] - Math.sin(angle) * mouth, 0.8);
      const [nx, ny] = P(...NEXT); g.fillStyle = '#05081488'; g.beginPath(); g.arc(nx, ny, u * 1.05, 0, 7); g.fill(); g.strokeStyle = '#ffffff40'; g.lineWidth = 1.5; g.stroke();
      bubble(board.queue[1], NEXT[0], NEXT[1], 0.78);
      g.fillStyle = '#e2e8f0aa'; g.font = `700 ${Math.round(u * 0.62)}px Rajdhani`; g.textAlign = 'center'; g.fillText('SWAP', nx, ny + u * 1.62);
    }
    if (flying) { const [px, py] = along(flying.path, flying.d); bubble(flying.kind, px, py); }
    // misses until the next row comes in
    if (board.reserve > 0) {
      const ev = board.every(), left = ev - board.miss, [mx, my] = P(SHOOT[0] + 5.4, SHOOT[1] - 0.1);
      for (let i = 0; i < ev; i++) { g.fillStyle = i < left ? '#e2e8f0' : '#f87171'; g.beginPath(); g.arc(mx + (i - (ev - 1) / 2) * u * 0.62, my, u * 0.2, 0, 7); g.fill(); }
      g.fillStyle = '#e2e8f0aa'; g.font = `700 ${Math.round(u * 0.62)}px Rajdhani`; g.textAlign = 'center'; g.fillText(isFinite(board.reserve) ? `NEW ROW · ${board.reserve} LEFT` : 'NEW ROW', mx, my + u * 1.05);
    }
    // effects
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt;
      if (f.t > f.life) { fx.splice(i, 1); continue; }
      if (f.pop) { if (f.t < 0) bubble(f.k, f.x, f.y + off); else { const q = f.t / f.life; bubble(f.k, f.x, f.y + off, 1 + q * 0.5, 1 - q); if (f.t - dt <= 0) for (let j = 0; j < 5; j++) fx.push({ p: 1, x: f.x, y: f.y, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16, t: 0, life: 0.35, col: HEX[f.k] || '#fff', s: 0.22 }); } }
      else if (f.drop) { f.vy += 60 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < R || f.x > FW - R) f.vx = -f.vx; bubble(f.k, f.x, f.y, 1, Math.max(0, 1 - Math.max(0, f.y - FH + 4) / 4)); if (f.y > FH + 3) f.t = f.life; }
      else { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 20 * dt; const [px, py] = P(f.x, f.y); g.globalAlpha = Math.max(0, 1 - f.t / f.life); g.fillStyle = f.col; g.beginPath(); g.arc(px, py, f.s * u, 0, 7); g.fill(); g.globalAlpha = 1; }
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.t += dt; if (t.t > 1.2) { texts.splice(i, 1); continue; }
      const [px, py] = P(t.x, t.y - t.t * 2.2); g.globalAlpha = t.t < 0.9 ? 1 : (1.2 - t.t) / 0.3;
      g.font = `700 ${Math.round(u * 1.1 * t.s * (1 + Math.max(0, 0.15 - t.t) * 2))}px Rajdhani`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000a'; g.strokeText(t.txt, px, py); g.fillStyle = t.col; g.fillText(t.txt, px, py); g.globalAlpha = 1;
    }
    // score and shots, under the field
    const hy = y0 + (FH + 0.35) * u, hw = 7 * u, hh = 2 * u;
    const panel = (x, align, label, val) => {
      g.fillStyle = '#050814b3'; g.beginPath(); g.roundRect(x, hy, hw, hh, u * 0.4); g.fill();
      const tx = align === 'left' ? x + u * 0.4 : x + hw - u * 0.4; g.textAlign = align;
      g.fillStyle = '#94a3b8'; g.font = `600 ${Math.round(u * 0.58)}px Rajdhani`; g.fillText(label, tx, hy + u * 0.72);
      g.fillStyle = '#fff'; g.font = `700 ${Math.round(u * 0.92)}px Rajdhani`; g.fillText(val, tx, hy + u * 1.68);
    };
    panel(x0, 'left', mode === 'levels' ? `LEVEL ${level}` : MODES[mode].toUpperCase(), board.score.toLocaleString());
    panel(x0 + L.fw - hw, 'right', mode === 'levels' ? `SHOTS · PAR ${par()}` : 'SHOTS', String(board.shots));
    // rivals
    const others = ctx.players.map((p, i) => i).filter(i => i !== seat);
    if (others.length) {
      const rows = room?.rows || [], state = i => rows[i]?.[3] ? 'clear' : rows[i] && !rows[i][1] ? 'out' : '';
      g.setTransform(k, 0, 0, k, 0, 0);
      if (L.wide) { const cols = others.length > 3 ? 2 : 1, s = Math.min((L.side - 20) / cols / (FW + 2), (L.ch - 30) / Math.ceil(others.length / cols) / (DEATH * RH + 9)); others.forEach((i, n) => mini(pics[i], L.cw - L.side + 8 + (n % cols) * (FW + 2) * s, 12 + Math.floor(n / cols) * (DEATH * RH + 9) * s, s, ctx.players[i].name, COLORS[i % COLORS.length], state(i))); }
      else { const s = Math.min((L.top - 22) / (DEATH * RH + 2), (L.cw - 16) / others.length / (FW + 2)); others.forEach((i, n) => mini(pics[i], L.cw / others.length * (n + 0.5) - FW * s / 2, 6, s, ctx.players[i].name, COLORS[i % COLORS.length], state(i))); }
      g.setTransform(k, 0, 0, k, 0, 0);
    }
    if (finished && !room?.done && ctx.players.length > 1) { const [cx, cy] = P(FW / 2, 17); g.textAlign = 'center'; g.font = `700 ${u * 1.8}px Rajdhani`; g.lineWidth = 6; g.strokeStyle = '#000a'; const t = board.cleared ? 'CLEARED!' : 'OUT · WATCHING'; g.strokeText(t, cx, cy); g.fillStyle = board.cleared ? '#fde68a' : '#fca5a5'; g.fillText(t, cx, cy); }
    if (now < startAt && !picking) { const n = Math.ceil((startAt - now) / 1000), [cx, cy] = P(FW / 2, 17); g.textAlign = 'center'; g.font = `700 ${u * 3.2}px Rajdhani`; g.lineWidth = 6; g.strokeStyle = '#000a'; const t = mode === 'levels' ? `LEVEL ${level}` : String(n); g.strokeText(t, cx, cy); g.fillStyle = '#fff'; g.fillText(t, cx, cy); }
  };
  const along = (path, d) => {
    for (let i = 1; i < path.length; i++) { const [ax, ay] = path[i - 1], [bx, by] = path[i], l = Math.hypot(bx - ax, by - ay); if (d <= l || i === path.length - 1) { const t = l ? Math.min(1, d / l) : 1; return [ax + (bx - ax) * t, ay + (by - ay) * t]; } d -= l; }
    return path[path.length - 1];
  };

  // ---- cards: level picker, results ----
  let overKey = '';
  const renderOver = force => {
    const d = room?.done, key = picking ? 'pick' : finished && (mode === 'levels' || ctx.players.length === 1) ? 'mine' : d ? 'done' : '';
    if (key === overKey && !force) return; overKey = key; over.replaceChildren(); over.className = 'bf-over' + (key ? ' on' : ''); if (!key) return;
    const sv = loadSave();
    if (key === 'pick') {
      const lv = sv.lv || {}, open = n => n === 1 || lv[n - 1];
      over.append(h('div', { class: 'bf-card bs-pick' }, h('h2', null, 'POP SHOT'), h('p', { class: 'muted' }, 'Pick a level. Clear it in par shots for three stars.'),
        h('div', { class: 'bs-levels' }, Array.from({ length: LEVELS }, (_, i) => i + 1).map(n => h('button', { class: 'bs-lv' + (open(n) ? '' : ' locked') + (lv[n] ? ' done' : ''), disabled: !open(n), onclick: () => begin(n) },
          h('b', null, String(n)), open(n) ? h('span', null, [1, 2, 3].map(k => h('i', { class: k <= (lv[n] || 0) ? 'on' : '' }, '★'))) : h('span', null, '🔒')))),
        h('p', { class: 'muted' }, `${Object.values(lv).reduce((a, b) => a + b, 0)} / ${LEVELS * 3} stars`),
        ctx.host ? h('div', { class: 'row center' }, btn('Lobby', () => ctx.lobby(), 'ghost')) : null));
      return;
    }
    if (key === 'mine') {
      const won = board.cleared;
      const parts = [h('h2', null, won ? (mode === 'levels' ? `LEVEL ${level} CLEAR!` : 'CLEARED!') : mode === 'endless' ? 'GAME OVER' : 'TOO LOW!')];
      if (mode === 'levels' && won) { const s = stars(); parts.push(h('div', { class: 'bs-stars' }, [1, 2, 3].map(k => h('i', { class: k <= s ? 'on' : '' }, '★'))), h('p', { class: 'muted' }, `${board.shots} shots · par ${par()} · ${board.score.toLocaleString()} points`)); }
      else parts.push(h('p', { class: 'muted' }, `${board.score.toLocaleString()} points · ${board.shots} shots`));
      if (mode === 'endless' && sv.endless) parts.push(h('p', { class: 'bf-best' }, board.newBest ? 'NEW PERSONAL BEST! ' : 'Your best: ', sv.endless.toLocaleString()));
      if (mode === 'daily') { const b = sv.daily?.[String(room.seed)]; if (b) parts.push(h('p', { class: 'bf-best' }, board.newBest ? 'NEW BEST TODAY! ' : 'Best today: ', `${b} shots`)); }
      const acts = [];
      if (mode === 'levels') { if (won && level < LEVELS) acts.push(btn('Next level', () => begin(level + 1), 'primary')); acts.push(btn('Retry', () => begin(level), won ? 'ghost' : 'primary'), btn('Levels', () => { picking = true; renderOver(); }, 'ghost')); }
      else if (ctx.host) acts.push(btn('Play again', () => ctx.again(), 'primary'));
      if (ctx.host) acts.push(btn('Lobby', () => ctx.lobby(), 'ghost'));
      over.append(h('div', { class: 'bf-card' }, ...parts, h('div', { class: 'row center' }, ...acts)));
      return;
    }
    const w = d.w[0];
    over.append(h('div', { class: 'bf-card' }, h('h2', null, w === seat ? 'YOU WIN!' : `${ctx.players[w]?.name || '?'} wins`),
      h('p', { class: 'muted' }, MODES[d.mode]),
      h('div', { class: 'bf-table' }, d.table.map((r, i) => h('div', { class: r.seat === seat ? 'me' : '' }, h('i', { style: { background: COLORS[r.seat % COLORS.length] } }), `${i + 1}. ${r.name}`,
        h('span', null, r.cleared ? `cleared in ${r.shots} shots` : `${r.score.toLocaleString()} pts`)))),
      ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another round')));
  };
  raf = requestAnimationFrame(draw);
  return {
    update(snap) {
      room = snap; if (snap.pics) pics = snap.pics;
      if (!board && !picking) { mode = snap.mode; if (mode === 'levels') { picking = true; world = 'lagoon'; settle(); board = new Board(levelOpts(1)); board.queue = null; startAt = Infinity; renderOver(); } else begin(); }
      renderOver();
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', pu); },
  };
}

export default {
  meta: { levels: true, id: 'bubbles', name: 'Pop Shot', min: 1, max: 6, realtime: true, hz: 10, wide: true,
    blurb: 'Bubble shooter. Clear the board first, or bury your friends in rows.',
    rules: 'Aim the launcher and fire. A bubble sticks where it lands; three or more of one colour touching pop, and anything left hanging with nothing holding it up drops for big points. Bank shots off the side walls. Miss too many times in a row and a new row pushes everything down; if bubbles cross the dashed line at the bottom, you\'re out.<br><br><b>Specials.</b> <b>Stone</b> never pops: drop it by clearing what holds it. <b>Star</b>: pop a group next to it and every bubble of that colour goes. Drop six or more at once to earn a <b>Bomb</b> (blows a hole); pop six or more to earn a <b>Rainbow</b> (matches whatever it touches). They show up in the swap slot.<br><br><b>Controls.</b> Mouse: point and click. Touch: drag to aim, let go to fire (let go below the launcher to cancel). Tap the swap bubble (or right-click, or press X) to swap the next bubble in. Keys: ← → aim, Space fire.<br><br><b>Modes.</b> <b>Race</b>: everyone gets the same board; first to clear it wins. <b>Battle</b>: drops of four or more and big pops push rows onto an opponent; clearing your board sends three and refills it. Last one standing wins. <b>Endless</b>: rows keep coming, highest score. <b>Levels</b> (one player): 30 boards, three stars for clearing in par shots. <b>Daily puzzle</b>: one board a day, the same for everyone; fewest shots.',
    options: [
      { key: 'mode', label: 'Mode', def: 'race', choices: [['Race', 'race'], ['Battle', 'battle'], ['Endless', 'endless'], ['Levels (solo)', 'levels'], ['Daily puzzle', 'daily']] },
      { key: 'diff', label: 'Board', def: 'normal', choices: [['Easy', 'easy'], ['Normal', 'normal'], ['Hard', 'hard']] },
      { key: 'world', label: 'World', def: 'auto', choices: [['Mix', 'auto'], ['Lagoon', 'lagoon'], ['Candy', 'candy'], ['Forest', 'forest']] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountBubbles(el, ctx); },
};
