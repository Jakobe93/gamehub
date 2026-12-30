// Dreadgate rules: a dark tower defense for 1 to 6 on the real-time engine (js/rt.js). The host runs everything here.
// Monsters walk a road to the gate; players build towers on the stone plots, steer a hero, and pick relics between
// waves. Everyone has their own gold, towers, hero and relics; the gate's health is shared.
import { CHAPTERS } from './dreadgate-story.js';
export const W = 900, H = 1200;

// ---------- monsters ----------
// hp, speed (units a second), armour (against steel), ward (against magic), gold, lives lost at the gate, melee damage
export const MOBS = {
  ghoul: { name: 'Ghoul', hp: 44, sp: 60, gold: 5, dmg: 7, r: 15, cost: 1 },
  skeleton: { name: 'Bonewalker', hp: 74, sp: 52, arm: 0.35, gold: 7, dmg: 10, r: 15, cost: 1.7 },
  hound: { name: 'Flayhound', hp: 38, sp: 118, gold: 5, dmg: 8, r: 15, cost: 1.3 },
  gargoyle: { name: 'Gargoyle', hp: 66, sp: 74, arm: 0.2, gold: 8, dmg: 0, r: 16, fly: 1, cost: 2 },
  wraith: { name: 'Wraith', hp: 82, sp: 62, ward: 0.35, gold: 10, dmg: 12, r: 15, veil: 1, cost: 2.6 },
  cultist: { name: 'Cultist', hp: 125, sp: 48, ward: 0.3, gold: 12, dmg: 9, r: 15, heal: 1, cost: 3 },
  bloat: { name: 'Bloatcorpse', hp: 290, sp: 38, gold: 15, dmg: 20, r: 20, lives: 2, split: ['maggot', 5], cost: 5 },
  maggot: { name: 'Maggot', hp: 24, sp: 88, gold: 1, dmg: 4, r: 9, cost: 0.4 },
  brute: { name: 'Brute', hp: 480, sp: 34, arm: 0.25, gold: 22, dmg: 42, r: 23, lives: 3, cost: 7.5 },
  knight: { name: 'Black Knight', hp: 330, sp: 45, arm: 0.65, gold: 20, dmg: 30, r: 18, lives: 2, cost: 6.5 },
  gravelord: { name: 'The Gravelord', boss: 1, hp: 4600, sp: 24, arm: 0.35, gold: 250, dmg: 90, r: 40, lives: 20, cost: 0, spell: 'raise', info: 'Calls Bonewalkers up out of the road' },
  matron: { name: 'The Drowned Matron', boss: 1, hp: 5400, sp: 24, ward: 0.35, gold: 280, dmg: 80, r: 42, lives: 20, cost: 0, spell: 'spawn', info: 'Spills maggots down the road and heals as she does' },
  tyrant: { name: 'The Furnace Tyrant', boss: 1, hp: 6400, sp: 23, arm: 0.4, ward: 0.15, gold: 300, dmg: 130, r: 42, lives: 20, cost: 0, spell: 'slam', info: 'His slam stops the towers around him and flattens anyone close' },
  paleking: { name: 'The Pale King', boss: 1, hp: 6700, sp: 23, arm: 0.35, ward: 0.35, gold: 400, dmg: 120, r: 42, lives: 20, cost: 0, spell: 'dread', info: 'The towers around him go still when he screams' },
  spiderling: { name: 'Spiderling', hp: 34, sp: 98, gold: 3, dmg: 6, r: 12, cost: 0.8 },
  deckhand: { name: 'Drowned Deckhand', hp: 118, sp: 50, ward: 0.25, gold: 10, dmg: 14, r: 16, cost: 2.4 },
  zealot: { name: 'Zealot', hp: 96, sp: 56, gold: 9, dmg: 16, r: 15, rage: 1, cost: 2.2 },
  headsman: { name: 'The Headsman', boss: 1, hp: 6200, sp: 24, arm: 0.35, gold: 320, dmg: 140, r: 42, lives: 20, cost: 0, spell: 'rally', info: 'His rally makes every monster near him run' },
  blackwake: { name: 'Captain Blackwake', boss: 1, hp: 6400, sp: 24, arm: 0.15, ward: 0.35, gold: 340, dmg: 100, r: 42, lives: 20, cost: 0, spell: 'barrage', info: 'His cannons knock out three towers at a time' },
  weaver: { name: 'The Weaver', boss: 1, hp: 6600, sp: 26, arm: 0.3, ward: 0.1, gold: 360, dmg: 95, r: 44, lives: 20, cost: 0, spell: 'brood', info: 'Webs the nearest towers and sends spiderlings down every road' },
  cardinal: { name: 'The Blood Cardinal', boss: 1, hp: 7200, sp: 22, arm: 0.2, ward: 0.4, gold: 450, dmg: 110, r: 42, lives: 20, cost: 0, spell: 'blink', info: 'Steps from one road to another, and Zealots follow him' },
  // the two duellists: every hit on a hero or a soldier heals them (duel), and they get up once more when they fall
  duellist: { name: 'The Frost Duellist', boss: 1, duel: 1, hp: 4900, sp: 23, arm: 0.2, ward: 0.25, gold: 380, dmg: 90, r: 40, lives: 20, cost: 0, spell: 'lunge', info: 'Heals with every hit on a hero or a soldier, and rises once more' },
  bloomwarden: { name: 'The Bloomwarden', boss: 1, duel: 1, hp: 5200, sp: 23, arm: 0.15, ward: 0.3, gold: 420, dmg: 85, r: 40, lives: 20, cost: 0, spell: 'petals', info: 'Heals with every hit on a hero or a soldier, and rises once more' },
};
// what a monster can do besides walk: what it says when you tap it, and how much dearer it makes the monster
const TRAITS = {
  fly: ['Flies over soldiers and heroes'], veil: ['Veiled: towers can\'t aim at it until an Eye or a hero is near'], heal: ['Heals the monsters around it'], rage: ['Runs faster the more you hurt it'],
  split: [m => m.split[1] > 1 ? `Bursts into ${m.split[1]} ${MOBS[m.split[0]].name}s` : `A ${MOBS[m.split[0]].name} crawls out of it`], boom: ['Explodes when it dies: keep soldiers and heroes clear', 1.08], regen: ['Heals itself unless it burns or is poisoned', 1.15], shell: ['A shield soaks up damage first', 1.35],
  cold: ['Cold doesn\'t slow it', 1.05], hot: ['Doesn\'t burn', 1.03], dry: ['Poison barely works on it', 1.03], leap: ['Jumps past the first one who blocks it', 1.08], dash: ['Runs twice as fast until it is hit', 1.12], dodge: ['Dodges a quarter of all bolts', 1.15],
  drum: ['Drives the monsters around it on', 1.3], bless: ['Shields the monsters around it', 1.3], raise: [m => `Calls up ${MOBS[m.raise].name}s as it goes`, 1.45], knell: ['Its death stops the nearest tower for a moment', 1.05], rob: ['Takes 25 gold from everyone if it gets through'],
};
// each map has its own cast. Most are kin to one of the old kinds: (kin, name, how much bigger, what is different)
const CAST = {
  gravedigger: ['skeleton', 'Gravedigger', 1.1, { arm: 0.1, dmg: 16 }], pallbearer: ['brute', 'Pallbearer', 0.95, { split: ['skeleton', 2] }], cryptrat: ['hound', 'Crypt Rat', 0.8, { sp: 126 }], mourner: ['wraith', 'Mourner', 1, {}], carrion: ['gargoyle', 'Carrion Crow', 0.8, { arm: 0, sp: 86 }], boneheap: ['bloat', 'Boneheap', 0.9, { arm: 0.3, split: ['skeleton', 2], dry: 1 }], candlewight: ['cultist', 'Candlewight', 1, { hot: 1 }], tombgolem: ['knight', 'Tomb Golem', 1.4, { sp: 36, dry: 1 }], sexton: ['deckhand', 'Sexton', 1, { drum: 1, knell: 1 }],
  leech: ['maggot', 'Leech', 1.7, { sp: 74, regen: 1 }], drownedmonk: ['ghoul', 'Drowned Monk', 1.3, { sp: 52 }], miretoad: ['deckhand', 'Mire Toad', 1.3, { leap: 1 }], reedstalker: ['wraith', 'Reed Stalker', 1.1, { sp: 56 }], eelman: ['hound', 'Eelman', 1.3, { sp: 106 }], mosshulk: ['brute', 'Moss Hulk', 0.95, { arm: 0.1, regen: 1 }], marshfly: ['gargoyle', 'Marsh Fly', 0.65, { arm: 0, sp: 92 }], bogwitch: ['cultist', 'Bog Witch', 0.95, { raise: 'leech' }], rustknight: ['knight', 'Rusted Templar', 1.1, { arm: 0.55 }],
  cinderling: ['spiderling', 'Cinderling', 1, { hot: 1 }], emberghoul: ['ghoul', 'Ember Ghoul', 1.1, { boom: 45 }], magmabrute: ['brute', 'Magma Brute', 1.05, { hot: 1 }], ashwraith: ['wraith', 'Ash Wraith', 0.95, { hot: 1 }], firebat: ['gargoyle', 'Fire Bat', 0.9, { arm: 0, hot: 1 }], forgeslave: ['zealot', 'Forge Slave', 1.2, {}], slagknight: ['knight', 'Slag Knight', 1, { hot: 1 }], pyreacolyte: ['cultist', 'Pyre Acolyte', 1, { hot: 1 }], salamander: ['hound', 'Lava Salamander', 2, { sp: 96, hot: 1 }],
  squire: ['ghoul', 'Squire', 1.1, { arm: 0.15 }], frozenguard: ['skeleton', 'Frozen Guard', 1.05, { cold: 1 }], snowwolf: ['hound', 'Snow Wolf', 1.1, { cold: 1 }], palelady: ['wraith', 'Pale Lady', 1, { cold: 1 }], whiteowl: ['gargoyle', 'White Owl', 0.95, { arm: 0, cold: 1 }], snowbeast: ['brute', 'Snow Beast', 1, { cold: 1, sp: 38 }], herald: ['deckhand', 'Herald', 0.95, { drum: 1 }], icegolem: ['knight', 'Ice Golem', 0.95, { arm: 0.35, cold: 1, shell: 1 }], alchemist: ['cultist', 'Frost Alchemist', 0.95, { cold: 1 }],
  condemned: ['ghoul', 'Condemned', 1.2, {}], cutpurse: ['hound', 'Cutpurse', 1.1, { sp: 90, dash: 1, rob: 1 }], turnkey: ['brute', 'Turnkey', 1.05, { arm: 0.3 }], gallowsbat: ['gargoyle', 'Gallows Bat', 0.9, { arm: 0.1 }], pillory: ['skeleton', 'Pillory Man', 1.15, { arm: 0.45, sp: 46 }], ironcage: ['knight', 'Iron Cage', 0.95, { dry: 1 }], chainwraith: ['wraith', 'Chain Wraith', 1.05, { arm: 0.25 }], rioter: ['zealot', 'Rioter', 1, {}], crier: ['deckhand', 'Town Crier', 0.9, { drum: 1, knell: 1 }],
  crabling: ['spiderling', 'Crabling', 1.3, { arm: 0.45, sp: 80 }], siren: ['cultist', 'Siren', 0.95, { heal: 0, bless: 1 }], anchorman: ['brute', 'Anchor Man', 1.15, { sp: 31 }], bonegull: ['gargoyle', 'Bone Gull', 0.85, { sp: 82 }], powderman: ['ghoul', 'Powder Man', 1.5, { sp: 70, boom: 110 }], barnacle: ['knight', 'Barnacle Knight', 1.05, { arm: 0.6 }], lanternghost: ['wraith', 'Lantern Ghost', 1.1, {}], tidewalker: ['deckhand', 'Tide Walker', 1.4, { regen: 1 }], corsair: ['skeleton', 'Corsair', 1.05, { arm: 0.2, dmg: 15, dodge: 1 }],
  silkwalker: ['ghoul', 'Silkwalker', 1.6, { sp: 48, split: ['spiderling', 1] }], broodmother: ['bloat', 'Broodmother', 1, { split: ['spiderling', 4] }], deathmoth: ['gargoyle', 'Death Moth', 0.9, { arm: 0, ward: 0.3 }], mantis: ['zealot', 'Mantis', 1.1, { rage: 0, sp: 78, dodge: 1 }], centipede: ['hound', 'Centipede', 2.2, { arm: 0.35, sp: 84 }], hornbeetle: ['knight', 'Horn Beetle', 1.1, {}], webpriest: ['cultist', 'Web Priest', 0.95, { raise: 'spiderling' }], webghost: ['wraith', 'Web Ghost', 0.95, {}], grub: ['maggot', 'Grub', 2, { sp: 66 }],
  chorister: ['ghoul', 'Chorister', 1.2, { ward: 0.2 }], censer: ['cultist', 'Censer Bearer', 0.95, { bless: 1 }], glassgargoyle: ['gargoyle', 'Glass Gargoyle', 0.9, { ward: 0.3, dodge: 1 }], inquisitor: ['knight', 'Inquisitor', 1, { ward: 0.2 }], confessor: ['wraith', 'Confessor', 1.05, {}], bloodhound: ['hound', 'Blood Hound', 1.2, { sp: 96, dash: 1 }], organgolem: ['brute', 'Organ Golem', 1, { dry: 1, drum: 1 }], candleimp: ['spiderling', 'Candle Imp', 0.95, { hot: 1 }], crusader: ['skeleton', 'Crusader', 0.95, { shell: 1 }],
  courtier: ['ghoul', 'Courtier', 1.15, {}], fencer: ['zealot', 'Fencer', 0.95, { rage: 0, sp: 72, dodge: 1, leap: 1 }], fiddler: ['deckhand', 'Fiddler', 0.9, { drum: 1 }], marble: ['knight', 'Marble Guard', 1.1, { dry: 1, sp: 40 }], frostmaid: ['cultist', 'Frost Maid', 0.95, { heal: 0, bless: 1, cold: 1 }], icefalcon: ['gargoyle', 'Ice Falcon', 0.8, { sp: 90, cold: 1 }], halberdier: ['skeleton', 'Halberdier', 1.1, { dmg: 18 }], icecarver: ['brute', 'Ice Carver', 1.05, { cold: 1 }], uninvited: ['wraith', 'Uninvited Guest', 1.05, { knell: 1 }],
  petalhusk: ['ghoul', 'Petal Husk', 1.1, { regen: 1 }], thornling: ['spiderling', 'Thornling', 1, {}], vinehound: ['hound', 'Vine Hound', 1.2, { regen: 1 }], gardener: ['skeleton', 'Dead Gardener', 1.1, { arm: 0.1, dmg: 20 }], wasp: ['gargoyle', 'Scarlet Wasp', 0.7, { arm: 0, sp: 98 }], sporebloat: ['bloat', 'Spore Bloat', 0.95, { split: ['thornling', 3], boom: 60 }], rosegolem: ['brute', 'Rose Golem', 0.95, { regen: 1, arm: 0.35 }], seedpriest: ['cultist', 'Seed Priest', 0.95, { raise: 'thornling' }],
};
for (const [k, [as, name, x, o]] of Object.entries(CAST)) { const b = MOBS[as], m = MOBS[k] = { ...b, name, as, hp: Math.round(b.hp * x), gold: Math.max(1, Math.round(b.gold * x)), cost: b.cost * x, r: Math.round(b.r * Math.sqrt(x)), ...o }; for (const t in TRAITS) if (o[t] && TRAITS[t][1]) m.cost *= TRAITS[t][1]; }
for (const m of Object.values(MOBS)) m.info ||= Object.keys(TRAITS).filter(t => m[t]).map(t => typeof TRAITS[t][0] === 'string' ? TRAITS[t][0] : TRAITS[t][0](m)).join('. ') || (m.arm >= 0.5 ? 'Heavy armour: use magic or plague' : m.arm >= 0.2 ? 'Wears armour' : m.ward >= 0.2 ? 'Resists magic' : '');
const asOf = k => MOBS[k].as || k, SMALL = ['maggot', 'spiderling'];
export const MOB_IDS = Object.keys(MOBS);
export const AFFIX = {
  swift: ['Swift', 'Moves 45% faster'], iron: ['Ironhide', 'Much more armour'], vamp: ['Undying', 'Heals itself unless it burns or is poisoned'],
  shield: ['Shielded', 'A barrier soaks up damage first'], split: ['Teeming', 'Bursts into ghouls'], ward: ['Warded', 'Resists magic'],
};
export const AFFIX_IDS = Object.keys(AFFIX);

