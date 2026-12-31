import { h, btn, toast, modal, COLORS } from './ui.js';
import { Session } from './engine.js';
import { hostRoom, joinRoom } from './net.js';
import { GAMES, GAME_LIST, CATEGORIES, FAMILY_OF, CARDS } from './games/index.js';
import { iconEl, uiIcon } from './icons.js';
import { snapshot, play, tweenNumbers, confetti } from './anim.js';
import { sfx, buzz, isMuted, setMuted } from './sfx.js';
import { RTSession } from './rt.js';
import { asset } from './assets.js';
import { createLauncher, askName, notePlay, cover, banner, cardId, nameOf, span } from './launcher.js';

// Painted textures the stylesheet uses (made with ElevenLabs). Set from here so the single-file download can carry them inline.
for (const [v, p] of [['--img-felt', 'assets/table/felt.jpg'], ['--img-mj-felt', 'assets/mahjong/felt.jpg'], ['--img-rosewood', 'assets/mahjong/rosewood.jpg'],
  ...['tray', 'tavern', 'desk', 'saloon', 'liarcards', 'pieces', 'trivia', 'stage', 'garden'].map(n => ['--img-' + n, `assets/looks/${n}.webp`]), ['--img-sgglass', 'assets/stormglass/glass.webp'], ['--img-sgdeck', 'assets/stormglass/deck.webp'], ...['gear', 'v_world', 'v_sea', 'v_port', 'v_deck2', 'v_wreck', 'v_night', 'x_boom', 'odd', 'h_frame', 'h_name', 'h_bar', 'h_plank', 'h_lit', 'h_vial', 'h_wood', ...['page', 'sign', 'signlit', 'red', 'green', 'tag', 'ring', 'tray', 'pin', 'iron', 'boss', 'star', 'nostar', 'lit', 'unlit', 'seal', 'scrap', 'table', 'rod', 'rodlow'].map(n => 'p_' + n)].map(n => ['--img-sg' + n.replace('v_', '').replace('_', ''), `assets/stormglass/${n}.webp`]),
  ...['bg_crypt', 'bg_fallen', 'i_skill', 'k_frame', 'k_btn', 'k_btn2', 'k_ring', 'k_socket', 'k_plaque', 'k_rule'].map(n => ['--img-dg' + n.split('_')[1], `assets/dreadgate/${n}.webp`]),
  ['--img-mj-back', 'assets/mahjong/back.jpg'], ['--img-maple', 'assets/boards/maple.jpg'], ['--img-walnut', 'assets/boards/walnut.jpg'],
  ['--img-marble-w', 'assets/boards/marble-white.jpg'], ['--img-marble-g', 'assets/boards/marble-green.jpg'],
  ['--img-ocean', 'assets/fleet/ocean.jpg'], ...[5, 25, 100, 500].map(c => [`--img-c${c}`, `assets/chips/c${c}.png`])])
  document.documentElement.style.setProperty(v, `url("${new URL(asset(p), location.href).href}")`);

