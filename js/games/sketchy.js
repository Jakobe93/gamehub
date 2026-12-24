import { h, btn, scoreStrip, COLORS } from '../ui.js';
import { fail, say, shuffle } from '../engine.js';
import { LIST, CATS } from './sketchy-words.js';

const CAT_OF = new Map(LIST.map(x => [x[0], x[1]]));

// this device remembers the words it has offered, so games keep bringing new ones
const KEY = 'gn.sketchy.seen'; let seen = new Set(); try { seen = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { }
const remember = ws => { ws.forEach(w => seen.add(w)); if (seen.size > LIST.length * 0.7) seen = new Set([...seen].slice(-500)); try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch { } };
// three to choose from: an easy, a middling and a hard one where the categories have them, and one of the table's own in a mix
function offer(st) {
  const fresh = (a, f = x => x) => { const n = a.filter(x => !st.used.includes(f(x))); return n.length ? n : a; };
  if (st.list === 'only') return shuffle((st.mine.filter(w => !st.used.includes(w)).length >= 3 ? st.mine.filter(w => !st.used.includes(w)) : st.mine).slice()).slice(0, 3);
  const pool = LIST.filter(x => !st.cats.length || st.cats.includes(x[1])), out = [];
  for (const d of [0, 1, 2, 1, 2, 2, 0]) { if (out.length === 3) break; const left = fresh(pool.filter(x => x[2] === d && !out.includes(x[0])), x => x[0]), unseen = left.filter(x => !seen.has(x[0])), from = unseen.length ? unseen : left; if (from.length) out.push(from[Math.floor(Math.random() * from.length)][0]); }
  if (st.list === 'mix' && st.mine.length) { const m = fresh(st.mine); out[1] = m[Math.floor(Math.random() * m.length)]; }
  remember(out.filter(w => CAT_OF.has(w))); return shuffle([...new Set(out)]);
}

const DRAW_MS = 80000, CHOOSE_MS = 15000, REVEAL_MS = 5000;
const norm = s => String(s).toLowerCase().replace(/[^a-z]/g, '');
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }

