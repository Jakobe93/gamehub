// Dreadgate's screen: the painted map with its lighting, the fighting, and the controls. Snapshots arrive about 15
// times a second; everything glides between them, and shots, blasts and numbers are drawn from the events they carry.
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds, loopSound, isMuted } from '../sfx.js';
import { asset } from '../assets.js';
import { pacer } from '../rt.js';
import { W, H, MAPS, ROADS, MOBS, MOB_IDS, AFFIX, AFFIX_IDS, TOWERS, TOWER_IDS, statOf, HEROES, HERO_IDS, TWO_AT, TREE, TREE_IDS, cleanTree, treeCost, RELICS, RELIC_IDS, DIFFS, WAVES, waveFor, nextBoss, roadAt, nearRoad, lanesFor, TRACKS, REACH_MAX, rankCost, reaches, PERKS, COMBOS, COMBO_IDS, COMBO_AT, comboOf, statsFor, GEAR, GEAR_IDS, SLOTS, gearMods, gearSays, canWear, dropFor, RULES, SCORE, dailyOf, LAY_MAX, layCost, canLay, layspots, RUSH, RUSH_GOLD, RUSH_REST, TWISTS, WARES, WARE_IDS, warePrice, BOOK_PLUS, bookNeed } from './dreadgate-core.js';
import { ACTS, CHAPTERS, GOALS } from './dreadgate-story.js';
import { PACKS, packsAt, packCost } from './dreadgate-versus.js';
import { CUT, SIZES } from './dreadgate-art.js';

// ---------- art ----------
const ART = {};
const img = n => { if (!ART[n]) { const i = new Image(); i.src = asset(`assets/dreadgate/${n}.webp`); ART[n] = i; } const i = ART[n]; return i.complete && i.naturalWidth ? i : null; };
const TSPR = (k, lv, f) => `t_${k}${f ? (f === 1 ? 'a' : 'b') : Math.min(lv, 2)}`;   // level 3 is level 2 grown
const TH = (im, lv) => Math.min(142, im.naturalHeight * 0.48) * (lv === 3 ? 1.12 : 1);   // every tower's foundation is drawn as wide as its plot
const SIZE = { ghoul: 72, skeleton: 74, hound: 58, gargoyle: 74, wraith: 80, cultist: 78, bloat: 92, maggot: 30, brute: 112, knight: 94, gravelord: 200, matron: 200, tyrant: 205, paleking: 215, spiderling: 46, deckhand: 78, zealot: 78, headsman: 205, blackwake: 205, weaver: 165, cardinal: 215, duellist: 205, bloomwarden: 235, ...SIZES };
const STEP = [0, 1, 3, 1], lunges = k => k === 'duellist' || k === 'bloomwarden' || !!CUT[k];   // their third frame is an attack, so walking leaves it out
const tall = k => CUT[k]?.[0] || 1;
const UNIT = ['u_bones1', 'u_dread', 'u_revenant', 'u_bones', 'u_bones3', 'u_thrall', 'u_reaper', 'u_mage', 'u_nbrute', 'u_guard'], USIZE = [56, 84, 68, 60, 68, 62, 72, 66, 82, 66];
const RAR = ['', '#7ea6ff', '#f3d45c', '#e08a3c'], RNAME = ['', 'Magic', 'Rare', 'Unique'];
// the light over a chest, made in Blender: 24 frames of white light, coloured once for each rarity
const beams = {}, litAt = {}, beamOf = r => { const im = img('beam'); if (beams[r] || !im) return beams[r]; const c = beams[r] = document.createElement('canvas'), g = c.getContext('2d'); c.width = im.naturalWidth; c.height = im.naturalHeight; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = RAR[r]; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.4; g.drawImage(im, 0, 0); return c; };
const TINT = { bolt: '#d6d3cc', pyre: '#ff8a3d', frost: '#8fdcff', crypt: '#c9e6b8', storm: '#b79bff', plague: '#a5e04b', eye: '#ff5a6e', gibbet: '#cbb59a', mortar: '#e8d8b8', soul: '#4fe0c8', thorn: '#d0465a', robber: '#f3c45c', raven: '#a9b4c8', knell: '#e8c06a', mirror: '#a9d4ff' };
const CTINT = { shatter: '#8fdcff', wildfire: '#ff8a3d', blackice: '#a9b8ff', firearrows: '#ff9a4a', graverot: '#a5e04b', stormeye: '#d08bff', hellguard: '#ff6a3c', blight: '#b8e04b', scald: '#ffb08a', marksman: '#f3d45c', coldguard: '#a8e4ff', warband: '#e0c8ff', galvanised: '#c9a6ff', chillfog: '#a8e8c8', beacon: '#ffc46a', meathook: '#a8d8ff', powder: '#ff8a4a', lastrites: '#7fe8d4', nightshade: '#c8e05a', treasure: '#f3d45c', carrion: '#c8d0e0', requiem: '#8fe8d4', prism: '#c4c8ff' };
export const SOUNDS = ['bolt', 'siege', 'fire', 'meteor', 'zap', 'judge', 'ice', 'plague', 'build', 'upgrade', 'die1', 'die2', 'die3', 'horn', 'boss', 'leak', 'gold', 'relic', 'level', 'slam', 'raise', 'win', 'lose', 'hook', 'mortar', 'soul', 'thorn', 'raven', 'toll', 'dig', 'glass'];

const KEY = 'gn.dreadgate';
export function loadSave() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch { } return { v: 1, stars: {}, best: {}, hero: 'warden' }; }
const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);   // a chapter's three goals are kept as one number
const COMBO_STARS = 3;   // for finding every tower combo
export const starsOf = s => Object.values(s.stars).reduce((a, m) => a + Object.values(m).reduce((x, n) => x + n, 0), 0) + (s.story || []).reduce((a, n) => a + bits(n), 0) + (s.comboAll ? COMBO_STARS : 0);
const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };

const spots = {}, near = (l, p) => l.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 40);
const gatesOf = map => spots['g' + map] ||= ROADS[map].reduce((l, r) => { const p = roadAt(r, r.len - 45); if (!near(l, p)) l.push(p); return l; }, []);
// where the next wave comes in: a point just inside the map on each road it uses, and which way it walks
const entries = (map, w, rush, seed) => spots[[map, w, rush ? 'r' : seed]] ||= lanesFor(map, w, rush, seed).reduce((l, i) => { const r = ROADS[map][i]; let d = 0; while (d < r.len) { const q = roadAt(r, d); if (q[0] > 34 && q[0] < W - 34 && q[1] > 40 && q[1] < H - 40) break; d += 8; } const p = roadAt(r, d); if (!near(l, p)) l.push(p); return l; }, []);
const glows = new Map();
function glow(col, r = 32) {
  const k = col + r; if (glows.has(k)) return glows.get(k);
  const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, col); gr.addColorStop(0.35, col + '88'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); glows.set(k, c); return c;
}

// one frame of a monster's strip as an icon, kept to its own shape
const mobIcon = m => {
  for (const x of [MOBS[m].split?.[0], MOBS[m].raise]) if (x) img('m_' + x);   // what comes out of it is loaded before the wave starts
  const c = CUT[m]; if (c) { const im = img('m_' + m), [, x, y, cw, ch] = c, a = im ? im.naturalWidth / 4 / im.naturalHeight : 1.6, k = Math.min(50 / (cw * a), 40 / ch); return h('span', { class: 'dg-ic mob', style: { width: cw * a * k + 'px', height: ch * k + 'px', backgroundImage: `url(${asset(`assets/dreadgate/m_${m}.webp`)})`, backgroundSize: `${a * k * 4}px ${k}px`, backgroundPosition: `${-x * a * k}px ${-y * k}px` } }); }
  const im = img('m_' + m), a = im ? im.naturalWidth / 4 / im.naturalHeight : 1, w = Math.min(50, 40 * a); return h('span', { class: 'dg-ic mob', style: { width: w + 'px', height: w / a + 'px', backgroundImage: `url(${asset(`assets/dreadgate/m_${m}.webp`)})` } }); };
// gear is kept on this device: what somebody owns {id: rarity} and what each hero wears {hero: {w, a, c}}
const wornBy = (s, hero) => { const o = {}; for (const k of Object.keys(SLOTS)) { const id = s.worn?.[hero]?.[k]; if (id && s.gear?.[id] && GEAR[id]?.s === k && canWear(id, hero)) o[k] = [id, s.gear[id]]; } return o; };
const gearIcon = id => { const i = GEAR_IDS.indexOf(id); return h('span', { class: 'dg-gear', style: { backgroundImage: `url(${asset('assets/dreadgate/gear.webp')})`, backgroundPosition: `${i % 4 / 3 * 100}% ${(i >> 2) / 4 * 100}%` } }); };
const dayText = d => new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100).toLocaleDateString('en-CA', { weekday: 'long', day: 'numeric', month: 'long' });
const dayBefore = d => { const t = new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100 - 1); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); };
// days in a row up to today, or up to yesterday while today is still to play
const streakOf = (days, day) => { let d = days[day] == null ? dayBefore(day) : day, n = 0; while (days[d] != null) { n++; d = dayBefore(d); } return n; };
const put = (el, ...kids) => el.replaceChildren(...kids.filter(k => k != null && k !== false));   // replaceChildren would print null

const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, mapName = i => MAPS[i].name.replace(/^The /, '');
let sailTo = -1;   // the chapter to open when the next game starts, set by the button at the end of the last one

