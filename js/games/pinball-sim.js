// Pinball physics and rules. Runs on each player's own device (a pinball game needs instant flippers, so nothing
// here waits on the network); the room only collects scores. Table layouts live in pinball-tables.js.
// Units: the playfield is 600 x 1100, y down. The ball is a circle; walls are line segments; flippers are capsules.
export const PW = 600, PH = 1100, R = 13;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function closest(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
  return [ax + dx * t, ay + dy * t, t];
}

export class Pinball {
  constructor(def, opts = {}) {
    this.def = def; this.events = []; this.msgs = [];
    this.balls = []; this.t = 0;
    this.score = 0; this.ballNo = 0; this.ballsTotal = opts.balls || 3; this.over = false;
    this.flip = def.flippers.map(f => ({ ...f, ang: f.rest, w: 0, on: false }));
    this.drops = def.drops.map(b => ({ ...b, down: b.targets.map(() => false) }));
    this.lanes = def.lanes.map(l => ({ ...l, lit: l.ids.map(() => false) }));
    this.lights = {}; this.counts = {}; this.mult = 1; this.bonus = 0; this.extra = 0; this.tilt = 0; this.tilted = false; this.nudges = [];
    this.plunger = 0; this.pulling = false; this.saveUntil = 0; this.kick = !!def.kickback; this.locks = 0; this.lockLit = false; this.multi = false;
    this.mode = null; this.combo = { t: -9, n: 0 }; this.jackpot = 0; this.x2Until = 0; this.ramps = def.ramps.map(r => ({ ...r }));
    this.flash = {}; this.spin = {}; this.spinners = {};
    this.newBall(true);
  }
  // ---- messages for the score display ----
  say(text, dur = 1.6, big = false) { this.msgs.push({ text, until: this.t + dur, big }); if (this.msgs.length > 6) this.msgs.shift(); }
  add(pts, why) {
    if (this.tilted) return;
    const m = (this.x2Until > this.t ? 2 : 1) * (this.multi ? 2 : 1);
    this.score += pts * m; if (why) this.bonus += Math.round(pts / 10);
  }
  newBall(first) {
    if (!first) this.ballNo++; else this.ballNo = 1;
    this.balls = [this.mkBall(this.def.launch.x, this.def.launch.y)];
    this.balls[0].inLane = true;
    this.tilted = false; this.tilt = 0; this.mult = 1; this.bonus = 0; this.saveUntil = 0; this.saveArmed = true; this.multi = false;
    this.kick = !!this.def.kickback;
    for (const l of this.lanes) l.lit.fill(false);
    this.say(this.ballNo === 1 && first ? this.def.name.toUpperCase() : `BALL ${this.ballNo}`, 2, true);
  }
  mkBall(x, y) { return { x, y, vx: 0, vy: 0, rail: null, held: 0, inLane: false, id: Math.random() }; }

  // ---- input ----
  setFlip(side, on) {
    if (this.tilted) on = false;
    for (const f of this.flip) if (f.side === side) { if (on && !f.on) this.events.push(['flip', side]); f.on = on; }
    // lane change: flippers rotate the lit top lanes, like the real thing
    if (on) for (const l of this.lanes) if (l.rotate) { const n = l.lit.length; l.lit = side === 'L' ? [...l.lit.slice(1), l.lit[0]] : [l.lit[n - 1], ...l.lit.slice(0, n - 1)]; }
  }
  pull(on) { this.pulling = on; if (!on && this.plunger > 0.02) this.release(); }
  release() {
    const p = this.plunger; this.plunger = 0;
    // only the ball sitting on the plunger goes; any others in the lane wait their turn
    const b = this.balls.filter(x => x.inLane && Math.abs(x.y - this.def.launch.y) < 20).sort((a, c) => c.y - a.y)[0];
    if (b) { b.vy = -(700 + 2500 * p) * (this.def.launchPower || 1); b.vx = 0; this.events.push(['launch', p]); if (this.saveArmed) { this.saveUntil = this.t + this.def.save + 2; this.saveArmed = false; } }
  }
  nudge(dx = 0) {
    if (this.tilted) return;
    for (const b of this.balls) if (!b.rail && !b.held) { b.vx += dx * 120 + (Math.random() - 0.5) * 60; b.vy -= 160; }
    this.nudges = this.nudges.filter(t => this.t - t < 6); this.nudges.push(this.t); this.events.push(['nudge']);
    if (this.nudges.length === 3) this.say('DANGER', 1.2, true);
    if (this.nudges.length >= 4) { this.tilted = true; this.say('TILT', 3, true); for (const f of this.flip) f.on = false; this.events.push(['tilt']); }
  }

