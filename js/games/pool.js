// 8-Ball Pool for two: solids against stripes, then the 8 into a called pocket. The host simulates each shot to the
// end (pool-sim.js) and keeps the result; every screen replays the same shot to animate it. While someone aims,
// their cue is streamed to the others through the room's live channel, so you can watch them line it up.
import { h, btn, COLORS } from '../ui.js';
import { fail, say } from '../engine.js';
import { sfx, buzz, preloadSounds, playSound, loopSound } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { simulate, rack, canPlace, spot, TW, TH, R, POCKETS, KITCHEN } from './pool-sim.js';
import { drawBall, rotIdentity, roll, rotate, ballColor } from './pool-balls.js';

const groupOf = n => n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes';
const other = g => g === 'solids' ? 'stripes' : 'solids';
const left = (st, g) => st.balls.filter((b, n) => b && n && n !== 8 && groupOf(n) === g).length;
const onEight = (st, seat) => !!st.groups[seat] && left(st, st.groups[seat]) === 0;
function targets(st, seat) {
  const g = st.groups[seat];
  if (g && !left(st, g)) return [8];
  return st.balls.map((b, n) => b && n && n !== 8 && (!g || groupOf(n) === g) ? n : -1).filter(n => n > 0);
}
function seedRand(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function setup(p, o = {}) {
  const st = { p, balls: [], groups: [null, null], turn: 0, breaker: 0, phase: 'break', inHand: 'kitchen', shot: null, shotN: 0, msg: '', done: null, log: [], guide: o.guide === 'short' ? 'short' : 'long' };
  newRack(st, Math.random() < 0.5 ? 0 : 1);
  return st;
}
function newRack(st, breaker) {
  st.balls = rack(seedRand((Math.random() * 2 ** 31) | 0));
  st.balls[0] = null; st.groups = [null, null]; st.breaker = breaker; st.turn = breaker; st.phase = 'break'; st.inHand = 'kitchen';
  st.shot = null; st.done = null; st.msg = `${st.p[breaker].name} breaks`;
}

function shoot(st, seat, a) {
  if (st.done) fail('Game over');
  if (seat !== st.turn) fail('Not your turn');
  let [dx, dy] = Array.isArray(a.d) ? a.d.map(Number) : [NaN, NaN];
  const L = Math.sqrt(dx * dx + dy * dy); if (!(L > 0.5 && L < 2)) fail('Bad aim');
  dx /= L; dy /= L;
  const pw = Math.min(1, Math.max(0.02, +a.pw || 0));
  let [sx, sy] = Array.isArray(a.sp) ? a.sp.map(v => +v || 0) : [0, 0];
  const sl = Math.sqrt(sx * sx + sy * sy); if (sl > 0.8) { sx *= 0.8 / sl; sy *= 0.8 / sl; }
  const balls = st.balls.map(b => b && [b[0], b[1]]);
  if (st.inHand) {
    const c = Array.isArray(a.cue) ? [+a.cue[0], +a.cue[1]] : balls[0];
    if (!c || !canPlace(balls, c[0], c[1], st.inHand === 'kitchen')) fail(st.inHand === 'kitchen' ? 'Put the cue ball behind the line' : 'The cue ball can\'t go there');
    balls[0] = c;
  }
  if (!balls[0]) fail('Place the cue ball');
  const on8 = onEight(st, seat), call = Number.isInteger(a.call) && a.call >= 0 && a.call < 6 ? a.call : null;
  if (on8 && call === null) fail('Call a pocket for the 8');
  const res = simulate(balls, { d: [dx, dy], pw, sp: [sx, sy] });
  st.shot = { id: ++st.shotN, pre: balls, d: [dx, dy], pw, sp: [sx, sy], by: seat, at: Date.now(), dur: res.t, call: on8 ? call : null };
  st.balls = res.balls;
  judge(st, seat, res, on8, call);
}

function judge(st, seat, res, on8, call) {
  const opp = 1 - seat, brk = st.phase === 'break', g = st.groups[seat], me = st.p[seat].name, them = st.p[opp].name;
  let foul = null;
  if (res.cuePot) foul = 'the cue ball went in';
  else if (res.first === null) foul = 'no ball was hit';
  else if (!brk) {
    if (!g) { if (res.first === 8) foul = 'the 8 was hit first'; }
    else if (on8) { if (res.first !== 8) foul = 'another ball was hit before the 8'; }
    else if (groupOf(res.first) !== g) foul = res.first === 8 ? 'the 8 was hit first' : `a ${other(g).slice(0, -1)} was hit first`;
    if (!foul && !res.pots.length && !res.rail) foul = 'no ball touched a cushion after contact';
  }
  const pots = res.pots.map(p => p[0]), eight = res.pots.find(p => p[0] === 8);
  if (eight && !brk) {
    const won = on8 && !foul && eight[1] === call;
    const why = won ? `${me} sinks the 8 in the called pocket!` : !on8 ? `${me} sank the 8 too early` : foul ? `${me} sank the 8 but fouled (${foul})` : `${me} sank the 8 in the wrong pocket`;
    st.done = { w: won ? seat : opp, why }; st.msg = why; say(st, why); return;
  }
  if (eight && brk) { spot(st.balls, 8); }
  if (!g && !brk && !foul) {
    const fp = pots.find(n => n !== 8);
    if (fp) { st.groups[seat] = groupOf(fp); st.groups[opp] = other(groupOf(fp)); }
  }
  const g2 = st.groups[seat], own = pots.filter(n => n !== 8 && (!g2 || groupOf(n) === g2)).length;
  const sunk = pots.length ? `${me} sank ${pots.map(n => n).join(', ')}` : '';
  st.phase = 'play';
  if (foul) {
    st.turn = opp; st.inHand = 'any';
    st.msg = `Foul: ${foul}. ${them} has ball in hand`;
  } else if (brk ? pots.length : own) {
    st.inHand = null;
    st.msg = `${sunk}${!g && g2 ? ` and takes ${g2}` : ''}${eight && brk ? ' (the 8 goes back on the spot)' : ''}. Shoot again`;
  } else {
    st.turn = opp; st.inHand = null;
    st.msg = sunk ? `${sunk}, not their own. ${them}'s turn` : `${them}'s turn`;
  }
  if (eight && brk && !foul && !pots.some(n => n !== 8)) st.msg = `The 8 went in on the break and goes back on the spot. ${st.p[st.turn].name}'s turn`;
  say(st, st.msg);
}

function act(st, seat, a) {
  if (!a || typeof a !== 'object') fail('Bad move');
  if (a.type === 'shoot') return shoot(st, seat, a);
  fail('Unknown move');
}

// ---------- bots ----------
const LV = { 1: { err: 2.4, verify: 2, pos: false }, 2: { err: 1.3, verify: 5, pos: false }, 3: { err: 0.65, verify: 8, pos: false }, 4: { err: 0.28, verify: 12, pos: true }, 5: { err: 0.08, verify: 18, pos: true } };
const clearPath = (balls, ax, ay, bx, by, skip, rad = 2 * R) => {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
  for (let i = 0; i < 16; i++) {
    const b = balls[i]; if (!b || skip.includes(i)) continue;
    let u = ((b[0] - ax) * ex + (b[1] - ay) * ey) / L2; if (u < 0 || u > 1) continue;
    const cx = ax + ex * u - b[0], cy = ay + ey * u - b[1]; if (cx * cx + cy * cy < rad * rad * 0.97) return false;
  }
  return true;
};
// every pottable (ball, pocket) from cue position c, best first
function plans(st, seat, balls, c) {
  const out = [];
  for (const n of targets(st, seat)) {
    const b = balls[n]; if (!b) continue;
    POCKETS.forEach((pk, k) => {
      let px = pk.ax - b[0], py = pk.ay - b[1]; const d2 = Math.sqrt(px * px + py * py); px /= d2; py /= d2;
      const gx = b[0] - px * 2 * R, gy = b[1] - py * 2 * R;
      let ux = gx - c[0], uy = gy - c[1]; const d1 = Math.sqrt(ux * ux + uy * uy); if (d1 < 0.5) return; ux /= d1; uy /= d1;
      const cut = ux * px + uy * py; if (cut < 0.2) return;
      // side pockets refuse shallow approaches
      if (k === 1 || k === 4) { if (Math.abs(py) < 0.45) return; }
      if (!clearPath(balls, c[0], c[1], gx, gy, [0, n])) return;
      if (!clearPath(balls, b[0], b[1], pk.ax, pk.ay, [0, n])) return;
      out.push({ n, k, d: [ux, uy], score: cut * cut / (1 + d1 / 70 + d2 / 45), d1, d2, cut });
    });
  }
  return out.sort((a, b) => b.score - a.score);
}
function legalResult(st, seat, res, on8, call, n) {
  if (res.cuePot || res.first === null) return false;
  const g = st.groups[seat];
  if (on8 ? res.first !== 8 : g ? groupOf(res.first) !== g : res.first === 8) return false;
  if (res.pots.some(p => p[0] === 8)) return on8 && res.pots.find(p => p[0] === 8)[1] === call;
  return res.pots.length > 0 || res.rail;
}
function tryShots(st, seat, balls, lv) {
  const on8 = onEight(st, seat), cfg = LV[lv];
  const c = balls[0], list = plans(st, seat, balls, c).slice(0, cfg.verify);
  let best = null;
  for (const p of list) {
    for (const pw of powerFor(p)) for (const sy of cfg.pos ? [0, 0.5, -0.5] : [0]) {
      const shot = { d: p.d, pw, sp: [0, sy] }, res = simulate(balls, shot);
      const sank = res.pots.some(q => q[0] === p.n && (!on8 || q[1] === p.k));
      if (!sank || !legalResult(st, seat, res, on8, p.k, p.n)) continue;
      // position: how good is the next shot from where the cue ball stops?
      let v = p.score + 0.6;
      if (cfg.pos && res.balls[0]) { const tmp = { ...st, balls: res.balls }; const nx = plans(tmp, seat, res.balls, res.balls[0]); v += (nx[0]?.score || 0) * 0.8 + Math.min(3, nx.length) * 0.05; }
      if (!best || v > best.v) best = { v, shot, call: on8 ? p.k : null };
    }
  }
  return best;
}
function powerFor(p) { const need = 0.1 + (p.d1 + p.d2 / Math.max(0.25, p.cut)) / 260; return [Math.min(1, need), Math.min(1, need * 1.5), Math.min(1, need * 2.2)]; }
function safety(st, seat, balls) {
  const c = balls[0]; let best = null;
  for (const n of targets(st, seat)) {
    const b = balls[n]; let ux = b[0] - c[0], uy = b[1] - c[1]; const L = Math.sqrt(ux * ux + uy * uy); ux /= L; uy /= L;
    if (!clearPath(balls, c[0], c[1], b[0], b[1], [0, n])) continue;
    for (const pw of [0.12, 0.2, 0.32]) {
      const res = simulate(balls, { d: [ux, uy], pw, sp: [0, 0] });
      if (legalResult(st, seat, res, onEight(st, seat), null, n)) { const v = -pw; if (!best || v > best.v) best = { v, shot: { d: [ux, uy], pw, sp: [0, 0] } }; }
    }
  }
  if (best) return best;
  const n = targets(st, seat)[0], b = balls[n]; let ux = b[0] - c[0], uy = b[1] - c[1]; const L = Math.sqrt(ux * ux + uy * uy) || 1;
  return { shot: { d: [ux / L, uy / L], pw: 0.35, sp: [0, 0] } };
}
function freeSpots(st, kitchen) {
  const out = [];
  for (let x = R + 0.5; x < (kitchen ? KITCHEN : TW - R); x += kitchen ? 3 : 6) for (let y = R + 0.5; y < TH - R; y += 4.5) if (canPlace(st.balls, x, y, kitchen)) out.push([x, y]);
  return out;
}
function botShot(st, seat) {
  const lv = st.p[seat].level || 2, cfg = LV[lv];
  let balls = st.balls.map(b => b && [b[0], b[1]]), cue = null, choice = null;
  if (st.phase === 'break') {
    cue = [18 + Math.random() * 4, 25 + (Math.random() - 0.5) * 8];
    const dx = 75 - cue[0], dy = 25 - cue[1], L = Math.sqrt(dx * dx + dy * dy);
    choice = { shot: { d: [dx / L, dy / L], pw: lv === 1 ? 0.75 : 0.95 + Math.random() * 0.05, sp: [0, 0] } };
  } else if (st.inHand) {
    // ball in hand: put the cue ball behind an easy pot
    const spots = [];
    for (const n of targets(st, seat)) for (const pk of POCKETS) {
      const b = balls[n]; let px = pk.ax - b[0], py = pk.ay - b[1]; const L = Math.sqrt(px * px + py * py); px /= L; py /= L;
      for (const back of [8, 14]) spots.push([b[0] - px * (2 * R + back), b[1] - py * (2 * R + back)]);
    }
    for (const s of [...spots, ...freeSpots(st, st.inHand === 'kitchen')]) {
      if (!canPlace(balls, s[0], s[1], st.inHand === 'kitchen')) continue;
      const b2 = balls.slice(); b2[0] = s;
      const p = plans(st, seat, b2, s)[0]; if (!p) continue;
      if (!cue || p.score > cue.score) cue = { pos: s, score: p.score };
      if (spots.length > 40 && cue.score > 0.7) break;
    }
    cue = cue ? cue.pos : freeSpots(st, st.inHand === 'kitchen')[0];
    balls[0] = cue;
    choice = tryShots(st, seat, balls, lv) || safety(st, seat, balls);
  } else {
    choice = tryShots(st, seat, balls, lv) || safety(st, seat, balls);
  }
  let [ux, uy] = choice.shot.d;
  const e = (Math.random() + Math.random() + Math.random() - 1.5) * cfg.err * Math.PI / 180 * 1.4, ca = Math.cos(e), sa = Math.sin(e);
  [ux, uy] = [ux * ca - uy * sa, ux * sa + uy * ca];
  let call = choice.call ?? null;
  if (onEight(st, seat) && call === null) { const b = balls[8]; let bk = 0, bd = 1e9; POCKETS.forEach((p, k) => { const d = (p.ax - b[0]) ** 2 + (p.ay - b[1]) ** 2; if (d < bd) { bd = d; bk = k; } }); call = bk; }
  const pw = Math.min(1, choice.shot.pw * (1 + (Math.random() - 0.5) * cfg.err * 0.04));
  return { type: 'shoot', d: [ux, uy], pw, sp: choice.shot.sp, cue: st.inHand ? cue : undefined, call };
}
// how long each screen shows the cue lining up and striking before the balls move
const preRoll = (st, viewerSeat, local) => { const by = st.shot.by; return st.p[by].bot ? 1.2 : (by === viewerSeat || local) ? 0.14 : 0.45; };
function bot(st, seat) {
  // wait for the last shot to finish rolling on screen, think a moment, then shoot
  const wait = st.shot ? Math.max(0, st.shot.at + (st.shot.dur + 1.2) * 1000 - Date.now()) : 0;
  return new Promise(res => setTimeout(() => res(botShot(st, seat)), wait + 900 + Math.random() * 900));
}

// ---------- the screen ----------
// rect: the cushion noses in the picture (pixels); edge: the outside of the rails, which is where the picture is cut
export const TABLES = [
  { id: 'classic', name: 'Classic', img: 'assets/pool/table1.jpg', rect: [80, 80, 1200, 615], edge: [15, 17, 1267, 678], rim: ['#c9a45c', '#c9a45c'] },
  { id: 'tour', name: 'Tournament', img: 'assets/pool/table2.jpg', rect: [69, 72, 1211, 637], edge: [5, 5, 1276, 713], rim: ['#d1d5db', '#d1d5db'] },
  { id: 'neon', name: 'Neon Lounge', img: 'assets/pool/table3.jpg', rect: [72, 70, 1207, 622], edge: [3, 2, 1278, 713], rim: ['#f0abfc', '#67e8f9'], glow: true }];
export const CUES = [['Standard', 'cue0'], ['Maple', 'cue1'], ['Carbon', 'cue2'], ['Flame', 'cue3'], ['Neon', 'cue4']];
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const IMG = {};
const img = p => { if (!IMG[p]) { const i = new Image(); i.src = asset(p); IMG[p] = i; } return IMG[p]; };
const ok = i => i && i.complete && i.naturalWidth > 0;
const ballDot = n => { const e = h('i', { class: 'pl-b' + (n > 8 ? ' st' : '') }, String(n)); e.style.setProperty('--c', ballColor(n)); return e; };
// recorded sounds (ElevenLabs): a few takes of each so repeats don't sound the same; sources in tools/art/pool/sfx
const SOUNDS = ['pool-cue1', 'pool-cue2', 'pool-break', 'pool-hit1', 'pool-hit2', 'pool-hit3', 'pool-hit4', 'pool-rail1', 'pool-rail2', 'pool-rail3', 'pool-pot1', 'pool-pot2', 'pool-roll'];
const MIX = 0.5; // overall level of pool's sounds (Jakobe, 2026-12-18: they sounded good but too heavy)
const pick = (base, n) => `${base}${1 + Math.floor(Math.random() * n)}`;
const vary = () => 0.94 + Math.random() * 0.12;
function strikeSound(pw) {
  if (!playSound(pick('pool-cue', 2), { vol: (0.25 + 0.75 * pw) * MIX, rate: vary() })) sfx('tock', 3 + pw * 3);
}
function eventSound(e, A) {
  const brkWindow = A.brk && e[1] < 1.2;
  if (e[0] === 'hit' && A.brk && !A.brkPlayed) { A.brkPlayed = true; if (playSound('pool-break', { vol: 0.95 * MIX })) return; } // the cue ball reaches the rack
  if (e[0] === 'hit') {
    const v = e[4]; if (v < 2 || (brkWindow && v < 260)) return; // the break recording already has the scatter in it
    if (!playSound(pick('pool-hit', 4), { vol: Math.min(1, Math.pow(v / 220, 0.7)) * 0.9 * MIX, rate: vary() })) sfx('clack', Math.min(5, 1 + v / 50));
  } else if (e[0] === 'rail') {
    const v = e[3]; if (v < 8) return;
    if (!playSound(pick('pool-rail', 3), { vol: Math.min(1, Math.pow(v / 250, 0.7)) * 0.8 * MIX, rate: vary() })) sfx('tock', Math.min(4, v / 60));
  } else if (e[0] === 'pot') {
    if (!playSound(pick('pool-pot', 2), { vol: 0.85 * MIX, rate: vary() })) sfx('pop');
  }
}
const AIM_PER_PX = 0.0032, FINE_PER_PX = 0.00035; // radians of turn per pixel dragged: on the table, and on the FINE strip

function makeView(ctx) {
  const V = { ctx, st: null, shotSeen: null, anim: null, rot: Array.from({ length: 16 }, () => rotate(rotIdentity(), 1, 0.3, 0, Math.random() * 6)), cache: Array.from({ length: 16 }, () => ({})),
    pos: [], sunk: new Map(), aim: 0, oppAim: 0, power: 0, spin: [0, 0], place: null, call: null, sent: false, remote: null, lastInk: 0, raf: 0, gone: 0, layer: null };
  V.table = TABLES.find(t => t.id === pref('gn.poolTable', 'classic')) || TABLES[0];
  V.cue = CUES.find(c => c[1] === pref('gn.poolCue', 'cue0')) || CUES[0];
  V.wrap = h('div', { class: 'pl-wrap' });
  V.hud = h('div', { class: 'pl-hud' });
  V.stage = h('div', { class: 'pl-stage' });
  V.cv = h('canvas', { class: 'pl-cv' });
  V.pcv = h('canvas', { class: 'pl-pcv' });
  V.powerBar = h('div', { class: 'pl-power' }, V.pcv);
  V.fcv = h('canvas', { class: 'pl-fcv' });
  V.fine = h('div', { class: 'pl-fine' }, V.fcv);
  V.fineRoll = 0;
  V.spinBtn = h('button', { class: 'pl-spinbtn', title: 'Spin' }, h('i'));
  V.banner = h('div', { class: 'pl-banner' });
  V.picker = h('div', { class: 'pl-picker' });
  V.opts = h('div', { class: 'pl-opts' },
    h('button', { onclick: () => { V.table = TABLES[(TABLES.indexOf(V.table) + 1) % TABLES.length]; setPref('gn.poolTable', V.table.id); V.layer = null; V.optsLabel(); } }, ''),
    h('button', { onclick: () => { V.cue = CUES[(CUES.indexOf(V.cue) + 1) % CUES.length]; setPref('gn.poolCue', V.cue[1]); V.optsLabel(); } }, ''));
  V.optsLabel = () => { V.opts.children[0].textContent = 'Table: ' + V.table.name; V.opts.children[1].textContent = 'Cue: ' + V.cue[0]; };
  V.optsLabel();
  V.stage.append(V.cv, V.powerBar, V.fine, V.spinBtn, V.opts, V.banner, V.picker);
  V.wrap.append(V.hud, V.stage);
  V.g = V.cv.getContext('2d');
  const resize = fitCanvas(V.cv, V.stage, V.g, 1.5e6); // at most about 2x on phones: sharp, and far less to paint
  V.ro = new ResizeObserver(() => { resize(); V.layer = null; V.frameSig = null; V.barSig = null; }); V.ro.observe(V.stage); resize();
  for (const t of TABLES) img(t.img); for (const c of CUES) img(`assets/pool/${c[1]}.png`);
  preloadSounds(SOUNDS);
  bindInput(V);
  const loop = () => {
    if (!V.cv.isConnected) { if (V.anim && V.anim.roll) { V.anim.roll.stop(); V.anim.roll = null; } if (++V.gone > 120) { V.ro.disconnect(); window.removeEventListener('keydown', V.kd); return; } } else V.gone = 0;
    V.raf = requestAnimationFrame(loop);
    if (V.st && V.cv.isConnected && V.cv.width > 2 && V.stage.clientWidth > 2) frame(V);
  };
  V.raf = requestAnimationFrame(loop);
  return V;
}

// layout: the table fills the stage; on a tall screen it stands on end with the break end at the bottom
function layout(V) {
  const w = V.stage.clientWidth, hh = V.stage.clientHeight, t = V.table, [x0, y0, x1, y1] = t.rect, [e0, f0, e1, f1] = t.edge;
  const sx = (x1 - x0) / TW, sy = (y1 - y0) / TH;
  const ext = [-x0 / sx, -y0 / sy, (1280 - x0) / sx, (720 - y0) / sy];            // the whole picture, in table units
  const edge = [(e0 - x0) / sx, (f0 - y0) / sy, (e1 - x0) / sx, (f1 - y0) / sy];   // the outside of the rails
  const ew = edge[2] - edge[0], eh = edge[3] - edge[1], portrait = hh > w * 1.05;
  const padL = portrait ? 6 : 58, padR = portrait ? 6 : 44;
  const aw = w - padL - padR, ah = hh - 12;
  const U = portrait ? Math.min(aw / eh, ah / ew) : Math.min(aw / ew, ah / eh);
  return { w, hh, U, portrait, cx: padL + aw / 2, cy: hh / 2, ux: (edge[0] + edge[2]) / 2, uy: (edge[1] + edge[3]) / 2, ext, edge, sx };
}
const toTable = (Ly, X, Y) => { const a = (X - Ly.cx) / Ly.U, b = (Y - Ly.cy) / Ly.U; return Ly.portrait ? [Ly.ux - b, Ly.uy + a] : [Ly.ux + a, Ly.uy + b]; };
const tableSpace = (g, Ly) => { g.translate(Ly.cx, Ly.cy); if (Ly.portrait) g.rotate(-Math.PI / 2); g.scale(Ly.U, Ly.U); g.translate(-Ly.ux, -Ly.uy); };

function myTurn(V) { const st = V.st, c = V.ctx; return st && !st.done && st.turn === c.seat && !st.p[st.turn].bot && !V.anim && !V.sent; }

function defaultPlace(st) {
  const k = st.inHand === 'kitchen', want = st.balls[0] || [k ? 20 : 25, 25];
  if (canPlace(st.balls, want[0], want[1], k)) return [...want];
  for (let r = 1; r < 40; r += 1) for (let a = 0; a < 12; a++) { const x = want[0] + Math.cos(a / 12 * 6.283) * r, y = want[1] + Math.sin(a / 12 * 6.283) * r; if (canPlace(st.balls, x, y, k)) return [x, y]; }
  return [20, 25];
}
function nearestAim(st, c) {
  let best = null; for (const n of targets(st, st.turn)) { const b = st.balls[n]; if (!b) continue; const d = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2; if (!best || d < best.d) best = { d, b }; }
  return best ? Math.atan2(best.b[1] - c[1], best.b[0] - c[0]) : 0;
}

function update(V, st) {
  const prev = V.st; V.st = st;
  if (V.shotSeen === null) V.shotSeen = st.shot?.id ?? 0; // joining: show where things are now
  if (st.shot && st.shot.id !== V.shotSeen) {
    V.shotSeen = st.shot.id;
    const res = simulate(st.shot.pre, st.shot, true), pre = preRoll(st, V.ctx.seat, V.ctx.mode === 'local'), now = performance.now();
    const from = st.shot.by === V.ctx.seat || V.ctx.mode === 'local' ? V.aim : V.remote?.a ?? V.oppAim;
    V.anim = { res, start: now, t0: now + pre * 1000, pre, ev: 0, by: st.shot.by, from, to: Math.atan2(st.shot.d[1], st.shot.d[0]), pw: st.shot.pw, struck: false, cue: st.shot.pre[0], cueFrom: V.pos[0] || st.shot.pre[0],
      brk: res.events.filter(e => e[0] === 'hit' && e[1] < 0.3).length >= 6 };
    V.sunk = new Map(); V.sent = false; V.remote = null;
  }
  const turnChanged = !prev || prev.turn !== st.turn || prev.shotN !== st.shotN || prev.done !== st.done;
  if (turnChanged) {
    V.place = st.inHand ? defaultPlace(st) : null; V.call = null; V.spin = [0, 0]; V.sent = false; V.power = 0; V.remote = null;
    if (!V.anim) { const c = st.balls[0] || V.place || [25, 25]; V.aim = V.oppAim = nearestAim(st, c); }
  }
}

function hud(V) {
  const st = V.st, ctx = V.ctx;
  const side = i => {
    const g = st.groups[i], balls = g ? (g === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15]) : [];
    const down = n => !st.balls[n] || V.sunk.has(n);
    return h('div', { class: 'pl-side' + (st.turn === i && !st.done ? ' on' : '') + (i ? ' r' : '') },
      h('div', { class: 'pl-name' }, h('i', { class: 'pl-dot', style: { background: COLORS[i] } }), st.p[i].name, st.p[i].bot ? h('small', null, ` bot ${st.p[i].level || 2}`) : null),
      h('div', { class: 'pl-balls' }, g ? [...balls.map(n => { const e = ballDot(n); if (down(n)) e.classList.add('down'); return e; }), onEight(st, i) ? ballDot(8) : null]
        : h('span', { class: 'muted small' }, st.phase === 'break' ? '' : 'Open table')));
  };
  let status = st.msg;
  if (!st.done && !V.anim) {
    const trimmed = st.shot ? st.msg.replace(/(^|[.,] )[^.,]*'s turn$/, '').trim() : '';
    if (myTurn(V)) {
      status = st.inHand ? (st.inHand === 'kitchen' ? 'Drag the cue ball behind the line, then shoot' : 'Ball in hand: drag the cue ball anywhere')
        : onEight(st, st.turn) && V.call === null ? 'You\'re on the 8: tap a pocket to call it'
        : /Shoot again$/.test(trimmed) ? trimmed : (trimmed ? trimmed + ' · ' : '') + 'Your shot';
    } else if (st.p[st.turn].bot) status = `${trimmed ? trimmed + ' · ' : ''}${st.p[st.turn].name} is lining up a shot…`;
  }
  const key = JSON.stringify([status, st.turn, st.groups, st.balls.map(b => !!b), [...V.sunk.keys()], st.done && st.done.why, !!V.anim]);
  if (key === V.hudKey) return; V.hudKey = key;
  V.hud.replaceChildren(side(0), h('div', { class: 'status pl-status' }, status), side(1));
  V.banner.replaceChildren(); V.banner.classList.toggle('on', !!st.done && !V.anim);
  if (st.done) V.banner.append(h('h2', null, st.done.w === ctx.seat ? 'YOU WIN!' : `${st.p[st.done.w].name} wins`), h('p', null, st.done.why));
}

// the pocket holes, drawn as true circles over the art (the picture's own holes are clipped by the cushions)
function drawPockets(g, t) {
  POCKETS.forEach((p, i) => {
    const side = i === 1 || i === 4, r = side ? 2.55 : 2.85, rim = t.rim[side ? 1 : 0];
    g.save();
    g.fillStyle = '#050505'; g.beginPath(); g.arc(p.x, p.y, r + 0.45, 0, 7); g.fill();
    const gr = g.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
    gr.addColorStop(0, '#000'); gr.addColorStop(0.75, '#060606'); gr.addColorStop(1, '#1c1c1c');
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
    g.strokeStyle = rim; g.globalAlpha = t.glow ? 0.95 : 0.7; g.lineWidth = 0.22; g.beginPath(); g.arc(p.x, p.y, r + 0.32, 0, 7); g.stroke();
    g.restore();
  });
}
// the table, cut out along its rails, with a soft shadow under it; drawn once per size and reused every frame
function tableLayer(V, Ly, d) {
  const key = [V.table.id, Ly.w, Ly.hh, d, Ly.portrait].join();
  if (V.layer && V.layer.key === key) return V.layer.cv;
  const tim = img(V.table.img); if (!ok(tim)) return null;
  const cv = document.createElement('canvas'); cv.width = V.cv.width; cv.height = V.cv.height;
  const g = cv.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0); tableSpace(g, Ly);
  const [a, b, c, e] = Ly.edge, rad = 34 / Ly.sx;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 26 * d; g.shadowOffsetY = (Ly.portrait ? 0 : 8) * d;
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(a, b, c - a, e - b, rad); g.fill(); g.restore();
  g.save(); g.beginPath(); g.roundRect(a, b, c - a, e - b, rad); g.clip();
  g.drawImage(tim, Ly.ext[0], Ly.ext[1], Ly.ext[2] - Ly.ext[0], Ly.ext[3] - Ly.ext[1]);
  drawPockets(g, V.table); g.restore();
  V.layer = { key, cv }; return cv;
}

