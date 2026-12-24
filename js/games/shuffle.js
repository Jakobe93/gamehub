// Shuffleboard (table shuffleboard, the bar game) for two: four weights each per round, taking turns. Only the player
// with the farthest weight scores, for each of their weights beyond the other's best: 1, 2 or 3 by zone, 4 for a
// hanger over the far edge. Weights short of the foul line come off. First to the target wins; whoever didn't score
// throws last next round (the hammer). The host simulates every shot (shuffle-sim.js); every screen replays it.
import { h, COLORS } from '../ui.js';
import { fail, say } from '../engine.js';
import { sfx, buzz, preloadSounds, playSound, loopSound } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas } from '../rt.js';
import { simulate, worth, roundScore, reach, W, L, R, START, FOUL, ZONES } from './shuffle-sim.js';

const PER = 4, MAXANG = 16 * Math.PI / 180;
const COLS = ['red', 'blue'];

function setup(p, o = {}) {
  const target = [11, 15, 21].includes(+o.target) ? +o.target : 15;
  const hammer = Math.random() < 0.5 ? 0 : 1;
  return { p, target, score: [0, 0], round: 1, hammer, turn: 1 - hammer, thrown: [0, 0], pucks: [], nextId: 1, phase: 'play', shot: null, shotN: 0, last: null, msg: `${p[1 - hammer].name} throws first; ${p[hammer].name} has the hammer`, done: null };
}

function act(st, seat, a) {
  if (!a || a.type !== 'shoot') fail('Unknown move');
  if (st.done) fail('Game over');
  if (seat !== st.turn) fail('Not your turn');
  const x = +a.x, pw = +a.pw; let [dx, dy] = Array.isArray(a.d) ? a.d.map(Number) : [NaN, NaN];
  if (!(x >= R && x <= W - R)) fail('Put your weight on the lane');
  if (!(pw > 0.01 && pw <= 1)) fail('Bad power');
  const len = Math.sqrt(dx * dx + dy * dy); if (!(len > 0.5 && len < 2)) fail('Bad aim');
  dx /= len; dy /= len;
  // keep the aim up the lane, within the limit
  const lim = Math.sin(MAXANG); if (dy > -0.5) fail('Aim up the lane'); if (Math.abs(dx) > lim) { dx = Math.sign(dx) * lim; dy = -Math.sqrt(1 - dx * dx); }
  if (st.phase === 'scored') newRound(st);
  const pre = st.pucks.map(p => ({ ...p })), id = st.nextId++;
  const res = simulate(pre, { x, d: [dx, dy], pw }, id, seat);
  // anything that stopped short of the foul line comes off
  const short = res.pucks.filter(p => p.y >= FOUL).map(p => p.id);
  st.pucks = res.pucks.filter(p => p.y < FOUL);
  st.shot = { id: ++st.shotN, pre, x, d: [dx, dy], pw, by: seat, pid: id, at: Date.now(), dur: res.t, short };
  st.thrown[seat]++;
  const me = st.p[seat].name, knocked = res.fell.filter(f => f.id !== id).length;
  let msg = res.fell.some(f => f.id === id) ? `${me}'s weight fell off` : short.includes(id) ? `${me} came up short of the foul line` : `${me}: ${worth(res.pucks.find(p => p.id === id)) === 4 ? 'a hanger!' : 'in the ' + worth(res.pucks.find(p => p.id === id))}`;
  if (knocked) msg += `, knocking ${knocked} off`;
  if (st.thrown[0] + st.thrown[1] >= PER * 2) { scoreRound(st, msg); return; }
  const other = 1 - seat;
  st.turn = st.thrown[other] < PER ? other : seat;
  st.msg = msg; say(st, msg);
}
function scoreRound(st, lead) {
  const r = roundScore(st.pucks);
  st.phase = 'scored';
  st.last = { ...r, round: st.round };
  if (r.seat === null) { st.msg = `${lead}. Round ${st.round}: nobody scores`; }
  else {
    st.score[r.seat] = Math.min(st.target, st.score[r.seat] + r.pts);
    st.msg = `${lead}. Round ${st.round}: ${st.p[r.seat].name} scores ${r.pts}`;
    st.hammer = 1 - r.seat;   // whoever didn't score throws last next round
    if (st.score[r.seat] >= st.target) { st.done = { w: [r.seat], why: `${st.p[r.seat].name} reaches ${st.target}` }; st.msg += ` and wins!`; }
  }
  st.turn = 1 - st.hammer;
  say(st, st.msg);
}
function newRound(st) { st.round++; st.pucks = []; st.thrown = [0, 0]; st.phase = 'play'; st.last = null; }