// ---------- towers ----------
// lv: three levels, then two final forms (a, b). dmg types: steel (armour), magic (ward), plague (nothing stops it)
export const TOWERS = {
  bolt: { name: 'Bolt Tower', info: 'Steel. Quick, long reach, one target at a time.', type: 'steel', lv: [
    { cost: 70, dmg: 13, rate: 0.7, range: 170 }, { cost: 65, dmg: 23, rate: 0.66, range: 182 }, { cost: 120, dmg: 38, rate: 0.6, range: 196 }],
    a: { name: 'Repeater', info: 'Fires at four monsters at once', cost: 270, dmg: 34, rate: 0.48, range: 200, multi: 4 },
    b: { name: 'Siege Arbalest', info: 'A huge spear that goes through armour and everything behind', cost: 290, dmg: 195, rate: 1.9, range: 310, pen: 0.7, pierce: 1 } },
  pyre: { name: 'Pyre Shrine', info: 'Magic. Fire splashes and keeps burning.', type: 'magic', lv: [
    { cost: 100, dmg: 19, rate: 1.3, range: 145, splash: 50, burn: 6 }, { cost: 90, dmg: 33, rate: 1.25, range: 153, splash: 54, burn: 11 }, { cost: 170, dmg: 56, rate: 1.2, range: 162, splash: 60, burn: 18 }],
    a: { name: 'Hellmouth', info: 'Breathes a constant stream of fire at close range', cost: 330, dmg: 19, rate: 0.15, range: 145, cone: 1, burn: 30 },
    b: { name: 'Skyfall', info: 'Calls down meteors that leave the ground burning', cost: 350, dmg: 210, rate: 3.6, range: 300, splash: 92, burn: 24, meteor: 1 } },
  frost: { name: 'Rime Spire', info: 'Magic. Slows everything around it.', type: 'magic', lv: [
    { cost: 90, dmg: 5, rate: 0.8, range: 118, slow: 0.28, aura: 1 }, { cost: 80, dmg: 10, rate: 0.8, range: 126, slow: 0.36, aura: 1 }, { cost: 150, dmg: 18, rate: 0.8, range: 136, slow: 0.44, aura: 1 }],
    a: { name: 'Deep Winter', info: 'Freezes everything in reach solid every few seconds', cost: 280, dmg: 30, rate: 0.8, range: 150, slow: 0.46, aura: 1, freeze: 1.5 },
    b: { name: 'Shatterspire', info: 'Chilled monsters take 30% more damage from everyone', cost: 300, dmg: 26, rate: 0.8, range: 150, slow: 0.5, aura: 1, vuln: 0.3 } },
  crypt: { name: 'Crypt', info: 'Raises three skeletons who hold monsters on the road.', type: 'steel', lv: [
    { cost: 80, units: 3, uhp: 70, dmg: 7, rate: 1, range: 150 }, { cost: 75, units: 3, uhp: 125, dmg: 12, rate: 1, range: 158 }, { cost: 140, units: 3, uhp: 210, dmg: 20, rate: 1, range: 166 }],
    a: { name: 'Dread Knights', info: 'Three armoured giants who barely die', cost: 280, units: 3, uhp: 560, uarm: 0.45, dmg: 46, rate: 1, range: 175, big: 1 },
    b: { name: 'Revenants', info: 'Five fast killers who explode when they fall', cost: 280, units: 5, uhp: 170, dmg: 38, rate: 0.75, range: 175, burst: 110 } },
  storm: { name: 'Storm Obelisk', info: 'Magic. Lightning jumps between monsters.', type: 'magic', lv: [
    { cost: 130, dmg: 24, rate: 1.5, range: 155, jumps: 3 }, { cost: 115, dmg: 40, rate: 1.45, range: 163, jumps: 4 }, { cost: 210, dmg: 64, rate: 1.4, range: 172, jumps: 5 }],
    a: { name: 'Tempest', info: 'Lightning jumps between ten monsters', cost: 380, dmg: 82, rate: 1.15, range: 182, jumps: 10 },
    b: { name: 'Judgement', info: 'One giant strike on the strongest monster, and a stun', cost: 390, dmg: 430, rate: 2.5, range: 250, jumps: 1, stun: 0.8, strong: 1 } },
  plague: { name: 'Plague Cauldron', info: 'Plague. Poison clouds that ignore armour and wards.', type: 'plague', lv: [
    { cost: 110, dps: 15, rate: 2.6, range: 150, pool: 52, dur: 3.6 }, { cost: 100, dps: 27, rate: 2.5, range: 158, pool: 56, dur: 3.8 }, { cost: 180, dps: 44, rate: 2.4, range: 166, pool: 60, dur: 4 }],
    a: { name: 'Contagion', info: 'Poisoned monsters leave a new cloud when they die', cost: 340, dps: 66, rate: 2.2, range: 175, pool: 66, dur: 4.2, spread: 1 },
    b: { name: 'Rotmaker', info: 'Poison halves armour and wards, and slows', cost: 330, dps: 52, rate: 2.2, range: 180, pool: 70, dur: 4.4, corrode: 0.5, slow: 0.22 } },
  eye: { name: 'Watching Eye', info: 'Shows veiled monsters and makes towers around it stronger.', type: 'aid', lv: [
    { cost: 110, range: 135, buff: 0.1 }, { cost: 90, range: 150, buff: 0.15 }, { cost: 150, range: 165, buff: 0.2, haste: 0.08 }],
    a: { name: 'War Totem', info: 'Towers around it hit 35% harder and 15% faster', cost: 300, range: 175, buff: 0.35, haste: 0.15 },
    b: { name: 'Blood Altar', info: 'Monsters that die near it pay 50% more gold', cost: 260, range: 185, buff: 0.2, haste: 0.08, greed: 0.5 } },
  // hook: how far it drags what it catches back down the road
  gibbet: { name: 'Chain Gibbet', info: 'Steel. Hooks a monster and drags it back down the road.', type: 'steel', lv: [
    { cost: 120, dmg: 38, rate: 3.8, range: 155, hook: 100 }, { cost: 105, dmg: 66, rate: 3.6, range: 163, hook: 120 }, { cost: 190, dmg: 112, rate: 3.3, range: 172, hook: 140 }],
    a: { name: 'Butcher\'s Wheel', info: 'Three hooks at once', cost: 330, dmg: 135, rate: 3, range: 182, hook: 160, hooks: 3 },
    b: { name: 'Iron Maiden', info: 'Shuts the strongest monster inside for 3 seconds, then crushes it', cost: 360, dmg: 320, rate: 5, range: 178, maiden: 3, crush: 0.3 } },
  // min: closer than this it can't hit
  mortar: { name: 'Bone Mortar', info: 'Steel. The longest reach of all. Can\'t hit what is close or what flies.', type: 'steel', lv: [
    { cost: 140, dmg: 46, rate: 3, range: 320, min: 120, splash: 56 }, { cost: 125, dmg: 80, rate: 2.9, range: 340, min: 120, splash: 60 }, { cost: 220, dmg: 132, rate: 2.8, range: 360, min: 120, splash: 66 }],
    a: { name: 'Ossuary', info: 'Every shell bursts into five more', cost: 390, dmg: 120, rate: 2.8, range: 375, min: 120, splash: 66, shards: 5 },
    b: { name: 'Gravebreaker', info: 'One giant shell that stuns and cracks armour', cost: 410, dmg: 420, rate: 4.4, range: 390, min: 120, splash: 96, stun: 1, crack: 5 } },
  // souls: how many it can hold. Each one makes it hit 4% harder
  soul: { name: 'Soul Lantern', info: 'Magic. Keeps the soul of what dies near it. More souls, harder hits.', type: 'magic', lv: [
    { cost: 110, dmg: 29, rate: 1, range: 155, souls: 12 }, { cost: 105, dmg: 52, rate: 0.95, range: 164, souls: 16 }, { cost: 190, dmg: 92, rate: 0.9, range: 174, souls: 20 }],
    a: { name: 'Wisp Host', info: 'Souls fly out and hunt on their own', cost: 340, dmg: 118, rate: 0.8, range: 186, wisp: 190 },
    b: { name: 'The Reaper', info: 'Spends every soul on one blow to the strongest monster', cost: 370, dmg: 122, rate: 0.85, range: 186, souls: 30, reap: 120 } },
  thorn: { name: 'Thorn Altar', info: 'Plague. Grows thorns on the road. Whatever walks over them bleeds.', type: 'plague', lv: [
    { cost: 120, dps: 12, rate: 3, range: 140, pool: 46, dur: 14, beds: 3 }, { cost: 105, dps: 22, rate: 2.8, range: 148, pool: 48, dur: 14, beds: 4 }, { cost: 185, dps: 40, rate: 2.6, range: 156, pool: 50, dur: 14, beds: 5 }],
    a: { name: 'Black Briar', info: 'Now and then the thorns rise and close the road for 2 seconds', cost: 340, dps: 58, rate: 2.4, range: 164, pool: 54, dur: 14, beds: 6, wall: 2 },
    b: { name: 'Blood Roses', info: 'Every 25 monsters that die in the thorns heal the gate by 1', cost: 320, dps: 74, rate: 2.4, range: 164, pool: 54, dur: 14, beds: 6, rose: 25 } },
  // dig: gold a time, up to `digs` times a wave, so holding a wave open earns nothing
  robber: { name: 'Grave Robber', info: 'Digs up gold all through the wave.', type: 'aid', lv: [
    { cost: 130, dig: 5, rate: 4, digs: 6, range: 110 }, { cost: 110, dig: 9, rate: 4, digs: 6, range: 110 }, { cost: 180, dig: 16, rate: 4, digs: 6, range: 110 }],
    a: { name: 'Tomb Raiders', info: 'Every fourth wave they dig up a chest', cost: 340, dig: 20, rate: 4, digs: 6, range: 110, chest: 4 },
    b: { name: 'Counting House', info: 'After every wave it pays 5% on the gold you saved, up to 100', cost: 320, dig: 20, rate: 4, digs: 6, range: 110, pays: 0.05, most: 100 } },
  raven: { name: 'Raven Roost', info: 'Steel. Its ravens fly anywhere on the map. Twice the damage to flyers.', type: 'steel', lv: [
    { cost: 120, dmg: 19, rate: 1.5, range: 2400 }, { cost: 110, dmg: 34, rate: 1.4, range: 2400 }, { cost: 195, dmg: 66, rate: 1.3, range: 2400 }],
    a: { name: 'Murder of Crows', info: 'Five ravens hunt at once', cost: 360, dmg: 44, rate: 1.5, range: 2400, flock: 5 },
    b: { name: 'The Great Raven', info: 'Every 9 seconds it carries a monster back to where it came in', cost: 390, dmg: 155, rate: 1.4, range: 2400, carry: 9 } },
  knell: { name: 'Death Knell', info: 'Magic. Every toll of the bell hurts everything around it.', type: 'magic', lv: [
    { cost: 130, dmg: 31, rate: 2.4, range: 126 }, { cost: 115, dmg: 54, rate: 2.3, range: 134 }, { cost: 200, dmg: 88, rate: 2.2, range: 142 }],
    a: { name: 'Funeral Bell', info: 'Each toll in a wave hits 8% harder than the last, up to three times as hard', cost: 370, dmg: 98, rate: 2.1, range: 156, grow: 0.08 },
    b: { name: 'Screaming Bell', info: 'Every third toll sends them running the wrong way', cost: 360, dmg: 122, rate: 2.2, range: 156, fear: 1.5 } },
  // share: how hard its copies hit next to the real one. Ranks bought for the real one are not copied
  mirror: { name: 'Black Mirror', info: 'Copies the tower beside it: same attack, from the glass.', type: 'magic', lv: [
    { cost: 110, share: 0.5, range: 132 }, { cost: 115, share: 0.65, range: 132 }, { cost: 200, share: 0.8, range: 132 }],
    a: { name: 'Hall of Mirrors', info: 'Copies two towers at once', cost: 400, share: 0.8, range: 132, two: 1 },
    b: { name: 'Blood Mirror', info: 'Hit a monster near it and up to four beside it bleed too', cost: 380, share: 0.85, range: 150, blood: 0.12 } },
};
export const TOWER_IDS = Object.keys(TOWERS);
export const statOf = (k, lv, form) => form ? TOWERS[k][form] : TOWERS[k].lv[lv - 1];
// after its final form a tower keeps going: ranks in three tracks, each rank dearer, and a choice of perk every fifth rank
export const TRACKS = ['Power', 'Speed', 'Reach'], REACH_MAX = 10;
export const rankCost = (tr, n) => Math.round([250, 262, 226][tr] * 1.17 ** n / 5) * 5;
const hits = k => !['eye', 'crypt', 'plague', 'thorn', 'robber', 'mirror'].includes(k), pools = k => k === 'plague' || k === 'thorn';
// f: which towers can have it; a: what it does to the tower's numbers
export const PERKS = {
  heavy: { n: 'Heavy Hand', i: '25% more damage', f: k => hits(k), a: s => { s.dmg *= 1.25; } },
  keen: { n: 'Keen Edge', i: 'A 15% chance to hit for 2.5 times the damage', f: k => hits(k), a: s => { s.crit = 0.15; } },
  king: { n: 'Kingslayer', i: '35% more damage to bosses and elites', f: k => hits(k), a: s => { s.king = 0.35; } },
  mercy: { n: 'No Mercy', i: 'Kills anything under 10% health (not bosses)', f: k => hits(k), a: s => { s.exec = 0.1; } },
  bounty: { n: 'Bounty', i: 'You get 40% more gold for what it kills', f: k => hits(k), a: s => { s.bounty = 0.4; } },
  numb: { n: 'Numbing Blows', i: 'Some hits stun for a moment', f: k => hits(k) && k !== 'frost', a: s => { s.numb = 0.09 * Math.min(1.5, s.rate); } },
  far: { n: 'Far Sight', i: '15% more range', f: k => k !== 'robber' && k !== 'raven', a: s => { s.range *= 1.15; } },
  bolts: { n: 'Full Quiver', i: 'Fires two more bolts', f: (k, f) => k === 'bolt' && f === 'a', a: s => { s.multi += 2; } },
  broad: { n: 'Broadhead', i: 'The spear is twice as wide', f: (k, f) => k === 'bolt' && f === 'b', a: s => { s.wide = 2; } },
  jaws: { n: 'Wide Jaws', i: 'The flames fan out much wider', f: (k, f) => k === 'pyre' && f === 'a', a: s => { s.fan = 0.75; } },
  twin: { n: 'Twin Meteors', i: 'A second, smaller meteor follows the first', f: (k, f) => k === 'pyre' && f === 'b', a: s => { s.twin = 0.6; } },
  scorch: { n: 'Scorched Earth', i: 'The ground burns three times as long', f: (k, f) => k === 'pyre' && f === 'b', a: s => { s.fire = 3; } },
  rock: { n: 'Heavy Rock', i: 'Stuns everything it lands on for a second', f: (k, f) => k === 'pyre' && f === 'b', a: s => { s.stun = 1; } },
  winter: { n: 'Long Winter', i: 'The freeze lasts 0.7 seconds longer', f: (k, f) => k === 'frost' && f === 'a', a: s => { s.freeze += 0.7; } },
  brittle: { n: 'Brittle', i: 'Chilled monsters take 45% more, not 30%', f: (k, f) => k === 'frost' && f === 'b', a: s => { s.vuln = 0.45; } },
  bite: { n: 'Bitter Cold', i: 'Its slow is 15% stronger', f: k => k === 'frost', a: s => { s.slow *= 1.15; } },
  chain: { n: 'Long Chain', i: 'Lightning jumps five more times', f: (k, f) => k === 'storm' && f === 'a', a: s => { s.jumps += 5; } },
  second: { n: 'Second Verdict', i: 'Strikes the next strongest too', f: (k, f) => k === 'storm' && f === 'b', a: s => { s.two = 1; } },
  more: { n: 'Open Graves', i: 'One more soldier', f: (k, f) => k === 'crypt' && f === 'a', a: s => { s.units++; } },
  bones: { n: 'Old Bones', i: 'Soldiers have 45% more health', f: k => k === 'crypt', a: s => { s.uhp *= 1.45; } },
  blades: { n: 'Fresh Blades', i: 'Soldiers do 35% more damage', f: k => k === 'crypt', a: s => { s.dmg *= 1.35; } },
  restless: { n: 'Restless', i: 'Fallen soldiers come back twice as fast', f: k => k === 'crypt', a: s => { s.back = (s.back || 1) * 2; } },
  linger: { n: 'Lingering', i: 'Clouds and thorns last half as long again', f: pools, a: s => { s.dur *= 1.5; } },
  billow: { n: 'Billowing', i: 'Clouds and thorns are 30% bigger', f: pools, a: s => { s.pool *= 1.3; } },
  venom: { n: 'Pure Venom', i: 'Poison and thorns are 30% stronger', f: pools, a: s => { s.dps *= 1.3; } },
  tar: { n: 'Black Tar', i: 'Clouds slow by 25%', f: (k, f) => k === 'plague' && f === 'a', a: s => { s.slow = 0.25; } },
  gaze: { n: 'Burning Gaze', i: 'Its damage boost grows by 10%', f: k => k === 'eye', a: s => { s.buff += 0.1; } },
  reel: { n: 'Long Chain', i: 'Drags them 40% further back', f: (k, f) => k === 'gibbet' && f === 'a', a: s => { s.hook *= 1.4; } },
  spikes: { n: 'Longer Spikes', i: 'Holds them a second longer', f: (k, f) => k === 'gibbet' && f === 'b', a: s => { s.maiden++; } },
  crater: { n: 'Crater', i: 'The blast is 30% wider', f: k => k === 'mortar', a: s => { s.splash *= 1.3; } },
  crowd: { n: 'Restless Host', i: 'Every soul sends out two wisps', f: (k, f) => k === 'soul' && f === 'a', a: s => { s.pair = 1; } },
  harvest: { n: 'Harvest', i: 'Holds 10 more souls', f: (k, f) => k === 'soul' && f === 'b', a: s => { s.souls += 10; } },
  hedge: { n: 'Hedge', i: 'Two more beds of thorns', f: k => k === 'thorn', a: s => { s.beds += 2; } },
  deep: { n: 'Deeper Graves', i: 'Digs up 35% more gold', f: k => k === 'robber', a: s => { s.dig *= 1.35; } },
  shift: { n: 'Night Shift', i: 'Digs three more times a wave', f: k => k === 'robber', a: s => { s.digs += 3; s.rate *= 0.7; } },
  tip: { n: 'A Good Tip', i: 'A chest every third wave', f: (k, f) => k === 'robber' && f === 'a', a: s => { s.chest = 3; } },
  usury: { n: 'Usury', i: 'Pays up to 60 more', f: (k, f) => k === 'robber' && f === 'b', a: s => { s.most += 60; } },
  brood: { n: 'Big Brood', i: 'Two more ravens', f: (k, f) => k === 'raven' && f === 'a', a: s => { s.flock += 2; } },
  talons: { n: 'Quick Talons', i: 'Carries one off every 6 seconds', f: (k, f) => k === 'raven' && f === 'b', a: s => { s.carry = 6; } },
  dirge: { n: 'Long Dirge', i: 'The tolls build up twice as fast', f: (k, f) => k === 'knell' && f === 'a', a: s => { s.grow *= 2; } },
  dread: { n: 'Pure Dread', i: 'They run for a second longer', f: (k, f) => k === 'knell' && f === 'b', a: s => { s.fear++; } },
  polish: { n: 'Polished Glass', i: 'Its copies hit 20% harder', f: k => k === 'mirror', a: s => { s.share *= 1.2; } },
  quicksilver: { n: 'Quicksilver', i: 'Its copies attack 15% faster', f: k => k === 'mirror', a: s => { s.back = (s.back || 1) * 1.15; } },
  third: { n: 'Third Pane', i: 'Copies one more tower', f: (k, f) => k === 'mirror' && f === 'a', a: s => { s.two++; } },
  cuts: { n: 'Deep Cuts', i: 'The others bleed half as much again', f: (k, f) => k === 'mirror' && f === 'b', a: s => { s.blood *= 1.5; } },
  drums: { n: 'War Drums', i: 'Towers around it fire 8% faster', f: k => k === 'eye', a: s => { s.haste = (s.haste || 0) + 0.08; } },
};
export const PERK_IDS = Object.keys(PERKS);

// two different towers side by side link up; each tower is in one link at most. a: what it does, to whichever of the two it helps
export const COMBO_AT = 132;
export const COMBOS = {
  shatter: { n: 'Shatter', i: 'Bolts do 40% more to slowed monsters', p: ['frost', 'bolt'], a: (s, k) => { if (k === 'bolt') s.shat = 0.4; } },
  wildfire: { n: 'Wildfire', i: 'Poison clouds catch fire and burn too', p: ['pyre', 'plague'], a: (s, k) => { if (k === 'plague') s.wild = 0.8; } },
  blackice: { n: 'Black Ice', i: 'Lightning jumps twice more, and hits slowed monsters 25% harder', j: 'Its strike hits slowed monsters 25% harder', p: ['storm', 'frost'], a: (s, k) => { if (k === 'storm') { s.shat = 0.25; if (!s.strong) s.jumps += 2; } } },
  firearrows: { n: 'Fire Arrows', i: 'Bolts set monsters alight', p: ['pyre', 'bolt'], a: (s, k) => { if (k === 'bolt') s.lit = 0.3; } },
  graverot: { n: 'Grave Rot', i: 'Soldiers poison what they hit', p: ['crypt', 'plague'], a: (s, k) => { if (k === 'crypt') s.rot = 0.6; } },
  stormeye: { n: 'Storm Eye', i: 'Every fifth strike stuns', p: ['storm', 'eye'], a: (s, k) => { if (k === 'storm') s.fifth = 1; } },
  hellguard: { n: 'Hellguard', i: 'Fallen soldiers explode', p: ['crypt', 'pyre'], a: (s, k) => { if (k === 'crypt') s.burst = Math.max((s.burst || 0) * 1.6, s.uhp * 0.45); } },
  blight: { n: 'Blight', i: 'Poison clouds are 40% bigger', p: ['eye', 'plague'], a: (s, k) => { if (k === 'plague') s.pool *= 1.4; } },
  scald: { n: 'Scald', i: 'Fire does 35% more to slowed monsters', p: ['pyre', 'frost'], a: (s, k) => { if (k === 'pyre') s.shat = 0.35; } },
  marksman: { n: 'Marksman', i: 'Bolts have a 15% chance to hit for 2.5 times the damage', p: ['bolt', 'eye'], a: (s, k) => { if (k === 'bolt') s.crit = (s.crit || 0) + 0.15; } },
  coldguard: { n: 'Cold Guard', i: 'Soldiers have 40% more health', p: ['crypt', 'frost'], a: (s, k) => { if (k === 'crypt') s.uhp *= 1.4; } },
  warband: { n: 'Warband', i: 'One more soldier', p: ['crypt', 'eye'], a: (s, k) => { if (k === 'crypt') s.units++; } },
  galvanised: { n: 'Galvanised', i: 'Soldiers strike 35% faster', p: ['storm', 'crypt'], a: (s, k) => { if (k === 'crypt') s.rate /= 1.35; } },
  chillfog: { n: 'Chill Fog', i: 'Poison clouds slow by 25%', p: ['frost', 'plague'], a: (s, k) => { if (k === 'plague') s.slow = Math.max(s.slow || 0, 0.25); } },
  beacon: { n: 'Beacon', i: 'Fire reaches 20% further', p: ['pyre', 'eye'], a: (s, k) => { if (k === 'pyre') s.range *= 1.2; } },
  meathook: { n: 'Cold Iron', i: 'What the hooks catch freezes for a second', p: ['gibbet', 'frost'], a: (s, k) => { if (k === 'gibbet') s.chill = 1; } },
  powder: { n: 'Hellfire Shells', i: 'Shells set the ground alight', p: ['mortar', 'pyre'], a: (s, k) => { if (k === 'mortar') s.lit = 0.22; } },
  lastrites: { n: 'Last Rites', i: 'Soldiers hit 30% harder', p: ['soul', 'crypt'], a: (s, k) => { if (k === 'crypt') s.dmg *= 1.3; } },
  nightshade: { n: 'Nightshade', i: 'Thorns do 35% more', p: ['thorn', 'plague'], a: (s, k) => { if (k === 'thorn') s.dps *= 1.35; } },
  treasure: { n: 'Treasure Map', i: 'Digs up 30% more gold', p: ['robber', 'eye'], a: (s, k) => { if (k === 'robber') s.dig *= 1.3; } },
  carrion: { n: 'Carrion Feast', i: 'Ravens hit 40% harder at whatever soldiers hold', p: ['raven', 'crypt'], a: (s, k) => { if (k === 'raven') s.feast = 0.4; } },
  requiem: { n: 'Requiem', i: 'The bell tolls 25% faster', p: ['knell', 'soul'], a: (s, k) => { if (k === 'knell') s.rate /= 1.25; } },
  prism: { n: 'Prism', i: 'The mirror\'s copies hit 25% harder', p: ['mirror', 'storm'], a: (s, k) => { if (k === 'mirror') s.share *= 1.25; } },
};
export const COMBO_IDS = Object.keys(COMBOS);
export const comboOf = (a, b) => COMBO_IDS.find(c => COMBOS[c].p.includes(a) && COMBOS[c].p.includes(b) && a !== b) || '';

// a tower's numbers with its ranks, perks and link worked in
export function statsFor(k, lv, form, rk, pk, cb) {
  const b = statOf(k, lv, form); if (!rk && !pk?.length && !cb) return b;
  const s = { ...b }, [p, q, r] = rk || [0, 0, 0], pw = 1.09 ** p, sp = 1 + 0.06 * q;
  for (const x of ['dmg', 'burn', 'dps', 'uhp', 'burst', 'wisp', 'reap', 'dig', 'share']) if (s[x]) s[x] *= pw;
  if (k === 'eye') { s.buff += 0.015 * p; if (q) s.haste = (s.haste || 0) + 0.008 * q; } else if (pools(k)) s.pool *= 1 + 0.03 * q; else { if (s.rate) s.rate /= sp; s.back = sp; if (s.digs) s.digs *= sp; }
  s.range *= 1 + 0.025 * Math.min(REACH_MAX, r); s.pw = pw;
  for (const x of pk || []) PERKS[x]?.a(s, k); if (cb) COMBOS[cb].a(s, k);
  return s;
}
export const reaches = k => k !== 'robber' && k !== 'raven';   // for these two reach means nothing
export const AIMS = ['first', 'strong', 'close', 'last'];
const SELL = 0.7;

// ---------- heroes ----------
export const HEROES = {
  warden: { name: 'Oathkeeper', info: 'Armoured and slow to die. Holds three monsters at once.', hp: 440, dmg: 22, rate: 0.9, range: 34, sp: 125, hold: 3, arm: 0.3, type: 'steel', skill: 'Leap Slam', sinfo: 'Leaps anywhere and stuns everything he lands on', cd: 26, two: { name: 'Rallying Cry', info: 'Towers around him fire 35% faster for 8 seconds, and he and his soldiers heal', cd: 38 } },
  witch: { name: 'Ash Witch', info: 'Throws fire from a distance.', hp: 240, dmg: 24, rate: 1, range: 165, sp: 130, hold: 1, type: 'magic', splash: 34, skill: 'Meteor', sinfo: 'Drops a meteor and leaves the ground burning', cd: 30, two: { name: 'Ring of Fire', info: 'Burns everything around her and throws it back down the road', cd: 34 } },
  hunter: { name: 'Nightstalker', info: 'Fast arrows, sees veiled monsters from far away.', hp: 260, dmg: 14, rate: 0.45, range: 200, sp: 160, hold: 1, type: 'steel', sight: 230, skill: 'Black Rain', sinfo: 'Arrows rain on one spot for three seconds', cd: 28, two: { name: 'Death Mark', info: 'The strongest monster takes 60% more damage from everyone for 9 seconds', cd: 32 } },
  caller: { name: 'Bonecaller', info: 'Drains life and raises the dead.', hp: 280, dmg: 20, rate: 0.95, range: 150, sp: 125, hold: 1, type: 'plague', leech: 0.35, skill: 'Raise Dead', sinfo: 'A thrall, a reaper, a mage, a brute and a guard claw out of the ground to fight for a while', cd: 30, two: { name: 'Bone Prison', info: 'Locks everything around him in place for 3 seconds', cd: 36 } },
};
export const HERO_IDS = Object.keys(HEROES);
export const TWO_AT = 3;   // hero level that unlocks the second skill

// ---------- the skill tree: stars buy these for good ----------
// each branch is bought from the top down; the number is its price in stars
export const TREE = {
  war: { name: 'War', nodes: [['Sharpened Steel', '+6% steel damage', 1, { steel: 0.06 }], ['Drilled Ranks', 'Soldiers: +20% health and damage', 2, { unit: 0.2 }], ['Long Sights', '+5% tower range', 3, { range: 0.05 }], ['Killing Blow', 'Towers have an 8% chance to hit for 2.5 times the damage', 4, { crit: 0.08 }]] },
  arcane: { name: 'Sorcery', nodes: [['Old Words', '+6% magic damage', 1, { magic: 0.06 }], ['Virulence', '+12% plague damage', 2, { plague: 0.12 }], ['Deep Cold', 'Your slows are 15% stronger', 3, { slow: 0.15 }], ['Quickening', 'Towers attack 8% faster', 4, { rate: 0.08 }]] },
  hero: { name: 'Hero', nodes: [['Scarred Hide', 'Hero: +20% health', 1, { hhp: 0.2 }], ['Cruelty', 'Hero: +25% damage', 2, { hdmg: 0.25 }], ['Focus', 'Hero skills recharge 12% faster', 3, { cd: 0.12 }], ['Veteran', 'Your hero starts at level 3, with the second skill ready', 4, { vet: 1 }]] },
  fortune: { name: 'Fortune', nodes: [['Full Purse', 'Start with 40 more gold', 1, { start: 40 }], ['Haggler', 'Building and upgrading costs 4% less', 2, { cheap: 0.04 }], ['Toll', '+7% gold from kills', 3, { gold: 0.07 }], ['Thicker Gate', 'The gate starts with 3 more health (once per team)', 4, { gate: 3 }]] },
};
export const TREE_IDS = Object.keys(TREE);
// how many of each branch somebody owns: {war: 2, hero: 1}. Anything odd counts as nothing
export const cleanTree = t => { const o = {}; for (const b of TREE_IDS) { const n = t && Number.isInteger(t[b]) ? t[b] : 0; o[b] = n < 0 ? 0 : n > TREE[b].nodes.length ? TREE[b].nodes.length : n; } return o; };
// the kinds of monster somebody has finished in the book: {ghoul: 1}
export const cleanBook = b => { const o = {}; for (const k of Array.isArray(b) ? b : Object.keys(b && typeof b === 'object' ? b : {})) if (typeof k === 'string' && Object.hasOwn(MOBS, k)) o[k] = 1; return o; };
export const treeCost = t => TREE_IDS.reduce((a, b) => a + TREE[b].nodes.slice(0, t[b] || 0).reduce((x, n) => x + n[2], 0), 0);