// where the aim line meets the first ball or cushion
function trace(balls, c, ux, uy) {
  let best = { t: 1e9, n: -1 };
  for (let i = 1; i < 16; i++) {
    const b = balls[i]; if (!b) continue;
    const bx = b[0] - c[0], by = b[1] - c[1], along = bx * ux + by * uy; if (along <= 0) continue;
    const perp2 = bx * bx + by * by - along * along; if (perp2 >= 4 * R * R) continue;
    const t = along - Math.sqrt(4 * R * R - perp2); if (t < best.t) best = { t, n: i };
  }
  for (const [lim, comp, s] of [[R, ux, c[0]], [TW - R, ux, c[0]], [R, uy, c[1]], [TH - R, uy, c[1]]]) {
    if (comp === 0) continue; const t = (lim - s) / comp; if (t > 0 && t < best.t) best = { t, n: -1 };
  }
  return best;
}
// the cue and its soft shadow, drawn once per cue and size, then only moved and turned each frame
const CUE_LEN = 62, CUE_PAD = 2.2;
function cueSprite(V, px) {
  const cim = img(`assets/pool/${V.cue[1]}.png`); if (!ok(cim)) return null;
  const key = V.cue[1] + '|' + px.toFixed(2);
  if (V.cueSpr && V.cueSpr.key === key) return V.cueSpr;
  const ht = cim.naturalHeight * CUE_LEN / cim.naturalWidth, w = CUE_LEN + CUE_PAD * 2, hh = ht + CUE_PAD * 2;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * px); cv.height = Math.ceil(hh * px);
  const g = cv.getContext('2d'); g.scale(px, px);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 1.2 * px; g.shadowOffsetY = 0.8 * px;
  g.drawImage(cim, CUE_PAD, CUE_PAD, CUE_LEN, ht);
  return V.cueSpr = { key, cv, w, hh };
}
function drawCue(V, g, c, a, back, px) {
  const s = cueSprite(V, px);
  g.save(); g.translate(c[0], c[1]); g.rotate(a);
  if (s) g.drawImage(s.cv, -back - CUE_LEN - CUE_PAD, -s.hh / 2, s.w, s.hh); else { g.fillStyle = '#d6b37a'; g.fillRect(-back - CUE_LEN, -0.6, CUE_LEN, 1.2); }
  g.restore();
}
function shadowSprite(V, px) {
  const key = px.toFixed(2); if (V.shSpr && V.shSpr.key === key) return V.shSpr.cv;
  const r = R * 1.25, n = Math.ceil(r * 2 * px), cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.7, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  V.shSpr = { key, cv }; return cv;
}
// the power bar: your cue sits in a slot; drag it down to pull back, and the gauge fills behind it
function drawPowerBar(V) {
  const cv = V.pcv, w = V.powerBar.clientWidth, hh = V.powerBar.clientHeight; if (!w || !hh) return;
  const d = Math.min(2, devicePixelRatio || 1), sig = [w, hh, d, V.power.toFixed(3), V.cue[1], V.powerBar.classList.contains('locked')].join();
  if (sig === V.barSig) return; V.barSig = sig;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(hh * d)) { cv.width = Math.round(w * d); cv.height = Math.round(hh * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, hh);
  const top = 10, bot = hh - 10, travel = (bot - top) * 0.72, p = V.power;
  // gauge: ticks, and the colour that fills as you pull
  const fillH = p * travel;
  const gr = g.createLinearGradient(0, top, 0, top + travel); gr.addColorStop(0, '#22c55e'); gr.addColorStop(0.55, '#facc15'); gr.addColorStop(1, '#ef4444');
  g.fillStyle = gr; g.globalAlpha = 0.85; g.fillRect(6, top, w - 12, fillH); g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i <= 10; i++) { const y = top + travel * i / 10; g.fillRect(i % 5 ? w * 0.36 : 6, y, i % 5 ? w * 0.28 : w - 12, 1); }
  // the cue, tip up, pulled down by the power
  const cim = img(`assets/pool/${V.cue[1]}.png`);
  if (ok(cim)) {
    const len = bot - top + 40, th = Math.max(8, Math.min(14, w * 0.3));
    g.save(); g.translate(w / 2, top + 6 + fillH); g.rotate(-Math.PI / 2);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.shadowOffsetX = -2;
    g.drawImage(cim, -len, -th / 2, len, th); g.restore();
  }
}
// the fine-aim roller: ridges that turn as you drag it
function drawFine(V) {
  const cv = V.fcv, w = V.fine.clientWidth, hh = V.fine.clientHeight; if (!w || !hh) return;
  const d = Math.min(2, devicePixelRatio || 1), sig = [w, hh, d, V.fineRoll.toFixed(1)].join();
  if (sig === V.fineSig) return; V.fineSig = sig;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(hh * d)) { cv.width = Math.round(w * d); cv.height = Math.round(hh * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, hh);
  const body = g.createLinearGradient(0, 0, w, 0); body.addColorStop(0, '#0b0f1a'); body.addColorStop(0.5, '#334155'); body.addColorStop(1, '#0b0f1a');
  g.fillStyle = body; g.fillRect(0, 0, w, hh);
  // ridges on a drum: spaced by the cosine so they bunch up towards the top and bottom edges
  const n = 26, phase = (V.fineRoll / 14) % (Math.PI * 2 / n);
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n + phase; if (Math.cos(a) <= 0.02) continue;
    const y = hh / 2 + Math.sin(a) * hh * 0.48, k = Math.cos(a);
    g.fillStyle = `rgba(203,213,225,${0.15 + 0.55 * k})`; g.fillRect(3, y - 1, w - 6, Math.max(1, 2.2 * k));
  }
  const shade = g.createLinearGradient(0, 0, 0, hh); shade.addColorStop(0, 'rgba(0,0,0,.75)'); shade.addColorStop(0.25, 'rgba(0,0,0,0)'); shade.addColorStop(0.75, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.75)');
  g.fillStyle = shade; g.fillRect(0, 0, w, hh);
}
function drawGuide(V, g, st, c, a) {
  const ux = Math.cos(a), uy = Math.sin(a), bl = st.balls.map((b, i) => i === 0 ? null : b), hit = trace(bl, c, ux, uy);
  const gx = c[0] + ux * hit.t, gy = c[1] + uy * hit.t, longG = st.guide === 'long';
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.16; g.beginPath(); g.moveTo(c[0] + ux * R, c[1] + uy * R); g.lineTo(gx, gy); g.stroke();
  g.beginPath(); g.arc(gx, gy, R, 0, 7); g.stroke();
  if (hit.n > 0) {
    const b = bl[hit.n], nx = (b[0] - gx) / (2 * R), ny = (b[1] - gy) / (2 * R), legal = targets(st, st.turn).includes(hit.n);
    if (!legal) { g.strokeStyle = '#ef4444'; g.lineWidth = 0.32; g.beginPath(); g.moveTo(gx - 1, gy - 1); g.lineTo(gx + 1, gy + 1); g.moveTo(gx + 1, gy - 1); g.lineTo(gx - 1, gy + 1); g.stroke(); }
    const cut = ux * nx + uy * ny, ol = (longG ? 18 : 7) * cut;
    g.strokeStyle = legal ? '#fde047' : 'rgba(255,255,255,.35)'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] + nx * ol, b[1] + ny * ol); g.stroke();
    const tx = ux - cut * nx, ty = uy - cut * ny, tl = (longG ? 10 : 4) * Math.sqrt(Math.max(0, 1 - cut * cut));
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + tx * tl, gy + ty * tl); g.stroke();
  }
}

