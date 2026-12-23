// Curling: two teams, eight stones a side each end, on a real-size sheet. Everyone on a team shares its throws and can
// sweep. The room runs the ice, the guard rules and the bots; the ice itself is in curling-core.js, the screen in
// curling-view.js and curling3d.js.
import { R, HALF, HOG, BACK, NEAR_HOG, DT, speedOf, powerOf, stone, slide, hogged, run, count, inHouse, broke, Brain, offPlan } from './curling-core.js';
import { mountCurling } from './curling-view.js';

const r3 = v => Math.round(v * 1000) / 1000, clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = v => typeof v === 'number' && Number.isFinite(v);
export const TEAMS = ['Red', 'Yellow'], AIM_X = 2.6;
const GUARDS = { four: { fgz: 4, tick: false }, five: { fgz: 5, tick: false }, tick: { fgz: 5, tick: true }, off: { fgz: 0, tick: false } };

function setup(p, o = {}) {
  const n = p.length, per = +o.stones === 4 ? 4 : 8, ends = [2, 4, 6, 8, 10].includes(+o.ends) ? +o.ends : 4, solo = n === 1;
  const st = { p: p.map((q, i) => ({ name: q.name, bot: !!q.bot, lv: q.level || 2, team: i % 2 })), solo, per, ends, rule: GUARDS[o.guards] || GUARDS.four, skins: o.scoring === 'skins', timed: !o.local && p.filter(q => !q.bot).length > 1,
    t: 0, ph: 'aim', pt: 0, end: 1, line: [[], []], score: [0, 0], pot: 1, ham: Math.random() < 0.5 ? 0 : 1, thrown: [0, 0], S: [], id: 1, live: null, acc: 0, aim: { bx: 0, sp: 1, pw: 0 }, sw: {}, sweep: 0, msg: '', note: 0, ev: [], q: [], shot: 0, undo: null, done: null };
  const members = [0, 1].map(t => st.p.map((q, i) => i).filter(i => solo || st.p[i].team === t)); st.members = members; begin(st); return st;
}
const name = (st, t) => st.solo ? TEAMS[t] : st.members[t].length === 1 ? st.p[st.members[t][0]].name : `Team ${TEAMS[t]}`;
const tell = (st, m) => { st.msg = m; st.note++; };
function begin(st) { st.S = []; st.thrown = [0, 0]; st.first = 1 - st.ham; st.undo = null; tell(st, st.solo ? 'Practice: throw both colours' : `${name(st, st.first)} ${st.members[st.first].length > 1 ? 'throw' : 'throws'} first, ${name(st, st.ham)} ${st.members[st.ham].length > 1 ? 'have' : 'has'} the hammer`); ready(st); }
function ready(st) {
  st.k = st.thrown[0] + st.thrown[1]; st.turn = st.k % 2 ? 1 - st.first : st.first; const m = st.members[st.turn]; st.seat = m[st.thrown[st.turn] % m.length];
  st.ph = 'aim'; st.pt = 0; st.live = null; st.sw = {}; st.sweep = 0; st.plan = null; st.aim = { bx: 0, sp: st.aim.sp, pw: 0 };
}
const ctxFor = (st, t) => ({ left: st.per * 2 - st.k - 1, ham: st.ham === t, last: st.end >= st.ends, diff: st.score[t] - st.score[1 - t] });
function release(st, bx, v, sp) {
  st.before = st.S.map(s => ({ ...s })); const s = stone(st.id++, st.turn, clamp(bx, -AIM_X, AIM_X), clamp(v, 5, 11.2), sp < 0 ? -1 : 1); st.S.push(s); st.live = s; st.shot++; st.thrown[st.turn]++; st.ph = 'roll'; st.pt = 0; st.acc = 0; st.sw = {}; st.sweep = 0; st.aim = { bx: s.vx / s.vy * 34.747, sp: s.sp, pw: powerOf(v) }; st.q.push(['go', r3(v)]);
}
// who may sweep right now: the thrower's team up to the tee line, the other team behind it
export const sweepers = (st, seat) => { const s = st.live; if (st.ph !== 'roll' || !s?.on || !(s.vx || s.vy) || s.y < NEAR_HOG) return false; return st.solo || st.p[seat].team === (s.y < 0 ? s.t : 1 - s.t); };

