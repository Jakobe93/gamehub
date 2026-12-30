// Stormglass: the rules of a fight, with no drawing. Every action records what happened in st.ev, step by step,
// so the screen can play it back.
import { rnd, fail, say } from '../engine.js';
import { STOPS, EXTRA, crewHp, clean, handOf, modsOf } from './stormglass-voyage.js';

export const W = 7, H = 8, N = W * H, CAP = 20;
// the glass: 0-3 fill your meters, 4 anchors hit, 5 coins, 6 floats shield, 7 a storm orb (made by matching five)
export const GLASS = ['Lamp', 'Tide', 'Kelp', 'Storm', 'Anchor', 'Coin', 'Float', 'Storm orb'];
const LAMP = 0, TIDE = 1, KELP = 2, STORM = 3, ANCHOR = 4, COIN = 5, FLOAT = 6;
export const ORB = 7;
// odd things on the board, met one at a time along the voyage. Powder anchors match as anchors: 10 to 25 are the numbers 0 to 15 on
// them. The doubloon matches as anything. A moon, and a ghost lantern (30 and up), match nothing.
export const POWDER = 10, HOT = 25, COINX = 26, MOON = 27, LANTERN = 30, LIGHT = [2, 3, 4, 5, 8, 10, 15, 25];
export const CURSE = 8, FIVE = 5, DOUBLE_CAP = 30;
export const isPowder = g => g >= POWDER && g <= HOT, kindOf = g => g <= ORB ? g : isPowder(g) ? ANCHOR : -1;
export const NIGHT = { need: 4, drops: 8, more: 3, most: 14, per: 60 };   // Midnight Tide: moons to start it, drops, extra drops for three more moons, haul for one piece of salvage
const LATE = 70;   // a duel longer than this is ended by the storm: 3 damage at the start of every turn
const LOW = 3, HIGH = 4, ROWS = 3;   // turns the water stays out, turns it stays in, and how many rows it covers

