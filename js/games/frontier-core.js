// Frontier rules and bots, no screen. Settle a wild island: trails, camps and lodges, five goods, trading, expedition
// cards and a hungry bear. The board's geometry (tiles, corners, edges) is worked out once per size and never stored in
// the game's state; the state only holds what is on it.
import { fail, say, shuffle, rnd } from '../engine.js';

export const GOODS = ['timber', 'stone', 'fish', 'berries', 'gold'], GNAME = ['Timber', 'Stone', 'Fish', 'Berries', 'Gold'], BARREN = 5;
export const COST = { trail: [1, 1, 0, 0, 0], camp: [1, 1, 1, 1, 0], lodge: [0, 0, 0, 2, 3], card: [0, 0, 1, 1, 1] };
export const LIMIT = { trail: 15, camp: 5, lodge: 4 };
export const CARDS = {
  ranger: { name: 'Ranger', text: 'Move the bear and take a good from someone beside it.' },
  blazer: { name: 'Trailblazer', text: 'Build two trails for free.' },
  windfall: { name: 'Windfall', text: 'Take any two goods from the supply.' },
  haul: { name: 'Big Haul', text: 'Name a good. Everyone hands you all of theirs.' },
  landmark: { name: 'Landmark', text: 'Worth 1 point. Stays secret until you win.' },
};
export const pips = n => n ? 6 - Math.abs(7 - n) : 0;
const sum = a => a.reduce((x, y) => x + y, 0), zero = () => [0, 0, 0, 0, 0];
export const canPay = (hand, cost) => cost.every((c, i) => hand[i] >= c);

// ---------- the board ----------
const ROWS = { small: [3, 4, 5, 4, 3], big: [3, 4, 5, 6, 5, 4, 3] }, GEO = {};
export function geo(size) {
  if (GEO[size]) return GEO[size];
  const rows = ROWS[size], W = Math.sqrt(3), tiles = [], nodes = [], edges = [], nk = new Map(), ek = new Map(), mid = (rows.length - 1) / 2;
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) tiles.push({ x: (i - (n - 1) / 2) * W, y: (r - mid) * 1.5, nodes: [], edges: [] }); });
  tiles.forEach((t, ti) => {
    for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 90), x = t.x + Math.cos(a), y = t.y + Math.sin(a), key = `${Math.round(x * 50)},${Math.round(y * 50)}`; let n = nk.get(key); if (n == null) { nk.set(key, n = nodes.length); nodes.push({ x, y, tiles: [], near: [], edges: [], port: -1 }); } t.nodes.push(n); nodes[n].tiles.push(ti); }
    for (let k = 0; k < 6; k++) { const a = t.nodes[k], b = t.nodes[(k + 1) % 6], key = a < b ? `${a}-${b}` : `${b}-${a}`; let e = ek.get(key); if (e == null) { ek.set(key, e = edges.length); edges.push({ a, b, tiles: [] }); nodes[a].near.push(b); nodes[b].near.push(a); nodes[a].edges.push(e); nodes[b].edges.push(e); } edges[e].tiles.push(ti); t.edges.push(e); }
  });
  tiles.forEach((t, i) => { t.near = [...new Set(t.edges.flatMap(e => edges[e].tiles))].filter(j => j !== i); });
  const coast = edges.map((e, i) => i).filter(i => edges[i].tiles.length === 1).sort((p, q) => { const f = i => Math.atan2(nodes[edges[i].a].y + nodes[edges[i].b].y, nodes[edges[i].a].x + nodes[edges[i].b].x); return f(p) - f(q); });
  const np = size === 'big' ? 11 : 9, ports = Array.from({ length: np }, (_, i) => coast[Math.floor(i * coast.length / np)]);
  ports.forEach((e, i) => { nodes[edges[e].a].port = nodes[edges[e].b].port = i; });
  return GEO[size] = { tiles, nodes, edges, coast, ports };
}
export const G = st => geo(st.size);
function deal(size) {
  const g = geo(size), kinds = size === 'big' ? [6, 5, 6, 6, 5, 2] : [4, 3, 4, 4, 3, 1], nums = size === 'big' ? [2, 2, 12, 12, ...[3, 4, 5, 6, 8, 9, 10, 11].flatMap(n => [n, n, n])] : [2, 12, ...[3, 4, 5, 6, 8, 9, 10, 11].flatMap(n => [n, n])];
  let best = null; for (let t = 0; t < 900; t++) {
    const kind = shuffle(kinds.flatMap((n, k) => Array(n).fill(k))), q = shuffle(nums.slice()); let i = 0; const num = kind.map(k => k === BARREN ? 0 : q[i++]); let bad = 0;
    g.tiles.forEach((T, a) => T.near.forEach(b => { if (b < a) return; if (pips(num[a]) === 5 && pips(num[b]) === 5) bad += 10; if (num[a] && num[a] === num[b]) bad += 4; if (kind[a] === kind[b]) bad += 1; }));
    for (let k = 0; k < 5; k++) { const p = sum(kind.map((x, j) => x === k ? pips(num[j]) : 0)) / kinds[k]; bad += Math.abs(p - 3.2) * 3; }
    if (!best || bad < best.bad) best = { bad, kind, num }; if (bad < 7) break;
  }
  const port = shuffle(size === 'big' ? [0, 1, 2, 3, 4, 2, 5, 5, 5, 5, 5] : [0, 1, 2, 3, 4, 5, 5, 5, 5]);
  return { kind: best.kind, num: best.num, port };   // port: 0-4 two for one of that good, 5 three for one of anything
}

