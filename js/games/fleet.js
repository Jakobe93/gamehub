import { h, btn, logEl, COLORS } from '../ui.js';
import { fail, say, rnd, shuffle, humanSeats } from '../engine.js';
import { sfx, buzz } from '../sfx.js';
import { uiIcon } from '../icons.js';

// Fleet: hide your ships, hunt theirs. 2–4 admirals, last fleet afloat wins.
const N = 10, CELLS = N * N;
export const SHIPS = [['Carrier', 5], ['Battleship', 4], ['Cruiser', 3], ['Submarine', 3], ['Destroyer', 2]];
const COLS = 'ABCDEFGHIJ';
const name = i => `${COLS[i % N]}${Math.floor(i / N) + 1}`;
const rc = i => [Math.floor(i / N), i % N];
const cellsOf = (start, len, vert) => Array.from({ length: len }, (_, k) => start + (vert ? k * N : k));

export function fits(cells, len, vert, start) {
  const [r, c] = rc(start);
  return vert ? r + len <= N : c + len <= N;
}
// Random layout. Ships don't touch each other (not even corners) when it can manage that.
export function randomFleet(spacing = true) {
  for (let tries = 0; tries < 200; tries++) {
    const used = new Set(), out = [];
    let ok = true;
    for (const [nm, len] of SHIPS) {
      let placed = false;
      for (let k = 0; k < 300 && !placed; k++) {
        const vert = Math.random() < 0.5, start = rnd(CELLS);
        if (!fits(null, len, vert, start)) continue;
        const cells = cellsOf(start, len, vert);
        if (cells.some(i => used.has(i))) continue;
        if (spacing && tries < 150 && cells.some(i => around(i).some(j => used.has(j)))) continue;
        cells.forEach(i => used.add(i)); out.push({ name: nm, len, cells }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return out;
  }
  throw new Error('Could not place fleet');
}
function around(i) { const [r, c] = rc(i), out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const R = r + dr, C = c + dc; if ((dr || dc) && R >= 0 && R < N && C >= 0 && C < N) out.push(R * N + C); } return out; }
function validFleet(ships) {
  if (!Array.isArray(ships) || ships.length !== SHIPS.length) return false;
  const used = new Set();
  return SHIPS.every(([nm, len], k) => {
    const s = ships[k]; if (!s || !Array.isArray(s.cells) || s.cells.length !== len) return false;
    const cells = s.cells.map(x => x | 0).sort((a, b) => a - b);
    if (cells.some(i => i < 0 || i >= CELLS || used.has(i))) return false;
    const horiz = cells.every((x, j) => x === cells[0] + j) && Math.floor(cells[0] / N) === Math.floor(cells[len - 1] / N);
    const vert = cells.every((x, j) => x === cells[0] + j * N);
    if (!horiz && !vert) return false;
    cells.forEach(i => used.add(i)); return true;
  });
}

const alive = st => st.p.map((_, i) => i).filter(i => !st.out[i]);
const afloat = (st, s) => st.ships[s].filter(x => !x.sunk).length;
const enemies = (st, s) => alive(st).filter(i => i !== s);
function nextTurn(st) {
  const a = alive(st); let s = st.turn;
  do s = (s + 1) % st.p.length; while (st.out[s]);
  st.turn = s; st.shotsLeft = st.mode === 'salvo' ? afloat(st, s) : 1;
  if (!a.includes(st.aim[s]) || st.aim[s] === s) st.aim[s] = enemies(st, s)[0];
}
// Fire one shell at target cell. Returns 'm', 'h' or 's' (sunk).
function shell(st, by, t, i, ev) {
  const b = st.boards[t];
  if (b[i]) return null;
  const ship = st.ships[t].find(x => x.cells.includes(i));
  st.stats[by].shots++;
  if (!ship) { b[i] = 'm'; ev.push({ i, r: 'm' }); return 'm'; }
  b[i] = 'h'; st.stats[by].hits++;
  if (ship.cells.every(c => b[c] === 'h')) {
    ship.sunk = true; ev.push({ i, r: 's', ship: ship.name });
    (st.later ||= []).push(`${st.p[by].name} sinks ${st.p[t].name}'s ${ship.name}!`);
    if (!afloat(st, t)) { st.out[t] = true; st.place.push(t); st.later.push(`${st.p[t].name}'s fleet is gone!`); }
    return 's';
  }
  ev.push({ i, r: 'h' }); return 'h';
}
function afterShot(st, seat, hit) {
  const left = alive(st);
  if (left.length === 1) { st.done = { w: left }; say(st, `${st.p[left[0]].name} rules the waves!`); return; }
  if (st.out[st.aim[seat]]) st.aim[seat] = enemies(st, seat)[0];
  if (st.mode === 'chain' && hit) return; // a hit earns another shot
  st.shotsLeft--;
  if (st.shotsLeft <= 0) nextTurn(st);
}

export default {
  meta: { id: 'fleet', name: 'Fleet', min: 2, max: 4, hidden: true, botDelay: 1300,
    blurb: 'Hide your ships, hunt theirs. Sonar, torpedoes and barrages.',
    rules: 'Everyone secretly places five ships on their own 10×10 sea: Carrier (5), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2). Ships can\'t overlap and must run straight across or down. Then take turns firing at a square of an enemy sea. <b>Splash</b> is a miss, <b>fire</b> is a hit, and when every square of a ship is hit it <b>sinks</b>. Lose your whole fleet and you\'re out; the last admiral afloat wins. With 3 or 4 players, pick which enemy to aim at each turn.<br><br><b>Arsenal</b> (on by default), one of each per game, each uses a shot: <b>Sonar</b> pings a 3×3 area and tells you how many ship squares hide there. <b>Torpedo</b> runs along a row from the left and hits the first ship it meets, marking the water it passes. <b>Barrage</b> hits five squares in a plus shape.<br><br><b>Modes:</b> <b>Classic</b>, one shot a turn. <b>Hit again</b>: a hit earns another shot. <b>Salvo</b>: one shot for each of your ships still afloat.',
    options: [
      { key: 'mode', label: 'Mode', def: 'classic', choices: [['Classic', 'classic'], ['Hit again', 'chain'], ['Salvo', 'salvo']] },
      { key: 'arsenal', label: 'Arsenal (sonar, torpedo, barrage)', def: true, choices: [['On', true], ['Off', false]] },
      { key: 'level', label: 'Bot level', def: 'hard', choices: [['Easy', 'easy'], ['Normal', 'normal'], ['Hard', 'hard']] },
    ] },
  setup(p, o = {}) {
    const n = p.length;
    return {
      p, mode: o.mode || 'classic', arsenal: o.arsenal !== false, level: o.level || 'hard',
      phase: 'place', ready: p.map(() => false), ships: p.map(() => randomFleet()), boards: p.map(() => Array(CELLS).fill(0)),
      out: p.map(() => false), place: [], aim: p.map((_, i) => (i + 1) % n), kit: p.map(() => ({ sonar: 1, torpedo: 1, barrage: 1 })),
      pings: [], stats: p.map(() => ({ shots: 0, hits: 0 })), turn: 0, shotsLeft: 1, last: null, shotId: 0, log: [], done: null,
    };
  },
  view(st, seat) {
    const v = { ...st };
    v.ships = st.ships.map((fl, i) => i === seat || st.done ? fl : fl.filter(x => x.sunk));
    v.pings = st.pings.filter(x => x.by === seat);
    return v;
  },
  turn(st) {
    if (st.done) return humanSeats(st);
    if (st.phase === 'place') return st.p.map((_, i) => i).filter(i => !st.ready[i]);
    return [st.turn];
  },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'place') {
      if (st.ready[seat]) fail('Already ready');
      if (a.type === 'ready') {
        if (a.ships) { if (!validFleet(a.ships)) fail('Ships overlap or don\'t fit'); st.ships[seat] = SHIPS.map(([nm, len], k) => ({ name: nm, len, cells: a.ships[k].cells.map(x => x | 0) })); }
        st.ready[seat] = true; say(st, `${st.p[seat].name} is ready`);
        if (st.ready.every(Boolean)) { st.phase = 'battle'; st.turn = rnd(st.p.length); st.shotsLeft = st.mode === 'salvo' ? 5 : 1; say(st, `Battle stations! ${st.p[st.turn].name} fires first`); }
        return;
      }
      fail('Place your ships first');
    }
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'aim') { const t = a.target | 0; if (!enemies(st, seat).includes(t)) fail('Pick an enemy'); st.aim[seat] = t; return; }
    const t = a.target | 0;
    if (!enemies(st, seat).includes(t)) fail('Pick an enemy fleet');
    st.aim[seat] = t;
    const ev = [], kit = st.kit[seat], i = a.cell | 0;
    if (i < 0 || i >= CELLS) fail('Off the map');
    let hit = false, weapon = a.type;
    if (a.type === 'fire') {
      if (st.boards[t][i]) fail('Already fired there');
      hit = shell(st, seat, t, i, ev) !== 'm';
      say(st, `${st.p[seat].name} fires at ${name(i)}: ${hit ? 'hit!' : 'miss'}`);
    } else if (a.type === 'sonar' || a.type === 'torpedo' || a.type === 'barrage') {
      if (!st.arsenal || !kit[a.type]) fail('None left');
      kit[a.type]--;
      if (a.type === 'sonar') {
        const [r, c] = rc(i), area = [];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const R = r + dr, C = c + dc; if (R >= 0 && R < N && C >= 0 && C < N) area.push(R * N + C); }
        const n = area.filter(j => st.boards[t][j] !== 'h' && st.ships[t].some(x => x.cells.includes(j))).length;
        st.pings.push({ by: seat, target: t, c: i, n, id: st.shotId + 1 });
        st.stats[seat].shots++;
        say(st, `${st.p[seat].name} pings ${st.p[t].name}'s sea with sonar`);
      } else if (a.type === 'torpedo') {
        const row = Math.floor(i / N);
        for (let c = 0; c < N; c++) { const j = row * N + c; if (st.boards[t][j] === 'm' || st.boards[t][j] === 'h') continue; const r2 = shell(st, seat, t, j, ev); if (r2 !== 'm') { hit = true; break; } }
        say(st, `${st.p[seat].name} launches a torpedo along row ${row + 1}: ${hit ? 'impact!' : 'it runs clear'}`);
      } else {
        const [r, c] = rc(i);
        for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const R = r + dr, C = c + dc; if (R >= 0 && R < N && C >= 0 && C < N && !st.boards[t][R * N + C]) if (shell(st, seat, t, R * N + C, ev) !== 'm') hit = true; if (st.out[t]) break; }
        say(st, `${st.p[seat].name} calls a barrage on ${name(i)}: ${ev.filter(e => e.r !== 'm').length} hit${ev.filter(e => e.r !== 'm').length === 1 ? '' : 's'}`);
      }
    } else fail('Unknown order');
    (st.later || []).forEach(m => say(st, m)); st.later = null;
    st.shotId++;
    st.last = { id: st.shotId, by: seat, target: t, weapon, cell: i, ev };
    afterShot(st, seat, hit);
  },
  bot(st, seat) {
    if (st.done) return { type: 'next' };
    if (st.phase === 'place') return { type: 'ready', ships: randomFleet().map(s => ({ cells: s.cells })) };
    return botMove(st, seat);
  },
  render(el, st, ctx) { renderFleet(el, st, ctx); },
};

