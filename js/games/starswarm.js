// Star Swarm: a co-op arcade space shooter for 1-6 on the real-time engine (js/rt.js).
// Three sectors of three waves and a boss each; clear one to unlock the next. Power-ups, perks between waves,
// four ships with their own abilities, combos, and a daily challenge and endless loop for replays.
// The host runs everything here; starswarm-view.js draws it, starswarm-save.js keeps each device's progress.
import { mountSwarm } from './starswarm-view.js';
import { load, shipsFor, today, MEDALS } from './starswarm-save.js';

export const W = 720, H = 1280, PY0 = H - 360, PY1 = H - 70;   // a tall field that fills a phone held upright   // playfield; ships fly in the bottom band
export const SHIPS = {
  vanguard: { name: 'Vanguard', speed: 900, fire: 0.16, dmg: 1, ab: 'nova', abName: 'Nova', info: 'Balanced. Nova blasts everything on screen and wipes out enemy fire.' },
  striker: { name: 'Striker', speed: 960, fire: 0.115, dmg: 0.8, twin: true, ab: 'over', abName: 'Overcharge', info: 'Twin cannons, fast trigger. Overcharge triples fire rate for 5 seconds.' },
  bulwark: { name: 'Bulwark', speed: 720, fire: 0.19, dmg: 1.35, shield: 1, ab: 'aegis', abName: 'Aegis', info: 'Heavy hitter with a spare shield. Aegis makes you untouchable and bounces bullets back for 6 seconds.' },
  phantom: { name: 'Phantom', speed: 1150, fire: 0.15, dmg: 1, ab: 'phase', abName: 'Phase', info: 'Fastest ship. Phase lets bullets pass through you and doubles your damage for 4 seconds.' },
};
export const SHIP_IDS = Object.keys(SHIPS);
// enemies: hit points, points, hit radius, how often they shoot (per second, before the sector's multiplier)
export const T = {
  squid: { hp: 1, pts: 30, r: 26, fire: 0.06 }, crab: { hp: 2, pts: 50, r: 30, fire: 0.07 }, beetle: { hp: 3, pts: 80, r: 30, fire: 0.11 },
  saucer: { hp: 10, pts: 500, r: 50, extra: 1 },
  drone: { hp: 2, pts: 80, r: 28, fire: 0.03 }, turret: { hp: 9, pts: 220, r: 38, armor: 1 }, blob: { hp: 4, pts: 100, r: 32, fire: 0.025 }, mini: { hp: 1, pts: 40, r: 18 },
  rock: { hp: 6, pts: 60, r: 42, extra: 1 },
  charger: { hp: 3, pts: 120, r: 28, fire: 0.015 }, sweeper: { hp: 7, pts: 240, r: 34 }, cloaker: { hp: 4, pts: 180, r: 28 }, spawner: { hp: 16, pts: 450, r: 42 },
  queen: { boss: 1, hp: 700, pts: 6000, r: 125 }, leviathan: { boss: 1, hp: 1050, pts: 9000, r: 120 }, overmind: { boss: 1, hp: 1500, pts: 14000, r: 135 },
};
export const TYPE_IDS = Object.keys(T);
export const POWERS = ['spread', 'rapid', 'laser', 'shield', 'homing', 'slow', 'drone', 'bomb'];
export const PERKS = {
  dmg: ['Hollow Points', '+20% damage'], rate: ['Hair Trigger', '+15% fire rate'], shield: ['Hull Plating', '+1 max shield, refilled now'],
  crit: ['Lucky Shot', '+12% chance of a ×2.5 critical hit'], pierce: ['Piercing Rounds', 'Shots go through 1 more enemy'],
  magnet: ['Tractor Beam', 'Pull power-ups to you from further away'], dur: ['Long Burn', 'Power-ups last 40% longer'],
  charge: ['Capacitor', 'Ability charges 35% faster'], twin: ['Side Guns', '+2 angled shots'], ricochet: ['Ricochet', 'Kills fire a shard at the next enemy'],
  life: ['Lifeline', '+1 team life'], start: ['Hot Start', 'Start every wave with a random weapon'], speed: ['Afterburner', '+15% speed'],
  vamp: ['Scavenger', 'Every 30 kills gives back a shield'],
};
const PERK_MAX = { life: 9, shield: 3 };
export const MODS = {
  glass: ['Glass Cannon', 'Double damage, but one hit and you\'re down. Score ×2.', 2],
  storm: ['Bullet Storm', 'Enemies fire twice as much. Score ×1.5.', 1.5],
  swarm: ['The Swarm', 'Bigger waves. Score ×1.3.', 1.3],
  giants: ['Giants', 'Bosses have double health and are worth triple.', 1.2],
  bare: ['Bare Metal', 'No power-ups drop, but you get 2 perks every break. Score ×1.4.', 1.4],
  speed: ['Overclocked', 'Everything moves 25% faster. Score ×1.5.', 1.5],
};
export const SECTORS = [
  { name: 'Outer Rim', boss: 'queen', bspd: 280, fire: 1.5, bk: 0, cap: 60, waves: [
    { rows: ['squid', 'crab', 'crab', 'beetle'], cols: 8, move: 'march', dive: 0.08 },
    { rows: ['squid', 'squid', 'crab', 'beetle', 'beetle'], cols: 8, move: 'march', dive: 0.2, saucer: 1, aim: 0.4 },
    { rows: ['squid', 'crab', 'beetle', 'crab', 'beetle'], cols: 9, move: 'march', dive: 0.32, saucer: 2, fast: 1.35, aim: 0.6 }] },
  { name: 'Frozen Belt', boss: 'leviathan', bspd: 340, fire: 2.2, bk: 1, cap: 90, waves: [
    { rows: ['drone', 'blob', 'drone'], cols: 8, top: [['turret', 3]], move: 'sine', dive: 0.3, rocks: 0.45 },
    { rows: ['blob', 'drone', 'blob'], cols: 8, top: [['turret', 4]], move: 'sine', dive: 0.42, rocks: 0.7, saucer: 1 },
    { rows: ['drone', 'blob', 'drone', 'blob'], cols: 9, top: [['turret', 5]], move: 'sine', dive: 0.55, rocks: 1, saucer: 1, fast: 1.2 }] },
  { name: 'Crimson Core', boss: 'overmind', bspd: 390, fire: 2.6, bk: 2, cap: 130, waves: [
    { rows: ['charger', 'cloaker', 'charger'], cols: 8, top: [['sweeper', 3]], move: 'sine2' },
    { rows: ['cloaker', 'charger', 'cloaker'], cols: 8, top: [['sweeper', 3], ['spawner', 2]], move: 'sine2', saucer: 1 },
    { rows: ['charger', 'cloaker', 'charger', 'cloaker'], cols: 9, top: [['sweeper', 4], ['spawner', 2]], move: 'sine2', saucer: 1, fast: 1.2 }] },
];
const rnd = n => Math.floor(Math.random() * n);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- setup ----------
function newPlayer(st, seat, pl) {
  return { seat, name: pl.name, bot: pl.bot, level: pl.level || 2, ship: pl.bot ? botShip(pl.level || 2) : 'vanguard', ready: !!pl.bot,
    x: W * (seat + 1) / (st.p.length + 1), y: H - 150, tx: null, ty: null, alive: true, respawnAt: 0, inv: 0, shield: 0,
    w: {}, until: {}, perks: {}, offer: null, picked: true, fireCd: 0.3, homeCd: 0, droneCd: 0, abCd: 0, charge: 0.3, abUntil: 0, abSeen: 0,
    score: 0, kc: 0, mult: 1, kills: 0, hit: false, bossHit: false, got: {}, medals: {}, up: pl.bot ? botUp(pl.level || 2) : null, cleared: 3, vampK: 0, novaKills: -1 };
}
const botShip = lv => lv >= 3 ? SHIP_IDS[rnd(4)] : ['vanguard', 'striker'][rnd(2)];
const botUp = lv => { const n = Math.max(0, lv - 2); return { dmg: n, rate: n, shield: Math.min(3, n), dur: n, charge: n, life: 0 }; };

