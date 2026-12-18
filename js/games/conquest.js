import { h, btn, logEl, dieEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats, rnd } from '../engine.js';
import { sfx } from '../sfx.js';
import { MAP } from './conquest-map.js';
import { asset } from '../assets.js';
import { die } from '../botkit.js';

// Conquest: world domination on an original six-continent map. Reinforce, attack with dice, fortify, trade cards.
const T = MAP.territories, N = T.length, C = MAP.continents;
const START = { 2: 26, 3: 24, 4: 21, 5: 18, 6: 15 };       // armies each, territories included
const TRADE = [4, 6, 8, 10, 12, 15];
const tradeValue = k => k < TRADE.length ? TRADE[k] : 15 + 5 * (k - TRADE.length + 1);
const SYM = ['Foot', 'Horse', 'Cannon', 'Wild'];
const owned = (st, s) => st.own.reduce((a, o, i) => (o === s && a.push(i), a), []);
const contOf = i => T[i].cont;
const holdsCont = (st, s, c) => T.every((t, i) => t.cont !== c || st.own[i] === s);
const alive = st => st.p.map((_, s) => !st.out[s]);
function income(st, s) {
  const mine = owned(st, s).length;
  let n = Math.max(3, Math.floor(mine / 3));
  C.forEach((c, ci) => { if (holdsCont(st, s, ci)) n += c.bonus; });
  return n;
}
function connected(st, s, a, b) {                          // fortify along your own territories
  const seen = new Set([a]), q = [a];
  while (q.length) { const x = q.pop(); if (x === b) return true; for (const y of T[x].adj) if (st.own[y] === s && !seen.has(y)) { seen.add(y); q.push(y); } }
  return false;
}
function validSet(cs) {
  if (cs.length !== 3) return false;
  const syms = cs.map(c => c.s), wild = syms.filter(x => x === 3).length, rest = syms.filter(x => x !== 3);
  if (wild >= 1) return wild + new Set(rest).size === 3 || new Set(rest).size === 1;
  return new Set(rest).size === 1 || new Set(rest).size === 3;
}
function findSet(hand) {
  for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) for (let c = b + 1; c < hand.length; c++)
    if (validSet([hand[a], hand[b], hand[c]])) return [a, b, c];
  return null;
}
function goalMet(st, s) {
  const mine = owned(st, s).length;
  return st.goal === 'world' ? mine === N : st.goal === 'twothirds' ? mine >= Math.ceil(N * 2 / 3) : false;
}
function finishByRounds(st) {
  const score = s => owned(st, s).length * 1000 + st.arm.reduce((a, v, i) => a + (st.own[i] === s ? v : 0), 0);
  const live = st.p.map((_, s) => s).filter(s => !st.out[s]).sort((a, b) => score(b) - score(a));
  st.done = { w: [live[0]] };
  say(st, `Time! ${st.p[live[0]].name} holds the most territory and wins.`);
}
function startTurn(st) {
  st.phase = 'reinforce'; st.pool = income(st, st.turn); st.conquered = false; st.occupy = null; st.fortified = false;
  say(st, `${st.p[st.turn].name}: +${st.pool} armies`);
}
function endTurn(st) {
  const s = st.turn;
  if (st.conquered && st.deck.length) st.cards[s].push(st.deck.pop());
  let t = s;
  do { t = (t + 1) % st.p.length; if (t === st.first) st.round++; } while (st.out[t]);
  st.turn = t;
  if (st.goal === 'rounds' && st.round > st.maxRounds) return finishByRounds(st);
  startTurn(st);
}
function roll(st, from, to) {
  const ad = Math.min(3, st.arm[from] - 1), dd = Math.min(2, st.arm[to]);
  const a = Array.from({ length: ad }, () => die(st)).sort((x, y) => y - x), d = Array.from({ length: dd }, () => die(st)).sort((x, y) => y - x);   // dice from the hidden queue (Godlike reads it)
  let al = 0, dl = 0;
  for (let k = 0; k < Math.min(ad, dd); k++) { if (a[k] > d[k]) dl++; else al++; }
  st.arm[from] -= al; st.arm[to] -= dl;
  return { a, d, al, dl, ad };
}