  // ---- one frame ----
  step(dt) {
    if (this.over) return;
    dt = Math.min(dt, 1 / 30);
    this.t += dt;
    if (this.pulling) this.plunger = Math.min(1, this.plunger + dt * 1.1);
    const SUB = 12, d = dt / SUB;
    for (let k = 0; k < SUB; k++) this.sub(d);
    for (const [id, v] of Object.entries(this.flash)) if (v < this.t) delete this.flash[id];
    for (const sp of Object.values(this.spinners)) { sp.a += sp.v * dt; sp.v *= Math.pow(0.25, dt); }
    if (this.combo.n && this.t - this.combo.t > 4) this.combo.n = 0;
    this.msgs = this.msgs.filter(m => m.until > this.t);
    // ball search: a ball that hasn't moved for a while (resting on something) gets a kick, like a real machine's coils
    for (const b of this.balls) {
      if (b.rail || b.held || b.inLane) { b.still = 0; continue; }
      const moved = Math.hypot(b.x - (b.lx ?? b.x), b.y - (b.ly ?? b.y)); b.lx = b.x; b.ly = b.y;
      b.still = moved < 0.4 ? (b.still || 0) + dt : 0;
      if (b.still > 2.5) { b.still = 0; b.vy = -500; b.vx = (b.x < PW / 2 ? 1 : -1) * (150 + Math.random() * 150); this.events.push(['search']); }
    }
    // the end of a ball: everything drained
    if (!this.balls.length) this.drained();
  }
  sub(d) {
    const D = this.def;
    for (const f of this.flip) {
      const target = f.on ? f.up : f.rest, dir = Math.sign(target - f.ang), speed = f.on ? 34 : 18;
      const old = f.ang;
      if (dir) { f.ang += dir * speed * d; if (Math.sign(target - f.ang) !== dir) f.ang = target; }
      f.w = (f.ang - old) / d;
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (b.held > 0) { b.held -= d; if (b.held <= 0) this.eject(b); continue; }
      if (b.rail) { this.rideRail(b, d); continue; }
      b.vy += D.gravity * d;
      b.x += b.vx * d; b.y += b.vy * d;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 3400) { b.vx *= 3400 / sp; b.vy *= 3400 / sp; }
      if (b.inLane) { if (b.y > D.launch.y) { b.y = D.launch.y; b.vy = 0; b.vx = 0; } if (b.y < D.laneTop) b.inLane = false; }
      this.collide(b, d);
      this.sensors(b);
      if (b.y > PH + 30) {   // drained
        this.balls.splice(i, 1);
        if (this.saveUntil > this.t && !this.tilted) { this.say('BALL SAVED', 2, true); this.events.push(['save']); const nb = this.mkBall(D.launch.x, D.launch.y); nb.inLane = true; this.balls.push(nb); this.autoLaunch = this.t + 0.8; this.saveUntil = 0; }
        else if (this.balls.length === 1 && this.multi) { this.multi = false; this.say('MULTIBALL OVER', 1.6); }
      }
    }
    if (this.autoLaunch && this.t > this.autoLaunch) { this.autoLaunch = 0; this.plunger = 0.8 + Math.random() * 0.15; this.release(); if (this.balls.some(x => x.inLane && x.vy === 0 && x.y > this.def.launch.y - 60)) this.autoLaunch = this.t + 0.9; }
    // balls bump each other in multiball
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) {
      const a = this.balls[i], c = this.balls[j]; if (a.rail || c.rail || a.held || c.held) continue;
      const dx = c.x - a.x, dy = c.y - a.y, dd = Math.hypot(dx, dy);
      if (dd < 2 * R && dd > 0) { const nx = dx / dd, ny = dy / dd, o = (2 * R - dd) / 2; a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o; const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; c.vx -= rv * nx; c.vy -= rv * ny; } }
    }
  }
  collide(b, d) {
    const D = this.def;
    // walls and slingshots
    for (const w of D.walls) {
      if (w.drop != null && this.drops[w.drop].down[w.t]) continue;
      const [cx, cy] = closest(b.x, b.y, w.a[0], w.a[1], w.b[0], w.b[1]);
      let dx = b.x - cx, dy = b.y - cy; const dist = Math.hypot(dx, dy);
      if (dist >= R || dist === 0) continue;
      const nx = dx / dist, ny = dy / dist;
      if (w.one) { const vn0 = b.vx * w.one[0] + b.vy * w.one[1]; if (vn0 > 0 || nx * w.one[0] + ny * w.one[1] < 0) continue; }   // gates let the ball through one way
      b.x = cx + nx * R; b.y = cy + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = w.e ?? 0.45;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        if (w.kick && -vn > 60 && !(w.cool > this.t)) { b.vx += nx * w.kick; b.vy += ny * w.kick; w.cool = this.t + 0.12; this.hit(w.id, w.kind, b); }
        else if ((w.kind === 'target' || w.kind === 'drop') && -vn > 120) this.hit(w.id, w.kind, b, w);
        else if (-vn > 500) this.events.push(['wall', Math.min(9, -vn / 400)]);
      }
    }
    // posts and bumpers
    for (const c of D.circles) {
      const dx = b.x - c.x, dy = b.y - c.y, dist = Math.hypot(dx, dy), rr = R + c.r;
      if (dist >= rr || dist === 0) continue;
      const nx = dx / dist, ny = dy / dist; b.x = c.x + nx * rr; b.y = c.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { const e = c.e ?? 0.5; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
      if (c.kick) { b.vx += nx * c.kick; b.vy += ny * c.kick; this.hit(c.id, c.kind, b); }
    }
    // flippers: a capsule from the pivot to the tip; the moving surface throws the ball
    for (const f of this.flip) {
      const tx = f.x + Math.cos(f.ang) * f.len, ty = f.y + Math.sin(f.ang) * f.len;
      const [cx, cy, t] = closest(b.x, b.y, f.x, f.y, tx, ty);
      const rad = f.r0 + (f.r1 - f.r0) * t, dx = b.x - cx, dy = b.y - cy, dist = Math.hypot(dx, dy);
      if (dist >= R + rad || dist === 0) continue;
      const nx = dx / dist, ny = dy / dist;
      b.x = cx + nx * (R + rad); b.y = cy + ny * (R + rad);
      const rx = b.x - f.x, ry = b.y - f.y, svx = -f.w * ry, svy = f.w * rx;   // surface velocity at the contact
      const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn < 0) { const e = 0.38 * (D.flipPower || 1); b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (Math.abs(f.w) > 5) this.events.push(['fhit', Math.min(9, -vn / 500)]); }
    }
  }
  sensors(b) {
    const D = this.def;
    for (const s of D.sensors) {
      const inside = s.r ? Math.hypot(b.x - s.x, b.y - s.y) < s.r : (b.x > s.x0 && b.x < s.x1 && b.y > s.y0 && b.y < s.y1);
      const key = s.id + ':' + b.id;
      if (!inside) { if (this.spin[key]) delete this.spin[key]; continue; }
      if (this.spin[key]) continue;   // still inside since last time
      this.spin[key] = 1;
      if (s.kind === 'ramp') { if (b.vy < -350 && !this.tilted) this.enterRamp(b, s.ramp); }
      else if (s.kind === 'scoop') { if (Math.hypot(b.vx, b.vy) < 1700) this.scoop(b, s); }
      else this.hit(s.id, s.kind, b, s);
    }
  }
  // ---- ramps: the ball leaves the table and runs along a rail, then drops back at the far end ----
  enterRamp(b, ri) {
    const r = this.ramps[ri]; b.rail = { r: ri, s: 0, speed: Math.max(1100, Math.hypot(b.vx, b.vy) * 0.8) };
    this.events.push(['ramp', ri]); this.rampShot(ri);
  }
  rideRail(b, d) {
    const r = this.ramps[b.rail.r], P = r.path;
    b.rail.s += b.rail.speed * d;
    let s = b.rail.s;
    for (let i = 0; i < P.length - 1; i++) {
      const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      if (s <= L) { const u = s / L; b.x = P[i][0] + (P[i + 1][0] - P[i][0]) * u; b.y = P[i][1] + (P[i + 1][1] - P[i][1]) * u; b.dir = [(P[i + 1][0] - P[i][0]) / L, (P[i + 1][1] - P[i][1]) / L]; return; }
      s -= L;
    }
    const e = P[P.length - 1]; b.x = e[0]; b.y = e[1]; b.vx = (b.dir?.[0] || 0) * 500; b.vy = Math.max(200, (b.dir?.[1] || 1) * 500); b.rail = null;
  }
  scoop(b, s) {
    b.held = 1.3; b.vx = b.vy = 0; b.x = s.x; b.y = s.y; b.scoop = s;
    this.events.push(['scoop']); this.flash[s.id] = this.t + 1.3;
    this.scoopAward(s);
  }
  eject(b) { const s = b.scoop; b.held = 0; b.vx = s.ex; b.vy = s.ey; this.events.push(['kick']); }

  // ---- rules ----
  hit(id, kind, b, el) {
    if (this.tilted) return;
    const D = this.def;
    this.flash[id] = this.t + 0.12;
    this.counts[kind] = (this.counts[kind] || 0) + 1;
    if (kind === 'bumper') { this.add(100 + 10 * (this.counts.bumper % 50), 1); this.events.push(['bumper']); if (this.counts.bumper % 25 === 0) { this.say(`${this.counts.bumper} BUMPS`, 1.2); this.add(2500); } }
    else if (kind === 'sling') { this.add(30); this.events.push(['sling']); }
    else if (kind === 'post') { this.add(10); }
    else if (kind === 'spinner') { const n = Math.min(12, Math.round(Math.abs(b.vy) / 200)); this.add(60 * n, 1); this.events.push(['spin', n]); const sp = this.spinners[id] ||= { a: 0, v: 0 }; sp.v = n * 9; }
    else if (kind === 'target') { this.add(500, 1); this.events.push(['target']); this.progress(el?.goal || 'targets'); }
    else if (kind === 'drop') {
      const bank = this.drops[el.drop]; if (bank.down[el.t]) return;
      bank.down[el.t] = true; this.add(750, 1); this.events.push(['drop']);
      if (bank.down.every(x => x)) { this.add(5000 * this.mult); this.say(bank.name + ' COMPLETE', 1.8, true); this.events.push(['bank']); bank.down.fill(false); this.bankDone(bank); }
    }
    else if (kind === 'lane') {
      const lane = this.lanes.find(l => l.ids.includes(id)), k = lane.ids.indexOf(id);
      if (!lane.lit[k]) { lane.lit[k] = true; this.add(500, 1); } else this.add(100);
      this.events.push(['lane']);
      if (lane.lit.every(x => x)) { lane.lit.fill(false); this.mult = Math.min(5, this.mult + 1); this.add(2000); this.say(`BONUS ${this.mult}X`, 1.6, true); this.events.push(['mult']); }
    }
    else if (kind === 'outlane') {
      if (this.kick && el.kickback) { b.vx = 0; b.vy = -2100; b.x = el.kx; this.kick = false; this.say('KICKBACK', 1.2); this.events.push(['kickback']); }
      else { this.add(2000); this.events.push(['outlane']); }
    }
    else if (kind === 'inlane') { this.add(200); this.combo.t = this.t; }
    else if (kind === 'orbit') { this.add(1500, 1); this.events.push(['orbit']); this.comboHit('ORBIT'); this.progress('orbit'); }
  }
  comboHit(name) {
    if (this.t - this.combo.t < 4) { this.combo.n++; const pts = 2500 * this.combo.n; this.add(pts); this.say(`COMBO ×${this.combo.n + 1}`, 1.2); }
    else this.combo.n = 0;
    this.combo.t = this.t;
  }
  rampShot(ri) {
    const r = this.ramps[ri];
    this.add(2000, 1); this.comboHit('RAMP');
    if (this.multi) { this.jackpot += 25000; this.add(25000); this.say('JACKPOT!', 2, true); this.events.push(['jackpot']); }
    else this.say(r.name || 'RAMP', 1);
    this.progress('ramp');
  }
  // each table has a goal list: hit enough of a thing to light a lock, a mode or an extra ball
  progress(kind) {
    const g = this.def.goals?.[kind]; if (!g) return;
    this.counts['g_' + kind] = (this.counts['g_' + kind] || 0) + 1;
    if (this.counts['g_' + kind] % g.every === 0) this.award(g.award, g.say);
  }
  bankDone(bank) { this.award(bank.award || 'lock', bank.say); }
  award(what, say) {
    if (what === 'lock') { if (!this.lockLit && !this.multi) { this.lockLit = true; this.say(say || 'LOCK IS LIT', 1.6, true); } }
    else if (what === 'kickback') { this.kick = true; this.say('KICKBACK LIT', 1.4); }
    else if (what === 'extra') { this.extra++; this.say('EXTRA BALL!', 2.2, true); this.events.push(['extra']); }
    else if (what === 'x2') { this.x2Until = this.t + 25; this.say('DOUBLE SCORING', 2, true); }
    else if (what === 'save') { this.saveUntil = this.t + 12; this.say('BALL SAVE', 1.4); }
    else if (typeof what === 'number') { this.add(what); this.say(say || `+${what.toLocaleString()}`, 1.6, true); }
  }
  scoopAward(s) {
    if (this.multi) { this.add(75000); this.say('SUPER JACKPOT!', 2.4, true); this.events.push(['jackpot']); return; }
    if (this.lockLit) {
      this.lockLit = false; this.locks++;
      if (this.locks >= (this.def.locksForMulti || 2)) { this.locks = 0; this.startMulti(); }
      else { this.say(`BALL ${this.locks} LOCKED`, 1.8, true); this.events.push(['lock']); }
      return;
    }
    const pick = ['points', 'points', 'x2', 'save', 'kickback', 'extra'][Math.floor(Math.random() * (this.extra ? 5 : 6))];
    this.say('MYSTERY', 0.9);
    if (pick === 'points') this.award(5000 * (1 + Math.floor(Math.random() * 5)));
    else this.award(pick);
  }
  startMulti() {
    this.multi = true; this.say(this.def.multiName || 'MULTIBALL!', 2.6, true); this.events.push(['multi']);
    this.saveUntil = this.t + 10;
    for (let k = 0; k < 2; k++) { const nb = this.mkBall(this.def.launch.x, this.def.launch.y - k * 30); nb.inLane = true; this.balls.push(nb); }
    this.autoLaunch = this.t + 0.6; this.multiQueue = 1;
  }
  drained() {
    // end-of-ball bonus, then the next ball (or an extra one), or game over
    const bonus = this.tilted ? 0 : this.bonus * this.mult * 10;
    if (bonus) { this.score += bonus; this.say(`BONUS ${bonus.toLocaleString()}`, 2.2, true); }
    this.events.push(['drain']);
    if (this.extra > 0) { this.extra--; this.say('SHOOT AGAIN', 2, true); this.balls = [this.mkBall(this.def.launch.x, this.def.launch.y)]; this.balls[0].inLane = true; this.tilted = false; this.saveArmed = true; return; }
    if (this.ballNo >= this.ballsTotal) { this.over = true; this.say('GAME OVER', 99, true); this.events.push(['over']); return; }
    this.newBall(false);
  }
}
