import { h, btn, logEl, modal, COLORS } from '../ui.js';
import { fail, say, shuffle, rnd, humanSeats } from '../engine.js';
import { sfx, buzz, playSound, preloadSounds } from '../sfx.js';
import { asset } from '../assets.js';
import { CLEAN_P, CLEAN_A, DIRTY_P, DIRTY_A } from './goose-cards.js';

// Blame the Goose: a prompt with a hole in it, a hand of answers, and somebody picks the funniest. Clean or dirty deck,
// cards of your own from the lobby, and blank cards to write on during the game.
const HAND = 8, MAXTEXT = 90, blanks = t => Math.min(2, Math.max(1, t.split('___').length - 1)), DECKS = { p: { c: CLEAN_P, d: DIRTY_P }, a: { c: CLEAN_A, d: DIRTY_A } };
const tidy = (t, n = MAXTEXT) => String(t || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
// lobby cards, one a line: anything with a blank (two or more underscores) is a prompt, or a line that ends with "?"
export function ownCards(text) { const p = [], a = []; for (const raw of String(text || '').split('\n')) { const l = tidy(raw.replace(/_{2,}/g, '___'), 160); if (l.length < 2) continue; if (l.includes('___') || l.endsWith('?')) p.push(l); else a.push(l.slice(0, MAXTEXT)); } return { p: [...new Set(p)].slice(0, 150), a: [...new Set(a)].slice(0, 300) }; }
// a card in a deck is an id: c12 / d40 built in, o3 the table's own, w a blank to write on. A dealt card is {k, t}
const read = (st, kind, id) => id === 'w' ? { k: 'w', t: '' } : { k: id[0], t: id[0] === 'o' ? st.own[kind][+id.slice(1)] : DECKS[kind][id[0]][+id.slice(1)] };
// this device remembers what it has already seen, so the next game starts with fresh cards
const KEY = 'gn.goose.seen'; let seen = new Set(); try { seen = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { }
const used = id => { if (id === 'w' || id[0] === 'o') return; seen.add(id); try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { } };
function pile(st, kind) {
  const all = [...st.deckKinds].flatMap(k => DECKS[kind][k].map((_, i) => k + i)), mark = id => kind + id; if (all.filter(id => !seen.has(mark(id))).length < all.length * 0.3) all.forEach(id => seen.delete(mark(id)));
  const fresh = shuffle(all.filter(id => !seen.has(mark(id)))), old = shuffle(all.filter(id => seen.has(mark(id))));
  const own = shuffle(st.own[kind].map((_, i) => 'o' + i)), near = Math.max(own.length * 2, kind === 'p' ? 8 : 60); own.forEach(id => fresh.splice(Math.max(0, fresh.length - rnd(near)), 0, id));   // the table's own cards turn up early
  if (kind === 'a' && st.writeN) for (let i = st.writeN - 1; i < fresh.length; i += st.writeN) fresh.splice(i - rnd(Math.min(4, st.writeN)), 0, 'w'); return [...old, ...fresh];   // dealt from the end
}
function take(st, kind) { if (!st.deck[kind].length) st.deck[kind] = pile(st, kind); const id = st.deck[kind].pop(); return read(st, kind, id); }
// fill a hand: no blank cards for the computer (it can't write jokes), and never more than two for a person
function deal(st, s) { const h = st.hand[s]; while (h.length < HAND) { const c = take(st, 'a'); if (c.k === 'w' && (st.p[s].bot || h.filter(x => x.k === 'w').length >= 2)) continue; h.push(c); } }
const clock = (st, s) => { st.endsAt = st.timer && !st.done ? Date.now() + s * 1000 : 0; };
function round(st) {
  st.n++; st.judge = st.mode === 'judge' ? (st.n === 1 ? st.judge : (st.judge + 1) % st.p.length) : -1; st.prompt = take(st, 'p'); st.prompt.n = blanks(st.prompt.t); const i = DECKS.p[st.prompt.k]?.indexOf(st.prompt.t); if (i >= 0) used('p' + st.prompt.k + i);
  st.p.forEach((_, s) => deal(st, s)); st.plays = st.p.map(() => null); st.votes = st.p.map(() => null); st.swapped = st.p.map(() => false); st.order = []; st.flipped = []; st.win = null; st.phase = 'play'; clock(st, st.timer);
}
const players = st => st.p.map((_, i) => i).filter(i => i !== st.judge), waiting = st => players(st).filter(i => !st.plays[i]);
function put(st, s, cards) { st.plays[s] = cards; if (waiting(st).length) return; st.order = shuffle(players(st)); st.flipped = st.order.map(() => st.mode === 'vote'); st.phase = st.mode === 'vote' ? 'vote' : 'judge'; clock(st, st.timer * 1.5); }
function award(st, seats) { st.win = seats; st.phase = 'win'; for (const s of seats) st.score[s]++; say(st, `${seats.map(s => st.p[s].name).join(' and ')} ${seats.length > 1 ? 'tie' : 'wins'} round ${st.n}`); const top = Math.max(...st.score); if (top >= st.goal) { const w = st.score.map((v, i) => v === top ? i : -1).filter(i => i >= 0); st.done = { w: w.length === 1 ? w[0] : w, scores: st.score.slice() }; say(st, `${w.map(s => st.p[s].name).join(' and ')} blamed the goose best`); } clock(st, 15); }
function count(st) { const c = st.p.map((_, s) => st.votes.filter(v => v === s).length), m = Math.max(...c); award(st, c.map((v, s) => v === m && m > 0 && st.plays[s] ? s : -1).filter(s => s >= 0)); }

function setup(p, o = {}) {
  const deck = ['clean', 'dirty', 'mix'].includes(o.deck) ? o.deck : 'clean', n = p.length;
  const st = { p, goal: +o.goal || 5, mode: o.mode === 'vote' ? 'vote' : 'judge', timer: o.local ? 0 : +o.timer || 0, endsAt: 0, writeN: { few: 16, lots: 6 }[o.write] || 0, deckName: deck, deckKinds: { clean: 'c', dirty: 'd', mix: 'cd' }[deck], own: ownCards(o.custom), deck: { p: [], a: [] }, hand: p.map(() => []), score: p.map(() => 0), judge: rnd(n), n: 0, log: [], done: null };
  round(st); return st;
}
function turn(st) { if (st.done) return []; if (st.phase === 'play') return waiting(st); if (st.phase === 'judge') return [st.judge]; if (st.phase === 'vote') return st.p.map((_, i) => i).filter(i => st.votes[i] === null); const hs = humanSeats(st); return hs.length ? hs : [0]; }
function act(st, s, a) {
  if (st.done) fail('Game over'); const t = a?.type;
  if (st.phase === 'play') {
    if (s === st.judge) fail('You are judging this round'); if (st.plays[s]) fail('You already played');
    if (t === 'swap') { if (st.swapped[s]) fail('Once a round'); if (st.score[s] < 1) fail('A new hand costs a point'); st.score[s]--; st.swapped[s] = true; st.hand[s] = []; deal(st, s); say(st, `${st.p[s].name} pays a point for a new hand`); return; }
    if (t !== 'play' || !Array.isArray(a.cards) || a.cards.length !== st.prompt.n || new Set(a.cards).size !== a.cards.length || a.cards.some(i => !Number.isInteger(i) || !st.hand[s][i])) fail(`Pick ${st.prompt.n === 2 ? 'two cards' : 'a card'}`);
    const out = a.cards.map((i, k) => { const c = st.hand[s][i]; if (c.k !== 'w') return { ...c }; const text = tidy(a.texts?.[k]); if (text.length < 1) fail('Write something on the blank card'); return { k: 'w', t: text }; });
    out.forEach(c => { const i = DECKS.a[c.k]?.indexOf(c.t); if (i >= 0) used('a' + c.k + i); }); st.hand[s] = st.hand[s].filter((_, i) => !a.cards.includes(i)); return put(st, s, out);
  }
  if (st.phase === 'judge') {
    if (s !== st.judge) fail('The judge is deciding'); const i = a.i; if (!Number.isInteger(i) || i < 0 || i >= st.order.length) fail('Pick a card');
    if (t === 'flip') { if (st.flipped[i]) fail('Already turned over'); st.flipped[i] = true; clock(st, st.timer * 1.5); return; }
    if (t !== 'pick') fail('Not now'); if (st.flipped.some(f => !f)) fail('Turn them all over first'); return award(st, [st.order[i]]);
  }
  if (st.phase === 'vote') { if (st.votes[s] !== null) fail('You already voted'); const i = a.i; if (t !== 'vote' || !Number.isInteger(i) || i < 0 || i >= st.order.length) fail('Pick a card'); if (st.order[i] === s) fail("You can't vote for yourself"); st.votes[s] = st.order[i]; if (st.votes.every(v => v !== null)) count(st); return; }
  if (st.phase === 'win' && t === 'next') return round(st); fail('Not now');
}
// a player who walked away doesn't hold up the table
function tick(st, now) {
  if (st.done || !st.timer || !st.endsAt || now < st.endsAt) return false;
  if (st.phase === 'play') { for (const s of waiting(st)) { const i = st.hand[s].map((c, i) => c.k === 'w' ? -1 : i).filter(i => i >= 0), pick = shuffle(i).slice(0, st.prompt.n); say(st, `Time's up: the goose plays for ${st.p[s].name}`); act(st, s, { type: 'play', cards: pick }); } }
  else if (st.phase === 'judge') { st.flipped = st.flipped.map(() => true); award(st, [st.order[rnd(st.order.length)]]); }
  else if (st.phase === 'vote') { st.votes = st.votes.map(v => v === null ? -1 : v); if (st.votes.every(v => v < 0)) award(st, [st.order[rnd(st.order.length)]]); else count(st); }
  else round(st); return true;
}
function view(st, s) {
  const { deck, own, ...v } = st, show = st.phase === 'win'; return { ...v, now: Date.now(), hand: st.hand.map((h, i) => i === s ? h : h.length), played: st.plays.map(Boolean), voted: st.votes.map(x => x !== null), votes: show ? st.votes : st.votes.map((x, i) => i === s ? x : null),
    plays: st.plays.map((x, i) => i === s || show ? x : null), order: show ? st.order : [], table: st.phase === 'play' ? [] : st.order.map((o, i) => st.flipped[i] || show ? { c: st.plays[o], mine: o === s } : null) };
}
function bot(st, s) {
  if (st.phase === 'play') { const ok = st.hand[s].map((c, i) => c.k === 'w' ? -1 : i).filter(i => i >= 0), rude = st.prompt.k === 'd', w = i => Math.random() + (rude === (st.hand[s][i].k === 'd') ? 0.25 : 0) + (st.hand[s][i].k === 'o' ? 0.2 : 0); return { type: 'play', cards: ok.map(i => [i, w(i)]).sort((a, b) => b[1] - a[1]).slice(0, st.prompt.n).map(x => x[0]) }; }
  if (st.phase === 'judge') { const f = st.flipped.findIndex(x => !x); return f >= 0 ? { type: 'flip', i: f } : { type: 'pick', i: rnd(st.order.length) }; }
  if (st.phase === 'vote') { const o = st.order.map((x, i) => x === s ? -1 : i).filter(i => i >= 0); return { type: 'vote', i: o[rnd(o.length)] }; } return { type: 'next' };
}

// ---------- the screen ----------
const cap = t => t.replace(/^(["“]?)(\p{L})/u, (_, q, c) => q + c.toUpperCase()), SOUNDS = ['goose-honk1', 'goose-honk2', 'goose-laugh'];
// the prompt with answers dropped into its holes (or empty holes)
function filled(prompt, cards) {
  const parts = prompt.t.split('___'), out = []; if (parts.length === 1) return [prompt.t, cards ? [' ', h('b', { class: 'gs-fill' }, cap(cards[0].t) + (/[.!?]$/.test(cards[0].t) ? '' : '.'))] : h('span', { class: 'gs-hole' })].flat();
  parts.forEach((x, i) => { out.push(x); if (i < parts.length - 1) { const c = cards?.[Math.min(i, cards.length - 1)]; out.push(c ? h('b', { class: 'gs-fill' }, /(^|[.!?]["”]?\s+["“]?|^["“])$/.test(parts.slice(0, i + 1).join('x')) ? cap(c.t) : c.t) : h('span', { class: 'gs-hole' })); } }); return out;
}
const TAG = { c: '', d: 'dirty', o: 'own', w: 'own' };
function render(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store.gs ||= { pick: [], text: {} }), key = `${st.n}:${st.phase}:${me}`; if (S.key !== key) { if (!S.key) preloadSounds(SOUNDS); S.key = key; S.pick = []; S.sel = null; S.prev = null; if (st.phase === 'play') S.text = {}; }
  const hand = st.hand[me], judge = st.judge === me, nm = s => s === me ? 'You' : st.p[s].name, acting = turn({ ...st, plays: st.played, votes: st.votes.map((v, i) => st.voted[i] ? 1 : null) }).includes(me), send = a => { S.pick = []; S.sel = null; ctx.send(a); }, re = () => ctx.rerender(), play = st.phase === 'play';
  let msg; const wait = play ? st.played.map((x, i) => !x && i !== st.judge ? i : -1).filter(i => i >= 0) : st.voted.map((x, i) => x ? -1 : i).filter(i => i >= 0), names = l => l.length > 2 ? `${l.length} players` : l.map(nm).join(' and ');
  if (st.done) msg = [].concat(st.done.w).includes(me) ? 'You win. The goose is furious.' : `${[].concat(st.done.w).map(nm).join(' and ')} ${[].concat(st.done.w).length > 1 ? 'win' : 'wins'}`;
  else if (play) msg = judge ? `You're the judge. Waiting for ${names(wait)}` : acting ? (st.prompt.n === 2 ? 'Pick two cards, in order' : 'Pick your answer') : `Waiting for ${names(wait)}`;
  else if (st.phase === 'judge') msg = judge ? (st.flipped.some(f => !f) ? 'Tap the cards to turn them over' : 'Pick the funniest') : `${st.p[st.judge].name} is judging`;
  else if (st.phase === 'vote') msg = acting ? 'Vote for the funniest' : `Waiting for ${names(wait)}`; else msg = `${st.win.map(nm).join(' and ')} ${st.win.length > 1 ? 'tie' : st.win[0] === me ? 'win' : 'wins'} the round`;
  const card = (c, props = {}, ...kids) => h(props.onclick ? 'button' : 'div', { ...props, class: `gs-card ${TAG[c.k]} ${props.class || ''}` }, ...kids);
  // the prompt shows the answer you are trying on, or the winner's
  const own = play && S.pick.length ? S.pick.map(i => hand[i].k === 'w' ? { k: 'w', t: S.text[i] || '…' } : hand[i]) : play && st.plays[me] ? st.plays[me] : st.phase === 'win' ? st.plays[st.win[0]] : S.sel != null && st.table[S.sel] ? st.table[S.sel].c : null;
  const prompt = h('div', { class: `gs-prompt ${st.prompt.k === 'd' ? 'dirty' : ''}`, 'data-k': `gsp-${st.n}` }, h('div', { class: 'gs-text' }, filled(st.prompt, own)), h('div', { class: 'gs-foot' }, h('span', null, st.prompt.k === 'o' ? 'Your card' : { c: 'Clean', d: 'Dirty' }[st.prompt.k]), st.prompt.n === 2 ? h('span', null, 'Pick 2') : null));
  const timer = h('span', { class: 'gs-timer' }), scores = h('div', { class: 'gs-scores' }, st.p.map((p, i) => h('div', { class: 'gs-sc' + (i === st.judge ? ' judge' : '') + (st.win?.includes(i) ? ' won' : ''), style: { borderColor: COLORS[i] } }, h('span', null, nm(i)), h('b', { 'data-k': `gss-${i}`, 'data-v': st.score[i] }, String(st.score[i])), h('small', null, i === st.judge ? 'judge' : play ? (st.played[i] ? 'ready' : '…') : st.phase === 'vote' ? (st.voted[i] ? 'voted' : '…') : ''))));
  let body, bar = null;
  if (play && !judge && !st.plays[me]) {
    body = h('div', { class: 'gs-hand' }, hand.map((c, i) => { const at = S.pick.indexOf(i); return card(c, { class: (at >= 0 ? 'on ' : '') + 'mine', 'aria-pressed': String(at >= 0), 'data-k': `gsh-${st.n}-${i}`, onclick: () => { if (at >= 0) S.pick.splice(at, 1); else { if (S.pick.length >= st.prompt.n) S.pick.pop(); S.pick.push(i); if (c.k === 'w') write(i); } re(); } }, h('span', null, c.k === 'w' ? S.text[i] || 'Write your own' : cap(c.t)), at >= 0 && st.prompt.n === 2 ? h('i', { class: 'gs-num' }, String(at + 1)) : null); }));
    const write = i => { const inp = h('textarea', { class: 'inp', rows: 3, maxlength: MAXTEXT, placeholder: 'Something you will regret', value: S.text[i] || '' }); modal('Write your own', inp, [['Cancel', () => { if (!S.text[i]) { S.pick = S.pick.filter(x => x !== i); re(); } }], ['Done', () => { S.text[i] = tidy(inp.value); if (!S.text[i]) S.pick = S.pick.filter(x => x !== i); re(); }, 'primary']]); setTimeout(() => inp.focus(), 50); };
    const w = S.pick.find(i => hand[i].k === 'w'); bar = [btn('New hand (−1 point)', () => { S.text = {}; send({ type: 'swap' }); }, 'ghost', st.score[me] < 1 || st.swapped[me]), w != null ? btn('Edit', () => write(w)) : null, btn(st.prompt.n === 2 ? 'Play them' : 'Play it', () => send({ type: 'play', cards: S.pick.slice(), texts: S.pick.map(i => S.text[i] || '') }), 'primary', S.pick.length !== st.prompt.n || S.pick.some(i => hand[i].k === 'w' && !S.text[i]))];
  } else if (play) body = h('div', { class: 'gs-wait' }, h('img', { src: asset('assets/goose/judge.webp'), alt: '' }), h('p', null, judge ? 'Read the prompt out loud while they pick.' : 'Your answer is in. Look innocent.'));
  else { const can = st.phase === 'judge' ? judge : st.phase === 'vote' && acting;
    body = h('div', { class: 'gs-table' }, st.table.map((t, i) => { const won = st.phase === 'win' && st.win.includes(st.order[i]), by = st.phase === 'win' ? st.order[i] : -1;
      if (!t) return h('button', { class: `gs-card back ${st.deckName === 'clean' ? '' : 'dirty'}`, 'data-k': `gst-${st.n}-${i}`, 'data-v': 'b', 'data-flip': 1, disabled: can ? null : '', 'aria-label': 'Turn over', onclick: () => send({ type: 'flip', i }) }, h('img', { src: asset(`assets/goose/${st.deckName === 'clean' ? 'clean' : 'dirty'}.webp`), alt: '' }));
      const ok = can && !(st.phase === 'judge' && st.flipped.some(f => !f)) && !(st.phase === 'vote' && t.mine); return h('button', { class: `gs-card answer ${TAG[t.c[0].k]} ${won ? 'won' : ''} ${S.sel === i ? 'on' : ''}`, 'data-k': `gst-${st.n}-${i}`, 'data-v': 'f', 'data-flip': 1, onclick: () => { S.sel = S.sel === i ? null : i; re(); } }, t.c.map((c, k) => h('span', null, t.c.length > 1 ? `${k + 1}. ` : '', cap(c.t))), by >= 0 ? h('small', { style: { color: COLORS[by] } }, `${nm(by)}${st.mode === 'vote' ? ` · ${st.votes.filter(v => v === by).length} vote${st.votes.filter(v => v === by).length === 1 ? '' : 's'}` : ''}`) : t.mine ? h('small', null, 'yours') : null, ok && S.sel === i ? h('i', { class: 'gs-num' }, '✓') : null); }));
    if (can && !st.flipped.some(f => !f)) bar = [btn(st.phase === 'vote' ? 'Vote for it' : 'This one wins', () => send({ type: st.phase === 'vote' ? 'vote' : 'pick', i: S.sel }), 'primary', S.sel == null || (st.phase === 'vote' && st.table[S.sel]?.mine))];
    if (st.phase === 'win' && !st.done) bar = [btn('Next round', () => send({ type: 'next' }), 'primary')]; }
  el.append(h('div', { class: 'gs' }, scores, prompt, h('div', { class: 'gs-line' }, h('div', { class: 'status' }, msg), timer), body, bar ? h('div', { class: 'gs-bar' }, bar) : null, logEl(st.log)));
  clearInterval(ctx.store.iv); if (st.endsAt) { const skew = Date.now() - st.now, show = () => { if (!timer.isConnected && S.shown === key) return clearInterval(ctx.store.iv); const s = Math.max(0, Math.ceil((st.endsAt + skew - Date.now()) / 1000)); timer.textContent = `${s}s`; timer.classList.toggle('low', s <= 10); }; show(); ctx.store.iv = setInterval(show, 500); }
  if (S.shown !== key) { const first = S.shown == null; S.shown = key; if (!first && st.phase === 'win') { playSound('goose-laugh', { vol: 0.5 }) || sfx('taskdone'); buzz(30); } if (!first && st.phase === 'play') playSound(Math.random() < 0.5 ? 'goose-honk1' : 'goose-honk2', { vol: 0.4 }) || sfx('card'); }
}

export default {
  meta: { id: 'goose', name: 'Blame the Goose', min: 3, max: 6, wide: true, hidden: true, botDelay: 1100,
    blurb: 'Fill in the blank, badly. Clean or dirty deck, and add your own cards.',
    rules: 'Everyone gets a prompt with a blank in it and a hand of eight answers. Play the one you think is <b>funniest</b>. Some prompts take two cards, in order.<br><br><b>Judge:</b> one player sits out each round, turns the answers over and picks the winner. Nobody sees who played what until then. <b>Everyone votes:</b> no judge, and you can\'t vote for yourself; a tie gives everyone in it a point.<br><br><b>Write your own</b> cards are blank: type whatever you like. Hate your hand? A new one costs a point, once a round.<br><br><b>Your cards:</b> in the lobby, one a line. A line with ___ in it (or a question) becomes a prompt; anything else becomes an answer. They stay on this device for next time.<br><br><b>Dirty</b> is for adults. <b>Mix</b> shuffles both decks together.',
    options: [{ key: 'deck', label: 'Deck', def: 'clean', choices: [['Safe for work', 'clean'], ['Dirty (18+)', 'dirty'], ['Mix (18+)', 'mix']] }, { key: 'mode', label: 'Who picks', def: 'judge', choices: [['A judge', 'judge'], ['Everyone votes', 'vote']] }, { key: 'goal', label: 'Points to win', def: 5, choices: [['3', 3], ['5', 5], ['8', 8]] }, { key: 'write', label: 'Write-your-own cards', def: 'few', choices: [['None', 'none'], ['A few', 'few'], ['Lots', 'lots']] }, { key: 'timer', label: 'Timer (online)', def: 90, choices: [['Off', 0], ['60 s', 60], ['90 s', 90]] },
      { key: 'custom', label: 'Your own cards, one a line', text: true, keep: true, rows: 4, max: 12000, def: '', placeholder: 'The forklift is missing. So is ___.\nthe guy who never refuels it' }] },
  setup, turn, act, tick, view, bot, render,
};
