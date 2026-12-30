// Stormglass: a match-three duel at sea. Rules in stormglass-core.js, the screen in stormglass-view.js.
import { act, setup, think, captain, HEROES, FOES } from './stormglass-core.js';
import { render, playTime } from './stormglass-view.js';
import { guide } from './stormglass-guide.js';
import { rnd } from '../engine.js';

const bot = (st, seat) => {
  if (st.phase === 'pick') { const left = Object.keys(HEROES).filter(k => !st.picks.includes(k)); return { type: 'pick', hero: left[rnd(left.length)] }; }
  return think(st, seat, st.p[seat].level || 2);
};
export default {
  meta: { levels: true, wide: true, id: 'stormglass', name: 'Stormglass', min: 1, max: 4, blurb: 'Match sea glass to power your spells, and sail for the five storm bottles. Levels, gear, a ship of your own, and a tide that doubles everything it covers.',
    rules: `<b>Your turn:</b> swap two pieces side by side to line up three or more. Drag a piece, or tap one and then its neighbour. A swap has to make a match.<br><br>
<b>The glass:</b> Lamp, Tide, Kelp and Storm fill your four meters. Anchors hit the enemy for 2 each. Floats give you a shield. Coins are gold, and every three also add 1 to all your meters.<br><br>
<b>Four or more</b> gives you another turn. <b>Five or more</b> also leaves a storm orb: swap it with any piece to take every piece of that kind.<br><br>
<b>The tide:</b> it is out for three turns, then covers the bottom three rows for four. Everything you match underwater counts double.<br><br>
<b>Odd pieces</b> turn up as you sail: powder anchors that blow up what is around them, cursed doubloons that match with anything, and moons. Four moons on the board start Midnight Tide, a bonus round.<br><br>
<b>Spells:</b> pay for them from your meters. Casting uses your turn unless the spell says you keep it. On the voyage you learn new attacks by levelling up and by beating enemies, and pick the four you carry on the captain’s page.<br><br>
<b>Voyage:</b> your captain sails from stop to stop, wins gold, gear and levels, and spends them in port. Everything is kept on this device. In a room, the host picks the fights and everyone brings and keeps their own captain.<br><br>
<b>Hunt:</b> one to four sailors against a sea monster, which answers after every sailor's turn. <b>Duel:</b> two sailors on the same board. If a duel drags on past 70 turns, the storm starts to hurt you both.`,
    needs: o => o.mode === 'duel' ? 2 : 0, most: o => o.mode === 'duel' ? 2 : 4,
    options: [
      { key: 'mode', label: 'Mode', def: 'voyage', choices: [['Voyage', 'voyage', 'Sail for the five storm bottles, with levels, gear and a ship of your own'], ['Hunt', 'hunt', 'One to four sailors against a sea monster'], ['Duel', 'duel', 'Two sailors, one board']] },
      { key: 'foe', label: 'Monster', def: 'brute', when: v => v.mode === 'hunt', pic: v => `assets/stormglass/s_${v}.webp`, choices: Object.entries(FOES).filter(([, f]) => !f.voyage).map(([k, f]) => [f.name, k]) },
      { key: 'sea', label: 'Sea', def: 'rough', when: v => v.mode === 'hunt', choices: [['Calm', 'calm'], ['Rough', 'rough'], ['Wild', 'wild']] }] },
  setup,
  turn: st => st.done ? [] : st.phase === 'sail' || st.end ? [captain(st)] : st.phase === 'pick' ? st.picks.map((x, i) => x ? -1 : i).filter(i => i >= 0) : [st.turn],
  act,
  bot: (st, seat) => st.phase === 'pick' ? bot(st, seat) : new Promise(res => setTimeout(() => res(bot(st, seat)), Math.min(25000, playTime(st)))),   // let the last turn play out first
  botSync: bot,
  guide: () => guide(),
  render,
};
