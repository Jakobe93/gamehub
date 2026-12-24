import { h, btn, toast, modal, COLORS, BACKS, cardBack, setCardBack } from './ui.js';
import { Session } from './engine.js';
import { hostRoom, joinRoom } from './net.js';
import { GAMES, GAME_LIST, CATEGORIES, FAMILY_OF, CARDS } from './games/index.js';
import { iconEl, uiIcon } from './icons.js';
import { snapshot, play, tweenNumbers, confetti } from './anim.js';
import { sfx, buzz, isMuted, setMuted } from './sfx.js';
import { RTSession } from './rt.js';
import { asset } from './assets.js';

// Painted textures the stylesheet uses (made with ElevenLabs). Set from here so the single-file download can carry them inline.
for (const [v, p] of [['--img-felt', 'assets/table/felt.jpg'], ['--img-mj-felt', 'assets/mahjong/felt.jpg'], ['--img-rosewood', 'assets/mahjong/rosewood.jpg'],
  ...['tray', 'tavern', 'desk', 'saloon', 'liarcards', 'pieces', 'trivia', 'stage', 'garden'].map(n => ['--img-' + n, `assets/looks/${n}.webp`]),
  ['--img-mj-back', 'assets/mahjong/back.jpg'], ['--img-maple', 'assets/boards/maple.jpg'], ['--img-walnut', 'assets/boards/walnut.jpg'],
  ['--img-marble-w', 'assets/boards/marble-white.jpg'], ['--img-marble-g', 'assets/boards/marble-green.jpg'],
  ['--img-ocean', 'assets/fleet/ocean.jpg'], ['--img-hero', 'assets/home/hero.jpg'], ...[5, 25, 100, 500].map(c => [`--img-c${c}`, `assets/chips/c${c}.png`])])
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
export const BUILD = '1.54.0'; // must match tools/version.json (sim.mjs checks)
export const APP_VERSION = 46; // bump when the rules or messages change, so mixed versions can't share a room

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
const root = document.getElementById('app');
const closeView = () => { if (S.rtView) { S.rtView.destroy(); S.rtView = null; S.rtKey = null; } };   // a real-time game's screen: its drawing, keys and music stop with it
const screen = (...kids) => { closeView(); root.classList.remove('wide', 'rtmode', 'ingame'); root.replaceChildren(...kids); window.scrollTo(0, 0); };

// ---------- home ----------
// Card back picker: tap one and every card game uses it from then on (saved on this device)
function backPicker() {
  const row = h('div', { class: 'back-pick' });
  const draw = () => row.replaceChildren(...Object.entries(BACKS).map(([id, b]) =>
    h('button', { class: 'back-opt' + (cardBack() === id ? ' on' : ''), title: b.name, onclick: () => { setCardBack(id); draw(); } },
      h('img', { src: asset(b.src), alt: '', draggable: 'false' }), h('span', null, b.name))));
  draw();
  return h('div', { class: 'panel' }, h('h3', null, 'Card backs'), row);
}