function setup(p, o = {}) {
  let mode = o.mode || 'campaign', start = clamp(+o.start || 1, 1, 3) - 1, note = '';
  let cleared = 3;
  try { if (typeof localStorage !== 'undefined' && !o.sim) cleared = load().cleared; } catch { }
  if (mode === 'endless' && cleared < 3) { mode = 'campaign'; note = 'Endless unlocks after you beat Sector 3.'; }
  if (mode !== 'campaign') start = 0;
  if (start > cleared) { note = `Sector ${start + 1} is locked: clear Sector ${start} first.`; start = cleared; }
  const date = today(), seedRng = mulberry(mode === 'daily' ? date : (Math.random() * 1e9) | 0);
  const mod = mode === 'daily' ? Object.keys(MODS)[Math.floor(seedRng() * Object.keys(MODS).length)] : null;
  const st = { p, mode, mod, date, note, sector: start, wave: 0, loop: 0, t: 0, phase: 'hangar', pt: 25, lives: 3, events: [], nextId: 1,
    E: [], B: [], S: [], C: [], Z: [], later: [], boss: null, form: { x: 0, y: 0, dir: 1, top: 0 }, spawnQ: [], slowUntil: 0, shake: 0,
    rng: seedRng, done: null, cleared: 0, startSector: start, waveT: 0, saucers: 0, bossT: 0, P: [] };
  st.P = p.map((pl, i) => newPlayer(st, i, pl));
  return st;
}
const diff = st => (1 + 0.35 * st.loop) * (st.mod === 'speed' ? 1.25 : 1);
const nAlive = st => st.P.filter(q => q.alive).length;
const team = st => 1 + 0.45 * (st.p.length - 1);   // co-op: tougher enemies for more ships

function beginRun(st) {
  const extra = Math.max(0, ...st.P.map(q => q.up?.life || 0));
  st.lives = st.mod === 'glass' ? Math.max(1, st.p.length) : 3 + Math.floor(st.p.length / 2) + extra;
  for (const q of st.P) {
    q.ship ||= 'vanguard';
    q.shield = st.mod === 'glass' ? 0 : (q.up?.shield || 0) + (SHIPS[q.ship].shield || 0);
  }
  st.secScore = st.P.map(q => q.score);
  toPhase(st, 'intro', 2.6);
}
function toPhase(st, ph, dur) { st.phase = ph; st.pt = dur; }

// ---------- waves ----------
function spawnWave(st) {
  const sec = SECTORS[st.sector], wv = sec.waves[st.wave], swarm = st.mod === 'swarm' ? 1 : 0;
  const cols = wv.cols + swarm * 2, rows = [...wv.rows, ...(swarm ? [wv.rows[0]] : [])];
  const shape = ['grid', 'v', 'wedge', 'holes'][Math.floor(st.rng() * 4)];
  const sx = Math.min(74, (W - 90) / cols), x0 = W / 2 - (cols - 1) / 2 * sx, top = (wv.top ? 190 : 120);
  const slots = [];
  rows.forEach((k, r) => { for (let c = 0; c < cols; c++) {
    if (shape === 'holes' && st.rng() < 0.15) continue;
    const off = shape === 'v' ? Math.abs(c - (cols - 1) / 2) * 12 : shape === 'wedge' ? ((cols - 1) / 2 - Math.abs(c - (cols - 1) / 2)) * 12 : 0;
    slots.push({ k, sx: x0 + c * sx, sy: top + r * 66 + off });
  } });
  for (const [k, n] of wv.top || []) for (let i = 0; i < n; i++) slots.push({ k, sx: W * (i + 1) / (n + 1) + (k === 'spawner' ? 60 : 0), sy: k === 'spawner' ? 120 : 105 });
  const side = st.rng() < 0.5 ? -1 : 1;
  slots.forEach((s, i) => st.spawnQ.push({ at: st.t + 0.25 + i * 0.055, k: s.k, sx: s.sx, sy: s.sy, from: i % 2 ? side : -side }));
  st.form = { x: 0, y: 0, dir: 1, top: 0 }; st.waveT = 0; st.saucers = 0; st.total = slots.length;
  for (const q of st.P) { q.hit = false; if (q.perks.start) giveWeapon(st, q, ['spread', 'rapid', 'laser', 'homing'][rnd(4)]); }
}
function makeEnemy(st, k, x, y, extra = {}) {
  const t = T[k], elite = !t.boss && !t.extra && k !== 'mini' && Math.random() < 0.06;
  const hp = Math.ceil(t.hp * (t.boss ? 1 : 1 + 0.5 * st.sector) * team(st) * diff(st) * (elite ? 2 : 1)) * (t.boss && st.mod === 'giants' ? 2 : 1);
  const e = { id: st.nextId++, k, x, y, hp, max: hp, r: t.r * (elite ? 1.15 : 1), mode: 'form', sx: x, sy: y, t: 0, cd: 1 + Math.random() * 4, elite, flash: 0, ...extra };
  st.E.push(e); return e;
}
function stepSpawns(st) {
  for (let i = st.spawnQ.length - 1; i >= 0; i--) {
    const s = st.spawnQ[i]; if (s.at > st.t) continue;
    st.spawnQ.splice(i, 1);
    const sx = s.from < 0 ? -60 : W + 60, sy = 260 + Math.random() * 120;
    makeEnemy(st, s.k, sx, sy, { mode: 'enter', sx: s.sx, sy: s.sy, e0: [sx, sy], e1: [W / 2 - s.from * 200, 600], et: 0 });
  }
}
const slotPos = (st, e) => [e.sx + st.form.x, e.sy + st.form.y];
function stepFormation(st, dt, sp) {
  const sec = SECTORS[st.sector], wv = sec.waves[st.wave] || sec.waves[2], f = st.form;
  const inForm = st.E.filter(e => e.mode === 'form' && !T[e.k].extra && e.k !== 'mini');
  if (wv.move === 'march') {
    const left = Math.min(...inForm.map(e => e.sx), W / 2), right = Math.max(...inForm.map(e => e.sx), W / 2);
    const frac = inForm.length / Math.max(1, st.total);
    const speed = (36 + 150 * (1 - frac)) * (wv.fast || 1) * sp;
    f.x += f.dir * speed * dt;
    if (left + f.x < 50 && f.dir < 0) { f.dir = 1; f.y = Math.min(f.y + 14, 230); }
    if (right + f.x > W - 50 && f.dir > 0) { f.dir = -1; f.y = Math.min(f.y + 14, 230); }
  } else {
    f.top += dt * sp * (wv.fast || 1);
    const left = Math.min(...inForm.map(e => e.sx), W / 2), right = Math.max(...inForm.map(e => e.sx), W / 2);
    const slack = Math.max(20, Math.min(left - 50, W - 50 - right));
    f.x = Math.sin(f.top * (wv.move === 'sine2' ? 0.9 : 0.6)) * slack;
    f.y = wv.move === 'sine2' ? Math.sin(f.top * 1.8) * 22 + 20 : Math.sin(f.top * 1.2) * 14;
  }
}

// ---------- shooting ----------
function bullet(st, x, y, vx, vy, k = SECTORS[st.sector].bk, r = 9, extra) {
  if (st.B.length > SECTORS[st.sector].cap * (st.mod === 'storm' ? 1.6 : 1) * (st.boss ? 1.6 : 1)) return;
  st.B.push({ x, y, vx, vy, k, r, ...extra });
}
const target = (st, x, y) => { const live = st.P.filter(q => q.alive); return live.length ? live.reduce((a, q) => d2(q.x, q.y, x, y) < d2(a.x, a.y, x, y) ? q : a) : null; };
const randTarget = st => { const live = st.P.filter(q => q.alive); return live.length ? live[rnd(live.length)] : null; };
function aimed(st, x, y, speed, spread = 0, k, r) {
  const q = randTarget(st); const a = q ? Math.atan2(q.y - y, q.x - x) : Math.PI / 2;
  bullet(st, x, y, Math.cos(a + spread) * speed, Math.sin(a + spread) * speed, k, r);
}
function fan(st, x, y, n, arc, speed, center = Math.PI / 2, k, r) {
  for (let i = 0; i < n; i++) { const a = center + (n > 1 ? (i / (n - 1) - 0.5) * arc : 0); bullet(st, x, y, Math.cos(a) * speed, Math.sin(a) * speed, k, r); }
}
function ring(st, x, y, n, speed, off = 0, k, r) { for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; bullet(st, x, y, Math.cos(a) * speed, Math.sin(a) * speed, k, r); } }

