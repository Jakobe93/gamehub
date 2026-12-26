// The odd pieces and Midnight Tide on the screen: how they look, what the first one of each tells you, and the round's panels and shots.
// The rules are in stormglass-core.js.
import { h, btn } from '../ui.js';
import { W, H, POWDER, COINX, MOON, LANTERN, LIGHT, FUSE, CURSE, NIGHT, ORB, isPowder, nightPay } from './stormglass-core.js';
import { loadSave, store } from './stormglass-voyage.js';
import { panel, gi } from './stormglass-port.js';
import { snd } from './stormglass-sound.js';

// any piece of the board, plain or odd
export function piece(g, cls = '') {
  if (g <= ORB) return h('i', { class: `sg-g g${g} ${cls}` });
  const lamp = g >= LANTERN, tag = isPowder(g) ? FUSE[g] : g === COINX ? 'x5' : lamp ? 'x' + LIGHT[g - LANTERN] : '';
  return h('i', { class: `sg-g sg-o o${lamp ? 6 : g - POWDER} ${cls}` }, lamp ? h('i', { class: 'sg-g sg-o o7' }) : null, tag ? h('em', null, String(tag)) : null);
}

// ---------- the first time you meet one ----------
const TIPS = {
  powder: ['Powder anchor', `It matches with other anchors and hits for ${FUSE[POWDER]} more. You also collect the eight pieces around it.`],
  fuse: ['The fuse is lit', 'The number is its damage. It climbs every turn: 5, 10, 15. Leave it any longer and it goes off on whoever’s turn it is.'],
  coin: ['Cursed doubloon', `It matches with anything, and that match pays five times as much. It also costs you ${CURSE} health.`],
  moon: ['A fallen moon', `Nothing matches it. Get ${NIGHT.need === 4 ? 'four' : NIGHT.need} of them on the board, and the fight stops for Midnight Tide. There’s only ever one in a row.`],
};
const TELL = [['powder', g => g === POWDER], ['fuse', g => isPowder(g) && g > POWDER], ['coin', g => g === COINX], ['moon', g => g === MOON]];
export function firstOdd(b) {
  const s = loadSave(), hit = TELL.find(([k, f]) => !s.seen?.[k] && b.some(f)); if (!hit) return;
  store({ ...s, seen: { ...s.seen, [hit[0]]: true } }); const [name, text] = TIPS[hit[0]]; panel(name, h('div', { class: 'so-tip' }, piece(b.find(hit[1])), h('p', null, text)), [['Got it', null, 'primary']]);
}

// ---------- the explosion ----------
// six painted frames; x, y and size are percentages of what it goes off in
const FRAMES = [70, 95, 180, 190, 230, 280], LONG = FRAMES.reduce((a, b) => a + b);
export function boomAt(host, x, y, size, after = 0) {
  const e = h('div', { class: 'so-boom', style: `left:${x}%;top:${y}%;width:${size}%` }), f = h('div', { class: 'so-flash', style: `left:${x}%;top:${y}%;width:${size * 1.35}%` }); let t = 0;
  const kf = FRAMES.map((d, i) => { const k = { offset: t / LONG, backgroundPosition: `${i % 3 * 50}% ${Math.floor(i / 3) * 100}%`, easing: 'steps(1, end)' }; t += d; return k; });
  host.append(e, f); e.animate([...kf, { offset: 1, backgroundPosition: '100% 100%' }], { delay: after, duration: LONG });
  e.animate([{ scale: .8, opacity: 1 }, { opacity: 1, offset: .72 }, { scale: 1.1, opacity: 0 }], { delay: after, duration: LONG, easing: 'cubic-bezier(.1, .7, .3, 1)' }).onfinish = () => e.remove();
  f.animate([{ opacity: 0 }, { opacity: .95, offset: .15 }, { opacity: 0 }], { delay: after, duration: 420 }).onfinish = () => f.remove();
}
export const shake = (el, a = 7, ms = 480) => el.animate(Array.from({ length: 11 }, (_, i) => { const k = a * (1 - i / 10); return { translate: `${(i % 2 ? 1 : -1) * k * (i % 3 ? 1 : .5)}px ${(i % 4 < 2 ? 1 : -1) * k * .7}px` }; }), { duration: ms });

