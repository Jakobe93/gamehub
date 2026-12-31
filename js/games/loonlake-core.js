// Reel Lakes (the files keep the name it started with): the rules, with no drawing. Every action records what happened in st.ev, step by step, and the screen plays
// it back. A cell of st.b holds a lure (0 to 5), a rainbow trout, a lily pad, a boot, a frozen lure or HOLE; st.ice counts the ice under it.
import { rnd, fail } from '../engine.js';
import { MORE } from './loonlake-levels.js';

export const W = 8, H = 8, N = W * H, TROUT = 6, LILY = 7, BOOT = 8, FROZEN = 10, HOLE = -1;   // a frozen lure is FROZEN + which lure it is
export const LURES = ['bobber', 'minnow', 'frog', 'spoon', 'squid', 'craw'];
const PTS = 20, SPARE = 150;   // points for a piece, and for every move left over

// map: . lure, o lily pad, b boot, 1 and 2 ice (a lure on top), f a frozen lure, # no water here. goal: lures to collect, by number, and lily, ice, boot.
// kinds: how many of the six lures turn up. stars: the scores for two and three. wave: the lake's own trouble comes every that many moves
const open = Array(H).fill('........');
const FIRST = [
  { moves: 9, kinds: 4, goal: { 0: 24 }, map: open, stars: [4750, 6500] },
  { moves: 13, kinds: 5, goal: { 2: 21, 3: 21 }, map: open, stars: [4500, 5750] },
  { moves: 14, kinds: 5, goal: { lily: 8 }, map: ['........', '........', '........', '........', '........', '........', 'oo....oo', 'oo....oo'], stars: [4750, 6500] },
  { moves: 15, kinds: 5, goal: { 1: 28, 4: 28 }, map: ['#......#', '........', '........', '........', '........', '........', '........', '#......#'], stars: [5500, 6750] },
  { moves: 19, kinds: 5, goal: { boot: 2, 0: 20 }, map: ['..b..b..', '........', '........', '........', '........', '........', '........', '........'], stars: [7500, 9250] },
  { moves: 13, kinds: 5, goal: { ice: 16, 3: 20 }, map: ['........', '........', '..1111..', '..1111..', '..1111..', '..1111..', '........', '........'], stars: [5250, 6750] },
  { moves: 21, kinds: 6, goal: { 5: 28, lily: 10 }, map: ['........', '........', '........', '........', '.o.oo.o.', '........', 'oo.oo.oo', '........'], stars: [5250, 6500] },
  { moves: 13, kinds: 5, goal: { 2: 26, 3: 22, lily: 10 }, map: ['........', '........', '........', '........', '........', '........', 'oo....oo', 'ooo..ooo'], stars: [5750, 7250] },
  { moves: 25, kinds: 6, goal: { boot: 2, ice: 8, 4: 22 }, map: ['.b....b.', '........', '........', '........', '........', '........', '1111....', '....1111'], stars: [7000, 8000] },
  { moves: 14, kinds: 6, goal: { ice: 20 }, map: ['##....##', '#......#', '..1111..', '..1221..', '..1221..', '..1111..', '#......#', '##....##'], stars: [3500, 4500] },
  { moves: 30, kinds: 6, goal: { 0: 34, 1: 34 }, map: ['...##...', '........', '........', '#......#', '#......#', '........', '........', '...##...'], stars: [6500, 7500] },
  { moves: 17, kinds: 6, goal: { lily: 16, 2: 24 }, map: ['........', '........', 'o.o..o.o', '.o.oo.o.', '........', 'o.o..o.o', '.o.oo.o.', '........'], stars: [4500, 5500] },
  { moves: 26, kinds: 6, goal: { boot: 3, lily: 8, 3: 24 }, map: ['.b.b.b..', '........', '........', '........', '........', 'oooooooo', '........', '........'], stars: [7000, 8500] },
  { moves: 19, kinds: 6, goal: { ice: 28, 5: 24 }, map: ['........', '.111111.', '.1....1.', '.1.22.1.', '.1.22.1.', '.1....1.', '.111111.', '........'], stars: [6250, 7500] },
  { moves: 26, kinds: 6, goal: { 4: 36, 5: 36 }, map: ['.##..##.', '........', '........', '........', '........', '........', '........', '.##..##.'], stars: [6500, 7500] },
  { moves: 21, kinds: 6, goal: { ice: 16, lily: 12, 1: 26 }, map: ['........', '........', '........', '11111111', 'oooo....', '....oooo', '11111111', '.oo..oo.'], stars: [6000, 7250] },
  { moves: 35, kinds: 6, goal: { boot: 4, lily: 6, 0: 26 }, map: ['b.b..b.b', '........', '........', '...##...', '...##...', '........', 'o.oooo.o', '........'], stars: [7750, 9000] },
  { moves: 19, kinds: 6, goal: { ice: 16, 2: 32 }, map: ['#......#', '........', '..2112..', '..1..1..', '..1..1..', '..2112..', '........', '#......#'], stars: [5750, 7250] },
  { moves: 28, kinds: 6, goal: { lily: 14, boot: 2, 4: 26 }, map: ['..b..b..', '........', 'oo.##.oo', '........', '........', 'oo.##.oo', '.oooooo.', '........'], stars: [6000, 7250] },
  { moves: 24, kinds: 6, goal: { boot: 4, ice: 24, lily: 10 }, map: ['b..bb..b', '........', '........', '22222222', '........', 'oo.oo.oo', '11111111', '.o.oo.o.'], stars: [8500, 10250] },
  // Lake Superior, made and tested by tools/lakes.mjs
  { moves: 12, kinds: 5, goal: { 0: 22, 3: 22, lily: 8 }, map: ['........', '........', '........', '........', '........', '........', 'oo....oo', 'oo....oo'], wave: 4, stars: [5500, 7000] },
  { moves: 14, kinds: 5, goal: { 0: 20, 2: 24, ice: 14 }, map: ['........', '........', '111..111', '111..111', '1......1', '........', '........', '........'], wave: 4, stars: [6000, 7500] },
  { moves: 12, kinds: 5, goal: { 0: 26, 1: 20 }, map: ['##....##', '........', '........', '........', '........', '........', '........', '##....##'], wave: 4, stars: [4750, 5750] },
  { moves: 16, kinds: 5, goal: { 1: 20, boot: 2, ice: 12, lily: 8 }, map: ['..b..b..', '........', '........', 'ooo..ooo', '.o....o.', '111..111', '1.1111.1', '........'], wave: 3, stars: [7750, 9500] },
  { moves: 11, kinds: 5, goal: { 1: 26, 3: 20, ice: 10 }, map: ['........', '........', '........', '........', '........', '1......1', '111..111', '.1....1.'], wave: 3, stars: [5750, 7000] },
  { moves: 17, kinds: 6, goal: { 4: 18, 5: 26, ice: 12 }, map: ['........', '........', '........', '...11...', '11111111', '.1....1.', '........', '........'], wave: 3, stars: [5250, 7000] },
  { moves: 22, kinds: 6, goal: { 2: 26, 4: 24, lily: 6 }, map: ['........', '........', '........', '...##...', '...##...', '........', '.oo..oo.', '.o....o.'], wave: 3, stars: [5000, 6250] },
  { moves: 24, kinds: 6, goal: { 0: 20, boot: 2, ice: 16 }, map: ['.b....b.', '........', '........', '........', '........', '.11..11.', '111..111', '111..111'], wave: 3, stars: [6750, 8500] },
  { moves: 16, kinds: 6, goal: { 0: 26, 3: 30 }, map: ['........', '........', '........', '........', '........', '........', '........', '........'], wave: 3, stars: [5250, 6500] },
  { moves: 16, kinds: 6, goal: { 2: 18, 3: 26, lily: 6 }, map: ['........', '........', '..oooo..', '...oo...', '........', '........', '........', '........'], wave: 3, stars: [4750, 6500] },
  { moves: 16, kinds: 6, goal: { 1: 18, 3: 20, ice: 24 }, map: ['........', '........', '........', '.1....1.', '.211112.', '...11...', '..1111..', '.112211.'], wave: 3, stars: [6000, 7250] },
  { moves: 25, kinds: 6, goal: { 2: 26, 3: 22, boot: 4 }, map: ['##bbbb##', '........', '........', '........', '........', '........', '........', '##....##'], wave: 3, stars: [7000, 8000] },
  { moves: 19, kinds: 6, goal: { 2: 24, ice: 20, lily: 12 }, map: ['#......#', '........', '........', '12211221', 'o.1oo1.o', 'o.1221.o', 'oo....oo', '#o....o#'], wave: 3, stars: [6000, 7000] },
  { moves: 18, kinds: 6, goal: { 0: 30, 5: 30, ice: 24 }, map: ['#......#', '........', '12211221', '111..111', '21....12', '........', '........', '#......#'], wave: 2, stars: [7000, 8000] },
  { moves: 19, kinds: 6, goal: { 2: 20, 3: 22, ice: 20 }, map: ['........', '........', '........', '111..111', '111..111', '1......1', '21....12', '........'], wave: 3, stars: [6000, 7500] },
  { moves: 26, kinds: 6, goal: { 3: 20, boot: 4, ice: 32, lily: 14 }, map: ['.b.bb.b.', '........', '11222211', '21111112', '12111121', 'ooo..ooo', 'oooooooo', '........'], wave: 2, stars: [9000, 10500] },
  { moves: 19, kinds: 6, goal: { 0: 20, 1: 26, ice: 32 }, map: ['#......#', '........', '11....11', '12....21', '12....21', '12....21', '22....22', '#1....1#'], wave: 3, stars: [7000, 8750] },
  { moves: 20, kinds: 6, goal: { 2: 28, boot: 2, ice: 22 }, map: ['#b....b#', '........', '........', '........', '.11..11.', '.111111.', '.111111.', '#111111#'], wave: 3, stars: [7250, 7750] },
  { moves: 22, kinds: 6, goal: { 1: 30, boot: 4, lily: 10 }, map: ['.b.bb.b.', '........', '........', '..o..o..', '..o..o..', '..o..o..', '..oooo..', '........'], wave: 3, stars: [7000, 8750] },
  { moves: 19, kinds: 6, goal: { 0: 22, 1: 36, lily: 14 }, map: ['........', '........', 'oo....oo', '#o....o#', '#......#', 'ooo..ooo', '..o..o..', '........'], wave: 2, stars: [6250, 7000] },
];
// the levels tools/lakes.mjs makes, one to a line: moves|kinds|goal|wave|stars|board
const read = t => t.trim().split('\n').map(l => { const [moves, kinds, goal, wave, stars, map] = l.split('|'); return { moves: +moves, kinds: +kinds, goal: Object.fromEntries(goal.split(',').map(g => { const [k, n] = g.split(':'); return [k, +n]; })), wave: +wave, stars: stars.split(',').map(Number), map: map.match(/.{8}/g) }; });
export const LAKES = [
  { id: 'loon', name: 'Loon Lake', place: 'Shuniah, Ontario', from: 0 },
  { id: 'sup', name: 'Lake Superior', place: 'Thunder Bay, Ontario', from: 20, rule: 'wave' },
  { id: 'ice', name: 'Frozen Lake', place: 'Lake Nipigon, Ontario', rule: 'frost' },
  { id: 'woods', name: 'Lake of the Woods', place: 'Kenora, Ontario', rule: 'pelican' },
  { id: 'ness', name: 'Loch Ness', place: 'Inverness, Scotland', rule: 'ness' },
].map(l => ({ ...l, levels: [...l.from == null ? [] : FIRST.slice(l.from, l.from + 20), ...read(MORE[l.id])] }));
export const TOTAL = LAKES.reduce((n, l) => n + l.levels.length, 0), DAYS = read(MORE.day);
// What a level is called in the save. The first twenty of the first two lakes have the numbers they always had (0 to 39),
// the rest are loon20, ice0 and on, so adding levels never moves a star. day0 is the Daily Catch of 30 December 2026.
export const keyOf = (lake, i) => lake.from != null && i < 20 ? lake.from + i : lake.id + i;
export function find(lv) {
  if (Number.isInteger(lv)) { const lake = LAKES.find(l => lv >= l.from && lv < l.from + 20); return lake && { lake, i: lv - lake.from, L: lake.levels[lv - lake.from] }; }
  const [, id, n] = /^([a-z]+)(\d+)$/.exec(lv) || []; if (id === 'day') { const L = DAYS[n % DAYS.length]; return { lake: LAKES[L.wave ? 1 : 0], i: +n, L, day: true }; }
  const lake = LAKES.find(l => l.id === id); return lake?.levels[n] && { lake, i: +n, L: lake.levels[n] };
}

