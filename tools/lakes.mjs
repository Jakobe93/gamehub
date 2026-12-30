// Makes levels for Reel Lakes: draws many boards, has two bots play each of them, and keeps the ones where playing well
// matters most.   node tools/lakes.mjs <loon | sup | ice | woods | ness | day> <how many> [tries per level: 4] [share won by a casual bot,
// first and last: .75 .36] [add]   With "add" at the end they go onto the end of that list in js/games/loonlake-levels.js.
import fs from 'fs';
import * as C from '../js/games/loonlake-core.js';
const args = process.argv.slice(2), add = args.at(-1) === 'add' && args.pop(), [list = 'loon', ...rest] = args, [many = 20, tries = 4, easy = .75, hard = .36] = rest.map(Number);
const { W, H } = C, HALF = W / 2, rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], up = (a, b) => a - b, part = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const lake = C.LAKES.find(l => l.id === list) || C.LAKES[0], spot = lake.levels.length, key = C.keyOf(lake, spot), same = L => L.map.join('') + JSON.stringify(L.goal), done = new Set([...C.LAKES.flatMap(l => l.levels), ...C.DAYS].map(same));

// casual: half the time the best swap, half the time any swap that works. careful: always the best one
const careful = st => C.best(st), casual = st => { if (rnd(2)) return C.best(st); const [x, y] = pick(C.movesOf(st.b)); return { type: 'swap', x, y }; };
const play = (L, moves, who) => { lake.levels[spot] = L; const st = C.setup([{ name: 'Bot' }]); C.act(st, 0, { type: 'play', lv: key }); st.moves = moves; while (!st.end) C.act(st, 0, who(st)); return st; };

// the shape of the water: the left half of a board, mirrored. # is no water
const SHAPES = {
  open: '....|....|....|....|....|....|....|....', corners: '#...|....|....|....|....|....|....|#...', cut: '##..|#...|....|....|....|....|#...|##..', waist: '....|....|....|#...|#...|....|....|....', hourglass: '....|....|#...|##..|##..|#...|....|....',
  rock: '....|....|....|...#|...#|....|....|....', posts: '....|....|.#..|....|....|.#..|....|....', bay: '...#|...#|....|....|....|....|....|....', well: '....|....|....|....|....|....|...#|...#', teeth: '.#.#|....|....|....|....|....|....|.#.#', islands: '....|....|..#.|....|....|..#.|....|....',
  steps: '###.|##..|#...|....|....|....|....|....', cross: '##..|##..|....|....|....|....|##..|##..', bites: '....|#...|....|....|#...|....|....|#...', reef: '....|....|....|.#.#|....|....|....|....', funnel: '....|....|....|....|#...|#...|##..|##..',
};
// where the lily pads and the ice go: a rule for the left half
const LAID = { rows: a => y => y === a || y === a + 2, block: a => (y, x) => y >= a && y < a + 3 && x > 0, ring: () => (y, x) => (y === 2 || y === 7) || x === 0 && y > 2, checks: a => (y, x) => (x + y) % 2 === 0 && y >= a, slope: a => (y, x) => y - a === x || y - a === x + 1, floor: () => y => y > 5, posts: a => (y, x) => (x === 1) && y >= a, wedge: a => (y, x) => y - a >= 0 && x >= 3 - (y - a) && y - a < 4, sides: () => (y, x) => x < 2 && y > 2 && y < 7, wall: a => y => y === a, heart: () => (y, x) => x > 1 && y > 2 && y < 7 };
const THEMES = ['haul', 'ice', 'pads', 'mix', 'boots', 'ice', 'mix', 'pads'];

