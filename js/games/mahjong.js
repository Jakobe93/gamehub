import { h, btn, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';
import { sfx } from '../sfx.js';

// Mahjong, Hong Kong style without flowers: 136 tiles, four players, claim discards, fan scoring.
// Tile ids 0..135; type = id >> 2: 0-8 dots 1-9, 9-17 bamboo, 18-26 characters, 27-30 winds E S W N, 31-33 dragons red green white.
const ty = id => id >> 2;
const isSuit = t => t < 27, suitOf = t => Math.floor(t / 9), num = t => t % 9 + 1, isHonor = t => t >= 27, isTerm = t => isHonor(t) || num(t) === 1 || num(t) === 9;
const WIND = ['East', 'South', 'West', 'North'], SUIT = ['Dots', 'Bamboo', 'Characters'];
const tname = t => t < 27 ? `${num(t)} ${SUIT[suitOf(t)]}` : t < 31 ? `${WIND[t - 27]} Wind` : ['Red', 'Green', 'White'][t - 31] + ' Dragon';
const counts = ids => { const c = Array(34).fill(0); for (const id of ids) c[ty(id)]++; return c; };
const sortHand = hd => hd.sort((a, b) => a - b);
const seatWind = (st, s) => (s - st.dealer + 4) % 4;

// ---------- hand reading ----------
function shanten(c, melds) {                        // tiles away from ready; -1 means a complete hand
  let best = 8;
  const dfs = (i, sets, part, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { const s = sets + melds; let p = part; if (s + p > 4) p = 4 - s; const v = 8 - 2 * s - p - pair; if (v < best) best = v; return; }
    if (c[i] >= 3) { c[i] -= 3; dfs(i, sets + 1, part, pair); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, sets + 1, part, pair); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) { c[i] -= 2; if (!pair) dfs(i, sets, part, 1); dfs(i, sets, part + 1, pair); c[i] += 2; }
    if (i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, sets, part + 1, pair); c[i]++; c[i + 1]++; }
    if (i < 27 && i % 9 <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, sets, part + 1, pair); c[i]++; c[i + 2]++; }
    c[i]--; dfs(i + (c[i] ? 0 : 1), sets, part, pair); c[i]++;
  };
  dfs(0, 0, 0, 0);
  if (!melds) {                                   // seven pairs
    const pairs = c.filter(x => x >= 2).length; best = Math.min(best, 6 - pairs);
    const orph = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];   // thirteen orphans
    best = Math.min(best, 13 - orph.filter(t => c[t]).length - (orph.some(t => c[t] >= 2) ? 1 : 0));
  }
  return best;
}
function decompositions(c) {                      // every way to read 14 concealed tiles as sets + a pair
  const out = [], sets = [];
  const go = (i, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { if (pair != null) out.push({ pair, sets: sets.slice() }); return; }
    if (pair == null && c[i] >= 2) { c[i] -= 2; go(i, i); c[i] += 2; }
    if (c[i] >= 3) { c[i] -= 3; sets.push({ k: 'pung', t: i }); go(i, pair); sets.pop(); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ k: 'chow', t: i }); go(i, pair); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  };
  go(0, null);
  return out;
}
function special(c) {
  if (c.filter(x => x === 2).length === 7) return 'seven';
  const orph = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  if (orph.every(t => c[t] >= 1) && orph.reduce((a, t) => a + c[t], 0) === 14) return 'orphans';
  return null;
}
// the best score a finished hand can make. tiles: concealed ids incl. the winning tile
function score(st, s, tiles, selfDraw) {
  const melds = st.melds[s], c = counts(tiles), concealed = melds.every(m => !m.open);
  const sw = 27 + seatWind(st, s), rw = 27 + st.round, all = [...tiles, ...melds.flatMap(m => m.tiles)].map(ty);
  const suits = new Set(all.filter(isSuit).map(suitOf)), honors = all.some(isHonor);
  const base = [];
  if (selfDraw) base.push(['Self-drawn', 1]);
  if (concealed) base.push(['Concealed hand', 1]);
  if (suits.size === 1 && !honors) base.push(['Full flush', 6]); else if (suits.size === 1 && honors) base.push(['Half flush', 3]); else if (!suits.size) base.push(['All honours', 10]);
  const sp = melds.length ? null : special(c);
  if (sp === 'orphans') return { fan: 13, why: [['Thirteen Orphans', 13]] };
  let best = null;
  const reads = decompositions(c.slice()).map(d => ({ sets: [...melds.map(m => ({ k: m.kind === 'chow' ? 'chow' : 'pung', t: ty(m.tiles[0]) })), ...d.sets], pair: d.pair }));
  for (const r of reads) {
    const why = base.slice();
    const pungs = r.sets.filter(x => x.k === 'pung');
    if (pungs.length === 4) why.push(['All pungs', 3]);
    if (r.sets.every(x => x.k === 'chow') && !(r.pair >= 31 || r.pair === sw || r.pair === rw)) why.push(['All chows', 1]);
    for (const p of pungs) { if (p.t >= 31) why.push([`${tname(p.t)} pung`, 1]); if (p.t === sw) why.push(['Your seat wind', 1]); if (p.t === rw) why.push(['Round wind', 1]); }
    const fan = why.reduce((a, x) => a + x[1], 0);
    if (!best || fan > best.fan) best = { fan, why };
  }
  if (sp === 'seven') { const why = [...base, ['Seven pairs', 4]]; const fan = why.reduce((a, x) => a + x[1], 0); if (!best || fan > best.fan) best = { fan, why }; }
  if (!best) return null;
  if (!best.why.length) best.why.push(['Chicken hand', 0]);
  return best;
}
const isWin = (st, s, tiles) => shanten(counts(tiles), st.melds[s].length) === -1 && !!score(st, s, tiles, false);
const pointsFor = fan => 2 ** Math.min(Math.max(fan, 1), 8);        // 1 fan = 2 points … 8+ fan = 256