// ---------- bot: probability density hunting ----------
function density(st, t, hunt) {
  const b = st.boards[t], heat = Array(CELLS).fill(0);
  const sunkCells = new Set(st.ships[t].filter(x => x.sunk).flatMap(x => x.cells));
  const remaining = SHIPS.map(s => s[1]).slice();
  st.ships[t].filter(x => x.sunk).forEach(x => { const k = remaining.indexOf(x.len); if (k >= 0) remaining.splice(k, 1); });
  const hits = b.map((x, i) => x === 'h' && !sunkCells.has(i) ? i : -1).filter(i => i >= 0);
  for (const len of remaining) for (let start = 0; start < CELLS; start++) for (const vert of [false, true]) {
    if (!fits(null, len, vert, start)) continue;
    const cells = cellsOf(start, len, vert);
    if (cells.some(i => b[i] === 'm' || sunkCells.has(i))) continue;
    const cover = cells.filter(i => b[i] === 'h').length;
    const w = hits.length && hunt !== false ? (cover ? 1 + cover * 30 : 1) : 1;
    for (const i of cells) if (!b[i]) heat[i] += w;
  }
  return { heat, hits };
}
function botMove(st, seat) {
  const level = st.level || 'hard', opts = enemies(st, seat);
  // choose the enemy: one we've wounded, else the strongest fleet
  let t = opts.find(e => density(st, e).hits.length) ?? [...opts].sort((a, b) => afloat(st, b) - afloat(st, a))[0];
  const { heat, hits } = density(st, t);
  const free = heat.map((v, i) => st.boards[t][i] ? -1 : i).filter(i => i >= 0);
  if (level === 'easy' && (!hits.length || Math.random() < 0.4)) return { type: 'fire', target: t, cell: free[rnd(free.length)] };
  let best = -1, cell = free[0];
  heat.forEach((v, i) => {
    if (st.boards[t][i]) return;
    let score = v;
    if (level === 'normal' && !hits.length) score = ((Math.floor(i / N) + i) % 2 === 0 ? 1 : 0.2) * (1 + Math.random());
    score *= 1 + Math.random() * 0.15;
    if (score > best) { best = score; cell = i; }
  });
  const kit = st.kit[seat];
  if (st.arsenal && level !== 'easy') {
    if (hits.length && kit.barrage) return { type: 'barrage', target: t, cell };
    if (!hits.length && kit.sonar && st.stats[seat].shots >= 4 && Math.random() < 0.4) return { type: 'sonar', target: t, cell: Math.max(11, Math.min(88, cell)) };
    if (!hits.length && kit.torpedo && st.stats[seat].shots >= 8 && Math.random() < 0.3) {
      let bestRow = 0, bestSum = -1;
      for (let r = 0; r < N; r++) { const s = heat.slice(r * N, r * N + N).reduce((x, y) => x + y, 0); if (s > bestSum) { bestSum = s; bestRow = r; } }
      return { type: 'torpedo', target: t, cell: bestRow * N };
    }
  }
  return { type: 'fire', target: t, cell };
}

