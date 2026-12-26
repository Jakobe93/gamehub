# Stormglass: what a playtest turned up

From a playtest on 2026-12-25 (version 1.66.0): an AI agent playing the part of a casual player who had never seen the
game, while Jakobe watched. The test was still running when this was written. Nothing here is built yet.

## What Jakobe asked for

1. **Slow the enemy's turn down**, so the player can see what the enemy is doing.
2. **Move two counters in a fight, on the player's panel.** Both go directly under the health bar. The gold counter goes on
   the outer side (left, over the character). The shield goes on the inner side (right, next to the board). On a smaller
   screen the gold counter is hidden today. Mockup first.

## What Jakobe wants left as it is

- **Sergeant Pike's difficulty.** The playtester lost to him the first time and won the rematch.
- **Port prices.** Nothing being affordable on the first visit is intended: a player should need a win or a couple of
  losses before buying something.

## How it works now

Read in the code and seen on screen on 2026-12-25.

- **Speed of a turn:** `js/games/stormglass-view.js`, `TIME` (milliseconds for each step) and `pace` (long chains play
  at 0.8 or 0.62 of the normal time). Both sides use the same speeds. `js/engine.js` waits about half a second to one
  second (`botDelay` 750, varied) before a bot moves.
- **Shield:** a small tag in the `.tags` row under the health bar (`panel()`), which starts at the outer left on the
  player's side.
- **Gold:** the last item in the row of vials (`purse()`, added in `panel()`; `.sg-purse` in `css/style.css`). In a pane
  1124 px wide the row is too wide for the panel: the gold counter is out of sight and the fourth vial's number is partly
  cut off.

## Bugs

1. **The word "null" shows in the top bar when a fight ends**, in all three fights so far. `draw()` hands
   `this.bar.replaceChildren(...)` a `null` in place of the Leave button once the fight is over, and the browser prints it
   as text.
2. **The captain page runs off its boards at 1124 px wide:** "1 to spend" and the + buttons cross the parchment's edge,
   and the ship board's Shipwright button and Hull and Lamp dots are cut off. It fits at 1280 px.
3. **"Seven of his friends" should be six** (`js/games/stormglass-voyage.js`, Lantern Shallows): the sea has seven stops
   and the Baron is the last of them.

## Claude's suggestions, not yet decided by Jakobe

- Keep the player's own turn at today's speed and slow only the enemy's.
- A short line saying what the enemy did, such as "Pike matched 4 anchors: 13 damage".
