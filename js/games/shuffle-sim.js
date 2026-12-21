// Shuffleboard physics. The lane is 30 wide and 100 long: the far end is y = 0 (top on a phone), weights start on
// the line at y = 94. A shot is simulated to the end in fixed steps with only + - * / and sqrt, so every screen that
// replays it from the same layout gets the same result; the host's end positions are the ones that count.
export const W = 30, L = 100, R = 2, START = 94, FOUL = 30, ZONES = [10, 20, 30];
const DECEL = 45, E = 0.88, DMAX = 112;   // slow-down per second, bounce between weights, slide length at full power

// how far a weight slides on a clear lane at power pw (0..1): the pull sets the distance, the same every time
export const reach = pw => pw * DMAX;
export function speedFor(pw) { return Math.sqrt(2 * DECEL * reach(pw)); }

// pucks: [{ id, o (owner seat), x, y }]; shot: { x, d: [ux, uy] (uy < 0, up the lane), pw }
// returns { pucks (still on the table), fell: [{ id, where: 'side' | 'end' | 'back' }], events, t, frames? }
export function simulate(pucks, shot, id, owner, record = false) {
  const P = pucks.map(p => ({ id: p.id, o: p.o, x: p.x, y: p.y, vx: 0, vy: 0, on: true }));
  const v = speedFor(shot.pw);
  P.push({ id, o: owner, x: shot.x, y: START, vx: shot.d[0] * v, vy: shot.d[1] * v, on: true });
  const res = { fell: [], events: [], t: 0 };
  const frames = record ? [] : null, FR = 1 / 60, DT = 1 / 240;
  const snap = () => frames.push(P.filter(p => p.on).map(p => [p.id, p.x, p.y]));
  let t = 0, next = 0;
  if (record) { snap(); next = FR; }
  for (let step = 0; t < 30; step++) {
    let vmax = 0;
    for (const p of P) if (p.on) { const s = p.vx * p.vx + p.vy * p.vy; if (s > vmax) vmax = s; }
    if (vmax < 0.0004 && step > 0) break;
    vmax = Math.sqrt(vmax);
    const n = Math.max(1, Math.ceil(vmax * DT / (R * 0.4))), dt = DT / n;
    for (let k = 0; k < n; k++) sub(dt);
    t += DT;
    if (record) while (t >= next) { snap(); next += FR; }
  }
  if (record) { snap(); res.frames = frames; }
  res.t = t;
  res.pucks = P.filter(p => p.on).map(p => ({ id: p.id, o: p.o, x: p.x, y: p.y }));
  return res;

  function sub(dt) {
    for (const p of P) {
      if (!p.on) continue;
      const s = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (s > 0) { const ns = s - DECEL * dt; if (ns <= 0) { p.vx = p.vy = 0; } else { p.vx *= ns / s; p.vy *= ns / s; } }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let a = 0; a < P.length; a++) {
      const A = P[a]; if (!A.on) continue;
      for (let b = a + 1; b < P.length; b++) {
        const B = P[b]; if (!B.on) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
        A.x -= nx * push; A.y -= ny * push; B.x += nx * push; B.y += ny * push;
        const rel = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny; if (rel <= 0) continue;
        const j = rel * (1 + E) / 2;
        A.vx -= j * nx; A.vy -= j * ny; B.vx += j * nx; B.vy += j * ny;
        res.events.push(['hit', t, A.id, B.id, rel]);
      }
    }
    // off the sides into the gutters, off the far end, or knocked back off the near end
    for (const p of P) {
      if (!p.on) continue;
      const where = p.x < 0 || p.x > W ? 'side' : p.y < 0 ? 'end' : p.y > L ? 'back' : null;
      if (where) { p.on = false; res.fell.push({ id: p.id, where }); res.events.push(['fall', t, p.id, where]); }
    }
  }
}

// points a weight is worth where it lies: hanging over the far edge 4, then the zones 3, 2, 1; short of the foul line 0
export function worth(p) { return p.y - R < 0 ? 4 : p.y < ZONES[0] ? 3 : p.y < ZONES[1] ? 2 : p.y < ZONES[2] ? 1 : 0; }
// the round's score: only the owner of the farthest weight scores, for each of theirs beyond the other side's best
export function roundScore(pucks) {
  const live = pucks.filter(p => p.y < FOUL);
  if (!live.length) return { seat: null, pts: 0, counting: [] };
  const best = live.reduce((a, b) => (b.y < a.y ? b : a));
  const others = live.filter(p => p.o !== best.o), bar = others.length ? Math.min(...others.map(p => p.y)) : Infinity;
  if (bar === best.y) return { seat: null, pts: 0, counting: [] };
  const counting = live.filter(p => p.o === best.o && p.y < bar);
  return { seat: best.o, pts: counting.reduce((s, p) => s + worth(p), 0), counting: counting.map(p => p.id) };
}
