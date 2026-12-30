// The voyage's screens between fights: the map, a sea, the port, your captain and ship, and what a fight paid.
import { h, modal, btn } from '../ui.js';
import { asset } from '../assets.js';
import { HEROES, FOES, TRICKS, LEARN, book, captain } from './stormglass-core.js';
import { SEAS, STOPS, SLOTS, GEAR, SHIP, MATES, JOBS, TOP, MAXPT, HP_UP, crewHp, levelOf, buildOf, modsOf, openTo, nextStop, jobsNow, restock, buy, priceOf, reward, loadSave, store, known, kitOf, swapIn } from './stormglass-voyage.js';
import { REFITS, LOOKS, WRECKS, ERRANDS, wrecksOf, diveReady, canPay, refit, paint, freeMates, send, welcome, gearNow } from './stormglass-voyage.js';
import { DECKS, AIR, KINDS } from './stormglass-dive.js';
import { diving } from './stormglass-diveview.js';
import { course } from './stormglass-sail.js';
import { snd, Loops, musicOn, setMusic, noteBtn } from './stormglass-sound.js';

const DIR = 'assets/stormglass/', num = n => n.toLocaleString(), pic = (n, cls = '', alt = '') => h('img', { src: asset(`${DIR}${n}.webp`), class: cls, alt, draggable: 'false' });
const ICONS = ['cutlass', 'pistol', 'coat', 'spyglass', 'bell', 'bottle', 'chest', 'chart', 'axe', 'whip', 'cloak', 'plate', 'slicker', 'doubloon', 'feather', 'pearl', 'lantern', 'clock', 'flask', 'cannon', 'hull', 'sails', 'lamp', 'anchor'];
export const gi = (n, cls = '') => { const k = ICONS.indexOf(n); return h('i', { class: 'sv-i ' + cls, style: { backgroundPosition: `${k % 8 / 7 * 100}% ${Math.floor(k / 8) / 2 * 100}%` } }); };
// a pop-up in the ship's timber, like the rest of the game
export function panel(...a) { const close = modal(...a); [...document.querySelectorAll('.modal')].pop().classList.add('sea'); return close; }
export const salv = (k, cls = '') => pic('d_' + k, 'sv-salv ' + cls, KINDS[k]);
const cost = (v, c) => h('span', { class: 'sv-cost' }, Object.entries(c).map(([k, n]) => h('span', { class: v.salvage[k] < n ? 'no' : '' }, salv(k), String(n))));
const holds = v => h('div', { class: 'sv-holds' }, Object.keys(KINDS).map(k => h('span', { title: KINDS[k] }, salv(k), h('b', null, String(v.salvage[k])))));
// the ship, painted the way you like it
const painted = (v, n, cls) => { const on = Object.values(v.look).filter(id => LOOKS[id]); return on.length ? h('div', { class: cls + ' painted' }, pic(n), on.map(id => pic(`l_${n}_${id}`))) : pic(n, cls); };
const glass = i => h('i', { class: `sg-g g${i}` });
const pips = (n, of) => h('span', { class: 'sv-pip', role: 'img', 'aria-label': `${n} of ${of}` }, Array.from({ length: of }, (_, k) => h('i', { class: k < n ? 'on' : '' })));
const stars = n => h('span', { class: 'sv-stars', role: 'img', 'aria-label': `${n} of 3 stars` }, [1, 2, 3].map(k => h('i', { class: k <= n ? 'on' : '' }, '★')));

export function renderVoyage(el, st, ctx) {
  const ui = ctx.store.hub ||= { at: 'map', tab: 'market', sel: -1 }, s = loadSave(), v = s.v, me = captain(st) === ctx.seat;
  ctx.store.sg = null;
  const go = at => { ui.at = at; ctx.rerender(); }, save = sound => { store(s); if (sound) snd(sound, .5); ctx.rerender(); };
  if (v.hero && restock(v)) store(s);
  ui.loops ||= new Loops(() => ({ [ui.at === 'port' ? 'port' : ui.at === 'sea' && STOPS[ui.sel] ? 'at-' + STOPS[ui.sel].id : 'sea']: ui.at === 'map' ? .16 : .28, [{ port: 'm-harbour', sea: 'm-lantern' }[ui.at] || 'music']: musicOn() ? .12 : 0 }), () => !!document.querySelector('.sv'));
  ui.loops.start();
  tell(st, ctx, v);
  const X = { ui, s, v, st, ctx, me, go, save, lv: levelOf(v.xp), left: levelOf(v.xp).lv - v.pts.reduce((a, b) => a + b, 0) };
  const root = h('div', { class: 'sv at-' + (v.hero ? ui.at : 'start') });
  if (!v.hero) start(root, X); else if (ui.at === 'dive') { el.append(diving(ctx, X, ui)); return; } else ({ map, sea, port, ship, attacks })[ui.at](root, X);
  el.append(root);
  const m = root.querySelector('.sv-map'); if (m) { m.scrollLeft = ui.scroll ?? 0; if (ui.look !== ui.at + ui.sel) { ui.look = ui.at + ui.sel; const p = m.querySelector('.look'); if (p) m.scrollLeft = p.offsetLeft - m.clientWidth / 2; } m.onscroll = () => { ui.scroll = m.scrollLeft; }; }
}
// tell the room who you are bringing
function tell(st, ctx, v) { if (!v.hero) return; const b = buildOf(v); if (JSON.stringify(b) !== JSON.stringify(st.voy.crew[ctx.seat])) setTimeout(() => ctx.send({ type: 'ready', build: b })); }
const top = (X, title, back) => h('div', { class: 'sv-top' }, back ? btn(back[0], () => X.go(back[1]), 'small') : null, h('h2', null, title), h('span', { class: 'sv-sp' }), h('div', { class: 'sv-purse' }, h('span', { class: 'sv-chip lv' }, `Level ${X.lv.lv}`), h('span', { class: 'sv-chip gold' }, gi('chest'), num(X.s.gold)),
  noteBtn(h, !musicOn(), () => { setMusic(!musicOn()); X.ctx.rerender(); })));