const col = i => i % W, row = i => i / W | 0, near = i => [[col(i) > 0, i - 1], [col(i) < W - 1, i + 1], [i >= W, i - W], [i < N - W, i + W]].filter(x => x[0]).map(x => x[1]);
export const beside = (a, b) => a !== b && Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1;
const movable = g => g >= 0 && g !== LILY && g < FROZEN;
export const kindOf = g => g >= FROZEN ? g - FROZEN : g;

export function setup(p) { return { p, lv: null, run: 0, ev: [], evn: 0 }; }

// The Daily Catch deals everybody the same lures: its dice are worked out from the day, and kept in the game
const roll = (st, n) => { if (st.dice == null) return rnd(n); let t = st.dice = st.dice + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) % n; };

function start(st, lv) {
  const f = find(lv); if (!f) fail('No such level'); const { L } = f; st.dice = f.day ? Math.imul(f.i + 1, 0x9e3779b1) | 0 : null;
  Object.assign(st, { lv, run: st.run + 1, moves: L.moves, score: 0, left: { ...L.goal }, end: null, seed: Math.random(), leave: f.day ? 'That was your one go at today’s Daily Catch. ' : 'You lose the worm you baited for this level. ', ev: [], evn: st.evn + 1, ice: Array(N).fill(0) });
  const cells = L.map.join('');
  do {
    st.b = [];
    for (let i = 0; i < N; i++) {
      const c = cells[i]; if (c === '1' || c === '2') st.ice[i] = +c;
      if (c === '#' || c === 'o' || c === 'b') { st.b[i] = { '#': HOLE, o: LILY, b: BOOT }[c]; continue; }
      do st.b[i] = roll(st, L.kinds); while (col(i) > 1 && kindOf(st.b[i - 1]) === st.b[i] && kindOf(st.b[i - 2]) === st.b[i] || row(i) > 1 && kindOf(st.b[i - W]) === st.b[i] && kindOf(st.b[i - 2 * W]) === st.b[i]);
      if (c === 'f') st.b[i] += FROZEN;
    }
  } while (!movesOf(st.b).length);
  st.next = L.wave ? coming(st) : null;
}
// Each lake has its own trouble. It is marked on the board first, with the moves left until it comes, so it can be used:
// a wave shoves a row one step along, the cold freezes two squares, a pelican steals from one, and what lives in Loch Ness
// eats a column
const lures = st => [...st.b.keys()].filter(i => st.b[i] >= 0 && st.b[i] < 6), any = (st, a) => a[roll(st, a.length)];
function coming(st) {
  const { lake, L } = find(st.lv), k = lake.rule, at = { k, in: L.wave };
  if (k === 'wave') { const rows = [...Array(H).keys()].filter(y => !st.b.slice(y * W, y * W + W).includes(HOLE)); return { ...at, row: any(st, rows), dir: roll(st, 2) ? 1 : -1 }; }
  if (k === 'frost') { const a = any(st, lures(st)); return { ...at, cells: [a, any(st, lures(st).filter(i => i !== a))] }; }
  if (k === 'pelican') { const want = lures(st).filter(i => st.left[st.b[i]]); return { ...at, i: any(st, want.length ? want : lures(st)) }; }
  const x = roll(st, W); return { ...at, col: x };
}
function trouble(st) {
  const e = st.next, { goal } = find(st.lv).L;
  if (e.k === 'wave') {
    const { row: y, dir } = e, was = st.b.slice(y * W, y * W + W);
    was.forEach((g, x) => { st.b[y * W + (x + dir + W) % W] = g; });   // what goes over one side comes back on the other
    step(st, 'wave', { row: y, dir });
  } else if (e.k === 'frost') {
    const cells = e.cells.filter(i => st.b[i] >= 0 && st.b[i] < 6); for (const i of cells) st.b[i] += FROZEN;
    step(st, 'freeze', { cells });
  } else if (e.k === 'pelican') {
    // she takes the lure in the square, and up to three you already had of the same kind
    const g = st.b[e.i]; if (g >= 0 && g < 6) { const back = goal[g] ? Math.min(3, goal[g] - st.left[g]) : 0; if (back) st.left[g] += back; st.b[e.i] = null; step(st, 'steal', { i: e.i, g, back }); fall(st); }
  } else {
    const cells = [...Array(H).keys()].map(y => y * W + e.col).filter(i => { const g = kindOf(st.b[i]); return g >= 0 && g <= TROUT; }), took = cells.map(i => [i, kindOf(st.b[i])]);
    for (const i of cells) st.b[i] = null; step(st, 'gulp', { col: e.col, cells: took }); fall(st);
  }
  settle(st); st.next = coming(st);
}

