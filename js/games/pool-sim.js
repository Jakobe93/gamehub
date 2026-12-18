// 8-Ball Pool physics. The table is 100 x 50 units (cushion nose to cushion nose); balls are a bit bigger than
// real ones so they read on a phone. A shot is simulated to the end in fixed steps using only + - * / and sqrt,
// so every device that replays the same shot from the same layout gets the same result (online rooms send the
// shot, not the frames; the host's end positions are still the ones that count).
export const TW = 100, TH = 50, R = 1.63;
const CG = 4.2, SG = 3.9;            // corner gap along each rail, half the side-pocket gap
const MU_S = 75, MU_R = 13, SIDE_DECAY = 8, E_BALL = 0.95, E_RAIL = 0.74, VMAX = 430;
export const KITCHEN = 25, FOOT = [75, 25];
// cushions: nose segments, with their two ends acting as rounded knuckles at the pockets
export const RAILS = [
  [CG, 0, TW / 2 - SG, 0], [TW / 2 + SG, 0, TW - CG, 0], [CG, TH, TW / 2 - SG, TH], [TW / 2 + SG, TH, TW - CG, TH],
  [0, CG, 0, TH - CG], [TW, CG, TW, TH - CG]];
// pockets: where a ball counts as gone, where it is drawn dropping into, and the point bots aim at
export const POCKETS = [
  { x: -1.3, y: -1.3, ax: 0.6, ay: 0.6 }, { x: 50, y: -2.4, ax: 50, ay: -0.6 }, { x: TW + 1.3, y: -1.3, ax: TW - 0.6, ay: 0.6 },
  { x: -1.3, y: TH + 1.3, ax: 0.6, ay: TH - 0.6 }, { x: 50, y: TH + 2.4, ax: 50, ay: TH + 0.6 }, { x: TW + 1.3, y: TH + 1.3, ax: TW - 0.6, ay: TH - 0.6 }];
const pocketAt = (x, y) => (y < TH / 2 ? 0 : 3) + (x < TW * 0.25 ? 0 : x > TW * 0.75 ? 2 : 1);

