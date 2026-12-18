import { fitCanvas, pacer } from '../rt.js';
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';

// Sus Station: a crew fixes up a space station while a hidden traitor picks them off. Real time on js/rt.js.
// The host decides everything and sends each player only what they can see.
const ROOMS = [
  { n: 'Mess Hall', x: 800, y: 80, w: 420, h: 300 },
  { n: 'Engine Room', x: 120, y: 110, w: 300, h: 270 },
  { n: 'Med Bay', x: 520, y: 330, w: 220, h: 200 },
  { n: 'Reactor', x: 80, y: 520, w: 260, h: 290 },
  { n: 'Power', x: 460, y: 640, w: 280, h: 230 },
  { n: 'Cargo', x: 860, y: 700, w: 360, h: 300 },
  { n: 'Comms', x: 1300, y: 760, w: 260, h: 230 },
  { n: 'Shields', x: 1340, y: 110, w: 280, h: 250 },
  { n: 'Bridge', x: 1700, y: 420, w: 240, h: 300 },
];
const HALLS = [ // corridors; each is stretched a little into the rooms it joins so the floor connects
  [420, 200, 380, 90], [180, 380, 90, 140], [340, 690, 120, 90], [595, 270, 80, 100], [965, 380, 90, 320],
  [740, 740, 120, 90], [1205, 800, 110, 90], [1220, 180, 120, 90], [1620, 260, 200, 90], [1730, 260, 90, 160],
  [1560, 790, 220, 90], [1730, 720, 90, 160],
].map(([x, y, w, h]) => w > h ? { x: x - 50, y, w: w + 100, h, hall: 1 } : { x, y: y - 50, w, h: h + 100, hall: 1 });
const RECTS = [...ROOMS, ...HALLS];
const WORLD = { w: 2020, h: 1136 };                // the painted station (made with ElevenLabs over this floor plan) covers exactly this
// bot timers (dawdling, pretending, thinking before a vote) were tuned in 15ths of a second; TICK keeps them in real time
const TICK = 15 / 20;
const R = 17, SPEED = 190, VIS = 270, VIS_T = 360, KILL_R = 72, USE_R = 46, REPORT_R = 100, BUTTON = { x: 1010, y: 230 };
const TASKS = [
  ['Engine Room', 'Fuel the engines', 4, 200, 170], ['Engine Room', 'Tune the thrusters', 3, 360, 330],
  ['Mess Hall', 'Clear the vents', 3, 850, 120], ['Mess Hall', 'Restock the galley', 2, 1170, 340],
  ['Med Bay', 'Run a body scan', 5, 630, 440],
  ['Reactor', 'Stabilise the core', 5, 150, 660], ['Reactor', 'Vent the coolant', 3, 290, 780],
  ['Power', 'Fix the wiring', 4, 520, 690], ['Power', 'Reset the breakers', 2, 690, 840],
  ['Cargo', 'Sort the crates', 3, 920, 950], ['Cargo', 'Empty the trash', 2, 1170, 740],
  ['Comms', 'Download the logs', 5, 1490, 950], ['Comms', 'Align the dish', 3, 1340, 800],
  ['Shields', 'Charge the shields', 4, 1580, 150], ['Shields', 'Patch the hull', 3, 1400, 320],
  ['Bridge', 'Chart a course', 4, 1880, 470], ['Bridge', 'Steer the ship', 3, 1760, 680],
].map(([room, n, dur, x, y], id) => ({ id, room, n, dur: dur * 2, x, y }));
const SAY = [ // quick chat
  { k: 'where', t: 'Where was the body?' }, { k: 'tasks', t: 'I was doing my tasks' }, { k: 'room', t: 'I was in {room}', room: 1 },
  { k: 'saw', t: 'I saw {p} near the body', p: 1 }, { k: 'sus', t: '{p} is sus', p: 1 }, { k: 'safe', t: '{p} is safe, they were with me', p: 1 },
  { k: 'notme', t: 'It wasn\'t me!' }, { k: 'skip', t: 'Let\'s skip, not enough info' },
];
const inside = (x, y, r = R) => RECTS.some(q => x >= q.x + r && x <= q.x + q.w - r && y >= q.y + r && y <= q.y + q.h - r);
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const roomAt = (x, y) => ROOMS.find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)?.n || 'the halls';
const rectOf = (x, y) => RECTS.findIndex(q => x >= q.x + R && x <= q.x + q.w - R && y >= q.y + R && y <= q.y + q.h - R);
// doorways between overlapping floor pieces, for the bots' walking routes
const LINKS = RECTS.map(() => []);
RECTS.forEach((a, i) => RECTS.forEach((b, j) => {
  if (j <= i) return;
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  if (x2 - x1 > 2 * R && y2 - y1 > 2 * R) { const p = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }; LINKS[i].push([j, p]); LINKS[j].push([i, p]); }
}));
function route(from, to) {                         // doorway points from one spot to another
  const a = rectOf(from.x, from.y), b = rectOf(to.x, to.y);
  if (a < 0 || b < 0 || a === b) return [to];
  const prev = new Map([[a, null]]), q = [a];
  while (q.length) { const x = q.shift(); if (x === b) break; for (const [y, p] of LINKS[x]) if (!prev.has(y)) { prev.set(y, [x, p]); q.push(y); } }
  if (!prev.has(b)) return [to];
  const pts = [to]; let c = b; while (prev.get(c)) { const [p, pt] = prev.get(c); pts.unshift(pt); c = p; }
  return pts;
}
const SEATS = [[960, 170], [1060, 170], [1120, 240], [1060, 310], [960, 310], [900, 240]];
const living = st => st.pl.filter(p => p.alive);

