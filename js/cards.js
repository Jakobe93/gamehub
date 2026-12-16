// Shared playing-card helpers for the trick-taking games and Cribbage.
import { h, cardEl, COLORS } from './ui.js';
import { shuffle } from './engine.js';

export const SUITS = ['S', 'H', 'D', 'C'];
export function deck(ranks) { const d = []; for (const s of SUITS) for (const r of ranks) d.push({ r, s }); return shuffle(d); }
export const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const same = (a, b) => a && b && a.r === b.r && a.s === b.s;
export const cardKey = c => c.r + c.s;
const SUIT_ORDER = { S: 0, H: 1, C: 2, D: 3 };
export function sortHand(hand, suitOf = c => c.s, rankOf = c => c.r) {
  return hand.sort((a, b) => SUIT_ORDER[suitOf(a)] - SUIT_ORDER[suitOf(b)] || rankOf(a) - rankOf(b));
}
export function removeCard(hand, c) { const i = hand.findIndex(x => same(x, c)); if (i < 0) throw new Error('You don\'t have that card'); return hand.splice(i, 1)[0]; }

// Replace other players' hands with their sizes
export function hideHands(st, seat, key = 'hands') {
  const v = { ...st };
  v[key] = st[key].map((hd, i) => i === seat ? hd : hd.length);
  return v;
}

// Table seats relative to the viewer: viewer at the bottom, play order runs clockwise (left, top, right)
export function positions(n, viewer) {
  const v = viewer >= 0 ? viewer : 0;
  const slots = n === 2 ? ['s', 'n'] : n === 3 ? ['s', 'w', 'e'] : ['s', 'w', 'n', 'e'];
  const out = {};
  for (let k = 0; k < n; k++) out[(v + k) % n] = slots[k];
  return out;
}

// Felt table showing the current trick and each player's tag
export function trickTable({ players, viewer, trick = [], turn = [], tag = () => '', center = null, hidden = [] }) {
  const pos = positions(players.length, viewer);
  const t = h('div', { class: 'trick' });
  players.forEach((p, i) => {
    if (hidden.includes(i)) return;
    const played = trick.find(x => x.seat === i);
    const name = h('div', { class: 'pname' + (turn.includes(i) ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` } }, (i === viewer ? 'You' : p.name) + (tag(i) ? ' · ' + tag(i) : ''));
    const slot = h('div', { class: 'slot-' + pos[i] }, pos[i] === 's' ? [played ? cardEl(played.c, { small: true }) : null, name] : [name, played ? cardEl(played.c, { small: true }) : null]);
    t.append(slot);
  });
  if (center) t.append(h('div', { class: 'mid' }, center));
  return h('div', { class: 'table' }, t);
}

// The viewer's hand; ok(c) says whether a card can be tapped right now
export function handRow(cards, { ok = () => false, onTap = null, sel = [] } = {}) {
  const row = h('div', { class: 'hand' });
  const n = cards.length;
  row.style.setProperty('--overlap', n > 10 ? '-26px' : n > 7 ? '-20px' : '-8px');
  const any = cards.some((c, i) => ok(c, i)); // only grey out cards when it's actually your move
  cards.forEach((c, i) => {
    const can = ok(c, i);
    row.append(cardEl(c, { sel: sel.includes(i), dim: onTap && any && !can, onclick: can && onTap ? () => onTap(c, i) : null }));
  });
  return row;
}