// ---------- bots ----------
// They search shots with the same physics: draws to spots in the zones (straight or angled), and knock-offs on the
// other side's weights; each landing is judged by what the round would score, and the best two levels also look at
// the reply the other player has left. Lower levels miss by more (aim and touch).
const LV = { 1: { ang: 3.2, pw: 0.07, reply: 0 }, 2: { ang: 1.8, pw: 0.04, reply: 0 }, 3: { ang: 1.0, pw: 0.022, reply: 0 }, 4: { ang: 0.5, pw: 0.011, reply: 1 }, 5: { ang: 0.18, pw: 0.004, reply: 2 } };
const PW = d => d / reach(1);
function shotsFor(st, pucks, seat, few) {
  const out = [], tys = few ? [3, 8, 14, 24] : [1, 3, 5, 7, 9, 12, 15, 18, 22, 26], txs = few ? [8, 15, 22] : [5, 9, 13, 17, 21, 25];
  for (const ty of tys) for (const tx of txs) for (const sx of few ? [tx] : [tx, 15]) {
    let dx = tx - sx, dy = ty - START; const D = Math.sqrt(dx * dx + dy * dy); dx /= D; dy /= D;
    if (Math.abs(dx) > Math.sin(MAXANG)) continue;
    if (sx < R || sx > W - R) continue;
    out.push({ x: sx, d: [dx, dy], pw: Math.min(1, PW(D)) });
  }
  for (const p of pucks) if (p.o !== seat) for (const extra of [8, 25, 45]) for (const off of few ? [0] : [-1.2, 0, 1.2]) {
    const sx = Math.min(W - R, Math.max(R, p.x + off)); let dx = p.x + off * 0.3 - sx, dy = p.y - START; const D = Math.sqrt(dx * dx + dy * dy); dx /= D; dy /= D;
    out.push({ x: sx, d: [dx, dy], pw: Math.min(1, PW(D + extra)) });
  }
  return out;
}
// how good a layout is for seat, with `mine` and `theirs` weights still to throw
function judge(pucks, seat, mine, theirs) {
  const r = roundScore(pucks); let v = r.seat === null ? 0 : (r.seat === seat ? r.pts : -r.pts);
  // weights deep in the zones are worth a little even when not counting yet; exposed leaders are at risk while the other side has throws
  for (const p of pucks) { const k = p.o === seat ? 1 : -1; v += k * (worth(p) * 0.15); }
  if (theirs > 0 && r.seat === seat) v -= Math.min(r.pts, 2) * 0.35 * Math.min(2, theirs);
  return v;
}
function botShot(st, seat) {
  const lv = st.p[seat].level || 2, cfg = LV[lv], opp = 1 - seat;
  const pucks = st.phase === 'scored' ? [] : st.pucks;
  const thrown = st.phase === 'scored' ? [0, 0] : st.thrown;
  const mineLeft = PER - thrown[seat] - 1, theirsLeft = PER - thrown[opp];
  const cands = shotsFor(st, pucks, seat, false).map(s => { const after = simulate(pucks, s, 9999, seat).pucks.filter(p => p.y < FOUL); return { s, after, v: judge(after, seat, mineLeft, theirsLeft) }; });
  cands.sort((a, b) => b.v - a.v);
  if (cfg.reply && theirsLeft > 0) {
    // for the most promising few, the other player's best answer (from a smaller set of their shots)
    for (const c of cands.slice(0, cfg.reply === 2 ? 28 : 12)) {
      let worst = Infinity;
      for (const o of shotsFor(st, c.after, opp, true)) { const w = judge(simulate(c.after, o, 9998, opp).pucks.filter(p => p.y < FOUL), seat, mineLeft, theirsLeft - 1); if (w < worst) worst = w; }
      c.v = c.v * 0.35 + worst * 0.65; c.replied = true;
    }
  }
  const best = cands.filter(c => !cfg.reply || theirsLeft === 0 || c.replied).reduce((a, b) => (b.v > a.v ? b : a));
  // the hand isn't perfect: a little off in aim and touch
  const s = best.s, g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const e = g() * cfg.ang * Math.PI / 180, c = Math.cos(e), sn = Math.sin(e);
  let [dx, dy] = [s.d[0] * c - s.d[1] * sn, s.d[0] * sn + s.d[1] * c];
  if (Math.abs(dx) > Math.sin(MAXANG)) { dx = Math.sign(dx) * Math.sin(MAXANG); dy = -Math.sqrt(1 - dx * dx); }
  const pw = Math.min(1, Math.max(0.05, s.pw * (1 + g() * cfg.pw)));
  return { type: 'shoot', x: s.x, d: [dx, dy], pw };
}
function bot(st, seat) {
  const wait = st.shot ? Math.max(0, st.shot.at + (st.shot.dur + 1.1) * 1000 - Date.now()) : 0;
  return new Promise(res => setTimeout(() => res(botShot(st, seat)), wait + (st.phase === 'scored' ? 1800 : 600) + Math.random() * 700));
}