function home() {
  stopAll();
  const name = h('input', { class: 'inp', placeholder: 'Your name', maxlength: 16, value: me.name });
  const code = h('input', { class: 'inp code', placeholder: 'CODE', maxlength: 4, autocapitalize: 'characters', value: urlCode || '' });
  const needName = () => { me.name = name.value.trim(); if (!me.name) { toast('Enter your name first'); name.focus(); return false; } LS.set('name', me.name); return true; };
  screen(h('div', { class: 'home' },
    h('div', { class: 'hero' }, h('h1', { class: 'ntitle' }, 'Game Night'), h('p', null, `${GAME_LIST.length} games · up to ${MAX_SEATS} players · bots included`)),
    h('div', { class: 'panel' }, h('h3', null, 'Your name'), name,
      btn('Host an online room', () => needName() && startHost(), 'primary big'),
      h('h3', null, 'Join a room'),
      h('div', { class: 'join-row' }, code, btn('Join', () => needName() && startJoin(code.value.trim()), 'big')),
      h('div', { class: 'or' }, 'OR'),
      btn('Play on this device', () => needName() && startLocal(), 'big')),
    resumePanel(), GAME_LIST.filter(g => g.runText).map(g => runPanel(g.meta.id, home)),
    h('div', { class: 'game-icons' }, CARDS.map(g => { const f = FAMILY_OF[g.meta.id], name = f ? f.name : g.meta.name; return h('button', { class: 'gi-btn', title: name, 'aria-label': `Play ${name}`, onclick: () => {
      if (!needName()) return;
      // tap a game: pick how to play it, then land in the lobby with it already chosen
      modal(name, h('p', null, f ? f.blurb : g.meta.blurb), [['Play on this device', () => { pendingGame = g.meta.id; startLocal(); }, 'primary'], ['Host online room', () => { pendingGame = g.meta.id; startHost(); }], ['Cancel', null]]);
    } }, iconEl(g.meta.id)); })),
    backPicker(),
    installHint(),
    h('div', { class: 'build muted small center' }, `Version ${BUILD}`),
    h('details', { class: 'credits' }, h('summary', null, 'Credits'), h('p', null, 'Icons from game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0). Card faces from @letele/playing-cards (CC0). Chess pieces by Colin M.L. Burnett (BSD). Chess engine Stockfish (GPLv3). 3D drawing by three.js (MIT); 3D models by Quaternius (CC0). Online rooms by PeerJS (MIT). Font Rajdhani (OFL). Sound effects and all painted art (card backs, chips, table felt, board woods and marble, Mahjong table, Fleet ships and ocean, Snake Pit arena, Conquest map, Sus Station, the carved chess set, Star Swarm\'s ships, aliens, bosses and space, the Air Hockey tables, the Blockfall gems and city skyline, the pool tables and cues, the shuffleboard tables and weights, the Nine Pots board, the Pop Shot bubbles, launchers and worlds, the Dash Run runner, bosses, obstacles and worlds, the home banner and app icon) made with ElevenLabs.'))));
  code.addEventListener('keydown', e => { if (e.key === 'Enter' && needName()) startJoin(code.value.trim()); });
}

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
  Object.assign(S, { mode: null, code: null, players: [], gameId: null, live: null, store: {}, revealed: null });
}

// ---------- local ----------
function startLocal() {
  stopAll();
  S.mode = 'local';
  S.players = [{ name: me.name, cid: me.cid, local: true }];
  lobby();
}

// ---------- host ----------
async function startHost(resume) {
  stopAll();
  S.mode = 'host';
  screen(h('div', { class: 'center pad' }, h('div', { class: 'spinner' }), h('p', null, 'Opening a room…')));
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
  } catch (e) { modal('Could not host', e.message); home(); return; }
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
  screen(h('div', { class: 'center pad' }, h('div', { class: 'spinner' }), h('p', null, `Joining ${S.code}…`)));
  try {
    S.net = await joinRoom(S.code, {
      cid: me.cid, name: me.name, v: APP_VERSION,
      onMessage(msg) {
        if (msg.t === 'lobby') { S.players = msg.players; S.gameId = msg.gameId; S.opts = msg.opts || {}; if (S.live) { S.live = null; S.store = {}; } lobby(); }
        else if (msg.t === 'rt') { if (!S.live || !S.live.realtime || S.live.gameId !== msg.g || S.live.round !== msg.r) { S.live = { gameId: msg.g, realtime: true, seat: msg.seat, round: msg.r, players: msg.pl }; drawGame(); } S.rtView?.update(msg.s); }
        else if (msg.t === 'game') { if (!S.live || S.live.gameId !== msg.gameId) S.store = {}; S.live = msg; drawGame(); }
        else if (msg.t === 'err') toast(msg.msg);
        else if (msg.t === 'ink') inkListeners.forEach(f => f(msg.d));
        else if (msg.t === 'react') showReact(msg.seat, msg.e);
        else if (msg.t === 'kicked') { modal('Removed', 'The host removed you from the room.'); home(); }
      },
      onStatus(s) { S.status = s; const el = document.getElementById('netstat'); if (el) el.textContent = s === 'connected' ? '' : s; }
    });
  } catch (e) { modal('Could not join', e.message); home(); }
}