// ---------- relics: magic (blue), rare (yellow), unique (orange) ----------
export const RELICS = {
  whet: ['Whetstone', '+10% steel damage', 1, { steel: 0.1 }], ember: ['Ember Shard', '+10% magic damage', 1, { magic: 0.1 }], vial: ['Black Vial', '+12% plague damage', 1, { plague: 0.12 }],
  ranks: ['Close Ranks', 'Your linked towers attack 15% faster', 1, { linked: 0.15 }], lone: ['Hermit\'s Lens', 'Your towers without a link hit 20% harder', 1, { lone: 0.2 }], purse: ['Impatient Purse', 'Calling a wave early pays you three times as much', 1, { early: 2 }],
  heart: ['Iron Heart', 'Hero: +30% health, +20% damage', 1, { hhp: 0.3, hdmg: 0.2 }], candle: ['Widow\'s Candle', 'When the gate is hurt, your towers attack 40% faster for 8 seconds', 1, { candle: 0.4 }],
  crown: ['Warlord\'s Crown', '+16% damage from every tower', 2, { steel: 0.16, magic: 0.16, plague: 0.16 }], fang: ['Wolf Fang', 'Towers have a 12% chance to hit for 2.5 times the damage', 2, { crit: 0.12 }],
  chain: ['Chain of Frost', 'Your slows are 25% stronger', 2, { slow: 0.25 }], hammer: ['Mason\'s Hammer', 'Building and upgrading costs 10% less', 2, { cheap: 0.1 }],
  banner: ['Rotting Banner', 'Soldiers: +45% health and damage', 2, { unit: 0.45 }], bell: ['Funeral Bell', 'Towers attack 14% faster', 2, { rate: 0.14 }], tome: ['Forbidden Tome', 'Hero: +60% damage, skill 20% faster', 2, { hdmg: 0.6, cd: 0.2 }],
  axe: ['The Headsman', 'Your towers kill anything under 12% health (not bosses)', 3, { exec: 0.12 }], tithe: ['Blood Tithe', 'After each wave gain 10% of your gold, up to 120', 3, { interest: 0.1 }],
  strings: ['Twin Strings', 'Your Bolt Towers fire one more bolt', 3, { strings: 1 }], coal: ['Undying Coal', 'Monsters that die burning explode', 3, { coal: 1 }],
  rod: ['Stormcaller\'s Rod', 'Your lightning jumps 3 more times', 3, { jumps: 3 }], frozen: ['Frozen Heart', 'Slowed monsters take 25% more from your towers', 3, { shatter: 0.25 }],
  oath: ['Gatekeeper\'s Oath', 'The gate heals 3 now and 1 after every wave', 3, { oath: 1 }],
};
export const RELIC_IDS = Object.keys(RELICS);

// ---------- hero gear: every boss drops two things, better ones on a harder difficulty ----------
// slot w(eapon), a(rmour) or c(harm); hero: who can wear it; m: what it gives as magic, rare and unique. The order is the picture sheet's
export const GEAR = {
  sword: { n: 'Notched Greatsword', s: 'w', hero: 'warden', boss: 'paleking', m: { hdmg: [0.15, 0.3, 0.5], steel: [0.03, 0.05, 0.08] } },
  staff: { n: 'Emberwood Staff', s: 'w', hero: 'witch', boss: 'tyrant', m: { hdmg: [0.15, 0.3, 0.5], magic: [0.03, 0.05, 0.08] } },
  bow: { n: 'Blackyew Bow', s: 'w', hero: 'hunter', boss: 'matron', m: { hdmg: [0.15, 0.3, 0.5], crit: [0.02, 0.04, 0.06] } },
  scythe: { n: 'Reaper\'s Scythe', s: 'w', hero: 'caller', boss: 'headsman', m: { hdmg: [0.15, 0.3, 0.5], plague: [0.04, 0.07, 0.1] } },
  plate: { n: 'Battered Breastplate', s: 'a', hero: 'warden', boss: 'gravelord', m: { hhp: [0.2, 0.4, 0.7] } },
  robe: { n: 'Blood Robe', s: 'a', hero: 'witch', boss: 'cardinal', m: { hhp: [0.12, 0.24, 0.4], cd: [0.05, 0.08, 0.12] } },
  coat: { n: 'Studded Coat', s: 'a', hero: 'hunter', boss: 'blackwake', m: { hhp: [0.15, 0.3, 0.5], gold: [0.02, 0.04, 0.06] } },
  ribs: { n: 'Ribcage', s: 'a', hero: 'caller', boss: 'weaver', m: { hhp: [0.12, 0.24, 0.4], unit: [0.1, 0.2, 0.3] } },
  raven: { n: 'Raven Skull', s: 'c', boss: 'gravelord', m: { range: [0.03, 0.05, 0.08] } },
  blood: { n: 'Vial of Blood', s: 'c', boss: 'weaver', m: { gate: [1, 2, 3], hhp: [0.05, 0.1, 0.15] } },
  ring: { n: 'Garnet Ring', s: 'c', boss: 'paleking', m: { gold: [0.04, 0.07, 0.1] } },
  glass: { n: 'Stopped Hourglass', s: 'c', boss: 'blackwake', m: { rate: [0.03, 0.05, 0.08] } },
  candles: { n: 'Crown of Candles', s: 'c', boss: 'cardinal', m: { magic: [0.06, 0.1, 0.16] } },
  pearls: { n: 'Drowned Pearls', s: 'c', boss: 'matron', m: { slow: [0.08, 0.14, 0.22] } },
  horn: { n: 'Molten Horn', s: 'c', boss: 'tyrant', m: { echo: [0.3, 0.5, 0.8] } },
  hood: { n: 'Headsman\'s Hood', s: 'c', boss: 'headsman', m: { exec: [0.03, 0.05, 0.08] } },
  glove: { n: 'Duellist\'s Glove', s: 'a', boss: 'duellist', m: { hdmg: [0.08, 0.15, 0.25], cd: [0.05, 0.08, 0.12] } },
  shard: { n: 'Court Ice', s: 'c', boss: 'duellist', m: { slow: [0.05, 0.09, 0.14], crit: [0.02, 0.03, 0.05] } },
  veil: { n: 'Mourning Veil', s: 'a', boss: 'bloomwarden', m: { hhp: [0.1, 0.2, 0.35], leech: [0.04, 0.07, 0.1] } },
  seed: { n: 'Scarlet Seed', s: 'c', boss: 'bloomwarden', m: { leech: [0.06, 0.1, 0.16], hdmg: [0.05, 0.1, 0.15] } },
};
export const GEAR_IDS = Object.keys(GEAR), SLOTS = { w: 'Weapon', a: 'Armour', c: 'Charm' };
const SAYS = { hdmg: v => [`+${v}%`, 'hero damage'], hhp: v => [`+${v}%`, 'hero health'], steel: v => [`+${v}%`, 'steel damage from your towers'], magic: v => [`+${v}%`, 'magic damage from your towers'], plague: v => [`+${v}%`, 'plague damage from your towers'], crit: v => [`${v}%`, 'chance for a tower to hit for 2.5 times the damage'], cd: v => [`${v}%`, 'faster hero skills'], gold: v => [`+${v}%`, 'gold from kills'], unit: v => [`+${v}%`, 'health and damage for soldiers'], range: v => [`+${v}%`, 'tower range'], rate: v => [`${v}%`, 'faster towers'], slow: v => [`${v}%`, 'stronger slows'], echo: v => [`${v}%`, 'as strong: your first skill strikes again a second later'], exec: v => [`${v}%`, 'health or less left: your towers finish it off (not bosses)'], leech: v => [`${v}%`, 'of the damage your hero does comes back as health'], gate: v => [`+${v / 100}`, 'gate health (once per team)'] };
export const gearMods = (id, rar) => Object.fromEntries(Object.entries(GEAR[id].m).map(([k, v]) => [k, v[rar - 1]]));
export const gearSays = (id, rar) => Object.entries(gearMods(id, rar)).map(([k, v]) => SAYS[k](Math.round(v * 100)));
export const canWear = (id, hero) => !!GEAR[id] && (!GEAR[id].hero || GEAR[id].hero === hero);
// what somebody wears: {w: [id, rarity], a, c}. Anything that doesn't fit counts as nothing
export const cleanGear = (g, hero) => { const o = {}; for (const s of Object.keys(SLOTS)) { const x = g?.[s]; if (Array.isArray(x) && typeof x[0] === 'string' && Object.hasOwn(GEAR, x[0]) && GEAR[x[0]].s === s && canWear(x[0], hero) && [1, 2, 3].includes(x[1])) o[s] = [x[0], x[1]]; } return o; };
export const DROP_RAR = { grim: 1, dire: 2, damned: 3 };
// the next thing a boss has for somebody who owns {id: rarity}; null when they have it all at this difficulty
export const dropFor = (boss, diff, own) => { const rar = DROP_RAR[diff], c = GEAR_IDS.filter(i => GEAR[i].boss === boss && !(own?.[i] >= rar)).sort((a, b) => (own?.[a] || 0) - (own?.[b] || 0) || (GEAR[b].s === 'c') - (GEAR[a].s === 'c')); return c.length ? [c[0], rar] : null; };

// ---------- maps ----------
// roads: points the road goes through; plots: where towers stand
export const MAPS = [
  { id: 'hollow', name: 'Hollowgrave', tough: 'easy', boss: 'gravelord', gold: 230, hp: 1.15, mobs: [['ghoul', 1], ['cryptrat', 2], ['gravedigger', 3], ['skeleton', 4], ['carrion', 5], ['boneheap', 6], ['mourner', 7], ['sexton', 8], ['pallbearer', 9], ['candlewight', 10], ['tombgolem', 12]],
    roads: [[[138, -29], [148, 35], [162, 100], [199, 150], [270, 178], [387, 193], [527, 199], [645, 211], [721, 240], [741, 281], [703, 326], [609, 347], [469, 355], [328, 366], [211, 389], [146, 428], [135, 463], [170, 504], [270, 530], [410, 541], [551, 547], [680, 565], [756, 604], [768, 645], [727, 697], [633, 727], [492, 738], [352, 745], [234, 769], [164, 809], [152, 846], [193, 891], [293, 920], [434, 934], [562, 946], [656, 970], [709, 1014], [741, 1072], [773, 1131]]],
    plots: [[281, 111], [434, 127], [270, 267], [398, 272], [527, 275], [639, 279], [281, 448], [410, 454], [539, 459], [662, 466], [305, 635], [434, 640], [562, 645], [668, 642], [316, 827], [445, 836], [574, 844], [703, 846], [387, 1015], [527, 1008]] },
  { id: 'abbey', name: 'The Drowned Abbey', tough: 'easy', boss: 'matron', gold: 240, hp: 1.24, mobs: [['leech', 1], ['drownedmonk', 1], ['eelman', 3], ['bloat', 4], ['marshfly', 5], ['reedstalker', 6], ['bogwitch', 7], ['miretoad', 8], ['mosshulk', 9], ['rustknight', 11], ['brute', 13]],
    roads: [[[748, -29], [748, 35], [736, 100], [756, 164], [768, 217], [744, 258], [680, 281], [562, 281], [434, 272], [293, 267], [199, 281], [146, 322], [152, 375], [205, 416], [316, 443], [469, 455], [586, 457], [691, 475], [756, 516], [762, 574], [703, 621], [586, 642], [445, 633], [305, 615], [199, 621], [129, 656], [117, 709], [152, 762], [234, 797], [375, 809], [504, 811], [609, 826], [680, 867], [680, 926], [633, 973], [539, 1010], [469, 1049], [451, 1102], [451, 1154]]],
    plots: [[516, 209], [639, 209], [270, 357], [398, 361], [527, 368], [633, 373], [363, 533], [469, 539], [598, 541], [697, 551], [246, 712], [375, 717], [504, 720], [340, 902], [457, 908], [574, 908]] },
  { id: 'cinder', name: 'Cinderpit', tough: 'medium', boss: 'tyrant', gold: 295, hp: 0.9, mobs: [['hound', 1], ['emberghoul', 1], ['cinderling', 2], ['firebat', 3], ['forgeslave', 4], ['magmabrute', 5], ['pyreacolyte', 6], ['ashwraith', 7], ['slagknight', 8], ['salamander', 10]],
    roads: [[[111, -18], [117, 53], [129, 111], [158, 170], [223, 209], [316, 229], [381, 264], [398, 316], [396, 375], [428, 428], [448, 492], [457, 551], [504, 604], [586, 639], [656, 674], [686, 727], [668, 785], [598, 832], [504, 867], [434, 908], [412, 961], [422, 1020], [443, 1084], [445, 1131]], [[797, -18], [788, 53], [783, 111], [762, 166], [691, 211], [598, 234], [545, 275], [533, 340], [516, 393], [463, 439], [448, 492], [457, 551], [504, 604], [586, 639], [656, 674], [686, 727], [668, 785], [598, 832], [504, 867], [434, 908], [412, 961], [422, 1020], [443, 1084], [445, 1131]]],
    plots: [[466, 281], [287, 328], [176, 352], [322, 457], [199, 469], [340, 574], [211, 598], [457, 691], [334, 703], [557, 738], [270, 809], [422, 814], [650, 299], [750, 311], [656, 404], [592, 516], [551, 973], [662, 908], [316, 938], [703, 562]] },
  { id: 'keep', name: 'Palecrown Keep', tough: 'hard', boss: 'paleking', gold: 330, hp: 0.82, mobs: [['squire', 1], ['frozenguard', 1], ['snowwolf', 2], ['palelady', 3], ['whiteowl', 4], ['knight', 5], ['alchemist', 6], ['snowbeast', 7], ['herald', 8], ['icegolem', 10]],
    roads: [[[445, -29], [445, 70], [443, 135], [387, 188], [302, 223], [272, 275], [293, 328], [334, 387], [305, 434], [211, 463], [172, 506], [193, 562], [281, 600], [352, 645], [363, 715], [387, 785], [434, 841], [451, 896], [451, 973], [451, 1031]], [[445, -29], [445, 70], [445, 135], [504, 182], [592, 217], [633, 275], [609, 334], [562, 387], [586, 439], [668, 469], [727, 516], [715, 574], [633, 609], [568, 656], [551, 727], [516, 797], [463, 846], [451, 896], [451, 973], [451, 1031]]],
    plots: [[461, 252], [401, 424], [502, 424], [349, 530], [451, 553], [551, 530], [402, 656], [503, 656], [451, 759], [199, 352], [211, 668], [264, 762], [691, 352], [691, 668], [639, 762], [223, 850], [691, 851]] },
  { id: 'gallows', name: 'Gallows Cross', tough: 'hard', boss: 'headsman', gold: 300, hp: 0.86, mobs: [['condemned', 1], ['pillory', 1], ['cutpurse', 2], ['rioter', 4], ['turnkey', 5], ['chainwraith', 6], ['crier', 7], ['ironcage', 8], ['gallowsbat', 9], ['cultist', 11]],
    roads: [[[138, -29], [152, 47], [178, 117], [170, 188], [129, 252], [131, 316], [193, 375], [267, 410], [223, 463], [182, 516], [108, 562], [80, 621], [100, 689], [176, 741], [293, 783], [398, 823], [448, 873], [459, 938], [457, 1008], [457, 1069]], [[443, -29], [443, 70], [448, 152], [495, 223], [560, 281], [595, 312], [639, 349], [727, 404], [779, 475], [750, 551], [656, 609], [551, 666], [490, 721], [466, 809], [459, 938], [457, 1008], [457, 1069]], [[768, -29], [762, 70], [738, 152], [705, 223], [654, 267], [586, 307], [492, 340], [387, 375], [299, 410], [223, 463], [182, 516], [217, 553], [293, 621], [375, 677], [436, 732], [462, 809], [459, 938], [457, 1008], [457, 1069]], [[138, -29], [152, 47], [178, 117], [170, 188], [129, 252], [131, 316], [193, 375], [267, 410], [223, 463], [182, 516], [217, 553], [293, 621], [375, 677], [436, 732], [462, 809], [459, 938], [457, 1008], [457, 1069]], [[768, -29], [762, 70], [738, 152], [705, 223], [654, 267], [586, 307], [492, 340], [387, 375], [299, 410], [223, 463], [182, 516], [108, 562], [80, 621], [100, 689], [176, 741], [293, 783], [398, 823], [448, 873], [459, 938], [457, 1008], [457, 1069]]],
    plots: [[275, 164], [369, 199], [252, 264], [352, 287], [551, 135], [650, 146], [592, 223], [387, 439], [498, 404], [609, 428], [363, 527], [469, 504], [574, 533], [463, 609], [182, 627], [264, 697], [703, 293], [809, 299], [598, 750], [703, 703], [703, 820], [270, 861]] },
  { id: 'cove', name: 'Wrecker\'s Cove', tough: 'hard', boss: 'blackwake', gold: 320, hp: 0.82, mobs: [['deckhand', 1], ['corsair', 1], ['crabling', 2], ['bonegull', 3], ['powderman', 5], ['lanternghost', 6], ['tidewalker', 7], ['anchorman', 8], ['barnacle', 9], ['siren', 10]],
    roads: [[[207, -29], [209, 47], [231, 117], [291, 182], [321, 240], [307, 299], [234, 354], [162, 404], [162, 469], [217, 527], [287, 586], [308, 645], [279, 705], [197, 759], [158, 820], [158, 879], [166, 938], [176, 996], [176, 1061]], [[735, -29], [731, 53], [707, 117], [645, 176], [601, 234], [605, 293], [653, 352], [732, 410], [762, 469], [717, 527], [639, 586], [609, 645], [621, 705], [676, 762], [734, 820], [748, 879], [744, 938], [743, 996], [743, 1061]]],
    plots: [[352, 105], [551, 111], [457, 205], [410, 281], [510, 281], [504, 375], [281, 451], [387, 463], [639, 463], [404, 568], [504, 609], [410, 668], [516, 697], [275, 826], [369, 850], [533, 785], [621, 820], [375, 932], [492, 938], [609, 926], [213, 252], [682, 252], [190, 650], [703, 650]] },
  { id: 'weaver', name: 'The Weaver\'s Hollow', tough: 'medium', boss: 'weaver', gold: 300, hp: 0.98, web: 1, mobs: [['spiderling', 1], ['silkwalker', 1], ['grub', 2], ['mantis', 3], ['webghost', 4], ['broodmother', 5], ['centipede', 6], ['webpriest', 7], ['hornbeetle', 8], ['deathmoth', 9]],
    roads: [[[455, -29], [455, 70], [451, 131], [393, 172], [307, 199], [237, 232], [206, 281], [197, 343], [176, 410], [148, 492], [150, 574], [170, 633], [176, 682], [157, 750], [157, 820], [211, 873], [316, 902], [398, 938], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [516, 176], [598, 199], [680, 240], [712, 291], [720, 343], [743, 410], [759, 492], [750, 574], [727, 633], [717, 682], [738, 738], [748, 809], [691, 861], [586, 896], [504, 932], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [393, 172], [307, 199], [237, 232], [206, 281], [197, 343], [305, 345], [457, 347], [609, 345], [720, 343], [743, 410], [759, 492], [750, 574], [727, 633], [717, 682], [738, 738], [748, 809], [691, 861], [586, 896], [504, 932], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [516, 176], [598, 199], [680, 240], [712, 291], [720, 343], [609, 345], [457, 347], [305, 345], [197, 343], [176, 410], [148, 492], [150, 574], [170, 633], [176, 682], [157, 750], [157, 820], [211, 873], [316, 902], [398, 938], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [393, 172], [307, 199], [237, 232], [206, 281], [197, 343], [176, 410], [148, 492], [150, 574], [170, 633], [176, 682], [305, 680], [451, 684], [586, 682], [717, 682], [738, 738], [748, 809], [691, 861], [586, 896], [504, 932], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [516, 176], [598, 199], [680, 240], [712, 291], [720, 343], [743, 410], [759, 492], [750, 574], [727, 633], [717, 682], [586, 682], [451, 684], [305, 680], [176, 682], [157, 750], [157, 820], [211, 873], [316, 902], [398, 938], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [393, 172], [307, 199], [237, 232], [206, 281], [197, 343], [305, 345], [457, 347], [609, 345], [720, 343], [743, 410], [759, 492], [750, 574], [727, 633], [717, 682], [586, 682], [451, 684], [305, 680], [176, 682], [157, 750], [157, 820], [211, 873], [316, 902], [398, 938], [448, 975], [451, 1037], [451, 1102]], [[455, -29], [455, 70], [451, 131], [516, 176], [598, 199], [680, 240], [712, 291], [720, 343], [609, 345], [457, 347], [305, 345], [197, 343], [176, 410], [148, 492], [150, 574], [170, 633], [176, 682], [305, 680], [451, 684], [586, 682], [717, 682], [738, 738], [748, 809], [691, 861], [586, 896], [504, 932], [448, 975], [451, 1037], [451, 1102]]],
    plots: [[316, 275], [410, 264], [504, 264], [598, 275], [293, 424], [398, 418], [504, 418], [609, 424], [252, 521], [352, 521], [457, 524], [562, 521], [656, 527], [305, 618], [410, 619], [516, 619], [621, 615], [281, 768], [387, 773], [504, 773], [609, 768], [451, 867]] },
  { id: 'cathedral', name: 'The Black Cathedral', tough: 'medium', boss: 'cardinal', gold: 360, hp: 1.04, mobs: [['chorister', 1], ['zealot', 1], ['candleimp', 2], ['crusader', 3], ['censer', 4], ['glassgargoyle', 5], ['confessor', 6], ['inquisitor', 7], ['bloodhound', 8], ['gargoyle', 9], ['organgolem', 10]],
    roads: [[[35, -29], [82, 53], [149, 141], [193, 211], [211, 281], [230, 366], [293, 401], [361, 450], [414, 430], [465, 424], [514, 441], [546, 476], [553, 520], [534, 561], [493, 589], [442, 595], [393, 579], [361, 544], [354, 499], [454, 510]], [[873, -29], [838, 47], [797, 141], [756, 223], [741, 293], [707, 367], [633, 402], [546, 450], [553, 499], [546, 544], [514, 579], [465, 595], [414, 589], [373, 561], [354, 520], [361, 476], [393, 441], [442, 424], [493, 430], [454, 510]], [[926, 943], [855, 891], [783, 820], [750, 756], [712, 698], [645, 652], [586, 612], [533, 572], [484, 592], [432, 594], [386, 574], [357, 537], [355, 491], [379, 451], [423, 428], [475, 425], [521, 445], [550, 483], [552, 529], [454, 510]], [[-29, 952], [47, 902], [123, 838], [173, 762], [197, 698], [264, 656], [322, 621], [375, 572], [355, 529], [357, 484], [386, 446], [431, 425], [484, 427], [527, 451], [552, 491], [550, 536], [521, 573], [476, 594], [423, 593], [454, 510]]],
    plots: [[328, 193], [457, 176], [586, 193], [322, 287], [410, 299], [504, 299], [604, 287], [457, 373], [111, 387], [88, 498], [193, 492], [281, 516], [100, 604], [803, 387], [826, 498], [721, 492], [627, 516], [814, 604], [457, 686], [363, 732], [551, 732], [311, 820], [457, 797], [604, 820], [404, 896], [516, 896]] },
  // heart: what turns on the towers around it when the boss gets up again [x, y, reach]; no: where nobody can lay a plot
  { id: 'court', name: 'The Winter Court', tough: 'hard', boss: 'duellist', gold: 330, hp: 0.88, heart: [451, 497, 150], mobs: [['courtier', 1], ['halberdier', 1], ['fencer', 2], ['uninvited', 4], ['icefalcon', 5], ['marble', 6], ['frostmaid', 7], ['fiddler', 8], ['icecarver', 9]],
    roads: [[[452, -28], [452, 94], [448, 175], [419, 250], [336, 300], [234, 347], [153, 409], [122, 494], [153, 584], [242, 656], [347, 706], [419, 766], [447, 852], [450, 969], [450, 1109]], [[450, -28], [450, 94], [453, 175], [483, 250], [566, 300], [667, 347], [748, 409], [780, 494], [748, 584], [659, 656], [555, 706], [483, 766], [455, 852], [452, 969], [452, 1109]]],
    plots: [[320, 184], [223, 247], [91, 306], [81, 681], [188, 741], [297, 800], [175, 856], [320, 914], [581, 184], [678, 247], [811, 306], [820, 681], [714, 741], [605, 800], [727, 856], [581, 914], [452, 384], [331, 453], [572, 453], [331, 550], [572, 550], [452, 606]] },
  { id: 'bloom', name: 'The Scarlet Glasshouse', tough: 'hard', boss: 'bloomwarden', gold: 330, hp: 0.9, heart: [455, 400, 200], no: [455, 390, 125], mobs: [['petalhusk', 1], ['thornling', 1], ['gardener', 2], ['vinehound', 3], ['sporebloat', 4], ['wasp', 5], ['wraith', 6], ['seedpriest', 7], ['rosegolem', 8], ['marble', 10]],
    roads: [[[72, -20], [82, 30], [122, 82], [190, 125], [243, 178], [257, 232], [234, 292], [202, 350], [194, 410], [206, 472], [242, 536], [304, 590], [385, 630], [434, 668], [447, 724], [447, 1110]], [[823, -20], [813, 30], [773, 82], [705, 125], [652, 178], [638, 232], [661, 292], [693, 350], [701, 410], [689, 472], [653, 536], [591, 590], [510, 630], [461, 668], [447, 724], [447, 1110]]],
    plots: [[352, 188], [164, 235], [97, 460], [141, 562], [230, 638], [328, 703], [234, 770], [356, 822], [543, 188], [731, 235], [798, 460], [754, 562], [665, 638], [567, 703], [661, 770], [539, 822], [287, 328], [609, 328], [272, 437], [624, 437], [342, 530], [554, 530]] },
];
export const DIFFS = { grim: { name: 'Grim', hp: 1, lives: 20, elite: 1, gold: 1 }, dire: { name: 'Dire', hp: 1.3, lives: 15, elite: 1.6, gold: 1.05 }, damned: { name: 'Damned', hp: 1.7, lives: 10, elite: 2.4, gold: 1.1 } };
export const WAVES = 15;