// ---------- the game ----------
function deal(st) {
  const wall = shuffle([...Array(136).keys()]);
  st.hands = st.p.map(() => sortHand(wall.splice(0, 13)));
  st.melds = st.p.map(() => []); st.river = st.p.map(() => []);
  st.wall = wall; st.turn = st.dealer; st.phase = 'discard'; st.last = null; st.claim = null; st.result = null; st.drawn = null;
  draw(st, st.dealer);
  say(st, `Hand ${st.handNo + 1}: ${st.p[st.dealer].name} deals (${WIND[st.round]} round)`);
}
function draw(st, s, fromBack) {
  if (st.wall.length <= 14) return endHand(st, null);           // the last 14 tiles are the dead wall
  const id = fromBack ? st.wall.pop() : st.wall.shift();
  st.hands[s].push(id); st.drawn = id; st.turn = s; st.phase = 'discard';
}
function endHand(st, win) {
  st.phase = 'scored'; st.claim = null;
  if (!win) { st.result = { draw: true }; say(st, 'The wall ran out: a drawn hand'); }
  else {
    const { s, from, sc } = win, v = pointsFor(sc.fan), pay = st.p.map(() => 0);
    if (from == null) st.p.forEach((_, o) => { if (o !== s) { pay[o] -= v; pay[s] += v; } });
    else { pay[from] -= 2 * v; pay[s] += 2 * v; }
    pay.forEach((x, o) => st.scores[o] += x);
    st.result = { s, from, fan: sc.fan, why: sc.why, pay, hand: sortHand(st.hands[s].slice()), melds: st.melds[s] };
    say(st, `${st.p[s].name} wins with ${sc.fan} fan${from == null ? ' (self-drawn)' : ` off ${st.p[from].name}`}`);
  }
  st.handNo++;
  if (st.handNo >= st.handsTotal) {
    const top = Math.max(...st.scores); st.done = { w: st.scores.map((x, i) => x === top ? i : -1).filter(i => i >= 0) };
    say(st, `Game over: ${st.done.w.map(i => st.p[i].name).join(' & ')} wins`);
  }
}
function afterDiscard(st, s, id) {
  // who could use this tile?
  const t = ty(id), opts = {};
  for (let k = 1; k < 4; k++) {
    const o = (s + k) % 4, hd = st.hands[o], c = counts(hd), o2 = [];
    if (isWin(st, o, [...hd, id])) o2.push('win');
    if (c[t] >= 2) o2.push('pung'); if (c[t] >= 3) o2.push('kong');
    if (k === 1 && chows(hd, t).length) o2.push('chow');
    if (o2.length) opts[o] = o2;
  }
  if (!Object.keys(opts).length) return draw(st, (s + 1) % 4);
  st.phase = 'claim'; st.claim = { id, from: s, opts, says: {} };
}
function chows(hd, t) {                            // the pairs of tiles in hand that make a run with t
  if (!isSuit(t)) return [];
  const c = counts(hd), out = [];
  for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
    const x = t + a, y = t + b;
    if (x < 0 || y > 26 || suitOf(x) !== suitOf(t) || suitOf(y) !== suitOf(t)) continue;
    if (c[x] && c[y]) out.push([hd.find(i => ty(i) === x), hd.find(i => ty(i) === y)]);
  }
  return out;
}
function resolveClaims(st) {
  const { id, from, says } = st.claim, order = [1, 2, 3].map(k => (from + k) % 4);
  const pick = kind => order.find(o => says[o]?.type === kind);
  let w = pick('win');
  if (w != null) { const tiles = [...st.hands[w], id]; st.hands[w] = tiles; return endHand(st, { s: w, from, sc: score(st, w, tiles, false) }); }
  const take = (o, kind, use) => {
    st.river[from] = st.river[from].filter(x => x !== id);
    st.hands[o] = st.hands[o].filter(x => !use.includes(x));
    st.melds[o].push({ kind, tiles: sortHand([...use, id]), open: true, from });
    st.claim = null; st.turn = o; st.drawn = null;
    say(st, `${st.p[o].name} claims ${kind} of ${tname(ty(id))}`);
    if (kind === 'kong') draw(st, o, true); else st.phase = 'discard';
  };
  const k = pick('kong'); if (k != null) return take(k, 'kong', st.hands[k].filter(x => ty(x) === ty(id)).slice(0, 3));
  const p = pick('pung'); if (p != null) return take(p, 'pung', st.hands[p].filter(x => ty(x) === ty(id)).slice(0, 2));
  const c = pick('chow'); if (c != null) return take(c, 'chow', says[c].use);
  st.claim = null; draw(st, (from + 1) % 4);
}