// ---------- art ----------
function shipSVG(len, vert, kind) {
  const W = len * 100, H = 100, NS = 'http://www.w3.org/2000/svg';
  const sub = kind === 'Submarine';
  const top = sub ? 26 : 16, bot = sub ? 74 : 84;
  const hull = `M10 50 Q10 ${top + 2} 38 ${top} L${W - 80} ${top} Q${W - 14} ${top + 4} ${W - 4} 50 Q${W - 14} ${bot - 4} ${W - 80} ${bot} L38 ${bot} Q10 ${bot - 2} 10 50Z`;
  let deck = '';
  if (kind === 'Carrier') {
    deck = `<rect x="30" y="26" width="${W - 110}" height="48" rx="6" fill="#5b6675"/><path d="M40 50 H${W - 90}" stroke="#e8edf3" stroke-width="3" stroke-dasharray="14 10"/><rect x="${W * 0.55}" y="18" width="46" height="18" rx="3" fill="#9aa7b6"/><rect x="${W * 0.55 + 12}" y="10" width="16" height="12" rx="2" fill="#c6d0dc"/>`;
  } else if (sub) {
    deck = `<rect x="${W * 0.42}" y="38" width="${W * 0.16}" height="24" rx="10" fill="#4a5563"/><rect x="${W * 0.47}" y="30" width="10" height="12" rx="3" fill="#6b7686"/><path d="M30 50 H${W - 60}" stroke="#ffffff22" stroke-width="2"/>`;
  } else {
    const turrets = kind === 'Battleship' ? [0.2, 0.36, 0.8] : kind === 'Cruiser' ? [0.22, 0.78] : [0.75];
    const bridge = kind === 'Destroyer' ? 0.32 : 0.55;
    deck = turrets.map(f => `<circle cx="${W * f}" cy="50" r="15" fill="#4a5563" stroke="#c6d0dc" stroke-width="3"/><rect x="${W * f + 6}" y="46" width="34" height="8" rx="3" fill="#c6d0dc"/>`).join('') +
      `<rect x="${W * bridge - 28}" y="30" width="56" height="40" rx="6" fill="#9aa7b6"/><rect x="${W * bridge - 16}" y="38" width="32" height="24" rx="4" fill="#c6d0dc"/><circle cx="${W * bridge}" cy="50" r="6" fill="#4a5563"/>`;
  }
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', vert ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `<defs><linearGradient id="steel${len}${vert ? 'v' : 'h'}" x1="0" y1="0" ${vert ? 'x2="1" y2="0"' : 'x2="0" y2="1"'}><stop offset="0" stop-color="#aab6c4"/><stop offset=".5" stop-color="#7d8a9a"/><stop offset="1" stop-color="#55606e"/></linearGradient></defs>` +
    `<g ${vert ? `transform="translate(${H} 0) rotate(90)"` : ''}><path d="${hull}" fill="url(#steel${len}${vert ? 'v' : 'h'})" stroke="#2b333d" stroke-width="4"/>${deck}</g>`;
  return svg;
}
const vertOf = cells => cells.length > 1 && cells[1] - cells[0] === N;
function shipEl(ship, cls = '') {
  const [r, c] = rc(Math.min(...ship.cells)), vert = vertOf([...ship.cells].sort((a, b) => a - b));
  return h('div', { class: 'fl-ship ' + cls, style: { left: c * 10 + '%', top: r * 10 + '%', width: (vert ? 1 : ship.len) * 10 + '%', height: (vert ? ship.len : 1) * 10 + '%' } }, shipSVG(ship.len, vert, ship.name));
}

