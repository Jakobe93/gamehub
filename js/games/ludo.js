import { leveled, mixHidden, die, freshDice, hideFuture } from '../botkit.js';
import { h, dieEl, scoreStrip } from '../ui.js';
import { fail, say, rnd } from '../engine.js';
import { sfx } from '../sfx.js';

// 52-square loop on a 15x15 grid, starting at red's start square, going clockwise.
const PATH = [];
const seg = (pts) => PATH.push(...pts);
for (let x = 1; x <= 5; x++) PATH.push([x, 6]);
for (let y = 5; y >= 0; y--) PATH.push([6, y]);
seg([[7, 0], [8, 0]]);
for (let y = 1; y <= 5; y++) PATH.push([8, y]);
for (let x = 9; x <= 14; x++) PATH.push([x, 6]);
seg([[14, 7], [14, 8]]);
for (let x = 13; x >= 9; x--) PATH.push([x, 8]);
for (let y = 9; y <= 14; y++) PATH.push([8, y]);
seg([[7, 14], [6, 14]]);
for (let y = 13; y >= 9; y--) PATH.push([6, y]);
for (let x = 5; x >= 0; x--) PATH.push([x, 8]);
seg([[0, 7], [0, 6]]);
const START = [0, 13, 26, 39];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const HOME_COL = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]];
const BASE = [[0, 0], [9, 0], [9, 9], [0, 9]]; // top-left cell of each 6x6 yard
const CNAME = ['Red', 'Green', 'Yellow', 'Blue'];
const CCOL = ['#ef4444', '#22c55e', '#eab308', '#3b82f6'];
const FIN = 56; // progress: -1 yard, 0..50 loop, 51..55 home column, 56 finished

function posXY(c, q, t) {
  if (q === -1) { const [bx, by] = BASE[c]; return [bx + 1.5 + (t % 2) * 2, by + 1.5 + Math.floor(t / 2) * 2]; }
  if (q === FIN) return [7 + (c === 1 || c === 2 ? 0.25 : -0.25), 7 + (c >= 2 ? 0.25 : -0.25)];
  if (q <= 50) return PATH[abs(c, q)];
  return HOME_COL[c][q - 51];
}
const colorsFor = n => n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
const abs = (color, prog) => (START[color] + prog) % 52;

function moves(st, seat) {
  const d = st.die, out = [];
  st.tok[seat].forEach((p, t) => {
    if (p === FIN) return;
    if (p === -1) { if (d === 6) out.push(t); return; }
    if (p + d <= FIN) out.push(t);
  });
  return out;
}

