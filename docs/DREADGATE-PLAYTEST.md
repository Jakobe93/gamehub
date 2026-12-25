# Dreadgate: what a playtest turned up

From a playtest on 2026-12-24: an AI agent played for the first time while Jakobe watched. Version on the live site.
What Jakobe decided is at the end.

## What Jakobe asked for

1. **A loot beam on chests that is easy to notice**, like the one in RuneScape. Mockup first.
2. **Chests stay a little longer** before they vanish.
3. **In solo games the countdown stops while a relic choice is open**, so there is time to decide.

## How it works now

Read in the code on 2026-12-24.

- A chest already has a beam, thin and in the colour of its rarity (`js/games/dreadgate-view.js`, the `cur.L` loop).
  So item 1 is about making it bigger, not adding the first one.
- An elite's chest lasts 22 seconds of game time and a boss's 40 (`js/games/dreadgate-core.js`, the two `st.L.push`
  lines). At 2x speed 22 seconds is 11 real seconds, at 3x about 7.
- The countdown to the next wave runs while a relic choice is open, also at game speed. At zero, `autoPick` takes one
  of the three at random.
- A chest is collected by walking the hero over it. Tapping open ground sends the hero there, so tapping a chest can
  work, but not always (`tapAt` in `js/games/dreadgate-view.js`): with a tower or plot selected the first tap only
  closes that panel, a tap close to a plot selects the plot, and a fallen hero does not move.
- The only place found that explains chests is the How to Play text.

## The three runs

| Run | Mode, map, hero, difficulty | Result |
|---|---|---|
| 1 | Defend, Hollowgrave, Oathkeeper, Grim | Won, gate 18 of 20, 2 stars |
| 2 | Defend, Cinderpit, Ash Witch, Dire | Lost on wave 14 of 15 |
| 3 | Story chapter 1, Hollowgrave, Bonecaller, Dire | Won, gate 15 of 15, 3 stars |

About 29 minutes of fighting. The agent chose to go on after every run; a cap on the test stopped it before run 4. It
looks at the screen every 8 to 20 seconds, so its missed timers are worse than a person's would be.

- **Chests:** it missed at least five. It learned the rule from the help text in run 3, about 23 minutes in. After that
  it still missed some: they expired, a plot took the tap, or the hero was stuck in a fight.
- **Relics:** the countdown made 7 of its 12 choices, nearly all at 2x or 3x speed. At 1x it chose without trouble.

## Bugs

1. **Game keys work behind the help sheet** (reproduced twice, and seen in the code: `kd` in
   `js/games/dreadgate-view.js` does not check for an open sheet). Pause, open "?", press P: the game runs on behind the
   help, and a relic choice was missed that way. N and 1 to 7 go through the same function.
2. **Esc does not close the help sheet** (three times) or the Combos page (tried once). Close is at the bottom of a long
   scroll.
3. **The board is cut off left and right in some window shapes.** Part of the Start and Build buttons is outside the
   window. Cut off at 1024x768, 923x906, 981x906 and 1124x906; fine at 813x906, 1100x800 and 1280x800. Cause not looked
   for.
4. **Wave 1 starts by itself after 40 seconds** (`st.pt = 40` in `js/games/dreadgate-core.js`), and the playtester never
   saw a countdown for it. It also ran while the "End this game?" question was open.
5. **Black Ice keeps saying "Lightning jumps twice more"** on Judgement, which is a single strike.
6. **The Speed rank often shows no before and after number.** Seen in play, not looked up.

## What held its interest

- Tower combos, above all the "Build it to see what happens" card.
- The two final forms at tower level 3: something to save for in most waves.
- The monster book (22 of 112 found) and hero gear (1 of 20). It found both only in run 3.
- The Story end screen: goals ticked off, a picture of the next map, new goals per chapter.
- Blood moon, fog and the trader changing a wave it knew.

## Where a player may leave

1. **The loss screen.** It shows level, damage and kills, but nothing earned and nothing about what broke the gate. Kills
   from a lost run do count in the monster book, and the screen does not say so.
2. **Run 1 on Grim:** no gate health lost until wave 11.
3. **The same map again:** `waveFor` seeds each wave from the map and the wave number, so a map always sends the same
   monsters. Story chapter 1 is the map the Defend lobby starts on.
4. **All 8 combos were found 21 minutes after pressing Play**, and nothing marks finding the last one.
5. **Relics:** 8 of the 22 are plain bonuses at the lowest rarity, and later offers felt like repeats.
6. **The trader:** mostly too expensive in run 1, and his window covers the board while the countdown runs.

Not reached: endless, daily run, boss rush, versus, co-op, Damned, the Nightstalker, 7 of the 10 maps, 9 of the 10
bosses, and sound.

## Claude's suggestions, not yet decided by Jakobe

- The loss screen says which monster broke the gate, what is strong against it, and what the run added to the monster
  book, with a small reward for how far it got.
- Waves that differ from run to run on the same map (the daily run stays the same for everyone).
- More combos, and a reward for finding them all.
- A tap on a chest always sends the hero to it, before panels and plots are considered.
- A short "walk your hero here" hint on the first chest.
- 30 real seconds for a chest, whatever the game speed.

## Decided by Jakobe, 2026-12-24 (evening)

- The loot beam: "I don't know about a bigger loot beam. I just mean like a better loot beam, like a RuneScape loot beam."
- Chests wait 30 real seconds. No relic countdown when you play alone. All six bugs: fix them.
- The "where a player may leave" list: "you could fix the things on why players might quit ... Let me see how it looks."
- New: "there should be other variations of towers ... more towers, different abilities".
- New: the character screens should be "less like our NXTMD UI and more unique to the game".

- "I love it. It looks amazing. Yeah, you can push it live."

Live in 1.63.0: chests, relic countdown, the bugs, waves that differ from run to run (not on the daily), a cheaper trader early on, 19 tower
combos with 3 stars for finding them all, four plain relics swapped for ones that change how you play, the loot beam, the hero screen, the
game's own look on every page, the loss screen, and four new towers (Chain Gibbet, Bone Mortar, Soul Lantern, Thorn Altar).
Grim's difficulty was left alone.

Built in 1.64.0 (he asked for them: "I feel like we could add 4 more", then "Yes, start them"):

- Grave Robber: digs up gold, up to six times a wave. Finals: Tomb Raiders (a chest every fourth wave), Counting House (5% interest, up to 100).
- Raven Roost: reaches the whole map, twice the damage to flyers. Finals: Murder of Crows (five at once), The Great Raven (carries one back every 9 seconds, never a boss).
- Death Knell: every toll hurts everything around it. Finals: Funeral Bell (builds up over the wave), Screaming Bell (they run the wrong way).
- Black Mirror: copies the tower beside it at 50 to 85%, without its ranks. Finals: Hall of Mirrors (two), Blood Mirror (hits also cut up to four beside).
- Bigger tower pictures when building: "they're a little too small to see".