// ---------- the screen ----------
// rect: where the lane is in each (straightened) picture; the lane is drawn 30 x 100 whatever the picture's shape
export const TABLES = [
  { id: 'maple', name: 'Maple Pub', img: 'assets/shuffle/table1.jpg', rect: [114, 64, 604, 1280], line: '#7a4a1e', num: 'rgba(122,74,30,.55)' },
  { id: 'walnut', name: 'Walnut', img: 'assets/shuffle/table2.jpg', rect: [222, 62, 496, 1212], line: '#ecd3a0', num: 'rgba(236,211,160,.5)' },
  { id: 'neon', name: 'Neon', img: 'assets/shuffle/table3.jpg', rect: [130, 104, 566, 1230], line: '#ff4fd8', num: 'rgba(255,79,216,.55)' }];
const SOUNDS = ['shuffle-slide', 'shuffle-hit1', 'shuffle-hit2', 'shuffle-hit3', 'shuffle-drop1', 'shuffle-drop2', 'shuffle-knock'];
const MIX = 0.5;
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const IMG = {};
const img = p => { if (!IMG[p]) { const i = new Image(); i.src = asset(p); IMG[p] = i; } return IMG[p]; };
const ok = i => i && i.complete && i.naturalWidth > 0;
const PULL_MAX = 26;   // table units of pull for full power

