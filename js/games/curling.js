// Curling: two teams, eight stones a side each end, on a real-size sheet. Everyone on a team shares its throws and can
// sweep. The room runs the ice, the guard rules and the bots; the ice itself is in curling-core.js, the screen in
// curling-view.js and curling3d.js.
import { R, HOG, BACK, NEAR_HOG, DT, PAL, SKILLS, speedOf, powerOf, stone, slide, wear, hogged, count, inHouse, broke, Brain, offPlan } from './curling-core.js';
import { mountCurling } from './curling-view.js';

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = v => typeof v === 'number' && Number.isFinite(v), rnd = n => Math.floor(Math.random() * n), far = s => Math.hypot(s.x, s.y);
export const AIM_X = 2.6;
const GUARDS = { four: { fgz: 4, tick: false }, five: { fgz: 5, tick: false }, tick: { fgz: 5, tick: true }, off: { fgz: 0, tick: false } };
// the other clubs in a tournament, and how good the opponent is in each round
const CLUBS = [['Frost Giants', 2], ['Slate Harbour', 6], ['The Hogliners', 3], ['Broom Service', 4], ['Granite Owls', 5], ['Tee Town', 7], ['Last Rock Social', 8], ['Pebble Beachers', 9], ['Hammer Time', 1]], ROUND = [2, 3, 5], ROUNDS = ['Quarter-final', 'Semi-final', 'Final'];

