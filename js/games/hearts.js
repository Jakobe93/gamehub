import { h, cardEl, scoreStrip, logEl, btn } from '../ui.js';
import { fail, say, humanSeats } from '../engine.js';
import { deck, range, sortHand, removeCard, hideHands, trickTable, handRow, same } from '../cards.js';
import { level, pickRandom, mcPick } from '../botkit.js';

// Expert and Godlike judge a card by how the rest of the hand plays out: fewer points for me, more for the others
const handOver = w => w.phase !== 'play';
const handValue = (w, s) => { const hp = w.handPts || []; const o = hp.filter((_, i) => i !== s); return -(hp[s] || 0) + o.reduce((a, b) => a + b, 0) / Math.max(1, o.length) * 0.3; };

const pts = c => c.s === 'H' ? 1 : (c.s === 'S' && c.r === 12) ? 13 : 0;
const isQS = c => c.s === 'S' && c.r === 12;
const PASS_NAMES = ['left', 'right', 'across', 'none'];

function passDir(st) { const cyc = st.p.length === 4 ? 4 : 3; const k = st.hand % cyc; return k === cyc - 1 ? 'none' : PASS_NAMES[k]; }
// Low cards taken out so the deck splits evenly; no hearts or Q♠ ever leave
const REMOVED = { 3: ['2D'], 4: [], 5: ['2D', '2C'], 6: ['2D', '2C', '3D', '3C'] };
const isOpener = (st, c) => c.s === 'C' && c.r === st.opener;
function deal(st) {
  const n = st.p.length;
  let d = deck(range(2, 14)).filter(c => !REMOVED[n].includes(c.r + c.s));
  st.opener = Math.min(...d.filter(c => c.s === 'C').map(c => c.r));
  st.hands = st.p.map((_, i) => sortHand(d.slice(i * d.length / n, (i + 1) * d.length / n)));
  st.taken = st.p.map(() => []);
  st.trick = []; st.broken = false; st.first = true; st.lastTrick = null;
  st.passes = st.p.map(() => null);
  st.phase = passDir(st) === 'none' ? 'play' : 'pass';
  if (st.phase === 'play') startPlay(st);
}
function startPlay(st) {
  const two = st.hands.findIndex(hd => hd.some(c => isOpener(st, c)));
  st.turn = two >= 0 ? two : 0; st.phase = 'play';
}
export function legalPlays(st, seat) {
  const hand = st.hands[seat];
  if (st.first && !st.trick.length) { const o = hand.filter(c => isOpener(st, c)); return o.length ? o : hand; }
  if (st.trick.length) {
    const lead = st.trick[0].c.s, follow = hand.filter(c => c.s === lead);
    if (follow.length) return follow;
    if (st.first) { const clean = hand.filter(c => !pts(c)); if (clean.length) return clean; }
    return hand;
  }
  if (!st.broken) { const nh = hand.filter(c => c.s !== 'H'); if (nh.length) return nh; }
  return hand;
}

