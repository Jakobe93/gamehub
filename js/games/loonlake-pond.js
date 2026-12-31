// Reel Lakes: My Pond, in 3D. Solid fish that bend as they swim, scanned rocks and things to stand among them, weed that sways and light that ripples over all of it.
// Draws and moves what it is given; it knows nothing about coins or stars.
import { asset } from '../assets.js';
import * as THREE from '../../vendor/three.min.js';
const TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const WATER = {
  loon: { top: 0x7fd3b4, mid: 0x2f8f86, deep: 0x0e3f47, sun: 0xfff0c4, sunI: 3.1, sky: 0xbfe8d4, ground: 0x4a5a3c, hemi: .72, fog: .03, floor: 'sandy', tile: 3.2, rays: 0xffeeb8, weed: [0x7d9a2e, 0xb9b13c, 0x3f6d2c], ripple: 1.5 },
  sup: { top: 0x8fd0ee, mid: 0x2b78ab, deep: 0x0a2b50, sun: 0xe6f4ff, sunI: 3.2, sky: 0xb4d8f6, ground: 0x3c4a5c, hemi: .78, fog: .027, floor: 'ganges', tile: 3.6, rays: 0xcfeaff, weed: [0x4f7f52, 0x86a45a, 0x2c5a4a], ripple: 1.7 },
};
// how each fish carries itself. size: length in the tank; low: keeps to the bottom; wave: how far the body swings; k: how many bends are in it
const WAYS = {
  perch: { size: 1.55 }, bass: { size: 1.85 }, pike: { size: 2.7, slow: .8 }, walleye: { size: 2.25 }, brook: { size: 1.95 }, white: { size: 2.05 }, lake: { size: 2.45 }, sturgeon: { size: 3.1, low: .75, slow: .7 },
  smelt: { size: 1.35, quick: 1.35 }, sculpin: { size: 1.35, low: 1, slow: .55 }, cisco: { size: 1.8, quick: 1.15 }, steelhead: { size: 2.3 }, pink: { size: 2.1 }, burbot: { size: 2.6, low: .9, slow: .6, wave: 1.25, k: 1.05 }, lamprey: { size: 2.5, low: .6, slow: .75, wave: 1.9, k: 1.5 }, chinook: { size: 2.95 },
};
// things to put in it. size: longest side; sink: how deep it sits in the floor; tilt: how it lies; float: rides at the top
export const ORNAMENTS = {
  boots: { size: 1.15, turn: .5, tilt: [0, 0, .12] }, gnome: { size: 1.35, turn: .25, sink: .05, tilt: [0, 0, -.1] }, chest: { size: 1.7, turn: -.45, sink: .06, tilt: [.04, 0, .07], bubbles: 1 }, lantern: { size: 1.15, turn: .4, sink: .03, tilt: [0, 0, .14], lit: 1 },
  ship: { size: 5.6, turn: .42, sink: .1, tilt: [.12, 0, .2], back: 1 }, tyre: { size: 1.35, turn: .5, sink: .16, stand: 1 }, stove: { size: 1.5, turn: 2.3, sink: .05, tilt: [0, 0, .08], bubbles: 1 }, cannon: { size: 1.7, turn: -1.05, sink: .05, tilt: [.05, 0, 0] }, boombox: { size: 1.3, turn: -.3, sink: .05, tilt: [-.1, 0, .06], bubbles: 1 },
  barrels: { size: 2.9, turn: .3, sink: .02 }, toolbox: { size: 1.2, turn: .4, sink: .04 }, whale: { size: 1.5, turn: 2.2, sink: .03 }, cat: { size: 1.35, turn: -.4, sink: .04 }, buoy: { size: 1.6, float: .3 }, ring: { size: 1.25, float: .05, flat: 1 }, duck: { size: .85, float: .22, turn: -.6 },
};

// a picture or a model of the pond's or of Pull!'s
export const art = n => asset(`assets/loonlake/3d/${n}`), read = n => fetch(art(n + '.bin')).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); });

