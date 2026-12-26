# Stormglass: what a playtest turned up

From a playtest on 2026-12-25 (version 1.66.0): an AI agent playing the part of a casual player who had never seen the
game, while Jakobe watched. Nothing here is built yet.

**Verdict of the player it was playing: likes it, 8 out of 10, and would open it again tomorrow.** It played 34 minutes and
stopped by its own choice. This is one run with one sailor (the Tidecaller), judged from what happened and not from real
enjoyment, and it cannot hear, so the music is not judged. It reads the board from still pictures, so it finds good moves
more easily than a beginner and sees less of the enemy's turns than a person watching would.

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

## The six fights

"Interest" is how much this player wanted the next fight, from 1 to 10.

| Fight | Enemy | Result | Length | Interest |
|---|---|---|---|---|
| 1 | Sergeant Pike | Lost, he had 15 of 52 left | 6.5 min | 7 |
| 2 | Sergeant Pike | Won, 54 of 78 left | 2.75 min | 9 |
| 3 | Lure Siren | Won, 58 of 87 left | 3.7 min | 8 |
| 4 | Old Boiler | Won, 80 of 90 left | 3 min | 9 |
| 5 | Drowned Bellman | Won without losing health | 2.6 min | 7 |
| 6 | Barnacle Brute | Lost, he had 30 of 92 left | 9 min | 5 |

**What held its interest:** chains of extra turns and storm orbs (one swap did 36 damage), the paintings and the water when
an ability is cast, the results after fight 2 (stars, level, an axe and a 200 gold bounty), a new rule on each island with
the prize shown first, the pub, and a loss that still pays something.

**Where a player may leave:** the long loss to the Barnacle Brute, who grew 14 shield back three times; losing the very first
fight; enemy turns that cannot be followed; the easy win over the Bellman with a prize the Tidecaller cannot use.

Not reached: the Dark Lagoon, the Baron, the other three sailors in a fight, Hunt, Duel and playing with others.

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
- Enemies hit harder than the piece and ability numbers in the guide: `pow` in `STOPS` raises their damage by 10% at the
  first stop, 75% at Bootheel Sands and 90% at the Baron.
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

1. **The word "null" shows in the top bar when a fight ends**, in all six fights. `draw()` hands
   `this.bar.replaceChildren(...)` a `null` in place of the Leave button once the fight is over, and the browser prints it
   as text.
2. **The captain page runs off its boards at 1124 px wide:** "1 to spend" and the + buttons cross the parchment's edge,
   and the ship board's Shipwright button and Hull and Lamp dots are cut off. It fit when the pane was wider; the
   exact width was not pinned down.
3. **"Seven of his friends" should be six** (`js/games/stormglass-voyage.js`, Lantern Shallows): the sea has seven stops
   and the Baron is the last of them.

4. **The Cast button is not always in the same place.** The plate slides out less far for an ability with a short text, and
   the playtester's tap missed. Seen in play, not looked up.
5. **The fight screen is cramped at 1124 px wide:** ability text is cut short, "Your turn" becomes "Your ...", and there is a
   block of empty wood under the board.
6. **Leaving to the lobby asks "End this game?" and does not say the voyage is saved.** It is saved, but the playtester thought
   for a moment that its level was lost.

## Claude's suggestions, not yet decided by Jakobe

- Show what a ship upgrade does before it is bought. "Cannons" cost 80 and turned out to be 3 damage.
- Even out the middle of the sea: the Bellman was too easy and the Brute too long. Growing less shield back would shorten
  that fight.
- Say what level 3 gives ("spells hit 1 harder") on the results screen.
- The island's rule as a small sign in the fight, with the icon of the glass it is about, its name and a few words, such as
  "High and dry: coins x2". A tap shows the full text. It flashes when the rule does something.
- Learning attacks: a sailor learns one at certain levels, and one from each captain or monster beaten. The four in use are
  chosen on the captain page and are fixed during a fight. This would also give a use to glass a sailor cannot spend today:
  none of the Tidecaller's four use Lamp or Storm, so the Bell Charm (4 more Storm) did nothing for the playtester.

- Keep the player's own turn at today's speed and slow only the enemy's.
- A short line saying what the enemy did, such as "Pike matched 4 anchors: 13 damage".
