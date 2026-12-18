// Pool balls drawn in code so they really roll: each ball keeps a 3x3 rotation, and every frame its pixels are
// worked out from the sphere (colour band for stripes, white number caps on both poles), then shaded and lit.
export const BALL_COLORS = ['#f8f5ec', '#f5c518', '#1d4ed8', '#dc2626', '#6d28d9', '#f97316', '#15803d', '#7f1d1d', '#111111'];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const COL = BALL_COLORS.map(rgb), WHITE = [246, 242, 230];
export const ballColor = n => BALL_COLORS[n === 0 ? 0 : n > 8 ? n - 8 : n];

// rotation helpers: identity, and turning a matrix by angle a about a unit axis (x, y, z)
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

const cache = new Map();
function buf(size) { let c = cache.get(size); if (!c) { const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'); c = { cv, g, img: g.createImageData(size, size) }; cache.set(size, c); } return c; }

// draw ball n (0 = cue ball) centred at (x, y) with radius r (in the canvas's current units) and rotation R.
// px is how many real pixels one unit is, so the ball stays sharp on a scaled canvas.
export function drawBall(g, x, y, r, n, R, px = 1) {
  const size = Math.max(8, Math.ceil(r * 2 * px)), { cv, g: bg, img } = buf(size), d = img.data, rr = size / 2;
  const base = COL[n === 0 ? 0 : n > 8 ? n - 8 : n], stripe = n > 8, cue = n === 0;
  const caps = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const nx = (i + 0.5 - rr) / rr, ny = (j + 0.5 - rr) / rr, q = nx * nx + ny * ny, k = (j * size + i) * 4;
    if (q > 1) { d[k + 3] = 0; continue; }
    const nz = Math.sqrt(1 - q);
    // into the ball's own frame (R is body->world, so use its transpose)
    const bx = R[0] * nx + R[3] * ny + R[6] * nz, by = R[1] * nx + R[4] * ny + R[7] * nz, bz = R[2] * nx + R[5] * ny + R[8] * nz;
    let c = cue ? WHITE : stripe ? (Math.abs(bx) < 0.6 ? base : WHITE) : base;
    if (!cue && Math.abs(bz) > 0.8) c = WHITE; // the white disc the number sits on
    if (cue && Math.abs(bz) > 0.965) c = [200, 40, 40]; // a small red dot so you can see the cue ball spin
    // light from the top left, a soft dark rim, and a sharp shine
    const lam = Math.max(0, nx * -0.42 + ny * -0.5 + nz * 0.76), sh = Math.pow(Math.max(0, lam), 40) * 0.9;
    const f = 0.34 + 0.72 * lam, rim = 0.75 + 0.25 * nz;
    d[k] = Math.min(255, c[0] * f * rim + 255 * sh); d[k + 1] = Math.min(255, c[1] * f * rim + 255 * sh); d[k + 2] = Math.min(255, c[2] * f * rim + 255 * sh);
    d[k + 3] = q > 0.94 ? Math.round(255 * Math.min(1, (1 - q) / 0.06)) : 255;
  }
  bg.putImageData(img, 0, 0);
  // numbers: where each pole of the ball faces the camera, print the number, squashed by how far it is turned away
  if (!cue) for (const sgn of [1, -1]) {
    const px_ = R[2] * sgn, py_ = R[5] * sgn, pz_ = R[8] * sgn; // the pole in world space
    if (pz_ < 0.25) continue;
    const cx = rr + px_ * rr * 0.92, cy = rr + py_ * rr * 0.92;
    bg.save(); bg.translate(cx, cy);
    bg.rotate(Math.atan2(R[3] * sgn, R[0] * sgn)); bg.scale(1, Math.max(0.3, pz_));
    bg.fillStyle = '#111'; bg.font = `700 ${Math.round(rr * (n > 9 ? 0.66 : 0.78))}px Arial, sans-serif`; bg.textAlign = 'center'; bg.textBaseline = 'middle';
    bg.globalAlpha = Math.min(1, (pz_ - 0.25) * 3); bg.fillText(String(n), 0, rr * 0.04);
    if (n === 6 || n === 9) bg.fillRect(-rr * 0.2, rr * 0.36, rr * 0.4, Math.max(1, rr * 0.07)); // underline so 6 and 9 can't be mixed up
    bg.restore();
  }
  g.drawImage(cv, x - r, y - r, r * 2, r * 2);
}
