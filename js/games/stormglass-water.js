// The tide on the Stormglass board: a row of springs for the surface, drawn as sea water over the glass (WebGL2).
// It is drawn behind the glass, and once more, faintly, in front of it: strong while a wave passes, light while you play.
// The WebGL canvas is never on the page: both layers are plain copies of it made in the same frame, so they cannot get out of
// step. Heights are in board rows. Without WebGL2 the canvas stays empty and the CSS behind it shows a plain tint.
const N = 72, W = 7, H = 8, MAX = 220;

const HEAD = '#version 300 es\nprecision highp float;';
const VERT = `${HEAD} in vec2 a; out vec2 p; void main() { p = (a * .5 + .5) * vec2(${W}., ${H}.); gl_Position = vec4(a, 0., 1.); }`;
const FRAG = `${HEAD} in vec2 p; out vec4 o; uniform float t, curl, h[${N}], f[${N}];
vec2 hash(vec2 q) { vec3 k = fract(q.xyx * vec3(.1031, .103, .0973)); k += dot(k, k.yzx + 33.33); return fract((k.xx + k.yz) * k.zy); }
float noise(vec2 q) { vec2 i = floor(q), u = fract(q); u *= u * (3. - 2. * u); return mix(mix(hash(i).x, hash(i + vec2(1, 0)).x, u.x), mix(hash(i + vec2(0, 1)).x, hash(i + 1.).x, u.x), u.y); }
// nearest and second nearest drifting point: webs of light under water, and lace in the foam
vec2 cells(vec2 q, float s) { vec2 i = floor(q), u = fract(q), d = vec2(9.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), r = g + .5 + .42 * sin(s + 6.283 * hash(i + g)) - u; float e = dot(r, r); d = e < d.x ? vec2(e, d.x) : vec2(d.x, min(d.y, e)); } return sqrt(d); }
float at(float x, bool foam) { float i = clamp(x / ${W}. * ${N - 1}., 0., ${N - 1.001}); int k = int(i); float u = fract(i); u *= u * (3. - 2. * u); return foam ? mix(f[k], f[k + 1], u) : mix(h[k], h[k + 1], u); }
void main() {
  float lean = p.x - curl * p.y * p.y * .085;   // the top of a wave runs ahead of its foot
  float top = at(lean, false), foam = at(lean, true), live = smoothstep(0., .5, top);
  float s = top + live * (.045 * sin(p.x * 2.3 + t * 1.7) + .03 * sin(p.x * 5.1 - t * 2.4)), d = s - p.y;
  float back = top + live * (.13 + .06 * sin(p.x * 1.7 - t * 1.2 + 2.) + .035 * sin(p.x * 4.3 + t * 1.9)) + foam * .12;
  vec4 c = vec4(0.);
  if (p.y < back && live > 0.) { float e = back - p.y; c = vec4(.12, .56, .66, 1.) * .5 * live; c += vec4(.7, .95, 1., .8) * (1. - smoothstep(0., .06, abs(e - .03))) * .32 * live; }
  if (d > 0.) {
    float deep = clamp(d / 4.5, 0., 1.);
    vec2 bend = vec2(noise(p * 1.3 + t * .35), noise(p * 1.3 + 9. - t * .3)) - .5;
    vec2 w = cells(p * vec2(1.05, 1.35) + bend * .9 + vec2(t * .12, 0.), t * .9), w2 = cells(p * 1.9 + bend * 1.2 - vec2(t * .16, 0.), t * 1.1 + 2.);
    float net = pow(1. - clamp(w.y - w.x, 0., 1.), 7.) * .8 + pow(1. - clamp(w2.y - w2.x, 0., 1.), 8.) * .45;
    float ray = pow(noise(vec2((p.x + d * .45) * 1.25 + t * .1, t * .22)), 2.5) * exp(-d * .38);
    vec3 col = mix(vec3(.05, .62, .70), vec3(.01, .16, .33), sqrt(deep));
    float a = mix(.62, .86, deep);
    c = vec4(col * a, a);
    c.rgb += vec3(.45, .95, .90) * net * mix(.34, .10, deep) + vec3(.55, .95, .95) * ray * .5;
    c.rgb += vec3(.10, .55, .50) * smoothstep(1., 4., top) * exp(-d * 1.8) * .35;
  }
  // foam: a bright lip on the surface, then lace that thickens where the water is rough
  float thick = .07 + foam * .95, v = d / thick;
  if (d > -.12 - foam * .25 && v < 1.2 && live > 0.) {
    vec2 q = vec2(p.x * 3.1 - t * .5, p.y * 3.6 + t * .2); vec2 l = cells(q + noise(q) * .8, t * 1.6), l2 = cells(q * 2.3, t * 2.2);
    float lace = 1. - smoothstep(.05, .30, l.y - l.x), fine = 1. - smoothstep(.04, .34, l2.y - l2.x);
    float body = max(max(lace, fine * .75), 1. - smoothstep(0., .45, v)) * (1. - smoothstep(.1, 1.15, v)) * smoothstep(-.10 - foam * .25 * noise(p * 6. + t * 3.), .015, d) * live;
    vec3 white = mix(vec3(.72, .93, .97), vec3(1.), 1. - smoothstep(0., .5, v)); c = mix(c, vec4(white, 1.), clamp(body, 0., 1.) * mix(.78, .95, min(1., foam * 2.)));
  }
  c.rgb = min(c.rgb, vec3(min(1., c.a + .35))); o = vec4(c.rgb, max(c.a, max(c.r, max(c.g, c.b))));   // never brighter than its alpha: screens disagree on what that looks like
}`;
// drops above the water, bubbles below it
const DVERT = `${HEAD} in vec4 a; uniform float px; out float k; void main() { k = a.w; gl_PointSize = max(1.5, a.z * px); gl_Position = vec4(a.x / ${W}. * 2. - 1., a.y / ${H}. * 2. - 1., 0., 1.); }`;
const DFRAG = `${HEAD} in float k; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float a = abs(k); if (k > 0.) { float m = (1. - smoothstep(.35, 1., r)) * a; o = vec4(vec3(.86, .97, 1.) * m, m); } else { float ring = smoothstep(.55, .85, r) * (1. - smoothstep(.9, 1., r)) + 1. - smoothstep(0., .35, length(q - vec2(-.35, -.4))); ring = min(1., ring * a); o = vec4(vec3(.85, 1., 1.) * ring, ring); } }`;