// lines of three or more of one lure
export function linesOf(b) {
  const out = [];
  for (const [step, across] of [[1, true], [W, false]]) for (let i = 0; i < N; i++) {
    const g = kindOf(b[i]); if (g < 0 || g > 5) continue;
    const same = j => j < N && kindOf(b[j]) === g && (!across || row(j) === row(i));
    if (across ? col(i) && kindOf(b[i - 1]) === g : i >= W && kindOf(b[i - W]) === g) continue;
    const l = [i]; while (same(l.at(-1) + step)) l.push(l.at(-1) + step);
    if (l.length > 2) out.push(l);
  }
  return out;
}
const swapped = (b, x, y) => { const n = b.slice(); [n[x], n[y]] = [n[y], n[x]]; return n; };
export function legal(b, x, y) {
  if (!beside(x, y) || !movable(b[x]) || !movable(b[y])) return false;
  if (b[x] === TROUT || b[y] === TROUT) return b[x] !== BOOT && b[y] !== BOOT;
  return b[x] !== b[y] && linesOf(swapped(b, x, y)).length > 0;
}
export function movesOf(b) { const out = []; for (let i = 0; i < N; i++) for (const j of [i + 1, i + W]) if (j < N && legal(b, i, j)) out.push([i, j]); return out; }

