import { mountPit } from './snakepit-view.js';

// Snake Pit: real-time arena. Eat whatever crawls to grow, make others crash into you, don't touch anyone's body.
// The drawing is in snakepit-view.js.
export const R = 2600; const SP = 12, BASE = 14, FOOD_MIN = 520;
// ten kinds of snake, in the order of the strips in skins.webp: the colour is for names and tables
export const SKINS = ['#4ade80', '#ef4444', '#c8965a', '#22b8e6', '#cbb894', '#ff9a86', '#facc15', '#b07be0', '#e5e7eb', '#fb923c'];
const NPC = ['Noodle', 'Sir Hiss', 'Zigzag', 'Mamba', 'Wiggles', 'Slinky', 'Viper', 'Danger Noodle', 'Kaa-boom', 'Ribbon', 'Spaghetti', 'Twist'];
export const len = m => 40 + m * 5;
const rad = m => 7 + Math.sqrt(m) * 0.95;
const rnd = n => Math.floor(Math.random() * n);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));   // any angle, brought back between -180 and 180 degrees
const turnRate = m => 4.4 - Math.min(2.6, m / 260);
const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

function spawnPoint(st) {
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * (R - 500);
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (st.snakes.every(s => !s.alive || dist2(s.x, s.y, x, y) > 400 ** 2)) return [x, y];
  }
  return [0, 0];
}
function makeSnake(st, seat, name, color) {
  const [x, y] = spawnPoint(st), a = Math.random() * Math.PI * 2;
  const pts = []; for (let k = 0; k < 12; k++) pts.push([x - Math.cos(a) * k * SP, y - Math.sin(a) * k * SP]);
  return { id: st.nextId++, seat, name, color, ins: 0, x, y, a, tgt: a, boost: false, mass: BASE, best: BASE, pts, alive: true, kills: 0, deathAt: 0, killer: null, born: st.t };
}
function addFood(st, x, y, v, c) { st.food.push({ id: st.foodId++, x, y, v, c: c ?? rnd(SKINS.length) }); st.foodDirty = true; }
function scatterFood(st) {
  if (st.food.length > 1700) { st.food = st.food.filter((f, k) => f.v > 3 || k % 3); st.foodDirty = true; }
  while (st.food.length < FOOD_MIN + st.snakes.length * 25) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (R - 40);
    addFood(st, Math.cos(a) * d, Math.sin(a) * d, [1, 1, 1, 1, 2, 2, 3][rnd(7)]);
  }
}
function kill(st, s, by) {
  s.alive = false; s.deathAt = st.t; s.killer = by ? by.name : null;
  if (by) by.kills++;
  // the body turns into a trail of mice, lizards and eggs
  const per = Math.max(1, Math.round(s.mass * 0.7 / Math.max(1, s.pts.length / 4)));
  s.pts.forEach((p, k) => { if (k % 4 === 0) addFood(st, p[0] + (Math.random() - 0.5) * 14, p[1] + (Math.random() - 0.5) * 14, Math.min(16, per), SKINS.indexOf(s.color)); });
  st.events.push({ k: 'die', id: s.id, x: s.x, y: s.y, by: by?.id ?? null });
}