// null where 3D is switched off
export function makePond(wrap, { lake = 'loon', coarse = false, onEat = () => { }, onMove = () => { } } = {}) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const L = WATER[lake] || WATER.loon, cv = renderer.domElement, R = rnd(lake === 'sup' ? 77 : 41), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 90), uT = { value: 0 }, loads = {}, texs = new Set();
  cv.className = 'tank3d'; wrap.append(cv); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.fog = new THREE.FogExp2(L.mid, L.fog);
  let coming = 0; const pics = new THREE.TextureLoader(), came = () => { coming--; }, pic = (n, color) => { coming++; const t = pics.load(art(n + '.webp'), came, undefined, came); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = coarse ? 2 : 6; texs.add(t); return t; };
  const ripple = pic('ripple'); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texs.add(t); return t; }, css = c => '#' + new THREE.Color(c).getHexString();

  // ---- light: the sun through the surface, and a little world for wet things to reflect ----
  const sun = new THREE.DirectionalLight(L.sun, L.sunI); sun.position.set(-3.5, 14, 6.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; sun.shadow.radius = 5; scene.add(sun, sun.target, new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  const front = new THREE.DirectionalLight(0xfff4e6, 1.15); front.position.set(3, 3.5, 12); scene.add(front);
  { const s = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: paint(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff'); q.addColorStop(.18, css(L.top)); q.addColorStop(.5, css(L.mid)); q.addColorStop(1, css(L.deep)); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }));
    s.add(dome); const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.6) })); lamp.position.set(-4, 15, 6); s.add(lamp); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .03).texture; pm.dispose(); scene.environmentIntensity = .5; }

  // every wet material: ripples of light on whatever faces up. vert: extra bending, given first
  const wet = (m, { head = '', bend = '', normal = '', uniforms = {}, k = 1 } = {}) => {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uT, uRip: { value: ripple }, uRipK: { value: L.ripple * k } }, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uT;\n${head}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normal}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}`).replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = vec4(transformed, 1.); \n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWp = (modelMatrix * wp).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uRip; uniform float uT, uRipK;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec2 q = vWp.xz + vWp.y * vec2(.28, -.42); float r = min(texture2D(uRip, q * .23 + uT * vec2(.017, .011)).r, texture2D(uRip, q * .19 - uT * vec2(.013, .019) + .37).r);
          vec3 up = inverseTransformDirection(normal, viewMatrix); reflectedLight.directDiffuse += diffuseColor.rgb * r * uRipK * smoothstep(-.15, .75, up.y) * vec3(1., .97, .86); }`);
    }; m.customProgramCacheKey = () => head + bend + normal; return m;
  };

  // ---- reading a model file: a few lists of points one after another ----
  const model = name => loads[name] ||= read(name).then(b => {
    const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let at = 4 + n;
    for (const p of head.parts) {
      const g = p.geo = new THREE.BufferGeometry(), next = (T, i) => { const s = p.sizes[i], a = new T(b, at, s / T.BYTES_PER_ELEMENT); at += s; return a; }, set = (n, a, k, norm = true) => { if (a.length) g.setAttribute(n, new THREE.BufferAttribute(a.subarray(0, p.v * k), k, norm)); };
      const P = next(Int16Array, 0), F = new Float32Array(p.v * 3); for (let i = 0; i < F.length; i++) F[i] = P[i] / 32767 * p.m; set('position', F, 3, false); set('normal', next(Int8Array, 1), 3); const uv = next(Uint16Array, 2), U = new Float32Array(p.v * 2); for (let i = 0; i < U.length; i++) U[i] = uv[i] / 65535 * (p.us || 1); set('uv', U, 2, false);
      set('aTip', next(Uint8Array, 3), 1); set('color', next(Uint8Array, 4), 3); g.setIndex(new THREE.BufferAttribute(next(Uint16Array, 5).subarray(0, p.t * 3), 1));
    } return head;
  });

  // ---- the fish ----
  const school = [], HEAD = 'uniform float uLen, uSwim, uAmp, uTurn, uWaves, uFlap;', SPINE = `float s = position.x / uLen + .42; float am = (.05 + .42 * pow(clamp(s, 0., 1.2), 1.7)) * uAmp; float ph = am * sin(6.2832 * (s * uWaves - uSwim)) + uTurn * (s - .4) * 1.7;`;
  const addFish = async id => {
    const w = WAYS[id], head = await model('fish-' + id), u = { uLen: { value: head.len }, uSwim: { value: R() * 9 }, uAmp: { value: w.wave || 1 }, uTurn: { value: 0 }, uWaves: { value: w.k || .85 }, uFlap: { value: 0 } }, o = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(w.size / head.len); o.add(body);
    const vert = { head: HEAD + '\nattribute float aTip;', normal: `${SPINE} { float c = cos(ph), n = sin(ph); objectNormal = vec3(objectNormal.x * c - objectNormal.z * n, objectNormal.y, objectNormal.x * n + objectNormal.z * c); }`,
      bend: `{ float side = transformed.z; transformed.y += aTip * uFlap * .16; side += sign(side) * aTip * abs(uFlap) * .06; float off = (-am * cos(6.2832 * (s * uWaves - uSwim)) / (6.2832 * uWaves) + uTurn * .85 * (s - .4) * (s - .4)) * uLen; float c = cos(ph), n = sin(ph); transformed = vec3(position.x - side * n, transformed.y, off + side * c); }`, uniforms: u };
    const skin = { map: pic('fish-' + id, true), normalMap: pic(`fish-${id}-bump`), normalScale: new THREE.Vector2(.8, .8), roughness: .36, metalness: .12 }, mats = {
      skin: wet(coarse ? new THREE.MeshStandardMaterial(skin) : new THREE.MeshPhysicalMaterial({ ...skin, clearcoat: .55, clearcoatRoughness: .22, iridescence: .35, iridescenceIOR: 1.35 }), { ...vert, k: .75 }),
      fins: wet(new THREE.MeshStandardMaterial({ map: pic(`fish-${id}-fin`, true), roughness: .5, side: THREE.DoubleSide, transparent: true, alphaTest: .08 }), { ...vert, k: .6 }),
      bits: wet(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: 0 }), { ...vert, k: .3 }),
    };
    for (const p of head.parts) { if (!p.geo.attributes.aTip) p.geo.setAttribute('aTip', new THREE.BufferAttribute(new Float32Array(p.v), 1)); const m = new THREE.Mesh(p.geo, mats[p.name]); m.frustumCulled = false; m.castShadow = p.name !== 'bits'; m.receiveShadow = p.name === 'skin'; body.add(m); }
    // the shadow has to bend too
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nattribute float aTip;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SPINE}\n${vert.bend}`); }; body.children.forEach(m => { m.customDepthMaterial = dm; });
    const k = school.length, f = { id, w, o, u, yaw: k % 2 ? 0 : Math.PI, pitch: 0, speed: .4, p: V3(0, 2, 0), to: null, rest: 0, high: ((k * .37 + .2) % 1), eat: 0, far: w.size / 2 }; f.p.set(mix(-box.w, box.w, R()) * .7, w.low ? mix(box.h * f.high, .55, w.low) : mix(1, box.h * .9, f.high), mix(-2.6, .9, (k * .61) % 1)); school.push(f); scene.add(o); return f;
  };
  const box = { w: 2.6, h: 7 };
  const swim = (f, dt, t) => {
    const { w, p } = f; let { bait } = f; if (!food.includes(bait)) { bait = null; let best = 1e9; for (const x of food) { const d = x.p.distanceTo(p) * (x.by && x.by !== f ? 3 : 1); if (d < best) { best = d; bait = x; } } if (bait) bait.by ||= f; f.bait = bait; }
    if (bait) f.to = bait.p; else if (!f.to || f.hunting || f.to.distanceTo(p) < .7 || (f.rest -= dt) < 0) { const low = w.low || 0, y = mix(clamp(mix(1, box.h * .92, clamp(f.high + (R() - .5) * .5, 0, 1)), .9, box.h), .38 + w.size * .09, low); let x = mix(-box.w, box.w, R()) * .94; if (Math.abs(x - p.x) < 1.6) x = -Math.sign(p.x || 1) * box.w * (.4 + .5 * R()); f.to = V3(x, y, mix(-3.1, 1.1, R())); f.rest = 7 + R() * 8; } f.hunting = !!bait;
    const d = f.to.clone().sub(p), flat = Math.hypot(d.x, d.z) || 1e-3, want = Math.atan2(d.z, -d.x); let turn = ((want - f.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    // a crumb under its belly can't be reached by turning: swim on past, then come round to it
    const past = bait && flat < w.size * .55 && Math.abs(turn) > .8; if (past) turn = 0; const rate = clamp(turn * (bait ? 2.6 : 1.5), -1.5, 1.5) * (bait ? 1.7 : 1) * (w.slow || 1);
    f.turn = mix(f.turn || 0, rate, Math.min(1, dt * 3)); f.yaw += f.turn * dt; const pitch = past ? 0 : clamp(Math.atan2(d.y, flat + .5), p.y < 1.1 ? -.3 : -.45, .45); f.pitch = mix(f.pitch, pitch, Math.min(1, dt * 1.6));
    const pace = (bait ? 2.2 : .52 + .2 * Math.sin(t * .4 + f.high * 9)) * (w.slow || 1) * (w.quick || 1) * (bait ? 1 - .75 * Math.min(1, Math.abs(turn) / 1.1) : 1 - .45 * Math.min(1, Math.abs(turn) / 2.4)) * mix(.75, 1.1, w.size / 3); f.speed = mix(f.speed, pace, Math.min(1, dt * 1.8));
    const cp = Math.cos(f.pitch); p.x += -Math.cos(f.yaw) * cp * f.speed * dt; p.z += Math.sin(f.yaw) * cp * f.speed * dt; p.y += Math.sin(f.pitch) * f.speed * dt;
    for (const g of school) if (g !== f) { const ox = p.x - g.p.x, oy = p.y - g.p.y, oz = p.z - g.p.z, q = Math.hypot(ox * .8, oy * 1.5, oz), near = (f.far + g.far) * .62; if (q < near && q > 1e-3) { const s = (near - q) * .8 * dt; p.y += Math.sign(oy || 1) * s; p.z += Math.sign(oz || 1) * s * .7; } }
    p.z = clamp(p.z, -3.6, 1.7); p.x = clamp(p.x, -box.w * 1.15, box.w * 1.15); p.y = clamp(p.y, ground(p.x, p.z) + .22 + w.size * .1, box.h);
    f.o.position.copy(p); f.o.position.y += Math.sin(t * 1.1 + f.high * 20) * .03; f.o.rotation.set(-f.turn * .16, f.yaw, -f.pitch, 'YZX'); f.eat = Math.max(0, f.eat - dt * 4); f.o.scale.setScalar(1 + Math.sin(f.eat * Math.PI) * .1);
    const { u } = f; u.uSwim.value += dt * (.55 + f.speed * 1.15) * (2.4 / (w.size + .6)); u.uAmp.value = (w.wave || 1) * clamp(.42 + f.speed * .5, .4, 1.15); u.uTurn.value = mix(u.uTurn.value, clamp(-f.turn * .55, -.8, .8), Math.min(1, dt * 5)); u.uFlap.value = Math.sin(t * 2.6 + f.high * 7) * (1.1 - Math.min(.8, f.speed));
    // close enough, it sucks the crumb in, as fish do
    if (bait) { const m = V3(-Math.cos(f.yaw) * cp * w.size * .42 + p.x, p.y + Math.sin(f.pitch) * w.size * .42, Math.sin(f.yaw) * cp * w.size * .42 + p.z), near = m.distanceTo(bait.p); if (near < .18) { f.eat = 1; gone(bait, f); } else if (near < .4 + w.size * .1) bait.p.lerp(m, Math.min(1, dt * 7)); }
  };

  // ---- what stands in it ----
  const stuff = async (name, { rough = .85, k = 1 } = {}) => {
    const head = await model(name), g = new THREE.Group();
    for (const p of head.parts) { const has = c => p.pics.includes(c), m = wet(new THREE.MeshStandardMaterial({ map: has('c') ? pic(p.name + '-c', true) : null, normalMap: has('n') ? pic(p.name + '-n') : null, roughnessMap: has('r') ? pic(p.name + '-r') : null, roughness: has('r') ? 1 : rough, metalness: (p.metal || 0) * .55 }), { k }); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) { t.flipY = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; } const o = new THREE.Mesh(p.geo, m); o.castShadow = o.receiveShadow = true; g.add(o); }
    g.size = head.size; return g;
  };
  const ground = (x, z) => .16 * Math.sin(x * .55 + 1.2) * Math.cos(z * .5) + .1 * Math.sin(x * 1.3 - z * .8) + Math.max(0, -z - 2.5) * .16 + Math.max(0, Math.abs(x) - 3.4) * .16;
  const floor = () => {
    const geo = new THREE.PlaneGeometry(46, 26, coarse ? 90 : 140, coarse ? 50 : 80); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -6); const P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, ground(P.getX(i), P.getZ(i))); U.setXY(i, P.getX(i) / L.tile, -P.getZ(i) / L.tile); } geo.computeVertexNormals();
    const t = [pic(`floor-${L.floor}-d`, true), pic(`floor-${L.floor}-n`)]; t.forEach(x => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; }); const m = new THREE.Mesh(geo, wet(new THREE.MeshStandardMaterial({ map: t[0], normalMap: t[1], normalScale: new THREE.Vector2(1.3, 1.3), roughness: .92, color: lake === 'sup' ? 0xdfe6ee : 0xfff3d8 }))); m.receiveShadow = true; scene.add(m);
  };
  const scenery = async () => {
    const put = async (n, x, z, s, ry, { rx = 0, rz = 0, dy = -.12 } = {}) => { const g = await stuff(n); g.scale.setScalar(s); g.rotation.set(rx, ry, rz); g.position.set(x, ground(x, z) + dy * s * .5, z); g.traverse(o => { o.receiveShadow = true; }); scene.add(g); };
    const e = box.w, sup = lake === 'sup';
    await Promise.all([put('rockA', -e * 1.12, -1.9, 3.6, .5), put('rockB', e * 1.2, -2.6, 4.4, -.6), put('rockA', e * .25, -6.4, 6.2, 2.4), put('rockC', -e * .82, .9, 1.15, 1), put('rockD', e * .92, .75, 1.25, .4), put('rockC', e * .55, -1.6, .8, 2.7), put('rockB', -e * 1.9, -5.6, 6.5, 1.9),
      sup ? put('rockB', -e * .2, -4.6, 3.1, 3.3) : put('log', -e * .35, -3.4, 4.6, .55, { rz: .2, dy: .16 }), sup ? put('log', e * .7, -4.2, 5, 2.6, { rz: -.16, dy: .1 }) : put('roots', e * .62, -3.6, 2.6, 1.1)]);
  };

  // ---- weed: ribbons and leafy stems, many in one go, swaying from the root up ----
  const weed = () => {
    const pos = [], nor = [], col = [], sway = [], idx = [], C = L.weed.map(c => new THREE.Color(c)), tmp = new THREE.Color();
    const ribbon = (x, y, z, h, wide, dir, lean, c0, c1, ph, base = 0, seg = 9, leaf = 0) => { const o = pos.length / 3, dx = Math.cos(dir), dz = Math.sin(dir), sx = -dz, sz = dx; for (let i = 0; i <= seg; i++) { const t = i / seg, out = lean * t * t, w = wide * (leaf ? Math.sin(Math.PI * Math.min(1, t * .94 + .05)) ** .8 : (1 - t ** 3) * (.55 + .45 * Math.min(1, t * 5))); tmp.lerpColors(c0, c1, t); for (const s of [-1, 0, 1]) { pos.push(x + dx * out + sx * w * s, y + h * t - (leaf ? out * .28 * t : 0) + (s ? wide * .18 : 0), z + dz * out + sz * w * s); nor.push(dx * .5 + sx * s * .6, .45, dz * .5 + sz * s * .6 + .35); col.push(tmp.r, tmp.g, tmp.b); sway.push(base + h * t, ph); } if (i < seg) for (const k of [0, 1]) idx.push(o + i * 3 + k, o + i * 3 + k + 1, o + i * 3 + k + 4, o + i * 3 + k, o + i * 3 + k + 4, o + i * 3 + k + 3); } };
    const grass = (x, z, n, tall) => { for (let i = 0; i < n; i++) { const a = R() * TAU, r = R() ** .6 * .42, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = tall * (.45 + .6 * R()); ribbon(px, ground(px, pz) - .05, pz, h, .035 + .03 * R(), R() * TAU, h * (.12 + .3 * R()), C[2], R() < .5 ? C[0] : C[1], R() * 6, 0, 10); } };
    const cabbage = (x, z, tall) => { const ph = R() * 6, n = Math.round(tall * 3.6), y0 = ground(x, z); ribbon(x, y0, z, tall, .022, R() * TAU, .05, C[2], C[2], ph, 0, 10); for (let i = 1; i <= n; i++) { const t = i / n, a = i * 2.4 + ph, len = (.34 + .3 * Math.sin(t * Math.PI)) * (.85 + .3 * R()); ribbon(x, y0 + tall * t * .97, z, len * .3, len * .26, a, len * 1.05, C[2], t > .7 ? C[1] : C[0], ph, tall * t * .97, 6, 1); } };
    const e = box.w, H = box.h, sup = lake === 'sup', far = coarse ? .7 : 1;
    for (const [x, z, n, t] of [[-e * 1.02, -.7, 15, .42], [-e * .7, -2.2, 16, .5], [e * 1.08, -.9, 15, .46], [e * .8, -2.9, 16, .55], [-e * 1.4, -3.6, 18, .7], [e * 1.5, -4.2, 18, .75], [e * .1, -5.2, 14, .4], [-e * .5, -5.8, 16, .55]]) grass(x, z, Math.round(n * far * (sup ? .6 : 1)), Math.min(5.2, H * t) * (sup ? .55 : 1));
    for (const [x, z, t] of [[-e * .92, -1.3, .52], [-e * 1.12, -2.4, .7], [e * .98, -1.7, .6], [e * 1.2, -2.2, .78], [e * .66, -3.3, .5], [-e * .52, -3.2, .42], [-e * 1.3, -.4, .3], [e * 1.25, .2, .26]]) if (!sup || R() < .5) cabbage(x, z, Math.min(5.6, H * t) * (sup ? .6 : 1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2)); g.setIndex(idx);
    const S = `{ float q = aSway.x * .16; transformed.x += sin(uT * .8 + aSway.y + aSway.x * .7) * q * .55 + sin(uT * .33 + aSway.y) * q * .5; transformed.z += cos(uT * .6 + aSway.y * 1.7 + aSway.x * .5) * q * .4; }`, m = new THREE.Mesh(g, wet(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55 }), { head: 'attribute vec2 aSway;', bend: S, k: .8 }));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSway; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${S}`); }; m.customDepthMaterial = dm; scene.add(m);
  };

  // ---- the water: colour behind, the surface above, beams, motes and bubbles ----
  let sky, beams = [], motes, bub; const springs = [];
  const water = () => {
    sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: { uT, r: { value: ripple }, a: { value: new THREE.Color(L.top) }, b: { value: new THREE.Color(L.mid) }, c: { value: new THREE.Color(L.deep) } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float uT; uniform sampler2D r; uniform vec3 a, b, c; void main() { vec3 q = mix(c, b, smoothstep(.12, .62, v.y)); q = mix(q, a, smoothstep(.6, 1., v.y) * .8); float glow = exp(-dot((v - vec2(.42, 1.02)) * vec2(1.7, 1.5), (v - vec2(.42, 1.02)) * vec2(1.7, 1.5)) * 5.); q += a * glow * .75;
        float d = 1. - v.y; float k = smoothstep(.27, .02, d); vec2 s = vec2((v.x - .5) / (d + .07) * .42, 1. / (d + .07) * .32); float w = min(texture2D(r, s * .5 + uT * vec2(.012, .02)).r, texture2D(r, s * .37 - uT * vec2(.015, .012)).r); q += w * k * mix(a, vec3(1.), .55) * (.7 + glow); gl_FragColor = vec4(q, 1.); #include <colorspace_fragment>
      }`.replace('#include <colorspace_fragment>', '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n') })); sky.position.z = -17; sky.renderOrder = -1; scene.add(sky);
    const beam = paint(64, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.sin(Math.PI * (x + .5) / w) ** 2.2, v = (1 - y / h) ** 1.5 * Math.min(1, y / 24 + .5), i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * u * v; } g.putImageData(im, 0, 0); });
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: beam, color: L.rays, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.i = i; beams.push(m); scene.add(m); }
    const dot = paint(64, 64, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, '#fff'); q.addColorStop(.4, '#ffffff66'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    const N = coarse ? 70 : 130, P = new Float32Array(N * 3); for (let i = 0; i < N; i++) P.set([(R() - .5) * 14, R() * 10, -7 + R() * 9], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); motes = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color: L.rays, size: .05, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); motes.frustumCulled = false; scene.add(motes);
    const ring = paint(64, 64, (g, w) => { const c = w / 2; let q = g.createRadialGradient(c, c, 8, c, c, 30); q.addColorStop(0, '#ffffff10'); q.addColorStop(.72, '#dff6ff30'); q.addColorStop(.9, '#ffffffd0'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.beginPath(); g.arc(c, c, 30, 0, 7); g.fill(); q = g.createRadialGradient(22, 21, 0, 22, 21, 8); q.addColorStop(0, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(8, 8, 30, 30); });
    const n = 60, b = new THREE.BufferGeometry(), at = new Float32Array(n * 3).fill(-99), sz = new Float32Array(n); b.setAttribute('position', new THREE.BufferAttribute(at, 3)); b.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); const m = new THREE.PointsMaterial({ map: ring, transparent: true, depthWrite: false, opacity: .9, size: 1 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSize;').replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;'); };
    bub = new THREE.Points(b, m); bub.frustumCulled = false; bub.at = at; bub.sz = sz; bub.n = 0; bub.live = Array.from({ length: n }, () => null); scene.add(bub);
  };
  const bubble = (x, y, z, s) => { const i = bub.n++ % 60; bub.live[i] = { x, y, z, s, v: .7 + s * 5, w: R() * 6 }; };
  const bubbles = (dt, t) => { for (const s of springs) if ((s.t -= dt) < 0) { s.t = s.n > 0 ? .13 : 2.5 + R() * 3.5; s.n = s.n > 0 ? s.n - 1 : 3 + (R() * 6 | 0); bubble(s.x + (R() - .5) * .1, s.y, s.z, .05 + R() * .09); } bub.live.forEach((b, i) => { if (!b) return; b.y += b.v * dt; if (b.y > box.top) { bub.live[i] = null; bub.at[i * 3 + 1] = -99; return; } bub.at.set([b.x + Math.sin(t * 4 + b.w) * .05 + Math.sin(t * 1.3 + b.w) * .08, b.y, b.z], i * 3); bub.sz[i] = b.s * (1 + .3 * b.y / box.top); }); bub.geometry.attributes.position.needsUpdate = bub.geometry.attributes.aSize.needsUpdate = true; };

  // ---- food ----
  const food = [], crumb = new THREE.IcosahedronGeometry(.055, 0), crumbM = new THREE.MeshStandardMaterial({ color: 0xe07a2c, roughness: .7 });
  const drop = (x, coin) => { if (food.length > 40) return; const m = new THREE.Mesh(crumb, crumbM), p = m.position; p.set((x - .5) * 2 * box.w, box.top - .2, -.2 + R() * .9); m.scale.set(1, .55, 1.2); scene.add(m); food.push({ m, p, v: .34 + R() * .22, w: R() * 9, age: 0, coin }); };
  const gone = (x, f) => { scene.remove(x.m); food.splice(food.indexOf(x), 1); if (f) { const q = f.o.position.clone().project(camera); onEat({ id: f.id, coin: x.coin, x: (q.x + 1) / 2, y: (1 - q.y) / 2 }); bubble(f.p.x, f.p.y, f.p.z + .3, .05); } };

  // ---- things you put in it ----
  const placed = {}; let floats = [];
  const where = (o, x) => { const g = o.g, c = o.c; g.position.x = (x - .5) * 2 * box.w * (c.back ? .8 : 1); if (c.float != null) { g.position.set(g.position.x * .9, box.top - (1 - c.float) * c.size * g.high, -1.7); return; } g.position.z = o.z; g.position.y = ground(g.position.x, o.z) - (c.sink || 0) * c.size + (c.flat ? 0 : 0); const s = springs.find(q => q.o === o); if (s) { s.x = g.position.x + .1; s.z = o.z; s.y = g.position.y + g.high * c.size * .8; } };
  const things = async list => {
    for (const id of Object.keys(placed)) if (!list.some(t => t.id === id)) { scene.remove(placed[id].g); springs.splice(0, springs.length, ...springs.filter(s => s.o !== placed[id])); delete placed[id]; } let i = 0;
    await Promise.all(list.map(async t => { const n = i++; if (placed[t.id]) { where(placed[t.id], t.x); return; } const c = ORNAMENTS[t.id]; if (!c) return; const m = await stuff(t.id, { k: .85 }); if (t.id === 'boots') m.remove(m.children[0]); const g = new THREE.Group(), z = c.back ? -3.1 : [-.1, -1.15, .55, -.7][n % 4]; g.high = m.size[1]; m.scale.setScalar(c.size); if (c.stand) { m.rotation.x = Math.PI / 2 - .12; m.position.y = c.size * .5; } if (c.flat) m.rotation.x = .9; const [a, , b] = c.tilt || [0, 0, 0]; g.rotation.set(a, c.turn || 0, b); g.add(m); g.traverse(o => { o.thing = t.id; }); const o = placed[t.id] = { g, c, z, id: t.id };
      if (c.lit) { const l = new THREE.PointLight(0xffb45a, 5, 4.5, 1.6); l.position.set(0, c.size * .42, .3); g.add(l); o.lamp = l; } if (c.bubbles) springs.push({ o, x: 0, y: 0, z, t: R() * 3, n: 0 }); where(o, t.x); scene.add(g); })); floats = Object.values(placed).filter(o => o.c.float != null);
  };
  // slide a thing along; a tap on open water drops a crumb
  const ray = new THREE.Raycaster(), at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }; let held = null;
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e); ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera); const hit = ray.intersectObjects(Object.values(placed).map(o => o.g), true)[0]; if (hit) { held = { o: placed[hit.object.thing], x }; held.from = held.o.g.position.x; cv.setPointerCapture?.(e.pointerId); } else drop(x); });
  cv.addEventListener('pointermove', e => { if (!held) return; const [x] = at(e), deep = (camera.position.z - held.o.g.position.z) / camera.position.z; held.now = clamp((held.from + (x - held.x) * 2 * box.view * deep) / (2 * box.w) + .5, .03, .97); where(held.o, held.now); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { if (held?.now != null) onMove(held.o.id, held.now); held = null; });

  // ---- size, and a budget of pixels that shrinks when frames come slow ----
  let W = 1, H = 1, budget = 1.9e6, ft = 0, fn = 0, skip = 30;
  const frame = () => { const a = W / H, high = Math.max(4.3, 5.4 / a), t = Math.tan(THREE.MathUtils.degToRad(20)), d = high / 2 / t; camera.aspect = a; camera.position.set(0, high * .345, d); camera.lookAt(0, high * .345, -4); camera.updateProjectionMatrix(); box.view = high * a / 2; box.w = Math.min(box.view * .96, 5.2); box.h = high * .7; box.top = camera.position.y + t * (d + 1.7) * .9; const s = sun.shadow.camera, r = Math.max(box.w * 1.6, 5); s.left = -r; s.right = r; s.top = high * .8 + 3; s.bottom = -5; s.near = 1; s.far = 34; s.updateProjectionMatrix(); return { high, t, d }; };
  const size = () => { W = Math.max(1, wrap.clientWidth); H = Math.max(1, wrap.clientHeight); const pr = Math.min(2, devicePixelRatio || 1, Math.sqrt(budget / (W * H))); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); const { high, t, d } = frame(); if (sky) { const q = (d + 17) * t * 2; sky.scale.set(q * camera.aspect * 1.05, q * 1.02, 1); sky.position.y = camera.position.y; beams.forEach((m, i) => { m.scale.set(.7 + (i * .37 % 1) * 1.5, high * 1.25, 1); m.position.set(mix(-1, 1, (i * .29 + .1) % 1) * box.w * 1.1, camera.position.y + high * .16, -1 - (i * .53 % 1) * 6); }); } if (bub) bub.material.size = 1; };
  size(); water(); size(); floor(); weed(); const ready = scenery(), ro = new ResizeObserver(size); ro.observe(wrap);

  let clock = 0; const step = dt => {
    clock += dt; uT.value = clock; for (let i = food.length; i--;) { const x = food[i]; x.age += dt; const g = ground(x.p.x, x.p.z) + .03; if (x.p.y > g) { x.p.y -= x.v * (x.p.y > box.h * .72 ? 4 : 1) * dt; x.p.x += Math.sin(clock * 2 + x.w) * .12 * dt; x.m.rotation.set(clock + x.w, x.w, clock * .7); } if (x.age > 26) gone(x); }
    for (const f of school) swim(f, dt, clock); bubbles(dt, clock); const P = motes.geometry.attributes.position; for (let i = 0; i < P.count; i++) { P.setY(i, (P.getY(i) - dt * .05 + 10) % 10); P.setX(i, P.getX(i) + Math.sin(clock * .3 + i) * dt * .05); } P.needsUpdate = true;
    for (const m of beams) { m.rotation.z = -.3 + Math.sin(clock * .13 + m.i) * .05; m.material.opacity = .16 + .1 * Math.sin(clock * .4 + m.i * 1.9); } for (const o of floats) { o.g.rotation.z = Math.sin(clock * .9 + o.z) * .1; o.g.position.y = box.top - (1 - o.c.float) * o.c.size * o.g.high + Math.sin(clock * 1.2) * .06; } for (const o of Object.values(placed)) if (o.lamp) o.lamp.intensity = 5 + Math.sin(clock * 7) * .5 + Math.sin(clock * 11.3) * .4;
    renderer.render(scene, camera);
  };
  let raf = 0, was = 0; const loop = now => { raf = requestAnimationFrame(loop); if (!cv.isConnected) { stop(); return; } const real = (now - was) / 1000; was = now; step(Math.min(.05, real)); if (skip > 0) { skip--; return; } if (real > .2) return; ft += real; if (++fn < 40) return; const avg = ft / fn; ft = fn = 0; if (avg > 1 / 40 && budget > 4e5) { budget *= .72; skip = 20; size(); } };
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); }); texs.forEach(t => t.dispose()); scene.environment?.dispose(); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); };
  const pictures = () => new Promise(ok => { const look = () => coming ? setTimeout(look, 60) : ok(); look(); });   // every picture asked for so far has arrived
  return { addFish, things, drop, step, ready, pictures, school, start() { was = performance.now(); raf = requestAnimationFrame(loop); }, stop };
}