function input(st, seat, i) {
  const q = st.p[seat]; if (!q || !i) return;
  if (i.go && (st.ph === 'end' || st.ph === 'look') && (st.solo || st.ph === 'end')) { if (st.pt > 1) st.pt = 99; return; }
  if (num(i.sw)) { if (sweepers(st, seat)) st.sw[seat] = [clamp(i.sw, 0, 1), st.t + 0.4]; return; }
  if (st.solo && i.clear && st.ph === 'aim') { begin(st); return; }
  if (st.solo && i.undo && st.undo && (st.ph === 'aim' || st.ph === 'end')) { const u = st.undo; st.S = u.S; st.thrown = u.thrown; if (st.ph === 'end') { st.line.forEach(l => l.pop()); st.score = u.score; } st.undo = null; tell(st, 'Took the last stone back'); ready(st); return; }
  if (st.ph !== 'aim' || seat !== st.seat || q.bot) return;
  if (i.a && num(i.a[0]) && num(i.a[1]) && num(i.a[2])) st.aim = { bx: clamp(i.a[0], -AIM_X, AIM_X), sp: i.a[1] < 0 ? -1 : 1, pw: clamp(i.a[2], 0, 1) };
  else if (i.throw && num(i.throw[0]) && num(i.throw[1]) && num(i.throw[2])) release(st, i.throw[0], speedOf(clamp(i.throw[1], 0, 1)), i.throw[2]);
}

function settle(st) {
  const s = st.live, t = st.turn; if (hogged(s)) { s.on = false; s.out = 'hog'; } const why = st.solo ? null : broke(st.before, st.S, t, st.k, st.rule);
  st.undo = { S: st.before.map(q => ({ ...q })), thrown: st.thrown.map((v, i) => i === t ? v - 1 : v), score: [...st.score] };
  if (why) { st.S = st.before.map(q => ({ ...q })); st.q.push(['back']); tell(st, why === 'tick' ? 'A centre guard was moved too early: it goes back, and that stone is out' : `A guard was knocked out too early: it goes back, and that stone is out`); }
  else { const gone = st.before.filter(b => b.t !== t && !st.S.find(q => q.id === b.id)?.on).length, own = st.before.filter(b => b.t === t && !st.S.find(q => q.id === b.id)?.on).length, c = count(st.S), at = Math.hypot(s.x, s.y);
    let m = s.out === 'hog' ? 'Short of the hog line' : s.out === 'side' && !gone ? 'Off the side' : gone > 1 ? ['', '', 'Double takeout!', 'Triple takeout!'][gone] || 'What a shot!' : gone ? s.on ? 'Hit and stay' : 'Takeout' : !s.on ? 'Through the house' : at < R + 0.16 ? 'On the button!' : at < 0.61 ? 'In the four foot' : inHouse(s) ? 'In the house' : s.y < 0 ? 'A guard' : 'Behind the house'; if (own && !gone) m = m.replace('!', '') + ', but one of their own went out'; if (gone > 1 || (s.on && at < R + 0.16)) st.q.push(['wow']);
    tell(st, m + (c.t === null ? '' : `. ${name(st, c.t)} ${!st.solo && st.members[c.t].length > 1 ? 'lie' : 'lies'} ${c.n}`)); }
  st.S = st.S.filter(q => q.on); st.S.forEach(q => { q.vx = q.vy = 0; q.live = q.hit = false; q.sp = 0; }); st.live = null; st.ph = 'look'; st.pt = 0;
}
function endEnd(st) {
  const c = count(st.S), t = c.t; st.ph = 'end'; st.pt = 0; st.cnt = c.ids; let pts = [0, 0], m;
  if (st.skins && !st.solo) {   // the hammer needs two to win the skin, the other side only has to steal one; otherwise it carries over
    const need = t === st.ham && st.end <= st.ends ? 2 : 1; if (t !== null && c.n >= need) { pts[t] = st.pot; m = `${name(st, t)} wins ${st.pot > 1 ? st.pot + ' skins' : 'the skin'}`; st.pot = 1; } else { st.pot++; m = `Nobody takes it: ${st.pot} skins next end`; }
  } else if (t === null) m = 'A blank end'; else { pts[t] = c.n; m = `${name(st, t)} ${st.solo || st.members[t].length === 1 ? 'scores' : 'score'} ${c.n}`; if (t !== st.ham && !st.solo) m += ', a steal!'; }
  pts.forEach((v, i) => { st.line[i].push(v); st.score[i] += v; }); if (t !== null) st.ham = 1 - t; if (Math.max(...pts) > 2 || (t !== null && pts[t] && t === 1 - st.first)) st.q.push(['wow']); tell(st, m);
  if (st.solo) return; const [a, b] = st.score, left = st.ends - st.end;
  if (st.end >= st.ends && a !== b || (!st.skins && left > 0 && Math.abs(a - b) > left * st.per)) st.fin = true;
}
function finish(st) { const w = st.score[0] > st.score[1] ? 0 : 1; st.ph = 'done'; st.done = { w: st.members[w], t: w, score: st.score, line: st.line }; }