export default {
  meta: { levels: true, id: 'snakepit', name: 'Snake Pit', min: 1, max: 6, realtime: true, hz: 30, wide: true,
    blurb: 'Real-time snake arena. Grow big, cut people off, don\'t crash.',
    rules: 'Steer your snake with the mouse (or WASD/arrows), or on a phone by touching where you want to go. Eat crickets, beetles, eggs, frogs and mice to grow longer. If your head touches another snake\'s body you\'re out and leave a trail of food behind, so the trick is to make others crash into <b>you</b>. Hold the mouse button, Space or the Boost button to speed up; boosting burns a little length. Wild snakes roam the arena too. You can respawn as many times as you like. When the timer runs out, the biggest snake of the round wins.<br><br>Best on a computer or a phone held sideways. Everyone online plays at once; on one device, only the first player steers.',
    options: [
      { key: 'dur', label: 'Round', def: 180, choices: [['3 min', 180], ['5 min', 300], ['Endless', 0]] },
      { key: 'wild', label: 'Wild snakes', def: 6, choices: [['None', 0], ['A few', 6], ['Lots', 12]] },
    ] },
  setup(p, o = {}) {
    const st = { p, t: 0, dur: o.dur ?? 180, snakes: [], food: [], nextId: 1, foodId: 1, inp: {}, events: [], done: null, foodDirty: true };
    p.forEach((pl, i) => st.snakes.push(makeSnake(st, i, pl.name, SKINS[i % SKINS.length])));
    const wild = o.wild ?? 6;
    for (let k = 0; k < wild; k++) st.snakes.push(makeSnake(st, -1, NPC[k % NPC.length], SKINS[(k + 6) % SKINS.length]));
    st.snakes.forEach(s => { if (s.seat < 0) s.mass = BASE + rnd(60); });
    scatterFood(st);
    return st;
  },
  input(st, seat, i) {
    const s = st.snakes.find(x => x.seat === seat); if (!s) return;
    if (typeof i.a === 'number' && isFinite(i.a)) s.tgt = wrap(i.a);
    s.boost = !!i.b;
    if (i.respawn && !s.alive && st.t - s.deathAt > 1.2 && !st.done) {
      const n = makeSnake(st, seat, s.name, s.color); n.kills = s.kills; n.best = s.best; Object.assign(s, n, { id: s.id });
    }
  },
  step(st, dt) {
    if (st.done) return;
    st.t += dt; st.events = [];
    // wild snakes come back after a while
    for (const s of st.snakes) if (!s.alive && (s.seat < 0 || st.p[s.seat]?.bot) && st.t - s.deathAt > 3) { const n = makeSnake(st, s.seat, s.name, s.color); Object.assign(s, n, { id: s.id, kills: s.kills, best: s.best }); if (s.seat < 0) s.mass = BASE + rnd(40); }
    // wild snakes steer themselves (bots in player seats get the same brain through botInput)
    for (const s of st.snakes) if (s.alive && s.seat < 0) { const i = think(st, s); s.tgt = i.a; s.boost = !!i.b; }
    // move
    for (const s of st.snakes) {
      if (!s.alive) continue;
      const turn = turnRate(s.mass) * dt;
      s.a = wrap(s.a + Math.max(-turn, Math.min(turn, wrap(s.tgt - s.a))));
      const boosting = s.boost && s.mass > BASE + 2;
      const v = boosting ? 330 : 170;
      s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
      if (boosting) { s.boostAcc = (s.boostAcc || 0) + dt * 9; if (s.boostAcc >= 1) { const m = Math.floor(s.boostAcc); s.boostAcc -= m; s.mass -= m; const t = s.pts[s.pts.length - 1]; addFood(st, t[0], t[1], m, SKINS.indexOf(s.color)); } }
      s.boosting = boosting;
      // body: a point every SP units along the way the head went. ins counts them, so a point keeps its number
      s.pts[0] = [s.x, s.y];
      for (let d; (d = Math.hypot(s.x - s.pts[1][0], s.y - s.pts[1][1])) >= SP;) { const p = s.pts[1]; s.pts.splice(1, 0, [p[0] + (s.x - p[0]) * SP / d, p[1] + (s.y - p[1]) * SP / d]); s.ins++; }
      const want = Math.ceil(len(s.mass) * 1.7 / SP) + 1;
      if (s.pts.length > want) s.pts.length = want;
      s.best = Math.max(s.best, s.mass);
      if (Math.hypot(s.x, s.y) > R - rad(s.mass)) kill(st, s, null);
    }
    // collisions through a coarse grid of body points
    const G = 80, grid = new Map(), key = (x, y) => (Math.floor(x / G) + 100) * 1000 + Math.floor(y / G) + 100;
    for (const s of st.snakes) if (s.alive) { const r = rad(s.mass); for (let k = 2; k < s.pts.length; k++) { const p = s.pts[k], kk = key(p[0], p[1]); let c = grid.get(kk); if (!c) grid.set(kk, c = []); c.push([p[0], p[1], r, s]); } }
    for (const s of st.snakes) {
      if (!s.alive) continue;
      const r = rad(s.mass) * 0.7, gx = Math.floor(s.x / G), gy = Math.floor(s.y / G);
      let hit = null;
      for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) {
        const c = grid.get((gx + dx + 100) * 1000 + gy + dy + 100); if (!c) continue;
        for (const [x, y, rb, o] of c) if (o !== s && o.alive && dist2(s.x, s.y, x, y) < (r + rb) ** 2) { hit = o; break; }
      }
      if (hit) kill(st, s, hit);
    }
    // eating
    for (const s of st.snakes) {
      if (!s.alive) continue;
      const reach = rad(s.mass) + 16;
      for (let k = st.food.length - 1; k >= 0; k--) {
        const f = st.food[k];
        if (Math.abs(f.x - s.x) < reach + 10 && Math.abs(f.y - s.y) < reach + 10 && dist2(f.x, f.y, s.x, s.y) < (reach + f.v * 1.5) ** 2) { s.mass += f.v; st.food.splice(k, 1); st.foodDirty = true; st.events.push({ k: 'eat', id: s.id }); }
      }
    }
    scatterFood(st);
    if (st.dur && st.t >= st.dur) {
      const ranked = st.snakes.filter(s => s.seat >= 0).sort((a, b) => b.best - a.best);
      st.done = { w: [ranked[0].seat], table: ranked.map(s => ({ seat: s.seat, name: s.name, best: s.best, kills: s.kills, color: s.color })) };
    }
  },
  botInput(st, seat) { const s = st.snakes.find(x => x.seat === seat); return s && s.alive ? think(st, s) : { respawn: 1 }; },
  snapshot(st, seat, frame) {
    const me = st.snakes.find(x => x.seat === seat);
    const focus = me && me.alive ? me : (st.snakes.filter(s => s.alive).sort((a, b) => b.mass - a.mass)[0] || me);
    const cx = focus?.x || 0, cy = focus?.y || 0, zoom = 1 + Math.max(0, rad(focus?.mass || BASE) - 10) / 30, VR = 1300 * zoom;
    const snakes = [];
    for (const s of st.snakes) {
      if (!s.alive) continue;
      if (!s.pts.some((p, k) => k % 4 === 0 && Math.abs(p[0] - cx) < VR && Math.abs(p[1] - cy) < VR)) continue;
      // the head, then every second body point, always the same ones, so the body lies still while the head moves on
      const pts = [Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10]; for (let k = 1; k < s.pts.length; k++) if ((s.ins - k) % 2 === 0 || k === s.pts.length - 1) pts.push(Math.round(s.pts[k][0]), Math.round(s.pts[k][1]));
      snakes.push({ i: s.id, n: s.name, c: SKINS.indexOf(s.color), a: Math.round(s.a * 100) / 100, r: Math.round(rad(s.mass) * 10) / 10, b: s.boosting ? 1 : 0, p: pts });
    }
    const snap = { T: Math.round(st.t * 1000) / 1000, t: Math.round((st.dur ? Math.max(0, st.dur - st.t) : st.t) * 10) / 10, endless: !st.dur, s: snakes, cam: [Math.round(cx), Math.round(cy)], z: zoom,
      me: me ? { id: me.id, alive: me.alive, m: me.mass, best: me.best, k: me.kills, killer: me.killer, wait: me.alive ? 0 : Math.max(0, 1.2 - (st.t - me.deathAt)) } : null,
      ev: st.events.filter(e => e.k === 'die' || (e.k === 'eat' && e.id === me?.id)).map(e => e.k === 'eat' ? 'e' : `d${e.id === me?.id ? 'me' : e.by === me?.id ? 'kill' : ''}`) };
    if (frame % 5 === 0) { const f = []; for (const o of st.food) if (Math.abs(o.x - cx) < VR && Math.abs(o.y - cy) < VR) f.push(Math.round(o.x), Math.round(o.y), o.v, o.id % 60); snap.f = f; }
    if (frame % 10 === 0) {
      snap.lb = st.snakes.filter(s => s.alive).sort((a, b) => b.mass - a.mass).slice(0, 8).map(s => [s.name, Math.round(len(s.mass) / 10), s.id === me?.id ? 1 : 0]);
      snap.mm = st.snakes.filter(s => s.alive).map(s => [Math.round(s.x / 50), Math.round(s.y / 50), s.id === me?.id ? 1 : 0]);
    }
    if (st.done) snap.done = st.done;
    return snap;
  },
  mount(el, ctx) { return mountPit(el, ctx); },
};

