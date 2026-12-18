import landlord from './landlord.js';
import wordsmith from './wordsmith.js';
import sketchy from './sketchy.js';
import fivedice from './fivedice.js';
import cribbage from './cribbage.js';
import euchre from './euchre.js';
import hearts from './hearts.js';
import spades from './spades.js';
import durak from './durak.js';
import liars from './liars.js';
import spywords from './spywords.js';
import trivia from './trivia.js';
import chess from './chess.js';
import checkers from './checkers.js';
import ludo from './ludo.js';
import farkle from './farkle.js';
import connect4 from './connect4.js';
import tictactoe from './tictactoe.js';
import blackjack from './blackjack.js';
import holdem from './holdem.js';
import drawpoker from './drawpoker.js';
import baccarat from './baccarat.js';
import clash from './clash.js';
import fleet from './fleet.js';
import backgammon from './backgammon.js';
import stackup from './stackup.js';
import dominoes from './dominoes.js';
import roulette from './roulette.js';
import craps from './craps.js';
import slots from './slots.js';
import snakepit from './snakepit.js';
import conquest from './conquest.js';
import susstation from './susstation.js';
import mahjong from './mahjong.js';
import chinesecheckers from './chinesecheckers.js';
import megacheckers from './megacheckers.js';
import starswarm from './starswarm.js';
import airhockey from './airhockey.js';
import pinball from './pinball.js';

export const CATEGORIES = [['cards', 'Cards'], ['casino', 'Casino'], ['board', 'Board'], ['dice', 'Dice'], ['arcade', 'Arcade'], ['party', 'Party']];
const CAT = {
  cards: [clash, stackup, cribbage, euchre, hearts, spades, durak, liars],
  casino: [slots, roulette, craps, holdem, blackjack, drawpoker, baccarat],
  board: [chinesecheckers, megacheckers, mahjong, conquest, fleet, backgammon, dominoes, landlord, wordsmith, chess, checkers, ludo, connect4, tictactoe],
  dice: [fivedice, farkle],
  arcade: [pinball, starswarm, airhockey, snakepit],
  party: [susstation, sketchy, spywords, trivia],
};
for (const [cat, games] of Object.entries(CAT)) for (const g of games) g.meta.cat = cat;

export const GAME_LIST = [pinball, airhockey, starswarm, chinesecheckers, megacheckers, mahjong, susstation, conquest, snakepit, fleet, backgammon, dominoes, landlord, wordsmith, holdem, blackjack, sketchy, fivedice, clash, stackup, cribbage, euchre, hearts, spades, durak, liars, drawpoker, baccarat, roulette, craps, slots, spywords, trivia, chess, checkers, ludo, farkle, connect4, tictactoe];
export const GAMES = Object.fromEntries(GAME_LIST.map(g => [g.meta.id, g]));