function makeView(ctx) {
  const V = { ctx, st: null, shotSeen: null, anim: null, pos: new Map(), x: W / 2, aim: 0, power: 0, sent: false, remote: null, lastInk: 0, gone: 0 };
  V.table = TABLES.find(t => t.id === pref('gn.shuffleTable', 'maple')) || TABLES[0];
  V.wrap = h('div', { class: 'sb-wrap' });
  V.hud = h('div', { class: 'sb-hud' });
  V.stage = h('div', { class: 'sb-stage' });
  V.cv = h('canvas', { class: 'sb-cv' });
  V.tbtn = h('button', { class: 'sb-tbtn', onclick: () => { V.table = TABLES[(TABLES.indexOf(V.table) + 1) % TABLES.length]; setPref('gn.shuffleTable', V.table.id); V.layer = null; V.tbtn.textContent = 'Table: ' + V.table.name; } }, 'Table: ' + V.table.name);
  V.banner = h('div', { class: 'sb-banner' });
  V.stage.append(V.cv, V.tbtn, V.banner);
  V.wrap.append(V.hud, V.stage);
  V.g = V.cv.getContext('2d');
  const resize = fitCanvas(V.cv, V.stage, V.g, 1.5e6);
  V.ro = new ResizeObserver(() => { resize(); V.layer = null; }); V.ro.observe(V.stage); resize();
  for (const t of TABLES) img(t.img); for (const c of COLS) img(`assets/shuffle/w-${c}.png`);
  preloadSounds(SOUNDS);
  bindInput(V);
  const loop = () => {
    if (!V.cv.isConnected) { if (V.anim && V.anim.slide) { V.anim.slide.stop(); V.anim.slide = null; } if (++V.gone > 120) { V.ro.disconnect(); return; } } else V.gone = 0;
    requestAnimationFrame(loop);
    if (V.st && V.cv.isConnected && V.cv.width > 2 && V.stage.clientWidth > 2) frame(V);
  };
  requestAnimationFrame(loop);
  return V;
}
// on a tall screen the lane runs up the screen (far end at the top); on a wide one it runs left to right
function layout(V) {
  const w = V.stage.clientWidth, hh = V.stage.clientHeight, [x0, y0, x1, y1] = V.table.rect;
  const sx = (x1 - x0) / W, sy = (y1 - y0) / L, ext = [-x0 / sx, -y0 / sy, (720 - x0) / sx, (1280 - y0) / sy];
  const view = [-6, -9, W + 6, L + 9], vw = view[2] - view[0], vh = view[3] - view[1], portrait = hh > w * 0.9;
  const U = portrait ? Math.min((w - 8) / vw, (hh - 8) / vh) : Math.min((w - 8) / vh, (hh - 8) / vw);
  return { w, hh, U, portrait, cx: w / 2, cy: hh / 2, ux: (view[0] + view[2]) / 2, uy: (view[1] + view[3]) / 2, ext, view };
}
const toTable = (Ly, X, Y) => { const a = (X - Ly.cx) / Ly.U, b = (Y - Ly.cy) / Ly.U; return Ly.portrait ? [Ly.ux + a, Ly.uy + b] : [Ly.ux + b, Ly.uy - a]; };
const laneSpace = (g, Ly) => { g.translate(Ly.cx, Ly.cy); if (!Ly.portrait) g.rotate(Math.PI / 2); g.scale(Ly.U, Ly.U); g.translate(-Ly.ux, -Ly.uy); };

function myTurn(V) { const st = V.st; return st && !st.done && st.turn === V.ctx.seat && !st.p[st.turn].bot && !V.anim && !V.sent; }

function update(V, st) {
  const prev = V.st; V.st = st;
  if (V.shotSeen === null) V.shotSeen = st.shot?.id ?? 0;
  if (st.shot && st.shot.id !== V.shotSeen) {
    V.shotSeen = st.shot.id;
    const res = simulate(st.shot.pre, st.shot, st.shot.pid, st.shot.by, true), now = performance.now();
    const mine = st.shot.by === V.ctx.seat || V.ctx.mode === 'local', pre = st.p[st.shot.by].bot ? 1.0 : mine ? 0.1 : 0.4;
    const fromX = V.remote?.x ?? (mine ? V.x : W / 2);
    V.anim = { res, start: now, t0: now + pre * 1000, ev: 0, by: st.shot.by, fromX, x: st.shot.x, pw: st.shot.pw, d: st.shot.d, short: new Set(st.shot.short), pid: st.shot.pid, struck: false, drops: new Map() };
    V.sent = false; V.remote = null; V.power = 0;
  }
  if (!prev || prev.turn !== st.turn || prev.shotN !== st.shotN) { V.sent = false; V.power = 0; V.remote = null; }
}

