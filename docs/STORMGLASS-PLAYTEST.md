# Stormglass: what a playtest turned up

From a playtest on 2026-12-25 (version 1.66.0): an AI agent playing the part of a casual player who had never seen the
game, while Jakobe watched. The test was still running when this was written. Nothing here is built yet.

## What Jakobe asked for

1. **Slow the enemy's turn down**, so the player can see what the enemy is doing.
2. **Move two counters in a fight, on the player's panel.** Both go directly under the health bar. The gold counter goes on
   the outer side (left, over the character). The shield goes on the inner side (right, next to the board). On a smaller
   screen the gold counter is hidden today. Mockup first.
3. **Fix the "null" that shows after fights** (bug 1 below).
4. **Put the missing rules in the guide**: the two the playtester ran into (an L-shape makes a storm orb, and using an orb
   gives no extra turn) and anything else that is missing. The list is under "Missing from the guide".
5. **Different backdrops for the fights, if they are cheap.** His ElevenLabs credits are low and reset on 17 January 2027,
   other work needs them too, and he does not want a bigger plan. Generate nothing without his yes to the price.
6. **An idea to work out: sailors learn new attacks.** A sailor still has four at a time, but can learn more and switch
   them. How they are learned is open.
7. **Show the island's rule during the fight**, so the player still knows what it is, since every stop is different. Mockup
   first.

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

- **Backdrops:** every stop on the voyage uses one picture, `v_deck2.webp` (`.sg.voy::before` in `css/style.css`). It
  shows the fort, so it fits the first stop. The other six stops and the hidden one would each need their own.
- **Island rules:** the rule (`rule` in `STOPS`, `js/games/stormglass-voyage.js`) is shown only on the stop's page on the
  map, before the fight (`js/games/stormglass-port.js`). The fight screen never shows it. Its top bar says "No tide here"
  at Bootheel Sands, but not that coins are worth double there.
- **Attacks:** each sailor's four are fixed in `HEROES` (`js/games/stormglass-core.js`). Gear can already add a fifth (the
  Rum Flask and the Coral Pistol, through `extra`).

## Missing from the guide

Checked against `js/games/stormglass-core.js` and `js/games/stormglass-voyage.js`; the guide is
`js/games/stormglass-guide.js`.

- You and the enemy play on the same board.
- Another turn comes from four or more touching pieces of one kind, in an L or T too, and from chains that fall into place.
  Two separate threes do not count.
- A storm orb comes from five or more in an L or T too, not only in a straight line.
- Using a storm orb does not give another turn by itself, however many pieces it collects.
- The countdown to the tide counts the enemy's turns as well as yours.
- Spring Tide lasts for the rest of your turn and the enemy's next turn, so the enemy gets the water too.
- Underwater doubles the pieces you collect, not bonus damage such as the Tidecaller's 4 for a Tide match.
- A vial holds 20 at most.
- Losing costs little: you keep the gold you picked up and get a quarter of the stop's experience.
- Stars: 60% of your health or more is three, 30% or more is two. The guide only says "most of your health".
- "No tide here" (Bootheel Sands) is about the sea coming in by itself. Spring Tide still works there.

## Bugs

1. **The word "null" shows in the top bar when a fight ends**, in all three fights so far. `draw()` hands
   `this.bar.replaceChildren(...)` a `null` in place of the Leave button once the fight is over, and the browser prints it
   as text.
2. **The captain page runs off its boards at 1124 px wide:** "1 to spend" and the + buttons cross the parchment's edge,
   and the ship board's Shipwright button and Hull and Lamp dots are cut off. It fits at 1280 px.
3. **"Seven of his friends" should be six** (`js/games/stormglass-voyage.js`, Lantern Shallows): the sea has seven stops
   and the Baron is the last of them.

4. **The Cast button is not always in the same place.** The plate slides out less far for an ability with a short text, and
   the playtester's tap missed. Seen in play, not looked up.

## Claude's suggestions, not yet decided by Jakobe

- The island's rule as a small sign in the fight, with the icon of the glass it is about, its name and a few words, such as
  "High and dry: coins x2". A tap shows the full text. It flashes when the rule does something.
- Learning attacks: a sailor learns one at certain levels, and one from each captain or monster beaten. The four in use are
  chosen on the captain page and are fixed during a fight. This would also give a use to glass a sailor cannot spend today:
  none of the Tidecaller's four use Lamp or Storm, so the Bell Charm (4 more Storm) did nothing for the playtester.

- Keep the player's own turn at today's speed and slow only the enemy's.
- A short line saying what the enemy did, such as "Pike matched 4 anchors: 13 damage".