export function setup(p, o = {}) {
  const n = p.length, size = n > 4 ? 'big' : 'small', B = deal(size), g = geo(size), first = rnd(n), snake = Array.from({ length: n }, (_, i) => (first + i) % n);
  const deck = shuffle([...Array(size === 'big' ? 20 : 14).fill('ranger'), ...Array(size === 'big' ? 3 : 2).fill('blazer'), ...Array(size === 'big' ? 3 : 2).fill('windfall'), ...Array(size === 'big' ? 3 : 2).fill('haul'), ...Array(5).fill('landmark')]);
  return { p, size, ...B, goal: +o.goal || 10, kind_: o.bear !== 'hungry', bear: B.kind.indexOf(BARREN), own: Array(g.nodes.length).fill(-1), lvl: Array(g.nodes.length).fill(0), trail: Array(g.edges.length).fill(-1),
    hand: p.map(zero), bank: Array(5).fill(size === 'big' ? 24 : 19), deck, cards: p.map(() => []), fresh: p.map(() => []), rangers: p.map(() => 0), longest: -1, wardens: -1,
    phase: 'setup', order: [...snake, ...snake.slice().reverse()], si: 0, node: -1, turn: first, dice: null, rollN: 0, played: false, free: 0, need: p.map(() => 0), offer: null, asked: 0, quiet: p.map(() => 0), turnNo: 0, gain: null, log: [], done: null, stats: p.map(() => ({ got: 0, trades: 0, robbed: 0 })) };
}

// ---------- reading the board ----------
export const count = (st, s, what) => what === 'trail' ? st.trail.filter(o => o === s).length : st.own.reduce((n, o, i) => n + (o === s && st.lvl[i] === (what === 'lodge' ? 2 : 1) ? 1 : 0), 0);
export const openNode = (st, n) => st.own[n] < 0 && G(st).nodes[n].near.every(m => st.own[m] < 0);
export function campSpots(st, s, free = false) { const g = G(st); return g.nodes.map((_, i) => i).filter(i => openNode(st, i) && (free || g.nodes[i].edges.some(e => st.trail[e] === s))); }
export const lodgeSpots = (st, s) => st.own.map((o, i) => o === s && st.lvl[i] === 1 ? i : -1).filter(i => i >= 0);
export function trailSpots(st, s) {
  const g = G(st); if (st.phase === 'setup') return g.nodes[st.node].edges.filter(e => st.trail[e] < 0);
  return g.edges.map((_, i) => i).filter(i => st.trail[i] < 0 && [g.edges[i].a, g.edges[i].b].some(n => st.own[n] === s || (st.own[n] < 0 && g.nodes[n].edges.some(e => st.trail[e] === s))));
}
export function rates(st, s) { const r = [4, 4, 4, 4, 4]; st.own.forEach((o, i) => { const p = G(st).nodes[i].port; if (o !== s || p < 0) return; const k = st.port[p]; if (k === 5) for (let j = 0; j < 5; j++) r[j] = Math.min(r[j], 3); else r[k] = 2; }); return r; }
export function trailLength(st, s) {
  const g = G(st), mine = g.edges.map((_, i) => i).filter(i => st.trail[i] === s), used = new Set(); let best = 0;
  const walk = (n, len) => { best = Math.max(best, len); if (len && st.own[n] >= 0 && st.own[n] !== s) return; for (const e of g.nodes[n].edges) if (st.trail[e] === s && !used.has(e)) { used.add(e); walk(g.edges[e].a === n ? g.edges[e].b : g.edges[e].a, len + 1); used.delete(e); } };
  for (const e of mine) { walk(g.edges[e].a, 0); walk(g.edges[e].b, 0); } return best;
}
export const openScore = (st, s) => count(st, s, 'camp') + 2 * count(st, s, 'lodge') + (st.longest === s ? 2 : 0) + (st.wardens === s ? 2 : 0);
export const landmarks = (st, s) => [...st.cards[s], ...st.fresh[s]].filter(c => c === 'landmark').length;
export const score = (st, s) => openScore(st, s) + landmarks(st, s);
export const handSize = (st, s) => st.hand[s].reduce ? sum(st.hand[s]) : st.hand[s];
export function victims(st, s, t) { return [...new Set(G(st).tiles[t].nodes.map(n => st.own[n]))].filter(o => o >= 0 && o !== s && handSize(st, o) > 0); }
// with a friendly bear, people still starting out (2 points or fewer) are left alone
export const bearSpots = (st, s) => { const all = st.kind.map((_, i) => i).filter(i => i !== st.bear); if (!st.kind_) return all; const ok = all.filter(i => !G(st).tiles[i].nodes.some(n => st.own[n] >= 0 && st.own[n] !== s && openScore(st, st.own[n]) <= 2)); return ok.length ? ok : all; };