function frame(V) {
  const st = V.st, g = V.g, cv = V.cv, d = cv.width / Math.max(1, V.stage.clientWidth), Ly = V.Ly = layout(V), U = Ly.U, now = performance.now();
  // shot playback: the cue lines up and strikes, then the balls run
  let balls = st.balls, cueShow = null;
  if (V.anim) {
    const A = V.anim;
    if (now < A.t0) {
      balls = A.res.frames[0].reduce((o, [i, x, y]) => (o[i] = [x, y], o), Array(16).fill(null));
      const f = (now - A.start) / (A.t0 - A.start), turn = Math.min(1, f / 0.55), ease = 1 - (1 - turn) ** 3;
      let da = A.to - A.from; da = Math.atan2(Math.sin(da), Math.cos(da));
      const pull = f < 0.55 ? 0 : f < 0.86 ? (f - 0.55) / 0.31 : 1 - (f - 0.86) / 0.14;
      // a placed cue ball slides to where the shooter put it
      const m = Math.min(1, f / 0.3), cpos = [A.cueFrom[0] + (A.cue[0] - A.cueFrom[0]) * m, A.cueFrom[1] + (A.cue[1] - A.cueFrom[1]) * m];
      balls[0] = cpos;
      cueShow = { c: cpos, a: A.from + da * ease, back: R + 0.4 + Math.max(0, pull) * (2 + A.pw * 14) };
    } else {
      if (!A.struck) { A.struck = true; strikeSound(A.pw); }
      const fi = Math.floor((now - A.t0) / 1000 * 60), fr = A.res.frames, tNow = fi / 60;
      let n = 0;
      while (A.ev < A.res.events.length && A.res.events[A.ev][1] <= tNow) {
        const e = A.res.events[A.ev++];
        if (n++ > 4) continue;
        eventSound(e, A);
        if (e[0] === 'pot') { V.sunk.set(e[2], { k: e[3], t: now }); if (e[2] && st.groups[A.by] && groupOf(e[2]) === st.groups[A.by]) buzz(20); }
      }
      if (fi > 0 && fi < fr.length) {
        let sp = 0; const a = fr[fi], b = fr[fi - 1], m = new Map(b.map(([i, x, y]) => [i, [x, y]]));
        for (const [i, x, y] of a) { const p = m.get(i); if (p) sp += Math.hypot(x - p[0], y - p[1]) * 60; }
        if (!A.roll) A.roll = loopSound('pool-roll');
        if (A.roll) A.roll.set(Math.min(0.45, sp / 900) * MIX * 0.8, 0.8 + Math.min(0.45, sp / 1400));
      }
      if (fi >= fr.length - 1) { if (A.roll) A.roll.stop(); V.anim = null; const c = st.balls[0] || defaultPlace(st); V.aim = V.oppAim = nearestAim(st, c); if (st.inHand) V.place = defaultPlace(st); }
      else { balls = Array(16).fill(null); for (const [i, x, y] of fr[fi]) balls[i] = [x, y]; }
      if (V.anim && fi < 8) cueShow = { c: A.cue, a: A.to, back: R + 0.2 + fi * 0.5 };
    }
  }
  const moving = [];
  for (let i = 0; i < 16; i++) { const b = balls[i], p = V.pos[i]; if (b && p) { const dx = b[0] - p[0], dy = b[1] - p[1], q = dx * dx + dy * dy; if (q > 1e-6 && q < 25) { V.rot[i] = roll(V.rot[i], dx, dy, R); moving[i] = true; } } V.pos[i] = b ? [b[0], b[1]] : null; }
  hud(V);
  const mine0 = myTurn(V);
  drawPowerBar(V); drawFine(V);
  // nothing moved and nothing changed: keep last frame (most of the time you are just looking at the table)
  const live = V.anim || [...V.sunk.values()].some(k => now - k.t < 300) || (!st.done && !mine0 && st.p[st.turn].bot) || (mine0 && onEight(st, st.turn) && V.call === null);
  const fsig = live ? null : [cv.width, cv.height, Ly.w, Ly.hh, V.table.id, V.cue[1], V.aim.toFixed(5), V.power.toFixed(4), V.place && V.place.join(), V.call, V.remote && V.remote.at, st.shotN, st.turn, V.sent, !!st.done, V.layer && V.layer.key, V.cueSpr && V.cueSpr.key].join('|');
  if (fsig && fsig === V.frameSig) return;
  V.frameSig = fsig;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#07090f'; g.fillRect(0, 0, Ly.w, Ly.hh);
  const layer = tableLayer(V, Ly, d);
  if (layer) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); }
  g.save(); tableSpace(g, Ly);
  if (!layer) { g.fillStyle = '#0b5d3b'; g.fillRect(0, 0, TW, TH); }
  const mine = myTurn(V), oppTurn = !st.done && !V.anim && !mine && !V.sent;
  const placingRemote = oppTurn && st.inHand ? (V.remote?.c || st.balls[0] || defaultPlace(st)) : null;
  const cueAt = V.anim ? balls[0] : mine && st.inHand ? V.place : placingRemote || balls[0];
  if (mine && st.inHand === 'kitchen') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.25; g.setLineDash([1, 1]); g.beginPath(); g.moveTo(KITCHEN, 0); g.lineTo(KITCHEN, TH); g.stroke(); g.setLineDash([]); }
  if (!st.done && !V.anim && onEight(st, st.turn)) {
    const k = mine ? V.call : V.remote?.k;
    POCKETS.forEach((p, i) => {
      if (mine && V.call === null) { g.strokeStyle = `rgba(253,224,71,${0.5 + 0.4 * Math.sin(now / 200)})`; g.lineWidth = 0.4; g.beginPath(); g.arc(p.x, p.y, 3.4, 0, 7); g.stroke(); }
      if (i === k) { g.strokeStyle = '#fde047'; g.lineWidth = 0.55; g.beginPath(); g.arc(p.x, p.y, 3.5, 0, 7); g.stroke(); }
    });
  }
  // who is aiming, and where: guides go under the balls, the cue over them
  let aimer = null;
  if (!cueShow && mine && cueAt) aimer = { a: V.aim, back: R + 0.5 + V.power * 16 };
  else if (!cueShow && oppTurn && cueAt) {
    const r = V.remote && V.remote.s === st.turn ? V.remote : null;
    let a = r ? r.a : V.oppAim;
    if (!r && st.p[st.turn].bot) a += Math.sin(now / 650) * 0.05; // a bot "thinking" sways its cue a little
    aimer = { a, back: R + 0.5 + (r ? r.p : 0) * 16 };
  }
  if (aimer) drawGuide(V, g, st, cueAt, aimer.a);
  // shadows, then balls (sunk ones shrink into their pocket)
  const px = U * d, list = [];
  for (let i = 0; i < 16; i++) {
    let b = i === 0 ? cueAt : balls[i], s = 1;
    if (!b && V.sunk.has(i)) { const k = V.sunk.get(i), f = (now - k.t) / 240; if (f < 1) { const p = POCKETS[k.k]; b = [p.x, p.y]; s = 1 - f * 0.55; } }
    if (b) list.push([i, b, s]);
  }
  const shSpr = shadowSprite(V, px);
  for (const [, b, s] of list) { const r = R * 1.25 * s; g.drawImage(shSpr, b[0] + 0.45 - r, b[1] + 0.6 - r, r * 2, r * 2); }
  for (const [i, b, s] of list) {
    if (i === 0 && ((mine && st.inHand) || placingRemote)) {
      g.globalAlpha = 0.9; drawBall(g, b[0], b[1], R, 0, V.rot[0], px, V.cache[0]); g.globalAlpha = 1;
      if (mine) { const okp = canPlace(st.balls, b[0], b[1], st.inHand === 'kitchen'); g.strokeStyle = okp ? 'rgba(255,255,255,.7)' : '#ef4444'; g.lineWidth = 0.25; g.setLineDash([0.8, 0.6]); g.beginPath(); g.arc(b[0], b[1], R + 0.9, 0, 7); g.stroke(); g.setLineDash([]); }
    } else drawBall(g, b[0], b[1], R * s, i, V.rot[i], px, V.cache[i], moving[i] || s < 1 ? 1 : 2);
  }
  // cue and guide: mine while I aim; the other player's (or the bot's) while they line up; the stroke itself in playback
  if (cueShow) drawCue(V, g, cueShow.c, cueShow.a, cueShow.back, px);
  else if (aimer) drawCue(V, g, cueAt, aimer.a, aimer.back, px);
  g.restore();
  // controls
  const need8 = mine && onEight(st, st.turn) && V.call === null;
  V.powerBar.classList.toggle('on', mine); V.powerBar.classList.toggle('locked', need8);
  V.fine.classList.toggle('on', mine); V.spinBtn.classList.toggle('on', mine);
  V.spinBtn.firstChild.style.transform = `translate(${V.spin[0] * 9}px, ${-V.spin[1] * 9}px)`;
  // stream my aim to the others
  if (mine && V.ctx.mode !== 'local' && now - V.lastInk > 70) {
    const sig = [V.aim.toFixed(3), V.power.toFixed(2), st.inHand && cueAt ? cueAt.map(v => v.toFixed(1)).join() : '', V.call].join('|');
    if (sig !== V.lastSig) { V.lastSig = sig; V.lastInk = now; V.ctx.ink({ a: +V.aim.toFixed(4), p: +V.power.toFixed(3), c: st.inHand && cueAt ? cueAt.map(v => +v.toFixed(2)) : null, k: V.call }); }
  }
}