// ---------- the daily run: the day picks the map, the hero, the difficulty and three rules ----------
export const RULES = {
  swift: ['Restless dead', 'Monsters walk 12% faster', 'bad'], tough: ['Thick hides', 'Monsters have 15% more health', 'bad'], blood: ['Bad blood', 'Twice as many elites', 'bad'], gate: ['Cracked gate', 'The gate starts with 5 less health', 'bad'],
  rich: ['Blood money', 'Elites carry twice the gold', 'good'], stone: ['Good stone', 'Building and upgrading costs 12% less', 'good'], relics: ['Old magic', 'A relic after every second wave', 'good'], quick: ['Quickened', 'Hero skills recharge 30% faster', 'good'],
};
export const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
export function dailyOf(day) {
  const maps = day < 20261224 ? MAPS.slice(0, 8) : MAPS, R = rng(day * 7919), pick = l => l[Math.floor(R() * l.length)], of = t => Object.keys(RULES).filter(k => RULES[k][2] === t); R();
  return { day, map: pick(maps).id, diff: R() < 0.6 ? 'grim' : 'dire', hero: pick(HERO_IDS), rules: [pick(of('bad')), pick(of('good'))], ban: pick(TOWER_IDS.filter(k => k !== 'eye')) };
}
// ---------- boss rush: every boss in a row, against the clock ----------
export const RUSH = ['gravelord', 'matron', 'weaver', 'tyrant', 'headsman', 'blackwake', 'cardinal', 'duellist', 'bloomwarden', 'paleking'], RUSH_GOLD = 1200, RUSH_REST = 20;
// ---------- map events: a wave with a twist, or a trader between two waves ----------
export const TWISTS = { moon: ['Blood moon', 'double gold, angrier dead'], fog: ['Fog', 'your towers see less. Heroes carry light'] };
export const WARES = {   // name, what it does, price, rarity colour, picture from the gear sheet
  mend: ['Vial of Mending', 'The gate heals 4', 120, 1, 'blood'], glass: ['Stopped Hourglass', 'The next wave walks at half speed', 220, 2, 'glass'], skull: ['Raven Skull', 'A relic of your choice from three uniques', 500, 3, 'raven'],
  oil: ['Ember Oil', 'Every tower hits 25% harder in the next wave', 180, 1, 'horn'], tale: ['Drowned Pearls', 'Your hero gains a level', 240, 2, 'pearls'],
};
export const WARE_IDS = Object.keys(WARES), warePrice = (id, w) => Math.round(WARES[id][2] * Math.min(1 + 0.05 * Math.max(0, w - 5), 0.6 + 0.075 * Math.max(0, w - 4)) / 5) * 5;
// ---------- the monster book: kill enough of one kind and your towers do more to it, for good ----------
export const BOOK_PLUS = 0.05, bookNeed = k => MOBS[k].boss ? 10 : Math.round(500 / (1 + MOBS[k].cost) / 10) * 10;
export const SCORE = { wave: 400, life: 120, early: 60 };

// a smooth road through the points, sampled every few units, with the distance along it
export function buildRoad(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, f = a => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  const d = [0]; for (let i = 1; i < out.length; i++) d.push(d[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { p: out, d, len: d[d.length - 1] };
}
export function roadAt(road, dist, lane = 0) {
  const { p, d } = road; let lo = 0, hi = d.length - 1; dist = dist < 0 ? 0 : dist > road.len ? road.len : dist;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= dist) lo = m; else hi = m; }
  const t = (dist - d[lo]) / (d[hi] - d[lo] || 1), dx = p[hi][0] - p[lo][0], dy = p[hi][1] - p[lo][1], l = Math.hypot(dx, dy) || 1;
  return [p[lo][0] + dx * t - dy / l * lane, p[lo][1] + dy * t + dx / l * lane, dx / l, dy / l];
}
export const ROADS = MAPS.map(m => m.roads.map(buildRoad));
// the closest spot on any road: where soldiers stand
export function nearRoad(map, x, y) {
  let best = null, bd = 1e12;
  ROADS[map].forEach((r, ri) => { for (let i = 0; i < r.p.length; i += 2) { const q = r.p[i]; if (q[1] < 10 || q[1] > H - 20) continue; const dd = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (dd < bd) { bd = dd; best = [q[0], q[1], r.d[i], ri]; } } });
  return [...best, Math.sqrt(bd)];
}

// ---------- plots people lay themselves ----------
export const LAY_MAX = 12, layCost = n => 450 + 75 * n;
const roadGap = MAPS.map((m, i) => Math.min(80, ...m.plots.map(p => nearRoad(i, p[0], p[1])[4])));   // never closer to the road than the map's own plots
export const canLay = (map, plots, x, y) => x >= 50 && x <= W - 50 && y >= 95 && y <= H - 60 && nearRoad(map, x, y)[4] >= roadGap[map] && !(MAPS[map].no && Math.hypot(x - MAPS[map].no[0], y - MAPS[map].no[1]) < MAPS[map].no[2]) && plots.every(p => Math.hypot(p[0] - x, (p[1] - y) * 1.1) >= 88) && ROADS[map].every(r => Math.hypot(...r.p[r.p.length - 1].map((v, i) => v - [x, y][i])) > 110);
// good spots, best first: those with the most road within reach
export function layspots(map, plots) {
  const all = []; for (let y = 95; y <= H - 60; y += 15) for (let x = 50; x <= W - 50; x += 15) if (canLay(map, plots, x, y)) { const d = nearRoad(map, x, y)[4]; if (d < 150) all.push([x, y, coverXY(map, x, y, 170) - d]); }
  const out = []; for (const a of all.sort((p, q) => q[2] - p[2])) if (out.length < 14 && out.every(b => Math.hypot(a[0] - b[0], a[1] - b[1]) > 96)) out.push([a[0], a[1]]);
  return out;
}
const coverXY = (map, x, y, range) => { let n = 0; for (const r of ROADS[map]) for (let i = 0; i < r.p.length; i++) if (r.p[i][1] > 0 && r.p[i][1] < H && d2(r.p[i][0], r.p[i][1], x, y) < range * range) n++; return n / ROADS[map].length; };
const plotsOf = st => st.xp.length ? [...MAPS[st.map].plots, ...st.xp] : MAPS[st.map].plots;

const num = v => typeof v === 'number' && isFinite(v);
const rnd = n => Math.floor(Math.random() * n);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- waves ----------
// the same map always sends the same waves, so you can learn them
// how many roads a kind of monster spreads over: one road at first, all of them later. On a web every fork is used from the start
const lanesIn = (m, w) => { const n = m.roads.length; return n === 1 || m.web ? n : n === 2 ? (w > 4 ? 2 : 1) : w < 3 ? 1 : w < 6 ? 2 : n; };
const laneOf = (m, g, i) => m.web ? (g.road + i * 3) % g.lanes : (g.road + i % g.lanes) % m.roads.length;
// the roads the next wave comes down, for the markers on the map
export function lanesFor(map, w, rush, seed) { const out = new Set(); for (const g of waveFor(map, w, rush, seed)) for (let i = 0; i < g.n; i++) out.add(g.lanes > 1 ? laneOf(MAPS[map], g, i) : g.road); return [...out]; }
// a boss on wave 15, then in endless on every fifth: the map's own first, and every one of them before one comes back
const lastOf = st => st.rush ? RUSH.length : WAVES;
export const nextBoss = w => Math.max(WAVES, Math.ceil(w / 5) * 5);
// seed: which monsters come is different in every run, how much they are worth together is not
export function waveFor(map, w, rush, seed = 0) {
  if (rush) return RUSH[w - 1] ? [{ k: RUSH[w - 1], n: 1, gap: 0, at: 0, road: w % MAPS[map].roads.length, lanes: 1 }] : [];
  const m = MAPS[map], r = rng(map * 977 + w * 131 + 7 + seed * 7919), groups = [];
  const late = Math.max(0, w - WAVES);
  let budget = 7 + w * 2.3 + w * w * 0.12 + late * 3;
  const boss = w === nextBoss(w);
  const known = m.mobs.filter(([, from]) => from <= w).map(([k]) => k); if (late) for (let i = 0; i < 5; i++) { const g = MAPS[Math.floor(r() * MAPS.length)].mobs, k = g[Math.floor(r() * g.length)][0]; if (!known.includes(k)) known.push(k); }   // past wave 15 the other maps' monsters wander in
  const fresh = m.mobs.filter(([, from]) => from === w).map(([k]) => k);
  if (boss) { groups.push({ k: MAPS[(map + 3 * (w - WAVES) / 5) % MAPS.length].boss, n: 1, gap: 0, at: 4, road: m.roads.length > 2 ? w % m.roads.length : 0, lanes: 1 }); budget *= 0.55; }
  const kinds = []; if (fresh.length) kinds.push(fresh[0]);
  while (kinds.length < Math.min(known.length, w < 3 ? 1 + (w > 1) : w < 7 ? 2 : w < 11 ? 3 : 4)) { const k = known[Math.floor(r() ** 0.8 * known.length)]; if (!kinds.includes(k)) kinds.push(k); }
  let at = 0;
  kinds.forEach((k, i) => {
    const share = budget / kinds.length * (i === 0 && fresh.length && w > 1 ? 0.7 : 1.1), n = Math.max(MOBS[k].cost > 4 ? 1 : 3, Math.round(share / MOBS[k].cost));
    const gap = clamp(26 / n, 0.32, MOBS[k].cost > 4 ? 3 : 1.15) * (asOf(k) === 'hound' || SMALL.includes(asOf(k)) ? 0.6 : 1);
    groups.push({ k, n, gap, at, road: (i + w) % m.roads.length, lanes: lanesIn(m, w) });
    at += n * gap * (0.45 + r() * 0.3) + 1.5;
  });
  return groups;
}

// ---------- setup ----------
export function setup(p, o = {}) {
  const day = o.length === 'daily' ? dailyOf(num(o.day) ? o.day : today()) : null; if (day) o = { ...o, map: day.map, diff: day.diff };
  const map = clamp(MAPS.findIndex(m => m.id === o.map), 0, MAPS.length - 1), diff = DIFFS[o.diff] ? o.diff : 'grim', n = p.length;
  const f = 1 + 0.66 * (n - 1);   // co-op: tougher monsters and more gold in all, shared between more people
  const st = { p, map, diff, endless: o.length === 'endless' || o.length === 'versus', vs: o.length === 'versus', n, tf: f, share: f / n, t: 0, phase: 'heroes', pt: 45, wave: 0, speed: 1, lives: DIFFS[diff].lives, max: DIFFS[diff].lives,
    E: [], T: [], S: [], X: [], L: [], later: [], queue: [], ev: [], id: 1, tv: 1, auraT: 0, kills: 0, spawnDone: true, done: null, P: [], xp: [], early: 0, day,
    rush: o.length === 'rush', story: o.length === 'story', ch: null, clock: 0, splits: [], next: '', twist: '', seenAt: 0, trade: null, oil: 0, glass: 0, candle: 0, seed: day ? 0 : o.seed ?? 1 + rnd(9999), log: { by: {}, leak: 0, kinds: {}, max: 0, fell: 0, links: 0, b0: 0, boss: 0 } };
  st.P = p.map((q, i) => ({ seat: i, name: q.name, bot: !!q.bot, level: q.level || 2, hero: day ? day.hero : q.bot ? HERO_IDS[(i + rnd(4)) % 4] : 'warden', ready: !!q.bot, gold: purse(st),
    relics: [], mod: {}, offer: null, kills: 0, dmg: 0, xp: 0, hl: 1, spent: 0, think: 1 + i * 0.4,
    h: { x: 0, y: 0, tx: 0, ty: 0, hp: 1, max: 1, cd: 0, skill: 0, skill2: 0, dead: 0, face: 1, act: 0 } }));
  st.solo = p.filter(q => !q.bot).length < 2; if (st.story && p.every(q => q.bot)) st.ch = 0;
  return o.resume ? unpack(st, o.resume) : st;
}
const purse = st => Math.round((st.rush ? RUSH_GOLD : MAPS[st.map].gold) * (st.n === 1 ? 1 : 0.55 + 0.45 / st.n));
// A run on your own is kept after every wave and again right before the next one starts, so closing the game loses nothing much.
const KEEP = ['book', 'hero', 'gold', 'relics', 'tree', 'offer', 'kills', 'dmg', 'xp', 'hl', 'spent', 'uses', 'next', 'level', 'gear'];
function pack(st) {
  if (!st.solo) return;
  st.saved = JSON.parse(JSON.stringify({ v: 1, map: MAPS[st.map].id, diff: st.diff, endless: st.endless, wave: st.wave, lives: st.lives, max: st.max, kills: st.kills, speed: st.speed, first: !!st.first, xp: st.xp, early: st.early, day: st.day?.day, more: { rush: st.rush, story: st.story, ch: st.ch, clock: st.clock, splits: st.splits, next: st.next, seenAt: st.seenAt, trade: st.trade, oil: st.oil, glass: st.glass, seed: st.seed, log: st.log },
    P: st.P.map(q => { const o = {}; for (const k of KEEP) o[k] = q[k]; o.at = [Math.round(q.h.x), Math.round(q.h.y), q.h.skill, q.h.skill2]; return o; }), T: st.T.map(t => [t.plot, t.k, t.o, t.lv, t.form, t.aim, t.worth, t.rx || 0, t.ry || 0, Math.round(t.done || 0), t.rk, t.pk, t.of]) }));
}
function unpack(st, d) {
  try {
    const map = MAPS.findIndex(m => m.id === d.map); if (d.v !== 1 || map < 0 || !DIFFS[d.diff] || d.P.length !== st.n) return st;
    Object.assign(st, { map, diff: d.diff, endless: !!d.endless, wave: d.wave, lives: d.lives, max: d.max, kills: d.kills, speed: d.speed || 1, phase: 'build', pt: 30, first: !!d.first, paused: 1, xp: Array.isArray(d.xp) ? d.xp : [], early: d.early || 0, day: d.day ? dailyOf(d.day) : null, seed: 0 }, d.more); st.log.by ||= {};
    d.P.forEach((o, i) => { const q = st.P[i]; for (const k of KEEP) if (o[k] !== undefined) q[k] = o[k]; q.tree = cleanTree(q.tree); q.ready = true; q.book = cleanBook(q.book); q.gear = cleanGear(q.gear, q.hero); q.relics = q.relics.filter(r => RELICS[r]); q.offer = q.offer?.filter(r => RELICS[r]); if (!q.offer?.length) q.offer = null; rebuildMods(q, st); q.think = 0; Object.assign(q.h, { x: o.at[0], y: o.at[1], tx: o.at[0], ty: o.at[1], skill: o.at[2] || 0, skill2: o.at[3] || 0 }); q.h.max = q.h.hp = heroMax(st, q); });
    for (const [plot, k, o, lv, form, aim, worth, rx, ry, done, rk, pk, of] of d.T) { const pl = plotsOf(st)[plot]; if (!pl || !TOWERS[k]) continue; const t = { id: st.id++, plot, k, o, lv, form, x: pl[0], y: pl[1], cd: 0.4, aim, worth, u: [], off: 0, done, buff: 0, haste: 0, fz: 4, rk: rk || null, pk: (pk || []).filter(x => PERKS[x]), of: of || null, cb: '' }; if (k === 'crypt') { t.rx = rx; t.ry = ry; } st.T.push(t); refresh(st, t); }
    relink(st); st.ev = []; st.saved = d;
  } catch (e) { console.error(e); }
  return st;
}
const heroMax = (st, q) => HEROES[q.hero].hp * (1 + 0.14 * (q.hl - 1)) * (1 + (q.mod.hhp || 0)) * (1 + 0.03 * Math.max(0, st.wave - 1));
const heroDmg = (st, q) => HEROES[q.hero].dmg * (1 + 0.16 * (q.hl - 1)) * (1 + (q.mod.hdmg || 0));
function placeHeroes(st) {
  const r = ROADS[st.map][0];
  st.P.forEach((q, i) => { const [x, y] = roadAt(r, r.len * 0.55 + i * 40, 0); Object.assign(q.h, { x, y, tx: x, ty: y }); q.h.max = q.h.hp = heroMax(st, q); });
}
function begin(st) {
  let gate = 0; if (st.day) for (const q of st.P) { q.tree = null; q.gear = {}; q.book = {}; }   // the daily is the same for everyone
  for (const q of st.P) { rebuildMods(q, st); if (q.mod.start) q.gold += Math.round(q.mod.start); if (q.mod.vet) q.hl = 3; gate = Math.max(gate, q.mod.gate || 0); }
  if (ruled(st, 'gate')) gate -= 5;
  st.max += gate; st.lives += gate;
  placeHeroes(st); st.phase = 'build'; st.pt = 40; st.first = true; st.clock = 0; st.spawnDone = true; }

// ---------- gold and relics ----------
const ruled = (st, k) => !!st.day?.rules.includes(k);
const pay = (q, g) => { q.gold += g; };
const priceOf = (q, c) => Math.round(c * (1 - (q.mod.cheap || 0)));
function rebuildMods(q, st) {
  q.mod = {}; const add = m => { for (const [k, v] of Object.entries(m)) q.mod[k] = (q.mod[k] || 0) + v; };
  for (const r of q.relics) add(RELICS[r][3]);
  if (q.tree) for (const b of TREE_IDS) TREE[b].nodes.slice(0, q.tree[b]).forEach(n => add(n[3]));
  for (const [id, rar] of Object.values(q.gear || {})) add(gearMods(id, rar));
  if (ruled(st, 'stone')) add({ cheap: 0.12 }); if (ruled(st, 'quick')) add({ cd: 0.3 });
  if (q.mod.cheap > 0.3) q.mod.cheap = 0.3; if (q.mod.cd > 0.5) q.mod.cd = 0.5;
}
const UNIQUE = r => RELICS[r][2] === 3;
function rollRelic(q, rarity, not = [], R = Math.random) {
  const uses = k => TOWER_IDS.includes(k) && q.uses?.[k];
  let pool = RELIC_IDS.filter(r => RELICS[r][2] === rarity && !not.includes(r) && !(UNIQUE(r) && q.relics.includes(r)));
  if (rarity === 3) { const need = { strings: 'bolt', coal: 'pyre', rod: 'storm', frozen: 'frost' }, fit = pool.filter(r => !need[r] || uses(need[r])); if (fit.length) pool = fit; }
  return pool[Math.floor(R() * pool.length)];
}
const rarityRoll = (st, luck = 0, R = Math.random) => { const r = R() * (1 - luck); return r < 0.12 + st.wave * 0.004 ? 3 : r < 0.45 ? 2 : 1; };
// on the daily, relics and elites are rolled from the day, so everybody meets the same ones
const dayRng = (st, n) => st.day ? rng(st.day.day * 131 + st.wave * 17 + n) : Math.random;
function offerRelics(st, luck = 0) {
  const R = dayRng(st, 1);
  for (const q of st.P) { const o = []; for (let i = 0; i < 3; i++) { const r = rollRelic(q, rarityRoll(st, luck, R), o, R) || rollRelic(q, 1, o, R); if (r) o.push(r); } q.offer = o; }
}
function takeRelic(st, q, r) {
  q.relics.push(r); rebuildMods(q, st); st.tv++;
  if (r === 'oath') st.lives = Math.min(st.max + 10, st.lives + 3);
  st.ev.push(['rel', q.seat, RELIC_IDS.indexOf(r)]);
}

