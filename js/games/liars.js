import { h, logEl, btn, COLORS } from '../ui.js';
import { fail, say, rnd, shuffle } from '../engine.js';

// Deck: 6 Kings, 6 Queens, 6 Aces, 2 Jokers (wild). Each round has a table card.
const FACES = { K: 'King', Q: 'Queen', A: 'Ace', J: 'Joker' };
const ok = (c, table) => c === table || c === 'J';

function newRound(st, starter) {
  const d = shuffle([...'KKKKKKQQQQQQAAAAAAJJ']);
  st.table = 'KQA'[rnd(3)];
  st.hands = st.p.map((_, i) => st.alive[i] ? d.splice(0, 5) : []);
  st.pile = []; st.last = null; st.reveal = null;
  st.turn = st.alive[starter] ? starter : nextAlive(st, starter);
  st.round++;
  say(st, `Round ${st.round}: table card is ${FACES[st.table]}s`);
}
function nextAlive(st, s, needCards = false) {
  const n = st.p.length;
  for (let k = 1; k <= n; k++) { const t = (s + k) % n; if (st.alive[t] && (!needCards || st.hands[t].length)) return t; }
  return s;
}
// After someone plays, who acts next: the next living player with cards; if nobody else has cards, the next living player must call
function afterPlay(st, s) { const t = nextAlive(st, s, true); return t === s ? nextAlive(st, s) : t; }

function pull(st, seat) {
  st.shots[seat]++;
  const dead = st.shots[seat] === st.bullet[seat];
  st.reveal.shot = { seat, dead, n: st.shots[seat] };
  if (dead) { st.alive[seat] = false; say(st, `BANG. ${st.p[seat].name} is out!`); }
  else say(st, `*click* ${st.p[seat].name} survives (${st.shots[seat]}/6)`);
  const left = st.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
  if (left.length === 1) { st.done = { w: left }; say(st, `${st.p[left[0]].name} is the last one standing!`); }
}

// Bot personalities: how readily they call Liar, how often they bluff, how many cards they dump at once
const PERS = {
  cold: { name: 'cold reader', call: 0, bluff: 0.1, max: 3 },
  hothead: { name: 'hothead', call: 0.22, bluff: 0.15, max: 3 },
  bluffer: { name: 'bluffer', call: -0.08, bluff: 0.4, max: 3 },
  cautious: { name: 'careful', call: 0.08, bluff: 0.03, max: 1 },
};