// ---------- playing ----------
const pay = (st, s, c) => c.forEach((n, i) => { st.hand[s][i] -= n; st.bank[i] += n; });
function awards(st) {
  const L = st.p.map((_, i) => trailLength(st, i)), m = Math.max(...L), top = L.map((v, i) => v === m ? i : -1).filter(i => i >= 0), was = st.longest; st.len = L;
  if (m < 5) st.longest = -1; else if (!top.includes(st.longest)) st.longest = top.length === 1 ? top[0] : -1; if (st.longest >= 0 && st.longest !== was) say(st, `${st.p[st.longest].name} has the longest trail`);
  const r = Math.max(...st.rangers); if (r >= 3 && (st.wardens < 0 || st.rangers[st.wardens] < r)) { const w = st.rangers.indexOf(r); if (w !== st.wardens) say(st, `${st.p[w].name} is now Head Ranger`); st.wardens = w; }
}
function check(st) { const s = st.turn; if (st.phase === 'setup' || st.done || score(st, s) < st.goal) return; st.done = { w: s, scores: st.p.map((_, i) => score(st, i)), cards: st.p.map((_, i) => landmarks(st, i)) }; st.offer = null; say(st, `${st.p[s].name} wins with ${score(st, s)} points!`); }
function produce(st, n) {
  const want = st.p.map(zero), g = G(st), from = []; st.num.forEach((v, t) => { if (v !== n || t === st.bear) return; g.tiles[t].nodes.forEach(k => { if (st.own[k] >= 0) { want[st.own[k]][st.kind[t]] += st.lvl[k]; from.push([t, st.own[k], st.lvl[k]]); } }); });
  for (let k = 0; k < 5; k++) { const all = sum(want.map(w => w[k])), who = want.filter(w => w[k]).length; if (all > st.bank[k]) { if (who === 1) want.forEach(w => { if (w[k]) w[k] = st.bank[k]; }); else want.forEach(w => { w[k] = 0; }); } }
  want.forEach((w, s) => w.forEach((v, k) => { st.hand[s][k] += v; st.bank[k] -= v; st.stats[s].got += v; })); st.gain = { n: st.rollN, want, from };
  const t = want.map((w, s) => sum(w) ? `${st.p[s].name} ${w.map((v, k) => v ? `${v} ${GNAME[k].toLowerCase()}` : '').filter(Boolean).join(', ')}` : '').filter(Boolean); say(st, `Rolled ${n}${t.length ? ': ' + t.join('; ') : ', nothing for anyone'}`);
}
function rob(st, s, o) { if (o == null || o < 0) return; const pool = st.hand[o].flatMap((n, k) => Array(n).fill(k)); if (!pool.length) return; const k = pool[rnd(pool.length)]; st.hand[o][k]--; st.hand[s][k]++; st.stats[o].robbed++; st.took = { by: s, from: o, k, n: st.rollN }; say(st, `${st.p[s].name} takes a good from ${st.p[o].name}`); }
const goods = a => Array.isArray(a) && a.length === 5 && a.every(v => Number.isInteger(v) && v >= 0 && v <= 20);
const list = a => a.map((v, k) => v ? `${v} ${GNAME[k].toLowerCase()}` : '').filter(Boolean).join(' + ') || 'nothing';
function swap(st, a, b, give, get) { if (!canPay(st.hand[a], give) || !canPay(st.hand[b], get)) fail('Someone no longer has those goods'); for (let k = 0; k < 5; k++) { st.hand[a][k] += get[k] - give[k]; st.hand[b][k] += give[k] - get[k]; } st.stats[a].trades++; st.stats[b].trades++; say(st, `${st.p[a].name} swaps ${list(give)} for ${list(get)} with ${st.p[b].name}`); st.offer = null; }

