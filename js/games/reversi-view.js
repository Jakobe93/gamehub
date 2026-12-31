// Reversi's screen: the rendered board, discs that turn over along each line, the score and the balance bar.
// The art comes from tools/art/reversi. discs.webp is one row of frames: dark side up, turning, light side up.
import { h } from '../ui.js';
import { asset } from '../assets.js';
import { sfx } from '../sfx.js';
import { movesFor, tally } from './reversi-core.js';

const LAND = 150, STEP = 60, TURN = 330, TOTAL = 800;   // ms: a disc lands, then each ring of discs outward turns
const name = i => 'ABCDEFGH'[i & 7] + ((i >> 3) + 1);
const dist = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));
const same = (a, b) => !!a && a.every((v, i) => v === b[i]);
const url = f => `url("${new URL(asset(`assets/reversi/${f}.webp`), location.href).href}")`;
const vars = (el, o) => { for (const [k, v] of Object.entries(o)) el.style.setProperty(k, v); return el; };

// Is the board now exactly the board last shown plus one move? Only that is animated: not a first look, a new game or a skipped move.
function isMove(was, st) {
  if (!was || st.last == null || was[st.last] != null) return false;
  const b = was.slice(), me = st.b[st.last]; b[st.last] = me;
  for (const i of st.flips || []) b[i] = me;
  return same(b, st.b);
}

function statusText(st, ctx, mine) {
  const nm = i => st.p[i].name, you = ctx.seat === 0 || ctx.seat === 1 ? ctx.seat : -1;
  if (st.done) {
    const { w, score } = st.done;
    if (w == null) return `Draw, ${score[0]} each`;
    if ([0, 1].some(s => movesFor(st.b, s).length)) return w === you ? `You win, ${nm(1 - w)} resigned` : 1 - w === you ? `You resigned, ${nm(w)} wins` : `${nm(1 - w)} resigned, ${nm(w)} wins`;
    return `${w === you ? 'You win' : nm(w) + ' wins'} ${score[w]} to ${score[1 - w]}`;
  }
  if (st.passed != null) return `${st.passed === you ? 'You have' : nm(st.passed) + ' has'} no move, so ${mine ? 'you go' : nm(st.turn) + ' goes'} again`;
  return mine ? 'Your move' : `${nm(st.turn)}’s move`;
}

export function render(el, st, ctx) {
  const mine = !st.done && ctx.seat === st.turn, S = ctx.store, now = performance.now();
  const side = v => v === st.black ? 'blk' : 'wht', disc = (v, cls = '') => h('i', { class: `rv-d ${side(v)} ${cls}` });
  const n = tally(st.b), moves = new Map(mine ? movesFor(st.b, st.turn).map(m => [m.to, m.flips]) : []);

  const was = S.rv;
  if (!was || !same(was.b, st.b)) {
    const move = isMove(was?.b, st);
    S.rv = { b: st.b.slice(), t: move ? now : -1e9, n, from: was?.n || n };
    if (move) sfx('move');
  }
  const age = now - S.rv.t, live = age < TOTAL;   // drawn again part-way through: carry on from there

  const score = h('div', { class: 'rv-score' }, st.p.map((p, i) =>
    h('div', { class: 'score' + (!st.done && st.turn === i ? ' active' : '') + (st.done?.w === i ? ' won' : ''), 'data-anchor': 'seat-' + i },
      disc(i), h('div', { class: 'who' }, h('div', { class: 'sname' }, p.name), h('small', null, `${i === st.black ? 'Black' : 'White'}${st.wins[i] ? ` · ${st.wins[i]} won` : ''}`)),
      h('b', { 'data-k': 'score-' + i, 'data-num': n[i] }, String(n[i])))));
  const share = a => `${a[0] / Math.max(1, a[0] + a[1]) * 100}%`;
  const bar = vars(h('div', { class: `rv-bar ${side(0)}${live ? ' go' : ''}`, role: 'img', 'aria-label': `${n[0]} to ${n[1]}` }, h('i')),
    { '--w': share(n), '--was': share(S.rv.from), '--at': `${LAND - age}ms` });

  const cells = [];
  const preview = (i, on) => { cells[i].classList.toggle('on', on); for (const f of moves.get(i)) cells[f].classList.toggle('turns', on); };
  const grid = h('div', { class: 'rv-grid' + (live ? ' busy' : '') });
  for (let i = 0; i < 64; i++) {
    const v = st.b[i], can = moves.has(i), play = mine && v == null && (can || !st.hints);
    const cls = 'rv-sq' + (st.last === i ? ' last' : '') + (can && st.hints ? ' can' : '');
    let d = null;
    if (v != null) {
      const turned = live && st.flips?.includes(i);
      d = disc(v, turned ? 'turn' : live && st.last === i ? 'land' : '');
      if (turned) d.style.setProperty('--at', `${LAND + (dist(i, st.last) - 1) * STEP - age}ms`);
      else if (live) d.style.setProperty('--at', `${-age}ms`);
    } else if (can && st.hints) d = disc(st.turn, 'ghost');
    const look = on => can && st.hints ? () => preview(i, on) : null;
    cells.push(play
      ? h('button', { type: 'button', class: cls, 'data-i': i, 'aria-label': st.hints ? `${name(i)}, turns ${moves.get(i).length}` : name(i),
        onclick: () => ctx.send({ to: i }), onpointerenter: look(true), onpointerleave: look(false), onfocus: look(true), onblur: look(false) }, d)
      : h('div', { class: cls, role: 'img', 'aria-label': `${name(i)}, ${v == null ? 'empty' : v === st.black ? 'black' : 'white'}` }, d));
    grid.append(cells[i]);
  }
  // Playing from the keyboard: the screen is rebuilt after every move, so put the focus back on the nearest square to play
  const held = document.querySelector('.g-reversi .rv-sq:focus-visible');
  if (held) S.rvKey = +held.dataset.i; else if (document.activeElement && document.activeElement !== document.body) S.rvKey = null;
  if (S.rvKey != null && mine) {
    const next = cells.filter(c => c.tagName === 'BUTTON').sort((a, b) => dist(+a.dataset.i, S.rvKey) - dist(+b.dataset.i, S.rvKey))[0];
    requestAnimationFrame(() => { if (next?.isConnected && document.activeElement === document.body) next.focus({ focusVisible: true, preventScroll: true }); });
  }

  const foot = st.done ? h('button', { class: 'btn primary', onclick: () => ctx.send({ type: 'next' }) }, 'New game')
    : ctx.seat === 0 || ctx.seat === 1 ? h('button', { class: 'btn ghost', onclick: () => ctx.confirm('Resign this game?', () => ctx.send({ type: 'resign' })) }, 'Resign') : null;
  vars(el, { '--rv-board': url('board'), '--rv-discs': url('discs'), '--rv-table': url('table') });
  el.append(score, bar, h('div', { class: 'status', role: 'status' }, statusText(st, ctx, mine)), h('div', { class: 'rv-board' }, grid), h('div', { class: 'row center' }, foot));
}
