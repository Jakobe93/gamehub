# Game Night

## ▶ [Play now: jakobe93.github.io/gamehub](https://jakobe93.github.io/gamehub/)

Open the link on any phone, tablet or computer. No install, no account. It opens like a launcher: a store with what's new, a library with search and favourites, and a page for every game. To play together, one person opens *Friends* and taps *Host an online room* (or *Host a room* on a game's page) and sends the 4-letter code or the invite link; everyone else opens the site, types the code and taps *Join*.

**Install it like an app:** on iPhone, Share → *Add to Home Screen*; on Android, menu → *Install app*; on a computer, the install icon in the address bar.

54 games for up to 6 players: online rooms with 4-letter join codes, pass-and-play on one device, and bots for empty seats. Casino games use play chips only. Nothing is real money.

## Bot difficulty

Pressing Play opens the game's setup as a pop-up over the launcher: its settings, who plays, and a room code if friends join online. Every bot has its own level: **Easy, Normal, Hard, Expert or Godlike**. Godlike cheats on purpose: it sees hidden cards, the deck order or the dice that are coming, so it's close to unbeatable.

## The games

**Arcade:** Reel Lakes (match fishing lures up a chain of lakes, each a little harder than the last: 500 levels, a Daily Catch and a Daily Pull that are the same for everybody and a list of the day's dailies, a fishing licence to earn for every lake, five worms that come back one every 30 minutes, lily pads, ice, old boots and a rainbow trout, on maps of five real lakes, four with a trouble of their own: waves on Lake Superior, freezing cold on Lake Nipigon, pelicans on Lake of the Woods, and whatever eats columns in Loch Ness; coins for wins, a Lodge where the fish you land sing on the wall and swim in My Pond, in 3D, with a second pond for Lake Superior's; a Trail Cam you set today and check tomorrow, with a photo album of 16 animals to fill; Pull!, a round of clay shooting by swiping; watch a made-up ad for a worm; one player), Stormglass (match sea glass to power spells: 4 sailors, 7 enemies, a tide that doubles what it covers; a voyage alone or with a crew of up to 4, with levels, wrecks to dive, errands, refits, a Midnight Tide bonus round, 16 pieces of gear, a ship and a port, first sea of five, a tune and sounds of its own for every stop, and a painted, animated shot for every attack; or a single hunt, or a duel), Dreadgate (dark tower defense, solo, co-op or versus: 15 towers with 2 final forms each, ranks and perks after that, 23 tower combos, plots you lay yourself, 4 heroes with gear dropped by bosses, 102 kinds of monster and 10 bosses, relics, a daily run, 10 maps with their own bosses, from one winding road to four corners at once, two of them duels with a boss who heals and rises again, a story in three acts with extra goals, a boss rush against the clock, blood moons, fog and a travelling trader, a monster book, versus for 2 to 6 or two teams where you spend gold on monsters for the others, endless), Curling (3D, a full-size sheet: aim the broom, hold for weight, rub to sweep; a crew that throws and sweeps, guard rules, skins, 2 to 10 ends, match clocks, ice that wears in, teams that sweep together, a tournament, a skills challenge, replays, practice on your own), Mini Golf (3D, everybody putts at once: 18 holes on floating islands in three worlds, with a windmill, a loop, bumpers, a cannon, moons that pull the ball, wormholes and a black hole; quick 9, full 18 or one world, and a Chaos mode with a twist on every hole), Dust Up (3D maze chase: a robot vacuum eats every crumb while four dust bunnies with their own habits hunt it, batteries turn the chase around; endless generated houses in five rooms; co-op Clean-up, versus Dust-off, and Bunny hunt where players are the bunnies; two can share a keyboard or a phone; bots at five levels), Dash Run (3D three-lane runner through temple ruins and a metro rail yard: swipe to change lanes, jump and slide; coins, magnet, shield, spring boots, x2; a boss on the track every 1000 m throws attacks at marked lanes, and later bosses team up; friends run the same course as ghosts), Pop Shot (bubble shooter: match three, drop what hangs; race friends on the same board, battle with rows, endless, 30 levels with stars, a daily puzzle; three worlds with their own launchers; bots at five levels), Shuffleboard (table shuffleboard: four weights each, only the farthest scores, 4 for a hanger, slingshot throws, three tables, bots at five levels), 8-Ball Pool (solids or stripes then a called 8, drag back to shoot, spin, three tables and five cues, bots at five levels), Blockfall (falling blocks for 1–6: Battle sends garbage rows to rivals, plus Marathon and a 40-line Sprint, same pieces for everyone), Air Hockey (real-time 1v1 on five painted tables; two people can share one phone), Star Swarm (co-op space shooter for 1–6: three sectors with bosses, power-ups, perks between waves, four ships to unlock, hangar upgrades, medals, a daily challenge and an endless mode), Snake Pit (real-time snake arena: eat, grow, cut people off).

**Party:** Blame the Goose (fill in the blank: clean or dirty deck, your own cards, judge or everyone votes), Sus Station (find the traitor: tasks, kills, meetings and votes), Sketchy (draw and guess, 3,300+ words in 14 categories), Spy Words, Trivia (5,000+ questions in ten categories).