// ---------- lobby ----------
let pendingGame = null; // a game tapped on the home screen, picked as soon as the lobby opens
function lobby() {
  S.live = null; closeView();
  if (pendingGame && S.mode !== 'client') { S.gameId = pendingGame; S.scrollPick = true; pendingGame = null; }
  const host = S.mode !== 'client';
  const game = GAMES[S.gameId];
  const n = S.players.length;
  const list = h('div', { class: 'seats' }, S.players.map((p, i) => h('div', { class: 'seat' },
    h('i', { class: 'dot', style: { background: COLORS[i] } }), h('span', { class: 'nm' }, p.name),
    p.cid === me.cid ? h('span', { class: 'tag cy' }, 'You') : p.bot ? h('span', { class: 'tag off' }, 'Bot') : i === 0 && S.mode !== 'local' ? h('span', { class: 'tag cy' }, 'Host') : null,
    p.online === false ? h('span', { class: 'tag bad' }, 'Offline') : null,
    p.bot && game?.meta.levels ? (host ? h('select', { class: 'lvl l' + (p.level || 2), 'aria-label': `${p.name} difficulty`, onchange: e => { p.level = +e.target.value; refresh(); } },
      LEVELS.map((l, k) => h('option', { value: k + 1, selected: (p.level || 2) === k + 1 }, l))) : h('span', { class: 'tag lvl l' + (p.level || 2) }, LEVELS[(p.level || 2) - 1])) : null,
    host && p.cid !== me.cid ? h('button', { class: 'x', onclick: () => { if (!p.bot && S.mode === 'host') S.net.kick(p.cid); S.players.splice(i, 1); refresh(); } }, '✕') : null)));
  const addRow = h('div', { class: 'row' });
  if (host && n < MAX_SEATS) {
    addRow.append(btn('+ Bot', () => { S.players.push({ name: 'Bot ' + BOT_NAMES.find(b => !S.players.some(p => p.name === 'Bot ' + b)), bot: true, cid: 'bot' + Math.random() }); refresh(); }, 'small'));
    if (S.mode === 'local') {
      const inp = h('input', { class: 'inp small', placeholder: 'Add a player on this device', maxlength: 16 });
      const add = () => { const v = inp.value.trim(); if (!v) return; S.players.push({ name: uniqueName(v), cid: 'local' + Math.random(), local: true }); refresh(); };
      inp.addEventListener('keydown', e => e.key === 'Enter' && add());
      addRow.append(inp, btn('+ Player', add, 'small'));
    }
  }
  const cat = S.cat || 'all';
  const chips = h('div', { class: 'chips' }, [['all', 'All'], ...CATEGORIES].map(([k, l]) => h('button', { class: 'chip-f' + (cat === k ? ' on' : ''), onclick: () => { S.cat = k; lobby(); } }, l)));
  const grid = h('div', { class: 'game-grid' }, CARDS.filter(g => cat === 'all' || g.meta.cat === cat).map(g0 => {
    // a family card stands for all its variants: it shows (and picks) the variant chosen last
    const f = FAMILY_OF[g0.meta.id], members = f ? f.games.map(([id]) => GAMES[id]) : [g0];
    const g = f ? (members.find(m => m.meta.id === S.gameId) || GAMES[(S.famPick ||= {})[f.id]] || g0) : g0;
    const min = Math.min(...members.map(m => m.meta.min)), max = Math.max(...members.map(m => m.meta.max));
    const fits = members.some(m => n >= m.meta.min && n <= m.meta.max && !(m.meta.bots === false && S.players.some(p => p.bot)));
    return h('div', { class: 'gcard' + (members.some(m => m.meta.id === S.gameId) ? ' on' : '') + (fits ? '' : ' nofit') + (host ? ' clickable' : ''), onclick: host ? () => { S.gameId = g.meta.id; S.scrollPick = true; refresh(); } : null },
      iconEl(g.meta.id), h('div', { class: 'gname' }, f ? f.name : g.meta.name),
      h('div', { class: 'gplayers' }, min === max ? `${min} players` : `${min}–${max} players`, f ? ` · ${members.length} variants` : g.meta.bots === false ? ' · humans' : ''));
  }));
  const fam = game && FAMILY_OF[game.meta.id];
  const variantEl = fam ? h('div', { class: 'opt' }, h('span', null, 'Variant'), h('div', { class: 'seg' }, fam.games.map(([id, label]) =>
    h('button', { class: game.meta.id === id ? 'on' : '', disabled: !host, onclick: host ? () => { S.gameId = id; (S.famPick ||= {})[fam.id] = id; refresh(); } : null }, label)))) : null;
  let problem = null;
  const least = game ? Math.max(game.meta.min, game.meta.needs?.(gameOpts(game), n) || 0) : 0;   // some modes need more people than the game does
  if (game) {
    if (n < least) problem = `${least > game.meta.min ? 'This mode needs' : 'Needs'} at least ${least} players` + (game.meta.bots === false ? '' : ': add a bot or a friend');
    else if (n > game.meta.max) problem = `${game.meta.name} takes at most ${game.meta.max} players`;
    else if (game.meta.bots === false && S.players.some(p => p.bot)) problem = `${game.meta.name} needs real people. Remove the bots.`;
  }
  const y = root.querySelector('.lobby') ? window.scrollY : 0;
  root.replaceChildren(h('div', { class: 'lobby' },
    h('div', { class: 'topbar' }, h('button', { class: 'btn small', onclick: () => confirmLeave() }, 'Leave'),
      h('div', { class: 'title' }, S.mode === 'local' ? 'This device' : 'Room ', S.code ? h('span', { class: 'code-big' }, S.code) : null),
      S.code ? h('button', { class: 'btn small', onclick: shareCode }, 'Share') : h('span')),
    S.mode === 'host' ? h('p', { class: 'muted center small' }, 'Friends open Game Night, enter this code and tap Join.') : null,
    S.mode === 'client' ? h('p', { class: 'muted center small' }, 'Waiting for the host to pick a game…', h('span', { id: 'netstat', class: 'bad' })) : null,
    h('h3', null, 'Players ', h('small', { class: 'muted' }, `${n} / ${MAX_SEATS}`)), list, addRow,
    h('h3', null, host ? 'Pick a game' : 'Games'), chips, grid,
    game ? h('div', { class: 'pick-info' }, h('h2', null, iconEl(game.meta.id), game.meta.name), h('p', null, game.meta.blurb),
      host && game.runText && S.players.filter(p => !p.bot).length < 2 ? runPanel(game.meta.id, refresh) : null,
      variantEl, optionsEl(game, host),
      h('details', null, h('summary', null, 'How to play'), h('div', { html: game.meta.rules })),
      host ? (problem ? h('p', { class: 'bad' }, problem, game.meta.bots !== false && n < least ? btn('Fill with bots', () => { while (S.players.length < least) S.players.push({ name: 'Bot ' + BOT_NAMES.find(b => !S.players.some(p => p.name === 'Bot ' + b)), bot: true, cid: 'bot' + Math.random() }); refresh(); }, 'small') : null)
        : btn(`Start ${game.meta.name}`, startGame, 'primary big')) : null) : null));
  window.scrollTo(0, y);
  if (S.scrollPick) { S.scrollPick = false; root.querySelector('.pick-info')?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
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
  return h('div', null, game.meta.options.filter(o => !o.when || o.when(vals)).map(o => o.multi ? multiEl(o, vals, host) : o.pic ? picsEl(o, vals, host) : o.text ?
    h('div', { class: 'opt text' }, h('span', null, o.label), h('textarea', { class: 'inp', rows: o.rows || 2, maxlength: o.max || 2000, placeholder: o.placeholder || '', disabled: !host, value: vals[o.key] || '', oninput: host ? e => { vals[o.key] = e.target.value; if (o.keep) LS.set(`opt.${game.meta.id}.${o.key}`, e.target.value); } : null, onchange: host ? () => { if (S.mode === 'host') S.net.broadcast(lobbyMsg()); } : null })) :
    o.choices[0][2] ? h('div', { class: 'opt multi' }, h('span', null, o.label), h('div', { class: 'mmodes' }, o.choices.map(([label, v, info]) => h('button', { class: vals[o.key] === v ? 'on' : '', 'aria-pressed': String(vals[o.key] === v), disabled: !host, onclick: host ? () => { vals[o.key] = v; refresh(); } : null }, h('b', null, label), h('small', null, info))))) :
    h('div', { class: 'opt' }, h('span', null, o.label),
    h('div', { class: 'seg' }, o.choices.map(([label, v]) => h('button', { class: vals[o.key] === v ? 'on' : '', disabled: !host, onclick: host ? () => { vals[o.key] = v; refresh(); } : null }, label))))));
}
function shareCode() {
  const text = location.protocol === 'file:' ? `Join my Game Night room: ${S.code}` : `Join my Game Night room: ${S.code}\n${location.origin + location.pathname}?room=${S.code}`;
  if (navigator.share) navigator.share({ title: 'Game Night', text }).catch(() => { });
  else navigator.clipboard?.writeText(text).then(() => toast('Copied invite'), () => toast(`Code: ${S.code}`));
}
function confirmLeave() {
  if (S.mode === 'host' && S.players.some(p => !p.bot && p.cid !== me.cid)) modal('Close the room?', 'Everyone in the room will be disconnected.', [['Stay', null], ['Close room', home, 'danger']]);
  else home();
}

// ---------- game ----------
async function startGame() {
  const game = GAMES[S.gameId];
  if (game.meta.realtime) return startRealtime(game);
  if (game.meta.preload) {
    screen(h('div', { class: 'center pad' }, h('div', { class: 'spinner' }), h('p', null, `Loading ${game.meta.name}…`)));
    try { await game.meta.preload(); } catch (e) { modal('Couldn\'t load the game', e.message); lobby(); return; }
  }
  S.session?.stop();
  S.store = {}; S.revealed = null;
  const key = S.gameId + '|' + S.players.map(p => p.name).join(',');
  if (S.series?.key !== key) S.series = { key, wins: {} };
  S.wasDone = !!S.resumeState?.done;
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
  const mySeat = S.mode === 'local' ? S.players.findIndex(p => !p.bot) : S.players.findIndex(p => p.cid === me.cid);
  // one device = one pair of hands: other people on a shared screen get steered by the computer (couch games let everyone touch the same screen)
  const rs = new RTSession(game, S.players.map((p, i) => ({ name: p.name, bot: !!p.bot || (S.mode === 'local' && i !== mySeat && !game.meta.couch), level: p.level })), { options: { ...gameOpts(game), local: S.mode === 'local', resume: S.resumeState || undefined } });
  S.resumeState = null;
  rs.rt = true; rs.round = (S.rtRound = (S.rtRound || 0) + 1);
  rs.onDone = d => { for (const w of [].concat(d.w ?? [])) { const n = S.players[w]?.name; if (n) S.series.wins[n] = (S.series.wins[n] || 0) + 1; } };
  S.session = rs;
  const pl = S.players.map(p => ({ name: p.name, bot: !!p.bot }));
  if (S.mode === 'host') S.players.forEach((p, seat) => { if (!p.bot && p.cid !== me.cid) rs.sink(seat, snap => S.net.send(p.cid, { t: 'rt', g: S.gameId, seat, r: rs.round, pl, s: snap })); });
  S.live = { gameId: S.gameId, realtime: true, seat: mySeat, round: rs.round, players: pl };
  drawGame();
  let kept; rs.sink(mySeat, snap => { if (snap.sv !== undefined && snap.sv !== kept) { kept = snap.sv; keepRun(kept); } S.rtView?.update(snap); });
  rs.start();
}

// host/local: publish views to everyone
function pushViews() {
  const ss = S.session, gid = S.gameId, pl = S.players.map(p => ({ name: p.name, bot: !!p.bot, online: p.online !== false }));
  const done = ss.state.done;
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
    names.length ? h('div', { class: 'srow' }, h('span', { class: 'slab' }, 'Series'), names.map(([n, w]) => h('span', { class: 'sv' }, n, h('b', null, String(w))))) : null);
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
      modal('End this game?', 'Everyone goes back to the lobby.', [['Keep playing', null], ['Back to lobby', () => { S.session.stop(); S.session = null; S.live = null; clearResume(); refresh(); }, 'danger']]);
    } }, S.mode === 'client' ? 'Leave' : 'Lobby'),
    h('div', { class: 'title' }, iconEl(game.meta.id), game.meta.name),
    h('div', { class: 'row' }, h('button', { class: 'btn small ico', title: 'Sound', onclick: e => { setMuted(!isMuted()); e.currentTarget.replaceChildren(uiIcon(isMuted() ? 'mute' : 'sound')); if (!isMuted()) sfx('turn'); } }, uiIcon(isMuted() ? 'mute' : 'sound')),
      S.mode !== 'local' ? h('button', { class: 'btn small', onclick: reactMenu }, 'React') : null,
      h('button', { class: 'btn small', onclick: () => modal(game.meta.name, game.meta.rules) }, '?')));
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
const urlCode = new URLSearchParams(location.search).get('room');
home();
if (urlCode && me.name) startJoin(urlCode);