// spells: cost in [lamp, tide, kelp, storm]; `free` ones keep your turn; `pick` needs a row or a piece of glass
export const HEROES = {
  lamplighter: { name: 'Lamplighter', hp: 70, line: 'Burns rows and shrugs off hits.', gift: 'Every Lamp match also deals 2.', spells: [
    { id: 'swing', name: 'Lantern Swing', cost: [7, 0, 0, 0], text: '10 damage.', icon: 0 },
    { id: 'burn', name: 'Raise the Lamp', cost: [9, 0, 0, 3], text: 'Burn a row you choose and take everything in it.', pick: 'row', icon: 7 },
    { id: 'oilskin', name: 'Oilskin', cost: [0, 0, 6, 0], text: '12 shield, and you keep your turn.', free: true, icon: 6 },
    { id: 'flare', name: 'Signal Flare', cost: [5, 0, 0, 9], text: '16 damage that ignores shields.', icon: 3 }] },
  harpooner: { name: 'Harpooner', hp: 78, line: 'Slow and simple: anchors hurt.', gift: 'Anchor matches deal 2 more.', spells: [
    { id: 'harpoon', name: 'Harpoon', cost: [0, 0, 0, 8], text: '12 damage.', icon: 4 },
    { id: 'broadside', name: 'Broadside', cost: [0, 0, 0, 12], text: '8 damage, and 4 more for each anchor underwater.', icon: 7 },
    { id: 'haul', name: 'Haul In', cost: [0, 7, 0, 0], text: 'Every coin on the board becomes an anchor.', icon: 5 },
    { id: 'blubber', name: 'Whale Oil', cost: [0, 0, 7, 0], text: 'Heal 14.', icon: 2 }] },
  tidecaller: { name: 'Tidecaller', hp: 78, line: 'Moves the water when she likes.', gift: 'Starts with 5 Tide, and every Tide match also deals 4.', spells: [
    { id: 'spring', name: 'Spring Tide', cost: [0, 6, 0, 0], text: 'Water covers six rows for this turn and the next. You keep your turn.', free: true, icon: 1 },
    { id: 'undertow', name: 'Undertow', cost: [0, 8, 0, 0], text: '8 damage, and 3 more for each row underwater.', icon: 7 },
    { id: 'mend', name: 'Healing Spring', cost: [0, 0, 7, 0], text: 'Heal 12.', icon: 2 },
    { id: 'bind', name: 'Kelp Bind', cost: [0, 4, 9, 0], text: 'They lose their next turn.', icon: 2 }] },
  smuggler: { name: 'Smuggler', hp: 58, line: 'Takes what they need.', gift: 'Coin matches also steal 1 from their fullest meter.', spells: [
    { id: 'pick', name: 'Pickpocket', cost: [0, 0, 0, 6], text: 'Steal 4 from their fullest meter. You keep your turn.', free: true, icon: 5 },
    { id: 'blades', name: 'Twin Blades', cost: [0, 0, 0, 10], text: '6 damage, twice.', icon: 3 },
    { id: 'smoke', name: 'Lamp Smoke', cost: [7, 0, 0, 0], text: 'The next hit on you misses. You keep your turn.', free: true, icon: 0 },
    { id: 'melt', name: 'Melt Down', cost: [0, 7, 3, 0], text: 'Pick a colour of glass: all of it becomes anchors.', pick: 'gem', icon: 4 }] },
};
export const FOES = {
  brute: { name: 'Barnacle Brute', hp: 78, line: 'Slow, thick and hard to crack.', spells: [
    { id: 'crush', name: 'Claw Crush', cost: [0, 0, 0, 8], text: '12 damage.' }, { id: 'crust', name: 'Fresh Crust', cost: [0, 0, 6, 0], text: '14 shield.' }] },
  bellman: { name: 'Drowned Bellman', hp: 72, line: 'He rings for every ship that went down.', spells: [
    { id: 'toll', name: 'Toll the Bell', cost: [0, 0, 0, 8], text: '9 damage, and you lose 3 from every meter.' }, { id: 'drag', name: 'Kelp Drag', cost: [0, 0, 10, 0], text: 'You lose your next turn.' }] },
  siren: { name: 'Lure Siren', hp: 76, line: 'Follow the light. Go on.', spells: [
    { id: 'lure', name: 'Lure', cost: [6, 0, 0, 0], text: 'Steals 6 from your fullest meter.' }, { id: 'bite', name: 'Needle Bite', cost: [0, 0, 0, 7], text: '11 damage, and heals 8.' }] },
  eel: { name: 'Storm Eel', hp: 84, line: 'The storm has teeth.', spells: [
    { id: 'arc', name: 'Arc', cost: [0, 0, 0, 9], text: '15 damage that ignores shields.' }, { id: 'surge', name: 'Surge', cost: [0, 7, 0, 0], text: 'Water covers six rows for two turns.' }, { id: 'shed', name: 'Shed Skin', cost: [0, 0, 8, 0], text: 'Heals 14.' }] },
  // met on the voyage only
  pike: { name: 'Sergeant Pike', hp: 60, voyage: true, line: 'Thirty years on the wall. Nobody has told him the war is over.', spells: [
    { id: 'jab', name: 'Pike Jab', cost: [0, 0, 0, 7], text: '9 damage.' }, { id: 'whistle', name: 'Blow the Whistle', cost: [0, 0, 6, 0], text: '10 shield.' }] },
  boiler: { name: 'Old Boiler', hp: 74, voyage: true, line: 'Ninety proof, and none of it proof against him.', spells: [
    { id: 'steam', name: 'Steam', cost: [8, 0, 0, 0], text: '10 damage.' }, { id: 'spill', name: 'Boil Over', cost: [0, 6, 0, 0], text: 'Every Tide on the board turns into Lamp.' }] },
  baron: { name: 'The Rum Baron', hp: 120, voyage: true, line: 'He owns the bar, the bay and the bottle.', spells: [
    { id: 'blunder', name: 'Blunderbuss', cost: [0, 0, 0, 9], text: '13 damage.' }, { id: 'round', name: 'Another Round', cost: [9, 0, 0, 0], text: 'Heals 10.' }, { id: 'parrot', name: 'Fetch, Admiral', cost: [0, 7, 0, 0], text: 'The parrot steals 5 from your fullest meter.' }] },
};
// what a sailor learns on the voyage, on top of the four above: some by levelling up, one from every enemy the first time it is beaten
export const LEARN = {
  lamplighter: [
    { id: 'cinder', lv: 3, name: 'Cinder Rain', cost: [8, 0, 0, 0], text: 'Burn 7 pieces at random and take them.', icon: 0 },
    { id: 'house', lv: 6, name: 'Lighthouse', cost: [6, 0, 5, 0], text: '8 damage, and 8 shield.', icon: 6 },
    { id: 'wild', lv: 9, name: 'Wildfire', cost: [14, 0, 0, 4], text: 'Burn a row you choose and the one below it, and take everything in them.', pick: 'row', rows: 2, icon: 7 }],
  harpooner: [
    { id: 'barb', lv: 3, name: 'Barbed Line', cost: [0, 0, 0, 9], text: '9 damage, and steal 3 from their fullest meter.', icon: 4 },
    { id: 'stand', lv: 6, name: 'Stand Fast', cost: [0, 0, 8, 0], text: '10 shield, and heal 6.', icon: 6 },
    { id: 'whale', lv: 9, name: 'White Whale', cost: [0, 0, 0, 17], text: '26 damage.', icon: 7 }],
  tidecaller: [
    { id: 'rip', lv: 3, name: 'Riptide', cost: [0, 9, 0, 0], text: 'Take everything in the bottom row.', icon: 1 },
    { id: 'mist', lv: 6, name: 'Sea Mist', cost: [0, 7, 4, 0], text: '8 damage, and the next hit on you misses.', icon: 6 },
    { id: 'wave', lv: 9, name: 'Tidal Wave', cost: [0, 13, 0, 0], text: '16 damage, and water covers six rows for this turn and the next.', icon: 7 }],
  smuggler: [
    { id: 'short', lv: 3, name: 'Short Change', cost: [0, 6, 0, 0], text: 'Every Float on the board turns into a coin.', icon: 5 },
    { id: 'dash', lv: 6, name: 'Cut and Run', cost: [0, 0, 0, 11], text: '9 damage, and you keep your turn.', free: true, icon: 3 },
    { id: 'clean', lv: 9, name: 'Clean Sweep', cost: [0, 0, 5, 11], text: '10 damage, and steal 3 from every one of their meters.', icon: 5 }],
};
export const TRICKS = {
  pike: { id: 'jab', name: 'Pike Jab', cost: [0, 0, 0, 7], text: '9 damage.' }, siren: { id: 'lure', name: 'Lure', cost: [6, 0, 0, 0], text: 'Steal 6 from their fullest meter.' },
  boiler: { id: 'spill', name: 'Boil Over', cost: [0, 6, 0, 0], text: 'Every Tide on the board turns into Lamp.' }, bellman: { id: 'toll', name: 'Toll the Bell', cost: [0, 0, 0, 9], text: '9 damage, and they lose 3 from every meter.' },
  brute: { id: 'crust', name: 'Fresh Crust', cost: [0, 0, 7, 0], text: '14 shield.' }, eel: { id: 'arc', name: 'Arc', cost: [0, 0, 0, 12], text: '15 damage that ignores shields.' },
  baron: { id: 'parrot', name: 'Fetch, Admiral', cost: [0, 7, 0, 0], text: 'The parrot steals 5 from their fullest meter, and you keep your turn.', free: true },
};
for (const k in TRICKS) TRICKS[k].face = k;
// everything a sailor could ever carry; four at a time
export const book = hero => [...HEROES[hero].spells, ...LEARN[hero], ...Object.values(TRICKS)];
export const KIT = f => {
  const k = (f.foe ? FOES : HEROES)[f.kind], own = f.kit ? f.kit.map(id => book(f.kind).find(s => s.id === id)) : k.spells;
  return f.kit || f.k?.extra?.length ? { ...k, spells: [...own, ...(f.k?.extra || []).map(id => EXTRA[id])] } : k;
};
// a spell's text with the damage it really does: levels and a bigger crew change it
export const textOf = (f, s) => s.text.replace(/(\d+) damage/, (_, n) => `${Math.round((+n + (s.once ? 0 : f.k?.spell || 0)) * (f.pow || 1))} damage`);
export const can = (f, s, m = f.m) => !s.cost.some((c, i) => m[i] < c) && !(s.once && f.used?.includes(s.id));
const SEA = { calm: [.72, 1], rough: [1, 3], wild: [1.3, 5] };   // the monster's health, and how well it plays