export default {
  meta: { levels: true, id: 'conquest', name: 'Conquest', min: 2, max: 6, wide: true, botDelay: 850,
    blurb: 'Take over the world, one dice battle at a time.',
    rules: `Six continents, 36 territories, and everyone starts spread across them. On your turn:<br><br>
      <b>1. Reinforce.</b> You get armies: your territories ÷ 3 (at least 3), plus a bonus for every whole continent you hold. Tap your territories to place them.<br>
      <b>2. Attack</b> (as often as you like). Pick one of your territories with 2+ armies, then a neighbouring enemy. You roll up to 3 dice, the defender up to 2. Highest dice are compared in pairs; each loss removes one army, and the defender wins ties. <b>Blitz</b> keeps rolling until you win or run out. Take a territory and you move armies in.<br>
      <b>3. Fortify</b> once: move armies between two of your territories that are connected through your land. Then your turn ends.<br><br>
      Take at least one territory in a turn and you earn a card. Three of a kind (or one of each, wilds count as anything) trade in for armies: 4, then 6, 8, 10, 12, 15, and 5 more each time after. Hold 5 cards and you must trade. Knock a player out and you take their cards.<br><br>
      Dashed lines are sea lanes: those territories are neighbours. Win by reaching the goal set in the lobby.`,
    options: [
      { key: 'goal', label: 'Goal', def: 'twothirds', choices: [['Two-thirds of the map', 'twothirds'], ['Whole world', 'world'], ['Most land after 12 rounds', 'rounds']] },
    ] },
  setup(p, o = {}) {
    const n = p.length;
    const st = { p, goal: o.goal || 'twothirds', maxRounds: 12, round: 1, own: Array(N).fill(-1), arm: Array(N).fill(1), out: p.map(() => false),
      cards: p.map(() => []), trades: 0, log: [], done: null, last: null, rollId: 0 };
    // deal territories round-robin, then spread each player's extra armies, leaning toward their borders
    const order = shuffle([...Array(N).keys()]);
    const first = rnd(n);
    order.forEach((t, k) => { st.own[t] = (first + k) % n; });
    for (let s = 0; s < n; s++) {
      const mine = owned(st, s), border = mine.filter(i => T[i].adj.some(j => st.own[j] !== s));
      let extra = START[n] - mine.length;
      while (extra-- > 0) { const pool = border.length && Math.random() < 0.8 ? border : mine; st.arm[pool[rnd(pool.length)]]++; }
    }
    st.deck = shuffle([...T.map((_, i) => ({ t: i, s: i % 3 })), { t: -1, s: 3 }, { t: -1, s: 3 }]);
    st.turn = first; st.first = first;
    say(st, `${p[first].name} goes first`);
    startTurn(st);
    return st;
  },
  view(st, seat) { return { ...st, future: undefined, deck: st.deck.length, cards: st.cards.map((c, i) => i === seat || st.done ? c : c.length) }; },
  turn: st => st.done ? humanSeats(st) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const hand = st.cards[seat];
    if (a.type === 'trade') {
      if (st.phase !== 'reinforce' && st.phase !== 'trade') fail('Trade cards at the start of your turn');
      const idx = [...new Set(a.cards)]; if (idx.length !== 3 || idx.some(i => !hand[i])) fail('Pick three cards');
      const cs = idx.map(i => hand[i]); if (!validSet(cs)) fail('That is not a set: three of a kind or one of each');
      const v = tradeValue(st.trades++); st.pool = (st.pool || 0) + v;
      const bonus = cs.find(c => c.t >= 0 && st.own[c.t] === seat); if (bonus) st.arm[bonus.t] += 2;
      st.cards[seat] = hand.filter((_, i) => !idx.includes(i)); st.deck.unshift(...cs);
      say(st, `${st.p[seat].name} trades cards for ${v} armies${bonus ? ` (+2 on ${T[bonus.t].name})` : ''}`);
      if (st.phase === 'trade' && st.cards[seat].length < 5) st.phase = 'reinforce';
      return;
    }
    if (a.type === 'place') {
      if (st.phase !== 'reinforce') fail('Not placing now');
      if (hand.length >= 5) fail('You hold 5 cards: trade a set first');
      const i = a.id, n = Math.floor(a.n);
      if (st.own[i] !== seat) fail('Place on your own territory');
      if (!(n >= 1 && n <= st.pool)) fail('You don\'t have that many');
      st.arm[i] += n; st.pool -= n;
      if (st.pool === 0) { st.phase = 'attack'; say(st, `${st.p[seat].name} reinforces`); }
      return;
    }
    if (a.type === 'attack') {
      if (st.phase !== 'attack') fail('Not attacking now');
      const { from, to } = a;
      if (st.own[from] !== seat || st.own[to] === seat || !T[from].adj.includes(to)) fail('Attack a neighbouring enemy from your territory');
      if (st.arm[from] < 2) fail('You need at least 2 armies to attack');
      const def = st.own[to]; let r, tot = { a: 0, d: 0 };
      do { r = roll(st, from, to); tot.a += r.al; tot.d += r.dl; } while (a.blitz && st.arm[to] > 0 && st.arm[from] > 1);
      st.last = { from, to, a: r.a, d: r.d, al: tot.a, dl: tot.d, blitz: !!a.blitz, won: st.arm[to] === 0, id: ++st.rollId };
      if (st.arm[to] > 0) { if (a.blitz || st.arm[from] < 2) say(st, `${T[from].name} → ${T[to].name}: lost ${tot.a}, killed ${tot.d}`); return; }
      // conquered
      st.own[to] = seat; st.conquered = true;
      say(st, `${st.p[seat].name} takes ${T[to].name} from ${st.p[def].name}`);
      if (!owned(st, def).length) {
        st.out[def] = true; st.cards[seat].push(...st.cards[def]); st.cards[def] = [];
        say(st, `${st.p[def].name} is knocked out!`);
      }
      const min = Math.min(r.ad, st.arm[from] - 1), max = st.arm[from] - 1;
      if (min === max) { st.arm[from] -= max; st.arm[to] = max; } else { st.phase = 'occupy'; st.occupy = { from, to, min, max }; }
      if (goalMet(st, seat) || alive(st).filter(Boolean).length === 1) { st.done = { w: [seat] }; say(st, `${st.p[seat].name} conquers the world!`); return; }
      if (st.cards[seat].length >= 6 && st.phase !== 'occupy') st.phase = 'trade';
      return;
    }
    if (a.type === 'move') {
      if (st.phase !== 'occupy') fail('Nothing to move');
      const { from, to, min, max } = st.occupy, n = Math.floor(a.n);
      if (!(n >= min && n <= max)) fail(`Move between ${min} and ${max}`);
      st.arm[from] -= n; st.arm[to] = n; st.occupy = null;
      st.phase = st.cards[seat].length >= 6 ? 'trade' : 'attack';
      return;
    }
    if (a.type === 'endAttack') { if (st.phase !== 'attack') fail('Not attacking'); st.phase = 'fortify'; return; }
    if (a.type === 'fortify') {
      if (st.phase !== 'fortify' && st.phase !== 'attack') fail('Not now');
      const { from, to } = a, n = Math.floor(a.n);
      if (from === to || st.own[from] !== seat || st.own[to] !== seat) fail('Move between your own territories');
      if (!connected(st, seat, from, to)) fail('Those aren\'t connected through your land');
      if (!(n >= 1 && n < st.arm[from])) fail('Leave at least one army behind');
      st.arm[from] -= n; st.arm[to] += n;
      say(st, `${st.p[seat].name} moves ${n} to ${T[to].name}`);
      endTurn(st); return;
    }
    if (a.type === 'end') { if (st.phase !== 'attack' && st.phase !== 'fortify') fail('Finish placing first'); endTurn(st); return; }
    fail('Unknown move');
  },
  // levels: Easy attacks on a whim, Normal only with a clear edge, Hard is the old bot, Expert works out the odds of each attack,
  // Godlike reads the dice that are coming and only attacks when it will win
  bot(st, seat) {
    const lv = st.p[seat].level || 2, a = think(st, seat);
    if (st.phase === 'reinforce' && a.type === 'place' && (lv === 1 || (lv === 2 && Math.random() < 0.5))) { const mine = st.own.map((o, i) => o === seat ? i : -1).filter(i => i >= 0); return { ...a, id: mine[rnd(mine.length)] }; }
    if (st.phase !== 'attack' || lv === 3) return a;
    const opts = [];
    for (let i = 0; i < st.own.length; i++) if (st.own[i] === seat && st.arm[i] >= 2) for (const j of T[i].adj) if (st.own[j] !== seat) opts.push({ from: i, to: j, edge: st.arm[i] - 1 - st.arm[j] });
    if (lv === 1) { const o = opts.filter(x => x.edge >= -1); return o.length && Math.random() < 0.6 ? { type: 'attack', from: o[0].from, to: o[0].to, blitz: true } : { type: 'endAttack' }; }
    if (lv === 2) return a.type === 'attack' && st.arm[a.from] - 1 - st.arm[a.to] < 2 ? { type: 'endAttack' } : a;
    const pull = contPull(st, seat), worth = o => (o.edge + 3) * 0.3 + pull[contOf(o.to)] * 2 + (owned(st, st.own[o.to]).length === 1 ? 4 : 0);
    let best = null, bv = -1e9;
    for (const o of opts) {
      if (o.edge < -1) continue;
      let p;
      if (lv === 5) {   // play the blitz out on a copy with the real coming dice
        const w = structuredClone(st); w.log = []; try { this.act(w, seat, { type: 'attack', from: o.from, to: o.to, blitz: true }); } catch { continue; }
        p = w.own[o.to] === seat || w.phase === 'occupy' ? 1 : 0;
      } else {           // Expert: estimate the chance with 60 imaginary blitzes
        let won = 0; for (let k = 0; k < 60; k++) { let A = st.arm[o.from], D = st.arm[o.to]; while (A > 1 && D > 0) { const ad = Math.min(3, A - 1), dd = Math.min(2, D); const x = Array.from({ length: ad }, () => 1 + rnd(6)).sort((m, n) => n - m), y = Array.from({ length: dd }, () => 1 + rnd(6)).sort((m, n) => n - m); for (let q = 0; q < Math.min(ad, dd); q++) x[q] > y[q] ? D-- : A--; } if (!D) won++; }
        p = won / 60;
      }
      const v = p * worth(o) - (1 - p) * 2;
      if (p >= (lv === 5 ? 1 : CQ.p) && v > bv) { bv = v; best = o; }
    }
    return best ? { type: 'attack', from: best.from, to: best.to, blitz: true } : { type: 'endAttack' };
  },
  render(el, st, ctx) { renderConquest(el, st, ctx); },
};

