// Dash Run in 3D (three.js). The rules are the same as the flat version (dashrun-core.js); this file only draws:
// the track, walls and sky (ElevenLabs textures), free CC0 models (Quaternius: runner, mech boss, props, coins), and
// the temple golem (our own, modelled and animated in Blender), and things built in code (attacks, trains, barriers). World: x across, y up, -z ahead.
import * as THREE from '../../vendor/three.min.js';
import { asset } from '../assets.js';
import { LANE_W, SEG, worldAt, speedAt } from './dashrun-core.js';
import { makeRig, poseRunner, tiltOf, bobOf } from './dashrun-rig.js';

const MODELS = ['runner', 'robot', 'golem', 'rock1', 'rock2', 'rock4', 'rock5', 'rock6', 'coin', 'boots', 'gem', 'star', 'log', 'fire', 'column', 'column-broken',
  'palm1', 'palm3', 'statue', 'torch', 'bush', 'plant', 'bin', 'ac', 'tank', 'streetlight', 'traffic', 'lamp', 'crate'];
const ROAD = 3.3, WALL_X = 4.6, WALL_H = 4.6, BOSS_Z = +new URLSearchParams(location.search).get('drboss') || 34, FAR = 120, VIEW = 150;
const SKY = { temple: 0xf3c48e, metro: 0xd9907a }, WALK = { temple: 0x4d4a2b, metro: 0x3e3a3a };
const PROPS = { temple: ['palm1', 'column-broken', 'palm3', 'statue', 'torch', 'bush', 'palm1', 'plant'], metro: ['streetlight', 'tank', 'lamp', 'ac', 'traffic', 'bin', 'streetlight', 'ac'] };
const PROP_H = { palm1: 6, palm3: 5.2, 'column-broken': 1.6, statue: 4.2, torch: 2.3, bush: 1.2, plant: 0.6, streetlight: 5.2, tank: 1.3, lamp: 4.4, ac: 1.5, traffic: 4.2, bin: 1.4 };

