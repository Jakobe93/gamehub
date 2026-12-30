// The Stormglass voyage: the seas and their stops, your captain's levels, gear, ship and mates, and what a fight pays.
// No drawing here: stormglass-core.js runs the fights, stormglass-port.js shows the screens.
import { rnd } from '../engine.js';
import { HEROES, LEARN, TRICKS, book } from './stormglass-core.js';

export const SEAS = [
  { id: 'lantern', name: 'Lantern Shallows', x: 14, y: 17, captain: 'The Rum Baron', face: 'baron', bottle: 'Rum Storm', text: 'The Baron keeps the Rum Storm behind his bar, and six of his friends between you and it.' },
  { id: 'forts', name: 'The Overgrown Forts', x: 23, y: 66, captain: 'Captain Marigold Vane', face: 'vane', bottle: 'Jungle Storm', text: 'She holds the Jungle Storm, and every fort between here and her has its guns run out.' },
  { id: 'wrecks', name: 'The Quiet Wrecks', x: 47, y: 34 }, { id: 'cinder', name: 'Cinder Reach', x: 76, y: 19 }, { id: 'eye', name: 'The Eye', x: 88, y: 64 },
];
// tide: [turns out, turns in, rows]; no turns out means it never leaves, no turns in means it never comes
// rule: its name, what it does, its glass, and the short version shown in the fight
// odd: which odd pieces fall there; there is one more to learn at each of the first few stops
const ALL = { powder: 1, coin: 1, moon: 1 };
export const STOPS = [
  { id: 'fort', name: 'Fort Halloran', x: 48.5, y: 17, moor: [64.5, 31], foe: 'pike', hp: 52, pow: 1.1, ai: 2, xp: 60, gold: 100, drop: 'axe', text: 'One old guard, one crab, and a toll nobody has paid in thirty years.' },
  { id: 'cove', name: 'Weeping Cove', x: 84, y: 17, moor: [84, 33.5], odd: { powder: 1 }, foe: 'siren', hp: 64, pow: 1.25, ai: 2, xp: 80, gold: 110, mist: 3, rule: ['Sweet water', 'Kelp matches also heal 3, for whoever makes them.', 2, 'Kelp heals 3'], text: 'The waterfall sings. So does the thing underneath it.' },
  { id: 'still', name: 'The Copper Still', x: 84, y: 46, moor: [67.5, 51], odd: { powder: 1, moon: 1 }, foe: 'boiler', hp: 78, pow: 1.25, ai: 3, xp: 100, gold: 130, drop: 'flask', burn: 3, rule: ['Spilled rum', 'Lamp matches also burn the other side for 3.', 0, 'Lamp burns for 3'], text: 'The Baron’s best still got up and walked off. It has been in a mood ever since.' },
  { id: 'alba', name: 'Wreck of the Alba', x: 44, y: 46, moor: [46, 65.5], odd: { powder: 1, moon: 1 }, foe: 'bellman', hp: 92, pow: 1.65, ai: 3, xp: 120, gold: 140, drop: 'bell', tide: [0, 7, 3], rule: ['Half sunk', 'The tide is in, and it never goes out.', 1, 'The tide stays in'], text: 'Something has been living in her hold since she struck the reef. It keeps the bell polished.' },
  { id: 'sands', name: 'Bootheel Sands', x: 14.5, y: 43, moor: [29.5, 52], odd: ALL, foe: 'brute', hp: 92, pow: 1.75, ai: 3, xp: 140, gold: 160, tide: [7, 0, 3], coins: 2, rule: ['High and dry', 'No tide here, but coins are worth double.', 5, 'No tide, coins x2'], text: 'Everybody knows there is gold under Bootheel. Everybody knows what is sitting on it, too.' },
  { id: 'lagoon', name: 'The Dark Lagoon', x: 25, y: 79, moor: [50.5, 79], odd: ALL, foe: 'eel', hp: 116, pow: 1.75, ai: 4, xp: 170, gold: 180, drop: 'clock', tide: [2, 4, 5], rule: ['Deep water', 'The tide covers five rows, and it is only out for two turns.', 1, 'Tide covers 5 rows'], text: 'The water is calm because nothing in it dares to move.' },
  { id: 'lookout', name: 'The Baron’s Lookout', x: 74, y: 72, moor: [62.5, 63], odd: ALL, foe: 'baron', hp: 118, pow: 1.9, ai: 4, xp: 260, gold: 500, drop: 'coat', boss: true, rule: ['The Rum Storm', 'At half health he pulls the cork: the sea floods six rows and lightning hits you.', 3, 'Floods at half health'], text: '“You climbed all those stairs? For a bottle? Sit down. Have a drink. Have two. Then I’ll shoot you.”' },
  { id: 'reef', name: 'Nobody’s Reef', x: 47, y: 87, moor: [55, 93], odd: ALL, foe: 'brute', title: 'The Gilded Brute', hp: 150, pow: 2.2, ai: 4, xp: 200, gold: 600, drop: 'lantern', hidden: true, coins: 3, tide: [2, 5, 4], rule: ['Sunken treasure', 'Coins are worth three times as much.', 5, 'Coins x3'], text: 'It isn’t on any chart, except the one you paid for.' },
];
export const crewHp = (hp, n) => Math.round(hp * (1 + .55 * (n - 1)));   // a bigger crew meets something tougher
const BOSS = STOPS.findIndex(s => s.boss);