// ---------- the board ----------
const X = i => i % W, Y = i => Math.floor(i / W);
export const near = (a, b) => Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b)) === 1;
// every group of three or more in a line; lines of one colour that touch count as one group
export function groups(b) {
  if (!b.some(g => g > ORB)) return lines(b);
  const m = b.map(g => g == null ? null : kindOf(g)), w = b.indexOf(COINX); if (w < 0) return lines(m);
  let best = lines(m), size = 0;   // the doubloon goes with whichever colour gives it the biggest match
  for (const c of new Set([w - 2, w - 1, w + 1, w + 2, w - 2 * W, w - W, w + W, w + 2 * W].map(i => m[i]))) if (c >= 0 && c < ORB) { m[w] = c; const gs = lines(m), n = gs.find(g => g.includes(w))?.length || 0; if (n > size) { size = n; best = gs; } }
  return best;
}
function lines(b) {
  const lines = [];
  const run = (i, d, len) => { let s = i; for (let k = 1; k <= len; k++) { const j = i + k * d; if (k < len && b[j] === b[s]) continue; const n = (k < len ? j : i + len * d) - s; if (n / d >= 3 && b[s] != null && b[s] >= 0 && b[s] < ORB) lines.push(Array.from({ length: n / d }, (_, q) => s + q * d)); s = j; } };
  for (let y = 0; y < H; y++) run(y * W, 1, W);
  for (let x = 0; x < W; x++) run(x, W, H);
  const out = [];
  for (const l of lines) { const hit = out.filter(g => b[g[0]] === b[l[0]] && g.some(c => l.includes(c))); const m = [...new Set([...l, ...hit.flat()])]; for (const g of hit) out.splice(out.indexOf(g), 1); out.push(m); }
  return out;
}
export const swapped = (b, x, y) => { const c = b.slice(); [c[x], c[y]] = [c[y], c[x]]; return c; };
export function moves(b) {
  const out = [];
  for (let i = 0; i < N; i++) for (const j of [X(i) < W - 1 ? i + 1 : -1, i + W < N ? i + W : -1]) {
    if (j < 0 || b[i] === b[j] && b[i] !== ORB) continue;
    if (b[i] === ORB || b[j] === ORB) { if (b[i] !== MOON && b[j] !== MOON) out.push([i, j]); } else if (groups(swapped(b, i, j)).length) out.push([i, j]);
  }
  return out;
}
export function fresh() { for (;;) { const b = Array.from({ length: N }, () => rnd(7)); for (let i = 0; i < N; i++) while (X(i) > 1 && b[i] === b[i - 1] && b[i] === b[i - 2] || Y(i) > 1 && b[i] === b[i - W] && b[i] === b[i - 2 * W]) b[i] = rnd(7); if (moves(b).length > 3) return b; } }
export function fall(b, fill = () => rnd(7)) { for (let x = 0; x < W; x++) { let w = H - 1; for (let y = H - 1; y >= 0; y--) { const v = b[y * W + x]; if (v != null) { b[y * W + x] = null; b[w-- * W + x] = v; } } for (; w >= 0; w--) b[w * W + x] = fill(x); } }

// a powder anchor takes the eight pieces around it, and sets off any other in reach; moons, orbs and doubloons are left alone
export function blast(b, cells) {
  const out = new Set(cells);
  for (const i of out) if (isPowder(b[i])) for (let y = Math.max(0, Y(i) - 1); y <= Math.min(H - 1, Y(i) + 1); y++) for (let x = Math.max(0, X(i) - 1); x <= Math.min(W - 1, X(i) + 1); x++) { const k = y * W + x; if (b[k] != null && (b[k] < ORB || isPowder(b[k]))) out.add(k); }
  return [...out];
}
// where the powder anchors at 15 land, once everything has fallen: only the ones with a gap somewhere under them
const landing = b => b.flatMap((g, i) => { if (g !== HOT) return []; let d = 0; for (let k = i + W; k < N; k += W) d += b[k] == null; return d ? [i + d * W] : []; });
// what falls in from above: glass, and now and then something odd
const ODDS = { powder: 1 / 75, coin: 1 / 240, moon: 1 / 60 };
function draw(st) {
  const o = st.odd; if (!o) return rnd(7);
  const has = f => st.b.some(f) || st.next?.some(f), r = Math.random();
  if (o.moon && r < ODDS.moon / st.p.length ** .6) return MOON;
  if (o.powder && r > 1 - ODDS.powder && !has(isPowder)) return POWDER;
  if (o.coin && r > .5 && r < .5 + ODDS.coin && !has(g => g === COINX)) return COINX;
  return rnd(7);
}

