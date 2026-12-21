// Dust Up in 3D (three.js): draws the house, the robot vacuums and the dust bunnies. Everything here is built in code,
// no model files. Rules live in dustup-core.js. World: x across, y up, z toward the viewer (a tile is one unit).
import * as THREE from '../../vendor/three.min.js';
import { W, H, DIRS } from './dustup-core.js';

export const ROOMS = [
  { name: 'Living room', wall: 0x2b5f75, top: 0x2a6479, trim: 0x37e6ff, floor: 'wood', a: '#3a2a22', b: '#463329', bg: 0x0a1020, moon: 0xbfd4ff },
  { name: 'Kitchen', wall: 0xa8603c, top: 0xb06a42, trim: 0xffc24a, floor: 'tile', a: '#283238', b: '#35434a', bg: 0x0e1214, moon: 0xffe6c8 },
  { name: 'Bedroom', wall: 0x5b3f8c, top: 0x5f438f, trim: 0xff7ad9, floor: 'rug', a: '#241c3a', b: '#2e2449', bg: 0x100a1e, moon: 0xd9c8ff },
  { name: 'Game room', wall: 0x1d2b3a, top: 0x1b2a3a, trim: 0x9dff4a, floor: 'confetti', a: '#11131f', b: '#191c2e', bg: 0x07080f, moon: 0xcfe8ff },
  { name: 'Greenhouse', wall: 0x2f6b45, top: 0x33704a, trim: 0xffe45c, floor: 'tile', a: '#2c3327', b: '#3a4333', bg: 0x0a130c, moon: 0xe6ffd8 },
];
export const FUR = [0xb79bff, 0x6fe3b0, 0xf2c46b, 0x6fa8ff, 0xff9e8a, 0xe6e9f5];

const canvasTex = (w, h, f, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t; };
function floorTex(room) {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return canvasTex(512, 512, (g, w) => {
    g.fillStyle = room.a; g.fillRect(0, 0, w, w);
    if (room.floor === 'wood') for (let r = 0; r < 8; r++) { let x = -R() * 200; while (x < w) { const l = 130 + R() * 120; g.fillStyle = R() < 0.5 ? room.b : room.a; g.globalAlpha = 0.5 + R() * 0.5; g.fillRect(x, r * 64, l, 64); g.globalAlpha = 0.25; g.fillStyle = '#000'; g.fillRect(x, r * 64, 2, 64); g.fillRect(x, r * 64 + 62, l, 2); g.globalAlpha = 0.07; g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) g.fillRect(x + 6, r * 64 + 8 + R() * 46, l - 12, 1); g.globalAlpha = 1; x += l; } }
    else if (room.floor === 'tile') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? room.b : room.a; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = '#0006'; g.lineWidth = 4; g.strokeRect(i * 128, j * 128, 128, 128); }
    else if (room.floor === 'rug') { g.strokeStyle = room.b; g.lineWidth = 14; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 256, 256); g.lineTo(i * 64, 512); g.stroke(); } }
    else { const C = ['#ff3ea5', '#39e6ff', '#9dff4a', '#ffc24a', '#8b6bff']; for (let k = 0; k < 90; k++) { g.save(); g.translate(R() * w, R() * w); g.rotate(R() * 6); g.globalAlpha = 0.34; g.strokeStyle = g.fillStyle = C[(R() * 5) | 0]; g.lineWidth = 4; const q = R(); if (q < 0.33) g.fillRect(-9, -3, 18, 6); else if (q < 0.66) { g.beginPath(); g.arc(0, 0, 8, 0, 5); g.stroke(); } else { g.beginPath(); g.moveTo(-10, 6); g.lineTo(0, -8); g.lineTo(10, 6); g.stroke(); } g.restore(); } }
  }, true);
}
// the outlines of the wall blocks: walk the edges between wall and floor, pull them back a little, round the corners
function outlines(mz) {
  const wall = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mz.g[y * W + x] === 0, next = new Map(), put = (a, b) => { const k = a.join(); (next.get(k) || next.set(k, []).get(k)).push(b); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall(x, y)) {   // the wall stays on the right of each edge
    if (!wall(x, y - 1)) put([x, y], [x + 1, y]); if (!wall(x + 1, y)) put([x + 1, y], [x + 1, y + 1]); if (!wall(x, y + 1)) put([x + 1, y + 1], [x, y + 1]); if (!wall(x - 1, y)) put([x, y + 1], [x, y]);
  }
  const loops = [];
  while (next.size) {
    const [k0, l0] = next.entries().next().value; let a = k0.split(',').map(Number), b = l0.pop(); if (!l0.length) next.delete(k0); const pts = [a]; const start = k0;
    for (let n = 0; n < 4000 && b.join() !== start; n++) { pts.push(b); const o = next.get(b.join()), dx = b[0] - a[0], dy = b[1] - a[1]; let i = 0; if (o.length > 1) i = o.findIndex(c => (c[0] - b[0]) * -dy + (c[1] - b[1]) * dx > 0); const c = o.splice(Math.max(0, i), 1)[0]; if (!o.length) next.delete(b.join()); a = b; b = c; }
    const P = pts.filter((p, i) => { const q = pts[(i + pts.length - 1) % pts.length], r = pts[(i + 1) % pts.length]; return (p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0]) !== 0; });
    let area = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; });
    loops.push({ P, area });
  }
  return loops;
}
function rounded(P, inset, rad) {
  const n = P.length, un = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const Q = P.map((p, i) => { const u = un(P[(i + n - 1) % n], p), v = un(p, P[(i + 1) % n]); return [p[0] - 0.5 + (-u[1] - v[1]) * inset, p[1] - 0.5 + (u[0] + v[0]) * inset]; }), out = [];
  Q.forEach((p, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], u = un(p, a), v = un(p, b), r = Math.min(rad, Math.hypot(a[0] - p[0], a[1] - p[1]) / 2, Math.hypot(b[0] - p[0], b[1] - p[1]) / 2); for (let k = 0; k <= 5; k++) { const t = k / 5, A = (1 - t) ** 2, B = 2 * t * (1 - t), C = t * t; out.push([A * (p[0] + u[0] * r) + B * p[0] + C * (p[0] + v[0] * r), A * (p[1] + u[1] * r) + B * p[1] + C * (p[1] + v[1] * r)]); } });
  return out;
}