function setup(p, o = {}) {
  const n = p.length, mode = ['skills', 'cup'].includes(o.mode) ? o.mode : 'match', per = +o.stones === 4 ? 4 : 8, ends = [2, 4, 6, 8, 10].includes(+o.ends) ? +o.ends : 4, solo = mode === 'match' && n === 1, humans = p.filter(q => !q.bot).length, clk = mode !== 'skills' && !solo && [3, 5, 8].includes(+o.clock) ? +o.clock * 60 : 0;
  const st = { mode, n, p: p.map((q, i) => ({ name: q.name, bot: !!q.bot, lv: q.level || 2, team: mode === 'match' ? i % 2 : mode === 'cup' ? 0 : i })), solo, per, ends, rule: GUARDS[o.guards] || GUARDS.four, skins: o.scoring === 'skins', timed: !o.local && humans > 1, clk, guide: o.guide !== 'off', calls: o.calls !== 'off', wearing: o.ice === 'worn',
    t: 0, ph: 'dress', pt: 0, aim: { bx: 0, sp: 1, pw: 0 }, sw: {}, sweep: 0, msg: '', note: 0, ev: [], q: [], shot: 0, S: [], id: 1, live: null, acc: 0, k: 0, turn: 0, seat: 0, line: [[], []], score: [0, 0], thrown: [0, 0], end: 1, pot: 1, ham: 0, undo: null, done: null, one: humans === 1 };
  if (mode === 'cup') { st.p.push({ name: '', bot: true, lv: ROUND[0], team: 1 }); const clubs = [...CLUBS].sort(() => Math.random() - 0.5).slice(0, 7); st.cup = { r: 0, teams: [null, ...clubs], rounds: [[0, 1, 2, 3, 4, 5, 6, 7]], res: [] }; }
  const sides = mode === 'skills' ? n : 2; st.members = Array.from({ length: sides }, (_, t) => st.p.map((q, i) => i).filter(i => solo || st.p[i].team === t));
  st.side = st.members.map((m, t) => { const cap = m.find(i => !st.p[i].bot); return { c: t, n: '', cap: solo && t ? -1 : cap ?? -1, ok: cap == null || (solo && t > 0) }; });
  if (mode === 'match' && !solo) st.side.forEach((q, t) => { if (q.cap < 0) q.c = 1 + rnd(9); }); if (mode === 'cup') foe(st); tidy(st);
  if (o.resume && mode === 'cup') resume(st, o.resume); if (st.side.every(q => q.ok) && st.ph === 'dress') start(st); return st;
}
// two sides never wear the same colour: the later one moves on to the next free one
function tidy(st, last) { const order = st.side.map((_, t) => t).sort((a, b) => (st.side[a].cap < 0) - (st.side[b].cap < 0) || (a === last) - (b === last)), used = new Set(); for (const t of order) { const q = st.side[t]; while (used.has(q.c)) q.c = (q.c + 1) % PAL.length; used.add(q.c); } }
const name = (st, t) => st.solo ? PAL[st.side[t].c][0] : st.side[t].n || st.members[t].map(i => st.p[i].name).join(' & ');
const tell = (st, m) => { st.msg = m; st.note++; };
function start(st) {
  st.ice = st.wearing ? new Array(10).fill(0) : null; st.line = [[], []]; st.score = [0, 0]; st.pot = 1; st.end = 1; st.fin = false; st.ham = rnd(2); st.clock = st.clk ? [st.clk, st.clk] : null;
  if (st.mode === 'skills') { st.sk = { i: 0, got: st.p.map(() => []) }; skill(st, 0); } else begin(st);
}
function begin(st) { st.S = []; st.thrown = [0, 0]; st.first = 1 - st.ham; st.undo = null; tell(st, st.solo ? 'Practice: throw both colours' : `First stone: ${name(st, st.first)}. Hammer: ${name(st, st.ham)}`); ready(st); }
function ready(st) {
  st.k = st.thrown[0] + st.thrown[1]; st.turn = st.k % 2 ? 1 - st.first : st.first; const m = st.members[st.turn]; st.seat = m[st.thrown[st.turn] % m.length]; toAim(st);
}
function toAim(st) { st.ph = 'aim'; st.pt = 0; st.live = null; st.sw = {}; st.sweep = 0; st.plan = null; st.pj = null; st.rep = false; st.aim = { bx: 0, sp: st.aim.sp, pw: 0 }; }
// ---------- skills challenge ----------
function skill(st, seat) { const K = SKILLS[st.sk.i]; st.seat = seat; st.turn = 0; st.k = st.sk.i * st.n + seat; st.S = K.lay.map(([t, x, y], i) => ({ id: i + 1, t, x, y, vx: 0, vy: 0, sp: 0, a: i * 1.7 - 0.5, on: true, live: false, hit: false })); if (seat === 0) tell(st, `${K.n}. ${K.how}`); toAim(st); }
function scored(st) { const K = SKILLS[st.sk.i], v = Math.round(K.pts(st.S.map(s => s === st.live ? { ...s, id: 99 } : s))); st.sk.got[st.seat].push(v); if (v === 10) { st.q.push(['wow']); st.rep = !st.p[st.seat].bot; } tell(st, `${v === 10 ? 'Perfect! ' : ''}${v} out of 10`); }
function nextSkill(st) {
  if (st.seat + 1 < st.n) return skill(st, st.seat + 1); if (++st.sk.i < SKILLS.length) return skill(st, 0);
  st.sk.i--; const sum = st.sk.got.map(g => g.reduce((a, b) => a + b, 0)), top = Math.max(...sum); st.ph = 'done'; st.done = { w: sum.map((v, i) => i).filter(i => sum[i] === top), sum };
}
// ---------- tournament ----------
const mate = (cup, i) => { const r = cup.rounds[cup.r], k = r.indexOf(i); return r[k % 2 ? k - 1 : k + 1]; };
function foe(st) { const [n, c] = st.cup.teams[mate(st.cup, 0)]; Object.assign(st.side[1], { n, c, cap: -1, ok: true }); Object.assign(st.p[st.n], { name: n, lv: ROUND[st.cup.r] }); }
function cupNext(st, won) {   // our result, and the other games of the round played out by chance
  const C = st.cup, R0 = C.rounds[C.r], next = [], res = []; for (let i = 0; i < R0.length; i += 2) { const a = R0[i], b = R0[i + 1]; let s; if (a === 0 || b === 0) { const [x, y] = st.score; s = a === 0 ? [x, y] : [y, x]; } else { const x = 1 + rnd(8); let y = rnd(8); if (x === y) y++; s = [x, y]; } res.push(s); next.push(s[0] > s[1] ? a : b); }
  C.res.push(res); C.rounds.push(next); C.out = !won; C.r++; st.ph = 'cup'; st.pt = 0; st.saved = won && C.r < 3 ? save(st) : null;
}
const save = st => st.one ? JSON.parse(JSON.stringify({ v: 1, cup: st.cup, side: { c: st.side[0].c, n: st.side[0].n } })) : undefined;
function resume(st, d) { try { if (d.v !== 1 || !d.cup || d.cup.r > 2 || d.cup.teams.length !== 8) return; st.cup = d.cup; Object.assign(st.side[0], { c: clamp(d.side.c | 0, 0, 9), n: clean(d.side.n), ok: true }); st.ph = 'cup'; st.pt = 0; st.saved = d; foe(st); tidy(st, 1); } catch (e) { console.error(e); } }
const clean = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);