function bot(st, dt) {   // the seat's own bot, or a stand-in when somebody online runs out of time
  const lv = st.p[st.seat].bot ? st.p[st.seat].lv : 3; if (!st.plan) { st.plan = { brain: new Brain(st.S, st.turn, st.k, ctxFor(st, st.turn), st.rule, lv), at: 0 }; return; }
  const P = st.plan; if (!P.shot) { P.shot = P.brain.think(9); P.at = 0; if (P.shot) st.aim.sp = P.shot.sp; return; }
  P.at += dt; const goal = P.shot.bx; st.aim.bx += (goal - st.aim.bx) * Math.min(1, dt * 5); if (P.at > 0.9) st.aim.pw = Math.min(powerOf(P.shot.v), (P.at - 0.9) * 0.62);
  if (P.at > 0.9 && st.aim.pw >= powerOf(P.shot.v)) { const s = P.shot; release(st, s.bx, s.v, s.sp); st.want = s.want; st.wantLv = lv; st.think = 0; }
}
// bot teammates sweep a bot's stone when that leaves things closer to what it planned
function botSweep(st) {
  const s = st.live; if (!st.want || st.wantLv < 2 || s.y > 0 || s.y < -26 || s.hit || st.t < st.think) return; st.think = st.t + 0.22; const go = sw => { const T = st.S.filter(q => q.on).map(q => ({ ...q })); let n = 0; while (slide(T, 1 / 40, sw) && n++ < 900); const L = T.find(q => q.live); if (hogged(L)) L.on = false; L.id = 99; return offPlan(T, st.want); };
  if (go(1) < go(0) - 0.02) st.sw.bot = [1, st.t + 0.3]; else delete st.sw.bot;
}
function step(st, dt) {
  st.t += dt; st.pt += dt; st.ev = st.q; st.q = []; if (st.done) return;
  if (st.ph === 'aim') { if (st.p[st.seat].bot || (st.timed && st.pt > 60)) bot(st, dt); return; }
  if (st.ph === 'roll') {
    botSweep(st); let sw = 0; for (const [k, [v, until]] of Object.entries(st.sw)) if (until > st.t && (k === 'bot' || sweepers(st, +k))) sw = Math.max(sw, v); if (st.live.y < NEAR_HOG) sw = 0; st.sweep = sw;
    st.acc += Math.min(dt, 0.25); let on = true; while (st.acc >= DT && on) { st.acc -= DT; on = slide(st.S, DT, sw, st.ev); } if (!on) { st.want = null; settle(st); } return;
  }
  if (st.ph === 'look' && st.pt > 1.9) { if (st.thrown[0] + st.thrown[1] >= st.per * 2) endEnd(st); else ready(st); }
  else if (st.ph === 'end' && st.pt > (st.fin ? 4 : 9)) { if (st.fin) finish(st); else { st.end++; begin(st); } }
}
const SN = { side: 1, back: 2, hog: 3 };
function snapshot(st, seat) {
  const s = { ph: st.ph, t: r3(st.t), end: st.end, ends: st.ends, per: st.per, line: st.line, sc: st.score, pot: st.skins ? st.pot : 0, ham: st.ham, turn: st.turn, seat: st.seat, th: st.thrown, k: st.k, n: st.shot, msg: st.msg, note: st.note, ev: st.ev, sw: r3(st.sweep), can: sweepers(st, seat) ? 1 : 0, solo: st.solo ? 1 : 0, un: st.undo ? 1 : 0,
    a: [r3(st.aim.bx), st.aim.sp, r3(st.aim.pw)], S: st.S.map(q => [q.id, q.t, r3(q.x), r3(q.y), r3(q.a), q.on ? 0 : SN[q.out] || 1]), live: st.live ? st.live.id : 0, tl: st.timed && st.ph === 'aim' ? Math.max(0, Math.ceil(60 - st.pt)) : -1 };
  if (st.ph === 'end') { s.cnt = st.cnt; s.fin = st.fin ? 1 : 0; } if (st.done) s.done = st.done; return s;
}

