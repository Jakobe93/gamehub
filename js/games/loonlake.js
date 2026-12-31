// Reel Lakes: match fishing lures up a chain of northern lakes. Rules and levels in loonlake-core.js, the screen in loonlake-view.js.
import { act, bot, setup, TOTAL } from './loonlake-core.js';
import { render } from './loonlake-view.js';

export default {
  meta: { wide: true, id: 'loonlake', name: 'Reel Lakes', min: 1, max: 1, blurb: `Match shiny lures up a chain of northern lakes. ${TOTAL} levels, a new catch every day, five worms, and a loon who has seen it all.`,
    rules: `<b>Your move:</b> swap two lures side by side to line up three or more of a kind. Drag one, or tap one and then its neighbour. A swap has to make a match.<br><br>
<b>To clear a level,</b> bring in everything on the sign before you run out of moves. Bigger hauls and chains score more, and the score earns two or three stars. <b>Moves left over</b> set off a feeding frenzy: each one turns into a rainbow trout, scores, and pays 2 coins.<br><br>
<b>Four in a line,</b> or an L, a T or a plus, makes a rainbow trout. Swap it with a lure to reel in every one of that kind. Swap two trout together to clear the lot.<br><br>
<b>Lily pads</b> can’t be swapped. Match lures right beside them. <b>Ice</b> cracks when the lure on top is matched, and thick ice takes two. <b>Old boots</b> have to sink to the bottom of the board.<br><br>
<b>Stuck on a goal?</b> Tap it on the sign and it tells you what to do.<br><br>
<b>Coins</b> come from wins, new stars, moves left over, the Daily Catch, the Trail Cam, Pull! and feeding your fish. They buy things for your pond, or five more moves when you run out.<br><br>
<b>The Lodge:</b> stars on Loon Lake land its fish. Each one has its own tune: tap one, or a few at once, to make a band.<br><br>
<b>My Pond:</b> the fish you land on Loon Lake and on Lake Superior swim here. Feed them once a day for coins, and put things in for them to swim round.<br><br>
<b>Pull!</b> is clay shooting, from Today’s dailies: swipe through the clays, miss three and the round is over, and leave anything with a red glow alone. It pays up to 60 coins a day. The Daily Pull is one go a day with the same clays for everybody.<br><br>
<b>The Trail Cam</b> is there too: strap it to a tree and come back tomorrow. The signs on the ground tell you who is about, and what you leave out changes who turns up. Every new animal pays 50 coins and goes in your photo album. The photos are real.<br><br>
<b>Waves</b> roll over Lake Superior. The marked row slides one step along when its count reaches zero, and whatever goes over one side comes back on the other.<br><br>
<b>Frozen Lake:</b> the marked squares freeze solid. A frozen lure can’t be swapped, but it still counts in a match. Match it, or match right beside it, to set it free.<br><br>
<b>Lake of the Woods:</b> a pelican is after the marked square. She takes the lure in it, and up to three more like it that you had already brought in, so leave her one you don’t need.<br><br>
<b>Loch Ness:</b> something eats the marked column. Nothing it eats counts for you.<br><br>
<b>The Daily Catch</b> is one level a day, with the same lures for everybody. You get one go, it costs no worm, and a win earns you one.<br><br>
<b>Dailies:</b> tap the calendar on the map for everything that comes round once a day, and what is left to do.<br><br>
<b>The next lake</b> needs a fishing licence with two stamps. The wall stamp is for landing five fish on the lake before it, or 45 stars where there are none to land yet. The pond stamp is for things you put in your ponds: two for the second lake, and two more for each one after.<br><br>
<b>Worms:</b> a level costs one, and you get it back when you win. You have five, and one comes back every 30 minutes. Your worms, stars and best scores are kept on this device.` },
  setup,
  turn: st => st.done ? [] : [0],
  act, bot, render,
};