const tex = (url, repeat) => new Promise(res => new THREE.TextureLoader().load(asset(url), t => { t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; res(t); }, undefined, () => res(null)));
// stripes for barriers, drawn once
function stripeTex(a, b, n = 6) { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'); for (let i = 0; i < n * 2; i++) { g.fillStyle = i % 2 ? b : a; g.beginPath(); const w = 128 / n / 2; g.moveTo(i * w, 0); g.lineTo(i * w + w, 0); g.lineTo(i * w + w - 8, 16); g.lineTo(i * w - 8, 16); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function trainTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d7dde5'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#1d4ed8'; g.fillRect(0, 86, 512, 14); g.fillStyle = '#facc15'; g.fillRect(0, 102, 512, 4);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#1f2937'; g.fillRect(14 + i * 84, 26, 60, 44); g.fillStyle = '#93c5fd55'; g.fillRect(16 + i * 84, 28, 26, 40); }
  g.fillStyle = '#64748b'; g.fillRect(0, 0, 512, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function make3D(wrap, { coarse }) {
  // only where WebGL works; otherwise the caller keeps drawing the flat version
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return null;
  const renderer = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.25));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = 'bf-cv dr-gl'; wrap.prepend(cv);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  scene.fog = new THREE.Fog(SKY.temple, 50, FAR + 10);
  const hemi = new THREE.HemisphereLight(0xfff2dd, 0x4a3f2a, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 30, bottom: -30, near: 1, far: 80 }); sun.shadow.bias = -0.0006; scene.add(sun, sun.target);

  // ---- load everything ----
  const loader = new THREE.GLTFLoader(), M = {};
  const [_, ...txs] = await Promise.all([
    Promise.all(MODELS.map(n => loader.loadAsync(asset(`assets/runner3d/${n}.glb`)).then(g => { M[n] = g; }))),
    tex('assets/runner/ground-temple.jpg', true), tex('assets/runner/ground-metro.jpg', true), tex('assets/runner/wall-temple.jpg', true), tex('assets/runner/wall-metro.jpg', true),
    tex('assets/runner/sky-temple.jpg'), tex('assets/runner/sky-metro.jpg')]);
  const [gT, gM, wT, wM, sT, sM] = txs, T = { ground: { temple: gT, metro: gM }, wall: { temple: wT, metro: wM }, sky: { temple: sT, metro: sM } };
  const shadows = o => o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  // a copy of a model, scaled to a height (or width), standing on y=0 and centred
  const fit = (name, { h, w, rotY = 0, skinned = false } = {}) => {
    const src = M[name].scene, m = skinned ? THREE.SkeletonUtils.clone(src) : src.clone(true);
    m.rotation.y = rotY; const g = new THREE.Group(); g.add(m); m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), k = h ? h / s.y : w / s.x;
    m.scale.multiplyScalar(k); m.position.set(-(b.min.x + s.x / 2) * k, -b.min.y * k, -(b.min.z + s.z / 2) * k); shadows(g); return g;
  };

  // ---- the track: road, walkways and walls for each world, sized every frame to the stretch that world covers ----
  const strips = {};
  for (const w of ['temple', 'metro']) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROAD, 1), new THREE.MeshLambertMaterial({ map: T.ground[w]?.clone() }));
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true; if (road.material.map) road.material.map.needsUpdate = true;
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALL_X, 1), new THREE.MeshLambertMaterial({ color: WALK[w] })); walk.rotation.x = -Math.PI / 2; walk.position.y = -0.02; walk.receiveShadow = true;
    const wallMat = new THREE.MeshLambertMaterial({ map: T.wall[w]?.clone(), color: 0xcccccc }); if (wallMat.map) wallMat.map.needsUpdate = true;
    const walls = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, WALL_H), wallMat); m.rotation.y = -sd * Math.PI / 2; m.position.set(sd * WALL_X, WALL_H / 2, 0); m.receiveShadow = true; return m; });
    const cap = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 1), new THREE.MeshLambertMaterial({ color: w === 'temple' ? 0x6b6a4c : 0x7a3b2e })); m.position.set(sd * (WALL_X + 0.15), WALL_H + 0.15, 0); return m; });
    scene.add(road, walk, ...walls, ...cap); strips[w] = { road, walk, walls, cap, wallMat };
  }
  const placeStrip = (w, a, b) => {
    const s = strips[w], on = b > a + 0.01; for (const m of [s.road, s.walk, ...s.walls, ...s.cap]) m.visible = on; if (!on) return;
    const len = b - a, mid = -(a + len / 2);
    s.road.scale.y = len; s.road.position.z = mid; s.walk.scale.y = len; s.walk.position.z = mid;
    const rm = s.road.material.map; if (rm) { const tl = 2 * ROAD * rm.image.height / rm.image.width; rm.repeat.set(1, len / tl); rm.offset.set(0, (a / tl) % 1); }
    for (const m of s.walls) { m.scale.x = len; m.position.z = mid; } for (const m of s.cap) { m.scale.z = len; m.position.z = mid; }
    const wm = s.wallMat.map; if (wm) { const tw = WALL_H * wm.image.width / wm.image.height; wm.repeat.set(len / tw, 1); wm.offset.set((a / tw) % 1, 0); }
  };
  // sky: two big pictures far ahead, crossfaded
  const skies = {};
  for (const w of ['temple', 'metro']) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.sky[w], fog: false, transparent: true, depthWrite: false })); m.renderOrder = -1; scene.add(m); skies[w] = m; }

  // ---- things built in code ----
  const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const glow = color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const stoneMat = new THREE.MeshLambertMaterial({ map: T.wall.temple, color: 0xbfbfa8 });
  const stripeRW = stripeTex('#ef4444', '#f8fafc'), stripeYK = stripeTex('#facc15', '#111827'), trainSide = trainTex();
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; };
  const build = {
    log: () => fit('log', { w: 2.2, rotY: Math.PI / 2 }),
    fire: () => { const g = new THREE.Group(), trough = box(2.2, 0.45, 0.9, stoneMat); trough.position.y = 0.22; g.add(trough);
      for (const x of [-0.6, 0.6]) { const f = fit('fire', { h: 0.7 }); f.position.set(x, 0.35, 0); g.add(f); }
      const fl = []; for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1, 6), glow(i % 2 ? 0xff7a1a : 0xffc24a)); c.position.set(-0.85 + i * 0.42, 0.9, 0); g.add(c); fl.push(c); }
      g.userData.flames = fl; return g; },
    beam: () => { const g = new THREE.Group(); for (const x of [-0.95, 0.95]) { const c = fit('column', { h: 1.9 }); c.scale.x *= 0.22; c.scale.z *= 0.22; c.position.x = x; g.add(c); }
      const l = box(2.5, 0.55, 0.7, stoneMat); l.position.y = 1.55; g.add(l); return g; },
    block: () => { const g = fit('rock1', { h: 2.7 }); g.scale.x *= 1.05; return g; },
    hurdle: () => { const g = new THREE.Group(); for (const x of [-0.95, 0.95]) { const p = box(0.1, 0.85, 0.1, mat(0x9ca3af)); p.position.set(x, 0.42, 0); g.add(p); const f = box(0.5, 0.06, 0.25, mat(0x6b7280)); f.position.set(x, 0.03, 0); g.add(f); }
      const bar = box(2.1, 0.26, 0.08, new THREE.MeshLambertMaterial({ map: stripeRW })); bar.position.y = 0.72; g.add(bar); return g; },
    sign: () => { const g = new THREE.Group(); for (const x of [-1, 1]) { const p = box(0.12, 2.2, 0.12, mat(0x4b5563)); p.position.set(x, 1.1, 0); g.add(p); }
      const bar = box(2.2, 0.4, 0.1, new THREE.MeshLambertMaterial({ map: stripeYK })); bar.position.y = 1.55; g.add(bar); return g; },
    bin: () => { const g = new THREE.Group(), b = box(1.9, 1.35, 1.2, mat(0x166534)); b.position.y = 0.72; g.add(b); const lid = box(2.0, 0.12, 1.3, mat(0x14532d)); lid.position.y = 1.45; lid.rotation.x = -0.12; g.add(lid);
      for (const x of [-0.75, 0.75]) { const w = box(0.18, 0.18, 0.18, mat(0x111827)); w.position.set(x, 0.09, 0.45); g.add(w); } return g; },
    train: len => { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.1, len), [mat(0xd7dde5, { map: trainSide }), mat(0xd7dde5, { map: trainSide }), mat(0x9aa4b2), mat(0x111827), mat(0xe2e8f0), mat(0xe2e8f0)]);
      body.position.set(0, 1.75, -len / 2); body.castShadow = body.receiveShadow = true; g.add(body);
      const front = box(2.3, 1.3, 0.08, mat(0x0f172a)); front.position.set(0, 2.35, 0.01); g.add(front);
      for (const x of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: 0xfff7cc })); l.position.set(x, 0.85, 0.02); g.add(l); }
      const skirt = box(2.3, 0.35, len, mat(0x1f2937)); skirt.position.set(0, 0.18, -len / 2); g.add(skirt); return g; },
    magnet: () => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16, Math.PI), mat(0xdc2626)); r.rotation.z = Math.PI; r.position.y = 0.1; g.add(r);
      for (const x of [-0.32, 0.32]) { const t = box(0.24, 0.3, 0.24, mat(0xe5e7eb)); t.position.set(x, 0.25, 0); g.add(t); } return g; },
    shield: () => { const g = new THREE.Group(), s = fit('star', { h: 0.6 }); s.position.y = -0.3; g.add(s); const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, depthWrite: false })); g.add(b); return g; },
    boots: () => { const g = fit('boots', { h: 0.6 }); g.position.y = -0.3; const o = new THREE.Group(); o.add(g); return o; },
    x2: () => { const g = fit('gem', { h: 0.8 }); g.position.y = -0.4; const o = new THREE.Group(); o.add(g); return o; },
    coin: () => { const g = fit('coin', { h: 0.6 }); g.position.y = -0.3; const o = new THREE.Group(); o.add(g); return o; },
    boulder: () => fit('rock4', { h: 2.4 }), rock: () => fit('rock2', { h: 2.1 }), crate: () => fit('crate', { h: 1.9 }),
    wave: color => { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 0.35), glow(color)); core.position.y = 0.32; g.add(core);
      const halo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 0.9), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.y = 0.4; g.add(halo); return g; },
    laser: () => { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), glow(0xffffff)); core.position.y = 1.25; g.add(core);
      const halo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.y = 1.25; g.add(halo); return g; },
    marker: () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.2), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.45, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; return m; },
  };

  // bosses stand out of the haze, a little brighter than the scenery
  const noFog = (o, bright) => o.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.fog = false; if (c.material.color && bright) c.material.color.multiplyScalar(bright); } });
  // the temple golem: every move is a clip, and each attack is timed so the blow lands when the rules let the attack go
  const HITS = { slam: ['G_Slam', 15 / 30, 0.25], boulder: ['G_Throw', 12 / 30, 0.2], rock: ['G_Call', 12 / 30, 0.12] };   // clip, when it hits, how far into the warning that is
  function makeGolem() {
    const m = fit('golem', { h: 12.6, skinned: true }), inner = m.children[0], mixer = new THREE.AnimationMixer(inner), act = {}; let hand = null;
    inner.traverse(c => { if (c.isSkinnedMesh) c.frustumCulled = false; if (c.isBone && /^fingers\.?R$/.test(c.name)) hand = c; });
    for (const c of M.golem.animations) { const a = mixer.clipAction(c); a.play(); a.weight = c.name === 'G_Walk' ? 1 : 0; if (c.name !== 'G_Walk') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.paused = true; } act[c.name] = a; }
    const held = fit('rock1', { w: 1.9 }), g = new THREE.Group(); g.add(m, held); held.visible = false; noFog(g, 0.8); g.userData = { mixer, act, hand, held, m, at: new THREE.Vector3(), shook: -1 }; return g;
  }
  function poseGolem(g, name, time, dt, speed) {
    const u = g.userData; for (const [n, a] of Object.entries(u.act)) { const k = n === name ? 1 : 0; a.weight += (k - a.weight) * Math.min(1, dt * (n === 'G_Walk' ? 9 : 16)); a.enabled = true; if (n !== 'G_Walk') { a.paused = true; if (k) a.time = Math.max(0, Math.min(a.getClip().duration - 1e-3, time)); } }
    const t = Object.values(u.act).reduce((q, a) => q + a.weight, 0) || 1; for (const a of Object.values(u.act)) { a.weight /= t; a.setEffectiveWeight(a.weight); } u.act.G_Walk.timeScale = speed; u.mixer.update(dt);
    if (u.hand) { g.updateMatrixWorld(true); u.hand.getWorldPosition(u.at); }
  }
  // the security robot: the mech model with its own clips
  function makeRobot() {
    const m = fit('robot', { h: 13, skinned: true }), inner = m.children[0];
    const mixer = new THREE.AnimationMixer(inner), clips = Object.fromEntries(M.robot.animations.map(a => [a.name, a]));
    const play = (name, loop = true, fade = 0.25) => { const a = mixer.clipAction(clips[name]); if (m.userData.cur === a) return a; a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = !loop; a.fadeIn(fade).play(); m.userData.cur?.fadeOut(fade); m.userData.cur = a; return a; };
    m.userData = { mixer, play, cur: null }; play('Walk'); noFog(m, 1.1); return m;
  }

  // ---- the runner and ghosts ----
  const makeRunner = ghost => {
    const g = fit('runner', { h: 1.8, skinned: true }), inner = g.children[0];
    inner.rotation.order = 'YXZ'; const holder = new THREE.Group(); holder.add(g); holder.rotation.y = Math.PI; holder.rotation.order = 'YXZ';
    if (ghost) g.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = 0.42; c.castShadow = false; } });
    const rig = makeRig(THREE, inner); scene.add(holder);
    return { holder, rig, ph: Math.random() * 6 };
  };
  const me = makeRunner(false), ghosts = new Map();
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })); blob.rotation.x = -Math.PI / 2; scene.add(blob);
  const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(shieldBubble);

  // ---- what's on the course ----
  const live = new Map(), props = new Map(), bosses = new Map();
  const objFor = o => {
    if (o.type === 'coin') return build.coin();
    if (o.type === 'power') return build[o.kind]();
    if (o.boss != null) { const g = new THREE.Group(), mk = build.marker(); g.add(mk); g.userData.marker = mk;
      const p = o.kind === 'slam' ? build.wave(0xff8a1a) : o.kind === 'zap' ? build.wave(0x38bdf8) : o.kind === 'laser' ? build.laser() : build[o.kind] ? build[o.kind]() : build.boulder();
      g.add(p); g.userData.proj = p; return g; }
    if (o.kind === 'train') return build.train(o.len);
    return (build[o.kind] || build.block)();
  };
  const sync = (map, keys, make) => { for (const [k, m] of map) if (!keys.has(k)) { scene.remove(m); map.delete(k); } for (const k of keys) if (!map.has(k)) { const m = make(k); if (m) { scene.add(m); map.set(k, m); } } };

  let W = 1, H = 1, shakeT = 0;
  const resize = () => { W = Math.max(1, wrap.clientWidth); H = Math.max(1, wrap.clientHeight); renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 72 : 58; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const v3 = new THREE.Vector3();
  const project = (x, y, z) => { v3.set(x, y, -z).project(camera); return v3.z > 1 ? null : [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };

  let camX = 0, last = performance.now(), skyMix = 0, frames = 0, slowT = 0, low = false;
  // slower devices: after a few seconds of long frames, drop shadows and render fewer pixels
  const watch = dt => { if (low) return; frames++; if (frames < 30) return; slowT = slowT * 0.97 + (dt > 0.024 ? 0.03 : 0); if (frames > 150 && slowT > 0.5) { low = true; sun.castShadow = false; renderer.setPixelRatio(Math.min(1, devicePixelRatio || 1)); resize(); } };
  function render(s) {
    const { rn, course, rows, seat, players, now, shake, crashAt } = s, d = rn.d, dt = Math.min(0.05, (now - last) / 1000); last = now; watch(dt);
    // track pieces for the stretch in view
    const a = d - 12, b = d + VIEW;
    if (course.mode === 'mix') { const cut = Math.ceil(a / SEG) * SEG, w0 = worldAt(a, 'mix'), w1 = worldAt(b, 'mix');
      if (w0 === w1 || cut > b) { placeStrip(w0, a, b); placeStrip(w0 === 'temple' ? 'metro' : 'temple', 0, 0); } else { placeStrip(w0, a, cut); placeStrip(w1, cut, b); } }
    else { placeStrip(course.mode, a, b); placeStrip(course.mode === 'temple' ? 'metro' : 'temple', 0, 0); }
    // camera follows a little behind and above, leaning toward the runner's lane
    const portrait = W < H, camD = portrait ? 6.2 : 5.4, camH = portrait ? 3.9 : 3.1;
    camX += (rn.x * LANE_W * 0.55 - camX) * Math.min(1, dt * 6);
    shakeT += dt; bossKick = Math.max(0, bossKick - dt * 3); const sh = shake * 0.25 + bossKick * 0.13;
    camera.position.set(camX + (sh ? Math.sin(shakeT * 61) * sh : 0), camH + (sh ? Math.cos(shakeT * 47) * sh : 0), -(d - camD));
    camera.lookAt(camX * 0.6, 1.1, -(d + 14));
    // sky and light per world
    const w1 = worldAt(d + 110, course.mode), wHere = worldAt(d, course.mode); skyMix += ((w1 === 'metro' ? 1 : 0) - skyMix) * Math.min(1, dt * 1.2);
    const dist = 260, tanH = Math.tan(camera.fov * Math.PI / 360), hf = 0.7;   // hf: how far down the picture its horizon is
    for (const [w, m] of Object.entries(skies)) {
      const img = m.material.map?.image, ar = img ? img.width / img.height : 1.78;
      let hh = dist * tanH * 1.25 / hf; if (hh * ar < dist * tanH * camera.aspect * 2.3) hh = dist * tanH * camera.aspect * 2.3 / ar;
      m.scale.set(hh * ar, hh, 1); m.position.set(camera.position.x * 0.9, camH - 6 + hh * (hf - 0.5), camera.position.z - dist);
      m.material.opacity = w === 'metro' ? skyMix : 1 - skyMix; m.visible = m.material.opacity > 0.01;
    }
    const fogC = new THREE.Color(SKY.temple).lerp(new THREE.Color(SKY.metro), skyMix); scene.fog.color.copy(fogC); renderer.setClearColor(fogC);
    hemi.color.set(wHere === 'metro' ? 0xffd8c8 : 0xfff2dd); sun.color.set(wHere === 'metro' ? 0xffb38a : 0xfff0d0);
    sun.position.set(camX + 8, 18, -(d - 6)); sun.target.position.set(camX, 0, -(d + 14));

    // course objects
    const near = course.near(d - 8, d + FAR), keys = new Set();
    for (const o of near) { if ((o.type === 'coin' || o.type === 'power') && rn.taken.has(o.id)) continue; keys.add(o.id); }
    const byId = new Map(near.map(o => [o.id, o]));
    sync(live, keys, id => objFor(byId.get(id)));
    for (const [id, m] of live) {
      const o = byId.get(id); if (!o) continue; const x = o.lane * LANE_W;
      if (o.type === 'coin') { m.position.set(x, o.y + 0.35, -o.z); m.rotation.y = now / 260 + o.z; continue; }
      if (o.type === 'power') { m.position.set(x, o.y + 0.45 + Math.sin(now / 250) * 0.12, -o.z); m.rotation.y = now / 600; continue; }
      if (o.boss != null) { placeAttack(o, m, d, now); continue; }
      m.position.set(x, 0, -o.z);
      if (m.userData.flames) m.userData.flames.forEach((f, i) => { const k = 0.8 + 0.35 * Math.sin(now / 70 + i * 1.7); f.scale.set(1, k, 1); f.position.y = 0.55 + k * 0.45; });
    }
    // walkway props, the same every run of a seed
    const pk = new Set(), p0 = Math.floor((d - 12) / 13);
    for (let i = p0; i < p0 + Math.ceil(VIEW / 13); i++) for (const sd of [-1, 1]) { const r = (Math.imul(i * 2 + (sd > 0 ? 1 : 0), 2654435761) >>> 0) % 997; if (r % 3 === 0) continue; pk.add(`${i}:${sd}`); }
    sync(props, pk, k => { const [i, sd] = k.split(':').map(Number), z = i * 13 + (sd > 0 ? 6 : 0), w = worldAt(z, course.mode), r = (Math.imul(i * 2 + (sd > 0 ? 1 : 0), 2654435761) >>> 0) % 997, name = PROPS[w][r % PROPS[w].length];
      const m = fit(name, { h: PROP_H[name] || 2, rotY: (r % 4) * Math.PI / 2 }); m.position.set(sd * 3.95, 0, -z); if (name === 'streetlight' || name === 'lamp' || name === 'traffic') m.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; return m; });

    // the boss
    const boss = course.bossNear(d), bk = new Set();
    if (boss) { if (boss.team) { bk.add(`${boss.k}:temple`); bk.add(`${boss.k}:metro`); } else bk.add(`${boss.k}:${boss.world}`); }
    sync(bosses, bk, k => k.endsWith('metro') ? makeRobot() : makeGolem());
    for (const [k, m] of bosses) animateBoss(k, m, boss, d, now, dt);

    // me
    poseFigure(me, rn.alive ? (rn.slide > 0 ? 'slide' : rn.y > 0.12 ? 'jump' : 'run') : 'fall', rn.x * LANE_W, rn.y, d, dt * rn.speed() / 1.05, rn.alive ? 1 : Math.min(1, (now - crashAt) / 350));
    if (rn.stumble > 0) me.holder.visible = Math.floor(now / 90) % 2 === 0; else me.holder.visible = true;
    blob.position.set(rn.x * LANE_W, 0.02, -d); blob.material.opacity = 0.32 / (1 + rn.y);
    shieldBubble.visible = rn.pw.shield > 0; shieldBubble.position.set(rn.x * LANE_W, 0.95 + rn.y, -d); shieldBubble.material.opacity = 0.14 + 0.06 * Math.sin(now / 150);
    // others as ghosts, with their names for the screen to write
    const labels = [], gk = new Set();
    rows.forEach((r, i) => { if (i !== seat && r[3] && r[0] - d > -camD + 1.5 && r[0] - d < 80) gk.add(i); });
    for (const [i, gh] of ghosts) if (!gk.has(i)) { scene.remove(gh.holder); ghosts.delete(i); }
    for (const i of gk) {
      if (!ghosts.has(i)) ghosts.set(i, makeRunner(true));
      const r = rows[i], gh = ghosts.get(i); poseFigure(gh, r[6] ? 'slide' : r[5] > 0.2 ? 'jump' : 'run', r[4] * LANE_W, r[5], r[0], dt * 20, 1);
      const p = project(r[4] * LANE_W, r[5] + 2.2, r[0]); if (p) labels.push({ x: p[0], y: p[1], i, name: players[i]?.name || '' });
    }
    renderer.render(scene, camera);
    return { labels };
  }
  function poseFigure(f, mode, x, y, z, dph, k) {
    f.ph += dph; poseRunner(f.rig, f.ph, mode, k);
    const tilt = tiltOf(mode) * (mode === 'fall' ? k : 1);
    f.holder.position.set(x, y + (mode === 'run' ? bobOf(f.ph) : 0) + (mode === 'slide' ? -0.05 : 0), -z);
    f.holder.rotation.x = -tilt;   // the holder faces away from the camera, so its x tilts the other way
    f.holder.children[0].position.z = mode === 'slide' ? 0.5 : 0;
  }
  // where a boss stands and what it's doing
  function bossX(boss, d, now) { const nxt = boss.atk.find(a => a.z > d); return (nxt && nxt.lanes.length === 1 ? nxt.lanes[0] * LANE_W : 0) * 0.6 + Math.sin(now / 700) * 0.8; }
  function attackNow(boss, d) { return boss.atk.find(a => d >= a.warnZ && d < a.z + 4); }
  function animateBoss(k, m, boss, d, now, dt) {
    if (!boss) return;
    const team = boss.team, side = k.endsWith('metro') ? 1 : -1, x = bossX(boss, d, now) + (team ? side * 5.4 : 0);
    let y = 0, fall = 0;
    if (d < boss.start) y = Math.max(0, (boss.start - d) / 60) * 40;
    if (d > boss.end - 10) fall = Math.min(1, (d - boss.end + 10) / 26);
    m.position.set(x, y - fall * 3, -(d + BOSS_Z)); m.rotation.x = -fall * 1.3;
    const a = attackNow(boss, d), p = a ? (d - a.warnZ) / Math.max(1, a.z - a.warnZ) : -1, mine = a && (!team || (a.world === 'metro') === (side > 0));
    if (k.endsWith('metro')) {
      const u = m.userData; u.mixer.update(dt);
      if (fall > 0) u.play('Death', false); else if (mine && p >= 0) u.play(a.kind === 'crate' ? 'Punch' : 'Shoot', false, 0.15); else u.play('Walk');
      return;
    }
    const u = m.userData, v = speedAt(d); let name = 'G_Walk', time = 0; m.rotation.x = 0;
    if (fall > 0) { const t = (d - boss.end + 10) / v; name = 'G_Fall'; time = t * 1.15; m.position.y = -Math.max(0, t - 1.35) * 9; }
    else if (d < boss.start) name = 'G_Land';
    else {
      // the next blow, timed backwards from the moment its attack leaves
      let best = null; for (const q of boss.atk) { const c = HITS[q.kind]; if (!c || (team && (q.world === 'metro') !== (side > 0))) continue; const go = q.warnZ + (q.z - q.warnZ) * c[2], t = c[1] + (d - go) / v; if (t > 0 && t < 1.45) best = { q, c, t }; }
      if (best) { name = best.c[0]; time = best.t; if (best.q.kind === 'slam' && time > best.c[1] && u.shook !== best.q.i) { u.shook = best.q.i; bossKick = 1; } }
      else { const t = (d - boss.start) / v; if (t < 1.6) { name = 'G_Land'; time = 0.3 + t; if (u.shook === -1) { u.shook = -2; bossKick = 1.3; } } }
    }
    m.scale.setScalar(team ? 0.86 : 1); poseGolem(m, name, time, dt, 1.25); u.held.visible = name === 'G_Throw' && time > 0.1 && time < HITS.boulder[1] + 0.02; if (u.held.visible) { m.worldToLocal(v3.copy(u.at)); u.held.position.set(v3.x, v3.y - 0.2, v3.z); u.held.scale.setScalar(Math.min(1, (time - 0.1) * 8)); } golemHand = u.at;
  }
  let bossKick = 0, golemHand = null;
  function placeAttack(o, g, d, now) {
    const { marker, proj } = g.userData, x = o.lane * LANE_W, f = Math.max(0, Math.min(1, (d - o.warnZ) / Math.max(1, o.z - o.warnZ)));
    const warn = d >= o.warnZ && d < o.z + 0.5; marker.visible = warn; marker.position.set(x, 0.03, -o.z); marker.material.opacity = 0.3 + 0.25 * Math.sin(now / 70);
    g.position.set(0, 0, 0); proj.visible = d >= o.warnZ;
    const bz = d + BOSS_Z;
    if (o.kind === 'boulder') { const q = Math.max(0, (f - 0.22) / 0.78), z = bz + (o.z - bz) * q, y = q === 0 ? 7 : Math.abs(Math.sin(q * Math.PI * 2.5)) * (1 - q) * 2.2;
      const h = golemHand && q < 0.22 ? 1 - q / 0.22 : 0; proj.position.set(x + (h ? (golemHand.x - x) * h : 0), y + (h ? Math.max(0, golemHand.y - y) * h * h : 0), -z); proj.rotation.x = now / 140; proj.visible = d >= o.warnZ && f > 0.2; }
    else if (o.kind === 'rock' || o.kind === 'crate') { const fall = Math.min(1, f / 0.7); proj.position.set(x, 22 * (1 - fall) ** 1.6, -o.z); proj.rotation.set((1 - fall) * 4, (1 - fall) * 3, 0); }
    else { const q = o.kind === 'slam' ? Math.max(0, (f - 0.25) / 0.75) : f, z = bz + (o.z - bz) * q; proj.position.set(x, 0, -z); proj.visible = d >= o.warnZ && (o.kind !== 'slam' || f > 0.25);
      proj.children.forEach((c, i) => { c.material.opacity = (i ? 0.25 : 0.85) * (0.75 + 0.25 * Math.sin(now / (o.kind === 'zap' ? 25 : 60))); }); }
  }
  return { render, project, destroy() { ro.disconnect(); renderer.dispose(); cv.remove(); } };
}