function newRound(st) {
  st.pl.forEach((p, i) => { const [x, y] = SEATS[i % SEATS.length]; p.x = x; p.y = y; p.mx = p.my = 0; p.use = null; });
  st.cool = st.pl.map(() => 0);
  st.pl.forEach(p => { if (p.role === 'traitor') p.cd = st.killcd; });   // no kills right after a meeting or at the start
  st.bodies = [];
}
export default {
  meta: { levels: true, id: 'susstation', name: 'Sus Station', min: 4, max: 6, realtime: true, hz: 20, wide: true,
    blurb: 'Do your tasks. Find the traitor before they find you.',
    rules: 'Everyone is crew on a space station, except the traitor, who looks just like everyone else.<br><br><b>Crew:</b> walk to your tasks (yellow consoles) and hold <b>Use</b> until the bar fills. Finish every crew task together and you win. Find a body? Hit <b>Report</b>. Feeling sus? Press the red button in the Mess Hall (once each).<br><b>Traitor:</b> fake your tasks, and when nobody\'s watching, get close and <b>Kill</b>. The kill button needs time to recharge.<br><br>A report or the button calls a <b>meeting</b>: use the quick chat to say where you were and what you saw, then vote someone out (or skip). The crew also wins by voting out the traitor; the traitor wins once it\'s one on one.<br><br>You can only see what\'s near you. Dead players become ghosts: they can still do their tasks, and only other ghosts see them.<br><br>Move with WASD or the arrow keys (E use, Q kill, R report), or on a phone drag anywhere on the left side of the screen.',
    options: [
      { key: 'tasks', label: 'Tasks each', def: 5, choices: [['3 (quick)', 3], ['5', 5], ['7 (long)', 7]] },
      { key: 'killcd', label: 'Kill cooldown', def: 20, choices: [['Short (15s)', 15], ['Normal (20s)', 20], ['Long (30s)', 30]] },
    ] },
  setup(p, o = {}) {
    const n = p.length, nt = 1;                      // one traitor: with six or fewer, two is a walkover
    const order = [...Array(n).keys()].sort(() => Math.random() - 0.5), tr = new Set(order.slice(0, nt));
    const nTasks = o.tasks || 5;
    const st = { p, t: 0, tick: 0, ph: 'intro', phT: 4.5, killcd: o.killcd || 20, pl: [], bodies: [], meeting: null, done: null, events: [], seq: 0, emergCD: 15 };
    p.forEach((pl, i) => {
      const role = tr.has(i) ? 'traitor' : 'crew';
      const tasks = [...TASKS].sort(() => Math.random() - 0.5).slice(0, nTasks).map(t => ({ id: t.id, prog: 0, done: false }));
      st.pl.push({ s: i, name: pl.name, bot: !!pl.bot, role, alive: true, ghost: false, x: 0, y: 0, mx: 0, my: 0, face: 1, tasks, cd: 12, button: 1, use: null, mem: { saw: [], path: [], goal: null, wait: 0, think: 0 } });
    });
    newRound(st);
    return st;
  },
  input(st, s, i) {
    const p = st.pl[s]; if (!p || st.done) return;
    if (typeof i.mx === 'number' && typeof i.my === 'number') { const l = Math.hypot(i.mx, i.my); p.mx = l > 1 ? i.mx / l : i.mx || 0; p.my = l > 1 ? i.my / l : i.my || 0; }
    if (st.ph === 'play') {
      if (i.use != null) p.useHeld = !!i.use;
      if (i.kill && p.role === 'traitor' && p.alive && p.cd <= 0) {
        const tgt = st.pl.filter(o => o.alive && o.role !== 'traitor' && d2(o, p) < KILL_R ** 2).sort((a, b) => d2(a, p) - d2(b, p))[0];
        if (tgt) {
          tgt.alive = false; tgt.ghost = true; tgt.use = null; st.bodies.push({ s: tgt.s, x: tgt.x, y: tgt.y });
          p.cd = st.killcd; st.events.push({ k: 'kill', by: p.s, who: tgt.s, x: tgt.x, y: tgt.y, at: st.tick + 1 });
          // bots who could see it remember who did it
          st.pl.forEach(o => { if (o.alive && o.bot && o !== p && d2(o, p) < VIS ** 2) o.mem.saw.push(p.s); });
          checkWin(st);
        }
      }
      if (i.report && p.alive) {
        const b = st.bodies.find(b => d2(b, p) < REPORT_R ** 2);
        if (b) callMeeting(st, p.s, b.s);
        else if (d2(p, BUTTON) < (USE_R + 20) ** 2 && p.button > 0 && st.emergCD <= 0) { p.button--; callMeeting(st, p.s, null); }
      }
    }
    if (st.ph === 'meeting' && st.meeting) {
      if (i.vote != null && p.alive && st.meeting.step === 'vote' && st.meeting.votes[s] === undefined) {
        const v = i.vote === -1 ? -1 : +i.vote;
        if (v === -1 || (st.pl[v] && st.pl[v].alive)) st.meeting.votes[s] = v;
      }
      if (i.say && p.alive && st.meeting.chat.length < 60 && (st.meeting.said[s] || 0) < 6) {
        const q = SAY.find(x => x.k === i.say.k); if (q) {
          let t = q.t;
          if (q.p) { const o = st.pl[+i.say.p]; if (!o) return; t = t.replace('{p}', o.name); }
          if (q.room) { const r = ROOMS.find(r => r.n === i.say.room); if (!r) return; t = t.replace('{room}', r.n); }
          st.meeting.chat.push({ s, t }); st.meeting.said[s] = (st.meeting.said[s] || 0) + 1;
        }
      }
    }
  },
  step(st, dt) {
    st.tick++; st.events = st.events.filter(e => e.at >= st.tick);   // each event is sent with one snapshot
    if (st.done) return;
    st.t += dt;
    if (st.ph === 'intro') { st.phT -= dt; if (st.phT <= 0) st.ph = 'play'; return; }
    if (st.ph === 'meeting') return stepMeeting(st, dt);
    if (st.ph === 'result') { st.phT -= dt; if (st.phT <= 0) { st.ph = 'play'; st.meeting = null; newRound(st); st.emergCD = 15; checkWin(st); } return; }
    st.emergCD = Math.max(0, st.emergCD - dt);
    for (const p of st.pl) {
      if (p.role === 'traitor' && p.alive) p.cd = Math.max(0, p.cd - dt);
      // walking, sliding along walls
      const sp = SPEED * (p.ghost ? 1.15 : 1) * dt;
      if (p.mx || p.my) {
        if (p.mx) p.face = Math.sign(p.mx);
        const nx = p.x + p.mx * sp, ny = p.y + p.my * sp;
        if (inside(nx, ny)) { p.x = nx; p.y = ny; } else if (inside(nx, p.y)) p.x = nx; else if (inside(p.x, ny)) p.y = ny;
        p.use = null;
      }
      // tasks: hold Use at a console (traitors only pretend)
      const near = TASKS.find(t => d2(t, p) < USE_R ** 2);
      const mine = near && p.tasks.find(x => x.id === near.id && !x.done);
      if (p.useHeld && near && !(p.mx || p.my)) {
        p.use = { id: near.id, prog: Math.min(1, (p.use?.id === near.id ? p.use.prog : 0) + dt / near.dur) };
        if (p.use.prog >= 1) {
          if (mine && p.role === 'crew') { mine.done = true; st.events.push({ k: 'task', s: p.s, at: st.tick }); checkWin(st); }
          p.use = null; p.useHeld = false;
        }
      } else if (!p.useHeld) p.use = null;
    }
  },
  botInput(st, s) { return think(st, st.pl[s]); },
  snapshot(st, seat, frame) {
    const me = st.pl[seat], seeAll = !me.alive || st.ph === 'meeting' || st.ph === 'result' || st.done;
    const vis = me.role === 'traitor' ? VIS_T : VIS;
    const canSee = o => o === me || seeAll || (o.alive && d2(o, me) < (vis + 30) ** 2);
    const show = st.pl.filter(o => canSee(o) && (me.ghost || o.alive || st.ph !== 'play'));
    const total = st.pl.filter(p => p.role === 'crew').reduce((a, p) => a + p.tasks.length, 0), done = st.pl.filter(p => p.role === 'crew').reduce((a, p) => a + p.tasks.filter(t => t.done).length, 0);
    const near = st.ph === 'play' ? TASKS.find(t => d2(t, me) < USE_R ** 2) : null;
    const snap = {
      ph: st.ph, phT: Math.max(0, Math.round(st.phT * 10) / 10), bar: total ? done / total : 0,
      me: { s: seat, x: Math.round(me.x), y: Math.round(me.y), alive: me.alive, role: me.role, button: me.button, cd: Math.ceil(me.cd),
        tasks: me.tasks.map(t => ({ id: t.id, done: t.done })), use: me.use ? Math.round(me.use.prog * 100) / 100 : null,
        canUse: !!near && !(me.role === 'traitor' && !me.alive), useName: near ? near.n : null,
        canKill: me.role === 'traitor' && me.alive && me.cd <= 0 && st.pl.some(o => o.alive && o.role !== 'traitor' && d2(o, me) < KILL_R ** 2),
        canReport: me.alive && (st.bodies.some(b => d2(b, me) < REPORT_R ** 2) || (d2(me, BUTTON) < (USE_R + 20) ** 2 && me.button > 0 && st.emergCD <= 0)),
        bodyNear: me.alive && st.bodies.some(b => d2(b, me) < REPORT_R ** 2),
        mates: me.role === 'traitor' ? st.pl.filter(o => o.role === 'traitor' && o !== me).map(o => o.s) : [] },
      pl: show.map(o => ({ s: o.s, x: Math.round(o.x), y: Math.round(o.y), f: o.face, a: o.alive ? 1 : 0, m: (o.mx || o.my) ? 1 : 0, n: o.name })),
      bodies: st.bodies.filter(b => seeAll || d2(b, me) < (vis + 30) ** 2).map(b => ({ s: b.s, x: Math.round(b.x), y: Math.round(b.y) })),
      ev: st.events.filter(e => e.at === st.tick).filter(e => e.k === 'kill' ? (e.by === seat || e.who === seat || d2(e, me) < vis ** 2) : e.s === seat).map(e => e.k === 'kill' ? (e.who === seat ? 'died' : 'kill') : 'task'),
      names: st.p.map(p => p.name),
    };
    if (st.meeting) {
      const m = st.meeting;
      snap.meeting = { step: m.step, by: m.by, body: m.body, t: Math.ceil(m.t), chat: m.chat.slice(-14), voted: Object.keys(m.votes).map(Number),
        alive: st.pl.map(p => p.alive ? 1 : 0), my: m.votes[seat], result: m.result || null,
        tally: m.step === 'done' ? m.tally : null };
    }
    if (st.done) snap.done = st.done;
    return snap;
  },
  mount(el, ctx) { return mountStation(el, ctx); },
};
function callMeeting(st, by, body) {
  st.ph = 'meeting';
  st.meeting = { step: 'talk', t: 20, by, body, votes: {}, chat: [], said: {}, result: null };
  st.pl.forEach(p => { p.mx = p.my = 0; p.use = null; p.useHeld = false; });
}
function stepMeeting(st, dt) {
  const m = st.meeting; m.t -= dt;
  const alive = living(st);
  if (m.step === 'talk' && m.t <= 0) { m.step = 'vote'; m.t = 30; }
  if (m.step === 'vote' && (m.t <= 0 || alive.every(p => m.votes[p.s] !== undefined))) {
    const tally = {}; alive.forEach(p => { const v = m.votes[p.s] ?? -1; tally[v] = (tally[v] || 0) + 1; });
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const out = top.length && (top.length === 1 || top[0][1] > top[1][1]) && +top[0][0] !== -1 ? +top[0][0] : null;
    if (out != null) { const p = st.pl[out]; p.alive = false; p.ghost = true; m.result = { out, traitor: p.role === 'traitor' }; }
    else m.result = { out: null };
    m.tally = tally; m.step = 'done'; st.ph = 'result'; st.phT = 6; st.bodies = [];
    checkWin(st);
  }
}
function checkWin(st) {
  if (st.done || st.ph === 'meeting' || st.ph === 'result') return;   // a vote's result is shown first; checked again after
  const crew = st.pl.filter(p => p.role === 'crew'), tr = st.pl.filter(p => p.role === 'traitor');
  const aliveT = tr.filter(p => p.alive).length, aliveC = crew.filter(p => p.alive).length;
  let side = null, why = '';
  if (crew.every(p => p.tasks.every(t => t.done))) { side = 'crew'; why = 'Every task is done'; }
  else if (!aliveT) { side = 'crew'; why = tr.length > 1 ? 'The traitors were voted out' : 'The traitor was voted out'; }
  else if (aliveT >= aliveC) { side = 'traitor'; why = 'The traitor took over the station'; }
  if (side) st.done = { w: (side === 'crew' ? crew : tr).map(p => p.s), side, why, roles: st.pl.map(p => p.role) };
}

