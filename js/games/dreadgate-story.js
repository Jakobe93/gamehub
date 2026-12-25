// Dreadgate's story: the ten maps in three acts. Each chapter: its map, who tells it, what they say, the line that leads
// to the next one, and two goals beside holding the gate. The checks for the goals are in dreadgate-core.js.
export const ACTS = [[1, 0], [2, 3], [3, 7]];   // act, and its first chapter
export const CHAPTERS = [
  { map: 'hollow', who: 'warden', text: 'Somebody rang the bell at Hollowgrave, and every grave in the yard heard it. The Gravelord digs from below. I have one gate, a little gold and the whole night ahead of me.', on: 'The digging leads down to the water', goals: [['full', 15], ['kinds', 4]] },
  { map: 'abbey', who: 'caller', text: 'The monks sank their own abbey to keep the bell quiet. It worked for a hundred years. Now the Matron has let the water back in, and she is bringing the brothers with her.', on: 'Something in the forest is spinning', goals: [['early', 8], ['hero']] },
  { map: 'weaver', who: 'witch', text: 'I burned this wood once. It grew back with legs. The Weaver has tied every path to every other, so watch the forks and never trust the short way.', on: 'The road out of the wood leads to the gallows', goals: [['no', 'plague'], ['call', 4]] },
  { map: 'gallows', who: 'hunter', text: 'The roads all meet here, and a rope hangs over every one. The Headsman did not come for the town. He came for the bell, and he means to ring it before dawn.', on: 'The bell was heard out at sea', goals: [['early', 8], ['magic']] },
  { map: 'cove', who: 'hunter', text: 'Captain Blackwake steers by the sound of it. He has put out the lighthouse and lit his own. Two gates to hold tonight, and only one of me.', on: 'Smoke is rising over the hills', goals: [['links', 3], ['few', 14]] },
  { map: 'cinder', who: 'warden', text: 'They are melting the bell down in the pit to cast a bigger one. The Tyrant works the bellows himself. My order made that bell. I would like it back.', on: 'Past the fire, something is in bloom', goals: [['no', 'pyre'], ['hero']] },
  { map: 'bloom', who: 'witch', text: 'The queen\'s glasshouse. She buried the clapper of the bell under the largest flower and set a warden over it. When the bud opens, do not stand near it.', on: 'The Cardinal has heard you are coming', goals: [['early', 6], ['boss', 90]] },
  { map: 'cathedral', who: 'caller', text: 'This is where the bell belongs, and where they mean to hang it. The Cardinal has opened all four doors. He thinks we will not hold every one of them.', on: 'It is snowing beyond the north door', goals: [['few', 14], ['full', 10]] },
  { map: 'court', who: 'hunter', text: 'The court danced here until it froze. One of them never stopped practising. Beat her and the way to the keep is open. Mind the ice.', on: 'One gate is left', goals: [['steel'], ['call', 5]] },
  { map: 'keep', who: 'warden', text: 'The Pale King rang the bell. He has not slept since they crowned him, and he wants company. Hold this last gate until morning, and nobody has to hear it again.', on: '', goals: [['early', 10], ['full', 15]] },
];
export const GOALS = {
  hold: () => ['Hold the gate', b => `Beat ${b}`], full: v => [`Keep ${v} gate health`, 'Have that much left at the end'], early: v => [`No one through before wave ${v}`, 'Not one point of gate health lost until then'],
  hero: () => ['Stay on your feet', 'No hero falls'], kinds: v => [`${v} kinds of tower`, 'Build at least that many different ones'], no: v => [v === 'pyre' ? 'No fire' : 'No poison', v === 'pyre' ? 'Build no Pyre Shrines' : 'Build no Plague Cauldrons'],
  magic: () => ['No magic', 'Build no Pyre, Rime, Storm, Soul, Knell or Mirror towers'], steel: () => ['No steel', 'Build no Bolt, Crypt, Gibbet, Mortar or Raven towers'], few: v => [`No more than ${v} towers`, 'Counted at any one time'], links: v => [`${v} links`, 'Have that many tower combos standing at once'],
  call: v => [`${v} waves called early`, 'Use the Next button before the time is up'], boss: v => [`Quick work`, `Beat the boss within ${v} seconds of its arrival`],
};
