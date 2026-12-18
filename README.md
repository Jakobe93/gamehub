# Game Night

33 games for up to 6 players: online rooms with 4-letter join codes, pass-and-play on one device, and bots for empty seats.

Sus Station (find the traitor: tasks, kills, meetings and votes in real time), Conquest (world conquest with dice battles, cards and bots, on an original map), Snake Pit (real-time snake arena: eat, grow, cut people off), Fleet (naval battle with sonar, torpedoes and barrages), Backgammon, Dominoes, Stack Up (build piles 1 to 12, race to empty your stock), Landlord (property trading), Wordsmith (crossword tiles), Texas Hold'em, Blackjack, Five Card Draw, Baccarat, Roulette, Craps, Slots (5 reels, 10 lines, free spins), Sketchy (draw & guess), Five Dice, Color Clash (match colours, shed your hand), Cribbage, Euchre, Hearts, Spades, Durak, Liar's Table, Spy Words, Trivia, Chess (with Stockfish), Checkers, Ludo, Farkle, Connect Four, Tic Tac Toe.

Casino games use play chips only. Nothing is real money.

## Download and play

**[Download GameNight.html](https://github.com/Jakobe93/gamehub/blob/main/GameNight.html)**: on that page, tap the download button (the arrow icon, or *⋯ → Download*). Then double-click the file. No install, no account.

- Works on any computer: Windows, Mac, Linux, Chromebook, in Chrome, Edge, Firefox or Safari.
- **Play together:** one person taps *Host an online room* and sends the 4-letter code. Everyone else opens their copy, types the code and taps *Join*. Everyone needs an internet connection and the same version of the file.
- **Phones** won't run a downloaded web file. On a phone, use the web link below once it is switched on, and *Add to Home Screen*.

## The web link (for phones)

It's a static site: no server, no build step. Any static host works.

**GitHub Pages:** create a repo, upload everything in this folder, then Settings → Pages → Deploy from branch → `main` / root. Your link will be `https://<you>.github.io/<repo>/`.

**Netlify Drop:** go to app.netlify.com/drop and drag this folder onto the page.

Then send friends the link. On a phone: Share → *Add to Home Screen* (iPhone) or menu → *Install app* (Android). On PC: the install icon in the address bar. It then opens like a normal app.

## How online play works

The host's device runs the game. Everyone else connects to it directly (WebRTC via PeerJS). The free public PeerJS server only introduces the devices; no game data is stored anywhere. Invite links look like `…/?room=ABCD` and drop friends straight into the room.

If the host's page closes or refreshes mid-game, the host can reopen the same room from the home screen (*Reopen room*) and everyone's game carries on where it was.

Some strict networks (some workplaces or mobile carriers) block direct device-to-device connections. If a friend can't join, try switching them between Wi-Fi and mobile data.

## Build the download

```
npm i --no-save esbuild && node tools/build-single.mjs
```
writes `GameNight.html`. Rebuild it before every push that changes the app, and bump `APP_VERSION` in `js/app.js` when rules or messages change so old and new copies can't share a room.

## Run it locally

```
python3 -m http.server 8000
```
then open http://localhost:8000. (Opening index.html directly from disk won't work: browsers block ES modules on file://.)

## Files

- `js/engine.js`: game session, bots, turn handling
- `js/net.js`: online rooms
- `js/app.js`: menus, lobby and screen handoff
- `js/games/*.js`: one file per game (rules, bot, screen)
- `words.txt`: Wordsmith dictionary (~270k words)

## Credits

- Chess engine: [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPLv3, `vendor/stockfish/Copying.txt`)
- Chess pieces: Colin M.L. Burnett's set, BSD licence (`assets/pieces/LICENSE.txt`)
- Font: Rajdhani, SIL Open Font License (`fonts/Rajdhani-LICENSE.txt`)
- Online rooms: [PeerJS](https://peerjs.com) (MIT)
- Game and board icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Placed on our own colour tiles.
- Playing card faces: [@letele/playing-cards](https://github.com/letele/playing-cards), public domain (CC0, `assets/cards/LICENSE-CC0.txt`). The card back is ours.
- Sound effects in `assets/sfx/` were made with [ElevenLabs](https://elevenlabs.io) sound generation; any sound without a file is synthesized in the browser.