// ---------- gear: one piece in each slot ----------
export const SLOTS = { weapon: 'Weapon', coat: 'Coat', charm: 'Charm', tool: 'Tool' };
export const GEAR = {
  cutlass: { slot: 'weapon', name: 'Sea Glass Cutlass', text: 'Anchor matches hit for 2 more.', price: 260, k: { anchor: 2 } },
  pistol: { slot: 'weapon', name: 'Coral Pistol', text: 'Once a fight: 12 damage, and you keep your turn.', price: 320, k: { extra: ['pistol'] } },
  axe: { slot: 'weapon', name: 'Boarding Axe', text: 'Your anchors go straight through shields.', k: { axe: true } },
  whip: { slot: 'weapon', name: 'Eelskin Whip', text: 'Storm matches also hit for 3.', price: 380, k: { whip: 3 } },
  coat: { slot: 'coat', name: 'Captain’s Coat', text: '18 more health.', k: { hp: 18 } },
  cloak: { slot: 'coat', name: 'Kelp Cloak', text: 'Kelp matches also heal 2.', price: 280, k: { kelp: 2 } },
  plate: { slot: 'coat', name: 'Barnacle Plate', text: 'Start every fight with 14 shield.', price: 240, k: { sh: 14 } },
  slicker: { slot: 'coat', name: 'Oilskin Slicker', text: 'Every hit on you does 1 less.', price: 340, k: { less: 1 } },
  bell: { slot: 'charm', name: 'Bell Charm', text: 'Start with 4 more Storm.', k: { start: [0, 0, 0, 4] } },
  doubloon: { slot: 'charm', name: 'Lucky Doubloon', text: 'Half again as much gold from every fight.', price: 300, k: { gold: .5 } },
  feather: { slot: 'charm', name: 'Gull Feather', text: 'The first time you would go down, you hang on with 1 health.', price: 420, k: { revive: true } },
  pearl: { slot: 'charm', name: 'Pearl Eye', text: 'Matches underwater also hit for 2.', price: 360, k: { pearl: 2 } },
  spyglass: { slot: 'tool', name: 'Long Glass', text: 'See the next piece that will fall in every column.', price: 220, k: { eyes: true } },
  lantern: { slot: 'tool', name: 'Storm Lantern', text: 'Every fight starts with a storm orb on the board.', k: { orb: true } },
  clock: { slot: 'tool', name: 'Tide Clock', text: 'The tide comes in a turn sooner and stays a turn longer.', k: { clock: true } },
  flask: { slot: 'tool', name: 'Rum Flask', text: 'Once a fight: heal 15, and you keep your turn.', k: { extra: ['flask'] } },
};
export const EXTRA = {
  pistol: { id: 'pistol', name: 'Coral Pistol', cost: [0, 0, 0, 0], text: '12 damage. Once a fight, and you keep your turn.', once: true, free: true, icon: 4 },
  longshot: { id: 'longshot', name: 'Long Barrel', cost: [0, 0, 0, 0], text: '20 damage. Once a fight.', once: true, icon: 4 },
  cask: { id: 'cask', name: 'Rum Cask', cost: [0, 0, 0, 0], text: 'Heal 26. Once a fight.', once: true, icon: 2 },
  flask: { id: 'flask', name: 'Rum Flask', cost: [0, 0, 0, 0], text: 'Heal 15. Once a fight, and you keep your turn.', once: true, free: true, icon: 2 },
};
// ---------- refits: salvage changes what a piece of gear does, always with a catch ----------
const bell = c => [0, 1, 2, 3].map(i => i === c ? 4 : 0), dry = n => [n, n, n, n];
export const REFITS = {
  cutlass: { saw: { name: 'Saw-toothed', text: 'Anchor matches hit for 4 more, but floats give you no shield.', cost: { brass: 10, silk: 2 }, k: { anchor: 4, nofloat: true } }, silk: { name: 'Silk-wrapped', text: 'Anchor matches also fill Kelp by 2. No extra damage.', cost: { silk: 5 }, k: { akelp: 2 } } },
  pistol: { long: { name: 'Long barrel', text: 'Once a fight: 20 damage, but it uses your turn.', cost: { brass: 10, timber: 4 }, k: { extra: ['longshot'] } } },
  whip: { barb: { name: 'Barbed', text: 'Storm matches hit for 5 more, but you start with 4 less Storm.', cost: { brass: 8, silk: 2 }, k: { whip: 5, start: [0, 0, 0, -4] } } },
  coat: { lead: { name: 'Lead-lined', text: '30 more health, but you start with 2 less in every vial.', cost: { brass: 8, timber: 6 }, k: { hp: 30, start: dry(-2) } } },
  cloak: { thick: { name: 'Double thick', text: 'Kelp matches also heal 4, but you have 10 less health.', cost: { silk: 5, timber: 4 }, k: { kelp: 4, hp: -10 } } },
  plate: { heavy: { name: 'Overgrown', text: 'Start every fight with 26 shield, but 8 less health.', cost: { brass: 8, timber: 6 }, k: { sh: 26, hp: -8 } } },
  slicker: { wax: { name: 'Waxed', text: 'Every hit on you does 2 less, but you have 14 less health.', cost: { silk: 6 }, k: { less: 2, hp: -14 } } },
  bell: { lamp: { name: 'Tuned to Lamp', text: 'Start with 4 more Lamp.', cost: { brass: 5 }, k: { start: bell(0) } }, tide: { name: 'Tuned to Tide', text: 'Start with 4 more Tide.', cost: { brass: 5 }, k: { start: bell(1) } }, kelp: { name: 'Tuned to Kelp', text: 'Start with 4 more Kelp.', cost: { brass: 5 }, k: { start: bell(2) } } },
  feather: { wing: { name: 'Whole wing', text: 'The first time you would go down, you hang on with 12 health. You have 8 less health.', cost: { silk: 5 }, k: { revive: 12, hp: -8 } } },
  flask: { cask: { name: 'Whole cask', text: 'Once a fight: heal 26, but it uses your turn.', cost: { brass: 6, timber: 6 }, k: { extra: ['cask'] } } },
};
export const LOOKS = {
  midnight: { part: 'sails', name: 'Midnight sails', text: 'Dark blue, for people who like being hard to find.', cost: { silk: 8 } }, scarlet: { part: 'sails', name: 'Scarlet sails', text: 'For people who don’t.', cost: { silk: 8 } },
  tar: { part: 'hull', name: 'Tarred hull', text: 'Black all over. It hides the patches.', cost: { timber: 12 } }, claret: { part: 'hull', name: 'Claret hull', text: 'The colour of somebody else’s wine.', cost: { timber: 12, brass: 4 } },
};
// ---------- wrecks to dive, and errands for mates who stay behind ----------
export const WRECKS = [
  { id: 'agnes', name: 'The Unsinkable Agnes', kind: 'brass', x: 31.5, y: 30, moor: [38, 29], text: 'She was, for eleven days. The hold is still full and nobody has asked for it back.' },
  { id: 'refusal', name: 'The Polite Refusal', kind: 'timber', x: 91, y: 66, moor: [93, 76], text: 'They asked the captain to turn round. He said he’d rather not.' },
  { id: 'nightingale', name: 'The Nightingale', kind: 'silk', x: 57, y: 91, moor: [51, 91], text: 'She was carrying silk to a wedding. The wedding went ahead. Everybody was cold.' },
];
export const ERRANDS = {
  scrap: { name: 'Sort the scrap yard', text: 'Brings back 6 to 9 brass.', pay: ['brass', 6, 9] }, wood: { name: 'Haul driftwood', text: 'Brings back 6 to 9 timber.', pay: ['timber', 6, 9] },
  trade: { name: 'Trade with the silk divers', text: 'Brings back 3 or 4 sea silk.', pay: ['silk', 3, 4] }, chart: { name: 'Ask about wrecks', text: 'Finds a new wreck to dive.' },
};
export const AWAY = 2;   // fights a mate is gone for
export const wrecksOf = v => Object.keys(v.stars).length ? WRECKS.filter(w => w.id === 'agnes' || v.wrecks.includes(w.id)) : [];
export const diveReady = (v, id) => (v.dived[id] ?? -1) < v.fights;
export const canPay = (v, cost) => Object.entries(cost).every(([k, n]) => v.salvage[k] >= n);
export function spend(v, cost) { if (!canPay(v, cost)) return false; for (const k in cost) v.salvage[k] -= cost[k]; return true; }
export function refit(v, gear, id) { const key = `${gear}:${id}`; if (!v.refits.includes(key)) { if (!REFITS[gear]?.[id] || !spend(v, REFITS[gear][id].cost)) return false; v.refits.push(key); } v.fit[gear] = id; return true; }
export function paint(v, id) { if (!v.looks.includes(id)) { if (!spend(v, LOOKS[id].cost)) return false; v.looks.push(id); } v.look[LOOKS[id].part] = id; return true; }
export const freeMates = v => v.mates.filter(m => m !== v.mate && !v.away[m]);
export function send(v, mate, id) {
  if (!freeMates(v).includes(mate) || !ERRANDS[id]) return false; const [k, a, b] = ERRANDS[id].pay || [], lost = WRECKS.filter(w => w.id !== 'agnes' && !v.wrecks.includes(w.id)); if (id === 'chart' && !lost.length) return false;
  v.away[mate] = { id, due: v.fights + AWAY, got: k ? { [k]: a + rnd(b - a + 1) } : { wreck: lost[0].id } }; return true;
}
export function welcome(v, mate) { const a = v.away[mate]; if (!a || a.due > v.fights) return null; delete v.away[mate]; for (const k in a.got) if (k === 'wreck') { if (!v.wrecks.includes(a.got[k])) v.wrecks.push(a.got[k]); } else v.salvage[k] += a.got[k]; return a.got; }
// what a piece of gear is called and does right now
export const gearNow = (v, id) => { const r = REFITS[id]?.[v.fit[id]]; return { name: r ? `${GEAR[id].name}, ${r.name[0].toLowerCase()}${r.name.slice(1)}` : GEAR[id].name, text: r ? r.text : GEAR[id].text }; };
export const SHIP = {
  cannon: { name: 'Cannons', text: n => n ? `${n * 3} damage as the fight starts` : 'Fire as the fight starts' },
  hull: { name: 'Hull', text: n => n ? `${n * 6} more health` : 'More health' },
  sails: { name: 'Sails', text: n => n ? `Learn ${n * 10}% faster` : 'Learn faster from every fight' },
  lamp: { name: 'Lamp', text: n => n ? `Start with ${n} more in every meter` : 'Start with more in every meter' },
};
export const SHIP_COST = [80, 140, 220, 320, 450];
export const MATES = {
  pim: { name: 'Old Pim', job: 'Cook', text: 'Heals you 2 after each of your turns.', price: 150, line: '“It’s stew. Don’t ask what it was.”', k: { cook: 2 } },
  dot: { name: 'Dot', job: 'Gunner', text: 'Fires the ship’s gun for 5 on every fourth turn of yours.', price: 200, line: '“Which bit of the fort did you want to keep?”', k: { gunner: 5 } },
  noor: { name: 'Nine-Fingers Noor', job: 'Lookout', text: 'The first hit on you in every fight misses.', price: 180, line: '“I had ten. I wasn’t looking out, that time.”', k: { smoke: true } },
};
// side jobs heard in the tavern: n is what your captain did in the fight just won (in a crew you have to take part: three turns or more)
export const JOBS = [
  { id: 'parrot', gold: 200, text: 'Win a fight in 12 turns or fewer', line: '“The Baron lost his parrot at cards. The parrot is captain now. Be quick and you might catch it.”', ok: n => n.turns <= 12 },
  { id: 'quiet', gold: 180, text: 'Win a fight without casting a spell', line: '“There’s a baby asleep on Bootheel. No bangs, no flashes.”', ok: n => !n.casts },
  { id: 'diver', gold: 160, text: 'Match 30 pieces underwater in one fight', line: '“I dropped a ring in the shallows. Could you match about thirty things until you find it?”', ok: n => n.wet >= 30 },
  { id: 'orbs', gold: 220, text: 'Make 2 storm orbs in one fight', line: '“My cousin collects them. She’s very odd. She pays.”', ok: n => n.orbs >= 2 },
  { id: 'purse', gold: 150, text: 'Pick up 60 gold in one fight', line: '“I bet a man you couldn’t. Prove me right about you and I’ll split it.”', ok: n => n.gold >= 60 },
  { id: 'close', gold: 260, text: 'Win a fight with 10 health or less', line: '“Nobody here believes in close shaves any more. It’s bad for trade.”', ok: (n, f) => f.hp > 0 && f.hp <= 10 },
];

