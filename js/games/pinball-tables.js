// The five Pinball tables. Every table shares a chassis (outer walls, plunger lane, slingshots, inlanes, outlanes and
// flippers) built by chassis(); each adds its own upper playfield. Tables are drawn with the plunger on the right and
// mirrored when it should be on the left. Difficulty: gravity (ball speed), flipper length, ball-save time, outlane width.
import { PW, PH } from './pinball-sim.js';

let uid = 0;
const id = p => p + (uid++);
function arc(cx, cy, r, a0, a1, n) { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts; }
const poly = (T, pts, o = {}) => { for (let i = 0; i < pts.length - 1; i++) T.walls.push({ a: pts[i], b: pts[i + 1], id: id('w'), kind: 'wall', ...o }); };

function chassis(o) {
  const T = { walls: [], circles: [], sensors: [], flippers: [], drops: [], lanes: [], ramps: [], deco: [], lights: [] };
  const S = o.outlane, L = o.flipLen;
  T.S = S;
  // outer shell and the plunger lane on the right
  poly(T, [[8, PH + 40], [8, 330]], { e: 0.4 });
  poly(T, arc(302, 330, 294, Math.PI, Math.PI * 2, 36), { e: 0.35 });
  poly(T, [[596, 330], [596, PH + 40]], { e: 0.3 });
  poly(T, [[556, PH + 40], [556, 372]], { e: 0.3 });
  T.walls.push({ a: [556, 372], b: [596, 338], one: [-0.65, -0.76], id: id('gate'), kind: 'gate', e: 0.3 });   // one-way gate at the top of the lane
  // rubbers that keep a ball rolling down a side wall from going straight into an outlane, and one that drops the
  // launched ball off the top arc into the playfield instead of letting it run all the way round
  T.walls.push({ a: [8, 560], b: [62, 640], kick: 260, e: 0.5, kind: 'sling', id: id('rub') }, { a: [556, 560], b: [506, 640], kick: 260, e: 0.5, kind: 'sling', id: id('rub') });
  T.circles.push({ x: 46, y: 262, r: 11, e: 0.6, kind: 'post', id: id('p') });
  // lower playfield, left side; the right side is the mirror image around x = 280
  for (const side of [1, -1]) {
    const X = x => side === 1 ? x : 560 - x, outer = side === 1 ? 8 : 556;
    poly(T, [[X(S), 785], [X(S), 900], [X(150), 972], [X(168), 982]], { e: 0.3 });   // ends on top of the flipper's pivot so the ball rolls onto it
    T.circles.push({ x: X(S), y: 780, r: 7, e: 0.7, kind: 'post', id: id('p') });
    const A = [X(S + 46), 795], B = [X(S + 46), 880], C = [X(Math.min(S + 106, 160)), 915];   // the inlane runs between B-C and the guide: wide enough for the ball
    poly(T, [A, B, C], { e: 0.3 });
    T.walls.push({ a: A, b: C, kick: o.slingKick || 520, e: 0.2, kind: 'sling', id: id('sling') });
    T.circles.push({ x: A[0], y: A[1], r: 6, e: 0.6, kind: 'post', id: id('p') }, { x: C[0], y: C[1], r: 6, e: 0.6, kind: 'post', id: id('p') });
    T.sensors.push({ kind: 'inlane', id: id('in'), x0: Math.min(X(S), X(S + 46)), x1: Math.max(X(S), X(S + 46)), y0: 895, y1: 940 });
    T.sensors.push({ kind: 'outlane', id: id('out'), x0: Math.min(outer, X(S)), x1: Math.max(outer, X(S)), y0: 930, y1: 1000, kickback: side === 1 && o.kickback, kx: (8 + S) / 2 });
    const ang = 0.55;
    T.flippers.push(side === 1 ? { x: 172, y: 1000, len: L, r0: 12, r1: 7, rest: ang, up: -0.48, side: 'L' } : { x: 388, y: 1000, len: L, r0: 12, r1: 7, rest: Math.PI - ang, up: Math.PI + 0.48, side: 'R' });
  }
  T.launch = { x: 576, y: 1060 }; T.laneTop = 380;
  return T;
}
const bumper = (T, x, y, r = 30, kick = 900) => T.circles.push({ x, y, r, e: 0.3, kick, kind: 'bumper', id: id('b') });
const post = (T, x, y, r = 7) => T.circles.push({ x, y, r, e: 0.7, kind: 'post', id: id('p') });
function topLanes(T, xs, y0 = 105, y1 = 158, labels) {
  const ids = [];
  const gap = xs[1] - xs[0];
  for (const x of [xs[0] - gap / 2, ...xs.map(x => x + gap / 2)]) { poly(T, [[x, y0], [x, y1]], { e: 0.4 }); post(T, x, y1, 6); }
  xs.forEach(x => { const s = id('lane'); ids.push(s); T.sensors.push({ kind: 'lane', id: s, x0: x - 12, x1: x + 12, y0: y0 + 10, y1: y1 - 4 }); });
  T.lanes.push({ ids, xs, y: (y0 + y1) / 2, labels, rotate: true });
}
function dropBank(T, name, x0, y0, x1, y1, n, award, say) {
  const bank = T.drops.length, targets = [];
  for (let i = 0; i < n; i++) {
    const u0 = (i + 0.12) / n, u1 = (i + 0.88) / n;
    const w = { a: [x0 + (x1 - x0) * u0, y0 + (y1 - y0) * u0], b: [x0 + (x1 - x0) * u1, y0 + (y1 - y0) * u1], kind: 'drop', drop: bank, t: i, e: 0.3, id: id('d') };
    T.walls.push(w); targets.push(w);
  }
  T.drops.push({ name, targets, award, say });
}
const target = (T, x0, y0, x1, y1, goal) => T.walls.push({ a: [x0, y0], b: [x1, y1], kind: 'target', goal, e: 0.4, id: id('t') });
const spinner = (T, x, y, w = 50) => T.sensors.push({ kind: 'spinner', id: id('spin'), x0: x - w / 2, x1: x + w / 2, y0: y - 8, y1: y + 8, sx: x, sy: y, w });
const scoop = (T, x, y, ex, ey, label) => T.sensors.push({ kind: 'scoop', id: id('scoop'), x, y, r: 20, ex, ey, label });
function ramp(T, name, entry, path, col) {
  const ri = T.ramps.length;
  // 'L' / 'R': finish in the middle of that inlane so the ball comes back to the flipper
  path = path.map(p => p === 'L' ? [T.S + 23, 860] : p === 'R' ? [560 - (T.S + 23), 860] : p);
  T.ramps.push({ name, path: [entry, ...path], col });
  T.sensors.push({ kind: 'ramp', id: id('ramp'), x: entry[0], y: entry[1], r: 26, ramp: ri });
}
// a table drawn with the plunger on the right, turned into a left-plunger table
function mirror(T) {
  const M = ([x, y]) => [PW - x, y];
  for (const w of T.walls) { w.a = M(w.a); w.b = M(w.b); if (w.one) w.one = [-w.one[0], w.one[1]]; }
  for (const c of T.circles) c.x = PW - c.x;
  for (const s of T.sensors) {
    if (s.r) s.x = PW - s.x; else { const a = PW - s.x1, b = PW - s.x0; s.x0 = a; s.x1 = b; }
    if (s.sx != null) s.sx = PW - s.sx; if (s.kx != null) s.kx = PW - s.kx; if (s.ex != null) s.ex = -s.ex;
  }
  for (const f of T.flippers) { f.x = PW - f.x; f.rest = Math.PI - f.rest; f.up = Math.PI - f.up; f.side = f.side === 'L' ? 'R' : 'L'; }
  T.flippers.sort((a, b) => a.x - b.x);
  for (const r of T.ramps) r.path = r.path.map(M);
  for (const l of T.lanes) { l.xs = l.xs.map(x => PW - x).reverse(); l.ids.reverse(); }   // keep the letters reading left to right
  T.launch.x = PW - T.launch.x;
  return T;
}