export default {
  meta: { levels: true, id: 'mahjong', name: 'Mahjong', min: 4, max: 4, wide: true, botDelay: 700,
    blurb: 'Hong Kong style: draw, discard, claim, and build four sets and a pair.',
    rules: `Each player holds 13 tiles. On your turn you draw one, then discard one. Your goal is a winning hand of <b>14 tiles: four sets and a pair</b>. A set is a <b>pung</b> (three alike) or a <b>chow</b> (a run of three in one suit, like 3-4-5 Bamboo). A <b>kong</b> (four alike) counts as a set and gives you an extra draw.<br><br>
      When someone discards, you can grab it: <b>Pung</b> or <b>Kong</b> any time, <b>Chow</b> only off the player right before you, and <b>Win</b> beats everything. Claimed sets sit face up. Seven pairs and Thirteen Orphans (one of every 1, 9, wind and dragon, plus a pair) also win.<br><br>
      <b>Scoring (fan):</b> self-drawn +1, fully concealed hand +1, all chows +1, each dragon pung +1, a pung of your seat wind or the round wind +1, all pungs +3, half flush (one suit plus honours) +3, full flush +6, seven pairs +4, all honours +10, Thirteen Orphans 13. Points double with each fan. Self-drawn: everyone pays you. Win off a discard: whoever discarded pays double.`,
    options: [{ key: 'hands', label: 'Length', def: 4, choices: [['4 hands', 4], ['8 hands', 8], ['16 hands', 16]] }] },
  setup(p, o = {}) {
    const st = { p, scores: p.map(() => 0), dealer: 0, round: 0, handNo: 0, handsTotal: o.hands || 4, log: [], done: null };
    deal(st);
    return st;
  },
  view(st, seat) {
    return { ...st, wall: st.wall.length, hands: st.hands.map((hd, i) => i === seat || st.phase === 'scored' ? hd : hd.length),
      drawn: st.turn === seat ? st.drawn : null, claim: st.claim ? { ...st.claim, opts: { [seat]: st.claim.opts[seat] }, says: Object.keys(st.claim.says).map(Number) } : null };
  },
  turn: st => st.done || st.phase === 'scored' ? humanSeats(st) : st.phase === 'claim' ? Object.keys(st.claim.opts).map(Number).filter(o => !st.claim.says[o]) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'scored') {
      if (a.type !== 'next') fail('Hand over');
      st.dealer = (st.dealer + 1) % 4; if (st.dealer === 0) st.round = (st.round + 1) % 4;
      deal(st); return;
    }
    if (st.phase === 'claim') {
      const opts = st.claim.opts[seat]; if (!opts) fail('Nothing to claim');
      if (st.claim.says[seat]) fail('Already answered');
      if (a.type === 'pass') st.claim.says[seat] = { type: 'pass' };
      else if (!opts.includes(a.type)) fail(`You can't ${a.type} that tile`);
      else if (a.type === 'chow') {
        const ok = chows(st.hands[seat], ty(st.claim.id)).find(pr => a.use && pr.every(x => a.use.includes(x)) && a.use.length === 2) || (!a.use && chows(st.hands[seat], ty(st.claim.id))[0]);
        if (!ok) fail('Pick two tiles that make a run with it');
        st.claim.says[seat] = { type: 'chow', use: ok };
      } else st.claim.says[seat] = { type: a.type };
      if (Object.keys(st.claim.opts).every(o => st.claim.says[o])) resolveClaims(st);
      return;
    }
    if (seat !== st.turn || st.phase !== 'discard') fail('Not your turn');
    const hd = st.hands[seat];
    if (a.type === 'tsumo') {
      if (!isWin(st, seat, hd)) fail('That isn\'t a winning hand yet');
      return endHand(st, { s: seat, from: null, sc: score(st, seat, hd, true) });
    }
    if (a.type === 'kong') {
      const t = a.t, c = counts(hd);
      const add = st.melds[seat].find(m => m.kind === 'pung' && ty(m.tiles[0]) === t);
      if (c[t] === 4) { const four = hd.filter(x => ty(x) === t); st.hands[seat] = hd.filter(x => ty(x) !== t); st.melds[seat].push({ kind: 'kong', tiles: four, open: false }); }
      else if (add && c[t] >= 1) { const id = hd.find(x => ty(x) === t); st.hands[seat] = hd.filter(x => x !== id); add.kind = 'kong'; add.tiles = sortHand([...add.tiles, id]); }
      else fail('No kong there');
      say(st, `${st.p[seat].name} declares a kong of ${tname(t)}`);
      return draw(st, seat, true);
    }
    if (a.type === 'discard') {
      if (!hd.includes(a.id)) fail('You don\'t have that tile');
      st.hands[seat] = sortHand(hd.filter(x => x !== a.id)); st.river[seat].push(a.id); st.last = { id: a.id, from: seat }; st.drawn = null;
      return afterDiscard(st, seat, a.id);
    }
    fail('Unknown move');
  },
  // levels: Easy throws at random, Normal is sloppy, Hard is the old bot, Expert also plays safe tiles,
  // Godlike sees every hand and never throws a tile someone else could win on
  bot(st, seat) {
    const lv = st.p[seat].level || 2, a = think(st, seat);
    if (a.type === 'discard') {
      const hd = st.hands[seat];
      if (lv === 1) return { type: 'discard', id: hd[Math.floor(Math.random() * hd.length)] };
      if (lv === 2 && Math.random() < 0.3) return { type: 'discard', id: hd[Math.floor(Math.random() * hd.length)] };
      if (lv >= 4) return { type: 'discard', id: safeDiscard(st, seat, lv === 5) };
    }
    if (lv === 1 && st.phase === 'claim' && a.type !== 'pass' && Math.random() < 0.5) return { type: 'pass' };
    return a;
  },
  render(el, st, ctx) { renderMahjong(el, st, ctx); },
};