**Board:** Frontier (settle a hex island: trails, camps, lodges, trading and a hungry bear), Checkers (one card with three variants: Classic, Mega free-for-all for 2–4 on a giant cross board, and Chinese Checkers on the 121-hole star for 2–6), Reversi (trap a line of discs and they turn over; five bot levels), Mahjong (Hong Kong style, four seats, claims and fan scoring), Conquest (world conquest with dice battles and cards on a painted map), Fleet (naval battle with sonar, torpedoes and barrages), Backgammon, Dominoes, Landlord (property trading), Wordsmith (crossword tiles), Chess (with Stockfish), Ludo, Connect Four, Tic Tac Toe.

**Cards:** Nine Pots (the Canadian pots-and-runs classic: nine pots, a widow, a poker round, then the run; play chips), Solitaire (Klondike draw 1 or 3, Spider 1, 2 or 4 suits; alone or a race on the same deal), Color Clash (match colours, shed your hand), Stack Up (build piles 1 to 12, race to empty your stock), Cribbage (six boards, including a Lake Superior depth map), Euchre, Hearts, Spades, Durak, Liar's Table.

**Casino:** Slots (5 reels, 10 lines, free spins), Roulette, Craps (with a beginner's guide), Poker (Texas Hold'em or Five Card Draw, one card), Blackjack, Baccarat.

**Dice:** Five Dice, Farkle.

## Updates

The site checks for a newer version each time it opens and reloads itself if there is one. The version number is on the Profile page. Everyone in an online room needs the same version, so if a friend can't join, have everyone refresh. Bump `APP_VERSION` in `js/app.js` when rules or messages change, so old and new copies can't share a room.

## Hosting your own copy

It's a static site: no server, no build step. This repo is served by GitHub Pages from `main` (root). To host a copy elsewhere, upload the folder to any static host (for example, drag it onto app.netlify.com/drop).

## How online play works

The host's device runs the game. Everyone else connects to it directly (WebRTC via PeerJS). The free public PeerJS server only introduces the devices; no game data is stored anywhere. Invite links look like `…/?room=ABCD` and drop friends straight into the room.

If the host's page closes or refreshes mid-game, the host can reopen the same room from the home screen (*Reopen room*) and everyone's game carries on where it was.

Some strict networks (some workplaces or mobile carriers) block direct device-to-device connections. If a friend can't join, try switching them between Wi-Fi and mobile data.

## Run it locally

```
python3 -m http.server 8000
```
then open http://localhost:8000. (Opening index.html directly from disk won't work: browsers block ES modules on file://.)

## Planned

Next games: see the idea list, [docs/IDEAS.md](docs/IDEAS.md).

After the 50th game: a launcher-style hub, real accounts with chips that carry over, unlockable cosmetics, and Windows and Android installs. See [docs/AFTER-50.md](docs/AFTER-50.md).

## Files

- `js/engine.js`: game session, bots, turn handling
- `js/net.js`: online rooms
- `js/launcher.js`: the home screen (store, library, game pages, friends, unlocks, profile); `js/news.js` is what the store shows, so add a game's lines there with every update; `js/records.js` reads each game's saved bests
- `js/app.js`: the setup pop-up, rooms and screen handoff
- `js/games/*.js`: one file per game (rules, bot, screen)
- `words.txt`: Wordsmith dictionary (~270k words)

## Credits

