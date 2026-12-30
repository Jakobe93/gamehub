// Makes levels for a Loon Lake map: draws many boards, has two bots play each of them, and keeps the ones where playing
// well matters most.   node tools/lakes.mjs <how many> <waves: 0 or 1> [tries per level] [first easy, last hard: .92 .36]
import * as C from '../js/games/loonlake-core.js';
const [many = 20, waves = 0, tries = 8, easy = .92, hard = .36] = process.argv.slice(2).map(Number);
const { W, H } = C, rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], at = C.LEVELS.length;
// casual: half the time the best swap, half the time any swap that works. careful: always the best one
const careful = st => C.best(st), casual = st => { if (rnd(2)) return C.best(st); const [x, y] = pick(C.movesOf(st.b)); return { type: 'swap', x, y }; };
const play = (L, moves, who) => { C.LEVELS[at] = L; const st = C.setup([{ name: 'Bot' }]); C.act(st, 0, { type: 'play', lv: at }); st.moves = moves; while (!st.end) C.act(st, 0, who(st)); return st; };
const at_ = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))], up = (a, b) => a - b;

// a board that is the same left and right, like a real one laid out by hand
function draw(hard01, k) {
  const m = Array.from({ length: H }, () => Array(W).fill('.')), put = (y, x, c) => { m[y][x] = c; m[y][W - 1 - x] = c; }, free = (y, x) => m[y][x] === '.', goal = {};
  if (Math.random() < .25 + hard01 * .3) { const s = rnd(4); if (s === 0) for (const y of [0, H - 1]) put(y, 0, '#'); if (s === 1) for (const y of [0, H - 1]) { put(y, 0, '#'); put(y, 1, '#'); } if (s === 2) { put(3, 3, '#'); put(4, 3, '#'); } if (s === 3) { put(3, 0, '#'); put(4, 0, '#'); } }
  const want = { lily: k % 3 === 0 || Math.random() < hard01 * .5, ice: k % 3 === 1 || Math.random() < hard01 * .5, boot: k % 4 === 3 || Math.random() < hard01 * .2 };
  if (want.boot) for (let n = 1 + (hard01 > .5 && rnd(2)); n--;) { const x = pick([0, 1, 2, 3].filter(x => free(0, x))); if (x != null) put(0, x, 'b'); }
  const patch = (c, n) => { let y = 2 + rnd(H - 3), x = rnd(W / 2); for (let i = 0; i < 60 && n > 0; i++) { if (free(y, x) && y > 1) { put(y, x, typeof c === 'function' ? c() : c); n--; } if (rnd(2)) x = Math.max(0, Math.min(W / 2 - 1, x + pick([-1, 1]))); else y = Math.max(2, Math.min(H - 1, y + pick([-1, 1]))); } };
  if (want.ice) patch(() => Math.random() < hard01 * .45 ? '2' : '1', 4 + rnd(4 + hard01 * 7));
  if (want.lily) patch('o', 3 + rnd(2 + hard01 * 4));
  const map = m.map(r => r.join('')), n = c => map.join('').split(c).length - 1, kinds = hard01 < .2 ? 5 : pick([5, 6, 6]);
  if (n('b')) goal.boot = n('b'); if (n('1') + n('2')) goal.ice = n('1') + 2 * n('2'); if (n('o')) goal.lily = n('o');
  const lures = [...Array(kinds).keys()].sort(() => Math.random() - .5), more = Math.max(1, Math.min(2, 3 - Object.keys(goal).length));
  for (const g of lures.slice(0, more)) goal[g] = 18 + 2 * rnd(5 + hard01 * 5);
  return { kinds, goal, map, stars: [0, 0] };
}
function tune(L, win) {
  const used = []; for (let i = 0; i < 60; i++) { const st = play(L, 90, casual); used.push(st.end.won ? 90 - st.end.spare : 91); }
  const moves = at_(used.sort(up), win); if (moves < 11 || moves > 36) return null;
  const N = 90, a = [], b = []; for (let i = 0; i < N; i++) { const p = play(L, moves, casual), q = play(L, moves, careful); if (p.end.won) a.push(p.score); if (q.end.won) b.push(q.score); }
  if (Math.abs(a.length / N - win) > .12 || b.length / N < .7) return null;
  const r = x => Math.round(x / 250) * 250, two = r(at_(a.sort(up), .45)); return { moves, stars: [two, Math.max(two + 500, r(at_(a, .8)))], casual: a.length / N, careful: b.length / N };
}
const q = o => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
for (let k = 0; k < many; k++) {
  // harder as you go, with an easier one every fifth level to catch your breath, but never the last
  const t = many > 1 ? k / (many - 1) : 0, hard01 = k % 5 === 4 && k < many - 1 ? t * .6 : t, win = easy + (hard - easy) * hard01; let top = null;
  for (let i = 0, found = 0; found < tries && i < tries * 8; i++) { const L = draw(hard01, k); if (waves) L.wave = k < 3 ? 4 : hard01 > .6 && k % 2 ? 2 : 3; const r = tune(L, win); if (!r) continue; found++; if (!top || r.careful - r.casual > top.careful - top.casual) top = { ...L, ...r }; }
  if (!top) { console.error('no board worked for level', k + 1); continue; }
  console.log(`  { moves: ${top.moves}, kinds: ${top.kinds}, goal: ${q(top.goal)}, map: ${JSON.stringify(top.map).replaceAll('"', "'").replaceAll(',', ', ')}${top.wave ? `, wave: ${top.wave}` : ''}, stars: [${top.stars.join(', ')}] },`);
  console.error(`${k + 1}: ${top.moves} moves, casual ${Math.round(top.casual * 100)}%, careful ${Math.round(top.careful * 100)}%`);
}