// ---------- identity ----------
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('gn.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('gn.' + k, JSON.stringify(v)); } catch { } } };
const me = { cid: LS.get('cid', null) || Math.random().toString(36).slice(2, 12), name: LS.get('name', '') };
LS.set('cid', me.cid);
const BOT_NAMES = ['Ada', 'Bolt', 'Cleo', 'Dex', 'Echo', 'Fizz', 'Gus', 'Halo'];
// Bot difficulty, picked per bot in the lobby (games that support it list meta.levels)
const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert', 'Godlike'];
const seatInfo = p => ({ name: p.name, bot: !!p.bot, ...(p.bot ? { level: p.level || 2 } : {}) });
const MAX_SEATS = 6;
export const BUILD = '1.86.1'; // must match tools/version.json (sim.mjs checks)
export const APP_VERSION = 68; // bump when the rules or messages change, so mixed versions can't share a room

// ---------- app state ----------
const S = {
  mode: null,        // 'local' | 'host' | 'client'
  net: null,         // host or client connection
  code: null,
  players: [],       // lobby seats: {name, cid, bot, online, local}
  gameId: null,      // selected game in lobby
  session: null,     // host/local only
  live: null,        // what the screen shows: {gameId, view, seat, players}
  store: {},         // per-game UI scratch for renderers
  revealed: null,    // local hidden-info games: seat currently shown
  status: '',
};
const root = document.getElementById('app'), urlCode = new URLSearchParams(location.search).get('room');
const closeView = () => { if (S.rtView) { S.rtView.destroy(); S.rtView = null; S.rtKey = null; } };   // a real-time game's screen: its drawing, keys and music stop with it
const screen = (...kids) => { closeView(); unlock(); root.classList.remove('wide', 'rtmode', 'ingame', 'launch'); root.replaceChildren(...kids); window.scrollTo(0, 0); };

// ---------- home: the launcher ----------
const CREDITS = 'Icons from game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0). Card faces from @letele/playing-cards (CC0). Chess pieces by Colin M.L. Burnett (BSD). Chess engine Stockfish (GPLv3). 3D drawing by three.js (MIT); 3D models by Quaternius (CC0). Online rooms by PeerJS (MIT). Fonts Rajdhani, Lilita One and Fredoka (OFL). Reel Lakes\' art made in Blender with trees and textures from Poly Haven (CC0), its tune with ElevenLabs, its shorelines from Ontario\'s open data (contains information licensed under the Open Government Licence - Ontario). Sound effects and all painted art (card backs, chips, table felt, board woods and marble, Mahjong table, Fleet ships and ocean, Snake Pit arena, Conquest map, Sus Station, the carved chess set, Star Swarm\'s ships, aliens, bosses and space, the Air Hockey tables, the Blockfall gems and city skyline, the pool tables and cues, the shuffleboard tables and weights, the Nine Pots board, the Pop Shot bubbles, launchers and worlds, the Dash Run runner, bosses, obstacles and worlds, the home banner and app icon) made with ElevenLabs.';
const start = (id, f) => askName(launchApp, () => { pendingGame = id || null; f(); });
const launchApp = {
  root, me, build: BUILD, credits: CREDITS, screen,
  get urlCode() { return urlCode; },
  setName(n) { if (n) { me.name = n; LS.set('name', n); } },
  play: id => start(id, startLocal), host: id => start(id, startHost), join: code => start(null, () => startJoin(code)),
  saved: id => [!id || savedGame()?.gameId === id ? resumePanel() : null, ...GAME_LIST.filter(g => g.runText && (!id || g.meta.id === id)).map(g => runPanel(g.meta.id, home))],
  install: installHint,
};
const launcher = createLauncher(launchApp);
// back to the launcher: closing the pop-up is enough when it is still there underneath
function home() { stopAll(); if (popup()) hide(); else launcher.show(); }

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
function installHint() {
  if (matchMedia('(display-mode: standalone)').matches) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return h('div', { class: 'install' }, deferredInstall ? btn('Install Game Night', async () => { deferredInstall.prompt(); deferredInstall = null; }, 'ghost') :
    h('span', { class: 'muted small' }, ios ? 'Install: tap Share → Add to Home Screen' : 'Install: browser menu → Install app / Add to Home screen'));
}

function stopAll() {
  S.session?.stop(); S.session = null;
  S.net?.close(); S.net = null;
  Object.assign(S, { mode: null, code: null, players: [], gameId: null, live: null, store: {}, revealed: null, adding: false, picking: false });
}

// ---------- local ----------
function startLocal() {
  stopAll();
  S.mode = 'local';
  S.players = [{ name: me.name, cid: me.cid, local: true }];
  lobby();
}

// ---------- host ----------
let backTo = null;   // the game whose pop-up asked for a room: back to it if that fails
async function startHost(resume) {
  stopAll(); const back = backTo; backTo = null;
  S.mode = 'host';
  busy('Opening a room…');
  try {
    S.net = await hostRoom({
      onHello(cid, name, v) {
        if (v !== APP_VERSION) return 'Your Game Night and the host\'s are different versions. Both of you: close the app fully and open it again to update.';
        const existing = S.players.find(p => p.cid === cid);
        if (existing) { existing.online = true; existing.name = S.session ? existing.name : name; refresh(); return null; }
        if (S.session) return 'A game is already running. Ask the host to go back to the lobby.';
        const bot = S.players.findIndex(p => p.bot);
        if (S.players.length >= MAX_SEATS && bot < 0) return `Room is full (${MAX_SEATS} players).`;
        const pl = { name: uniqueName(name), cid, online: true };
        if (S.players.length >= MAX_SEATS) S.players.splice(bot, 1, pl); else S.players.push(pl);
        toast(`${pl.name} joined`);
        refresh();
        return null;
      },
      onMessage(cid, msg) {
        const seat = S.players.findIndex(p => p.cid === cid);
        if (seat < 0) return;
        if (msg.t === 'act' && S.session) { const err = S.session.act(seat, msg.a); if (err) S.net.send(cid, { t: 'err', msg: err }); }
        if (msg.t === 'ink' && S.session) S.session.ink?.(seat, msg.d);
        if (msg.t === 'rtin' && S.session?.rt) S.session.input(seat, msg.i);
        if (msg.t === 'react') broadcastReact(seat, msg.e);
      },
      onLeave(cid) { const p = S.players.find(p => p.cid === cid); if (!p) return; if (S.session) { p.online = false; toast(`${p.name} disconnected`); } else { S.players = S.players.filter(x => x !== p); toast(`${p.name} left`); } refresh(); },
      onStatus(s) { S.status = s; },
      code: resume?.code
    });
  } catch (e) { modal('Could not host', e.message); if (back) { pendingGame = back; startLocal(); } else home(); return; }
  S.code = S.net.code;
  S.players = [{ name: me.name, cid: me.cid, online: true }];
  if (resume) { restore(resume); if (S.code !== resume.code) toast(`Room code changed to ${S.code}. Send it to your friends again.`); return; }
  lobby();
}
function uniqueName(n) { let name = n, k = 2; while (S.players.some(p => p.name === name)) name = `${n} ${k++}`; return name; }

function lobbyMsg() { return { t: 'lobby', code: S.code, players: S.players.map(p => ({ name: p.name, bot: !!p.bot, level: p.level, online: p.online !== false, cid: p.cid })), gameId: S.gameId, opts: S.opts || {} }; }
function refresh() {
  if (S.mode === 'host') {
    if (S.session?.rt) { /* real-time games stream their own frames */ } else if (S.session) pushViews(); else S.net.broadcast(lobbyMsg());
  }
  if (!S.live) lobby(); else drawGame();
}

// ---------- client ----------
async function startJoin(code) {
  if (!/^[A-Za-z]{4}$/.test(code)) { toast('Room codes are 4 letters'); return; }
  stopAll();
  S.mode = 'client'; S.code = code.toUpperCase();
  busy(`Joining ${S.code}…`);
  try {
    S.net = await joinRoom(S.code, {
      cid: me.cid, name: me.name, v: APP_VERSION,
      onMessage(msg) {
        if (msg.t === 'lobby') { S.players = msg.players; S.gameId = msg.gameId; S.opts = msg.opts || {}; if (S.live) { S.live = null; S.store = {}; } lobby(); }
        else if (msg.t === 'rt') { if (!S.live || !S.live.realtime || S.live.gameId !== msg.g || S.live.round !== msg.r) { notePlay(msg.g); S.live = { gameId: msg.g, realtime: true, seat: msg.seat, round: msg.r, players: msg.pl }; drawGame(); } S.rtView?.update(msg.s); }
        else if (msg.t === 'game') { if (!S.live || S.live.gameId !== msg.gameId) { S.store = {}; notePlay(msg.gameId); } if (msg.view.done && S.live && !S.live.view?.done) countWin(msg.view.done, msg.seat, msg.gameId); S.live = msg; drawGame(); }
        else if (msg.t === 'err') toast(msg.msg);
        else if (msg.t === 'ink') inkListeners.forEach(f => f(msg.d));
        else if (msg.t === 'react') showReact(msg.seat, msg.e);
        else if (msg.t === 'kicked') { modal('Removed', 'The host removed you from the room.'); home(); }
      },
      onStatus(s) { S.status = s; const el = document.getElementById('netstat'); if (el) el.textContent = s === 'connected' ? '' : s; }
    });
  } catch (e) { modal('Could not join', e.message); home(); }
}

// ---------- the setup pop-up ----------
// Everything between the launcher and a game: the game's settings, who plays, and the room code. It sits over the launcher.
let pendingGame = null; // a game chosen in the launcher, picked as soon as the pop-up opens
const popup = () => root.querySelector('.gp-bg');
function show(box) {
  if (!root.classList.contains('launch')) launcher.show();
  const old = popup(), at = old?.querySelector('.gp-body')?.scrollTop || 0, all = b => [...b.querySelectorAll('button, input, select, textarea, summary')], focus = old ? all(old).indexOf(document.activeElement) : -1, open = [...old?.querySelectorAll('details') || []].map(d => d.open);
  const bg = h('div', { class: 'gp-bg' + (old ? '' : ' in'), onpointerdown: e => { if (e.target === bg && S.mode === 'local') leave(); } }, box);
  old?.remove(); root.append(bg); root.querySelector('.ln').inert = true;
  document.documentElement.classList.add('gp-open'); if (innerWidth > document.documentElement.clientWidth) document.documentElement.style.scrollbarGutter = 'stable';   // the launcher behind must not shift when its scroll bar goes
  box.querySelectorAll('details').forEach((d, k) => { d.open = !!open[k]; });
  const body = box.querySelector('.gp-body'); if (body) body.scrollTop = at;
  (focus >= 0 ? all(box)[focus] : box.querySelector('.gp-go') || box.querySelector('button'))?.focus({ preventScroll: true });
}
function hide() { popup()?.remove(); const ln = root.querySelector('.ln'); if (ln) ln.inert = false; unlock(); }
function unlock() { document.documentElement.classList.remove('gp-open'); document.documentElement.style.scrollbarGutter = ''; }
// closing the pop-up leaves the launcher as it was; a room with people in it asks first
function leave() {
  if (S.mode === 'host' && S.players.some(p => !p.bot && p.cid !== me.cid)) modal('Close the room?', 'Everyone in the room will be disconnected.', [['Stay', null], ['Close room', home, 'danger']]);
  else home();
}
const busy = text => { const kids = [h('div', { class: 'spinner' }), h('p', null, text)]; if (S.live || !root.classList.contains('launch')) screen(h('div', { class: 'center pad' }, kids)); else show(h('div', { class: 'gp wait' }, kids)); };
addEventListener('keydown', e => { if (e.key === 'Escape' && popup() && !popup().querySelector('.wait') && !e.defaultPrevented && !document.querySelector('.modal-bg')) { e.preventDefault(); if (S.adding) { S.adding = false; lobby(); } else if (S.picking && S.gameId) { S.picking = false; lobby(); } else leave(); } });
addEventListener('hashchange', () => { if (S.mode && !S.live && !popup()) { if (S.mode === 'local') { stopAll(); unlock(); } else lobby(); } });   // the browser's back button

// Checkers and Poker share one cover: it opens on the version played last
const variantOf = id => { const f = FAMILY_OF[id], last = f && LS.get('fam.' + f.id, f.games[0][0]); return !f ? id : f.games.some(g => g[0] === last) ? last : id; };
const addBot = () => S.players.push({ name: 'Bot ' + BOT_NAMES.find(b => !S.players.some(p => p.name === 'Bot ' + b)), bot: true, cid: 'bot' + Math.random() });
function lobby() {
  S.live = null;
  if (pendingGame && S.mode !== 'client') { S.gameId = variantOf(pendingGame); pendingGame = null; }
  const host = S.mode !== 'client', game = GAMES[S.gameId], n = S.players.length;
  const close = h('button', { class: 'gp-x', 'aria-label': S.mode === 'local' ? 'Close' : 'Leave the room', title: S.mode === 'local' ? 'Close' : 'Leave the room', onclick: leave }, '✕');
  if (host && (!game || S.picking)) return show(pickBox(close, n));
  const m = game?.meta, opts = game && gameOpts(game);
  const least = game ? Math.max(m.min, m.needs?.(opts, n) || 0) : 0, most = game ? Math.min(m.max, m.most?.(opts) || 99) : MAX_SEATS;   // some modes need more people than the game does, or fewer
  const bots = m?.bots !== false, short = n < least;
  const problem = !game ? '' : short ? `${least > m.min ? 'This mode needs' : 'Needs'} ${least} players` : n > most ? `${most < m.max ? 'This mode' : m.name} takes at most ${most} player${most > 1 ? 's' : ''}` : !bots && S.players.some(p => p.bot) ? 'This one needs real people. Remove the bots.' : '';
  const seat = (p, i) => h('div', { class: 'gp-seat' }, h('i', { style: { background: COLORS[i] } }), h('b', null, p.name),
    p.bot && m?.levels ? host ? h('select', { class: 'lvl l' + (p.level || 2), 'aria-label': `${p.name} difficulty`, onchange: e => { p.level = +e.target.value; refresh(); } }, LEVELS.map((l, k) => h('option', { value: k + 1, selected: (p.level || 2) === k + 1 }, l))) : h('em', { class: 'lvl l' + (p.level || 2) }, LEVELS[(p.level || 2) - 1])
      : h('em', { class: p.online === false ? 'bad' : '' }, p.online === false ? 'Offline' : p.cid === me.cid ? 'You' : p.bot ? 'Bot' : i === 0 && S.mode !== 'local' ? 'Host' : S.mode === 'local' ? 'This device' : 'Ready'),
    host && p.cid !== me.cid ? h('button', { class: 'x', 'aria-label': `Remove ${p.name}`, onclick: () => { if (!p.bot && S.mode === 'host') S.net.kick(p.cid); S.players.splice(S.players.indexOf(p), 1); refresh(); } }, '✕') : null);
  let adds = null;
  if (host && n < Math.min(MAX_SEATS, most)) {
    const inp = S.adding ? h('input', { placeholder: 'Their name', maxlength: 16, 'aria-label': 'Name of the player on this device', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); add(); } } }) : null;
    const add = () => { const v = inp.value.trim(); S.adding = false; if (v) S.players.push({ name: uniqueName(v), cid: 'local' + Math.random(), local: true }); refresh(); };
    adds = h('div', { class: 'gp-add' }, inp ? [inp, h('button', { onclick: add }, 'Add')] : [bots ? h('button', { onclick: () => { addBot(); refresh(); } }, '+ Bot') : null, S.mode === 'local' ? h('button', { onclick: () => { S.adding = true; lobby(); popup().querySelector('.gp-add input').focus(); } }, '+ Player here') : null]);
  }
  const fam = game && FAMILY_OF[m.id], pickFam = id => { S.gameId = id; LS.set('fam.' + fam.id, id); refresh(); };
  const settings = game && [host && game.runText && S.players.filter(p => !p.bot).length < 2 ? runPanel(m.id, refresh) : null,
    fam ? h('div', { class: 'opt multi' }, h('span', null, 'Version'), h('div', { class: 'mmodes' }, fam.games.map(([id, label]) => h('button', { class: m.id === id ? 'on' : '', 'aria-pressed': String(m.id === id), disabled: !host, onclick: host ? () => pickFam(id) : null }, h('b', null, label), h('small', null, GAMES[id].meta.blurb))))) : null,
    m.options?.length || fam ? null : h('p', { class: 'gp-blurb' }, m.blurb), optionsEl(game, host), h('details', null, h('summary', null, 'How to play'), h('div', { html: m.rules }))];
  const go = !game ? null : host ? short && bots ? h('button', { class: 'gp-go', onclick: () => { while (S.players.length < least) addBot(); refresh(); startGame(); } }, least - n > 1 ? 'Add bots and play' : 'Add a bot and play') : h('button', { class: 'gp-go', disabled: !!problem, onclick: startGame }, 'Play') : null;
  show(h('div', { class: 'gp', role: 'dialog', 'aria-modal': 'true', 'aria-label': game ? m.name : `Room ${S.code}` }, headEl(game && (fam ? fam.name : m.name), m?.id, close, host && S.mode === 'host' ? h('button', { class: 'gp-swap', onclick: () => { S.picking = true; lobby(); } }, 'Change game') : null),
    h('div', { class: 'gp-body' }, h('div', { class: 'gp-set' }, settings || h('p', { class: 'gp-blurb' }, 'The host is picking a game.')),
      h('div', { class: 'gp-who' }, S.code ? [h('h3', null, 'Room code'), h('div', { class: 'gp-code' }, h('b', { class: 'code-big' }, S.code), h('button', { onclick: shareCode }, 'Share'))] : null, h('h3', null, `Players, ${n} of ${most}`), S.players.map(seat), adds)),
    h('div', { class: 'gp-foot' }, S.mode === 'local' && m?.max === 1 ? h('p', null, 'For one player') : S.mode === 'local' ? h('button', { class: 'gp-net', onclick: () => { pendingGame = backTo = S.gameId; startHost(); } }, 'Play online with friends') : h('p', null, S.mode === 'host' ? 'Friends type the code into Join on their launcher.' : ['Waiting for the host to start. ', h('span', { id: 'netstat', class: 'bad' })]),
      problem && !(host && short && bots) ? h('p', { class: 'why' }, problem) : null, go)));
}
function headEl(title, id, ...btns) {
  return h('div', { class: 'gp-top' + (id ? '' : ' bare'), style: id ? banner(id) : null }, h('h2', null, title || `Room ${S.code}`), h('div', { class: 'gp-btns' }, btns));
}
// a room without a game yet, or a host changing it
function pickBox(close, n) {
  const cat = S.cat || 'all', choose = id => { S.gameId = variantOf(id); S.picking = false; refresh(); };
  return h('div', { class: 'gp', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pick a game' }, headEl('Pick a game', null, close, S.gameId ? h('button', { class: 'gp-swap', onclick: () => { S.picking = false; lobby(); } }, 'Back') : null),
    h('div', { class: 'gp-body one' }, S.code ? h('div', { class: 'gp-code' }, h('b', { class: 'code-big' }, S.code), h('span', null, n > 1 ? `${n} in the room` : 'Friends type this into Join'), h('button', { onclick: shareCode }, 'Share')) : null,
      h('div', { class: 'gp-cats' }, [['all', 'All'], ...CATEGORIES].map(([k, l]) => h('button', { class: cat === k ? 'on' : '', 'aria-pressed': String(cat === k), onclick: () => { S.cat = k; lobby(); popup().querySelector('.gp-body').scrollTop = 0; } }, l))),
      h('div', { class: 'gp-games' }, CARDS.filter(g => cat === 'all' || g.meta.cat === cat).map(g => h('button', { class: cardId(S.gameId || '') === g.meta.id ? 'on' : '', onclick: () => choose(g.meta.id) }, h('img', { src: cover(g.meta.id), alt: '', loading: 'lazy' }), h('b', null, nameOf(g.meta.id)), h('small', null, span(g.meta.id)))))));
}
// Per-game settings the host picks in the lobby (meta.options); passed to setup() as opts
function gameOpts(game) {
  const saved = (S.opts ||= {})[game.meta.id] ||= {};
  for (const o of game.meta.options || []) if (!(o.key in saved)) saved[o.key] = o.keep ? LS.get(`opt.${game.meta.id}.${o.key}`, o.def) : o.def;   // keep: remembered on this device
  return saved;
}
// pick any number of them; none picked means everything
function multiEl(o, vals, host) {
  const on = Array.isArray(vals[o.key]) ? vals[o.key] : [], set = v => host ? () => { vals[o.key] = v; refresh(); } : null, chip = (label, lit, f) => h('button', { class: 'mchip' + (lit ? ' on' : ''), 'aria-pressed': String(lit), disabled: !host, onclick: f }, label);
  return h('div', { class: 'opt multi' }, h('span', null, o.label), h('div', { class: 'mchips' }, chip('Everything', !on.length, set([])), o.choices.map(([label, v]) => chip(label, on.includes(v), set(on.includes(v) ? on.filter(x => x !== v) : on.length + 1 === o.choices.length ? [] : [...on, v])))));
}
// choices shown as pictures (Dreadgate's maps)
function picsEl(o, vals, host) {
  return h('div', { class: 'opt multi' }, h('span', null, o.label), h('div', { class: 'mpics' }, o.choices.map(([label, v]) => h('button', { class: vals[o.key] === v ? 'on' : '', 'aria-pressed': String(vals[o.key] === v), disabled: !host, onclick: host ? () => { vals[o.key] = v; refresh(); } : null }, h('img', { src: asset(o.pic(v)), alt: '' }), h('b', null, label), o.tag?.(v, vals)))));
}
function optionsEl(game, host) {
  if (!game.meta.options?.length) return null;
  const vals = gameOpts(game);
  return h('div', { class: 'gp-opts' }, game.meta.options.filter(o => !o.when || o.when(vals)).map(o => o.multi ? multiEl(o, vals, host) : o.pic ? picsEl(o, vals, host) : o.text ?
    h('div', { class: 'opt text multi' }, h('span', null, o.label), h('textarea', { class: 'inp', rows: o.rows || 2, maxlength: o.max || 2000, placeholder: o.placeholder || '', disabled: !host, value: vals[o.key] || '', oninput: host ? e => { vals[o.key] = e.target.value; if (o.keep) LS.set(`opt.${game.meta.id}.${o.key}`, e.target.value); } : null, onchange: host ? () => { if (S.mode === 'host') S.net.broadcast(lobbyMsg()); } : null })) :
    o.choices[0][2] ? h('div', { class: 'opt multi' }, h('span', null, o.label), h('div', { class: 'mmodes' }, o.choices.map(([label, v, info]) => h('button', { class: vals[o.key] === v ? 'on' : '', 'aria-pressed': String(vals[o.key] === v), disabled: !host, onclick: host ? () => { vals[o.key] = v; refresh(); } : null }, h('b', null, label), h('small', null, info))))) :
    h('div', { class: 'opt' + (o.choices.length > 3 || o.choices.reduce((a, c) => a + c[0].length, 0) > 15 ? ' multi' : '') }, h('span', null, o.label),
    h('div', { class: 'seg' }, o.choices.map(([label, v]) => h('button', { class: vals[o.key] === v ? 'on' : '', disabled: !host, onclick: host ? () => { vals[o.key] = v; refresh(); } : null }, label))))));
}
function shareCode() {
  const text = location.protocol === 'file:' ? `Join my Game Night room: ${S.code}` : `Join my Game Night room: ${S.code}\n${location.origin + location.pathname}?room=${S.code}`;
  if (navigator.share) navigator.share({ title: 'Game Night', text }).catch(() => { });
  else navigator.clipboard?.writeText(text).then(() => toast('Copied invite'), () => toast(`Code: ${S.code}`));
}

// ---------- game ----------
async function startGame() {
  const game = GAMES[S.gameId];
  if (game.meta.realtime) return startRealtime(game);
  if (game.meta.preload) {
    busy(`Loading ${game.meta.name}…`);
    try { await game.meta.preload(); } catch (e) { modal('Couldn\'t load the game', e.message); lobby(); return; }
  }
  S.session?.stop();
  S.store = {}; S.revealed = null;
  const key = S.gameId + '|' + S.players.map(p => p.name).join(',');
  if (S.series?.key !== key) S.series = { key, wins: {} };
  S.wasDone = !!S.resumeState?.done;
  if (!S.resumeState) notePlay(S.gameId);
  S.session = new Session(game, S.players.map(seatInfo), { botDelay: game.meta.botDelay, state: S.resumeState, options: { ...gameOpts(game), local: S.mode === 'local' } });
  S.resumeState = null;
  if (['cards', 'casino'].includes(game.meta.cat) && !['roulette', 'craps'].includes(game.meta.id)) sfx('shuffle');
  S.session.on(() => pushViews());
  if (game.ink) S.session.onInk = (seat, d) => { inkListeners.forEach(f => f(d)); S.net?.broadcast?.({ t: 'ink', d }); };
  pushViews();
  S.session.scheduleBots();
}
// real-time games: the host's device runs the world and streams snapshots
function startRealtime(game) {
  S.session?.stop();
  S.store = {};
  const key = S.gameId + '|' + S.players.map(p => p.name).join(',');
  if (S.series?.key !== key) S.series = { key, wins: {} };
  const mySeat = S.mode === 'local' ? S.players.findIndex(p => !p.bot) : S.players.findIndex(p => p.cid === me.cid), resumed = !!S.resumeState;
  // one device = one pair of hands: other people on a shared screen get steered by the computer (couch games let everyone touch the same screen)
  const rs = new RTSession(game, S.players.map((p, i) => ({ name: p.name, bot: !!p.bot || (S.mode === 'local' && i !== mySeat && !game.meta.couch), level: p.level })), { options: { ...gameOpts(game), local: S.mode === 'local', resume: S.resumeState || undefined } });
  S.resumeState = null;
  if (!resumed) notePlay(S.gameId);
  rs.rt = true; rs.round = (S.rtRound = (S.rtRound || 0) + 1);
  rs.onDone = d => { countWin(d, mySeat, S.gameId); for (const w of [].concat(d.w ?? [])) { const n = S.players[w]?.name; if (n) S.series.wins[n] = (S.series.wins[n] || 0) + 1; } };
  S.session = rs;
  const pl = S.players.map(p => ({ name: p.name, bot: !!p.bot }));
  if (S.mode === 'host') S.players.forEach((p, seat) => { if (!p.bot && p.cid !== me.cid) rs.sink(seat, snap => S.net.send(p.cid, { t: 'rt', g: S.gameId, seat, r: rs.round, pl, s: snap })); });
  S.live = { gameId: S.gameId, realtime: true, seat: mySeat, round: rs.round, players: pl };
  drawGame();
  let kept; rs.sink(mySeat, snap => { if (snap.sv !== undefined && snap.sv !== kept) { kept = snap.sv; keepRun(kept); } S.rtView?.update(snap); });
  rs.start();
}

// wins on this device's record; being the only one there doesn't count
const countWin = (done, seat, id) => { if ((S.live?.players || S.players).length > 1 && [].concat(done.w ?? []).includes(seat)) notePlay(id, true); };

// host/local: publish views to everyone
function pushViews() {
  const ss = S.session, gid = S.gameId, pl = S.players.map(p => ({ name: p.name, bot: !!p.bot, online: p.online !== false }));
  const done = ss.state.done;
  if (done && !S.wasDone) countWin(done, S.players.findIndex(p => p.cid === me.cid), gid);
  if (done && !S.wasDone) for (const w of [].concat(done.w ?? [])) { const n = S.players[w]?.name; if (n) S.series.wins[n] = (S.series.wins[n] || 0) + 1; }
  S.wasDone = !!done;
  const series = S.series.wins;
  saveResume();
  if (S.mode === 'host') S.players.forEach((p, seat) => { if (!p.bot && p.cid !== me.cid) S.net.send(p.cid, { t: 'game', gameId: gid, view: ss.view(seat), seat, players: pl, series }); });
  const mySeat = S.mode === 'local' ? localSeat() : S.players.findIndex(p => p.cid === me.cid);
  S.live = { gameId: gid, view: ss.view(mySeat), seat: mySeat, players: pl, series };
  drawGame();
}
// which seat the shared screen shows in local mode
function localSeat() {
  const ss = S.session, humans = S.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0);
  const acting = ss.turn().filter(s => humans.includes(s));
  if (acting.length) { if (acting.includes(S.revealed)) return S.revealed; return acting[0]; }
  return S.revealed ?? humans[0] ?? 0;
}