export function mountDreadgate(el, ctx) {
  // in versus this screen shows one gate, so the player is seat 0 of a game of one; vsMe and all are the real table
  const seat = ctx.seat, vsMe = ctx.vsMe, all = ctx.all || ctx.players, coop = ctx.players.length > 1, solo = all.filter(p => !p.bot).length < 2, save = loadSave();
  const send = i => ctx.input(i);
  const cv = h('canvas', { class: 'dg-cv' }), hold = h('div', { class: 'dg-hold' }), field = h('div', { class: 'dg-field' }, cv, hold);
  const top = h('div', { class: 'dg-top' }), side = h('div', { class: 'dg-side' }), panel = h('div', { class: 'dg-panel' }), over = h('div', { class: 'dg-over' }), note = h('div', { class: 'dg-note' });
  const wrap = h('div', { class: 'dg-wrap' }, top, field, side, panel, note, over);
  if (vsMe != null) wrap.classList.add('versus'); el.append(wrap);
  const g = cv.getContext('2d'), dark = document.createElement('canvas'), dg = dark.getContext('2d');
  let S = 1, DPR = 1, alive = true, raf = 0, cur = null, prev = null, towers = [], base = null, baseKey = '', sel = null, pickK = null, aim = false, rally = 0, at = 0, now = 0, clock = 0, bloom = null, doneSeen = false, lastMap = -1;
  const pace = pacer(15), fx = [], shots = [], nums = [], lights = [];
  let shop = null;   // the open build panel, kept while it is open so a swipe or a hover isn't cut short
  const seen = { panel: '', side: '', top: '', over: '' };
  let shake = 0, flash = 0, pickF = '', music = null, card = '', treeSel = ['war', 0], gearSel = null, gearHero = '', drop = null, later = 0, lay = null, xp = [], spotsAt = '', spotList = [];
  const pings = [], cries = [], plots = map => xp.length ? [...MAPS[map].plots, ...xp] : MAPS[map].plots;
  const daily = h('div', { class: 'dg-daily' }), faces = h('div', { class: 'dg-faces' }), foes = h('div', { class: 'dg-foes' }); field.append(daily, faces, foes);
  let sent = false, look = sailTo, told = false, page = '', trader = false, foe = -1, dirty = false; sailTo = -1;
  const met = save.met ||= {}, kills = save.slain ||= {}, k0 = { ...kills }, mastered = () => Object.keys(kills).filter(k => MOBS[k] && kills[k] >= bookNeed(k));
  save.tree = cleanTree(save.tree); if (treeCost(save.tree) > starsOf(save)) save.tree = cleanTree();
  // zoom: how close, and the map point in the top left corner
  const Z = { k: 1, x: 0, y: 0 }, fitB = h('button', { class: 'dg-b dg-fit', title: 'See the whole map', onclick: () => { Z.k = 1; fitZ(); } }, 'Whole map');
  field.append(fitB);
  const fitZ = () => { Z.k = Math.max(1, Math.min(2.5, Z.k)); if (Z.k < 1.04) Z.k = 1; Z.x = Math.max(0, Math.min(W - W / Z.k, Z.x)); Z.y = Math.max(0, Math.min(H - H / Z.k, Z.y)); fitB.classList.toggle('on', Z.k > 1); };
  const zoomAt = (k, px, py) => { const mx = Z.x + px * W / Z.k, my = Z.y + py * H / Z.k; Z.k = Math.max(1, Math.min(2.5, k)); Z.x = mx - px * W / Z.k; Z.y = my - py * H / Z.k; fitZ(); };

  // the field keeps its 3:4 shape; portrait puts the controls under it, landscape on both sides
  function layout() {
    const r = wrap.getBoundingClientRect(), wide = r.width > r.height * 1.05; wrap.classList.toggle('wide', wide); wrap.classList.toggle('tall', r.height > 780);
    const availW = wide ? r.width - 572 : r.width, availH = wide ? r.height - 50 : r.height - 46 - Math.max(172, Math.min(230, r.height * 0.27));
    const fw = Math.max(200, Math.min(availW, availH * W / H)); field.style.width = fw + 'px'; field.style.height = fw * H / W + 'px'; const room = Math.max(270, Math.min(460, r.width - fw - 300)); wrap.style.setProperty('--pw', room + 'px'); wrap.classList.toggle('snug', wide && (room < 340 || r.height <= 780)); shop = null; seen.panel = '';
    DPR = Math.min(2, devicePixelRatio || 1); const pw = Math.min(1300, Math.round(fw * DPR)); cv.width = pw; cv.height = Math.round(pw * H / W); S = pw / W; dark.width = Math.ceil(W / 5); dark.height = Math.ceil(H / 5); baseKey = '';
  }
  const ro = new ResizeObserver(layout); ro.observe(wrap); layout();

  // ---------- sound: each kind at most every so often, so a busy screen doesn't turn to noise ----------
  const last = {}, GAP = { raven: 420, toll: 700, dig: 300, glass: 1500, soul: 130, thorn: 1200, hook: 160, bolt: 90, fire: 140, zap: 150, ice: 900, plague: 220, die1: 90, die2: 90, die3: 90, gold: 250 }, VOL = { raven: 0.2, toll: 0.3, dig: 0.3, glass: 0.16, hook: 0.32, mortar: 0.4, soul: 0.2, thorn: 0.3, bolt: 0.16, fire: 0.24, zap: 0.24, ice: 0.22, plague: 0.22, siege: 0.4, judge: 0.45, meteor: 0.5, die1: 0.22, die2: 0.22, die3: 0.22, build: 0.55, upgrade: 0.55, sell: 0.4, horn: 0.5, boss: 0.7, leak: 0.6, relic: 0.55, level: 0.45, slam: 0.6, raise: 0.5, win: 0.7, lose: 0.7, gold: 0.3 };
  const FALL = { bolt: 'click', fire: 'pop', zap: 'zap', build: 'place', upgrade: 'good', leak: 'bad', horn: 'alarm', boss: 'boom', slam: 'boom', meteor: 'boom', relic: 'good' };
  const snd = (n, rate) => { const t = performance.now(); if (t - (last[n] || 0) < (GAP[n] || 60)) return; last[n] = t; if (!playSound('dg-' + n, { vol: VOL[n] || 0.4, rate: rate || 0.92 + Math.random() * 0.16 }) && FALL[n] && !['bolt', 'fire'].includes(n)) sfx(FALL[n]); };

  // ---------- the static layer: map and stone plots, drawn once per size ----------
  function drawBase(map) {
    base ||= document.createElement('canvas'); base.width = Z.k > 1.25 ? Math.max(cv.width, Math.min(1600, cv.width * 2)) : cv.width; base.height = Math.round(base.width * H / W); const b = base.getContext('2d'); b.setTransform(base.width / W, 0, 0, base.width / W, 0, 0);
    const im = img('map_' + MAPS[map].id);
    if (im) b.drawImage(im, 0, 0, W, H);
    else {
      b.fillStyle = '#15171c'; b.fillRect(0, 0, W, H);
      for (const [w, c] of [[104, '#0b0c10'], [92, '#2b2a2a'], [70, '#35322f']]) { b.lineWidth = w; b.strokeStyle = c; b.lineJoin = b.lineCap = 'round'; for (const r of ROADS[map]) { b.beginPath(); r.p.forEach((p, i) => i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1])); b.stroke(); } }
    }
    const pl = img('plot');
    for (const [x, y] of plots(map)) {
      if (pl) b.drawImage(pl, x - 50, y - 38, 100, 100 * pl.naturalHeight / pl.naturalWidth);
      else { b.fillStyle = '#0009'; b.beginPath(); b.ellipse(x, y + 4, 44, 32, 0, 0, 7); b.fill(); b.strokeStyle = '#5b5650'; b.lineWidth = 5; b.beginPath(); b.ellipse(x, y, 40, 28, 0, 0, 7); b.stroke(); }
    }
    return !!im && !!pl;
  }

  // ---------- events ----------
  const byId = new Map(), pos = id => { const e = byId.get(id); return e ? [e.x, e.y - (SIZE[MOB_IDS[e.k]] || 60) * 0.35] : null; };
  const tw = id => towers.find(t => t[0] === id), tpos = id => { const t = tw(id); if (!t) return null; const p = plots(cur.map)[t[1]]; return [p[0], p[1] - 70]; };
  const spark = (x, y, n, col, v = 120, life = 0.5, up = 0) => { for (let i = 0; i < n && fx.length < 420; i++) { const a = Math.random() * 6.28, s = v * (0.3 + Math.random()); fx.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - up, t: 0, life: life * (0.6 + Math.random() * 0.8), col, r: 2 + Math.random() * 3 }); } };
  const copied = id => (cur.mi?.find(m => m[0] === id) || []).slice(1);   // what a mirror is copying
  const ring = (x, y, r, col, life = 0.4, w = 5) => fx.push({ k: 'ring', x, y, r, col, t: 0, life, w });
  const text = (x, y, s, col, big) => { if (nums.length < 60) nums.push({ x, y, s, col, big, t: 0 }); };
  function events(list) {
    for (const e of list) {
      const k = e[0];
      if (k === 'bolt') { const a = tpos(e[1]), b = pos(e[2]); if (a && b) shots.push({ k: 'bolt', a, id: e[2], b, t: 0, life: 0.13 }); snd('bolt'); }
      else if (k === 'harr') { const q = cur.H[e[1]], b = pos(e[2]); if (q && b) shots.push({ k: ['', 'orb', 'arrow', 'soul'][q[0]] || 'arrow', a: [q[1], q[2] - 40], id: e[2], b, t: 0, life: 0.15 }); }
      else if (k === 'hook') { if (tw(e[1])) fx.push({ k: 'hook', tw: e[1], id: e[2], b: pos(e[2]) || tpos(e[1]), t: 0, life: 0.62 }); snd('hook'); }
      else if (k === 'maiden') { fx.push({ k: 'maiden', x: e[2], y: e[3], t: 0, life: e[4] / 10 + 0.15 }); shake = Math.max(shake, 3); snd('hook', 0.7); }
      else if (k === 'crushed') { boom(e[1], e[2] - 20, 60, '#ff5a4a'); spark(e[1], e[2] - 30, 22, '#c23a3a', 200, 0.7, 40); snd('slam', 1.2); }
      else if (k === 'shot') { const a = tpos(e[1]); if (a) { shots.push({ k: 'skull', a: [a[0], a[1] - 30], b: [e[2], e[3]], t: 0, life: 0.95, r: e[4], boom: 4, big: e[5] }); spark(a[0], a[1] - 40, 8, '#e8d8b8', 120, 0.4, 40); } snd('mortar', e[5] ? 0.8 : 1); }
      else if (k === 'wisp') { const a = e[1] ? tpos(e[1]) : [e[2], e[3] - 24], b = pos(e[4]); if (a && b) shots.push({ k: 'wisp', a, id: e[4], b, t: 0, life: e[1] ? 0.25 : 0.45, s: Math.random() * 6 }); snd('soul'); }
      else if (k === 'reap') { fx.push({ k: 'reap', x: e[1], y: e[2], t: 0, life: 0.7 }); text(e[1], e[2] - 120, `${e[3]} souls`, '#7fe8d4', 1); snd('soul', 0.6); snd('judge', 0.8); }
      else if (k === 'grow') { spark(e[1], e[2], 6, '#a83a4a', 70, 0.5, 20); snd('thorn'); }
      else if (k === 'briar') { fx.push({ k: 'briar', x: e[1], y: e[2], t: 0, life: e[3] / 10 + 0.3 }); snd('thorn', 0.8); }
      else if (k === 'dug') { const c = [e[1], e[2]]; text(c[0], c[1] - 84, `+${e[3]}`, '#f3d45c', e[4] === seat); spark(c[0], c[1], 7, '#f3c45c', 90, 0.5, 60); if (e[4] === seat) snd('dig'); }
      else if (k === 'raven') { const a = tpos(e[1]), b = pos(e[2]); if (a && b) shots.push({ k: 'raven', a: [a[0], a[1] - 26], id: e[2], b, t: 0, life: e[3] / 100, s: Math.random() * 9 }); snd('raven'); }
      else if (k === 'carry') { fx.push({ k: 'carry', id: e[1], t: 0, life: e[2] / 100 + 0.5 }); snd('raven', 0.6); }
      else if (k === 'toll') { fx.push({ k: 'toll', x: e[1], y: e[2], r: e[3], col: e[4] ? '#b46bff' : '#ffc46a', w: Math.min(2, e[5] / 14), t: 0, life: 1.1 }); snd('toll', e[4] ? 0.72 : 0.94 + e[5] / 200); }
      else if (k === 'bleed') { for (let i = 3; i < e.length; i += 2) fx.push({ k: 'cut', a: [e[1], e[2] - 20], b: [e[i], e[i + 1] - 20], t: 0, life: 0.34, s: i % 4 ? 1 : -1 }); snd('glass'); }
      else if (k === 'bloomed') { text(e[1], e[2] - 110, '+1 gate health', '#ff8a9a', 1); ring(e[1], e[2], 80, '#ff5a6e', 0.7, 6); snd('level', 1.2); }
      else if (k === 'spear') { const a = tpos(e[1]); if (a) { fx.push({ k: 'line', a, b: [e[2], e[3]], t: 0, life: 0.28, col: '#ff5a4a', w: 7 }); shake = Math.max(shake, 2); } snd('siege'); }
      else if (k === 'fire') { const a = tpos(e[1]); if (a) shots.push({ k: 'fire', a, b: [e[2], e[3]], t: 0, life: 0.35, r: e[4], boom: 1 }); snd('fire'); }
      else if (k === 'met') { shots.push({ k: 'met', a: [e[2] + 160, e[3] - 520], b: [e[2], e[3]], t: 0, life: 0.8, r: e[4], boom: 2 }); }
      else if (k === 'vial') { const a = tpos(e[1]); if (a) shots.push({ k: 'vial', a, b: [e[2], e[3]], t: 0, life: 0.5, boom: 3 }); }
      else if (k === 'cone') { const a = tpos(e[1]); if (a) { const an = e[2] / 100; for (let i = 0; i < 5 && fx.length < 420; i++) { const d = an + (Math.random() - 0.5) * 0.7, v = e[3] * (1.6 + Math.random()); fx.push({ k: 'fl', x: a[0], y: a[1] + 26, vx: Math.cos(d) * v, vy: Math.sin(d) * v, t: 0, life: 0.42, r: 14 + Math.random() * 12 }); } } snd('fire'); }
      else if (k === 'zap') { const a = tpos(e[1]), p = e[2]; if (a) { let q = a; for (let i = 0; i < p.length; i += 2) { const n = [p[i], p[i + 1] - 24]; fx.push({ k: 'zap', a: q, b: n, t: 0, life: 0.22, s: Math.random() * 99 }); spark(n[0], n[1], 2, '#c9b6ff', 90, 0.25); q = n; } } snd('zap'); }
      else if (k === 'jdg') { fx.push({ k: 'zap', a: [e[2] + 30, e[3] - 560], b: [e[2], e[3]], t: 0, life: 0.4, s: 7, big: 1 }); ring(e[2], e[3], 70, '#d9c8ff', 0.45, 8); spark(e[2], e[3], 16, '#d9c8ff', 220, 0.5); shake = Math.max(shake, 4); flash = Math.max(flash, 0.18); snd('judge'); }
      else if (k === 'rime') fx.push({ k: 'rime', x: e[1], y: e[2], r: e[3], t: 0, life: 0.7 });
      else if (k === 'ice') { ring(e[1], e[2], e[3], '#c7f1ff', 0.5, 10); spark(e[1], e[2], 18, '#c7f1ff', e[3] * 2, 0.6); snd('ice'); }
      else if (k === 'boom') { boom(e[1], e[2], e[3], '#ff9a4a'); snd('slam'); }
      else if (k === 'hit') spark(e[1], e[2] - 20, 3, '#f1e6d0', 110, 0.22);
      else if (k === 'die') {
        const id = MOB_IDS[e[3]], big = MOBS[id].boss; kills[id] = (kills[id] || 0) + 1; met[id] = 1; dirty = true; if (kills[id] === bookNeed(id)) say(`Monster book: your towers will do ${BOOK_PLUS * 100}% more to ${MOBS[id].name}s from your next game`, 'ok'); spark(e[1], e[2] - 16, big ? 60 : e[4] ? 18 : 7, big ? '#ffb070' : '#8e1f24', big ? 320 : 120, big ? 1.2 : 0.5, 30); fx.push({ k: 'blood', x: e[1], y: e[2], r: (SIZE[id] || 60) * 0.42, t: 0, life: 5, a: Math.random() * 6 });
        if (big) { shake = 14; flash = 0.5; boom(e[1], e[2], 160, '#ffb070'); snd('boss', 0.8); buzz([60, 40, 160]); } else snd('die' + (1 + Math.floor(Math.random() * 3)), MOBS[id].cost > 4 ? 0.7 : MOBS[id].r < 14 ? 1.25 : undefined);
        if (e[5] >= 1 && (MOBS[id].gold >= 10 || e[4])) text(e[1], e[2] - 50, '+' + e[5], '#f3d45c', e[4] || big);
      }
      else if (k === 'crit') text(e[1], e[2] - 60, String(e[3]), '#ff6a5a', 1);
      else if (k === 'brk') { ring(e[1], e[2] - 25, 45, '#9fc2ff', 0.35); spark(e[1], e[2] - 25, 10, '#9fc2ff', 160, 0.4); }
      else if (k === 'bld') { spark(e[1], e[2], 14, '#c8b89a', 130, 0.5); ring(e[1], e[2], 60, '#f3d45c', 0.4); snd('build'); }
      else if (k === 'up') { spark(e[1], e[2] - 40, e[4] ? 34 : 16, e[4] ? '#ffb347' : '#f3d45c', 170, 0.8, 60); ring(e[1], e[2], e[4] ? 100 : 66, '#f3d45c', 0.5); snd('upgrade', e[4] ? 0.85 : 1); }
      else if (k === 'laid') { spark(e[1], e[2], 24, '#c8b89a', 150, 0.6); ring(e[1], e[2], 66, '#8fe08a', 0.5); shake = Math.max(shake, 3); snd('build', 0.8); if (e[3] === seat && lay) setSel({ plot: plots(cur.map).length - 1 }); }
      else if (k === 'link') {
        const id = COMBO_IDS[e[1]], mine = towers.some(t => t[5] === seat && COMBO_IDS[t[15] - 1] === id), first = mine && !save.combos?.includes(id); fx.push({ k: 'line', a: [e[2], e[3]], b: [e[4], e[5]], t: 0, life: 0.6, col: CTINT[id], w: 16 }); for (const [x, y] of [[e[2], e[3]], [e[4], e[5]]]) { ring(x, y, 80, CTINT[id], 0.6, 8); spark(x, y - 20, 14, CTINT[id], 150, 0.7, 40); }
        let all15 = false; if (first) { (save.combos ||= []).push(id); all15 = !save.comboAll && COMBO_IDS.every(x => save.combos.includes(x)); if (all15) save.comboAll = 1; store(save); buzz(40); }
        if (mine) { say(all15 ? `You found every combo: ${COMBO_STARS} stars for the skill tree` : first ? `Combo found: ${COMBOS[id].n}` : COMBOS[id].n, 'ok'); snd(all15 ? 'win' : 'relic'); }
      }
      else if (k === 'sell') { spark(e[1], e[2], 12, '#f3d45c', 120, 0.5); snd('gold'); }
      else if (k === 'wave') { if (clock >= twistSaid) say(e[2] ? cur.ru ? MOBS[RUSH[e[1] - 1]].name : MAPS[cur.map].boss && e[1] === WAVES ? MOBS[MAPS[cur.map].boss].name : 'A boss comes' : `Wave ${e[1]}`, e[2] ? 'boss' : ''); snd(e[2] ? 'boss' : 'horn'); }
      else if (k === 'clear') { if (!cur.ru) say(`Wave ${e[1]} cleared`, 'ok'); if (dirty) { dirty = false; store(save); } }
      else if (k === 'twist') { twistSaid = clock + 2.4; say(TWISTS[e[1]].join(': '), e[1] === 'moon' ? 'boss' : 'fog'); }
      else if (k === 'trader') snd('gold');
      else if (k === 'bought') { snd('relic'); if (e[1] !== seat) say(`${ctx.players[e[1]].name} bought the ${WARES[WARE_IDS[e[2]]][0]}`, 'ok'); }
      else if (k === 'sentyou') { const [m, n] = PACKS[e[2]]; if (cur.vs.v === vsMe) { say(`${all[e[1]].name} sent you ${n} ${MOBS[m].name}s`, 'boss'); buzz(40); } snd('horn', 1.2); }
      else if (k === 'earn') { text(W / 2, 150, `+${e[1]} from what you sent`, '#f3d45c', 1); snd('gold'); }
      else if (k === 'felled') { say(e[1] === vsMe ? 'Your gate has fallen' : `${all[e[1]].name}'s gate has fallen`, 'boss'); snd('boss', 0.8); }
      else if (k === 'split') say(`${MOBS[RUSH[e[1] - 1]].name} is dead: ${mmss(e[2])}`, 'ok');
      else if (k === 'early') { text(W / 2, 120, `Called early: +${e[1]} gold`, '#f3d45c', 1); }
      else if (k === 'leak') { flash = 0.35; shake = Math.max(shake, 6); text(e[2], e[3] - 70, `-${e[1]}`, '#ff5a5a', 1); snd('leak'); buzz(60); }
      else if (k === 'heal') { ring(e[1], e[2], 90, '#7be07b', 0.5, 3); }
      else if (k === 'call' || k === 'dread') { ring(e[1], e[2], e[3] || 120, k === 'call' ? '#9fe08a' : '#b46bff', 0.7, 9); shake = Math.max(shake, 6); snd('boss', 1.1); }
      else if (k === 'rally') { ring(e[1], e[2], e[3], '#ff5a3c', 0.8, 10); ring(e[1], e[2], e[3] * 0.6, '#ff5a3c', 0.6, 6); shake = Math.max(shake, 6); snd('horn', 1.25); }
      else if (k === 'shell') { shots.push({ k: 'met', a: [e[1] + 160, e[2] - 520], b: [e[1], e[2] - 30], t: 0, life: 0.6, r: 55, boom: 2 }); }
      else if (k === 'web') { fx.push({ k: 'line', a: [e[1], e[2] - 60], b: [e[3], e[4] - 40], t: 0, life: 0.6, col: '#e6dcff', w: 6 }); ring(e[3], e[4] - 30, 60, '#e6dcff', 0.6, 5); snd('plague', 1.3); }
      else if (k === 'blink') { for (const [x, y] of [[e[1], e[2]], [e[3], e[4]]]) { ring(x, y, 110, '#ff3b52', 0.7, 9); spark(x, y - 60, 30, '#ff3b52', 200, 0.9, 40); } shake = Math.max(shake, 5); snd('raise', 0.8); }
      else if (k === 'miss') text(e[1], e[2] - 60, 'Miss', '#cfd6e2');
      else if (k === 'drum') { ring(e[1], e[2], 110, '#ffb060', 0.5, 5); ring(e[1], e[2], 70, '#ffb060', 0.35, 3); }
      else if (k === 'bless') { ring(e[1], e[2], 110, '#9fc2ff', 0.6, 5); spark(e[1], e[2] - 40, 8, '#9fc2ff', 110, 0.6, 30); }
      else if (k === 'knell') { fx.push({ k: 'line', a: [e[1], e[2] - 30], b: [e[3], e[4] - 40], t: 0, life: 0.5, col: '#f0d890', w: 7 }); ring(e[3], e[4] - 20, 60, '#f0d890', 0.7, 6); }
      else if (k === 'again') {
        const col = e[4] ? '#ff2a40' : '#8fdcff'; say('She rises again', 'boss'); boom(e[1], e[2], e[3], col); ring(e[1], e[2], e[3] * 1.5, col, 1, 12); spark(e[1], e[2], 60, col, 340, 1.4, 60); shake = 12; flash = 0.3; buzz([40, 40, 120]); snd('boss', 0.8); if (!e[4]) snd('ice', 0.7);
      }
      else if (k === 'leech') { spark(e[1], e[2] - 70, 14, '#7be07b', 90, 0.9, 90); text(e[1] + 50, e[2] - 170, '+' + e[3], '#8fe08a', 1); }
      else if (k === 'lunge') { fx.push({ k: 'line', a: [e[1], e[2] - 70], b: [e[3], e[4] - 70], t: 0, life: 0.45, col: '#c7f1ff', w: 14 }); ring(e[3], e[4], e[5], '#c7f1ff', 0.45, 9); spark(e[3], e[4] - 40, 18, '#c7f1ff', 220, 0.5); shake = Math.max(shake, 5); snd('siege', 0.8); }
      else if (k === 'petals') { for (let j = 0; j < 2; j++) ring(e[3], e[4], e[5] * (1 - j * 0.35), '#ff2a40', 0.6 + j * 0.2, 9); spark(e[3], e[4] - 50, 40, '#ff3b4a', 300, 1.1, 20); shake = Math.max(shake, 5); snd('fire', 0.6); }
      else if (k === 'stomp') { ring(e[1], e[2], 80, '#e8d8b8', 0.35, 6); shake = Math.max(shake, 4); }
      else if (k === 'dust') spark(e[1], e[2] - 10, 8, '#cfc7b2', 80, 0.5);
      else if (k === 'cast') { const q = cur.H[e[1]], id = HERO_IDS[q[0]]; if (id === 'witch') shots.push({ k: 'met', a: [e[2] + 160, e[3] - 520], b: [e[2], e[3]], t: 0, life: 0.8, r: 95, boom: 2 }); else if (id === 'hunter') fx.push({ k: 'rain', x: e[2], y: e[3], r: 105, t: 0, life: 3.3 }); else if (id === 'caller') { ring(e[2], e[3], 70, '#9fe08a', 0.6, 6); spark(e[2], e[3], 24, '#9fe08a', 140, 0.8, 50); snd('raise'); } else snd('raise', 1.3); }
      else if (k === 'cast2') {
        const q = cur.H[e[1]], id = HERO_IDS[q[0]], x = e[2], y = e[3]; if (e[1] === seat) buzz(40);
        if (id === 'warden') { ring(x, y, 220, '#f3d45c', 0.8, 10); ring(x, y, 130, '#f3d45c', 0.6, 6); spark(x, y - 40, 30, '#f3d45c', 260, 0.8, 40); cries.push({ x, y, t: 8 }); snd('horn', 1.3); }
        else if (id === 'witch') { for (let j = 0; j < 22 && fx.length < 420; j++) { const an = j / 22 * 6.283; fx.push({ k: 'fl', x: x + Math.cos(an) * 30, y: y + Math.sin(an) * 22, vx: Math.cos(an) * 330, vy: Math.sin(an) * 250, t: 0, life: 0.6, r: 24 }); } ring(x, y, 125, '#ff7a26', 0.5, 12); shake = Math.max(shake, 6); snd('meteor', 1.15); }
        else if (id === 'hunter') { ring(x, y - 30, 80, '#ff3b52', 0.6, 8); spark(x, y - 40, 16, '#ff3b52', 160, 0.6); snd('judge', 0.8); }
        else { fx.push({ k: 'cage', x, y, r: 128, t: 0, life: 3 }); shake = Math.max(shake, 5); snd('raise', 0.85); }
      }
      else if (k === 'ping') { pings.push({ seat: e[1], x: e[2], y: e[3], t: 0 }); snd('level', 1.6); }
      else if (k === 'lvl') { if (e[1] === seat && cur.H[seat][6] === TWO_AT) say(`New skill: ${HEROES[HERO_IDS[cur.H[seat][0]]].two.name}`, 'ok'); const q = cur.H[e[1]]; ring(q[1], q[2], 60, '#f3d45c', 0.7, 6); spark(q[1], q[2] - 30, 20, '#f3d45c', 120, 0.9, 80); text(q[1], q[2] - 90, 'Level ' + q[6], '#f3d45c', 1); if (e[1] === seat) snd('level'); }
      else if (k === 'fall') { const q = cur.H[e[1]]; spark(q[1], q[2] - 20, 24, '#8e1f24', 160, 0.8); if (e[1] === seat) { say('Your hero has fallen', 'boss'); buzz(120); } }
      else if (k === 'rise') { const q = cur.H[e[1]]; ring(q[1], q[2], 70, '#ffe9a8', 0.7, 6); }
      else if (k === 'loot') { const r = RELICS[RELIC_IDS[e[2]]], q = cur.H[e[1]]; text(q[1], q[2] - 100, r[0], RAR[r[2]], 1); snd('relic'); if (e[1] === seat) say(`${r[0]}: ${r[1]}`, 'r' + r[2]); }
      else if (k === 'give') { if (e[2] === seat) say(`${ctx.players[e[1]].name} gave you 50 gold`, 'ok'); snd('gold'); }
    }
  }
  function boom(x, y, r, col) { ring(x, y, r, col, 0.4, 9); fx.push({ k: 'boom', x, y, r, t: 0, life: 0.45, col }); spark(x, y, Math.min(26, r / 4), col, r * 2.6, 0.55, 30); shake = Math.max(shake, r > 80 ? 5 : 2); }
  let twistSaid = 0, noteT = 0; function say(s, cls = '') { note.className = 'dg-note on ' + cls; note.textContent = s; clearTimeout(noteT); noteT = setTimeout(() => note.classList.remove('on'), cls === 'boss' ? 2600 : 1900); }

  // ---------- drawing ----------
  function sprite(im, frames, f, x, y, hgt, flip, o = {}) {
    const fw = im.naturalWidth / frames, w = hgt * fw / im.naturalHeight;
    g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); if (o.rot) g.rotate(o.rot); if (o.sx) g.scale(o.sx, o.sy);
    if (o.al != null) g.globalAlpha = o.al; g.drawImage(im, f * fw, 0, fw, im.naturalHeight, -w / 2, -hgt, w, hgt);
    if (o.tint) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = o.tintA; g.drawImage(im, f * fw, 0, fw, im.naturalHeight, -w / 2, -hgt, w, hgt); }
    g.restore();
  }
  const blobShape = (x, y, hgt, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y - hgt * 0.4, hgt * 0.24, hgt * 0.4, 0, 0, 7); g.fill(); g.strokeStyle = '#9ab'; g.lineWidth = 2; g.stroke(); };
  const shadow = (x, y, r) => { g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, 7); g.fill(); };
  const bar = (x, y, w, v, col, sh) => { g.fillStyle = '#0a0709'; g.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7); g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, v), 4); if (sh > 0) { g.fillStyle = '#9fc2ff'; g.fillRect(x - w / 2, y - 4, w * sh, 3); } };
  function bolt(a, b, seed, wide) {
    const n = Math.max(3, Math.hypot(b[0] - a[0], b[1] - a[1]) / 26 | 0), nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1; g.beginPath(); g.moveTo(a[0], a[1]);
    for (let i = 1; i < n; i++) { const t = i / n, j = (Math.sin(seed * 13 + i * 7.3 + Math.floor(now * 30)) * 13) * (wide ? 2 : 1); g.lineTo(a[0] + (b[0] - a[0]) * t + nx / l * j, a[1] + (b[1] - a[1]) * t + ny / l * j); }
    g.lineTo(b[0], b[1]); g.stroke();
  }
  function frame() {
    raf = requestAnimationFrame(frame); if (!cur || cur.ph === 'heroes') return;
    const real = performance.now() / 1000, dt = Math.min(0.05, real - at || 0.016); at = real; if (!cur.pa) clock += dt; const t = clock; now = t;   // walking and flickering stand still while paused
    const u = pace.t(), map = cur.map;
    const key = map + ':' + cv.width + ':' + xp.length + (Z.k > 1.25 ? '+' : ''); if (baseKey !== key) { if (drawBase(map)) baseKey = key; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const vs = S * Z.k; g.setTransform(vs, 0, 0, vs, -Z.x * vs, -Z.y * vs); g.drawImage(base, 0, 0, W, H);
    shake = Math.max(0, shake - dt * 22); const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0; g.setTransform(vs, 0, 0, vs, (sx - Z.x) * vs, (sy - Z.y) * vs);
    const gates = gatesOf(map);
    // darkness goes over the ground only, lit by where everything stood a frame ago: monsters always stay easy to see
    drawDark(); lights.length = 0; if (cur.B || bloom) drawHeart(dt, t); for (const q of gates) lights.push([q[0], q[1], 150, 1]);
    // on the ground: blood, clouds, fire, loot
    for (const f of fx) if (f.k === 'blood') { g.globalAlpha = Math.min(0.5, (f.life - f.t) * 0.4); g.fillStyle = '#3a0a0d'; g.beginPath(); g.ellipse(f.x, f.y, f.r, f.r * 0.45, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    for (let i = 0; i < cur.X.length; i += 5) {
      const [x, y, r, fire, left] = cur.X.slice(i, i + 5), a = Math.min(1, left / 6);
      if (fire > 1) { const im = img(fire === 3 ? 'x_rosebed' : 'x_bed'), w = r * 2.3; if (im) { g.globalAlpha = a; g.drawImage(im, x - w / 2, y - w * 0.36, w, w * im.naturalHeight / im.naturalWidth); } g.globalAlpha = 1; continue; }
      if (fire) { lights.push([x, y, r * 1.7, 1]); g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 7; j++) { const an = j * 2.4 + x, rr = r * (0.2 + (j % 4) * 0.21), fl = 0.6 + 0.4 * Math.sin(t * 9 + j * 2); g.globalAlpha = a * 0.5 * fl; const s = 46 * fl + 14; g.drawImage(glow('#ff6a1f'), x + Math.cos(an) * rr - s / 2, y + Math.sin(an) * rr * 0.6 - s * 0.7, s, s * 1.2); } g.globalCompositeOperation = 'source-over'; }
      else { for (let j = 0; j < 8; j++) { const an = j * 0.79 + t * 0.3 + x, rr = r * (0.3 + (j % 3) * 0.24), s = r * (0.9 + 0.2 * Math.sin(t * 2 + j)); g.globalAlpha = a * 0.3; g.drawImage(glow('#7fbf2a'), x + Math.cos(an) * rr - s / 2, y + Math.sin(an) * rr * 0.6 - s / 2, s, s); } lights.push([x, y, r * 1.2, 0.5]); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < cur.L.length; i += 4) {   // a chest stands in a shaft of light in the colour of what is inside
      const [id, x, y, r] = cur.L.slice(i, i + 4), im = img('chest'), sheet = beamOf(r), k = Math.floor(t * 14) % 24, up = 1 - (1 - Math.min(1, (t - (litAt[id] ??= t)) / 0.5)) ** 3; lights.push([x, y, 150, 1], [x, y - 120, 90, 0.8]);
      if (sheet) { g.globalCompositeOperation = 'lighter'; g.drawImage(sheet, k % 8 * 144, (k >> 3) * 576, 144, 576, x - 50, y + 32 - 400 * up, 100, 400 * up); g.globalCompositeOperation = 'source-over'; }
      if (im) g.drawImage(im, x - 26, y - 34 + Math.sin(t * 3) * 3, 52, 52 * im.naturalHeight / im.naturalWidth);
    }
    // between waves, arrows show which roads the next one uses
    if (cur.ph === 'build' && ROADS[map].length > 1 && (cur.en || cur.w < (cur.ru ? RUSH.length : WAVES))) for (const [x, y, dx, dy] of entries(map, cur.w + 1, cur.ru, cur.sd)) for (let j = 0; j < 3; j++) {
      const v = (t * 0.9 + j / 3) % 1, px = x + dx * (v * 70 - 10), py = y + dy * (v * 70 - 10), a = Math.sin(v * Math.PI); g.globalAlpha = a; g.strokeStyle = '#ff6a4a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(px - dx * 13 - dy * 17, py - dy * 13 + dx * 17); g.lineTo(px, py); g.lineTo(px - dx * 13 + dy * 17, py - dy * 13 - dx * 17); g.stroke(); g.globalAlpha = 1;
    }
    // selection: range rings under the units
    const rangeAt = (x, y, r, col = '#f3d45c') => { g.fillStyle = col + '14'; g.strokeStyle = col + 'aa'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, 7); g.fill(); g.stroke(); };
    const T0 = sel?.t ? tw(sel.t) : null;
    if (T0) { const p = plots(map)[T0[1]], kd0 = TOWER_IDS[T0[2]]; if (reaches(kd0)) rangeAt(p[0], p[1], T0[7]);
      for (const id of copied(T0[0])) { const o = tw(id), q = o && plots(map)[o[1]]; if (!q) continue; g.strokeStyle = '#a9d4ff'; g.lineWidth = 5; g.setLineDash([10, 8]); g.lineDashOffset = t * 26; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); g.beginPath(); g.ellipse(q[0], q[1] + 4, 52, 36, 0, 0, 7); g.stroke(); }
      const nx = reaches(kd0) && nextOf(T0); if (nx) { const kd = TOWER_IDS[T0[2]], R = T0[7] / statOf(kd, T0[3], '').range * nx.range; if (Math.abs(R - T0[7]) > 1) { g.setLineDash([14, 10]); g.lineDashOffset = -t * 24; g.strokeStyle = '#8fe08a'; g.lineWidth = 4; g.beginPath(); g.ellipse(p[0], p[1], R, R, 0, 0, 7); g.stroke(); g.setLineDash([]); } }
       if (T0[11]) { g.strokeStyle = '#c9e6b8'; g.lineWidth = 3; g.beginPath(); g.ellipse(T0[11], T0[12], 30, 14, 0, 0, 7); g.stroke(); } }
    else if (sel && sel.plot != null) { const p = plots(map)[sel.plot]; if (pickK && reaches(pickK)) rangeAt(p[0], p[1], TOWERS[pickK].lv[0].range * (1 + (cur.me?.mod.range || 0)), TINT[pickK]); g.strokeStyle = '#f3d45c'; g.lineWidth = 4; g.beginPath(); g.ellipse(p[0], p[1], 48 + Math.sin(t * 5) * 2, 34, 0, 0, 7); g.stroke(); if (pickK) { const im = img(TSPR(pickK, 1)); if (im) sprite(im, 1, 0, p[0], p[1] + 27, TH(im, 1), 0, { al: 0.6 }); } }
    // everything that stands, back to front
    const Q = [];
    for (const a of towers) { const p = plots(map)[a[1]]; Q.push([p[1] + 12, 0, a, p]); }
    byId.clear();
    for (let i = 0; i < cur.E.length; i += 8) {
      const id = cur.E[i], p = prev?.em.get(id), x = p ? p[0] + (cur.E[i + 2] - p[0]) * u : cur.E[i + 2], y = p ? p[1] + (cur.E[i + 3] - p[1]) * u : cur.E[i + 3];
      const e = { id, k: cur.E[i + 1], x, y, hp: cur.E[i + 4], f: cur.E[i + 5], af: cur.E[i + 6], sh: cur.E[i + 7] }; byId.set(id, e); Q.push([y, 1, e]);
    }
    for (let i = 0; i < cur.S.length; i += 7) { const id = cur.S[i], p = prev?.sm.get(id), x = p ? p[0] + (cur.S[i + 2] - p[0]) * u : cur.S[i + 2], y = p ? p[1] + (cur.S[i + 3] - p[1]) * u : cur.S[i + 3]; Q.push([y, 2, { id, k: cur.S[i + 1], x, y, hp: cur.S[i + 4], f: cur.S[i + 5], o: cur.S[i + 6] }]); }
    cur.H.forEach((q, i) => { const p = prev?.H?.[i], far = p && Math.hypot(p[1] - q[1], p[2] - q[2]) > 90, x = p && !far ? p[1] + (q[1] - p[1]) * u : q[1], y = p && !far ? p[2] + (q[2] - p[2]) * u : q[2]; if (!q[5]) Q.push([y, 3, q, x, y, i]); });
    Q.sort((a, b) => a[0] - b[0]);
    for (const q of Q) {
      if (q[1] === 0) drawTower(q[2], q[3], t);
      else if (q[1] === 1) drawMob(q[2], t);
      else if (q[1] === 2) { const s = q[2], im = img(UNIT[s.k]), hgt = USIZE[s.k], cut = CUT[UNIT[s.k].slice(2)], st = Math.floor(t * 8 + s.id) % 4, fr = s.f & 4 && (cut || !(s.f & 2)) ? 2 : s.f & 2 ? cut ? STEP[st] : st : 0; shadow(s.x, s.y, hgt * 0.24); if (im) sprite(im, 4, fr, s.x + (s.f & 4 ? (s.f & 1 ? -6 : 6) : 0), s.y + 4, hgt * (cut?.[0] || 1), s.f & 1); else blobShape(s.x, s.y, hgt, '#8a8d80'); if (s.hp < 100) bar(s.x, s.y - hgt - 2, 30, s.hp / 100, '#7fbf5a'); }
      else drawHero(q[2], q[3], q[4], q[5], t);
    }
    if (MAPS[map].id === 'bloom') petals(t, bloom ? 40 : 14);
    drawLinks(t); if (lay) drawLay(map, t);
    drawFx(dt, t);
    for (let i = pings.length - 1; i >= 0; i--) {   // a friend points at something; off the edge of a zoomed map it waits at the edge
      const p = pings[i]; p.t += dt; if (p.t > 3.2) { pings.splice(i, 1); continue; } const m = 46 / Z.k, x = Math.max(Z.x + m, Math.min(Z.x + W / Z.k - m, p.x)), y = Math.max(Z.y + m * 2, Math.min(Z.y + H / Z.k - m, p.y)), col = COLORS[p.seat % COLORS.length], b = Math.abs(Math.sin(p.t * 5)) * 14;
      g.save(); g.translate(x, y); g.scale(1 / Z.k, 1 / Z.k); g.globalAlpha = Math.min(1, (3.2 - p.t) * 2); g.strokeStyle = col; g.lineWidth = 6; for (const o of [0, 0.5]) { const v = (p.t * 1.1 + o) % 1; g.globalAlpha = (1 - v) * Math.min(1, (3.2 - p.t) * 2); g.beginPath(); g.ellipse(0, 0, 12 + v * 48, (12 + v * 48) * 0.7, 0, 0, 7); g.stroke(); }
      g.globalAlpha = Math.min(1, (3.2 - p.t) * 2); g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -8 - b); g.lineTo(-17, -36 - b); g.lineTo(17, -36 - b); g.closePath(); g.stroke(); g.fill(); g.font = '700 24px Rajdhani, sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; const n = p.seat === seat ? 'You' : ctx.players[p.seat].name; g.strokeText(n, 0, -46 - b); g.fillText(n, 0, -46 - b); g.restore();
    }
    for (let i = cries.length - 1; i >= 0; i--) if (!cur.pa && (cries[i].t -= dt) <= 0) cries.splice(i, 1);
    if (aim) { g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.setLineDash([10, 8]); const p = aimAt || [W / 2, H / 2]; g.beginPath(); g.ellipse(p[0], p[1], 100, 100, 0, 0, 7); g.stroke(); g.setLineDash([]); }
    // a vignette of blood when the gate is hit or nearly lost
    if (flash > 0 || cur.li <= 5) { flash = Math.max(0, flash - dt * 1.2); const a = Math.max(flash, cur.li <= 5 ? 0.18 + 0.08 * Math.sin(t * 4) : 0); g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.32, cv.width / 2, cv.height / 2, cv.height * 0.68); gr.addColorStop(0, 'rgba(140,10,16,0)'); gr.addColorStop(1, `rgba(140,10,16,${a})`); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height); }
  }
  // what a duellist leaves behind when she rises: the great flower, or broken ice. It fades when she is dead
  function drawHeart(dt, t) {
    if (cur.B) bloom = { ...bloom, b: cur.B }; bloom.a = Math.max(0, Math.min(1, (bloom.a || 0) + (cur.B ? dt / 1.4 : -dt / 2))); if (!bloom.a) { bloom = null; return; }
    const [k, x, y, r] = bloom.b, a = bloom.a, grow = 1 - (1 - a) ** 3; lights.push([x, y, r * 2 * a, 1]); g.save();
    if (k) {
      const im = img('bloom'), w = r * 3.45 * grow * (1 + 0.012 * Math.sin(t * 2)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 * a; g.drawImage(glow('#ff2438'), x - r * 2, y - r * 1.55, r * 4, r * 3.1); g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, a * 2);
      if (im) g.drawImage(im, x - w / 2, y - w * 0.28, w, w * im.naturalHeight / im.naturalWidth);
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { const v = (t * 0.25 + i / 18) % 1; g.globalAlpha = (1 - v) * 0.9 * a; g.drawImage(glow('#ffb04a'), x + Math.sin(i * 2.4 + t * 0.4) * (0.2 + v) * r - 8, y - v * r * 1.2, 16, 16); }
    } else {
      let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647; g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; const path = new Path2D();
      for (let i = 0; i < 15; i++) { const an = i / 15 * 6.283 + R() * 0.3; let px = x, py = y; path.moveTo(px, py); for (let j = 0; j < 6; j++) { const d = an + (R() - 0.5) * 1.1; px += Math.cos(d) * r * 0.28 * grow; py += Math.sin(d) * r * 0.19 * grow; path.lineTo(px, py); } }
      for (const [w, c, o] of [[9, '#4f9dff', 0.35], [2.6, '#e8f6ff', 0.95]]) { g.lineWidth = w; g.strokeStyle = c; g.globalAlpha = o * a; g.stroke(path); }
      g.globalAlpha = 0.4 * a; g.drawImage(glow('#7cc8ff'), x - r * 1.9, y - r * 1.3, r * 3.8, r * 2.6);
    }
    g.restore();
  }
  const petal = (x, y, a, s, col) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, s); g.fillStyle = col; g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(9, -2, 0, 11); g.quadraticCurveTo(-8, -1, 0, -9); g.fill(); g.restore(); };
  function petals(t, n) { g.globalAlpha = 0.85; for (let i = 0; i < n; i++) { const v = (t * (0.035 + i % 5 * 0.012) + i * 0.618) % 1; petal(i * 173.3 % 900 + Math.sin(t * 0.6 + i) * 40 + v * 70, v * 1240 - 20, t * (0.5 + i % 3 * 0.3) + i, 0.45 + 0.3 * Math.sin(t * 1.5 + i), i % 3 ? '#c3122a' : '#ff3b4a'); } g.globalAlpha = 1; }
  // two linked towers: a rope of light between their feet
  function drawLinks(t) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const a of towers) {
      if (!a[15] || a[16] < a[0]) continue; const b = tw(a[16]); if (!b) continue; const P = plots(cur.map), p = P[a[1]], q = P[b[1]], col = CTINT[COMBO_IDS[a[15] - 1]]; if (!p || !q) continue;
      const path = new Path2D(); for (let i = 0; i <= 14; i++) { const v = i / 14, x = p[0] + (q[0] - p[0]) * v, y = p[1] + 4 + (q[1] - p[1]) * v + Math.sin(v * 14 - t * 5) * 6 * Math.sin(v * Math.PI); i ? path.lineTo(x, y) : path.moveTo(x, y); }
      g.strokeStyle = col; g.globalAlpha = 0.3; g.lineWidth = 13; g.stroke(path); g.globalAlpha = 0.85; g.lineWidth = 3; g.strokeStyle = '#fff6da'; g.stroke(path);
      g.strokeStyle = col; g.globalAlpha = 0.55; g.lineWidth = 3.5; for (const z of [p, q]) { g.beginPath(); g.ellipse(z[0], z[1] + 8, 47, 32, 0, 0, 7); g.stroke(); }
      const v = t * 0.7 % 1; g.globalAlpha = 0.9; g.drawImage(glow(col), p[0] + (q[0] - p[0]) * v - 18, p[1] + 4 + (q[1] - p[1]) * v - 18, 36, 36);
    }
    g.restore();
  }
  // choosing where a new plot goes: the road is out of bounds, dashed circles are good spots
  function drawLay(map, t) {
    g.save(); g.lineJoin = g.lineCap = 'round'; g.globalAlpha = 0.17; g.strokeStyle = '#ff4a3a'; g.lineWidth = 120; const path = new Path2D(); for (const r of ROADS[map]) r.p.forEach((p, i) => i % 4 ? 0 : i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); g.stroke(path); g.globalAlpha = 1;
    g.strokeStyle = '#8fe08aaa'; g.lineWidth = 3; g.setLineDash([9, 8]); g.lineDashOffset = -t * 14; for (const [x, y] of goodSpots()) { g.beginPath(); g.ellipse(x, y, 40, 28, 0, 0, 7); g.stroke(); } g.setLineDash([]);
    if (lay.x) { const pl = img('plot'); g.globalAlpha = 0.85; if (pl) g.drawImage(pl, lay.x - 50, lay.y - 38, 100, 100 * pl.naturalHeight / pl.naturalWidth); g.globalAlpha = 1; g.strokeStyle = '#8fe08a'; g.lineWidth = 6; g.beginPath(); g.ellipse(lay.x, lay.y, 50 + Math.sin(t * 5) * 2, 36, 0, 0, 7); g.stroke(); }
    g.restore();
  }
  const goodSpots = () => { const k = cur.map + ':' + xp.length; if (k !== spotsAt) { spotsAt = k; spotList = layspots(cur.map, plots(cur.map)); } return spotList; };
  function drawTower(a, p, t) {
    const k = TOWER_IDS[a[2]], im = img(TSPR(k, a[3], a[4])), hgt = im ? TH(im, a[4] ? 0 : a[3]) : 120, off = a[10] > 0;
    if (coop) { g.strokeStyle = COLORS[a[5] % COLORS.length]; g.lineWidth = 4; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(p[0], p[1] + 6, 46, 30, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    if (im) sprite(im, 1, 0, p[0], p[1] + 28, hgt, 0, off ? { al: 0.75 } : {}); else { g.fillStyle = '#23262e'; g.fillRect(p[0] - 24, p[1] - hgt + 30, 48, hgt - 20); g.fillStyle = TINT[k]; g.fillRect(p[0] - 12, p[1] - hgt + 34, 24, 24); }
    if (cries.some(c => Math.hypot(c.x - p[0], c.y - p[1]) < 220)) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 9); g.drawImage(glow('#f3b43c'), p[0] - 62, p[1] - 22, 124, 60); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.strokeStyle = '#f3d45c'; g.lineWidth = 4; g.lineJoin = 'round'; for (let j = 0; j < 2; j++) { const v = (t * 1.6 + j / 2) % 1, y = p[1] - hgt + 22 - v * 22; g.globalAlpha = Math.sin(v * Math.PI); g.beginPath(); g.moveTo(p[0] - 11, y + 8); g.lineTo(p[0], y); g.lineTo(p[0] + 11, y + 8); g.stroke(); } g.globalAlpha = 1; }
    if (a[18] === 1) {   // frozen solid
      const x = p[0], y = p[1] + 4; g.globalAlpha = 0.55; const gr = g.createLinearGradient(0, y - 120, 0, y + 30); gr.addColorStop(0, '#eaf8ff'); gr.addColorStop(1, '#5fb2ee'); g.fillStyle = gr; g.beginPath(); [[-46, 24], [-38, -52], [-14, -112], [6, -124], [32, -74], [46, 20]].forEach(([u, v], i) => i ? g.lineTo(x + u, y + v) : g.moveTo(x + u, y + v)); g.closePath(); g.fill();
      g.globalAlpha = 0.9; g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.moveTo(x - 14, y - 112); g.lineTo(x - 6, y + 26); g.moveTo(x + 32, y - 74); g.lineTo(x - 6, y + 26); g.stroke(); g.globalAlpha = 1; return;
    }
    if (a[18] === 2) {   // withering: petals circle it and everything it does is slow
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; g.drawImage(glow('#ff1f3a'), p[0] - 62, p[1] - 105, 124, 140); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.95;
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283 + t * 0.5; petal(p[0] + Math.cos(an) * 42, p[1] - 20 + Math.sin(an) * 17 - i % 3 * 26, an * 2, 0.9, i % 2 ? '#e01c34' : '#ff5663'); } g.globalAlpha = 1;
    }
    if (off) { g.strokeStyle = '#b46bff'; g.lineWidth = 3; g.globalAlpha = 0.8; bolt([p[0] - 26, p[1] - 40], [p[0] + 26, p[1] - 10], a[0]); bolt([p[0] + 20, p[1] - 70], [p[0] - 20, p[1] - 30], a[0] + 3); g.globalAlpha = 1; return; }
    if (k === 'pyre' || k === 'storm' || k === 'plague' || k === 'eye' || k === 'frost' || k === 'soul') { const fl = 0.8 + 0.2 * Math.sin(t * (k === 'pyre' ? 11 : 3) + a[0]); lights.push([p[0], p[1] - 40, 130 * fl, k === 'pyre' ? 1 : 0.75]); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 * fl; g.drawImage(glow(TINT[k]), p[0] - 55, p[1] - hgt * 0.62 - 28, 110, 110); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    else lights.push([p[0], p[1] - 20, 95, 0.55]);
    if (k === 'mirror') {   // the tower it copies stands in the glass
      const id = copied(a[0])[0], o = id && tw(id), oi = o && img(TSPR(TOWER_IDS[o[2]], o[3], o[4])), gh = hgt * 0.42, gy = p[1] + 28 - hgt * 0.3;
      g.globalCompositeOperation = 'lighter'; if (oi) { const w = Math.min(34, gh * oi.naturalWidth / oi.naturalHeight), hh = w * oi.naturalHeight / oi.naturalWidth; g.globalAlpha = 0.55 + 0.2 * Math.sin(t * 2.2 + a[0]); g.save(); g.translate(p[0], gy); g.scale(-1, 1); g.drawImage(oi, -w / 2, -hh, w, hh); g.restore(); }
      g.globalAlpha = 0.28; g.drawImage(glow(a[4] === 2 ? '#ff2a3a' : '#a9d4ff'), p[0] - 42, p[1] + 28 - hgt * 0.95, 84, hgt * 0.8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    const held = k === 'soul' && cur.so ? cur.so[cur.so.indexOf(a[0]) + 1] : 0, wi = held && img('x_wisp');   // the souls it holds circle the lantern: one for every four
    if (wi) { g.globalCompositeOperation = 'lighter'; for (let i = 0, n = Math.ceil(held / 4); i < n; i++) { const an = i / n * 6.283 + t * 1.3, x = p[0] + Math.cos(an) * 46, y = p[1] - hgt * 0.5 + Math.sin(an) * 17 - i % 2 * 12; g.globalAlpha = 0.6 + 0.35 * Math.sin(an); g.save(); g.translate(x, y); if (Math.sin(an) > 0) g.scale(-1, 1); g.drawImage(wi, -17, -11, 34, 22); g.restore(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  function drawMob(e, t) {
    const id = MOB_IDS[e.k], m = MOBS[id], im = img('m_' + id), el = e.af > 0; let hgt = SIZE[id] * (el ? 1.28 : 1);
    const veil = e.f & 256, frozen = e.f & 24, move = e.f & 2 && !frozen, sp = m.sp / 11; let fr = move ? Math.floor(t * Math.max(4, Math.min(11, sp)) + e.id * 1.7) % 4 : e.f & 4 ? 2 : 0;
    if (lunges(id) && move) fr = e.f & 4 ? 2 : STEP[fr];
    const fly = m.fly ? 34 + Math.sin(t * 5 + e.id) * 5 : m.veil ? 8 + Math.sin(t * 3 + e.id) * 4 : 0, bob = move && !fly ? Math.abs(Math.sin(t * sp * 1.6 + e.id)) * hgt * 0.03 : 0;
    if (!veil) shadow(e.x, e.y, hgt * (fly ? 0.18 : 0.27));
    if (el) { const col = '#f3d45c'; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 + 0.15 * Math.sin(t * 4 + e.id); g.drawImage(glow(col), e.x - hgt * 0.5, e.y - hgt * 0.22, hgt, hgt * 0.44); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; lights.push([e.x, e.y - 20, 80, 0.7]); }
    if (m.boss) lights.push([e.x, e.y - 60, 210, 0.9]);
    const o = { al: veil ? 0.22 : 1 }; if (e.f & 4 && !m.boss) o.rot = 0.12;
    if (e.f & 2048) { const v = 0.5 + 0.5 * Math.sin(t * 6); o.al = 0.55 + 0.35 * v; o.sx = 1.08; o.sy = 0.72 + 0.1 * v; }   // down, and getting up again
    const lx = e.f & 4 ? (e.f & 1 ? -7 : 7) : 0;
    if (im) sprite(im, 4, fr, e.x + lx, e.y + 5 - fly - bob, hgt * tall(id), e.f & 1, o); else { g.globalAlpha = o.al; blobShape(e.x, e.y - fly, hgt, '#4a2a2a'); g.globalAlpha = 1; }
    if (e.f & 16) { g.globalAlpha = m.boss ? 0.14 : 0.5; g.fillStyle = '#bfeeff'; g.beginPath(); g.ellipse(e.x, e.y - hgt * 0.42, hgt * 0.34, hgt * 0.5, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    else if (e.f & 32) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.26; g.drawImage(glow('#6fc8ff'), e.x - hgt * 0.4, e.y - hgt * 0.85, hgt * 0.8, hgt); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    if (e.f & 128) { g.globalAlpha = 0.35; g.drawImage(glow('#8fd22f'), e.x - hgt * 0.36, e.y - hgt * 0.8, hgt * 0.72, hgt * 0.8); g.globalAlpha = 1; }
    if (e.f & 64) { lights.push([e.x, e.y - 25, 85, 0.9]); g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 3; j++) { const s = hgt * (0.3 + 0.1 * Math.sin(t * 13 + j * 2 + e.id)); g.globalAlpha = 0.55; g.drawImage(glow('#ff7a26'), e.x + (j - 1) * hgt * 0.16 - s / 2, e.y - hgt * (0.35 + 0.18 * j) - s / 2, s, s * 1.3); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    if (e.f & 1024) { const y = e.y - hgt * 0.45 - fly, R = Math.max(26, hgt * 0.36); g.strokeStyle = '#ff3b52'; g.lineWidth = 4; for (let j = 0; j < 4; j++) { const an = t * 1.6 + j * 1.571; g.beginPath(); g.arc(e.x, y, R, an, an + 1.05); g.stroke(); g.beginPath(); g.moveTo(e.x + Math.cos(an - 0.26) * R * 0.7, y + Math.sin(an - 0.26) * R * 0.7); g.lineTo(e.x + Math.cos(an - 0.26) * R * 1.25, y + Math.sin(an - 0.26) * R * 1.25); g.stroke(); } }
    if (e.f & 8 && !(e.f & 16)) { g.fillStyle = '#f3e7b0'; for (let j = 0; j < 3; j++) { const an = t * 5 + j * 2.1; g.beginPath(); g.arc(e.x + Math.cos(an) * 16, e.y - hgt - 2 + Math.sin(an) * 5, 3, 0, 7); g.fill(); } }
    if (!m.boss && (e.hp < 100 || el || e.sh > 0) && !veil) bar(e.x, e.y - hgt - fly - 6, el ? 52 : 32, e.hp / 100, el ? '#f0a93a' : '#c23a3a', e.sh / 100);
    if (el && !veil) { g.font = '700 15px Rajdhani, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; const s = AFFIX_IDS.filter((_, i) => e.af >> i & 1).map(a => AFFIX[a][0]).join(' '); g.strokeText(s, e.x, e.y - hgt - fly - 14); g.fillStyle = '#f3d45c'; g.fillText(s, e.x, e.y - hgt - fly - 14); }
  }
  function drawHero(q, x, y, i, t) {
    const id = HERO_IDS[q[0]], im = img('h_' + id), hgt = 92, mine = i === seat, fr = q[4] & 2 ? Math.floor(t * 8) % 4 : q[4] & 12 ? 2 : 0, col = COLORS[i % COLORS.length];
    g.strokeStyle = mine ? '#f3d45c' : col; g.lineWidth = 3.5; g.beginPath(); g.ellipse(x, y, 27, 13, 0, 0, 7); g.stroke(); shadow(x, y, 23); lights.push([x, y - 25, 185, 1]);
    if (im) sprite(im, 4, fr, x + (q[4] & 4 ? (q[4] & 1 ? -7 : 7) : 0), y + 5, hgt, q[4] & 1); else blobShape(x, y, hgt, '#7a5a2a');
    bar(x, y - hgt - 6, 46, q[3] / 100, mine ? '#7fbf5a' : col); if (coop) { g.font = '700 15px Rajdhani, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; const n = mine ? 'You' : ctx.players[i].name; g.strokeText(n, x, y - hgt - 12); g.fillStyle = mine ? '#f3d45c' : '#e6e1d6'; g.fillText(n, x, y - hgt - 12); }
  }
  // darkness over everything, with holes where there is light
  function drawDark() {
    const k = 1 / 5; dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, dark.width, dark.height); const fog = cur.tw === 'fog' && cur.ph === 'wave', moon = cur.tw === 'moon' && cur.ph === 'wave'; dg.fillStyle = fog ? 'rgba(46,54,62,.88)' : 'rgba(5,7,14,.32)'; dg.fillRect(0, 0, dark.width, dark.height);
    if (moon) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#d8584a'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    dg.globalCompositeOperation = 'destination-out'; const w = glow('#ffffff', 48); for (const [x, y, r, a] of fog ? cur.H.filter(q => !q[5]).flatMap(q => [[q[1], q[2], 330, 1], [q[1], q[2], 240, 1]]) : lights) { dg.globalAlpha = a * 0.95; dg.drawImage(w, (x - r) * k, (y - r) * k, r * 2 * k, r * 2 * k); } dg.globalAlpha = 1;
    g.imageSmoothingEnabled = true; g.drawImage(dark, 0, 0, W, H);
    if (fog) for (let i = 0; i < 7; i++) { const x = (i * 211 + now * (14 + i * 3)) % (W + 500) - 250, y = 90 + i * 165; g.globalAlpha = 0.2; g.drawImage(glow('#9fb0bd', 64), x - 260, y - 90, 520, 200); } g.globalAlpha = 1;
  }
  // a bird facing right in four frames of one wingbeat; the second pass lifts black feathers off the dark ground
  function bird(name, x, y, w, left, beat) {
    const im = img(name); if (!im) return; const fw = im.naturalWidth / 4, f = [0, 1, 2, 3][Math.floor(beat) % 4], hh = w * im.naturalHeight / fw; g.save(); g.translate(x, y); if (left) g.scale(-1, 1);
    const al = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * 0.32; g.drawImage(glow('#8fa8d8'), -w * 0.6, -w * 0.5, w * 1.2, w); g.globalCompositeOperation = 'source-over'; g.globalAlpha = al; g.drawImage(im, f * fw, 0, fw, im.naturalHeight, -w / 2, -hh / 2, w, hh);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * 0.3; g.drawImage(im, f * fw, 0, fw, im.naturalHeight, -w / 2, -hh / 2, w, hh); g.restore();
  }
  function drawFx(dt, t) {
    g.globalCompositeOperation = 'lighter';
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t += dt; const e = s.id != null ? pos(s.id) : null; if (e) s.b = e; const v = Math.min(1, s.t / s.life), arc = s.k === 'vial' ? Math.sin(v * Math.PI) * 90 : s.k === 'skull' ? Math.sin(v * Math.PI) * 230 : s.k === 'wisp' ? Math.sin(v * 9 + s.s) * 16 * (1 - v) : s.k === 'fire' ? Math.sin(v * Math.PI) * 34 : 0;
      const x = s.a[0] + (s.b[0] - s.a[0]) * v, y = s.a[1] + (s.b[1] - s.a[1]) * v - arc, an = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      if (s.k === 'bolt' || s.k === 'arrow') { g.strokeStyle = s.k === 'bolt' ? '#e8dcc0' : '#d9f2c2'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x - Math.cos(an) * 24, y - Math.sin(an) * 24); g.lineTo(x, y); g.stroke(); }
      else if (s.k === 'raven') { const lift = Math.sin(v * Math.PI) * -26; g.globalCompositeOperation = 'source-over'; lights.push([x, y - 24, 60, 0.7]); bird('x_raven', x, y - 24 + lift, 88, s.b[0] < s.a[0], t * 13 + s.s); g.globalCompositeOperation = 'lighter'; }
      else if (s.k === 'skull' || s.k === 'wisp') {
        const im = img('x_' + s.k), w = s.k === 'skull' ? s.big ? 92 : 62 : 58, up = s.k === 'skull' ? Math.atan2(s.b[1] - s.a[1] - Math.cos(v * Math.PI) * 230 * Math.PI, s.b[0] - s.a[0]) : an; if (s.k === 'skull') g.globalCompositeOperation = 'source-over';
        if (im) { g.save(); g.translate(x, y); g.rotate(up + (s.k === 'wisp' ? Math.PI : -0.35)); if (s.k === 'wisp' && Math.cos(up) > 0) g.scale(1, -1); g.drawImage(im, -w / 2, -w / 2 * im.naturalHeight / im.naturalWidth, w, w * im.naturalHeight / im.naturalWidth); g.restore(); }
        g.globalCompositeOperation = 'lighter'; lights.push([x, y, 70, 0.9]);
      }
      else { const col = { orb: '#ff8a3d', soul: '#9fe08a', fire: '#ff7a26', met: '#ff6a1f', vial: '#9ad832' }[s.k], r = s.k === 'met' ? 60 : 22; g.drawImage(glow(col), x - r, y - r, r * 2, r * 2); g.drawImage(glow('#fff2c8'), x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8); if (Math.random() < 0.8 && fx.length < 400) fx.push({ k: 'p', x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, t: 0, life: 0.35, col, r: s.k === 'met' ? 7 : 3 }); lights.push([x, y, r * 4, 1]); }
      if (v >= 1) { shots.splice(i, 1); if (s.k === 'raven') { spark(s.b[0], s.b[1] - 18, 5, '#c23a3a', 120, 0.4, 30); fx.push({ k: 'off', x: s.b[0], y: s.b[1] - 24, d: s.b[0] < s.a[0] ? -1 : 1, s: s.s, t: 0, life: 0.6 }); } if (s.boom === 1) { fx.push({ k: 'boom', x: s.b[0], y: s.b[1], r: s.r, t: 0, life: 0.35, col: '#ff7a26' }); spark(s.b[0], s.b[1], 6, '#ffb070', 150, 0.4, 20); } else if (s.boom === 2) { boom(s.b[0], s.b[1], s.r, '#ff7a26'); shake = Math.max(shake, 7); snd('meteor'); } else if (s.boom === 4) { boom(s.b[0], s.b[1], s.r, '#ff8a4a'); spark(s.b[0], s.b[1] - 10, 12, '#e8d8b8', 190, 0.6, 40); shake = Math.max(shake, s.big ? 7 : 3); snd('slam', s.big ? 0.8 : 1.3); } else if (s.boom === 3) { spark(s.b[0], s.b[1], 10, '#a5e04b', 130, 0.45); snd('plague'); } else spark(s.b[0], s.b[1], 2, '#f1e6d0', 80, 0.2); }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt; const v = f.t / f.life; if (v >= 1) { fx.splice(i, 1); continue; }
      if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; f.vx *= 1 - 2 * dt; g.globalAlpha = 1 - v; const r = f.r * 2.4; g.drawImage(glow(f.col, 16), f.x - r, f.y - r, r * 2, r * 2); }
      else if (f.k === 'fl') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 3 * dt; f.vy *= 1 - 3 * dt; const r = f.r * (0.7 + v * 1.6); g.globalAlpha = (1 - v) * 0.75; g.drawImage(glow(v < 0.35 ? '#ffc56a' : '#ff5a1a'), f.x - r, f.y - r, r * 2, r * 2); }
      else if (f.k === 'ring') { g.globalAlpha = 1 - v; g.strokeStyle = f.col; g.lineWidth = f.w * (1 - v) + 1; const r = f.r * (0.35 + 0.65 * Math.sqrt(v)); g.beginPath(); g.ellipse(f.x, f.y, r, r * 0.72, 0, 0, 7); g.stroke(); }
      else if (f.k === 'boom') { const r = f.r * (0.7 + v * 0.7); g.globalAlpha = (1 - v) * 0.9; g.drawImage(glow(f.col), f.x - r, f.y - r, r * 2, r * 2); g.globalAlpha = (1 - v) ** 2; g.drawImage(glow('#fff2c8'), f.x - r * 0.5, f.y - r * 0.5, r, r); }
      else if (f.k === 'off') { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - v; bird('x_raven', f.x + f.d * v * 120, f.y - v * 110, 88, f.d < 0, t * 13 + f.s); g.globalCompositeOperation = 'lighter'; }
      else if (f.k === 'carry') {   // it comes down on the monster, takes it back, and leaves
        const p = pos(f.id) || f.p; if (!p) continue; const back = f.p && Math.abs(p[0] - f.p[0]) > 0.4 ? p[0] < f.p[0] : f.back; f.back = back; f.p = p; const out = Math.max(0, f.t - f.life + 0.5) / 0.5, down = Math.max(0, 1 - f.t / 0.22);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - out; lights.push([p[0], p[1] - 60, 170, 0.8]); bird('x_great', p[0], p[1] - 88 - down * 90 - out * 130, 200, back, t * 8); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
      }
      else if (f.k === 'toll') {   // sound you can see: soft bands of light rolling out, with dust thrown up at the front
        for (let j = 0; j < 3; j++) {
          const q = v * 1.25 - j * 0.15; if (q <= 0 || q >= 1) continue; const r = f.r * (1 - (1 - q) ** 2), w = 46 - j * 9, gr = g.createRadialGradient(f.x, f.y, Math.max(0, r - w), f.x, f.y, r + 5);
          gr.addColorStop(0, f.col + '00'); gr.addColorStop(0.75, f.col + '66'); gr.addColorStop(0.93, '#fff2d0aa'); gr.addColorStop(1, f.col + '00'); g.globalAlpha = Math.min(1, (1 - q) * 0.75 * f.w); g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, r + 5, 0, 7); g.fill();
          if (!j && fx.length < 380) for (let n = 0; n < 2; n++) { const an = Math.random() * 6.283; fx.push({ k: 'p', x: f.x + Math.cos(an) * r, y: f.y + Math.sin(an) * r, vx: Math.cos(an) * 60, vy: Math.sin(an) * 40 - 30, t: 0, life: 0.45, col: f.col, r: 2 + Math.random() * 2 }); }
        }
        g.globalAlpha = Math.max(0, 1 - v * 3) * 0.8; g.drawImage(glow(f.col), f.x - 80, f.y - 130, 160, 160); lights.push([f.x, f.y - 30, f.r * 1.1, 0.8 * (1 - v)]);
      }
      else if (f.k === 'cut') { const [ax, ay] = f.a, [bx, by] = f.b, n = Math.hypot(bx - ax, by - ay) || 1, mx = (ax + bx) / 2 - (by - ay) / n * 22 * f.s, my = (ay + by) / 2 + (bx - ax) / n * 22 * f.s, w = 7 * (1 - v); g.globalAlpha = 1 - v; g.fillStyle = '#ff2a3a'; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx, my, bx, by); g.quadraticCurveTo(mx + (by - ay) / n * w * f.s, my - (bx - ax) / n * w * f.s, ax, ay); g.fill(); g.drawImage(glow('#ff2a3a'), bx - 22, by - 22, 44, 44); }
      else if (f.k === 'hook') {   // the chain runs out, bites, and comes back with whatever it caught
        const a = tpos(f.tw), b = pos(f.id) || f.b; if (!a) continue; f.b = b; const reach = Math.min(1, f.t / 0.18), x = a[0] + (b[0] - a[0]) * reach, y = a[1] - 40 + (b[1] + 18 - a[1]) * reach, an = Math.atan2(y - a[1] + 40, x - a[0]), im = img('x_hook'), n = Math.hypot(x - a[0], y - a[1] + 40);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, (f.life - f.t) * 8);
        if (im) { g.save(); g.translate(x, y); g.rotate(an - Math.PI / 2); for (let d = 44; d < n; d += 17) g.drawImage(im, 0, 46, im.naturalWidth, 62, -11, -d, 22, 18);   // the painted links, laid end to end
          g.drawImage(im, -11, -34, 22, 22 * im.naturalHeight / im.naturalWidth); g.restore(); } g.globalCompositeOperation = 'lighter';
      }
      else if (f.k === 'maiden') { const im = img('x_maiden'), up = Math.min(1, f.t * 5), out = Math.min(1, (f.life - f.t) * 6), w = 66; if (im) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = out; const hh = w * im.naturalHeight / im.naturalWidth, j = v > 0.8 ? (Math.random() - 0.5) * 6 : 0; g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, f.x - w / 2 + j, f.y + 12 - hh * up, w, hh * up); g.globalCompositeOperation = 'lighter'; } }
      else if (f.k === 'briar') { const im = img('x_wall'), up = Math.min(1, f.t * 6) * Math.min(1, (f.life - f.t) * 5), w = 124; if (im) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const hh = w * im.naturalHeight / im.naturalWidth * up; g.drawImage(im, f.x - w / 2, f.y + 24 - hh, w, hh); g.globalCompositeOperation = 'lighter'; } }
      else if (f.k === 'reap') { const im = img('x_scythe'), w = 190; if (im) { g.save(); g.translate(f.x + 30, f.y - 20); g.rotate(-1.5 + 2.6 * Math.min(1, v * 1.9) ** 3); g.globalAlpha = v < 0.55 ? 1 : (1 - v) / 0.45; g.drawImage(im, -w * 0.75, -w * 0.95, w, w * im.naturalHeight / im.naturalWidth); g.globalAlpha *= 0.8; g.drawImage(im, -w * 0.75, -w * 0.95, w, w * im.naturalHeight / im.naturalWidth); g.restore(); } }
      else if (f.k === 'rime') { g.globalAlpha = (1 - v) * 0.35; g.strokeStyle = '#8fdcff'; g.lineWidth = 6; const r = f.r * (0.4 + 0.6 * v); g.beginPath(); g.ellipse(f.x, f.y, r, r, 0, 0, 7); g.stroke(); g.globalAlpha = (1 - v) * 0.16; g.drawImage(glow('#8fdcff'), f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
      else if (f.k === 'zap') { g.globalAlpha = 1 - v; g.strokeStyle = '#8d6bff'; g.lineWidth = f.big ? 16 : 7; bolt(f.a, f.b, f.s, f.big); g.strokeStyle = '#f2ecff'; g.lineWidth = f.big ? 5 : 2.4; bolt(f.a, f.b, f.s, f.big); }
      else if (f.k === 'line') { g.globalAlpha = 1 - v; g.strokeStyle = f.col; g.lineWidth = f.w * (1 - v) + 1; g.beginPath(); g.moveTo(f.a[0], f.a[1]); g.lineTo(f.b[0], f.b[1]); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      else if (f.k === 'cage') { g.globalCompositeOperation = 'source-over'; const up = Math.min(1, f.t * 6) * Math.min(1, (f.life - f.t) * 3); for (let j = 0; j < 20; j++) { const an = j / 20 * 6.283, x = f.x + Math.cos(an) * f.r, y = f.y + Math.sin(an) * f.r * 0.72, hh = (44 + (j * 37 % 5) * 7) * up, lean = Math.cos(an) * -13 * up; g.fillStyle = '#1a1710'; g.beginPath(); g.moveTo(x - 9, y + 2); g.lineTo(x + lean, y - hh - 3); g.lineTo(x + 9, y + 2); g.fill(); g.fillStyle = j % 2 ? '#cfc6a8' : '#e2dabd'; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + lean, y - hh); g.lineTo(x + 5, y); g.fill(); } g.globalCompositeOperation = 'lighter'; }
      else if (f.k === 'rain') { g.globalAlpha = Math.min(1, (f.life - f.t) * 3) * 0.9; g.strokeStyle = '#d9f2c2'; g.lineWidth = 2.5; for (let j = 0; j < 14; j++) { const an = (j * 2.4 + Math.floor(t * 12 + j) * 1.7), rr = f.r * ((j * 0.37 + Math.floor(t * 12 + j) * 0.61) % 1), z = (t * 12 + j) % 1, x = f.x + Math.cos(an) * rr, y = f.y + Math.sin(an) * rr * 0.8 - (1 - z) * 160; g.beginPath(); g.moveTo(x + 6, y - 34); g.lineTo(x, y); g.stroke(); } }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.textAlign = 'center';
    for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.t += dt; if (n.t > 1.1) { nums.splice(i, 1); continue; } g.globalAlpha = Math.min(1, (1.1 - n.t) * 2.5); g.font = `700 ${n.big ? 27 : 19}px Rajdhani, sans-serif`; g.lineWidth = 5; g.strokeStyle = '#000c'; const y = n.y - n.t * 42; g.strokeText(n.s, n.x, y); g.fillStyle = n.col; g.fillText(n.s, n.x, y); }
    g.globalAlpha = 1;
    // the boss's name and health across the top, always in the same place
    g.save(); g.setTransform(S, 0, 0, S, 0, 0);
    for (const e of byId.values()) if (MOBS[MOB_IDS[e.k]].boss) { if (cur.day) g.translate(0, 60); if (cur.ru) g.translate(0, -18); if (cur.vs) g.translate(0, 74); g.fillStyle = '#0009'; g.fillRect(150, 26, 600, 44); g.fillStyle = '#3a0a0d'; g.fillRect(160, 52, 580, 11); g.fillStyle = '#c23a3a'; g.fillRect(160, 52, 5.8 * e.hp, 11); g.font = '700 22px Rajdhani, sans-serif'; g.fillStyle = '#f0e2c4'; g.fillText(MOBS[MOB_IDS[e.k]].name, W / 2, 46); break; }
    g.restore();
  }

  // what the selected tower would become: the next level, or the final form being looked at
  const nextOf = t => { if (!t || t[5] !== seat || t[4]) return null; const T = TOWERS[TOWER_IDS[t[2]]]; return t[3] < 3 ? T.lv[t[3]] : pickF ? T[pickF] : null; };

  // ---------- controls ----------
  let aimAt = null;
  const rel = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const toMap = e => { const [x, y] = rel(e); return [Z.x + x * W / Z.k, Z.y + y * H / Z.k]; };
  const setSel = s => { sel = s; lay = null; pickK = null; pickF = ''; rally = 0; seen.panel = ''; drawPanel(); lift(); };
  // where the panel lies over the foot of the map, the map moves up until the chosen plot shows
  function lift() {
    const at = sel && cur?.E && !wrap.classList.contains('wide') ? plots(cur.map)[sel.plot ?? tw(sel.t)?.[1]] : null;
    const foot = at ? field.offsetTop + (at[1] + 34 - Z.y) * Z.k / H * field.clientHeight : 0; field.style.translate = at && foot > panel.offsetTop ? `0 ${Math.round(panel.offsetTop - foot)}px` : '';
  }
  const lifted = new ResizeObserver(lift); lifted.observe(panel);
  const live = () => cur && cur.ph !== 'over' && cur.ph !== 'heroes';
  const nearChest = (x, y) => { for (let i = 0; i < cur.L.length; i += 4) if (Math.hypot(cur.L[i + 1] - x, cur.L[i + 2] - 16 - y) < 40) return [cur.L[i + 1], cur.L[i + 2]]; };
  function tapAt(x, y) {
    if (!live()) return;
    if (aim) { send({ cast: 1, x: Math.round(x), y: Math.round(y) }); aim = false; seen.side = ''; drawSide(); return; }
    const chest = lay ? null : nearChest(x, y);   // a tap on a chest always means: go and get it
    if (chest && !rally) { if (cur.H[seat][5]) say('Your hero has to get up first'); else { send({ move: 1, x: chest[0], y: chest[1] }); ring(...chest, 40, '#f3d45c', 0.5, 4); } return; }
    if (rally) { send({ rally, x: Math.round(x), y: Math.round(y) }); rally = 0; seen.panel = ''; drawPanel(); return; }
    if (lay) {
      const s = goodSpots().find(q => Math.hypot(q[0] - x, q[1] - y) < 45) || [Math.round(x), Math.round(y)];
      if (canLay(cur.map, plots(cur.map), s[0], s[1])) { lay = { x: s[0], y: s[1] }; seen.panel = ''; drawPanel(); } else say('No room there: too close to the road or to another plot'); return;
    }
    let best = -1, bd = 1e9; plots(cur.map).forEach((p, i) => { const t = towers.some(a => a[1] === i), d = Math.hypot(p[0] - x, (p[1] - (t ? 26 : 0) - y) * (t ? 0.8 : 1)); if (d < bd) { bd = d; best = i; } });
    if (bd < 56) { const a = towers.find(q => q[1] === best); setSel(a ? { t: a[0] } : sel?.plot === best ? null : { plot: best }); return; }
    if (sel) { setSel(null); return; }
    send({ move: 1, x: Math.round(x), y: Math.round(y) }); ring(x, y, 26, '#f3d45c', 0.35, 3);
  }
  const ping = (x, y) => { if (coop && live()) { send({ ping: 1, x: Math.round(x), y: Math.round(y) }); buzz(30); } };
  // one finger taps, or drags the map when zoomed in; two fingers zoom; holding still points something out to the team
  const pts = new Map(); let gest = null, holdT = 0;
  const endHold = () => { clearTimeout(holdT); holdT = 0; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // or the same tap also presses what the panel puts under the finger
  cv.addEventListener('pointerdown', e => {
    if (!live()) return; e.preventDefault(); if (e.button === 2) { ping(...toMap(e)); return; } if (e.button) return;
    try { cv.setPointerCapture(e.pointerId); } catch { } pts.set(e.pointerId, [e.clientX, e.clientY]); endHold();
    if (pts.size === 1) { gest = { x: e.clientX, y: e.clientY, k: 'tap' }; if (aim) aimAt = toMap(e); else if (coop && !rally) { const at = toMap(e); holdT = setTimeout(() => { if (gest?.k === 'tap') { gest.k = 'held'; ping(...at); } }, 450); } }
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; gest = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: Z.k, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
  });
  cv.addEventListener('pointermove', e => {
    if (aim) aimAt = toMap(e); const q = pts.get(e.pointerId); if (!q || !gest) return; const r = cv.getBoundingClientRect(), dx = e.clientX - q[0], dy = e.clientY - q[1];
    if (gest.k === 'pinch') {
      q[0] = e.clientX; q[1] = e.clientY; if (pts.size !== 2) return; const [a, b] = [...pts.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      Z.x -= (m[0] - gest.m[0]) / r.width * W / Z.k; Z.y -= (m[1] - gest.m[1]) / r.height * H / Z.k; gest.m = m;
      zoomAt(gest.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / gest.d, (m[0] - r.left) / r.width, (m[1] - r.top) / r.height); return;
    }
    if (gest.k === 'tap' && Math.hypot(e.clientX - gest.x, e.clientY - gest.y) > 9) { gest.k = aim ? 'aim' : 'pan'; endHold(); }
    if (gest.k === 'pan') { Z.x -= dx / r.width * W / Z.k; Z.y -= dy / r.height * H / Z.k; fitZ(); }
    q[0] = e.clientX; q[1] = e.clientY;
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; endHold(); const k = gest?.k;
    if (e.type === 'pointerup' && (k === 'tap' || k === 'aim')) tapAt(...toMap(e));
    else if (e.type === 'pointerup' && k === 'pan' && Z.k === 1) tapAt(...toMap(e));   // nothing to drag when the whole map shows: a sloppy tap is still a tap
    if (!pts.size) gest = null; else if (k !== 'pinch') gest = { k: 'done' };
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (!live()) return; e.preventDefault(); zoomAt(Z.k * Math.exp(-e.deltaY * 0.0016), ...rel(e)); }, { passive: false });
  const useSkill = () => { if (cur?.pa) { say('Resume first'); return; } if (!cur?.me || cur.me.sk > 0 || cur.H[seat][5]) return; aim = !aim; aimAt = null; seen.side = ''; drawSide(); };
  const useTwo = () => { if (cur?.pa) { say('Resume first'); return; } const q = cur?.H?.[seat]; if (!cur?.me || !q || q[5]) return; const T = HEROES[HERO_IDS[q[0]]].two; if (q[6] < TWO_AT) { say(`${T.name}: ${T.info}. Unlocks when your hero reaches level ${TWO_AT}`); return; } if (cur.me.s2 > 0) return; send({ two: 1 }); };
  const buildIt = k => { if (sel?.plot == null) return; send({ build: sel.plot, k }); const p = sel.plot; setTimeout(() => { if (sel?.plot === p) { const a = towers.find(q => q[1] === p); if (a) setSel({ t: a[0] }); } }, 260); };
  const kd = e => {
    if (e.target.matches?.('input,textarea') || !cur || e.defaultPrevented || document.querySelector('.modal-bg')) return; const c = e.code;
    if (over.classList.contains('on') && !cur.me?.of) { if (c === 'Escape') { if (card && card !== 'drop') showCard(''); else if (trader) { trader = false; drawOver(); } } return; }   // a page is open over the map
    if (c === 'Space' || c === 'KeyQ') { useSkill(); e.preventDefault(); } else if (c === 'KeyE') useTwo(); else if (c === 'Escape') { aim = false; seen.side = ''; setSel(null); drawSide(); } else if (c === 'KeyN') send({ next: 1 }); else if (c === 'KeyP') pause(!cur.pa);
    else if (/^Digit[0-9]$|^Minus$|^Equal$/.test(c)) { const n = c === 'Minus' ? 10 : c === 'Equal' ? 11 : (+c[5] + 9) % 10; if (cur.me?.of && cur.ph === 'build') { if (n < 3) send({ pick: n }); } else if (sel?.plot != null && TOWER_IDS[n]) buildIt(TOWER_IDS[n]); }
    else if (c === 'KeyU' && sel?.t) send({ up: sel.t, form: 'a' });
  };
  window.addEventListener('keydown', kd);

  // ---------- panels ----------
  const icon = (n, cls = '') => h('span', { class: 'dg-ic ' + cls, style: { backgroundImage: `url(${asset(`assets/dreadgate/${n}.webp`)})` } });
  const num = v => v >= 10000 ? (v / 1000).toFixed(v >= 1e5 ? 0 : 1) + 'k' : String(v);
  const pause = on => { if (cur?.ph === 'wave' || cur?.ph === 'build') send({ pause: on ? 1 : 0 }); };
  function drawPause() {
    const c = cur, k = c.ph === 'over' ? 0 : c.pa; if (k === seen.pause) return; seen.pause = k; wrap.classList.toggle('paused', !!k);
    if (k) put(hold, h('b', null, 'Paused'), h('span', null, solo ? 'You can still build and upgrade' : k - 1 === (vsMe ?? seat) ? 'You paused it. Everyone can still build' : `${all[k - 1].name} paused it. You can still build`), h('div', { class: 'dg-row' }, h('button', { class: 'dg-b' + (save.music === false ? '' : ' on'), 'aria-pressed': String(save.music !== false), onclick: () => { save.music = save.music === false; store(save); seen.pause = -1; drawPause(); tune(); } }, save.music === false ? 'Music off' : 'Music on'), h('button', { class: 'dg-b go', onclick: () => pause(false) }, 'Resume')));
  }
  // the music sits well under the fighting, drops while paused, and follows the game's mute button
  function tune() {
    const want = save.music !== false && live() && !document.hidden && !isMuted();
    if (want && !music) { music = loopSound('dg-music'); music?.set(0, 1); }
    if (!want && music) { music.stop(); music = null; }
    music?.set(cur.pa ? 0.07 : cur.ph === 'wave' ? 0.2 : 0.15, 1);
  }
  const tuner = setInterval(() => { tune(); if (solo && live() && !cur.pa && document.querySelector('.modal-bg')) pause(true); }, 700);   // help or a question over the game pauses it
  // on your own, leaving the game (a call, another app, a locked phone) pauses it
  const away = () => { if (document.hidden && solo && cur && !cur.pa) pause(true); };
  document.addEventListener('visibilitychange', away);
  function drawTop() {
    const c = cur, k = [c.li, c.me?.g, c.w, c.ph, c.pt, c.sp, c.cl, c.pa, c.me?.of ? 1 : 0, c.sc, c.clk, c.vs ? JSON.stringify(c.vs) : ''].join(); if (k === seen.top) return; seen.top = k;
    if (c.day) { const D = dailyOf(c.day); daily.className = 'dg-daily on'; put(daily, h('b', null, 'Daily run'), h('span', null, [...D.rules.map(x => RULES[x][0]), `No ${TOWERS[D.ban].name}`].join(', ')), h('em', null, c.sc.toLocaleString('en-CA'))); }
    if (c.ru) drawFaces(c); if (c.vs) drawFoes(c); const wait = c.me?.of || c.H.some((q, i) => q[8] && !ctx.players[i].bot);
    put(top, h('span', { class: 'dg-st life' + (c.li <= 5 ? ' low' : ''), title: 'Gate health' }, icon('i_gate'), h('b', null, String(c.li))), h('span', { class: 'dg-st gold', title: 'Your gold' }, icon('i_gold'), h('b', null, String(c.me?.g ?? 0))),
      h('span', { class: 'dg-st wave' }, c.ru ? 'Boss ' : h('span', null, 'Wave '), h('b', null, c.en ? String(c.w) : `${c.w}/${c.ru ? RUSH.length : WAVES}`)),
      h('button', { class: 'dg-b sm pz' + (c.pa ? ' on' : ''), title: c.pa ? 'Resume (P)' : 'Pause (P)', 'aria-label': c.pa ? 'Resume' : 'Pause', onclick: () => pause(!c.pa) }, h('i', { class: c.pa ? 'play' : 'bars' })),
      h('button', { class: 'dg-b sm', title: 'Game speed', onclick: () => send({ speed: c.sp % 3 + 1 }) }, `${c.sp}×`),
      h('button', { class: 'dg-b go', disabled: !c.cl || wait || c.pa ? '' : null, title: 'Send the next wave now (N)', onclick: () => send({ next: 1 }) }, c.vs?.voted ? 'Ready' : c.w === 0 ? solo || c.vs ? 'Start' : `Start ${c.pt}s` : wait ? 'Relics' : c.ph === 'build' && !(solo && c.tr) ? `Next ${c.pt}s` : ['Next', h('span', null, ' wave')]));
  }
  // versus: everyone else's gate, and who the next pack goes to
  const rivals = c => c.vs.F.map((f, i) => i).filter(i => i !== vsMe), canHit = (c, i) => i >= 0 && !c.vs.F[i][3] && c.vs.F[i][5] !== c.vs.F[vsMe][5];
  function drawFoes(c) {
    const out = c.vs.F[vsMe][3], F = c.vs.F; wrap.classList.toggle('watch', !!out); if (!canHit(c, foe)) foe = rivals(c).filter(i => canHit(c, i))[0] ?? -1;
    foes.className = 'dg-foes on'; put(foes, ...rivals(c).map(i => h('button', { class: (out ? c.vs.v === i : foe === i) ? 'aim' : '', disabled: F[i][3] || !out && !canHit(c, i) ? '' : null, onclick: () => { if (out) send({ watch: i }); else { foe = i; seen.top = seen.side = seen.panel = ''; drawTop(); drawSide(); drawPanel(); } } }, h('b', { style: { color: COLORS[i % COLORS.length] } }, all[i].name), h('small', null, F[i][3] ? 'Fell' : String(F[i][1])), h('i', null, h('u', { style: { width: Math.min(100, F[i][1] / F[i][2] * 100) + '%' } })))), out && !c.done ? h('span', null, `Your gate fell on wave ${out}. You are watching ${all[c.vs.v].name}.`) : null);
  }
  const vsKey = c => c.vs ? [foe, c.vs.earn, c.vs.w, packsAt(c.vs.w).map(i => +(c.me.g >= packCost(i, Math.max(1, c.vs.w))))].join() : '';
  function sendBox(c) {
    if (!c.vs || c.vs.F[vsMe][3] || foe < 0) return []; const w = Math.max(1, c.vs.w);
    return [h('div', { class: 'dg-ph at' }, h('b', null, `Send at ${all[foe].name}`), h('small', null, c.vs.earn ? `You earn ${c.vs.earn} a wave from these` : 'Each pack pays you back a little every wave')),
      h('div', { class: 'dg-send' }, packsAt(c.vs.w).map(i => { const [m, n] = PACKS[i], cost = packCost(i, w); return h('button', { disabled: c.me.g < cost || c.pa ? '' : null, onclick: () => { send({ pack: i, to: foe }); buzz(20); snd('horn', 1.4); } }, mobIcon(m), h('small', null, `${n} ${MOBS[m].name}s`), h('b', null, String(cost))); }))];
  }
  let facesAt = '';
  function drawFaces(c) {
    const n = c.spl.length, k = c.w + c.ph + n; if (k !== facesAt) { facesAt = k; faces.className = 'dg-faces on'; put(faces, ...RUSH.map((m, i) => h('span', { class: 'f ' + (i < n ? 'done' : c.ph === 'wave' && i === c.w - 1 ? 'now' : 'nxt') }, mobIcon(m))), h('b', null, '')); }
    faces.lastChild.textContent = mmss(c.clk);
  }
  function drawSide() {
    const c = cur, me = c.me; if (!me) return; const q = c.H[seat], id = HERO_IDS[q[0]], d = HEROES[id];
    const k = [q[0], q[3], q[5], q[6], me.xp, Math.ceil(me.sk), Math.ceil(me.s2), aim, me.rl.length, c.H.map(o => [o[0], o[5] > 0, o[6], coop ? o[7] >> 3 : 0]).join(), c.w, xp.length, me.g >= price(layCost(xp.length)), wrap.classList.contains('wide'), c.tw, c.ph, c.tr?.[1].join(''), vsKey(c)].join(); if (k === seen.side) return; seen.side = k;
    const ready = me.sk <= 0 && !q[5];
    const pct = 100 - me.sk / me.scd * 100, own2 = q[6] >= TWO_AT, ready2 = own2 && me.s2 <= 0 && !q[5], pct2 = own2 ? 100 - me.s2 / me.s2d * 100 : 0;
    put(side,
      h('div', { class: 'dg-hero' }, icon('p_' + id, 'pt'), h('div', { class: 'dg-hi' }, h('b', null, d.name, h('small', null, ` Lv ${q[6]}`)), h('i', { class: 'hp' }, h('u', { style: { width: q[3] + '%' } })), h('i', { class: 'xp' }, h('u', { style: { width: me.xp + '%' } })), h('span', null, q[5] ? `Back in ${q[5]}s` : aim ? 'Tap the map to use it' : 'Tap the ground to move')),
        h('button', { class: 'dg-skill' + (ready ? ' ready' : '') + (aim ? ' on' : ''), title: `${d.skill}: ${d.sinfo} (Space)`, 'aria-label': d.skill, onclick: useSkill, style: `--ix:${q[0] / 3 * 100}%;--p:${pct}%` }, ready || q[5] ? null : h('b', null, Math.ceil(me.sk) + 's')),
        h('button', { class: 'dg-skill two' + (ready2 ? ' ready' : '') + (own2 ? '' : ' no'), title: `${d.two.name}: ${d.two.info} (E)`, 'aria-label': d.two.name, onclick: useTwo, style: `--ix:${q[0] / 3 * 100}%;--p:${pct2}%` }, !own2 ? h('small', null, `Level ${TWO_AT}`) : ready2 || q[5] ? null : h('b', null, Math.ceil(me.s2) + 's'))),
      me.rl.length ? h('div', { class: 'dg-rel' }, me.rl.map(r => h('button', { style: { color: RAR[RELICS[r][2]] }, onclick: () => say(`${RELICS[r][0]}: ${RELICS[r][1]}`, 'r' + RELICS[r][2]) }, RELICS[r][0]))) : null,
      coop ? h('div', { class: 'dg-team' }, c.H.map((o, i) => i === seat ? null : h('button', { title: 'Give 50 gold', disabled: me.g < 50 ? '' : null, onclick: () => send({ give: i }) }, icon('p_' + HERO_IDS[o[0]], 'xs'), h('span', null, h('b', { style: { color: COLORS[i % COLORS.length] } }, ctx.players[i].name), h('small', null, o[5] ? 'fallen' : `Lv ${o[6]} · ${o[7]} gold`)), h('em', null, '+50')))) : null,
      ...(wrap.classList.contains('wide') ? [] : nextWave(true)));
  }
  const line = (a, b) => h('span', null, a + ' ', h('b', null, b));
  const facts = (k, s, buff) => factList(k, s, buff).map(([a, b]) => line(a, b));
  // only what the upgrade changes, old and new
  const gains = (k, s, n, buff) => { const was = Object.fromEntries(factList(k, s, buff)); return factList(k, n, buff).filter(([a, b]) => was[a] !== b).map(([a, b]) => h('span', null, a + ' ', was[a] ? h('i', null, was[a] + ' → ') : null, h('b', { class: 'up' }, b))); };
  const tstat = t => { const f = t[4] ? (t[4] === 1 ? 'a' : 'b') : ''; return statsFor(TOWER_IDS[t[2]], t[3], f, t[13] || null, t[14], t[15] ? COMBO_IDS[t[15] - 1] : ''); };
  // the towers a new one on this plot would link up with
  const mates = plot => { const p = plots(cur.map)[plot]; return towers.filter(t => { const q = plots(cur.map)[t[1]]; return !t[15] && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < COMBO_AT; }).sort((a, b) => a[0] - b[0]); };
  const mateFor = (plot, k) => { const p = plots(cur.map)[plot], m = mates(plot).filter(t => comboOf(TOWER_IDS[t[2]], k)).sort((a, b) => Math.hypot(p[0] - plots(cur.map)[a[1]][0], p[1] - plots(cur.map)[a[1]][1]) - Math.hypot(p[0] - plots(cur.map)[b[1]][0], p[1] - plots(cur.map)[b[1]][1]))[0]; return m && [TOWER_IDS[m[2]], comboOf(TOWER_IDS[m[2]], k)]; };
  const showCard = c => { card = c; drawOver(); };
  const comboRow = (id, other, text) => h('button', { class: 'dg-combo', onclick: () => showCard('combos') }, icon(TSPR(other, 2), 'tw'), h('span', null, h('b', null, COMBOS[id].n), h('small', null, text)));
  function factList(k, s, buff = {}) {
    const m = 1 + (buff[TOWERS[k].type] || 0), out = [], line = (a, b) => [a, b];
    if (s.dmg) out.push(line('Damage', s.cone ? `${Math.round(s.dmg * m / s.rate)}/s` : String(Math.round(s.dmg * m)) + (s.multi ? ` ×${s.multi}` : ''))); if (s.dps) out.push(line(s.beds ? 'Bleeding' : 'Poison', `${Math.round(s.dps * m)}/s`));
    if (s.slow) out.push(line('Slow', Math.round(s.slow * 100) + '%')); if (s.rate && !s.aura && !s.cone && k !== 'crypt' && k !== 'robber') out.push(line('Every', (s.rate / (1 + (buff.rate || 0))).toFixed(2) + 's')); if (k === 'frost' || k === 'crypt') out.push(line(k === 'frost' ? 'Chills every' : 'Strikes every', s.rate.toFixed(2) + 's')); if (s.pool) out.push(line(s.beds ? 'Thorns' : 'Cloud', (s.beds ? s.beds + ' × ' : '') + Math.round(s.pool))); if (s.flock) out.push(line('Ravens', String(s.flock))); if (s.carry) out.push(line('Carries one off', `every ${s.carry}s`)); if (s.dig) out.push(line('Digs up', String(Math.round(s.dig))), line('Times a wave', String(Math.round(s.digs)))); if (s.chest) out.push(line('Chest', `every ${s.chest} waves`)); if (s.pays) out.push(line('Interest', `up to ${s.most}`)); if (s.fear) out.push(line('They run', s.fear + 's')); if (s.grow) out.push(line('Builds up', `+${Math.round(s.grow * 100)}% a toll`)); if (s.share) out.push(line('Copies at', Math.round(s.share * 100) + '%'), line('Their speed', Math.round((s.back || 1) * 100) + '%')); if (s.two) out.push(line('Copies', `${s.two + 1} towers`)); if (s.blood) out.push(line('Bleeds', Math.round(s.blood * 100) + '%')); if (s.hook) out.push(line('Drags', String(Math.round(s.hook)))); if (s.maiden) out.push(line('Holds', s.maiden + 's')); if (s.splash) out.push(line('Blast', String(Math.round(s.splash)))); if (s.souls) out.push(line('Holds', s.souls + ' souls')); if (s.wisp) out.push(line('Wisps', String(Math.round(s.wisp * m)))); if (s.reap) out.push(line('Per soul', String(Math.round(s.reap * m)))); if (s.haste) out.push(line('Haste', `+${(s.haste * 100).toFixed(1).replace('.0', '')}%`)); if (s.units) out.push(line('Soldiers', `${s.units} × ${Math.round(s.uhp * (1 + (buff.unit || 0)))} hp`)); if (s.jumps > 1) out.push(line('Jumps', String(s.jumps + (buff.jumps || 0)))); if (s.buff) out.push(line('Boost', `+${Math.round(s.buff * 100)}%`)); if (k === 'raven') out.push(line('Range', 'the whole map')); else if (k !== 'robber') out.push(line('Range', String(Math.round(s.range * (1 + (buff.range || 0))))));
    return out;
  }
  const price = c => Math.round(c * (1 - (cur.me.ch || 0)));
  function nextWave(tip) {
    const c = cur, w = c.w + 1, cost = price(layCost(xp.length)), plot = xp.length < LAY_MAX && live() ? h('button', { class: 'dg-b sm new', disabled: c.me.g < cost ? '' : null, title: 'Lay a stone plot of your own, for one more tower', onclick: () => { setSel(null); lay = {}; seen.panel = ''; drawPanel(); } }, `New plot ${cost}`) : null;
    const box = sendBox(c);
    if (!c.en && w > (c.ru ? RUSH.length : WAVES)) return [h('div', { class: 'dg-ph' }, h('b', null, c.ru ? 'The last boss' : 'The last wave'), plot), goalLine(c)];
    if (c.ru) { const m = RUSH[w - 1]; return [h('div', { class: 'dg-ph' }, h('b', null, `Next: ${MOBS[m].name}`), plot), h('div', { class: 'dg-next' }, h('button', { class: 'boss', onclick: () => openPage(m) }, mobIcon(m), h('small', null, MOBS[m].info))), tip && c.w < 1 ? h('p', null, 'Tap a stone plot to build.') : null]; }
    const groups = {}; for (const q of waveFor(c.map, w, 0, c.sd)) groups[q.k] = (groups[q.k] || 0) + q.n;
    return [...box, h('div', { class: 'dg-ph' }, h('b', null, `Next: wave ${w}`, c.en && w !== nextBoss(w) ? h('small', null, ` Boss on ${nextBoss(w)}`) : null), plot), c.ph === 'build' && c.tw ? h('p', { class: 'dg-twist ' + c.tw }, TWISTS[c.tw].join(': ')) : null, c.tr && c.ph === 'build' ? h('button', { class: 'dg-b on', onclick: () => { trader = true; drawOver(); } }, 'See what the trader has') : null, h('div', { class: 'dg-next' }, Object.entries(groups).map(([m, n]) => h('button', { class: MOBS[m].boss ? 'boss' : '', onclick: () => say(MOBS[m].name + (MOBS[m].info ? ': ' + MOBS[m].info : MOBS[m].arm ? ': wears armour' : ''), '') }, mobIcon(m), h('small', null, MOBS[m].boss ? MOBS[m].name : `${n} ${MOBS[m].name}`)))), tip && c.w < 2 ? h('p', null, 'Tap a stone plot to build.') : null, goalLine(c)];
  }
  const goalLine = c => c.ch >= 0 ? h('div', { class: 'dg-goals' }, h('span', null, 'Goals:'), CHAPTERS[c.ch].goals.map(([k, v]) => h('span', null, GOALS[k](v)[0]))) : null;
  // building: every tower as a picture you can make out, and the one under the pointer or picked shown large with its final forms
  function drawShop(c, g0, close) {
    const wide = wrap.classList.contains('wide'), ban = c.day ? dailyOf(c.day).ban : '', cost = k => price(TOWERS[k].lv[0].cost);
    if (shop?.plot !== sel.plot || !panel.contains(shop.list)) {
      const look = h('div', { class: 'dg-look' }), name = h('b'), go = h('button', { class: 'dg-b go', onclick: () => pickK && buildIt(pickK) }), cards = {};
      const list = h('div', { class: 'dg-shop' }, TOWER_IDS.map(x => cards[x] = h('button', { 'aria-label': TOWERS[x].name, onpointerenter: e => { if (e.pointerType === 'mouse') { shop.over = x; showLook(); } }, onclick: () => { if (x === ban) say(`No ${TOWERS[x].name} today`); else if (pickK === x && cur.me.g >= cost(x)) buildIt(x); else { pickK = x; seen.panel = ''; drawPanel(); } } }, icon(TSPR(x, 1), 'tw'), h('span', { class: 'nm' }, x === 'bolt' ? 'Bolt' : TOWERS[x].name.split(' ').pop()), h('small'))));
      list.addEventListener('pointerleave', () => { shop.over = ''; showLook(); });
      // the text changes size as you point at one tower after another: it goes where that never moves the towers
      shop = { plot: sel.plot, list, look, name, go, cards, over: '', now: null };
      put(panel, h('div', { class: 'dg-ph' }, name, wide ? null : go, close), ...(wide ? [list, look, go] : [look, list]));
    }
    for (const x of TOWER_IDS) { const b = shop.cards[x]; b.className = (pickK === x ? 'on' : '') + (g0 < cost(x) || x === ban ? ' poor' : '') + (mateFor(sel.plot, x) ? ' lk' : ''); b.lastChild.textContent = cost(x); }
    shop.now = null; showLook();
  }
  function showLook() {
    const k = shop.over || pickK || '', { look, name, go } = shop; if (shop.now === k) return; shop.now = k; const p = k && TOWERS[k], m = k && mateFor(shop.plot, k), can = pickK && cur.me.g >= price(TOWERS[pickK].lv[0].cost);
    name.textContent = p ? p.name : 'Build a tower'; go.style.visibility = pickK ? '' : 'hidden'; go.disabled = !can; go.textContent = pickK ? wrap.classList.contains('wide') ? `Build ${TOWERS[pickK].name} for ${price(TOWERS[pickK].lv[0].cost)}` : `Build ${price(TOWERS[pickK].lv[0].cost)}` : '';
    if (!p) { put(look, h('p', null, mates(shop.plot).length ? 'Pick a tower to see what it does. A gold corner means it links up with a tower beside it.' : 'Pick a tower to see what it does.')); return; }
    put(look, icon(TSPR(k, 1), 'tw'), h('div', { class: 'dg-info' }, h('p', null, p.info), h('div', { class: 'dg-facts' }, facts(k, p.lv[0], cur.me.mod)), m ? h('p', { class: 'dg-hint' }, save.combos?.includes(m[1]) ? `Links with the ${TOWERS[m[0]].name}: ${COMBOS[m[1]].n}. ${COMBOS[m[1]].i}.` : `Links with the ${TOWERS[m[0]].name} beside it. Build it to see what happens.`) : null),
      h('div', { class: 'dg-later' }, ['a', 'b'].map((f, i) => h('div', null, icon(TSPR(k, 3, i + 1), 'tw'), h('span', null, h('b', null, p[f].name), h('small', null, p[f].info))))));
  }
  function drawPanel() {
    const c = cur; if (!c?.me) return; const g0 = c.me.g; let t = sel?.t ? tw(sel.t) : null; if (sel?.t && !t) sel = null; if (sel?.plot != null) { const a = towers.find(q => q[1] === sel.plot); if (a) { sel = { t: a[0] }; t = a; pickK = null; } }
    const k = [sel?.plot, sel?.t, pickK, pickF, rally, lay ? [lay.x, lay.y, xp.length, g0 >= price(layCost(xp.length))].join() : '', xp.length, g0 >= price(layCost(xp.length)), t?.slice(0, 9).join(), t?.slice(13).join('/'), t && t[4] ? [0, 1, 2].map(i => +(g0 >= price(rankCost(i, t[13]?.[i] || 0)))).join('') : '', t ? num(t[9]) : '', sel ? TOWER_IDS.map(x => +(g0 >= price(TOWERS[x].lv[0].cost))).join('') + (t && !t[4] ? [t[3] < 3 ? TOWERS[TOWER_IDS[t[2]]].lv[t[3]].cost : TOWERS[TOWER_IDS[t[2]]].a.cost, TOWERS[TOWER_IDS[t[2]]].b.cost].map(x => +(g0 >= price(x))).join('') : '') : [c.w, c.ph, c.map, c.tw, c.tr?.[1].join(''), vsKey(c)].join()].join('|');
    if (k === seen.panel) return; seen.panel = k; wrap.classList.toggle('sel', !!sel || !!lay);
    const close = h('button', { class: 'dg-x', title: 'Close', onclick: () => setSel(null) }, '×');
    if (lay) {
      const cost = price(layCost(xp.length));
      put(panel, h('div', { class: 'dg-ph' }, h('b', null, 'Lay a new plot'), close), h('p', null, 'Tap open ground off the road. The dashed circles are good spots.'), h('div', { class: 'dg-facts' }, line('Laid', `${xp.length} of ${LAY_MAX}`), xp.length + 1 < LAY_MAX ? line('The one after', `${price(layCost(xp.length + 1))} gold`) : null),
        h('button', { class: 'dg-b go wide', disabled: !lay.x || g0 < cost ? '' : null, onclick: () => send({ lay: 1, x: lay.x, y: lay.y }) }, lay.x ? g0 < cost ? `Needs ${cost} gold` : `Lay it here for ${cost}` : 'Choose a spot')); return;
    }
    if (!sel) {   // nothing chosen: what comes next
      put(panel, ...nextWave(true)); return;
    }
    if (!t) {
      drawShop(c, g0, close); return;
    }
    const kind = TOWER_IDS[t[2]], T = TOWERS[kind], form = t[4] ? (t[4] === 1 ? 'a' : 'b') : '', rk = t[13] || [0, 0, 0], combo = t[15] ? COMBO_IDS[t[15] - 1] : '', s = tstat(t), upTo = (lv, f) => statsFor(kind, lv, f, null, null, combo), mine = t[5] === seat, act = [], mate = combo && tw(t[16]);
    if (mine && !form) {
      if (t[3] < 3) { const n = T.lv[t[3]], cost = price(n.cost); act.push(h('button', { class: 'dg-up', disabled: g0 < cost ? '' : null, onclick: () => send({ up: t[0] }) }, icon(TSPR(kind, t[3] + 1), 'tw'), h('span', null, h('b', null, `Level ${t[3] + 1}`), h('small', { class: 'dg-facts' }, gains(kind, s, upTo(t[3] + 1, ''), c.me.mod))), h('em', null, String(cost)))); }
      else for (const f of ['a', 'b']) { const n = T[f], cost = price(n.cost); act.push(h('button', { class: 'dg-up form' + (pickF === f ? ' on' : '') + (g0 < cost ? ' poor' : ''), onclick: () => { if (pickF === f) { if (g0 >= cost) send({ up: t[0], form: f }); else say('Not enough gold'); } else { pickF = f; seen.panel = ''; drawPanel(); } } }, icon(TSPR(kind, 3, f === 'a' ? 1 : 2), 'tw'), h('span', null, h('b', null, n.name), h('small', null, n.info), pickF === f ? h('small', { class: 'dg-facts' }, gains(kind, s, upTo(3, f), c.me.mod)) : null), h('em', null, pickF === f && g0 >= cost ? h('small', null, 'Buy') : null, String(cost)))); }
    }
    const total = rk[0] + rk[1] + rk[2];
    if (mine && form) {   // finished: ranks without end
      if (t[17]) act.push(h('button', { class: 'dg-b go wide', onclick: () => { later = 0; drawOver(); } }, 'Pick a perk'));
      TRACKS.forEach((n, i) => {
        if (i === 2 && !reaches(kind)) return;
        const full = i === 2 && rk[2] >= REACH_MAX, cost = price(rankCost(i, rk[i])), nx = [...rk]; nx[i]++; const name = (kind === 'plague' || kind === 'thorn') && i === 1 ? 'Spread' : n;
        act.push(h('div', { class: 'dg-trk' }, h('div', null, h('b', null, `${name} ${rk[i] || ''}`), ' ', h('small', { class: 'dg-facts' }, full ? 'As far as it goes' : gains(kind, s, statsFor(kind, 3, form, nx, t[14], combo), c.me.mod).slice(0, 2)), h('div', { class: 'pips' }, Array.from({ length: 10 }, (_, j) => h('i', { class: j < (rk[i] && rk[i] % 10 === 0 ? 10 : rk[i] % 10) ? 'f' : j % 5 === 4 ? 'k' : '' })))),
          full ? null : h('button', { class: 'dg-b go', disabled: g0 < cost || t[17] ? '' : null, title: `${name}: one more rank`, onclick: () => send({ rank: t[0], tr: i }) }, String(cost))));
      });
      if (t[14].length) act.push(h('p', { class: 'dg-perks' }, t[14].map(p => h('button', { onclick: () => say(`${PERKS[p].n}: ${PERKS[p].i}`) }, PERKS[p].n))));
    }
    put(panel, h('div', { class: 'dg-ph' }, h('b', null, form ? T[form].name : T.name, h('small', null, form ? total ? ` Rank ${total}` : '' : ` Level ${t[3]}`)), mine ? null : h('span', { style: { color: COLORS[t[5] % COLORS.length] } }, `${ctx.players[t[5]].name}'s`), close),
      h('div', { class: 'dg-facts' }, facts(kind, s, mine ? c.me.mod : {}), kind !== 'eye' && kind !== 'crypt' ? line(kind === 'robber' ? 'Dug up' : 'Dealt', num(t[9])) : null, copied(t[0]).length ? line('Copying', copied(t[0]).map(id => tw(id)).filter(Boolean).map(o => o[4] ? TOWERS[TOWER_IDS[o[2]]][o[4] === 1 ? 'a' : 'b'].name : TOWERS[TOWER_IDS[o[2]]].name).join(' and ')) : kind === 'mirror' ? h('span', null, 'Nothing beside it to copy yet') : null), mate ? comboRow(combo, TOWER_IDS[mate[2]], s.strong && COMBOS[combo].j || COMBOS[combo].i) : null, act.length ? h('div', { class: 'dg-ups' }, act) : mine ? h('p', null, form ? T[form].info : '') : null,
      mine ? h('div', { class: 'dg-row' }, kind === 'crypt' ? h('button', { class: 'dg-b' + (rally ? ' on' : ''), onclick: () => { rally = rally ? 0 : t[0]; seen.panel = ''; drawPanel(); if (rally) say('Tap the road to move them'); } }, 'Move soldiers') : !['eye', 'frost', 'thorn', 'robber', 'knell', 'mirror'].includes(kind) && form !== 'b' || ['bolt', 'pyre', 'plague', 'mortar', 'soul', 'raven'].includes(kind) ? h('button', { class: 'dg-b', title: 'Who it shoots first', onclick: () => send({ aimt: t[0], v: (t[6] + 1) % 4 }) }, 'Aim: ' + ['First', 'Strongest', 'Closest', 'Last'][t[6]]) : null, h('button', { class: 'dg-b bad', onclick: () => { send({ sell: t[0] }); setSel(null); } }, `Sell ${Math.floor(t[8] * (c.w === 0 ? 1 : 0.7))}`)) : null);
  }

  // ---------- full-screen moments ----------
  const tops = {}, title = () => over.querySelector('h2')?.textContent;   // a page drawn again stays where it was scrolled to
  function drawOver() {
    const was = seen.over; if (over.firstChild) tops[title()] = over.firstChild.scrollTop; drawPages();
    if (seen.over !== was && over.firstChild && tops[title()] != null) over.firstChild.scrollTop = tops[title()];
  }
  function drawPages() {
    const c = cur, shop = c.tr && c.ph === 'build' && trader && !c.me?.of, perk = c.ph !== 'heroes' && !c.done && towers.find(t => t[17] && t[5] === seat && t[0] !== later), key = card === 'tree' ? 't' + JSON.stringify(save.tree) + treeSel : card ? 'x' + card + page + gearSel + gearHero + JSON.stringify([save.gear, save.worn, save.combos]) : c.ph === 'heroes' ? 'h' + c.H.map(q => q.join('.')).join() + c.pt + [c.ch, look, told, JSON.stringify(c.vs)] : c.done ? 'd' : c.me?.of && c.ph === 'build' ? 'r' + c.me.of.join() + c.pt : shop ? 's' + [c.tr, c.me.g] : perk ? 'p' + perk[0] + perk[17].join() : ''; if (key === seen.over) return; seen.over = key;
    over.className = 'dg-over' + (key ? ' on' : '') + (key[0] === 'r' ? ' soft' : c.ph === 'heroes' || c.done?.win ? ' crypt' : ''); if (!key) { over.replaceChildren(); return; }
    if (key[0] === 't') { drawTree(); return; }
    if (key[0] === 'x') { ({ gear: drawGear, combos: drawCombos, drop: drawDrop, book: drawBook, page: drawPage })[card](); return; }
    if (key[0] === 's') { drawTrader(c); return; }
    if (key[0] === 'p') { const T = TOWERS[TOWER_IDS[perk[2]]][perk[4] === 1 ? 'a' : 'b']; put(over, h('div', { class: 'dg-card relics' }, h('h2', null, T.name), h('p', null, 'It has earned something new. Pick one.'), h('div', { class: 'dg-picks' }, perk[17].map((p, i) => h('button', { class: 'r3', onclick: () => { snd('relic'); send({ perk: perk[0], v: i }); } }, h('b', null, PERKS[p].n), h('span', null, PERKS[p].i)))), h('div', { class: 'row center' }, btn('Later', () => { later = perk[0]; drawOver(); }, 'ghost')))); return; }
    if (key[0] === 'h' && c.day) { drawDaily(c); return; }
    if (key[0] === 'h' && c.ch === -1) { if (look >= 0) drawChapter(c); else drawRoad(c); return; }
    if (key[0] === 'h' && c.vs && (!told || c.H[seat][1])) { drawVersus(c); return; }
    if (key[0] === 'h' && c.ru && !told) { drawRush(c); return; }
    if (key[0] === 'h') {
      drawHeroes(c); return;
    }
    if (key[0] === 'r') {
      put(over, h('div', { class: 'dg-card relics' }, h('h2', null, 'Choose a relic'), h('div', { class: 'dg-picks' }, c.me.of.map((r, i) => { const x = RELICS[r]; return h('button', { class: 'r' + x[2], onclick: () => { snd('relic'); send({ pick: i }); } }, h('small', null, RNAME[x[2]]), h('b', null, x[0]), h('span', null, x[1])); })), solo ? null : h('p', null, `${c.pt}s`))); return;
    }
    const d = c.done; if (d.versus) d.win = d.w.includes(vsMe);
    if (!doneSeen) {
      doneSeen = true; note.classList.remove('on'); snd(d.win ? 'win' : 'lose', 1); buzz(d.win ? [40, 40, 40, 40, 200] : 300); const id = MAPS[d.map].id;
      if (d.versus) wrap.classList.remove('watch'); else if (d.rush) { const k = MAPS[d.map].id + '.' + d.diff, b = (save.rush ||= {})[k]; d.was = b; if (d.rush.n && (!b || d.rush.n > b.length || d.rush.n === RUSH.length && d.rush.t < b[b.length - 1])) { save.rush[k] = d.rush.splits; d.record = 1; } if (d.win) { d.loot = 0; for (const m of RUSH) { const x = dropFor(m, d.diff, save.gear); if (x) { (save.gear ||= {})[x[0]] = x[1]; d.loot++; } } } }
      else if (d.goals) { const had = starsOf(save), sv = save.story ||= []; for (let i = 0; i <= d.ch; i++) sv[i] ||= 0; sv[d.ch] |= d.goals.reduce((a, v, i) => a | (v ? 1 << i : 0), 0); d.won = starsOf(save) - had; if (d.win) { drop = dropFor(MAPS[d.map].boss, d.diff, save.gear); if (drop) { d.had = save.gear?.[drop[0]]; (save.gear ||= {})[drop[0]] = drop[1]; } } }
      else if (d.win) { const had = starsOf(save); (save.stars[id] ||= {})[d.diff] = Math.max(save.stars[id][d.diff] || 0, d.stars); d.won = starsOf(save) - had; } if (d.endless) { const k = id + '.' + d.diff; if (d.wave > (save.best[k] || 0)) { save.best[k] = d.wave; d.record = 1; } }
      if (d.day) { const D = save.daily ||= { days: {} }; if (D.live && D.tried === d.day) { D.live = 0; D.days[d.day] = d.score.sum; for (const x of Object.keys(D.days).sort().slice(0, -60)) delete D.days[x]; d.counted = 1; } }
      else if (!d.rush && !d.goals && !d.versus && (d.win || d.endless && d.wave > WAVES)) { drop = dropFor(MAPS[d.map].boss, d.diff, save.gear); if (drop) { d.had = save.gear?.[drop[0]]; (save.gear ||= {})[drop[0]] = drop[1]; } }
      if (!d.win && !d.day && !d.rush && !d.goals && !d.versus) { const k = id + '.' + d.diff + (d.endless ? '.e' : ''), R = save.reach ||= {}; d.reach = [R[k] || 0, Math.max(R[k] || 0, d.wave)]; R[k] = d.reach[1]; }
      store(save); if (drop) { showCard('drop'); return; }
    }
    if (d.day) { drawDailyEnd(d); return; }
    if (d.versus) { drawVersusEnd(d); return; }
    if (d.rush) { drawRushEnd(d); return; }
    if (d.goals) { drawChapterEnd(d); return; }
    if (!d.win) { drawFallen(d, d.endless ? `The gate fell on wave ${d.wave}` : 'The gate has fallen', null, ctx.host ? [btn('Lobby', () => ctx.lobby(), 'big'), btn('Try again', () => ctx.again(), 'primary big'), treeBtn()] : [treeBtn(), h('p', { class: 'muted' }, 'Waiting for the host')]); return; }
    put(over, h('div', { class: 'dg-card end win' }, h('h2', null, 'The gate holds'), h('div', { class: 'dg-stars big' }, '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars)),
      h('p', null, `${MAPS[d.map].name}, ${DIFFS[d.diff].name}. ${d.lives} gate health left. ${d.kills} monsters slain.${d.record ? ' New best.' : ''}${d.won ? ` ${d.won} new ${d.won === 1 ? 'star' : 'stars'} for the skill tree.` : ''}`),
      teamTable(d), ctx.host ? h('div', { class: 'row center' }, btn('Lobby', () => ctx.lobby(), 'big'), treeBtn(), btn('Play again', () => ctx.again(), 'primary big')) : h('div', { class: 'row center' }, treeBtn(), h('p', { class: 'muted' }, 'Waiting for the host'))));
  }

  // ---------- choosing a hero ----------
  const TOP = { hp: Math.max(...HERO_IDS.map(k => HEROES[k].hp)), hit: Math.max(...HERO_IDS.map(k => HEROES[k].dmg / HEROES[k].rate)), range: Math.max(...HERO_IDS.map(k => HEROES[k].range)), sp: Math.max(...HERO_IDS.map(k => HEROES[k].sp)) };
  function drawHeroes(c) {
    const mine = c.H[seat], n = mine[0], id = HERO_IDS[n], H = HEROES[id], sv = c.ch >= 0 || c.ru || c.vs ? 0 : save.stars[MAPS[c.map].id]?.[c.df] || 0;
    const bar = (a, v, m) => h('div', null, a, h('u', null, h('i', { style: { width: v / m * 100 + '%' } })), h('b', null, String(Math.round(v)))), skill = (two, name, when, info) => h('div', { class: 'dg-sk' + (two ? ' two' : ''), style: `--ix:${n / 3 * 100}%` }, h('i'), h('b', null, name, h('small', null, when)), h('span', null, info)), plate = (text, f) => h('button', { class: 'dg-pl', onclick: f }, text), free = left();
    over.classList.add('hall');
    put(over, h('div', { class: 'dg-hs' }, h('div', { class: 'where' }, `${c.ch >= 0 ? partOf(c.ch) + '. ' : c.ru ? 'Boss rush. ' : c.vs ? 'Versus. ' : ''}${mapName(c.map)}, ${DIFFS[c.df].name}${c.en && !c.vs ? ', endless' : ''}`, sv ? h('span', { class: 'dg-stars' }, ' ' + '★'.repeat(sv) + '☆'.repeat(3 - sv)) : null),
      h('img', { class: 'fig', alt: '', src: asset(`assets/dreadgate/full_${id}.webp`) }),
      h('div', { class: 'who' }, h('h2', null, H.name), h('p', null, H.info), h('div', { class: 'st' }, bar('Health', H.hp, TOP.hp), bar('Damage', H.dmg / H.rate, TOP.hit), bar('Reach', H.range, TOP.range), bar('Speed', H.sp, TOP.sp))),
      h('div', { class: 'arts' }, skill(0, H.skill, `every ${H.cd}s`, H.sinfo), skill(1, H.two.name, `from level ${TWO_AT}`, H.two.info), c.vs ? h('p', { class: 'fair' }, 'No skill tree and no gear, so it is fair for everyone.') : gearRow(id)),
      h('div', { class: 'meds' }, HERO_IDS.map((k, i) => h('button', { class: i === n ? 'on' : '', title: HEROES[k].name, 'aria-label': HEROES[k].name, disabled: mine[1] ? '' : null, onclick: () => { save.hero = k; store(save); send({ hero: k }); } }, h('i', { style: { backgroundImage: `url(${asset(`assets/dreadgate/p_${k}.webp`)})` } }), coop ? h('span', { class: 'in' }, c.H.map((q, j) => q[0] === i ? h('i', { title: ctx.players[j].name, style: { background: COLORS[j % COLORS.length], opacity: q[1] ? 1 : 0.45 } }) : null)) : null))),
      mine[1] ? h('p', { class: 'hang' }, `Waiting for the others… ${c.pt}`) : h('button', { class: 'dg-pl red go', onclick: () => { preloadSounds([...SOUNDS, 'music'].map(s => 'dg-' + s)); send({ hero: id, tree: save.tree, gear: wornBy(save, id), book: mastered(), ready: 1 }); } }, 'Defend the gate'),
      h('div', { class: 'foot' }, h('div', { class: 'l' }, c.vs ? null : plate(free ? `Skill tree (★ ${free})` : 'Skill tree', () => showCard('tree'))), h('div', { class: 'r' }, plate('Combos', () => showCard('combos')), plate('Monster book', () => showCard('book'))))));
  }
  // ---------- the gate has fallen: what did it, and what the run still earned ----------
  function why(k) {   // what makes a monster hard, and what beats it
    const m = MOBS[k], a = m.arm || 0, w = m.ward || 0;
    return m.veil ? ['Towers can\'t see it.', 'A Watching Eye by the road shows it'] : m.dry ? ['Poison barely hurts it.', a > w ? 'Pyre, Storm and Soul do' : 'Bolts and Mortars do'] : a >= 0.15 && w >= 0.15 ? ['Armour and wards.', 'Plague and Thorns go through both'] : a >= 0.15 ? ['Heavy armour.', (m.hot ? 'Storm and Soul' : 'Pyre, Storm and Soul') + ' go through it'] : w >= 0.15 ? ['Magic barely hurts it.', m.fly ? 'Bolts do' : 'Bolts, Mortars and Gibbets do'] : m.fly ? ['It flies over your soldiers.', 'Ravens hit it twice as hard'] : m.sp >= 75 ? ['It is quick.', 'Rime slows it, a Gibbet drags it back'] : m.boss ? ['It takes a lot to bring down.', 'Hold it with a Crypt while the towers work'] : ['They come in numbers.', m.hot ? 'Storm and Mortars hit many at once' : 'Pyre and Mortars hit many at once'];
  }
  function drawFallen(d, title, keep, btns) {
    over.classList.add('fell'); const by = Object.entries(d.log.by).sort((a, b) => b[1] - a[1]).slice(0, 3), held = d.wave - 1, n = d.rush || d.endless ? 0 : WAVES;
    const gain = Object.keys(kills).filter(k => MOBS[k] && kills[k] > (k0[k] || 0) && (k0[k] || 0) < bookNeed(k)).map(k => [k, kills[k], bookNeed(k)]).sort((a, b) => b[1] / b[2] - a[1] / a[2]).slice(0, 2);
    put(over, h('div', { class: 'dg-fl' }, h('h2', null, title), h('p', { class: 'sub' }, `${d.ch != null ? partOf(d.ch) + '. ' : ''}${mapName(d.map)}, ${DIFFS[d.diff].name}. You held ${held}${n ? ` of ${n}` : ''} ${held === 1 && !n ? 'wave' : 'waves'} and slew ${d.kills} monsters.`), n ? h('div', { class: 'dg-wv' }, Array.from({ length: n }, (_, i) => h('i', { class: i < held ? '' : i === held ? 'x' : 'no' }))) : null,
      h('div', { class: 'dg-cols' }, by.length ? h('div', { class: 'dg-box' }, h('h3', null, 'What broke the gate'), by.map(([k, v]) => { const [a, b] = why(k); return h('button', { class: 'dg-kl', title: 'Open its page', onclick: () => openPage(k) }, mobIcon(k), h('b', null, MOBS[k].name), h('em', null, `−${v}`), h('span', null, a + ' ', h('u', null, b + '.'))); })) : null,
        h('div', { class: 'dg-box' }, h('h3', null, 'What you keep'), keep, gain.map(([k, v, m]) => h('div', { class: 'dg-er' }, h('b', null, v >= m ? `Monster book: ${MOBS[k].name} finished` : `Monster book: ${MOBS[k].name}`), h('em', null, v >= m ? `+${pct(BOOK_PLUS)} for good` : `${v} of ${m}`), h('s', null, h('i', { style: { width: Math.min(100, v / m * 100) + '%' } })))), d.reach ? h('div', { class: 'dg-er' }, h('b', null, `Your best ${d.endless ? 'endless run' : `on ${DIFFS[d.diff].name}`}`), h('em', null, d.reach[0] && d.reach[1] > d.reach[0] ? `Wave ${d.reach[0]} → ${d.reach[1]}` : `Wave ${d.reach[1]}`)) : null),
        d.endless && d.top.length ? h('div', { class: 'dg-box' }, h('h3', null, 'Strongest towers'), topTowers(d)) : null, coop ? h('div', { class: 'dg-box' }, h('h3', null, 'Your team'), teamTable(d)) : null),
      h('div', { class: 'bt' }, btns)));
    over.scrollTop = 0;
  }
  const topTowers = d => h('div', { class: 'dg-full' }, d.top.map(t => h('div', { class: 'dg-line' }, icon(TSPR(t.k, t.lv, t.form && (t.form === 'a' ? 1 : 2)), 'tw'), h('span', null, h('b', null, (t.form ? TOWERS[t.k][t.form] : TOWERS[t.k]).name + (t.rank ? `, rank ${t.rank}` : '')), h('small', null, t.pk.map(p => PERKS[p].n).join(', '))), h('em', null, num(t.dmg)))), h('p', null, `${d.towers} towers, ${d.laid} plots laid, ${d.ranks} ranks bought.`));
  const teamTable = d => h('div', { class: 'dg-tbl' }, d.table.map(r => h('div', { class: r.seat === seat ? 'me' : '' }, icon('p_' + r.hero, 'xs'), h('b', { style: { color: COLORS[r.seat % COLORS.length] } }, r.name), h('span', null, `Lv ${r.hl}`), h('span', null, `${num(r.dmg)} damage`), h('span', null, `${r.kills} kills`))));

  // ---------- the skill tree: stars bought for good, taken back for free ----------
  const left = () => starsOf(save) - treeCost(save.tree);
  const gearRow = hero => { const w = wornBy(save, hero); return h('div', { class: 'dg-gearrow' }, Object.keys(SLOTS).map(k => h('button', { class: w[k] ? 'r' + w[k][1] : '', title: w[k] ? GEAR[w[k][0]].n : `No ${SLOTS[k].toLowerCase()} yet`, onclick: () => { gearHero = hero; gearSel = w[k]?.[0] || null; showCard('gear'); } }, w[k] ? gearIcon(w[k][0]) : h('span', { class: 'dg-gear none' }), h('b', null, w[k] ? GEAR[w[k][0]].n : SLOTS[k])))); };
  const treeBtn = () => { const n = left(); return btn(n ? `Skill tree (★ ${n})` : 'Skill tree', () => showCard('tree'), 'big'); };
  const tIcon = (b, i) => ({ backgroundImage: `url(${asset('assets/dreadgate/i_tree.webp')})`, backgroundPosition: `${i / 3 * 100}% ${TREE_IDS.indexOf(b) / 3 * 100}%` });
  function drawTree() {
    const free = left(), [sb, si] = treeSel, [name, info, cost] = TREE[sb].nodes[si], own = save.tree[sb] > si, open = save.tree[sb] === si;
    const set = f => { f(); store(save); drawOver(); };
    put(over, h('div', { class: 'dg-card tree' }, h('h2', null, 'Skill tree'), h('p', null, h('span', { class: 'dg-stars' }, `★ ${free}`), ` to spend, ${starsOf(save)} earned. Each map gives up to 3 on every difficulty, and each chapter of the story 3 more.`),
      h('div', { class: 'dg-tree' }, TREE_IDS.map(b => h('div', { class: 'br b-' + b }, h('b', null, TREE[b].name), h('div', { class: 'nodes' }, TREE[b].nodes.map((n, i) => h('button', { class: (save.tree[b] > i ? 'own' : save.tree[b] === i ? 'open' : 'lock') + (sb === b && si === i ? ' on' : ''), 'aria-label': `${n[0]}, ${save.tree[b] > i ? 'owned' : n[2] + ' stars'}`, onclick: () => { treeSel = [b, i]; drawOver(); } }, h('i', { style: tIcon(b, i) }), h('small', null, save.tree[b] > i ? '✓' : `★ ${n[2]}`))))))),
      h('div', { class: 'dg-node' }, h('i', { style: tIcon(sb, si) }), h('div', null, h('b', null, name), h('span', null, info)), own ? h('em', null, 'Owned') : h('button', { class: 'dg-b go', disabled: open && free >= cost ? null : '', onclick: () => set(() => { save.tree[sb]++; if (si < 3) treeSel = [sb, si + 1]; snd('upgrade'); }) }, open ? free >= cost ? `Buy ★ ${cost}` : `Needs ★ ${cost}` : 'Locked')),
      h('div', { class: 'row center' }, btn('Take all back', () => set(() => { save.tree = cleanTree(); treeSel = ['war', 0]; }), 'ghost'), btn('Done', () => showCard(''), 'primary big'))));
  }

  // ---------- gear, combos and the daily ----------
  const saysEl = (id, rar) => gearSays(id, rar).map(([a, b]) => h('small', null, h('i', null, a), ' ' + b));
  const itemCard = (id, rar, ...more) => h('div', { class: 'dg-item r' + rar }, gearIcon(id), h('div', null, h('b', null, GEAR[id].n), h('small', { class: 'of' }, `${RNAME[rar]} ${SLOTS[GEAR[id].s].toLowerCase()}, for ${GEAR[id].hero ? 'the ' + HEROES[GEAR[id].hero].name : 'any hero'}`), saysEl(id, rar), ...more));
  const wear = (hero, id) => { const w = (save.worn ||= {})[hero] ||= {}; w[GEAR[id].s] = w[GEAR[id].s] === id ? null : id; store(save); snd('upgrade'); };
  function drawGear() {
    const hero = gearHero ||= save.hero, own = save.gear || {}, w = wornBy(save, hero), H = HEROES[hero], mod = {}; for (const x of Object.values(w)) for (const [k, v] of Object.entries(gearMods(...x))) mod[k] = (mod[k] || 0) + v;
    const id = gearSel, rar = own[id], fits = id && canWear(id, hero), on = id && w[GEAR[id].s]?.[0] === id;
    put(over, h('div', { class: 'dg-card gear' }, h('h2', null, 'Hero gear'), h('div', { class: 'dg-tabs' }, HERO_IDS.map(x => h('button', { class: x === hero ? 'on' : '', title: HEROES[x].name, onclick: () => { gearHero = x; drawOver(); } }, icon('p_' + x, 'big')))),
      h('div', { class: 'dg-doll' }, icon('p_' + hero, 'big'), h('div', null, h('b', { class: 'nm' }, H.name), Object.keys(SLOTS).map(k => h('button', { class: w[k] ? 'r' + w[k][1] : '', disabled: w[k] ? null : '', onclick: () => { gearSel = w[k][0]; drawOver(); } }, w[k] ? gearIcon(w[k][0]) : h('span', { class: 'dg-gear none' }), h('span', null, h('b', null, w[k] ? GEAR[w[k][0]].n : 'Empty'), h('small', null, SLOTS[k])))))),
      h('div', { class: 'dg-facts' }, line('Health', String(Math.round(H.hp * (1 + (mod.hhp || 0))))), line('Damage', String(Math.round(H.dmg * (1 + (mod.hdmg || 0))))), line('Skill every', `${Math.round(H.cd * (1 - (mod.cd || 0)))}s`)),
      h('div', { class: 'dg-bag' }, GEAR_IDS.map(x => h('button', { class: (own[x] ? 'r' + own[x] : 'none') + (x === id ? ' on' : '') + (canWear(x, hero) ? '' : ' no'), 'aria-label': own[x] ? GEAR[x].n : 'Not found yet', onclick: () => { gearSel = x; drawOver(); } }, gearIcon(x), Object.values(w).some(v => v[0] === x) ? h('i', null, '✓') : null))),
      !id ? h('p', null, GEAR_IDS.some(x => own[x]) ? 'Tap something to look at it.' : 'Every boss drops two things. Win a map to get the first, and win it on a harder difficulty for better ones.') : rar ? itemCard(id, rar, on || fits ? null : h('small', { class: 'of' }, `The ${H.name} can't use it.`)) : h('p', null, `${GEAR[id].n}: dropped by ${MOBS[GEAR[id].boss].name}, ${MAPS.find(m => m.boss === GEAR[id].boss).name}.`),
      h('div', { class: 'row center' }, rar && fits ? btn(on ? 'Take it off' : 'Wear it', () => { wear(hero, id); drawOver(); }, on ? 'big' : 'primary big') : null, btn('Done', () => { gearSel = null; gearHero = ''; showCard(''); }, rar && fits && !on ? 'big' : 'primary big'))));
  }
  function drawDrop() {
    const [id, rar] = drop, d = cur.done, hero = GEAR[id].hero || HERO_IDS[cur.H[seat][0]], shut = () => { drop = null; showCard(''); };
    put(over, h('div', { class: 'dg-card end win drop' }, h('h2', null, `${MOBS[GEAR[id].boss].name} is dead`), h('p', null, d.had ? 'A better one than you had.' : 'Something fell.'), h('div', { class: 'dg-fell r' + rar }, gearIcon(id)), itemCard(id, rar), rar < 3 ? h('p', null, 'A harder difficulty drops a better one.') : null,
      h('div', { class: 'row center' }, btn('Keep it', shut, 'big'), wornBy(save, hero)[GEAR[id].s]?.[0] === id ? null : btn(GEAR[id].hero ? `Give it to the ${HEROES[hero].name}` : 'Wear it now', () => { wear(hero, id); shut(); }, 'primary big'))));
  }
  function drawCombos() {
    const got = save.combos || [];
    put(over, h('div', { class: 'dg-card combos' }, h('h2', null, 'Tower combos'), h('p', null, `Build two towers side by side and they link up. Each tower joins one combo. ${got.length} of ${COMBO_IDS.length} found. ${save.comboAll ? `You found them all and earned ${COMBO_STARS} stars.` : `Find them all for ${COMBO_STARS} stars.`}`), h('div', { class: 'dg-full' }, [...COMBO_IDS].sort((a, b) => got.includes(b) - got.includes(a)).map(c => h('div', { class: 'dg-line pair' + (got.includes(c) ? '' : ' lock') }, h('span', { class: 'two' }, icon(TSPR(COMBOS[c].p[0], 2), 'tw'), icon(TSPR(COMBOS[c].p[1], 2), 'tw')), h('span', null, h('b', null, got.includes(c) ? COMBOS[c].n : 'Not found yet'), h('small', null, got.includes(c) ? COMBOS[c].i : 'Which two could it be?'))))), h('div', { class: 'row center' }, btn('Done', () => showCard(''), 'primary big'))));
  }
  // ---------- boss rush ----------
  const bestRush = c => save.rush?.[MAPS[c.map].id + '.' + c.df] || [];
  const mobRow = (m, a, b, cls = '') => h('div', { class: 'dg-line mb ' + cls }, mobIcon(m), h('span', null, h('b', null, MOBS[m].name), h('small', null, a)), b ? h('em', null, b) : null);
  function drawRush(c) {
    const best = bestRush(c), n = best.length;
    put(over, h('div', { class: 'dg-card' }, h('h2', null, 'Boss rush'), h('p', null, `All ten bosses, one after another. You start with ${(RUSH_GOLD * (coop ? 0.55 + 0.45 / c.H.length : 1)).toLocaleString('en-CA', { maximumFractionDigits: 0 })} gold and get ${RUSH_REST} seconds between them. One through the gate ends it.`),
      h('div', { class: 'dg-full' }, RUSH.map((m, i) => i < n ? mobRow(m, 'Beaten', mmss(best[i])) : i === n && n ? mobRow(m, 'Your best run ended here', '', 'now') : mobRow(m, 'Not reached yet', '', n ? 'dim' : ''))),
      h('div', { class: 'row center' }, btn('Continue', () => { told = true; drawOver(); }, 'primary big'))));
  }
  function drawRushEnd(d) {
    const { n, splits, t } = d.rush, to = d.win ? '' : MOBS[RUSH[n]].name, was = d.was;
    put(over, h('div', { class: 'dg-card end ' + (d.win ? 'win' : 'lose') }, h('h2', null, d.win ? 'All ten are dead' : `${to} broke the gate`), h('p', null, `Boss rush, ${mapName(d.map)}, ${DIFFS[d.diff].name}`), h('div', { class: 'dg-clock' }, d.win ? mmss(t) : `${n} of ${RUSH.length}`),
      h('p', null, d.record ? !was ? 'Your first time on the board.' : was.length === RUSH.length ? `New best, by ${mmss(was[was.length - 1] - t)}.` : `New best. Your old run ended at ${MOBS[RUSH[was.length]].name}.` : was ? was.length === RUSH.length ? `Your best is ${mmss(was[was.length - 1])}.` : `Your best is ${was.length} of ${RUSH.length}.` : 'Nobody got past the first one.'),
      h('div', { class: 'dg-book ten' }, RUSH.map((m, i) => h('div', { class: 'dg-beast boss' + (i < n ? '' : ' lock') }, h('i', null, mobIcon(m)), h('em', null, i < n ? mmss(splits[i]) : '')))),
      d.loot ? h('div', { class: 'dg-full' }, h('div', { class: 'dg-line st' }, h('span', { class: 'dg-stars' }, '★'), h('span', null, h('b', null, d.loot === RUSH.length ? 'One item from each boss' : 'New and better items'), h('small', null, 'See them under Hero gear')), h('em', null, String(d.loot)))) : null, endBtns(d.win ? 'Go again' : 'Try again')));
  }
  const endBtns = (label, f = () => ctx.again()) => ctx.host ? h('div', { class: 'row center' }, btn('Lobby', () => ctx.lobby(), 'big'), btn(label, f, 'primary big')) : h('p', { class: 'muted' }, 'Waiting for the host');
  // ---------- versus ----------
  const teamOf = n => `Team ${n + 1}`, vsRow = (cls, hero, ...kids) => h('div', { class: 'dg-line vs ' + cls }, ...kids.slice(0, 1), icon('p_' + hero, 'sq'), ...kids.slice(1));
  function drawVersus(c) {
    const F = c.vs.F, mine = c.H[seat][1];
    put(over, h('div', { class: 'dg-card' }, h('h2', null, 'Versus'), h('div', { class: 'dg-pic', style: { backgroundImage: `url(${asset(`assets/dreadgate/s_${MAPS[c.map].id}.webp`)})` } }, h('span', null, h('b', null, mapName(c.map)), `${DIFFS[c.df].name}. Everyone defends their own copy of the map`)),
      h('div', { class: 'dg-full' }, h('h3', null, 'How it works'), h('p', null, `Hold your own gate and spend gold to send monsters at the others. Every pack you send also pays you a little gold after each wave. ${c.vs.teams ? 'The last team with a gate standing wins.' : 'The last gate standing wins.'}`)),
      h('div', { class: 'dg-full' }, h('h3', null, 'Players'), F.map((f, i) => vsRow(i === vsMe ? 'now' : '', HERO_IDS[f[0]], null, h('span', null, h('b', { style: { color: COLORS[i % COLORS.length] } }, all[i].name), h('small', null, HEROES[HERO_IDS[f[0]]].name + (c.vs.teams ? `, ${teamOf(f[5])}` : ''))), h('em', null, all[i].bot ? 'Bot' : f[6] ? 'Ready' : 'Choosing')))),
      mine ? h('p', null, `Waiting for the others… ${c.pt}`) : h('div', { class: 'row center' }, btn('Choose your hero', () => { told = true; drawOver(); }, 'primary big'))));
  }
  function drawVersusEnd(d) {
    const me = d.list.find(x => x.seat === vsMe), top = d.list[0], pack = d.list.filter(x => x.by?.seat === vsMe).pop(), hurt = !d.win && me.by && me.by.seat !== vsMe, many = p => `${PACKS[p][1]} ${MOBS[PACKS[p][0]].name}s`;
    put(over, h('div', { class: 'dg-card end ' + (d.win ? 'win' : 'lose') }, h('h2', null, d.win ? 'Last gate standing' : d.teams ? `${teamOf(top.side)} wins` : `${top.name} wins`), h('p', null, `Versus, ${mapName(d.map)}, ${DIFFS[d.diff].name}. ${d.wave} waves.`),
      h('div', { class: 'dg-full' }, d.list.map((x, i) => vsRow(x.seat === vsMe ? 'now' : '', x.hero, h('strong', null, String(i + 1)), h('span', null, h('b', { style: { color: COLORS[x.seat % COLORS.length] } }, x.name), h('small', null, (x.fell ? `Fell on wave ${x.fell}` : `Won with ${x.lives} gate health`) + (d.teams ? `, ${teamOf(x.side)}` : ''))), h('em', null, `${x.sent} sent`)))),
      pack ? h('p', null, `Your ${many(pack.by.pack)} on wave ${pack.fell} broke ${pack.name}'s gate.`) : hurt ? h('p', null, `${all[me.by.seat].name}'s ${many(me.by.pack)} broke your gate on wave ${me.fell}.`) : null, endBtns('Rematch')));
  }
  // ---------- the trader ----------
  function drawTrader(c) {
    const shut = () => { trader = false; drawOver(); }, w = c.w;
    put(over, h('div', { class: 'dg-card' }, h('h2', null, 'A trader stops by'), h('p', null, `He leaves when the next wave starts. You have ${c.me.g} gold.`),
      h('div', { class: 'dg-wares' }, c.tr[0].map((id, i) => { const [n, what, , rar, pic] = WARES[WARE_IDS[id]], cost = warePrice(WARE_IDS[id], w), by = c.tr[1][i], top = WARE_IDS[id] === 'tale' && c.H[seat][6] >= 12; return h('button', { class: 'dg-item r' + rar, disabled: by || top || c.me.g < cost ? '' : null, onclick: () => send({ buy: i }) }, gearIcon(pic), h('div', null, h('b', null, n), h('small', null, top ? 'Your hero is already at the top level' : what)), h('em', null, by ? by - 1 === seat ? 'Yours' : 'Sold' : String(cost))); })),
      h('div', { class: 'row center' }, btn('Leave', shut, 'big'))));
  }
  // ---------- the monster book ----------
  const pages = [...MOB_IDS.filter(k => !MOBS[k].boss), ...RUSH];
  const openPage = k => { page = k; showCard('page'); };
  const eyes = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { eyes.unobserve(e.target); put(e.target, mobIcon(e.target.dataset.k)); } }, { root: over, rootMargin: '300px' });   // a picture loads when its page comes into view
  function drawBook() {
    const n = pages.filter(k => met[k]).length; eyes.disconnect();
    put(over, h('div', { class: 'dg-card' }, h('h2', null, 'Monster book'), h('p', null, `${n} of ${pages.length} found. Kill enough of one kind and your towers get better at killing it.`),
      h('div', { class: 'dg-book' }, pages.map(k => { const i = h('i'); i.dataset.k = k; eyes.observe(i); return h('button', { class: 'dg-beast' + (MOBS[k].boss ? ' boss' : '') + (met[k] ? kills[k] >= bookNeed(k) ? ' full' : '' : ' lock'), disabled: met[k] ? null : '', onclick: () => openPage(k) }, i, met[k] ? MOBS[k].name.replace(/^The /, '') : 'Unknown', met[k] ? h('em', null, (kills[k] || 0).toLocaleString('en-CA')) : null); })),
      h('div', { class: 'row center' }, btn('Done', () => showCard(''), 'primary big'))));
  }
  const pct = v => Math.round(v * 100) + '%';
  function advice(k) {
    const m = MOBS[k], a = m.arm || 0, w = m.ward || 0, good = m.dry ? a > w ? ['storm', 'Storm and other magic'] : ['bolt', 'Bolt Towers and other steel'] : a >= 0.15 && w >= 0.15 ? ['plague', 'Plague goes through its armour and its wards'] : a >= 0.15 ? [m.hot ? 'storm' : 'pyre', 'Fire, storm and other magic'] : w >= 0.15 ? ['bolt', 'Bolt Towers and other steel'] : m.fly ? ['raven', 'Ravens hit flyers twice as hard'] : m.sp >= 75 ? ['frost', 'Slow it with frost, and hold it with a Crypt'] : ['pyre', 'Nothing special. Any tower will do'];
    const bad = [a >= 0.1 ? ['bolt', `Steel loses ${pct(a)}`] : null, w >= 0.1 ? ['pyre', `Fire, frost and storm lose ${pct(w)}`] : null, m.dry ? ['plague', 'Poison loses 65%'] : null, m.fly ? ['crypt', 'Skeletons and heroes can\'t hold it'] : null, m.hot ? ['pyre', 'It never burns'] : null, m.cold ? ['frost', 'Cold doesn\'t slow it'] : null].filter(Boolean);
    return [good, bad.sort((x, y) => (x[0] === good[0]) - (y[0] === good[0])).slice(0, 2)];
  }
  const bigMob = k => { const im = img('m_' + k), c = CUT[k] || [1, 0, 0, 1, 1]; if (!im) { setTimeout(() => { if (card === 'page' && page === k) { seen.over = ''; drawOver(); } }, 300); return null; } const a = im.naturalWidth / 4 / im.naturalHeight, [, x, y, cw, ch] = c, z = Math.min(300 / (cw * a), 186 / ch); return h('span', { style: { display: 'block', width: cw * a * z + 'px', height: ch * z + 'px', background: `url(${asset(`assets/dreadgate/m_${k}.webp`)}) ${-x * a * z}px ${-y * z}px / ${a * z * 4}px ${z}px no-repeat` } }); };
  function drawPage() {
    const k = page, m = MOBS[k], n = kills[k] || 0, need = bookNeed(k), [good, bad] = advice(k), list = pages.filter(q => met[q]), nx = list[(list.indexOf(k) + 1) % list.length], row = (t, a, b) => h('div', { class: 'dg-line' }, icon(TSPR(t, 2), 'tw'), h('span', null, h('b', null, a), h('small', null, b)));
    put(over, h('div', { class: 'dg-card' }, h('h2', null, m.name), h('p', null, `Page ${pages.indexOf(k) + 1} of ${pages.length}`), h('div', { class: 'dg-big' }, bigMob(k)), h('div', { class: 'dg-facts' }, line('Health', String(Math.round(m.hp))), line('Hits for', String(m.dmg || 0)), line('Gold', String(m.gold))), m.info ? h('p', null, m.info + '.') : null,
      h('div', { class: 'dg-full' }, row(good[0], 'Best against it', good[1]), bad.map(b => row(b[0], 'Weak against it', b[1]))),
      h('div', { class: 'dg-full' }, h('h3', null, `${n.toLocaleString('en-CA')} killed`), h('div', { class: 'dg-meter' }, h('i', { style: { width: Math.min(100, n / need * 100) + '%' } })), h('p', null, n >= need ? `Your towers do ${pct(BOOK_PLUS)} more to it, for good.` : `At ${need}: your towers do ${pct(BOOK_PLUS)} more to it, for good.`)),
      h('div', { class: 'row center' }, btn(cur.ph === 'heroes' ? 'Back' : 'Close', () => { if (cur.ph === 'heroes') showCard('book'); else showCard(''); }, 'big'), list.length > 1 && met[k] ? btn('Next page', () => { page = nx; drawOver(); }, 'big') : null)));
  }
  // ---------- the story ----------
  const actOf = i => ACTS.filter(a => i >= a[1]).pop(), partOf = i => `Act ${actOf(i)[0]}, part ${i - actOf(i)[1] + 1}`, mapOf = i => MAPS.findIndex(m => m.id === CHAPTERS[i].map), pic = i => ({ backgroundImage: `url(${asset(`assets/dreadgate/s_${CHAPTERS[i].map}.webp`)})` });
  const reached = () => { let i = 0; while (i < CHAPTERS.length - 1 && save.story?.[i] & 1) i++; return i; }, bossName = i => MOBS[MAPS[mapOf(i)].boss].name.replace(/^The /, 'the '), goalsOf = i => [GOALS.hold()[0], ...CHAPTERS[i].goals.map(([k, v]) => GOALS[k](v)[0])], goalText = i => [GOALS.hold()[1](bossName(i)), ...CHAPTERS[i].goals.map(([k, v]) => GOALS[k](v)[1])];
  const starRow = (on, a, b, em, dim) => h('div', { class: 'dg-line st' + (dim ? ' dim' : '') }, h('span', { class: 'dg-stars' }, on ? '★' : '☆'), h('span', null, h('b', null, a), h('small', null, b)), em ? h('em', null, em) : null);
  function drawRoad(c) {
    const at = reached(), N = CHAPTERS.length, X = i => i % 2 ? 72 : 30, Y = i => 632 - i * 64, seg = (a, b, col) => { const p = []; for (let i = a; i <= b; i++) p.push(`${X(i)},${Y(i) / 7.1}`); return `<polyline points="${p.join(' ')}" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="9 8" vector-effect="non-scaling-stroke"/>`; };
    const road = h('div', { class: 'dg-road' }, h('span', { html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${seg(at, N - 1, '#5b4b38')}${seg(0, at, '#d9b45b')}</svg>` }), ACTS.map(([n, i]) => h('span', { class: 'dg-act', style: { top: Y(i) + (i % 2 ? -8 : 44) - (n > 1 ? 0 : 20) + 'px' } }, `Act ${n}`)),
      CHAPTERS.map((q, i) => { const sv = save.story?.[i] || 0; return h('button', { class: 'dg-chap' + (i === at ? ' now' : ''), disabled: i > at || !ctx.host ? '' : null, style: { left: X(i) + '%', top: Y(i) - 14 + 'px' }, onclick: () => { look = i; drawOver(); } }, h('i', { style: pic(i) }), mapName(mapOf(i)), i <= at && sv ? h('span', { class: 'dg-stars' }, '★'.repeat(bits(sv)) + '☆'.repeat(3 - bits(sv))) : null); }));
    put(over, h('div', { class: 'dg-card' }, h('h2', null, 'The Long Night'), h('p', null, `${DIFFS[c.df].name}. Each chapter gives up to 3 stars for the skill tree.`), road, ctx.host ? h('div', { class: 'row center' }, btn('Lobby', () => ctx.lobby(), 'big'), btn(mapName(mapOf(at)), () => { look = at; drawOver(); }, 'primary big')) : h('p', null, 'The host picks the chapter')));
    if (tops['The Long Night'] == null) over.firstChild.scrollTop = Math.max(0, road.offsetTop + Y(at) - over.clientHeight * 0.55);
  }
  function drawChapter() {
    const i = look, q = CHAPTERS[i], sv = save.story?.[i] || 0, a = goalsOf(i), b = goalText(i);
    put(over, h('div', { class: 'dg-card' }, h('p', { class: 'dg-kick' }, partOf(i)), h('h2', null, mapName(mapOf(i))), h('div', { class: 'dg-pic tall', style: pic(i) }), h('div', { class: 'dg-tale' }, icon('p_' + q.who, 'big'), h('div', null, h('b', null, HEROES[q.who].name), h('p', null, q.text))),
      h('div', { class: 'dg-full' }, h('h3', null, 'Three stars'), a.map((x, j) => starRow(sv >> j & 1, x, b[j]))), h('div', { class: 'row center' }, btn('Back', () => { look = -1; drawOver(); }, 'big'), btn('Begin', () => send({ chapter: i }), 'primary big'))));
  }
  function drawChapterEnd(d) {
    const i = d.ch, q = CHAPTERS[i], n = d.goals.filter(Boolean).length, L = d.log, K = L.kinds, a = goalsOf(i), more = d.win && i < CHAPTERS.length - 1, nx = more ? i + 1 : i;
    const how = ([k, v]) => ({ full: `${d.lives} left at the end`, early: L.leak ? `First one got in on wave ${L.leak}` : 'Nobody got in at all', hero: L.fell ? `${L.fell} ${L.fell === 1 ? 'fall' : 'falls'}` : 'Nobody fell', kinds: `You built ${Object.keys(K).length}`, no: K[v] ? `You built ${K[v]}` : 'You built none', magic: `You built ${(K.pyre || 0) + (K.frost || 0) + (K.storm || 0) + (K.soul || 0) + (K.knell || 0) + (K.mirror || 0) || 'none'}`, steel: `You built ${(K.bolt || 0) + (K.crypt || 0) + (K.gibbet || 0) + (K.mortar || 0) + (K.raven || 0) || 'none'}`, few: `You had ${L.max} at most`, links: `You had ${L.links} at once`, call: `You called ${d.early || 'none'}`, boss: L.boss ? `It took ${Math.round(L.boss)} seconds` : 'It never fell' })[k];
    if (!d.win) { drawFallen(d, 'The gate has fallen', h('p', null, 'The goals count once you hold the gate.'), ctx.host ? [btn('Map', () => { sailTo = -1; ctx.again(); }, 'big'), btn('Try again', () => { sailTo = i; ctx.again(); }, 'primary big'), treeBtn()] : [treeBtn(), h('p', { class: 'muted' }, 'Waiting for the host')]); return; }
    put(over, h('div', { class: 'dg-card end ' + (d.win ? 'win' : 'lose') }, h('h2', null, d.win ? i === CHAPTERS.length - 1 ? 'Morning comes' : `${mapName(d.map)} is held` : 'The gate has fallen'), d.win ? h('div', { class: 'dg-stars big' }, '★'.repeat(n) + '☆'.repeat(3 - n)) : h('p', null, `${partOf(i)}. You reached wave ${d.wave}.`),
      h('div', { class: 'dg-full' }, a.map((x, j) => starRow(d.goals[j], x, j ? how(q.goals[j - 1]) : d.win ? `You beat ${bossName(i)}` : `${MOBS[MAPS[d.map].boss].name} still stands`, d.goals[j] ? 'Done' : 'Missed', !d.goals[j]))),
      more ? h('div', { class: 'dg-pic', style: pic(nx) }, h('span', null, h('b', null, `Next: ${mapName(mapOf(nx))}`), q.on)) : null,
      d.win && !more ? h('p', null, 'The bell is quiet, and the ten gates still stand. Every chapter is open if you want the stars you missed.') : null,
      d.won ? h('p', null, `${d.won} new ${d.won === 1 ? 'star' : 'stars'} for the skill tree.${d.win && n < 3 ? ' Come back any time for the rest.' : ''}`) : null,
      ctx.host ? h('div', { class: 'row center' }, btn('Map', () => { sailTo = -1; ctx.again(); }, 'big'), treeBtn(), btn(more ? 'Go on' : d.win ? 'Play it again' : 'Try again', () => { sailTo = nx; ctx.again(); }, 'primary big')) : h('p', { class: 'muted' }, 'Waiting for the host')));
  }
  const dayRow = day => { const days = save.daily?.days || {}, l = []; let d = day; for (let i = 0; i < 7; i++) { l.unshift(d); d = dayBefore(d); } return h('div', { class: 'dg-days' }, l.map(x => h('span', { class: x === day ? 'now' : '' }, 'SMTWTFS'[new Date(Math.floor(x / 10000), Math.floor(x / 100) % 100 - 1, x % 100).getDay()], h('b', null, days[x] != null ? '✓' : x === day ? '?' : '·')))); };
  function drawDaily(c) {
    const D = dailyOf(c.day), sv = save.daily ||= { days: {} }, tried = sv.tried === c.day, n = streakOf(sv.days, c.day), mine = c.H[seat], H = HEROES[D.hero];
    const go = count => { if (count) { sv.tried = c.day; sv.live = 1; } else sv.live = 0; store(save); preloadSounds([...SOUNDS, 'music'].map(s => 'dg-' + s)); send({ ready: 1 }); };
    put(over, h('div', { class: 'dg-card daily' }, h('h2', null, 'Daily run'), h('p', null, `${dayText(c.day)}. ${coop ? 'Your whole room plays it as one team. ' : 'The same run for everyone. '}One try counts.`), h('div', { class: 'dg-pic', style: { backgroundImage: `url(${asset(`assets/dreadgate/s_${D.map}.webp`)})` } }, icon('p_' + D.hero, 'pt'), h('span', null, h('b', null, MAPS[c.map].name), `You play the ${H.name}, on ${DIFFS[D.diff].name}`)),
      h('div', { class: 'dg-full' }, h('h3', null, 'Today\'s rules'), D.rules.map(r => h('div', { class: 'dg-line rule ' + RULES[r][2] }, h('span', null, h('b', null, RULES[r][0]), h('small', null, RULES[r][1])))), h('div', { class: 'dg-line rule bad' }, h('span', null, h('b', null, `No ${TOWERS[D.ban].name}`), h('small', null, 'It can\'t be built today')), icon(TSPR(D.ban, 2), 'tw'))),
      h('div', { class: 'dg-full' }, h('h3', null, n ? `${n} ${n === 1 ? 'day' : 'days'} in a row` : 'The last seven days'), dayRow(c.day)), h('p', null, sv.days[c.day] != null ? `Today's score: ${sv.days[c.day].toLocaleString('en-CA')}. Play again for practice.` : tried ? 'You have had today\'s try. This one is practice.' : 'No skill tree and no gear, so it is fair for everyone.'),
      mine[1] ? h('p', null, `Waiting for the others… ${c.pt}`) : h('div', { class: 'row center' }, btn('Practise', () => go(false), tried ? 'primary big' : 'big'), tried ? null : btn('Start the run', () => go(true), 'primary big'))));
  }
  function drawDailyEnd(d) {
    const D = dailyOf(d.day), s = d.score, n = streakOf(save.daily?.days || {}, d.day), date = dayText(d.day).split(', ')[1], url = location.protocol === 'file:' ? '' : '\n' + location.origin + location.pathname, big = v => v.toLocaleString('en-CA');
    const text = `Dreadgate daily, ${date}\n${MAPS[d.map].name}, ${HEROES[D.hero].name}, ${DIFFS[d.diff].name}${d.coop ? `, team of ${d.table.length}` : ''}\n${d.win ? `Held all ${WAVES} waves, ${d.lives} gate health` : `Fell on wave ${d.wave}`}\n${big(s.sum)} points. Beat that.`;
    const copy = () => navigator.clipboard?.writeText(text + url).then(() => say('Copied. Paste it anywhere', 'ok'), () => say('Could not copy it. Hold the text to select it'));
    put(over, h('div', { class: 'dg-card end daily ' + (d.win ? 'win' : 'lose') }, h('h2', null, d.win ? 'The gate holds' : 'The gate has fallen'), h('p', null, d.counted ? `Daily run, ${date}. ${n} ${n === 1 ? 'day' : 'days'} in a row.` : `Practice. ${save.daily?.days[d.day] != null ? `Your score today is ${big(save.daily.days[d.day])}.` : ''}`), h('div', { class: 'dg-stars big' }, big(s.sum)),
      h('div', { class: 'dg-full' }, [['Waves held', s.w, SCORE.wave], ['Gate health left', s.l, SCORE.life], ['Waves called early', s.e, SCORE.early]].map(([a, v, x]) => h('div', { class: 'dg-line rule' }, h('span', null, h('b', null, a), h('small', null, `${v} × ${x}`)), h('em', null, big(v * x))))),
      d.counted ? h('div', { class: 'dg-share' }, text) : null, h('div', { class: 'row center' }, d.counted ? btn('Copy result', copy, 'primary big') : null, ctx.host ? btn('Practise', () => ctx.again(), 'big') : null, ctx.host ? btn('Lobby', () => ctx.lobby(), 'ghost') : null)));
  }

  // ---------- frames from the host ----------
  function update(s) {
    if (!alive) return;
    if (s.ph === 'heroes') { cur = s; if (!sent && s.ch !== -1) { sent = true; if (!s.day && HEROES[save.hero]) send({ hero: save.hero }); } drawOver(); return; }
    if (s.tr && !cur?.tr) trader = true;
    pace.got(); prev = cur?.E ? cur : null; if (prev) { prev.em = new Map(); for (let i = 0; i < prev.E.length; i += 8) prev.em.set(prev.E[i], [prev.E[i + 2], prev.E[i + 3]]); prev.sm = new Map(); for (let i = 0; i < prev.S.length; i += 7) prev.sm.set(prev.S[i], [prev.S[i + 2], prev.S[i + 3]]); }
    for (let i = 1; i < s.E.length; i += 8) if (!met[MOB_IDS[s.E[i]]]) { met[MOB_IDS[s.E[i]]] = 1; dirty = true; }
    if (s.T) { towers = s.T; xp = s.xp || []; } cur = s; if (lay && !live()) lay = null; if (s.map !== lastMap) { lastMap = s.map; for (const [k] of MAPS[s.map].mobs) img('m_' + k); img('m_' + MAPS[s.map].boss); UNIT.forEach(img); if (!s.day) img('gear'); if (MAPS[s.map].id === 'bloom') img('bloom'); for (const k of TOWER_IDS) img(TSPR(k, 1)); }
    if (!byId.size) for (let i = 0; i < s.E.length; i += 8) byId.set(s.E[i], { k: s.E[i + 1], x: s.E[i + 2], y: s.E[i + 3] });
    if (s.pa) aim = false; events(s.ev); drawTop(); drawPause(); drawSide(); drawPanel(); drawOver();
  }
  raf = requestAnimationFrame(frame);
  return { update, destroy() { alive = false; if (dirty) store(save); eyes.disconnect(); cancelAnimationFrame(raf); ro.disconnect(); lifted.disconnect(); window.removeEventListener('keydown', kd); document.removeEventListener('visibilitychange', away); clearTimeout(noteT); clearInterval(tuner); endHold(); music?.stop(); }, _dbg: () => ({ cur, towers, S, Z, music }) };
}
