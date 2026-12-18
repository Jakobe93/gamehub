import { h, btn, COLORS } from '../ui.js';
import { steering, fitCanvas, pacer } from '../rt.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';

// Painted art (ElevenLabs): a hex-plate arena floor and a grey scale texture that tints each snake's body.
const ART = {};
function loadArt() {
  if (ART.floor || typeof Image === 'undefined') return;
  ART.floor = new Image(); ART.floor.src = asset('assets/snakepit/floor.jpg');
  ART.scales = new Image(); ART.scales.src = asset('assets/snakepit/scales.jpg');
  ART.seg = new Map();
}
// one glowing orb per colour: soft halo, the orb, a highlight
function orbSprite(c) {
  ART.orb ||= new Map(); let sp = ART.orb.get(c); if (sp) return sp;
  const S = 44; sp = document.createElement('canvas'); sp.width = sp.height = S; const q = sp.getContext('2d'), m = S / 2, r = S / 4.4;
  const halo = q.createRadialGradient(m, m, r * .6, m, m, m); halo.addColorStop(0, c + '66'); halo.addColorStop(1, c + '00');
  q.fillStyle = halo; q.fillRect(0, 0, S, S);
  q.fillStyle = c; q.beginPath(); q.arc(m, m, r, 0, Math.PI * 2); q.fill();
  q.fillStyle = '#ffffffb0'; q.beginPath(); q.arc(m - r * .3, m - r * .3, r * .38, 0, Math.PI * 2); q.fill();
  ART.orb.set(c, sp); return sp;
}
// one body disc per colour: the colour, the scales multiplied in, light from the top left and a dark rim
function segSprite(c) {
  let sp = ART.seg.get(c);
  if (sp || !ART.scales.complete || !ART.scales.naturalWidth) return sp;
  const S = 64; sp = document.createElement('canvas'); sp.width = sp.height = S; const q = sp.getContext('2d');
  q.beginPath(); q.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); q.closePath(); q.save(); q.clip();
  q.fillStyle = c; q.fillRect(0, 0, S, S);
  q.globalCompositeOperation = 'multiply'; q.globalAlpha = 0.5; q.drawImage(ART.scales, 0, 0, 96, 96, 0, 0, S, S);
  q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1;
  const gr = q.createRadialGradient(S * .36, S * .32, 2, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#ffffff77'); gr.addColorStop(.45, '#ffffff10'); gr.addColorStop(.85, '#00000033'); gr.addColorStop(1, '#00000099');
  q.fillStyle = gr; q.fillRect(0, 0, S, S); q.restore();
  ART.seg.set(c, sp); return sp;
}

// Snake Pit: real-time arena. Eat glowing orbs to grow, make others crash into you, don't touch anyone's body.
const R = 2600, SP = 9, BASE = 14, FOOD_MIN = 520;
const SKINS = ['#22d3ee', '#a3e635', '#f472b6', '#f59e0b', '#a78bfa', '#f87171', '#34d399', '#fde047', '#60a5fa', '#fb923c'];
const NPC = ['Noodle', 'Sir Hiss', 'Zigzag', 'Mamba', 'Wiggles', 'Slinky', 'Viper', 'Danger Noodle', 'Kaa-boom', 'Ribbon', 'Spaghetti', 'Twist'];
const len = m => 40 + m * 5;
const rad = m => 7 + Math.sqrt(m) * 0.95;
const rnd = n => Math.floor(Math.random() * n);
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
  return { id: st.nextId++, seat, name, color, x, y, a, tgt: a, boost: false, mass: BASE, best: BASE, pts, alive: true, kills: 0, deathAt: 0, killer: null, born: st.t };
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
  // the body turns into a trail of big orbs
  const per = Math.max(1, Math.round(s.mass * 0.7 / Math.max(1, s.pts.length / 2)));
  s.pts.forEach((p, k) => { if (k % 2 === 0) addFood(st, p[0] + (Math.random() - 0.5) * 14, p[1] + (Math.random() - 0.5) * 14, Math.min(12, per), SKINS.indexOf(s.color)); });
  st.events.push({ k: 'die', id: s.id, x: s.x, y: s.y, by: by?.id ?? null });
}

