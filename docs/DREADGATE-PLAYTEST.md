# Dreadgate: what a playtest turned up

From a playtest on 2026-12-24: an AI agent played for the first time while Jakobe watched. Version on the live site.
Nothing here is built yet.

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

## What the playtester did

- It saw one chest and its beam in wave 12 of its second run and tried to click it. The chest was gone before it worked
  out how to collect it.
- It lost 6 of its first 8 relic choices to the countdown. Part of that is the agent being slower than a person.

## Claude's suggestions, not yet decided by Jakobe

- A tap on a chest always sends the hero to it, before panels and plots are considered.
- A short "walk your hero here" hint on the first chest.
- 30 real seconds for a chest, whatever the game speed.
