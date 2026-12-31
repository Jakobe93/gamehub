// Reel Lakes: Pull! Clays fly over the lake and you swipe through them. A miss costs a shell. Among them fly things to leave alone (THINGS). Out of shells and the round is over.
// Draws the clays in 3D over the painted lake. Tells its owner what happened and leaves coins and saving to it.
import * as THREE from '../../vendor/three.min.js';
import { art, read } from './loonlake-pond.js';
const TAU = Math.PI * 2, HIGH = 10, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, R = Math.random, pick = a => a[Math.floor(R() * a.length)];

// r: how big, pts: what it is worth, mark: how it is painted, flat: how thick next to an ordinary one, hits: how many it takes, into: what it splits into
const KINDS = {
  clay: { r: .66, pts: 10, top: 0xff4a06, rim: 0x1c1613, dust: 0xff7a26 },
  midi: { r: .47, pts: 20, top: 0x9be22c, rim: 0x201a16, dust: 0xb8ef62, quick: 1.22 },
  battue: { r: .78, pts: 20, top: 0xff3d92, rim: 0xffffff, dust: 0xff86bb, flat: .34, mark: 'ring', quick: 1.08 },
  split: { r: .72, pts: 15, top: 0xffd21a, rim: 0x1c1613, dust: 0xffe26a, mark: 'quarters', into: 'mini' },
  mini: { r: .36, pts: 15, top: 0xffd21a, rim: 0x1c1613, dust: 0xffe26a },
  tough: { r: .7, pts: 40, top: 0x3f7fd6, rim: 0xe9f2ff, dust: 0x8fb8f0, mark: 'spokes', hits: 2 },
  rabbit: { r: .62, pts: 25, top: 0x2a2623, rim: 0xff5a12, dust: 0xcf6a34, rolls: true },
  pumpkin: { r: .72, pts: 30, top: 0xff7a12, rim: 0xd95a06, dust: 0xffb04a, form: 'pumpkin' },
  gold: { r: .62, pts: 50, top: 0xffc42e, rim: 0xb8790c, dust: 0xffe28a, metal: 1 },
  blaze: { r: .74, pts: 10, top: 0xff2f0a, rim: 0xfff2dc, dust: 0xff5a2a, glow: 1 },
};
// what not to hit. from: the first wave it turns up in, size: how tall it is drawn, aim: how near a swipe has to come, next to r. Small on purpose, a near miss is a miss
const THINGS = {
  gnome: { from: 5, r: .7, size: 1.75, aim: .72 },     // costs a shell
  boot: { from: 7, r: .7, size: 1.6, aim: .7 },        // mud all over the view
  nest: { from: 10, r: .75, size: 1.75, aim: .75 },    // wasps, and no swipe bonuses until they leave
  tank: { from: 13, r: .75, size: 1.7, aim: .75 },     // blows up everything in the air and costs two shells
  lantern: { from: 16, r: .7, size: 1.95, aim: .7 },   // lights out but for a pool of light at your finger
};
const LASTS = { boot: 4.5, nest: 4.6, lantern: 5 }, FILES = { gnome: ['gnome'], boot: ['boots', 0, 1], nest: ['nest', 1], tank: ['propane', 1], lantern: ['lantern', 1] };   // file, has a bump map, only this part of it
const SHAPE = [[0, .19], [.3, .19], [.36, .145], [.5, .13], [.55, .09], [.74, .06], [.8, .01], [1, -.05], [1.02, -.1], [.95, -.12], [.82, -.06], [.5, .03], [0, .08]], GOURD = [[.05, .62], [.3, .72], [.6, .68], [.86, .45], [1, .1], [.98, -.22], [.8, -.52], [.5, -.68], [.1, -.66]];