const step = (st, k, x) => st.ev.push({ k, ...x, score: st.score, left: { ...st.left } });
const count = (st, k, n = 1) => { if (st.left[k]) st.left[k] = Math.max(0, st.left[k] - n); };

// take these lures off the board: ice under them cracks, lily pads beside them go, frozen lures beside them thaw
function clear(st, cells, made, chain, by) {
  const pads = new Set(), thaw = new Set(), ice = [], gone = [...new Set(cells)];
  for (const i of gone) {
    if (kindOf(st.b[i]) < 6) count(st, kindOf(st.b[i]));
    if (st.ice[i]) { st.ice[i]--; ice.push(i); count(st, 'ice'); }
    for (const j of near(i)) if (st.b[j] === LILY) pads.add(j); else if (st.b[j] >= FROZEN && !gone.includes(j)) thaw.add(j);
  }
  const took = gone.map(i => [i, kindOf(st.b[i])]); for (const j of thaw) st.b[j] -= FROZEN; for (const i of gone) st.b[i] = null; for (const j of pads) { st.b[j] = null; count(st, 'lily'); }
  for (const i of made) st.b[i] = TROUT;
  const pts = (gone.length + pads.size + ice.length) * PTS * chain; st.score += pts;
  step(st, 'clear', { cells: took, pads: [...pads], thaw: [...thaw], ice, made, chain, pts, by });
}
// calm: nothing that comes down makes a match
function fall(st, calm) {
  const down = [], fresh = [], { L } = find(st.lv);
  for (let x = 0; x < W; x++) {
    const rows = []; for (let y = H - 1; y >= 0; y--) if (st.b[y * W + x] !== HOLE) rows.push(y * W + x);
    const kept = rows.filter(i => st.b[i] != null), was = kept.map(i => st.b[i]);
    rows.forEach((i, k) => { if (k < kept.length) { st.b[i] = was[k]; if (kept[k] !== i) down.push([kept[k], i]); } else { st.b[i] = roll(st, L.kinds); fresh.push([i, st.b[i], k - kept.length]); } });
  }
  if (calm) for (let n = 0, bad; n < 400 && (bad = fresh.find(([i]) => linesOf(st.b).some(l => l.includes(i)))); n++) bad[1] = st.b[bad[0]] = roll(st, L.kinds);
  step(st, 'fall', { down, fresh });
}
// a boot that has sunk to the bottom of its column is out of the water
function sunk(st) {
  const out = [];
  for (let x = 0; x < W; x++) { let i = N - W + x; while (i >= 0 && st.b[i] === HOLE) i -= W; if (st.b[i] === BOOT) out.push(i); }
  if (!out.length) return false;
  for (const i of out) { st.b[i] = null; count(st, 'boot'); st.score += 200; }
  step(st, 'boot', { cells: out }); return true;
}
function settle(st, at) {
  for (let chain = 1; ; chain++) {
    const lines = linesOf(st.b);
    if (lines.length) {
      const made = [], cross = l => l.find(i => lines.some(m => m !== l && m.includes(i)));
      for (const l of lines) if (l.length > 3) made.push(l.find(i => at?.includes(i) && !made.includes(i)) ?? l[l.length >> 1]);
      // threes that cross (an L, a T or a plus) make one too, on the lure you moved or where they meet
      for (const l of lines) {
        if (l.length > 3 || cross(l) == null) continue;
        const shape = [l, ...lines.filter(m => m !== l && m.some(i => l.includes(i)))].flat();
        if (!made.some(i => shape.includes(i))) made.push(shape.find(i => at?.includes(i)) ?? cross(l));
      }
      clear(st, lines.flat(), [...new Set(made)], chain);
    } else if (!sunk(st)) break;
    fall(st); at = null;
  }
}
const won = st => Object.values(st.left).every(n => !n);
function mix(st) {
  const at = st.b.map((g, i) => g >= 0 && g < 7 ? i : -1).filter(i => i >= 0), all = at.map(i => st.b[i]);
  do { for (let i = all.length - 1; i > 0; i--) { const j = roll(st, i + 1); [all[i], all[j]] = [all[j], all[i]]; } at.forEach((i, k) => { st.b[i] = all[k]; }); } while (linesOf(st.b).length || !movesOf(st.b).length);
  step(st, 'mix', { b: st.b.slice() });
}