// ---------- your captain ----------
export const TOP = 10, MAXPT = 8, HP_UP = 3;
export const need = lv => 50 + 30 * (lv - 1);   // experience from this level to the next
export function levelOf(xp) { let lv = 1; while (lv < TOP && xp >= need(lv)) xp -= need(lv++); return { lv, xp: lv === TOP ? 0 : xp, need: lv === TOP ? 0 : need(lv) }; }
const HERO_IDS = ['lamplighter', 'harpooner', 'tidecaller', 'smuggler'], int = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
export const fresh = () => ({ hero: '', xp: 0, pts: [0, 0, 0, 0], own: [], worn: {}, ship: { cannon: 0, hull: 0, sails: 0, lamp: 0 }, mates: [], mate: '', stars: {}, bottles: [], jobs: [], chart: false, wins: 0, stock: [], stockAt: -9, last: null,
  fights: 0, salvage: { brass: 0, timber: 0, silk: 0 }, refits: [], fit: {}, looks: [], look: {}, wrecks: [], dived: {}, away: {}, kit: {} });
// ---------- attacks: four at a time, picked from what this sailor knows ----------
const CARRY = 4, four = (kit, ok, hero) => Array.isArray(kit) && kit.length === CARRY && new Set(kit).size === CARRY && kit.every(id => ok.includes(id)) ? kit.slice() : HEROES[hero].spells.map(s => s.id);
const beaten = v => new Set(STOPS.filter(s => v.stars[s.id]).map(s => s.foe));
export function known(v, hero = v.hero) { const lv = levelOf(v.xp).lv, foes = beaten(v); return [...HEROES[hero].spells, ...LEARN[hero].filter(s => s.lv <= lv), ...Object.keys(TRICKS).filter(k => foes.has(k)).map(k => TRICKS[k])].map(s => s.id); }
export const kitOf = (v, hero = v.hero) => four(v.kit[hero], known(v, hero), hero);
export function swapIn(v, out, into) { const kit = kitOf(v), i = kit.indexOf(out); if (i < 0 || kit.includes(into) || !known(v).includes(into)) return false; kit[i] = into; v.kit[v.hero] = kit; return true; }