// ---------- the first time ----------
function start(root, X) {
  const { ui, v } = X, sel = ui.hero || 'lamplighter', H0 = HEROES[sel];
  root.append(h('div', { class: 'sv-start' }, h('h2', null, 'The Stormglass Voyage'),
    h('p', { class: 'sv-story' }, 'Every great storm in these waters used to be kept in a bottle. Then somebody smashed the shelf. Five bottles didn’t break, five captains grabbed one each, and the weather has been terrible ever since. Go and get them back.'),
    h('div', { class: 'sg-crew' }, Object.entries(HEROES).map(([k, x]) => h('button', { class: k === sel ? 'on' : '', 'aria-pressed': String(k === sel), onclick: () => { ui.hero = k; X.ctx.rerender(); } }, pic('s_' + k), h('b', null, x.name), h('span', null, x.line)))),
    kit(H0), h('p', { class: 'muted center' }, 'You can swap sailors in port whenever you like. Your level, gear and ship stay with you.'),
    h('div', { class: 'row center dock' }, btn(`Set out as the ${H0.name}`, () => { v.hero = sel; X.save('sail'); }, 'primary big'))));
}
// an attack on its plank; with `tap` it is a button
export const mark = s => s.face ? h('i', { class: 'sg-g sg-face', style: { backgroundImage: `url(${JSON.stringify(asset(`${DIR}f_${s.face}.webp`))})` } }) : glass(s.icon ?? s.cost.findIndex(x => x));
const plank = (s, { cls = '', text = s.text, end, tap } = {}) => h(tap ? 'button' : 'div', { class: 'sg-sp ' + cls, onclick: tap }, mark(s), h('div', null, h('b', null, s.name), h('p', null, text)),
  end ? h('em', { class: 'ak-end' }, end) : h('span', { class: 'sg-cost' }, s.cost.map((n, i) => n ? h('span', null, glass(i), String(n)) : null)));
const kit = H0 => h('div', { class: 'sg-kit' }, h('div', { class: 'sg-gift' }, h('b', null, `${H0.hp} health`), H0.gift), H0.spells.map(s => plank(s)));

// ---------- the map ----------
const route = (parts, box) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', box); e.setAttribute('preserveAspectRatio', 'none'); for (const [d, done] of parts) { const p = document.createElementNS(e.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('class', done ? 'done' : ''); e.append(p); } return e; };
function crewRow(X) {
  const { st, me, ctx } = X; if (st.p.length < 2) return null;
  const names = Object.keys(HEROES);
  return h('div', { class: 'sv-crew' }, st.p.map((p, i) => { const b = st.voy.crew[i], hand = p.bot || ctx.local && i !== ctx.seat, hero = b && !hand ? b.hero : st.voy.hands[i], ready = b || hand;
    return h(hand && me ? 'button' : 'div', { class: 'sv-mate' + (ready ? '' : ' wait'), title: hand && me ? 'Swap their sailor' : '', onclick: hand && me ? () => ctx.send({ type: 'hand', seat: i, hero: names[(names.indexOf(hero) + 1) % 4] }) : null }, ready ? pic('s_' + hero) : null, h('div', null, h('b', null, p.name), h('small', null, !ready ? 'Getting ready' : hand ? HEROES[hero].name : `Level ${b.lv} ${HEROES[hero].name}`))); }));
}
function map(root, X) {
  const { v, st, me } = X, won = v.bottles.length, here = SEAS[Math.min(won, 1)], on = Object.keys(v.stars).length;
  const node = (z, i) => { const done = v.bottles.includes(z.id), open = i === 0, next = i === won; return h(open ? 'button' : 'div', { class: `sv-sea${done ? ' done' : ''}${open && !done ? ' now' : ''}${open ? '' : ' lock'}${i === 0 ? ' look' : ''}`, style: { left: z.x + '%', top: z.y + '%' }, onclick: open ? () => X.go('sea') : null },
    h('span', { class: 'f', style: z.face && (open || next) ? { backgroundImage: `url(${JSON.stringify(asset(`${DIR}f_${z.face}.webp`))})` } : null }, z.face && (open || next) ? null : '?', done ? gi('bottle') : null), h('span', { class: 'n' }, h('b', null, z.name), h('small', null, done ? 'Bottle won' : open ? `${on} of 7 beaten` : next ? 'Opens in a later update' : 'Unknown waters'))); };
  root.append(h('div', { class: 'sv-map' }, h('div', { class: 'sv-pic world' }, route([['M250 215C150 330 190 430 330 500', won > 0], ['M430 610C560 640 640 520 730 400M840 300C930 200 1010 160 1130 170M1250 250C1330 330 1380 410 1400 480']], '0 0 1600 900'), SEAS.map(node), painted(v, 'marker', 'sv-ship'))), top(X, 'The Stormglass Voyage'),
    h('div', { class: 'sv-dock' }, h('div', { class: 'sv-bottles', role: 'img', 'aria-label': `${won} of 5 bottles` }, SEAS.map(z => gi('bottle', v.bottles.includes(z.id) ? '' : 'none'))),
      h('div', { class: 'sv-info' }, h('h4', null, `Next bottle: ${here.captain}`), h('h3', null, here.name), h('p', null, here.text, won ? ' That sea opens in a later update. Until then there are stars, gear and Nobody’s Reef.' : '')), crewRow(X),
      h('div', { class: 'sv-acts' }, btn('Port', () => X.go('port')), btn('Captain and ship', () => X.go('ship'), X.left > 0 ? 'ping' : ''), btn(me ? 'Set sail' : 'See the sea', () => X.go('sea'), 'primary big'))));
}