const ctxFor = (st, t) => ({ left: st.per * 2 - st.k - 1, ham: st.ham === t, last: st.end >= st.ends, diff: st.score[t] - st.score[1 - t], ends: Math.max(0, st.ends - st.end) });
function release(st, bx, v, sp) {
  st.before = st.S.map(s => ({ ...s })); const s = stone(st.mode === 'skills' ? 99 : st.id++, st.turn, clamp(bx, -AIM_X, AIM_X), clamp(v, 5, 11.2), sp < 0 ? -1 : 1); st.S.push(s); st.live = s; st.shot++; if (st.mode !== 'skills') st.thrown[st.turn]++; st.ph = 'roll'; st.pt = 0; st.acc = 0; st.sw = {}; st.sweep = 0; st.pjT = 0; st.pj = null; st.aim = { bx: s.vx / s.vy * 34.747, sp: s.sp, pw: powerOf(v) }; st.q.push(['go', r3(v)]);
}
// who may sweep right now: the thrower's side up to the tee line, the other side behind it
export const sweepers = (st, seat) => { const s = st.live; if (st.ph !== 'roll' || !s?.on || !(s.vx || s.vy) || s.y < NEAR_HOG) return false; return st.solo || (st.mode === 'skills' ? seat === st.seat : st.p[seat].team === (s.y < 0 ? s.t : 1 - s.t)); };

const PAUSABLE = ['aim', 'roll', 'look', 'meas', 'end'];
function input(st, seat, i) {
  const q = st.p[seat]; if (!q || !i || seat >= st.n) return;
  // anyone can pause and anyone can go on; nothing else counts while it is paused
  if (num(i.pause)) { if (PAUSABLE.includes(st.ph)) { st.paused = i.pause ? seat + 1 : 0; if (st.paused && st.ph === 'aim' && !st.p[st.seat].bot) st.aim.pw = 0; } return; }
  if (st.paused) return;
  if (st.ph === 'dress') { const t = st.side.findIndex(z => z.cap === (i.as === 1 && st.solo ? -1 : seat)); if (t < 0) return; const z = st.side[t]; if (i.dress) { if (Number.isInteger(i.dress.c) && PAL[i.dress.c]) z.c = i.dress.c; if (i.dress.n !== undefined) z.n = clean(i.dress.n); tidy(st, t); } if (i.ok) z.ok = true; if (st.side.every(a => a.ok)) start(st); return; }
  if (i.go) { if (st.pt > 0.8 && !q.bot && (st.ph === 'end' || st.ph === 'cup' || (st.ph === 'look' && (st.solo || st.rep || st.mode === 'skills')))) st.pt = 99; return; }
  if (num(i.sw)) { if (sweepers(st, seat)) st.sw[seat] = [clamp(i.sw, 0, 1), st.t + 0.4]; return; }
  if (st.solo && i.clear && st.ph === 'aim') { begin(st); return; }
  if (st.solo && i.undo && st.undo && (st.ph === 'aim' || st.ph === 'end')) { const u = st.undo; st.S = u.S; st.thrown = u.thrown; if (st.ph === 'end') { st.line.forEach(l => l.pop()); st.score = u.score; } st.undo = null; tell(st, 'Took the last stone back'); ready(st); return; }
  if (st.ph !== 'aim' || seat !== st.seat || q.bot) return;
  if (i.a && num(i.a[0]) && num(i.a[1]) && num(i.a[2])) st.aim = { bx: clamp(i.a[0], -AIM_X, AIM_X), sp: i.a[1] < 0 ? -1 : 1, pw: clamp(i.a[2], 0, 1) };
  else if (i.throw && num(i.throw[0]) && num(i.throw[1]) && num(i.throw[2])) release(st, i.throw[0], speedOf(clamp(i.throw[1], 0, 1)), i.throw[2]);
}