const layer = () => { const c = document.createElement('canvas'); c.className = 'sg-water'; return c; };
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class Water {
  constructor(still) {
    this.still = still; this.sheet = document.createElement('canvas'); this.el = layer(); this.front = layer(); this.curl = 0; this.cover = .26;
    this.h = new Float32Array(N); this.v = new Float32Array(N); this.foam = new Float32Array(N); this.bits = []; this.rows = 0; this.from = 0; this.move = -1; this.t = 0;
    this.sheet.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; }); this.sheet.addEventListener('webglcontextrestored', () => { this.init(); this.wake(); });
    this.init();
  }
  init() {
    const gl = this.gl = this.sheet.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true }); this.el.classList.toggle('flat', !gl); if (!gl) return;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
    this.sea = prog(VERT, FRAG); this.drops = prog(DVERT, DFRAG); this.u = Object.fromEntries(['t', 'curl', 'h', 'f'].map(n => [n, gl.getUniformLocation(this.sea, n)])); this.px = gl.getUniformLocation(this.drops, 'px');
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.dots = gl.createBuffer(); this.data = new Float32Array(MAX * 4); gl.enableVertexAttribArray(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // the tide moves to `rows`: a wave runs in from the left, or the water draws back the way it came
  set(rows, play) {
    if (rows === this.rows) return; this.el.style.setProperty('--rows', rows);
    this.from = this.rows; this.rows = rows; this.move = play && !this.still ? 0 : -1; if (this.move < 0) { this.h.fill(rows); this.v.fill(0); this.foam.fill(0); } this.wake();
  }
  // glass breaking under water, or landing in it
  splash(x, y, power = 1) {
    if (this.still || !this.rows) return; const c = Math.round(x / W * (N - 1)); for (let i = -4; i <= 4; i++) if (this.h[c + i] !== undefined) { this.v[c + i] += power * 2.2 * Math.cos(i / 4 * 1.57); this.foam[c + i] = Math.min(1, this.foam[c + i] + .16 * power); }
    for (let k = 0; k < 7; k++) this.bit(x + (Math.random() - .5) * .8, y + (Math.random() - .5) * .8, 0, .8 + Math.random(), .06 + Math.random() * .12, true); this.wake();
  }
  bit(x, y, vx, vy, r, bubble) { if (this.bits.length < MAX) this.bits.push({ x, y, vx, vy, r, bubble, life: 1 }); }
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(n => this.frame(n)); } }
  frame(now) {
    this.raf = 0; if (!this.el.isConnected) return;
    const dt = Math.min(.034, this.last ? (now - this.last) / 1000 : .016); this.last = now; this.t += dt;
    if (!this.still) { this.step(dt / 2); this.step(dt / 2); } this.draw();
    if (this.still) return; if (this.rows || this.move >= 0 || this.bits.length || this.h.some(x => x > .01)) this.raf = requestAnimationFrame(n => this.frame(n));
  }
  step(dt) {
    const { h, v, foam, rows, from } = this, coming = rows > from; let front = -1;
    if (this.move >= 0) { this.move += dt; front = coming ? -.6 + this.move * 8.6 : W + .6 - this.move * 9; if (this.move > 1.05) { this.move = -1; front = -1; } }
    const roll = this.move >= 0 && coming ? 1 : 0; this.curl += ((this.move < .8 ? roll : 0) - this.curl) * dt * 9; this.cover += ((this.move >= 0 ? .8 : .26) - this.cover) * dt * (this.move >= 0 ? 9 : 2.6);
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1) * W; let to = rows, pull = 26, damp = 2.6;
      if (this.move >= 0) {
        const behind = coming ? front - x : x - front, swell = coming ? Math.min(2.1, .9 + (rows - from) * .42) * Math.exp(-(((behind - .55) / .62) ** 2)) : 0;
        to = from + (rows - from) * ease(behind / 1.05) + swell; pull = 240; damp = 17;
        if (coming && behind > -.2 && behind < .8) { foam[i] = Math.min(1, foam[i] + dt * 8); if (Math.random() < dt * 11) this.bit(x + this.curl * h[i] * h[i] * .085, h[i] + .05, 3 + Math.random() * 5.5, 1 + Math.random() * 5.5, .05 + Math.random() ** 2 * .2); if (Math.random() < dt * 5) this.bit(x, Math.max(.1, h[i] * Math.random()), .8, .6 + Math.random(), .06 + Math.random() * .16, true); }
        if (!coming && Math.abs(behind) < .4 && Math.random() < dt * 4) this.bit(x, rows + Math.random() * (from - rows), 0, 0, .05 + Math.random() * .08);
      }
      const l = h[i - 1] ?? h[i], r = h[i + 1] ?? h[i]; v[i] += ((l + r - 2 * h[i]) * 1500 + (to - h[i]) * pull - v[i] * damp) * dt; foam[i] += (Math.min(.5, Math.abs(v[i]) * .045) - foam[i]) * dt * 1.5;
    }
    // the wave breaks on the far side
    if (coming && front > W + .3 && !this.hit) { this.hit = true; for (let i = N - 12; i < N; i++) { v[i] += (i - N + 13) * .75; foam[i] = 1; } for (let k = 0; k < 60; k++) this.bit(W - Math.random() * .8, Math.max(rows, h[N - 1]), -Math.random() * 6.5, 3 + Math.random() * 9, .05 + Math.random() ** 2 * .22); }
    if (this.move < 0) this.hit = false;
    for (let i = 0; i < N; i++) { h[i] += v[i] * dt; if (h[i] < 0) { h[i] = 0; v[i] = 0; } if (!rows && this.move < 0 && h[i] < .02) { h[i] = 0; v[i] = 0; } }
    if (rows && Math.random() < dt * 2.2) this.bit(Math.random() * W, 0, 0, .7 + Math.random() * .6, .05 + Math.random() * .1, true);
    this.bits = this.bits.filter(b => {
      const s = h[Math.max(0, Math.min(N - 1, Math.round(b.x / W * (N - 1))))];
      if (b.bubble) { b.y += b.vy * dt; b.x += Math.sin(this.t * 5 + b.r * 90) * .25 * dt; b.vx = 0; return b.y < s - .05; }
      b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.y > (b.vy < 0 ? s - .05 : -1) && b.x > -.2 && b.x < W + .2 && b.y > 0;
    });
  }
  draw() {
    const { gl, el, sheet } = this; if (!gl) return; const k = Math.min(1.5, devicePixelRatio || 1), w = Math.round(el.clientWidth * k), hh = Math.round(el.clientHeight * k); if (!w) return; if (sheet.width !== w || sheet.height !== hh) { sheet.width = w; sheet.height = hh; }
    gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.sea); gl.uniform1f(this.u.t, this.t); gl.uniform1f(this.u.curl, this.curl); gl.uniform1fv(this.u.h, this.h); gl.uniform1fv(this.u.f, this.foam); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.bits.length) this.dot(w);
    for (const [c, a] of [[el, 1], [this.front, this.cover]]) {
      const pen = c.getContext('2d'); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
      pen.globalCompositeOperation = 'copy'; pen.globalAlpha = a; pen.drawImage(sheet, 0, 0);
    }
  }
  dot(w) {
    const { gl } = this; this.bits.forEach((b, i) => this.data.set([b.x, b.y, b.r, b.bubble ? -.75 : .95], i * 4));
    gl.useProgram(this.drops); gl.uniform1f(this.px, w / W); gl.bindBuffer(gl.ARRAY_BUFFER, this.dots); gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, this.bits.length);
  }
}
