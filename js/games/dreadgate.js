// Dreadgate: a dark tower defense for 1 to 6, solo or co-op. Rules in dreadgate-core.js, the screen in dreadgate-view.js.
import { setup, input, step, snapshot, botInput } from './dreadgate-core.js';
import { mountDreadgate } from './dreadgate-view.js';

export default {
  meta: { id: 'dreadgate', name: 'Dreadgate', min: 1, max: 6, realtime: true, hz: 15, wide: true, levels: true,
    blurb: 'Dark tower defense, solo or co-op: 7 towers, 4 heroes, relics, bosses.',
    rules: 'Monsters come down the road in waves. Stop them before they reach the <b>gate</b>: every one that gets through costs gate health, and at zero you lose. Hold out for 15 waves and beat the boss at the end, or play endless and see how far you get.<br><br><b>Towers:</b> tap a stone plot, pick a tower, build it. Tap a tower to upgrade it. After level 3 it turns into one of two final forms. Steel is weak against armour, magic is weak against wards, plague goes through both.<br><b>Your hero:</b> tap the ground to move. Heroes fight on their own and hold monsters up on the road, but gargoyles fly past. The big button is your hero\'s skill: press it, then tap where it should land. A fallen hero comes back after a while.<br><b>Veiled wraiths</b> can only be shot when a Watching Eye or a hero is near them.<br><b>Elites</b> have a gold name that says what makes them dangerous. They pay four times the gold and sometimes drop a chest: walk your hero over it.<br><b>Relics:</b> after every third wave, pick one of three. They last for the whole run.<br><b>Maps with several roads:</b> red arrows show which roads the next wave takes. Wrecker\'s Cove has two gates, the Weaver\'s Hollow sends monsters a different way at every fork, and in the Black Cathedral they come from all four corners and circle the seal once before breaking in.<br><b>Next wave:</b> calling a wave early pays extra gold.<br><br><b>Co-op:</b> everyone has their own hero, gold, towers and relics, and shares the gate. Kills pay everyone. Tap a teammate to give them 50 gold. Monsters are tougher the more of you there are.<br><br>On a computer: <b>1 to 7</b> build, <b>U</b> upgrades, <b>Space</b> is your skill, <b>N</b> calls the next wave.',
    options: [
      { key: 'map', label: 'Map', def: 'hollow', choices: [['Hollowgrave', 'hollow'], ['Drowned Abbey', 'abbey'], ['Cinderpit', 'cinder'], ['Palecrown Keep', 'keep'], ['Gallows Cross', 'gallows'], ['Wrecker\'s Cove', 'cove'], ['Weaver\'s Hollow', 'weaver'], ['Black Cathedral', 'cathedral']] },
      { key: 'diff', label: 'Difficulty', def: 'grim', choices: [['Grim', 'grim'], ['Dire', 'dire'], ['Damned', 'damned']] },
      { key: 'length', label: 'Length', def: 'normal', choices: [['15 waves', 'normal'], ['Endless', 'endless']] }] },
  setup, input, step, snapshot, botInput,
  mount: (el, ctx) => mountDreadgate(el, ctx),
};