// ---------- bots ----------
// Expert: among the discards that keep the hand just as close to winning, prefer ones already thrown by others (safe),
// and avoid fresh honours late. Godlike: same, but it checks every other hand and never throws a winning tile.
function safeDiscard(st, s, sees) {
  const hd = st.hands[s], m = st.melds[s].length;
  const cand = [...new Set(hd.map(ty))].map(t => { const id = hd.find(x => ty(x) === t); return { id, t, sh: shanten(counts(hd.filter(x => x !== id)), m) }; });
  const bestSh = Math.min(...cand.map(c => c.sh));
  const thrown = new Set(st.river.flatMap((r, i) => i === s ? [] : r.map(ty)));
  const deals = c => sees && st.p.some((_, o) => o !== s && Array.isArray(st.hands[o]) && isWin(st, o, [...st.hands[o], c.id]));
  const pool = cand.filter(c => !deals(c));
  if (sees) {
    // Godlike also reads the wall: its next few draws come every fourth tile (if nobody claims), so it keeps what those draws will complete
    const n = st.p.length, mine = [0, 1, 2].map(k => st.wall[n - 1 + k * n]).filter(x => x != null);
    const ahead = id => { let h = hd.filter(x => x !== id), sh = 9; for (const d of mine) { h = [...h, d]; let bb = 9, keep = h; for (const x of new Set(h.map(ty))) { const y = h.find(z => ty(z) === x), v = shanten(counts(h.filter(z => z !== y)), m); if (v < bb) { bb = v; keep = h.filter(z => z !== y); } } h = keep; sh = bb; } return sh; };
    const scored = (pool.length ? pool : cand).map(c => ({ ...c, v: ahead(c.id) * 10 + c.sh - (thrown.has(c.t) ? 0.5 : 0) })).sort((a, b) => a.v - b.v);
    return scored[0].id;
  }
  const pick = (pool.length ? pool : cand).map(c => ({ ...c, v: (c.sh - bestSh) * 10 - (thrown.has(c.t) ? 3 : 0) + (c.t >= 27 && !thrown.has(c.t) && (st.wall?.length ?? st.wall) < 40 ? 2 : 0) })).sort((a, b) => a.v - b.v)[0];
  return pick.id;
}
function think(st, s) {
  if (st.done || st.phase === 'scored') return { type: 'next' };
  const hd = st.hands[s], m = st.melds[s].length;
  if (st.phase === 'claim') {
    const opts = st.claim.opts[s] || [], id = st.claim.id, t = ty(id);
    if (opts.includes('win')) return { type: 'win' };
    const now = shanten(counts(hd), m);
    const after = (use) => { const left = hd.filter(x => !use.includes(x)); let best = 9; for (const d of left) { const v = shanten(counts(left.filter(x => x !== d)), m + 1); if (v < best) best = v; } return best; };
    const valuable = t >= 31 || t === 27 + seatWind(st, s) || t === 27 + st.round;
    if (opts.includes('kong') && (valuable || after(hd.filter(x => ty(x) === t).slice(0, 3)) <= now)) return { type: 'kong' };
    if (opts.includes('pung')) { const use = hd.filter(x => ty(x) === t).slice(0, 2); if (valuable || after(use) < now) return { type: 'pung' }; }
    if (opts.includes('chow')) for (const use of chows(hd, t)) if (after(use) < now && now <= 3) return { type: 'chow', use };
    return { type: 'pass' };
  }
  if (isWin(st, s, hd)) return { type: 'tsumo' };
  const c = counts(hd);
  for (let t = 0; t < 34; t++) if (c[t] === 4) return { type: 'kong', t };
  for (const md of st.melds[s]) if (md.kind === 'pung' && c[ty(md.tiles[0])]) return { type: 'kong', t: ty(md.tiles[0]) };
  // discard the tile that leaves the best hand; among equals, the loneliest
  const lone = id => { const t = ty(id); let v = (c[t] - 1) * 3; if (isSuit(t)) for (const d of [-2, -1, 1, 2]) { const u = t + d; if (u >= 0 && u < 27 && suitOf(u) === suitOf(t)) v += c[u] ? (Math.abs(d) === 1 ? 2 : 1) : 0; } if (t >= 31 || t === 27 + seatWind(st, s) || t === 27 + st.round) v += c[t] >= 2 ? 2 : 0; return v - (isTerm(t) ? 0.5 : 0); };
  let best = null, bv = Infinity;
  const tried = new Set();
  for (const id of hd) {
    if (tried.has(ty(id))) continue; tried.add(ty(id));
    const v = shanten(counts(hd.filter(x => x !== id)), m) * 10 + lone(id);
    if (v < bv) { bv = v; best = id; }
  }
  return { type: 'discard', id: best };
}