// ---------- monsters ----------
function spawn(st, k, o = {}) {
  const m = MOBS[k], w = st.rush ? st.wave + 3 : st.wave, late = Math.max(0, w - WAVES), deep = 1.05 ** Math.max(0, late - 15);   // past wave 30 they grow faster than ranks can keep up with
  let hp = m.hp * MAPS[st.map].hp * DIFFS[st.diff].hp * st.tf * (1 + 0.1 * (w - 1) + 0.011 * (w - 1) ** 2) * (late ? 1.09 ** late * deep : 1);
  if (m.boss) hp = m.hp * MAPS[st.map].hp * DIFFS[st.diff].hp * st.tf * (st.rush ? 0.35 + 0.1 * (st.wave - 1) : late ? 1.4 ** (late / 5) * deep : 1) * 1.7;
  if (st.vs) hp *= 1.1 ** Math.max(0, w - 5);   // a match has to end
  const e = { id: st.id++, k, d: 0, road: 0, lane: (Math.random() - 0.5) * 34, x: 0, y: 0, sp: m.sp * (0.94 + Math.random() * 0.12), arm: m.arm || 0, ward: m.ward || 0, af: [], slow: 0, slowT: 0, stun: 0, by: [], cd: 1, spell: 7, seen: 0, bt: 0, ...o };
  if (o.elite) {
    hp *= 3.2; const R = rng(o.elite * 1e9), n = st.diff === 'damned' ? 2 : st.wave > 9 ? 1 + Math.floor(R() * 2) : 1, pool = [...AFFIX_IDS];
    for (let i = 0; i < n; i++) e.af.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    if (e.af.includes('swift')) e.sp *= 1.45;
    if (e.af.includes('iron')) e.arm = Math.min(0.85, e.arm + 0.45);
    if (e.af.includes('ward')) e.ward = Math.min(0.85, e.ward + 0.5);
    if (e.af.includes('shield')) e.sh = e.shm = hp * 0.5;
  }
  if (st.twist === 'moon') e.sp *= 1.2; if (st.glass === st.wave) e.sp *= 0.5; if (m.boss && !st.log.b0) st.log.b0 = st.t;
  if (ruled(st, 'swift')) e.sp *= 1.12; if (ruled(st, 'tough')) hp *= 1.15;
  e.hp = e.max = hp; if (m.shell) e.sh = e.shm = (e.shm || 0) + hp * 0.45;
  const [x, y] = roadAt(ROADS[st.map][e.road], e.d, e.lane); e.x = x; e.y = y;
  st.E.push(e); return e;
}
export function startWave(st) {
  pack(st);
  st.wave++; st.first = false; st.trade = null; st.twist = st.next; st.next = ''; if (st.twist) st.ev.push(['twist', st.twist]); st.phase = 'wave'; st.spawnDone = false; st.waveT = 0; st.callable = false;
  const R = dayRng(st, 2), eliteP = st.wave < 4 ? 0 : (0.022 + st.wave * 0.0022) * DIFFS[st.diff].elite * (ruled(st, 'blood') || st.twist === 'moon' ? 2 : 1), t0 = st.t;
  for (const g of waveFor(st.map, st.wave, st.rush, st.seed)) for (let i = 0; i < g.n; i++) st.queue.push({ at: t0 + 1 + g.at + i * g.gap, k: g.k, road: g.lanes > 1 ? laneOf(MAPS[st.map], g, i) : g.road, elite: !MOBS[g.k].boss && !SMALL.includes(asOf(g.k)) && R() < eliteP && R() + 0.001 });   // an elite carries the number its powers are rolled from
  // a sure elite every fourth wave
  if (!st.rush && st.wave >= 4 && st.wave % 4 === 0) { const c = st.queue.filter(q => !MOBS[q.k].boss && asOf(q.k) !== 'maggot' && MOBS[q.k].cost < 6); if (c.length) c[Math.floor(c.length * 0.7)].elite ||= R() + 0.001; }
  st.queue.sort((a, b) => a.at - b.at);
  st.ev.push(['wave', st.wave, waveFor(st.map, st.wave, st.rush, st.seed).some(g => MOBS[g.k].boss) ? 1 : 0]);
}
export function endWave(st) {
  st.ev.push(['clear', st.wave]);
  for (const q of st.P) {
    pay(q, Math.round((18 + st.wave * 4) * (0.6 + 0.4 * st.share)));
    if (q.mod.interest) { const g = Math.min(120, Math.floor(q.gold * 0.1)); pay(q, g); }
    for (const t of st.T) if (t.o === q.seat && t.k === 'robber') {   // the raiders' chest, the counting house's interest
      if (t.s.pays) { const g = Math.min(t.s.most, Math.floor(q.gold * t.s.pays)); if (g > 0) { pay(q, g); t.done = (t.done || 0) + g; st.ev.push(['dug', t.x, t.y, g, t.o]); } }
      if (t.s.chest && st.wave % t.s.chest === 0) { st.L.push({ id: st.id++, x: t.x, y: t.y + 40, rar: rarityRoll(st, 0.1), left: 30 }); }
    }
    if (q.mod.oath) st.lives = Math.min(st.max + 10, st.lives + q.mod.oath);
    q.h.max = heroMax(st, q);
  }
  st.twist = ''; st.oil = 0;
  if (st.wave >= lastOf(st) && !st.endless) return finish(st, true);
  if (st.rush) { st.phase = 'build'; st.pt = RUSH_REST; pack(st); return; }
  const relic = st.wave % (ruled(st, 'relics') ? 2 : 3) === 0;
  if (relic) offerRelics(st, st.wave === WAVES ? 0.5 : 0);
  st.phase = 'build'; st.pt = relic ? 24 : 14; twistNext(st, relic); pack(st);
}
// what the next wave brings: nothing most of the time, never two in a row and never on a boss
function twistNext(st, relic) {
  const w = st.wave + 1; if (st.day || st.vs || w < 5 || w === nextBoss(w) || st.wave - st.seenAt < 2) return; const r = Math.random();
  if (r < 0.17) st.next = 'moon'; else if (r < 0.32) st.next = 'fog'; else if (r < 0.52 && !relic) { const all = [...WARE_IDS], ids = []; while (ids.length < 3) ids.push(all.splice(rnd(all.length), 1)[0]); st.trade = { ids: ids.sort((a, b) => WARES[a][2] - WARES[b][2]), sold: [0, 0, 0] }; st.pt = 30; st.ev.push(['trader']); } else return;
  st.seenAt = w;
}
function buy(st, q, i) {
  const T = st.trade, id = T?.ids[i], c = id && warePrice(id, st.wave); if (!id || T.sold[i] || q.gold < c || st.phase !== 'build' || id === 'skull' && q.offer || id === 'tale' && q.hl >= 12) return;
  q.gold -= c; q.spent += c; T.sold[i] = q.seat + 1; st.ev.push(['bought', q.seat, WARE_IDS.indexOf(id)]);
  if (id === 'mend') st.lives = Math.min(st.max + 10, st.lives + 4); else if (id === 'glass') st.glass = st.wave + 1; else if (id === 'oil') st.oil = st.wave + 1;
  else if (id === 'tale') { if (q.hl < 12) { q.hl++; q.h.max = q.h.hp = heroMax(st, q); st.ev.push(['lvl', q.seat]); } } else { const o = []; for (let j = 0; j < 3; j++) { const x = rollRelic(q, 3, o) || rollRelic(q, 2, o); if (x) o.push(x); } q.offer = o; }
  if (st.solo) pack(st);
}
// ---------- the story's goals ----------
function goalMet(st, [k, v]) {
  const L = st.log, K = L.kinds; if (k === 'full') return st.lives >= v; if (k === 'early') return !L.leak || L.leak >= v; if (k === 'hero') return !L.fell; if (k === 'kinds') return Object.keys(K).length >= v; if (k === 'no') return !K[v];
  if (k === 'magic') return !K.pyre && !K.frost && !K.storm && !K.soul && !K.knell && !K.mirror; if (k === 'steel') return !K.bolt && !K.crypt && !K.gibbet && !K.mortar && !K.raven; if (k === 'few') return L.max <= v; if (k === 'links') return L.links >= v; if (k === 'call') return st.early >= v; return L.boss > 0 && L.boss <= v;
}
const ranksOf = t => t.rk ? t.rk[0] + t.rk[1] + t.rk[2] : 0;
export function scoreOf(st) { const w = st.phase === 'wave' || st.phase === 'over' && st.lives <= 0 ? st.wave - 1 : st.wave, l = Math.max(0, st.lives), full = st.phase === 'over' && l > 0; return { w, l: full ? l : 0, e: st.early, sum: w * SCORE.wave + (full ? l * SCORE.life : 0) + st.early * SCORE.early }; }
function finish(st, win) {
  st.saved = null;
  st.phase = 'over'; const table = st.P.map(q => ({ seat: q.seat, name: q.name, kills: q.kills, dmg: Math.round(q.dmg), hero: q.hero, hl: q.hl, relics: q.relics.length })).sort((a, b) => b.dmg - a.dmg);
  const lost = st.max - Math.min(st.max, st.lives), stars = !win ? 0 : lost <= 0 ? 3 : st.lives >= st.max * 0.5 ? 2 : 1;
  const ch = st.story && CHAPTERS[st.ch];
  st.done = { rush: st.rush ? { n: st.splits.length, t: Math.round(st.clock), splits: st.splits } : null, ch: ch ? st.ch : null, goals: ch && [win, ...ch.goals.map(x => win && goalMet(st, x))], log: st.log, early: st.early, w: win ? st.P.map(q => q.seat) : [], win, table, stars, wave: st.wave, map: st.map, diff: st.diff, endless: st.endless, kills: st.kills, lives: Math.max(0, st.lives), coop: st.n > 1, laid: st.xp.length, towers: st.T.length, ranks: st.T.reduce((a, t) => a + ranksOf(t), 0), score: st.day ? scoreOf(st) : null, day: st.day?.day,
    top: [...st.T].sort((a, b) => b.done - a.done).slice(0, 3).map(t => ({ k: t.k, lv: t.lv, form: t.form, rank: ranksOf(t), pk: t.pk, dmg: Math.round(t.done) })) };
}

// ---------- damage ----------
const visible = (st, e) => !MOBS[e.k].veil || e.seen > st.t;
function hurt(st, e, dmg, type, q, src) {
  if (e.dead || e.d < 0 || e.up > st.t) return 0;
  const m = MOBS[e.k]; if (m.dodge && type === 'steel' && src?.id && Math.random() < 0.25) { st.ev.push(['miss', e.x | 0, e.y | 0]); return 0; }
  const mod = src === 'hero' ? {} : q?.mod || {}, T = src?.s, crit = (mod.crit || 0) + (T?.crit || 0), exec = Math.max(mod.exec || 0, T?.exec || 0);
  if (src !== 'hero' && src !== 'dot') {
    dmg *= 1 + (mod[type] || 0); if (q?.book?.[e.k]) dmg *= 1 + BOOK_PLUS; if (st.oil === st.wave) dmg *= 1.25; if (mod.lone && src?.id && !src.cb) dmg *= 1 + mod.lone;
    if (T?.king && (e.elite || MOBS[e.k].boss)) dmg *= 1 + T.king; if (T?.shat && e.slowT > st.t) dmg *= 1 + T.shat;
    if (crit && Math.random() < crit) { dmg *= 2.5; st.ev.push(['crit', e.x | 0, e.y | 0, Math.round(dmg)]); }
  } else if (src === 'dot') dmg *= 1 + (mod[type] || 0);
  const soft = e.corr > st.t ? 0.5 : 1;
  if (type === 'steel') dmg *= 1 - e.arm * soft * (1 - (src?.pen || 0));
  else if (type === 'magic') dmg *= 1 - e.ward * soft;
  else if (m.dry) dmg *= 0.35;
  if (e.vuln > st.t) dmg *= 1 + (e.vulnBy || 0.3);
  if (e.mark > st.t) dmg *= 1.6;
  if (mod.shatter && e.slowT > st.t) dmg *= 1 + mod.shatter;
  if (e.sh > 0) { const a = Math.min(e.sh, dmg); e.sh -= a; dmg -= a; if (e.sh <= 0) st.ev.push(['brk', e.x | 0, e.y | 0]); }
  const real = Math.min(dmg, e.hp); e.hp -= dmg; if (q) q.dmg += real; if (src?.id) src.done = (src.done || 0) + real;
  if (src?.id && !src.echo && real > 0) for (const t of st.T) if (t.s.blood && d2(t.x, t.y, e.x, e.y) < t.r2) { bleed(st, t, e, dmg * t.s.blood, type, q); break; }
  if (src === 'hero' && q?.mod.leech && !q.h.dead) q.h.hp = Math.min(q.h.max, q.h.hp + real * q.mod.leech);
  if (e.hp > 0 && exec && !MOBS[e.k].boss && e.hp < e.max * exec) e.hp = 0;
  if (e.hp <= 0) kill(st, e, q, T); else if (T?.numb && Math.random() < T.numb) stun(st, e, 0.6);
  return real;
}
function bleed(st, t, e, dmg, type, q) {
  const o = st.E.filter(o => o !== e && !o.dead && visible(st, o) && d2(o.x, o.y, e.x, e.y) < 85 * 85).slice(0, 4); if (!o.length) return;
  const cut = { id: t.id, s: {}, done: 0, echo: 1 }; for (const x of o) hurt(st, x, dmg, type, q, cut); t.done = (t.done || 0) + cut.done;
  if (!(t.seen > st.t)) { t.seen = st.t + 0.25; st.ev.push(['bleed', e.x | 0, e.y | 0, ...o.flatMap(x => [x.x | 0, x.y | 0])]); }
}
function kill(st, e, q, T) {
  if (e.dead) return; const m = MOBS[e.k];
  if (m.duel && !e.risen) return riseAgain(st, e);
  e.dead = true; st.kills++; if (q) q.kills++;
  let g = m.gold * DIFFS[st.diff].gold * (e.elite ? ruled(st, 'rich') ? 8 : 4 : 1) * (1 + 0.018 * Math.min(20, st.wave)) * (st.twist === 'moon' ? 2 : 1);
  if (st.rush && m.boss) g *= 4; if (e.from != null) g *= 0.4;   // what a rival sent pays little
  if (e.called && (st.wave > WAVES || e.called === 2)) g = 0;   // no farming what a boss keeps calling up
  if (st.T.some(t => t.greed && d2(t.x, t.y, e.x, e.y) < t.r2)) g *= 1.5;
  for (const o of st.P) pay(o, g * st.share * (1 + (o.mod.gold || 0)));
  if (T?.bounty && q) pay(q, g * st.share * T.bounty);
  st.ev.push(['die', e.x | 0, e.y | 0, MOB_IDS.indexOf(e.k), e.elite ? 1 : 0, Math.round(g * st.share)]);
  if (m.split) for (let i = 0; i < m.split[1]; i++) spawn(st, m.split[0], { d: Math.max(0, e.d - i * 10), road: e.road });
  if (m.boom) { st.ev.push(['boom', e.x | 0, e.y | 0, 62]); const dmg = m.boom * (1 + 0.07 * (st.wave - 1)); for (const u of st.S) if (!u.dead && d2(u.x, u.y, e.x, e.y) < 68 * 68) hitUnit(st, u, dmg); for (const o of st.P) if (d2(o.h.x, o.h.y, e.x, e.y) < 68 * 68) hitHero(st, o, dmg * 0.7); }
  if (m.knell) { let b = null, bd = 260 * 260; for (const t of st.T) { const d = d2(t.x, t.y, e.x, e.y); if (d < bd && !(t.off > st.t)) { bd = d; b = t; } } if (b) { b.off = st.t + 2.5; st.tv++; st.ev.push(['knell', e.x | 0, e.y | 0, b.x, b.y]); } }
  if (e.af.includes('split')) for (let i = 0; i < 4; i++) spawn(st, 'ghoul', { d: Math.max(0, e.d - i * 14), road: e.road });
  // souls go to the lanterns near by; roses drink from what dies in their thorns
  for (const t of st.T) if ((t.s.souls || t.s.wisp) && !e.called && d2(t.x, t.y, e.x, e.y) < t.r2 * 1.2) { if (t.s.wisp) wisps(st, t, e); else t.n = Math.min(t.s.souls, (t.n || 0) + (m.boss ? 10 : e.elite ? 3 : 1)); }
  const rose = !e.called && st.X.find(x => x.k === 'th' && x.tw.s.rose && d2(e.x, e.y, x.x, x.y) < (x.r + 6) ** 2)?.tw; if (rose && (rose.fed = (rose.fed || 0) + 1) >= rose.s.rose) { rose.fed = 0; if (st.lives < st.max) { st.lives++; st.ev.push(['bloomed', rose.x, rose.y]); } }
  if (e.pois?.spread && e.pois.t > st.t) st.X.push({ x: e.x, y: e.y, r: 48, dps: e.pois.dps * 0.8, type: 'plague', k: 'pl', t: st.t + 2.4, q: e.pois.q, tw: e.pois.tw, nx: 0, spread: 1 });
  if (e.burn?.t > st.t && e.burn.q?.mod.coal) { const b = e.burn.q; st.ev.push(['boom', e.x | 0, e.y | 0, 55]); st.later.push({ at: st.t + 0.05, fn: () => splash(st, e.x, e.y, 55, Math.min(e.max * 0.18, 60 + st.wave * 14), 'magic', b, 'dot') }); }
  // experience goes to heroes close to the kill, and a little to everyone
  for (const o of st.P) { if (o.h.dead) continue; const near = d2(o.h.x, o.h.y, e.x, e.y) < 230 * 230; o.xp += m.gold * (e.elite ? 3 : 1) * (near ? 1 : 0.35); while (o.hl < 12 && o.xp >= xpFor(o.hl)) { o.xp -= xpFor(o.hl); o.hl++; o.h.max = heroMax(st, o); o.h.hp = o.h.max; st.ev.push(['lvl', o.seat]); } }
  if (e.elite && (Math.random() < 0.4 || st.n > 2 && Math.random() < 0.3)) st.L.push({ id: st.id++, x: e.x, y: e.y, rar: rarityRoll(st, 0.25), left: 30 });
  if (m.boss) { st.log.boss = st.t - st.log.b0; if (st.rush && RUSH[st.wave - 1] === e.k) { st.splits.push(Math.round(st.clock)); st.ev.push(['split', st.splits.length, Math.round(st.clock)]); } }
  if (m.boss) for (let i = 0; i < Math.min(3, st.n); i++) st.L.push({ id: st.id++, x: e.x - 30 + i * 30, y: e.y, rar: 3, left: 45 });
}
// a duellist falls and gets up with a shorter second life. At home the heart of the map turns on the towers around it,
// anywhere else it happens where she fell: ice stops them for a while, the bloom slows them for longer
function riseAgain(st, e) {
  const m = MAPS[st.map], ice = e.k === 'duellist', [x, y, r] = m.boss === e.k ? m.heart : [Math.round(e.x), Math.round(e.y), 190];
  Object.assign(e, { risen: 1, max: e.max * 0.6, hp: e.max * 0.6, healed: 0, up: st.t + 2.4, free: st.t + 6, stun: 0, spell: 6 }); for (const x of [e.burn, e.pois]) if (x) x.t = 0;
  for (const t of st.T) if (d2(t.x, t.y, x, y) < r * r) hex(st, t, ice, ice ? 8 : 16);
  st.B = { e: e.id, k: ice ? 0 : 1, x, y, r, t0: st.t }; st.ev.push(['again', x, y, r, st.B.k]);
}
const hex = (st, t, ice, s) => { if (ice) { t.off = st.t + s; t.iced = t.off; } else t.wilt = Math.max(t.wilt || 0, st.t + s); st.tv++; };
// what a duellist's hits give back: 2% of her health for each one hit, and no more than 60% of it in one life
function drink(st, e, n) {
  const g = Math.min(e.max - e.hp, e.max * Math.min(0.05, n * 0.02), e.max * 0.6 - (e.healed || 0)); if (g < 1) return;
  e.hp += g; e.healed = (e.healed || 0) + g; st.ev.push(['leech', e.x | 0, e.y | 0, Math.round(g)]);
}
const xpFor = l => 55 + l * 45 + l * l * 12;
function splash(st, x, y, r, dmg, type, q, src, o = {}) {
  let n = 0;
  for (const e of [...st.E]) { if (e.dead) continue; const rr = r + MOBS[e.k].r * 0.6; if (d2(x, y, e.x, e.y) < rr * rr) { n++; hurt(st, e, dmg, type, q, src); if (!e.dead) { if (o.burn) burn(st, e, o.burn, q, src?.id ? src : null); if (o.stun) stun(st, e, o.stun); } } }
  return n;
}
const burn = (st, e, dps, q, tw) => { if (MOBS[e.k].hot) return; if (!(e.burn?.t > st.t) || e.burn.dps <= dps) e.burn = { dps, t: st.t + 3, q, tw }; };
const slow = (st, e, s, dur, q) => { if (MOBS[e.k].cold) return; s = Math.min(0.75, s * (1 + (q?.mod.slow || 0))) * (MOBS[e.k].boss ? 0.5 : 1); if (!(e.slowT > st.t) || s >= e.slow) { e.slow = s; e.slowT = st.t + dur; } };
// deep in endless they shake it off sooner, or enough freezing would hold them for ever
const stun = (st, e, s) => { const b = (MOBS[e.k].boss ? 0.3 : e.elite ? 0.6 : 1) * Math.max(0.2, 1 - 0.02 * Math.max(0, st.wave - 25)); e.stun = Math.max(e.stun, st.t + s * b); };