function fire(V) {
  const st = V.st; if (!myTurn(V) || V.power < 0.02) { V.power = 0; return; }
  if (onEight(st, st.turn) && V.call === null) { V.power = 0; V.ctx.toast('Tap a pocket to call the 8 first'); return; }
  if (st.inHand && !canPlace(st.balls, V.place[0], V.place[1], st.inHand === 'kitchen')) { V.power = 0; V.ctx.toast(st.inHand === 'kitchen' ? 'Put the cue ball behind the line' : 'The cue ball can\'t go there'); return; }
  const a = { type: 'shoot', d: [Math.cos(V.aim), Math.sin(V.aim)], pw: Math.round(V.power * 1000) / 1000, sp: V.spin, call: V.call };
  if (st.inHand) a.cue = V.place;
  V.sent = true; V.ctx.send(a);
  setTimeout(() => { if (V.sent && V.st === st) { V.sent = false; V.power = 0; } }, 2500); // never stuck if the host refused it
}

function bindInput(V) {
  const cv = V.cv;
  const tpos = e => { const r = cv.getBoundingClientRect(); return toTable(V.Ly, e.clientX - r.left, e.clientY - r.top); };
  const c0 = () => (V.st.inHand ? V.place : V.st.balls[0]);
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (!V.Ly || !myTurn(V)) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const p = tpos(e), c = c0(); if (!c) return;
    if (onEight(V.st, V.st.turn)) { const k = POCKETS.findIndex(q => (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 < 25); if (k >= 0) { V.call = k; sfx('tick'); return; } }
    if (V.st.inHand && (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 < (R * 2.8) ** 2) { drag = { kind: 'place', id: e.pointerId }; return; }
    // grabbing the cue itself (behind the ball, along the stick) pulls it back for power
    const ux = Math.cos(V.aim), uy = Math.sin(V.aim), rx = p[0] - c[0], ry = p[1] - c[1], along = -(rx * ux + ry * uy), across = Math.abs(rx * uy - ry * ux);
    if (along > R && along < R + 55 && across < 2.6) { drag = { kind: 'pull', id: e.pointerId, sx: p[0], sy: p[1] }; return; }
    drag = { kind: 'turn', id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, p };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || !V.Ly) return;
    const p = tpos(e);
    if (drag.kind === 'place') { const k = V.st.inHand === 'kitchen'; V.place = [Math.min(k ? KITCHEN : TW - R, Math.max(R, p[0])), Math.min(TH - R, Math.max(R, p[1]))]; }
    else if (drag.kind === 'pull') { const ux = Math.cos(V.aim), uy = Math.sin(V.aim); V.power = Math.max(0, Math.min(1, -((p[0] - drag.sx) * ux + (p[1] - drag.sy) * uy) / 26)); }
    else {
      // drag across the cue to turn it: a steady amount per pixel, the same anywhere on the table
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      let ax = Math.cos(V.aim), ay = Math.sin(V.aim); if (V.Ly.portrait) [ax, ay] = [ay, -ax]; // the aim as it looks on screen
      if (drag.moved > 4) V.aim += (ax * dy - ay * dx) * AIM_PER_PX * (e.shiftKey ? 0.25 : 1);
    }
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.kind === 'pull') fire(V);
    else if (drag.kind === 'turn' && drag.moved <= 6 && performance.now() - drag.t < 400) { const c = c0(); if (c) V.aim = Math.atan2(drag.p[1] - c[1], drag.p[0] - c[0]); }
    drag = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { if (drag && drag.kind === 'pull') V.power = 0; drag = null; });
  cv.addEventListener('wheel', e => { if (!myTurn(V)) return; e.preventDefault(); V.aim += Math.sign(e.deltaY) * (e.shiftKey ? 0.6 : 0.08) * Math.PI / 180; }, { passive: false });
  // the power bar: drag down for more, up for less, as long as you like; let go to shoot (at the very top it cancels)
  let pb = null;
  V.powerBar.addEventListener('pointerdown', e => { if (!myTurn(V) || V.powerBar.classList.contains('locked')) return; e.preventDefault(); V.powerBar.setPointerCapture(e.pointerId); pb = { id: e.pointerId, y: e.clientY, p0: V.power, travel: (V.powerBar.clientHeight - 20) * 0.72 }; });
  V.powerBar.addEventListener('pointermove', e => { if (!pb || e.pointerId !== pb.id) return; V.power = Math.max(0, Math.min(1, pb.p0 + (e.clientY - pb.y) / pb.travel)); });
  V.powerBar.addEventListener('pointerup', e => { if (!pb || e.pointerId !== pb.id) return; pb = null; fire(V); });
  V.powerBar.addEventListener('pointercancel', () => { pb = null; V.power = 0; });
  // fine aim strip: a slow, precise turn
  let fn = null;
  V.fine.addEventListener('pointerdown', e => { if (!myTurn(V)) return; e.preventDefault(); V.fine.setPointerCapture(e.pointerId); fn = { id: e.pointerId, y: e.clientY }; });
  V.fine.addEventListener('pointermove', e => { if (!fn || e.pointerId !== fn.id) return; V.aim += (e.clientY - fn.y) * FINE_PER_PX; V.fineRoll += e.clientY - fn.y; fn.y = e.clientY; });
  V.fine.addEventListener('pointerup', () => { fn = null; }); V.fine.addEventListener('pointercancel', () => { fn = null; });
  V.spinBtn.addEventListener('click', () => { if (myTurn(V)) openSpin(V); });
  // keys: ← → turn the cue (Shift for bigger steps), ↑ ↓ set power, Space shoots
  V.kd = e => {
    if (!V.cv.isConnected || !myTurn(V) || V.picker.classList.contains('on')) return;
    const step = (e.shiftKey ? 1 : 0.1) * Math.PI / 180;
    if (e.code === 'ArrowLeft') { V.aim -= step; e.preventDefault(); }
    else if (e.code === 'ArrowRight') { V.aim += step; e.preventDefault(); }
    else if (e.code === 'ArrowDown') { V.power = Math.min(1, V.power + 0.05); e.preventDefault(); }
    else if (e.code === 'ArrowUp') { V.power = Math.max(0, V.power - 0.05); e.preventDefault(); }
    else if (e.code === 'Space' && V.power > 0) { e.preventDefault(); fire(V); }
  };
  window.addEventListener('keydown', V.kd);
}