function hud(V) {
  const st = V.st, ctx = V.ctx;
  const side = i => {
    const left = st.phase === 'scored' ? PER : PER - st.thrown[i];
    return h('div', { class: 'sb-side' + (st.turn === i && !st.done ? ' on' : '') + (i ? ' r' : '') },
      h('div', { class: 'sb-name' }, h('img', { class: 'sb-chip', src: asset(`assets/shuffle/w-${COLS[i]}.png`), alt: '' }), st.p[i].name, st.hammer === i && !st.done ? h('small', { title: 'Throws last this round' }, ' ⚒') : null),
      h('div', { class: 'sb-score' }, h('b', null, String(st.score[i])), h('span', null, ` / ${st.target}`)),
      h('div', { class: 'sb-left' }, Array.from({ length: PER }, (_, k) => h('i', { class: k < left ? 'on c' + i : '' }))));
  };
  let status = st.msg;
  if (!st.done && !V.anim) {
    if (myTurn(V)) status = (st.phase === 'scored' ? st.msg + ' · ' : '') + 'Your throw: slide your weight along the line, then pull it back and let go';
    else if (st.p[st.turn].bot) status = `${st.msg ? st.msg + ' · ' : ''}${st.p[st.turn].name} is lining up…`;
  }
  const key = JSON.stringify([status, st.turn, st.score, st.thrown, st.phase, st.hammer, !!st.done]);
  if (key === V.hudKey) return; V.hudKey = key;
  V.hud.replaceChildren(side(0), h('div', { class: 'status sb-status' }, h('div', { class: 'sb-round' }, `ROUND ${st.round}`), status), side(1));
  V.banner.replaceChildren(); V.banner.classList.toggle('on', !!st.done && !V.anim);
  if (st.done) V.banner.append(h('h2', null, st.done.w[0] === ctx.seat ? 'YOU WIN!' : `${st.p[st.done.w[0]].name} wins`), h('p', null, `${st.score[0]} – ${st.score[1]}`));
}