// ---------- towers ----------
function refresh(st, t) {
  const s = statsFor(t.k, t.lv, t.form, t.rk, t.pk, t.cb), q = st.P[t.o];
  Object.assign(t, { s, range: s.range * (1 + (q.mod.range || 0)), greed: s.greed }); t.r2 = t.range * t.range; st.tv++;
  if (s.units) { while (t.u.length > s.units) { const u = t.u.pop(); u.dead = true; } }
}
export function build(st, seat, plot, k) {
  const q = st.P[seat], pl = plotsOf(st)[plot]; if (!pl || !Object.hasOwn(TOWERS, k) || k === st.day?.ban || st.T.some(t => t.plot === plot)) return false;
  const c = priceOf(q, TOWERS[k].lv[0].cost); if (q.gold < c) return false;
  q.gold -= c; q.spent += c; (q.uses ||= {})[k] = (q.uses[k] || 0) + 1; st.log.kinds[k] = (st.log.kinds[k] || 0) + 1; st.log.max = Math.max(st.log.max, st.T.length + 1);
  const t = { id: st.id++, plot, k, o: seat, lv: 1, form: '', x: pl[0], y: pl[1], cd: 0.4, aim: k === 'storm' ? 1 : 0, worth: c, u: [], off: 0, done: 0, buff: 0, haste: 0, fz: 4, rk: null, pk: [], of: null, cb: '' };
  if (k === 'crypt') { const [x, y, , , dist] = nearRoad(st.map, pl[0], pl[1]); t.rx = x; t.ry = y; t.far = dist; }
  st.T.push(t); refresh(st, t); st.ev.push(['bld', t.x, t.y, seat]); relink(st); st.auraT = 0; return true;
}
// links: a pair stays together as long as both stand; anything left over takes its nearest free partner, oldest tower first
function relink(st) {
  for (const t of st.T) if (t.lk && !st.T.includes(t.lk)) { t.lk = null; t.cb = ''; refresh(st, t); }
  for (const t of st.T) {
    if (t.lk) continue; let best = null, bd = COMBO_AT ** 2;
    for (const o of st.T) if (o !== t && !o.lk && comboOf(t.k, o.k)) { const d = d2(t.x, t.y, o.x, o.y); if (d < bd) { bd = d; best = o; } }
    if (best) { t.lk = best; best.lk = t; t.cb = best.cb = comboOf(t.k, best.k); for (const x of [t, best]) { refresh(st, x); toughen(st, x); } st.ev.push(['link', COMBO_IDS.indexOf(t.cb), t.x, t.y, best.x, best.y]); }
  }
  st.log.links = Math.max(st.log.links, st.T.filter(t => t.lk).length / 2);
}
function toughen(st, t) { for (const u of t.u) { const m = unitHp(st.P[t.o], t); u.hp += Math.max(0, m - u.max); u.max = m; } }
// a rank on a finished tower. Every fifth in a track brings a choice of perk, which has to be made before the next rank
export function rank(st, seat, id, tr) {
  const q = st.P[seat], t = st.T.find(x => x.id === id); if (!t || t.o !== seat || !t.form || t.of || !TRACKS[tr] || tr === 2 && (t.rk?.[2] >= REACH_MAX || !reaches(t.k))) return false;
  const c = priceOf(q, rankCost(tr, t.rk?.[tr] || 0)); if (q.gold < c) return false;
  q.gold -= c; q.spent += c; t.worth += c; (t.rk ||= [0, 0, 0])[tr]++;
  if (t.rk[tr] % 5 === 0) { const pool = PERK_IDS.filter(p => PERKS[p].f(t.k, t.form) && !t.pk.includes(p)), o = []; while (pool.length && o.length < 3) o.push(pool.splice(rnd(pool.length), 1)[0]); if (o.length) t.of = o; }
  refresh(st, t); toughen(st, t); st.ev.push(['up', t.x, t.y, seat, t.of ? 1 : 0]); st.auraT = 0; return true;
}
function takePerk(st, seat, id, i) { const t = st.T.find(x => x.id === id); if (!t?.of || t.o !== seat || !t.of[i]) return; t.pk.push(t.of[i]); t.of = null; refresh(st, t); toughen(st, t); st.auraT = 0; st.ev.push(['up', t.x, t.y, seat, 1]); }
export function lay(st, seat, x, y) {
  const q = st.P[seat], c = priceOf(q, layCost(st.xp.length)); x = Math.round(x); y = Math.round(y);
  if (st.xp.length >= LAY_MAX || q.gold < c || !canLay(st.map, plotsOf(st), x, y)) return false;
  q.gold -= c; q.spent += c; st.xp.push([x, y]); st.tv++; st.ev.push(['laid', x, y, seat]); return true;
}
export function upgradeCost(q, t) { return t.form ? 0 : t.lv < 3 ? priceOf(q, TOWERS[t.k].lv[t.lv].cost) : null; }
export function upgrade(st, seat, id, form) {
  const q = st.P[seat], t = st.T.find(x => x.id === id); if (!t || t.o !== seat || t.form) return false;
  const next = t.lv < 3 ? TOWERS[t.k].lv[t.lv] : (form === 'a' || form === 'b') ? TOWERS[t.k][form] : null; if (!next) return false;
  const c = priceOf(q, next.cost); if (q.gold < c) return false;
  q.gold -= c; q.spent += c; t.worth += c; if (t.lv < 3) t.lv++; else t.form = form;
  refresh(st, t); for (const u of t.u) { u.max = unitHp(q, t); u.hp = u.max; u.kind = lookOf(t); } st.ev.push(['up', t.x, t.y, seat, t.form ? 1 : 0]); st.auraT = 0; return true;
}
function sell(st, seat, id) {
  const i = st.T.findIndex(x => x.id === id), t = st.T[i]; if (!t || t.o !== seat) return;
  st.P[seat].gold += Math.floor(t.worth * (st.first ? 1 : SELL)); for (const u of t.u) u.dead = true; st.T.splice(i, 1); st.X = st.X.filter(x => (x.tw?.of_ || x.tw) !== t || x.k !== 'th'); st.tv++; st.ev.push(['sell', t.x, t.y]); relink(st);
}
function auras(st) {
  // in the fog a tower only sees far while a hero is near it
  const fog = st.twist === 'fog'; for (const t of st.T) { t.buff = 0; t.haste = 0; t.r2 = (t.range * (fog && !st.P.some(q => !q.h.dead && d2(q.h.x, q.h.y, t.x, t.y) < 210 * 210) ? 0.72 : 1)) ** 2; }
  for (const a of st.T) if (a.s.buff) for (const t of st.T) if (t !== a && t.k !== 'eye' && d2(a.x, a.y, t.x, t.y) < a.r2) { t.buff = Math.max(t.buff, a.s.buff); t.haste = Math.max(t.haste, a.s.haste || 0); }
}
function reveal(st) {
  for (const e of st.E) {
    if (!MOBS[e.k].veil) continue;
    if (st.T.some(t => t.k === 'eye' && d2(t.x, t.y, e.x, e.y) < t.r2) || st.P.some(q => !q.h.dead && d2(q.h.x, q.h.y, e.x, e.y) < (HEROES[q.hero].sight || 100) ** 2)) e.seen = st.t + 0.6;
  }
}
function targets(st, t, n) {
  const c = [];
  for (const e of st.E) if (!e.dead && e.y > -10 && visible(st, e) && d2(t.x, t.y, e.x, e.y) < t.r2) c.push(e);
  if (!c.length) return c;
  const left = e => ROADS[st.map][e.road].len - e.d;
  const by = [(a, b) => left(a) - left(b), (a, b) => b.hp - a.hp, (a, b) => d2(t.x, t.y, a.x, a.y) - d2(t.x, t.y, b.x, b.y), (a, b) => left(b) - left(a)][t.aim];
  return c.sort(by).slice(0, n);
}
// whoever is holding this monster lets go of it
function free(o) { for (const b of o.by) { if (b.foe === o) b.foe = null; if (b.foes) b.foes = b.foes.filter(x => x !== o); } o.by = []; }
function dig(st, t, dt, q) {
  const s = t.s; if (st.phase !== 'wave') return; if (t.day !== st.wave) { t.day = st.wave; t.nth = 0; t.cd = s.rate * 0.5; }
  if (t.nth >= Math.round(s.digs) || (t.cd -= dt * (1 + t.haste)) > 0) return;
  t.cd = s.rate; t.nth++; const g = Math.round(s.dig * (1 + t.buff) * (1 + (q.mod.gold || 0))); pay(q, g); t.done = (t.done || 0) + g; st.ev.push(['dug', t.x, t.y, g, t.o]);
}
// a mirror: a second tower standing in its place, with the numbers of the one beside it
const NOCOPY = ['eye', 'crypt', 'robber', 'mirror'];
function reflect(st, t, dt) {
  if (t.mtv !== st.tv) {
    t.mtv = st.tv; const was = t.m || [];
    t.m = st.T.filter(o => !NOCOPY.includes(o.k) && d2(o.x, o.y, t.x, t.y) < COMBO_AT ** 2).sort((a, b) => d2(a.x, a.y, t.x, t.y) - d2(b.x, b.y, t.x, t.y)).slice(0, 1 + (t.s.two || 0)).map(o => {
      const s = { ...statsFor(o.k, o.lv, o.form, null, o.pk, '') }, m = was.find(m => m.src === o) || { id: t.id, o: t.o, x: t.x, y: t.y, src: o, of_: t, cd: 0.5, fz: 3, done: 0, u: [], n: 0 };
      for (const x of ['dmg', 'burn', 'dps', 'burst', 'wisp', 'reap']) if (s[x]) s[x] *= t.s.share;
      const far = 1 + 0.025 * Math.min(REACH_MAX, t.rk?.[2] || 0); return Object.assign(m, { s, k: o.k, lv: o.lv, form: o.form, aim: o.aim, cb: '', range: s.range * far * (1 + (st.P[t.o].mod.range || 0)) });
    });
    for (const m of was) if (!t.m.includes(m)) st.X = st.X.filter(x => x.tw !== m || x.k !== 'th');
  }
  const fog = t.r2 / (t.range * t.range);
  for (const m of t.m) { Object.assign(m, { buff: t.buff, haste: t.haste, cry: t.cry, r2: m.range * m.range * fog, aim: m.src.aim }); if (m.k === 'soul') m.n = m.form === 'b' ? 0 : m.src.n || 0; stepTower(st, m, dt * (t.s.back || 1)); t.done = (t.done || 0) + m.done; m.done = 0; }
}
// souls let loose by a Wisp Host: each one finds the nearest monster by itself
function wisps(st, t, e) {
  const q = st.P[t.o], c = st.E.filter(o => o !== e && !o.dead && o.y > 0 && visible(st, o) && d2(o.x, o.y, e.x, e.y) < 420 * 420).sort((a, b) => d2(a.x, a.y, e.x, e.y) - d2(b.x, b.y, e.x, e.y)).slice(0, t.s.pair ? 2 : 1);
  for (const o of c) { st.ev.push(['wisp', 0, e.x | 0, e.y | 0, o.id]); st.later.push({ at: st.t + 0.45, fn: () => hurt(st, o, t.s.wisp * (1 + t.buff), 'magic', q, t) }); }
}
function stepTower(st, t, dt) {
  const s = t.s, q = st.P[t.o];
  if (t.k === 'eye') return;
  if (t.off > st.t) return;   // knocked out by a boss
  if (t.wilt > st.t) dt *= 0.4;   // withered: everything it does takes longer
  if (t.k === 'crypt') return stepCrypt(st, t, dt);
  if (t.k === 'robber') return dig(st, t, dt, q);
  if (t.k === 'mirror') return reflect(st, t, dt);
  t.cd -= dt * (1 + t.haste + (q.mod.rate || 0) + (t.cb && q.mod.linked || 0) + (st.candle > st.t && q.mod.candle || 0) + (t.cry > st.t ? 0.35 : 0));
  const dm = (s.dmg || 0) * (1 + t.buff);
  if (s.freeze) { t.fz -= dt; if (t.fz <= 0) { let n = 0; for (const e of st.E) if (!e.dead && d2(t.x, t.y, e.x, e.y) < t.r2) { stun(st, e, s.freeze); e.ice = st.t + s.freeze; n++; } if (n) { t.fz = 5 / (s.back || 1); st.ev.push(['ice', t.x, t.y, Math.round(t.range)]); } else t.fz = 0.2; } }
  if (t.cd > 0) return;
  if (s.aura) {
    t.cd = s.rate; let n = 0;
    for (const e of [...st.E]) if (!e.dead && d2(t.x, t.y, e.x, e.y) < t.r2) { n++; slow(st, e, s.slow, 1.1, q); if (s.vuln) { e.vulnBy = e.vuln > st.t ? Math.max(e.vulnBy || 0, s.vuln) : s.vuln; e.vuln = st.t + 1.1; } hurt(st, e, dm, 'magic', q, t); }
    if (n) st.ev.push(['rime', t.x, t.y, Math.round(t.range)]);
    return;
  }
  if (t.k === 'thorn') {   // beds of thorns on the road, laid whether anything is coming or not
    const mine = st.X.filter(x => x.tw === t && x.k === 'th');
    if (s.wall && (t.fz -= s.rate) <= 0 && mine.length) { const in_ = st.E.filter(o => !o.dead && !MOBS[o.k].fly && mine.some(x => d2(o.x, o.y, x.x, x.y) < (x.r + 14) ** 2)); if (in_.length) { t.fz = 8; for (const o of in_) stun(st, o, s.wall); for (const x of mine) st.ev.push(['briar', x.x | 0, x.y | 0, Math.round(s.wall * 10)]); } }
    t.cd = s.rate; if (st.phase !== 'wave' && mine.length >= s.beds) return;
    if (mine.length >= s.beds) { const old = mine.reduce((a, b) => b.t < a.t ? b : a); if (old.t - st.t > s.rate + 1) return; old.t = st.t + s.dur; old.r = s.pool; old.dps = s.dps * (1 + t.buff); return; }
    let best = null, bs = 0; for (const [i, r] of ROADS[st.map].entries()) for (let d = 60; d < r.len - 60; d += 26) { const [x, y] = roadAt(r, d, 0); if (y < 20 || d2(x, y, t.x, t.y) > t.r2) continue; const gap = Math.min(170 * 170, ...mine.map(m => d2(x, y, m.x, m.y))); if (gap > bs) { bs = gap; best = [x, y]; } }
    if (best) { st.X.push({ x: best[0], y: best[1], r: s.pool, dps: s.dps * (1 + t.buff), type: 'plague', k: 'th', t: st.t + s.dur, q, tw: t, nx: 0 }); st.ev.push(['grow', best[0] | 0, best[1] | 0]); } return;
  }
  if (t.k === 'raven') {
    const dive = (o, f) => { const dmg = dm * f * (MOBS[o.k].fly ? 2 : 1) * (s.feast && o.by.length ? 1 + s.feast : 1), far = Math.sqrt(d2(t.x, t.y, o.x, o.y)) / 900 + 0.12; st.ev.push(['raven', t.id, o.id, Math.round(far * 100)]); st.later.push({ at: st.t + far, fn: () => hurt(st, o, dmg, 'steel', q, t) }); };
    if (s.carry && (t.fz -= s.rate) <= 0) {
      const o = targets(st, t, 99).find(o => !MOBS[o.k].boss && !o.carried && !o.lift && o.d > ROADS[st.map][o.road].len * 0.3);
      if (o) { t.fz = s.carry; o.carried = 1; const [x2, y2] = roadAt(ROADS[st.map][o.road], 1, o.lane), far = Math.max(0.8, Math.sqrt(d2(o.x, o.y, x2, y2)) / 520); free(o); o.lift = { t: st.t, for: far, x: o.x, y: o.y, x2, y2 }; st.ev.push(['carry', o.id, Math.round(far * 100)]); }
    }
    const got = targets(st, t, s.flock || 1); if (!got.length) { t.cd = 0.2; return; } t.cd = s.rate; for (let i = 0; i < (s.flock || 1); i++) dive(got[i % got.length], 1); return;
  }
  if (t.k === 'knell') {
    const in_ = st.E.filter(o => !o.dead && o.y > -10 && visible(st, o) && d2(t.x, t.y, o.x, o.y) < t.r2); if (!in_.length) { t.cd = 0.1; return; }
    t.cd = s.rate; if (t.day !== st.wave) { t.day = st.wave; t.n = 0; } const f = s.grow ? Math.min(3, 1 + s.grow * t.n) : 1, scream = s.fear && (t.nth = (t.nth || 0) + 1) % 3 === 0; t.n = (t.n || 0) + 1;
    st.ev.push(['toll', t.x, t.y, Math.round(Math.sqrt(t.r2)), scream ? 1 : 0, Math.round(f * 10)]);
    for (const o of in_) { hurt(st, o, dm * f, 'magic', q, t); if (scream && !o.dead && !MOBS[o.k].boss && !(o.calm > st.t)) { o.fear = st.t + s.fear * (o.elite ? 0.6 : 1); o.calm = st.t + s.fear + 4; free(o); } }
    return;
  }
  const want = s.multi ? s.multi + (q.mod.strings || 0) : t.k === 'bolt' && !s.pierce ? 1 + (q.mod.strings || 0) : 1;
  const aim = targets(st, t, want); if (!aim.length) { t.cd = 0.08; return; }
  t.cd = s.rate; const e = aim[0];
  if (s.cone) {
    const a = Math.atan2(e.y - t.y, e.x - t.x); t.ang = a;
    for (const o of [...st.E]) { if (o.dead || d2(t.x, t.y, o.x, o.y) > t.r2) continue; let da = Math.abs(Math.atan2(o.y - t.y, o.x - t.x) - a); if (da > Math.PI) da = Math.PI * 2 - da; if (da < (s.fan || 0.42)) { hurt(st, o, dm, 'magic', q, t); if (!o.dead) burn(st, o, s.burn * (1 + t.buff), q, t); } }
    st.ev.push(['cone', t.id, Math.round(a * 100), Math.round(t.range)]); return;
  }
  if (t.k === 'bolt') {
    if (s.pierce) {
      const a = Math.atan2(e.y - t.y, e.x - t.x), cx = Math.cos(a), cy = Math.sin(a);
      for (const o of [...st.E]) { if (o.dead) continue; const px = o.x - t.x, py = o.y - t.y, al = px * cx + py * cy; if (al > 0 && al < t.range + 40 && Math.abs(px * cy - py * cx) < 16 * (s.wide || 1) + MOBS[o.k].r * 0.5) { hurt(st, o, dm, 'steel', q, Object.assign(t, { pen: s.pen })); if (s.lit && !o.dead) burn(st, o, dm * s.lit * 0.5, q, t); } }
      st.ev.push(['spear', t.id, Math.round(t.x + cx * (t.range + 40)), Math.round(t.y + cy * (t.range + 40))]); return;
    }
    for (const o of aim) { st.ev.push(['bolt', t.id, o.id]); st.later.push({ at: st.t + 0.12, fn: () => { hurt(st, o, dm, 'steel', q, t); if (s.lit && !o.dead) burn(st, o, dm * s.lit, q, t); } }); }
    return;
  }
  if (t.k === 'pyre') {
    const lead = MOBS[e.k].boss ? 0 : s.meteor ? 0.8 : 0.35, [x, y] = e.stun > st.t || e.by.length ? [e.x, e.y] : roadAt(ROADS[st.map][e.road], e.d + e.sp * (e.slowT > st.t ? 1 - e.slow : 1) * lead, e.lane);
    st.ev.push([s.meteor ? 'met' : 'fire', t.id, Math.round(x), Math.round(y), Math.round(s.splash)]);
    const land = (x, y, f) => { splash(st, x, y, s.splash, dm * f, 'magic', q, t, { burn: s.burn * (1 + t.buff), stun: s.stun }); if (s.meteor) st.X.push({ x, y, r: s.splash * 0.8, dps: 26 * (s.pw || 1) * (1 + t.buff), type: 'magic', k: 'fi', t: st.t + 3.5 * (s.fire || 1), q, tw: t, nx: 0 }); };
    st.later.push({ at: st.t + lead || st.t + 0.3, fn: () => land(x, y, 1) });
    if (s.twin) { const a = Math.random() * 6.28, x2 = Math.round(x + Math.cos(a) * 60), y2 = Math.round(y + Math.sin(a) * 45); st.later.push({ at: st.t + 0.35, fn: () => st.ev.push(['met', t.id, x2, y2, Math.round(s.splash * 0.8)]) }); st.later.push({ at: st.t + 1.15, fn: () => land(x2, y2, s.twin) }); }
    return;
  }
  if (t.k === 'storm') {
    const jolt = s.fifth && (t.nth = (t.nth || 0) + 1) % 5 === 0;
    if (s.strong) { for (const b of st.E.filter(o => !o.dead && visible(st, o) && o.y > -10 && d2(t.x, t.y, o.x, o.y) < t.r2).sort((a, c) => c.hp - a.hp).slice(0, s.two ? 2 : 1)) { st.ev.push(['jdg', t.id, b.x | 0, b.y | 0]); hurt(st, b, dm, 'magic', q, t); if (!b.dead) stun(st, b, s.stun + (jolt ? 1.2 : 0)); } return; }
    let cur = e, power = dm; const hit = [e], path = [];
    for (let j = s.jumps + (q.mod.jumps || 0); j > 0 && cur; j--) {
      path.push(cur.x | 0, cur.y | 0); hurt(st, cur, power, 'magic', q, t); if (jolt && !cur.dead) stun(st, cur, 1); power *= 0.88;
      let nx = null, bd = 115 * 115; for (const o of st.E) if (!o.dead && !hit.includes(o)) { const dd = d2(cur.x, cur.y, o.x, o.y); if (dd < bd) { bd = dd; nx = o; } }
      if (nx) hit.push(nx); cur = nx;
    }
    st.ev.push(['zap', t.id, path]); return;
  }
  if (t.k === 'gibbet') {
    if (s.maiden) {
      const b = st.E.filter(o => !o.dead && o.y > 10 && !(o.shut > st.t) && visible(st, o) && d2(t.x, t.y, o.x, o.y) < t.r2).sort((a, c) => c.hp - a.hp)[0]; if (!b) { t.cd = 0.1; return; }
      const boss = MOBS[b.k].boss, time = s.maiden * (boss ? 0.35 : b.elite ? 0.7 : 1); b.shut = st.t + time + 4; b.stun = Math.max(b.stun, st.t + time); st.ev.push(['maiden', b.id, b.x | 0, b.y | 0, Math.round(time * 10)]);
      st.later.push({ at: st.t + time, fn: () => { if (!b.dead) { st.ev.push(['crushed', b.x | 0, b.y | 0]); hurt(st, b, dm + b.hp * (boss ? 0.03 : s.crush), 'steel', q, t); } } }); return;
    }
    const got = targets(st, t, 99).filter(o => !(o.hooked > st.t) && o.d > 60).slice(0, s.hooks || 1); if (!got.length) { t.cd = 0.1; return; }
    for (const o of got) { o.hooked = st.t + 4.5; st.ev.push(['hook', t.id, o.id]); st.later.push({ at: st.t + 0.18, fn: () => { if (o.dead) return; hurt(st, o, dm, 'steel', q, t); if (o.dead) return; o.pull = s.hook * (MOBS[o.k].boss ? 0.25 : o.elite ? 0.6 : 1); free(o); if (s.chill) { stun(st, o, 1.3); o.ice = o.stun; } } }); }
    return;
  }
  if (t.k === 'mortar') {
    const b = targets(st, t, 99).find(o => !MOBS[o.k].fly && d2(t.x, t.y, o.x, o.y) > s.min * s.min); if (!b) { t.cd = 0.15; return; }
    const fly = 0.95, [x, y] = b.stun > st.t || b.by.length ? [b.x, b.y] : roadAt(ROADS[st.map][b.road], b.d + b.sp * (b.slowT > st.t ? 1 - b.slow : 1) * fly, b.lane);
    const land = (x, y, f, r) => { splash(st, x, y, r, dm * f, 'steel', q, t, { stun: s.stun }); if (s.crack) for (const o of st.E) if (!o.dead && d2(x, y, o.x, o.y) < r * r) o.corr = st.t + s.crack; if (s.lit) st.X.push({ x, y, r: r * 0.7, dps: dm * f * s.lit, type: 'magic', k: 'fi', t: st.t + 3, q, tw: t, nx: 0 }); };
    st.ev.push(['shot', t.id, Math.round(x), Math.round(y), Math.round(s.splash), s.stun ? 1 : 0]); st.later.push({ at: st.t + fly, fn: () => land(x, y, 1, s.splash) });
    if (s.shards) st.later.push({ at: st.t + fly + 0.45, fn: () => { for (let j = 0; j < s.shards; j++) { const a = j / s.shards * 6.283 + 0.4, x2 = Math.round(x + Math.cos(a) * s.splash * 1.05), y2 = Math.round(y + Math.sin(a) * s.splash * 0.8); st.ev.push(['boom', x2, y2, 34]); land(x2, y2, 0.34, 38); } } });
    return;
  }
  if (t.k === 'soul') {
    const full = dm * (1 + 0.04 * (t.n || 0));
    if (s.reap && t.n >= 12) { const b = st.E.filter(o => !o.dead && visible(st, o) && o.y > -10 && d2(t.x, t.y, o.x, o.y) < t.r2).sort((a, c) => c.hp - a.hp)[0], n = t.n; t.n = 0; st.ev.push(['reap', b.x | 0, b.y | 0, n]); st.later.push({ at: st.t + 0.35, fn: () => hurt(st, b, s.reap * n * (1 + t.buff), 'magic', q, t) }); return; }
    st.ev.push(['wisp', t.id, 0, 0, e.id]); st.later.push({ at: st.t + 0.25, fn: () => hurt(st, e, full, 'magic', q, t) }); return;
  }
  if (t.k === 'plague') {
    const [x, y] = roadAt(ROADS[st.map][e.road], e.d + (e.by.length ? 0 : e.sp * 0.7), 0);
    st.ev.push(['vial', t.id, Math.round(x), Math.round(y)]);
    st.later.push({ at: st.t + 0.5, fn: () => st.X.push({ x, y, r: s.pool, dps: s.dps * (1 + t.buff), type: 'plague', k: 'pl', t: st.t + s.dur, q, tw: t, nx: 0, spread: s.spread, corrode: s.corrode, slow: s.slow, wild: s.wild && s.dps * s.wild * (1 + t.buff) }) });
  }
}