export default {
  meta: { levels: true, id: 'liars', name: "Liar's Table", min: 2, max: 4, hidden: true, blurb: 'Bluff your cards. Get caught and spin the revolver.',
    rules: 'The deck is 6 Kings, 6 Queens, 6 Aces and 2 Jokers (wild). Each round a <b>table card</b> is chosen and everyone gets 5 cards.<br><br>On your turn, play 1–3 cards face down and claim they\'re all the table card. The next player either plays their own cards or calls <b>"Liar!"</b> to flip the last play.<br><br>If any flipped card isn\'t the table card or a Joker, the liar pulls the trigger. If they were honest, the caller does. Every revolver has 1 bullet in 6 chambers and the odds get worse each pull. A new round starts after every call. Last player alive wins.<br><br>Bots each get a personality, shown by their name: the <b>hothead</b> calls Liar a lot, the <b>bluffer</b> lies freely, the <b>careful</b> one plays one card at a time, and the <b>cold reader</b> plays the odds.' },
  setup(p) {
    const kinds = shuffle(Object.keys(PERS));
    const st = { p, pers: p.map((pl, i) => pl.bot ? kinds[i % kinds.length] : null), alive: p.map(() => true), shots: p.map(() => 0), bullet: p.map(() => rnd(6) + 1), round: 0, log: [], done: null };
    newRound(st, rnd(p.length));
    return st;
  },
  view(st, seat) {
    const v = { ...st, bullet: null };
    v.hands = st.hands.map((hd, i) => i === seat ? hd : hd.length);
    v.pile = st.pile.length;
    v.last = st.last && { seat: st.last.seat, n: st.last.cards.length };
    return v;
  },
  turn: st => st.done ? [] : st.reveal ? st.p.map((_, i) => i).filter(i => st.alive[i] && !st.p[i].bot).concat(st.p.every((p, i) => p.bot || !st.alive[i]) ? [st.reveal.next] : []) : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (st.reveal) { if (a.type !== 'next') fail('Waiting for the next round'); const nx = st.reveal.next; newRound(st, nx); return; }
    if (seat !== st.turn) fail('Not your turn');
    if (a.type === 'liar') {
      if (!st.last || st.last.seat === seat) fail('Nothing to call');
      const lie = st.last.cards.some(c => !ok(c, st.table));
      const loser = lie ? st.last.seat : seat;
      say(st, `${st.p[seat].name} calls LIAR on ${st.p[st.last.seat].name}! ${lie ? 'Caught bluffing!' : 'It was the truth.'}`);
      st.reveal = { caller: seat, liar: st.last.seat, cards: st.last.cards, lie, loser };
      pull(st, loser);
      st.reveal.next = st.alive[loser] ? loser : nextAlive(st, loser);
      return;
    }
    if (a.type !== 'play') fail('Play cards or call liar');
    const hand = st.hands[seat];
    const idx = [...new Set(a.idx || [])].filter(i => i >= 0 && i < hand.length);
    if (idx.length < 1 || idx.length > 3) fail('Play 1 to 3 cards');
    const cards = idx.map(i => hand[i]);
    st.hands[seat] = hand.filter((_, i) => !idx.includes(i));
    st.pile.push(...cards);
    st.last = { seat, cards };
    say(st, `${st.p[seat].name} plays ${cards.length} ${FACES[st.table]}${cards.length > 1 ? 's' : ''}`);
    st.turn = afterPlay(st, seat);
  },
  bot(st, seat) {
    if (st.reveal) return { type: 'next' };
    const hand = st.hands[seat], T = st.table, lv = st.p[seat].level || 2;
    if (lv === 1) {   // Easy: calls at random, plays at random
      if (st.last && st.last.seat !== seat && (Math.random() < 0.3 || !hand.length)) return { type: 'liar' };
      return { type: 'play', idx: [...hand.keys()].sort(() => Math.random() - .5).slice(0, 1 + rnd(Math.min(3, hand.length))) };
    }
    if (lv === 5) {   // Godlike sees the cards: calls every lie and never a true claim, and only lies when it has to
      if (st.last && st.last.seat !== seat && (!hand.length || st.last.cards.some(c => !ok(c, T)))) return { type: 'liar' };
      const good = hand.map((c, i) => ok(c, T) ? i : -1).filter(i => i >= 0);
      return { type: 'play', idx: good.length ? good.slice(0, 3) : [rnd(hand.length)] };
    }
    if (st.last && st.last.seat !== seat) {
      const claimed = st.last.cards.length;
      const mineGood = hand.filter(c => ok(c, T)).length;
      const unseenGood = 8 - mineGood; // 6 of the table card + 2 jokers
      const unseen = 20 - hand.length - (st.pile.length - claimed);
      let p = 1; // chance the whole claim is truthful (rough)
      for (let k = 0; k < claimed; k++) p *= Math.max(0, unseenGood - k) / Math.max(1, unseen - k);
      if (!hand.length) return { type: 'liar' };
      const risk = st.shots[seat] / 6;
      const P = PERS[st.pers?.[seat]] || PERS.cold;
      if (p < 0.25 + P.call + risk * 0.2 + Math.random() * ({ 2: 0.4, 3: 0.15, 4: 0.03 }[lv] ?? 0.15) - (lv === 2 ? 0.1 : 0)) return { type: 'liar' };
    }
    const good = hand.map((c, i) => ok(c, T) ? i : -1).filter(i => i >= 0);
    const bad = hand.map((c, i) => ok(c, T) ? -1 : i).filter(i => i >= 0);
    const P = PERS[st.pers?.[seat]] || PERS.cold;
    if (bad.length && Math.random() < P.bluff) { // slip a lie in, sometimes alongside the truth
      const idx = [bad[0]]; if (good.length && Math.random() < 0.5) idx.push(good[0]);
      return { type: 'play', idx: idx.slice(0, 3) };
    }
    if (good.length) {
      const n = Math.min(good.length, P.max, 1 + rnd(Math.min(3, good.length)));
      return { type: 'play', idx: good.slice(0, n) };
    }
    return { type: 'play', idx: [rnd(hand.length)] }; // forced bluff
  },
  render(el, st, ctx) {
    const me = ctx.seat, hand = Array.isArray(st.hands[me]) ? st.hands[me] : [];
    el.append(h('div', { class: 'liar-seats' }, st.p.map((p, i) => h('div', { class: 'lseat' + (st.turn === i && !st.reveal && !st.done ? ' on' : '') + (st.alive[i] ? '' : ' dead'), style: { borderColor: COLORS[i] } },
      h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (p.bot ? ` · ${PERS[st.pers?.[i]]?.name || 'bot'}` : '')),
      h('div', { class: 'cyl', 'data-k': `cyl-${i}`, 'data-v': st.shots[i] }, Array.from({ length: 6 }, (_, k) => h('i', { class: k < st.shots[i] ? 'spent' : '', style: { transform: `rotate(${k * 60 + 30}deg) translateY(-198%)` } }))),
      h('div', { class: 'small' }, st.alive[i] ? `${typeof st.hands[i] === 'number' ? st.hands[i] : st.hands[i].length} cards` : 'Out')))));
    el.append(h('div', { class: 'table liar-table', 'data-anchor': 'deck' },
      h('div', { class: 'center' }, h('div', { class: 'muted small' }, 'TABLE CARD'), h('div', { class: 'face big f' + st.table }), h('div', null, FACES[st.table] + 's')),
      st.reveal ? h('div', { class: 'center reveal' },
        h('div', null, `${st.p[st.reveal.caller].name} called LIAR on ${st.p[st.reveal.liar].name}`),
        h('div', { class: 'row center' }, st.reveal.cards.map((c, k) => h('div', { class: 'face f' + c + (ok(c, st.table) ? ' good' : ' badc'), 'data-k': `rv-${st.round}-${k}`, 'data-flip': '', title: FACES[c] }))),
        h('div', { class: st.reveal.lie ? 'bad' : 'good' }, st.reveal.lie ? 'BLUFF!' : 'TRUTH!'),
        h('div', { class: 'shot ' + (st.reveal.shot.dead ? 'bang' : 'click') }, st.reveal.shot.dead ? `BANG! ${st.p[st.reveal.shot.seat].name} is out` : `*click*: ${st.p[st.reveal.shot.seat].name} lives (${st.reveal.shot.n}/6)`))
        : h('div', { class: 'center' }, h('div', { class: 'pile-stack', 'data-sink': 'pile', 'data-k': 'pile', 'data-v': st.pile }, h('div', { class: 'heap' }, Array.from({ length: Math.min(st.pile, 9) }, (_, k) => h('div', { class: 'face back', style: { rotate: `${k * 47 % 70 - 35}deg`, translate: `${k * 31 % 24 - 12}px ${k * 17 % 10 - 5}px` } }))), st.pile ? `${st.pile} card${st.pile === 1 ? '' : 's'} in the pile` : 'Empty pile'),
          st.last ? h('div', null, `${st.last.seat === me ? 'You' : st.p[st.last.seat].name} claimed ${st.last.n} × ${FACES[st.table]}`) : null)));
    let status = st.done ? `${st.p[st.done.w[0]].name} wins!` : st.reveal ? '' : !st.alive[me] ? 'You\'re out. Watching…' : st.turn === me ? (hand.length ? 'Your turn' : 'No cards left: you must call') : `${st.p[st.turn].name} is thinking…`;
    el.append(h('div', { class: 'status' }, status));
    const sel = ctx.store.sel ||= [];
    if (ctx.store.round !== st.round) { ctx.store.round = st.round; sel.length = 0; }
    const myTurn = !st.done && !st.reveal && st.turn === me;
    el.append(h('div', { class: 'row center liar-hand' }, hand.map((c, i) => h('div', { 'data-k': `lf-${st.round}-${c}${hand.slice(0, i).filter(x => x === c).length}`, 'data-to': 'pile', 'data-from': 'deck', title: FACES[c], class: 'face f' + c + (sel.includes(i) ? ' sel' : '') + (myTurn ? ' clickable' : ''), onclick: myTurn ? () => { const k = sel.indexOf(i); if (k >= 0) sel.splice(k, 1); else if (sel.length < 3) sel.push(i); ctx.rerender(); } : null }))));
    if (myTurn) el.append(h('div', { class: 'row center' },
      hand.length ? btn(`Play ${sel.length || ''} as ${FACES[st.table]}${sel.length > 1 ? 's' : ''}`, () => { ctx.send({ type: 'play', idx: sel.slice() }); sel.length = 0; }, 'primary', !sel.length) : null,
      st.last && st.last.seat !== me ? btn('LIAR!', () => ctx.send({ type: 'liar' }), 'danger big') : null));
    if (st.reveal && !st.done) el.append(h('div', { class: 'row center' }, btn('Next round', () => ctx.send({ type: 'next' }), 'primary')));
    el.append(logEl(st.log));
  }
};