// ---- the player: a little upright vacuum robot. The body turns the way it drives, the head swivels so its face stays
// in view, the see-through canister on its back fills up with the dust it eats, and the power cord wags behind it.
const phong = o => new THREE.MeshPhongMaterial({ shininess: 85, specular: 0x4a4f5a, ...o });
// several shapes with their own colours joined into one, so a whole body is one thing to draw
function fuse(list) {
  const pos = [], nor = [], col = [], C = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion();
  for (const [geo, color, p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1]] of list) { const g = geo.index ? geo.toNonIndexed() : geo; M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), new THREE.Vector3(...sc)); g.applyMatrix4(M); C.set(color); const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(C.r, C.g, C.b); } geo.dispose(); g.dispose(); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o;
}
const faceTex = kind => canvasTex(256, 160, g => {
  const c = kind === 'turbo' ? '#ffe14a' : kind === 'down' ? '#ff6b6b' : '#7ff0ff'; g.fillStyle = '#0a0f1f'; g.beginPath(); g.roundRect(3, 3, 250, 154, 62); g.fill(); g.strokeStyle = '#2a3658'; g.lineWidth = 5; g.stroke();
  g.fillStyle = g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.lineCap = 'round'; g.lineWidth = 13;
  for (const s of [-1, 1]) { const x = 128 + s * 48; if (kind === 'down') { g.beginPath(); g.moveTo(x - 17, 50); g.lineTo(x + 17, 84); g.moveTo(x + 17, 50); g.lineTo(x - 17, 84); g.stroke(); } else if (kind === 'blink') { g.beginPath(); g.moveTo(x - 17, 72); g.lineTo(x + 17, 72); g.stroke(); }
    else { g.beginPath(); g.ellipse(x, 68, 21, 31, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 7, 55, 8, 0, 7); g.fill(); if (kind === 'turbo') { g.fillStyle = '#0a0f1f'; g.beginPath(); g.moveTo(x - s * 32, 58); g.lineTo(x + s * 32, 28); g.lineTo(x + s * 32, 18); g.lineTo(x - s * 32, 18); g.fill(); } g.fillStyle = c; g.shadowBlur = 14; } }
  g.lineWidth = 9; g.beginPath(); if (kind === 'down') g.arc(128, 136, 17, Math.PI * 1.15, -0.15 * Math.PI); else if (kind === 'turbo') { g.moveTo(104, 116); g.lineTo(152, 116); } else g.arc(128, 100, 22, 0.25, Math.PI - 0.25); g.stroke();
  g.shadowBlur = 0; g.globalAlpha = 0.13; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(88, 30, 62, 15, -0.12, 0, 7); g.fill();
});
const FACES = {};
export function makeVacuum(color) {
  const g = new THREE.Group(), base = new THREE.Group(), head = new THREE.Group(), all = new THREE.Group(); g.add(all); all.add(base, head);
  const dark = new THREE.Color(color).multiplyScalar(0.55), WHITE = 0xf4f7fb, INK = 0x1c2536, skin = () => phong({ vertexColors: true }), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14), cyl = (r, l, n = 20) => new THREE.CylinderGeometry(r, r, l, n), HP = Math.PI / 2;
  const mesh = (geo, m, to, p) => { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); to.add(o); return o; };
  mesh(fuse([
    [new THREE.LatheGeometry([[0, 0.1], [0.24, 0.1], [0.31, 0.15], [0.335, 0.25], [0.31, 0.37], [0.22, 0.46], [0, 0.48]].map(p => new THREE.Vector2(...p)), 28), color],
    [new THREE.TorusGeometry(0.325, 0.038, 10, 32), WHITE, [0, 0.2, 0], [HP, 0, 0]],
    [cyl(0.165, 0.1), INK, [-0.04, 0.165, 0.335], [HP, 0, 0]], [cyl(0.165, 0.1), INK, [-0.04, 0.165, -0.335], [HP, 0, 0]], [cyl(0.085, 0.125), WHITE, [-0.04, 0.165, 0.335], [HP, 0, 0]], [cyl(0.085, 0.125), WHITE, [-0.04, 0.165, -0.335], [HP, 0, 0]],
    [cap(0.07, 0.14), INK, [0.35, 0.17, 0], [0, 0, HP]], [cap(0.115, 0.4), color, [0.5, 0.155, 0], [HP, 0, 0], [1.15, 1, 0.95]], [cap(0.085, 0.46), WHITE, [0.545, 0.08, 0], [HP, 0, 0]],   // the floor nozzle
    [cap(0.042, 0.16), INK, [0.1, 0.35, 0.345], [0.5, 0, -0.9]], [cap(0.042, 0.16), INK, [0.1, 0.35, -0.345], [-0.5, 0, -0.9]], [new THREE.SphereGeometry(0.075, 12, 10), WHITE, [0.2, 0.29, 0.385]], [new THREE.SphereGeometry(0.075, 12, 10), WHITE, [0.2, 0.29, -0.385]],
    [cyl(0.165, 0.055), dark, [-0.33, 0.735, 0]], [cyl(0.165, 0.05), dark, [-0.33, 0.355, 0]], [new THREE.CylinderGeometry(0.17, 0.09, 0.02, 20), WHITE, [-0.33, 0.77, 0]],
  ]), skin(), base);
  const dust = mesh(cyl(0.13, 0.34, 16), phong({ color: 0xc9b79c, emissive: 0x000000 }), base, [-0.33, 0.38, 0]); dust.geometry.translate(0, 0.17, 0);
  mesh(cyl(0.155, 0.35), phong({ color: 0xbfe6ff, transparent: true, opacity: 0.34, shininess: 140, specular: 0xffffff, depthWrite: false }), base, [-0.33, 0.55, 0]);
  const tail = new THREE.Group(); tail.position.set(-0.4, 0.25, 0); base.add(tail); const V = (x, y) => new THREE.Vector3(x, y, 0);
  mesh(fuse([[new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0), V(-0.13, -0.08), V(-0.27, 0), V(-0.35, 0.16)]), 14, 0.028, 7), INK], [new THREE.BoxGeometry(0.1, 0.12, 0.13), color, [-0.365, 0.22, 0], [0, 0, 0.35]], [cyl(0.013, 0.09, 6), WHITE, [-0.4, 0.32, 0.035], [0, 0, 0.35]], [cyl(0.013, 0.09, 6), WHITE, [-0.4, 0.32, -0.035], [0, 0, 0.35]]]), skin(), tail);
  head.position.y = 0.74; const SC = [1.12, 0.94, 1];
  mesh(fuse([
    [new THREE.SphereGeometry(0.34, 28, 20), WHITE, [0, 0, 0], [0, 0, 0], SC], [new THREE.TorusGeometry(0.325, 0.045, 10, 24, Math.PI * 0.95), color, [0, 0.005, -0.02], [0.25, HP, 0], [1, 1, 1]],
    [cyl(0.125, 0.09), color, [0.375, 0, 0], [0, 0, HP]], [cyl(0.125, 0.09), color, [-0.375, 0, 0], [0, 0, HP]], [cyl(0.07, 0.12), WHITE, [0.375, 0, 0], [0, 0, HP]], [cyl(0.07, 0.12), WHITE, [-0.375, 0, 0], [0, 0, HP]],
    [cyl(0.016, 0.26, 8), INK, [0.4, 0.2, 0], [0, 0, -0.18]],
  ]), skin(), head);
  const bulb = mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color }), head, [0.425, 0.35, 0]);
  const visor = mesh(new THREE.SphereGeometry(0.352, 26, 14, HP - 1.12, 2.24, 0.98, 1.16), new THREE.MeshBasicMaterial({ map: FACES.ok ||= faceTex('ok'), transparent: true }), head); visor.scale.set(...SC);
  const add = o => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
  const jets = [-1, 1].map(s => { const j = mesh(new THREE.ConeGeometry(0.085, 0.42, 10), new THREE.MeshBasicMaterial(add({ color: 0xffb020, opacity: 0.85 })), base, [-0.6, 0.17, s * 0.17]); j.rotation.z = HP; return j; });
  const aura = mesh(new THREE.RingGeometry(0.52, 0.62, 40), new THREE.MeshBasicMaterial(add({ color: 0xfde047, opacity: 0.75 })), g, [0, 0.03, 0]); aura.rotation.x = -HP;
  const shade = mesh(new THREE.CircleGeometry(0.46, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.38, depthWrite: false }), g, [0, 0.015, 0]); shade.rotation.x = -HP;
  g.userData = { all, base, head, visor, bulb, tail, dust, jets, aura, rot: 0, hr: 0, kind: 'ok', color: new THREE.Color(color) }; return g;
}
const ANG = [0, -Math.PI / 2, Math.PI, Math.PI / 2], LOOK = [0.85, 0, -0.85, 0.3], swing = (o, k, a, q) => { let d = (a - o[k]) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; return o[k] += d * q; };
// v: { dir, turbo, down, moving, fill, i }
export function poseVacuum(g, v, now, dt) {
  const u = g.userData, up = v.dir === 3, d = Math.max(0, v.dir), turbo = v.turbo > 0, down = v.down > 0;
  u.base.rotation.y = down ? now / 80 : swing(u, 'rot', ANG[d], 1 - Math.exp(-dt * 20)); u.head.rotation.y = down ? Math.sin(now / 60) * 0.5 : swing(u, 'hr', LOOK[d], 1 - Math.exp(-dt * 14));
  u.head.rotation.x = up ? -0.95 : d === 1 ? -0.42 : -0.6; const bob = v.moving ? Math.sin(now / 62) : Math.sin(now / 420); u.head.position.y = 0.74 + bob * (v.moving ? 0.018 : 0.014); u.head.rotation.z = v.moving ? Math.sin(now / 124) * 0.035 : 0; u.all.position.y = v.moving ? Math.abs(Math.sin(now / 62)) * 0.012 : 0;
  u.tail.rotation.y = Math.sin(now / (v.moving ? 110 : 330)) * 0.5; u.dust.scale.y = 0.06 + 0.94 * Math.min(1, v.fill || 0);
  const s = 1.16 * (turbo ? 1.12 + 0.025 * Math.sin(now / 55) : 1) * (down ? Math.max(0.04, Math.min(1, v.down / 0.6)) : 1); g.scale.setScalar(s);
  const fading = turbo && v.turbo < 2 && Math.floor(now / 130) % 2; u.aura.visible = turbo && !fading; u.aura.scale.setScalar(1 + 0.1 * Math.sin(now / 80)); u.jets.forEach((j, i) => { j.visible = turbo && !down; j.scale.y = 0.8 + 0.4 * Math.sin(now / 24 + i * 2); }); u.dust.material.emissive.set(turbo && !fading ? 0xb58a00 : 0); u.bulb.material.color.copy(u.color); if (turbo && !fading) u.bulb.material.color.set(0xfff27a);
  const k = down ? 'down' : turbo ? 'turbo' : (now + v.i * 700) % 3400 < 130 ? 'blink' : 'ok'; if (u.kind !== k) { u.kind = k; u.visor.material.map = FACES[k] ||= faceTex(k); }
}