// ---------- soldiers ----------
const unitHp = (q, t) => t.s.uhp * (1 + (q.mod.unit || 0));
function stepCrypt(st, t, dt) {
  const s = t.s, q = st.P[t.o];
  t.u = t.u.filter(u => !u.dead);
  if (t.u.length < s.units) { t.rt = (t.rt ?? 0.3) - dt * (t.fresh === undefined ? 4 : 1); if (t.rt <= 0) { t.rt = 5.5 / (s.back || 1); if (t.u.length + 1 >= s.units) t.fresh = 1; mkUnit(st, t, q, t.x, t.y + 10); } }
}
// how a soldier looks: the crypt's level or final form, and the five the Bonecaller raises (health, damage)
const lookOf = t => t.form === 'a' ? 1 : t.form === 'b' ? 2 : [0, 3, 4][t.lv - 1];
const RAISED = [[0.8, 1.1], [0.9, 1.3], [0.6, 1.3], [1.3, 0.9], [1.4, 0.4]];   // thrall, reaper, mage, brute, guard: kinds 5 to 9
function mkUnit(st, t, q, x, y, o = {}) {
  const u = { id: st.id++, o: q.seat, tw: t, x, y, hp: 1, max: 1, cd: 0, foe: null, kind: t ? lookOf(t) : 5, rest: 0, slot: t ? Math.max(0, SLOT.findIndex((_, i) => !t.u.some(v => v.slot === i))) : rnd(5), ...o };
  if (t) { u.max = u.hp = unitHp(q, t); t.u.push(u); }
  st.S.push(u); return u;
}
const SLOT = [[-22, -8], [22, -8], [0, 16], [-30, 20], [30, 20], [0, -26]];   // six: Revenants in a Warband
function stepUnit(st, u, dt) {
  const t = u.tw, q = st.P[u.o], s = t?.s, hold = t ? [t.rx, t.ry] : [u.hx, u.hy];
  if (u.life && (u.life -= dt) <= 0) { u.dead = true; st.ev.push(['dust', u.x | 0, u.y | 0]); return; }
  if (t && t.k !== 'crypt') { u.dead = true; return; }
  const dmg = (t ? s.dmg * (1 + t.buff) * (1 + (q.mod.unit || 0)) : u.dmg), rate = t ? s.rate : 0.9, arm = t ? s.uarm || 0 : 0, sp = t?.form === 'b' ? 130 : 85;
  u.arm = arm;
  if (u.foe && (u.foe.dead || d2(u.foe.x, u.foe.y, hold[0], hold[1]) > 120 * 120)) { release(u.foe, u); u.foe = null; }
  if (!u.foe) {   // take the nearest walker, one nobody holds first
    let best = null, bs = 1e12;
    for (const e of st.E) { if (e.dead || MOBS[e.k].fly || e.free > st.t || e.y < 5 || !visible(st, e)) continue; const dd = d2(e.x, e.y, hold[0], hold[1]); if (dd > 82 * 82) continue; const sc = dd + (e.by.length ? 40000 * e.by.length : 0); if (sc < bs) { bs = sc; best = e; } }
    if (best) { u.foe = best; best.by.push(u); }
  }
  u.mv = 0;
  if (u.foe) {
    const e = u.foe, side = u.x < e.x ? -1 : 1, gx = e.x + side * (MOBS[e.k].r + 13), gy = e.y + (u.slot % 3 - 1) * 6, dd = Math.hypot(gx - u.x, gy - u.y);
    u.face = -side;
    if (dd > 7) { const v = Math.min(dd, sp * 1.25 * dt); u.x += (gx - u.x) / dd * v; u.y += (gy - u.y) / dd * v; u.mv = 1; }
    else { u.at = 1; u.cd -= dt; if (u.cd <= 0) { u.cd = rate; u.sw = st.t + 0.25; hurt(st, e, dmg, 'steel', q, t || 'hero'); if (s?.rot && !e.dead && !(e.pois?.t > st.t && e.pois.dps > dmg * s.rot)) e.pois = { dps: dmg * s.rot, t: st.t + 3, q, tw: t }; if (t?.form === 'b' && Math.random() < 0.25) st.ev.push(['hit', e.x | 0, e.y | 0]); } }
    u.rest = 0;
  } else {
    const gx = hold[0] + SLOT[u.slot][0], gy = hold[1] + SLOT[u.slot][1], dd = Math.hypot(gx - u.x, gy - u.y);
    if (dd > 3) { const v = Math.min(dd, sp * dt); u.face = gx > u.x ? 1 : -1; u.x += (gx - u.x) / dd * v; u.y += (gy - u.y) / dd * v; u.mv = 1; }
    if ((u.rest += dt) > 2) u.hp = Math.min(u.max, u.hp + u.max * 0.12 * dt);
  }
}
const release = (e, u) => { const i = e.by.indexOf(u); if (i >= 0) e.by.splice(i, 1); };
function hitUnit(st, u, dmg) {
  u.hp -= dmg * (1 - (u.arm || 0)); u.rest = 0;
  if (u.hp > 0 || u.dead) return;
  u.dead = true; if (u.foe) release(u.foe, u); st.ev.push(['dust', u.x | 0, u.y | 0]);
  if (u.tw?.s.burst) { st.ev.push(['boom', u.x | 0, u.y | 0, 62]); const q = st.P[u.o]; st.later.push({ at: st.t + 0.02, fn: () => splash(st, u.x, u.y, 62, u.tw.s.burst * (1 + u.tw.buff), 'magic', q, u.tw) }); }
}

// ---------- heroes ----------
function stepHero(st, q, dt) {
  const h = q.h, d = HEROES[q.hero]; h.skill = Math.max(0, h.skill - dt); h.skill2 = Math.max(0, h.skill2 - dt);
  if (h.dead) { if ((h.dead -= dt) <= 0) { h.dead = 0; h.hp = h.max = heroMax(st, q); st.ev.push(['rise', q.seat]); } return; }
  h.max = heroMax(st, q); h.cd -= dt; h.mv = 0;
  const dd = Math.hypot(h.tx - h.x, h.ty - h.y);
  if (dd > 4) { const v = Math.min(dd, d.sp * dt); h.face = h.tx > h.x ? 1 : -1; h.x += (h.tx - h.x) / dd * v; h.y += (h.ty - h.y) / dd * v; h.mv = 1; if (h.foes?.length) { for (const e of h.foes) release(e, h); h.foes = []; } }
  else {
    // hold walkers that come close
    h.foes = (h.foes || []).filter(e => { const ok = !e.dead && d2(e.x, e.y, h.x, h.y) < 62 * 62; if (!ok) release(e, h); return ok; });
    if (h.foes.length < d.hold) for (const e of st.E) { if (h.foes.length >= d.hold) break; if (e.dead || MOBS[e.k].fly || e.free > st.t || e.by.length) continue; if (d2(e.x, e.y, h.x, h.y) < 44 * 44) { h.foes.push(e); e.by.push(h); } }
  }
  if (h.cd <= 0) {
    let best = h.foes?.[0] || null, bd = d.range * d.range;
    if (!best || d.range > 60) { best = null; for (const e of st.E) { if (e.dead || e.y < 0) continue; const x = d2(e.x, e.y, h.x, h.y); if (x < bd + (d.range < 60 ? 900 : 0) && (!best || e.d > best.d)) best = e; } }
    if (best) {
      h.cd = d.rate; h.sw = st.t + 0.3; h.face = best.x > h.x ? 1 : -1; const dm = heroDmg(st, q);
      if (d.range > 60) st.ev.push(['harr', q.seat, best.id]); else st.ev.push(['hit', best.x | 0, best.y | 0]);
      const b = best; st.later.push({ at: st.t + (d.range > 60 ? 0.14 : 0.1), fn: () => {
        if (d.splash) splash(st, b.x, b.y, d.splash, dm, d.type, q, 'hero', { burn: dm * 0.25 }); else { const did = hurt(st, b, dm, d.type, q, 'hero'); if (d.leech) h.hp = Math.min(h.max, h.hp + did * d.leech); if (q.hero === 'warden') for (const e of h.foes || []) if (e !== b) hurt(st, e, dm * 0.5, d.type, q, 'hero'); } } });
    }
  }
  if (!h.foes?.length) h.hp = Math.min(h.max, h.hp + h.max * 0.035 * dt);
  for (let i = st.L.length - 1; i >= 0; i--) { const l = st.L[i]; if (d2(l.x, l.y, h.x, h.y) < 46 * 46) { st.L.splice(i, 1); const r = rollRelic(q, l.rar) || rollRelic(q, 2); st.ev.push(['loot', q.seat, RELIC_IDS.indexOf(r)]); takeRelic(st, q, r); } }
}
function hitHero(st, q, dmg) {
  const h = q.h; if (h.dead) return; h.hp -= dmg * (1 - (HEROES[q.hero].arm || 0));
  if (h.hp <= 0) { h.dead = 14 + q.hl; h.hp = 0; if (!q.bot) st.log.fell++; for (const e of h.foes || []) release(e, h); h.foes = []; h.tx = h.x; h.ty = h.y; st.ev.push(['fall', q.seat]); }
}
function castTwo(st, q) {
  const h = q.h, d = HEROES[q.hero].two; if (h.dead || h.skill2 > 0 || q.hl < TWO_AT || st.phase === 'over' || st.phase === 'heroes') return;
  const pw = 1 + 0.16 * (q.hl - 1) + 0.05 * st.wave, dm = 1 + (q.mod.hdmg || 0) * 0.5; let x = h.x, y = h.y;
  if (q.hero === 'warden') { h.hp = Math.min(h.max, h.hp + h.max * 0.35); for (const t of st.T) if (d2(t.x, t.y, x, y) < 220 * 220) t.cry = st.t + 8; for (const u of st.S) if (d2(u.x, u.y, x, y) < 220 * 220) u.hp = u.max; }
  else if (q.hero === 'witch') { for (const e of st.E) if (!e.dead && !MOBS[e.k].boss && !(e.by.length && e.by[0] !== h) && d2(e.x, e.y, x, y) < 125 * 125) { release(e, h); e.d = Math.max(0, e.d - 60); } h.foes = []; splash(st, x, y, 125, 90 * pw * dm, 'magic', q, 'hero', { burn: 16 * pw }); st.X.push({ x, y, r: 105, dps: 18 * pw, type: 'magic', k: 'fi', t: st.t + 4.5, q, nx: 0 }); }
  else if (q.hero === 'hunter') { let b = null; for (const e of st.E) if (!e.dead && e.y > 50 && e.x > 20 && e.x < W - 20 && (!b || e.hp > b.hp)) b = e; if (!b) return; b.mark = st.t + 9; b.seen = Math.max(b.seen, st.t + 9); x = b.x; y = b.y; }
  else { let n = 0; for (const e of st.E) if (!e.dead && d2(e.x, e.y, x, y) < 130 * 130) { stun(st, e, 3); n++; } h.hp = Math.min(h.max, h.hp + h.max * 0.06 * n); }
  h.skill2 = d.cd * (1 - (q.mod.cd || 0)); h.cast = st.t + 0.5; st.ev.push(['cast2', q.seat, x | 0, y | 0]);
}
function castSkill(st, q, x, y) {
  const h = q.h, d = HEROES[q.hero]; if (h.dead || h.skill > 0 || st.phase === 'over' || st.phase === 'heroes') return;
  x = clamp(x, 10, W - 10); y = clamp(y, 10, H - 10);
  const pw = 1 + 0.16 * (q.hl - 1) + 0.05 * st.wave, dm = 1 + (q.mod.hdmg || 0) * 0.5; h.skill = d.cd * (1 - (q.mod.cd || 0)); h.cast = st.t + 0.5;
  st.ev.push(['cast', q.seat, x | 0, y | 0]); strike(st, q, x, y, pw, dm);
  if (q.mod.echo) st.later.push({ at: st.t + 1.1, fn: () => { st.ev.push(['cast', q.seat, x | 0, y | 0]); strike(st, q, x, y, pw * q.mod.echo, dm, true); } });
}
function strike(st, q, x, y, pw, dm, again) {
  const h = q.h;
  if (q.hero === 'warden') { if (!again) { for (const e of h.foes || []) release(e, h); h.foes = []; h.x = h.tx = x; h.y = h.ty = y; } st.later.push({ at: st.t + 0.4, fn: () => { st.ev.push(['boom', x | 0, y | 0, 100]); splash(st, x, y, 100, 95 * pw * dm, 'steel', q, 'hero', { stun: 2.2 }); } }); }
  else if (q.hero === 'witch') st.later.push({ at: st.t + 0.8, fn: () => { st.ev.push(['boom', x | 0, y | 0, 95]); splash(st, x, y, 95, 210 * pw * dm, 'magic', q, 'hero', { burn: 20 * pw }); st.X.push({ x, y, r: 80, dps: 24 * pw, type: 'magic', k: 'fi', t: st.t + 5, q, nx: 0 }); } });
  else if (q.hero === 'hunter') { for (let i = 0; i < 12; i++) st.later.push({ at: st.t + 0.3 + i * 0.25, fn: () => splash(st, x, y, 105, 24 * pw * dm, 'steel', q, 'hero') }); }
  else for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28, u = mkUnit(st, null, q, x + Math.cos(a) * 26, y + Math.sin(a) * 20, { hx: x, hy: y, slot: i, kind: 5 + i, life: 20, dmg: 12 * pw * dm * RAISED[i][1] }); u.hp = u.max = 110 * pw * RAISED[i][0]; }
}

// ---------- the monsters' turn ----------
function stepMob(st, e, dt) {
  const m = MOBS[e.k];
  if (e.burn) { if (e.burn.t > st.t) { const did = hurt(st, e, e.burn.dps * dt, 'magic', e.burn.q, 'dot'); if (e.burn.tw) e.burn.tw.done += did; if (e.dead) return; } else e.burn = null; }
  if (e.pois) { if (e.pois.t > st.t) { const did = hurt(st, e, e.pois.dps * dt, 'plague', e.pois.q, 'dot'); if (e.pois.tw) e.pois.tw.done += did; if (e.dead) return; } else e.pois = null; }
  if ((m.regen || e.af.includes('vamp')) && !e.burn && !e.pois && (e.healed = e.healed || 0) < e.max) { const g = Math.min(e.max - e.hp, e.max * 0.02 * dt); e.hp += g; e.healed += g; }
  if (e.lift) { const L = e.lift, v = Math.min(1, (st.t - L.t) / L.for); e.x = L.x + (L.x2 - L.x) * v; e.y = L.y + (L.y2 - L.y) * v; e.mv = 0; if (v >= 1) { e.lift = null; e.d = 1; } return; }   // in the Great Raven's claws
  if (e.pull > 0) { const v = Math.min(e.pull, 420 * dt); e.pull -= v; e.d = Math.max(1, e.d - v); const [x, y] = roadAt(ROADS[st.map][e.road], e.d, e.lane); e.x = x; e.y = y; e.mv = 0; return; }   // on a hook
  if (e.stun > st.t || e.up > st.t) return;
  if (!m.boss && (m.drum || m.bless || m.raise) && e.y > 0) aid(st, e, dt, m);
  if (m.heal && (e.spell -= dt) <= 0) { e.spell = 3; let n = 0; for (const o of st.E) if (o !== e && !o.dead && o.hp < o.max && d2(o.x, o.y, e.x, e.y) < 95 * 95) { o.hp = Math.min(o.max, o.hp + o.max * (MOBS[o.k].boss ? 0.01 : 0.1)); n++; } if (n) st.ev.push(['heal', e.x | 0, e.y | 0]); }
  if (m.boss && e.y > 20) bossSpell(st, e, dt, m);
  e.by = e.by.filter(b => !b.dead && (b.hp > 0));
  const held = m.fly ? [] : e.by.filter(b => d2(b.x, b.y, e.x, e.y) < (m.r + 34) ** 2);
  // nothing can be held for ever: bosses throw everyone off after a few seconds, others break loose in the end
  if (m.leap && held.length && !e.leapt) { e.leapt = 1; e.free = st.t + 2.5; e.d += 48; st.ev.push(['stomp', e.x | 0, e.y | 0]); }
  if (held.length && !(e.free > st.t) && (e.held = (e.held || 0) + dt) > (m.boss ? 5 : 35)) { e.held = 0; e.free = st.t + (m.boss ? 7 : 20); st.ev.push(['stomp', e.x | 0, e.y | 0]); }
  if (e.free > st.t) { for (const b of e.by) { if (b.foe === e) b.foe = null; if (b.foes) b.foes = b.foes.filter(x => x !== e); } e.by = []; }
  else if (held.length) {
    e.mv = 0; e.cd -= dt;
    if (e.cd <= 0) {
      e.cd = m.boss ? 1.6 : 1.05; e.sw = st.t + 0.3; const b = held[0], dmg = m.dmg * (1 + 0.07 * (st.wave - 1)) * (st.twist === 'moon' ? 1.3 : 1) * (e.elite ? 1.8 : 1) * (0.75 + 0.25 * DIFFS[st.diff].hp);
      const list = m.boss ? held : [b];
      for (const o of list) { const q = st.P.find(p => p.h === o); if (q) hitHero(st, q, dmg); else hitUnit(st, o, dmg); }
      if (m.duel) drink(st, e, list.length);
      if (m.boss) st.ev.push(['stomp', e.x | 0, e.y | 0]);
    }
    return;
  }
  e.mv = 1; const sl = e.slowT > st.t ? 1 - e.slow : 1;
  if (e.fear > st.t) { e.d = Math.max(1, e.d - e.sp * sl * 1.4 * dt); const [x, y, dx] = roadAt(ROADS[st.map][e.road], e.d, e.lane); e.x = x; e.y = y; if (Math.abs(dx) > 0.25) e.face = dx > 0 ? -1 : 1; return; }   // running from the bell
  e.d += e.sp * sl * (e.rush > st.t ? 1.5 : 1) * (m.rage ? 1 + 0.9 * (1 - e.hp / e.max) : m.dash && e.hp >= e.max ? 2 : 1) * dt; const road = ROADS[st.map][e.road], [x, y, dx] = roadAt(road, e.d, e.lane); e.x = x; e.y = y; if (Math.abs(dx) > 0.25) e.face = dx > 0 ? 1 : -1;
  if (e.d >= road.len - 45) {
    e.dead = true; e.gone = true; for (const b of e.by) if (b.foe === e) b.foe = null;
    st.log.leak ||= st.wave; const cost = (st.rush && m.boss ? st.lives : Math.min(m.lives || 1, m.boss ? st.max : 9)) * (e.elite ? 2 : 1); st.lives -= cost; st.log.by[e.k] = (st.log.by[e.k] || 0) + cost; st.candle = st.t + 8; st.ev.push(['leak', cost, e.x | 0, e.y | 0]); if (m.rob) for (const q of st.P) q.gold = Math.max(0, q.gold - 25);
    if (st.lives <= 0) { st.lives = 0; st.last = e; finish(st, false); }
  }
}
// those who help the others along: the drummers, the ones who shield and the ones who call something up
function aid(st, e, dt, m) {
  if ((e.aid = (e.aid ?? 2) - dt) > 0) return; e.aid = m.raise ? 6 : 4; let n = 0;
  if (m.raise) { if ((e.calls = (e.calls || 0) + 1) > 4) return; for (let i = 0; i < 2; i++) spawn(st, m.raise, { d: Math.max(0, e.d - 12 - i * 14), road: e.road, called: 2 }); st.ev.push(['heal', e.x | 0, e.y | 0]); return; }
  for (const o of st.E) if (o !== e && !o.dead && !MOBS[o.k].boss && d2(o.x, o.y, e.x, e.y) < 110 * 110) { if (m.drum) { o.rush = Math.max(o.rush || 0, st.t + 2); n++; } else if (!(o.sh > 0)) { o.sh = o.shm = o.max * 0.15; n++; } }
  if (n) st.ev.push([m.drum ? 'drum' : 'bless', e.x | 0, e.y | 0]);
}
function bossSpell(st, e, dt, m) {
  if ((e.spell -= dt) > 0) return;
  e.spell = 9; const low = e.hp < e.max * 0.5;
  const knock = (r, s) => { for (const t of st.T) if (d2(t.x, t.y, e.x, e.y) < r * r) { t.off = st.t + s; st.tv++; } st.ev.push(['dread', e.x | 0, e.y | 0, r]); };
  if (m.spell === 'raise') { for (let i = 0; i < (low ? 7 : 5); i++) spawn(st, 'skeleton', { d: Math.max(0, e.d - 20 + i * 16), road: e.road, called: 1 }); st.ev.push(['call', e.x | 0, e.y | 0]); }
  else if (m.spell === 'spawn') { for (let i = 0; i < (low ? 14 : 9); i++) spawn(st, 'maggot', { d: Math.max(0, e.d - 30 + i * 9), road: e.road, called: 1 }); e.hp = Math.min(e.max, e.hp + e.max * 0.015); st.ev.push(['call', e.x | 0, e.y | 0]); }
  else if (m.spell === 'slam') { knock(190, low ? 4.5 : 3); for (const u of st.S) if (d2(u.x, u.y, e.x, e.y) < 130 * 130) hitUnit(st, u, 160); for (const q of st.P) if (d2(q.h.x, q.h.y, e.x, e.y) < 130 * 130) hitHero(st, q, 110); }
  else if (m.spell === 'rally') {   // drives everything around him forward
    for (const o of st.E) if (o !== e && !o.dead && d2(o.x, o.y, e.x, e.y) < 300 * 300) o.rush = st.t + (low ? 6 : 4.5);
    for (const u of st.S) if (d2(u.x, u.y, e.x, e.y) < 110 * 110) hitUnit(st, u, 150); for (const q of st.P) if (d2(q.h.x, q.h.y, e.x, e.y) < 110 * 110) hitHero(st, q, 120);
    st.ev.push(['rally', e.x | 0, e.y | 0, 300]); e.spell = 8;
  }
  else if (m.spell === 'barrage') { const t = [...st.T]; for (let i = low ? 5 : 3; i > 0 && t.length; i--) { const x = t.splice(rnd(t.length), 1)[0]; x.off = st.t + 4.5; st.tv++; st.ev.push(['shell', x.x, x.y]); } st.ev.push(['call', e.x | 0, e.y | 0]); }
  else if (m.spell === 'brood') {
    const n = ROADS[st.map].length, left = ROADS[st.map][e.road].len - e.d;
    for (let i = 0; i < (low ? 11 : 7); i++) { const rd = (e.road + i) % n; spawn(st, 'spiderling', { d: Math.max(0, ROADS[st.map][rd].len - left - 20 - i * 8), road: rd, called: 1 }); }
    for (const t of [...st.T].sort((a, b) => d2(a.x, a.y, e.x, e.y) - d2(b.x, b.y, e.x, e.y)).slice(0, low ? 3 : 2)) { t.off = st.t + 4; st.tv++; st.ev.push(['web', e.x | 0, e.y | 0, t.x, t.y]); }
  }
  else if (m.spell === 'blink') {   // steps onto another road, just as far from the gate
    const n = ROADS[st.map].length, left = ROADS[st.map][e.road].len - e.d, from = [e.x | 0, e.y | 0];
    if (n > 1) { for (const b of e.by) { if (b.foe === e) b.foe = null; if (b.foes) b.foes = b.foes.filter(x => x !== e); } e.by = []; e.road = (e.road + 1 + rnd(n - 1)) % n; e.d = Math.max(0, ROADS[st.map][e.road].len - left); const [x, y] = roadAt(ROADS[st.map][e.road], e.d, e.lane); e.x = x; e.y = y; }
    for (let i = 0; i < (low ? 4 : 2); i++) spawn(st, 'zealot', { d: Math.max(0, e.d - 25 + i * 18), road: e.road, called: 1 }); e.spell = low ? 8 : 11; st.ev.push(['blink', ...from, e.x | 0, e.y | 0]);
  }
  else if (m.duel) {   // the Duellist dashes down the road and cuts, the Bloomwarden whirls petals around her; once risen they reach the towers too
    const ice = m.spell === 'lunge', r = ice ? 110 : 160, from = [e.x | 0, e.y | 0], road = ROADS[st.map][e.road]; let n = 0;
    if (ice) { e.d = Math.max(e.d, Math.min(road.len - 160, e.d + 70)); const [x, y] = roadAt(road, e.d, e.lane); e.x = x; e.y = y; }
    for (const u of st.S) if (!u.dead && d2(u.x, u.y, e.x, e.y) < r * r) { hitUnit(st, u, 130); n++; }
    for (const q of st.P) if (!q.h.dead && d2(q.h.x, q.h.y, e.x, e.y) < r * r) { hitHero(st, q, 90); n++; }
    if (n) drink(st, e, n);
    if (e.risen) for (const t of st.T.filter(t => d2(t.x, t.y, e.x, e.y) < 250 * 250).sort((a, b) => d2(a.x, a.y, e.x, e.y) - d2(b.x, b.y, e.x, e.y)).slice(0, ice ? 2 : 3)) hex(st, t, ice, ice ? 3.5 : 6);
    e.sw = st.t + 0.45; e.spell = 8; st.ev.push([m.spell, ...from, e.x | 0, e.y | 0, r]);
  }
  else { knock(240, 3); for (let i = 0; i < (low ? 4 : 2); i++) spawn(st, 'wraith', { d: e.d + 20 + i * 20, road: e.road, called: 1 }); e.spell = low ? 7 : 10; }
}