// ---------- tiles ----------
const NUM_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const DOTS = { 1: [[15, 20]], 2: [[15, 11], [15, 29]], 3: [[8, 9], [15, 20], [22, 31]], 4: [[9, 11], [21, 11], [9, 29], [21, 29]], 5: [[9, 10], [21, 10], [15, 20], [9, 30], [21, 30]],
  6: [[9, 9], [21, 9], [9, 20], [21, 20], [9, 31], [21, 31]], 7: [[7, 7], [15, 11], [23, 15], [9, 25], [21, 25], [9, 33], [21, 33]],
  8: [[9, 6], [21, 6], [9, 15], [21, 15], [9, 25], [21, 25], [9, 34], [21, 34]], 9: [[7, 8], [15, 8], [23, 8], [7, 20], [15, 20], [23, 20], [7, 32], [15, 32], [23, 32]] };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); kids.flat().forEach(k => k != null && e.append(k)); return e; };
function face(t) {
  const s = sv('svg', { viewBox: '0 0 30 40', class: 'mj-face', 'aria-hidden': 'true' });
  if (t < 9) { const n = num(t); for (const [x, y] of DOTS[n]) { const big = n === 1 ? 9 : n <= 4 ? 5.2 : 4; const col = n === 1 ? '#c2410c' : (x + y + n) % 3 === 0 ? '#b91c1c' : (x + y) % 2 ? '#1d4ed8' : '#15803d'; s.append(sv('circle', { cx: x, cy: y, r: big, fill: 'none', stroke: col, 'stroke-width': n === 1 ? 3 : 1.8 }), sv('circle', { cx: x, cy: y, r: big * .38, fill: col })); } }
  else if (t < 18) {
    const n = num(t);
    if (n === 1) { s.append(sv('path', { d: 'M15 5c4 4 6 9 4 15 3 1 5 4 5 8-3-1-6-1-9 1-3-2-6-2-9-1 0-4 2-7 5-8-2-6 0-11 4-15z', fill: '#15803d' }), sv('circle', { cx: 15, cy: 13, r: 2.2, fill: '#b91c1c' }), sv('path', { d: 'M15 29v7', stroke: '#15803d', 'stroke-width': 2 })); }
    else {
      const cols = n <= 3 ? [n] : n <= 6 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [3, 3, n - 6].filter(Boolean);
      const rows = cols.length, rh = 34 / rows;
      cols.forEach((k, r) => { for (let j = 0; j < k; j++) { const x = 15 + (j - (k - 1) / 2) * 7.5, y0 = 3 + r * rh + 1, y1 = y0 + rh - 2, col = (n === 5 && r === 0 && j === 1) || (n === 9 && r === 1) ? '#b91c1c' : '#15803d';
        s.append(sv('rect', { x: x - 2, y: y0, width: 4, height: y1 - y0, rx: 1.6, fill: col }), sv('rect', { x: x - 2.6, y: (y0 + y1) / 2 - .8, width: 5.2, height: 1.6, fill: '#fef3c7' })); } });
    }
  } else if (t < 27) { s.append(sv('text', { x: 15, y: 17, 'text-anchor': 'middle', class: 'mj-cn' }, NUM_CN[num(t) - 1]), sv('text', { x: 15, y: 36, 'text-anchor': 'middle', class: 'mj-cn red' }, '萬')); }
  else if (t < 31) s.append(sv('text', { x: 15, y: 28, 'text-anchor': 'middle', class: 'mj-cn big blue' }, '東南西北'[t - 27]));
  else if (t === 31) s.append(sv('text', { x: 15, y: 28, 'text-anchor': 'middle', class: 'mj-cn big red' }, '中'));
  else if (t === 32) s.append(sv('text', { x: 15, y: 28, 'text-anchor': 'middle', class: 'mj-cn big green' }, '發'));
  else s.append(sv('rect', { x: 6, y: 7, width: 18, height: 26, rx: 2, fill: 'none', stroke: '#1d4ed8', 'stroke-width': 2.4 }), sv('rect', { x: 9.5, y: 10.5, width: 11, height: 19, rx: 1, fill: 'none', stroke: '#1d4ed8', 'stroke-width': 1 }));
  return s;
}
const corner = t => t < 27 ? String(num(t)) : t < 31 ? 'ESWN'[t - 27] : '';
function tileEl(id, o = {}) {
  if (id == null) return h('div', { class: 'mj-tile back' + (o.small ? ' small' : '') + (o.tiny ? ' tiny' : '') });
  const t = ty(id);
  return h('div', { class: ['mj-tile', o.small ? 'small' : '', o.tiny ? 'tiny' : '', o.sel ? 'sel' : '', o.hot ? 'hot' : '', o.onclick ? 'click' : '', o.gap ? 'gap' : ''].filter(Boolean).join(' '), title: tname(t), 'data-k': o.k === undefined ? `mj-${id}` : o.k, onclick: o.onclick || null, role: o.onclick ? 'button' : null, 'aria-label': tname(t) },
    face(t), corner(t) ? h('i', null, corner(t)) : null);
}

