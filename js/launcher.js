// The home screen: store, library, a page for every game, friends, unlocks and your profile.
// app.js owns rooms and running games; this only draws the way in and calls app.play / app.host / app.join.
import { h, toast, modal, BACKS, cardBack, setCardBack } from './ui.js';
import { asset } from './assets.js';
import { isMuted, setMuted, sfx } from './sfx.js';
import { GAMES, GAME_LIST, CATEGORIES, CARDS, FAMILY_OF } from './games/index.js';
import { TABLES as POOL_TABLES, CUES } from './games/pool.js';
import { TABLES as SHUFFLE_TABLES } from './games/shuffle.js';
import { TABLES as AIR_TABLES } from './games/airhockey.js';
import { SKINS as CRIB, board as cribBoard } from './games/cribbage-boards.js';
import { NEWS, FEATURED, UPDATED, ONE_SHOT } from './news.js';
import { recordOf } from './records.js';

const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const json = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const TOTAL = GAME_LIST.length, CATS = CATEGORIES.map(([k, n]) => [k, n]);
export const cardId = id => { const f = FAMILY_OF[id]; return f ? CARDS.find(g => FAMILY_OF[g.meta.id] === f).meta.id : id; };
const membersOf = id => { const f = FAMILY_OF[id]; return f ? f.games.map(([i]) => i) : [id]; };
export const nameOf = id => FAMILY_OF[id]?.name || GAMES[id].meta.name;
const blurbOf = id => FAMILY_OF[id]?.blurb || GAMES[id].meta.blurb;
const catName = id => CATS.find(([k]) => k === GAMES[id].meta.cat)?.[1] || '';
export const span = id => { const m = membersOf(id).map(i => GAMES[i].meta), a = Math.min(...m.map(x => x.min)), b = Math.max(...m.map(x => x.max)); return a === b ? `${a} player${a > 1 ? 's' : ''}` : `${a} to ${b} players`; };
// how far down each wide picture its subject sits, so a thin strip of it shows the right part
const FOCUS = { loonlake: 72, holdem: 46, sketchy: 55, dustup: 15, dashrun: 14, bubbles: 22, ninepots: 48, shuffle: 60, pool: 42, airhockey: 42, checkers: 26, megacheckers: 45, chinesecheckers: 38, mahjong: 50, susstation: 10, conquest: 36, snakepit: 8, fleet: 24, dominoes: 50, landlord: 36, wordsmith: 62, blackjack: 60, fivedice: 42, clash: 10, cribbage: 72, euchre: 62, hearts: 40, spades: 24, durak: 18, liars: 58, craps: 18, spywords: 18, trivia: 44, farkle: 68, tictactoe: 42, drawpoker: 46, connect4: 55, backgammon: 45, blockfall: 24 };
export const cover = id => asset(`assets/covers/${id === 'chinesecheckers' ? 'checkers' : id}.webp`), wide = id => asset(`assets/covers/wide-${id}.webp`);
export const banner = (id, over = '') => ({ backgroundImage: `${over}url("${wide(id)}")`, backgroundPosition: `right ${FOCUS[id] ?? 31}%` });

// ---------- what you have played, on this device ----------
const PLAYED = 'gn.played', FAVS = 'gn.favs';
export function notePlay(id, won) {
  const all = json(PLAYED, {}), e = all[id] ||= { n: 0, w: 0, t: 0 };
  if (won) e.w++; else { e.n++; e.t = Date.now(); }
  put(PLAYED, JSON.stringify(all));
}
const playedOf = id => { const all = json(PLAYED, {}); return membersOf(id).reduce((a, i) => all[i] ? { n: a.n + all[i].n, w: a.w + all[i].w, t: Math.max(a.t, all[i].t) } : a, { n: 0, w: 0, t: 0 }); };
const recent = () => CARDS.map(g => [g.meta.id, playedOf(g.meta.id).t]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
const favs = () => json(FAVS, []), isFav = id => favs().includes(id);
const ago = (t, short) => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)), H = Math.round(m / 60), d = Math.round(m / 1440); return short ? (m < 60 ? `${m} min` : H < 24 ? `${H} h` : `${d} d`) : m < 60 ? `Played ${m} min ago` : H < 24 ? `Played ${H} h ago` : d === 1 ? 'Played yesterday' : `Played ${d} days ago`; };