- Chess engine: [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPLv3, `vendor/stockfish/Copying.txt`)
- Chess pieces: Colin M.L. Burnett's set, BSD licence (`assets/pieces/LICENSE.txt`)
- Font: Rajdhani, SIL Open Font License (`fonts/Rajdhani-LICENSE.txt`). Dreadgate's titles: Grenze Gotisch, same licence (`fonts/GrenzeGotisch-LICENSE.txt`)
- Online rooms: [PeerJS](https://peerjs.com) (MIT)
- Game and board icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Placed on our own colour tiles.
- Playing card faces: [@letele/playing-cards](https://github.com/letele/playing-cards), public domain (CC0, `assets/cards/LICENSE-CC0.txt`). The card back is ours.
- Mini Golf's 3D view uses the same three.js; every island, obstacle and ball is built in code, and its sounds were made with ElevenLabs.
- Dust Up's 3D view uses the same three.js; its house, vacuums and bunnies are all built in code.
- Dash Run's 3D view uses [three.js](https://threejs.org) (MIT) and 3D models by [Quaternius](https://quaternius.com) (CC0, sources and notes in `tools/art/3d/`); its runner is animated in code, its temple golem is our own (modelled and animated in Blender), and its trains and barriers are built in code. Where WebGL is missing it falls back to the flat view.
- Sound effects in `assets/sfx/` were made with [ElevenLabs](https://elevenlabs.io) sound generation; any sound without a file is synthesized in the browser.
- Curling's players were sculpted, rigged and animated in Blender by `tools/blender/curler.py`, which builds `assets/curling/curler.glb`.
- Curling's arena and sounds, and Dreadgate's maps, towers, monsters, heroes and sounds were made for them with [ElevenLabs](https://elevenlabs.io).
- Blame the Goose's cards were written for it; its goose and sounds were made with [ElevenLabs](https://elevenlabs.io).
- Stormglass's sailors, sea monsters, glass, deck, battle screen, attack effects, sounds and music were made for it with [ElevenLabs](https://elevenlabs.io). The attacks' movement was made in [Blender](https://www.blender.org) and is played by `js/games/stormglass-rig.js`. Its lettering is IM Fell English SC and Alegreya Sans (OFL, licences in `fonts/`).
- Frontier's land, goods, card pictures and sounds were made with [ElevenLabs](https://elevenlabs.io); its pieces are drawn in code.
- The Conquest map and the Sus Station art were made with [ElevenLabs](https://elevenlabs.io) image generation, painted over each game's own layout (`tools/art/`).
- Reversi's board, discs and covers (`assets/reversi/`) were modelled and rendered in Blender for this game, with textures from [Poly Haven](https://polyhaven.com) (CC0).
- Reel Lakes' pictures (`assets/loonlake/`, its covers and map) were modelled and rendered in Blender for this game, with trees, textures and a sky from [Poly Haven](https://polyhaven.com) (CC0). The five painted backgrounds and maps, the Lodge's wall, and the loon were made with [ElevenLabs](https://elevenlabs.io). The sixteen fish and the wasp nest are modelled for the game, the pond's rocks, floors and ornaments and the things flying about in Pull! are scans from Poly Haven (CC0) cut down for a phone, with makers' marks painted out (`assets/loonlake/3d/`), and `js/games/loonlake-song.js` plays their four songs, one recording per fish. The five lakes' tunes, the fish songs the board's sounds (`assets/sfx/rl-*`) and Pull!'s (`assets/sfx/pl-*`) were written for the game and made from recordings in [VCSL](https://github.com/sgossner/VCSL) and [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) (both CC0). The Trail Cam's photos (`assets/loonlake/wild/`) are real trail camera photos, released into the public domain by the U.S. Geological Survey and its partners in the AMMonitor community: Maine Inland Fisheries and Wildlife ([P9ML66K3](https://doi.org/10.5066/P9ML66K3), [P132SU4S](https://doi.org/10.5066/P132SU4S)), New Hampshire Fish and Game, Vermont Fish and Wildlife ([P14MFBJT](https://doi.org/10.5066/P14MFBJT)), the Green Mountain ([P1GVIBFL](https://doi.org/10.5066/P1GVIBFL)) and White Mountain ([P1PUEYQK](https://doi.org/10.5066/P1PUEYQK)) National Forests, Dartmouth College Woodlands ([P133GQPK](https://doi.org/10.5066/P133GQPK)), Silvio O. Conte National Fish and Wildlife Refuge ([P18M87XP](https://doi.org/10.5066/P18M87XP)), MassWildlife and the SiMPL Wildlife Magnet Project ([P1VUKJQK](https://doi.org/10.5066/P1VUKJQK)), gathered at [LILA](https://lila.science/datasets/ammonitor-camera-traps). They are cropped, with the camera makers' badges off; the times, temperatures and places on them are the game's. Its fonts are Lilita One and Fredoka (both OFL). The maps are the real lakes. Loon Lake is the one in Shuniah, Ontario: its shoreline is from the Ontario Hydro Network, and contains information licensed under the [Open Government Licence – Ontario](https://www.ontario.ca/page/open-government-licence-ontario). Lake Nipigon and most of Lake of the Woods come from there too. The shorelines of Lake Superior, Loch Ness and the rest of Lake of the Woods are [Natural Earth](https://www.naturalearthdata.com)'s (public domain); Loch Ness is drawn about three times too wide, so there is room to fish. The depths are drawn, not surveyed. All but its first 20 levels were made and tested by `tools/lakes.mjs`; to add 20 to a lake, run `node tools/lakes.mjs loon 20 4 .74 .36 add` (or `sup`, `ice`, `woods`, `ness`; `day` for the Daily Catch). The ads in it are made up: nothing in them exists or is for sale.
- The wide picture on every game's page and setup pop-up (`assets/covers/wide-*`), the card backs, casino chips and table felt, the chess and checkers woods and marble, the Mahjong table and tile backs, the Fleet ships and ocean, the Snake Pit arena, snakes and prey, the Farkle, Sketchy, Trivia, Tic Tac Toe, Connect Four and Liar's Table scenes and pieces (`assets/looks`), the cribbage maple, the carved chess set, all of Star Swarm's ships, aliens, bosses, power-ups and space backdrops, the five Air Hockey tables, the Blockfall gems and city skyline, the pool tables and cues, the shuffleboard tables and weights, the Nine Pots board, the Pop Shot bubbles, launchers and worlds, the Dash Run runner, bosses, obstacles and both worlds, mallets, pucks and arcade, the launcher's covers and banners (`assets/covers`) and the app icon were also made with ElevenLabs image generation.
- Lake Superior shoreline (Cribbage board): [Natural Earth](https://www.naturalearthdata.com) 1:10m lakes, public domain. Its depth bands are artistic, not survey data.
