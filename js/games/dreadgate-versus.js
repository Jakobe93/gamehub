// Dreadgate versus: everyone holds their own copy of the same map and spends gold on monsters for the others.
// Each player's side is a whole one-player game from dreadgate-core.js. This file starts the waves together, carries what
// is sent from one side to another, and decides who is left standing.
import { setup as one, step as stepOne, input as inputOne, snapshot as snapOne, botInput as botOne, startWave, endWave, lanesFor, HEROES, HERO_IDS } from './dreadgate-core.js';

// what can be sent: kind, how many, price on wave 1, and the wave it can first be sent on. The last four open ones are on offer.
export const PACKS = [['ghoul', 8, 40, 1], ['hound', 6, 65, 1], ['wraith', 4, 110, 1], ['brute', 2, 160, 1], ['gargoyle', 7, 190, 7], ['knight', 3, 260, 10], ['bloat', 5, 330, 14]];
export const packsAt = w => PACKS.map((p, i) => i).filter(i => PACKS[i][3] <= Math.max(1, w)).slice(-4);
export const packCost = (i, w) => Math.round(PACKS[i][2] * (1 + 0.07 * Math.max(0, w - 1)) / 5) * 5;
const EARN = 0.08, LATE = 45;   // what a pack pays back after every wave, and how long the others wait for the slowest gate

export function setup(p, o = {}) {
  const teams = o.sides === 'teams' && p.length % 2 === 0 && p.length > 2;
  const first = Math.floor(Math.random() * 4), seed = 1 + Math.floor(Math.random() * 9999), G = p.map((q, i) => { const g = one([q], { map: o.map, diff: o.diff, length: 'versus', seed }); g.solo = false; if (q.bot) g.P[0].hero = HERO_IDS[(first + i) % 4]; return g; });
  return { versus: 1, p, G, map: G[0].map, diff: G[0].diff, teams, side: p.map((q, i) => teams ? i % 2 : i), phase: 'heroes', pt: 45, wave: 0, speed: 1, paused: 0, votes: {}, watch: {}, seen: {}, wait: 0, done: null,
    I: p.map((q, i) => ({ sent: 0, earn: 0, fell: 0, by: null, hold: [], think: 20 + i * 3 })) };
}
const up = (st, i) => !st.I[i].fell;
const alive = st => st.G.map((g, i) => i).filter(i => up(st, i));
const canHit = (st, a, b) => up(st, b) && st.side[a] !== st.side[b];

function nextWave(st) {
  st.wave++; st.votes = {}; st.wait = 0;
  for (const i of alive(st)) {
    const g = st.G[i], I = st.I[i]; if (g.phase === 'wave') endWave(g);   // too slow: what is still on the road stays there
    for (const q of g.P) if (q.offer) inputOne(g, 0, { pick: Math.floor(Math.random() * q.offer.length) });
    startWave(g); for (const s of I.hold) land(st, i, s); I.hold = [];
  }
}
// a pack walks in on one of the roads this wave uses
function land(st, to, { k, n, from, pack }) {
  const g = st.G[to], roads = [...lanesFor(g.map, g.wave, 0, g.seed)], road = roads[Math.floor(Math.random() * roads.length)] ?? 0;
  for (let j = 0; j < n; j++) g.queue.push({ at: g.t + 0.8 + j * (n > 4 ? 0.45 : 1.1), k, road, from, pack });
  g.queue.sort((a, b) => a.at - b.at);
}
export function step(st, dt) {
  if (st.done) return;
  if (st.phase === 'heroes') {
    const R = st.G.map(g => g.P[0]); if (R.some(q => q.ready && !q.bot)) st.pt -= dt;
    if (R.every(q => q.ready) || st.pt <= 0) { for (const g of st.G) { g.P[0].ready = true; stepOne(g, 0.01); } st.phase = 'on'; st.pt = 30; }
    return;
  }
  const was = {}; for (const i of alive(st)) { const g = st.G[i]; g.paused = st.paused; g.speed = st.speed; was[i] = g.phase; stepOne(g, dt); }
  if (st.paused) return; dt *= st.speed;
  for (const i of alive(st)) {
    const g = st.G[i], I = st.I[i];
    if (g.phase === 'over') { I.fell = g.wave; I.by = g.last?.from != null ? { seat: g.last.from, pack: g.last.pack } : null; I.at = g.t; for (const j of alive(st)) st.G[j].ev.push(['felled', i]); }
    else if (was[i] === 'wave' && g.phase === 'build' && I.earn) { g.P[0].gold += I.earn; g.ev.push(['earn', I.earn]); }
  }
  const L = alive(st);
  if (new Set(L.map(i => st.side[i])).size < 2) return over(st, L);
  const busy = L.filter(i => st.G[i].phase === 'wave');
  if (busy.length === L.length) { st.wait = 0; return; }
  // the first gate to clear its wave starts the clock; once every gate is clear there is time to build and pick a relic
  st.wait += dt; if (!st.ready) st.pt = LATE - st.wait;
  if (!busy.length && !st.ready) { st.ready = 1; st.pt = !st.wave ? 30 : L.some(i => st.G[i].P[0].offer) ? 22 : 14; }
  if (st.ready) st.pt -= dt;
  const people = L.filter(i => !st.p[i].bot); if (st.pt <= 0 || !busy.length && people.length && people.every(i => st.votes[i])) { st.ready = 0; nextWave(st); return; }
  for (const i of L) st.G[i].pt = Math.max(0, st.pt);
}
function over(st, L) {
  st.phase = 'over'; const last = Math.max(...st.I.map(x => x.at || 0)), best = L.length ? st.side[L[0]] : st.side[st.I.findIndex(x => x.at === last)];
  const list = st.p.map((q, i) => ({ seat: i, name: q.name, hero: st.G[i].P[0].hero, fell: st.I[i].fell, at: st.I[i].fell ? st.I[i].at : 1e9, lives: Math.max(0, st.G[i].lives), sent: st.I[i].sent, by: st.I[i].by, side: st.side[i] }));
  list.sort((a, b) => (b.side === best) - (a.side === best) || b.at - a.at || b.lives - a.lives);
  st.done = { versus: 1, w: list.filter(x => x.side === best).map(x => x.seat), list, teams: st.teams, wave: st.wave, map: st.map, diff: st.diff };
}