// ---------- bots ----------
let CQ = { p: 0.45 };   // Expert's minimum chance to attack (tuned by bot matches)
export const _tune = v => { CQ = v; };
function contPull(st, s) {                                   // how keen we are on each continent: closer to whole = keener
  return C.map((c, ci) => { const ids = T.map((t, i) => i).filter(i => T[i].cont === ci), mine = ids.filter(i => st.own[i] === s).length; return mine === ids.length ? 0.6 : (mine / ids.length) * 2 + 3 / ids.length; });
}
function think(st, s) {
  const hand = st.cards[s], pull = contPull(st, s);
  const enemyAdj = i => T[i].adj.filter(j => st.own[j] !== s);
  if (st.phase === 'trade' || (st.phase === 'reinforce' && findSet(hand) && (hand.length >= 5 || hand.length >= 3))) {
    const set = findSet(hand); if (set) return { type: 'trade', cards: set };
  }
  if (st.phase === 'reinforce') {
    let best = null, bv = -1e9;
    for (const i of owned(st, s)) {
      const en = enemyAdj(i); if (!en.length) continue;
      for (const j of en) { const v = pull[contOf(j)] * 6 + (st.arm[i] - st.arm[j]) * 0.25 + (holdsCont(st, s, contOf(i)) ? 1.5 : 0) + Math.random(); if (v > bv) { bv = v; best = i; } }
    }
    return { type: 'place', id: best ?? owned(st, s)[0], n: st.pool };
  }
  if (st.phase === 'occupy') {
    const { from, min, max } = st.occupy;
    return { type: 'move', n: enemyAdj(from).length ? Math.max(min, Math.ceil(max * 0.6)) : max };
  }
  if (st.phase === 'attack') {
    let best = null, bv = 0;
    for (const i of owned(st, s)) {
      if (st.arm[i] < 3) continue;
      for (const j of enemyAdj(i)) {
        const edge = st.arm[i] - 1 - st.arm[j];
        if (edge < 1) continue;
        const v = edge + pull[contOf(j)] * 2 + (owned(st, st.own[j]).length === 1 ? 4 : 0);
        if (v > bv) { bv = v; best = { from: i, to: j }; }
      }
    }
    if (best) return { type: 'attack', ...best, blitz: true };
    return { type: 'endAttack' };
  }
  if (st.phase === 'fortify') {
    // pull idle armies from the back line to the busiest front they can reach
    const mine = owned(st, s), threat = i => enemyAdj(i).reduce((a, j) => a + st.arm[j], 0);
    const back = mine.filter(i => !enemyAdj(i).length && st.arm[i] > 1).sort((a, b) => st.arm[b] - st.arm[a])[0];
    if (back != null) {
      const front = mine.filter(i => enemyAdj(i).length && connected(st, s, back, i)).sort((a, b) => threat(b) - threat(a))[0];
      if (front != null) return { type: 'fortify', from: back, to: front, n: st.arm[back] - 1 };
    }
    return { type: 'end' };
  }
  return { type: 'end' };
}