const pmult = (q, k) => 1 + (q.perks[k] || 0) * ({ dmg: 0.2, rate: 0.15, dur: 0.4, charge: 0.35, speed: 0.15 }[k] || 0);
function shipStats(st, q) {
  const s = SHIPS[q.ship], over = q.ship === 'striker' && q.abUntil > st.t, ph = q.ship === 'phantom' && q.abUntil > st.t;
  const rateMul = pmult(q, 'rate') * (1 + 0.06 * (q.up?.rate || 0)) * (q.w.rapid ? [1, 1.3, 1.55, 1.8][q.w.rapid] : 1) * (over ? 3 : 1);
  const dmg = s.dmg * pmult(q, 'dmg') * (1 + 0.08 * (q.up?.dmg || 0)) * (ph ? 2 : 1) * (st.mod === 'glass' ? 2 : 1);
  return { interval: s.fire / rateMul * (q.w.laser ? 0.7 : 1), dmg, speed: s.speed * pmult(q, 'speed') * (ph ? 1.4 : 1) };
}
function fire(st, q, ss) {
  const each = [1, 0.75, 0.6, 0.5][q.w.spread || 0];   // more spread shots, each a bit weaker
  const base = q.w.laser ? { k: 1, pierce: 99, dmg: ss.dmg * (0.4 + 0.12 * q.w.laser) * each } : { k: 0, pierce: q.perks.pierce || 0, dmg: ss.dmg * each };
  const n = q.w.spread ? [1, 3, 5, 7][q.w.spread] : 1, arc = q.w.spread ? 0.12 * (n - 1) : 0;
  const xs = SHIPS[q.ship].twin ? [-11, 11] : [0];
  for (const ox of xs) for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) * arc : 0);
    st.S.push({ x: q.x + ox, y: q.y - 34, vx: Math.cos(a) * 1400, vy: Math.sin(a) * 1400, o: q.seat, ...base, hit: [] });
  }
  if (q.perks.twin) for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (0.2 + 0.06 * q.perks.twin); st.S.push({ x: q.x + s * 16, y: q.y - 20, vx: Math.cos(a) * 1300, vy: Math.sin(a) * 1300, o: q.seat, k: 0, pierce: 0, dmg: ss.dmg * 0.7, hit: [] }); }
}
function giveWeapon(st, q, w) {
  const dur = 12 * pmult(q, 'dur') * (1 + 0.1 * (q.up?.dur || 0));
  if (['spread', 'rapid', 'laser', 'homing'].includes(w)) {
    q.w[w] = Math.min(3, (q.w[w] || 0) + 1); q.until[w] = st.t + dur;
    if (q.w[w] === 3) q.medals.max = 1;
  } else if (w === 'shield') { if (st.mod === 'glass') q.score += 250; else q.shield = Math.min(2 + (q.perks.shield || 0), q.shield + 1); }
  else if (w === 'drone') q.until.drone = Math.max(q.until.drone || 0, st.t) + dur * 1.25;
  else if (w === 'slow') st.slowUntil = st.t + 6;
  else if (w === 'bomb') { clearBullets(st, q.x, q.y); blast(st, q, 12, 'bomb'); }
  q.got[w] = 1; if (Object.keys(q.got).length >= 8) q.medals.collect = 1;
}
function clearBullets(st, x, y) { for (const b of st.B) st.events.push(['c', Math.round(b.x), Math.round(b.y)]); st.B = []; st.events.push(['w', Math.round(x), Math.round(y)]); }
function blast(st, q, dmg, why) {
  const before = q.kills;
  for (const e of [...st.E]) if (e.y > -40 && e.y < H && !(e.k === 'cloaker' && e.cloak)) hurt(st, e, dmg, q, true);
  if (st.boss && !st.boss.entering) hurtBoss(st, dmg * 1.2, q);
  if (why === 'nova' && q.kills - before >= 6) q.medals.nova = 1;
}

// ---------- damage ----------
function hurt(st, e, dmg, q, area) {
  if (e.dead) return;
  if (T[e.k].armor && !area && dmg < 99) dmg *= 0.55;
  e.hp -= dmg; e.flash = 0.08;
  if (e.hp <= 0) kill(st, e, q);
}
function kill(st, e, q) {
  e.dead = true; st.E.splice(st.E.indexOf(e), 1);
  const t = T[e.k], big = e.k === 'saucer' || e.k === 'spawner' || e.k === 'turret' || e.elite;
  st.events.push(['x', Math.round(e.x), Math.round(e.y), big ? 3 : e.k === 'mini' ? 1 : 2, TYPE_IDS.indexOf(e.k)]);
  if (e.k === 'blob') for (const s of [-1, 1]) makeEnemy(st, 'mini', e.x + s * 14, e.y, { mode: 'free', vx: s * (140 + rnd(60)), vy: 60 + rnd(60) });
  if (q) {
    q.kills++; q.kc++; q.mult = Math.min(8, 1 + Math.floor(q.kc / 10)); if (q.mult >= 8) q.medals.combo = 1; if (q.kills >= 300) q.medals.kills = 1;
    const pts = Math.round(t.pts * (e.elite ? 3 : 1) * q.mult * (MODS[st.mod]?.[2] || 1) * (1 + 0.5 * st.loop));
    q.score += pts; if (pts >= 150) st.events.push(['k', Math.round(e.x), Math.round(e.y), pts, q.seat]);
    q.charge = Math.min(1, q.charge + 0.035 * pmult(q, 'charge') * (1 + 0.1 * (q.up?.charge || 0)));
    if (q.perks.vamp && ++q.vampK >= 30 / q.perks.vamp) { q.vampK = 0; q.shield = Math.min(2 + (q.perks.shield || 0), q.shield + 1); }
    if (q.perks.ricochet) { const n = st.E.filter(o => !o.dead && !o.cloak).sort((a, b) => d2(a.x, a.y, e.x, e.y) - d2(b.x, b.y, e.x, e.y))[0];
      if (n) { const a = Math.atan2(n.y - e.y, n.x - e.x); for (let i = 0; i < q.perks.ricochet; i++) st.S.push({ x: e.x, y: e.y, vx: Math.cos(a + i * 0.15) * 1200, vy: Math.sin(a + i * 0.15) * 1200, o: q.seat, k: 3, pierce: 0, dmg: 1, hit: [e.id] }); } }
  }
  const chance = e.k === 'saucer' || e.elite ? 1 : e.k === 'turret' || e.k === 'spawner' ? 0.3 : 0.065;
  if (st.mod !== 'bare' && Math.random() < chance) dropCapsule(st, e.x, e.y);
}
function dropCapsule(st, x, y, kind) {
  const w = kind ?? (() => { const r = Math.random(); return r < 0.17 ? 'spread' : r < 0.34 ? 'rapid' : r < 0.48 ? 'laser' : r < 0.62 ? 'shield' : r < 0.75 ? 'homing' : r < 0.84 ? 'slow' : r < 0.94 ? 'drone' : 'bomb'; })();
  st.C.push({ id: st.nextId++, w, x: clamp(x, 40, W - 40), y, vy: 130, t: 0 });
}
function hurtBoss(st, dmg, q) {
  const b = st.boss; if (!b || b.entering || b.dead) return;
  b.hp -= dmg; b.flash = 0.06;
  if (q) { q.score += Math.round(dmg * 4 * (MODS[st.mod]?.[2] || 1)); q.charge = Math.min(1, q.charge + 0.0015 * dmg * pmult(q, 'charge')); }
  if (b.hp <= 0) bossDown(st, q);
}
function bossDown(st, q) {
  const b = st.boss; b.dead = true; b.hp = 0;
  st.events.push(['X', Math.round(b.x), Math.round(b.y)]); st.shake = 1.2;
  const pts = Math.round(T[b.k].pts * (st.mod === 'giants' ? 3 : 1) * (1 + 0.5 * st.loop));
  for (const p of st.P) { p.score += Math.round(pts / st.p.length); if (!p.bossHit) p.medals.bossclean = 1; if (st.t - st.bossT < 45) p.medals.fast = 1; }
  if (q) st.events.push(['k', Math.round(b.x), Math.round(b.y), pts, q.seat]);
  for (let i = 0; i < 4; i++) dropCapsule(st, b.x - 150 + i * 100, b.y);
  st.B = []; st.Z = [];
  for (const e of [...st.E]) kill(st, e, null);
  toPhase(st, 'sclear', 4.5);
}
function hitPlayer(st, q, why) {
  if (!q.alive || q.inv > st.t) return;
  const ab = q.abUntil > st.t && (q.ship === 'bulwark' || q.ship === 'phantom');
  if (ab) return;
  q.hit = true; q.bossHit = q.bossHit || !!st.boss; q.kc = 0; q.mult = 1;
  if (st.dbg) { const k = (st.boss ? st.boss.k : 'wave' + st.sector) + ':' + why; st.dbg[k] = (st.dbg[k] || 0) + 1; }
  if (q.shield > 0) { q.shield--; q.inv = st.t + 1.2; st.events.push(['s', q.seat]); return; }
  q.alive = false; q.inv = 0; st.events.push(['d', q.seat, Math.round(q.x), Math.round(q.y)]); st.shake = 0.5;
  for (const w of ['spread', 'rapid', 'laser', 'homing']) if (q.w[w]) q.w[w] = Math.max(0, q.w[w] - 1);
  if (st.lives > 0) { st.lives--; q.respawnAt = st.t + 1.6; } else q.respawnAt = Infinity;
}