// ---------- drawing ----------
function renderMahjong(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store.mj ||= { sel: null });
  const myHand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
  const myTurn = !st.done && st.phase === 'discard' && st.turn === me;
  const myClaim = st.phase === 'claim' && st.claim?.opts?.[me] && !st.claim.says.includes(me) ? st.claim.opts[me] : null;
  if (st.last && S.heard !== `${st.handNo}:${st.river.flat().length}`) { S.heard = `${st.handNo}:${st.river.flat().length}`; sfx('domino'); }
  const rel = s => (s - me + 4) % 4;               // 0 me, 1 right, 2 across, 3 left
  const meldEl = (md, small = true, anim = true) => h('div', { class: 'mj-meld' + (md.open ? '' : ' closed') }, md.tiles.map((id, k) => !md.open && md.kind === 'kong' && (k === 0 || k === 3) ? tileEl(null, { small }) : tileEl(id, { small, k: anim ? `mjm-${id}` : null })));
  const seatBox = s => {
    const hd = st.hands[s], n = Array.isArray(hd) ? hd.length : hd, w = seatWind(st, s);
    return h('div', { class: `mj-seat r${rel(s)}` + (st.turn === s && st.phase !== 'scored' ? ' on' : '') },
      h('div', { class: 'mj-who' }, h('i', { class: 'mj-wind' + (w === 0 ? ' dealer' : '') }, '東南西北'[w]), h('b', null, s === me ? 'You' : st.p[s].name), h('span', null, `${st.scores[s] >= 0 ? '+' : ''}${st.scores[s]}`)),
      s !== me ? h('div', { class: 'mj-backs' }, Array.from({ length: Math.min(n, 14) }, () => tileEl(null, { tiny: true }))) : null,
      st.melds[s].length ? h('div', { class: 'mj-melds' }, st.melds[s].map(md => meldEl(md))) : null,
      h('div', { class: 'mj-river' }, st.river[s].map(id => tileEl(id, { tiny: true, hot: st.last?.id === id && st.phase === 'claim', k: `mjr-${id}` }))));
  };
  const status = st.done ? `${st.done.w.map(i => i === me ? 'You' : st.p[i].name).join(' & ')} win${st.done.w.length === 1 && st.done.w[0] !== me ? 's' : ''} the game!`
    : st.phase === 'scored' ? (st.result.draw ? 'Drawn hand: the wall ran out' : `${st.result.s === me ? 'You win' : st.p[st.result.s].name + ' wins'} the hand`)
    : myClaim ? `${st.p[st.claim.from].name} discarded ${tname(ty(st.claim.id))}`
    : myTurn ? 'Your turn: tap a tile to discard it' : st.phase === 'claim' ? 'Waiting for claims…' : `${st.p[st.turn].name} is thinking…`;
  const top = h('div', { class: 'mj-top' }, h('span', null, `${WIND[st.round]} round · hand ${Math.min(st.handNo + 1, st.handsTotal)} of ${st.handsTotal}`), h('span', null, `Wall ${st.wall}`));
  const table = h('div', { class: 'mj-table' }, [2, 3, 1].map(r => seatBox((me + r) % 4)), h('div', { class: 'mj-center' },
    st.last && st.phase === 'claim' ? h('div', { class: 'mj-offer' }, h('small', null, `${st.p[st.claim.from].name} discards`), tileEl(st.claim.id, { k: `mjo-${st.claim.id}` })) : h('div', { class: 'mj-status-mini' }, status)));
  // my area
  const actions = h('div', { class: 'mj-actions' });
  if (myClaim) {
    if (myClaim.includes('win')) actions.append(btn('Win!', () => ctx.send({ type: 'win' }), 'primary'));
    if (myClaim.includes('kong')) actions.append(btn('Kong', () => ctx.send({ type: 'kong' }), 'ghost'));
    if (myClaim.includes('pung')) actions.append(btn('Pung', () => ctx.send({ type: 'pung' }), 'ghost'));
    if (myClaim.includes('chow')) for (const use of chows(myHand, ty(st.claim.id))) actions.append(btn(`Chow ${[...use.map(ty), ty(st.claim.id)].sort((a, b) => a - b).map(num).join('-')}`, () => ctx.send({ type: 'chow', use }), 'ghost'));
    actions.append(btn('Pass', () => ctx.send({ type: 'pass' }), 'ghost'));
  }
  if (myTurn) {
    if (isWin(st, me, myHand)) actions.append(btn('Win! (self-drawn)', () => ctx.send({ type: 'tsumo' }), 'primary'));
    const c = counts(myHand);
    for (let t = 0; t < 34; t++) if (c[t] === 4) actions.append(btn(`Kong ${tname(t)}`, () => ctx.send({ type: 'kong', t }), 'ghost'));
    for (const md of st.melds[me]) if (md.kind === 'pung' && c[ty(md.tiles[0])]) actions.append(btn(`Add to kong`, () => ctx.send({ type: 'kong', t: ty(md.tiles[0]) }), 'ghost'));
    if (S.sel != null && myHand.includes(S.sel)) actions.append(btn(`Discard ${tname(ty(S.sel))}`, () => { const id = S.sel; S.sel = null; ctx.send({ type: 'discard', id }); }, 'primary'));
  }
  const drawn = myTurn ? st.drawn : null;
  const handTiles = myHand.filter(id => id !== drawn).sort((a, b) => a - b);
  const pick = id => () => { if (S.sel === id) { S.sel = null; ctx.send({ type: 'discard', id }); } else { S.sel = id; ctx.rerender(); } };
  const hand = h('div', { class: 'mj-hand' }, handTiles.map(id => tileEl(id, { sel: S.sel === id, onclick: myTurn ? pick(id) : null })),
    drawn != null && myHand.includes(drawn) ? tileEl(drawn, { sel: S.sel === drawn, onclick: pick(drawn), gap: true }) : null);
  const mine = h('div', { class: 'mj-mine' + (myTurn || myClaim ? ' on' : '') },
    h('div', { class: 'mj-status' }, status),
    actions,
    st.melds[me].length ? h('div', { class: 'mj-melds mine' }, st.melds[me].map(md => meldEl(md, false))) : null,
    hand,
    h('div', { class: 'mj-who mine' }, h('i', { class: 'mj-wind' + (seatWind(st, me) === 0 ? ' dealer' : '') }, '東南西北'[seatWind(st, me)]), h('b', null, `You · ${WIND[seatWind(st, me)]} seat`), h('span', null, `${st.scores[me] >= 0 ? '+' : ''}${st.scores[me]}`)),
    h('div', { class: 'mj-river mine' }, st.river[me].map(id => tileEl(id, { tiny: true, k: `mjr-${id}` }))));
  el.append(h('div', { class: 'mj-wrap' }, top, table, mine));
  // the hand's result
  if (st.phase === 'scored' || st.done) {
    const R = st.result;
    const box = h('div', { class: 'mj-result' },
      R?.draw ? h('div', { class: 'mj-rhead' }, 'Drawn hand') : R ? [h('div', { class: 'mj-rhead' }, `${R.s === me ? 'You' : st.p[R.s].name} win${R.s === me ? '' : 's'}: ${R.fan} fan`),
        h('div', { class: 'mj-hand small' }, R.hand.map(id => tileEl(id, { small: true, k: null })), R.melds.map(md => meldEl(md, true, false))),
        h('ul', null, R.why.map(([n, f]) => h('li', null, `${n}`, h('b', null, `+${f}`)))),
        h('div', { class: 'mj-pay' }, st.p.map((pl, s) => h('span', { class: R.pay[s] > 0 ? 'up' : R.pay[s] < 0 ? 'down' : '' }, `${s === me ? 'You' : pl.name} ${R.pay[s] > 0 ? '+' : ''}${R.pay[s]}`)))] : null,
      st.done ? h('p', null, h('b', null, status)) : btn('Next hand', () => ctx.send({ type: 'next' }), 'primary'));
    el.append(box);
  }
  el.append(logEl(st.log));
}