function tableLayer(V, Ly, d) {
  const key = [V.table.id, Ly.w, Ly.hh, d].join();
  if (V.layer && V.layer.key === key) return V.layer.cv;
  const tim = img(V.table.img); if (!ok(tim)) return null;
  const cv = document.createElement('canvas'); cv.width = V.cv.width; cv.height = V.cv.height;
  const g = cv.getContext('2d'), t = V.table;
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#07090f'; g.fillRect(0, 0, Ly.w, Ly.hh); laneSpace(g, Ly);
  g.save(); g.beginPath(); g.rect(Ly.view[0], Ly.view[1], Ly.view[2] - Ly.view[0], Ly.view[3] - Ly.view[1]); g.clip();
  g.drawImage(tim, Ly.ext[0], Ly.ext[1], Ly.ext[2] - Ly.ext[0], Ly.ext[3] - Ly.ext[1]); g.restore();
  // the zone lines, numbers, foul line and start line, drawn crisp over the wood
  g.strokeStyle = t.line; g.lineWidth = 0.32;
  for (const y of ZONES) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 0.5; g.lineWidth = 0.2; g.setLineDash([1, 0.8]); g.beginPath(); g.moveTo(0, START + R + 1); g.lineTo(W, START + R + 1); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  g.fillStyle = t.num; g.textAlign = 'center'; g.textBaseline = 'middle';
  const label = (txt, x, y, size, rot) => { g.save(); g.translate(x, y); if (!Ly.portrait) g.rotate(-Math.PI / 2); g.font = `700 ${size}px Rajdhani, sans-serif`; g.fillText(txt, 0, 0); g.restore(); };
  label('3', W / 2, 5, 7); label('2', W / 2, 15, 7); label('1', W / 2, 25, 7);
  g.fillStyle = t.line; g.globalAlpha = 0.7; label('FOUL LINE', W / 2, FOUL + 1.8, 1.8); g.globalAlpha = 1;
  V.layer = { key, cv }; return cv;
}
function drawWeight(V, g, x, y, o, alpha = 1, glow = null) {
  const im = img(`assets/shuffle/w-${COLS[o]}.png`);
  g.globalAlpha = 0.45 * alpha; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x + 0.35, y + 0.5, R * 1.02, R * 0.95, 0, 0, 7); g.fill();
  g.globalAlpha = alpha;
  if (glow) { g.strokeStyle = glow; g.lineWidth = 0.35; g.beginPath(); g.arc(x, y, R + 0.55, 0, 7); g.stroke(); }
  if (ok(im)) g.drawImage(im, x - R, y - R, R * 2, R * 2); else { g.fillStyle = COLORS[o]; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

function frame(V) {
  const st = V.st, g = V.g, cv = V.cv, d = cv.width / Math.max(1, V.stage.clientWidth), Ly = V.Ly = layout(V), now = performance.now();
  let pucks = st.phase === 'scored' && !V.anim ? st.pucks : st.pucks, shooter = null;
  if (V.anim) {
    const A = V.anim;
    if (now < A.t0) {
      // line up: the weight slides to its spot on the start line and is drawn back
      const f = (now - A.start) / (A.t0 - A.start), m = Math.min(1, f / 0.5), pull = f < 0.5 ? 0 : f < 0.85 ? (f - 0.5) / 0.35 : 1 - (f - 0.85) / 0.15;
      pucks = A.res.frames[0].filter(([id]) => id !== A.pid).map(([id, x, y]) => ({ id, o: st.shot.pre.find(p => p.id === id)?.o ?? A.by, x, y }));
      const x = A.fromX + (A.x - A.fromX) * m;
      shooter = { x: x - A.d[0] * pull * A.pw * 6, y: START - A.d[1] * pull * A.pw * 6, o: A.by, aim: Math.atan2(A.d[1], A.d[0]), pw: pull * A.pw };
    } else {
      if (!A.struck) { A.struck = true; if (!playSound('shuffle-knock', { vol: 0.35 * MIX })) sfx('tock', 2); A.slide = loopSound('shuffle-slide'); }
      const fi = Math.floor((now - A.t0) / 1000 * 60), fr = A.res.frames, tNow = fi / 60;
      let n = 0;
      while (A.ev < A.res.events.length && A.res.events[A.ev][1] <= tNow) {
        const e = A.res.events[A.ev++]; if (n++ > 4) continue;
        if (e[0] === 'hit') { if (!playSound(`shuffle-hit${1 + Math.floor(Math.random() * 3)}`, { vol: Math.min(1, e[4] / 70) * 0.9 * MIX, rate: 0.95 + Math.random() * 0.1 })) sfx('clack', 3); buzz(15); }
        else if (e[0] === 'fall') { A.drops.set(e[2], { t: now, where: e[3] }); if (!playSound(`shuffle-drop${1 + Math.floor(Math.random() * 2)}`, { vol: 0.8 * MIX })) sfx('pop'); }
      }
      const done = fi >= fr.length - 1, cur = fr[Math.min(fi, fr.length - 1)];
      const owner = id => id === A.pid ? A.by : (st.shot.pre.find(p => p.id === id)?.o ?? A.by);
      pucks = cur.map(([id, x, y]) => ({ id, o: owner(id), x, y }));
      // the slide sound follows how fast things are moving
      if (fi > 0 && !done) { let sp = 0; const prevF = new Map(fr[fi - 1].map(([id, x, y]) => [id, [x, y]])); for (const [id, x, y] of cur) { const p = prevF.get(id); if (p) sp += Math.hypot(x - p[0], y - p[1]) * 60; } if (!A.slide) A.slide = loopSound('shuffle-slide'); if (A.slide) A.slide.set(Math.min(0.5, sp / 120) * MIX, 0.85 + Math.min(0.3, sp / 300)); }
      if (done) {
        // weights short of the foul line fade off the lane
        const sinceEnd = now - (A.endAt ??= now);
        if (sinceEnd < 450) pucks = pucks.map(p => A.short.has(p.id) ? { ...p, fade: 1 - sinceEnd / 450 } : p);
        else { if (A.slide) A.slide.stop(); V.anim = null; pucks = st.pucks; }
      }
    }
  }
  hud(V);
  g.setTransform(d, 0, 0, d, 0, 0);
  const layer = tableLayer(V, Ly, d);
  if (layer) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); } else { g.fillStyle = '#07090f'; g.fillRect(0, 0, Ly.w, Ly.hh); }
  g.save(); laneSpace(g, Ly);
  if (!layer) { g.fillStyle = '#c8a26b'; g.fillRect(0, 0, W, L); }
  // which weights are counting this round
  const counting = !V.anim && st.phase === 'scored' && st.last ? new Set(st.last.counting) : null;
  const liveScore = !V.anim && st.phase === 'play' && st.pucks.length ? roundScore(st.pucks) : null;
  for (const p of pucks) {
    let alpha = p.fade ?? 1;
    const drop = V.anim && V.anim.drops.get(p.id); if (drop) alpha *= Math.max(0, 1 - (now - drop.t) / 250);
    const glow = counting?.has(p.id) ? '#fde047' : liveScore?.counting.includes(p.id) ? 'rgba(253,224,71,.55)' : null;
    drawWeight(V, g, p.x, p.y, p.o, alpha, glow);
    if (counting?.has(p.id)) { g.save(); g.translate(p.x + R + 1.6, p.y); if (!Ly.portrait) g.rotate(-Math.PI / 2); g.fillStyle = '#fde047'; g.font = '700 2.6px Rajdhani, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+' + worth(p), 0, 0); g.restore(); }
  }
  // the weight about to be thrown: mine while I line it up, theirs as they do (or a bot's)
  const mine = myTurn(V);
  if (!shooter && !V.anim && !st.done && !V.sent) {
    if (mine) shooter = { x: V.x - Math.sin(V.aim) * V.power * 6, y: START + Math.cos(V.aim) * V.power * 6, o: st.turn, aim: V.aim - Math.PI / 2, pw: V.power, mine: true };
    else { const r = V.remote && V.remote.s === st.turn ? V.remote : null; const a = r ? r.a : 0, p = r ? r.p : 0; shooter = { x: (r ? r.x : W / 2) - Math.sin(a) * p * 6, y: START + Math.cos(a) * p * 6, o: st.turn, aim: a - Math.PI / 2, pw: p }; }
  }
  if (shooter) {
    if (shooter.pw > 0.01 || shooter.mine) {
      // aim line up the lane, brighter the harder the pull
      const ux = Math.cos(shooter.aim), uy = Math.sin(shooter.aim), len = 14 + shooter.pw * 30;
      g.strokeStyle = `rgba(255,255,255,${0.35 + shooter.pw * 0.5})`; g.lineWidth = 0.25; g.setLineDash([1, 0.9]);
      g.beginPath(); g.moveTo(shooter.x + ux * (R + 0.6), shooter.y + uy * (R + 0.6)); g.lineTo(shooter.x + ux * len, shooter.y + uy * len); g.stroke(); g.setLineDash([]);
      if (shooter.pw > 0.01) {
        // slingshot band back to the start line
        const sx0 = shooter.x + Math.cos(shooter.aim) * shooter.pw * 6, sy0 = shooter.y + Math.sin(shooter.aim) * shooter.pw * 6;
        g.strokeStyle = 'rgba(253,224,71,.6)'; g.lineWidth = 0.18; g.beginPath(); g.moveTo(sx0 - 3, START); g.lineTo(shooter.x, shooter.y); g.lineTo(sx0 + 3, START); g.stroke();
      }
    }
    drawWeight(V, g, shooter.x, shooter.y, shooter.o);
  }
  g.restore();
  // power meter beside the lane while pulling
  if (shooter && shooter.pw > 0.01) {
    const bw = 12, bh = Math.min(220, Ly.hh * 0.4), bx = Ly.portrait ? 10 : Ly.w - 22, by = Ly.portrait ? Ly.hh - bh - 16 : 16;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    const gr = g.createLinearGradient(0, by + bh, 0, by); gr.addColorStop(0, '#22c55e'); gr.addColorStop(0.6, '#facc15'); gr.addColorStop(1, '#ef4444');
    g.fillStyle = gr; g.fillRect(bx, by + bh * (1 - shooter.pw), bw, bh * shooter.pw);
  }
  // stream my line-up to the others
  if (mine && V.ctx.mode !== 'local' && now - V.lastInk > 70) {
    const sig = [V.x.toFixed(2), V.aim.toFixed(3), V.power.toFixed(3)].join('|');
    if (sig !== V.lastSig) { V.lastSig = sig; V.lastInk = now; V.ctx.ink({ x: +V.x.toFixed(2), a: +V.aim.toFixed(4), p: +V.power.toFixed(3) }); }
  }
}