// ---------- a sea ----------
// The ship sails from where it is to the stop you look at. Kept in `ui`, so the map can be redrawn while it is under way.
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const whereIs = s => { const l = s.line, d = l.at(-1).d * ease(Math.min(1, (performance.now() - s.t0) / s.ms)), k = Math.max(1, l.findIndex(p => p.d >= d)), a = l[k - 1], b = l[k], t = b.d > a.d ? Math.min(1, (d - a.d) / (b.d - a.d)) : 1; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k, d }; };
const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
function shipOn(ui, v, [x, y]) {
  const el = painted(v, 'marker', 'sv-ship'), to = x + ',' + y;
  if (ui.trip?.to !== to) {
    const p = ui.trip && !calm() ? whereIs(ui.trip) : { x, y }, line = course(p, { x, y });
    ui.trip = { to, line, t0: performance.now(), ms: calm() || !line.at(-1).d ? 0 : Math.max(900, Math.min(3600, line.at(-1).d * 38)), left: ui.trip?.left };
  }
  const s = ui.trip, foam = cls => h('i', { class: cls, style: { backgroundImage: `url(${asset(DIR + 'x_wave.webp')})` } }), box = h('div', { class: 'sv-boat' }, el, foam('sv-bow'));
  let last = whereIs(s).d;
  const step = () => {
    const p = whereIs(s), on = performance.now() - s.t0 < s.ms, a = s.line[p.k - 1], b = s.line[p.k], dx = (b.x - a.x) * 16 / 9, dy = b.y - a.y;
    if (on && Math.abs(dx) > .15 * Math.abs(dy)) s.left = dx < 0;
    box.style.left = p.x + '%'; box.style.top = p.y + '%'; box.classList.toggle('left', !!s.left); box.classList.toggle('sail', on); box.style.setProperty('--dip', on ? `${Math.max(-7, Math.min(7, dy * 9)).toFixed(1)}deg` : '0deg');
    if (on && p.d - last > 2.2 && box.parentNode) {   // foam left behind on the water
      const f = foam('sv-foam' + (s.left ? ' left' : '')); last = p.d; f.style.left = p.x + '%'; f.style.top = p.y + '%'; f.onanimationend = () => f.remove(); box.before(f);
    }
    if (on && (box.isConnected || performance.now() - s.t0 < 100)) requestAnimationFrame(step);
  };
  step(); return box;
}
function wreckPage(X, w) {
  const { v, ui, s } = X, going = s.dive?.id === w.id, ready = diveReady(v, w.id) || going;
  return [h('div', { class: 'sv-read' }, h('h4', null, 'Wreck dive'), h('h3', null, w.name), h('p', null, w.text),
    h('div', { class: 'sv-box foe' }, pic('d_bell'), h('div', null, h('b', null, 'Three decks down'), h('p', null, `${AIR} breaths of air`))),
    h('div', { class: 'sv-win' }, h('h4', null, 'You can find'), h('div', { class: 'row' }, Object.keys(KINDS).sort((a, b) => (b === w.kind) - (a === w.kind)).map(k => h('span', { class: 'sv-tag' }, salv(k), k === w.kind ? `Lots of ${KINDS[k].toLowerCase()}` : KINDS[k])))),
    h('p', null, 'Come up whenever you like. Run out of air and you lose half of what you found.')),
  h('div', { class: 'sv-acts' }, ready ? btn(going ? 'Carry on diving' : 'Dive', () => { snd('water', .5); ui.dive = w.id; X.go('dive'); }, 'primary big') : h('p', { class: 'muted' }, 'You’ve been down already. Fight once more, and the bell will be ready again.'))];
}
function sea(root, X) {
  const { v, ui, st, me, ctx } = X; if (!openTo(v, ui.sel) && !(ui.sel >= 0 && ui.peek)) ui.sel = nextStop(v);
  const cur = STOPS[ui.sel], open = openTo(v, ui.sel), done = i => !!v.stars[STOPS[i].id], F = FOES[cur.foe], got = v.stars[cur.id] || 0, first = !got, n = st.p.length;
  const wreck = wrecksOf(v).find(w => w.id === ui.wreck), wpin = w => h('button', { class: `sv-stop done wreck${w === wreck ? ' now look' : ''}${diveReady(v, w.id) ? '' : ' rest'}`, style: { left: w.x + '%', top: w.y + '%' }, onclick: () => { ui.wreck = w.id; snd('slide', .4); ctx.rerender(); } }, h('i', null, pic('d_bell')), h('span', null, w.name));
  const pin = (z, i) => z.hidden && !v.chart ? null : h('button', { class: `sv-stop${done(i) ? ' done' : ''}${i === ui.sel && !wreck ? ' now look' : ''}${openTo(v, i) ? '' : ' no'}${z.boss ? ' boss' : ''}`, style: { left: z.x + '%', top: z.y + '%' }, onclick: () => { ui.sel = i; ui.wreck = ''; ui.peek = true; snd('slide', .4); ctx.rerender(); } }, h('i', null, z.hidden ? '✕' : String(i + 1)), h('span', null, z.name, done(i) ? stars(v.stars[z.id]) : null));
  const legs = ['M22 17C30 22 35 20 41 20', 'M56 20C64 24 70 22 76 21', 'M86 25C88 32 88 36 86 40', 'M77 47C68 52 60 52 51 48', 'M36 47C30 48 26 47 21 45', 'M14 51C13 60 16 68 21 73', 'M33 81C46 90 58 88 66 77'];
  root.append(h('div', { class: 'sv-map' }, h('div', { class: 'sv-pic seas' }, route(legs.map((d, i) => [d, openTo(v, i)]), '0 0 100 100'), h('button', { class: 'sv-stop done port', style: { left: '16.5%', top: '15%' }, onclick: () => X.go('port') }, h('i', null, gi('anchor')), h('span', null, 'Gannet Quay')), STOPS.map(pin), wrecksOf(v).map(wpin),
    shipOn(ui, v, wreck ? wreck.moor : cur.moor))), top(X, SEAS[0].name, ['Map', 'map']),
    h('div', { class: 'sv-side' + (ui.rolled === (wreck ? wreck.id : ui.sel) ? '' : ' unroll') }, h('i', { class: 'sv-rod' }), h('div', { class: 'sv-page' }, ...(wreck ? wreckPage(X, wreck) : [h('div', { class: 'sv-read' }, h('h4', null, cur.hidden ? 'Off the chart' : cur.boss ? 'The Baron himself' : `Stop ${ui.sel + 1}`), h('h3', null, cur.name), h('p', null, cur.text),
      h('div', { class: 'sv-box foe' }, pic('f_' + cur.foe), h('div', null, h('b', null, cur.title || F.name), h('p', null, `${crewHp(cur.hp, n)} health${n > 1 ? `, against ${n} of you` : ''}`))),
      cur.rule ? h('div', { class: 'sv-box' }, glass(cur.rule[2]), h('div', null, h('b', null, cur.rule[0]), h('p', null, cur.rule[1]))) : null,
      h('div', { class: 'sv-win' }, h('h4', null, first ? 'You can win' : 'Win it again for'), h('div', { class: 'row' }, h('span', { class: 'sv-tag' }, gi('chest'), `${Math.round(cur.gold * (first ? 1 : .4))} gold`), h('span', { class: 'sv-tag' }, `${Math.round(cur.xp * (first ? 1 : .4))} experience`), cur.drop && !v.own.includes(cur.drop) ? h('span', { class: 'sv-tag' }, gi(cur.drop), GEAR[cur.drop].name) : null, cur.boss && !v.bottles.length ? h('span', { class: 'sv-tag' }, gi('bottle'), SEAS[0].bottle) : null),
        h('p', { class: 'sv-goal' }, stars(got), got === 3 ? 'All three stars' : 'Three stars: win with most of your health left')), crewRow(X)),
      h('div', { class: 'sv-acts' }, !open ? h('p', { class: 'muted' }, 'Beat the stop before it first.') : me ? btn('Fight', () => { snd('sail', .6); ctx.send({ type: 'sail', stop: ui.sel }); }, 'primary big') : h('p', { class: 'muted' }, `${st.p[captain(st)].name} picks the fight.`))])), h('div', { class: 'sv-rod low' }, h('i'))));
  ui.rolled = wreck ? wreck.id : ui.sel;
}