// ---------- Midnight Tide ----------
export const sockets = n => h('span', { class: 'so-moons', title: 'Moons on the board', 'aria-label': `${n} of ${NIGHT.need} moons` }, Array.from({ length: NIGHT.need }, (_, i) => piece(MOON, i < n ? '' : 'dark')), h('b', null, `${n}/${NIGHT.need}`));
const box = (name, cls, ...x) => h('div', { class: 'so-box ' + cls }, h('h4', null, name), ...x);
export const nightLeft = n => box('Drops left', 'pips', h('div', { role: 'img', 'aria-label': String(n.drops - n.drop) }, Array.from({ length: n.drops }, (_, i) => piece(MOON, i <= n.drops - n.drop ? '' : 'dark'))));
export const nightHaul = (n, x) => [box('This drop', 'sum', h('p', null, n.cleared ? `${n.cleared} pieces` : '', x ? h('b', null, ` x ${x}`) : null)), box('Your haul', 'tot', h('p', null, String(n.haul)))];
export const nightGun = n => { const { dmg } = nightPay(n); return box('The broadside', 'gun', h('div', { class: 'so-fill' }, h('i', { style: `width:${dmg / n.cap * 100}%` }), h('span', null, `${dmg} of ${n.cap} damage`))); };
export const nightGold = n => [h('p', { class: 'so-note' }, `It loads up to ${n.cap}. After that, your haul turns into gold.`), h('p', { class: 'so-gold' }, gi('chest'), `+${nightPay(n).gold} gold`)];

// the four moons leave the board, meet in the middle and become one
export function moonrise(board, cells, drops) {
  const m = h('div', { class: 'so-moon' }, piece(MOON)), sky = h('div', { class: 'so-sky' }), card = h('div', { class: 'so-card' }, m, h('h2', null, 'Midnight Tide'), h('p', null, `${drops === 8 ? 'Eight' : drops} drops, one swap in each. Ghost lanterns multiply what a drop pays.`)); board.append(sky, card);
  const R = board.getBoundingClientRect(), K = m.getBoundingClientRect(), last = { fill: 'both' };
  sky.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 200, duration: 700, ...last });
  for (const c of cells) {
    const r = c.getBoundingClientRect(), f = piece(MOON, 'so-fly'); Object.assign(f.style, { left: r.left - R.left + 'px', top: r.top - R.top + 'px', width: r.width + 'px', height: r.height + 'px' }); board.append(f); c.style.visibility = 'hidden';
    const to = `translate(${K.left + K.width / 2 - r.left - r.width / 2}px, ${K.top + K.height / 2 - r.top - r.height / 2}px)`;
    f.animate([{ transform: 'none' }, { transform: 'scale(1.35)', filter: 'brightness(1.15)', offset: .28, easing: 'cubic-bezier(.5, 0, .6, 1)' }, { transform: `${to} scale(1.5)`, filter: 'brightness(1.3)' }], { duration: 960, ...last }).onfinish = () => f.remove();
  }
  m.animate([{ opacity: 0, scale: .45, filter: 'brightness(1.8)' }, { opacity: 1, scale: 1.12, filter: 'brightness(1.2)', offset: .45 }, { opacity: 1, scale: 1, filter: 'none' }], { delay: 940, duration: 560, ...last });
  card.children[1].animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { delay: 1250, duration: 320, ...last }); card.children[2].animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1500, duration: 300, ...last });
  setTimeout(() => snd('bell', .5), 950);
  return () => { for (const e of [card, sky]) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, ...last }).onfinish = () => e.remove(); };
}
// what the round came to; it closes on its own, so nobody else in a room is kept waiting
export const nightOver = (root, e) => new Promise(done => {
  const go = () => { clearTimeout(t); el.remove(); done(); }, t = setTimeout(go, 9000);
  const el = h('div', { class: 'sg-end sv-end so-end' }, h('h2', null, 'The tide goes out'), h('p', { class: 'so-tot' }, String(e.haul)), h('p', null, `Your best drop paid ${e.best}.`),
    h('p', { class: 'so-line' }, h('i', { class: 'sg-g g4' }), `${e.dmg} damage`), e.gold ? h('p', { class: 'so-line' }, gi('chest'), `${e.gold} gold to keep`) : null, btn('Back to the fight', go, 'primary big'));
  root.append(el); el.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1.03)', offset: .7 }, { opacity: 1, transform: 'none' }], 320); snd('win', .5);
});
export const centre = i => [(i % W + .5) / W * 100, (Math.floor(i / W) + .5) / H * 100];