// a build is what a player brings to a fight; whatever arrives from another device is cut back to what the rules allow
export function clean(b) {
  const o = b && typeof b === 'object' ? b : {}, lv = int(o.lv, 1, TOP); let left = lv;
  const pts = [0, 1, 2, 3].map(c => { const n = Math.min(left, int(o.pts?.[c], 0, MAXPT)); left -= n; return n; }), worn = {}, ship = {};
  for (const s in SLOTS) if (Object.hasOwn(GEAR, o.worn?.[s] ?? '') && GEAR[o.worn[s]].slot === s) worn[s] = o.worn[s];
  for (const s in SHIP) ship[s] = int(o.ship?.[s], 0, 5);
  const fit = {}; for (const s in worn) if (Object.hasOwn(REFITS[worn[s]] || {}, o.fit?.[worn[s]] ?? '')) fit[worn[s]] = o.fit[worn[s]];
  const hero = HERO_IDS.includes(o.hero) ? o.hero : HERO_IDS[0];
  return { hero, kit: four(o.kit, book(hero).filter(s => !(s.lv > lv)).map(s => s.id), hero), lv, pts, worn, fit, ship, mate: Object.hasOwn(MATES, o.mate ?? '') ? o.mate : '' };
}
export const buildOf = v => clean({ hero: v.hero, kit: v.hero && kitOf(v), lv: levelOf(v.xp).lv, pts: v.pts, worn: v.worn, fit: v.fit, ship: v.ship, mate: v.mate });
// a hand hired for the day (a bot, or somebody else on this device): the captain's level, no gear
export const handOf = (hero, lv) => clean({ hero, lv, pts: [0, 1, 2, 3].map(c => Math.floor((lv + 3 - c) / 4)) });
// everything a build changes in a fight, added up
export function modsOf(b) {
  const k = { hp: (b.lv - 1) * HP_UP + b.ship.hull * 6, start: b.pts.map(n => n + b.ship.lamp), more: b.pts.map(n => Math.floor(n / 3)), spell: Math.floor(b.lv / 3), cannon: b.ship.cannon * 3, extra: [], gold: 0 };
  for (const m of [...Object.values(b.worn).map(id => REFITS[id]?.[b.fit?.[id]]?.k || GEAR[id].k), MATES[b.mate]?.k || {}]) for (const [n, v] of Object.entries(m)) k[n] = n === 'start' ? k.start.map((a, i) => a + v[i]) : Array.isArray(v) ? k[n].concat(v) : typeof v === 'number' ? (k[n] || 0) + v : v;
  return k;
}
export const openTo = (v, i) => { const s = STOPS[i]; return !!s && (s.hidden ? v.chart : i === 0 || !!v.stars[STOPS[i - 1].id]); };
export const nextStop = v => { const i = STOPS.findIndex((s, k) => !s.hidden && !v.stars[s.id] && openTo(v, k)); return i < 0 ? BOSS : i; };
export const starCount = v => STOPS.reduce((a, s) => a + (v.stars[s.id] || 0), 0);
export const jobsNow = v => JOBS.filter(j => !v.jobs.includes(j.id)).slice(0, 2);