function openSpin(V) {
  const dot = h('i', { class: 'pl-sdot' }), ball = h('div', { class: 'pl-sball' }, dot);
  const show = () => { dot.style.left = `${50 + V.spin[0] * 50}%`; dot.style.top = `${50 - V.spin[1] * 50}%`; };
  const set = e => { const r = ball.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = -((e.clientY - r.top) / r.height * 2 - 1); const l = Math.hypot(x, y); if (l > 0.8) { x *= 0.8 / l; y *= 0.8 / l; } V.spin = [x, y]; show(); };
  ball.addEventListener('pointerdown', e => { e.preventDefault(); ball.setPointerCapture(e.pointerId); set(e); ball.onpointermove = set; });
  ball.addEventListener('pointerup', () => { ball.onpointermove = null; });
  V.picker.replaceChildren(h('div', { class: 'pl-scard' }, h('p', null, 'Where the cue hits the cue ball'), ball,
    h('p', { class: 'muted small' }, 'Top: follow through · Bottom: screw back · Sides: change the angle off the cushion'),
    h('div', { class: 'row center' }, btn('Reset', () => { V.spin = [0, 0]; show(); }, 'ghost'), btn('Done', () => V.picker.classList.remove('on'), 'primary'))));
  show(); V.picker.classList.add('on');
}