function settle(st) {
  const s = st.live, t = st.turn; if (hogged(s)) { s.on = false; s.out = 'hog'; } const why = st.solo || st.mode === 'skills' ? null : broke(st.before, st.S, t, st.k, st.rule), human = !st.p[st.seat].bot;
  st.undo = { S: st.before.map(q => ({ ...q })), thrown: st.thrown.map((v, i) => i === t ? v - 1 : v), score: [...st.score] }; st.ph = 'look'; st.pt = 0; st.pj = null;
  if (st.mode === 'skills') scored(st);
  else if (why) { st.S = st.before.map(q => ({ ...q })); st.q.push(['back']); tell(st, why === 'tick' ? 'A centre guard was moved too early: it goes back, and that stone is out' : `A guard was knocked out too early: it goes back, and that stone is out`); }
  else { const gone = st.before.filter(b => b.t !== t && !st.S.find(q => q.id === b.id)?.on).length, own = st.before.filter(b => b.t === t && !st.S.find(q => q.id === b.id)?.on).length, c = count(st.S), at = far(s), dead = s.on && at < R + 0.16;
    let m = s.out === 'hog' ? 'Short of the hog line' : s.out === 'side' && !gone ? 'Off the side' : gone > 1 ? ['', '', 'Double takeout!', 'Triple takeout!'][gone] || 'What a shot!' : gone ? s.on ? 'Hit and stay' : 'Takeout' : !s.on ? 'Through the house' : dead ? 'On the button!' : at < 0.61 ? 'In the four foot' : inHouse(s) ? 'In the house' : s.y < 0 ? 'A guard' : 'Behind the house'; if (own && !gone) m = m.replace('!', '') + ', but one of their own went out'; if (gone > 1 || dead) st.q.push(['wow']);
    const last = st.k === st.per * 2 - 1, up = c.t === null ? 0 : (st.score[c.t] + c.n) - st.score[1 - c.t]; st.rep = !st.solo && (gone > 1 || (human && dead) || (last && st.end >= st.ends && c.t === t && up > 0 && up <= c.n));
    tell(st, m + (c.t === null ? '' : `. Counting: ${name(st, c.t)}, ${c.n}`)); }
  st.S = st.S.filter(q => q.on); st.S.forEach(q => { q.vx = q.vy = 0; q.live = q.hit = false; q.sp = 0; }); st.live = null;
}
// two sides nearly level for the point: out comes the measure
function closeCall(st) { if (st.solo) return null; const b = [0, 1].map(t => st.S.filter(s => s.t === t && inHouse(s)).sort((a, c) => far(a) - far(c))[0]); return b[0] && b[1] && Math.abs(far(b[0]) - far(b[1])) < 0.05 ? b.map(s => [s.id, r3(far(s) * 100) ]) : null; }
function endEnd(st) {
  const c = count(st.S), t = c.t; st.ph = 'end'; st.pt = 0; st.cnt = c.ids; let pts = [0, 0], m; const P = (v, w) => `${v} ${v === 1 ? w : w + 's'}`;
  if (st.skins && !st.solo) {   // the hammer needs two to win the skin, the other side only has to steal one; otherwise it carries over
    const need = t === st.ham && st.end <= st.ends ? 2 : 1; if (t !== null && c.n >= need) { pts[t] = st.pot; m = `${P(st.pot, 'skin')} for ${name(st, t)}`; st.pot = 1; } else { st.pot++; m = `Nobody takes it: ${st.pot} skins next end`; }
  } else if (t === null) m = 'A blank end'; else { pts[t] = c.n; m = `${P(c.n, 'point')} for ${name(st, t)}`; if (t !== st.ham && !st.solo) m += ', a steal!'; }
  pts.forEach((v, i) => { st.line[i].push(v); st.score[i] += v; }); if (t !== null) st.ham = 1 - t; if (Math.max(...pts) > 2 || (t !== null && pts[t] && t === 1 - st.first)) st.q.push(['wow']); tell(st, m);
  if (st.solo) return; const [a, b] = st.score, left = st.ends - st.end;
  if (st.end >= st.ends && a !== b || (!st.skins && left > 0 && Math.abs(a - b) > left * st.per)) st.fin = true;
}
function finish(st) { const w = st.score[0] > st.score[1] ? 0 : 1; if (st.mode === 'cup') return cupNext(st, w === 0); st.ph = 'done'; st.done = { w: st.members[w], t: w, score: st.score, line: st.line }; }