// ---------- the port ----------
const price = (X, what, id, label) => {
  const c = priceOf(X.v, what, id);
  if (c == null) return h('span', { class: 'sv-owned' }, label || 'Owned');
  const short = c - X.s.gold, tag = btn([gi('chest'), num(c)], () => { if (buy(X.s, what, id)) X.save(what === 'ship' ? 'shield' : 'coins'); }, 'sv-buy', short > 0);
  return short > 0 ? h('div', { class: 'sv-short' }, tag, h('small', null, `Need ${num(short)} more`)) : tag;
};
const row = (icon, name, text, end, extra) => h('div', { class: 'sv-row' }, icon, h('div', null, h('b', null, name), h('p', null, text), extra), end);
const subs = (ui, key, tabs, X, dot) => { ui[key] ||= Object.keys(tabs)[0]; return h('div', { class: 'sv-subs' }, Object.entries(tabs).map(([k, t]) => h('button', { class: (ui[key] === k ? 'on' : '') + (dot === k ? ' dot' : ''), 'aria-pressed': String(ui[key] === k), onclick: () => { ui[key] = k; ui.got = ''; snd('slide', .3); X.ctx.rerender(); } }, t))); };
const fitted = () => h('span', { class: 'sv-owned' }, 'Fitted');
const choice = (X, owned, on, c, pick) => on ? fitted() : owned ? btn('Use', pick, 'small') : btn(cost(X.v, c), pick, 'sv-swap', !canPay(X.v, c));
function refits(X) {
  const { v } = X, mine = v.own.filter(id => REFITS[id]);
  return [holds(v), h('p', { class: 'muted' }, mine.length ? 'Change what a piece of gear does. Swap back whenever you like.' : 'Bring some gear and we’ll see what can be done to it.'), mine.map(id => [h('h4', null, GEAR[id].name),
    row(gi(id), 'As it was made', GEAR[id].text, !v.fit[id] ? fitted() : btn('Use', () => { delete v.fit[id]; X.save('shield'); }, 'small')),
    Object.entries(REFITS[id]).map(([k, x]) => row(gi(id), x.name, x.text, choice(X, v.refits.includes(`${id}:${k}`), v.fit[id] === k, x.cost, () => { if (refit(v, id, k)) X.save('shield'); })))])];
}
function paints(X) {
  const { v } = X, part = { sails: ['Sails', 'Cream, with patches.'], hull: ['Hull', 'Green, with opinions.'] };
  return [holds(v), h('div', { class: 'sv-easel' }, painted(v, 'brig', 'sv-try')), Object.entries(part).map(([p, [name, was]]) => [h('h4', null, name), row(gi(p), 'As she was', was, !v.look[p] ? fitted() : btn('Use', () => { delete v.look[p]; X.save('slide'); }, 'small')),
    Object.entries(LOOKS).filter(([, l]) => l.part === p).map(([id, l]) => row(gi(p), l.name, l.text, choice(X, v.looks.includes(id), v.look[p] === id, l.cost, () => { if (paint(v, id)) X.save('slide'); })))])];
}
function errands(X) {
  const { v, ui } = X, free = freeMates(v), who = free.includes(ui.mate) ? ui.mate : free[0], left = a => a.due - v.fights, name = k => MATES[k].name;
  const take = m => { const got = welcome(v, m); if (!got) return; ui.got = got.wreck ? `${name(m)} found ${WRECKS.find(w => w.id === got.wreck).name}. It’s on your map.` : `${name(m)} brought back ${Object.entries(got).map(([k, n]) => `${n} ${KINDS[k].toLowerCase()}`).join(' and ')}.`; X.save('coins'); };
  return [holds(v), ui.got ? h('p', { class: 'sv-got' }, ui.got) : h('p', { class: 'muted' }, 'Mates who aren’t sailing with you can earn their keep. They’re back after your next two fights.'),
    Object.entries(v.away).map(([m, a]) => row(null, name(m), ERRANDS[a.id].name + '.', left(a) <= 0 ? btn('Welcome back', () => take(m), 'small primary') : h('span', { class: 'sv-owned' }, `Back in ${left(a)} fight${left(a) > 1 ? 's' : ''}`))),
    !v.mates.length ? h('p', null, 'Hire a mate first.') : !free.length ? h('p', null, Object.keys(v.away).length ? 'Nobody else is free.' : 'Your only mate is sailing with you. Hire another, and one can go while the other sails.')
      : [h('h4', null, 'Who’s going?'), h('div', { class: 'sv-subs' }, free.map(m => h('button', { class: m === who ? 'on' : '', 'aria-pressed': String(m === who), onclick: () => { ui.mate = m; X.ctx.rerender(); } }, name(m)))),
        Object.entries(ERRANDS).filter(([id]) => id !== 'chart' || v.wrecks.length < WRECKS.length - 1).map(([id, x]) => row(x.pay ? salv(x.pay[0]) : pic('d_bell', 'sv-salv'), x.name, x.text, btn('Send', () => { ui.got = ''; if (send(v, who, id)) X.save('sail'); }, 'small')))]];
}
function port(root, X) {
  const { ui, v, s } = X, T = { market: ['Market', 'Weapons, coats, charms'], wright: ['Shipwright', 'Cannons, hull, sails, lamp'], tavern: ['The Leaky Barrel', 'Hire a mate, hear rumours'] };
  const wins = 3 - (v.wins - v.stockAt), body = {
    market: () => [h('p', { class: 'muted' }, v.stock.length ? `New stock after ${Math.max(1, wins)} more win${wins > 1 ? 's' : ''}.` : 'You have bought the lot. The shelves are bare.'), v.stock.map(id => row(gi(id), GEAR[id].name, GEAR[id].text, price(X, 'gear', id), h('small', null, SLOTS[GEAR[id].slot]))), row(gi('chart'), 'Torn Chart', 'Shows a hidden stop in Lantern Shallows.', price(X, 'chart'))],
    wright: () => [subs(ui, 'yard', { ship: 'The ship', refit: 'Refits', paint: 'Paint' }, X), ui.yard === 'refit' ? refits(X) : ui.yard === 'paint' ? paints(X) : [h('p', { class: 'muted' }, 'She’s called the Second Chance. Be nice about the patches.'), Object.entries(SHIP).map(([id, x]) => row(gi(id), x.name, x.text(v.ship[id]), price(X, 'ship', id, 'Finished'), pips(v.ship[id], 5)))]],
    tavern: () => [subs(ui, 'pub', { mates: 'Mates', errands: 'Errands' }, X, Object.values(v.away).some(a => a.due <= v.fights) ? 'errands' : ''), ui.pub === 'errands' ? errands(X) : [h('p', { class: 'muted' }, 'One mate sails with you at a time.'), Object.entries(MATES).map(([id, m]) => row(null, `${m.name}, ${m.job.toLowerCase()}`, m.text, v.mates.includes(id) ? v.mate === id ? h('span', { class: 'sv-owned' }, 'Aboard') : v.away[id] ? h('span', { class: 'sv-owned' }, 'On an errand') : btn('Bring aboard', () => { v.mate = id; X.save('level'); }, 'small') : price(X, 'mate', id), h('small', null, m.line))),
      h('h4', null, 'Heard at the bar'), v.jobs.length === JOBS.length ? null : h('p', { class: 'muted' }, 'Do one of these in a fight and you get paid.'), jobsNow(v).map(j => h('div', { class: 'sv-row job' }, h('div', null, h('small', null, j.line), h('b', null, j.text), h('span', { class: 'sv-pays' }, 'You earn', gi('chest'), num(j.gold))))), v.jobs.length === JOBS.length ? h('p', { class: 'muted' }, 'Nobody has any more jobs for you.') : null]],
  };
  root.append(h('div', { class: 'sv-town' }), top(X, 'Gannet Quay', ['Map', 'map']),
    h('div', { class: 'sv-tabs' }, Object.entries(T).map(([k, [n, t]]) => h('button', { class: `t-${k}` + (ui.tab === k ? ' on' : ''), 'aria-pressed': String(ui.tab === k), onclick: () => { ui.tab = k; X.ctx.rerender(); } }, h('b', null, n), h('small', null, t)))),
    h('div', { class: 'sv-side shop' }, h('h3', null, T[ui.tab][0]), body[ui.tab]()));
}

