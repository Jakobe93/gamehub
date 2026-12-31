// Reel Lakes: what this device keeps. Five worms, one back every half hour, and the stars and best score of every level.
import { LAKES, keyOf } from './loonlake-core.js';
const KEY = 'gn.loonlake';
export const FULL = 5, WAIT = 30 * 60e3, ADS = 5;   // ADS: how many worms a day come from watching
// lure sets: the same six lures in another look, opened with stars. id is the folder their pictures are in
export const SETS = [{ id: '', name: 'Shop bought', stars: 0 }, { id: 'wood', name: 'Hand carved', stars: 20 }];
const num = (v, d) => Number.isFinite(v) ? v : d, rec = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
export function load(now = Date.now()) {
  let s; try { s = rec(JSON.parse(localStorage.getItem(KEY))); } catch { s = {}; }
  const o = { worms: Math.max(0, Math.min(FULL, Math.floor(num(s.worms, FULL)))), at: num(s.at, now), stars: rec(s.stars), best: rec(s.best), paid: s.paid, lake: s.lake, lure: SETS.some(x => x.id === s.lure) ? s.lure : '', ads: rec(s.ads), day: rec(s.day), coins: s.coins, tank: rec(s.tank) };
  if (!Number.isFinite(o.coins)) o.coins = starTotal(o) * STAR;   // stars won before there were coins
  if (o.at > now) o.at = now;   // the clock went back
  if (o.worms < FULL) { const back = Math.floor((now - o.at) / WAIT); if (back) { o.worms = Math.min(FULL, o.worms + back); o.at += back * WAIT; } }
  return o;
}
const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };
export const nextIn = (s, now = Date.now()) => s.worms < FULL ? Math.max(0, s.at + WAIT - now) : 0;
// a level costs its worm when it starts and gives it back when it is won, so leaving halfway costs one too
export function takeWorm() { const s = load(); if (!s.worms) return false; if (s.worms === FULL) s.at = Date.now(); s.worms--; store(s); return true; }
// seed: which game it was, so opening the page again on a finished level does not pay for it twice
export function winLevel(lv, stars, score, seed) {
  const s = load(), record = score > num(s.best[lv], 0); if (s.paid === seed) return { record: score === s.best[lv] };
  const had = landed(s).length, coins = WIN + STAR * Math.max(0, stars - num(s.stars[lv], 0)); s.coins += coins;
  s.paid = seed; s.worms = Math.min(FULL, s.worms + 1); s.stars[lv] = Math.max(num(s.stars[lv], 0), stars); if (record) s.best[lv] = score; store(s); return { record, coins, fish: landed(s).slice(had) };
}
export const reached = (s, lake) => { let i = 0; while (i < lake.levels.length - 1 && s.stars[keyOf(lake, i)]) i++; return i; };   // the furthest level open to play on it
export const starTotal = (s, l) => (l ? l.levels.map((_, i) => s.stars[keyOf(l, i)]) : Object.values(s.stars)).reduce((a, b) => a + num(b, 0), 0);   // on one lake, or on all of them
// The Daily Catch: one go a day, by this device's calendar. Day 0 is 30 December 2026. run: how many days in a row
export const dayNo = (d = new Date()) => Math.max(0, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 30)) / 864e5));
export const dayRun = (s, n = dayNo()) => s.day.n >= n - 1 ? num(s.day.run, 0) : 0;
export function startDay(n) { const s = load(); if (s.day.n === n) return false; s.day = { n, run: s.day.n === n - 1 ? num(s.day.run, 0) + 1 : 1 }; store(s); return true; }
export function endDay(n, end) { const s = load(); if (s.day.n !== n || s.day.end) return; s.day.end = end; if (end.won) { s.worms = Math.min(FULL, s.worms + 1); s.coins += DAILY; } store(s); }
// Coins: only ever earned so far. A win pays WIN, every star you did not have yet pays STAR
export const WIN = 10, STAR = 10, DAILY = 25, MEAL = 5, MORE = 90;
export function spend(n) { const s = load(); if (s.coins < n) return false; s.coins -= n; store(s); return true; }
// The Lodge: eight fish of Loon Lake, landed at so many stars there. No luck in it, and the next one is always shown
export const FISH = [
  { id: 'perch', name: 'Yellow perch', stars: 3, size: .74 }, { id: 'bass', name: 'Smallmouth bass', stars: 9, size: .86 }, { id: 'pike', name: 'Northern pike', stars: 18, size: 1.16 }, { id: 'walleye', name: 'Walleye', stars: 30, size: .98 },
  { id: 'brook', name: 'Brook trout', stars: 45, size: .86 }, { id: 'white', name: 'Lake whitefish', stars: 65, size: .92 }, { id: 'lake', name: 'Lake trout', stars: 90, size: 1.05 }, { id: 'sturgeon', name: 'Lake sturgeon', stars: 120, size: 1.24 },
];
export const landed = s => { const n = starTotal(s, LAKES[0]); return FISH.filter(f => n >= f.stars); };
export const THINGS = [
  { id: 'boot', name: 'Old boot', cost: 40, w: 15 }, { id: 'bobber', name: 'Bobber', cost: 60, w: 11, top: true }, { id: 'craw', name: 'Pet crayfish', cost: 120, w: 13 },
  { id: 'box', name: 'Lost tackle box', cost: 250, w: 28 }, { id: 'logo', name: 'Sunken sign', cost: 400, w: 34 }, { id: 'nessie', name: 'Little Nessie', cost: 900, w: 20 },
];
export const fedToday = (s = load()) => s.tank.fed === dayNo();
export function feed() { const s = load(), n = landed(s).length; if (!n || fedToday(s)) return 0; s.tank.fed = dayNo(); s.coins += n * MEAL; store(s); return n * MEAL; }
// own: what was bought. put: where it stands, from 0 to 1 across the tank, or missing while it is put away
export function buy(id) { const s = load(), t = THINGS.find(x => x.id === id); s.tank.own ||= []; if (s.tank.own.includes(id) || s.coins < t.cost) return false; s.coins -= t.cost; s.tank.own.push(id); (s.tank.put ||= {})[id] = .5; store(s); return true; }
export function place(id, x) { const s = load(); s.tank.put ||= {}; if (x == null) delete s.tank.put[id]; else s.tank.put[id] = Math.round(x * 1000) / 1000; store(s); }
const today = () => new Date().toDateString();
export const adsLeft = (s = load()) => ADS - (s.ads.day === today() ? num(s.ads.n, 0) : 0);
export function adWorm() { const s = load(), left = adsLeft(s); if (left <= 0 || s.worms >= FULL) return false; s.ads = { day: today(), n: ADS - left + 1 }; s.worms++; store(s); return true; }
export const pickLures = id => store({ ...load(), lure: id });
export const pickLake = id => store({ ...load(), lake: id });
