// Snake Pit's screen. The pit, the food and the snakes are drawn by the graphics chip in a handful of calls;
// names and the little map go on a plain canvas on top. Movement plays back slightly behind the newest update
// at a steady clock, so a late one never makes the snakes stop and jump.
import { h, btn } from '../ui.js';
import { steering, fitCanvas } from '../rt.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';
import { R, SKINS, len } from './snakepit.js';

// where things are in sprites.webp: heads as [x, y, w, h, neck thickness, neck middle], then the food, a rock and a soft dot
const HEADS = [[2, 2, 200, 120, 88.0, 61.1], [206, 2, 200, 93, 76.6, 47.4], [410, 2, 200, 123, 89.1, 61.7], [614, 2, 200, 105, 81.1, 54.3], [818, 2, 200, 137, 80.0, 68.6], [2, 192, 200, 86, 76.6, 41.7], [206, 192, 200, 110, 74.3, 58.9], [410, 192, 200, 87, 73.1, 50.3], [614, 192, 200, 91, 80.0, 49.1], [818, 192, 200, 109, 88.0, 56.6]];
const CRICKET = [2, 390, 98, 150], BEETLE = [168, 390, 127, 150], EGG = [334, 390, 114, 150], FROG = [500, 390, 146, 150], MOUSE = [666, 390, 77, 150], LIZARD = [832, 390, 77, 150], EGGS = [2, 560, 139, 150], ROCK = [168, 560, 180, 161], DOT = [700, 562, 128, 128];
const FOOD = [[CRICKET, BEETLE], [EGG, EGG], [FROG, FROG]], BIG = [MOUSE, EGGS, LIZARD];
const TILE = 620, FL = 8;   // the ground repeats every TILE units; floats per corner

function gpu(cv) {
  const gl = cv.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 u;attribute vec4 c;uniform vec4 v;varying vec2 q;varying vec4 k;void main(){q=u;k=c;gl_Position=vec4((p.x-v.x)*v.z,(v.y-p.y)*v.w,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D t;varying vec2 q;varying vec4 k;void main(){gl_FragColor=texture2D(t,q)*k;}'));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['p', 2, 0], ['u', 2, 8], ['c', 4, 16]].forEach(([n, size, at]) => { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, FL * 4, at); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const view = gl.getUniformLocation(p, 'v'), tex = {};
  for (const n of ['pit', 'skins', 'sprites']) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => {
      if (gl.isContextLost()) return;
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, n === 'sprites' ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, n === 'pit' ? gl.REPEAT : gl.CLAMP_TO_EDGE); tex[n] = t;
    }; im.src = asset(`assets/snakepit/${n}.webp`);
  }
  let A = new Float32Array(60000 * FL), n = 0;
  const vert = (x, y, u, v, l, a) => { if (n * FL + FL > A.length) { const B = new Float32Array(A.length * 2); B.set(A); A = B; } const i = n++ * FL; A[i] = x; A[i + 1] = y; A[i + 2] = u; A[i + 3] = v; A[i + 4] = A[i + 5] = A[i + 6] = l * a; A[i + 7] = a; };
  return {
    gl, tex, vert,
    tint(r, g, b, from) { for (let i = from * FL; i < n * FL; i += FL) { A[i + 4] *= r; A[i + 5] *= g; A[i + 6] *= b; } },
    count: () => n,
    begin(cx, cy, sc, W, H) { gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0.05, 0.035, 0.025, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform4f(view, cx, cy, 2 * sc / W, 2 * sc / H); n = 0; },
    flush(name) { if (n && tex[name]) { gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.bufferData(gl.ARRAY_BUFFER, A.subarray(0, n * FL), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n); } n = 0; },
    // a picture from the sprite sheet: middle, half its height, turned by a; light and see-through
    sprite([sx, sy, sw, sh], x, y, half, a, l = 1, al = 1) {
      const hw = half * sw / sh, c = Math.cos(a), s = Math.sin(a), u0 = sx / 1024, v0 = sy / 1024, u1 = (sx + sw) / 1024, v1 = (sy + sh) / 1024;
      const q = [[-hw, -half, u0, v0], [hw, -half, u1, v0], [hw, half, u1, v1], [-hw, half, u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [px, py, u, v] = q[k]; vert(x + px * c - py * s, y + px * s + py * c, u, v, l, al); }
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

// a smooth line through the body, from the head to the tail: [x, y, distance from the head]
function path(ps, cut, tail) {
  const P = []; let left = cut, x = ps[0], y = ps[1], i = 2;
  for (; i < ps.length; i += 2) { const d = Math.hypot(ps[i] - x, ps[i + 1] - y); if (d > left) { if (d > 0) { x += (ps[i] - x) * left / d; y += (ps[i + 1] - y) * left / d; } break; } left -= d; x = ps[i]; y = ps[i + 1]; }
  P.push([x, y]); for (; i < ps.length; i += 2) if (Math.hypot(ps[i] - P[P.length - 1][0], ps[i + 1] - P[P.length - 1][1]) > 3) P.push([ps[i], ps[i + 1]]);
  if (tail && Math.hypot(tail[0] - P[P.length - 1][0], tail[1] - P[P.length - 1][1]) > 3) P.push(tail);
  const out = []; let D = 0;
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], e = P[Math.min(P.length - 1, k + 2)], m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 9));
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t, f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3), px = f(0), py = f(1), l = out[out.length - 1];
      if (l) D += Math.hypot(px - l[0], py - l[1]); out.push([px, py, D]);
    }
  }
  const z = P[P.length - 1], l = out[out.length - 1]; if (l) { D += Math.hypot(z[0] - l[0], z[1] - l[1]); out.push([z[0], z[1], D]); }
  return out;
}