export function input(st, seat, i) {
  const g = st.G[seat]; if (!g || st.done || !i) return; const q = g.P[0], I = st.I[seat], int = Number.isInteger;
  if (st.phase === 'heroes') { if (Object.hasOwn(HEROES, i.hero)) q.hero = i.hero; if (i.ready) q.ready = true; return; }   // no skill tree, gear or book here: it is the same for everyone
  if (Number.isFinite(i.pause)) { st.paused = i.pause ? seat + 1 : 0; return; }
  if (Number.isFinite(i.speed)) { st.speed = Math.max(1, Math.min(3, i.speed | 0)); return; }
  if (int(i.watch)) { if (st.G[i.watch] && up(st, i.watch)) st.watch[seat] = i.watch; return; }
  if (!up(st, seat)) return;
  if (i.next) { if (g.phase === 'build' && !q.offer) st.votes[seat] = 1; return; }
  if (int(i.pack)) {
    const w = Math.max(1, st.wave), c = PACKS[i.pack] && packCost(i.pack, w); if (st.paused || !c || !packsAt(w).includes(i.pack) || !int(i.to) || !st.G[i.to] || !canHit(st, seat, i.to) || q.gold < c) return;
    const [k, n] = PACKS[i.pack], T = st.G[i.to], s = { k, n, from: seat, pack: i.pack }; q.gold -= c; I.sent += n; I.earn += Math.max(1, Math.round(c * EARN));
    if (T.phase === 'wave') land(st, i.to, s); else st.I[i.to].hold.push(s);
    T.ev.push(['sentyou', seat, i.pack]); return;
  }
  inputOne(g, 0, i);
}
// a computer player defends as it always does and now and then spends what it has on the others
export function botInput(st, seat) {
  const g = st.G[seat]; if (st.done || st.phase !== 'on' || !up(st, seat) || st.paused) return null; const q = g.P[0], I = st.I[seat];
  if (g.t > I.think && st.wave >= 2) {
    const to = st.G.map((x, i) => i).filter(i => canHit(st, seat, i)), can = packsAt(st.wave).filter(i => packCost(i, st.wave) <= q.gold); I.think = g.t + (can.length ? 17 : 3) * (0.7 + Math.random() * 0.6) * (1.5 - q.level * 0.1);
    if (can.length && to.length) { const weak = to.reduce((a, b) => st.G[b].lives < st.G[a].lives ? b : a); return { pack: can[can.length - 1], to: Math.random() < 0.4 ? weak : to[Math.floor(Math.random() * to.length)] }; }
  }
  return botOne(g, 0);
}
export function snapshot(st, seat, frame) {
  // whoever has fallen watches somebody who hasn't
  let v = seat; if (!st.done && !up(st, seat)) { v = st.watch[seat]; if (v == null || !up(st, v)) v = alive(st)[0] ?? seat; }
  const g = st.G[v]; if (st.seen[seat] !== v) { st.seen[seat] = v; if (g.sentTv) delete g.sentTv[seat]; }
  const s = snapOne(g, 0, frame, seat), I = st.I[seat]; delete s.done;
  if (st.phase === 'heroes') s.pt = Math.round(st.pt);
  s.sp = st.speed; s.pa = st.paused; s.cl = st.phase === 'on' && g.phase === 'build' && !st.votes[seat] ? 1 : 0;
  s.vs = { v, teams: st.teams ? 1 : 0, w: st.wave, earn: I.earn, voted: st.votes[seat] ? 1 : 0, F: st.G.map((x, i) => [HERO_IDS.indexOf(x.P[0].hero), Math.max(0, x.lives), x.max, st.I[i].fell, st.I[i].sent, st.side[i], x.P[0].ready ? 1 : 0]) };
  if (st.done) { s.ph = 'over'; s.done = st.done; }
  return s;
}