// ---------- enemy behaviour ----------
function stepEnemies(st, dt, sp) {
  const sec = SECTORS[st.sector], wv = sec.waves[st.wave] || sec.waves[2], storm = st.mod === 'storm' ? 2 : 1;
  const bspd = sec.bspd * sp, fireMul = sec.fire * storm * (1 + 0.25 * st.loop) * (st.phase === 'wave' ? 1 : 0);
  const live = st.E.filter(e => e.mode === 'form').length;
  const thin = Math.sqrt(Math.max(1, live) / 24);   // fewer shooters left: each shoots a bit more often, but the total drops
  for (const e of [...st.E]) {
    if (e.dead) continue;
    e.t += dt; e.flash = Math.max(0, e.flash - dt);
    const [fx, fy] = slotPos(st, e);
    if (e.mode === 'enter') {
      e.et += dt / 1.3 * sp; const u = Math.min(1, e.et), a = 1 - u;
      e.x = a * a * e.e0[0] + 2 * a * u * e.e1[0] + u * u * fx; e.y = a * a * e.e0[1] + 2 * a * u * e.e1[1] + u * u * fy;
      if (u >= 1) e.mode = 'form';
      continue;
    }
    if (e.mode === 'form') {
      e.x = fx; e.y = fy;
      const t = T[e.k];
      if (t.fire && Math.random() < t.fire * fireMul / thin * dt) {
        if (st.sector === 0 && Math.random() > (wv.aim || 0.15)) bullet(st, e.x, e.y + 20, 0, bspd * 0.9); else aimed(st, e.x, e.y + 20, bspd);
      }
      // dives (Outer Rim crabs and beetles from wave 2, Frozen Belt drones)
      if (wv.dive && (st.sector === 0 ? e.k !== 'squid' : e.k === 'drone') && Math.random() < wv.dive * dt / Math.max(4, live * 0.5)) {
        const q = randTarget(st); if (q) { e.mode = 'dive'; e.tx = q.x; e.ph = Math.random() * 6; e.shot = false; }
      }
      e.cd -= dt * sp;
      if (e.cd <= 0) special(st, e, bspd, fireMul);
      continue;
    }
    if (e.mode === 'dive') {
      e.y += 360 * sp * dt; e.ph += dt * 3;
      e.x += (clamp(e.tx - e.x, -1, 1) * 160 + Math.sin(e.ph) * 200) * dt * sp;
      if (!e.shot && e.y > 480) { e.shot = true; if (fireMul) aimed(st, e.x, e.y + 20, bspd * 1.1); if (st.sector === 1 && fireMul) { aimed(st, e.x, e.y, bspd, 0.25); aimed(st, e.x, e.y, bspd, -0.25); } }
      if (e.y > H + 60) { e.y = -60; e.x = fx; e.mode = 'return'; }
      continue;
    }
    if (e.mode === 'return') {
      const dx = fx - e.x, dy = fy - e.y, d = Math.hypot(dx, dy), v = 420 * sp * dt;
      if (d <= v) { e.mode = 'form'; e.x = fx; e.y = fy; } else { e.x += dx / d * v; e.y += dy / d * v; }
      continue;
    }
    if (e.mode === 'tele') { e.x = e.free ? e.x : fx; e.y = e.free ? e.y : fy; e.tt -= dt * sp; if (e.tt <= 0) e.mode = 'charge'; continue; }
    if (e.mode === 'charge') {
      e.x += e.vx * dt * sp; e.y += e.vy * dt * sp;
      if (e.y > H + 60 || e.x < -80 || e.x > W + 80 || e.y < -120) { if (e.free) { st.E.splice(st.E.indexOf(e), 1); e.dead = true; } else { e.y = -60; e.x = fx; e.mode = 'return'; } }
      continue;
    }
    if (e.mode === 'free') {   // split blobs bounce around the upper half; rocks and saucers fly through
      e.x += e.vx * dt * sp; e.y += e.vy * dt * sp; if (e.spin != null) e.spin += dt * e.vs;
      if (e.k === 'mini') { if (e.x < 30 || e.x > W - 30) e.vx = -e.vx; if (e.y > 720 && e.vy > 0) e.vy = -e.vy; if (e.y < 110 && e.vy < 0) e.vy = -e.vy; if (Math.random() < 0.02 * fireMul * dt * 10) aimed(st, e.x, e.y, bspd * 0.9); }
      if (e.k === 'saucer' && (e.x < -120 || e.x > W + 120)) { st.E.splice(st.E.indexOf(e), 1); e.dead = true; }
      if (e.k === 'rock' && e.y > H + 80) { st.E.splice(st.E.indexOf(e), 1); e.dead = true; }
    }
  }
}
// per-type moves on a cooldown: chargers lunge, sweepers fire beams, turrets spray shards, cloakers burst, spawners hatch
function special(st, e, bspd, fireMul) {
  const k = e.k, d = diff(st);
  if (!fireMul) { e.cd = 1; return; }
  if (k === 'charger') {
    const q = randTarget(st); if (!q) { e.cd = 2; return; }
    const a = Math.atan2(q.y - e.y, q.x - e.x); e.mode = 'tele'; e.tt = 0.7; e.vx = Math.cos(a) * 820; e.vy = Math.sin(a) * 820; e.cd = (3 + Math.random() * 4) / d;
  } else if (k === 'sweeper') {
    st.Z.push({ id: st.nextId++, o: e.id, x: e.x, y: e.y + 30, w: 46, tele: 1.0, on: 0.75, t: 0 }); e.cd = (6.5 + Math.random() * 3) / d;
  } else if (k === 'turret') {
    const q = target(st, e.x, e.y), a = q ? Math.atan2(q.y - e.y, q.x - e.x) : Math.PI / 2;
    fan(st, e.x, e.y + 30, st.wave >= 1 ? 5 : 3, 0.7, bspd * 0.95, a, 1, 10); e.cd = (2.8 + Math.random()) / d;
  } else if (k === 'cloaker') {
    e.cloak = !e.cloak; e.cd = e.cloak ? 2 : 2.6;
    if (!e.cloak) for (let i = 0; i < 3; i++) st.later.push({ at: st.t + i * 0.16, fn: () => { if (!e.dead) aimed(st, e.x, e.y + 20, bspd * 1.05, 0, 2, 9); } });
  } else if (k === 'spawner') {
    if (st.E.filter(o => o.k === 'charger').length < 14) { const c = makeEnemy(st, 'charger', e.x, e.y + 40, { mode: 'free', vx: 0, vy: 0, free: true }); const q = randTarget(st); if (q) { const a = Math.atan2(q.y - c.y, q.x - c.x); c.mode = 'tele'; c.tt = 0.6; c.vx = Math.cos(a) * 700; c.vy = Math.sin(a) * 700; } }
    e.cd = (5 + Math.random() * 2) / d;
  } else e.cd = 3;
}
function stepBeams(st, dt, sp) {
  for (let i = st.Z.length - 1; i >= 0; i--) {
    const z = st.Z[i]; z.t += dt * sp;
    const owner = z.o === 'boss' ? st.boss : st.E.find(e => e.id === z.o);
    if (!owner || owner.dead) { st.Z.splice(i, 1); continue; }
    if (z.track && (!z.lock || z.t < z.lock)) { z.x = owner.x; z.y = owner.y + (z.dy || 30); }   // the maw locks on just before it fires else if (z.o !== 'boss') { z.x = owner.x; z.y = owner.y + 30; }
    if (z.sweep) z.a = z.a0 + (z.a1 - z.a0) * clamp((z.t - z.tele) / z.on, 0, 1);
    if (z.t > z.tele + z.on) { st.Z.splice(i, 1); continue; }
    if (z.t > z.tele) for (const q of st.P) {
      if (!q.alive) continue;
      if (z.sweep) {   // a rotating beam: distance from the ship to the beam's line
        const dx = Math.cos(z.a), dy = Math.sin(z.a), px = q.x - z.x, py = q.y - z.y, along = px * dx + py * dy;
        if (along > 0 && Math.abs(px * dy - py * dx) < z.w / 2 + 10) hitPlayer(st, q, 'beam');
      } else if (Math.abs(q.x - z.x) < z.w / 2 + 10 && q.y > z.y) hitPlayer(st, q, 'beam');
    }
  }
}

