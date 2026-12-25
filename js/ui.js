// Small DOM helpers shared by every game renderer.
import { asset } from './assets.js';
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' && tag === 'textarea') el.value = v;   // a textarea ignores the attribute
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}

export const btn = (label, onclick, cls = '', disabled = false) =>
  h('button', { class: 'btn ' + cls, onclick: disabled ? null : onclick, disabled }, label);

const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RED = { H: 1, D: 1 };
export const suitSym = s => SUIT[s];
export const rankLabel = r => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r] || String(r));

// Card backs: three painted with ElevenLabs plus the original; each player picks theirs on the home screen.
export const BACKS = {
  gold: { name: 'Midnight Gold', src: 'assets/backs/gold.jpg' },
  crimson: { name: 'Royal Crimson', src: 'assets/backs/crimson.jpg' },
  neon: { name: 'Neon Night', src: 'assets/backs/neon.jpg' },
  pink: { name: 'Pink Glam', src: 'assets/backs/pink.jpg' },
  original: { name: 'Original', src: 'assets/cards/back.svg' },
};
export function cardBack() { try { const v = localStorage.getItem('gn.cardBack'); return BACKS[v] ? v : 'gold'; } catch { return 'gold'; } }
export function setCardBack(v) { try { localStorage.setItem('gn.cardBack', v); } catch { } }
// card: {r, s}; opts: {onclick, sel, dim, small, back, k, from, to}. k defaults to the card itself; pass k: null for none.
const animAttrs = (o, k) => ({ 'data-k': k, 'data-from': o.from, 'data-to': o.to, 'data-v': o.v, 'data-flip': o.flip ? '' : null, 'data-deal': o.deal ?? null });
export function cardEl(c, opts = {}) {
  const k = opts.k !== undefined ? opts.k : c ? 'c' + c.r + c.s : null;
  if (!c || opts.back) return h('div', { class: 'card back' + (opts.small ? ' small' : ''), ...animAttrs(opts, opts.k ?? null) }, h('img', { src: asset(BACKS[cardBack()].src), alt: '', draggable: 'false' }));
  const cls = ['card', RED[c.s] ? 'red' : 'black'];
  if (opts.sel) cls.push('sel');
  if (opts.dim) cls.push('dim');
  if (opts.small) cls.push('small');
  if (opts.onclick) cls.push('clickable');
  return h('div', { class: cls.join(' '), onclick: opts.onclick || null, ...animAttrs(opts, k) },
    h('img', { src: asset(`assets/cards/${c.s}${rankLabel(c.r)}.svg`), alt: rankLabel(c.r) + SUIT[c.s], draggable: 'false' }));
}

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export function dieEl(v, opts = {}) {
  const d = h('div', { class: 'die' + (opts.held ? ' held' : '') + (opts.onclick ? ' clickable' : '') + (opts.roll ? ' rolling' : ''), onclick: opts.onclick || null, 'data-k': opts.k || null });
  for (let i = 1; i <= 9; i++) d.append(h('i', { class: (v && PIPS[v].includes(i)) ? 'pip' : '' }));
  return d;
}

export function toast(msg, ms = 2200) {
  let box = document.getElementById('toasts');
  const t = h('div', { class: 'toast' }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

export function modal(title, body, actions = [['Close', null]]) {
  const bg = h('div', { class: 'modal-bg' });
  const close = () => bg.remove();
  const box = h('div', { class: 'modal' }, h('h2', null, title),
    typeof body === 'string' ? h('div', { class: 'modal-body', html: body }) : h('div', { class: 'modal-body' }, body),
    h('div', { class: 'row end' }, actions.map(([l, f, c]) => btn(l, () => { close(); f && f(); }, c || ''))));
  bg.append(box);
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  const esc = e => { if (!bg.isConnected) document.removeEventListener('keydown', esc, true); else if (e.key === 'Escape' && bg === [...document.querySelectorAll('.modal-bg')].pop()) { e.preventDefault(); e.stopImmediatePropagation(); close(); document.removeEventListener('keydown', esc, true); } };
  document.addEventListener('keydown', esc, true);
  document.body.append(bg);
  return close;
}

export const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#14b8a6'];
export function playerChip(p, i, extra) {
  return h('span', { class: 'chip', style: { borderColor: COLORS[i % COLORS.length] } },
    h('b', { style: { color: COLORS[i % COLORS.length] } }, '●'), ' ', p.name, p.bot ? h('span', { class: 'botmark' }, 'BOT') : '', extra != null ? h('em', null, ' ' + extra) : null);
}

// Scoreboard strip: rows of [name, value], highlights the active seat
const plain = v => v;
export function scoreStrip(players, values, active = [], fmt = plain) {
  return h('div', { class: 'scores' + (players.length > 4 ? ' many' : '') }, players.map((p, i) =>
    h('div', { class: 'score' + (active.includes(i) ? ' active' : ''), style: { borderColor: COLORS[i % COLORS.length] }, 'data-anchor': `seat-${i}` },
      h('div', { class: 'sname' }, p.name),
      h('div', { class: 'sval', 'data-k': `score-${i}`, 'data-v': String(fmt(values[i], i)).slice(0, 40), 'data-num': fmt === plain && typeof values[i] === 'number' ? values[i] : null }, fmt(values[i], i)))));
}

export function logEl(log) {
  return h('div', { class: 'log' }, (log || []).slice(-4).map(l => h('div', null, l)));
}
