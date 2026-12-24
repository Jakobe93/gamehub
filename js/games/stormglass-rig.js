// Bends a painted figure along the bones that Blender moved. A net of points lies over each painting; every point is
// pulled by up to four bones, and a movement is the path of those bones, 30 steps a second.
import { asset } from '../assets.js';

const DIR = 'assets/stormglass/', V = 1.8, NET = 65;   // V: how far around the painting the canvas reaches
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const VS = `attribute vec3 p; attribute vec4 b, w; uniform vec4 m[72]; uniform float v; varying vec2 uv;
void main() { vec4 q = vec4(p, 1.), s = vec4(0.); for (int k = 0; k < 4; k++) { int i = int(b[k] + .5) * 3; s.xyz += w[k] * vec3(dot(m[i], q), dot(m[i + 1], q), dot(m[i + 2], q)); }
  float d = 5. / (5. - s.z); gl_Position = vec4(s.xy * d / v, 0., 1.); uv = vec2(p.x + 1., 1. - p.y) * .5; }`;
const FS = 'precision mediump float; varying vec2 uv; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, uv); }';

export const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = asset(src); });

let gl, cv, at, un;
export const alive = () => !!gl;   // a phone may take the graphics away from a page left in the background
function start() {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true }); if (!gl) return false;
  cv.addEventListener('webglcontextlost', () => { gl = null; packs.clear(); });
  const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(pr); at = ['p', 'b', 'w'].map(n => gl.getAttribLocation(pr, n)); un = { m: gl.getUniformLocation(pr, 'm'), v: gl.getUniformLocation(pr, 'v') };
  at.forEach(a => gl.enableVertexAttribArray(a)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); return true;
}

const packs = new Map();
// everything one character needs: paintings, nets and movements
export function pack(who) {
  if (!packs.has(who)) packs.set(who, load(who).catch(e => { packs.delete(who); throw e; }));
  return packs.get(who);
}
async function load(who) {
  if (!gl && !start()) throw new Error('no WebGL');
  const J = await (await fetch(asset(`${DIR}m_${who}.json`))).json(), P = {};
  await Promise.all(Object.entries(J.paint).map(async ([name, d]) => {
    const im = await image(`${DIR}a_${name}.webp`), raw = bytes(d.mesh), n = raw.length / 11, a = new Float32Array(n * 11), on = new Int32Array(NET * NET).fill(-1), tri = [];
    for (let i = 0; i < n; i++) { const o = i * 11, x = raw[o], y = raw[o + 1]; on[y * NET + x] = i; a.set([x / 32 - 1, 1 - y / 32, raw[o + 2] / 1020], o); for (let k = 3; k < 7; k++) { a[o + k] = raw[o + k]; a[o + k + 4] = raw[o + k + 4] / 255; } }
    for (let y = 0; y < NET - 1; y++) for (let x = 0; x < NET - 1; x++) { const q = [on[y * NET + x], on[y * NET + x + 1], on[y * NET + NET + x], on[y * NET + NET + x + 1]]; if (q.every(i => i >= 0) && !(d.split || []).some(([u, v]) => q.some(i => raw[i * 11 + 3] === u) && q.some(i => raw[i * 11 + 3] === v))) tri.push(q[0], q[2], q[1], q[1], q[2], q[3]); }
    const vb = gl.createBuffer(), ib = gl.createBuffer(), tx = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    // the point of the net nearest to a spot worth following (a muzzle, a hand, a lantern)
    const track = Object.fromEntries(Object.entries(d.track).map(([k, [u, v]]) => { let best = 0, bd = 9; for (let i = 0; i < n; i++) { const q = (a[i * 11] - u * 2 + 1) ** 2 + (a[i * 11 + 1] - 1 + v * 2) ** 2; if (q < bd) { bd = q; best = i; } } return [k, best * 11]; }));
    P[name] = { a, vb, ib, tx, n: tri.length, bones: d.n, track };
  }));
  const clip = Object.fromEntries(Object.entries(J.clip).map(([k, segs]) => [k, segs.map(([p, f0, m]) => { const b = bytes(m), d = new Int16Array(b.buffer), size = P[p].bones * 12; return { p: P[p], f0, d, size, len: d.length / size }; })]));
  return { clip };
}

// the bones at time t, halfway between two steps where needed
const M = new Float32Array(72 * 4);
function bones(clip, t) {
  const f = Math.max(0, t * 30); let s = clip[0]; for (const c of clip) if (f >= c.f0) s = c;
  const k = Math.min(s.len - 1, f - s.f0), i = Math.floor(k), j = Math.min(s.len - 1, i + 1), u = k - i, A = i * s.size, B = j * s.size; for (let n = 0; n < s.size; n++) M[n] = (s.d[A + n] * (1 - u) + s.d[B + n] * u) / 8192;
  return s;
}
const span = c => c.at(-1).f0 + c.at(-1).len - 1;
export const spot = (clip, t, name, ask) => {   // where a followed point is, in half paintings from the middle, y down
  const s = bones(clip, t), o = s.p.track[name] ?? s.p.track.mid ?? 0; if (ask) return s.p.track[name] != null; const a = s.p.a, q = [a[o], a[o + 1], a[o + 2], 1], r = [0, 0, 0];
  for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) { const m = (a[o + 3 + k] * 3 + c) * 4; r[c] += a[o + 7 + k] * (M[m] * q[0] + M[m + 1] * q[1] + M[m + 2] * q[2] + M[m + 3]); }
  const d = 5 / (5 - r[2]); return [r[0] * d, -r[1] * d];
};
// draws the figure at size `s` with the middle of its painting at 0,0 of the 2D canvas `g`
export function figure(g, clip, t, s, px, loop) {
  if (!gl) return; const q = Math.min(1500, Math.ceil(s * V * px)); if (cv.width !== q) { cv.width = cv.height = q; }
  const seg = bones(clip, loop ? t % ((span(clip) + 1) / 30) : t), P = seg.p; gl.viewport(0, 0, q, q); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, P.vb); [[0, 3, 0], [1, 4, 12], [2, 4, 28]].forEach(([k, n, o]) => gl.vertexAttribPointer(at[k], n, gl.FLOAT, false, 44, o)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, P.ib); gl.bindTexture(gl.TEXTURE_2D, P.tx);
  gl.uniform4fv(un.m, M); gl.uniform1f(un.v, V); gl.drawElements(gl.TRIANGLES, P.n, gl.UNSIGNED_SHORT, 0); g.drawImage(cv, -s * V / 2, -s * V / 2, s * V, s * V);
}