// ---------- bots ----------
// levels: how far ahead a bot looks, how close it lets the wall get, and whether it hunts (Expert and Godlike cut people off)
const SNAKE_LV = { 1: { look: [45], wall: 200, hunt: 0 }, 2: { look: [50, 100], wall: 260, hunt: 0 }, 3: { look: [50, 100, 170], wall: 320, hunt: 0 }, 4: { look: [50, 100, 170, 260], wall: 340, hunt: 0.8 }, 5: { look: [40, 80, 130, 190, 260, 340], wall: 360, hunt: 1.3 } };
function think(st, s) {
  const r = rad(s.mass), lv = s.seat >= 0 ? st.p[s.seat]?.level || 2 : 2, L = SNAKE_LV[lv] || SNAKE_LV[2];
  // walls
  if (Math.hypot(s.x, s.y) > R - L.wall && Math.cos(s.a - Math.atan2(s.y, s.x)) > -0.2) return { a: Math.atan2(-s.y, -s.x) + (s.id % 2 ? 0.5 : -0.5), b: 0 };
  // look ahead for bodies; pick the clearest of a few directions
  const blocked = a => {
    let worst = 0;
    for (const d of L.look) {
      const px = s.x + Math.cos(a) * d, py = s.y + Math.sin(a) * d;
      if (Math.hypot(px, py) > R - 60) worst = Math.max(worst, 1 / d * 200);
      for (const o of st.snakes) { if (o === s || !o.alive) continue; const or = rad(o.mass) + r + 8;
        for (let k = 0; k < o.pts.length; k += 2) { const p = o.pts[k]; if (Math.abs(p[0] - px) < or && Math.abs(p[1] - py) < or) { worst = Math.max(worst, 1 / d * 200); break; } } }
    }
    return worst;
  };
  if (blocked(s.a) > 0 && Math.random() < ({ 1: 0.35, 2: 0.8 }[lv] ?? 1)) {   // Easy and Normal don't always notice in time
    let best = s.a, bv = Infinity;
    for (const off of [-0.6, 0.6, -1.2, 1.2, -1.9, 1.9, Math.PI]) { const v = blocked(s.a + off) + Math.abs(off) * 0.1; if (v < bv) { bv = v; best = s.a + off; } }
    return { a: best, b: 0 };
  }
  // hunting: get in front of a nearby snake's head (people first for Godlike) and boost across it
  if (L.hunt && s.mass > BASE + 15) {
    let prey = null, pv = 0;
    for (const o of st.snakes) {
      if (o === s || !o.alive || (lv < 5 && o.mass > s.mass * 0.9)) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y); if (d > 520) continue;
      const v = (1 / (d + 50)) * (lv === 5 && o.seat >= 0 && !st.p[o.seat]?.bot ? 2 : 1); if (v > pv) { pv = v; prey = o; }
    }
    if (prey) {
      const lead = 120 + rad(prey.mass) * 3, tx = prey.x + Math.cos(prey.a) * lead, ty = prey.y + Math.sin(prey.a) * lead;
      if (Math.hypot(tx, ty) < R - L.wall) { const a = Math.atan2(ty - s.y, tx - s.x); if (blocked(a) === 0) return { a, b: Math.hypot(tx - s.x, ty - s.y) < 300 * L.hunt ? 1 : 0 }; }
    }
  }
  // food: best value for the distance. What lies inside the turning circle can't be reached, only circled, so it is left alone,
  // and so is anything that wasn't reached within three seconds
  const tr = 170 / turnRate(s.mass), reach = r + 14, sx = -Math.sin(s.a) * tr, sy = Math.cos(s.a) * tr;
  const inside = f => dist2(f.x, f.y, s.x + sx, s.y + sy) < (tr - reach) ** 2 && tr > reach || dist2(f.x, f.y, s.x - sx, s.y - sy) < (tr - reach) ** 2 && tr > reach;
  let tgt = s.goal && st.t < s.goalEnd && st.food.includes(s.goal) && !inside(s.goal) ? s.goal : null;
  if (!tgt) {
    if (s.goal && st.t >= s.goalEnd) s.skip = s.goal;
    let score = 0;
    for (const f of st.food) {
      if (f === s.skip || Math.abs(f.x - s.x) > 600 || Math.abs(f.y - s.y) > 600 || inside(f)) continue;
      const d = Math.hypot(f.x - s.x, f.y - s.y), ahead = 1.4 + Math.cos(Math.atan2(f.y - s.y, f.x - s.x) - s.a), v = f.v * ahead / (d + 40);
      if (v > score) { score = v; tgt = f; }
    }
    s.goal = tgt; s.goalEnd = st.t + 3;
  }
  if (tgt) return { a: Math.atan2(tgt.y - s.y, tgt.x - s.x), b: tgt.v >= 5 && s.mass > 40 && Math.random() < 0.4 ? 1 : 0 };
  return { a: s.a + (Math.random() - 0.5) * 0.8, b: 0 };
}