function fire(V) {
  if (!myTurn(V) || V.power < 0.03) { V.power = 0; return; }
  const a = V.aim;   // 0 = straight up the lane; positive leans right
  V.sent = true; V.ctx.send({ type: 'shoot', x: +V.x.toFixed(3), d: [Math.sin(a), -Math.cos(a)], pw: Math.round(V.power * 1000) / 1000 });
  setTimeout(() => { if (V.sent && !V.anim) { V.sent = false; V.power = 0; } }, 2500);
}

function bindInput(V) {
  const cv = V.cv;
  const tpos = e => { const r = cv.getBoundingClientRect(); return toTable(V.Ly, e.clientX - r.left, e.clientY - r.top); };
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (!V.Ly || !myTurn(V)) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const p = tpos(e);
    if (p[1] < FOUL + 10) return;   // only the near half of the lane is yours to touch
    drag = { id: e.pointerId, start: p, mode: null };
    if (Math.abs(p[0] - V.x) > R * 2.5 || Math.abs(p[1] - START) > R * 3) { V.x = Math.min(W - R, Math.max(R, p[0])); drag.mode = 'slide'; }
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || !V.Ly) return;
    const p = tpos(e), dx = p[0] - drag.start[0], dy = p[1] - drag.start[1];
    if (!drag.mode && Math.hypot(dx, dy) > 0.8) drag.mode = dy > Math.abs(dx) * 0.8 ? 'pull' : 'slide';
    if (drag.mode === 'slide') V.x = Math.min(W - R, Math.max(R, p[0]));
    else if (drag.mode === 'pull') {
      // pulled back behind the weight: the band points the other way up the lane
      const bx = p[0] - V.x, by = p[1] - START, back = Math.max(0, by);
      V.power = Math.min(1, Math.hypot(bx, back) / PULL_MAX);
      V.aim = Math.max(-MAXANG, Math.min(MAXANG, Math.atan2(-bx, Math.max(0.5, back))));
    }
  });
  const up = e => { if (!drag || e.pointerId !== drag.id) return; if (drag.mode === 'pull') fire(V); drag = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', () => { drag = null; V.power = 0; });
}