function startTurn(st, now) {
  st.phase = 'choose'; st.choices = offer(st); st.used.push(...st.choices);
  st.word = null; st.ink = []; st.correct = []; st.hints = 0; st.endsAt = st.timed ? now + CHOOSE_MS : 0; st.chat = st.chat.slice(-30);
}
function endTurn(st, now) {
  st.phase = 'reveal'; st.endsAt = now + REVEAL_MS;
  st.chat.push({ sys: true, text: `The word was "${st.word}"` });
}
function advance(st, now) {
  st.turnNo++;
  if (st.turnNo >= st.p.length * st.rounds) {
    const best = Math.max(...st.scores);
    st.done = { w: st.scores.map((s, i) => s === best ? i : -1).filter(i => i >= 0) };
    say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!`);
    return;
  }
  st.drawer = st.turnNo % st.p.length;
  startTurn(st, now);
}
const hintWord = st => st.word.split('').map((ch, i) => ch === ' ' || ch === '-' ? ch : st.revealIdx.slice(0, st.hints).includes(i) ? ch : '_').join('\u00a0').replace(/\u00a0 \u00a0/g, '   ');   // a word stays on one line, with a clear gap to the next

// Flood fill from (x, y) with colour c, matching pixels close to the start colour (strokes are antialiased)
function flood(g, W, H, x, y, c) {
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const hex = c.replace('#', ''), R = parseInt(hex.slice(0, 2), 16), G = parseInt(hex.slice(2, 4), 16), B = parseInt(hex.slice(4, 6), 16);
  const at = (x + y * W) * 4, r0 = d[at], g0 = d[at + 1], b0 = d[at + 2];
  if (Math.abs(r0 - R) + Math.abs(g0 - G) + Math.abs(b0 - B) < 12) return;
  const near = i => Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) < 90;
  const seen = new Uint8Array(W * H), stack = [x + y * W];
  while (stack.length) {
    const p = stack.pop(); if (seen[p]) continue;
    const py = (p / W) | 0; let lx = p - py * W, rx = lx;
    while (lx > 0 && !seen[lx - 1 + py * W] && near((lx - 1 + py * W) * 4)) lx--;
    while (rx < W - 1 && !seen[rx + 1 + py * W] && near((rx + 1 + py * W) * 4)) rx++;
    for (let k = lx; k <= rx; k++) {
      const q = k + py * W; seen[q] = 1; const i = q * 4; d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255;
      if (py > 0 && !seen[q - W] && near((q - W) * 4)) stack.push(q - W);
      if (py < H - 1 && !seen[q + W] && near((q + W) * 4)) stack.push(q + W);
    }
  }
  g.putImageData(img, 0, 0);
}

export default {
  meta: { id: 'sketchy', name: 'Sketchy', min: 2, max: 6, bots: false, hidden: true, blurb: 'Draw it, guess it. Fastest guess scores most.',
    rules: 'Players take turns drawing. The drawer picks one of three words and has 80 seconds to draw it, and everyone else types guesses. Faster correct guesses score more, and the drawer scores for each player who gets it. Everyone sees the category, and letter hints appear as time runs down.<br><br>There are thousands of words in fourteen <b>categories</b>: pick the ones you want, or leave it on everything. The three on offer are usually an easy one, a trickier one and a hard one.<br><br><b>On one device:</b> the drawer peeks at the word, draws, and everyone shouts guesses. The drawer taps whoever got it first.<br><br>Add your own words in the options (inside jokes welcome), mixed in with ours or on their own.',
    options: [{ key: 'cats', label: 'Categories', multi: true, def: [], choices: Object.entries(CATS).map(([k, n]) => [n, k]) }, { key: 'list', label: 'Words', def: 'builtin', choices: [['Ours', 'builtin'], ['Ours + yours', 'mix'], ['Only yours', 'only']] },
      { key: 'custom', label: 'Your words, separated by commas', text: true, def: '', placeholder: 'the boss, karaoke, grandma\'s couch' }] },
  setup(p, opts) {
    const mine = [...new Set(String(opts.custom || '').split(/[,\n]/).map(w => w.trim().toLowerCase().replace(/[^a-z' -]/g, '').slice(0, 24)).filter(w => w.length >= 2))].slice(0, 300);
    const list = opts.list === 'only' && mine.length >= 3 ? 'only' : opts.list === 'mix' || opts.list === 'only' ? 'mix' : 'builtin', cats = (Array.isArray(opts.cats) ? opts.cats : []).filter(c => CATS[c]);
    const st = { p, list, mine, cats, scores: p.map(() => 0), rounds: p.length >= 4 ? 2 : 3, turnNo: 0, drawer: 0, used: [], chat: [], log: [], done: null, timed: !opts.local, local: !!opts.local };
    startTurn(st, Date.now());
    return st;
  },
  view(st, seat) {
    const v = { ...st, now: Date.now() };
    const canSee = seat === st.drawer || st.phase === 'reveal' || st.correct.includes(seat) || st.done;
    if (!canSee) { v.word = st.word ? hintWord(st) : null; v.choices = null; }
    if (seat !== st.drawer) v.choices = null;
    v.cat = st.word && CAT_OF.has(st.word) ? CATS[CAT_OF.get(st.word)] : null; v.revealIdx = v.used = v.mine = null;
    return v;
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'reveal') return st.local ? [st.drawer] : [];
    return [st.drawer];
  },
  ink(st, seat, d) {
    if (seat !== st.drawer || st.phase !== 'draw' || !d) return false;
    if (d.clear) st.ink = [];
    else if (d.undo) { const id = st.ink.at(-1)?.id; if (id == null) st.ink.pop(); else while (st.ink.length && st.ink.at(-1).id === id) st.ink.pop(); }
    else if (Array.isArray(d.fill)) st.ink.push({ id: +d.id || 0, c: String(d.c).slice(0, 9), fill: [+d.fill[0] || 0, +d.fill[1] || 0] });
    else if (Array.isArray(d.pts) && d.pts.length < 400) st.ink.push({ id: +d.id || 0, c: String(d.c).slice(0, 9), w: Math.min(40, +d.w || 4), pts: d.pts.map(p => [+p[0] || 0, +p[1] || 0]) });
    else return false;
    return true;
  },
  tick(st, now) {
    if (st.done || !st.endsAt) return false;
    if (st.phase === 'draw' && st.timed) {
      const left = (st.endsAt - now) / DRAW_MS;
      const want = left < 0.25 ? 2 : left < 0.5 ? 1 : 0;
      if (want > st.hints && st.word.replace(/[ -]/g, '').length > 3) { st.hints = want; return true; }
    }
    if (now < st.endsAt) return false;
    if (st.phase === 'choose') { pick(st, st.choices[0], now); return true; }
    if (st.phase === 'draw') { endTurn(st, now); return true; }
    if (st.phase === 'reveal') { advance(st, now); return true; }
    return false;
  },
  act(st, seat, a) {
    const now = Date.now();
    if (st.done) fail('Game over');
    if (a.type === 'choose') { if (seat !== st.drawer || st.phase !== 'choose') fail('Not your pick'); if (!st.choices.includes(a.word)) fail('Pick one of the words'); pick(st, a.word, now); return; }
    if (a.type === 'guess') {
      if (st.phase !== 'draw') fail('Not guessing right now');
      if (seat === st.drawer) fail('You\'re drawing!');
      const text = String(a.text || '').slice(0, 40).trim(); if (!text) return;
      if (st.correct.includes(seat)) fail('You already got it');
      if (norm(text) === norm(st.word)) { award(st, seat, now); return; }
      const close = norm(st.word).length > 3 && lev(norm(text), norm(st.word)) <= 1;
      st.chat.push({ seat, text, close });
      return;
    }
    if (a.type === 'award') { if (seat !== st.drawer || st.phase !== 'draw') fail('Only the drawer can award'); if (a.seat === st.drawer || st.correct.includes(a.seat)) fail('Already scored'); award(st, a.seat, now); return; }
    if (a.type === 'skip') { if (seat !== st.drawer || st.phase !== 'draw') fail('Only the drawer can end the turn'); endTurn(st, now); return; }
    if (a.type === 'next') { if (st.phase !== 'reveal') fail('Not yet'); advance(st, now); return; }
    fail('Unknown action');
  },
  bot: () => ({ type: 'skip' }),
  render(el, st, ctx) {
    const me = ctx.seat, drawing = me === st.drawer && !st.done;
    if (ctx.store.iv) clearInterval(ctx.store.iv);
    const skew = Date.now() - st.now; // host clock → my clock
    el.append(scoreStrip(st.p, st.scores, st.done ? st.done.w : [st.drawer], (v, i) => `${v}${st.correct.includes(i) ? ' ✓' : ''}${i === st.drawer ? ' · drawing' : ''}`));
    const timer = h('span', { class: 'timer' });
    const tickUI = () => { if (!st.endsAt) { timer.textContent = ''; return; } const s = Math.max(0, Math.ceil((st.endsAt + skew - Date.now()) / 1000)); timer.textContent = `⏱ ${s}s`; };
    tickUI(); ctx.store.iv = setInterval(tickUI, 250);
    let top;
    if (st.done) top = `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!`;
    else if (st.phase === 'choose') top = drawing ? 'Pick a word to draw' : `${st.p[st.drawer].name} is choosing a word…`;
    else if (st.phase === 'reveal') top = `It was: ${st.word}`;
    else if (drawing) top = ctx.local ? null : `Draw: ${st.word}`;
    else top = st.word;
    const head = h('div', { class: 'status sk-word' }, top, ' ', timer);
    if (drawing && st.phase === 'draw' && ctx.local) head.prepend(btn(ctx.store.peek ? `Word: ${st.word}` : 'Peek at word', () => { ctx.store.peek = !ctx.store.peek; ctx.rerender(); }, 'small'));
    el.append(head);
    el.append(h('div', { class: 'muted center small' }, `Round ${Math.min(st.rounds, Math.floor(st.turnNo / st.p.length) + 1)}/${st.rounds}${st.cat && (st.phase !== 'choose') ? ` · ${st.cat}` : ''}`));
    if (st.phase === 'choose' && drawing) { el.append(h('div', { class: 'row center' }, (st.choices || []).map(w => btn(w, () => ctx.send({ type: 'choose', word: w }), 'big sk-note')))); return; }
    // canvas: one element per turn so a re-render never interrupts a stroke
    const W = 800, H = 600, S = ctx.store;
    S.canDraw = drawing && st.phase === 'draw';
    const tool = S.tool ||= { c: '#111111', w: 4 };
    if (S.cvTurn !== st.turnNo || !S.cv) {
      S.cvTurn = st.turnNo;
      const cv = S.cv = h('canvas', { width: W, height: H, class: 'sk-canvas' });
      const g = cv.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
      let cur = null, lastSend = 0;
      const pos = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
      const flush = final => { if (!cur) return; S.send({ id: cur.id, c: cur.c, w: cur.w, pts: cur.pts }); cur = final ? null : { ...cur, pts: [cur.pts[cur.pts.length - 1]] }; };
      cv.addEventListener('pointerdown', e => {
        if (!S.canDraw) return; e.preventDefault();
        const id = Date.now() % 1e9 + Math.random();
        if (tool.fill) { S.send({ id, c: tool.c, fill: pos(e) }); return; }
        cv.setPointerCapture(e.pointerId); cur = { id, c: tool.c, w: tool.w, pts: [pos(e)] };
      });
      cv.addEventListener('pointermove', e => {
        if (!cur || !S.canDraw) return;
        const p = pos(e); cur.pts.push(p); const k = cur.pts.length;
        g.strokeStyle = cur.c; g.lineWidth = cur.w * (W / 400); g.beginPath(); g.moveTo(cur.pts[k - 2][0] * W, cur.pts[k - 2][1] * H); g.lineTo(p[0] * W, p[1] * H); g.stroke();
        if (Date.now() - lastSend > 60) { lastSend = Date.now(); flush(false); }
      });
      cv.addEventListener('pointerup', () => flush(true)); cv.addEventListener('pointercancel', () => flush(true));
      S.paint = ink => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); ink.forEach(s => { if (s.fill) { flood(g, W, H, Math.floor(s.fill[0] * (W - 1)), Math.floor(s.fill[1] * (H - 1)), s.c); return; } g.strokeStyle = s.c; g.lineWidth = s.w * (W / 400); g.beginPath(); s.pts.forEach(([x, y], k) => k ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)); if (s.pts.length === 1) g.lineTo(s.pts[0][0] * W + 0.1, s.pts[0][1] * H); g.stroke(); }); };
    }
    S.send = d => ctx.ink(d);
    S.ink = st.ink.slice(); S.paint(S.ink);
    ctx.onInk(d => { if (d.clear) S.ink = []; else if (d.undo) { const id = S.ink.at(-1)?.id; if (id == null) S.ink.pop(); else while (S.ink.length && S.ink.at(-1).id === id) S.ink.pop(); } else S.ink.push(d); S.paint(S.ink); });
    S.cv.classList.toggle('live', S.canDraw);
    el.append(h('div', { class: 'sk-book' }, S.cv));
    if (S.canDraw) {
      const pal = ['#111111', '#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#8b5a2b', '#9ca3af', '#ffffff'];
      el.append(h('div', { class: 'sk-tools' }, pal.map(c => h('button', { class: 'sw' + (tool.c === c ? ' on' : ''), style: { background: c }, onclick: () => { tool.c = c; ctx.rerender(); } })),
        [3, 8, 18].map(w => h('button', { class: 'sz' + (!tool.fill && tool.w === w ? ' on' : ''), onclick: () => { tool.w = w; tool.fill = false; ctx.rerender(); } }, h('i', { style: { width: w + 'px', height: w + 'px' } }))),
        btn('Fill', () => { tool.fill = !tool.fill; ctx.rerender(); }, 'small' + (tool.fill ? ' on' : '')),
        btn('Undo', () => ctx.ink({ undo: true }), 'small'),
        btn('Clear', () => ctx.ink({ clear: true }), 'small')));
      const row = h('div', { class: 'row center' });
      if (ctx.local) { row.append(h('span', { class: 'muted small' }, 'Who guessed it?')); st.p.forEach((p, i) => { if (i !== me && !st.correct.includes(i)) row.append(btn(`${p.name} got it`, () => ctx.send({ type: 'award', seat: i }), 'small primary')); }); }
      row.append(btn('End turn', () => ctx.send({ type: 'skip' }), 'ghost small'));
      el.append(row);
    }
    if (st.phase === 'reveal' && ctx.local && drawing) el.append(h('div', { class: 'row center' }, btn('Next drawer', () => ctx.send({ type: 'next' }), 'primary')));
    // guesses / chat
    if (!ctx.local) {
      const chat = h('div', { class: 'sk-chat' }, st.chat.slice(-8).map((m, n, arr) => h('div', { 'data-k': `chat-${st.chat.length - arr.length + n}-${st.turnNo}`, class: m.sys ? 'sys' : m.ok ? 'ok' : '' },
        m.sys ? m.text : h('span', null, h('b', { style: { color: COLORS[m.seat] } }, st.p[m.seat].name + ': '), m.ok ? 'guessed it ✓' : m.text, m.close && m.seat === me ? h('em', { class: 'close' }, ' (so close!)') : ''))));
      el.append(chat);
      if (!drawing && st.phase === 'draw' && !st.correct.includes(me)) {
        const inp = h('input', { class: 'inp', placeholder: 'Type your guess…', autocomplete: 'off', maxlength: 40 });
        const go = () => { const v = inp.value.trim(); if (v) { ctx.send({ type: 'guess', text: v }); ctx.store.focus = true; } inp.value = ''; };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        el.append(h('div', { class: 'join-row' }, inp, btn('Guess', go, 'primary')));
        if (ctx.store.focus) setTimeout(() => inp.focus(), 0);
      }
    }
  }
};

function pick(st, word, now) { st.word = word; st.used.push(word); st.phase = 'draw'; st.endsAt = st.timed ? now + DRAW_MS : 0; st.revealIdx = shuffle(word.split('').map((c, i) => /[a-z]/.test(c) ? i : -1).filter(i => i >= 0)); st.chat.push({ sys: true, text: `${st.p[st.drawer].name} is drawing!` }); }
function award(st, seat, now) {
  const frac = st.timed ? Math.max(0, (st.endsAt - now) / DRAW_MS) : 0.5;
  const pts = Math.round(50 + 250 * frac) + (st.correct.length === 0 ? 50 : 0);
  st.scores[seat] += pts; st.scores[st.drawer] += 60; st.correct.push(seat);
  st.chat.push({ seat, ok: true });
  if (st.correct.length >= st.p.length - 1) endTurn(st, now);
}