// ---------- setting up ----------
const tideOf = st => st.tide || [LOW, HIGH, ROWS];
export const waterRows = st => { const [low, high, rows] = tideOf(st); return Math.max(st.spring > 0 ? 6 : 0, st.t % (low + high) >= low ? rows : 0); };
export const wet = (st, i) => Y(i) >= H - waterRows(st);
export const tideIn = st => { const [low, high] = tideOf(st), t = st.t % (low + high); return !low || !high ? 0 : t < low ? low - t : low + high - t; };   // turns until the water next moves; 0 when it never does
const fighter = (name, kind, hp, foe) => ({ name, kind, foe, hp, max: hp, sh: 0, m: [0, 0, 0, 0], gold: 0, dealt: 0, bound: false, safe: 0, smoke: false, k: {}, n: { turns: 0, casts: 0, wet: 0, orbs: 0 } });
export function setup(p, o = {}) {
  if (o.mode === 'voyage') return { ...setup(p, { mode: 'hunt' }), phase: 'sail', picks: [], voy: { crew: p.map(() => null), hands: p.map((_, i) => Object.keys(HEROES)[i % 4]), stop: 0, id: 0, roll: 0 } };
  return { p, mode: o.mode || 'hunt', foe: o.foe || 'brute', sea: o.sea || 'rough', phase: 'pick', picks: p.map(() => null), f: [], b: fresh(), t: 0, spring: 0, turn: 0, aim: 0, ev: [], evn: 0, done: null, log: [] };
}
export function pick(st, seat, hero) {
  if (st.phase !== 'pick') fail('The fight has started'); if (!HEROES[hero]) fail('Pick a hero');
  st.picks[seat] = hero;
  if (st.picks.some(x => !x)) return;
  st.f = st.p.map((p, i) => { const f = fighter(p.name, st.picks[i], HEROES[st.picks[i]].hp); if (f.kind === 'tidecaller') f.m[TIDE] = 5; return f; });
  if (st.mode === 'hunt') { const k = SEA[st.sea][0], n = st.p.length; st.f.push(fighter(FOES[st.foe].name, st.foe, Math.round(FOES[st.foe].hp * k * (1 + .7 * (n - 1))), true)); st.f.at(-1).pow = 1 + .38 * (n - 1);   // a bigger crew meets a monster that hits harder
    st.aim = rnd(n); st.odd = { powder: 1, coin: 1 }; }
  else { st.turn = rnd(2); st.odd = { powder: 1, coin: 1 }; }
  st.phase = 'fight'; st.ev = []; st.evn++;
  say(st, st.mode === 'hunt' ? `${st.f.at(-1).name} climbs aboard.` : `${st.f[st.turn].name} goes first.`);
}
// the voyage: the captain (the first person in the room) picks the stop, and everybody brings their own build
export const captain = st => Math.max(0, st.p.findIndex(p => !p.bot));
function sail(st, stop) {
  const s = STOPS[stop]; if (!s) fail('There is nothing there'); if (!st.voy.crew[captain(st)]) fail('Choose a sailor first');
  const n = st.p.length, lv = st.voy.crew[captain(st)].lv, builds = st.p.map((p, i) => st.voy.crew[i] || handOf(st.voy.hands[i], lv));
  Object.assign(st, { b: fresh(), t: 0, spring: 0, turn: captain(st), ev: [], done: null, end: null, phase: 'fight', foe: s.foe, uncorked: false, odd: s.odd || null, night: null, next: Array.from({ length: W }, () => rnd(7)), ai: s.ai, twist: { mist: s.mist, burn: s.burn, coins: s.coins, boss: s.boss }, tide: s.tide || null, intro: true });
  Object.assign(st.voy, { stop, id: Date.now() + rnd(1000), roll: Math.random() });
  st.f = st.p.map((p, i) => { const b = builds[i], k = modsOf(b), f = fighter(p.name, b.hero, HEROES[b.hero].hp + k.hp); f.k = k; f.lv = b.lv; f.kit = b.kit; f.m = k.start.map(v => Math.max(0, Math.min(CAP, v))); if (b.hero === 'tidecaller') f.m[TIDE] = Math.min(CAP, f.m[TIDE] + 5); f.sh = k.sh || 0; f.smoke = !!k.smoke; return f; });
  const foe = fighter(s.title || FOES[s.foe].name, s.foe, crewHp(s.hp, n), true); foe.pow = s.pow * (1 + .12 * (n - 1)); st.f.push(foe); st.aim = rnd(n);
  if (st.f.some(f => f.k.clock)) { const [low, high, rows] = st.tide || [LOW, HIGH, ROWS]; if (low && high) st.tide = [Math.max(1, low - 1), high + 1, rows]; }
  if (st.f.some(f => f.k.orb)) st.b[(H - 1 - ROWS) * W + 3] = ORB;
  st.evn++; say(st, `${st.f.at(-1).name} is waiting.`);
  st.f.slice(0, -1).forEach((f, i) => { if (f.k.cannon && st.f.at(-1).hp > f.k.cannon) { step(st, 'gun', { who: i }); hurt(st, i, n, f.k.cannon); } });
}
function voyage(st, seat, a) {
  if (a.type === 'ready') { if (st.phase === 'sail' || st.end) st.voy.crew[seat] = clean(a.build); return true; }
  if (!['sail', 'back', 'hand', 'leave'].includes(a.type)) { if (st.phase === 'sail') fail('Still in port'); return false; }
  if (seat !== captain(st)) fail('Only the captain can do that');
  if (a.type === 'leave') { if (st.phase !== 'fight' || st.end) fail('There is no fight to leave'); Object.assign(st, { phase: 'sail', end: null, f: [], ev: [] }); return true; }   // nobody is paid: that only happens at the end of a fight
  if (st.phase === 'fight' && !st.end) fail('Finish the fight first');
  if (a.type === 'sail') sail(st, a.stop);
  else if (a.type === 'back') Object.assign(st, { phase: 'sail', end: null, f: [], ev: [] });
  else if (Object.hasOwn(HEROES, a.hero ?? '') && st.p[a.seat]) st.voy.hands[a.seat] = a.hero;
  return true;
}
const foeAt = st => st.p.length;
export const target = (st, who) => st.mode === 'duel' ? 1 - who : who === foeAt(st) ? st.aim : foeAt(st);

// ---------- things that happen ----------
const step = (st, k, d = {}) => st.ev.push({ k, ...d, f: st.f.map(f => [f.hp, f.sh, ...f.m, f.bound ? 1 : 0, f.smoke ? 1 : 0, f.gold]), ...(st.night && { night: { ...st.night, back: 0 } }) });
function hurt(st, who, to, n, { pierce, name, plus = 0, cap } = {}) {
  const f = st.f[to]; if (f.hp <= 0 || n <= 0) return;
  n = Math.round((n + (st.boost || 0)) * (st.f[who].pow || 1)) + plus; if (cap) n = Math.min(cap, n); if (f.k.less) n = Math.max(1, n - f.k.less);
  if (f.smoke) { f.smoke = false; step(st, 'miss', { who, to }); return; }
  const block = pierce ? 0 : Math.min(f.sh, n); f.sh -= block; let d = Math.min(f.hp, n - block); const saved = d >= f.hp && f.k.revive; if (saved) { d = f.hp - Math.min(f.hp, f.k.revive === true ? 1 : f.k.revive); f.k.revive = false; } f.hp -= d; st.f[who].dealt += d;
  step(st, 'hit', { who, to, n: n - block, block, name }); if (saved) step(st, 'saved', { to });
  if (f.hp <= 0) { step(st, 'down', { to }); say(st, `${f.name} goes down.`); }
}
const heal = (st, who, n) => { const f = st.f[who]; n = Math.min(n, f.max - f.hp); f.hp += n; step(st, 'heal', { who, n }); };
const gain = (f, c, n) => { f.m[c] = Math.max(0, Math.min(CAP, f.m[c] + n)); };
const steal = (st, who, to, n) => { const a = st.f[who], v = st.f[to], c = v.m.indexOf(Math.max(...v.m)), k = Math.min(n, v.m[c]); if (k) { gain(v, c, -k); gain(a, c, k); step(st, 'steal', { who, to, c, n: k }); } };
const bind = (st, to) => { const f = st.f[to]; if (f.safe) { step(st, 'free', { to }); return; } f.bound = true; step(st, 'bind', { to }); };