// ---------- bots ----------
function steerTo(p, pt) {
  const dx = pt.x - p.x, dy = pt.y - p.y, l = Math.hypot(dx, dy);
  return l < 6 ? { mx: 0, my: 0 } : { mx: dx / l, my: dy / l };
}
function walk(p, goal) {
  const m = p.mem;
  if (!m.path.length || m.goalKey !== `${Math.round(goal.x)},${Math.round(goal.y)}`) { m.path = route(p, goal); m.goalKey = `${Math.round(goal.x)},${Math.round(goal.y)}`; }
  while (m.path.length && d2(m.path[0], p) < 14 ** 2) m.path.shift();
  // stuck on a corner: re-plan from here
  if (m.lastX != null && Math.abs(m.lastX - p.x) + Math.abs(m.lastY - p.y) < 0.5 && m.path.length) { m.stuck = (m.stuck || 0) + 1; if (m.stuck > 8) { m.path = route(p, goal); m.stuck = 0; } } else m.stuck = 0;
  m.lastX = p.x; m.lastY = p.y;
  return m.path.length ? steerTo(p, m.path[0]) : { mx: 0, my: 0 };
}
function think(st, p) {
  const m = p.mem;
  if (st.done) return null;
  if (st.ph === 'meeting' && st.meeting) return meetingBot(st, p);
  if (st.ph !== 'play') return { mx: 0, my: 0 };
  if (!p.alive && p.role === 'traitor') return { mx: 0, my: 0 };
  // crew (and ghosts): report a body you can see, otherwise do your tasks
  if (p.alive) {
    const body = st.bodies.find(b => d2(b, p) < VIS ** 2);
    if (body && p.role === 'crew') { if (d2(body, p) < (REPORT_R - 20) ** 2) return { mx: 0, my: 0, report: 1 }; return walk(p, body); }
  }
  if (p.role === 'traitor') {
    if (p.cd <= 8) {
      // stalk whoever is most on their own, and strike once nobody else could see it
      const crew = st.pl.filter(o => o.alive && o.role === 'crew');
      const lonely = o => crew.filter(w => w !== o && d2(w, o) < 450 ** 2).length;
      const mark = crew.sort((a, b) => lonely(a) - lonely(b) || d2(a, p) - d2(b, p))[0];
      if (mark && p.cd > 0) return d2(mark, p) < 160 ** 2 ? { mx: 0, my: 0 } : walk(p, mark);
    }
    if (p.cd <= 0 && (st.p[p.s]?.level || 2) === 1) { const near = st.pl.find(o => o.alive && o.role === 'crew' && d2(o, p) < (KILL_R - 14) ** 2); if (near) return { mx: 0, my: 0, kill: 1 }; }   // Easy: strikes in front of anyone
    if (p.cd <= 0) {
      // a lone target: nobody else alive could see it happen
      const prey = st.pl.filter(o => o.alive && o.role === 'crew' && d2(o, p) < 520 ** 2)
        .filter(o => !st.pl.some(w => w.alive && w !== o && w !== p && w.role === 'crew' && (d2(w, o) < VIS ** 2 || d2(w, p) < VIS ** 2)))
        .sort((a, b) => d2(a, p) - d2(b, p))[0];
      if (prey) { if (d2(prey, p) < (KILL_R - 14) ** 2) { m.goal = null; return { mx: 0, my: 0, kill: 1 }; } return walk(p, prey); }
      const crew = st.pl.filter(o => o.alive && o.role === 'crew'), lonely = o => crew.filter(w => w !== o && d2(w, o) < 450 ** 2).length;
      const mark = crew.sort((a, b) => lonely(a) - lonely(b) || d2(a, p) - d2(b, p))[0];
      if (mark) return d2(mark, p) < 130 ** 2 ? { mx: 0, my: 0 } : walk(p, mark);   // shadow them until the coast is clear
    }
    // otherwise wander between consoles and pretend
    if (!m.goal || d2(m.goal, p) < 20 ** 2) { if (m.wait > 0) { m.wait -= TICK; return { mx: 0, my: 0, use: 1 }; } const t = TASKS[Math.floor(Math.random() * TASKS.length)]; m.goal = { x: t.x, y: t.y + 10 }; m.wait = 20 + Math.floor(Math.random() * 40); }
    return walk(p, m.goal);
  }
  const todo = p.tasks.filter(t => !t.done).map(t => TASKS[t.id]);
  if (!todo.length) { // done: hang around the mess hall
    if (!m.goal || d2(m.goal, p) < 20 ** 2) m.goal = { x: 900 + Math.random() * 220, y: 150 + Math.random() * 160 };
    return walk(p, m.goal);
  }
  const lv = st.p[p.s]?.level || 2;
  if (lv >= 4) { m.idle = 0; m.detour = null; }                   // Expert and Godlike crew don't dawdle
  if (m.idle > 0) { m.idle -= TICK * (lv === 1 ? 0.5 : 1); return { mx: 0, my: 0 }; }        // people dawdle between tasks
  if (m.detour) { if (d2(m.detour, p) < 30 ** 2) m.detour = null; else return walk(p, m.detour); }
  const t = todo.sort((a, b) => d2(a, p) - d2(b, p))[0];
  if (d2(t, p) < (USE_R - 12) ** 2) { if (!p.use && m.wasUsing) { m.idle = 45 + Math.floor(Math.random() * 90); if (Math.random() < 0.55) { const r = ROOMS[Math.floor(Math.random() * ROOMS.length)]; m.detour = { x: r.x + r.w / 2, y: r.y + r.h / 2 + 30 }; } } m.wasUsing = !!p.use; return { mx: 0, my: 0, use: 1 }; }
  m.wasUsing = false;
  return walk(p, t);
}
function meetingBot(st, p) {
  const M = st.meeting, m = p.mem;
  if (!p.alive || M.step !== 'vote') return null;
  if (M.votes[p.s] !== undefined) return null;
  m.think = (m.think || 0) + TICK;
  if (m.think < 8 + p.s * 5) return null;            // take a moment, like a person would
  m.think = 0;
  const alive = living(st).filter(o => o !== p), lv = st.p[p.s]?.level || 2;
  if (lv === 1) return { vote: Math.random() < 0.4 ? -1 : alive[Math.floor(Math.random() * alive.length)].s };
  if (lv === 5 && p.role === 'crew') {   // Godlike crew just knows
    const tr = alive.find(o => o.role === 'traitor');
    if (tr) return !(M.said[p.s] > 0) ? { say: { k: 'saw', p: tr.s } } : { vote: tr.s };
  }
  if (lv >= 4 && p.role === 'traitor') {   // Expert and Godlike traitors frame whoever was nearest the trouble
    const crew = alive.filter(o => o.role !== 'traitor'), b = st.bodies[st.bodies.length - 1];
    const fall = b ? crew.sort((x, y) => d2(x, b) - d2(y, b))[0] : crew[0];
    if (fall) return !(M.said[p.s] > 0) ? { say: { k: 'saw', p: fall.s } } : { vote: fall.s };
  }
  const seen = m.saw.filter(s => st.pl[s].alive);
  if (seen.length && !(M.said[p.s] > 0)) return { say: { k: 'saw', p: seen[seen.length - 1] } };
  if (seen.length) return { vote: seen[seen.length - 1] };
  // follow the room: whoever is named most in "saw" or "sus" lines
  const named = {};
  for (const c of M.chat) for (const o of alive) if (c.s !== o.s && c.t.includes(st.pl[o.s].name) && !c.t.includes('safe')) named[o.s] = (named[o.s] || 0) + (c.t.includes('saw') ? 2 : 1);
  const top = Object.entries(named).sort((a, b) => b[1] - a[1])[0];
  if (p.role === 'traitor') {
    if (top && st.pl[+top[0]].role !== 'traitor') return { vote: +top[0] };
    if (!(M.said[p.s] > 0)) return { say: { k: Math.random() < 0.5 ? 'tasks' : 'notme' } };
    const pick = alive.filter(o => o.role !== 'traitor'); return { vote: Math.random() < 0.5 ? -1 : pick[Math.floor(Math.random() * pick.length)].s };
  }
  if (top && top[1] >= (lv >= 4 ? 1 : 2) && top[0] != p.s) return { vote: +top[0] };
  if (!(M.said[p.s] > 0)) return { say: Math.random() < 0.5 ? { k: 'room', room: roomAt(p.x, p.y) === 'the halls' ? 'Mess Hall' : roomAt(p.x, p.y) } : { k: 'tasks' } };
  return { vote: -1 };
}

