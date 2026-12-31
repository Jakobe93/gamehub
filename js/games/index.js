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
import reversi from './reversi.js';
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
import blockfall from './blockfall.js';
import bubbles from './bubbles.js';
import dashrun from './dashrun.js';
import minigolf from './minigolf.js';
import dustup from './dustup.js';
import solitaire from './solitaire.js';
import pool from './pool.js';
import shuffle from './shuffle.js';
import curling from './curling.js';
import ninepots from './ninepots.js';
import frontier from './frontier.js';
import goose from './goose.js';
import dreadgate from './dreadgate.js';
import stormglass from './stormglass.js';
import loonlake from './loonlake.js';

export const CATEGORIES = [['cards', 'Cards'], ['casino', 'Casino'], ['board', 'Board'], ['dice', 'Dice'], ['arcade', 'Arcade'], ['party', 'Party']];
const CAT = {
  cards: [ninepots, solitaire, clash, stackup, cribbage, euchre, hearts, spades, durak, liars],
  casino: [slots, roulette, craps, holdem, blackjack, drawpoker, baccarat],
  board: [frontier, chinesecheckers, megacheckers, mahjong, conquest, fleet, backgammon, dominoes, landlord, wordsmith, chess, checkers, reversi, ludo, connect4, tictactoe],
  dice: [fivedice, farkle],
  arcade: [loonlake, stormglass, dreadgate, curling, minigolf, dustup, dashrun, bubbles, shuffle, pool, blockfall, starswarm, airhockey, snakepit],
  party: [goose, susstation, sketchy, spywords, trivia],
};
for (const [cat, games] of Object.entries(CAT)) for (const g of games) g.meta.cat = cat;

export const GAME_LIST = [loonlake, stormglass, curling, dreadgate, goose, frontier, minigolf, dustup, dashrun, bubbles, ninepots, shuffle, pool, blockfall, solitaire, airhockey, starswarm, chinesecheckers, megacheckers, mahjong, susstation, conquest, snakepit, fleet, backgammon, dominoes, landlord, wordsmith, holdem, blackjack, sketchy, fivedice, clash, stackup, cribbage, euchre, hearts, spades, durak, liars, drawpoker, baccarat, roulette, craps, slots, spywords, trivia, chess, checkers, reversi, ludo, farkle, connect4, tictactoe];
export const GAMES = Object.fromEntries(GAME_LIST.map(g => [g.meta.id, g]));

// Variants of one game share a single card in the lobby (and on the home screen), with a picker for the variant
export const FAMILIES = [
  { id: 'checkers', name: 'Checkers', blurb: 'Classic checkers, a 4-player free-for-all, or the Chinese star.', games: [['checkers', 'Classic'], ['megacheckers', 'Mega (2–4)'], ['chinesecheckers', 'Chinese (2–6)']] },
  { id: 'poker', name: 'Poker', blurb: "Texas Hold'em or Five Card Draw, with play chips.", games: [['holdem', "Texas Hold'em"], ['drawpoker', 'Five Card Draw']] },
];
export const FAMILY_OF = Object.fromEntries(FAMILIES.flatMap(f => f.games.map(([id]) => [id, f])));
// one entry per card: plain games, and each family once (where its first member sits in GAME_LIST)
export const CARDS = GAME_LIST.filter(g => { const f = FAMILY_OF[g.meta.id]; return !f || GAME_LIST.find(x => FAMILY_OF[x.meta.id] === f) === g; });