// ---------- screen ----------
function gridEl({ cls = '', cells, onCell, ships = [], marks, pings = [], preview = null, fresh = null, label }) {
  const wrap = h('div', { class: 'fl-board ' + cls });
  const sea = h('div', { class: 'fl-sea' });
  for (let i = 0; i < CELLS; i++) {
    const m = marks[i], f = fresh?.get(i);
    sea.append(h('div', {
      class: 'fl-cell' + (m === 'm' ? ' miss' : m === 'h' ? ' hit' : '') + (f ? ' fresh f-' + f : '') + (preview?.has(i) ? ' pv' : '') + (onCell && !m ? ' can' : ''),
      'data-i': i, onclick: onCell ? () => onCell(i) : null,
    }, m === 'h' ? h('i', { class: 'fire' }) : m === 'm' ? h('i', { class: 'dot' }) : null));
  }
  ships.forEach(s => sea.append(shipEl(s, s.sunk ? 'sunk' : '')));
  pings.forEach(p => { const [r, c] = rc(p.c); sea.append(h('div', { class: 'fl-ping', style: { left: (Math.max(0, c - 1)) * 10 + '%', top: (Math.max(0, r - 1)) * 10 + '%', width: ((Math.min(N - 1, c + 1) - Math.max(0, c - 1)) + 1) * 10 + '%', height: ((Math.min(N - 1, r + 1) - Math.max(0, r - 1)) + 1) * 10 + '%' } }, h('b', null, String(p.n)))); });
  const cols = h('div', { class: 'fl-cols' }, [...COLS].map(x => h('span', null, x)));
  const rows = h('div', { class: 'fl-rows' }, Array.from({ length: N }, (_, k) => h('span', null, String(k + 1))));
  if (label) wrap.append(h('div', { class: 'fl-label' }, label));
  wrap.append(h('div', { class: 'fl-frame' }, h('i'), cols, rows, sea));
  return wrap;
}

