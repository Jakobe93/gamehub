// Pool balls drawn in code so they really roll: each ball keeps a 3x3 rotation, and its picture is worked out from
// the sphere (colour band for stripes, white number discs on both poles), then lit like a glossy resin ball.
// Pictures are rendered at twice the size and scaled down for clean edges, and kept until the ball turns again.
export const BALL_COLORS = ['#f8f5ec', '#f2b705', '#1747c4', '#d42020', '#5b21b6', '#f26a0f', '#0f7a3a', '#7a1414', '#0d0d0d'];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const COL = BALL_COLORS.map(rgb), WHITE = [247, 243, 232], INK = [22, 22, 22];
export const ballColor = n => BALL_COLORS[n === 0 ? 0 : n > 8 ? n - 8 : n];

export const rotIdentity = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function rotate(R, ax, ay, az, a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const M = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay, t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax, t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = M[i * 3] * R[j] + M[i * 3 + 1] * R[3 + j] + M[i * 3 + 2] * R[6 + j];
  return o;
}
// roll a ball that moved (dx, dy) on the table: it turns about the axis lying flat and square to the motion
export function roll(R, dx, dy, r) { const d = Math.hypot(dx, dy); return d < 1e-6 ? R : rotate(R, -dy / d, dx / d, 0, d / r); }

// light per pixel depends only on the picture size, so it is worked out once per size
const LIGHT = new Map();
function lightMap(size) {
  let m = LIGHT.get(size); if (m) return m;
  const n = size * size, nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n), dif = new Float32Array(n), add = new Float32Array(n), al = new Float32Array(n);
  const rr = size / 2, L = [-0.42, -0.52, 0.74], Ll = Math.hypot(...L); L[0] /= Ll; L[1] /= Ll; L[2] /= Ll;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i, x = (i + 0.5 - rr) / rr, y = (j + 0.5 - rr) / rr, q = x * x + y * y;
    if (q > 1) { al[k] = 0; continue; }
    const z = Math.sqrt(1 - q); nx[k] = x; ny[k] = y; nz[k] = z;
    const lam = Math.max(0, x * L[0] + y * L[1] + z * L[2]);
    const rz = 2 * lam * z - L[2]; // the light's reflection, seen from above
    const spec = Math.pow(Math.max(0, rz), 90) * 1.0 + Math.pow(Math.max(0, rz), 10) * 0.16;
    const fres = Math.pow(1 - z, 3);
    const bounce = Math.max(0, x * 0.5 + y * 0.6) * fres * 0.35; // a little light off the cloth on the shadow side
    dif[k] = 0.3 + 0.78 * lam + bounce;
    add[k] = spec * 255 + fres * 18;
    al[k] = q > 0.9 ? Math.min(1, (1 - q) / 0.1) : 1;
  }
  m = { nx, ny, nz, dif, add, al }; LIGHT.set(size, m); return m;
}

function paint(cache, n, R, size) {
  if (!cache.cv || cache.cv.width !== size) { cache.cv = document.createElement('canvas'); cache.cv.width = cache.cv.height = size; cache.g = cache.cv.getContext('2d', { willReadFrequently: true }); }
  const g = cache.g, rr = size / 2;
  g.clearRect(0, 0, size, size);
  // numbers first, as ink; the lighting below shades them with the rest of the ball
  if (n) for (const sgn of [1, -1]) {
    const px = R[2] * sgn, py = R[5] * sgn, pz = R[8] * sgn;
    if (pz < 0.2) continue;
    g.save(); g.translate(rr + px * rr * 0.9, rr + py * rr * 0.9); g.rotate(Math.atan2(R[3] * sgn, R[0] * sgn)); g.scale(1, Math.max(0.25, pz));
    g.fillStyle = '#000'; g.font = `800 ${Math.round(rr * (n > 9 ? 0.6 : 0.72))}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = Math.min(1, (pz - 0.2) * 3); g.fillText(String(n), 0, rr * 0.05);
    if (n === 6 || n === 9) g.fillRect(-rr * 0.2, rr * 0.36, rr * 0.4, Math.max(1, rr * 0.07)); // underline: 6 or 9
    g.restore();
  }
  const img = g.getImageData(0, 0, size, size), d = img.data, m = lightMap(size);
  const base = COL[n === 0 ? 0 : n > 8 ? n - 8 : n], stripe = n > 8, cue = n === 0;
  for (let k = 0, p = 0; k < size * size; k++, p += 4) {
    const a = m.al[k]; if (!a) { d[p + 3] = 0; continue; }
    const x = m.nx[k], y = m.ny[k], z = m.nz[k];
    const bx = R[0] * x + R[3] * y + R[6] * z, bz = R[2] * x + R[5] * y + R[8] * z, az = Math.abs(bz);
    let c = cue ? WHITE : stripe ? (Math.abs(bx) < 0.6 ? base : WHITE) : base;
    if (!cue && az > 0.8) c = az < 0.815 ? [200, 196, 186] : WHITE;          // the number disc, with a faint edge
    if (cue && az > 0.965) c = [196, 30, 30];                                // spot on the cue ball so its spin shows
    const ink = d[p + 3] / 255, f = m.dif[k], s = m.add[k];
    const r0 = c[0] + (INK[0] - c[0]) * ink, g0 = c[1] + (INK[1] - c[1]) * ink, b0 = c[2] + (INK[2] - c[2]) * ink;
    d[p] = Math.min(255, r0 * f + s); d[p + 1] = Math.min(255, g0 * f + s); d[p + 2] = Math.min(255, b0 * f + s); d[p + 3] = 255 * a;
  }
  g.putImageData(img, 0, 0);
  cache.R = R; cache.n = n;
}

// draw ball n (0 = cue ball) centred at (x, y), radius r in the canvas's current units, rotation R.
// px: real pixels per unit. cache: an object kept per ball, so a ball that hasn't turned is not redrawn.
// ss: supersampling, 2 for a still ball (sharp), 1 while it rolls (it is redrawn every frame then, and motion hides it)
export function drawBall(g, x, y, r, n, R, px = 1, cache = {}, ss = 2) {
  const size = Math.max(12, Math.min(160, Math.ceil(r * 2 * px * ss)));
  if (cache.R !== R || cache.n !== n || !cache.cv || cache.cv.width !== size) paint(cache, n, R, size);
  g.drawImage(cache.cv, x - r, y - r, r * 2, r * 2);
}