export function makeClays(wrap, { play = () => { }, on = () => { } }) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return null; }
  const cv = renderer.domElement, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 80); cv.className = 'clays'; wrap.append(cv);
  const sun = new THREE.DirectionalLight(0xffecd0, 2.1), fill = new THREE.DirectionalLight(0xcfe2ff, .7); sun.position.set(5, 7, 6); fill.position.set(-6, 1, 5); scene.add(sun, fill, new THREE.HemisphereLight(0xffffff, 0x6a5a50, .75));
  { const s = new THREE.Scene(), c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#5f9ee8'); q.addColorStop(.46, '#ffe9c4'); q.addColorStop(.54, '#c8743a'); q.addColorStop(1, '#1d3f5c'); g.fillStyle = q; g.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }))); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .04).texture; scene.environmentIntensity = .35; pm.dispose(); }

  const round = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 6, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#ffffffa0'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

  // ---- a clay, and the bits it breaks into ----
  const body = (k, a0 = 0, a1 = TAU, n = 48) => { const gourd = k.form === 'pumpkin', g = new THREE.LatheGeometry((gourd ? GOURD : SHAPE).map(([x, y]) => new THREE.Vector2(x * k.r, y * k.r * (k.flat || 1))), n, a0, a1); if (gourd) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = 1 - .13 * Math.abs(Math.cos(Math.atan2(P.getX(i), P.getZ(i)) * 4)) ** 5; P.setX(i, P.getX(i) * q); P.setZ(i, P.getZ(i) * q); } } g.computeVertexNormals(); return g; };
  const paint = (g, k) => {
    const P = g.attributes.position, C = new Float32Array(P.count * 3), a = new THREE.Color(k.top), b = new THREE.Color(k.rim), under = new THREE.Color(k.metal ? k.rim : 0x1b1613), c = new THREE.Color(), rows = k.form ? GOURD.length : SHAPE.length;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z) / k.r, j = i % rows, w = (Math.atan2(x, z) + TAU) % TAU; if (k.form) c.copy(a).lerp(b, Math.abs(Math.cos(w * 4)) ** 4); else { c.copy(j > 9 ? under : d > .77 ? b : a); if (j <= 9 && d <= .77) { if (k.mark === 'quarters' && Math.floor(w / TAU * 4 + .01) % 2 && d > .02) c.copy(b); if (k.mark === 'spokes' && Math.floor(w / TAU * 12 + .01) % 2 && d > .34) c.copy(b); if (k.mark === 'ring' && j > 1 && j < 5) c.copy(b); } if (j === 2 || j === 4) c.multiplyScalar(.62); } C.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };
  const make = {}, stem = new THREE.Mesh(new THREE.CylinderGeometry(.05, .1, .26, 7), new THREE.MeshStandardMaterial({ color: 0x5c7a2a, roughness: .8 })); stem.position.y = .56; stem.rotation.z = .25;
  const shell = (id, k) => ({ whole: paint(body(k), k), bits: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const w = TAU / 9, g = paint(body(k, i * w, w * .98, 5), k), mid = (i + .5) * w, m = .58 * k.r; g.translate(-Math.sin(mid) * m, 0, -Math.cos(mid) * m); g.at = [Math.sin(mid) * m, 0, Math.cos(mid) * m]; return g; }), mat: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: k.metal ? .24 : .46, metalness: k.metal ? .95 : 0, emissive: k.glow ? 0xff3a00 : 0, emissiveIntensity: .35 }) });
  for (const [id, k] of Object.entries(KINDS)) make[id] = shell(id, k);

  // ---- the things not to hit, and the spare shell ----
  const flame = new THREE.SpriteMaterial({ map: round(), color: 0xffb63a, transparent: true, opacity: .95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const props = {}, photo = (n, colour) => { const t = new THREE.TextureLoader().load(art(n + '.webp')); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const load = Promise.all(Object.entries(FILES).map(async ([id, [file, bump, only]]) => {
    const b = await read(file), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), all = new THREE.Group(); let at = 4 + n;
    head.parts.forEach((p, i) => {
      const z = p.sizes, next = (T, j) => { const a = new T(b, at, z[j] / T.BYTES_PER_ELEMENT); at += z[j]; return a; }, g = new THREE.BufferGeometry(), P = next(Int16Array, 0), F = new Float32Array(p.v * 3); for (let j = 0; j < F.length; j++) F[j] = P[j] / 32767 * p.m;
      g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setAttribute('normal', new THREE.BufferAttribute(next(Int8Array, 1).subarray(0, p.v * 3), 3, true)); const U = next(Uint16Array, 2), T = new Float32Array(p.v * 2); for (let j = 0; j < T.length; j++) T[j] = U[j] / 65535 * p.us; g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); next(Uint8Array, 3); next(Uint8Array, 4); g.setIndex(new THREE.BufferAttribute(next(Uint16Array, 5).subarray(0, p.t * 3), 1));
      if (only != null && only !== i) return; all.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: photo((file === 'boots' ? 'mudboots' : file) + '-c', true), normalMap: bump ? photo(file + '-n') : null, roughness: .55 })));
    });
    const box = new THREE.Box3().setFromObject(all), mid = box.getCenter(new THREE.Vector3()), k = THINGS[id].size / Math.max(...box.getSize(new THREE.Vector3()).toArray()); for (const m of all.children) m.position.sub(mid); all.scale.setScalar(k); props[id] = new THREE.Group().add(all); if (id === 'lantern') { for (const m of all.children) m.material.color.setScalar(1.9); const q = new THREE.Sprite(flame); q.position.set(0, -.12, 0); q.scale.set(.95, 1.15, 1); q.name = 'flame'; props[id].add(q); }
  }));
  { // a spare shell: brass at the bottom, crimped red case above
    const brass = new THREE.MeshStandardMaterial({ color: 0xe2ae3c, metalness: .9, roughness: .28 }), red = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: .42 }), turn = (p, m) => new THREE.Mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 28), m), g = new THREE.Group();
    g.add(turn([[0, -.8], [.36, -.8], [.38, -.77], [.38, -.7], [.33, -.68], [.33, -.3], [.31, -.28]], brass), turn([[.31, -.3], [.31, .66], [.28, .74], [.2, .74], [.16, .68], [0, .66]], red)); props.spare = g;
  }
  // one wasp: striped body, dark head, two pale wings
  const wasp = (() => { const g = new THREE.Group(), y = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: .4 }), k = new THREE.MeshStandardMaterial({ color: 0x17110c, roughness: .4 }), ball = new THREE.SphereGeometry(1, 14, 10), put = (m, x, sx, sy) => { const o = new THREE.Mesh(ball, m); o.position.x = x; o.scale.set(sx, sy, sy); g.add(o); }; put(k, .3, .1, .1); put(k, .13, .12, .115); put(y, -.05, .06, .1); put(k, -.12, .055, .125); put(y, -.19, .055, .13); put(k, -.26, .055, .115); put(y, -.32, .05, .09); put(k, -.38, .06, .05);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: .55, depthWrite: false })); w.scale.set(.1, .2, .012); w.position.set(.02, .2, s * .08); const h = new THREE.Group().add(w); h.name = 'wing'; h.userData.s = s; g.add(h); } return g; })();

  // ---- dust, sparks and the streak behind your finger ----
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128); const w = Array.from({ length: 26 }, () => [R() * 60 + 34, R() * 60 + 34, 14 + R() * 22]); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { let v = 0; for (const [a, b, r] of w) v += Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (r * r)) * .3; const d = Math.hypot(x - 64, y - 64) / 64; v *= clamp(1.25 - d * 1.25, 0, 1); const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * clamp(v * .75, 0, 1); } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({ length: 90 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; }); let pi = 0;
  const puff = (x, y, z, vx, vy, size, life, color, a = .85) => { const s = puffs[pi++ % puffs.length]; s.visible = true; s.position.set(x, y, z); s.material.color.set(color); s.material.rotation = R() * TAU; Object.assign(s, { vx, vy, size, life, t: 0, a }); };
  const halo = new THREE.SpriteMaterial({ map: round(), color: 0xff1d10, transparent: true, opacity: .5, depthWrite: false }), glow = halo.clone(); glow.color.set(0x9dff6a);
  const TR = 18, ribbon = new THREE.BufferGeometry(), rp = new Float32Array(TR * 6), rc = new Float32Array(TR * 8); ribbon.setAttribute('position', new THREE.BufferAttribute(rp, 3)); ribbon.setAttribute('color', new THREE.BufferAttribute(rc, 4)); ribbon.setIndex(Array.from({ length: TR - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const streak = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); streak.frustumCulled = false; streak.renderOrder = 9; scene.add(streak);

  // ---- the round ----
  let W = 1, H = 1, wide = 5, st = null, clock = 0, slow = 0, shake = 0; const flying = [], bits = [], trail = [];
  const size = () => { W = Math.max(1, wrap.clientWidth); H = Math.max(1, wrap.clientHeight); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt(2.2e6 / (W * H)))); renderer.setSize(W, H, false); camera.aspect = W / H; camera.position.z = HIGH / 2 / Math.tan(THREE.MathUtils.degToRad(12)); camera.updateProjectionMatrix(); wide = HIGH * W / H; };
  size(); const ro = new ResizeObserver(size); ro.observe(wrap);
  const G = 9.2, toWorld = (x, y) => [(x / W - .5) * wide, (.5 - y / H) * HIGH];
  const TILT = Math.tan(THREE.MathUtils.degToRad(12)), half = z => (camera.position.z - z) * TILT, shore = () => W > H ? .13 : .19;   // the far shore, as a share of the height above the middle
  // way: up from below, across from a side, dropping from above, in from the far shore, or out towards it
  // What flies and where comes from its own dice, thrown afresh for every part of every wave. The Daily Pull starts them all from the day's number, so everybody gets the same clays
  let D = R; const choose = a => a[Math.floor(D() * a.length)], throwDice = n => { if (st.seed == null) { D = R; return; } let k = Math.imul(st.seed + 1, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b); D = () => { k = k + 0x6d2b79f5 | 0; let t = Math.imul(k ^ k >>> 15, k | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const fling = (id, { way = 'up', x = (D() - .5) * wide * .62, lean = null, top = null, wait = 0, side = D() < .5 ? -1 : 1, free = 0 } = {}) => {
    const k = KINDS[id] || THINGS[id] || { r: .55 }, quick = (k.quick || 1) * st.pace, prop = props[id], m = prop ? prop.clone() : new THREE.Mesh(make[id].whole, make[id].mat), f = { id, k, m, wait, way, free: free || !!prop, bad: id in THINGS, prop, left: k.hits || 1, z: prop ? .6 : -D() * 1.6, vz: 0, spin: [(D() - .5) * 2, (D() < .5 ? -1 : 1) * (9 + D() * 5), (D() - .5) * 1.4], t: 0 }; if (k.form) m.add(stem.clone()); if (prop) { const h = new THREE.Sprite(f.bad ? halo : glow); h.scale.setScalar(k.r * 3.9); h.renderOrder = -1; m.add(h); }
    m.rotation.set(.55 + D() * .5, 0, (D() - .5) * .8); const aim = (x1, y1, z1, T, g) => { T /= quick; g *= quick * quick; Object.assign(f, { g, vx: (x1 - f.x) / T, vy: (y1 - f.y) / T + g * T / 2, vz: (z1 - f.z) / T, end: T }); };
    if (k.rolls) { f.way = 'roll'; Object.assign(f, { x: -side * (wide / 2 + 1), y: -HIGH * .36, vx: side * (2.6 + wide * .22) * quick, vy: 0, bounce: 0 }); m.rotation.set(Math.PI / 2, 0, 0); }
    else if (way === 'side') { f.x = -side * (wide / 2 + k.r + .2); f.y = HIGH * mix(-.16, .14, D()); aim(side * (wide / 2 + k.r + .4), f.y - HIGH * mix(.02, .24, D()), f.z, mix(1.95, 2.4, D()) + wide * .012, 5.2); m.rotation.set(.3 + D() * .3, 0, side * .35); }
    else if (way === 'drop') { f.x = clamp(x, -wide / 2 + k.r, wide / 2 - k.r); f.y = HIGH / 2 + k.r + .3; Object.assign(f, { g: 3.6 * quick * quick, vx: (clamp(f.x + (D() - .5) * wide * .5, -wide / 2 + k.r, wide / 2 - k.r) - f.x) / 1.9, vy: -1.1 * quick }); }
    else if (way === 'in') { f.z = -34; f.y = shore() * 2 * half(f.z); f.x = side * mix(.12, .36, D()) * 2 * half(f.z) * W / H; aim(-Math.sign(f.x) * D() * wide * .26, -HIGH / 2 - 1.2, 3, 2.35, 7.4); }
    else if (way === 'away') { f.x = x * .8; f.y = -HIGH / 2 - 1; f.z = 2; const z = -36; aim(mix(-.34, .34, D()) * 2 * half(z) * W / H, shore() * 2 * half(z), z, 2.35, 8.2); }
    else { const g = G * quick * quick, high = top ?? mix(.56, .9, D()), y0 = -HIGH / 2 - k.r - .2, vy = Math.sqrt(2 * g * (HIGH * high + k.r)), air = 2 * vy / g, reach = wide / 2 - k.r * 1.1, x1 = lean ?? clamp(x + (D() - .5) * wide * .7, -reach, reach); Object.assign(f, { x, y: y0, vx: (x1 - x) / air, vy, g }); }
    if (prop) m.rotation.set(.15, D() * TAU, (D() - .5) * .8); m.visible = false; scene.add(m); flying.push(f); return f;
  };
  // the kinds that have turned up so far; the plain orange one stays the most common
  const any = n => { const k = ['clay', 'clay', 'clay']; if (n > 1) k.push('battue'); if (n > 2) k.push('midi'); if (n > 3) k.push('split'); if (n > 5) k.push('pumpkin'); if (n > 6) k.push('tough'); if (n > 9) k.push('midi', 'battue', 'split'); return choose(k); };
  const WAVES = [
    n => fling(any(n)), n => fling(any(n), { way: 'side' }), n => { const s = D() < .5 ? 1 : -1; fling(any(n), { way: 'side', side: s }); fling(any(n), { way: 'side', side: -s, wait: .12 }); }, n => { fling(any(n), { way: 'in', side: -1 }); fling(any(n), { way: 'in', side: 1, wait: .35 }); },
    n => { fling(any(n), { way: 'away' }); fling(any(n), { wait: .5 }); }, n => { const x = wide * .26; fling('clay', { x: -x, lean: x * .7 }); fling('clay', { x, lean: -x * .7, wait: .1 }); fling(any(n), { way: 'drop', wait: .45 }); }, n => { fling('rabbit'); fling(any(n), { way: 'side', wait: .4 }); },
    n => { for (let i = 0; i < 3; i++) fling(i === 1 ? any(n) : 'clay', { x: (i - 1) * wide * .24, lean: (i - 1) * wide * .3, top: .62 + .13 * (i === 1), wait: i * .07 }); }, n => { for (let i = 0; i < 3; i++) fling(any(n), { way: 'drop', x: (i - 1) * wide * .3, wait: i * .22 }); }, n => { const s = D() < .5 ? 1 : -1; for (let i = 0; i < 4; i++) fling(i === 3 ? 'midi' : 'clay', { way: 'side', side: s, wait: i * .17 }); },
    n => { fling(any(n), { way: 'side', side: 1 }); fling(any(n), { way: 'side', side: -1 }); fling(any(n), { way: 'drop', wait: .25 }); fling(any(n), { wait: .1 }); }, n => { for (let i = 0; i < 5; i++) fling('clay', { x: (i - 2) * wide * .1, lean: (i - 2) * wide * .2, top: .6 + .14 * D(), wait: i * .03 }); }, n => { for (const [i, s] of [-1, 1, -1].entries()) fling(any(n), { way: 'in', side: s, wait: i * .3 }); fling(any(n), { way: 'away', wait: .6 }); }];
  // things to leave alone: a new one comes on its own the first time, then any that have turned up, more often as the round goes on. They keep to the emptiest column so that there is a way round them
  const trouble = n => {
    const id = Object.keys(THINGS).find(i => THINGS[i].from === n), known = Object.keys(THINGS).filter(i => THINGS[i].from <= n && !st.on[i]); if (!id && (!known.length || D() > Math.min(.8, .34 + n * .012))) return;
    for (const i of id ? [id] : n > 17 && D() < .4 ? [choose(known), choose(known)] : [choose(known)]) { const up = flying.filter(f => f.way === 'up'), room = x => Math.min(9, ...up.map(f => Math.abs(f.x - x))), x = [0, 1, 2, 3, 4, 5].map(() => (D() - .5) * wide * .74).reduce((a, b) => room(b) > room(a) ? b : a); fling(i, { x, lean: x * mix(.6, 1, D()), wait: id ? .2 : D() * .6, way: id ? 'up' : choose(['up', 'up', 'side', 'drop']) }); } if (id) on('new', { id });
  };
  const wave = () => {
    const n = st.wave++; throwDice(n * 4); st.pace = Math.min(1.42, 1 + n * .011); let w = st.open[n] ?? n; if (n > 5) { const upto = Math.min(WAVES.length, 4 + Math.floor(n / 2)); do w = Math.floor(upto * D() ** .8); while (w === st.last); } st.last = w; WAVES[w](n); if (n > 11 && D() < .4) WAVES[Math.floor(D() * 2)](n); throwDice(n * 4 + 1); trouble(n); throwDice(n * 4 + 2); const spare = D() < .3, gold = D() < .16, blaze = D() < .4; if (st.shells < 3 && n - st.spare > 7 && spare) { st.spare = n; fling('spare', { wait: .3 + D() * .5, way: choose(['up', 'up', 'side']) }); } throwDice(n * 4 + 3); if (n > 3 && gold) fling('gold', { wait: .2 + D() * .4, way: choose(['up', 'side', 'in']) }); if (n > 7 && n - st.blaze > 9 && blaze) { st.blaze = n; fling('blaze', { top: .8, wait: .3 }); }
    play('pull'); st.next = mix(1.75, .85, Math.min(1, n / 34)) + n * 7 % 10 / 10 * .35;
  };
  const sweepUp = () => { for (const f of flying.splice(0)) scene.remove(f.m); };
  const start = seed => { sweepUp(); st = { seed, score: 0, shells: 3, wave: 0, pace: 1, next: .9, blaze: -9, spare: -9, hurt: -9, flurry: 0, best: 0, broke: 0, over: false, on: {}, open: [] }; throwDice(-1); for (const left = [0, 1, 2, 3]; left.length;) st.open.push(left.splice(Math.floor(D() * left.length), 1)[0]); clear(); stroke = null; slow = 0; on('start', st); };
  // several clays dropping at once cost one shell, not the round
  const lose = (why, x, y, n = 1) => { if (st.over || ((why === 'miss' || why === 'away') && clock - st.hurt < 1.1)) return; st.hurt = clock; st.shells = Math.max(0, st.shells - n); on('lose', { ...st, why, x, y }); if (st.shells <= 0) { st.over = true; play('lose'); setTimeout(() => { sweepUp(); clear(); on('over', { ...st }); }, 1300); } };

  // ---- breaking things ----
  let stroke = null; const screen = f => { const v = new THREE.Vector3(f.x, f.y, f.z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, f.k.r * H / HIGH * (camera.position.z / (camera.position.z - f.z))]; };
  const blasts = [0, 1, 2].map(() => { const t = photo('boom', true); t.repeat.set(.25, .25); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return { m, on: false }; });
  const wasps = Array.from({ length: 13 }, () => { const m = wasp.clone(); m.visible = false; m.scale.setScalar(.8); scene.add(m); return { m, x: 0, y: 0, on: false }; });
  // mud on the view, and the dark with a hole in it that follows your finger. Both lie over the canvas and let touches through
  const over = document.createElement('div'), night = document.createElement('div'); over.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'; night.style.cssText = 'position:absolute;left:0;top:0;width:300vmax;height:300vmax;margin:-150vmax 0 0 -150vmax;opacity:0;transition:opacity .35s;will-change:transform;background:radial-gradient(circle, #03081800 0 13vmax, #030818b0 21vmax, #030818e6 30vmax)'; over.append(night); wrap.append(over); let lamp = null;
  const splatter = (x, y) => { const s = Math.min(W, H); for (let [i, [a, b, w]] of [[x, y, .95], [W * mix(.15, .4, R()), H * mix(.25, .45, R()), .7], [W * mix(.6, .85, R()), H * mix(.45, .7, R()), .8]].entries()) { const m = new Image(); m.src = art(`mud${1 + i % 2}.webp`); m.alt = ''; w *= s; m.style.cssText = `position:absolute;left:${a - w / 2}px;top:${b - w / 2}px;width:${w}px`; over.append(m); m.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .03 }, { transform: 'scale(1)', opacity: 1, offset: .06 }, { transform: `translateY(${s * .05}px) scale(1, 1.04)`, opacity: 1, offset: .6 }, { transform: `translateY(${s * .3}px) scale(.96, 1.2)`, opacity: 0 }], { duration: LASTS.boot * 1000 + i * 250, delay: i * 90, fill: 'both' }).onfinish = () => m.remove(); } };
  const clear = () => { for (const m of over.querySelectorAll('img')) m.remove(); night.style.opacity = 0; for (const b of blasts) b.on = b.m.visible = false; for (const w of wasps) w.on = w.m.visible = false; if (st) st.on = {}; };
  const smash = (f, dx, dy) => {
    const set = make[f.id], q = f.m.quaternion, v = new THREE.Vector3(), len = Math.hypot(dx, dy) || 1, sx = dx / len, sy = dy / len; scene.remove(f.m); flying.splice(flying.indexOf(f), 1);
    for (const g of set.bits) { const m = new THREE.Mesh(g, set.mat); v.fromArray(g.at).applyQuaternion(q); m.position.set(f.x + v.x, f.y + v.y, f.z + v.z); m.quaternion.copy(q); scene.add(m); const s = 2.2 + R() * 3.4; bits.push({ m, vx: f.vx * .5 + v.x / f.k.r * s + sx * 2.6 * R(), vy: f.vy * .35 + v.y / f.k.r * s + sy * 2.6 * R() + 1.2, vz: v.z * 5 * R() + f.vz * .4, w: [(R() - .5) * 16, (R() - .5) * 16, (R() - .5) * 16], t: 0 }); }
    for (let i = 0; i < 7; i++) puff(f.x + (R() - .5) * f.k.r, f.y + (R() - .5) * f.k.r * .7, f.z + .3, f.vx * .25 + (R() - .5) * 2.4 + sx * R() * 2.2, (R() - .3) * 1.7 + sy * R() * 1.6, f.k.r * (1.1 + R() * 1.1), .55 + R() * .5, f.k.dust, .8); puff(f.x, f.y, f.z + .8, 0, 0, f.k.r * 3.4, .12, 0xfff6dc, .95);
  };
  const hit = (f, x, y, dx, dy) => {
    if (f.hurt) return; if (f.id === 'spare') { scene.remove(f.m); flying.splice(flying.indexOf(f), 1); st.shells = Math.min(3, st.shells + 1); for (let i = 0; i < 6; i++) puff(f.x, f.y, f.z, (R() - .5) * 5, (R() - .4) * 5, .7, .5, 0xffe9a0, .8); play('shell'); navigator.vibrate?.(20); on('spare', { ...st, x, y }); return; }
    if (f.bad) {
      stroke = null; navigator.vibrate?.([30, 40, 60]); shake = f.id === 'tank' ? 2.4 : 1; on('bad', { id: f.id, x, y }); play({ gnome: 'gnome', boot: 'splat', nest: 'buzz', tank: 'boom', lantern: 'dark' }[f.id]); if (LASTS[f.id]) st.on[f.id] = LASTS[f.id];
      if (f.id === 'nest' || f.id === 'tank') { scene.remove(f.m); flying.splice(flying.indexOf(f), 1); } else { f.hurt = 1; f.g = f.g || G; f.vy = Math.max(f.vy, 3) + 2; f.vx += Math.sign(dx || 1) * 2; f.spin = [9, 6, 12]; if (f.way === 'side') f.way = 'up'; }
      if (f.id === 'boot') splatter(x, y); if (f.id === 'lantern') f.m.getObjectByName('flame').visible = false; if (f.id === 'nest') { for (let i = 0; i < 12; i++) puff(f.x, f.y, f.z, (R() - .5) * 6, (R() - .4) * 5, 1, .7, pick([0xcabb9f, 0x9c8a70]), .9); for (const [i, w] of wasps.entries()) Object.assign(w, { x: f.x, y: f.y, vx: (R() - .5) * 14, vy: (R() - .5) * 14, w: i * 1.7, on: true }); }
      if (f.id === 'tank') { for (const o of flying.splice(0)) { scene.remove(o.m); if (o.m.visible) for (let i = 0; i < 4; i++) puff(o.x, o.y, o.z, (o.x - f.x) * 2, (o.y - f.y) * 2, .9, .7, 0x5a4a40, .7); } st.next = Math.max(st.next, 1.5); st.combo = null; for (const [i, b] of blasts.entries()) { const a = i * 2.1 + R(), d = i ? 1.5 : 0; Object.assign(b, { t: -i * .07, on: true, size: i ? 7 : 10.5 }); b.m.position.set(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1.5 + i * .1); b.m.material.rotation = R() * TAU; } puff(f.x, f.y, 2, 0, 0, 13, .22, 0xfff3cf, 1); }
      if (f.id === 'gnome') lose('gnome', x, y); if (f.id === 'tank') lose('tank', x, y, 2); return;
    }
    if (f.cool > clock) return; if (--f.left > 0) { f.cool = clock + .16; f.vy = Math.max(f.vy, 1.5) + 1.6; f.spin[1] *= -1.4; for (let i = 0; i < 5; i++) puff(f.x, f.y, f.z + .3, (R() - .5) * 4, (R() - .3) * 3, .5, .4, f.k.dust, .8); play('break'); play('shot'); shake = Math.max(shake, .3); on('crack', { x, y }); return; }
    smash(f, dx, dy); if (f.k.into) for (const s of [-1, 1]) { const m = fling(f.k.into, { free: 1 }); Object.assign(m, { x: f.x + s * .3, y: f.y, z: f.z, vx: f.vx * .4 + s * 2.3, vy: Math.max(f.vy, 0) * .4 + 3.4, vz: f.vz * .5, g: 8, way: 'up', cool: clock + .14 }); }
    play('break'); if (clock - (st.bang ?? -9) > .13) { st.bang = clock; play('shot'); } navigator.vibrate?.(14); shake = Math.max(shake, .3); st.broke++; st.score += f.k.pts; on('hit', { ...st, id: f.id, pts: f.k.pts, x, y }); if (f.id === 'gold') play('gold'); if (f.id === 'blaze') { st.flurry = 14; st.next = 99; on('blaze', { x, y }); play('combo'); }
    const c = st.combo && clock - st.combo.t < .45 ? st.combo : (settle(), st.combo = { n: 0 }); Object.assign(c, { n: c.n + 1, t: clock, x, y }); if (c.n === 3) slow = .34;
  };
  const settle = () => { const c = st.combo; st.combo = null; if (!c || c.n < 2 || st.on.nest > 0) return; const pts = c.n * (c.n - 1) * 5; st.score += pts; st.best = Math.max(st.best, c.n); on('combo', { ...st, n: c.n, pts, x: c.x, y: c.y }); if (c.n > 2) play('combo'); };
  const sweep = (x0, y0, x1, y1, tap) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy; lamp = [x1, y1]; for (const f of [...flying]) { if (f.wait > 0 || !flying.includes(f)) continue; const [cx, cy, r] = screen(f), t = l ? clamp(((cx - x0) * dx + (cy - y0) * dy) / l, 0, 1) : 0, d = Math.hypot(cx - x0 - dx * t, cy - y0 - dy * t); if (d < (f.bad ? r * f.k.aim : r + (tap ? 14 : 9) + Math.max(0, 15 - r * .5))) hit(f, cx, cy, dx, -dy); } };
  const spot = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const down = e => { if (!st || st.over) return; settle(); try { cv.setPointerCapture(e.pointerId); } catch { } const [x, y] = spot(e); stroke = { id: e.pointerId, x, y }; trail.length = 0; trail.push([x, y, clock]); sweep(x, y, x, y, true); }, move = e => { if (!stroke || stroke.id !== e.pointerId) return; const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) { const [x, y] = spot(q), d = Math.hypot(x - stroke.x, y - stroke.y); if (d < 3) continue; trail.push([x, y, clock]); sweep(stroke.x, stroke.y, x, y); if (!stroke) return; stroke.x = x; stroke.y = y; } }, up = () => { stroke = null; };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const step = real => {
    slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? .3 : 1); clock += dt; shake = Math.max(0, shake - real * 3.2); camera.position.x = (R() - .5) * shake * .22; camera.position.y = (R() - .5) * shake * .22;
    if (st && !st.over) { if (st.flurry > 0) { st.gap = (st.gap ?? 0) - dt; if (st.gap < 0) { st.gap = .15; st.flurry--; throwDice(-10 - st.flurry - st.blaze * 20); fling(choose(['clay', 'clay', 'midi', 'battue', 'pumpkin']), { way: choose(['up', 'up', 'side', 'drop']), top: .5 + D() * .4, free: 1 }); if (!st.flurry) st.next = 1.6; } } else if ((st.next -= dt) < 0) wave(); if (st.combo && clock - st.combo.t > .45) settle(); }
    if (st) for (const id in st.on) if ((st.on[id] -= dt) <= 0) delete st.on[id];
    { const dark = st?.on.lantern > 0; night.style.opacity = dark ? 1 : 0; if (dark) { const [x, y] = lamp || [W / 2, H / 2]; night.style.transform = `translate(${x}px, ${y}px)`; } }
    for (const b of blasts) if (b.on) { b.t += dt; const i = Math.floor(b.t / .062); b.m.visible = i >= 0 && i < 16; if (i > 15) { b.on = false; continue; } if (i < 0) continue; b.m.material.map.offset.set(i % 4 / 4, .75 - Math.floor(i / 4) / 4); b.m.scale.setScalar(b.size * (1 + b.t * .35)); b.m.position.y += dt * .5; }
    for (const w of wasps) { if (!w.on) continue; const stay = st?.on.nest > .5; w.w += dt; const tx = stay ? Math.sin(w.w * 1.9 + w.vx * .02) * wide * .42 : w.x + Math.sign(w.x || 1) * 9, ty = stay ? Math.cos(w.w * 2.6) * HIGH * .36 : w.y + 5; w.vx += ((tx - w.x) * 7 - w.vx * 1.6 + (R() - .5) * 90) * dt; w.vy += ((ty - w.y) * 7 - w.vy * 1.6 + (R() - .5) * 90) * dt; w.x += w.vx * dt; w.y += w.vy * dt; const m = w.m; m.visible = true; m.position.set(w.x, w.y, 3); m.rotation.set(0, w.vx < 0 ? Math.PI - .5 : .5, clamp(w.vy * .06, -.6, .6)); for (const c of m.children) if (c.name) c.rotation.x = c.userData.s * (.3 + Math.sin(w.w * 95) * .7); if (!stay && Math.abs(w.x) > wide / 2 + 1) w.on = m.visible = false; }
    for (const f of [...flying]) {
      if (f.wait > 0) { f.wait -= dt; continue; } if (!f.m.visible) { f.m.visible = true; if (f.k.rolls) play('rabbit'); } f.t += dt;
      if (f.k.rolls) { f.x += f.vx * dt; f.bounce += dt; const q = f.bounce % .62 / .62; f.y = -HIGH * .36 + 4 * q * (1 - q) * .9; f.m.rotation.z -= f.vx / f.k.r * dt; } else { f.vy -= f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.prop) { f.m.rotation.x += f.spin[0] * .35 * dt; f.m.rotation.z += f.spin[2] * (f.hurt ? 1 : 1.3) * dt; f.m.rotation.y += f.spin[0] * .4 * dt; } else { f.m.rotateY(f.spin[1] * dt); f.m.rotation.x += f.spin[0] * .12 * dt; } } f.m.position.set(f.x, f.y, f.z);
      if (f.k.glow && R() < dt * 30) puff(f.x, f.y, f.z - .3, 0, .4, .5, .5, 0xffa04a, .5);
      const low = -half(f.z) - f.k.r - .3, gone = f.way === 'roll' ? Math.abs(f.x) > wide / 2 + 1.2 : f.way === 'away' ? f.t > f.end : f.way === 'side' ? f.t > f.end || f.y < low : f.vy < 0 && f.y < low;
      if (gone) {
        const [sx, sy] = screen(f); scene.remove(f.m); flying.splice(flying.indexOf(f), 1); if (f.way === 'away') for (let i = 0; i < 6; i++) puff(f.x + (R() - .5) * 1.2, f.y, f.z, (R() - .5) * 2, 1.5 + R() * 3, 1.6, .7, 0xffffff, .9);
        if (f.id !== 'gold' && f.id !== 'blaze' && !f.free && st && !st.over) lose(f.way === 'away' ? 'away' : 'miss', clamp(sx, 40, W - 40), clamp(sy, 130, H - 70));
      }
    }
    for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; b.vy -= 11 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.rotation.x += b.w[0] * dt; b.m.rotation.y += b.w[1] * dt; b.m.rotation.z += b.w[2] * dt; if (b.m.position.y < -HIGH / 2 - 1) { scene.remove(b.m); bits.splice(i, 1); } }
    for (const s of puffs) if (s.visible) { s.t += dt; const q = s.t / s.life; if (q >= 1) { s.visible = false; continue; } s.position.x += s.vx * dt; s.position.y += s.vy * dt; s.vx *= 1 - 2.4 * dt; s.vy *= 1 - 2.4 * dt; s.scale.setScalar(s.size * (.55 + q * 1.1)); s.material.opacity = s.a * (1 - q) ** 1.5; }
    // the streak: white hot at your finger, gone a fifth of a second later
    while (trail.length && clock - trail[0][2] > .2) trail.shift(); const T = trail.slice(-TR), n = T.length; for (let i = 0; i < TR; i++) { const j = Math.min(i, n - 1); if (n < 2) { rc.fill(0); break; } const [x, y] = toWorld(T[j][0], T[j][1]), a = T[Math.max(0, j - 1)], b = T[Math.min(n - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, q = j / (n - 1), w = Math.sin(Math.PI * Math.min(1, q * .86 + .02)) * .13 + .012; rp.set([x + dy / l * w, y + dx / l * w, 2, x - dy / l * w, y - dx / l * w, 2], i * 6); const al = q * .95; rc.set([1, mix(.62, .98, q), mix(.2, .86, q), al, 1, mix(.62, .98, q), mix(.2, .86, q), al], i * 8); }
    ribbon.attributes.position.needsUpdate = ribbon.attributes.color.needsUpdate = true; renderer.render(scene, camera);
  };
  let raf = 0, was = 0; const loop = now => { if (!cv.isConnected) { stop(); return; } raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - was) / 1000); was = now; if (!document.hidden) step(dt); };
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); over.remove(); };
  return { toss: fling, canvas: cv, ready: load, start, step, flying, screen, sweep, get st() { return st; }, run() { was = performance.now(); raf = requestAnimationFrame(loop); }, halt() { cancelAnimationFrame(raf); }, stop };
}
