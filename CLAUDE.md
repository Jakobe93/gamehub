# gamehub

Game Night: a static web app (installable PWA) with 52 party, board, card, casino and arcade games (eleven real-time games, Dreadgate, Curling, Blockfall, Pop Shot, Dash Run, Dust Up, Mini Golf, Air Hockey, Star Swarm, Snake Pit and Sus Station, on `js/rt.js`) for up to 6 players.
Not a FiveM resource: nxt-md lists it under `tools/repos-other.json` (ignore), so the resource
checks and contracts do not apply. Hosted on GitHub Pages from `main` (root).

- Plain ES modules, no build step. `js/engine.js` runs a game on the host (rules, bots, turns);
  `js/net.js` is the online room (PeerJS, host's device is the server); `js/app.js` is the
  setup pop-up over the launcher, rooms and the pass-the-device screen; each game is one file in `js/games/` with
  `meta`, `setup`, `turn`, `view`, `act`, `bot`, `render`.
- The host decides every outcome. `act` validates the seat and the move and throws on anything
  illegal; `view(st, seat)` hides what that seat must not see (hands, racks, keys).
- Player text reaches the page as text (`h()` text nodes / `textContent`), never `innerHTML`.
- Variants of one game share a lobby card: `FAMILIES` in `js/games/index.js` (Checkers, Poker).
- Original names only for trademarked games (Landlord, Frontier, Wordsmith, Five Dice, Sketchy, Spy Words,
  Liar's Table, Nine Pots, Pop Shot, Dust Up, Blame the Goose), no third-party logos or artwork.

## Checks before a push

Rebuild the download first: `npm i --no-save esbuild && node tools/build-single.mjs` (writes `GameNight.html`).

```
cd tools && node sim.mjs            # every bot-capable game, every player count, to the end; errs must be 0
python3 -m http.server 8765 &        # from the repo root
python3 tools/smoke.py "Chess,Landlord" 1 "" 1500   # screenshots + console errors in a phone-size browser
python3 tools/online.py              # two browsers in one online room (needs internet for PeerJS)
```

Follow nxt-md `WORKING.md` for how work is done (mockup before visual changes, honest flagging,
reports), except the resource-only parts (contracts, fxmanifest, Lua).

Ideas Jakobe mentions go in nxt-md `ideas/gamehub/` (format in its `ideas/README.md`), as a pull request, when they come up.