export function make3D(wrap, { coarse, colors, whole }) {
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return null;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = 'bf-cv'; wrap.prepend(cv);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 1, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x223, 1.25); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xffffff, 2.1); moon.position.set(3, 22, 1); moon.target.position.set(10, 0, 11); moon.castShadow = !coarse; moon.shadow.autoUpdate = false; moon.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 2, far: 50 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03; scene.add(moon, moon.target);
  const lamp = new THREE.PointLight(0xffffff, 9, 7, 1.6); scene.add(lamp);   // the light your own vacuum throws around itself
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), std = (c, o) => { const { roughness, metalness, ...q } = o || {}; return new THREE.MeshLambertMaterial({ color: c, ...q }); }, glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, ...o });

  const QK = 'gn.dustup.px'; let budget = 1.7e6; try { budget = Math.min(budget, Math.max(4e5, 1.3 * +localStorage.getItem(QK) || budget)); } catch { }

  const keep = () => { try { localStorage.setItem(QK, Math.round(budget)); } catch { } };

  // ---- the house ----
  let house = null, crumbs = null, batts = [], snack = null, room = ROOMS[0]; const D = new THREE.Object3D();
  const free = o => o?.traverse(c => { c.geometry?.dispose(); for (const m of [c.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
  function build(mz, lvl) {
    if (house) { scene.remove(house); free(house); } house = new THREE.Group(); scene.add(house); room = ROOMS[(lvl - 1) % ROOMS.length];
    renderer.setClearColor(room.bg); moon.color.set(room.moon); hemi.groundColor.set(room.wall).multiplyScalar(0.5);
    const ft = floorTex(room); ft.repeat.set(W / 5, H / 5); const fl = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, H - 0.4), lam(0xffffff, { map: ft })); fl.rotation.x = -Math.PI / 2; fl.position.set((W - 1) / 2, 0, (H - 1) / 2); fl.receiveShadow = true; house.add(fl);
    const loops = outlines(mz), outer = loops.filter(l => l.area > 0), holes = loops.filter(l => l.area < 0), side = std(room.wall, { roughness: 0.6 }), top = std(room.top, { roughness: 0.55 }), trim = glow(room.trim);
    const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const lines = [], line = pts => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0.62, p[1])), true, 'catmullrom', 0.01); lines.push([new THREE.TubeGeometry(c, pts.length * 2, 0.032, 4, true), room.trim]); };
    for (const o of outer) {
      const edge = o.P.some(p => p[0] === 0 || p[1] === 0), pts = rounded(o.P, 0.17, 0.32), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
      for (const q of holes) if (inside([q.P[0][0] + 0.01, q.P[0][1] + 0.01], o.P)) { const hp = rounded(q.P, 0.17, 0.32); sh.holes.push(new THREE.Path(hp.map(p => new THREE.Vector2(p[0], p[1])))); line(hp); }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.52, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 2, curveSegments: 4 });
      geo.rotateX(Math.PI / 2); geo.translate(0, 0.6, 0); const m = new THREE.Mesh(geo, [top, side]); m.castShadow = m.receiveShadow = true; house.add(m); if (!edge) line(pts); else line(pts);
    }
    trim.color.set(0xffffff); trim.vertexColors = true; house.add(new THREE.Mesh(fuse(lines), trim));
    // the pen: a glowing dust pile and its door
    const pile = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), glow(room.trim, { transparent: true, opacity: 0.12 })); pile.rotation.x = -Math.PI / 2; pile.scale.set(1.2, 0.36, 1); pile.position.set(10, 0.02, 11); house.add(pile);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.1), glow(0xffffff, { transparent: true, opacity: 0.75 })); door.position.set(10, 0.32, 10); house.add(door);
    // things left on the furniture
    const clutter = new THREE.Group(); let s = mz.seed * 7 + 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 2; y < H - 1; y++) for (let x = 2; x < W / 2; x++) { if (mz.g[y * W + x] || mz.g[y * W + x - 1] || mz.g[(y - 1) * W + x] || mz.g[(y - 1) * W + x - 1] || R() > 0.4) continue; for (const px of [x - 0.5, W - 1 - x + 0.5]) { const p = prop((R() * 5) | 0, R); p.position.set(px, 0.6, y - 0.5); p.rotation.y = R() * 6; clutter.add(p); } }
    house.add(bake(clutter));
    // crumbs and batteries
    crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), std(0xffe2a8, { emissive: 0xffb347, emissiveIntensity: 0.75 }), mz.crumbs.length); crumbs.frustumCulled = false; house.add(crumbs);
    mz.crumbs.forEach((t, i) => { D.position.set(t % W, 0.13, (t / W) | 0); D.rotation.set(i, i * 2, 0); D.scale.setScalar(0.85 + ((i * 7) % 5) * 0.09); D.updateMatrix(); crumbs.setMatrixAt(i, D.matrix); });
    batts = mz.batteries.map(t => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 18), std(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: 0.9 })), c = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.13, 18), std(0x1f2937)), n = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12), std(0xe5e7eb, { metalness: 0.8 })); c.position.y = 0.17; n.position.y = 0.27; const hal = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), glow(0x4ade80, { transparent: true, opacity: 0.28, depthWrite: false })); hal.rotation.x = -Math.PI / 2; hal.position.set(t % W, 0.03, (t / W) | 0); house.add(hal); const tilt = new THREE.Group(); tilt.add(b, c, n); tilt.rotation.z = 0.45; tilt.scale.setScalar(1.25); g.add(tilt); g.position.set(t % W, 0.45, (t / W) | 0); g.userData.hal = hal; house.add(g); return g; });
    snack = new THREE.Group(); const kind = (lvl - 1) % 3; if (kind === 0) { snack.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 20), std(0xc98a4b))); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), std(0x3b2314)); c.position.set(Math.cos(i * 2.4) * 0.2 * (i % 3) / 2, 0.07, Math.sin(i * 2.4) * 0.2 * (i % 3) / 2); snack.add(c); } }
    else if (kind === 1) { const d = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.13, 12, 24), std(0xe0a56a)), i = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.125, 12, 24), std(0xff7ab8)); i.position.z = 0.035; const g = new THREE.Group(); g.add(d, i); g.rotation.x = -Math.PI / 2; snack.add(g); }
    else { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 3), std(0xffd24a)); snack.add(c); }
    snack.children.forEach(c => { c.castShadow = true; }); snack.position.set(10, 0.35, 13); house.add(snack);
    gone.clear(); moon.shadow.needsUpdate = true;
  }
  // all the clutter as one mesh with its colours in the corners: one thing to draw instead of hundreds
  function bake(group) {
    const pos = [], nor = [], col = [], C = new THREE.Color(), BEACH = [0xef4444, 0xf8fafc, 0x3b82f6, 0xf8fafc, 0xfacc15, 0xf8fafc]; group.updateMatrixWorld(true);
    group.traverse(o => { if (!o.isMesh) return; const beach = o.material.userData.beach, src = o.geometry.attributes.uv, g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, lit = o.material.isMeshBasicMaterial ? 2.2 : 1; for (let i = 0; i < n; i++) { if (beach && src) { const t = i - i % 3, u = (g.attributes.uv.getX(t) + g.attributes.uv.getX(t + 1) + g.attributes.uv.getX(t + 2)) / 3; C.set(BEACH[Math.min(5, u * 6 | 0)]); } else C.copy(o.material.color).multiplyScalar(lit); pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); nor.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); col.push(C.r, C.g, C.b); } g.dispose(); o.geometry.dispose(); o.material.dispose(); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, lam(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
  }
  function prop(k, R) {
    const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    if (k === 0) { add(new THREE.CylinderGeometry(0.2, 0.15, 0.26, 14), std(0xd97757), 0, 0.13, 0); for (let i = 0; i < 6; i++) { const l = add(new THREE.SphereGeometry(0.16, 8, 6), lam(i % 2 ? 0x3fa35b : 0x57c274), Math.cos(i) * 0.13, 0.4 + (i % 3) * 0.08, Math.sin(i) * 0.13); l.scale.set(0.7, 1.2, 0.7); } }
    else if (k === 1) [0xe5484d, 0x3b82f6, 0xf5c542].forEach((c, i) => { add(new THREE.BoxGeometry(0.62 - i * 0.05, 0.11, 0.44), lam(c), 0, 0.055 + i * 0.11, 0).rotation.y = i * 0.35; });
    else if (k === 2) { add(new THREE.CylinderGeometry(0.17, 0.15, 0.3, 16), std(0xf3f4f6), 0, 0.15, 0); add(new THREE.CircleGeometry(0.14, 16), lam(0x4b2a18), 0, 0.302, 0).rotation.x = -Math.PI / 2; add(new THREE.TorusGeometry(0.09, 0.03, 8, 14), std(0xf3f4f6), 0.2, 0.15, 0); }
    else if (k === 3) { add(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 16), std(0x111827), 0, 0.03, 0); add(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), std(0x9ca3af), 0, 0.22, 0); add(new THREE.CylinderGeometry(0.13, 0.25, 0.22, 16, 1, true), glow(0xffe0a0, { side: THREE.DoubleSide }), 0, 0.48, 0); }
    else { const b = add(new THREE.SphereGeometry(0.2, 16, 12), lam(0xffffff, { userData: { beach: true } }), 0, 0.2, 0); b.rotation.z = R(); }
    return g;
  }

  // ---- dust bunnies: a fuzzy ball made of many thin shells, floppy ears, big eyes ----
  const furTex = (() => { const n = 128, d = new Uint8Array(n * n * 4); let s = 11; for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const v = 90 + (s % 166); d.set([255, 255, 255, v], i * 4); } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const furGeo = (r, sx, sy, sz, len, shells) => { const pos = [], uv = [], col = [], nor = [], idx = []; for (let k = 0; k < shells; k++) { const f = k / (shells - 1), g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position, b = pos.length / 3; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = r + len * f; pos.push(x * q * sx, y * q * sy - f * f * len * 0.5, z * q * sz); nor.push(x, y, z); uv.push(g.attributes.uv.getX(i) * 3.2, g.attributes.uv.getY(i) * 1.8); const c = 0.5 + 0.5 * f; col.push(c, c, c, k ? 1.12 - f * 0.62 : 9); } for (const i of g.index.array) idx.push(i + b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); o.setIndex(idx); return o; };
  const bodyFur = furGeo(0.31, 1.05, 0.95, 1.05, 0.17, 12), earFur = furGeo(0.075, 1, 2.7, 0.75, 0.05, 6);
  function bunny(k) {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b); const fur = new THREE.MeshLambertMaterial({ color: FUR[k % FUR.length], map: furTex, vertexColors: true, alphaTest: 0.5, emissive: FUR[k % FUR.length], emissiveIntensity: 0.22 });
    const body = new THREE.Mesh(bodyFur, fur); body.position.y = 0.38; b.add(body); const shade = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), glow(0, { transparent: true, opacity: 0.34, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.016; g.add(shade);
    const ears = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.16, 0.68, -0.04); const e = new THREE.Mesh(earFur, fur); e.position.y = 0.2; p.add(e); const inn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), glow(0xffb7cf)); inn.scale.set(0.8, 2.4, 0.4); inn.position.set(0, 0.2, 0.075); p.add(inn); b.add(p); return p; });
    const eyes = [-1, 1].map(s => { const w = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), glow(0xffffff)); w.position.set(s * 0.145, 0.5, 0.39); w.scale.z = 0.6; const p = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), glow(0x111827)); p.position.z = 0.07; w.add(p); b.add(w); return [w, p]; });
    const brows = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.04), glow(0x1f1633)); m.position.set(s * 0.145, 0.635, 0.44); m.rotation.z = s * 0.38; b.add(m); return m; });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(0xff7a9c)); nose.position.set(0, 0.39, 0.5); b.add(nose);
    const tail = new THREE.Mesh(earFur, fur); tail.scale.set(1.3, 0.45, 1.6); tail.position.set(0, 0.33, -0.46); b.add(tail);
    g.userData = { b, fur, ears, eyes, brows, shade, base: new THREE.Color(FUR[k % FUR.length]), rot: 0, hop: k }; scene.add(g); return g;
  }
  const PALE = new THREE.Color(0xf4f7ff), vacs = new Map(), buns = new Map(), gone = new Set();

  // ---- dust and sparks ----
  const PN = 260, pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), parts = Array.from({ length: PN }, () => ({ life: 0 })); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  const TC = new THREE.Color(); const puff = (x, y, n, color, { to, sp = 2.2, life = 0.6 } = {}) => { TC.set(color); for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % PN], a = Math.random() * 6.28, v = sp * (0.4 + Math.random()); Object.assign(p, { x, y: 0.2 + Math.random() * 0.4, z: y, vx: Math.cos(a) * v, vy: 1 + Math.random() * 2.2, vz: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), to, r: TC.r, g: TC.g, b: TC.b }); } };

  let VW = 1, VH = 1, base = null;
  const resize = () => { VW = Math.max(2, wrap.clientWidth); VH = Math.max(2, wrap.clientHeight); renderer.setPixelRatio(Math.min(coarse ? 2 : 1.5, devicePixelRatio || 1, Math.sqrt(budget / (VW * VH)))); renderer.setSize(VW, VH, false); camera.aspect = VW / VH; camera.updateProjectionMatrix(); fit(); };
  const v3 = new THREE.Vector3();
  // stand back just far enough that the whole house fits
  function fit() {
    const port = VW < VH, tilt = port ? 1.22 : 1.06, top = port ? 0.84 : 0.87, bot = port ? -0.8 : -0.985, wide = port && !whole ? 1.36 : 0.985, cx = (W - 1) / 2, cz = (H - 1) / 2; let lo = 8, hi = 120, sh = 0;
    for (let k = 0; k < 26; k++) { const d = (lo + hi) / 2; let ok = true; sh = 0;
      for (let it = 0; it < 3; it++) { camera.position.set(cx, Math.sin(tilt) * d, cz + sh + Math.cos(tilt) * d); camera.lookAt(cx, 0, cz + sh); camera.updateMatrixWorld(); const a = v3.set(cx, 0.6, -0.5).project(camera).y, b = v3.set(cx, 0, H - 0.5).project(camera).y; const want = (top + Math.max(bot, top - (a - b))) / 2, mid = (a + b) / 2; sh += (want - mid) * d * 0.32; ok = a - b < top - bot; }
      const x = Math.abs(v3.set(-0.5, 0.6, H - 1).project(camera).x); if (x > wide) ok = false; if (ok) hi = d; else lo = d; }
    base = { pan: port && !whole ? 3 : 0, p: camera.position.clone(), l: new THREE.Vector3(cx, 0, cz + sh) };
  }
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const project = (x, y, h = 0.6) => { v3.set(x, h, y).project(camera); return [(v3.x + 1) / 2 * VW, (1 - v3.y) / 2 * VH]; };
  const turn = (o, a, k) => swing(o, 'rot', a, k);
  let panX = 0, kick = 0, ft = 0, fn = 0, skip = 20, before = null;

  // s: { now, dt, vac: [{i,x,y,dir,turbo,down,safe,alive,me}], bun: [{k,x,y,dir,state,seat}], snackOn, battOn, ending, clear }
  function render(s) {
    const { now, dt } = s; if (!house) return; 
    // too slow for this device? Draw fewer pixels and remember it (a little sharper is tried next time). If that did not
    // help, pixels were not the problem (a 30 or 50 Hz screen, say): go back to sharp and leave it
    if (skip > 0) skip--; else if (s.real < 0.2 && before !== 'done') { ft += s.real; fn++; if (fn >= 30) { const avg = ft / fn; ft = fn = 0; skip = 12;
      if (before && avg > before.avg * 0.93) { budget = before.budget; before = 'done'; keep(); resize(); }
      else if (avg > 0.0195 && budget > 4e5) { before = { avg, budget }; budget = Math.max(4e5, Math.min(budget, VW * VH * renderer.getPixelRatio() ** 2) * (avg > 0.034 ? 0.5 : 0.72)); keep(); resize(); } else before = null; } }
    let me = null; const seen = new Set();
    for (const v of s.vac) {
      seen.add(v.i); let g = vacs.get(v.i); if (!g) { vacs.set(v.i, g = makeVacuum(colors[v.i % colors.length])); scene.add(g); } g.visible = v.alive && !(v.safe > 0 && Math.floor(now / 90) % 2); if (v.me && !me) me = v;
      g.position.set(v.x, 0, v.y); poseVacuum(g, { ...v, fill: s.fill }, now, dt);
      if (v.turbo > 0 && Math.random() < dt * 22) puff(v.x, v.y, 1, 0xfde047, { sp: 0.8, life: 0.4 });
    }
    for (const [i, g] of vacs) if (!seen.has(i)) { scene.remove(g); vacs.delete(i); } seen.clear();
    const slot = new Set();   // two in the same spot of the pen would show through each other: only the first is drawn
    for (const b of s.bun) {
      seen.add(b.k); let g = buns.get(b.k); if (!g) buns.set(b.k, g = bunny(b.k)); const u = g.userData, sc = b.state === 'scared'; g.visible = b.state !== 'gone'; if (b.state === 'pen') { const q = Math.round(b.x); if (slot.has(q)) g.visible = false; slot.add(q); } if (!g.visible) continue;
      const moving = b.state !== 'pen', hop = Math.abs(Math.sin(now / (sc ? 85 : 105) + u.hop)); g.position.set(b.x + (sc ? Math.sin(now / 25 + b.k) * 0.03 : 0), moving ? hop * 0.13 : hop * 0.05, b.y); u.shade.position.y = 0.016 - g.position.y; u.shade.scale.setScalar(1 - hop * 0.18);
      // bodies face where they go, but never turn their back fully, so the eyes always read
      const a = b.dir === 0 ? 0.95 : b.dir === 2 ? -0.95 : b.dir === 3 ? 0.35 : 0; g.rotation.y = turn(u, a, Math.min(1, dt * 12)); const lk = Math.max(0, b.dir), dx = DIRS[lk][0], dy = DIRS[lk][1];
      u.b.scale.set(1.02 + (1 - hop) * 0.08, 0.94 + hop * 0.1, 1.02 + (1 - hop) * 0.08); u.b.rotation.x = -0.32;
      const flash = sc && s.ending && Math.floor(now / 140) % 2; u.fur.color.copy(sc && !flash ? PALE : u.base); u.fur.emissive.copy(u.fur.color); u.fur.emissiveIntensity = sc ? 0.38 : 0.22;
      u.ears.forEach((e, i) => { const q = i ? 1 : -1; e.rotation.z = -q * (sc ? 1.15 : 0.2) ; e.rotation.x = (sc ? -0.5 : -0.12) - hop * 0.3; }); u.brows.forEach((m, i) => { m.rotation.z = (i ? 1 : -1) * (sc ? -0.42 : 0.38); });
      u.eyes.forEach(([w, p]) => { w.scale.set(1, sc ? 1.2 : 1, 0.6); p.position.x = sc ? Math.sin(now / 40) * 0.015 : dx * 0.035; p.position.y = sc ? 0 : -dy * 0.04; p.scale.setScalar(sc ? 0.6 : 1); });
    }
    for (const [k, g] of buns) if (!seen.has(k)) { scene.remove(g); u: buns.delete(k); }
    batts.forEach((b, i) => { const on = !!s.battOn[i]; b.visible = b.userData.hal.visible = on; if (on) { b.rotation.y = now / 500 + i; b.position.y = 0.42 + Math.sin(now / 260 + i) * 0.07; b.userData.hal.scale.setScalar(1 + 0.16 * Math.sin(now / 200 + i)); } });
    snack.visible = s.snackOn; snack.rotation.y = now / 700; snack.position.y = 0.32 + Math.sin(now / 240) * 0.05;
    for (let i = 0; i < PN; i++) { const p = parts[i]; if (p.life > 0) { p.life -= dt; if (p.to) { const [tx, ty] = p.to(); const q = Math.min(1, dt * 9); p.x += (tx - p.x) * q; p.z += (ty - p.z) * q; p.y += (0.15 - p.y) * q * 0.5; } else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 6 * dt; if (p.y < 0.05) { p.y = 0.05; p.vx *= 0.8; p.vz *= 0.8; } } } const on = p.life > 0; pp[i * 3] = on ? p.x : 0; pp[i * 3 + 1] = on ? p.y : -50; pp[i * 3 + 2] = on ? p.z : 0; pc[i * 3] = p.r || 0; pc[i * 3 + 1] = p.g || 0; pc[i * 3 + 2] = p.b || 0; }
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
    lamp.visible = !!me; if (me) { lamp.position.set(me.x, 1.5, me.y); lamp.color.set(me.turbo > 0 ? 0xfde047 : 0xffe9c0); lamp.intensity = me.turbo > 0 ? 20 : 9; }
    house.position.y = 0; kick = Math.max(0, kick - dt * 3); if (base.pan) panX += ((me ? Math.max(-base.pan, Math.min(base.pan, me.x - 10)) : 0) - panX) * Math.min(1, dt * 5); else panX = 0; const mx = base.pan ? 0 : me ? (me.x - 10) * 0.05 : 0, my = me ? (me.y - 11) * 0.04 : 0;
    camera.position.set(base.p.x + panX + mx + (kick ? Math.sin(now / 17) * kick * 0.25 : 0), base.p.y, base.p.z + my + (kick ? Math.cos(now / 13) * kick * 0.25 : 0)); camera.lookAt(base.l.x + panX + mx * 0.6, 0, base.l.z + my * 0.6); camera.updateMatrixWorld();
    if (s.clear) { const q = 0.5 + 0.5 * Math.sin(now / 90); hemi.intensity = 1.25 + q * 1.6; } else hemi.intensity = 1.25;
    renderer.render(scene, camera);
  }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), KEEP = new THREE.Matrix4();
  return {
    build, render, project, puff, kick: k => { kick = Math.max(kick, k); },
    crumb(i, on) { if (!crumbs) return; if (on === !gone.has(i)) return; if (on) { gone.delete(i); const t = i; KEEP.makeTranslation(crumbs.userData.t[t] % W, 0.13, (crumbs.userData.t[t] / W) | 0); crumbs.setMatrixAt(i, KEEP); } else { gone.add(i); crumbs.setMatrixAt(i, ZERO); } crumbs.instanceMatrix.needsUpdate = true; },
    tiles(t) { if (crumbs) crumbs.userData.t = t; },
    room: () => room,
    destroy() { ro.disconnect(); free(scene); renderer.dispose(); cv.remove(); },
  };
}