// ---------- the port ----------
// four pieces at a time from what you don't own; new ones after every third win
export function restock(v) {
  if (v.wins < v.stockAt + 3 && v.stock.length) return false;
  const pool = Object.keys(GEAR).filter(id => GEAR[id].price && !v.own.includes(id)); v.stock = []; while (pool.length && v.stock.length < 4) v.stock.push(pool.splice(rnd(pool.length), 1)[0]);
  v.stockAt = v.wins; return true;
}
export const CHART = 350;
// buy(save, what, id): returns whether there was gold for it
export function buy(s, what, id) {
  const v = s.v, cost = priceOf(v, what, id); if (cost == null || s.gold < cost) return false; s.gold -= cost;
  if (what === 'gear') { v.own.push(id); if (!v.worn[GEAR[id].slot]) v.worn[GEAR[id].slot] = id; } else if (what === 'ship') v.ship[id]++; else if (what === 'mate') { v.mates.push(id); v.mate = id; } else v.chart = true;
  return true;
}
export const priceOf = (v, what, id) => what === 'gear' ? v.own.includes(id) ? null : GEAR[id].price : what === 'ship' ? SHIP_COST[v.ship[id]] ?? null : what === 'mate' ? v.mates.includes(id) ? null : MATES[id].price : v.chart ? null : CHART;