// ---------- drawing ----------
const BODY = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#14b8a6'];
function drawBot(g, x, y, col, face, t, ghost, moving) {
  // an original little station bot: round body, big eyes, an antenna with a light, stubby feet
  const bob = moving ? Math.sin(t * 14) * 2 : Math.sin(t * 2.5) * 1;
  g.save(); g.translate(x, y + bob); if (ghost) g.globalAlpha = .5;
  if (!ghost) { g.fillStyle = '#0006'; g.beginPath(); g.ellipse(0, R + 4 - bob, R * .9, 5, 0, 0, 7); g.fill(); g.fillStyle = shade(col, -40); for (const fx of [-8, 8]) { g.beginPath(); g.ellipse(fx + (moving ? Math.sin(t * 14 + fx) * 3 : 0), R - 2, 6, 5, 0, 0, 7); g.fill(); } }
  g.strokeStyle = shade(col, -50); g.lineWidth = 2; g.beginPath(); g.moveTo(0, -R + 2); g.lineTo(face * 3, -R - 10); g.stroke();
  g.fillStyle = '#fde047'; g.beginPath(); g.arc(face * 3, -R - 11, 3.4, 0, 7); g.fill();
  const grd = g.createRadialGradient(-6, -8, 2, 0, 0, R + 2); grd.addColorStop(0, shade(col, 45)); grd.addColorStop(1, col);
  g.fillStyle = grd; g.beginPath();
  if (ghost) { g.arc(0, -2, R, Math.PI, 0); for (let k = 0; k <= 6; k++) g.lineTo(R - k * R / 3, R - 4 + (k % 2 ? 5 : 0) + Math.sin(t * 6 + k) * 2); g.closePath(); } else g.arc(0, 0, R, 0, 7);
  g.fill();
  for (const ex of [-6, 6]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex + face * 3, -3, 5, 6, 0, 0, 7); g.fill(); g.fillStyle = '#0b1220'; g.beginPath(); g.arc(ex + face * 5, -2, 2.6, 0, 7); g.fill(); }
  g.restore();
}
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16), c = v => Math.max(0, Math.min(255, v + amt)); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }
function mountStation(el, ctx) {
  const me = ctx.seat;
  const wrap = h('div', { class: 'ss-wrap' }), cv = h('canvas', { class: 'ss-cv' }), hud = h('div', { class: 'ss-hud' }), over = h('div', { class: 'ss-over' });
  const btns = h('div', { class: 'ss-btns' }), stick = h('div', { class: 'ss-stick' }, h('i'));
  const bUse = h('button', { class: 'ss-b use' }, 'USE'), bRep = h('button', { class: 'ss-b rep' }, 'REPORT'), bKill = h('button', { class: 'ss-b kill' }, 'KILL');
  btns.append(bKill, bRep, bUse);
  wrap.append(cv, hud, btns, stick, over); el.append(wrap);
  const g = cv.getContext('2d');
  const art = new Image(); art.src = asset('assets/susstation/station.jpg');
  const ui = {};                                   // meeting picks (which line, which player) for this screen
  let cur = null, prev = null, at = 0, keys = new Set(), joy = null, lastSent = '', overKey = '', hudKey = '';
  const send = extra => { const mv = move(); const o = { mx: mv[0], my: mv[1], ...extra }; const k = JSON.stringify(o); if (extra || k !== lastSent) { lastSent = extra ? '' : k; ctx.input(o); } };
  const move = () => {
    if (joy) return [joy.dx, joy.dy];
    let x = 0, y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x--; if (keys.has('ArrowRight') || keys.has('KeyD')) x++;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y--; if (keys.has('ArrowDown') || keys.has('KeyS')) y++;
    const l = Math.hypot(x, y) || 1; return [x / l, y / l];
  };
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  const kd = e => { if (typing(e)) return; if (['KeyE', 'Space'].includes(e.code)) { send({ use: 1 }); e.preventDefault(); return; } if (e.code === 'KeyQ') return send({ kill: 1 }); if (e.code === 'KeyR') return send({ report: 1 }); if (/Arrow|Key[WASD]/.test(e.code)) { keys.add(e.code); send(); e.preventDefault(); } };
  const ku = e => { if (['KeyE', 'Space'].includes(e.code)) { send({ use: 0 }); return; } keys.delete(e.code); send(); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  // touch: drag anywhere on the left part of the screen
  const jStart = e => { const r = wrap.getBoundingClientRect(); if (e.clientX - r.left > r.width * .6) return; joy = { ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, id: e.pointerId }; stick.style.display = 'block'; stick.style.left = e.clientX - r.left + 'px'; stick.style.top = e.clientY - r.top + 'px'; cv.setPointerCapture?.(e.pointerId); };
  const jMove = e => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), mx = 50; if (l > mx) { dx = dx / l * mx; dy = dy / l * mx; } joy.dx = dx / mx; joy.dy = dy / mx; stick.firstChild.style.transform = `translate(${dx}px,${dy}px)`; send(); };
  const jEnd = e => { if (!joy || e.pointerId !== joy.id) return; joy = null; stick.style.display = 'none'; send(); };
  cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') jStart(e); }); cv.addEventListener('pointermove', jMove); cv.addEventListener('pointerup', jEnd); cv.addEventListener('pointercancel', jEnd);
  const hold = (b, k) => { b.addEventListener('pointerdown', e => { e.preventDefault(); send({ [k]: 1 }); }); if (k === 'use') { b.addEventListener('pointerup', () => send({ use: 0 })); b.addEventListener('pointerleave', () => send({ use: 0 })); } };
  hold(bUse, 'use'); hold(bRep, 'report'); hold(bKill, 'kill');
  const resize = fitCanvas(cv, wrap, g), pace = pacer(20);
  let bgc = null, bgKey = '', bgAt = [0, 0];
  const MARGIN = 0.3;
  const stationAround = (W, H, sc, dpx, x, y) => {
    const ready = art.complete && art.naturalWidth > 0, key = `${W}x${H}x${sc.toFixed(3)}x${dpx}x${ready}`;
    if (bgc && key === bgKey && Math.abs(x - bgAt[0]) < W * MARGIN * .8 / sc && Math.abs(y - bgAt[1]) < H * MARGIN * .8 / sc) return bgc;
    bgc ||= document.createElement('canvas');
    bgc.width = Math.ceil(W * (1 + 2 * MARGIN) * dpx); bgc.height = Math.ceil(H * (1 + 2 * MARGIN) * dpx);
    const q = bgc.getContext('2d'), k = sc * dpx;
    q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = '#04060c'; q.fillRect(0, 0, bgc.width, bgc.height);
    q.setTransform(k, 0, 0, k, bgc.width / 2 - x * k, bgc.height / 2 - y * k);
    q.fillStyle = '#ffffff'; for (const [sx, sy, r] of stars) { q.globalAlpha = .2 + .25 * ((sx * 7 + sy) % 1); q.fillRect(sx, sy, r, r); } q.globalAlpha = 1;
    if (ready) q.drawImage(art, 0, 0, WORLD.w, WORLD.h);
    else { q.fillStyle = '#4b5a75'; for (const r of RECTS) q.fillRect(r.x - 7, r.y - 7, r.w + 14, r.h + 14); q.fillStyle = '#1a2233'; for (const r of RECTS) q.fillRect(r.x, r.y, r.w, r.h); }
    q.font = '700 18px Rajdhani, sans-serif'; q.textAlign = 'left'; q.lineWidth = 4; q.strokeStyle = '#000b'; q.fillStyle = '#ffffffb0';
    for (const r of ROOMS) { q.strokeText(r.n.toUpperCase(), r.x + 14, r.y + r.h - 14); q.fillText(r.n.toUpperCase(), r.x + 14, r.y + r.h - 14); }
    q.fillStyle = '#7f1d1d'; q.beginPath(); q.arc(BUTTON.x, BUTTON.y, 26, 0, 7); q.fill(); q.fillStyle = '#ef4444'; q.beginPath(); q.arc(BUTTON.x, BUTTON.y - 3, 20, 0, 7); q.fill();
    bgKey = key; bgAt = [x, y]; return bgc;
  };
  let fogC = null, fogKey = '', dpxNow = 1;
  // the dark beyond your light, drawn once per screen size and light radius
  const fogFor = (W, H, vr) => {
    const key = `${W}x${H}x${Math.round(vr)}x${dpxNow}`; if (key === fogKey) return fogC;
    fogC ||= document.createElement('canvas'); fogC.width = Math.ceil(W * dpxNow); fogC.height = Math.ceil(H * dpxNow); const q = fogC.getContext('2d');
    const c = dpxNow, fog = q.createRadialGradient(W / 2 * c, H / 2 * c, vr * .72 * c, W / 2 * c, H / 2 * c, vr * c); fog.addColorStop(0, 'rgba(2,4,10,0)'); fog.addColorStop(1, 'rgba(2,4,10,.94)');
    q.clearRect(0, 0, fogC.width, fogC.height); q.fillStyle = fog; q.fillRect(0, 0, fogC.width, fogC.height); fogKey = key; return fogC;
  };
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  // a starfield, drawn once
  const stars = Array.from({ length: 160 }, () => [Math.random() * 2400 - 200, Math.random() * 1500 - 200, Math.random() * 1.4 + .3]);
  let raf;
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!cur) return;
    const W = wrap.clientWidth, H = wrap.clientHeight, now = performance.now() / 1000, k = pace.t();
    if (W < 2 || H < 2 || cv.width < 2 || cv.height < 2) return;   // hidden or not laid out yet
    const P = s => { const a = cur.pl.find(o => o.s === s), b = prev?.pl.find(o => o.s === s); return a && b ? { ...a, x: b.x + (a.x - b.x) * k, y: b.y + (a.y - b.y) * k } : a; };
    const mine = P(me) || cur.me;
    const meeting = cur.ph === 'meeting' || cur.ph === 'result';
    const sc = Math.max(Math.min(W, H) / 560, Math.max(W, H) / 1100);   // phones zoom in so the bots stay a good size
    // the station: stars, the painting, room names and the button, drawn into a cached picture a bit bigger than the screen
    // and only redrawn when you walk near its edge; each frame just copies it (scaling the painting every frame was the main cost)
    const dpx = cv.width / W, bgc = stationAround(W, H, sc, dpx, mine.x, mine.y);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(bgc, Math.round(cv.width / 2 - (mine.x - bgAt[0]) * sc * dpx - bgc.width / 2), Math.round(cv.height / 2 - (mine.y - bgAt[1]) * sc * dpx - bgc.height / 2));
    g.setTransform(dpx, 0, 0, dpx, 0, 0);
    g.save(); g.translate(W / 2, H / 2); g.scale(sc, sc); g.translate(-mine.x, -mine.y);
    // consoles; yours glow until done
    const myTasks = new Map(cur.me.tasks.map(t => [t.id, t.done]));
    for (const t of TASKS) {
      const mineT = myTasks.has(t.id) && !myTasks.get(t.id) && (cur.me.role === 'crew');
      if (mineT) {
        g.fillStyle = `rgba(253,224,71,${.18 + .1 * Math.sin(now * 4)})`; g.beginPath(); g.arc(t.x, t.y, 26, 0, 7); g.fill();
        g.strokeStyle = '#fde047'; g.lineWidth = 2.5; g.beginPath(); g.arc(t.x, t.y, 22 + 3 * Math.sin(now * 4), 0, 7); g.stroke();
        g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(t.x, t.y - 34); g.lineTo(t.x - 7, t.y - 46); g.lineTo(t.x + 7, t.y - 46); g.fill();
      } else if (cur.me.role === 'traitor') { g.strokeStyle = '#ffffff40'; g.lineWidth = 1.5; g.beginPath(); g.arc(t.x, t.y, 18, 0, 7); g.stroke(); }
    }
    for (const b of cur.bodies) { g.save(); g.translate(b.x, b.y); g.fillStyle = BODY[b.s]; g.beginPath(); g.ellipse(0, 6, R, 9, 0, 0, 7); g.fill(); g.fillStyle = '#e2e8f0'; g.fillRect(-3, -6, 6, 12); g.fillStyle = '#7f1d1d'; g.beginPath(); g.ellipse(4, 12, 12, 4, 0, 0, 7); g.fill(); g.restore(); }
    const drawOrder = cur.pl.map(o => P(o.s)).sort((a, b) => a.y - b.y);
    for (const o of drawOrder) {
      drawBot(g, o.x, o.y, BODY[o.s], o.f || 1, now + o.s, !o.a, o.m);
      g.font = '600 13px Rajdhani, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000a';
      const tag = o.s === me ? 'You' : o.n, mate = cur.me.mates.includes(o.s);
      g.strokeText(tag, o.x, o.y - R - 20); g.fillStyle = mate ? '#f87171' : '#f1f5f9'; g.fillText(tag, o.x, o.y - R - 20);
    }
    g.restore();
    // what you can see: dark beyond your light (ghosts and meetings see everything)
    if (cur.me.alive && !meeting) {
      const vr = (cur.me.role === 'traitor' ? VIS_T : VIS) * sc;
      dpxNow = cv.width / W; const fc = fogFor(W, H, vr); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fc, 0, 0); g.setTransform(dpxNow, 0, 0, dpxNow, 0, 0);
    }
  };
  raf = requestAnimationFrame(draw);
  const renderHud = () => {
    const m = cur.me, names = cur.names;
    const list = m.role === 'crew' || !m.alive ? m.tasks.map(t => h('div', { class: t.done ? 'done' : '' }, `${TASKS[t.id].room}: ${TASKS[t.id].n}`)) : [h('div', null, 'Fake tasks: stand at consoles'), h('div', null, 'and hold Use')];
    hud.replaceChildren(...[
      h('div', { class: 'ss-bar' }, h('span', null, 'CREW TASKS'), h('i', null, h('b', { style: { width: `${Math.round(cur.bar * 100)}%` } }))),
      h('div', { class: 'ss-tasks' }, h('b', { class: m.role === 'traitor' ? 'tr' : '' }, !m.alive ? 'You are a ghost' : m.role === 'traitor' ? (m.mates.length ? `TRAITOR · with ${m.mates.map(s => names[s]).join(', ')}` : 'TRAITOR') : 'CREW'), list),
      m.use != null ? h('div', { class: 'ss-prog' }, h('span', null, m.useName || ''), h('i', null, h('b', { style: { width: `${Math.round(m.use * 100)}%` } }))) : null].filter(Boolean));
    bUse.disabled = !m.canUse; bUse.textContent = m.canUse && m.useName ? 'USE' : 'USE';
    bRep.disabled = !m.canReport; bRep.textContent = m.bodyNear ? 'REPORT' : 'MEETING';
    bKill.style.display = m.role === 'traitor' && m.alive ? '' : 'none'; bKill.disabled = !m.canKill; bKill.textContent = m.cd > 0 ? `KILL ${m.cd}` : 'KILL';
  };
  const renderOver = () => {
    const c = cur, names = c.names;
    over.replaceChildren(); over.className = 'ss-over';
    if (c.done) {
      over.className = 'ss-over on';
      const crewWon = c.done.side === 'crew', iWon = c.done.w.includes(me);
      over.append(h('div', { class: 'ss-card ' + (crewWon ? 'crew' : 'tr') }, h('h2', null, crewWon ? 'Crew wins!' : 'Traitor wins!'), h('p', null, c.done.why),
        h('div', { class: 'ss-roles' }, names.map((n, s) => h('div', null, h('i', { style: { background: BODY[s] } }), s === me ? 'You' : n, h('span', { class: c.done.roles[s] === 'traitor' ? 'tr' : '' }, c.done.roles[s] === 'traitor' ? 'Traitor' : 'Crew')))),
        h('p', { class: 'muted' }, iWon ? 'You won.' : 'Better luck next time.'),
        ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'Waiting for the host…')));
      return;
    }
    if (c.ph === 'intro') {
      over.className = 'ss-over on';
      over.append(h('div', { class: 'ss-card intro ' + (c.me.role === 'traitor' ? 'tr' : 'crew') }, h('small', null, 'You are'), h('h2', null, c.me.role === 'traitor' ? 'The Traitor' : 'Crew'),
        h('p', null, c.me.role === 'traitor' ? 'Blend in. Pick them off when nobody is looking.' : 'Do your tasks. Find the traitor.')));
      return;
    }
    if (c.meeting) {
      const M = c.meeting; over.className = 'ss-over on';
      if (M.step === 'done' && M.result) {
        const r = M.result;
        over.append(h('div', { class: 'ss-card' }, h('h2', null, r.out == null ? 'No one was voted out' : `${r.out === me ? 'You were' : names[r.out] + ' was'} voted out`),
          r.out != null ? h('p', { class: r.traitor ? 'tr' : '' }, r.traitor ? 'They were the traitor.' : 'They were not the traitor.') : h('p', null, 'The vote was a skip or a tie.')));
        return;
      }
      const iAlive = !!M.alive[me], canVote = M.step === 'vote' && iAlive && M.my === undefined;
      const S = ui;
      const seats = names.map((n, s) => h('button', { class: 'ss-seat' + (M.alive[s] ? '' : ' dead') + (M.voted.includes(s) ? ' voted' : '') + (M.my === s ? ' mine' : ''), disabled: !(canVote && M.alive[s] && s !== me) && !(S.pickFor && M.alive[s]),
        onclick: () => { if (S.pickFor) { const k = S.pickFor; S.pickFor = null; ctx.input({ say: { k, p: s } }); renderOver(); return; } ctx.input({ vote: s }); } },
        h('i', { style: { background: BODY[s] } }), h('b', null, s === me ? 'You' : n), h('span', null, !M.alive[s] ? 'dead' : M.voted.includes(s) ? 'voted' : '')));
      const chat = h('div', { class: 'ss-chat' }, M.chat.length ? M.chat.map(x => h('div', null, h('i', { style: { background: BODY[x.s] } }), h('b', null, x.s === me ? 'You' : names[x.s]), ' ', x.t)) : h('div', { class: 'muted' }, 'Quick chat shows up here'));
      const quick = iAlive ? h('div', { class: 'ss-say' },
        S.pickFor ? h('div', { class: 'muted' }, 'Tap a player above for that line', btn('Cancel', () => { S.pickFor = null; renderOver(); }, 'ghost')) :
        S.pickRoom ? [...ROOMS.map(r => h('button', { onclick: () => { S.pickRoom = false; ctx.input({ say: { k: 'room', room: r.n } }); renderOver(); } }, r.n)), btn('Cancel', () => { S.pickRoom = false; renderOver(); }, 'ghost')] :
          SAY.map(q => h('button', { onclick: () => { if (q.p) { S.pickFor = q.k; renderOver(); } else if (q.room) { S.pickRoom = true; renderOver(); } else ctx.input({ say: { k: q.k } }); } }, q.t.replace('{p}', '…').replace('{room}', '…')))) : null;
      over.append(h('div', { class: 'ss-card meet' },
        h('div', { class: 'ss-mhead' }, h('h2', null, M.body != null ? `${M.by === me ? 'You' : names[M.by]} found ${names[M.body]}'s body` : `${M.by === me ? 'You' : names[M.by]} called a meeting`),
          h('span', null, M.step === 'talk' ? `Talk ${M.t}s` : `Vote ${M.t}s`)),
        M.step === 'talk' ? h('p', { class: 'muted' }, 'Say where you were and what you saw. Voting opens in a moment.') : null,
        h('div', { class: 'ss-seats' }, seats),
        canVote ? btn('Skip vote', () => ctx.input({ vote: -1 }), 'ghost') : M.step === 'vote' && iAlive ? h('p', { class: 'muted' }, 'Vote in. Waiting for the others…') : !iAlive ? h('p', { class: 'muted' }, 'Ghosts can\'t vote.') : null,
        quick, chat));
    }
  };
  return {
    update(snap) {
      prev = cur; cur = snap; at = performance.now(); pace.got();
      for (const e of snap.ev || []) { if (e === 'kill') { sfx('zap'); buzz([60, 30, 60]); } if (e === 'died') { sfx('zap'); buzz([200]); } if (e === 'task') sfx('taskdone'); }
      if (prev && prev.ph !== 'meeting' && snap.ph === 'meeting') { sfx('alarm'); buzz([100, 60, 100]); }
      const hk = JSON.stringify([snap.bar, { ...snap.me, x: 0, y: 0 }, snap.ph]); if (hk !== hudKey) { hudKey = hk; renderHud(); }
      const ok = JSON.stringify([snap.ph, snap.meeting, snap.done, snap.ph === 'intro' ? snap.me.role : 0]); if (ok !== overKey) { overKey = ok; renderOver(); }
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
  };
}