function draw(hard01, k, waves) {
  const theme = THEMES[k % THEMES.length], m = SHAPES[Math.random() < .3 ? 'open' : pick(Object.keys(SHAPES))].split('|').map(r => [...r]), goal = {}, empty = () => m.flat().filter(c => c === '.').length;
  if (list === 'woods' && Math.random() < .6) for (let n = 1 + rnd(2); n--;) m[2 + rnd(4)][rnd(HALF)] = '#';   // more islands
  if (waves && list !== 'woods' && list !== 'ness' && list !== 'ice' && m.filter(r => !r.includes('#')).length < 3) return null;   // a wave needs whole rows to run along
  const lay = (c, most) => { const at = 2 + rnd(3), rule = LAID[pick(Object.keys(LAID))](at), cells = []; for (let y = 2; y < H; y++) for (let x = 0; x < HALF; x++) if (m[y][x] === '.' && rule(y, x)) cells.push([y, x]); while (cells.length > most) cells.splice(rnd(cells.length), 1); for (const [y, x] of cells) m[y][x] = typeof c === 'function' ? c() : c; };
  if (theme === 'boots' || theme === 'mix' && rnd(3) === 0) for (let n = 1 + rnd(1 + hard01 * 2.5); n--;) { const free = [0, 1, 2, 3].filter(x => m[0][x] === '.'); if (free.length) m[0][pick(free)] = 'b'; }
  if (list === 'ice') lay('f', 2 + rnd(3 + hard01 * 5));   // some lures are frozen from the start
  if (theme === 'ice' || theme === 'mix') lay(() => Math.random() < hard01 * .6 ? '2' : '1', theme === 'ice' ? 8 + hard01 * 8 : 6);
  if (theme === 'pads' || theme === 'mix') lay('o', theme === 'pads' ? 5 + hard01 * 5 : 4);
  if (empty() < 17 - (list === 'ice' ? 4 : 0)) return null;
  const map = m.map(r => r.join('') + r.slice().reverse().join('')), all = map.join(''), n = c => all.split(c).length - 1, kinds = pick(hard01 < .3 ? [4, 5, 5] : theme === 'haul' ? [5, 6] : [5, 6, 6]);
  if (n('b')) goal.boot = n('b'); if (n('1') + n('2')) goal.ice = n('1') + 2 * n('2'); if (n('o')) goal.lily = n('o');
  const lures = [...Array(kinds).keys()].sort(() => Math.random() - .5), more = theme === 'haul' ? 1 + rnd(3) : Object.keys(goal).length > 2 ? rnd(2) : 1 + rnd(2);
  for (const g of lures.slice(0, more)) goal[g] = 2 * rnd(5 + hard01 * 4) + (theme === 'haul' ? 26 : 16);
  return Object.keys(goal).length && !done.has(same({ map, goal })) ? { kinds, goal, map, stars: [0, 0], wave: waves } : null;
}
// how many moves it takes for a casual player to win this often, then what each bot scores with that many
function tune(L, win) {
  const used = []; for (let i = 0; i < 50; i++) { const st = play(L, 70, casual); used.push(st.end.won ? 70 - st.end.spare : 71); }
  const moves = part(used.sort(up), win); if (moves < 10 || moves > 34) return null;
  const N = 70, a = []; let b = 0; for (let i = 0; i < N; i++) { const p = play(L, moves, casual); if (p.end.won) a.push(p.score); b += play(L, moves, careful).end.won; }
  if (Math.abs(a.length / N - win) > .13 || b / N < .7) return null;
  const r = x => Math.round(x / 250) * 250, two = r(part(a.sort(up), .45)); return { ...L, moves, stars: [two, Math.max(two + 500, r(part(a, .8)))], casual: a.length / N, careful: b / N };
}
const lines = [];
for (let k = 0; k < many; k++) {
  // each twenty levels climb, with an easier one every fifth to catch your breath, and start a little below where they ended
  const t = k % 20 / 19, breath = k % 5 === 4 && k % 20 < 19, page = many > 20 ? Math.floor(k / 20) / Math.ceil(many / 20) : 0, hard01 = list === 'day' ? .45 : Math.min(1, (.25 + t * .6 + page * .25) * (breath ? .6 : 1)), win = list === 'day' ? pick([.72, .66, .6]) : easy + (hard - easy) * (breath ? t * .5 : t); let top = null;
  for (let i = 0, found = 0; found < tries && i < tries * 60; i++) {
    const waves = ['sup', 'ice', 'woods', 'ness'].includes(list) ? pick(hard01 > .6 ? [2, 3] : [3, 3, 4]) : list === 'day' && k % 3 === 2 ? 3 : 0, L = draw(hard01, k, waves), r = L && tune(L, win); if (!r) continue;
    found++; if (!top || r.careful - r.casual > top.careful - top.casual) top = r;
  }
  if (!top) { console.error('no board worked for', k + 1); k--; continue; }
  done.add(same(top)); lines.push([top.moves, top.kinds, Object.entries(top.goal).map(g => g.join(':')).join(), top.wave, top.stars.join(), top.map.join('')].join('|'));
  if (!add) console.log(lines.at(-1)); console.error(`${k + 1}: ${THEMES[k % THEMES.length]}, ${top.moves} moves, casual ${Math.round(top.casual * 100)}%, careful ${Math.round(top.careful * 100)}%`);
}
if (add) { const F = new URL('../js/games/loonlake-levels.js', import.meta.url), s = fs.readFileSync(F, 'utf8'), at = s.indexOf('\n`', s.indexOf(`  ${list}: \``)); fs.writeFileSync(F, s.slice(0, at) + '\n' + lines.join('\n') + s.slice(at)); }