// ---------- bosses ----------
function startBoss(st) {
  const k = SECTORS[st.sector].boss;
  const b = makeEnemy(st, k, W / 2, -320, {}); st.E.splice(st.E.indexOf(b), 1);
  b.hp = b.max = Math.ceil(T[k].hp * team(st) * 1.15 * diff(st) * (st.mod === 'giants' ? 2 : 1));
  Object.assign(b, { entering: true, pat: 0, patT: 2, sub: 0, ang: 0, phase: 0, flash: 0 });
  st.boss = b; st.bossT = st.t;
}
function stepBoss(st, dt, sp) {
  const b = st.boss; if (!b || b.dead) return;
  b.t += dt; b.flash = Math.max(0, b.flash - dt);
  const ty = b.k === 'leviathan' ? 250 : 240;
  if (b.entering) { b.y += (ty - b.y) * Math.min(1, dt * 1.6); if (Math.abs(b.y - ty) < 4) b.entering = false; return; }
  const frac = b.hp / b.max, bs = SECTORS[st.sector].bspd * sp, d = diff(st);
  const rage = frac < 0.5, rage3 = b.k === 'overmind' ? (frac < 0.66 ? 1 : 0) + (frac < 0.33 ? 1 : 0) : rage ? 1 : 0;
  if (rage3 !== b.phase) { b.phase = rage3; st.events.push(['bp', b.phase]); st.shake = 0.6; for (let i = 0; i < 2; i++) dropCapsule(st, b.x - 60 + i * 120, b.y + 60); }
  const spd = (1 + 0.25 * b.phase) * sp;
  if (b.k === 'queen') b.x = W / 2 + Math.sin(b.t * 0.45 * spd) * (W / 2 - 150);
  else if (b.k === 'leviathan') { if (!(b.hold > st.t)) b.x += (clamp((target(st, b.x, b.y)?.x ?? W / 2), 170, W - 170) - b.x) * Math.min(1, dt * 0.35 * spd); }
  else { b.x = W / 2 + Math.sin(b.t * 0.5 * spd) * (W / 2 - 160); b.y = ty + Math.sin(b.t * 1.0 * spd) * 30; }
  b.patT -= dt * spd * d;
  const mouth = [b.x, b.y + (b.k === 'queen' ? 40 : 110)];
  // patterns run as little scripts: each step fires and sets how long until the next one
  if (b.patT <= 0) {
    const P = BOSS_PATTERNS[b.k], list = P[Math.min(b.phase, P.length - 1)];
    const name = list[b.pat % list.length];
    b.patT = PATTERN_FN[name](st, b, mouth, bs) || 2; b.sub++;
    if (b.sub >= (PATTERN_REPS[name] || 1)) { b.sub = 0; b.pat++; }
  }
  if (b.spiral > 0) { b.spiral -= dt; b.ang += dt * (b.k === 'overmind' ? 2.6 : 3.4) * (b.spin || 1); if ((b.sp = (b.sp || 0) + dt) > 0.07) { b.sp = 0; for (let i = 0; i < (b.k === 'overmind' ? 3 : 2); i++) { const a = b.ang + i * Math.PI * 2 / (b.k === 'overmind' ? 3 : 2); bullet(st, mouth[0], mouth[1], Math.cos(a) * bs * 0.8, Math.sin(a) * bs * 0.8, 4, 9); } } }
}
const BOSS_PATTERNS = {
  queen: [['fan', 'aim', 'summon', 'fan', 'rain'], ['spiral', 'fan', 'summon', 'aim', 'rain', 'spiral']],
  leviathan: [['burst', 'wall', 'aim', 'maw', 'rocks'], ['burst', 'maw', 'wall', 'burst', 'rocks', 'maw']],
  overmind: [['spiral', 'aim', 'orbs', 'ring'], ['orbs', 'sweep', 'spiral', 'ring', 'summon3'], ['sweep', 'spiral', 'orbs', 'summon3', 'ring', 'sweep']],
};
const PATTERN_REPS = { fan: 3, aim: 4, burst: 2, ring: 3, rain: 1 };
const PATTERN_FN = {
  fan: (st, b, m, bs) => { fan(st, m[0], m[1], 7 + b.phase * 2, 1.4, bs * 0.8, Math.PI / 2 + Math.sin(b.t) * 0.3, 0, 10); return b.sub === 2 ? 1.6 : 0.5; },
  aim: (st, b, m, bs) => { aimed(st, m[0] - 60 + rnd(120), m[1], bs * 1.1, 0, b.k === 'overmind' ? 2 : 0, 9); return b.sub === 3 ? 1.4 : 0.26; },
  summon: (st, b) => { for (let i = 0; i < 4 + b.phase * 2; i++) { const e = makeEnemy(st, 'squid', b.x - 150 + i * 60, b.y + 60, {}); e.mode = 'dive'; e.tx = randTarget(st)?.x ?? W / 2; e.ph = i; e.shot = false; e.sx = e.x; e.sy = -200; } return 2.2; },
  rain: (st, b, m, bs) => { for (let i = 0; i < 14; i++) st.later.push({ at: st.t + i * 0.09, fn: () => bullet(st, 60 + Math.random() * (W - 120), -10, 0, bs * 0.9, 0, 9) }); return 2.2; },
  spiral: (st, b) => { b.spiral = 2.6; b.spin = b.spin === 1 ? -1 : 1; return 3.2; },
  burst: (st, b, m, bs) => { ring(st, m[0], m[1], 16 + 4 * b.phase, bs * 0.8, b.sub * 0.2, 1, 10); return b.sub === 1 ? 1.7 : 0.6; },
  wall: (st, b, m, bs) => { const gap = 90 + Math.random() * (W - 180); for (let row = 0; row < 2; row++) for (let x = 30; x < W; x += 60) if (Math.abs(x - gap) > 95) st.later.push({ at: st.t + row * 0.6, fn: () => bullet(st, x, -20, 0, bs * 0.55, 3, 26) }); return 2.6; },
  maw: (st, b) => { st.Z.push({ id: st.nextId++, o: 'boss', track: true, lock: 0.7, dy: 140, x: b.x, y: b.y + 140, w: 100, tele: 1.15, on: 1.1, t: 0 }); b.hold = st.t + 2.3; return 2.8; },
  rocks: (st, b) => { for (let i = 0; i < 3 + b.phase * 2; i++) makeEnemy(st, 'rock', 80 + Math.random() * (W - 160), -60 - i * 90, { mode: 'free', vx: -40 + rnd(80), vy: 170 + rnd(60), spin: 0, vs: -2 + Math.random() * 4 }); return 1.6; },
  ring: (st, b, m, bs) => { ring(st, m[0], m[1], 20, bs * 0.7, b.sub * 0.16, 2, 9); return b.sub === 2 ? 1.4 : 0.45; },
  orbs: (st, b, m, bs) => { for (let i = 0; i < 3 + b.phase; i++) bullet(st, m[0] - 80 + i * 60, m[1], -100 + i * 70, bs * 0.4, 5, 14, { home: 1, life: 6 }); return 2.2; },
  sweep: (st, b) => { const from = Math.random() < 0.5; st.Z.push({ id: st.nextId++, o: 'boss', track: true, dy: 110, sweep: true, a0: from ? 0.35 : Math.PI - 0.35, a1: from ? Math.PI - 0.35 : 0.35, a: from ? 0.35 : Math.PI - 0.35, x: b.x, y: b.y + 110, w: 40, tele: 1.0, on: 2.2, t: 0 }); return 3.4; },
  summon3: (st, b) => { for (let i = 0; i < 2 + b.phase; i++) { const k = i % 2 ? 'cloaker' : 'charger'; makeEnemy(st, k, b.x - 120 + i * 80, b.y + 80, { mode: 'free', vx: 0, vy: 0, free: k === 'charger' }); } return 2; },
};