// ---------- your captain and ship ----------
function ship(root, X) {
  const { v, lv, left } = X, b = buildOf(v), k = modsOf(b), H0 = HEROES[v.hero], names = ['Lamp', 'Tide', 'Kelp', 'Storm'];
  const wear = slot => panel(SLOTS[slot], h('div', { class: 'sv-list' }, v.own.filter(id => GEAR[id].slot === slot).map(id => row(gi(id), gearNow(v, id).name, gearNow(v, id).text, v.worn[slot] === id ? btn('Take off', () => { delete v.worn[slot]; close(); }, 'small ghost') : btn('Wear', () => { v.worn[slot] = id; close(); }, 'small primary'))), v.own.some(id => GEAR[id].slot === slot) ? null : h('p', { class: 'muted' }, 'Nothing yet. Fights and the market both have some.')));
  const close = () => { document.querySelector('.modal-bg')?.remove(); X.save('coins'); };
  const swap = () => panel('Who is captain?', h('div', { class: 'sg-crew' }, Object.entries(HEROES).map(([id, x]) => h('button', { class: id === v.hero ? 'on' : '', onclick: () => { v.hero = id; close(); } }, pic('s_' + id), h('b', null, x.name), h('span', null, x.line)))));
  root.append(h('div', { class: 'sv-deck' }), top(X, 'Captain and ship', ['Map', 'map']), h('div', { class: 'sv-me' }, pic(v.hero, 'sv-hero', H0.name)), painted(v, 'brig', 'sv-brig'),
    h('div', { class: 'sv-panel gear' }, h('h3', null, 'Gear'), h('div', { class: 'sv-slots' }, Object.keys(SLOTS).map(s => { const id = v.worn[s], more = v.own.filter(g => GEAR[g].slot === s).length; return h('button', { onclick: () => wear(s), class: id ? '' : 'none', title: id ? GEAR[id].text : '' }, id ? gi(id) : h('i', { class: 'sv-i empty' }), h('small', null, SLOTS[s]), h('b', null, id ? GEAR[id].name : more ? 'Choose one' : 'Empty')); })), h('p', { class: 'muted' }, 'Tap a slot to change it.')),
    h('div', { class: 'sv-panel atk' }, h('div', { class: 'sv-head' }, h('h3', null, 'Attacks'), btn('Change', () => X.go('attacks'), 'small')), h('div', { class: 'sg-kit' }, carried(v).map(s => plank(s)))),
    h('div', { class: 'sv-panel me' }, h('div', { class: 'sv-head' }, h('h3', null, `Level ${lv.lv} ${H0.name}`), btn('Swap sailor', swap, 'small')),
      h('div', { class: 'sv-xp' }, h('i', { style: { width: `${lv.need ? lv.xp / lv.need * 100 : 100}%` } }), h('span', null, lv.lv === TOP ? 'Top level for now' : `${lv.xp} of ${lv.need} to level ${lv.lv + 1}`)),
      h('p', null, `${H0.hp + k.hp} health`, k.spell ? `, spells hit ${k.spell} harder` : ''),
      h('div', { class: 'sv-head' }, h('p', { class: 'muted' }, 'Each point: start with 1 more. Every third: matches fill 1 more.'), left > 0 ? h('b', { class: 'gold' }, `${left} to spend`) : btn('Reset', () => { v.pts = [0, 0, 0, 0]; X.save('slide'); }, 'small ghost')),
      names.map((n, c) => h('div', { class: 'sv-pt' }, glass(c), h('b', null, n), pips(v.pts[c], MAXPT), btn('+', () => { v.pts[c]++; X.save('orb'); }, 'small primary', left <= 0 || v.pts[c] >= MAXPT)))),
    h('div', { class: 'sv-panel boat' }, h('div', { class: 'sv-head' }, h('h3', null, 'The Second Chance'), btn('Shipwright', () => { X.ui.tab = 'wright'; X.go('port'); }, 'small')), h('div', { class: 'sv-parts' }, Object.entries(SHIP).map(([id, x]) => h('div', { class: 'sv-box' }, gi(id), h('div', null, h('div', { class: 'sv-head' }, h('b', null, x.name), pips(v.ship[id], 5)), h('p', null, x.text(v.ship[id]))))),
      h('div', { class: 'sv-box' }, h('div', null, h('b', null, v.mate ? `${MATES[v.mate].name}, ${MATES[v.mate].job.toLowerCase()}` : 'No mate aboard'), h('p', null, v.mate ? MATES[v.mate].text : 'Hire one at the Leaky Barrel.'))))));
}