// ---------- drawing ----------
const NS = 'http://www.w3.org/2000/svg';
const BOX = MAP.land.map(d => { const n = d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, k) => k % 2 === 0), ys = n.filter((_, k) => k % 2); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; });
const sv = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null && at[k] !== false) { if (k.startsWith('on')) e.addEventListener(k.slice(2), at[k]); else e.setAttribute(k, at[k]); } kids.flat().forEach(k => k != null && e.append(k)); return e; };
const SYM_PATH = [ // simple marks for the card types
  'M12 4a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM7 20l2-8h6l2 8z',
  'M5 19l3-9 4-4 5 1 2 3-3 1-1 3 3 5h-3l-3-4-3 1-1 3z',
  'M3 15h11l3-4h4v3h-3l-2 4H6a3 3 0 1 1-3-3zM7 18a1.5 1.5 0 1 0 0 .1',
  'M12 3l2.6 5.6 6.1.7-4.5 4.1 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.1 6.1-.7z',
];
function renderConquest(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store.cq ||= { sel: null, tgt: null, n: 1, pick: [] });
  const myTurn = !st.done && st.turn === me, hand = Array.isArray(st.cards[me]) ? st.cards[me] : [];
  const ph = st.phase;
  if (!myTurn || S.turnKey !== `${st.turn}:${st.round}:${ph}`) { if (S.turnKey?.split(':').slice(0, 2).join() !== `${st.turn},${st.round}`) { S.sel = S.tgt = null; S.pick = []; } S.turnKey = `${st.turn}:${st.round}:${ph}`; }
  // drop a selection the board no longer supports (lost the armies, or the target is now ours)
  if (S.sel != null && (st.own[S.sel] !== me || (ph === 'attack' && st.arm[S.sel] < 2))) S.sel = S.tgt = null;
  if (S.tgt != null && ph === 'attack' && st.own[S.tgt] === me) S.tgt = null;
  const flash = st.last && S.rollSeen !== st.last.id;            // flash the battle once, not on every redraw
  if (st.last && S.rollSeen !== st.last.id) { S.rollSeen = st.last.id; sfx('dice'); if (st.last.won) setTimeout(() => sfx('boom'), 300); }
  const mine = i => st.own[i] === me;
  const canFrom = i => myTurn && ph === 'attack' && mine(i) && st.arm[i] >= 2 && T[i].adj.some(j => !mine(j));
  const isTarget = i => myTurn && ph === 'attack' && S.sel != null && !mine(i) && T[S.sel].adj.includes(i);
  const isFortTo = i => myTurn && (ph === 'fortify' || ph === 'attack') && S.sel != null && S.fort && i !== S.sel && mine(i) && connected(st, me, S.sel, i);
  const click = i => {
    if (!myTurn) return;
    if (ph === 'reinforce') { if (mine(i)) { S.sel = i; ctx.rerender(); } return; }
    if (ph === 'attack') {
      if (isTarget(i)) { S.tgt = i; ctx.rerender(); return; }
      if (mine(i)) { S.sel = st.arm[i] >= 2 ? i : null; S.tgt = null; S.fort = false; ctx.rerender(); }
      return;
    }
    if (ph === 'fortify') {
      if (S.sel != null && isFortTo(i)) { S.tgt = i; S.n = st.arm[S.sel] - 1; ctx.rerender(); return; }
      if (mine(i) && st.arm[i] >= 2) { S.sel = i; S.tgt = null; S.fort = true; ctx.rerender(); }
    }
  };
  if (ph === 'fortify') S.fort = true;

  // --- the map: one painted world (made with ElevenLabs from the map's own silhouettes), territories drawn lightly on top
  const svg = sv('svg', { viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: 'cq-map', role: 'img', 'aria-label': 'World map' });
  const defs = sv('defs', {},
    sv('radialGradient', { id: 'cq-vig', cx: '50%', cy: '48%', r: '72%' }, sv('stop', { offset: '.6', 'stop-color': '#000', 'stop-opacity': 0 }), sv('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': .45 })));
  T.forEach((t, i) => defs.append(sv('clipPath', { id: `cq-c${i}` }, sv('path', { d: t.d }))));
  svg.append(defs, sv('image', { href: asset('assets/conquest/world.jpg'), x: 0, y: 0, width: MAP.w, height: MAP.h, preserveAspectRatio: 'xMidYMid slice' }));
  for (const [a, b, x1, y1, x2, y2] of MAP.sea) svg.append(sv('line', { x1, y1, x2, y2, stroke: '#f8fafc', 'stroke-opacity': .8, 'stroke-width': 2.2, 'stroke-dasharray': '1 7', 'stroke-linecap': 'round' }));
  T.forEach((t, i) => {
    const o = st.own[i], col = COLORS[o];
    const cls = ['cq-t', mine(i) && myTurn && (ph === 'reinforce' || canFrom(i) || (ph === 'fortify' && st.arm[i] > 1)) ? 'can' : '', i === S.sel ? 'sel' : '', i === S.tgt ? 'tgt' : '', isTarget(i) || isFortTo(i) ? 'hint' : '', flash && (st.last.to === i || st.last.from === i) ? 'fought' : ''].filter(Boolean).join(' ');
    // a faint wash of the owner's colour and a soft band of it inside the border; the painting shows through
    svg.append(sv('path', { d: t.d, class: cls, fill: col, 'fill-opacity': .16, onclick: () => click(i) }, sv('title', {}, `${t.name} (${C[t.cont].name})`)),
      sv('path', { d: t.d, fill: 'none', stroke: col, 'stroke-width': 5, 'stroke-opacity': .7, 'clip-path': `url(#cq-c${i})`, 'pointer-events': 'none' }),
      sv('path', { d: t.d, fill: 'none', stroke: '#0b0f17', 'stroke-opacity': .55, 'stroke-width': 1, 'pointer-events': 'none' }));
  });
  BOX.forEach((b, ci) => svg.append(sv('text', { x: b.x + b.w / 2, y: b.y - 8, 'text-anchor': 'middle', class: 'cq-cont' }, `${C[ci].name.toUpperCase()} +${C[ci].bonus}`)));
  svg.append(sv('rect', { width: MAP.w, height: MAP.h, fill: 'url(#cq-vig)', 'pointer-events': 'none' }));
  T.forEach((t, i) => {
    const o = st.own[i], g = sv('g', { class: 'cq-badge', onclick: () => click(i), 'data-k': `cqb-${i}`, 'data-v': `${o}:${st.arm[i]}` });
    g.append(sv('circle', { cx: t.x, cy: t.y, r: st.arm[i] >= 10 ? 15 : 13, fill: '#0b1220', stroke: COLORS[o], 'stroke-width': 3 }),
      sv('text', { x: t.x, y: t.y + 5, 'text-anchor': 'middle', class: 'cq-n' }, String(st.arm[i])));
    if (S.showNames) g.append(sv('text', { x: t.x, y: t.y - 19, 'text-anchor': 'middle', class: 'cq-name' }, t.name));
    svg.append(g);
  });
  if (S.sel != null && S.tgt != null) {
    const A = T[S.sel], B = T[S.tgt];
    svg.append(sv('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'cq-arrow' + (S.fort ? ' fort' : '') }));
  }

  // --- status + controls
  const who = st.p[st.turn].name;
  const msg = st.done ? `${st.p[st.done.w[0]].name} wins!`
    : !myTurn ? `${who} is ${ph === 'reinforce' ? 'reinforcing' : ph === 'attack' || ph === 'occupy' ? 'attacking' : 'fortifying'}…`
    : ph === 'reinforce' ? (hand.length >= 5 ? 'You hold 5 cards: trade a set first' : `Place ${st.pool} armies: tap your territories`)
    : ph === 'trade' ? 'Trade cards: you hold too many'
    : ph === 'attack' ? (S.sel == null ? 'Attack: pick one of your territories' : S.tgt == null ? `From ${T[S.sel].name}: pick an enemy next to it` : `${T[S.sel].name} → ${T[S.tgt].name}`)
    : ph === 'occupy' ? `You took ${T[st.occupy.to].name}: move armies in`
    : S.sel == null ? 'Fortify: pick a territory to move from, or end your turn' : S.tgt == null ? `From ${T[S.sel].name}: pick where to send them` : `Move to ${T[S.tgt].name}`;
  const controls = h('div', { class: 'cq-controls' });
  const step = (lo, hi) => h('div', { class: 'cq-step' },
    btn('−', () => { S.n = Math.max(lo, S.n - 1); ctx.rerender(); }, 'ghost', S.n <= lo), h('b', { 'aria-live': 'polite' }, String(S.n)), btn('+', () => { S.n = Math.min(hi, S.n + 1); ctx.rerender(); }, 'ghost', S.n >= hi));
  if (myTurn && ph === 'reinforce' && hand.length < 5) {
    if (S.sel != null && mine(S.sel)) {
      controls.append(h('div', { class: 'cq-what' }, T[S.sel].name),
        h('div', { class: 'row' }, btn('+1', () => ctx.send({ type: 'place', id: S.sel, n: 1 }), 'ghost'), st.pool >= 3 ? btn('+3', () => ctx.send({ type: 'place', id: S.sel, n: 3 }), 'ghost') : null,
          btn(`All ${st.pool}`, () => ctx.send({ type: 'place', id: S.sel, n: st.pool }), 'primary')));
    }
  }
  if (myTurn && ph === 'attack') {
    if (S.sel != null && S.tgt != null && !S.fort) {
      const ad = Math.min(3, st.arm[S.sel] - 1), dd = Math.min(2, st.arm[S.tgt]);
      controls.append(h('div', { class: 'cq-what' }, `${st.arm[S.sel]} vs ${st.arm[S.tgt]} · you roll ${ad}, they roll ${dd}`),
        h('div', { class: 'row' }, btn('Roll', () => ctx.send({ type: 'attack', from: S.sel, to: S.tgt }), 'primary', st.arm[S.sel] < 2), btn('Blitz', () => ctx.send({ type: 'attack', from: S.sel, to: S.tgt, blitz: true }), 'ghost', st.arm[S.sel] < 2)));
    }
    controls.append(h('div', { class: 'row' }, btn('Stop attacking', () => { S.sel = S.tgt = null; ctx.send({ type: 'endAttack' }); }, 'ghost'), btn('End turn', () => ctx.send({ type: 'end' }), 'ghost')));
  }
  if (myTurn && ph === 'occupy') {
    const { min, max } = st.occupy; if (S.n < min || S.n > max || S.occKey !== st.last?.id) { S.n = max; S.occKey = st.last?.id; }
    controls.append(step(min, max), h('div', { class: 'row' }, btn(`Move ${S.n} in`, () => ctx.send({ type: 'move', n: S.n }), 'primary'), btn(`All ${max}`, () => ctx.send({ type: 'move', n: max }), 'ghost')));
  }
  if (myTurn && ph === 'fortify') {
    if (S.sel != null && S.tgt != null) { const hi = st.arm[S.sel] - 1; if (S.n > hi || S.n < 1) S.n = hi; controls.append(step(1, hi), btn(`Move ${S.n} and end turn`, () => { const a = { type: 'fortify', from: S.sel, to: S.tgt, n: S.n }; S.sel = S.tgt = null; ctx.send(a); }, 'primary')); }
    controls.append(btn('End turn', () => { S.sel = S.tgt = null; ctx.send({ type: 'end' }); }, 'ghost'));
  }
  // cards
  const cardsEl = hand.length ? h('div', { class: 'cq-cards' },
    hand.map((c, i) => h('button', { class: 'cq-card' + (S.pick.includes(i) ? ' on' : ''), 'aria-pressed': String(S.pick.includes(i)), onclick: () => { const k = S.pick.indexOf(i); k >= 0 ? S.pick.splice(k, 1) : S.pick.length < 3 && S.pick.push(i); ctx.rerender(); } },
      sv('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' }, sv('path', { d: SYM_PATH[c.s], fill: 'currentColor' })), h('span', null, c.t >= 0 ? T[c.t].name : 'Wild'))),
    myTurn && (ph === 'reinforce' || ph === 'trade') ? btn(`Trade for ${tradeValue(st.trades)}`, () => { const set = S.pick.slice(); S.pick = []; ctx.send({ type: 'trade', cards: set }); }, 'primary', !(S.pick.length === 3 && validSet(S.pick.map(i => hand[i])))) : null) : null;

  // dice
  let dice = null;
  if (st.last) {
    const L = st.last;
    dice = h('div', { class: 'cq-dice' + (L.won ? ' won' : '') },
      h('div', { class: 'cq-dline' }, h('span', null, st.p[st.own[L.from]].name.split(' ')[0]), L.a.map((v, k) => dieEl(v, { k: `cqa-${L.id}-${k}` }))),
      h('div', { class: 'cq-dline def' }, h('span', null, T[L.to].name), L.d.map((v, k) => dieEl(v, { k: `cqd-${L.id}-${k}` }))),
      h('div', { class: 'cq-dres' }, L.won ? `Captured ${T[L.to].name}!` : `${L.blitz ? 'Blitz: ' : ''}lost ${L.al}, killed ${L.dl}`));
  }
  // players
  const players = h('div', { class: 'cq-players' }, st.p.map((pl, s) => {
    const n = owned(st, s).length, arm = st.arm.reduce((a, v, i) => a + (st.own[i] === s ? v : 0), 0), nc = Array.isArray(st.cards[s]) ? st.cards[s].length : st.cards[s];
    return h('div', { class: 'cq-pl' + (s === st.turn && !st.done ? ' on' : '') + (st.out[s] ? ' out' : '') },
      h('i', { style: { background: COLORS[s] } }), h('b', null, s === me ? 'You' : pl.name), h('span', null, st.out[s] ? 'out' : `${n} land · ${arm} armies · ${nc} card${nc === 1 ? '' : 's'}`));
  }));
  const legend = h('div', { class: 'cq-legend' }, C.map((c, ci) => {
    const holder = st.p.findIndex((_, s) => holdsCont(st, s, ci));
    return h('span', { style: { borderColor: c.color } }, `${c.name} +${c.bonus}`, holder >= 0 ? h('i', { style: { background: COLORS[holder] }, title: `${st.p[holder].name} holds it` }) : null);
  }));
  const goal = st.goal === 'world' ? 'Goal: take the whole world' : st.goal === 'twothirds' ? `Goal: hold ${Math.ceil(N * 2 / 3)} of ${N} territories` : `Round ${Math.min(st.round, st.maxRounds)} of ${st.maxRounds}: most land wins`;
  // the dock (what to do now) stays on screen on a phone; the rest scrolls
  const dock = h('div', { class: 'cq-dock' }, h('div', { class: 'cq-status' + (myTurn ? ' mine' : '') }, h('b', null, msg), h('small', null, goal)), controls, cardsEl, dice);
  const side = h('div', { class: 'cq-side' }, dock, players, legend,
    h('label', { class: 'cq-names' }, h('input', { type: 'checkbox', checked: S.showNames ? '' : null, onchange: e => { S.showNames = e.target.checked; ctx.rerender(); } }), ' Show territory names'),
    logEl(st.log));
  const wrap = h('div', { class: 'cq-mapwrap', onscroll: e => { S.scrollX = e.target.scrollLeft; } }, svg);
  el.append(h('div', { class: 'cq-layout' }, wrap, side));
  // keep the map where the player left it; the first time, centre it on their own land
  requestAnimationFrame(() => {
    if (wrap.scrollWidth <= wrap.clientWidth) return;
    if (S.scrollX == null) { const xs = owned(st, me).map(i => T[i].x); const cx = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : MAP.w / 2; S.scrollX = cx / MAP.w * wrap.scrollWidth - wrap.clientWidth / 2; }
    wrap.scrollLeft = S.scrollX;
  });
}
