// Table furniture shared by the casino games: seats around a felt oval and chip amounts.
import { h } from './ui.js';

export const fmt = n => Number(n || 0).toLocaleString('en-US');
// Which painted chip a bet shows: the biggest denomination it reaches
export const chipCls = n => 'c' + ([500, 100, 25].find(d => n >= d) || 5);
export const chipTag = (n, cls = '') => h('span', { class: 'chipamt ' + cls }, fmt(n));

// seatEl(i) -> element for seat i; the viewer sits at the bottom, play runs clockwise
export function ring(n, viewer, seatEl, center) {
  const t = h('div', { class: 'ring' }), v = viewer >= 0 ? viewer : 0;
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + ((i - v + n) % n) * 2 * Math.PI / n;
    const x = 50 + 36 * Math.cos(a), y = 52 + 34 * Math.sin(a);
    t.append(h('div', { class: 'rseat', style: { left: x + '%', top: y + '%' } }, seatEl(i)));
  }
  if (center) t.append(h('div', { class: 'rmid' }, center));
  return h('div', { class: 'table ringtable' }, t);
}

// Bet picker: chip buttons that add to an amount, with clear and a max
export function betPicker({ value, max, min = 0, onChange, steps = [5, 25, 100, 500] }) {
  const add = v => onChange(Math.min(max, value + v));
  return h('div', { class: 'betpick' },
    h('div', { class: 'betval' }, h('span', { class: 'muted small' }, 'BET'), h('b', null, fmt(value))),
    h('div', { class: 'row center' }, steps.filter(s => s <= max).map(s => h('button', { class: 'pchip c' + s, onclick: () => add(s) }, fmt(s))),
      h('button', { class: 'btn small', onclick: () => onChange(min) }, 'Clear'), h('button', { class: 'btn small', onclick: () => onChange(max) }, 'Max')));
}