export function mountPit(el, ctx) {
  const cv = h('canvas', { class: 'sp-cv' }), top = h('canvas', { class: 'sp-top' }), hud = h('div', { class: 'sp-hud' }), boostBtn = h('button', { class: 'sp-boost' }, 'BOOST'), over = h('div', { class: 'sp-over' });
  const wrap = h('div', { class: 'sp-wrap' }, cv, top, hud, boostBtn, over); el.append(wrap);
  const G = gpu(cv), flat = G ? null : cv.getContext('2d'), g = top.getContext('2d'), coarse = matchMedia('(pointer: coarse)').matches;
  let snaps = [], cur = null, food = [], lb = [], mm = [], clock = 0, lastAt = 0, iv = 1 / 30, frameAt = 0, zoom = 0, overKey = '', hudKey = '', raf = 0, lastSent = '';
  const ctl = steering(top, inp => { const s = JSON.stringify(inp); if (s !== lastSent) { lastSent = s; ctx.input(inp); } });
  boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); ctl.setBoost(true); });
  boostBtn.addEventListener('pointerup', () => ctl.setBoost(false)); boostBtn.addEventListener('pointerleave', () => ctl.setBoost(false));
  let fine = 1, slow = 0;   // how sharp the pit is drawn: goes down on a device that can't keep up, so the motion stays smooth
  const sizeTop = fitCanvas(top, wrap, g), resize = () => { sizeTop(); cv.width = Math.round(top.width * fine); cv.height = Math.round(top.height * fine); };
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();

  // the two updates around the moment being shown, and how far between them it is
  function moment(now) {
    const last = snaps[snaps.length - 1], dt = frameAt ? Math.min(0.1, (now - frameAt) / 1000) : 0; frameAt = now;
    slow = Math.max(0, slow + (dt > 0.026 ? 1 : -2)); if (slow > 40 && fine > 0.5) { fine -= 0.2; slow = 0; resize(); }
    const want = last.T + (now - lastAt) / 1000 - iv * 1.5 - 0.012; clock += dt; const off = want - clock; clock = Math.abs(off) > 0.35 ? want : clock + off * 0.06;
    clock = Math.min(clock, last.T); while (snaps.length > 2 && snaps[1].T <= clock) snaps.shift();
    const a = snaps[0], b = snaps[1] || a; return [a, b, b.T > a.T ? Math.max(0, Math.min(1, (clock - a.T) / (b.T - a.T))) : 1];
  }
  function ribbon(pts, r, skin, dx, dy, dark) {
    const L = pts[pts.length - 1][2], tail = Math.min(L * 0.34, r * 14), v0 = (skin * 102 + 8.5) / 1024, v1 = (skin * 102 + 93.5) / 1024, vm = (v0 + v1) / 2, tl = r * 23; let was = null;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, d] = pts[i], p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], a = Math.atan2(p[1] - q[1], p[0] - q[0]), rest = L - d;
      const w = r * Math.min(1, 0.84 + d / (r * 9)) * (rest < tail ? 0.1 + 0.9 * Math.pow(rest / tail, 0.75) : 1), nx = -Math.sin(a) * w, ny = Math.cos(a) * w, now = [x + dx, y + dy, nx, ny, -d / tl];
      if (was) {
        const V = G.vert, [ax, ay, anx, any, au] = was, [bx, by, bnx, bny, bu] = now, e = dark ? 0 : 0.6, m = dark ? 0 : 1.12, al = dark || 1;
        for (const [s, v] of [[-1, v0], [1, v1]]) { V(ax, ay, au, vm, m, al); V(ax + anx * s, ay + any * s, au, v, e, al); V(bx, by, bu, vm, m, al); V(bx, by, bu, vm, m, al); V(ax + anx * s, ay + any * s, au, v, e, al); V(bx + bnx * s, by + bny * s, bu, v, e, al); }
      }
      was = now;
    }
  }
  const draw = () => {
    raf = requestAnimationFrame(draw); if (!snaps.length) return;
    const W = wrap.clientWidth, H = wrap.clientHeight, now = performance.now(); if (W < 2 || H < 2) return;
    const [A, B, f] = moment(now), mix = (a, b) => a + (b - a) * f, jump = Math.hypot(A.cam[0] - B.cam[0], A.cam[1] - B.cam[1]) > 300;
    const cx = jump ? B.cam[0] : mix(A.cam[0], B.cam[0]), cy = jump ? B.cam[1] : mix(A.cam[1], B.cam[1]);
    zoom += ((B.z || 1) - zoom) * (zoom ? 0.04 : 1); const sc = Math.max(0.74, Math.max(W, H) / 1400) / zoom, hw = W / 2 / sc + 60, hh = H / 2 / sc + 60, seen = (x, y, m = 0) => Math.abs(x - cx) < hw + m && Math.abs(y - cy) < hh + m;
    const S = B.s.map(s => {
      const o = A.s.find(q => q.i === s.i), d = o ? Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) : 0, ok = o && d < 160 && o !== s, e = s.p.length - 2, oe = ok ? o.p.length - 2 : 0;
      return { ...s, pts: path(s.p, ok ? d * (1 - f) : 0, ok && Math.hypot(o.p[oe] - s.p[e], o.p[oe + 1] - s.p[e + 1]) < 60 ? [mix(o.p[oe], s.p[e]), mix(o.p[oe + 1], s.p[e + 1])] : null) };
    }).filter(s => s.pts.length > 1);
    const dpx = top.width / W;
    if (G) {
      G.begin(cx, cy, sc, W, H);
      const { vert: V } = G, bx = Math.floor(cx / TILE), by = Math.floor(cy / TILE), x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) V(x, y, x / TILE - bx, y / TILE - by, 0.74, 1); G.flush('pit');
      const D = Math.hypot(cx, cy), edge = D + Math.hypot(hw, hh) > R - 160, du = (DOT[0] + 64) / 1024, dv = (DOT[1] + 64) / 1024;
      if (edge) {   // the wall: shade, then darkness, then boulders all the way round
        const ring = (r0, r1, a0, a1) => { const n = 180; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, u = (i + 1) / n * Math.PI * 2, mx = Math.cos(t) * r0, my = Math.sin(t) * r0; if (!seen(mx, my, r1 - r0 + 120)) continue; const c = (q, r, a) => V(Math.cos(q) * r, Math.sin(q) * r, du, dv, 0, a); c(t, r0, a0); c(t, r1, a1); c(u, r1, a1); c(t, r0, a0); c(u, r1, a1); c(u, r0, a0); } };
        ring(R - 150, R, 0, 0.6); ring(R, R + 1800, 0.93, 0.98);
        const n = 230; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, rr = R + 26 + (i * 37 % 17), x = Math.cos(t) * rr, y = Math.sin(t) * rr; if (seen(x, y, 60)) { G.sprite(DOT, x - Math.cos(t) * 20, y - Math.sin(t) * 20, 70, 0, 0, 0.5); G.sprite(ROCK, x, y, 44 + i * 13 % 15, i * 2.4, 0.8 + (i * 7 % 5) * 0.07); } }
      }
      for (let k = 0; k < food.length; k += 4) {
        const x = food[k], y = food[k + 1]; if (!seen(x, y)) continue; const v = food[k + 2], id = food[k + 3], im = v < 4 ? FOOD[v - 1][id % 2] : BIG[id % 3], half = v < 4 ? 17 + v * 2 : 24 + Math.min(6, v - 3), live = im !== EGG && im !== EGGS;
        if (v < 4) G.sprite(DOT, x, y, half * 2, 0, 1, 0.2); G.sprite(DOT, x + 3, y + 4, half * 1.05, 0, 0, 0.5); G.sprite(im, x, y, half, id * 1.7 + (live ? Math.sin(now / 260 + id * 5) * 0.12 : 0));
      }
      for (const s of S) if (s.b) { const z = s.pts, q = z[z.length - 1]; for (let k = 0; k < 6; k++) { const a = (now / 600 + k / 6) % 1, m = z[Math.floor(z.length * (0.55 + k * 0.07))] || q, from = G.count(); G.sprite(DOT, m[0] + Math.sin(k * 9) * s.r, m[1] + Math.cos(k * 7) * s.r, s.r * (0.8 + a * 1.6), 0, 1, 0.3 * (1 - a)); G.tint(0.8, 0.62, 0.42, from); } }
      G.flush('sprites');
      for (const s of S) ribbon(s.pts, s.r, s.c, s.r * 0.35, s.r * 0.5, 0.4);
      for (const s of S) ribbon(s.pts, s.r, s.c, 0, 0, 0); G.flush('skins');
      for (const s of S) {
        const [x, y] = s.pts[0], back = s.pts.find(p => p[2] > s.r * 1.6) || s.pts[1], a = Math.atan2(y - back[1], x - back[0]), H = HEADS[s.c], k = 1.8 * s.r / H[4], cut = 72, hd = [H[0] + cut, H[1], H[2] - cut, H[3]], w = hd[2] * k, off = (H[3] / 2 - H[5]) * k, mid = s.r * 1.75 - w / 2;
        const lick = (now / 1000 + s.i * 0.7) % 2.6; if (lick < 0.34) { const l = Math.sin(lick / 0.34 * Math.PI) * s.r * 1.3, nx = x + Math.cos(a) * s.r * 1.6, ny = y + Math.sin(a) * s.r * 1.6; for (const t of [-0.16, 0.16]) { const from = G.count(), b = a + t, px = -Math.sin(b) * s.r * 0.06, py = Math.cos(b) * s.r * 0.06, ex = nx + Math.cos(b) * l, ey = ny + Math.sin(b) * l; for (const [qx, qy] of [[nx - px, ny - py], [nx + px, ny + py], [ex + px, ey + py], [nx - px, ny - py], [ex + px, ey + py], [ex - px, ey - py]]) V(qx, qy, du, dv, 1, 1); G.tint(0.75, 0.1, 0.16, from); } }
        G.sprite(hd, x + Math.cos(a) * mid - Math.sin(a) * off, y + Math.sin(a) * mid + Math.cos(a) * off, hd[3] * k / 2, a);
      }
      G.flush('sprites');
    } else {   // no graphics chip to be had: plain coloured snakes
      const q = flat; q.setTransform(dpx, 0, 0, dpx, 0, 0); q.fillStyle = '#6b4a2b'; q.fillRect(0, 0, W, H); q.translate(W / 2, H / 2); q.scale(sc, sc); q.translate(-cx, -cy); q.lineWidth = 30; q.strokeStyle = '#2b1c10'; q.beginPath(); q.arc(0, 0, R + 15, 0, 7); q.stroke();
      q.fillStyle = '#f5e6c8'; for (let k = 0; k < food.length; k += 4) if (seen(food[k], food[k + 1])) { q.beginPath(); q.arc(food[k], food[k + 1], 5 + food[k + 2], 0, 7); q.fill(); }
      q.lineCap = q.lineJoin = 'round'; for (const s of S) { q.strokeStyle = SKINS[s.c]; q.lineWidth = s.r * 2; q.beginPath(); s.pts.forEach((p, k) => k ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); q.stroke(); }
    }
    // names and the little map
    g.setTransform(dpx, 0, 0, dpx, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.font = '700 15px Rajdhani, sans-serif'; g.lineWidth = 3; g.strokeStyle = '#000b';
    for (const s of S) if (s.i !== cur.me?.id) { const x = (s.pts[0][0] - cx) * sc + W / 2, y = (s.pts[0][1] - cy) * sc + H / 2 - s.r * sc * 1.6 - 8; if (x < -40 || x > W + 40 || y < 0 || y > H + 20) continue; g.strokeText(s.n, x, y); g.fillStyle = '#fff'; g.fillText(s.n, x, y); }
    const mr = Math.min(70, W * 0.12, H * 0.13), mx = coarse ? mr + 12 : W - mr - 12, my = coarse ? mr + 40 : H - mr - 12;
    g.fillStyle = '#1a100ad0'; g.strokeStyle = '#d9b98a55'; g.lineWidth = 1.5; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill(); g.stroke();
    for (const [x, y, mine] of mm) { g.fillStyle = mine ? '#a3e635' : '#ffffff99'; g.beginPath(); g.arc(mx + x * 50 / R * mr, my + y * 50 / R * mr, mine ? 3.5 : 2, 0, 7); g.fill(); }
  };
  raf = requestAnimationFrame(draw);
  const renderHud = () => {
    const m = cur.me, tl = cur.t, time = `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`, key = [time, lb.join(), m?.m, m?.best, m?.k].join('|'); if (key === hudKey) return; hudKey = key;
    hud.replaceChildren(h('div', { class: 'sp-time' }, cur.endless ? `Time ${time}` : time),
      h('div', { class: 'sp-lb' }, h('b', null, 'Longest'), lb.slice(0, coarse ? 5 : 8).map(([n, l, mine], k) => h('div', { class: mine ? 'me' : '' }, `${k + 1}. ${n}`, h('span', null, String(l))))),
      ...(m ? [h('div', { class: 'sp-me' }, `Length ${Math.round(len(m.m) / 10)}`, h('span', null, ` · best ${Math.round(len(m.best) / 10)} · ${m.k} kill${m.k === 1 ? '' : 's'}`))] : []));
  };
  return {
    update(snap) {
      const now = performance.now(); if (cur && snap.T > cur.T) iv += (Math.min(0.2, snap.T - cur.T) - iv) * 0.1; lastAt = now;
      cur = snap; snaps.push(snap); if (snaps.length > 12) snaps.splice(0, snaps.length - 12); if (snaps.length === 1) clock = snap.T;
      if (snap.f) food = snap.f; if (snap.lb) lb = snap.lb; if (snap.mm) mm = snap.mm;
      for (const e of snap.ev || []) { if (e === 'e' && Math.random() < 0.35) sfx('tick'); if (e === 'dme') { sfx('boom', true); buzz([80, 40, 160]); } if (e === 'dkill') sfx('boom'); }
      renderHud();
      const m = snap.me, d = snap.done, key = d ? 'done' : m && !m.alive ? 'dead' + (m.wait > 0 ? 'w' : '') : '';
      if (key === overKey) return; overKey = key; over.replaceChildren(); over.className = 'sp-over' + (key ? ' on' : '');
      if (key.startsWith('dead')) over.append(h('div', { class: 'sp-card' }, h('h2', null, m.killer ? `${m.killer} got you` : 'You hit the wall'), h('p', null, `Length ${Math.round(len(m.best) / 10)} at best`), btn('Play again', () => ctx.input({ respawn: 1, a: 0, b: 0 }), 'primary big', m.wait > 0)));
      if (d) over.append(h('div', { class: 'sp-card' }, h('h2', null, `${d.table[0].name} wins!`), h('div', { class: 'sp-table' }, d.table.map((r, k) => h('div', null, h('i', { style: { background: r.color } }), `${k + 1}. ${r.name}`, h('span', null, `${Math.round(len(r.best) / 10)} · ${r.kills} kills`)))),
        ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'Waiting for the host…')));
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); ctl.destroy(); G?.free(); },
    _dbg: () => ({ clock }),
  };
}
