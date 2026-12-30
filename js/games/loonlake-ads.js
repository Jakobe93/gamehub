// Reel Lakes: fake ads. Nothing in them is real or for sale. Watching one to the end is worth a worm.
import { h, modal } from '../ui.js';
import { asset } from '../assets.js';
import { playSound, preloadSounds } from '../sfx.js';

const LONG = 15;
const ADS = [
  { id: 'socks', name: 'Forever Socks', line: ['Warm since 1974.', 'Washed twice.'], say: '“My wife left. The socks stayed.”', small: 'A satisfied customer, probably', dark: '#b04a00', sound: 'bub-pop2' },
  { id: 'tin', name: 'Dehydrated Water', line: ['Just add water.'], say: 'Now 40% drier!', small: 'Serving suggestion: a wet glass', dark: '#0b3f8a', sound: 'splash' },
  { id: 'moose', name: 'Moose Mutual', line: ['It’s not if.', 'It’s when.'], say: 'Ask Gary about bundling your canoe.', small: 'Gary is a moose. Gary cannot read.', dark: '#1c5a26', sound: 'goose-honk1' },
];
let next = Math.floor(Math.random() * ADS.length);
const pic = id => asset(`assets/loonlake/ad-${id}.webp`);
export const loadAds = () => { preloadSounds([...ADS.map(a => a.sound), 'win']); for (const a of ADS) new Image().src = pic(a.id); };

// plays the next ad over `root`; done(true) once it has been watched to the end, done(false) if it was left early
export function showAd(root, worm, done) {
  const a = ADS[next++ % ADS.length], num = h('b', null, String(LONG)), ring = h('button', { class: 'loon-count', 'aria-label': 'Leave the ad' }, num);
  const foot = h('div', { class: 'loon-bar worm' }, worm, h('b', null, 'Your worm is on its way')), claim = h('div', { class: 'claim' }, foot);
  const el = h('div', { class: 'loon-ad', role: 'dialog', 'aria-label': `A pretend ad for ${a.name}`, style: { background: a.dark } }, h('div', { class: 'show' }, h('div', { class: 'pic', style: { backgroundImage: `url("${pic(a.id)}")` } }),
    h('div', { class: 'over', style: { background: `linear-gradient(${a.dark}cc, ${a.dark}00 38%, ${a.dark}00 62%, ${a.dark} 82%)` } }),
    h('div', { class: 'row' }, h('span', null, 'Totally real ad'), ring), h('div', { class: 'top' }, h('h2', null, a.name), a.line.map((l, i) => h('p', { style: { animationDelay: `${2.2 + i * 1.8}s` } }, l))),
    h('div', { class: 'low' }, h('p', { style: { animationDelay: '7.5s' } }, a.say), h('small', { style: { animationDelay: '10.5s' } }, a.small), claim)));
  let left = LONG, last = performance.now(), over = false;
  const end = won => { if (over) return; over = true; clearInterval(tick); el.remove(); done(won); };
  // the clock only runs while the ad can be seen: not in a hidden tab, nor under a question
  const tick = setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
    if (!root.isConnected) { clearInterval(tick); return; }
    if (document.hidden || document.querySelector('.modal-bg')) return;
    left = Math.max(0, left - dt); num.textContent = String(Math.ceil(left)); ring.style.setProperty('--left', `${left / LONG * 100}%`);
    if (left) return;
    clearInterval(tick); playSound('win', { vol: .4 }); num.textContent = '✕'; ring.setAttribute('aria-label', 'Close the ad'); foot.lastChild.textContent = 'Take your worm'; foot.classList.add('ready');
    const b = h('button', { class: 'take', 'aria-label': 'Take your worm', onclick: () => end(true) }, foot); claim.append(b); b.focus({ preventScroll: true });
  }, 100);
  ring.onclick = () => { if (!left) { end(true); return; } modal('Leave the ad?', 'No worm if you leave now.', [['Keep watching', null], ['Leave', () => end(false), 'danger']]); };
  root.append(el); playSound(a.sound, { vol: .5 }); ring.focus({ preventScroll: true });
}
