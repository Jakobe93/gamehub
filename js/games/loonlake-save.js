// Loon Lake: what this device keeps. Five worms, one back every half hour, and the stars and best score of every level.
const KEY = 'gn.loonlake';
export const FULL = 5, WAIT = 30 * 60e3, ADS = 5;   // ADS: how many worms a day come from watching
// lure sets: the same six lures in another look, opened with stars. id is the folder their pictures are in
export const SETS = [{ id: '', name: 'Shop bought', stars: 0 }, { id: 'wood', name: 'Hand carved', stars: 20 }];
const num = (v, d) => Number.isFinite(v) ? v : d, rec = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
export function load(now = Date.now()) {
  let s; try { s = rec(JSON.parse(localStorage.getItem(KEY))); } catch { s = {}; }
  const o = { worms: Math.max(0, Math.min(FULL, Math.floor(num(s.worms, FULL)))), at: num(s.at, now), stars: rec(s.stars), best: rec(s.best), paid: s.paid, lake: s.lake, lure: SETS.some(x => x.id === s.lure) ? s.lure : '', ads: rec(s.ads) };
  if (o.at > now) o.at = now;   // the clock went back
  if (o.worms < FULL) { const back = Math.floor((now - o.at) / WAIT); if (back) { o.worms = Math.min(FULL, o.worms + back); o.at += back * WAIT; } }
  return o;
}
const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };
export const nextIn = (s, now = Date.now()) => s.worms < FULL ? Math.max(0, s.at + WAIT - now) : 0;
// a level costs its worm when it starts and gives it back when it is won, so leaving halfway costs one too
export function takeWorm() { const s = load(); if (!s.worms) return false; if (s.worms === FULL) s.at = Date.now(); s.worms--; store(s); return true; }
// seed: which game it was, so opening the page again on a finished level does not pay for it twice
export function winLevel(lv, stars, score, seed) { const s = load(), record = score > num(s.best[lv], 0); if (s.paid === seed) return { record: score === s.best[lv] }; s.paid = seed; s.worms = Math.min(FULL, s.worms + 1); s.stars[lv] = Math.max(num(s.stars[lv], 0), stars); if (record) s.best[lv] = score; store(s); return { record }; }
export const reached = (s, { at, n }) => { let i = 0; while (i < n - 1 && s.stars[at + i]) i++; return i; };   // the furthest level open to play on it
export const starTotal = (s, l) => Object.entries(s.stars).reduce((a, [lv, b]) => a + (!l || lv >= l.at && lv < l.at + l.n ? num(b, 0) : 0), 0);   // on one lake, or on all of them
const today = () => new Date().toDateString();
export const adsLeft = (s = load()) => ADS - (s.ads.day === today() ? num(s.ads.n, 0) : 0);
export function adWorm() { const s = load(), left = adsLeft(s); if (left <= 0 || s.worms >= FULL) return false; s.ads = { day: today(), n: ADS - left + 1 }; s.worms++; store(s); return true; }
export const pickLures = id => store({ ...load(), lure: id });
export const pickLake = id => store({ ...load(), lake: id });
