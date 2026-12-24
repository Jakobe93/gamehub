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

// Seats around an oval relative to the viewer: viewer at the bottom, play order runs clockwise
// (next player on the left). Returns {seat: [x%, y%]} for 2 to 6 players.
export function positions(n, viewer) {
  const v = viewer >= 0 ? viewer : 0, out = {};
  for (let k = 0; k < n; k++) {
    const a = Math.PI / 2 + k * 2 * Math.PI / n;
    out[(v + k) % n] = [50 + 35 * Math.cos(a), 50 + 38 * Math.sin(a)];
  }
  return out;
}

// Felt table showing the current trick and each player's tag
export function trickTable({ players, viewer, trick = [], turn = [], tag = () => '', center = null, hidden = [], sink = null }) {
  const pos = positions(players.length, viewer);
  const t = h('div', { class: 'trick' });
  players.forEach((p, i) => {
    if (hidden.includes(i)) return;
    const played = trick.find(x => x.seat === i);
    const name = h('div', { class: 'pname' + (turn.includes(i) ? ' turn' : ''), style: { borderBottom: `2px solid ${COLORS[i]}` }, 'data-anchor': `seat-${i}`, 'data-sink': sink === i ? 'trick' : null }, (i === viewer ? 'You' : p.name) + (tag(i) ? ' · ' + tag(i) : ''));
    const [x, y] = pos[i], bottom = y > 70;
    const slot = h('div', { class: 'tslot', style: { left: x + '%', top: y + '%' } }, bottom ? [played ? cardEl(played.c, { small: true, from: `seat-${i}`, to: 'trick' }) : null, name] : [name, played ? cardEl(played.c, { small: true, from: `seat-${i}`, to: 'trick' }) : null]);
    t.append(slot);
  });
  if (center) t.append(h('div', { class: 'mid' }, center));
  return h('div', { class: 'table', 'data-anchor': 'deck' }, t);
}

// The viewer's hand; ok(c) says whether a card can be tapped right now
export function handRow(cards, { ok = () => false, onTap = null, sel = [] } = {}) {
  const n = cards.length, row = h('div', { class: 'hand' + (n > 8 ? ' two' : '') });   // on a phone a long hand sits in two rows, every card in full view
  row.style.setProperty('--overlap', n > 10 ? 'calc(var(--cardw) * -0.55)' : n > 7 ? 'calc(var(--cardw) * -0.42)' : 'calc(var(--cardw) * -0.2)');
  const any = cards.some((c, i) => ok(c, i)); // only grey out cards when it's actually your move
  cards.forEach((c, i) => {
    const can = ok(c, i);
    row.append(cardEl(c, { sel: sel.includes(i), dim: onTap && any && !can, onclick: can && onTap ? () => onTap(c, i) : null, from: 'deck' }));
  });
  return row;
}
