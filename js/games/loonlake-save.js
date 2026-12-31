// Reel Lakes: what this device keeps. Five worms, one back every half hour, and the stars and best score of every level.
import { LAKES, keyOf, find } from './loonlake-core.js';
const KEY = 'gn.loonlake';
export const FULL = 5, WAIT = 30 * 60e3, ADS = 5;   // ADS: how many worms a day come from watching
// lure sets: the same six lures in another look, opened with stars. id is the folder their pictures are in
export const SETS = [{ id: '', name: 'Shop bought', stars: 0 }, { id: 'wood', name: 'Hand carved', stars: 20 }];
const num = (v, d) => Number.isFinite(v) ? v : d, rec = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
export function load(now = Date.now()) {
  let s; try { s = rec(JSON.parse(localStorage.getItem(KEY))); } catch { s = {}; }
  const o = { worms: Math.max(0, Math.min(FULL, Math.floor(num(s.worms, FULL)))), at: num(s.at, now), stars: rec(s.stars), best: rec(s.best), paid: s.paid, lake: s.lake, lure: SETS.some(x => x.id === s.lure) ? s.lure : '', ads: rec(s.ads), day: rec(s.day), coins: s.coins, tank: rec(s.tank), range: rec(s.range), cam: rec(s.cam), pull: rec(s.pull), open: rec(s.open) };
  if (!s.open) for (const l of LAKES) if (l.id === s.lake || starTotal(o, l)) o.open[l.id] = true;   // lakes fished before there were licences
  if (!Number.isFinite(o.coins)) o.coins = starTotal(o) * STAR;   // stars won before there were coins
  refit(o); o.cam.seen = rec(o.cam.seen); o.cam.pics = rec(o.cam.pics);
  if (o.at > now) o.at = now;   // the clock went back
  if (o.worms < FULL) { const back = Math.floor((now - o.at) / WAIT); if (back) { o.worms = Math.min(FULL, o.worms + back); o.at += back * WAIT; } }
  return o;
}
const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };
export const keep = change => { const s = load(), r = change(s); store(s); return r; };   // read it, change it, put it back
export const nextIn = (s, now = Date.now()) => s.worms < FULL ? Math.max(0, s.at + WAIT - now) : 0;
// a level costs its worm when it starts and gives it back when it is won, so leaving halfway costs one too
export function takeWorm() { const s = load(); if (!s.worms) return false; if (s.worms === FULL) s.at = Date.now(); s.worms--; store(s); return true; }
// seed: which game it was, so opening the page again on a finished level does not pay for it twice
export function winLevel(lv, stars, score, seed, spare = 0) {
  const s = load(), record = score > num(s.best[lv], 0); if (s.paid === seed) return { record: score === s.best[lv] };
  const { id } = find(lv).lake, had = PONDS[id] ? landed(s, id).length : 0, coins = WIN + SPARE * spare + STAR * Math.max(0, stars - num(s.stars[lv], 0)); s.coins += coins;
  s.paid = seed; s.worms = Math.min(FULL, s.worms + 1); s.stars[lv] = Math.max(num(s.stars[lv], 0), stars); if (record) s.best[lv] = score; store(s); return { record, coins, fish: PONDS[id] ? landed(s, id).slice(had) : [] };
}
export const reached = (s, lake) => { let i = 0; while (i < lake.levels.length - 1 && s.stars[keyOf(lake, i)]) i++; return i; };   // the furthest level open to play on it
export const starTotal = (s, l) => (l ? l.levels.map((_, i) => s.stars[keyOf(l, i)]) : Object.values(s.stars)).reduce((a, b) => a + num(b, 0), 0);   // on one lake, or on all of them
// The Daily Catch: one go a day, by this device's calendar. Day 0 is 30 December 2026. run: how many days in a row
export const dayNo = (d = new Date()) => Math.max(0, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 30)) / 864e5));
export const dayRun = (s, n = dayNo()) => s.day.n >= n - 1 ? num(s.day.run, 0) : 0;
export function startDay(n) { const s = load(); if (s.day.n === n) return false; s.day = { n, run: s.day.n === n - 1 ? num(s.day.run, 0) + 1 : 1 }; store(s); return true; }
export function endDay(n, end) { const s = load(); if (s.day.n !== n || s.day.end) return; s.day.end = end; if (end.won) { s.worms = Math.min(FULL, s.worms + 1); s.coins += DAILY; } store(s); }
// The Daily Pull: one go a day at the clay shooting, kept the same way. Its score goes in as it climbs, so walking off keeps what you had
export const pullRun = (s, n = dayNo()) => s.pull.n >= n - 1 ? num(s.pull.run, 0) : 0;
export const startPull = n => keep(s => { if (s.pull.n === n) return false; s.pull = { n, run: s.pull.n === n - 1 ? num(s.pull.run, 0) + 1 : 1, score: 0 }; s.coins += DAILY; return true; });
export const notePull = (n, score) => keep(s => { if (s.pull.n === n) s.pull.score = Math.max(num(s.pull.score, 0), score); });
// Coins: only ever earned so far. A win pays WIN, every star you did not have yet pays STAR, every move left over pays SPARE
export const WIN = 10, STAR = 10, SPARE = 2, DAILY = 25, MEAL = 5, MORE = 90;
export function spend(n) { const s = load(); if (s.coins < n) return false; s.coins -= n; store(s); return true; }
// Eight fish to a lake, landed at so many stars there. No luck in it, and the next one is always shown. Loon Lake's sing on the Lodge wall, so they have a size there
export const FISH = [
  { id: 'perch', name: 'Yellow perch', stars: 3, size: .74 }, { id: 'bass', name: 'Smallmouth bass', stars: 9, size: .86 }, { id: 'pike', name: 'Northern pike', stars: 18, size: 1.16 }, { id: 'walleye', name: 'Walleye', stars: 30, size: .98 },
  { id: 'brook', name: 'Brook trout', stars: 45, size: .86 }, { id: 'white', name: 'Lake whitefish', stars: 65, size: .92 }, { id: 'lake', name: 'Lake trout', stars: 90, size: 1.05 }, { id: 'sturgeon', name: 'Lake sturgeon', stars: 120, size: 1.24 },
];
export const PONDS = { loon: FISH, sup: [
  { id: 'smelt', name: 'Rainbow smelt', stars: 3 }, { id: 'sculpin', name: 'Slimy sculpin', stars: 9 }, { id: 'cisco', name: 'Lake herring', stars: 18 }, { id: 'pink', name: 'Pink salmon', stars: 30 },
  { id: 'burbot', name: 'Burbot', stars: 45 }, { id: 'lamprey', name: 'Sea lamprey', stars: 65 }, { id: 'steelhead', name: 'Steelhead', stars: 90 }, { id: 'chinook', name: 'Chinook salmon', stars: 120 },
] };
export const landed = (s, id = 'loon') => { const n = starTotal(s, LAKES.find(l => l.id === id)); return PONDS[id].filter(f => n >= f.stars); };
// My Pond: one for each lake in PONDS. What is bought can stand in all of them. only: it fits in that lake's alone
export const THINGS = [
  { id: 'boots', name: 'Old boots', cost: 40 }, { id: 'duck', name: 'Rubber duck', cost: 60 }, { id: 'tyre', name: 'Old tire', cost: 80 }, { id: 'lantern', name: 'Camp lantern', cost: 120 }, { id: 'gnome', name: 'Fishing gnome', cost: 150 },
  { id: 'ring', name: 'Life ring', cost: 200 }, { id: 'toolbox', name: 'Toolbox', cost: 250 }, { id: 'barrels', name: 'Lost barrels', cost: 280 }, { id: 'buoy', name: 'Bell buoy', cost: 320 }, { id: 'cat', name: 'Stone cat', cost: 380 },
  { id: 'chest', name: 'Treasure chest', cost: 450 }, { id: 'boombox', name: 'Boombox', cost: 520 }, { id: 'whale', name: 'Bronze whale', cost: 650 }, { id: 'cannon', name: 'Old cannon', cost: 800 }, { id: 'ship', name: 'Shipwreck', cost: 1500, only: 'sup' },
];
// Loon Lake's pond is what used to be the tank, so its things and its last meal are kept right in s.tank
export const pondOf = (s, id) => id === 'loon' ? s.tank : s.tank[id] = rec(s.tank[id]);
// the tank had six flat things in it. Two are still here as models, the other four are paid back
const NOW = { boot: 'boots', box: 'toolbox' }, BACK = { bobber: 60, craw: 120, logo: 400, nessie: 900 };
function refit(o) {
  const { own, put } = o.tank; if (!Array.isArray(own) || !own.some(id => NOW[id] || BACK[id])) return;
  o.coins += own.reduce((n, id) => n + (BACK[id] || 0), 0); o.tank.own = own.filter(id => !BACK[id]).map(id => NOW[id] || id); o.tank.put = Object.fromEntries(Object.entries(rec(put)).filter(([id]) => !BACK[id]).map(([id, x]) => [NOW[id] || id, x]));
}
export const fedToday = (s, id) => pondOf(s, id).fed === dayNo();
export function feed(id) { const s = load(), n = landed(s, id).length; if (!n || fedToday(s, id)) return 0; pondOf(s, id).fed = dayNo(); s.coins += n * MEAL; store(s); return n * MEAL; }
// own: what was bought. put: where it stands, from 0 to 1 across the pond, or missing while it is put away
export function buy(id, pond) { const s = load(), t = THINGS.find(x => x.id === id); s.tank.own ||= []; if (s.tank.own.includes(id) || s.coins < t.cost) return false; s.coins -= t.cost; s.tank.own.push(id); (pondOf(s, pond).put ||= {})[id] = .5; store(s); return true; }
export function place(id, x, pond) { const s = load(), put = pondOf(s, pond).put ||= {}; if (x == null) delete put[id]; else put[id] = Math.round(x * 1000) / 1000; store(s); }
// The Trail Cam's photos: what an animal pays the first time, and after that. Who turns up is in loonlake-wild.js
export const NEWBEAST = 50, AGAIN = 5;
// Pull!: a coin for every twenty points, up to CLAYS a day
export const CLAYS = 60;
export const claysLeft = s => CLAYS - (s.range.day === dayNo() ? num(s.range.paid, 0) : 0);
export function shot(score) { const s = load(), left = claysLeft(s), coins = Math.min(left, Math.floor(score / 20)), record = score > num(s.range.best, 0); s.range = { best: record ? score : num(s.range.best, 0), day: dayNo(), paid: CLAYS - left + coins }; s.coins += coins; store(s); return { coins, record, left: left - coins }; }
const today = () => new Date().toDateString();
export const adsLeft = (s = load()) => ADS - (s.ads.day === today() ? num(s.ads.n, 0) : 0);
export function adWorm() { const s = load(), left = adsLeft(s); if (left <= 0 || s.worms >= FULL) return false; s.ads = { day: today(), n: ADS - left + 1 }; s.worms++; store(s); return true; }
export const pickLures = id => store({ ...load(), lure: id });
// The fishing licence that opens a lake. Two stamps: LAND fish from the lake before it, and PUT more things standing in your ponds for every lake along. Once open it stays open
export const LAND = 5, PUT = 2;
export const isOpen = (s, l) => l === LAKES[0] || !!s.open[l.id];
export function licence(s, l) {
  const i = LAKES.indexOf(l), from = LAKES[i - 1], stars = starTotal(s, from), need = FISH[LAND - 1].stars, out = [...new Set(Object.keys(PONDS).flatMap(id => Object.keys(rec(pondOf(s, id).put))))], put = PUT * i;
  return { from, stars, need, out, put, wall: stars >= need, pond: out.length >= put };
}
export const stamp = () => keep(s => { const l = LAKES.find((l, i) => i && !isOpen(s, l) && isOpen(s, LAKES[i - 1]) && licence(s, l).wall && licence(s, l).pond); if (l) s.open[l.id] = true; return l; });   // the lake it has just opened
export const pickLake = id => store({ ...load(), lake: id });