export default {
  meta: { id: 'curling', name: 'Curling', min: 1, max: 6, realtime: true, hz: 20, wide: true, levels: true, couch: true,
    blurb: 'Aim the broom, set the weight, and sweep it home.',
    rules: 'Slide your stones down the ice so they stop closer to the middle of the rings than the other side\'s. After all sixteen stones only one side scores: a point for each stone closer to the middle than the other side\'s best one. Stones have to be in or touching the rings to count.<br><br><b>Aim:</b> move the broom along the far end, or slide it on the small map. Stones curl as they slow down, so aim to one side and let it come back. The <b>curl</b> button picks which way.<br><b>Weight:</b> hold the button (or the mouse, or Space) and let go. The gauge shows how far the stone would go: guard, house, or a takeout.<br><b>Sweep:</b> while the stone slides, rub the ice with your finger or wiggle the mouse. Sweeping carries it farther and keeps it straighter, but never slows it down, so throw a touch light. Past the middle line, the other side may sweep it out the back.<br><br><b>Out of play:</b> stones that touch the side, go past the back line, or stop short of the far hog line.<br><b>Guards:</b> early in an end you can\'t knock the other side\'s guards (stones between the hog line and the rings) out of play. If you do, they go back and your stone is out. The no-tick rule also protects guards on the centre line from being nudged aside.<br><b>The hammer</b> is the last stone of an end. Whoever scores gives it up, and a blank end keeps it. A tie after the last end plays on.<br><b>Skins:</b> every end is worth a skin. With the hammer you need two or more to take it, without it one is enough. If nobody does, it carries over.<br><br><b>Teams:</b> with more than two players, every other seat is a teammate. You take turns throwing and everyone can sweep. Alone, you practise with both colours, and can take a stone back or clear the ice.<br><br>On a computer: arrows aim, <b>C</b> changes the curl, hold <b>Space</b> to throw and to sweep, <b>Escape</b> cancels a throw.',
    options: [{ key: 'ends', label: 'Ends', def: '4', choices: ['2', '4', '6', '8', '10'].map(v => [v, v]) }, { key: 'stones', label: 'Stones each', def: '8', choices: [['4', '4'], ['8', '8']] }, { key: 'scoring', label: 'Scoring', def: 'points', choices: [['Points', 'points'], ['Skins', 'skins']] },
      { key: 'guards', label: 'Guards safe for', def: 'four', choices: [['4 stones', 'four'], ['5 stones', 'five'], ['5, no tick', 'tick'], ['Off', 'off']] }] },
  setup, input, step, snapshot, botInput: () => null,
  mount: (el, ctx) => mountCurling(el, ctx),
};
export { setup, input, step, snapshot };
