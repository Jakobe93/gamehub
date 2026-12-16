# Game Night

22 games for up to 6 players: online rooms with 4-letter join codes, pass-and-play on one device, and bots for empty seats.

Landlord (property trading), Wordsmith (crossword tiles), Texas Hold'em, Blackjack, Five Card Draw, Baccarat, Sketchy (draw & guess), Five Dice, Cribbage, Euchre, Hearts, Spades, Durak, Liar's Table, Spy Words, Trivia, Chess (with Stockfish), Checkers, Ludo, Farkle, Connect Four, Tic Tac Toe.

Casino games use play chips only. Nothing is real money.

## Put it online (free, ~2 minutes)

It's a static site: no server, no build step. Any static host works.

**GitHub Pages:** create a repo, upload everything in this folder, then Settings → Pages → Deploy from branch → `main` / root. Your link will be `https://<you>.github.io/<repo>/`.

**Netlify Drop:** go to app.netlify.com/drop and drag this folder onto the page.

Then send friends the link. On a phone: Share → *Add to Home Screen* (iPhone) or menu → *Install app* (Android). On PC: the install icon in the address bar. It then opens like a normal app.

## How online play works

The host's device runs the game. Everyone else connects to it directly (WebRTC via PeerJS). The free public PeerJS server only introduces the devices; no game data is stored anywhere. Invite links look like `…/?room=ABCD` and drop friends straight into the room.

Some strict networks (some workplaces or mobile carriers) block direct device-to-device connections. If a friend can't join, try switching them between Wi-Fi and mobile data.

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