// ---------- the clock ----------
// Events are what each screen draws and plays. Players act between two steps, so the list is only cleared once it has
// been sent (stale), never at the start of a step: that used to throw away everything players did themselves.
const fresh = st => { if (st.stale) { st.ev = []; st.stale = false; } };
export function step(st, dt) {
  fresh(st); st.stale = true;
  if (st.phase === 'over' || st.paused) return;
  for (const l of st.L) l.left -= dt; st.L = st.L.filter(l => l.left > 0);   // a chest waits in real seconds, whatever the game speed
  let left = dt * (st.phase === 'heroes' ? 1 : st.speed);
  while (left > 1e-6 && st.phase !== 'over') { const h = Math.min(1 / 30, left); left -= h; tick(st, h); }
  if (st.ev.length > 90) { const keep = st.ev.filter(e => !['rime', 'hit', 'cone', 'bolt'].includes(e[0])); st.ev = keep.slice(0, 90); }
}
function tick(st, dt) {
  st.t += dt;
  if (st.phase === 'heroes') { if (st.P.some(q => q.ready && !q.bot)) st.pt -= dt; if (st.P.every(q => q.ready) || st.pt <= 0) begin(st); return; }
  if (st.rush && st.wave > 0) st.clock += dt;
  for (let i = st.later.length - 1; i >= 0; i--) if (st.later[i].at <= st.t) { const l = st.later.splice(i, 1)[0]; l.fn(); if (st.phase === 'over') return; }
  while (st.queue.length && st.queue[0].at <= st.t) { const s = st.queue.shift(); spawn(st, s.k, { road: s.road, elite: s.elite, from: s.from, pack: s.pack }); }
  if ((st.auraT -= dt) <= 0) { st.auraT = 0.25; auras(st); reveal(st); }
  for (const t of st.T) stepTower(st, t, dt);
  for (const x of st.X) { if ((x.nx -= dt) > 0) continue; x.nx = 0.25; for (const e of st.E) { if (e.dead || d2(e.x, e.y, x.x, x.y) > (x.r + 6) ** 2 || x.k === 'th' && MOBS[e.k].fly) continue; if (x.k === 'fi') burn(st, e, x.dps, x.q, x.tw); else { if (x.tw?.of_) { if (!(e.glass > st.t)) { e.glass = st.t + 0.2; x.tw.done += hurt(st, e, x.dps * 0.25, 'plague', x.q, 'dot'); if (e.dead) continue; } } else if (!(e.pois?.t > st.t) || e.pois.dps <= x.dps) e.pois = { dps: x.dps, t: st.t + 1.6, q: x.q, tw: x.tw, spread: x.spread }; if (x.corrode) e.corr = st.t + 1.6; if (x.slow) slow(st, e, x.slow, 1, x.q); if (x.wild) burn(st, e, x.wild, x.q, x.tw); } } }
  st.X = st.X.filter(x => x.t > st.t);
  for (const u of st.S) if (!u.dead) stepUnit(st, u, dt);
  for (const q of st.P) stepHero(st, q, dt);
  for (const e of [...st.E]) if (!e.dead) { stepMob(st, e, dt); if (st.phase === 'over') return; }
  st.S = st.S.filter(u => !u.dead); st.E = st.E.filter(e => !e.dead);
  if (st.B && !st.E.some(e => e.id === st.B.e)) st.B = null;
  if (st.phase === 'wave') {
    st.waveT += dt; if (!st.queue.length) st.callable = !st.rush && st.wave < WAVES || st.endless;
    if (!st.queue.length && !st.E.length) endWave(st);
  } else if (st.phase === 'build') {
    st.callable = true; if (st.vs) return;   // in versus the waves start for everyone together
    if (st.solo && (st.first || st.trade || st.P.some(q => !q.bot && q.offer))) return;   // on your own nothing starts while you still have to choose
    st.pt -= dt;
    if (st.pt <= 0) { autoPick(st); startWave(st); }
  }
}
function autoPick(st) { for (const q of st.P) if (q.offer) { takeRelic(st, q, q.offer[rnd(q.offer.length)]); q.offer = null; } }

// ---------- what players may do ----------
export function input(st, seat, i) {
  const q = st.P[seat]; if (!q || st.phase === 'over') return;
  if (st.phase === 'heroes' && st.story && st.ch == null) { const c = CHAPTERS[i.chapter]; if (!q.bot && Number.isInteger(i.chapter) && c) { st.ch = i.chapter; st.map = MAPS.findIndex(m => m.id === c.map); for (const o of st.P) o.gold = purse(st); } return; }
  if (st.phase === 'heroes') { if (!st.day && Object.hasOwn(HEROES, i.hero)) q.hero = i.hero; if (i.tree && typeof i.tree === 'object') q.tree = cleanTree(i.tree); if (i.ready) { q.gear = cleanGear(i.gear, q.hero); q.book = cleanBook(i.book); } if (i.ready) q.ready = true; return; }
  fresh(st);
  // anyone can pause and anyone can go on; building, upgrading and orders still work while it is paused
  if (num(i.pause)) { st.paused = i.pause ? seat + 1 : 0; return; }
  if (i.ping && num(i.x) && num(i.y)) { if (!(q.pinged > Date.now() - 900)) { q.pinged = Date.now(); st.ev.push(['ping', seat, clamp(i.x, 0, W) | 0, clamp(i.y, 0, H) | 0]); } return; }
  if (st.paused && (i.cast || i.two || i.next)) return;
  if (i.two) { castTwo(st, q); return; }
  if (num(i.build) && typeof i.k === 'string') build(st, seat, i.build | 0, i.k);
  else if (num(i.up)) upgrade(st, seat, i.up | 0, i.form);
  else if (num(i.rank)) rank(st, seat, i.rank | 0, i.tr);
  else if (num(i.perk)) takePerk(st, seat, i.perk | 0, i.v | 0);
  else if (i.lay && num(i.x) && num(i.y)) lay(st, seat, i.x, i.y);
  else if (num(i.sell)) sell(st, seat, i.sell | 0);
  else if (num(i.aimt)) { const t = st.T.find(x => x.id === i.aimt); if (t && t.o === seat && num(i.v)) { t.aim = clamp(i.v | 0, 0, 3); st.tv++; } }
  else if (num(i.rally) && num(i.x) && num(i.y)) { const t = st.T.find(x => x.id === i.rally); if (t && t.o === seat && t.k === 'crypt') { let [x, y] = nearRoad(st.map, i.x, i.y); const dd = Math.sqrt(d2(x, y, t.x, t.y)); if (dd <= t.range + 25) { t.rx = x; t.ry = y; st.tv++; } } }
  else if (i.move && num(i.x) && num(i.y)) { if (!q.h.dead) { q.h.tx = clamp(i.x, 15, W - 15); q.h.ty = clamp(i.y, 15, H - 25); } }
  else if (i.cast && num(i.x) && num(i.y)) castSkill(st, q, i.x, i.y);
  else if (num(i.pick) && q.offer?.[i.pick | 0]) { takeRelic(st, q, q.offer[i.pick | 0]); q.offer = null; }
  else if (num(i.buy)) buy(st, q, i.buy | 0);
  else if (num(i.give)) { const o = st.P[i.give | 0]; if (o && o !== q && q.gold >= 50) { q.gold -= 50; o.gold += 50; st.ev.push(['give', seat, o.seat]); } }
  else if (num(i.speed)) st.speed = clamp(i.speed | 0, 1, 3);
  else if (i.next && st.callable && !st.P.some(o => !o.bot && o.offer)) {
    // calling a wave early pays for the seconds you gave up
    const early = st.phase === 'build' && !st.first ? Math.floor(st.pt * (st.trade ? 0.5 : 1.2)) : 0; if (early > 0) { for (const o of st.P) pay(o, early * (1 + (o.mod.early || 0))); st.ev.push(['early', early]); }
    if (!st.first) st.early++; autoPick(st); startWave(st);
  }
}

// ---------- computer players ----------
// They build where the road is longest within reach, mix towers, upgrade before spreading out, and walk the hero to trouble.
const PLAN = { bolt: 1, pyre: 1, frost: 0.75, crypt: 0.7, storm: 0.95, plague: 0.9, eye: 0.25, gibbet: 0.55, mortar: 0.7, soul: 0.8, thorn: 0.8, robber: 0.3, raven: 0.7, knell: 0.65, mirror: 0.3 };
const cover = {};
function coverage(map, [x, y], range) { const key = [map, x, y, Math.round(range / 10)].join(); return cover[key] ??= coverXY(map, x, y, range); }
export function botInput(st, seat) {
  const q = st.P[seat]; if (!q || st.phase === 'over' || st.phase === 'heroes' || st.paused || st.t < q.think) return null;
  const lv = q.level; q.think = st.t + [0, 2.6, 1.6, 1, 0.7, 0.45][lv] * (0.8 + Math.random() * 0.4);
  if (q.offer) { const v = q.offer.map(r => RELICS[r][2] + Math.random() * (lv > 2 ? 0.4 : 3)); return { pick: v.indexOf(Math.max(...v)) }; }
  const h = q.h, len = e => ROADS[st.map][e.road].len;
  if (!h.dead && st.E.length) {
    const lead = st.E.reduce((a, e) => !MOBS[e.k].fly && len(e) - e.d < len(a) - a.d ? e : a);
    if (h.skill <= 0 && lv > 1) {
      let best = null, bn = 0; for (const e of st.E) { let n = 0; for (const o of st.E) if (d2(e.x, e.y, o.x, o.y) < 90 * 90) n += MOBS[o.k].cost || 14; if (n > bn && e.y > 40) { bn = n; best = e; } }
      if (h.skill2 <= 0 && q.hl >= TWO_AT && st.E.filter(e => d2(e.x, e.y, h.x, h.y) < 125 * 125).length >= (q.hero === 'hunter' ? 1 : 3)) return { two: 1 };
      if (best && (bn > 6 + st.wave * 0.5 || len(lead) - lead.d < 350)) return { cast: 1, x: best.x, y: best.y };
    }
    if (st.L.length && lv > 2 && Math.random() < 0.5) return { move: 1, x: st.L[0].x, y: st.L[0].y };
    if (h.hp < h.max * 0.3 && lv > 2) { const r = ROADS[st.map][0], [x, y] = roadAt(r, r.len * 0.9, 0); if (d2(h.x, h.y, x + 60, y) > 900) return { move: 1, x: x + 60, y }; }
    else if (h.hp > h.max * 0.5 && Math.random() < 0.5) {
      const ahead = roadAt(ROADS[st.map][lead.road], clamp(lead.d + 70, 0, len(lead) - 120), 0);
      if (!h.foes?.length && d2(h.x, h.y, ahead[0], ahead[1]) > (HEROES[q.hero].range > 60 ? 130 : 60) ** 2) return { move: 1, x: ahead[0], y: ahead[1] };
    }
  }
  if (lv === 1 && Math.random() < 0.4) return null;
  // spend: an upgrade that is affordable, or the next tower
  const mine = st.T.filter(t => t.o === seat), at = plotsOf(st), plots = at.map((_, i) => i).filter(i => !st.T.some(t => t.plot === i));
  const count = k => st.T.filter(t => t.k === k).length, veil = MAPS[st.map].mobs.find(m => MOBS[m[0]].veil)[1];
  const wantN = Math.min(2 + Math.floor(st.wave * 0.7), Math.ceil(at.length / st.n) + 1);
  const ups = mine.filter(t => !t.form).map(t => ({ t, c: upgradeCost(q, t) ?? priceOf(q, TOWERS[t.k].a.cost), v: coverage(st.map, at[t.plot], t.range) * (t.k === 'eye' ? 0.5 : 1) * (lv > 2 ? 1 : Math.random()) })).sort((a, b) => b.v - a.v);
  if (plots.length && mine.length < wantN) {
    let k = null;
    if (!count('eye') && st.wave >= veil - 2 && mine.length >= 2) k = 'eye';
    else { const w = TOWER_IDS.filter(x => x !== st.day?.ban && (x !== 'eye' || (lv > 3 && count('eye') < 2 && st.T.length > 6)) && (x !== 'robber' || st.wave < 7) && (x !== 'mirror' || mine.length > 2)).map(x => [x, PLAN[x] / (1 + count(x)) * (lv > 2 ? 0.8 + Math.random() * 0.4 : Math.random())]).sort((a, b) => b[1] - a[1]); k = q.next || w[0][0]; }
    q.next = k; const c = priceOf(q, TOWERS[k].lv[0].cost);
    if (q.gold >= c) {
      q.next = null; const s = TOWERS[k].lv[0];
      const val = i => k === 'robber' ? -coverage(st.map, at[i], 150) : k === 'mirror' ? Math.max(0, ...st.T.filter(t => !NOCOPY.includes(t.k) && d2(t.x, t.y, ...at[i]) < COMBO_AT ** 2).map(t => t.worth)) + Math.random() : k === 'eye' ? st.T.filter(t => d2(t.x, t.y, ...at[i]) < s.range ** 2).length + Math.random() : coverage(st.map, at[i], s.range) * (lv > 2 ? 0.92 + Math.random() * 0.16 : 0.3 + Math.random());
      return { build: plots.reduce((a, b) => val(b) > val(a) ? b : a), k };
    }
    if (ups.length && mine.length >= 3 && lv < 3) { const u = ups[0]; if (q.gold >= u.c) return { up: u.t.id, form: Math.random() < 0.5 ? 'a' : 'b' }; }
    return null;
  }
  const u = ups[0]; if (u) return q.gold >= u.c ? { up: u.t.id, form: Math.random() < 0.5 ? 'a' : 'b' } : null;
  // everything is finished: perks, then new plots, then the cheapest useful rank
  const pend = mine.find(t => t.of); if (pend) return { perk: pend.id, v: rnd(pend.of.length) };
  if (lv > 2 && st.xp.length < LAY_MAX && !plots.length && q.gold > priceOf(q, layCost(st.xp.length)) + 300) { const s = layspots(st.map, at)[0]; if (s) return { lay: 1, x: s[0], y: s[1] }; }
  const done = mine.filter(t => t.form && t.k !== 'eye' && t.k !== 'robber'); if (!done.length) return null;
  const t = done.reduce((a, b) => (b.done + 1) / (1 + ranksOf(b)) > (a.done + 1) / (1 + ranksOf(a)) ? b : a), rk = t.rk || [0, 0, 0], tr = rk[0] <= rk[1] * 1.4 + 1 ? 0 : rk[2] < Math.min(REACH_MAX, rk[1] / 2) && reaches(t.k) ? 2 : 1;
  return q.gold >= priceOf(q, rankCost(tr, rk[tr])) ? { rank: t.id, tr } : null;
}

// ---------- what each screen gets ----------
const r0 = Math.round;
export function snapshot(st, seat, frame, to = seat) {   // to: whose screen it is for, when that isn't the player's own
  const q = st.P[seat], s = { ph: st.phase, pt: r0(st.pt), w: st.wave, li: st.lives, mx: st.max, sp: st.speed, pa: st.paused || 0, map: st.map, df: st.diff, en: st.endless ? 1 : 0, cl: st.callable && st.phase !== 'heroes' ? 1 : 0, sd: st.seed, t: r0(st.t * 100) / 100, ev: st.ev };
  if (st.day) { s.day = st.day.day; s.sc = scoreOf(st).sum; }
  if (st.rush) { s.ru = 1; s.clk = Math.floor(st.clock); s.spl = st.splits; } if (st.story) s.ch = st.ch ?? -1; if (st.twist || st.next) s.tw = st.twist || st.next; if (st.trade) s.tr = [st.trade.ids.map(k => WARE_IDS.indexOf(k)), st.trade.sold];
  if (st.phase === 'heroes') { s.H = st.P.map(o => [HERO_IDS.indexOf(o.hero), o.ready ? 1 : 0]); return s; }
  s.E = []; for (const e of st.E) s.E.push(e.id, MOB_IDS.indexOf(e.k), r0(e.x), r0(e.y), Math.max(1, r0(e.hp / e.max * 100)), (e.face < 0 ? 1 : 0) | (e.mv ? 2 : 0) | (e.sw > st.t ? 4 : 0) | (e.stun > st.t ? 8 : 0) | (e.ice > st.t ? 16 : 0) | (e.slowT > st.t ? 32 : 0) | (e.burn ? 64 : 0) | (e.pois ? 128 : 0) | (visible(st, e) ? 0 : 256) | (e.vuln > st.t ? 512 : 0) | (e.mark > st.t ? 1024 : 0) | (e.up > st.t ? 2048 : 0), e.elite ? e.af.reduce((a, x) => a | 1 << AFFIX_IDS.indexOf(x), 0) : 0, e.shm ? r0(Math.max(0, e.sh) / e.shm * 100) : 0);
  s.S = []; for (const u of st.S) s.S.push(u.id, u.kind, r0(u.x), r0(u.y), r0(u.hp / u.max * 100), (u.face < 0 ? 1 : 0) | (u.mv ? 2 : 0) | (u.sw > st.t ? 4 : 0), u.o);
  s.H = st.P.map(o => [HERO_IDS.indexOf(o.hero), r0(o.h.x), r0(o.h.y), r0(o.h.hp / o.h.max * 100), (o.h.face < 0 ? 1 : 0) | (o.h.mv ? 2 : 0) | (o.h.sw > st.t ? 4 : 0) | (o.h.cast > st.t ? 8 : 0), r0(o.h.dead), o.hl, Math.floor(o.gold), o.offer ? 1 : 0]);
  s.X = []; for (const x of st.X) s.X.push(r0(x.x), r0(x.y), r0(x.r), x.k === 'fi' ? 1 : x.k === 'th' ? x.tw.s.rose ? 3 : 2 : 0, r0((x.t - st.t) * 10));
  const so = []; for (const t of st.T) if (t.s.souls) so.push(t.id, t.n || 0); if (so.length) s.so = so;
  const mi = []; for (const t of st.T) if (t.k === 'mirror') mi.push([t.id, ...(t.m || []).map(m => m.src.id)]); if (mi.length) s.mi = mi;
  if (st.B) s.B = [st.B.k, st.B.x, st.B.y, st.B.r];
  s.L = []; for (const l of st.L) s.L.push(l.id, r0(l.x), r0(l.y), l.rar);
  if (st.sentTv?.[to] !== st.tv || frame % 30 === 0) {   // towers only when something changed, and now and then to be safe
    (st.sentTv ||= {})[to] = st.tv;
    s.T = st.T.map(t => [t.id, t.plot, TOWER_IDS.indexOf(t.k), t.lv, t.form ? (t.form === 'a' ? 1 : 2) : 0, t.o, t.aim, r0(t.range), t.worth, r0(t.done), t.off > st.t ? r0((t.off - st.t) * 10) : 0, t.rx ? r0(t.rx) : 0, t.ry ? r0(t.ry) : 0, t.rk || 0, t.pk, t.cb ? COMBO_IDS.indexOf(t.cb) + 1 : 0, t.lk?.id || 0, t.o === seat ? t.of : null, t.off > st.t && t.iced >= t.off ? 1 : t.wilt > st.t ? 2 : 0]); s.xp = st.xp;
  }
  if (q) s.me = { g: Math.floor(q.gold), sk: r0(q.h.skill * 10) / 10, s2: r0(q.h.skill2 * 10) / 10, s2d: HEROES[q.hero].two.cd * (1 - (q.mod.cd || 0)), scd: HEROES[q.hero].cd * (1 - (q.mod.cd || 0)), xp: q.hl >= 12 ? 100 : r0(q.xp / xpFor(q.hl) * 100), hp: r0(q.h.hp), hm: r0(q.h.max), of: q.offer, rl: q.relics, ch: q.mod.cheap || 0, mod: q.mod, gear: q.gear };
  if (st.done) s.done = st.done;
  if (st.solo && st.saved !== undefined) s.sv = st.saved;   // the app keeps this so a run can be continued; null when it has ended
  return s;
}