// Won with moves to spare: each one turns a lure into a rainbow trout, and every trout on the board reels in a kind. It pays
// what the moves are worth and no more, so the scores for two and three stars still mean the same. The new lures come down with no match in them
function frenzy(st) {
  const free = lures(st), cells = []; while (cells.length < st.moves && free.length) cells.push(free.splice(roll(st, free.length), 1)[0]);
  for (const i of cells) st.b[i] = TROUT; step(st, 'school', { cells, moves: st.moves });
  const all = [...cells, ...[...st.b.keys()].filter(i => st.b[i] === TROUT && !cells.includes(i))]; let owed = st.moves * SPARE;
  all.forEach((by, k) => {
    const kinds = [0, 1, 2, 3, 4, 5].map(g => [...st.b.keys()].filter(i => st.b[i] != null && kindOf(st.b[i]) === g)), most = kinds.sort((a, b) => b.length - a.length)[0], took = [by, ...most].map(i => [i, kindOf(st.b[i])]);
    const pts = k === all.length - 1 ? owed : Math.min(owed, SPARE); owed -= pts; st.score += pts; for (const [i] of took) st.b[i] = null; step(st, 'reel', { by, cells: took, pts });
  });
  fall(st, true); settle(st);   // lures that were there already can still land in a line
}
export const starsFor = (lv, score) => 1 + find(lv).L.stars.filter(n => score >= n).length;
export function act(st, seat, a) {
  if (a.type === 'play') { start(st, a.lv); return; }
  if (a.type === 'map') { st.lv = null; st.end = null; st.leave = ''; st.ev = []; st.evn++; return; }
  // five more moves, once the level is lost. The screen takes the coins for it
  if (a.type === 'more') { if (!st.end || st.end.won || find(st.lv).day) fail('Nothing to carry on with'); Object.assign(st, { end: null, moves: 5, leave: 'You lose the worm you baited for this level. ', ev: [], evn: st.evn + 1 }); if (!movesOf(st.b).length) mix(st); return; }
  if (a.type !== 'swap') fail('Unknown move');
  if (st.lv == null || st.end) fail('Pick a level first');
  const { x, y } = a; if (!Number.isInteger(x) || !Number.isInteger(y) || !legal(st.b, x, y)) fail('That doesn’t line up three');
  st.ev = []; st.evn++; st.moves--;
  const [p, q] = [st.b[x], st.b[y]]; st.b = swapped(st.b, x, y); step(st, 'swap', { x, y });
  if (p === TROUT || q === TROUT) {
    const all = i => { const g = kindOf(st.b[i]); return g >= 0 && g < 6; }, kind = p === TROUT ? q : p, fish = p === TROUT ? y : x;
    clear(st, p === q ? [x, y, ...st.b.keys()].filter(i => i === x || i === y || all(i)) : [fish, ...[...st.b.keys()].filter(i => kindOf(st.b[i]) === kind)], [], 1, fish); fall(st);
  }
  settle(st, [y, x]);
  if (st.next && st.moves && !won(st) && !--st.next.in) trouble(st);
  if (won(st) || !st.moves) {
    const w = won(st), spare = st.moves; if (w && spare) { frenzy(st); st.moves = 0; } st.end = { won: w, spare, stars: w ? starsFor(st.lv, st.score) : 0 }; st.leave = '';
    step(st, 'end', { won: w });
    if (st.p[0].bot) st.done = { w: w ? [0] : [] };   // people go back to the map; a bot's game is over
  } else if (!movesOf(st.b).length) mix(st);
}