export function turn(st) {
  if (st.done) return []; if (st.phase === 'setup') return [st.order[st.si]]; if (st.phase === 'discard') return st.need.map((n, i) => n ? i : -1).filter(i => i >= 0);
  if (st.offer) { const w = st.offer.ans.map((a, i) => a === null && i !== st.offer.from ? i : -1).filter(i => i >= 0); return w.length ? w : [st.offer.from]; /* whoever made it can still take it back meanwhile */ } return [st.turn];
}
export function act(st, s, a) {
  if (st.done) fail('The game is over'); const g = G(st), me = st.p[s]?.name, t = a?.type;
  if (st.phase === 'setup') {
    if (s !== st.order[st.si]) fail('Not your turn');
    if (st.node < 0) { if (t !== 'camp' || !Number.isInteger(a.at) || !(a.at in st.own) || !openNode(st, a.at)) fail('Camps need an empty corner, two steps from any other'); st.own[a.at] = s; st.lvl[a.at] = 1; st.node = a.at; st.last = { k: 'camp', at: a.at };
      if (st.si >= st.p.length) { const w = zero(); g.nodes[a.at].tiles.forEach(i => { if (st.kind[i] !== BARREN) { w[st.kind[i]]++; } }); w.forEach((v, k) => { st.hand[s][k] += v; st.bank[k] -= v; }); say(st, `${me} starts with ${list(w)}`); } return; }
    if (t !== 'trail' || !trailSpots(st, s).includes(a.at)) fail('Lay a trail from the camp you just placed'); st.trail[a.at] = s; st.last = { k: 'trail', at: a.at }; st.node = -1; st.si++;
    if (st.si >= st.order.length) { st.phase = 'roll'; st.turn = st.order[0]; st.turnNo = 1; say(st, `${st.p[st.turn].name} goes first`); } return;
  }
  if (st.phase === 'discard') { if (!st.need[s]) fail('You have nothing to give up'); if (t !== 'discard' || !goods(a.goods) || sum(a.goods) !== st.need[s] || !canPay(st.hand[s], a.goods)) fail(`Give up exactly ${st.need[s]}`); pay(st, s, a.goods); say(st, `The bear eats ${st.need[s]} of ${me}'s goods`); st.need[s] = 0; if (!st.need.some(Boolean)) st.phase = 'bear'; return; }
  if (st.offer) { const o = st.offer;
    if (s !== o.from) { if (t !== 'answer') fail('Answer the trade first'); if (o.ans[s] !== null) fail('You already answered'); if (a.ok) { if (!canPay(st.hand[s], o.get)) fail("You don't have those goods"); o.ans[s] = { ok: 1 }; } else if (a.give) { if (!goods(a.give) || !goods(a.get) || !sum(a.give) || !sum(a.get) || a.give.some((v, k) => v && a.get[k])) fail('That counter-offer makes no sense'); if (!canPay(st.hand[s], a.get)) fail("You don't have those goods"); const same = a.give.every((v, k) => v === o.give[k]) && a.get.every((v, k) => v === o.get[k]); o.ans[s] = same ? { ok: 1 } : { ok: 0, give: a.give, get: a.get }; } else o.ans[s] = { ok: 0 };
      const open = o.ans.some((v, i) => v === null && i !== o.from), yes = o.ans.map((v, i) => v && v.ok ? i : -1).filter(i => i >= 0), counter = o.ans.some(v => v && v.give); if (!open) { if (!yes.length && !counter) { st.offer = null; st.quiet[o.from] = st.turnNo + st.p.length * 2; say(st, `Nobody takes ${st.p[o.from].name}'s trade`); } else if (yes.length === 1 && !counter) swap(st, o.from, yes[0], o.give, o.get); } return; }
    if (t === 'withdraw') { st.offer = null; return; } if (t === 'deal') { const v = o.ans[a.with]; if (!v || !(v.ok || v.give)) fail('They did not agree'); return v.ok ? swap(st, s, a.with, o.give, o.get) : swap(st, s, a.with, v.give, v.get); } fail('Finish the trade first'); }
  if (s !== st.turn) fail('Not your turn');
  if (st.phase === 'bear') { if (t !== 'bear' || !bearSpots(st, s).includes(a.at)) fail('The bear has to move somewhere it is allowed'); const v = victims(st, s, a.at); if (v.length && !v.includes(a.from)) { if (v.length > 1 || a.from != null) fail('Pick who loses a good'); a.from = v[0]; } st.bear = a.at; say(st, `${me} chases the bear away`); rob(st, s, v.length ? a.from : null); st.phase = st.dice ? 'main' : 'roll'; st.last = { k: 'bear', at: a.at }; return check(st); }
  if (t === 'card') {
    const i = st.cards[s].indexOf(a.card); if (i < 0) fail(st.fresh[s].includes(a.card) ? 'New cards wait until your next turn' : "You don't have that card"); if (a.card === 'landmark') fail('Landmarks count by themselves'); if (st.played) fail('One card a turn'); if (st.phase === 'roll' && a.card !== 'ranger') fail('Roll first');
    if (a.card === 'windfall') { if (!goods(a.goods) || sum(a.goods) !== 2) fail('Pick two goods'); if (a.goods.some((v, k) => v > st.bank[k])) fail('The supply is out of that'); a.goods.forEach((v, k) => { st.hand[s][k] += v; st.bank[k] -= v; }); }
    if (a.card === 'haul') { if (!(a.good >= 0 && a.good < 5)) fail('Name a good'); let n = 0; st.hand.forEach((h, o) => { if (o !== s) { n += h[a.good]; h[a.good] = 0; } }); st.hand[s][a.good] += n; say(st, `${me} hauls in ${n} ${GNAME[a.good].toLowerCase()} from everyone`); }
    if (a.card === 'blazer') { st.free = Math.min(2, LIMIT.trail - count(st, s, 'trail'), trailSpots(st, s).length); if (!st.free) fail('No room for a trail'); }
    st.cards[s].splice(i, 1); st.played = true; st.shown = { s, card: a.card, n: (st.shown?.n || 0) + 1 }; say(st, `${me} plays ${CARDS[a.card].name}`); if (a.card === 'ranger') { st.rangers[s]++; awards(st); st.phase = 'bear'; } return check(st);
  }
  if (st.phase === 'roll') { if (t !== 'roll') fail('Roll first'); st.dice = [1 + rnd(6), 1 + rnd(6)]; st.rollN++; const n = st.dice[0] + st.dice[1]; st.gain = null; if (n !== 7) { produce(st, n); st.phase = 'main'; return; } st.need = st.hand.map(h => sum(h) > 7 ? Math.floor(sum(h) / 2) : 0); say(st, 'Rolled 7: the bear is hungry'); st.phase = st.need.some(Boolean) ? 'discard' : 'bear'; return; }
  if (st.free && t === 'trail') { if (!trailSpots(st, s).includes(a.at)) fail('Trails have to connect'); st.trail[a.at] = s; st.last = { k: 'trail', at: a.at }; st.free--; if (st.free && (!trailSpots(st, s).length || count(st, s, 'trail') >= LIMIT.trail)) st.free = 0; awards(st); return check(st); }
  if (st.free) { if (t === 'skip') { st.free = 0; return; } fail('Lay your free trails first'); }
  switch (t) {
    case 'trail': case 'camp': case 'lodge': {
      const spots = t === 'trail' ? trailSpots(st, s) : t === 'camp' ? campSpots(st, s) : lodgeSpots(st, s); if (count(st, s, t) >= LIMIT[t]) fail(`You have no ${t}s left to build`); if (!canPay(st.hand[s], COST[t])) fail(`You can't afford a ${t} yet`); if (!spots.includes(a.at)) fail(t === 'trail' ? 'Trails have to connect' : t === 'camp' ? 'Camps go on your trail, two steps from any other' : 'Lodges replace your own camps');
      pay(st, s, COST[t]); if (t === 'trail') st.trail[a.at] = s; else { st.own[a.at] = s; st.lvl[a.at] = t === 'lodge' ? 2 : 1; } st.last = { k: t, at: a.at }; say(st, `${me} builds a ${t}`); if (t !== 'lodge') awards(st); return check(st); }
    case 'buy': if (!st.deck.length) fail('No expedition cards left'); if (!canPay(st.hand[s], COST.card)) fail("You can't afford a card yet"); pay(st, s, COST.card); st.fresh[s].push(st.deck.pop()); say(st, `${me} buys an expedition card`); return check(st);
    case 'bank': { const r = rates(st, s); if (!(a.give >= 0 && a.give < 5 && a.get >= 0 && a.get < 5) || a.give === a.get) fail('Pick two different goods'); if (st.hand[s][a.give] < r[a.give]) fail(`You need ${r[a.give]} ${GNAME[a.give].toLowerCase()}`); if (!st.bank[a.get]) fail('The supply is out of that'); st.hand[s][a.give] -= r[a.give]; st.bank[a.give] += r[a.give]; st.hand[s][a.get]++; st.bank[a.get]--; say(st, `${me} trades ${r[a.give]} ${GNAME[a.give].toLowerCase()} for 1 ${GNAME[a.get].toLowerCase()}`); return; }
    case 'offer': { if (st.asked >= 6) fail('Enough offers for one turn'); if (!goods(a.give) || !goods(a.get) || !sum(a.give) || !sum(a.get)) fail('Both sides have to give something'); if (a.give.some((v, k) => v && a.get[k])) fail('You can\'t swap a good for itself'); if (!canPay(st.hand[s], a.give)) fail("You don't have those goods"); st.asked++; st.offer = { from: s, give: a.give, get: a.get, ans: st.p.map(() => null) }; say(st, `${me} offers ${list(a.give)} for ${list(a.get)}`); return; }
    case 'end': st.cards[s].push(...st.fresh[s]); st.fresh[s] = []; st.turn = (s + 1) % st.p.length; st.turnNo++; st.phase = 'roll'; st.dice = null; st.played = false; st.asked = 0; st.gain = null; return check(st);
  }
  fail('Not now');
}
// what one seat may see: own hand and cards, only the number of everyone else's
export function view(st, s) {
  const { deck, ...v } = st, hide = !st.done; return { ...v, deckN: deck.length, hand: st.hand.map((h, i) => i === s || !hide ? h : sum(h)), cards: st.cards.map((c, i) => i === s || !hide ? c : c.length), fresh: st.fresh.map((c, i) => i === s || !hide ? c : c.length), took: st.took && (st.took.by === s || st.took.from === s) ? st.took : st.took && { ...st.took, k: -1 }, pts: st.p.map((_, i) => i === s || !hide ? score(st, i) : openScore(st, i)), len: st.p.map((_, i) => trailLength(st, i)) };
}