// ---------- series score, rematch, resume ----------
function seriesBar(area, L) {
  const names = Object.entries(L.series || {}).sort((a, b) => b[1] - a[1]);
  const hasNext = [...area.querySelectorAll('button')].some(b => /new game|next round|next hand|next deal|play again/i.test(b.textContent));
  const bar = h('div', { class: 'series' },
    names.length ? h('div', { class: 'srow' }, h('span', { class: 'slab' }, 'Series'), names.map(([n, w]) => h('span', { class: 'swin' }, n, h('b', null, String(w))))) : null);
  if (!hasNext) bar.append(S.mode === 'client' ? h('p', { class: 'muted small' }, 'Waiting for the host to start a rematch') :
    h('div', { class: 'row center' }, btn('Rematch', () => startGame(), 'primary'), btn('Lobby', () => { S.session.stop(); S.session = null; S.live = null; clearResume(); refresh(); }, 'ghost')));
  return bar;
}
let saveTimer = null;
function saveResume() {
  if (S.mode === 'client' || !S.session) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!S.session) return;
    const data = { mode: S.mode, code: S.code, gameId: S.gameId, opts: S.opts || {}, players: S.players.map(p => ({ name: p.name, bot: !!p.bot, level: p.level, cid: p.cid, local: p.local })), state: S.session.state, series: S.series, at: Date.now() };
    try { localStorage.setItem('gn.resume', JSON.stringify(data)); } catch { clearResume(); }
  }, 300);
}
function clearResume() { clearTimeout(saveTimer); try { localStorage.removeItem('gn.resume'); } catch { } }
function savedGame() {
  const r = LS.get('resume', null);
  if (!r || !GAMES[r.gameId] || Date.now() - r.at > 12 * 3600e3) return null;
  return r;
}
function resumePanel() {
  const r = savedGame(); if (!r) return null;
  const g = GAMES[r.gameId].meta, ago = Math.max(1, Math.round((Date.now() - r.at) / 60000));
  const when = ago < 60 ? `${ago} min ago` : `${Math.round(ago / 60)} h ago`;
  return h('div', { class: 'panel resume' },
    h('div', { class: 'rhead' }, iconEl(g.id), h('div', null, h('b', null, `Unfinished ${g.name}`), h('div', { class: 'muted small' }, `${r.players.map(p => p.name).join(', ')} · ${when}`))),
    h('div', { class: 'row' }, btn(r.mode === 'host' ? `Reopen room ${r.code}` : 'Resume', () => {
      if (r.mode === 'host') { if (!me.name) me.name = r.players.find(p => p.cid === me.cid)?.name || 'Host'; startHost(r); }
      else { stopAll(); S.mode = 'local'; restore(r); }
    }, 'primary'), btn('Discard', () => { clearResume(); home(); }, 'ghost')));
}
// a run on your own in a real-time game (Dreadgate): kept until it ends, separate from the unfinished game above
function keepRun(state) {
  try { state ? localStorage.setItem('gn.run.' + S.gameId, JSON.stringify({ gameId: S.gameId, opts: gameOpts(GAMES[S.gameId]), players: S.players.map(p => ({ name: p.name, bot: !!p.bot, level: p.level, cid: p.cid, local: p.local })), state, at: Date.now() })) : localStorage.removeItem('gn.run.' + S.gameId); } catch { }
}
function runPanel(id, redraw) {
  const r = LS.get('run.' + id, null), game = GAMES[id], text = r && Array.isArray(r.players) && game?.runText?.(r.state); if (!text) return null;
  return h('div', { class: 'panel resume' },
    h('div', { class: 'rhead' }, iconEl(id), h('div', null, h('b', null, `Your ${game.meta.name} run`), h('div', { class: 'muted small' }, text))),
    h('div', { class: 'row' }, btn('Continue', () => { stopAll(); S.mode = 'local'; restore({ gameId: id, opts: { ...S.opts, [id]: r.opts }, players: r.players, state: r.state }); }, 'primary'), btn('Discard', () => { try { localStorage.removeItem('gn.run.' + id); } catch { } redraw(); }, 'ghost')));
}
// rebuild seats and the running game from a save (host keeps the room open for the others to rejoin)
function restore(r) {
  S.gameId = r.gameId; S.opts = r.opts; S.series = r.series;
  S.players = r.players.map(p => ({ ...p, online: p.bot || p.cid === me.cid || S.mode === 'local' }));
  S.resumeState = r.state;
  startGame();
  if (S.mode === 'host') toast(`Room ${S.code} is open again. Friends rejoin with the same code.`);
}

