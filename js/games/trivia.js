import { h, btn, scoreStrip, COLORS } from '../ui.js';
import { fail, say, shuffle, rnd, humanSeats } from '../engine.js';
import { QUESTIONS as BASE } from './trivia-data.js';
import { MORE } from './trivia-more.js';
const seen = new Set(BASE.map(q => q[1] + q[2]));
const QUESTIONS = [...BASE, ...MORE.filter(q => !seen.has(q[1] + q[2]))];
const CATS = { all: null, geo: ['Geography'], hist: ['History'], sci: ['Science', 'Nature', 'Tech', 'Math'], pop: ['Pop Culture'], sport: ['Sports'], food: ['Food', 'Words'] };

const ANSWER_MS = 20000, REVEAL_MS = 4500;

function ask(st, now) {
  const [cat, q, right, ...wrong] = QUESTIONS[st.order[st.qn]];
  const opts = shuffle([right, ...wrong]);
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
  meta: { levels: true, id: 'trivia', name: 'Trivia', min: 1, max: 6, hidden: true, botDelay: 3500, blurb: '12 quick questions. Right answers score, faster ones score more.',
    rules: 'Everyone answers the same multiple-choice question at once. A correct answer is worth 100, plus up to 100 more for speed when playing online. Bots know about 60% of the answers. On one device, players answer in turn without peeking. Pick a category and 12 or 20 questions in the options.',
    options: [{ key: 'cat', label: 'Category', def: 'all', choices: [['Everything', 'all'], ['Geography', 'geo'], ['History', 'hist'], ['Science & tech', 'sci'], ['Pop culture', 'pop'], ['Sports', 'sport'], ['Food & words', 'food']] },
      { key: 'n', label: 'Questions', def: 12, choices: [['12', 12], ['20', 20]] }] },
  setup(p, opts) {
    const want = CATS[opts.cat] || null, rounds = opts.n || 12;
    const pool = QUESTIONS.map((q, i) => !want || want.includes(q[0]) ? i : -1).filter(i => i >= 0);
    const st = { p, rounds: Math.min(rounds, pool.length), scores: p.map(() => 0), qn: 0, order: shuffle(pool).slice(0, rounds), log: [], done: null, timed: !opts.local };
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
    el.append(h('div', { class: 'muted center small' }, `Question ${st.q.n}/${st.rounds} · ${st.q.cat}`), bar);
    el.append(h('div', { class: 'tq' }, st.q.q));
    const mine = st.answers[me];
    el.append(h('div', { class: 'topts' }, st.q.opts.map((o, i) => {
      let cls = 'topt';
      if (st.phase === 'reveal') cls += i === st.correct ? ' right' : mine?.choice === i ? ' wrong' : ' dimmed';
      else if (mine?.choice === i) cls += ' picked';
      const who = st.phase === 'reveal' ? st.p.map((p, s) => st.answers[s]?.choice === i ? h('b', { style: { color: COLORS[s] } }, '●') : null) : null;
      return h('button', { 'data-k': `t-${st.q.n}-${i}`, 'data-v': cls, class: cls, disabled: st.phase !== 'ask' || !!mine, onclick: () => ctx.send({ choice: i }) }, o, who ? h('span', { class: 'who' }, who) : null);
    })));
    if (st.phase === 'ask') el.append(h('div', { class: 'center muted' }, mine ? 'Locked in. Waiting for the others…' : 'Pick an answer!'));
    if (st.phase === 'reveal') {
      el.append(h('div', { class: 'center' }, st.p.map((p, i) => h('span', { class: 'chip', style: { borderColor: COLORS[i], margin: '2px' } }, `${p.name} +${st.gained[i]}`))));
      if (!st.timed) el.append(h('div', { class: 'row center' }, btn('Next question', () => ctx.send({ type: 'next' }), 'primary')));
    }
  }
};