// ---------- bots ----------
// They look only at what a player could know: the board, their own hand, and how many cards others hold.
const income = (st, s) => { const w = zero(); st.own.forEach((o, n) => { if (o === s) G(st).nodes[n].tiles.forEach(t => { if (st.kind[t] !== BARREN) w[st.kind[t]] += pips(st.num[t]) * st.lvl[n] * (t === st.bear ? 0.4 : 1); }); }); return w; };
const WORTH = [1.05, 1.05, 0.9, 1.15, 1.1];
function nodeWorth(st, s, n, inc) {
  const N = G(st).nodes[n]; let v = 0; const add = zero(); for (const t of N.tiles) if (st.kind[t] !== BARREN) add[st.kind[t]] += pips(st.num[t]); add.forEach((a, k) => { if (a) v += a * WORTH[k] + (inc[k] ? 0 : 2.2 + a * 0.35); });
  if (N.port >= 0) { const p = st.port[N.port]; v += p === 5 ? 1.2 : 0.5 + (inc[p] + add[p]) * 0.35; } return v;
}
// the best corners I could reach, with how many trails each still needs
function targets(st, s, inc, far = 3) {
  const g = G(st), dist = new Map(), q = []; g.nodes.forEach((N, i) => { if ((st.own[i] === s || N.edges.some(e => st.trail[e] === s)) && (st.own[i] < 0 || st.own[i] === s)) { dist.set(i, [0, -1]); q.push(i); } });
  while (q.length) { const i = q.shift(), [d, f] = dist.get(i); if (d >= far || (st.own[i] >= 0 && st.own[i] !== s)) continue; for (const e of g.nodes[i].edges) { if (st.trail[e] >= 0) continue; const j = g.edges[e].a === i ? g.edges[e].b : g.edges[e].a; if (dist.has(j)) continue; dist.set(j, [d + 1, f < 0 ? e : f]); q.push(j); } }
  return [...dist].filter(([i]) => openNode(st, i)).map(([i, [d, e]]) => ({ i, d, e, v: nodeWorth(st, s, i, inc) - d * 2.4 })).sort((a, b) => b.v - a.v);
}
const lack = (hand, c) => c.map((n, k) => Math.max(0, n - hand[k]));
function eta(hand, c, inc, r) { let t = 0; const spare = hand.map((h, k) => Math.max(0, h - c[k])); let swaps = spare.reduce((a, v, k) => a + Math.floor(v / r[k]), 0); lack(hand, c).forEach((n, k) => { while (n > 0 && swaps > 0) { n--; swaps--; } if (n) t += n * 36 / Math.max(1.2, inc[k] * 1 + sum(inc) / 14); }); return t; }
function plan(st, s, L) {
  const inc = income(st, s), hand = st.hand[s], r = rates(st, s), opts = [], pts = score(st, s), T = targets(st, s, inc), now = T.find(t => t.d === 0);
  if (count(st, s, 'camp') < LIMIT.camp && now) opts.push({ k: 'camp', at: now.i, c: COST.camp, w: 13 + now.v });
  const ls = lodgeSpots(st, s).map(n => ({ n, v: sum(G(st).nodes[n].tiles.map(t => pips(st.num[t]))) })).sort((a, b) => b.v - a.v); if (ls.length && count(st, s, 'lodge') < LIMIT.lodge) opts.push({ k: 'lodge', at: ls[0].n, c: COST.lodge, w: 14 + ls[0].v });
  const next = T.find(t => t.d > 0); if (next && count(st, s, 'trail') < LIMIT.trail && count(st, s, 'camp') < LIMIT.camp && (!now || next.v > now.v + 3)) { const c = COST.trail.map(v => v * next.d); opts.push({ k: 'trail', at: next.e, c: COST.trail, full: c.map((v, k) => v + COST.camp[k]), w: 8 + next.v * 0.8 }); }
  if (L >= 3 && count(st, s, 'trail') < LIMIT.trail) { const len = trailLength(st, s), top = Math.max(4, ...st.p.map((_, i) => i === s ? 0 : trailLength(st, i))); if (st.longest !== s && len + 2 > top && len >= 3) { let b = null; for (const e of trailSpots(st, s)) { st.trail[e] = s; const l = trailLength(st, s); st.trail[e] = -1; if (l > len && (!b || l > b.l)) b = { e, l }; } if (b) opts.push({ k: 'trail', at: b.e, c: COST.trail, w: (b.l > top && b.l >= 5 ? 30 : 11) + (pts >= st.goal - 3 ? 10 : 0) }); } }
  if (st.deck.length) opts.push({ k: 'buy', c: COST.card, w: 10 + (st.wardens !== s && st.rangers[s] >= 1 ? 3 : 0) + (pts >= st.goal - 2 ? 5 : 0) + (T.length ? 0 : 5) });
  for (const o of opts) o.t = eta(hand, o.full || o.c, inc, r), o.u = o.w / (o.t + 9); return { opts: opts.sort((a, b) => b.u - a.u), inc, r, T };
}
export function bot(st, s) {
  const L = st.p[s].level || 2, g = G(st), R = Math.random, noise = [0, 9, 4.5, 2, 0.6, 0][L];
  if (st.phase === 'setup') {
    if (st.node < 0) { const inc = income(st, s); return { type: 'camp', at: campSpots(st, s, true).map(i => [i, nodeWorth(st, s, i, inc) + (R() - 0.5) * noise * 1.4]).sort((a, b) => b[1] - a[1])[0][0] }; }
    const inc = income(st, s), out = trailSpots(st, s).map(e => { const E = g.edges[e], j = E.a === st.node ? E.b : E.a; let v = 0; for (const m of g.nodes[j].near) if (m !== st.node && openNode(st, m)) v = Math.max(v, nodeWorth(st, s, m, inc)); return [e, v + (R() - 0.5) * noise]; }).sort((a, b) => b[1] - a[1]); return { type: 'trail', at: out[0][0] };
  }
  const hand = st.hand[s];
  if (st.phase === 'discard') { const goal = L > 1 ? plan(st, s, L).opts[0]?.c || zero() : zero(), h = hand.slice(), d = zero(); for (let n = st.need[s]; n > 0; n--) { let b = -1, bv = -1e9; for (let k = 0; k < 5; k++) { if (!h[k]) continue; const v = (h[k] - goal[k]) * 2 + (L === 1 ? R() * 5 : 0) - WORTH[k]; if (v > bv) { bv = v; b = k; } } h[b]--; d[b]++; } return { type: 'discard', goods: d }; }
  if (st.offer) {
    const o = st.offer; if (s === o.from) { let best = null; o.ans.forEach((v, i) => { if (!v || !(v.ok || v.give)) return; const q = v.ok ? 3 : v.get.every((x, k) => x >= o.get[k]) && sum(v.give) <= sum(o.give) + (L > 3 ? 1 : 0) && canPay(hand, v.give) ? 1 : -1; const u = q - openScore(st, i) * 0.2; if (q > 0 && (!best || u > best.u)) best = { i, u }; }); return best ? { type: 'deal', with: best.i } : { type: 'withdraw' }; }
    if (!canPay(hand, o.get)) return { type: 'answer', ok: false }; if (L === 1) return { type: 'answer', ok: R() < 0.4 }; if (L >= 3 && openScore(st, o.from) >= st.goal - 2) return { type: 'answer', ok: false };
    const P = plan(st, s, L), goal = P.opts[0]; if (!goal) return { type: 'answer', ok: R() < 0.5 }; const c = goal.full || goal.c, after = hand.map((h, k) => h + o.give[k] - o.get[k]), gain = eta(hand, c, P.inc, P.r) - eta(after, c, P.inc, P.r) + (sum(o.give) - sum(o.get)) * 2.5; if (gain > [0, 0, 0, 1.5, 3, 4][L]) return { type: 'answer', ok: true };
    // not good enough as it stands: ask for what would make it worth it
    if (L >= 3 && R() < 0.5) { const want = lack(hand, c).findIndex(Boolean), n = o.from; if (want >= 0 && !o.get[want] && sum(o.get) === 1 && handSize(st, n) > 1 && hand[o.get.findIndex(Boolean)] > c[o.get.findIndex(Boolean)]) { const give = zero(); give[want] = 1; return { type: 'answer', ok: false, give, get: o.get }; } } return { type: 'answer', ok: false };
  }
  if (st.phase === 'bear') { const lead = Math.max(...st.p.map((_, i) => i === s ? 0 : openScore(st, i))), best = bearSpots(st, s).map(t => { let v = 0; for (const n of g.tiles[t].nodes) { const o = st.own[n]; if (o < 0) continue; const w = pips(st.num[t]) * st.lvl[n]; v += o === s ? -w * 2.2 : w * (L > 2 && openScore(st, o) === lead ? 1.7 : 1); } const vs = victims(st, s, t); return [t, v + (vs.length ? 2 : 0) + (R() - 0.5) * noise * 2, vs]; }).sort((a, b) => b[1] - a[1])[0], from = best[2].sort((a, b) => openScore(st, b) * 2 + Math.min(7, handSize(st, b)) - openScore(st, a) * 2 - Math.min(7, handSize(st, a)))[0]; return { type: 'bear', at: best[0], ...(from != null ? { from } : {}) }; }
  const has = c => !st.played && st.cards[s].includes(c), mineBlocked = g.tiles[st.bear].nodes.some(n => st.own[n] === s);
  if (st.phase === 'roll') { if (has('ranger') && L > 1 && (mineBlocked || (L > 2 && st.wardens !== s && st.rangers[s] + 1 > Math.max(2, ...st.rangers)))) return { type: 'card', card: 'ranger' }; return { type: 'roll' }; }
  const P = plan(st, s, L), { opts, r } = P;
  if (st.free) { const o = opts.find(o => o.k === 'trail'), sp = trailSpots(st, s); return { type: 'trail', at: o && sp.includes(o.at) ? o.at : sp[rnd(sp.length)] }; }
  if (L === 1) { for (const o of shuffle(opts)) if (canPay(hand, o.c) && R() < 0.8) return o.k === 'buy' ? { type: 'buy' } : { type: o.k, at: o.at }; const k = hand.findIndex((h, i) => h >= r[i] + 2); if (k >= 0 && R() < 0.7) { const to = hand.indexOf(Math.min(...hand)); if (to !== k && st.bank[to]) return { type: 'bank', give: k, get: to }; } return { type: 'end' }; }
  const goal = opts[0], pts = score(st, s);
  for (const o of opts) if ((o.k === 'camp' || o.k === 'lodge') && pts + 1 >= st.goal && canPay(hand, o.c)) return { type: o.k, at: o.at };
  if (!goal) return { type: 'end' }; const c = goal.c, need = lack(hand, c), missing = sum(need);
  if (has('blazer') && opts.some(o => o.k === 'trail') && trailSpots(st, s).length && count(st, s, 'trail') < LIMIT.trail) return { type: 'card', card: 'blazer' };
  if (has('windfall') && missing && missing <= 2) { const w = need.slice(); for (let k = 0; sum(w) < 2; k = (k + 1) % 5) if (hand[k] < 2 || k === 3) w[k]++; if (w.every((v, k) => v <= st.bank[k])) return { type: 'card', card: 'windfall', goods: w }; }
  if (has('haul') && missing) { const others = sum(st.hand.map((_, i) => i === s ? 0 : handSize(st, i))), k = need.indexOf(Math.max(...need)); if (others >= 7) return { type: 'card', card: 'haul', good: k }; }
  if (has('ranger') && (mineBlocked || L > 2)) return { type: 'card', card: 'ranger' };
  if (!missing) return goal.k === 'buy' ? { type: 'buy' } : { type: goal.k, at: goal.at };
  // anything else I can afford without touching what the main goal needs
  for (const o of opts.slice(1)) if (canPay(hand, o.c) && ((o.c.every((v, k) => !v || hand[k] - v >= c[k])) || sum(hand) > 7 || goal.t > 22)) return o.k === 'buy' ? { type: 'buy' } : { type: o.k, at: o.at };
  const want = need.indexOf(Math.max(...need)), spare = hand.map((h, k) => h - c[k]);
  // a trade is only offered when it gets something built soon, and not again for two rounds after everybody said no
  if (st.asked < (L >= 4 ? 2 : 1) && st.turnNo >= st.quiet[s] && missing <= 2 && R() < 0.6) { const k = spare.indexOf(Math.max(...spare)); if (spare[k] > 0 && k !== want && st.p.some((_, i) => i !== s && handSize(st, i) > 0)) { const give = zero(), get = zero(); give[k] = st.asked && spare[k] > 1 && L >= 4 ? 2 : 1; get[want] = 1; return { type: 'offer', give, get }; } }
  for (let k = 0; k < 5; k++) if (spare[k] >= r[k] && k !== want && st.bank[want]) return { type: 'bank', give: k, get: want };
  return { type: 'end' };
}