// what clearing these cells pays, by kind: underwater twice, a match with the doubloon in it five times, and the powder's damage on top
function count(st, cells, match) {
  const { b } = st; cells = cells.filter(i => b[i] != null);   // a blast may have taken some of them already
  const n = Array(8).fill(0), all = blast(b, cells), dub = match && cells.some(i => b[i] === COINX), main = new Set(dub ? cells : []); let under = 0, boom = 0;
  for (const i of all) { const g = b[i], c = kindOf(g), w = wet(st, i) ? 1 : 0; if (isPowder(g)) boom += g - POWDER; if (main.has(i) || c < 0) continue; n[c] += 1 + w; under += w; }
  if (dub) { const c = kindOf(b[cells.find(i => b[i] !== COINX)] ?? COIN); n[c] += cells.length * FIVE; }
  return { n, all, under, boom, dub };
}
function take(st, who, cells, big, match, fell) {
  if (st.night) return haul(st, cells);
  const f = st.f[who], { n, all, under, boom, dub } = count(st, cells, match), at = all.map(i => [i, st.b[i], wet(st, i) ? 1 : 0]), T = st.twist || {}, K = f.k; f.n.wet += under;
  for (let c = 0; c < 4; c++) gain(f, c, n[c] + (n[c] >= 3 && K.more?.[c] || 0));
  if (n[COIN]) { f.gold += n[COIN] * 2 * (T.coins || 1); const up = Math.floor(n[COIN] / 3); for (let c = 0; c < 4; c++) gain(f, c, up); }
  if (!K.nofloat) f.sh = Math.min(30, f.sh + n[FLOAT]);
  if (K.akelp && n[ANCHOR] >= 3) gain(f, KELP, K.akelp);
  for (const i of all) st.b[i] = null;
  step(st, 'clear', { who, cells: at, big, boom: at.some(c => isPowder(c[1])), dub, fell });
  if (dub) { const c = Math.min(CURSE, f.hp - 1); f.hp -= c; step(st, 'curse', { who, n: c }); }
  const to = target(st, who), hits = f.kind === 'harpooner' && n[ANCHOR] >= 3 ? 2 : 0;
  if (n[ANCHOR] || boom) hurt(st, who, to, n[ANCHOR] * 2 + hits + (n[ANCHOR] >= 3 && K.anchor || 0), { plus: boom, pierce: K.axe, cap: dub ? DOUBLE_CAP : 0 });
  if (f.kind === 'lamplighter' && n[LAMP] >= 3) hurt(st, who, to, 2);
  if (f.kind === 'tidecaller' && n[TIDE] >= 3) hurt(st, who, to, 4);
  if (f.kind === 'smuggler' && n[COIN] >= 3) steal(st, who, to, 1);
  const side = (n[STORM] >= 3 && K.whip || 0) + (under && K.pearl || 0) + (n[LAMP] >= 3 && T.burn || 0); if (side) hurt(st, who, to, side);
  const up = n[KELP] >= 3 ? (K.kelp || 0) + (T.mist || 0) : 0; if (up && f.hp > 0 && f.hp < f.max) heal(st, who, up);
}
const over = st => st.mode === 'duel' ? st.f.some(f => f.hp <= 0) : st.f.at(-1).hp <= 0 || st.f.slice(0, -1).every(f => f.hp <= 0);
// let the glass fall and match until it is still; returns whether a four or better was made
function settle(st, who, near5) {
  let extra = false;
  for (let guard = 0; guard < 40; guard++) {
    const hot = landing(st.b);
    if (st.b.some(x => x == null)) { fall(st.b, st.night ? () => nightGlass(st) : st.next ? x => { const g = st.next[x]; st.next[x] = draw(st); return g; } : () => draw(st)); step(st, 'fall', { b: st.b.slice() }); }
    if (over(st)) break; if (hot.length) { take(st, who, hot, 0, false, true); continue; }   // whoever made it drop fires it
    const gs = groups(st.b); if (!gs.length) { if (drift(st)) continue; break; }
    for (const g of gs) {
      const orb = g.length >= 5 && !st.night, at = orb ? g.find(i => near5?.includes(i)) ?? g[Math.floor(g.length / 2)] : -1; if (g.length >= 4) extra = true;
      take(st, who, g, g.length, true); if (orb) { st.b[at] = ORB; st.f[who].n.orbs++; step(st, 'orb', { i: at }); }
      if (over(st)) break;
    }
    near5 = null;
  }
  if (!over(st)) while (!moves(st.b).length) { st.b = stirred(st.b); step(st, 'stir', { b: st.b.slice() }); }
  return extra;
}
// a row holds one moon at most: one that lands beside another drifts up or down its own column to the nearest row without one
function drift(st) {
  const rows = r => st.b.slice(r * W, r * W + W).filter(g => g === MOON).length, free = [...Array(H).keys()].filter(r => !rows(r)); let best = null;
  st.b.forEach((g, i) => { if (g === MOON && rows(Y(i)) > 1) for (const r of free) if (!best || Math.abs(r - Y(i)) < best.d) best = { i, j: r * W + X(i), d: Math.abs(r - Y(i)) }; });
  if (!best) return false;
  st.b = swapped(st.b, best.i, best.j); step(st, 'drift', { i: best.i, j: best.j }); return true;
}
// fresh glass, with everything odd left where it was
function stirred(b) { for (;;) { const c = fresh(); b.forEach((g, i) => { if (g > ORB) c[i] = g; }); if (!groups(c).length) return c; } }
function change(st, from, to) { const cells = []; st.b.forEach((g, i) => { if (g === from) { st.b[i] = to; cells.push(i); } }); step(st, 'turn', { cells, b: st.b.slice() }); }
export const pairOf = row => Math.min(row, H - 2);   // Wildfire takes the row you choose and the one under it
function cast(st, who, id, a = {}) {
  const f = st.f[who], s = KIT(f).spells.find(x => x.id === id), to = target(st, who); if (!s) fail('No such spell');
  if (st.night) fail('Abilities can wait until morning');
  if (!can(f, s)) fail(s.once ? 'Already used' : 'Not enough glass yet');
  if (s.pick === 'row' && !(Number.isInteger(a.row) && a.row >= 0 && a.row < H)) fail('Pick a row');
  if (s.pick === 'gem' && !(Number.isInteger(a.i) && st.b[a.i] != null && st.b[a.i] < ORB && st.b[a.i] !== ANCHOR)) fail('Pick a colour to melt');
  s.cost.forEach((c, i) => { f.m[i] -= c; }); if (s.once) (f.used ||= []).push(s.id); else f.n.casts++;
  step(st, 'cast', { who, id, name: s.name, to }); say(st, `${f.name}: ${s.name}`);
  const row = r => Array.from({ length: W }, (_, x) => r * W + x).filter(i => st.b[i] <= HOT), shield = n => { f.sh = Math.min(30, f.sh + n); step(st, 'shield', { who, n }); }, smoke = () => { f.smoke = true; step(st, 'smoke', { who }); }, flood = () => { st.spring = 2; step(st, 'tide', { rows: waterRows(st) }); }, D = {
    swing: () => hurt(st, who, to, 10), burn: () => take(st, who, row(a.row), 7), oilskin: () => shield(12), flare: () => hurt(st, who, to, 16, { pierce: true }),
    harpoon: () => hurt(st, who, to, 12), broadside: () => hurt(st, who, to, 8 + 4 * st.b.filter((g, i) => g === ANCHOR && wet(st, i)).length), haul: () => change(st, COIN, ANCHOR), blubber: () => heal(st, who, 14),
    spring: flood, undertow: () => hurt(st, who, to, 8 + 3 * waterRows(st)), mend: () => heal(st, who, 12), bind: () => bind(st, to),
    pick: () => steal(st, who, to, 4), blades: () => { hurt(st, who, to, 6); hurt(st, who, to, 6); }, smoke, melt: () => change(st, st.b[a.i], ANCHOR),
    crush: () => hurt(st, who, to, 12), crust: () => shield(14), toll: () => { hurt(st, who, to, 9); for (let c = 0; c < 4; c++) gain(st.f[to], c, -3); step(st, 'drain', { to }); }, drag: () => bind(st, to),
    lure: () => steal(st, who, to, 6), bite: () => { hurt(st, who, to, 11); heal(st, who, 8); }, arc: () => hurt(st, who, to, 15, { pierce: true }), surge: flood, shed: () => heal(st, who, 14),
    jab: () => hurt(st, who, to, 9), whistle: () => shield(10), steam: () => hurt(st, who, to, 10), spill: () => change(st, TIDE, LAMP),
    blunder: () => hurt(st, who, to, 13), round: () => heal(st, who, 10), parrot: () => steal(st, who, to, 5), pistol: () => hurt(st, who, to, 12), flask: () => heal(st, who, 15), longshot: () => hurt(st, who, to, 20), cask: () => heal(st, who, 26),
    cinder: () => { const left = st.b.map((_, i) => i).filter(i => st.b[i] <= HOT); take(st, who, Array.from({ length: 7 }, () => left.splice(rnd(left.length), 1)[0]), 7); }, house: () => { hurt(st, who, to, 8); shield(8); }, wild: () => { const r = pairOf(a.row); take(st, who, [...row(r), ...row(r + 1)], 7); },
    barb: () => { hurt(st, who, to, 9); steal(st, who, to, 3); }, stand: () => { shield(10); heal(st, who, 6); }, whale: () => hurt(st, who, to, 26),
    rip: () => take(st, who, row(H - 1), 7), mist: () => { hurt(st, who, to, 8); smoke(); }, wave: () => { flood(); hurt(st, who, to, 16); },
    short: () => change(st, FLOAT, COIN), dash: () => hurt(st, who, to, 9), clean: () => { hurt(st, who, to, 10); for (let c = 0; c < 4; c++) { const n = Math.min(3, st.f[to].m[c]); if (n) { gain(st.f[to], c, -n); gain(f, c, n); step(st, 'steal', { who, to, c, n }); } } },
  };
  st.boost = s.once ? 0 : f.k.spell || 0; D[id](); st.boost = 0;
  const extra = settle(st, who);
  return !!s.free || extra;
}
// what a storm orb takes once it is swapped (the board is already swapped): every piece of that kind, or the commonest kind for a doubloon
function orbCells(b, i, j) {
  const o = b[i] === ORB ? i : j, g = b[o === i ? j : i], all = g === ORB, n = Array(7).fill(0); for (const x of b) if (x < 7) n[x]++;
  const c = g === COINX ? n.indexOf(Math.max(...n)) : kindOf(g); return b.map((x, k) => k === i || k === j || kindOf(x) === c || all && x <= HOT ? k : -1).filter(k => k >= 0);
}
function swap(st, who, i, j) {
  if (![i, j].every(k => Number.isInteger(k) && k >= 0 && k < N) || !near(i, j)) fail('Swap two pieces side by side');
  const a = st.b[i], b = st.b[j], orb = a === ORB || b === ORB;
  if (orb && (a === MOON || b === MOON)) fail('Nothing moves a moon');
  if (!orb && !groups(swapped(st.b, i, j)).length) fail('That makes no match');
  st.b = swapped(st.b, i, j); step(st, 'swap', { who, i, j });
  if (orb) take(st, who, orbCells(st.b, i, j), 9);
  return settle(st, who, [i, j]);
}

