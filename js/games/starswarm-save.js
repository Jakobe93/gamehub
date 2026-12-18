// Star Swarm progress, kept on each device: unlocked sectors and ships, cores and hangar upgrades, medals, best scores.
const KEY = 'gn.starswarm';
export const UPGRADES = {
  dmg: { name: 'Damage', max: 5, info: '+8% damage per level' },
  rate: { name: 'Fire rate', max: 5, info: '+6% fire rate per level' },
  shield: { name: 'Start shield', max: 3, info: 'start every run with +1 shield per level' },
  dur: { name: 'Power-up time', max: 5, info: 'power-ups last 10% longer per level' },
  charge: { name: 'Ability charge', max: 5, info: 'ability charges 10% faster per level' },
  life: { name: 'Extra life', max: 2, info: '+1 team life per level' },
};
export const upCost = (id, lvl) => [150, 400, 800, 1400, 2200][lvl] * (id === 'life' ? 2 : 1);
export const MEDALS = {
  s1: ['First Contact', 'Clear Sector 1'],
  s2: ['Ice Breaker', 'Clear Sector 2'],
  s3: ['Core Meltdown', 'Clear Sector 3 and beat the Overmind'],
  clean: ['Untouchable', 'Clear a wave without getting hit'],
  bossclean: ['Flawless', 'Beat a boss without getting hit'],
  combo: ['Chain Reaction', 'Reach a ×8 multiplier'],
  collect: ['Collector', 'Grab all 8 kinds of power-up in one run'],
  max: ['Maxed Out', 'Get a weapon to level 3'],
  fast: ['Speed Kill', 'Beat a boss in under 45 seconds'],
  nova: ['Wipeout', 'Take out 6 or more enemies with one ability'],
  perks: ['Fully Loaded', 'Hold 6 perks at once'],
  kills: ['Exterminator', 'Take out 300 enemies in one run'],
  daily: ['Daily Pilot', 'Finish a Daily Challenge run'],
  loop2: ['No End In Sight', 'Reach loop 2 in Endless'],
  rich: ['Hoarder', 'Bank 5,000 cores in total'],
};
const fresh = () => ({ v: 1, cleared: 0, cores: 0, earned: 0, up: { dmg: 0, rate: 0, shield: 0, dur: 0, charge: 0, life: 0 }, medals: {}, best: {}, daily: null, runs: 0 });
export function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return { ...fresh(), ...s, up: { ...fresh().up, ...s.up } }; } catch { }
  return fresh();
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } }
// ships unlock by clearing sectors
export const shipsFor = cleared => ['vanguard', ...(cleared >= 1 ? ['striker'] : []), ...(cleared >= 2 ? ['bulwark'] : []), ...(cleared >= 3 ? ['phantom'] : [])];
export const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
// what the host needs from this device when the run starts
export function loadout() { const s = load(); return { cleared: s.cleared, up: s.up }; }
// after a run: bank cores, medals, unlocks and best scores; returns what changed for the results card
export function record(row, done) {
  const s = load(), out = { cores: 0, medals: [], unlocked: [] };
  const before = s.cleared;
  if (done.mode !== 'daily') s.cleared = Math.max(s.cleared, Math.min(3, done.cleared));
  for (let k = before + 1; k <= s.cleared; k++) out.unlocked.push(k);
  const medals = [...(row.medals || [])];
  if (done.mode === 'daily') medals.push('daily');
  out.cores = Math.floor(row.score / 40) + 25 * medals.filter(m => !s.medals[m]).length;
  s.cores += out.cores; s.earned += out.cores; s.runs++;
  if (s.earned >= 5000) medals.push('rich');
  for (const m of medals) if (!s.medals[m]) { s.medals[m] = Date.now(); out.medals.push(m); }
  const key = done.mode === 'endless' ? 'endless' : done.mode === 'daily' ? 'daily' : 'campaign';
  if (key === 'daily') { if (!s.daily || s.daily.date !== done.date || row.score > s.daily.score) s.daily = { date: done.date, score: Math.max(row.score, s.daily?.date === done.date ? s.daily.score : 0) }; }
  else if (row.score > (s.best[key] || 0)) { s.best[key] = row.score; out.best = true; }
  save(s);
  return out;
}
