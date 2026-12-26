// Wreck diving: the same board with no enemy, only air. Get the chests down to the bottom row and the bell winches them in.
// It is one player's own business, so it runs on their device. The screen is in stormglass-diveview.js.
import { rnd } from '../engine.js';
import { W, H, N, fresh, fall, groups, moves, near, swapped } from './stormglass-core.js';

export const CHEST = 8, CRUST = 9, ORB = 7, AIR = 20;
const TIDE = 1, COIN = 5;
export const KINDS = { brass: 'Brass', timber: 'Timber', silk: 'Sea silk' };
export const DECKS = [
  { name: 'Upper deck', chests: 2, under: 1, crust: 4, pay: [2, 3], air: 0, fathoms: 20 },
  { name: 'Gun deck', chests: 3, under: 3, crust: 5, pay: [3, 5], air: 7, fathoms: 40 },
  { name: 'Captain’s cabin', chests: 1, under: 4, crust: 14, pay: [12, 15], air: 7, fathoms: 60 },
];
const Y = i => Math.floor(i / W), pickOf = a => a[rnd(a.length)], between = ([a, b]) => a + rnd(b - a + 1);
// what a chest holds: what the wreck is known for, and a little of something else
export function chestOf(deck, kind) { const n = between(DECKS[deck].pay), other = pickOf(Object.keys(KINDS).filter(k => k !== kind)), some = (k, n) => k === 'silk' ? Math.ceil(n * .6) : n; return { [kind]: some(kind, n), [other]: some(other, Math.ceil(n / 2)) }; }
export const legal = b => moves(b).filter(([i, j]) => b[i] !== CRUST && b[j] !== CRUST && !([b[i], b[j]].includes(ORB) && [b[i], b[j]].includes(CHEST)));
function board(deck) {
  const D = DECKS[deck];
  for (;;) {
    const b = fresh(), cols = Array.from({ length: W }, (_, x) => x).sort(() => Math.random() - .5);
    for (let k = 0; k < D.chests; k++) {   // each chest has barnacles under it, which hold it up
      b[cols[k]] = CHEST; const rows = [2, 3, 4, 5, 6, 7].sort(() => Math.random() - .5).slice(0, D.under); for (const y of rows) b[y * W + cols[k]] = CRUST;
    }
    for (let k = 0; k < D.crust;) { const i = (2 + rnd(H - 2)) * W + rnd(W); if (b[i] < ORB) { b[i] = CRUST; k++; } }
    if (!groups(b).length && legal(b).length > 2) return b;
  }
}
export function start(kind) { return { kind, deck: 0, air: AIR, b: board(0), left: DECKS[0].chests, haul: { brass: 0, timber: 0, silk: 0 }, gold: 0, ev: [], end: '' }; }
const note = (d, k, x = {}) => d.ev.push({ k, ...x });
function winch(d) {   // chests that reached the bottom go up to the bell
  const at = []; for (let i = (H - 1) * W; i < N; i++) if (d.b[i] === CHEST) at.push(i);
  for (const i of at) { const got = chestOf(d.deck, d.kind); for (const k in got) d.haul[k] += got[k]; d.b[i] = null; d.left--; note(d, 'chest', { i, got }); }
  return at.length;
}
function clear(d, cells) {
  const set = new Set(cells), crust = new Set();
  for (const i of cells) for (const j of [i - W, i + W, i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1]) if (d.b[j] === CRUST) crust.add(j);
  const at = [...set].map(i => [i, d.b[i]]), tide = at.filter(c => c[1] === TIDE).length, coins = at.filter(c => c[1] === COIN).length;
  if (tide >= 3) { const n = tide >= 5 ? 3 : tide === 4 ? 2 : 1; d.air = Math.min(AIR + 6, d.air + n); note(d, 'air', { n }); } d.gold += coins;
  for (const i of [...set, ...crust]) d.b[i] = null;
  note(d, 'clear', { cells: at, crust: [...crust], air: d.air });
}
// one swap: costs a breath, unless it makes four or more
export function swap(d, i, j) {
  if (d.end) return false; d.ev = [];
  if (!near(i, j) || !legal(d.b).some(([p, q]) => p === i && q === j || p === j && q === i)) return false;
  const a = d.b[i], c = d.b[j]; d.b = swapped(d.b, i, j); note(d, 'swap', { i, j }); let big = false; const hot = [i, j];
  if (a === ORB || c === ORB) { const g = a === ORB ? c : a, o = a === ORB ? j : i; clear(d, d.b.map((x, k) => (g === ORB ? x <= ORB : x === g) || k === o ? k : -1).filter(k => k >= 0)); }
  const run = near5 => { for (let guard = 0; guard < 60; guard++) {
    const got = winch(d); if (d.b.some(x => x == null)) { fall(d.b); note(d, 'fall', { b: d.b.slice() }); if (d.b.slice(-W).includes(CHEST)) continue; }
    const gs = groups(d.b); if (!gs.length && !got) break;
    for (const g of gs) { if (g.length >= 4) big = true; const at = g.length >= 5 ? g.find(k => near5?.includes(k)) ?? g[g.length >> 1] : -1; clear(d, g); if (at >= 0) { d.b[at] = ORB; note(d, 'orb', { i: at }); } }
    near5 = null;
  } };
  run(hot);
  // chests are heavy: they sink a row with every swap, unless barnacles hold them up
  const sunk = []; for (let i = N - W - 1; i >= 0; i--) if (d.b[i] === CHEST && d.b[i + W] !== CRUST && d.b[i + W] !== CHEST) { d.b = swapped(d.b, i, i + W); sunk.push([i, i + W]); }
  if (sunk.length) { note(d, 'sink', { sunk }); run(null); }
  if (big) note(d, 'free'); else { d.air--; note(d, 'breath', { air: d.air }); }
  if (d.left <= 0) {
    if (d.deck === DECKS.length - 1) return finish(d, 'all');
    d.deck++; d.air += DECKS[d.deck].air; d.b = board(d.deck); d.left = DECKS[d.deck].chests; note(d, 'deck', { b: d.b.slice(), air: d.air }); return true;
  }
  if (d.air <= 0) return finish(d, 'out');
  while (!legal(d.b).length) { const free = d.b.map((x, k) => x < CHEST ? k : -1).filter(k => k >= 0), f = fresh(); for (const k of free) d.b[k] = f[k]; if (groups(d.b).length) continue; note(d, 'stir', { b: d.b.slice() }); }
  return true;
}
function finish(d, how) { d.end = how; if (how === 'out') { for (const k in d.haul) d.haul[k] = Math.ceil(d.haul[k] / 2); d.gold = Math.ceil(d.gold / 2); } note(d, 'end', { how }); return true; }
export const comeUp = d => { d.ev = []; if (!d.end) finish(d, 'up'); };
