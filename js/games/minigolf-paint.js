// Mini Golf: the painted ground of a hole as one picture (used by the 3D view and the flat one), and the outlines.
import { CUP } from './minigolf-core.js';
export const LOOK = {
  sky: { turf: [74, 178, 88], alt: [62, 162, 78], ao: 0.42, sand: [236, 208, 146], sky: ['#2f8fe8', '#8fd0ff', '#eaf8ff'] },
  candy: { turf: [255, 158, 198], alt: [255, 142, 186], ao: 0.3, sand: [255, 240, 200], sky: ['#8f7bf0', '#ffb3dc', '#fff0d8'] },
  neon: { turf: [34, 26, 84], alt: [28, 21, 72], ao: 0.5, sand: [90, 70, 40], sky: ['#05030f', '#150a38', '#3b1266'] },
};
const mix = (a, b, t) => a + (b - a) * t, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
export function paint(h, per = 28) {
  const [x0, y0, x1, y1] = h.box, k = Math.min(per, 1500 / Math.max(x1 - x0, y1 - y0)), w = Math.ceil((x1 - x0) * k), H = Math.ceil((y1 - y0) * k), cv = document.createElement('canvas'); cv.width = w; cv.height = H;
  const g = cv.getContext('2d'), im = g.createImageData(w, H), D = im.data, L = LOOK[h.world], neon = h.world === 'neon'; let s = 7;
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / k, y = y1 - (j + 0.5) / k, d = h.sdf(x, y), o = (j * w + i) * 4; if (d > 0.5) continue;
    s = (s * 16807) % 2147483647; const n = (s % 1000) / 1000 - 0.5, band = h.world === 'candy' ? (Math.floor(x / 1.1 + 100) + Math.floor(y / 1.1 + 100)) & 1 : Math.floor(y / 1.3 + 100) & 1, A = band ? L.turf : L.alt; let r = A[0], a = A[1], b = A[2];
    const f = 1 + n * (neon ? 0.05 : 0.07); r *= f; a *= f; b *= f;
    if (neon) { const gx = Math.abs(x - Math.round(x)), gy = Math.abs(y - Math.round(y)), q = Math.max(cl(1 - gx / 0.045), cl(1 - gy / 0.045)) * 0.5 + Math.max(cl(1 - gx / 0.16), cl(1 - gy / 0.16)) * 0.16; r = mix(r, 88, q); a = mix(a, 160, q); b = mix(b, 255, q); }
    for (const z of h.zones) { const t = cl(-z.s(x, y) / 0.06 + 0.5); if (t <= 0) continue; let c; if (z.k === 'sand') { const v = 1 + n * 0.16 + Math.sin(x * 9 + y * 5) * 0.03; c = L.sand.map(q => q * v); } else if (z.k === 'ice') { const v = 0.94 + 0.06 * Math.sin((x + y) * 3.1) + (Math.abs(Math.sin(x * 2.3 - y * 1.7)) > 0.985 ? 0.1 : 0); c = [198 * v, 236 * v, 255 * v]; } else if (z.k === 'water') c = z.choc ? [88, 46, 24] : [24, 92, 140]; else c = neon ? [70, 20, 110] : [150, 60, 150]; r = mix(r, c[0], t); a = mix(a, c[1], t); b = mix(b, c[2], t); }
    if (h.bridge && Math.abs(x) < h.bridge[3] && y > h.bridge[1] - 0.1 && y < h.bridge[2] + 0.1) { const v = ((y * 3.2 + 100) % 1) < 0.07 ? 0.55 : 0.92 + 0.12 * Math.sin(Math.floor(y * 3.2) * 2.7) + n * 0.12; r = 196 * v; a = 138 * v; b = 84 * v; }
    const lift = 1 + 0.2 * h.ground(x, y) - 0.2 * (h.ground(x, y + 0.05) - h.ground(x, y - 0.05)) * 10, e = 1 - L.ao * Math.max(0, 1 + d / 0.42) ** 2 * (d < 0 ? 1 : 1), cd = Math.hypot(x - h.cup[0], y - h.cup[1]) - CUP; const q = Math.max(0.3, e) * Math.max(0.75, Math.min(1.35, lift)); r *= q; a *= q; b *= q;
    if (cd < 0.12) { const t = cl((0.12 - cd) / 0.05); r = mix(r, 255, t * 0.9); a = mix(a, 255, t * 0.9); b = mix(b, 255, t * 0.9); if (cd < 0.02) { const u = cl((0.02 - cd) / 0.04); r = mix(r, 8, u); a = mix(a, 8, u); b = mix(b, 14, u); } }
    const td = Math.max(Math.abs(x - h.tee[0]) - 0.42, Math.abs(y - h.tee[1]) - 0.3); if (td < 0.03) { const t = cl((0.03 - td) / 0.04) * 0.55; const c = neon ? [120, 90, 255] : h.world === 'candy' ? [255, 255, 255] : [38, 104, 60]; r = mix(r, c[0], t); a = mix(a, c[1], t); b = mix(b, c[2], t); }
    D[o] = r; D[o + 1] = a; D[o + 2] = b; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return cv;
}
// triangles covering f < 0 on a grid, and the loops around it
export function region(f, [x0, y0, x1, y1], q, wantLoops) {
  x0 -= 0.01317; y0 -= 0.02239;   // straight edges must not run exactly along the grid
  const W = Math.ceil((x1 - x0) / q) + 1, H = Math.ceil((y1 - y0) / q) + 1, v = new Float32Array(W * H), tri = [], next = new Map(), key = p => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) v[j * W + i] = f(x0 + i * q, y0 + j * q) || 1e-7;
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], P = []; let out = null, inn = null;
    for (let n = 0; n < 4; n++) { const [a, b] = c[n], [e, g] = c[(n + 1) & 3], u = v[b * W + a], w = v[g * W + e]; if (u < 0) P.push([x0 + a * q, y0 + b * q]); if ((u < 0) !== (w < 0)) { const t = u / (u - w), p = [x0 + (a + (e - a) * t) * q, y0 + (b + (g - b) * t) * q]; P.push(p); if (u < 0) out = p; else inn = p; } }
    for (let n = 1; n < P.length - 1; n++) tri.push(P[0], P[n], P[n + 1]); if (wantLoops && out && inn) next.set(key(out), [out, inn]);
  }
  const loops = []; if (wantLoops) for (const [k] of next) { if (!next.has(k)) continue; const L = []; let c = k; while (next.has(c)) { const [p, n] = next.get(c); next.delete(c); L.push(p); c = key(n); } if (L.length > 5) loops.push(L); }
  return { tri, loops };
}