function render(el, st, ctx) {
  let V = ctx.store.shuffle;
  if (!V || (!V.cv.isConnected && V.gone > 100)) V = ctx.store.shuffle = makeView(ctx);
  V.ctx = ctx;
  update(V, st);
  ctx.onInk(d => { if (d && d.s !== undefined && !(d.s === ctx.seat && ctx.mode !== 'local')) V.remote = { ...d, at: performance.now() }; });
  el.append(V.wrap);
}

export default {
  meta: { id: 'shuffle', name: 'Shuffleboard', min: 2, max: 2, levels: true, wide: true, botDelay: 400,
    blurb: 'Slide your weights to the far end. Hang one off the edge for 4.',
    rules: 'Take turns sliding four weights each up the lane. When all eight are thrown, <b>only the player with the farthest weight scores</b>: each of their weights beyond the other player\'s best counts <b>1</b>, <b>2</b> or <b>3</b> by zone, and <b>4</b> for a hanger hanging over the far edge. Weights that stop short of the <b>foul line</b> come off, and anything knocked into the gutters or off the end is gone. Knock their weights off to steal the round!<br><br><b>Throwing:</b> drag your weight left or right along the start line (or tap where you want it), then pull it back toward you and let go. The angle of the pull aims it; the length of the pull sets how far it slides, the same every time on a clear lane.<br><br>Whoever didn\'t score throws last next round (the <b>hammer</b> ⚒, a big edge). First to the target wins. <b>Table</b> changes the look on your screen only.',
    options: [{ key: 'target', label: 'Play to', def: 15, choices: [['11', 11], ['15', 15], ['21', 21]] }] },
  setup, act, bot, botSync: botShot,
  turn: st => st.done ? [] : [st.turn],
  view: st => st,
  ink(st, seat, d) { if (st.done || seat !== st.turn || !d || typeof d !== 'object') return false; d.s = seat; d.x = Math.min(W - R, Math.max(R, +d.x || W / 2)); d.a = Math.max(-MAXANG, Math.min(MAXANG, +d.a || 0)); d.p = Math.max(0, Math.min(1, +d.p || 0)); return true; },
  render,
};