// balls: array of 16 [x, y] or null (0 is the cue ball). shot: { d: [ux, uy] unit aim, pw: 0..1, sp: [side, top] }
// returns { balls, first, rail, pots: [[ball, pocket]], cuePot, t, events, frames? }
export function simulate(balls, shot, record = false) {
  const B = [];
  for (let i = 0; i < 16; i++) if (balls[i]) B.push({ i, x: balls[i][0], y: balls[i][1], vx: 0, vy: 0, sx: 0, sy: 0, z: 0, on: true });
  const cue = B.find(b => b.i === 0);
  const res = { first: null, rail: false, pots: [], cuePot: false, t: 0, events: [], railBalls: 0 };
  if (cue) {
    const V = 4 + VMAX * shot.pw, ux = shot.d[0], uy = shot.d[1];
    cue.vx = ux * V; cue.vy = uy * V;
    cue.sx = cue.vx * 1.25 * shot.sp[1]; cue.sy = cue.vy * 1.25 * shot.sp[1];
    cue.z = V * 0.9 * shot.sp[0];
  }
  const railed = new Set();
  const frames = record ? [] : null, FR = 1 / 60, DT = 1 / 240;
  let t = 0, nextFrame = 0, step = 0;
  const snap = () => frames.push(B.map(b => b.on ? [b.i, b.x, b.y] : null).filter(Boolean));
  if (record) { snap(); nextFrame = FR; }
  while (t < 40) {
    let vmax = 0;
    for (const b of B) if (b.on) { const s = b.vx * b.vx + b.vy * b.vy; if (s > vmax) vmax = s; }
    vmax = Math.sqrt(vmax);
    if (vmax < 0.05 && step > 0) break;
    const n = Math.max(1, Math.ceil(vmax * DT / (R * 0.45))), dt = DT / n;
    for (let k = 0; k < n; k++) sub(dt);
    t += DT; step++;
    if (record) while (t >= nextFrame) { snap(); nextFrame += FR; }
  }
  if (record) { snap(); res.frames = frames; }
  res.t = t;
  res.balls = Array(16).fill(null);
  for (const b of B) if (b.on) res.balls[b.i] = [b.x, b.y];
  res.railBalls = railed.size;
  return res;

  function sub(dt) {
    // cloth: sliding friction until the ball rolls, then a gentle rolling slow-down
    for (const b of B) {
      if (!b.on) continue;
      const lx = b.vx - b.sx, ly = b.vy - b.sy, slip = Math.sqrt(lx * lx + ly * ly);
      if (slip > 0.4) {
        const a = MU_S * dt;
        if (slip <= a * 3.5) { const rx = (5 * b.vx + 2 * b.sx) / 7, ry = (5 * b.vy + 2 * b.sy) / 7; b.vx = b.sx = rx; b.vy = b.sy = ry; }
        else { const fx = lx / slip, fy = ly / slip; b.vx -= fx * a; b.vy -= fy * a; b.sx += fx * a * 2.5; b.sy += fy * a * 2.5; }
      } else {
        const s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (s > 0) { const ns = s - MU_R * dt; if (ns <= 0.02) { b.vx = b.vy = 0; } else { b.vx *= ns / s; b.vy *= ns / s; } }
        b.sx = b.vx; b.sy = b.vy;
      }
      if (b.z !== 0) { const d = SIDE_DECAY * dt; b.z = b.z > 0 ? Math.max(0, b.z - d) : Math.min(0, b.z + d); }
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    // balls hitting balls: equal masses, along the line of centres; spin is kept (that is what makes follow and draw work)
    for (let p = 0; p < B.length; p++) {
      const a = B[p]; if (!a.on) continue;
      for (let q = p + 1; q < B.length; q++) {
        const b = B[q]; if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        const push = (2 * R - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        if (rel <= 0) continue;
        const j = rel * (1 + E_BALL) / 2;
        a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
        if (res.first === null && (a.i === 0 || b.i === 0)) res.first = a.i === 0 ? b.i : a.i;
        res.events.push(['hit', t, a.i, b.i, rel]);
      }
    }
    // cushions and the pocket knuckles
    for (const b of B) {
      if (!b.on) continue;
      for (const [x1, y1, x2, y2] of RAILS) {
        const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey;
        let u = ((b.x - x1) * ex + (b.y - y1) * ey) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u;
        const cx = x1 + ex * u, cy = y1 + ey * u, dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        let nx, ny;
        if (u > 0 && u < 1) {
          // flat cushion: the normal points into the table
          nx = ey === 0 ? 0 : (x1 === 0 ? 1 : -1); ny = ex === 0 ? 0 : (y1 === 0 ? 1 : -1);
          const pen = R - (dx * nx + dy * ny); if (pen <= 0 || pen > 2 * R) continue;
          b.x += nx * pen; b.y += ny * pen;
        } else {
          const d = Math.sqrt(d2); if (d === 0) continue; nx = dx / d; ny = dy / d;
          b.x = cx + nx * R; b.y = cy + ny * R;
        }
        const vn = b.vx * nx + b.vy * ny; if (vn >= 0) continue;
        const tx = -ny, ty = nx;
        let vt = b.vx * tx + b.vy * ty;
        vt += b.z * 0.22 * (u > 0 && u < 1 ? 1 : 0.4); b.z *= 0.55; // running/check side changes the angle off the rail
        const nvn = -vn * E_RAIL;
        b.vx = nx * nvn + tx * vt; b.vy = ny * nvn + ty * vt;
        // most of the roll is lost into the cushion; the ball slides off and picks up roll again
        const sn = b.sx * nx + b.sy * ny, st_ = b.sx * tx + b.sy * ty;
        b.sx = nx * (-sn * 0.3) + tx * st_ * 0.8; b.sy = ny * (-sn * 0.3) + ty * st_ * 0.8;
        if (res.first !== null) { res.rail = true; railed.add(b.i); }
        res.events.push(['rail', t, b.i, -vn]);
      }
      // into a pocket once it is well past the cushion line (only possible through a gap)
      if (b.x < -R * 0.9 || b.x > TW + R * 0.9 || b.y < -R * 0.9 || b.y > TH + R * 0.9) {
        b.on = false; const k = pocketAt(b.x, b.y);
        if (b.i === 0) res.cuePot = true; else res.pots.push([b.i, k]);
        res.events.push(['pot', t, b.i, k]);
      }
    }
  }
}

// the standard rack: apex on the foot spot, 8 in the middle, a solid and a stripe in the back corners
export function rack(rand) {
  const balls = Array(16).fill(null);
  balls[0] = [20, 25];
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
  const pick = a => a.splice(Math.floor(rand() * a.length), 1)[0];
  const corners = rand() < 0.5 ? [pick(solids), pick(stripes)] : [pick(stripes), pick(solids)];
  const rest = [...solids, ...stripes]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const dx = 2 * R * 0.8661, dy = 2 * R * 1.002;
  let k = 0;
  for (let col = 0; col < 5; col++) for (let row = 0; row <= col; row++) {
    let n;
    if (col === 2 && row === 1) n = 8; else if (col === 4 && row === 0) n = corners[0]; else if (col === 4 && row === 4) n = corners[1]; else n = rest[k++];
    balls[n] = [FOOT[0] + col * dx * 1.002, FOOT[1] + (row - col / 2) * dy];
  }
  return balls;
}

// is (x, y) a legal place to put the cue ball?
export function canPlace(balls, x, y, kitchen) {
  if (!(x >= R && x <= TW - R && y >= R && y <= TH - R)) return false;
  if (kitchen && x > KITCHEN) return false;
  for (let i = 1; i < 16; i++) { const b = balls[i]; if (b && (b[0] - x) ** 2 + (b[1] - y) ** 2 < 4 * R * R * 1.02) return false; }
  return true;
}
// put a ball back on the foot spot, or the nearest free place behind it
export function spot(balls, n) {
  for (let x = FOOT[0]; x < TW - R; x += 0.25) if (canPlace(balls.map((b, i) => i === 0 ? null : b), x, FOOT[1], false) && !(balls[0] && (balls[0][0] - x) ** 2 + (balls[0][1] - FOOT[1]) ** 2 < 4 * R * R)) { balls[n] = [x, FOOT[1]]; return; }
  balls[n] = [FOOT[0] - 6, FOOT[1]];
}