export default {
  meta: { levels: true, id: 'ludo', name: 'Ludo', min: 2, max: 4, blurb: 'Race all four tokens home. Knock rivals back to their yard.',
    rules: 'Roll a <b>6</b> to bring a token out. Move one token by the number rolled. Land on an opponent (not on a ★ safe square) to send it back to its yard. A 6, a capture or getting a token home earns another roll. You need an exact roll to get home. First to bring all four tokens home wins.<br><br><b>Three 6s</b> (option, on): roll three 6s in a row and your turn ends.',
    options: [{ key: 'three6', label: 'Three 6s ends your turn', def: true, choices: [['On', true], ['Off', false]] }] },
  view: st => hideFuture(st),
  setup(p, o = {}) { return { p, three6: o.three6 !== false, sixes: 0, mv: 0, col: colorsFor(p.length), tok: p.map(() => [-1, -1, -1, -1]), turn: 0, die: 0, phase: 'roll', done: null, log: [], rollId: 0, last: null }; },
  turn: st => st.done ? [] : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const next = () => { st.phase = 'roll'; st.sixes = 0; st.turn = (st.turn + 1) % st.p.length; };
    if (a.type === 'roll') {
      if (st.phase !== 'roll') fail('Move a token');
      st.die = die(st); st.rollId++;
      st.sixes = st.die === 6 ? (st.sixes || 0) + 1 : 0;
      if (st.three6 && st.sixes >= 3) { say(st, `${st.p[seat].name} rolls a third 6 in a row: turn over`); next(); return; }
      if (!moves(st, seat).length) { say(st, `${st.p[seat].name} rolls ${st.die}: no moves.`); if (st.die !== 6) next(); }
      else st.phase = 'move';
      return;
    }
    if (a.type === 'move') {
      if (st.phase !== 'move') fail('Roll first');
      if (!moves(st, seat).includes(a.t)) fail('That token can\'t move');
      const color = st.col[seat];
      const from = st.tok[seat][a.t];
      const p = from === -1 ? 0 : from + st.die;
      st.tok[seat][a.t] = p;
      st.mv = (st.mv || 0) + 1;
      st.last = { seat, t: a.t, from, to: p, id: st.mv };
      let bonus = st.die === 6;
      if (p === FIN) { bonus = true; say(st, `${st.p[seat].name} gets a token home!`); }
      if (p <= 50) {
        const sq = abs(color, p);
        if (!SAFE.has(sq)) st.tok.forEach((toks, s) => {
          if (s === seat) return;
          toks.forEach((q, i) => { if (q >= 0 && q <= 50 && abs(st.col[s], q) === sq) { toks[i] = -1; bonus = true; say(st, `${st.p[seat].name} knocks ${st.p[s].name} back to the yard!`); } });
        });
      }
      if (st.tok[seat].every(q => q === FIN)) { st.done = { w: [seat] }; say(st, `${st.p[seat].name} wins!`); return; }
      if (bonus) st.phase = 'roll'; else next();
      return;
    }
    fail('Unknown action');
  },
  bot(st, seat) { return leveled(this, st, seat, () => this.oldBot(st, seat), {
      actions: () => st.phase === 'roll' ? null : moves(st, seat).map(t => ({ type: 'move', t })),
      redeal: freshDice, maxSteps: 40,
      score: (w, s) => { const prog = t => t.reduce((a, q) => a + (q < 0 ? -8 : q), 0), mine = prog(w.tok[s]); return (w.done ? (w.done.w.includes(s) ? 500 : -500) : 0) + mine - Math.max(...w.tok.filter((_, i) => i !== s).map(prog)); }, rollouts: [24, 24],
    }); },
  oldBot(st, seat) {
    if (st.phase === 'roll') return { type: 'roll' };
    const ms = moves(st, seat), color = st.col[seat];
    let best = -1e9, pick = ms[0];
    for (const t of ms) {
      const p = st.tok[seat][t], np = p === -1 ? 0 : p + st.die;
      let v = np - Math.max(p, 0);
      if (np === FIN) v += 60;
      if (p === -1) v += 40;
      if (np <= 50) {
        const sq = abs(color, np);
        if (!SAFE.has(sq)) st.tok.forEach((toks, s) => { if (s !== seat) toks.forEach(q => { if (q >= 0 && q <= 50 && abs(st.col[s], q) === sq) v += 80 + q; }); });
        if (SAFE.has(sq)) v += 15;
        // danger: opponents 1-6 behind
        st.tok.forEach((toks, s) => { if (s !== seat) toks.forEach(q => { if (q >= 0 && q <= 50) { const dist = (sq - abs(st.col[s], q) + 52) % 52; if (dist >= 1 && dist <= 6 && !SAFE.has(sq)) v -= 25; } }); });
      } else v += 20;
      if (v > best) { best = v; pick = t; }
    }
    return { type: 'move', t: pick };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    const home = st.tok.map(t => t.filter(q => q === FIN).length);
    el.append(scoreStrip(st.p.map((p, i) => ({ ...p, name: `${p.name}` })), home, st.done ? st.done.w : [st.turn], (v, i) => h('span', null, h('b', { style: { color: CCOL[st.col[i]] } }, '● ' + CNAME[st.col[i]]), ` ${v}/4 home`)));
    const ms = mine && st.phase === 'move' ? moves(st, ctx.seat) : [];
    el.append(h('div', { class: 'status' }, st.done ? `${st.p[st.done.w[0]].name} wins!` : mine ? (st.phase === 'roll' ? (st.sixes ? `Rolled a 6: roll again${st.three6 && st.sixes === 2 ? ' (a third 6 ends your turn)' : ''}` : 'Roll the die') : 'Tap a glowing token to move') : `${st.p[st.turn].name}'s turn`));
    const g = h('div', { class: 'ludo' });
    const cell = (x, y, cls, style, kids) => g.append(h('div', { class: 'lc ' + (cls || ''), style: { gridColumn: x + 1, gridRow: y + 1, ...(style || {}) } }, kids));
    // yards
    [0, 1, 2, 3].forEach(c => { const [bx, by] = BASE[c]; g.append(h('div', { class: 'yard', style: { gridColumn: `${bx + 1} / span 6`, gridRow: `${by + 1} / span 6`, background: CCOL[c] + '33', borderColor: CCOL[c] } })); });
    // track
    PATH.forEach(([x, y], i) => {
      const startOf = START.indexOf(i);
      cell(x, y, 'trk' + (SAFE.has(i) ? ' safe' : ''), startOf >= 0 ? { background: CCOL[startOf] + '88' } : null, SAFE.has(i) && startOf < 0 ? '★' : '');
    });
    HOME_COL.forEach((cells, c) => cells.forEach(([x, y]) => cell(x, y, 'trk', { background: CCOL[c] + '77' })));
    cell(6, 6, 'center', { gridColumn: '7 / span 3', gridRow: '7 / span 3' }, '');
    // tokens: group by position
    const spots = new Map();
    st.tok.forEach((toks, s) => toks.forEach((q, t) => {
      const c = st.col[s];
      const xy = posXY(c, q, t);
      const k = xy.join(',');
      if (!spots.has(k)) spots.set(k, []);
      spots.get(k).push({ s, t, c, xy });
    }));
    for (const list of spots.values()) list.forEach((tk, k) => {
      const can = tk.s === ctx.seat && ms.includes(tk.t);
      const off = list.length > 1 ? (k - (list.length - 1) / 2) * 0.22 : 0;
      g.append(h('div', {
        'data-k': `tok-${tk.s}-${tk.t}`,
        class: 'tok' + (can ? ' can' : '') + (st.last && st.last.seat === tk.s && st.last.t === tk.t ? ' moved' : ''),
        style: { left: `${((tk.xy[0] + 0.5 + off) / 15) * 100}%`, top: `${((tk.xy[1] + 0.5 + off) / 15) * 100}%`, background: CCOL[tk.c] },
        onclick: can ? () => ctx.send({ type: 'move', t: tk.t }) : null
      }));
    });
    el.append(h('div', { class: 'ludo-wrap' }, g));
    // walk the moved token square by square
    const L = st.last, S = ctx.store;
    if (L && S.walkId !== L.id) {
      const first = S.walkId == null; S.walkId = L.id;
      if (!first && L.from >= 0 && L.to - L.from > 1) requestAnimationFrame(() => {
        const tok = g.querySelector(`[data-k="tok-${L.seat}-${L.t}"]`); if (!tok?.animate || !tok.isConnected) return;
        tok.getAnimations().forEach(a => a.cancel());
        const u = g.clientWidth / 15, c = st.col[L.seat], end = posXY(c, L.to, L.t);
        const frames = []; for (let q = L.from; q <= L.to; q++) { const xy = posXY(c, q, L.t); frames.push({ translate: `${(xy[0] - end[0]) * u}px ${(xy[1] - end[1]) * u}px` }); }
        frames[frames.length - 1].translate = '0px 0px';
        tok.animate(frames, { duration: 130 * (frames.length - 1), easing: 'linear' });
        for (let k = 1; k < frames.length; k++) setTimeout(() => sfx('tick'), 130 * k);
      });
    }
    const fresh = ctx.store.r !== st.rollId; ctx.store.r = st.rollId;
    const row = h('div', { class: 'row center' }, dieEl(st.die || 0, { roll: fresh && st.die }));
    if (mine && st.phase === 'roll') row.append(h('button', { class: 'btn primary big', onclick: () => ctx.send({ type: 'roll' }) }, 'Roll'));
    el.append(row);
  }
};