const inkListeners = new Set();
function drawGame() {
  const L = S.live; if (!L) return;
  const game = GAMES[L.gameId];
  if (L.realtime) {
    const key = L.gameId + ':' + L.round;
    if (S.rtView && S.rtKey === key && root.contains(S.rtArea)) return; // already running; frames update it directly
    const area = h('div', { class: 'game rt g-' + L.gameId });
    screen(topBar(game), area);
    root.classList.add('wide', 'rtmode');
    const host = S.mode !== 'client';
    S.rtArea = area; S.rtKey = key;
    S.rtView = game.mount(area, {
      seat: L.seat, host, mode: S.mode, players: L.players,
      input(i) { if (S.mode === 'client') S.net.send({ t: 'rtin', i }); else S.session?.input(L.seat, i); },
      inputAs(seat, i) { if (S.mode === 'local') S.session?.input(seat, i); },   // couch games: another player on this screen
      again() { if (host) startGame(); },
      lobby() { if (host) { S.session.stop(); S.session = null; S.live = null; refresh(); } },
    });
    return;
  }
  // shared-screen handoff for games with secret info
  if (S.mode === 'local' && game.meta.hidden && S.players.filter(p => !p.bot).length > 1 && S.revealed !== L.seat) {
    screen(topBar(game), h('div', { class: 'handoff' }, h('div', { class: 'ico' }, iconEl(game.meta.id)), h('h2', null, `Pass to ${S.players[L.seat].name}`),
      h('p', { class: 'muted' }, 'Everyone else look away.'), btn(`I'm ${S.players[L.seat].name}, show me`, () => { S.revealed = L.seat; drawGame(); }, 'primary big')));
    return;
  }
  if (S.mode === 'local') S.revealed = L.seat;
  const area = h('div', { class: 'game g-' + L.gameId });
  inkListeners.clear();
  const ctx = {
    seat: L.seat, players: L.players, local: S.mode === 'local', mode: S.mode, store: S.store, me: S.players[L.seat],
    send(a) {
      if (S.mode === 'client') S.net.send({ t: 'act', a });
      else { const err = S.session.act(L.seat, a); if (err) toast(err); }
    },
    sendAs(seat, a) { if (S.mode !== 'client') { const err = S.session.act(seat, a); if (err) toast(err); } },
    ink(d) { if (S.mode === 'client') S.net.send({ t: 'ink', d }); else S.session.ink(L.seat, d); },
    onInk(f) { inkListeners.add(f); },
    rerender: () => drawGame(),
    confirm: (msg, f) => modal(msg, '', [['Cancel', null], ['Yes', f, 'danger']]),
    choose: (title, opts, f) => modal(title, h('div', { class: 'choices' }, opts.map(([l, v]) => btn(l, () => { document.querySelector('.modal-bg')?.remove(); f(v); }, 'big')) ), [['Cancel', null]]),
    toast,
  };
  try { game.render(area, L.view, ctx); }
  catch (e) { console.error(e); area.append(h('p', { class: 'bad' }, 'Display error: ' + e.message)); }
  if (L.view?.done) area.append(seriesBar(area, L));
  const top = topBar(game);
  const prev = document.querySelector('.game.g-' + L.gameId);
  const before = prev && S.animGame === L.gameId + L.seat ? snapshot(prev) : null;
  S.animGame = L.gameId + L.seat;
  const keepScroll = document.querySelector('.game') ? window.scrollY : 0;
  screen(top, area, h('div', { id: 'reacts' }));
  root.classList.toggle('wide', !!game.meta.wide); root.classList.add('ingame');
  if (keepScroll) window.scrollTo(0, keepScroll);
  const oldStatus = prev?.querySelector('.status')?.textContent, newStatus = area.querySelector('.status');
  if (before && newStatus && oldStatus !== newStatus.textContent) newStatus.animate?.([{ opacity: 0, translate: '0 -6px' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'ease-out' });
  const won = L.view?.done && (L.view.done.w === L.seat || (Array.isArray(L.view.done.w) && L.view.done.w.includes(L.seat)));
  if (before && won && !S.celebrated) { S.celebrated = true; confetti(); sfx('win'); buzz([60, 60, 120]); }
  if (!L.view?.done) S.celebrated = false;
  if (before) {
    const st = play(area, before), nums = tweenNumbers(area, before);
    const rolling = area.querySelectorAll('.die.rolling').length && !prev.querySelector('.die.rolling');
    if (st.deals > 1) st.dealAt.slice(0, 26).forEach(d => setTimeout(() => sfx('card'), d + 60)); else if (st.deals || st.cards || st.left) sfx('card');
    if (st.pieces) sfx(L.gameId === 'dominoes' ? 'domino' : 'move');
    if (rolling) sfx('dice');
    if (nums && area.querySelector('.chipamt, .pot, .pchip')) sfx('chip');
    const txt = newStatus?.textContent || '';
    if (oldStatus !== txt && /^your (turn|move|roll|bid|play)/i.test(txt)) { sfx('turn'); buzz(35); }
    if (oldStatus !== txt && /farkle|bang|bust|euchred|durak|busts/i.test(txt)) sfx('bad');
  } else area.animate?.([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
}

function topBar(game) {
  return h('div', { class: 'topbar' },
    h('button', { class: 'btn small', onclick: () => {
      if (S.mode === 'client') { modal('Leave the game?', 'You can rejoin with the same code.', [['Stay', null], ['Leave', home, 'danger']]); return; }
      modal('End this game?', `${S.live?.view?.leave || ''}${S.live?.view?.voy ? 'Your voyage is saved: levels, gold, gear and stars. A fight you are in the middle of is not. ' : ''}${S.mode === 'local' ? 'You go back to the game\'s setup.' : 'Everyone goes back to the room.'}`, [['Keep playing', null], ['Back to lobby', () => { S.session.stop(); S.session = null; S.live = null; clearResume(); refresh(); }, 'danger']]);
    } }, S.mode === 'client' ? 'Leave' : 'Lobby'),
    h('div', { class: 'title' }, iconEl(game.meta.id), game.meta.name),
    h('div', { class: 'row' }, h('button', { class: 'btn small ico', title: 'Sound', onclick: e => { setMuted(!isMuted()); e.currentTarget.replaceChildren(uiIcon(isMuted() ? 'mute' : 'sound')); if (!isMuted()) sfx('turn'); } }, uiIcon(isMuted() ? 'mute' : 'sound')),
      S.mode !== 'local' ? h('button', { class: 'btn small', onclick: reactMenu }, 'React') : null,
      h('button', { class: 'btn small', onclick: () => game.guide ? game.guide() : modal(game.meta.name, game.meta.rules) }, '?')));
}

// ---------- quick reactions (online) ----------
const REACTS = ['👍', '😂', '😮', '😡', '🔥', 'GG'];
function reactMenu() {
  modal('React', h('div', { class: 'row center wrap' }, REACTS.map(e => btn(e, () => { document.querySelector('.modal-bg')?.remove(); if (S.mode === 'client') S.net.send({ t: 'react', e }); else broadcastReact(S.live.seat, e); }, 'big'))), [['Close', null]]);
}
function broadcastReact(seat, e) { if (!REACTS.includes(e)) return; S.net?.broadcast({ t: 'react', seat, e }); showReact(seat, e); }
function showReact(seat, e) { toast(`${S.live?.players?.[seat]?.name || S.players[seat]?.name || '?'}: ${e}`, 1800); }

// ---------- boot ----------
window.addEventListener('beforeunload', e => { if (S.mode === 'host' && S.players.some(p => !p.bot && p.cid !== me.cid)) { e.preventDefault(); e.returnValue = ''; } });
// self-check: if the server has a newer version than the code running here, drop every cached copy and reload once
if (location.protocol.startsWith('http')) fetch('tools/version.json', { cache: 'no-store' }).then(r => r.json()).then(async ({ version }) => {
  if (!version || version === BUILD || S.live) return;
  try { if (sessionStorage.getItem('gn.updated') === version) return; sessionStorage.setItem('gn.updated', version); } catch { return; }
  try { for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch { }
  location.reload();
}).catch(() => { });
if ('serviceWorker' in navigator && window.isSecureContext) {
  // when a new version takes over, reload once so every file comes from the same version
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded && !S.live) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
}
home();
if (urlCode) launchApp.join(urlCode);