// how good a swap looks: used by the hint and by the bots that test the levels
export function worth(st, x, y) {
  const p = st.b[x], q = st.b[y], left = st.left, need = i => (left[kindOf(st.b[i])] ? 3 : 1) + (st.ice[i] ? 4 : 0) + near(i).filter(j => st.b[j] === LILY).length * (left.lily ? 3 : .5);
  if (p === TROUT && q === TROUT) return 200;
  if (p === TROUT || q === TROUT) { const kind = p === TROUT ? q : p; return [...st.b.keys()].filter(i => kindOf(st.b[i]) === kind).reduce((a, i) => a + need(i), 0); }
  const s = { ...st, b: swapped(st.b, x, y) }, lines = linesOf(s.b);
  let v = 0; if (lines.length > 1 && new Set(lines.flat()).size < lines.flat().length) v += 12;
  for (const l of lines) { v += l.length > 3 ? 12 : 0; for (const i of l) { v += (left[kindOf(s.b[i])] ? 3 : 1) + (st.ice[i] ? 4 : 0) + near(i).filter(j => s.b[j] === LILY).length * (left.lily ? 3 : .5); if (left.boot) for (let j = i - W; j >= 0; j -= W) if (s.b[j] === BOOT) v += 4; } }
  return v + Math.max(row(x), row(y)) * .15;
}
export function best(st, slip = 0) { let m = null, v = -1; for (const [x, y] of movesOf(st.b)) { const w = worth(st, x, y) + Math.random() * (.5 + slip); if (w > v) { v = w; m = { type: 'swap', x, y }; } } return m; }
export const bot = st => st.lv == null ? { type: 'play', lv: keyOf(LAKES[rnd(LAKES.length)], rnd(20)) } : best(st);