// ---------- turns ----------
export function act(st, seat, a) {
  if (st.voy && voyage(st, seat, a)) return;
  if (st.phase === 'pick') { if (a.type !== 'pick') fail('Pick a hero first'); return pick(st, seat, a.hero); }
  if (st.done || st.end) fail('The fight is over'); if (seat !== st.turn) fail('Not your turn');
  st.ev = []; st.evn++; st.intro = false;
  const again = a.type === 'cast' ? cast(st, seat, a.id, a) : a.type === 'swap' ? swap(st, seat, a.i, a.j) : fail('No such move');
  finish(st, seat, again);
  if (!st.night && !st.end && !st.done) dusk(st);
}
function finish(st, who, again) {
  if (st.night) return drop(st, who);
  if (over(st)) return end(st);
  if (again) { step(st, 'again', { who }); return; }
  const f = st.f[who]; f.n.turns++;
  if (f.k.cook && f.hp < f.max) heal(st, who, f.k.cook);
  if (f.k.gunner && f.n.turns % 4 === 0) { step(st, 'gun', { who }); hurt(st, who, target(st, who), f.k.gunner); if (over(st)) return end(st); }
  pass(st, who);
}
// the turn moves on: the tide moves, and the monster answers after every sailor's turn
function pass(st, who) {
  for (let guard = 0; guard < 12; guard++) {
    st.f[who].safe = Math.max(0, st.f[who].safe - 1);
    const was = waterRows(st); st.t++; if (st.spring > 0) st.spring--; const now = waterRows(st); if (now !== was) step(st, 'tide', { rows: now });
    const crew = st.p.length, foe = foeAt(st);
    if (st.mode === 'duel') who = 1 - who;
    else if (who !== foe) { st.from = who; who = foe; }
    else { who = st.from; do who = (who + 1) % crew; while (st.f[who].hp <= 0); }
    burn(st);
    const f = st.f[who];
    if (st.mode === 'duel' && st.t > LATE) { f.sh = 0; f.hp = Math.max(0, f.hp - 3); step(st, 'storm', { to: who, n: 3 }); if (f.hp <= 0) { step(st, 'down', { to: who }); return end(st); } }
    if (f.bound) { f.bound = false; f.safe = 2; step(st, 'stuck', { who }); say(st, `${f.name} is tangled and loses a turn.`); continue; }
    if (st.mode === 'hunt' && who === foe) { if (monster(st)) return; continue; }
    st.turn = who; step(st, 'turnto', { who }); return;
  }
  st.turn = st.mode === 'duel' ? who : st.f.findIndex(f => f.hp > 0);
}
// a powder anchor counts up by one every turn, and stops at 15
function burn(st) { st.b.forEach((g, i) => { if (isPowder(g) && g < HOT) { st.b[i]++; step(st, 'fuse', { i, g: st.b[i] }); } }); }