function renderFleet(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['f' + me] ||= {}), my = st.ships[me] || [];
  // fleet status strip
  el.append(h('div', { class: 'fl-strip' }, st.p.map((p, i) => h('div', { class: 'fl-adm' + (st.turn === i && st.phase === 'battle' && !st.done ? ' on' : '') + (st.out[i] ? ' out' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, i === me ? 'You' : p.name),
    h('div', { class: 'fl-pips' }, SHIPS.map(([nm, len]) => { const sunk = st.ships[i].some(x => x.name === nm && x.sunk) || (st.out[i]); return h('i', { class: sunk ? 'gone' : '', style: { width: len * 5 + 'px' }, title: nm }); }))))));

  if (st.phase === 'place') return renderPlace(el, st, ctx);

  const myTurn = !st.done && st.turn === me;
  const L = st.last, fresh = L && S.shot !== L.id ? L : null;
  if (L) S.shot = L.id;
  // sounds and buzz for the newest shot
  if (fresh) {
    sfx(fresh.weapon === 'torpedo' ? 'torpedo' : fresh.weapon === 'sonar' ? 'ping' : 'whistle');
    const worst = fresh.ev.some(e => e.r === 's') ? 's' : fresh.ev.some(e => e.r === 'h') ? 'h' : fresh.ev.length ? 'm' : null;
    const lag = fresh.weapon === 'torpedo' ? 900 : fresh.weapon === 'sonar' ? 0 : 750; // let the shot fly before it lands
    setTimeout(() => { if (worst === 's' || worst === 'h') sfx('boom', worst === 's'); else if (worst === 'm') sfx('splash'); }, lag);
    if (fresh.target === me && worst && worst !== 'm') buzz(worst === 's' ? [120, 60, 200] : [80]);
  }
  // status line
  let status;
  if (st.done) status = st.done.w.includes(me) ? 'Victory! Your fleet rules the waves' : `${st.p[st.done.w[0]].name} wins the battle`;
  else if (st.out[me]) status = 'Your fleet is sunk. Watching the battle';
  else if (myTurn) status = st.mode === 'salvo' ? `Your salvo: ${st.shotsLeft} shot${st.shotsLeft === 1 ? '' : 's'} left` : 'Your turn: pick a square and fire';
  else status = `${st.p[st.turn].name} is taking aim${st.aim[st.turn] === me ? ' at you' : ''}…`;
  el.append(h('div', { class: 'status' }, status));
  if (fresh) {
    const sunkEv = fresh.ev.find(e => e.r === 's');
    const txt = fresh.weapon === 'sonar' ? `Sonar contact: ${st.pings.find(p => p.id === fresh.id)?.n ?? '?'} ship squares` : sunkEv ? `${sunkEv.ship} sunk!` : fresh.ev.some(e => e.r === 'h') ? 'Direct hit!' : 'Splash';
    if (fresh.by === me || fresh.target === me || ctx.local) el.append(h('div', { class: 'fl-banner ' + (sunkEv ? 'sunk' : fresh.ev.some(e => e.r === 'h') ? 'hit' : 'miss') }, fresh.target === me && fresh.by !== me && fresh.weapon !== 'sonar' ? `${st.p[fresh.by].name}: ${txt}` : txt));
  }

  // which enemy we're looking at
  const foes = st.p.map((_, i) => i).filter(i => i !== me);
  if (S.view == null || S.view === me || !foes.includes(S.view)) S.view = st.aim[me] ?? foes[0];
  if (myTurn && st.out[S.view]) S.view = enemies(st, me)[0];
  if (fresh && fresh.by === me) S.view = fresh.target;
  if (foes.length > 1) el.append(h('div', { class: 'seg fl-foes' }, foes.map(f => h('button', { class: (S.view === f ? 'on' : '') + (st.out[f] ? ' out' : ''), onclick: () => { S.view = f; if (myTurn && !st.out[f]) ctx.send({ type: 'aim', target: f }); else ctx.rerender(); } }, st.p[f].name + (st.out[f] ? ' (sunk)' : '')))));
  const t = S.view;
  const canFire = myTurn && !st.out[t];
  // weapon picker
  const kit = st.kit[me] || {};
  S.weapon ||= 'fire';
  if (!kit[S.weapon] && S.weapon !== 'fire') S.weapon = 'fire';
  // aiming preview for area weapons
  const pv = new Set(), cen = S.pick;
  if (canFire && cen != null && S.weapon !== 'fire') {
    const [r, c] = rc(cen);
    if (S.weapon === 'sonar') for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const R = r + dr, C = c + dc; if (R >= 0 && R < N && C >= 0 && C < N) pv.add(R * N + C); }
    if (S.weapon === 'barrage') for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const R = r + dr, C = c + dc; if (R >= 0 && R < N && C >= 0 && C < N) pv.add(R * N + C); }
    if (S.weapon === 'torpedo') for (let k = 0; k < N; k++) pv.add(r * N + k);
  }
  const freshMap = fresh && fresh.target === t ? new Map(fresh.ev.map(e => [e.i, e.r])) : null;
  const onCell = canFire ? i => {
    if (S.weapon === 'fire') { if (st.boards[t][i]) return; ctx.send({ type: 'fire', target: t, cell: i }); return; }
    if (S.pick === i) { const w = S.weapon; S.pick = null; S.weapon = 'fire'; ctx.send({ type: w, target: t, cell: i }); return; }
    S.pick = i; ctx.rerender();
  } : null;
  const target = gridEl({ cls: 'target' + (freshMap && [...freshMap.values()].some(r => r !== 'm') ? ' shake' : '') + (canFire ? ' armed w-' + S.weapon : ''), marks: st.boards[t], ships: st.ships[t], pings: st.pings.filter(p => p.target === t), preview: pv, fresh: freshMap, onCell, label: `${st.p[t].name}'s waters` });
  if (fresh && fresh.target === t && fresh.weapon === 'torpedo' && fresh.ev.length) {
    const lastI = fresh.ev[fresh.ev.length - 1].i, [r, c] = rc(lastI);
    target.querySelector('.fl-sea').append(h('div', { class: 'fl-torp', style: { top: r * 10 + '%', width: (c + 1) * 10 + '%', '--n': c + 1 } }));
  }
  el.append(target);
  if (canFire && st.arsenal) {
    const W = [['fire', 'Shell', null], ['sonar', 'Sonar', kit.sonar], ['torpedo', 'Torpedo', kit.torpedo], ['barrage', 'Barrage', kit.barrage]];
    el.append(h('div', { class: 'fl-kit' }, W.map(([k, lab, n]) => h('button', { class: 'fl-w' + (S.weapon === k ? ' on' : ''), disabled: k !== 'fire' && !n, onclick: () => { S.weapon = k; S.pick = null; ctx.rerender(); } }, uiIcon('w_' + k, 'wi'), lab, n != null ? h('b', null, String(n)) : null))));
    if (S.weapon !== 'fire') el.append(h('div', { class: 'muted center small' }, S.pick == null ? { sonar: 'Tap the centre of a 3×3 area to ping', torpedo: 'Tap a row to aim the torpedo', barrage: 'Tap the centre of the barrage' }[S.weapon] : 'Tap the same square again to launch'));
  }
  // own waters
  const mineFresh = fresh && fresh.target === me ? new Map(fresh.ev.map(e => [e.i, e.r])) : null;
  if (st.boards[me]) el.append(gridEl({ cls: 'own' + (mineFresh && [...mineFresh.values()].some(r => r !== 'm') ? ' shake' : ''), marks: st.boards[me], ships: my, fresh: mineFresh, label: 'Your fleet' }));
  if (st.done) {
    el.append(h('div', { class: 'fl-stats' }, h('b', null, 'Gunnery report'), st.p.map((p, i) => { const s = st.stats[i]; return h('div', null, h('span', { style: { color: COLORS[i] } }, p.name), ` ${s.hits}/${s.shots} hits · ${s.shots ? Math.round(100 * s.hits / s.shots) : 0}%`); })));
  }
  el.append(logEl(st.log));
}