export default {
  meta: { levels: true, id: 'hearts', name: 'Hearts', min: 3, max: 6, hidden: true, blurb: 'Dodge the hearts and the Queen of Spades.',
    rules: 'Pass 3 cards (left, right, across, then hold). The lowest club (the 2♣ with 4 players) leads the first trick. Follow suit if you can. Hearts can\'t be led until one has been played. Each heart is 1 point and the Q♠ is 13. <b>Low score wins.</b> Take all of them to <b>shoot the moon</b>: everyone else gets 26. The game ends when someone reaches 100. With 3, 5 or 6 players a few low cards are removed so everyone gets the same number, and the lowest club leads. Only 4-player games pass across.<br><br><b>Options:</b> the <b>Jack of Diamonds</b> takes 10 off whoever wins it. <b>Moon</b>: everyone else +26, or the shooter −26. Play to 100 or 50.',
    options: [
      { key: 'jd', label: 'Jack of Diamonds −10', def: false, choices: [['Off', false], ['On', true]] },
      { key: 'moon', label: 'Shooting the moon', def: 'others', choices: [['Others +26', 'others'], ['Shooter −26', 'self']] },
      { key: 'target', label: 'Play to', def: 100, choices: [['100', 100], ['50', 50]] },
    ] },
  setup(p, o = {}) { const st = { p, jd: !!o.jd, moonSelf: o.moon === 'self', target: o.target || 100, scores: p.map(() => 0), hand: 0, log: [], done: null }; deal(st); return st; },
  view: (st, seat) => hideHands(st, seat),
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'pass') return st.p.map((_, i) => i).filter(i => !st.passes[i]);
    if (st.phase === 'scored') return humanSeats(st);
    return [st.turn];
  },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.phase === 'pass') {
      if (a.type !== 'pass') fail('Choose 3 cards to pass');
      if (st.passes[seat]) fail('Already passed');
      if (!Array.isArray(a.cards) || a.cards.length !== 3) fail('Pick exactly 3 cards');
      const hand = st.hands[seat].slice();
      st.passes[seat] = a.cards.map(c => removeCard(hand, c));
      st.hands[seat] = hand;
      if (st.passes.every(Boolean)) {
        const n = st.p.length, off = { left: 1, right: n - 1, across: 2 }[passDir(st)];
        st.passes.forEach((cards, i) => st.hands[(i + off) % n].push(...cards));
        st.received = st.p.map((_, i) => st.passes[(i - off + n) % n]);
        st.hands.forEach(hd => sortHand(hd));
        startPlay(st);
      }
      return;
    }
    if (st.phase === 'scored') { if (a.type !== 'next') fail('Waiting'); st.hand++; deal(st); return; }
    if (seat !== st.turn) fail('Not your turn');
    if (!legalPlays(st, seat).some(c => same(c, a.card))) fail(st.trick.length ? 'You must follow suit' : !st.broken && a.card.s === 'H' ? 'Hearts aren\'t broken yet' : 'You can\'t play that');
    const c = removeCard(st.hands[seat], a.card);
    if (c.s === 'H') st.broken = true;
    st.trick.push({ seat, c });
    st.received = null;
    if (st.trick.length < st.p.length) { st.turn = (seat + 1) % st.p.length; return; }
    const lead = st.trick[0].c.s;
    const win = st.trick.filter(x => x.c.s === lead).sort((x, y) => y.c.r - x.c.r)[0].seat;
    st.taken[win].push(...st.trick.map(x => x.c));
    const tp = st.trick.reduce((s, x) => s + pts(x.c), 0);
    if (tp) say(st, `${st.p[win].name} takes ${tp} point${tp > 1 ? 's' : ''}`);
    st.lastTrick = st.trick; st.trick = []; st.first = false; st.turn = win;
    if (!st.hands.some(hd => hd.length)) {
      const got = st.taken.map(t => t.reduce((s, c) => s + pts(c), 0));
      const moon = got.indexOf(26);
      const jack = st.jd ? st.taken.findIndex(t => t.some(c => c.s === 'D' && c.r === 11)) : -1;
      const add = got.map(() => 0);
      if (moon >= 0) { if (st.moonSelf) add[moon] = -26; else st.p.forEach((_, i) => { if (i !== moon) add[i] = 26; }); say(st, `${st.p[moon].name} SHOT THE MOON!`); }
      else got.forEach((g, i) => add[i] = g);
      if (jack >= 0) { add[jack] -= 10; say(st, `${st.p[jack].name} took the Jack of Diamonds: −10`); }
      add.forEach((g, i) => st.scores[i] += g);
      st.handPts = add;
      st.phase = 'scored';
      if (Math.max(...st.scores) >= (st.target || 100)) {
        const low = Math.min(...st.scores);
        st.done = { w: st.scores.map((s, i) => s === low ? i : -1).filter(i => i >= 0) };
        say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins with ${low}!`);
      }
    }
  },
  bot(st, seat) {
    const hand = st.hands[seat], lv = level(st, seat);
    if (st.phase === 'scored') return { type: 'next' };
    if (lv === 1) return st.phase === 'pass' ? { type: 'pass', cards: hand.slice().sort(() => Math.random() - .5).slice(0, 3) } : { card: pickRandom(legalPlays(st, seat)) };
    if (st.phase === 'play' && lv >= 3) {
      const opts = legalPlays(st, seat).map(card => ({ card }));
      return mcPick(this, st, seat, opts, { rollouts: lv === 3 ? 16 : 32, peek: lv === 5, over: handOver, score: handValue });
    }
    if (st.phase === 'pass') {
      const danger = c => (isQS(c) ? 100 : 0) + (c.s === 'S' && c.r > 12 ? 60 : 0) + (c.s === 'H' ? c.r * 2 : 0) + c.r;
      return { type: 'pass', cards: hand.slice().sort((a, b) => danger(b) - danger(a)).slice(0, 3) };
    }
    const legal = legalPlays(st, seat);
    if (!st.trick.length) { // leading: lowest card, hearts last
      return { card: legal.slice().sort((a, b) => (a.s === 'H') - (b.s === 'H') || a.r - b.r)[0] };
    }
    const lead = st.trick[0].c.s;
    const top = Math.max(...st.trick.filter(x => x.c.s === lead).map(x => x.c.r));
    const trickPts = st.trick.reduce((s, x) => s + pts(x.c), 0);
    if (legal[0].s === lead) {
      const under = legal.filter(c => c.r < top).sort((a, b) => b.r - a.r);
      if (under.length) return { card: under.find(c => !isQS(c)) || under[0] };
      const last = st.trick.length === st.p.length - 1;
      if (last && !trickPts) return { card: legal.filter(c => !isQS(c)).sort((a, b) => b.r - a.r)[0] || legal[0] };
      return { card: legal.filter(c => !isQS(c)).sort((a, b) => a.r - b.r)[0] || legal[0] };
    }
    // void: dump the worst card
    const qs = legal.find(isQS); if (qs) return { card: qs };
    const hs = legal.filter(c => c.s === 'H').sort((a, b) => b.r - a.r); if (hs.length) return { card: hs[0] };
    return { card: legal.slice().sort((a, b) => b.r - a.r)[0] };
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    const turnSeats = st.done ? [] : st.phase === 'play' ? [st.turn] : st.phase === 'pass' ? st.p.map((_, i) => i).filter(i => !st.passes[i]) : [];
    el.append(scoreStrip(st.p, st.scores, turnSeats));
    let status;
    if (st.done) status = `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!`;
    else if (st.phase === 'pass') status = st.passes[me] ? 'Waiting for others to pass…' : `Pick 3 cards to pass ${passDir(st)}`;
    else if (st.phase === 'scored') status = 'Hand over';
    else status = st.turn === me ? 'Your turn' : `${st.p[st.turn].name} to play`;
    el.append(h('div', { class: 'status' }, status));
    const showTrick = st.trick.length ? st.trick : (st.phase === 'play' && st.lastTrick && st.turn !== me ? st.lastTrick : []);
    let center = null;
    if (st.phase === 'scored') center = h('div', null, h('b', null, 'This hand'), st.p.map((p, i) => h('div', null, `${p.name}: ${st.handPts[i] >= 0 ? "+" : ""}${st.handPts[i]}`)));
    else if (!st.broken && st.phase === 'play') center = h('div', { class: 'muted small' }, 'Hearts not broken');
    el.append(trickTable({ players: st.p, viewer: me, trick: showTrick, turn: turnSeats, tag: i => `${typeof st.hands[i] === 'number' ? st.hands[i] : st.hands[i].length} cards`, center, sink: st.trick[0]?.seat ?? st.turn }));
    if (st.received && st.phase === 'play' && st.received[me]) el.append(h('div', { class: 'center small muted' }, 'You received: ', st.received[me].map(c => cardEl(c, { small: true, k: null }))));
    const sel = ctx.store.sel ||= [];
    if (st.phase === 'pass' && !st.passes[me]) {
      el.append(handRow(hand, { ok: () => true, sel: sel.map(c => hand.findIndex(x => same(x, c))), onTap: c => { const k = sel.findIndex(x => same(x, c)); if (k >= 0) sel.splice(k, 1); else if (sel.length < 3) sel.push(c); ctx.rerender(); } }));
      el.append(h('div', { class: 'row center' }, btn(`Pass ${sel.length}/3 ${passDir(st)}`, () => { ctx.send({ type: 'pass', cards: sel.slice() }); ctx.store.sel = []; }, 'primary', sel.length !== 3)));
    } else {
      const legal = st.phase === 'play' && st.turn === me ? legalPlays(st, me) : [];
      el.append(handRow(hand, { ok: c => legal.some(x => same(x, c)), onTap: c => ctx.send({ card: c }) }));
    }
    if (st.phase === 'scored' && !st.done) el.append(h('div', { class: 'row center' }, btn('Next hand', () => ctx.send({ type: 'next' }), 'primary')));
    el.append(logEl(st.log));
  }
};