const svg = (d, line) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); if (line) { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2.4'); } else p.setAttribute('fill', 'currentColor'); s.append(p); return s; };
const ICON = {
  store: 'M3 9l2-6h14l2 6v2a3 3 0 0 1-2 2.800V21H5v-7.200A3 3 0 0 1 3 11zM9 21v-5h6v5', library: 'M4 4h4v16H4zM10 4h4v16h-4zM16.500 4.600l3.800-1 3.700 15.300-3.800 1z',
  friends: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM1 21c0-5 3-8 8-8s8 3 8 8zm18 0c0-3-1-5-2.300-6.800C20 14 23 16 23 21z', unlocks: 'M12 2l3 6 6 1-4.500 4.500 1 6.500L12 17l-5.500 3 1-6.500L3 9l6-1z', me: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-9 10c0-5 4-8 9-8s9 3 9 8z',
  lens: 'M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M15.500 15.500L22 22',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 3.500A1.500 1.500 0 1 0 8 9.500 1.500 1.500 0 0 0 8 6.500zm8 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm-4 4a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm-4 4a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm8 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
};

// ---------- unlocks: every look in the games, picked per device ----------
const cribPic = id => document.importNode(new DOMParser().parseFromString(cribBoard(id, { lanes: [0, 1], score: [34, 21], prev: [28, 15] }), 'image/svg+xml').documentElement, true);
const pref = (key, def) => ({ get: () => ls(key, def), set: v => put(key, v) });
const LOOKS = [
  ['cues', 'Pool cues', 'Pool cue', pref('gn.poolCue', 'cue0'), CUES.map(([n, id]) => [id, n, `assets/pool/${id}.png`])],
  ['backs', 'Card backs', 'Card back', { get: cardBack, set: setCardBack }, Object.entries(BACKS).map(([id, b]) => [id, b.name, b.src])],
  ['boards', 'Cribbage boards', 'Cribbage board', pref('gn.cribBoard', 'classic'), Object.entries(CRIB).map(([id, b]) => [id, b.name, null])],
  ['tables', 'Tables', 'Pool table', pref('gn.poolTable', 'classic'), POOL_TABLES.map(t => [t.id, t.name, t.img])],
  ['tables', 'Tables', 'Shuffleboard', pref('gn.shuffleTable', 'maple'), SHUFFLE_TABLES.map(t => [t.id, t.name, t.img])],
  ['tables', 'Tables', 'Air hockey table', pref('gn.ahTable', 'midnight'), Object.entries(AIR_TABLES).map(([id, t]) => [id, t.name, `assets/airhockey/${id}.jpg`])],
];

export function createLauncher(app) {
  let q = '', feat = 0, hover = null, menu = null, body = null, asked = null;
  const spots = {};   // how far down each page was, for going back to it
  const route = () => { const [p, a, b] = location.hash.replace(/^#\/?/, '').split('/'); return p === 'game' && !GAMES[a] ? { p: 'store' } : { p: ['store', 'library', 'game', 'friends', 'unlocks', 'me'].includes(p) ? p : 'store', a, b }; };
  const active = () => app.root.classList.contains('launch');
  const go = path => { spots[location.hash] = scrollY; asked = '#/' + path; if (location.hash === asked) draw(true); else location.hash = asked; };
  addEventListener('hashchange', () => { if (active()) { q = ''; draw(location.hash === asked); asked = null; } });

  const play = id => app.play(id), openGame = id => go('game/' + cardId(id));
  const toggleFav = id => { const f = favs(); put(FAVS, JSON.stringify(f.includes(id) ? f.filter(x => x !== id) : [...f, id])); toast(f.includes(id) ? `${nameOf(id)} is no longer a favourite` : `${nameOf(id)} is a favourite`); fill(); };

  // ---------- pieces ----------
  const card = (id, tag) => {
    const t = playedOf(id).t;
    return h('div', { class: 'ln-c', 'data-id': id, onpointerenter: () => { hover = id; }, onpointerleave: () => { hover = null; }, oncontextmenu: e => { e.preventDefault(); openMenu(e, id); } },
      h('button', { class: 'ln-cov', 'data-f': '', onclick: () => openGame(id), 'aria-label': nameOf(id) }, h('img', { src: cover(id), alt: '', loading: 'lazy', draggable: 'false' })),
      tag ? h('span', { class: 'ln-tag' }, tag) : null, isFav(id) ? h('span', { class: 'ln-fav', title: 'Favourite' }, svg(ICON.unlocks)) : null,
      h('button', { class: 'ln-play', tabindex: '-1', onclick: () => play(id) }, 'Play'),
      h('b', null, nameOf(id)), h('small', null, t ? ago(t) : span(id)));
  };
  const grid = (ids, one) => h('div', { class: 'ln-gr' + (one ? ' one' : '') }, ids.map(id => card(id, UPDATED[id])));
  const shelf = (title, ids, more) => h('section', null, h('div', { class: 'ln-sh' }, h('h2', null, title), h('button', { onclick: () => go(more) }, 'See all')), grid(ids, true));
  const tabs = (list, on, to) => h('div', { class: 'ln-tabs', role: 'tablist' }, h('kbd', null, 'Q'), list.map(([k, n]) => h('button', { role: 'tab', class: k === on ? 'on' : '', 'aria-selected': String(k === on), onclick: () => go(to(k)) }, n)), h('kbd', null, 'E'));
  const panel = (title, note, ...kids) => h('div', { class: 'ln-pn' }, h('h3', null, title, note ? h('em', null, note) : null), kids);
  const kv = (a, b) => h('div', { class: 'ln-kv' }, a, b == null ? null : h('b', null, b));
  const act = (label, f, cls = '') => h('button', { class: 'ln-bt ' + cls, onclick: f }, label);
  const joinBox = () => { const i = h('input', { class: 'ln-code', placeholder: 'CODE', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Room code', value: app.urlCode || '', onkeydown: e => e.key === 'Enter' && app.join(i.value.trim()) }); return h('div', { class: 'ln-join' }, i, act('Join', () => app.join(i.value.trim()))); };
  const avatar = () => h('span', { class: 'ln-av' }, (app.me.name || '?')[0].toUpperCase());
  const saved = id => app.saved(id).filter(Boolean);   // unfinished games and runs

  // ---------- pages ----------
  const listOf = k => CARDS.map(g => g.meta.id).filter(id => k === 'all' || (k === 'fav' ? isFav(id) : k === 'new' ? NEWS[id] : GAMES[id].meta.cat === k));
  const newest = () => Object.keys(NEWS);
  const PAGES = {
    store({ a = 'featured' }) {
      const out = [tabs([['featured', 'Featured'], ...['cards', 'board', 'casino', 'arcade', 'dice', 'party'].map(k => [k, CATS.find(c => c[0] === k)[1]])], a, k => 'store/' + k)];
      if (a !== 'featured') return [...out, a === 'new' ? h('div', { class: 'ln-sh' }, h('h2', null, 'New and updated')) : null, grid(a === 'new' ? newest() : listOf(a))];
      const f = FEATURED[feat], pic = h('div', { class: 'ln-pic', 'data-id': f.id, style: { backgroundImage: `linear-gradient(90deg,rgba(5,6,10,.92),rgba(5,6,10,.35) 48%,transparent 70%),url("${wide(f.id)}")` } },
        h('div', { class: 'in' }, h('div', { class: 'ln-k' }, f.kicker), h('h2', null, nameOf(f.id)), h('p', null, f.line), h('div', { class: 'row' }, act('Play', () => play(f.id), 'go'), act('See the game', () => openGame(f.id)))));
      const pick = h('div', { class: 'ln-th' }, FEATURED.map((x, i) => h('button', { class: i === feat ? 'on' : '', 'aria-label': nameOf(x.id), onclick: () => { feat = i; fill(); } }, h('img', { src: cover(x.id), alt: '' }), h('span', null, nameOf(x.id), h('small', null, x.short)))));
      return [...out, ...saved(), h('div', { class: 'ln-hero' }, pic, pick), shelf('New and updated', newest().filter(id => id !== FEATURED[0].id).slice(0, 8), 'store/new'), shelf('Casino night', ['blackjack', cardId('holdem'), 'roulette', 'craps', 'slots', 'baccarat', 'liars', 'farkle'], 'store/casino')];
    },
    library({ a = 'all' }) {
      const last = new Map(recent()), ids = listOf(a).sort((x, y) => (last.get(y) || 0) - (last.get(x) || 0));
      return [tabs([['all', `All ${TOTAL}`], ['fav', 'Favourites'], ...['cards', 'board', 'casino', 'arcade', 'dice', 'party'].map(k => [k, CATS.find(c => c[0] === k)[1]])], a, k => 'library/' + k), ...(a === 'all' ? saved() : []),
        ids.length ? grid(ids) : h('p', { class: 'ln-note' }, 'No favourites yet. Open a game and tap the star, or press F on a cover.')];
    },
    game({ a: raw, b = 'overview' }) {
      const id = cardId(raw), g = GAMES[id], m = g.meta, news = NEWS[id], e = playedOf(id), solo = membersOf(id).some(i => GAMES[i].meta.min === 1), fam = FAMILY_OF[id], opts = (m.options || []).filter(o => o.choices?.length), modes = opts.some(o => o.choices[0][2]) || fam;
      const rec = [...recordOf(id), ...(e.n ? [['Times played', String(e.n)], ...(e.w || !solo ? [['Wins', String(e.w)]] : []), ['Last played', ago(e.t).replace('Played ', '')]] : [])];
      const record = rec.length ? rec.map(r => kv(...r)) : kv('Nothing yet. Play a game and it shows up here.');
      const top = h('div', { class: 'ln-pic page', 'data-id': id, style: banner(fam ? fam.games[0][0] : id, 'linear-gradient(0deg,rgba(7,8,12,.95),transparent 60%),linear-gradient(90deg,rgba(5,6,10,.85),transparent 60%),') },
        h('div', { class: 'in' }, h('div', { class: 'ln-k' }, catName(id)), h('h1', null, nameOf(id)), h('p', null, blurbOf(id)),
          h('div', { class: 'row' }, act('Play', () => play(id), 'go'), m.max === 1 ? null : act([h('span', { class: 'lg' }, 'Host a room for friends'), h('span', { class: 'sm' }, 'Host a room')], () => app.host(id)), h('button', { class: 'ln-bt star' + (isFav(id) ? ' on' : ''), 'aria-pressed': String(isFav(id)), 'aria-label': 'Favourite', title: 'Favourite', onclick: () => toggleFav(id) }, svg(ICON.unlocks)))));
      const facts = panel('Details', '', kv('Players', span(id).replace(/ players?$/, '')), m.max === 1 ? null : kv('Bots', m.bots === false ? 'No, people only' : m.levels ? 'Yes, five levels' : 'Yes'), m.max === 1 ? null : kv('Online', 'With a room code'), fam ? kv('Versions', fam.games.map(x => x[1]).join(', ')) : null);
      const shots = h('div', { class: 'ln-shots' }, (ONE_SHOT.has(id) ? [1] : [1, 2]).map(i => h('img', { src: `assets/shots/${id}-${i}.webp`, alt: `${nameOf(id)}, picture ${i}`, loading: 'lazy', onclick: ev => look(ev.target.src), onerror: ev => ev.target.remove() })));
      const page = {
        overview: () => [h('div', { class: 'ln-two' }, h('div', null, shots, news ? panel('What\'s new', news[0], news[1].map(l => kv(l))) : null), h('div', null, panel('Your record', '', record), facts))],
        rules: () => [panel('How to play', '', h('div', { class: 'ln-rules', html: membersOf(id).map(i => (fam ? `<h4>${GAMES[i].meta.name}</h4>` : '') + GAMES[i].meta.rules).join('') }))],
        modes: (opts.length || fam) && (() => [fam ? panel('Versions', '', fam.games.map(([i, n]) => h('div', { class: 'ln-kv col' }, h('b', null, n), GAMES[i].meta.blurb))) : null,
          ...opts.map(o => panel(o.label, o.multi ? 'Pick any' : '', o.choices[0][2] ? o.choices.map(([n, , info]) => h('div', { class: 'ln-kv col' }, h('b', null, n), info)) : h('div', { class: 'ln-ch' }, o.choices.map(([n]) => h('span', null, n)))))]),
        stats: () => [panel('Your stats', 'On this device', record)],
      };
      return [top, ...saved(id), tabs([['overview', 'Overview'], ['rules', 'How to play'], ...(page.modes ? [['modes', modes ? 'Modes' : 'Options']] : []), ['stats', 'Your stats']], page[b] ? b : 'overview', k => `game/${id}/${k}`), ...(page[b] || page.overview)()];
    },
    friends: () => [h('div', { class: 'ln-two even' },
      panel('Host a room', '', h('p', null, 'Open a room, send the four-letter code to your friends, then pick any game together. Bots can fill the empty seats.'), act('Host an online room', () => app.host(), 'go')),
      panel('Join a room', '', h('p', null, 'Got a code from a friend? Type it here.'), joinBox())),
      h('p', { class: 'ln-note' }, 'Adding friends, seeing who is online and the weekly chip ranking arrive together with accounts.')],
    unlocks({ a = 'all' }) {
      const kinds = [...new Map(LOOKS.map(l => [l[0], l[1]]))];
      return [tabs([['all', 'All'], ...kinds], a, k => 'unlocks/' + k), h('p', { class: 'ln-note' }, 'Everything here is yours for now. Once accounts are in, new looks are earned with chips you win in play. Looks only: nothing here changes a game, and nothing costs real money.'),
        h('div', { class: 'ln-un' }, LOOKS.filter(l => a === 'all' || l[0] === a).flatMap(([k, , type, p, items]) => items.map(([id, name, pic]) => { const on = p.get() === id;
          return h('div', { class: 'ln-look' + (on ? ' on' : '') }, h('div', { class: 'pv ' + k }, pic ? h('img', { src: asset(pic), alt: '', loading: 'lazy' }) : cribPic(id)), h('div', null, h('b', null, name), h('small', null, type)),
            on ? h('span', { class: 'use' }, 'In use') : h('button', { class: 'ln-bt', 'data-f': '', onclick: () => { p.set(id); fill(); } }, 'Use')); })))];
    },
    me() {
      const name = h('input', { class: 'ln-code wide', maxlength: 16, value: app.me.name, placeholder: 'Your name', 'aria-label': 'Your name', onchange: () => { app.setName(name.value.trim()); draw(); } }), n = Object.values(json(PLAYED, {})).reduce((a, e) => a + e.n, 0), ins = app.install();
      return [h('div', { class: 'ln-two even' }, panel('Your name', '', h('p', null, 'What everyone sees in a room.'), name, h('div', { class: 'ln-kv' }, 'Games played on this device', h('b', null, String(n)))),
        panel('This device', '', h('div', { class: 'ln-kv' }, 'Sound', h('button', { class: 'ln-bt', onclick: () => { setMuted(!isMuted()); if (!isMuted()) sfx('turn'); fill(); } }, isMuted() ? 'Off' : 'On')), h('div', { class: 'ln-kv' }, 'Version', h('b', null, app.build)), ins ? h('div', { class: 'ln-pad' }, ins) : null)),
        h('details', { class: 'ln-credits' }, h('summary', null, 'Credits'), h('p', null, app.credits))];
    },
  };
  const TITLE = { store: 'Store', library: 'Library', friends: 'Friends', unlocks: 'Unlocks', me: 'Profile' };
  const KEYS = { store: [['Enter', 'Play'], ['I', 'Game page'], ['F', 'Favourite']], library: [['Enter', 'Play'], ['F', 'Favourite'], ['Right-click', 'More']], game: [['Enter', 'Play'], ['F', 'Favourite']], friends: [], unlocks: [], me: [] };

  function results() {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), hay = id => [nameOf(id), blurbOf(id), catName(id), ...membersOf(id).map(i => GAMES[i].meta.name)].join(' ').toLowerCase();
    const ids = CARDS.map(g => g.meta.id).filter(id => words.every(w => hay(id).includes(w))).sort((a, b) => nameOf(b).toLowerCase().startsWith(words[0]) - nameOf(a).toLowerCase().startsWith(words[0]));
    return [h('div', { class: 'ln-sh' }, h('h2', null, ids.length ? `${ids.length} ${ids.length === 1 ? 'game' : 'games'}` : 'Nothing found')), grid(ids)];
  }
  function fill() { const r = route(); hover = null; body.replaceChildren(...(q ? results() : PAGES[r.p](r)).flat().filter(Boolean)); body.querySelector('.ln-tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }

  function draw(fresh) {
    const r = route(), p = r.p, on = p === 'game' ? 'library' : p; closeMenu();
    const nav = ['store', 'library', 'friends', 'unlocks'], hist = recent().slice(0, 6);
    body = h('div', { class: 'ln-body' });
    const find = h('input', { type: 'search', placeholder: `Search ${TOTAL} games`, 'aria-label': `Search ${TOTAL} games`, value: q, oninput: () => { q = find.value.trim(); fill(); }, onkeydown: e => { if (e.key === 'Escape') { find.value = q = ''; fill(); find.blur(); } else if (e.key === 'Enter') body.querySelector('.ln-cov')?.click(); } });
    app.screen(h('div', { class: 'ln' },
      h('nav', { class: 'ln-nav', 'aria-label': 'Main' },
        h('div', { class: 'ln-brand' }, h('div', { class: 'mark' }, svg(ICON.dice)), h('div', null, h('b', null, 'Game Night'), h('small', null, `${TOTAL} games`))),
        h('button', { class: 'ln-me', onclick: () => go('me') }, avatar(), h('span', null, h('b', null, app.me.name || 'Pick a name'), h('small', null, 'Profile'))),
        h('div', { class: 'ln-items' }, nav.map(k => h('button', { class: k === on ? 'on' : '', 'aria-current': k === on ? 'page' : null, onclick: () => go(k) }, TITLE[k], k === 'library' ? h('em', null, String(TOTAL)) : null))),
        h('div', { class: 'ln-sect' }, 'Quick launch'),
        h('div', { class: 'ln-rec' }, hist.length ? hist.map(([id, t]) => h('button', { 'data-id': id, onclick: () => play(id), oncontextmenu: e => { e.preventDefault(); openMenu(e, id); } }, h('img', { src: cover(id), alt: '' }), h('span', null, nameOf(id)), h('em', null, ago(t, true)))) : h('small', null, 'Games you play show up here.')),
        h('div', { class: 'ln-jn' }, h('div', { class: 'ln-sect' }, 'Join a friend\'s room'), joinBox())),
      h('header', { class: 'ln-bar' }, h('b', null, 'Game Night'), h('button', { onclick: () => go('me'), 'aria-label': 'Profile' }, avatar())),
      h('main', { class: 'ln-main' }, p === 'game' ? null : h('div', { class: 'ln-top' }, h('h1', null, TITLE[p]), ['store', 'library'].includes(p) ? h('label', { class: 'ln-find' }, svg(ICON.lens, true), find, h('kbd', null, 'Ctrl K')) : null), body),
      h('div', { class: 'ln-foot', 'aria-hidden': 'true' }, [...KEYS[p], ['Esc', 'Back']].map(([k, n]) => h('span', null, h('kbd', null, k), n))),
      h('nav', { class: 'ln-tabbar', 'aria-label': 'Main' }, [...nav, 'me'].map(k => h('button', { class: k === on ? 'on' : '', 'aria-current': k === on ? 'page' : null, onclick: () => go(k) }, svg(ICON[k]), TITLE[k])))));
    app.root.classList.add('launch');
    fill();
    scrollTo(0, fresh ? 0 : spots[location.hash] || 0);
  }

  // ---------- pictures up close, and the right-click menu ----------
  const look = src => { const box = h('div', { class: 'modal-bg ln-look-in', onclick: () => box.remove() }, h('img', { src, alt: '' })); document.body.append(box); };
  const closeMenu = () => { menu?.remove(); menu = null; };
  function openMenu(e, id) {
    closeMenu();
    const item = (n, f) => h('button', { onclick: () => { closeMenu(); f(); } }, n);
    menu = h('div', { class: 'ln-menu', role: 'menu' }, item('Play', () => play(id)), GAMES[id]?.meta.max === 1 ? null : item('Host a room', () => app.host(id)), item('Game page', () => openGame(id)), item(isFav(id) ? 'Remove from favourites' : 'Add to favourites', () => toggleFav(id)),
      playedOf(id).t ? item('Forget when I played it', () => { const all = json(PLAYED, {}); for (const i of membersOf(id)) if (all[i]) all[i].t = 0; put(PLAYED, JSON.stringify(all)); draw(); }) : null);
    document.body.append(menu);
    menu.style.left = Math.min(e.clientX, innerWidth - menu.offsetWidth - 8) + 'px'; menu.style.top = Math.min(e.clientY, innerHeight - menu.offsetHeight - 8) + 'px';
  }
  addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) closeMenu(); });

  // ---------- keys ----------
  function step(key) {   // the arrow keys go to the nearest cover in that direction
    const all = [...body.querySelectorAll('[data-f]')].filter(x => x.offsetHeight), cur = document.activeElement?.closest?.('[data-f]');
    if (!all.length) return; if (!cur || !all.includes(cur)) { all[0].focus(); return; }
    const c = cur.getBoundingClientRect(), dx = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0, dy = dx ? 0 : key === 'ArrowDown' ? 1 : -1; let best = null, bd = Infinity;
    for (const x of all) { const r = x.getBoundingClientRect(), a = (r.left + r.width / 2) - (c.left + c.width / 2), b = (r.top + r.height / 2) - (c.top + c.height / 2), along = a * dx + b * dy, off = Math.abs(dx ? b : a); if (along < 8 || dx && off > c.height / 2) continue; const d = along + off * 3; if (d < bd) { bd = d; best = x; } }
    best?.focus(); best?.scrollIntoView({ block: 'nearest' });
  }
  addEventListener('keydown', e => {
    if (!active()) return;
    if (e.key === 'Escape') { const pic = document.querySelector('.ln-look-in'); if (pic || menu) { pic?.remove(); closeMenu(); return; } }
    if (document.querySelector('.modal-bg, .gp-bg')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const f = body.parentElement.querySelector('.ln-find input'); if (f) f.focus(); else { go('library'); setTimeout(() => app.root.querySelector('.ln-find input')?.focus(), 60); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const r = route(), at = (r.p === 'game' && cardId(r.a)) || document.activeElement?.closest?.('.ln [data-id]')?.dataset.id || hover || (r.p === 'store' && !q && (r.a || 'featured') === 'featured' ? FEATURED[feat].id : null), k = e.key.toLowerCase();
    if (e.key.startsWith('Arrow')) { e.preventDefault(); step(e.key); }
    else if (e.key === 'Enter') { const t = document.activeElement; if (at && (!t || t === document.body || t.classList.contains('ln-cov'))) { e.preventDefault(); play(at); } }
    else if (k === 'i' && at) openGame(at);
    else if (k === 'f' && at) toggleFav(at);
    else if (k === 'q' || k === 'e') { const t = [...body.querySelectorAll('.ln-tabs button')], i = t.findIndex(x => x.classList.contains('on')); t[(i + (k === 'e' ? 1 : t.length - 1)) % t.length]?.click(); }
    else if (e.key === 'Escape') { if (q) { q = ''; draw(); } else if (location.hash && r.p !== 'store') history.back(); }
  });

  return { show: () => draw() };
}

// the first time someone plays, ask who they are
export function askName(app, then) {
  if (app.me.name) return then();
  const i = h('input', { class: 'inp', placeholder: 'Your name', maxlength: 16, 'aria-label': 'Your name' }), ok = () => { const v = i.value.trim(); if (!v) { toast('Enter your name first'); askName(app, then); return; } app.setName(v); then(); };
  const close = modal('What should we call you?', i, [['Cancel', null], ['Go', ok, 'primary']]);
  i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); close(); ok(); } }); i.focus();   // without preventDefault the same key press goes on to press Play
}
