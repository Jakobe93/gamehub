import { h, btn, scoreStrip, COLORS } from '../ui.js';
import { fail, say, shuffle, rnd, humanSeats } from '../engine.js';
import { QUESTIONS, CATS, wrongs } from './trivia-bank.js';

// this device remembers what has been asked, so games keep bringing new questions
const KEY = 'gn.trivia.seen', id = q => { let x = 5381; for (const c of q.q + q.a) x = (x * 33 ^ c.codePointAt(0)) >>> 0; return x.toString(36); };
let seen = new Set(); try { seen = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { }
const remember = q => { seen.add(id(q)); if (seen.size > QUESTIONS.length * 0.7) seen = new Set([...seen].slice(-800)); try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { } };
// pick n questions: spread over the categories in play, unseen first, and no more than two of the same kind ("capital of...")
function draw(cats, n) {
  const want = cats.length ? cats : CATS, piles = want.map(c => { const all = QUESTIONS.map((q, i) => i).filter(i => QUESTIONS[i].cat === c); return [...shuffle(all.filter(i => seen.has(id(QUESTIONS[i])))), ...shuffle(all.filter(i => !seen.has(id(QUESTIONS[i]))))]; });
  const out = [], fam = {}, cap = want.length === 1 ? 3 : 2; let turn = shuffle(piles.map((_, i) => i));
  for (let k = 0; out.length < n && k < 4000; k++) { const p = piles[turn[k % turn.length]]; if (!p.length) continue; const i = p.pop(), f = QUESTIONS[i].fam; if (f && (fam[f] = (fam[f] || 0) + 1) > cap && k < 2000) { p.unshift(i); continue; } out.push(i); }
  return shuffle(out);
}

const ANSWER_MS = 20000, REVEAL_MS = 4500;

function ask(st, now) {
  const Q = QUESTIONS[st.order[st.qn]] || QUESTIONS[0], { cat, q, a: right } = Q, opts = shuffle([right, ...wrongs(Q)]); remember(Q);
  st.q = { cat, q, opts, n: st.qn + 1 };
  st.correct = opts.indexOf(right);
  st.answers = st.p.map(() => null);
  st.phase = 'ask'; st.startedAt = now; st.endsAt = st.timed ? now + ANSWER_MS : 0;
}
function reveal(st, now) {
  st.phase = 'reveal'; st.endsAt = st.timed ? now + REVEAL_MS : 0;
  st.gained = st.answers.map(a => {
    if (!a || a.choice !== st.correct) return 0;
    return 100 + (st.timed ? Math.round(100 * Math.max(0, 1 - a.ms / ANSWER_MS)) : 0);
  });
  st.gained.forEach((g, i) => st.scores[i] += g);
}
function advance(st, now) {
  st.qn++;
  if (st.qn >= st.rounds) {
    const best = Math.max(...st.scores);
    st.done = { w: st.scores.map((s, i) => s === best ? i : -1).filter(i => i >= 0) };
    say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!`);
    return;
  }
  ask(st, now);
}

export default {
  meta: { levels: true, id: 'trivia', name: 'Trivia', min: 1, max: 6, hidden: true, botDelay: 3500, blurb: 'Quick questions, thousands of them. Right answers score, faster ones score more.',
    rules: 'Everyone answers the same multiple-choice question at once. A correct answer is worth 100, plus up to 100 more for speed when playing online. Bots know about 60% of the answers. On one device, players answer in turn without peeking. There are thousands of questions in ten categories: pick the ones you want, or leave it on everything.',
    options: [{ key: 'cats', label: 'Categories', multi: true, def: [], choices: CATS.map(c => [c, c]) },
      { key: 'n', label: 'Questions', def: 12, choices: [['12', 12], ['20', 20], ['30', 30]] }] },
  setup(p, opts) {
    const cats = (Array.isArray(opts.cats) ? opts.cats : []).filter(c => CATS.includes(c)), order = draw(cats, opts.n || 12);
    const st = { p, rounds: order.length, scores: p.map(() => 0), qn: 0, order, log: [], done: null, timed: !opts.local };
    ask(st, Date.now());
    return st;
  },
  view(st, seat) {
    const v = { ...st, now: Date.now(), order: null };
    if (st.phase === 'ask') { v.correct = null; v.answers = st.answers.map((a, i) => i === seat ? a : a ? { hidden: true } : null); }
    return v;
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'ask') return st.p.map((_, i) => i).filter(i => !st.answers[i]);
    return st.timed ? [] : humanSeats(st);
  },
  tick(st, now) {
    if (st.done || !st.endsAt || now < st.endsAt) return false;
    if (st.phase === 'ask') reveal(st, now); else advance(st, now);
    return true;
  },
  act(st, seat, a) {
    const now = Date.now();
    if (st.done) fail('Game over');
    if (a.type === 'next') { if (st.phase !== 'reveal') fail('Not yet'); advance(st, now); return; }
    if (st.phase !== 'ask') fail('Too late!');
    if (st.answers[seat]) fail('Already answered');
    const c = a.choice | 0; if (c < 0 || c > 3) fail('Pick an answer');
    st.answers[seat] = { choice: c, ms: now - st.startedAt };
    if (st.answers.every(Boolean)) reveal(st, now);
  },
  bot(st, seat) {
    if (st.phase === 'reveal') return { type: 'next' };
    // how often a bot knows the answer, by level (Godlike always does)
    const know = { 1: 0.15, 2: 0.45, 3: 0.6, 4: 0.8, 5: 1 }[st.p[seat].level || 2] ?? 0.6;
    return { choice: Math.random() < know ? st.correct : rnd(4) };
  },
  render(el, st, ctx) {
    const me = ctx.seat;
    if (ctx.store.iv) clearInterval(ctx.store.iv);
    el.append(scoreStrip(st.p, st.scores, [], (v, i) => `${v}${st.phase === 'ask' && st.answers[i] ? ' ✔' : ''}`));
    if (st.done) { el.append(h('div', { class: 'status' }, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!`)); return; }
    const skew = Date.now() - st.now;
    const bar = h('div', { class: 'tbar' }, h('i'));
    if (st.endsAt) {
      const total = st.phase === 'ask' ? ANSWER_MS : REVEAL_MS;
      const upd = () => { const f = Math.max(0, (st.endsAt + skew - Date.now()) / total); bar.firstChild.style.width = (f * 100) + '%'; };
      upd(); ctx.store.iv = setInterval(upd, 100);
    }
    el.append(h('div', { class: 'tcard' }, h('div', { class: 'tpic', style: { backgroundPosition: `${CATS.indexOf(st.q.cat) / (CATS.length - 1) * 100}% 38%` } }),
      h('div', { class: 'tbody' }, h('div', { class: 'tcat' }, h('b', null, st.q.cat), h('span', null, `Question ${st.q.n} of ${st.rounds}`)), h('div', { class: 'tq' }, st.q.q), bar)));
    const mine = st.answers[me];
    el.append(h('div', { class: 'topts' }, st.q.opts.map((o, i) => {
      let cls = 'topt';
      if (st.phase === 'reveal') cls += i === st.correct ? ' right' : mine?.choice === i ? ' wrong' : ' dimmed';
      else if (mine?.choice === i) cls += ' picked';
      const who = st.phase === 'reveal' ? st.p.map((p, s) => st.answers[s]?.choice === i ? h('b', { style: { color: COLORS[s] } }, '●') : null) : null;
      return h('button', { 'data-k': `t-${st.q.n}-${i}`, 'data-v': cls, class: cls, disabled: st.phase !== 'ask' || !!mine, onclick: () => ctx.send({ choice: i }) }, h('i', null, 'ABCD'[i]), h('span', null, o), who ? h('span', { class: 'who' }, who) : null);
    })));
    if (st.phase === 'ask') el.append(h('div', { class: 'center muted' }, mine ? 'Locked in. Waiting for the others…' : 'Pick an answer!'));
    if (st.phase === 'reveal') {
      el.append(h('div', { class: 'center' }, st.p.map((p, i) => h('span', { class: 'chip', style: { borderColor: COLORS[i], margin: '2px' } }, `${p.name} +${st.gained[i]}`))));
      if (!st.timed) el.append(h('div', { class: 'row center' }, btn('Next question', () => ctx.send({ type: 'next' }), 'primary')));
    }
  }
};