// ---------- the main step ----------
function step(st, dt) {
  if (st.done) return;
  st.t += dt; st.events = []; st.later ||= [];
  st.shake = Math.max(0, st.shake - dt);
  const sp = (st.slowUntil > st.t ? 0.45 : 1) * (st.mod === 'speed' ? 1.25 : 1);
  st.pt -= dt;
  // scheduled shots
  for (let i = st.later.length - 1; i >= 0; i--) if (st.later[i].at <= st.t) { const f = st.later[i].fn; st.later.splice(i, 1); if (st.phase === 'wave' || st.phase === 'boss') f(); }
  phaseStep(st);
  // players
  for (const q of st.P) {
    if (!q.ship) continue;   // still in the hangar
    if (!q.alive) { if (q.respawnAt <= st.t && st.phase !== 'over') { q.alive = true; q.inv = st.t + 2; q.x = W / 2; q.y = H - 140; q.charge = Math.max(q.charge, 0.3); } continue; }
    const ss = shipStats(st, q);
    if (q.tx != null) { const dx = q.tx - q.x, dy = q.ty - q.y, d = Math.hypot(dx, dy), v = ss.speed * dt; if (d <= v) { q.x = q.tx; q.y = q.ty; } else { q.x += dx / d * v; q.y += dy / d * v; } }
    q.x = clamp(q.x, 30, W - 30); q.y = clamp(q.y, PY0, PY1);
    for (const w of ['spread', 'rapid', 'laser', 'homing']) if (q.w[w] && q.until[w] < st.t) q.w[w] = 0;
    const shooting = st.phase === 'wave' || st.phase === 'boss' || st.phase === 'warn';
    if (shooting) {
      q.fireCd -= dt; if (q.fireCd <= 0) { fire(st, q, ss); q.fireCd += ss.interval; if (q.fireCd < 0) q.fireCd = 0; }
      if (q.w.homing) { q.homeCd -= dt; if (q.homeCd <= 0) { q.homeCd = [0, 0.7, 0.5, 0.36][q.w.homing]; for (const s of q.w.homing > 1 ? [-1, 1] : [Math.random() < 0.5 ? -1 : 1]) st.S.push({ x: q.x + s * 22, y: q.y - 10, vx: s * 260, vy: -650, o: q.seat, k: 2, home: 1, pierce: 0, dmg: 1.2 * ss.dmg, hit: [], life: 2.2 }); } }
      if (q.until.drone > st.t) { q.droneCd -= dt; if (q.droneCd <= 0) { q.droneCd = 0.22; st.S.push({ x: q.x + 64, y: q.y - 20, vx: 0, vy: -1350, o: q.seat, k: 0, pierce: 0, dmg: 0.8 * ss.dmg, hit: [] }); } }
      q.charge = Math.min(1, q.charge + dt * 0.008);
    } else q.fireCd = Math.min(q.fireCd, 0.2);
    // Aegis bounces enemy bullets back up as your own shots
    if (q.ship === 'bulwark' && q.abUntil > st.t) for (let i = st.B.length - 1; i >= 0; i--) { const b = st.B[i]; if (d2(b.x, b.y, q.x, q.y) < 85 * 85) { st.B.splice(i, 1); st.S.push({ x: b.x, y: b.y, vx: -b.vx * 0.3, vy: -Math.abs(b.vy) - 700, o: q.seat, k: 3, pierce: 0, dmg: 1.5 * ss.dmg, hit: [] }); } }
  }
  if (st.phase === 'wave' || st.phase === 'boss' || st.phase === 'warn' || st.phase === 'sclear' || st.phase === 'clear') {
    stepSpawns(st); stepFormation(st, dt, sp); stepEnemies(st, dt, sp); stepBoss(st, dt, sp); stepBeams(st, dt, sp);
    if (st.phase === 'wave') hazards(st, dt, sp);
  }
  // player shots: move in two half-steps so fast shots can't skip over enemies
  for (let i = st.S.length - 1; i >= 0; i--) {
    const s = st.S[i]; let gone = false;
    if (s.home) { s.life -= dt; const e = nearestEnemy(st, s.x, s.y); const tx = e ? e.x : s.x, ty = e ? e.y : -100; const a = Math.atan2(ty - s.y, tx - s.x), cur = Math.atan2(s.vy, s.vx); let da = ((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI; da = clamp(da, -7 * dt, 7 * dt); const v = Math.min(1100, Math.hypot(s.vx, s.vy) + 900 * dt); s.vx = Math.cos(cur + da) * v; s.vy = Math.sin(cur + da) * v; if (s.life <= 0) gone = true; }
    for (let h = 0; h < 2 && !gone; h++) {
      s.x += s.vx * dt / 2; s.y += s.vy * dt / 2;
      if (s.y < -40 || s.x < -40 || s.x > W + 40 || s.y > H + 40) { gone = true; break; }
      const q = st.P[s.o];
      const b = st.boss;
      if (b && !b.entering && !b.dead && d2(s.x, s.y, b.x, b.y + 30) < T[b.k].r ** 2) { hurtBoss(st, s.dmg * crit(q, st), q); if (Math.random() < 0.3) st.events.push(['h', Math.round(s.x), Math.round(s.y)]); gone = true; break; }
      for (const e of st.E) {
        if (e.dead || (e.k === 'cloaker' && e.cloak) || s.hit.includes(e.id) || e.mode === 'enter' && e.et < 0.3) continue;
        if (Math.abs(e.x - s.x) < e.r + 8 && Math.abs(e.y - s.y) < e.r + 14 && d2(e.x, e.y, s.x, s.y) < (e.r + 8) ** 2) {
          s.hit.push(e.id); hurt(st, e, s.dmg * crit(q, st) * (s.k === 1 && T[e.k].armor ? 1.8 : 1), q);
          if (st.events.length < 60 && Math.random() < 0.5) st.events.push(['h', Math.round(s.x), Math.round(s.y)]);
          if (s.pierce-- <= 0) { gone = true; break; }
        }
      }
    }
    if (gone) st.S.splice(i, 1);
  }
  // enemy bullets
  for (let i = st.B.length - 1; i >= 0; i--) {
    const b = st.B[i];
    if (b.home) { b.life -= dt; const q = target(st, b.x, b.y); if (q) { const a = Math.atan2(q.y - b.y, q.x - b.x), cur = Math.atan2(b.vy, b.vx); let da = ((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI; da = clamp(da, -1.6 * dt, 1.6 * dt); const v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(cur + da) * v; b.vy = Math.sin(cur + da) * v; } if (b.life <= 0) { st.B.splice(i, 1); continue; } }
    b.x += b.vx * dt * sp; b.y += b.vy * dt * sp;
    if (b.y > H + 40 || b.y < -60 || b.x < -40 || b.x > W + 40) { st.B.splice(i, 1); continue; }
    for (const q of st.P) if (q.alive && Math.abs(q.x - b.x) < b.r + 16 && Math.abs(q.y - b.y) < b.r + 16 && d2(q.x, q.y, b.x, b.y) < (b.r + 13) ** 2) {
      if (q.ship === 'phantom' && q.abUntil > st.t) continue;
      hitPlayer(st, q, 'bullet'); st.B.splice(i, 1); break;
    }
  }
  // bodies: divers, chargers, rocks and split blobs hurt on contact
  for (const e of [...st.E]) {
    if (e.dead || e.mode === 'form' || e.mode === 'enter' || e.mode === 'return' || e.mode === 'tele') continue;
    for (const q of st.P) if (q.alive && d2(q.x, q.y, e.x, e.y) < (e.r * 0.8 + 16) ** 2) {
      const guarded = q.abUntil > st.t && (q.ship === 'phantom' || q.ship === 'bulwark');
      if (q.inv > st.t || guarded) { if (guarded) hurt(st, e, 99, q, true); continue; }
      hitPlayer(st, q, 'body'); hurt(st, e, e.k === 'charger' ? 99 : 3, null, true); break;
    }
  }
  // capsules
  for (let i = st.C.length - 1; i >= 0; i--) {
    const c = st.C[i]; c.t += dt; c.y += c.vy * dt;
    for (const q of st.P) {
      if (!q.alive) continue;
      const reach = 60 + 90 * (q.perks.magnet || 0), dd = d2(q.x, q.y, c.x, c.y);
      if (q.perks.magnet && dd < reach * reach * 2.5) { const d = Math.sqrt(dd) || 1; c.x += (q.x - c.x) / d * 420 * dt; c.y += (q.y - c.y) / d * 420 * dt; }
      if (dd < 55 * 55) { st.C.splice(i, 1); giveWeapon(st, q, c.w); st.events.push(['p', q.seat, POWERS.indexOf(c.w), Math.round(c.x), Math.round(c.y)]); break; }
    }
    if (c.y > H + 40) st.C.splice(i, 1);
  }
  for (const q of st.P) { const n = Object.values(q.perks).reduce((a, b) => a + b, 0); if (n >= 6) q.medals.perks = 1; }
}
const crit = (q, st) => q && q.perks.crit && Math.random() < 0.12 * q.perks.crit ? 2.5 : 1;
function nearestEnemy(st, x, y) {
  let best = null, bd = 1e12;
  if (st.boss && !st.boss.dead && !st.boss.entering) { best = st.boss; bd = d2(x, y, st.boss.x, st.boss.y) * 0.6; }
  for (const e of st.E) { if (e.dead || e.cloak || e.y < 0) continue; const d = d2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
function hazards(st, dt, sp) {
  const wv = SECTORS[st.sector].waves[st.wave]; st.waveT += dt;
  if (wv.rocks && Math.random() < wv.rocks * dt * 0.5 * sp) makeEnemy(st, 'rock', 60 + Math.random() * (W - 120), -60, { mode: 'free', vx: -50 + rnd(100), vy: 140 + rnd(80), spin: 0, vs: -2 + Math.random() * 4 });
  if (wv.saucer && st.saucers < wv.saucer && st.waveT > 7 + st.saucers * 11) {
    st.saucers++; const from = Math.random() < 0.5 ? -1 : 1;
    makeEnemy(st, 'saucer', from < 0 ? -90 : W + 90, 70, { mode: 'free', vx: from < 0 ? 190 : -190, vy: 0 });
  }
}
function phaseStep(st) {
  const ph = st.phase;
  // game over: nobody flying and no lives left
  if ((ph === 'wave' || ph === 'boss' || ph === 'warn') && st.P.every(q => !q.alive && q.respawnAt === Infinity)) return finish(st, false);
  if (ph === 'hangar') {
    if (st.P.every(q => q.ready) || st.pt <= 0) beginRun(st);
    return;
  }
  if (ph === 'intro' && st.pt <= 0) { toPhase(st, 'wave', 0); spawnWave(st); for (const q of st.P) if (!q.alive && q.respawnAt === Infinity) { q.respawnAt = st.t; } return; }
  if (ph === 'wave') {
    const left = st.spawnQ.length + st.E.filter(e => !T[e.k].extra).length;
    if (!left && st.waveT > 1) {
      for (const q of st.P) { q.score += 500 * (st.sector + 1); if (!q.hit) { q.score += 1000; q.medals.clean = 1; st.events.push(['nohit', q.seat]); } }
      toPhase(st, 'clear', 1.8);
    }
    return;
  }
  if (ph === 'clear' && st.pt <= 0) {
    if (st.wave < 2) offerPerks(st, 'wave'); else { toPhase(st, 'warn', 2.8); st.E = st.E.filter(e => e.k !== 'saucer'); }
    return;
  }
  if (ph === 'perk') {
    if (st.P.every(q => q.picked) || st.pt <= 0) {
      for (const q of st.P) if (!q.picked) pickPerk(st, q, 0);
      if (st.afterPerk === 'wave') { st.wave++; toPhase(st, 'wavein', 1.4); }
      else { toPhase(st, 'intro', 2.6); }
    }
    return;
  }
  if (ph === 'wavein' && st.pt <= 0) { toPhase(st, 'wave', 0); spawnWave(st); for (const q of st.P) if (!q.alive && q.respawnAt === Infinity) q.respawnAt = st.t; return; }
  if (ph === 'warn' && st.pt <= 0) { toPhase(st, 'boss', 0); startBoss(st); return; }
  if (ph === 'sclear' && st.pt <= 0) {
    st.cleared = Math.max(st.cleared, st.sector + 1);
    for (const q of st.P) if (st.loop === 0) q.medals['s' + (st.sector + 1)] = 1;
    st.boss = null; st.E = []; st.B = []; st.Z = [];
    if (st.sector === 2 && st.mode !== 'endless') return finish(st, true);
    if (st.sector === 2) { st.loop++; st.sector = 0; if (st.loop >= 1) for (const q of st.P) q.medals.loop2 = 1; } else st.sector++;
    st.wave = 0; st.secScore = st.P.map(q => q.score);
    offerPerks(st, 'sector');
  }
}
function offerPerks(st, after) {
  st.afterPerk = after;
  for (const q of st.P) {
    const pool = Object.keys(PERKS).filter(k => (q.perks[k] || 0) < (PERK_MAX[k] || 3) && !(k === 'life' && st.lives >= 5));
    const offer = [];
    while (offer.length < 3 && pool.length) { const k = pool.splice(Math.floor(st.rng() * pool.length), 1)[0]; if (k === 'life' && st.rng() < 0.5) continue; offer.push(k); }
    q.offer = offer; q.picked = false; q.picks = st.mod === 'bare' ? 2 : 1;
  }
  toPhase(st, 'perk', 14);
}
function pickPerk(st, q, i) {
  const k = q.offer?.[i]; if (!k) { q.picked = true; return; }
  q.perks[k] = (q.perks[k] || 0) + 1;
  if (k === 'life') st.lives++;
  if (k === 'shield') q.shield = Math.min(2 + q.perks.shield, q.shield + 1);
  q.offer.splice(i, 1);
  if (--q.picks <= 0 || !q.offer.length) { q.picked = true; q.offer = null; }
}
function finish(st, win) {
  toPhase(st, 'over', 0);
  const table = st.P.map(q => ({ seat: q.seat, name: q.name, score: q.score, kills: q.kills, ship: q.ship, medals: Object.keys(q.medals).filter(m => MEDALS[m]) })).sort((a, b) => b.score - a.score);
  st.done = { w: [table[0].seat], table, win, cleared: st.cleared, mode: st.mode, mod: st.mod, date: st.date, loop: st.loop, sector: st.sector };
}
function retry(st) {
  // back to the start of the sector you fell in, with the score you had when you got there
  st.done = null; st.E = []; st.B = []; st.S = []; st.C = []; st.Z = []; st.boss = null; st.spawnQ = []; st.later = [];
  st.P.forEach((q, i) => { q.score = st.secScore?.[i] ?? 0; q.alive = true; q.inv = st.t + 2; q.respawnAt = 0; q.kc = 0; q.mult = 1; q.w = {}; q.until = {}; q.x = W * (i + 1) / (st.P.length + 1); q.y = H - 150; });
  st.wave = 0; beginRun(st);
}

// ---------- bots in player seats ----------
const BOT = { 1: { look: 0.15, dodge: 0.3, noise: 170, think: 0.3 }, 2: { look: 0.3, dodge: 0.7, noise: 90, think: 0.18 }, 3: { look: 0.45, dodge: 0.92, noise: 45, think: 0.1 }, 4: { look: 0.6, dodge: 1, noise: 18, think: 0.06 }, 5: { look: 0.8, dodge: 1, noise: 0, think: 0.04 } };
const BOT_PERKS = ['dmg', 'rate', 'twin', 'crit', 'shield', 'pierce', 'charge', 'dur', 'magnet', 'start', 'life', 'speed', 'ricochet', 'vamp'];
function botInput(st, seat) {
  const q = st.P[seat]; if (!q) return null;
  if (st.phase === 'perk' && !q.picked && q.offer) { const best = q.offer.map((k, i) => [BOT_PERKS.indexOf(k), i]).sort((a, b) => a[0] - b[0])[0]; return { perk: best[1] }; }
  if (st.phase === 'over' || !q.alive) return null;
  const L = BOT[q.level] || BOT[2];
  if (st.t < (q.nextThink || 0)) return null;
  q.nextThink = st.t + L.think;
  const ss = shipStats(st, q), reach = ss.speed * L.look;
  // where it wants to be: under the lowest enemy (or the boss), and on top of nearby power-ups
  let aim = W / 2;
  const foes = st.E.filter(e => !e.dead && !e.cloak && e.y > 0 && e.y < H - 300);
  if (st.boss && !st.boss.entering) aim = st.boss.x;
  else if (foes.length) { const f = foes.reduce((a, e) => Math.abs(e.x - q.x) * 0.6 - e.y * 0.3 < Math.abs(a.x - q.x) * 0.6 - a.y * 0.3 ? e : a); aim = f.x; }
  aim += (Math.random() - 0.5) * L.noise + (seat - (st.p.length - 1) / 2) * 55;   // spread out instead of stacking up
  const cap = st.C.filter(c => c.y > H - 600).sort((a, b) => d2(a.x, a.y, q.x, q.y) - d2(b.x, b.y, q.x, q.y))[0];
  const dodge = Math.random() < L.dodge;
  let best = null, bestCost = 1e12;
  for (let dx = -300; dx <= 300; dx += 50) for (const dy of [-140, -70, 0, 70]) {
    const cx = clamp(q.x + clamp(dx, -reach, reach), 30, W - 30), cy = clamp(q.y + dy, PY0 + 40, PY1);
    let cost = Math.abs(cx - aim) * 0.4 + Math.abs(cy - (H - 150)) * 0.15;
    for (const o of st.P) if (o !== q && o.alive && Math.abs(o.x - cx) < 70 && Math.abs(o.y - cy) < 90) cost += 120;
    if (cap) cost -= Math.max(0, 260 - Math.hypot(cap.x - cx, cap.y - cy)) * 1.2;
    if (dodge) {
      for (const b of st.B) {
        if (b.y < q.y - 520 || Math.abs(b.x - q.x) > 400) continue;
        for (let k = 1; k <= 6; k++) {
          const tau = L.look * k / 6, f = Math.min(1, ss.speed * tau / Math.max(1, Math.hypot(cx - q.x, cy - q.y)));
          const px = q.x + (cx - q.x) * f, py = q.y + (cy - q.y) * f, bx = b.x + b.vx * tau, by = b.y + b.vy * tau, d = Math.hypot(px - bx, py - by);
          if (d < b.r + 40) cost += (b.r + 40 - d) * 30 * (k === 1 ? 3 : 1);
        }
      }
      for (const z of st.Z) {
        if (!z.sweep) { if (Math.abs(cx - z.x) < z.w / 2 + 40) cost += 3000; continue; }
        const a = Math.atan2(cy - z.y, cx - z.x), ahead = z.t > z.tele ? z.a + (z.a1 - z.a0) / z.on * 0.4 : z.a0;
        if (Math.abs(a - z.a) < 0.22 || (Math.min(z.a, ahead) - 0.1 < a && a < Math.max(z.a, ahead) + 0.1)) cost += 2500;
      }
      for (const e of st.E) if ((e.mode === 'dive' || e.mode === 'charge' || e.mode === 'free' || e.mode === 'tele') && e.y > q.y - 450) {
        const ex = e.mode === 'tele' ? e.x + e.vx * 0.5 : e.x + (e.vx || 0) * L.look, ey = e.mode === 'tele' ? e.y + e.vy * 0.5 : e.y + (e.vy || 360) * L.look;
        const d = Math.hypot(cx - ex, cy - ey); if (d < e.r + 60) cost += (e.r + 60 - d) * 40;
      }
    }
    if (cost < bestCost) { bestCost = cost; best = [cx, cy]; }
  }
  const out = { x: best[0] / W, y: best[1] / H };
  const near = st.B.filter(b => d2(b.x, b.y, q.x, q.y) < 220 * 220).length;
  if (q.charge >= 1 && (st.boss && !st.boss.entering || foes.length >= 10 || near >= 5)) out.ab = (q.abSeen || 0) + 1;
  return out;
}

// ---------- input and snapshots ----------
function input(st, seat, i) {
  const q = st.P[seat]; if (!q) return;
  if (typeof i.x === 'number' && isFinite(i.x)) q.tx = clamp(i.x * W, 30, W - 30);
  if (typeof i.y === 'number' && isFinite(i.y)) q.ty = clamp(i.y * H, PY0, PY1);
  if (st.phase === 'hangar') {
    if (i.load && typeof i.load === 'object') {   // this player's saved upgrades and unlocks, sent from their device
      const u = i.load.up || {}; q.up = {}; for (const k of ['dmg', 'rate', 'shield', 'dur', 'charge', 'life']) q.up[k] = clamp(+u[k] || 0, 0, 5) | 0;
      q.cleared = clamp(+i.load.cleared || 0, 0, 3);
    }
    if (typeof i.ship === 'string' && SHIPS[i.ship] && shipsFor(q.cleared ?? 0).includes(i.ship)) q.ship = i.ship;
    if (i.ready) { q.ship ||= 'vanguard'; q.ready = true; }
  }
  if (typeof i.perk === 'number' && st.phase === 'perk' && !q.picked) pickPerk(st, q, i.perk | 0);
  if (typeof i.ab === 'number' && i.ab > (q.abSeen || 0)) {
    q.abSeen = i.ab;
    if (q.alive && q.charge >= 1 && (st.phase === 'wave' || st.phase === 'boss')) {
      q.charge = 0; const ab = SHIPS[q.ship].ab;
      st.events.push(['a', q.seat, SHIP_IDS.indexOf(q.ship), Math.round(q.x), Math.round(q.y)]);
      if (ab === 'nova') { clearBullets(st, q.x, q.y); blast(st, q, 22 * shipStats(st, q).dmg, 'nova'); }
      else q.abUntil = st.t + { over: 5, aegis: 6, phase: 4 }[ab];
    }
  }
  if (i.retry && st.phase === 'over' && !st.done?.win) retry(st);
}
const r1 = v => Math.round(v);
function snapshot(st, seat, frame) {
  const q = st.P[seat];
  const snap = { ph: st.phase, pt: Math.max(0, Math.round(st.pt * 10) / 10), sec: st.sector, wave: st.wave, loop: st.loop, lives: st.lives, mode: st.mode, mod: st.mod,
    sl: st.slowUntil > st.t ? 1 : 0, sh: Math.round(st.shake * 10) / 10,
    P: st.P.map(o => [r1(o.x), r1(o.y), SHIP_IDS.indexOf(o.ship), o.alive ? 1 : 0, o.shield, o.inv > st.t ? 1 : 0, o.abUntil > st.t ? 1 : 0, o.until.drone > st.t ? 1 : 0]),
    E: [], B: [], C: [], Z: [], ev: st.events };
  for (const e of st.E) snap.E.push(e.id, TYPE_IDS.indexOf(e.k), r1(e.x), r1(e.y), Math.round(e.hp / e.max * 100), (e.cloak ? 1 : 0) | (e.mode === 'tele' ? 2 : 0) | (e.elite ? 4 : 0) | (e.flash > 0 ? 8 : 0), e.spin != null ? Math.round(e.spin * 10) : (e.mode === 'charge' || e.mode === 'tele' ? Math.round(Math.atan2(e.vy, e.vx) * 10) : 0));
  for (const b of st.B) snap.B.push(r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), b.k);
  if (frame % 2 === 0) { snap.S = []; for (const s of st.S) snap.S.push(r1(s.x), r1(s.y), Math.round(Math.atan2(s.vy, s.vx) * 40), s.k * 8 + s.o); }   // shots fly straight: every other frame is plenty
  for (const c of st.C) snap.C.push(c.id, POWERS.indexOf(c.w), r1(c.x), r1(c.y));
  for (const z of st.Z) snap.Z.push(r1(z.x), r1(z.y), z.w, z.t > z.tele ? 1 : 0, z.sweep ? Math.round(z.a * 100) : -999, Math.round(Math.max(0, z.tele - z.t) * 10));
  const b = st.boss;
  if (b) snap.boss = [TYPE_IDS.indexOf(b.k), r1(b.x), r1(b.y), Math.round(b.hp / b.max * 1000), b.entering ? 1 : 0, b.flash > 0 ? 1 : 0, b.phase, b.dead ? 1 : 0];
  if (frame % 3 === 0 || st.events.length) snap.sc = st.P.map(o => [o.score, o.mult, o.kills]);
  if (q) snap.me = { ch: Math.round(q.charge * 100), w: q.w, until: Object.fromEntries(Object.entries(q.until).map(([k, v]) => [k, Math.max(0, Math.round((v - st.t) * 10) / 10)])), perks: q.perks,
    offer: st.phase === 'perk' && !q.picked ? q.offer : null, picks: q.picks, ab: q.abUntil > st.t ? Math.round((q.abUntil - st.t) * 10) / 10 : 0, alive: q.alive, back: q.alive ? 0 : q.respawnAt === Infinity ? -1 : Math.max(0, Math.round((q.respawnAt - st.t) * 10) / 10), ship: q.ship, ready: q.ready };
  if (st.phase === 'hangar') snap.hang = st.P.map(o => [o.ship ? SHIP_IDS.indexOf(o.ship) : -1, o.ready ? 1 : 0]);
  if (st.note) snap.note = st.note;
  if (st.done) snap.done = st.done;
  return snap;
}

export default {
  meta: { levels: true, id: 'starswarm', name: 'Star Swarm', min: 1, max: 6, realtime: true, hz: 30, wide: true,
    blurb: 'Co-op space shooter: 3 sectors, bosses, power-ups, perks and ships to unlock.',
    rules: 'Fly your ship along the bottom of the screen and shoot down the swarm. You fire automatically. On a phone, drag anywhere to fly (your ship moves with your finger, so it never hides under it). On a computer, use the mouse, or the arrow keys / WASD.<br><br><b>Sectors.</b> Each sector has 3 waves and a boss. Clear a sector to unlock the next one (and a new ship). Sector 2 and 3 bring new enemies and nastier attacks.<br><br><b>Power-ups</b> drop from enemies: Spread, Rapid, Laser and Homing level up to 3 if you grab them again; Shield blocks one hit; Slow-mo slows every enemy; Wingman gives you a drone; Bomb clears the screen.<br><br><b>Ability.</b> Your meter fills as you score. When it\'s full, tap ABILITY (or Space / E): Vanguard\'s Nova, Striker\'s Overcharge, Bulwark\'s Aegis, Phantom\'s Phase.<br><br><b>Perks.</b> After each wave everyone picks 1 of 3 perks that last the whole run.<br><br><b>Lives</b> are shared. Getting hit with no shield costs a life and resets your combo; anyone out of lives comes back at the next wave, and it\'s game over only when everyone is down at once. You can retry from the start of the sector you fell in.<br><br><b>Combo:</b> every 10 kills without getting hit raises your multiplier, up to ×8. <b>Cores</b> you earn are spent in the hangar on upgrades that stay with you. Daily Challenge is the same twisted run for everyone that day; Endless unlocks after you beat Sector 3.',
    options: [
      { key: 'mode', label: 'Mode', def: 'campaign', choices: [['Campaign', 'campaign'], ['Daily challenge', 'daily'], ['Endless', 'endless']] },
      { key: 'start', label: 'Start at', def: 1, choices: [['Sector 1', 1], ['Sector 2', 2], ['Sector 3', 3]] }] },
  setup, input, step, snapshot, botInput,
  mount(el, ctx) { return mountSwarm(el, ctx); },
  _test: { beginRun, finish, SECTORS },
};