function renderPlace(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['f' + me] ||= {});
  if (st.ready[me]) { el.append(h('div', { class: 'status' }, 'Fleet deployed. Waiting for the others…')); el.append(gridEl({ cls: 'own', marks: Array(CELLS).fill(0), ships: st.ships[me], label: 'Your fleet' })); return; }
  if (!S.layout) S.layout = st.ships[me].map(s => ({ name: s.name, len: s.len, cells: s.cells.slice() }));
  const L = S.layout;
  el.append(h('div', { class: 'status' }, 'Deploy your fleet'));
  el.append(h('div', { class: 'muted center small' }, S.sel == null ? 'Tap a ship to pick it up, then tap where it should go' : `Moving the ${L[S.sel].name}: tap a square for its bow, or Rotate`));
  const taken = k => new Set(L.flatMap((s, j) => j === k ? [] : s.cells));
  const tryPlace = (k, start, vert) => {
    const s = L[k]; if (!fits(null, s.len, vert, start)) return false;
    const cells = cellsOf(start, s.len, vert), used = taken(k);
    if (cells.some(i => used.has(i))) return false;
    s.cells = cells; return true;
  };
  const board = gridEl({ cls: 'own place', marks: Array(CELLS).fill(0), ships: [], onCell: i => {
    const at = L.findIndex(s => s.cells.includes(i));
    if (S.sel == null) { if (at >= 0) { S.sel = at; ctx.rerender(); } return; }
    if (at === S.sel) { S.sel = null; ctx.rerender(); return; }
    const s = L[S.sel], vert = vertOf(s.cells);
    if (tryPlace(S.sel, i, vert) || tryPlace(S.sel, i, !vert)) { S.sel = null; ctx.rerender(); }
    else if (at >= 0) { S.sel = at; ctx.rerender(); }
    else ctx.toast('No room there');
  } });
  const sea = board.querySelector('.fl-sea');
  L.forEach((s, k) => sea.append(shipEl(s, S.sel === k ? 'sel' : '')));
  el.append(board);
  el.append(h('div', { class: 'fl-tray' }, L.map((s, k) => h('button', { class: 'fl-tship' + (S.sel === k ? ' on' : ''), onclick: () => { S.sel = S.sel === k ? null : k; ctx.rerender(); } }, h('span', { class: 'mini' }, shipSVG(s.len, false, s.name)), `${s.name} (${s.len})`))));
  el.append(h('div', { class: 'row center' },
    btn('Rotate', () => { if (S.sel == null) return ctx.toast('Pick a ship first'); const s = L[S.sel]; const start = Math.min(...s.cells); if (!tryPlace(S.sel, start, !vertOf(s.cells))) ctx.toast('No room to rotate'); ctx.rerender(); }, 'small', S.sel == null),
    btn('Shuffle', () => { S.layout = randomFleet().map(s => ({ name: s.name, len: s.len, cells: s.cells })); S.sel = null; ctx.rerender(); }, 'small'),
    btn('Ready', () => { ctx.send({ type: 'ready', ships: L.map(s => ({ cells: s.cells })) }); S.layout = null; S.sel = null; }, 'primary big')));
}
