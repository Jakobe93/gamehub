// The bests each game keeps on this device, for its page in the launcher: rows of [label, value]
import { loadSave as dread, starsOf } from './games/dreadgate-view.js';
import { loadSave as storm, starCount, levelOf } from './games/stormglass-voyage.js';
import { load as swarm, MEDALS } from './games/starswarm-save.js';
import { load as lake, starTotal } from './games/loonlake-save.js';
import { LEVELS } from './games/loonlake-core.js';
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const num = v => Number(v).toLocaleString(), top = a => Math.max(0, ...a);
const OF = {
  stormglass() { const s = storm(), b = Object.keys(s.beat).length, wild = Object.values(s.beat).filter(v => v === 'wild').length; return [s.v.hero && ['Captain', `Level ${levelOf(s.v.xp).lv}`], starCount(s.v) && ['Voyage stars', `${starCount(s.v)} of 24`], s.v.bottles.length && ['Storm bottles', `${s.v.bottles.length} of 5`], b && ['Monsters beaten', `${b} of 4`], wild && ['On a wild sea', `${wild} of 4`], s.gold && ['Gold', num(s.gold)]]; },
  dreadgate() { const s = dread(), n = starsOf(s), end = top(Object.values(s.best || {}).flatMap(v => typeof v === 'object' ? Object.values(v) : [v]).filter(Number.isFinite)), rush = top(Object.values(s.rush || {}).map(b => b?.length || 0)); return [n && ['Stars', num(n)], end && ['Best endless wave', num(end)], rush && ['Boss rush', `${rush} of 10`]]; },
  loonlake() { const s = lake(), n = Object.keys(s.stars).length, b = top(Object.values(s.best).filter(Number.isFinite)); return [n && ['Levels cleared', `${n} of ${LEVELS.length}`], n && ['Stars', `${starTotal(s)} of ${LEVELS.length * 3}`], b && ['Best score', num(b)]]; },
  curling() { const s = read('gn.curling'); return [s.best && ['Skills challenge', num(s.best)], s.cups && ['Tournaments won', num(s.cups)]]; },
  blockfall() { const b = read('gn.blockfall.best'); return [b.sprint && ['40 lines', `${b.sprint.toFixed(1)} s`], ...Object.entries(b).filter(([k, v]) => k !== 'sprint' && Number.isFinite(v)).map(([k, v]) => [`Best ${k}`, num(v)])]; },
  dashrun() { const b = read('gn.dashrun.best'); return [b.score && ['Best score', num(b.score)], b.d && ['Farthest run', `${num(b.d)} m`]]; },
  dustup() { const b = read('gn.dustup.best'); return [b.score && ['Best score', num(b.score)], b.lvl && ['House reached', num(b.lvl)]]; },
  minigolf() { const v = Object.values(read('gn.golf.best')).filter(Number.isFinite); return [v.length && ['Best round', `${Math.min(...v)} strokes`]]; },
  starswarm() { const s = swarm(), m = Object.keys(s.medals).length, b = top(Object.values(s.best).filter(Number.isFinite)); return [s.cleared && ['Sectors cleared', `${s.cleared} of 3`], b && ['Best score', num(b)], m && ['Medals', `${m} of ${Object.keys(MEDALS).length}`]]; },
};
export const recordOf = id => { try { return (OF[id]?.() || []).filter(Boolean); } catch { return []; } };