// ---------- the attacks you carry ----------
const attack = (v, id) => book(v.hero).find(s => s.id === id), carried = v => kitOf(v).map(id => attack(v, id));
function attacks(root, X) {
  const { ui, v } = X, H0 = HEROES[v.hero], have = known(v), four = kitOf(v), P = ui.swap ||= {};
  if (!four.includes(P.out)) P.out = ''; if (!have.includes(P.into) || four.includes(P.into)) P.into = '';
  // one of your four and one from the book, tapped in either order
  const tap = (side, id) => { P[side] = P[side] === id ? '' : id; if (P.out && P.into && swapIn(v, P.out, P.into)) { ui.swap = null; X.save('orb'); } else { snd('slide', .4); X.ctx.rerender(); } };
  const page = s => four.includes(s.id) ? plank(s, { cls: 'on', end: 'Carried' }) : have.includes(s.id) ? plank(s, { cls: P.into === s.id ? 'sel' : '', tap: () => tap('into', s.id) }) : plank(s, { cls: 'lock', text: s.lv ? `Learned at level ${s.lv}` : `Beat ${the(FOES[s.face].name)}`, end: ' ' });
  root.append(h('div', { class: 'sv-deck' }), top(X, 'Attacks', ['Back', 'ship']), h('div', { class: 'ak-page' },
    h('div', { class: 'sv-panel four' }, pic(v.hero, 'ak-who'), h('h3', null, 'You carry four'), h('p', { class: 'muted' }, P.into ? `Tap the one ${attack(v, P.into).name} takes over from.` : 'Tap one, then tap what takes its place.'), h('div', { class: 'sg-kit' }, four.map(id => plank(attack(v, id), { cls: P.out === id ? 'sel' : '', tap: () => tap('out', id) })))),
    h('div', { class: 'sv-panel book' }, h('h3', null, 'Everything you know'),
      h('h4', null, H0.name, h('small', null, 'Learned by levelling up')), h('div', { class: 'sg-kit' }, [...H0.spells, ...LEARN[v.hero]].map(page)),
      h('h4', null, 'Picked up from enemies', h('small', null, 'Any sailor can use these')), h('div', { class: 'sg-kit' }, Object.values(TRICKS).map(page)))));
}
const the = n => /^(Sergeant|Old|The) /.test(n) ? n.replace(/^The /, 'the ') : `the ${n}`;
// what a fight taught you, one at a time: swap it in, or leave it in the book. `done` runs once there is nothing left to decide
function lesson(s, ids, ctx, st, hub, done) {
  const v = s.v, box = h('div', { class: 'ak-learn' }), told = hub.told?.id === st.voy.id ? hub.told : hub.told = { id: st.voy.id, n: 0 };
  const next = () => { told.n++; show(); };
  const show = () => {
    const a = told.n < ids.length && attack(v, ids[told.n]); if (!a) { box.replaceChildren(...ids.map(id => h('p', null, kitOf(v).includes(id) ? `You carry ${attack(v, id).name} now.` : `${attack(v, id).name} is in your book, on the captain’s page.`))); done(); return; }
    const from = a.face ? the(FOES[a.face].name) : '';
    box.replaceChildren(h('h4', null, from ? `${from[0].toUpperCase()}${from.slice(1)} taught you something` : `New at level ${a.lv}`), h('div', { class: 'sg-kit' }, plank(a, { cls: 'sel' })),
      h('p', null, 'You carry four. Tap one to swap it out, or keep the new one in your book for later.'),
      h('div', { class: 'sg-kit ak-four' }, carried(v).map(o => plank(o, { tap: () => { swapIn(v, o.id, a.id); store(s); tell(st, ctx, v); snd('orb', .5); next(); } }))), h('div', { class: 'sv-acts' }, btn('Keep for later', next, 'primary big')));
  };
  show(); return box;
}