function render(el, st, ctx) {
  let V = ctx.store.pool;
  if (!V || (!V.cv.isConnected && V.gone > 100)) V = ctx.store.pool = makeView(ctx);
  V.ctx = ctx;
  update(V, st);
  ctx.onInk(d => { if (d && d.s !== undefined && !(d.s === ctx.seat && ctx.mode !== 'local')) V.remote = { ...d, at: performance.now() }; });
  el.append(V.wrap);
}

export default {
  meta: { id: 'pool', name: '8-Ball Pool', min: 2, max: 2, levels: true, wide: true, botDelay: 400,
    blurb: 'Solids or stripes, then call the 8. Pull the cue back to shoot.',
    rules: 'Break, then claim a group: the first ball you sink after the break makes you <b>solids</b> (1–7) or <b>stripes</b> (9–15). Sink your own balls to keep shooting. Clear them all, then sink the <b>8</b> in the pocket you call to win.<br><br><b>Aim:</b> drag anywhere on the table to turn the cue (it only moves while you drag), or tap where you want it to point. The roller on the right turns it slowly for exact shots; on a computer the mouse wheel and ← → do the same.<br><b>Power:</b> your cue sits in the slot on the left: drag it down to pull back, up and down as much as you like, then let go to shoot (let go with it all the way up to cancel). You can also grab the cue itself and pull it back, or use ↓ ↑ and Space on a keyboard.<br><b>Spin:</b> the small white ball sets where the cue strikes: top to follow through, bottom to screw back, sides to change the angle off the cushion.<br><br><b>Fouls</b> give the other player ball in hand (they can put the cue ball anywhere): sinking the cue ball, hitting nothing, hitting the other group (or the 8) first, or no ball touching a cushion after contact. Sinking the 8 early, in the wrong pocket, or with a foul loses the game. The 8 on the break just goes back on its spot.<br><br><b>Table</b> and <b>Cue</b> buttons change the look on your screen only.',
    options: [{ key: 'guide', label: 'Aim guide', def: 'long', choices: [['Long', 'long'], ['Short', 'short']] }] },
  setup, act, bot, botSync: botShot,
  turn: st => st.done ? [] : [st.turn],
  view: st => st,
  ink(st, seat, d) { if (st.done || seat !== st.turn || !d || typeof d !== 'object') return false; d.s = seat; d.a = +d.a || 0; d.p = Math.max(0, Math.min(1, +d.p || 0)); d.c = Array.isArray(d.c) ? [+d.c[0] || 0, +d.c[1] || 0] : null; d.k = Number.isInteger(d.k) ? d.k : null; return true; },
  render,
};