// ---------- Midnight Tide ----------
// Four moons on the board, and the fight stops. Eight drops: each is a new board and one swap, everything falls and matches, and what
// was cleared is multiplied by the ghost lanterns still standing. The haul brings up salvage for the
// ship and does nothing to the fight, so it is for the voyage only.
const nightGlass = st => { const r = Math.random(); return r < .028 ? LANTERN + lightOf() : r > 1 - .0035 && st.night.drops < NIGHT.most ? MOON : rnd(7); };
const lightOf = () => { const r = Math.random(); return r < .3 ? 0 : r < .52 ? 1 : r < .68 ? 2 : r < .82 ? 3 : r < .91 ? 4 : r < .965 ? 5 : r < .99 ? 6 : 7; };
const nightBoard = st => { for (;;) { const b = fresh().map(g => { const x = nightGlass(st); return x > ORB ? x : g; }); if (!groups(b).length && moves(b).length > 3 && !b.some((g, i) => g === MOON && b.indexOf(MOON, Y(i) * W) !== i)) return b; } };
const moons = b => b.filter(g => g === MOON).length;
const nextUp = (st, who) => { const n = st.p.length; do who = (who + 1) % n; while (st.f[who].hp <= 0); return who; };
function dusk(st) {
  if (!st.voy || moons(st.b) < NIGHT.need) return;
  st.night = { back: st.b, who: st.turn, drop: 1, drops: NIGHT.drops, haul: 0, best: 0, cleared: 0, moons: 0 };
  st.b = nightBoard(st); step(st, 'dusk', { b: st.b.slice() }); say(st, 'The moon is up: Midnight Tide.');
}
// moons that turn up in the round itself: every third one gives three more drops
function shine(st) { const n = st.night, k = moons(st.b); if (!k) return; const was = Math.floor(n.moons / 3); n.moons += k; if (Math.floor(n.moons / 3) > was && n.drops < NIGHT.most) { n.drops = Math.min(NIGHT.most, n.drops + NIGHT.more); step(st, 'more', { n: NIGHT.more }); } }
function haul(st, cells) { cells = cells.filter(i => st.b[i] != null); const at = cells.map(i => [i, st.b[i], 0]); for (const i of cells) st.b[i] = null; st.night.cleared += cells.length; step(st, 'clear', { who: st.turn, cells: at, big: 0 }); }
// every 60 of the haul brings up another piece of salvage, eight at most
export const nightPay = n => { const out = { brass: 0, timber: 0, silk: 0 }; for (const k of 'brass timber silk timber brass silk brass timber'.split(' ').slice(0, Math.floor(n.haul / NIGHT.per))) out[k]++; return out; };
function drop(st, who) {
  shine(st); const n = st.night; let x = 0; st.b.forEach((g, i) => { if (g >= LANTERN) { x += LIGHT[g - LANTERN]; step(st, 'lantern', { i, x }); } });
  const pay = n.cleared * (x || 1); n.haul += pay; n.best = Math.max(n.best, pay); step(st, 'pay', { x, pay }); n.cleared = 0;
  if (n.drop >= n.drops) return dawn(st);
  n.drop++; st.turn = nextUp(st, who); st.b = nightBoard(st); step(st, 'deal', { b: st.b.slice(), who: st.turn });
}
function dawn(st) {
  const n = st.night, loot = nightPay(n); for (const f of st.f) if (!f.foe) for (const k in loot) { f.loot ||= {}; f.loot[k] = (f.loot[k] || 0) + loot[k]; }
  st.turn = n.who; say(st, `Midnight Tide: a haul of ${n.haul}.`); step(st, 'loot', { who: n.who, haul: n.haul, best: n.best, loot }); st.night = null; st.b = n.back.map(g => g === MOON ? null : g);
  step(st, 'dawn', { b: st.b.slice() }); settle(st, n.who); if (over(st)) end(st);
}
const STREAK = 3;   // the most extra turns a monster gets in a row
function monster(st) {
  const me = foeAt(st);
  if (st.twist?.boss && !st.uncorked && st.f[me].hp <= st.f[me].max / 2) {   // the Baron pulls the cork
    st.uncorked = true; st.spring = 4; gain(st.f[me], STORM, 6); step(st, 'uncork', { who: me }); step(st, 'tide', { rows: waterRows(st) });
    st.p.forEach((_, i) => hurt(st, me, i, 7, { pierce: true })); if (over(st)) { end(st); return true; }
  }
  for (let k = 0; k <= STREAK; k++) {
    if (st.f[st.aim].hp <= 0) st.aim = living(st);
    step(st, 'turnto', { who: me }); const a = think(st, me, st.ai || SEA[st.sea][1]);
    const again = a.type === 'cast' ? cast(st, me, a.id, a) : swap(st, me, a.i, a.j);
    if (over(st)) { end(st); return true; }
    if (!again || k === STREAK) break; step(st, 'again', { who: me });
  }
  st.aim = living(st); return false;
}
const living = st => { const l = st.p.map((_, i) => i).filter(i => st.f[i].hp > 0); return l[rnd(l.length)]; };
function end(st) {
  const w = st.mode === 'duel' ? st.f.findIndex(f => f.hp > 0) : st.f.at(-1).hp <= 0 ? st.p.map((_, i) => i) : [];
  if (st.voy) st.end = { w }; else st.done = { w };
  step(st, 'end', {}); say(st, st.mode === 'duel' ? `${st.f[w].name} wins the duel.` : w.length ? `${st.f.at(-1).name} is beaten.` : 'The sea takes the crew.');
}