function bot(st, dt) {   // the seat's own bot, or a stand-in when somebody online runs out of time
  const lv = st.p[st.seat].bot ? st.p[st.seat].lv : 3; if (!st.plan) { const K = st.mode === 'skills' && SKILLS[st.sk.i], c = K ? { left: 1, ham: false, last: false, diff: 0, val: T => K.pts(T) } : ctxFor(st, st.turn); st.plan = { brain: new Brain(st.S, st.turn, K ? 99 : st.k, c, K ? GUARDS.off : st.rule, lv, Math.random, st.ice), at: 0 }; return; }
  const P = st.plan; if (!P.shot) { P.shot = P.brain.think(9); P.at = 0; if (P.shot) st.aim.sp = P.shot.sp; return; }
  P.at += dt; const goal = P.shot.bx; st.aim.bx += (goal - st.aim.bx) * Math.min(1, dt * 5); if (P.at > 0.9) st.aim.pw = Math.min(powerOf(P.shot.v), (P.at - 0.9) * 0.62);
  if (P.at > 0.9 && st.aim.pw >= powerOf(P.shot.v)) { const s = P.shot; release(st, s.bx, s.v, s.sp); st.want = s.want; st.wantLv = lv; st.think = 0; }
}
const ahead = (st, sw, stop) => { const T = st.S.filter(q => q.on).map(q => ({ ...q })), L = T.find(q => q.live); let n = 0; while (slide(T, 1 / 40, sw, null, st.ice) && n++ < 900) if (stop && L.hit) break; return [T, L]; };
// bot teammates sweep a bot's stone when that leaves things closer to what it planned
function botSweep(st) {
  const s = st.live; if (!st.want || st.wantLv < 2 || s.y > 0 || s.y < -26 || s.hit || st.t < st.think) return; st.think = st.t + 0.22; const go = sw => { const [T, L] = ahead(st, sw); if (hogged(L)) L.on = false; L.id = 99; return offPlan(T, st.want); };
  if (go(1) < go(0) - 0.02) st.sw.bot = [1, st.t + 0.3]; else delete st.sw.bot;
}
// where the stone is heading: left alone, and swept all the way; 1 when it would touch another stone there
function calls(st) { if (!st.calls || st.t < st.pjT) return; st.pjT = st.t + 0.18; const s = st.live; if (!s.on || s.hit || s.y < NEAR_HOG || s.y > 0.4) { st.pj = null; return; } st.pj = [0, 1].flatMap(sw => { const [, L] = ahead(st, sw, true); return [r2(L.x), r2(L.y), L.hit ? 1 : 0]; }); }
function step(st, dt) {
  st.ev = st.q; st.q = []; if (st.paused) return; st.t += dt; st.pt += dt; if (st.done) return;
  if (st.ph === 'dress') { if (st.timed && st.pt > 40) { st.side.forEach(q => q.ok = true); start(st); } return; }
  if (st.ph === 'aim') {
    const human = !st.p[st.seat].bot; let late = st.timed && !st.clock && st.pt > 60; if (st.clock) { const c = st.clock; if (c[st.turn] > 0) { c[st.turn] = Math.max(0, c[st.turn] - dt); st.over = st.pt; } late = human && c[st.turn] <= 0 && st.pt - (st.over || 0) > 10; if (st.over > st.pt) st.over = 0; }
    if (!human || late) bot(st, dt); return;
  }
  if (st.ph === 'roll') {
    botSweep(st); calls(st); let sw = 0; for (const [k, [v, until]] of Object.entries(st.sw)) if (until > st.t && (k === 'bot' || sweepers(st, +k))) sw = Math.max(sw, v); if (st.live.y < NEAR_HOG) sw = 0; st.sweep = sw;
    st.acc += Math.min(dt, 0.25); let on = true; while (st.acc >= DT && on) { st.acc -= DT; on = slide(st.S, DT, sw, st.ev, st.ice); if (st.ice && st.live.on && st.live.y > -28 && st.live.y < -3) wear(st.ice, st.live.x, DT); } if (!on) { st.want = null; settle(st); } return;
  }
  if (st.ph === 'look' && st.pt > (st.rep ? 7.5 : 1.9)) {
    if (st.mode === 'skills') nextSkill(st); else if (st.thrown[0] + st.thrown[1] < st.per * 2) ready(st); else if ((st.close = closeCall(st))) { st.ph = 'meas'; st.pt = 0; st.q.push(['meas']); } else endEnd(st);
  } else if (st.ph === 'meas' && st.pt > 4.2) endEnd(st);
  else if (st.ph === 'end' && st.pt > (st.fin ? 4 : 9)) { if (st.fin) finish(st); else { st.end++; begin(st); } }
  else if (st.ph === 'cup' && st.pt > (st.timed ? 20 : 98)) { const C = st.cup; if (C.out || C.r > 2) { st.saved = null; st.ph = 'done'; st.done = { w: C.out ? [] : st.members[0], champ: !C.out, r: C.r }; } else { foe(st); tidy(st, 1); start(st); } }
}
const SN = { side: 1, back: 2, hog: 3 };
function snapshot(st, seat) {
  const s = { m: st.mode, ph: st.ph, t: r3(st.t), end: st.end, ends: st.ends, per: st.per, line: st.line, sc: st.score, pot: st.skins ? st.pot : 0, ham: st.ham, turn: st.turn, seat: st.seat, th: st.thrown, k: st.k, n: st.shot, msg: st.msg, note: st.note, ev: st.ev, sw: r3(st.sweep), can: sweepers(st, seat) ? 1 : 0, solo: st.solo ? 1 : 0, un: st.undo ? 1 : 0, gd: st.guide ? 1 : 0, rp: st.rep ? 1 : 0, pa: st.paused || 0,
    sd: st.side.map((q, t) => [q.c, name(st, t), q.cap, q.ok ? 1 : 0]), who: st.p[st.seat].name, a: [r3(st.aim.bx), st.aim.sp, r3(st.aim.pw)], S: st.S.map(q => [q.id, q.t, r3(q.x), r3(q.y), r3(q.a), q.on ? 0 : SN[q.out] || 1]), live: st.live ? st.live.id : 0, tl: st.timed && !st.clock && st.ph === 'aim' ? Math.max(0, Math.ceil(60 - st.pt)) : -1 };
  s.col = st.mode === 'skills' ? [st.side[st.seat].c, st.side[st.seat].c === 1 ? 0 : 1] : [st.side[0].c, st.side[1].c];
  if (st.clock) s.clk = st.clock.map(v => Math.ceil(v)); if (st.ice) s.ic = st.ice.map(v => Math.round(v * 100)); if (st.pj) s.pj = st.pj; if (st.sk) s.sk = { i: st.sk.i, got: st.sk.got }; if (st.ph === 'meas') s.ms = st.close;
  if (st.cup) { s.rd = Math.min(2, st.cup.r); if (st.ph === 'cup' || st.done) s.cup = { teams: st.cup.teams.map((q, i) => i ? q : [name(st, 0), st.side[0].c]), rounds: st.cup.rounds, res: st.cup.res, out: st.cup.out ? 1 : 0 }; if (st.one && st.saved !== undefined) s.sv = st.saved; }
  if (st.ph === 'end') { s.cnt = st.cnt; s.fin = st.fin ? 1 : 0; } if (st.done) s.done = st.done; return s;
}