// ---------- after a fight ----------
export function result(st, ctx) {
  const s = loadSave(), new_ = s.v.last?.id !== st.voy.id, r = reward(s, st, ctx.seat), stop = STOPS[r.stop], me = captain(st) === ctx.seat, hub = ctx.store.hub ||= { at: 'sea', tab: 'market', sel: -1 }, up = r.to.lv - r.from.lv;
  if (new_) { store(s); snd(r.won ? 'win' : 'lose', .6); if (up) setTimeout(() => snd('level', .6), 1500); }
  tell(st, ctx, s.v);
  hub.at = 'sea'; hub.sel = r.won ? nextStop(s.v) : r.stop; hub.peek = false;
  const f = st.f[ctx.seat], bar = h('i', { style: { width: `${up || !r.to.need ? 0 : r.from.xp / r.from.need * 100}%` } }); setTimeout(() => { bar.style.width = `${r.to.need ? r.to.xp / r.to.need * 100 : 100}%`; }, 500);
  const foot = me ? h('div', { class: 'sv-acts' }, btn(r.won ? 'Fight again' : 'Try again', () => { snd('sail', .6); ctx.send({ type: 'sail', stop: r.stop }); }), btn('Sail on', () => ctx.send({ type: 'back' }), 'primary big')) : h('p', { class: 'muted' }, `Waiting for ${st.p[captain(st)].name}`);
  const learn = r.learn?.length ? (foot.hidden = true, lesson(s, r.learn, ctx, st, hub, () => { foot.hidden = false; })) : null;
  return h('div', { class: 'sg-end sv-end' }, h('h2', null, r.bottle ? 'The Rum Storm is yours' : r.won ? `${stop.name} is yours` : 'Washed ashore'),
    r.bottle ? h('div', { class: 'sv-prize' }, gi('bottle'), h('p', null, '“Fine. Take it. It gives the rum a funny taste anyway. Marigold has the next one, and she won’t offer you a drink first.”')) : r.won ? stars(r.stars) : h('p', null, 'You keep what you picked up, and you learned something. Mostly about swimming.'),
    h('div', { class: 'sv-pay' }, r.gold ? h('span', { class: 'sv-tag' }, gi('chest'), `${num(r.gold)} gold`) : null, h('span', { class: 'sv-tag' }, `${r.xp} experience`), h('span', { class: 'sv-tag' }, `${f.dealt} damage`), Object.keys(KINDS).map(k => r.loot?.[k] ? h('span', { class: 'sv-tag' }, salv(k), `${r.loot[k]} ${KINDS[k].toLowerCase()}`) : null)),
    h('div', { class: 'sv-xp' }, bar, h('span', null, r.to.need ? `Level ${r.to.lv}: ${r.to.xp} of ${r.to.need}` : `Level ${r.to.lv}`)),
    up ? h('p', { class: 'sv-up' }, h('b', null, `You reached level ${r.to.lv}.`), ` ${up * HP_UP} more health, and ${up} point${up > 1 ? 's' : ''} to spend on your captain.`) : null,
    r.gear ? row(gi(r.gear), GEAR[r.gear].name, GEAR[r.gear].text, h('span', { class: 'sv-owned' }, 'New')) : null,
    (r.back || []).map(m => row(null, `${MATES[m].name} is back`, 'Say hello in the Leaky Barrel.', null)),
    r.jobs.map(id => { const j = JOBS.find(x => x.id === id); return row(null, 'Job done', j.text, h('span', { class: 'sv-tag' }, gi('chest'), String(j.gold))); }),
    learn, foot);
}