// ---------- how bots and monsters choose ----------
// what clearing some glass is worth to `who`
function worth(st, who, count) {
  const f = st.f[who], v = st.f[target(st, who)], want = c => { const need = Math.max(...KIT(f).spells.map(s => s.cost[c])); return need ? f.m[c] < need ? 1.25 : .25 : .15; };
  let s = 0; for (let c = 0; c < 4; c++) s += Math.min(count[c], CAP - f.m[c]) * want(c);
  const hit = count[ANCHOR] * 2 + (f.kind === 'harpooner' && count[ANCHOR] ? 2 : 0) + (f.kind === 'lamplighter' && count[LAMP] >= 3 ? 2 : f.kind === 'tidecaller' && count[TIDE] >= 3 ? 4 : 0);
  return s + hit * 1.35 + (hit >= v.hp + v.sh ? 500 : 0) + count[COIN] * .8 + count[FLOAT] * (f.hp < f.max * .5 ? .9 : .5);
}
// play a swap out on a copy, without the unknown glass falling in from above
function peek(st, who, i, j) {
  let b = st.b.slice(), s = 0, extra = false, hole = -100;
  const pay = (cells, match) => { const c = count({ ...st, b }, cells, match); s += worth(st, who, c.n) + c.boom * 1.35 - (c.dub ? CURSE : 0); for (const i of c.all) b[i] = null; };
  const orb = b[i] === ORB || b[j] === ORB; b = swapped(b, i, j); if (orb) pay(orbCells(b, i, j));
  for (let k = 0; k < 6; k++) { const hot = landing(b); fall(b, () => hole--); if (hot.length) { pay(hot); continue; } const gs = groups(b); if (!gs.length) break; for (const g of gs) { if (g.length >= 4) extra = true; pay(g, true); } }
  return { s: s + (extra ? 9 : 0), b, extra };
}
function spellWorth(st, who, s) {
  const f = st.f[who], v = st.f[target(st, who)], rows = waterRows(st), kill = (n, p) => n * 1.35 + (n >= v.hp + (p ? 0 : v.sh) ? 500 : 0) + (v.smoke ? -n : 0), full = Math.max(...v.m), hurtBy = f.max - f.hp;
  const rowWorth = r => { const n = Array(8).fill(0); for (let x = 0; x < W; x++) { const g = kindOf(st.b[r * W + x]); if (g >= 0) n[g] += r >= H - rows ? 2 : 1; } return worth(st, who, n); };
  switch (s.id) {
    case 'swing': case 'steam': return [kill(10)]; case 'jab': return [kill(9)]; case 'blunder': return [kill(13)]; case 'pistol': return [kill(12) + 20]; case 'flare': return [kill(16, 1)]; case 'harpoon': case 'crush': return [kill(12)]; case 'arc': return [kill(15, 1)]; case 'toll': return [kill(9) + 5]; case 'bite': return [kill(11) + Math.min(8, hurtBy)];
    case 'broadside': return [kill(8 + 4 * st.b.filter((g, i) => g === ANCHOR && wet(st, i)).length)]; case 'undertow': return [kill(8 + 3 * rows)]; case 'blades': return [kill(12)];
    case 'burn': case 'wild': { let best = [-1]; for (let r = 0; r <= H - (s.rows || 1); r++) { const w = rowWorth(r) + (s.rows ? rowWorth(r + 1) : 0); if (w > best[0]) best = [w, { row: r }]; } return best; }
    case 'cinder': { let w = 0; for (let r = 0; r < H; r++) w += rowWorth(r); return [w / H]; } case 'rip': return [rowWorth(H - 1)];
    case 'house': return [kill(8) + (f.sh < 14 ? 8 : 0)]; case 'barb': return [kill(9) + (full >= 3 ? 5 : 0)]; case 'stand': return [f.sh < 10 && hurtBy >= 6 ? 20 : -1]; case 'whale': return [kill(26)]; case 'mist': return [kill(8) + (f.smoke ? 0 : 12)]; case 'wave': return [kill(16) + (rows < 6 ? 8 : 0)]; case 'dash': return [kill(9) + 20]; case 'clean': return [kill(10) + 12];
    case 'short': return [st.b.filter(g => g === FLOAT).length >= 6 ? 10 : -1];
    case 'melt': { let best = [-1]; for (let g = 0; g < 7; g++) if (g !== ANCHOR) { const i = st.b.indexOf(g); if (i < 0) continue; const b = st.b.map(x => x === g ? ANCHOR : x), n = Array(8).fill(0); for (const c of groups(b).flat()) if (b[c] === ANCHOR) n[ANCHOR] += wet(st, c) ? 2 : 1; const w = worth(st, who, n); if (w > best[0]) best = [w, { i }]; } return best; }
    case 'haul': { const b = st.b.map(x => x === COIN ? ANCHOR : x), n = Array(8).fill(0); for (const c of groups(b).flat()) if (b[c] === ANCHOR) n[ANCHOR] += wet(st, c) ? 2 : 1; return [worth(st, who, n)]; }
    case 'oilskin': return [f.sh < 10 ? 30 : -1]; case 'whistle': case 'crust': return [f.sh < 8 ? 13 : -1]; case 'smoke': return [f.smoke ? -1 : 30]; case 'pick': return [full >= 4 ? 30 : -1]; case 'parrot': case 'lure': return [full >= 5 ? s.free ? 30 : 14 : -1];
    case 'flask': return [hurtBy >= 15 ? 30 : -1]; case 'spill': return [st.b.filter(g => g === TIDE).length >= 6 ? 9 : -1]; case 'spring': return [rows < 6 && f.m[TIDE] >= 14 ? 30 : -1]; case 'surge': return [rows < 6 ? 10 : -1]; case 'blubber': case 'mend': case 'round': case 'shed': return [hurtBy >= 14 ? 12 + (f.hp < f.max * .4 ? 10 : 0) : -1]; case 'bind': case 'drag': return [v.bound || v.safe ? -1 : 16];
  }
  return [-1];
}
export function think(st, who, level = 2) {
  if (st.night) { let best = null, bs = -1; for (const [i, j] of moves(st.b)) { const s = groups(swapped(st.b, i, j)).flat().length + Math.random(); if (s > bs) { bs = s; best = { type: 'swap', i, j }; } } return best; }
  const f = st.f[who], noise = [0, 18, 10, 3, 1, 0][level]; let best = null, bs = -Infinity;
  const other = st.mode === 'duel' ? 1 - who : who === foeAt(st) ? st.aim : foeAt(st);
  let opts = moves(st.b).map(([i, j]) => { const p = peek(st, who, i, j); return { a: { type: 'swap', i, j }, s: p.s, p }; });
  if (level >= 4) { // look at what each good move leaves for the other side
    opts.sort((x, y) => y.s - x.s);
    for (const o of opts.slice(0, 14)) if (!o.p.extra) { const t = { ...st, b: o.p.b, mode: st.mode }; let r = 0; for (const [i, j] of moves(o.p.b)) r = Math.max(r, peek(t, other, i, j).s); o.s -= r * .6; }
    if (opts.length > 14) opts = opts.slice(0, 14);
  }
  for (const s of KIT(f).spells) if (can(f, s)) { if (level === 1 && rnd(3)) continue; const [w, a] = spellWorth(st, who, s); if (w > 0) opts.push({ a: { type: 'cast', id: s.id, ...a }, s: w + (level >= 4 ? 0 : 2) }); }
  for (const o of opts) { const v = o.s + Math.random() * noise; if (v > bs) { bs = v; best = o.a; } }
  return best;
}
