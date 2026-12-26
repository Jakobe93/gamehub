// How to play Stormglass: a short book with the game's own pieces. It opens by itself at the first fight, and from the ? button.
import { h, btn } from '../ui.js';
import { panel, gi } from './stormglass-port.js';
import { loadSave, store } from './stormglass-voyage.js';
import { snd } from './stormglass-sound.js';

const glass = (g, cls = '') => h('i', { class: `sg-g g${g} ${cls}` });
const sea = (rows, cls = '') => h('div', { class: 'sh-sea ' + cls, style: `--n:${rows[0].length}`, 'aria-hidden': 'true' }, rows.flat().map(c => h('span', { class: c[1] || '' }, glass(c[0]))));
const line = (pic, name, text) => h('div', { class: 'sh-line' }, pic, h('p', null, h('b', null, name), ' ', text));
const PAGES = [
  ['Line up three', () => [sea([[[3], [2], [0, 'dn'], [6]], [[0, 'hit'], [0, 'hit'], [2, 'up'], [1]]], 'swap'),
    h('p', null, 'Swap two pieces side by side to line up three or more. Drag a piece, or tap one and then the one next to it. Then your enemy takes a turn.')]],
  ['What the pieces do', () => [line(h('span', { class: 'sh-four' }, [0, 1, 2, 3].map(g => glass(g))), 'Lamp, Tide, Kelp and Storm', 'fill your four vials. You spend them on abilities.'),
    line(glass(4), 'Anchors', 'hit your enemy for 2 each.'), line(glass(6), 'Floats', 'give you 1 shield each. Shield takes the hit before your health does.'), line(glass(5), 'Coins', 'are gold to spend in port. Three or more also add 1 to every vial.')]],
  ['Use your abilities', () => [h('div', { class: 'sg-kit sh-kit' }, h('div', { class: 'sg-sp' }, glass(0), h('div', null, h('b', null, 'Lantern Swing'), h('p', null, '10 damage.')), h('span', { class: 'sg-cost' }, h('span', null, glass(0), '7')))),
    h('p', null, 'The numbers are what an ability costs. The gold line under it fills as you collect that glass.'), h('p', null, 'When the plate lights up gold, it’s ready. Tap it, then tap Cast. Most abilities use up your turn.')]],
  ['Go for four and five', () => [h('div', { class: 'sh-pair' }, sea([[[1, 'hit'], [1, 'hit'], [1, 'hit'], [1, 'hit']]]), h('b', null, 'Another turn')), h('div', { class: 'sh-pair' }, sea([[[3, 'hit'], [3, 'hit'], [3, 'hit'], [3, 'hit'], [3, 'hit']]]), h('b', null, 'A storm orb'), glass(7, 'orb')),
    h('p', null, 'Swap a storm orb with any piece to collect every piece of that kind on the board.')]],
  ['Watch the tide', () => [sea([[[2], [6], [4], [0]], [[1, 'wet'], [1, 'wet'], [1, 'wet'], [3, 'wet']]], 'tide'),
    h('p', null, 'The sea comes in and out over the bottom rows. Everything you match underwater counts double.'), h('p', null, 'The top of the board says when the next tide is due.')]],
  ['Sail the voyage', () => [line(gi('chest'), 'Win fights', 'for gold, experience and gear. Finish with most of your health for three stars.'), line(gi('anchor'), 'Stop in port', 'to buy gear, fit out your ship and hire a mate.'), line(gi('chart'), 'Captain and ship', 'is where you spend your level points and wear your gear.'),
    line(h('span', { class: 'sh-flag' }, '⚑'), 'Losing badly?', 'Tap Leave to sail away. You get no gold or experience for that fight.')]],
];
export function guide(first) {
  let at = 0; const page = h('div', { class: 'sh-page' }), nav = h('div', { class: 'sh-nav' });
  const turn = d => { at += d; snd('slide', .3); draw(); };
  const draw = () => {
    const [name, body] = PAGES[at], last = at === PAGES.length - 1;
    page.closest('.modal')?.classList.toggle('sh-last', last); page.replaceChildren(h('h3', null, name), ...body());
    nav.replaceChildren(btn('Back', () => turn(-1), 'small ghost', at === 0), h('span', { class: 'sh-dots', role: 'img', 'aria-label': `Page ${at + 1} of ${PAGES.length}` }, PAGES.map((_, i) => h('i', { class: i === at ? 'on' : '' }))), last ? btn(first ? 'Start' : 'Done', () => close(), 'small primary') : btn('Next', () => turn(1), 'small primary'));
  };
  draw(); const close = panel('How to play', h('div', { class: 'sh' }, page, nav), [[first ? 'Skip' : 'Close', null]]);
}
// Once on each device, when the first fight opens.
export function firstGuide() { const s = loadSave(); if (s.guide) return; store({ ...s, guide: true }); guide(true); }