export default {
  meta: { levels: true, id: 'snakepit', name: 'Snake Pit', min: 1, max: 6, realtime: true, hz: 20, wide: true,
    blurb: 'Real-time snake arena. Grow big, cut people off, don\'t crash.',
    rules: 'Steer your snake with the mouse (or WASD/arrows), or on a phone by touching where you want to go. Eat the glowing orbs to grow longer. If your head touches another snake\'s body you\'re out and turn into a pile of orbs, so the trick is to make others crash into <b>you</b>. Hold the mouse button, Space or the Boost button to speed up; boosting burns a little length. Wild snakes roam the arena too. You can respawn as many times as you like. When the timer runs out, the biggest snake of the round wins.<br><br>Best on a computer or a phone held sideways. Everyone online plays at once; on one device, only the first player steers.',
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
    if (typeof i.a === 'number' && isFinite(i.a)) s.tgt = i.a;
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
      const turn = (4.4 - Math.min(2.6, s.mass / 260)) * dt;
      let d = ((s.tgt - s.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      s.a += Math.max(-turn, Math.min(turn, d));
      const boosting = s.boost && s.mass > BASE + 2;
      const v = boosting ? 330 : 170;
      s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
      if (boosting) { s.boostAcc = (s.boostAcc || 0) + dt * 9; if (s.boostAcc >= 1) { const m = Math.floor(s.boostAcc); s.boostAcc -= m; s.mass -= m; const t = s.pts[s.pts.length - 1]; addFood(st, t[0], t[1], m, SKINS.indexOf(s.color)); } }
      s.boosting = boosting;
      // body: points every SP pixels behind the head
      s.pts[0] = [s.x, s.y];
      while (s.pts.length > 1 && Math.hypot(s.x - s.pts[1][0], s.y - s.pts[1][1]) > SP * 2) {
        const p1 = s.pts[1], k = SP / Math.hypot(s.x - p1[0], s.y - p1[1]);
        s.pts.splice(1, 0, [p1[0] + (s.x - p1[0]) * k, p1[1] + (s.y - p1[1]) * k]);
      }
      if (Math.hypot(s.x - s.pts[1][0], s.y - s.pts[1][1]) > SP) s.pts.splice(1, 0, [s.x, s.y]);
      const want = Math.ceil(len(s.mass) / SP) + 1;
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
      const pts = []; for (let k = 0; k < s.pts.length; k += 2) pts.push(Math.round(s.pts[k][0]), Math.round(s.pts[k][1]));
      snakes.push({ i: s.id, n: s.name, c: s.color, a: Math.round(s.a * 100) / 100, r: Math.round(rad(s.mass) * 10) / 10, b: s.boosting ? 1 : 0, p: pts });
    }
    const snap = { t: Math.round((st.dur ? Math.max(0, st.dur - st.t) : st.t) * 10) / 10, endless: !st.dur, s: snakes, cam: [Math.round(cx), Math.round(cy)], z: zoom,
      me: me ? { id: me.id, alive: me.alive, m: me.mass, best: me.best, k: me.kills, killer: me.killer, wait: me.alive ? 0 : Math.max(0, 1.2 - (st.t - me.deathAt)) } : null,
      ev: st.events.filter(e => e.k === 'die' || (e.k === 'eat' && e.id === me?.id)).map(e => e.k === 'eat' ? 'e' : `d${e.id === me?.id ? 'me' : e.by === me?.id ? 'kill' : ''}`) };
    if (frame % 4 === 0) { const f = []; for (const o of st.food) if (Math.abs(o.x - cx) < VR && Math.abs(o.y - cy) < VR) f.push(Math.round(o.x), Math.round(o.y), o.v, o.c); snap.f = f; }
    if (frame % 5 === 0) {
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
  if (Math.hypot(s.x, s.y) > R - L.wall) return { a: Math.atan2(-s.y, -s.x), b: 0 };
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
  // food: best value for the distance, a bit of wandering
  let tgt = null, score = 0;
  for (const f of st.food) { const d = Math.hypot(f.x - s.x, f.y - s.y); if (d > 600) continue; const v = f.v / (d + 40); if (v > score) { score = v; tgt = f; } }
  if (tgt) return { a: Math.atan2(tgt.y - s.y, tgt.x - s.x), b: tgt.v >= 5 && s.mass > 40 && Math.random() < 0.4 ? 1 : 0 };
  return { a: s.a + (Math.random() - 0.5) * 0.8, b: 0 };
}

// ---------- drawing ----------
function mountPit(el, ctx) {
  const wrap = h('div', { class: 'sp-wrap' });
  const cv = h('canvas', { class: 'sp-cv' });
  const hud = h('div', { class: 'sp-hud' });
  const boostBtn = h('button', { class: 'sp-boost' }, 'BOOST');
  const over = h('div', { class: 'sp-over' });
  wrap.append(cv, hud, boostBtn, over);
  el.append(wrap);
  loadArt();
  const g = cv.getContext('2d'), coarse = matchMedia('(pointer: coarse)').matches;
  let prev = null, cur = null, recvAt = 0, food = [], lb = [], mm = [], cam = [0, 0], zoom = 1, alive = true, overKey = '';
  const pace = pacer(20);
  let lastSent = '';
  const ctl = steering(cv, inp => { const s = JSON.stringify(inp); if (s !== lastSent) { lastSent = s; ctx.input(inp); } });
  boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); ctl.setBoost(true); });
  boostBtn.addEventListener('pointerup', () => ctl.setBoost(false)); boostBtn.addEventListener('pointerleave', () => ctl.setBoost(false));
  const resize = fitCanvas(cv, wrap, g);
  let tile = null, tileSc = 0;
  const floorTile = scd => {
    if (tile && Math.abs(scd - tileSc) / tileSc < 0.015) return tile;
    tile ||= document.createElement('canvas');
    tile.width = Math.max(8, Math.round(ART.floor.naturalWidth * scd * 0.8)); tile.height = Math.max(8, Math.round(ART.floor.naturalHeight * scd * 0.8));
    tile.getContext('2d').drawImage(ART.floor, 0, 0, tile.width, tile.height); tileSc = scd; return tile;
  };
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  let raf;
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!cur) return;
    const W = wrap.clientWidth, H = wrap.clientHeight;
    if (W < 2 || H < 2 || cv.width < 2 || cv.height < 2) return;   // hidden or not laid out yet
    const t = pace.t();
    const lerp = (a, b) => a + (b - a) * t;
    const tc = cur.cam, pc = prev?.cam || tc;
    cam = [lerp(pc[0], tc[0]), lerp(pc[1], tc[1])];
    zoom += ((cur.z || 1) - zoom) * 0.05;
    const sc = Math.max(0.5, Math.max(W, H) / 1400) / zoom;
    // the floor: the painted hex plates pre-scaled once to screen size and copied 1:1 (filling a scaled pattern every frame was the main cost)
    const span = Math.max(W, H) / sc / 2 + 60, camD = Math.hypot(cam[0], cam[1]), edgeOn = camD + span * 1.42 > R - 80;
    const dpx = cv.width / W, scd = sc * dpx, floorOk = ART.floor.complete && ART.floor.naturalWidth;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (edgeOn || !floorOk) { g.fillStyle = '#0b0f17'; g.fillRect(0, 0, cv.width, cv.height); }
    if (edgeOn) { g.save(); g.beginPath(); g.arc(cv.width / 2 - cam[0] * scd, cv.height / 2 - cam[1] * scd, R * scd, 0, Math.PI * 2); g.clip(); }
    if (floorOk) {
      const tl = floorTile(scd), tw = tl.width, th = tl.height;
      const ox = (((cv.width / 2 - cam[0] * scd) % tw) + tw) % tw - tw, oy = (((cv.height / 2 - cam[1] * scd) % th) + th) % th - th;
      for (let x = Math.floor(ox); x < cv.width; x += tw) for (let y = Math.floor(oy); y < cv.height; y += th) g.drawImage(tl, x, y);
    } else { g.fillStyle = '#121a26'; g.fillRect(0, 0, cv.width, cv.height); }
    if (edgeOn) g.restore();
    g.setTransform(dpx, 0, 0, dpx, 0, 0);
    g.save(); g.translate(W / 2, H / 2); g.scale(sc, sc); g.translate(-cam[0], -cam[1]);
    const vx0 = cam[0] - W / 2 / sc - 80, vx1 = cam[0] + W / 2 / sc + 80, vy0 = cam[1] - H / 2 / sc - 80, vy1 = cam[1] + H / 2 / sc + 80;
    const seen = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    if (edgeOn) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 500);
      g.lineWidth = 70; g.strokeStyle = `rgba(248,113,113,${0.08 + 0.06 * pulse})`; g.beginPath(); g.arc(0, 0, R - 35, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 30; g.strokeStyle = '#450a0a'; g.beginPath(); g.arc(0, 0, R + 15, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 18; g.strokeStyle = `rgba(239,68,68,${0.25 + 0.15 * pulse})`; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 5; g.strokeStyle = '#fca5a5'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    }
    // food: one pre-drawn glowing orb per colour, only the ones on screen
    const tt = performance.now() / 300;
    for (let k = 0; k < food.length; k += 4) {
      const x = food[k], y = food[k + 1]; if (!seen(x, y)) continue;
      const v = food[k + 2], r = 3 + v * 1.4, sp = orbSprite(SKINS[food[k + 3]] || '#ffffff');
      g.globalAlpha = 0.8 + 0.2 * Math.sin(tt + k); g.drawImage(sp, x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }
    g.globalAlpha = 1;
    // snakes (interpolate: move the body by how far the head moved since the last snapshot)
    for (const s of cur.s) {
      const ps = prev?.s.find(x => x.i === s.i);
      const ox = ps ? (ps.p[0] - s.p[0]) * (1 - t) : 0, oy = ps ? (ps.p[1] - s.p[1]) * (1 - t) : 0;
      const r = s.r, n = s.p.length / 2;
      if (s.b) { g.globalAlpha = 0.25; g.fillStyle = s.c; for (let k = n - 1; k >= 0; k -= 2) { g.beginPath(); g.arc(s.p[k * 2] + ox, s.p[k * 2 + 1] + oy, r * 1.6, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; }
      // overlapping discs along the path, tail first, with darker bands every so often
      const dark = shade(s.c, -32), edge = shade(s.c, -70), step = Math.max(3, r * 0.5);
      let band = 0;
      for (let k = n - 1; k > 0; k--) {
        const x1 = s.p[k * 2] + ox, y1 = s.p[k * 2 + 1] + oy, x2 = s.p[k * 2 - 2] + ox, y2 = s.p[k * 2 - 1] + oy;
        const segLen = Math.hypot(x2 - x1, y2 - y1), m = Math.max(1, Math.round(segLen / step));
        for (let j = 0; j < m; j++) {
          const f = j / m, x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f, tail = Math.min(1, (k + 1 - f) / 3);
          const rr = r * (k > n - 3 ? 0.55 + 0.45 * Math.min(1, (n - 1 - k + f) / 2) : 1);
          if (!seen(x, y)) { band++; continue; }
          const sp = segSprite((band++ >> 2) % 3 === 0 ? dark : s.c);
          if (sp) g.drawImage(sp, x - rr - 1.5, y - rr - 1.5, rr * 2 + 3, rr * 2 + 3);
          else { g.fillStyle = edge; g.beginPath(); g.arc(x, y, rr + 1.5, 0, Math.PI * 2); g.fill(); g.fillStyle = (band - 1 >> 2) % 3 === 0 ? dark : s.c; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
        }
      }
      // head + eyes
      const hx = s.p[0] + ox, hy = s.p[1] + oy, a = s.a;
      g.fillStyle = shade(s.c, 18); g.beginPath(); g.arc(hx, hy, r * 1.05, 0, Math.PI * 2); g.fill();
      for (const side of [-1, 1]) {
        const ex = hx + Math.cos(a) * r * 0.45 + Math.cos(a + side * Math.PI / 2) * r * 0.45, ey = hy + Math.sin(a) * r * 0.45 + Math.sin(a + side * Math.PI / 2) * r * 0.45;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, r * 0.36, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0b0f17'; g.beginPath(); g.arc(ex + Math.cos(a) * r * 0.14, ey + Math.sin(a) * r * 0.14, r * 0.18, 0, Math.PI * 2); g.fill();
      }
      if (s.i !== cur.me?.id) { g.fillStyle = '#ffffffcc'; g.font = `600 ${Math.max(13, r)}px Rajdhani, sans-serif`; g.textAlign = 'center'; g.fillText(s.n, hx, hy - r - 10); }
    }
    g.restore();
    // minimap
    const mr = Math.min(70, W * 0.12, H * 0.13), mx = coarse ? mr + 12 : W - mr - 12, my = coarse ? mr + 40 : H - mr - 12;
    g.fillStyle = '#000a'; g.strokeStyle = '#ffffff33'; g.lineWidth = 1; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill(); g.stroke();
    for (const [x, y, mine] of mm) { g.fillStyle = mine ? '#a3e635' : '#ffffff88'; g.beginPath(); g.arc(mx + x * 50 / R * mr, my + y * 50 / R * mr, mine ? 3.5 : 2, 0, Math.PI * 2); g.fill(); }
  };
  raf = requestAnimationFrame(draw);
  const renderHud = () => {
    const m = cur.me, tl = cur.t, mmss = `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`;
    hud.replaceChildren(
      h('div', { class: 'sp-time' }, cur.endless ? `Time ${mmss}` : mmss),
      h('div', { class: 'sp-lb' }, h('b', null, 'Leaderboard'), lb.map(([n, l, mine], k) => h('div', { class: mine ? 'me' : '' }, `${k + 1}. ${n}`, h('span', null, String(l))))),
      m ? h('div', { class: 'sp-me' }, `Length ${Math.round(len(m.m) / 10)}`, h('span', null, ` · best ${Math.round(len(m.best) / 10)} · ${m.k} kill${m.k === 1 ? '' : 's'}`)) : null);
  };
  let hudTick = 0;
  return {
    update(snap) {
      prev = cur; cur = snap; recvAt = performance.now(); pace.got();
      if (snap.f) food = snap.f; if (snap.lb) lb = snap.lb; if (snap.mm) mm = snap.mm;
      for (const e of snap.ev || []) { if (e === 'e' && Math.random() < 0.35) sfx('tick'); if (e === 'dme') { sfx('boom', true); buzz([80, 40, 160]); } if (e === 'dkill') sfx('boom'); }
      if (++hudTick % 3 === 0 || !prev) renderHud();
      // overlays: dead, round over
      const m = snap.me, d = snap.done;
      const key = d ? 'done' : m && !m.alive ? 'dead' + (m.wait > 0 ? 'w' : '') : '';
      if (key !== overKey) {
        overKey = key;
        over.replaceChildren(); over.className = 'sp-over' + (key ? ' on' : '');
        if (key.startsWith('dead')) over.append(h('div', { class: 'sp-card' }, h('h2', null, m.killer ? `${m.killer} got you` : 'You hit the wall'), h('p', null, `Length ${Math.round(len(m.best) / 10)} at best`),
          btn('Play again', () => ctx.input({ respawn: 1, a: 0, b: 0 }), 'primary big', m.wait > 0)));
        if (d) over.append(h('div', { class: 'sp-card' }, h('h2', null, `${d.table[0].name} wins!`), h('div', { class: 'sp-table' }, d.table.map((r, k) => h('div', null, h('i', { style: { background: r.color } }), `${k + 1}. ${r.name}`, h('span', null, `${Math.round(len(r.best) / 10)} · ${r.kills} kills`)))),
          ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'Waiting for the host…')));
      }
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); ctl.destroy(); },
  };
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), c = x => Math.max(0, Math.min(255, x + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
