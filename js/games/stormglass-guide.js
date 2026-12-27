// How to play Stormglass: a short book with the game's own pieces. It opens by itself at the first fight, and from the ? button.
import { h, btn } from '../ui.js';
import { panel, gi } from './stormglass-port.js';
import { loadSave, store } from './stormglass-voyage.js';
import { snd } from './stormglass-sound.js';
import { asset } from '../assets.js';
import { piece } from './stormglass-odd.js';
import { COINX, HOT, LANTERN, MOON } from './stormglass-core.js';

const glass = (g, cls = '') => h('i', { class: `sg-g g${g} ${cls}` });
const sea = (rows, cls = '') => h('div', { class: 'sh-sea ' + cls, style: `--n:${rows[0].length}`, 'aria-hidden': 'true' }, rows.flat().map(c => h('span', { class: c[1] || '' }, glass(c[0]))));
const line = (pic, name, text) => h('div', { class: 'sh-line' }, pic, h('p', null, h('b', null, name), ' ', text));
const PAGES = [
  ['Line up three', () => [sea([[[3], [2], [0, 'dn'], [6]], [[0, 'hit'], [0, 'hit'], [2, 'up'], [1]]], 'swap'),
    h('p', null, 'Swap two pieces side by side to line up three or more. Drag a piece, or tap one and then the one next to it. Then your enemy takes a turn, on the same board.')]],
  ['What the pieces do', () => [line(h('span', { class: 'sh-four' }, [0, 1, 2, 3].map(g => glass(g))), 'Lamp, Tide, Kelp and Storm', 'fill your four vials. You spend them on abilities. A vial holds 20.'),
    line(glass(4), 'Anchors', 'hit your enemy for 2 each.'), line(glass(6), 'Floats', 'give you 1 shield each. Shield takes the hit before your health does.'), line(glass(5), 'Coins', 'are gold to spend in port. Three or more also add 1 to every vial.')]],
  ['Use your abilities', () => [h('div', { class: 'sg-kit sh-kit' }, h('div', { class: 'sg-sp' }, glass(0), h('div', null, h('b', null, 'Lantern Swing'), h('p', null, '10 damage.')), h('span', { class: 'sg-cost' }, h('span', null, glass(0), '7')))),
    h('p', null, 'The numbers are what an ability costs. The gold line under it fills as you collect that glass.'), h('p', null, 'When the plate lights up gold, it’s ready. Tap it, then tap Cast. Most abilities use up your turn.')]],
  ['Go for four and five', () => [h('div', { class: 'sh-pair' }, sea([[[1, 'hit'], [1, 'hit'], [1, 'hit'], [1, 'hit']]]), h('b', null, 'Another turn')), h('div', { class: 'sh-pair' }, sea([[[3, 'hit'], [3, 'hit'], [3, 'hit'], [3, 'hit'], [3, 'hit']]]), h('b', null, 'A storm orb'), glass(7, 'orb')),
    h('p', null, 'The pieces have to touch: a line, an L or a T all count, and so do chains that fall into place.'), h('p', null, 'Swap a storm orb with any piece to collect every piece of that kind. Using one doesn’t give you another turn by itself.')]],
  ['Watch the tide', () => [sea([[[2], [6], [4], [0]], [[1, 'wet'], [1, 'wet'], [1, 'wet'], [3, 'wet']]], 'tide'),
    h('p', null, 'The sea comes in and out over the bottom rows. Everything you match underwater counts double.'), h('p', null, 'The countdown at the top counts your enemy’s turns too. Extra damage from sailors and gear isn’t doubled.')]],
  ['Odd pieces', () => [line(piece(HOT), 'Powder anchors', 'match as anchors and hand you the eight pieces around them. The number is their damage: it goes up by 1 every turn and stops at 15. At 15 they also go off when they drop, so clear something underneath.'),
    line(piece(COINX), 'Cursed doubloons', 'match with anything and make it pay five times over, up to 30 damage. Each one costs you 8 health.')]],
  ['Midnight Tide', () => [line(piece(MOON), 'Moons', 'can’t be matched, and each row only holds one. Four on the board, and you get eight drops: a new board each time, with one swap.'), line(piece(LANTERN + 4), 'Ghost lanterns', 'multiply every piece that drop cleared. Three more moons give you three more drops.'),
    h('p', null, 'Your haul brings up brass, timber and sea silk for refits, up to eight pieces. It doesn’t touch your enemy.')]],
  ['Sail the voyage', () => [line(gi('chest'), 'Win fights', 'for gold, experience and gear. Finish with 60% of your health for three stars, 30% for two.'), line(gi('anchor'), 'Stop in port', 'to buy gear, fit out your ship and hire a mate.'), line(gi('chart'), 'Captain and ship', 'is where you spend your level points and wear your gear.'),
    line(h('span', { class: 'sh-flag' }, '⚑'), 'Losing badly?', 'Lose, and you keep the gold you picked up and learn a little. Tap Leave, and you get nothing.')]],
  ['Between fights', () => [line(h('img', { src: asset('assets/stormglass/d_bell.webp'), alt: '', class: 'sh-pic' }), 'Dive a wreck', 'for brass, timber and sea silk. The bell needs a fight between dives.'), line(h('img', { src: asset('assets/stormglass/d_timber.webp'), alt: '', class: 'sh-pic' }), 'Send a mate on an errand', 'if they’re not sailing with you. Ask in the Leaky Barrel.'), line(gi('cutlass'), 'Refit your gear', 'at the shipwright. Every refit has a catch, and you can always swap back.')]],
  ['Know your enemy', () => [line(glass(4), 'They hit harder than you', 'and it gets worse the further you sail. A piece that does 2 for you can do nearly 4 for them.'), line(glass(3), 'They fill vials too.', 'Tap one of their abilities to read it, and match the glass it needs before they do.'), line(glass(1), 'Spring tides are shared.', 'Call the water in and it stays for their next turn as well.')]],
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