export default {
  meta: { id: 'curling', name: 'Curling', min: 1, max: 6, realtime: true, hz: 20, wide: true, levels: true, couch: true,
    blurb: 'Aim the broom, set the weight, and sweep it home. Matches, a tournament and a skills challenge.',
    rules: 'Slide your stones down the ice so they stop closer to the middle of the rings than the other side\'s. After all sixteen stones only one side scores: a point for each stone closer to the middle than the other side\'s best one. Stones have to be in or touching the rings to count.<br><br><b>Aim:</b> move the broom along the far end, or slide it on the small map. Stones curl as they slow down, so aim to one side and let it come back. The <b>curl</b> button picks which way.<br><b>Weight:</b> hold the button (or the mouse, or Space) and let go. The gauge shows how far the stone would go: guard, house, or a takeout. The dotted guide line shows how a stone thrown to the middle would curl.<br><b>Sweep:</b> while the stone slides, rub the ice with your finger or wiggle the mouse. Sweeping carries it farther and keeps it straighter, but never slows it down, so throw a touch light. The two rings ahead show where the stone would stop: dashed if you leave it alone, solid if you sweep all the way. Past the middle line, the other side may sweep it out the back.<br><br><b>Out of play:</b> stones that touch the side, go past the back line, or stop short of the far hog line.<br><b>Guards:</b> early in an end you can\'t knock the other side\'s guards (stones between the hog line and the rings) out of play. If you do, they go back and your stone is out. The no-tick rule also protects guards on the centre line from being nudged aside.<br><b>The hammer</b> is the last stone of an end. Whoever scores gives it up, and a blank end keeps it. A tie after the last end plays on.<br><b>Skins:</b> every end is worth a skin. With the hammer you need two or more to take it, without it one is enough. If nobody does, it carries over.<br><br><b>Teams:</b> with more than two players, every other seat is a teammate. You take turns throwing and everyone can sweep. Alone, you practise with both colours, and can take a stone back or clear the ice.<br><br><b>Tournament:</b> three rounds against bot clubs that get better each time. Everyone in the room plays on the same side. On your own, it is kept between matches so you can continue later.<br><b>Skills:</b> ten set shots, ten points each. Everybody throws the same ones, and your best score is kept.<br><b>Ice that wears in:</b> the paths stones use get faster and straighter as the game goes on. The small map shows them in blue.<br><b>Clock:</b> your side\'s time runs while you aim. Once it is gone you have ten seconds a stone.<br><b>View:</b> the button under the small map turns the players, the crowd and the replays on or off, on your screen only.<br><b>Pause:</b> anyone can pause and anyone can go on. Clocks stop too.<br><br>On a computer: arrows aim, <b>C</b> changes the curl, hold <b>Space</b> to throw and to sweep, <b>V</b> looks at the rings, <b>P</b> turns the players on or off, <b>Escape</b> cancels a throw, or pauses when you aren\'t throwing.',
    options: [{ key: 'mode', label: 'Game', def: 'match', choices: [['Match', 'match'], ['Tournament', 'cup'], ['Skills', 'skills']] }, { key: 'ends', label: 'Ends', def: '4', choices: ['2', '4', '6', '8', '10'].map(v => [v, v]) }, { key: 'stones', label: 'Stones each', def: '8', choices: [['4', '4'], ['8', '8']] }, { key: 'scoring', label: 'Scoring', def: 'points', choices: [['Points', 'points'], ['Skins', 'skins']] },
      { key: 'guards', label: 'Guards safe for', def: 'four', choices: [['4 stones', 'four'], ['5 stones', 'five'], ['5, no tick', 'tick'], ['Off', 'off']] },
      { key: 'ice', label: 'Ice', def: 'fresh', choices: [['Stays fresh', 'fresh'], ['Wears in', 'worn']] }, { key: 'clock', label: 'Clock each', def: '0', choices: [['None', '0'], ['3 min', '3'], ['5 min', '5'], ['8 min', '8']] }, { key: 'guide', label: 'Guide line', def: 'on', choices: [['On', 'on'], ['Off', 'off']] }, { key: 'calls', label: 'Sweeping calls', def: 'on', choices: [['On', 'on'], ['Off', 'off']] }] },
  runText: d => d?.v === 1 && d.cup ? `Tournament, ${['quarter-final', 'semi-final', 'final'][d.cup.r]} next` : null,
  setup, input, step, snapshot, botInput: () => null,
  mount: (el, ctx) => mountCurling(el, ctx),
};
export { setup, input, step, snapshot };