export const TABLES = [
  { id: 'neon', name: 'Neon Nights', level: 'Easy', theme: { glow: '#f0abfc', rail: '#22d3ee', cap: '#ec4899', accent: '#67e8f9', dmd: '#ff8a3d' }, build() {
    const T = chassis({ outlane: 56, flipLen: 98, kickback: true, slingKick: 480 });
    topLanes(T, [200, 260, 320, 380], 105, 158, ['N', 'E', 'O', 'N']);
    bumper(T, 230, 262); bumper(T, 334, 262); bumper(T, 282, 350);
    dropBank(T, 'CITY', 505, 430, 505, 540, 3, 'kickback');
    target(T, 214, 572, 236, 548, 'targets'); target(T, 270, 548, 294, 548, 'targets'); target(T, 328, 548, 350, 572, 'targets');
    scoop(T, 465, 318, -520, 360, 'LOCK');
    ramp(T, 'SUNSET RAMP', [118, 470], [[104, 330], [140, 190], [230, 150], [420, 160], [478, 250], [494, 520], [498, 700], 'R'], '#ec4899');
    spinner(T, 92, 620, 46);
    return Object.assign(T, { gravity: 1250, save: 15, flipPower: 1.06, goals: { targets: { every: 3, award: 'lock' }, ramp: { every: 4, award: 'extra' } }, locksForMulti: 2, multiName: 'NEON RUSH' });
  } },
  { id: 'deep', name: 'Deep Sea', level: 'Normal', theme: { glow: '#5eead4', rail: '#2dd4bf', cap: '#0ea5e9', accent: '#fde68a', dmd: '#ffb347' }, build() {
    const T = chassis({ outlane: 62, flipLen: 94, slingKick: 520 });
    topLanes(T, [220, 290, 360], 105, 158, ['S', 'E', 'A']);
    bumper(T, 190, 300); bumper(T, 285, 248); bumper(T, 250, 380, 28);
    dropBank(T, 'TREASURE', 370, 345, 520, 345, 5, 'lock', 'TREASURE FOUND · LOCK LIT');
    scoop(T, 88, 250, 460, 380, 'KRAKEN');
    ramp(T, 'REEF RAMP', [128, 520], [[110, 380], [150, 200], [260, 150], [430, 170], [490, 300], [498, 600], 'R'], '#14b8a6');
    ramp(T, 'WHIRLPOOL', [440, 530], [[470, 410], [440, 250], [330, 200], [150, 260], [70, 420], [80, 700], 'L'], '#38bdf8');
    spinner(T, 285, 560, 52);
    return Object.assign(T, { gravity: 1400, save: 10, goals: { ramp: { every: 3, award: 'x2' }, orbit: { every: 3, award: 'extra' } }, locksForMulti: 2, multiName: 'KRAKEN MULTIBALL' });
  } },
  { id: 'dragon', name: "Dragon's Keep", level: 'Normal+', left: true, theme: { glow: '#fcd34d', rail: '#f59e0b', cap: '#dc2626', accent: '#fde68a', dmd: '#ff9f43' }, build() {
    const T = chassis({ outlane: 66, flipLen: 92, slingKick: 540 });
    topLanes(T, [200, 260, 320, 380], 105, 158, ['K', 'E', 'E', 'P']);
    bumper(T, 200, 260, 28); bumper(T, 290, 236, 28); bumper(T, 380, 260, 28); bumper(T, 290, 330, 26);
    // the dragon: a ring of targets in the middle that takes six hits to slay
    target(T, 240, 470, 262, 450, 'dragon'); target(T, 270, 444, 310, 444, 'dragon'); target(T, 318, 450, 340, 470, 'dragon');
    dropBank(T, 'SHIELD', 50, 420, 50, 520, 3, 'x2', 'SHIELDS UP · DOUBLE SCORING');
    dropBank(T, 'SWORD', 482, 430, 482, 530, 3, 'lock', 'SWORD FORGED · LOCK LIT');
    scoop(T, 470, 360, -480, 330, 'LAIR');
    ramp(T, 'CASTLE RAMP', [140, 600], [[110, 460], [140, 330], [100, 200], [180, 130], [300, 120], [420, 150], [500, 300], [495, 680], 'R'], '#f59e0b');
    return mirror(Object.assign(T, { gravity: 1500, save: 8, goals: { dragon: { every: 6, award: 60000, say: 'DRAGON SLAIN!' }, ramp: { every: 5, award: 'extra' } }, locksForMulti: 2, multiName: 'DRAGONFIRE' }));
  } },
  { id: 'haunted', name: 'Haunted Manor', level: 'Hard', theme: { glow: '#bef264', rail: '#a3e635', cap: '#7c3aed', accent: '#d9f99d', dmd: '#a3ff7a' }, build() {
    const T = chassis({ outlane: 72, flipLen: 89, slingKick: 560 });
    topLanes(T, [230, 300, 370], 105, 158, ['B', 'O', 'O']);
    bumper(T, 150, 260, 28); bumper(T, 230, 220, 28); bumper(T, 200, 330, 28);
    dropBank(T, 'GHOSTS', 300, 420, 450, 420, 4, 'lock', 'GHOSTS CAUGHT · LOCK LIT');
    scoop(T, 470, 260, -460, 380, 'ATTIC');
    scoop(T, 90, 470, 420, 260, 'CRYPT');
    spinner(T, 380, 300, 46);
    ramp(T, 'STAIRCASE', [420, 560], [[470, 420], [480, 250], [400, 150], [250, 140], [120, 200], [66, 400], [90, 700], 'L'], '#a3e635');
    target(T, 160, 600, 190, 590, 'targets'); target(T, 370, 590, 400, 600, 'targets');
    return Object.assign(T, { gravity: 1600, save: 6, goals: { targets: { every: 4, award: 'save' }, ramp: { every: 3, award: 'x2' } }, locksForMulti: 3, multiName: 'SEANCE MULTIBALL' });
  } },
  { id: 'inferno', name: 'Inferno', level: 'Expert', left: true, theme: { glow: '#fb923c', rail: '#f97316', cap: '#b91c1c', accent: '#fde047', dmd: '#ff6b2b' }, build() {
    const T = chassis({ outlane: 78, flipLen: 85, slingKick: 640 });
    topLanes(T, [230, 290, 350], 105, 158, ['L', 'A', 'V']);
    bumper(T, 180, 240, 26, 1100); bumper(T, 270, 210, 26, 1100); bumper(T, 360, 240, 26, 1100); bumper(T, 225, 320, 26, 1100); bumper(T, 315, 320, 26, 1100);
    dropBank(T, 'MAGMA', 60, 470, 60, 590, 4, 'lock', 'MAGMA RISING · LOCK LIT');
    target(T, 470, 470, 500, 500, 'targets'); target(T, 480, 540, 505, 570, 'targets');
    scoop(T, 470, 380, -500, 300, 'CRATER');
    ramp(T, 'LAVA FLOW', [180, 600], [[130, 470], [110, 300], [190, 140], [330, 120], [450, 200], [500, 420], [492, 680], 'R'], '#f97316');
    return mirror(Object.assign(T, { gravity: 1750, save: 4, launchPower: 1.05, goals: { targets: { every: 4, award: 'kickback' }, ramp: { every: 4, award: 'extra' } }, locksForMulti: 3, multiName: 'ERUPTION' }));
  } },
];
export function buildTable(i) {
  const t = TABLES[i], T = t.build();
  return Object.assign(T, { name: t.name, id: t.id, theme: t.theme, level: t.level, left: !!t.left });
}
