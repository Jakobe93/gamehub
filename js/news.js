// What the store shows. Add a game's lines here when an update changes it; the newest goes first.
export const FEATURED = [
  { id: 'stormglass', kicker: 'New: the Voyage', line: 'Five storms in five bottles. Sail out, gear up and take the first one back.', short: 'New: the Voyage' },
  { id: 'dreadgate', kicker: 'New: eight towers', line: 'Hook them, take their souls, send the ravens. Eight new towers and a new look.', short: 'Eight new towers' },
  { id: 'curling', kicker: 'Updated', line: 'Aim the broom, set the weight, and sweep it home.', short: 'Now with pause' },
  { id: 'goose', kicker: 'Party', line: 'Fill in the blank, badly. The goose decides.', short: 'Clean or dirty' },
];
export const UPDATED = { stormglass: 'New look', snakepit: 'Updated', curling: 'Updated', dreadgate: 'Updated', liars: 'New look', farkle: 'New look', trivia: 'New look', sketchy: 'New look', tictactoe: 'New look', connect4: 'New look' };
export const NEWS = {
  stormglass: ['1.69.3', ['Fixed: on computers with Windows’ animation effects turned off, the board jumped straight to the end of a turn. Matches, falling glass, enemy moves and damage numbers always show now', 'Powder anchors count up by 1 every turn, from 0 to 15, and the number is their damage. At 15 they only go off when you match them or make them drop', 'Midnight Tide pays brass, timber and sea silk for your ship now, and leaves the fight alone. Get four moons on the board on a voyage to start it', 'The brass corners in a fight are whole again', 'Moons are rarer, and there’s never more than one in a row', 'Cursed doubloons: they match with anything and pay five times over, for 8 of your health', 'Prices say how much more gold you need, and jobs at the Leaky Barrel say what you earn', 'An open ability tells you again when it’s ready', 'Wreck diving: take the bell down, winch up the chests, and come up before the air runs out', 'Errands: mates who stay behind bring back salvage, or word of a new wreck', 'Refits: spend salvage to change what your gear does, and paint your ship', 'Your enemy’s turn plays slower, so you can see what it does, and it gets 3 extra turns in a row at most', 'The guide explains more: touching shapes, storm orbs, the tide and what your enemy can do', 'How to play: a short picture guide opens at your first fight, and any time from the ? button', 'Abilities show how close they are, say what they still need, and light up when you can cast them', 'See the gold you have picked up during a fight', 'Leave a fight you cannot win and sail back to the map, with no gold or experience for it', 'Tap an ability and its plate slides open with the Cast button, instead of covering your sailor', 'The wooden boards now fill their frames, with a slim brass scroll bar', 'Every stop on the map is now a scroll that rolls open on a cartographer\'s table', 'Your ship now sails between the stops, round the islands and reefs', 'A look of its own: the chart, the port, your captain and the results are now ship\'s timber, old chart paper and brass', 'The sailors\' skills are no longer cut off when you choose one', 'Every attack has its own animation: all 11 characters painted and moving, with fire, water, lightning and smoke', 'A new battle screen: timber and brass, glass vials that fill, and a brass plate for every attack', 'Every stop in Lantern Shallows has its own tune and its own sounds, and so do the port and the chart', 'Every enemy has a voice', 'The Voyage: a map, a port and seven fights in Lantern Shallows, up to the Rum Baron and his bottle', 'Level up your captain, find or buy 16 pieces of gear, improve your ship and hire a mate', 'Bring friends: everyone sails with their own captain and keeps their own loot', 'The tide is real water now, with its own sounds and a sea shanty']],
  dreadgate: ['1.69.2', ['Fixed: selling a tower while the Ash Witch’s fire was burning left the tower next to it linked to nothing', 'Fixed: a Revenants crypt linked to an Eye could freeze the game. If it happened to you, close the game, open it again and press Continue', 'Eight new towers: Chain Gibbet, Bone Mortar, Soul Lantern, Thorn Altar, Grave Robber, Raven Roost, Death Knell and Black Mirror', 'Bigger pictures when you choose a tower, with its final forms shown', 'A look of its own: a new hero screen, iron frames and painted skills', 'When the gate falls you see what broke it, and what beats that', 'Beams of light over loot, chests that stay 30 seconds, and 15 new combos', 'No countdown while you pick a relic on your own', 'Versus for 2 to 6 players, or two teams', 'Story: ten maps in three acts', 'Boss rush against the clock', 'Monster book, blood moons, fog and a trader']],
  curling: ['1.50.0', ['Anyone can pause, and anyone can go on', 'A tournament and a skills challenge', 'Smarter bots, sweeping calls, worn ice and replays']],
  snakepit: ['1.54.0', ['Redrawn with real snakes, frogs, eggs and dirt', 'Moves smoothly', 'Bots no longer go round in circles']],
  liars: ['1.54.0', ['A saloon table, engraved cards and a revolver for every player']],
  goose: ['1.39.0', ['A clean deck, a dirty deck, and your own cards', 'One judge, or everyone votes']],
  frontier: ['1.38.0', ['Settle a wild island, trade and mind the bear']],
  minigolf: ['1.36.0', ['18 holes on floating islands in three worlds', 'Everybody putts at once']],
  trivia: ['1.54.0', ['A quiz stage and a picture for every category', '5,085 questions, and none come back until most have been asked']],
  farkle: ['1.54.0', ['Dice in a tavern tray', 'What every roll is worth is shown under the dice']],
  sketchy: ['1.54.0', ['Draw in a real sketchbook', '3,349 words in 14 categories']],
  connect4: ['1.54.0', ['Real discs in a proper frame']],
  tictactoe: ['1.54.0', ['Carved wooden pieces on a wooden board']],
  dustup: ['1.35.0', ['A maze chase in 3D, as a robot vacuum']],
  bubbles: ['1.32.0', ['Clear the board first, or bury your friends in rows']],
  ninepots: ['1.41.2', ['Play your own cards in the run, or let it run by itself']],
  craps: ['1.54.0', ['Your chips and the main button stay on screen on a phone']],
  roulette: ['1.54.0', ['Your chips and the main button stay on screen on a phone']],
  baccarat: ['1.54.0', ['Your chips and the main button stay on screen on a phone']],
  mahjong: ['1.54.0', ['Bigger tiles on a phone']],
  hearts: ['1.54.0', ['Two rows of cards on a phone, every card in full view']],
  spades: ['1.54.0', ['Two rows of cards on a phone, every card in full view']],
  landlord: ['1.54.0', ['Bigger writing on the board on a phone']],
};
// games with one picture in assets/shots instead of two
export const ONE_SHOT = new Set('airhockey baccarat blackjack bubbles chess chinesecheckers connect4 conquest craps cribbage durak fleet frontier landlord ludo mahjong shuffle sketchy slots spywords stackup starswarm susstation tictactoe wordsmith'.split(' '));