// ---------- what a fight pays ----------
// Changes the save and says what changed. Each device does this once for its own captain, however often the result is shown.
export function reward(s, st, seat) {
  const v = s.v; if (v.last?.id === st.voy.id) return v.last;
  const stop = STOPS[st.voy.stop], f = st.f[seat], k = f.k, won = st.end.w.length > 0, had = known(v), first = won && !v.stars[stop.id], was = levelOf(v.xp), open = openTo(v, st.voy.stop);
  const part = won ? first ? 1 : .4 : 0, r = { id: st.voy.id, stop: st.voy.stop, won, first, gear: '', jobs: [], bottle: false, from: was, back: [] };
  v.fights++; r.back = Object.keys(v.away).filter(m => v.away[m].due <= v.fights);
  r.stars = won ? f.hp >= f.max * .6 ? 3 : f.hp >= f.max * .3 ? 2 : 1 : 0;
  r.xp = Math.round(stop.xp * (part || .25) * (1 + v.ship.sails * .1)); r.gold = Math.round((stop.gold * part + f.gold) * (1 + k.gold));
  v.xp += r.xp; r.to = levelOf(v.xp);
  if (won) {
    v.wins++; if (open && r.stars > (v.stars[stop.id] || 0)) v.stars[stop.id] = r.stars;
    if (stop.drop && !v.own.includes(stop.drop) && open) r.gear = stop.drop; else if (!first && st.voy.roll < .2) { const pool = Object.keys(GEAR).filter(id => GEAR[id].price && !v.own.includes(id)); r.gear = pool[Math.floor(st.voy.roll * 5 * pool.length)] || ''; }
    if (r.gear) { v.own.push(r.gear); const slot = GEAR[r.gear].slot; if (!v.worn[slot]) v.worn[slot] = r.gear; }
    if (f.n.turns > 2) for (const j of jobsNow(v)) if (j.ok({ ...f.n, gold: f.gold }, f)) { v.jobs.push(j.id); r.jobs.push(j.id); r.gold += j.gold; }
    if (stop.boss && open && !v.bottles.includes(SEAS[0].id)) { v.bottles.push(SEAS[0].id); r.bottle = true; }
  }
  r.learn = known(v).filter(id => !had.includes(id));
  r.loot = f.loot || null; for (const k in r.loot) v.salvage[k] += r.loot[k];
  s.gold += r.gold; v.last = r; return r;
}

// ---------- the save ----------
const KEY = 'gn.stormglass';
export const loadSave = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } const d = fresh(), v = s.v && typeof s.v === 'object' ? s.v : {}; return { ...s, gold: s.gold || 0, beat: s.beat || {}, v: { ...d, ...v, ship: { ...d.ship, ...v.ship }, salvage: { ...d.salvage, ...v.salvage } } }; };
export const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };
