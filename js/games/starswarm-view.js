// Star Swarm drawing and controls. Snapshots arrive from the host ~30 times a second; enemies and ships glide between
// them, bullets carry on along their velocity, and your own ship follows your finger right away (the host agrees a moment later).
import { h, btn, COLORS } from '../ui.js';
import { sfx, buzz } from '../sfx.js';
import { asset } from '../assets.js';
import { fitCanvas, pacer } from '../rt.js';
import { W, H, PY0, PY1, SHIPS, SHIP_IDS, TYPE_IDS, POWERS, PERKS, MODS, SECTORS } from './starswarm.js';
import { load, save, loadout, record, shipsFor, UPGRADES, upCost, MEDALS } from './starswarm-save.js';

const ART = {};
function loadArt() {
  if (ART.ship) return;
  const names = ['ship', 'striker', 'bulwark', 'phantom', 'wing', 'squid', 'crab', 'beetle', 'saucer', 'boom', 'drone', 'turret', 'blob', 'rock', 'charger', 'sweeper', 'cloaker', 'spawner', 'queen', 'leviathan', 'overmind', ...POWERS.map(p => 'p_' + p)];
  for (const n of names) { const im = new Image(); im.src = asset(`assets/starswarm/${n}.png`); ART[n] = im; }
  for (const k of [1, 2, 3]) { const im = new Image(); im.src = asset(`assets/starswarm/bg${k}.jpg`); ART['bg' + k] = im; }
}
const ok = im => im && im.complete && im.naturalWidth > 0;
const SHIP_ART = { vanguard: 'ship', striker: 'striker', bulwark: 'bulwark', phantom: 'phantom' };
// drawn height of each enemy in playfield units
const SIZE = { squid: 58, crab: 54, beetle: 58, saucer: 70, drone: 64, turret: 74, blob: 60, mini: 34, rock: 80, charger: 64, sweeper: 66, cloaker: 62, spawner: 88, queen: 470, leviathan: 440, overmind: 430 };
const TINT = { squid: '#f472b6', crab: '#a3e635', beetle: '#fb923c', saucer: '#c084fc', drone: '#7dd3fc', turret: '#93c5fd', blob: '#5eead4', mini: '#5eead4', rock: '#cbd5e1', charger: '#f87171', sweeper: '#f472b6', cloaker: '#a78bfa', spawner: '#fbbf24', queen: '#f472b6', leviathan: '#7dd3fc', overmind: '#ef4444' };
const BOSS_NAME = { queen: 'HIVE QUEEN', leviathan: 'CRYSTAL LEVIATHAN', overmind: 'THE OVERMIND' };
const BULLET_COL = ['#f472b6', '#7dd3fc', '#f87171', '#bae6fd', '#fb923c', '#c084fc'];
const POWER_NAME = { spread: 'SPREAD', rapid: 'RAPID', laser: 'LASER', shield: 'SHIELD', homing: 'HOMING', slow: 'SLOW-MO', drone: 'WINGMAN', bomb: 'BOMB' };

// soft glowing dots, drawn once per colour
const glowCache = new Map();
function glow(col, r = 16) {
  const key = col + r; if (glowCache.has(key)) return glowCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = r * 4; const g = c.getContext('2d');
  const gr = g.createRadialGradient(r * 2, r * 2, 0, r * 2, r * 2, r * 2);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.22, col); gr.addColorStop(0.5, col + '66'); gr.addColorStop(1, col + '00');
  g.fillStyle = gr; g.fillRect(0, 0, r * 4, r * 4); glowCache.set(key, c); return c;
}

export function mountSwarm(el, ctx) {
  loadArt();
  const wrap = h('div', { class: 'ss-wrap' });
  const cv = h('canvas', { class: 'ss-cv' });
  const top = h('div', { class: 'ss-top' });
  const abBtn = h('button', { class: 'ss-ab' }, h('span', null, 'ABILITY'));
  const over = h('div', { class: 'ss-over' });
  wrap.append(cv, top, abBtn, over);
  el.append(wrap);
  const g = cv.getContext('2d');
  const resize = fitCanvas(cv, wrap, g, 2.2e6);
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const pace = pacer(30);
  let prev = null, cur = null, recvAt = 0, raf, alive = true, shots = { S: [], at: 0 };
  const seat = ctx.seat, myCol = COLORS[seat % COLORS.length];
  // field placement inside the canvas
  let FS = 1, FX = 0, FY = 0, CW = 1, CH = 1;
  const place = () => { CW = wrap.clientWidth; CH = wrap.clientHeight; FS = Math.min(CW / W, CH / H); FX = (CW - W * FS) / 2; FY = (CH - H * FS) / 2; };
  const toField = (cx, cy) => { const r = wrap.getBoundingClientRect(); return [(cx - r.left - FX) / FS, (cy - r.top - FY) / FS]; };

  // ---- controls: your ship is predicted here and the target sent to the host ----
  let pred = null, tgt = null, lastSend = 0, sentKey = '', abCount = 0, drag = null;
  const keys = new Set();
  const clampT = (x, y) => [Math.max(30, Math.min(W - 30, x)), Math.max(PY0, Math.min(PY1, y))];
  const onDown = e => {
    if (e.target.closest('button, .ss-over.on')) return;
    if (!pred) return;
    if (e.pointerType === 'mouse') { const [x, y] = toField(e.clientX, e.clientY); tgt = clampT(x, y - 30); }
    else drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: (tgt || pred)[0], py: (tgt || pred)[1] };
  };
  const onMove = e => {
    if (e.pointerType === 'mouse') { if (!pred || cur?.ph === 'hangar' || over.classList.contains('on')) return; const [x, y] = toField(e.clientX, e.clientY); tgt = clampT(x, y - 30); return; }
    if (!drag || e.pointerId !== drag.id) return;
    tgt = clampT(drag.px + (e.clientX - drag.sx) / FS * 1.35, drag.py + (e.clientY - drag.sy) / FS * 1.35);
    e.preventDefault();
  };
  const onUp = e => { if (drag && e.pointerId === drag.id) drag = null; };
  const useAbility = () => { abCount++; ctx.input({ ab: abCount }); };
  const kd = e => {
    if (['Space', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { if (!e.repeat) useAbility(); e.preventDefault(); return; }
    if (/^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); e.preventDefault(); }
  };
  const ku = e => keys.delete(e.code);
  wrap.addEventListener('pointerdown', onDown); wrap.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  abBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); useAbility(); });

  // ---- background: the sector's painting, cached at screen size, with stars streaming past ----
  let bgCache = null, bgKey = '';
  const stars = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.2 + Math.random() * 0.8 }));
  const dust = Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() }));
  const bgFor = sec => {
    const im = ART['bg' + (sec + 1)], key = sec + ':' + cv.width + 'x' + cv.height;
    if (bgKey === key && bgCache) return bgCache;
    if (!ok(im)) return null;
    bgCache ||= document.createElement('canvas');
    const pad = 40, w = cv.width + pad * 2, hh = cv.height + pad * 2; bgCache.width = w; bgCache.height = hh;
    const c = bgCache.getContext('2d'), sc = Math.max(w / im.naturalWidth, hh / im.naturalHeight);
    c.drawImage(im, (w - im.naturalWidth * sc) / 2, (hh - im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
    bgKey = key; return bgCache;
  };

  // ---- effects that live only on this screen ----
  const fx = [];   // {k, x, y, t, life, ...}
  let shake = 0, flash = 0, flashCol = '#fff', banner = null, lastPop = 0;
  const addFx = o => { if (fx.length < 260) fx.push({ t: 0, ...o }); };
  const handleEvents = evs => {
    for (const e of evs || []) {
      const k = e[0];
      if (k === 'x') {
        const s = e[3], tint = TINT[TYPE_IDS[e[4]]] || '#fff';
        addFx({ k: 'boom', x: e[1], y: e[2], r: [0, 46, 78, 130][s], life: 0.45 + s * 0.08 });
        for (let i = 0; i < 6 + s * 4; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 260 * s; addFx({ k: 'spark', x: e[1], y: e[2], vx: Math.cos(a) * v, vy: Math.sin(a) * v, col: i % 3 ? tint : '#fff7cc', life: 0.35 + Math.random() * 0.3 }); }
        if (s >= 3) { sfx('boom'); shake = Math.max(shake, 0.25); } else if (performance.now() - lastPop > 70) { lastPop = performance.now(); sfx('pop'); }
      } else if (k === 'X') {
        for (let i = 0; i < 14; i++) setTimeout(() => { if (alive) { addFx({ k: 'boom', x: e[1] - 180 + Math.random() * 360, y: e[2] - 160 + Math.random() * 320, r: 90 + Math.random() * 90, life: 0.6 }); if (i % 4 === 0) sfx('boom', true); } }, i * 90);
        flash = 1; flashCol = '#fff'; shake = 1.2; buzz([60, 40, 200]);
      } else if (k === 'h') addFx({ k: 'hit', x: e[1], y: e[2], life: 0.14 });
      else if (k === 'k') addFx({ k: 'txt', x: e[1], y: e[2], txt: '+' + e[3].toLocaleString(), col: COLORS[e[4] % COLORS.length], life: 0.9, big: e[3] >= 1000 });
      else if (k === 'p') { addFx({ k: 'ring', x: e[3], y: e[4], col: '#fff', r: 60, life: 0.35 }); addFx({ k: 'txt', x: e[3], y: e[4] - 30, txt: POWER_NAME[POWERS[e[2]]], col: '#fde68a', life: 0.9, big: true }); if (e[1] === seat) { sfx('power'); buzz(25); } }
      else if (k === 'd') { addFx({ k: 'boom', x: e[2], y: e[3], r: 120, life: 0.7 }); sfx('boom', e[1] === seat); if (e[1] === seat) { buzz([80, 40, 160]); shake = 0.6; flash = 0.6; flashCol = '#ef4444'; } }
      else if (k === 's') { const p = cur?.P[e[1]]; if (p) addFx({ k: 'ring', x: p[0], y: p[1], col: '#67e8f9', r: 70, life: 0.4 }); if (e[1] === seat) { sfx('bad'); buzz(50); } }
      else if (k === 'a') {
        const ab = SHIPS[SHIP_IDS[e[2]]].ab;
        if (ab === 'nova') { addFx({ k: 'nova', x: e[3], y: e[4], life: 0.7 }); flash = 0.5; flashCol = '#a5f3fc'; shake = 0.4; sfx('boom', true); }
        else sfx('zap');
        addFx({ k: 'txt', x: e[3], y: e[4] - 70, txt: SHIPS[SHIP_IDS[e[2]]].abName.toUpperCase() + '!', col: '#fef08a', life: 1, big: true });
      } else if (k === 'c') { if (Math.random() < 0.4) addFx({ k: 'hit', x: e[1], y: e[2], life: 0.2, col: '#a5f3fc' }); }
      else if (k === 'w') { flash = Math.max(flash, 0.4); flashCol = '#fef3c7'; }
      else if (k === 'bp') { flash = 0.5; flashCol = '#ef4444'; shake = 0.5; banner = { txt: cur?.boss?.[0] === TYPE_IDS.indexOf('overmind') ? (e[1] === 2 ? 'SHELL CRACKED!' : 'IT\'S ANGRY') : 'ENRAGED!', t: 1.6 }; sfx('alarm'); }
      else if (k === 'nohit') { const p = cur?.P[e[1]]; if (p) addFx({ k: 'txt', x: p[0], y: p[1] - 90, txt: 'NO-HIT BONUS +1000', col: '#a7f3d0', life: 1.6, big: true }); if (e[1] === seat) sfx('taskdone'); }
    }
  };

  // ---- drawing ----
  const sprite = (n, x, y, hgt, rot = 0, alpha = 1) => {
    const im = ART[n]; if (!ok(im)) return;
    const w = im.naturalWidth * hgt / im.naturalHeight;
    if (alpha !== 1) g.globalAlpha = alpha;
    if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -w / 2, -hgt / 2, w, hgt); g.restore(); }
    else g.drawImage(im, x - w / 2, y - hgt / 2, w, hgt);
    if (alpha !== 1) g.globalAlpha = 1;
  };
  const flashSprite = (n, x, y, hgt, rot) => { g.globalCompositeOperation = 'lighter'; sprite(n, x, y, hgt, rot, 0.55); g.globalCompositeOperation = 'source-over'; };
  let lastT = performance.now(), clock = 0;
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!cur) return;
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; clock += dt;
    if (cv.width < 2 || cv.height < 2) return;
    place();
    const t = pace.t(), age = Math.min(0.1, (now - recvAt) / 1000) * (cur.sl ? 0.45 : 1);
    const dpx = cv.width / CW;
    // own ship prediction toward the target
    const me = cur.P[seat], meAlive = me && me[3];
    if (meAlive) {
      if (!pred || Math.hypot(pred[0] - me[0], pred[1] - me[1]) > 160) pred = [me[0], me[1]];
      let kx = 0, ky = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) kx--; if (keys.has('ArrowRight') || keys.has('KeyD')) kx++;
      if (keys.has('ArrowUp') || keys.has('KeyW')) ky--; if (keys.has('ArrowDown') || keys.has('KeyS')) ky++;
      if (kx || ky) tgt = clampT(pred[0] + kx * 160, pred[1] + ky * 160);
      if (tgt) {
        const sp = (SHIPS[cur.me?.ship]?.speed || 900) * (1 + 0.15 * (cur.me?.perks?.speed || 0)) * (cur.me?.ship === 'phantom' && cur.me?.ab ? 1.4 : 1) * dt;
        const dx = tgt[0] - pred[0], dy = tgt[1] - pred[1], d = Math.hypot(dx, dy);
        if (d <= sp) pred = [...tgt]; else pred = [pred[0] + dx / d * sp, pred[1] + dy / d * sp];
        const key = Math.round(tgt[0]) + ',' + Math.round(tgt[1]);
        if (key !== sentKey && now - lastSend > 33) { sentKey = key; lastSend = now; ctx.input({ x: Math.round(tgt[0]) / W, y: Math.round(tgt[1]) / H }); }
      }
    } else pred = null;

    g.setTransform(1, 0, 0, 1, 0, 0);
    // background
    const bg = bgFor(cur.sec);
    if (bg) g.drawImage(bg, -40 + Math.sin(clock * 0.07) * 30, -40 + Math.cos(clock * 0.05) * 30);
    else { g.fillStyle = '#05060c'; g.fillRect(0, 0, cv.width, cv.height); }
    shake = Math.max(0, shake - dt, cur.sh || 0); flash = Math.max(0, flash - dt * 2.2);
    const sx = shake ? (Math.random() - 0.5) * shake * 16 : 0, sy = shake ? (Math.random() - 0.5) * shake * 16 : 0;
    g.setTransform(dpx * FS, 0, 0, dpx * FS, dpx * (FX + sx), dpx * (FY + sy));
    // outside the field: darken; the field gets a faint frame
    g.fillStyle = '#0008';
    if (FX > 1) { g.fillRect(-FX / FS - 20, -40, FX / FS + 20, H + 80); g.fillRect(W, -40, FX / FS + 20, H + 80); }
    g.strokeStyle = '#ffffff14'; g.lineWidth = 2; g.strokeRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(-2, -60, W + 4, H + 62); g.clip();
    // stars and sector particles
    const warp = cur.ph === 'intro' ? 6 : 1, slow = cur.sl ? 0.4 : 1;
    for (const s of stars) { s.y += s.z * 90 * dt * warp * slow; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } g.fillStyle = `rgba(255,255,255,${0.25 + s.z * 0.6})`; const L = warp > 1 ? s.z * 40 : 0; g.fillRect(s.x, s.y - L, s.z * 2.4, s.z * 2.4 + L); }
    for (const p of dust) {
      if (cur.sec === 1) { p.y += (30 + p.s * 50) * dt; p.x += Math.sin(clock + p.s * 9) * 12 * dt; if (p.y > H) { p.y = -5; p.x = Math.random() * W; } g.fillStyle = `rgba(224,242,254,${0.3 + p.s * 0.4})`; g.beginPath(); g.arc(p.x, p.y, 1.2 + p.s * 2, 0, 6.28); g.fill(); }
      else if (cur.sec === 2) { p.y -= (20 + p.s * 40) * dt; if (p.y < 0) { p.y = H; p.x = Math.random() * W; } g.fillStyle = `rgba(251,146,60,${0.25 + p.s * 0.5})`; g.fillRect(p.x, p.y, 2 + p.s * 2, 2 + p.s * 2); }
    }
    if (cur.sl) { g.fillStyle = 'rgba(139,92,246,0.10)'; g.fillRect(0, 0, W, H); }
    // beams (under everything else)
    const Z = cur.Z;
    for (let i = 0; i < Z.length; i += 6) {
      const x = Z[i], y = Z[i + 1], w = Z[i + 2], on = Z[i + 3], ang = Z[i + 4], left = Z[i + 5] / 10;
      g.save(); g.translate(x, y); if (ang !== -999) g.rotate(ang / 100 - Math.PI / 2);
      if (!on) { const p = 0.35 + 0.35 * Math.sin(clock * 30); g.fillStyle = `rgba(248,113,113,${p * 0.35})`; g.fillRect(-w / 2, 0, w, 1700); g.strokeStyle = `rgba(254,202,202,${p})`; g.setLineDash([16, 12]); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 1700); g.stroke(); g.setLineDash([]); }
      else { const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, 'rgba(244,63,94,0)'); gr.addColorStop(0.3, 'rgba(244,63,94,0.75)'); gr.addColorStop(0.5, '#fff1f2'); gr.addColorStop(0.7, 'rgba(244,63,94,0.75)'); gr.addColorStop(1, 'rgba(244,63,94,0)'); g.fillStyle = gr; g.fillRect(-w, 0, w * 2, 1700); }
      g.restore();
    }
    // boss
    if (cur.boss && !cur.boss[7]) {
      const b = cur.boss, pb = prev?.boss, bx = pb ? pb[1] + (b[1] - pb[1]) * t : b[1], by = pb ? pb[2] + (b[2] - pb[2]) * t : b[2], k = TYPE_IDS[b[0]];
      const bob = Math.sin(clock * 2) * 6;
      if (b[6]) { g.globalAlpha = 0.35 + 0.2 * Math.sin(clock * 8); g.drawImage(glow('#ef4444', 60), bx - 240, by - 240, 480, 480); g.globalAlpha = 1; }
      sprite(k, bx, by + bob, SIZE[k]);
      if (b[5]) flashSprite(k, bx, by + bob, SIZE[k]);
    }
    // enemies
    const E = cur.E, pE = new Map();
    if (prev) for (let i = 0; i < prev.E.length; i += 7) pE.set(prev.E[i], i);
    for (let i = 0; i < E.length; i += 7) {
      const id = E[i], k = TYPE_IDS[E[i + 1]], fl = E[i + 5], pi = pE.get(id);
      let x = E[i + 2], y = E[i + 3];
      if (pi != null) { x = prev.E[pi + 2] + (x - prev.E[pi + 2]) * t; y = prev.E[pi + 3] + (y - prev.E[pi + 3]) * t; }
      const hgt = SIZE[k] * (fl & 4 ? 1.15 : 1), art = k === 'mini' ? 'blob' : k;
      let rot = 0;
      if (k === 'rock') rot = E[i + 6] / 10; else if ((k === 'charger') && E[i + 6]) rot = E[i + 6] / 10 - Math.PI / 2;
      if (fl & 4) { g.drawImage(glow('#fbbf24', 30), x - hgt, y - hgt, hgt * 2, hgt * 2); }
      if (fl & 2) { const p = 0.5 + 0.5 * Math.sin(clock * 40); g.globalAlpha = p; g.drawImage(glow('#ef4444', 30), x - hgt, y - hgt, hgt * 2, hgt * 2); g.globalAlpha = 1; }
      const a = fl & 1 ? 0.13 + 0.08 * Math.sin(clock * 6 + id) : 1;
      sprite(art, x, y + (k === 'rock' ? 0 : Math.sin(clock * 3 + id) * 2), hgt, rot, a);
      if (fl & 8) flashSprite(art, x, y, hgt, rot);
      if ((k === 'turret' || k === 'spawner' || k === 'saucer' || fl & 4) && E[i + 4] < 100) { g.fillStyle = '#0009'; g.fillRect(x - 26, y + hgt / 2 + 2, 52, 5); g.fillStyle = '#4ade80'; g.fillRect(x - 26, y + hgt / 2 + 2, 52 * E[i + 4] / 100, 5); }
    }
    // capsules
    const C = cur.C, pC = new Map(); if (prev) for (let i = 0; i < prev.C.length; i += 4) pC.set(prev.C[i], i);
    for (let i = 0; i < C.length; i += 4) {
      const pi = pC.get(C[i]); let x = C[i + 2], y = C[i + 3]; if (pi != null) { x = prev.C[pi + 2] + (x - prev.C[pi + 2]) * t; y = prev.C[pi + 3] + (y - prev.C[pi + 3]) * t; }
      const pulse = 1 + 0.08 * Math.sin(clock * 6 + C[i]);
      g.globalAlpha = 0.6; g.drawImage(glow('#ffffff', 20), x - 40, y - 40, 80, 80); g.globalAlpha = 1;
      sprite('p_' + POWERS[C[i + 1]], x, y, 50 * pulse);
    }
    // player shots
    const S = shots.S, sAge = Math.min(0.16, (now - shots.at) / 1000);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < S.length; i += 4) {
      const k = S[i + 3] >> 3, a = S[i + 2] / 40, v = k === 2 ? 900 : 1400, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      const x = S[i] + vx * sAge, y = S[i + 1] + vy * sAge, col = COLORS[(S[i + 3] & 7) % COLORS.length];
      if (k === 1) { g.fillStyle = '#f9a8d4'; g.fillRect(x - 4, y - 30, 8, 60); g.fillStyle = '#fff'; g.fillRect(x - 1.5, y - 30, 3, 60); continue; }
      if (k === 2) { g.drawImage(glow('#86efac', 12), x - 18, y - 18, 36, 36); continue; }
      // shot points along its flight
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
      g.fillStyle = k === 3 ? '#a5f3fc' : col; g.fillRect(-3.5, -14, 7, 28); g.fillStyle = '#fff'; g.fillRect(-1.5, -12, 3, 22);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    // enemy bullets
    const B = cur.B;
    for (let i = 0; i < B.length; i += 5) {
      const vx = B[i + 2], vy = B[i + 3], x = B[i] + vx * age, y = B[i + 1] + vy * age, k = B[i + 4], col = BULLET_COL[k];
      if (k === 3) { g.save(); g.translate(x, y); g.rotate(clock); g.fillStyle = '#bae6fdcc'; g.strokeStyle = '#f0f9ff'; g.lineWidth = 2; g.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * 6.28; g[j ? 'lineTo' : 'moveTo'](Math.cos(a) * 26, Math.sin(a) * 26); } g.closePath(); g.fill(); g.stroke(); g.restore(); continue; }
      const r = k === 5 ? 34 : k === 1 ? 22 : 24;
      if (k === 1) { g.save(); g.translate(x, y); g.rotate(Math.atan2(vy, vx)); g.drawImage(glow(col, 14), -r * 1.2, -r * 0.6, r * 2.4, r * 1.2); g.restore(); }
      else g.drawImage(glow(col, 14), x - r, y - r, r * 2, r * 2);
    }
    // ships
    const P = cur.P;
    P.forEach((p, s) => {
      if (!p[3]) return;
      let x = p[0], y = p[1];
      if (s === seat && pred) [x, y] = pred;
      else if (prev?.P[s]) { x = prev.P[s][0] + (x - prev.P[s][0]) * t; y = prev.P[s][1] + (y - prev.P[s][1]) * t; }
      const ship = SHIP_IDS[p[2]] || 'vanguard', col = COLORS[s % COLORS.length], ab = p[6];
      if (p[5] && Math.floor(clock * 14) % 2) g.globalAlpha = 0.35;
      if (ab && ship === 'phantom') { g.globalAlpha = 0.45; for (let k = 1; k <= 2; k++) sprite(SHIP_ART[ship], x, y + k * 16, 74, 0, 0.18); }
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glow(ab && ship === 'striker' ? '#f87171' : col, 20), x - 34, y + 14, 68, 68);
      g.globalCompositeOperation = 'source-over';
      sprite(SHIP_ART[ship], x, y, 74);
      g.globalAlpha = 1;
      if (p[4] > 0) { g.strokeStyle = `rgba(103,232,249,${0.45 + 0.15 * Math.sin(clock * 5)})`; g.lineWidth = 3 + p[4]; g.beginPath(); g.arc(x, y, 50, 0, 6.28); g.stroke(); }
      if (ab && ship === 'bulwark') { g.globalAlpha = 0.5 + 0.2 * Math.sin(clock * 10); g.drawImage(glow('#facc15', 40), x - 90, y - 90, 180, 180); g.globalAlpha = 1; g.strokeStyle = '#fde68a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 85, 0, 6.28); g.stroke(); }
      if (p[7]) sprite('wing', x + 64 + Math.sin(clock * 3) * 4, y + 20 + Math.cos(clock * 4) * 6, 40);
      if (s !== seat || ctx.players.length > 1) { g.font = '700 17px Rajdhani, sans-serif'; g.textAlign = 'center'; const n = ctx.players[s]?.name || ''; const tw = g.measureText(n).width; g.fillStyle = col; g.globalAlpha = 0.85; g.fillRect(x - tw / 2 - 6, y + 44, tw + 12, 20); g.globalAlpha = 1; g.fillStyle = '#0b0d14'; g.fillText(n, x, y + 59); }
    });
    // effects
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t += dt; const u = f.t / f.life; if (u >= 1) { fx.splice(i, 1); continue; }
      if (f.k === 'boom') { const s = f.r * (0.5 + u * 0.9); g.globalAlpha = 1 - u; if (ok(ART.boom)) g.drawImage(ART.boom, f.x - s, f.y - s, s * 2, s * 2); g.globalAlpha = 1; }
      else if (f.k === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; g.globalAlpha = 1 - u; g.fillStyle = f.col; g.fillRect(f.x - 2, f.y - 2, 4, 4); g.globalAlpha = 1; }
      else if (f.k === 'hit') { g.globalAlpha = 1 - u; g.drawImage(glow(f.col || '#fef9c3', 10), f.x - 16, f.y - 16, 32, 32); g.globalAlpha = 1; }
      else if (f.k === 'ring' || f.k === 'nova') { const r = f.k === 'nova' ? 60 + u * 1400 : f.r * (0.4 + u); g.strokeStyle = f.k === 'nova' ? '#a5f3fc' : f.col; g.globalAlpha = 1 - u; g.lineWidth = f.k === 'nova' ? 30 * (1 - u) + 4 : 4; g.beginPath(); g.arc(f.x, f.y, r, 0, 6.28); g.stroke(); g.globalAlpha = 1; }
      else if (f.k === 'txt') { g.globalAlpha = u < 0.75 ? 1 : (1 - u) * 4; g.font = `700 ${f.big ? 30 : 22}px Rajdhani, sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000a'; g.strokeText(f.txt, f.x, f.y - u * 50); g.fillStyle = f.col; g.fillText(f.txt, f.x, f.y - u * 50); g.globalAlpha = 1; }
    }
    g.restore();
    // boss bar
    if (cur.boss && !cur.boss[7] && !cur.boss[4]) {
      const b = cur.boss, k = TYPE_IDS[b[0]], fr = b[3] / 1000;
      g.fillStyle = '#000b'; g.fillRect(70, 18, W - 140, 30); g.fillStyle = '#1f2937'; g.fillRect(76, 34, W - 152, 9);
      const gr = g.createLinearGradient(76, 0, W - 76, 0); gr.addColorStop(0, '#f43f5e'); gr.addColorStop(1, '#fb923c'); g.fillStyle = gr; g.fillRect(76, 34, (W - 152) * fr, 9);
      g.font = '700 15px Rajdhani, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fecdd3'; g.fillText(BOSS_NAME[k], 78, 31);
      if (k === 'overmind') { g.fillStyle = '#fff6'; g.fillRect(76 + (W - 152) * 0.66, 34, 2, 9); g.fillRect(76 + (W - 152) * 0.33, 34, 2, 9); } else { g.fillStyle = '#fff6'; g.fillRect(76 + (W - 152) * 0.5, 34, 2, 9); }
    }
    // my power-ups and the respawn note
    const m = cur.me;
    if (m) {
      let ix = 16;
      for (const w of ['spread', 'rapid', 'laser', 'homing', 'drone']) {
        const lv = w === 'drone' ? (m.until?.drone > 0 ? 1 : 0) : m.w?.[w]; if (!lv) continue;
        sprite('p_' + w, ix + 20, H - 36, 38); const left = m.until?.[w] || 0;
        g.fillStyle = '#0009'; g.fillRect(ix, H - 12, 40, 5); g.fillStyle = '#fde68a'; g.fillRect(ix, H - 12, 40 * Math.min(1, left / 12), 5);
        if (w !== 'drone') { g.fillStyle = '#fff'; g.font = '700 14px Rajdhani'; g.textAlign = 'center'; g.fillText('L' + lv, ix + 20, H - 58); }
        ix += 48;
      }
      if (!m.alive && cur.ph !== 'over' && cur.ph !== 'hangar') {
        g.fillStyle = '#000a'; g.fillRect(W / 2 - 220, H - 230, 440, 64); g.textAlign = 'center'; g.fillStyle = '#fca5a5'; g.font = '700 30px Rajdhani';
        g.fillText(m.back < 0 ? 'OUT OF LIVES · BACK NEXT WAVE' : `RESPAWNING IN ${m.back.toFixed(1)}`, W / 2, H - 188);
      }
    }
    // banners
    const ph = cur.ph, secName = SECTORS[cur.sec]?.name.toUpperCase();
    const center = (big, small, col = '#fff', y = H * 0.42) => {
      g.textAlign = 'center'; g.font = '700 74px Rajdhani, sans-serif'; g.lineWidth = 8; g.strokeStyle = '#000b'; g.strokeText(big, W / 2, y); g.fillStyle = col; g.fillText(big, W / 2, y);
      if (small) { g.font = '700 30px Rajdhani, sans-serif'; g.lineWidth = 6; g.strokeText(small, W / 2, y + 48); g.fillStyle = '#e2e8f0'; g.fillText(small, W / 2, y + 48); }
    };
    if (ph === 'intro') center(`SECTOR ${cur.sec + 1}`, secName + (cur.loop ? ` · LOOP ${cur.loop + 1}` : ''), ['#e0e7ff', '#bae6fd', '#fecaca'][cur.sec]);
    else if (ph === 'wavein') center(`WAVE ${cur.wave + 1} / 3`, secName);
    else if (ph === 'clear') center('WAVE CLEARED', `+${(500 * (cur.sec + 1)).toLocaleString()} bonus`, '#a7f3d0');
    else if (ph === 'warn') { if (Math.floor(clock * 4) % 2) center('WARNING', BOSS_NAME[SECTORS[cur.sec].boss] + ' APPROACHING', '#f87171'); }
    else if (ph === 'sclear') center('SECTOR CLEARED', cur.sec === 2 && cur.mode !== 'endless' ? 'THE SWARM IS BROKEN' : 'Onward…', '#fde68a');
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; else center(banner.txt, '', '#fca5a5', H * 0.55); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > 0) { g.globalAlpha = flash * 0.35; g.fillStyle = flashCol; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1; }
  };
  raf = requestAnimationFrame(draw);

  // ---- DOM: top bar, ability button, overlays ----
  let hudTick = 0, overKey = '', recorded = null, warned = false, lastPh = '';
  const renderTop = () => {
    const sc = cur.sc || prev?.sc; if (sc) cur.sc = sc;
    const mine = sc?.[seat];
    const wave = cur.ph === 'boss' || cur.ph === 'warn' || cur.ph === 'sclear' ? 'BOSS' : `WAVE ${Math.min(3, cur.wave + 1)}/3`;
    const lives = Math.min(cur.lives, 9);
    top.replaceChildren(
      h('div', { class: 'ss-l' }, h('b', null, `S${cur.sec + 1}`), ` ${wave}`, cur.loop ? h('i', null, ` L${cur.loop + 1}`) : null, cur.mod ? h('i', { class: 'ss-mod' }, MODS[cur.mod][0]) : null),
      h('div', { class: 'ss-lives', title: 'Team lives' }, '♥'.repeat(lives) || '—'),
      mine ? h('div', { class: 'ss-r' }, h('b', null, mine[0].toLocaleString()), mine[1] > 1 ? h('span', { class: 'ss-mult' }, `×${mine[1]}`) : null) : null,
      ctx.players.length > 1 && sc ? h('div', { class: 'ss-board' }, sc.map((r, s) => h('span', { style: { color: COLORS[s % COLORS.length] } }, `${ctx.players[s]?.name || '?'} ${r[0].toLocaleString()}`))) : null);
    const ch = cur.me?.ch ?? 0, ab = cur.me?.ab;
    abBtn.style.setProperty('--ch', ch + '%');
    abBtn.className = 'ss-ab' + (ch >= 100 ? ' full' : '') + (ab ? ' on' : '');
    abBtn.firstChild.textContent = ab ? (SHIPS[cur.me.ship]?.abName || '').toUpperCase() : ch >= 100 ? (SHIPS[cur.me?.ship]?.abName || 'ABILITY').toUpperCase() : ch + '%';
  };
  const renderOver = () => {
    const ph = cur.ph, m = cur.me || {};
    const key = cur.done ? 'done' : ph === 'hangar' ? 'hangar:' + JSON.stringify(cur.hang) + (m.ship || '') : ph === 'perk' && m.offer ? 'perk:' + m.offer.join() : ph === 'perk' ? 'perkwait' : '';
    if (key === overKey) { const tm = over.querySelector('.ss-timer'); if (tm) tm.textContent = Math.ceil(cur.pt) + 's'; return; }
    overKey = key; over.replaceChildren(); over.className = 'ss-over' + (key ? ' on' : '');
    if (key.startsWith('hangar')) over.append(hangar());
    else if (key.startsWith('perk:')) over.append(perkCard(m));
    else if (key === 'perkwait') { over.className = 'ss-over on soft'; over.append(h('div', { class: 'ss-card small' }, h('p', null, 'Waiting for the others to pick a perk…'), h('div', { class: 'ss-timer' }, Math.ceil(cur.pt) + 's'))); }
    else if (key === 'done') over.append(results());
  };
  // the hangar: pick a ship, spend cores, launch
  let sentLoad = false;
  const hangar = () => {
    const sv = load(), unlocked = shipsFor(sv.cleared), mine = cur.me?.ship || 'vanguard';
    if (!sentLoad) { sentLoad = true; ctx.input({ load: loadout() }); }
    const mode = cur.mode === 'daily' ? h('div', { class: 'ss-daily' }, h('b', null, `Daily challenge · ${MODS[cur.mod]?.[0]}`), h('span', null, MODS[cur.mod]?.[1]), sv.daily ? h('small', null, `Your best today: ${(sv.daily.score || 0).toLocaleString()}`) : null)
      : cur.mode === 'endless' ? h('div', { class: 'ss-daily' }, h('b', null, 'Endless'), h('span', null, 'The sectors loop, harder every time. How far can you go?'))
      : h('div', { class: 'ss-daily' }, h('b', null, `Campaign · starting at Sector ${cur.sec + 1}: ${SECTORS[cur.sec].name}`), h('span', null, sv.cleared >= 3 ? 'All sectors cleared. Try Endless or the Daily challenge.' : `Clear Sector ${sv.cleared + 1} to unlock ${['Sector 2 and the Striker', 'Sector 3 and the Bulwark', 'Endless and the Phantom'][sv.cleared]}.`));
    const ships = h('div', { class: 'ss-ships' }, SHIP_IDS.map((id, k) => {
      const lock = !unlocked.includes(id), S = SHIPS[id];
      return h('button', { class: 'ss-ship' + (id === mine ? ' on' : '') + (lock ? ' locked' : ''), disabled: lock, onclick: () => { ctx.input({ ship: id }); } },
        h('img', { src: asset(`assets/starswarm/${SHIP_ART[id]}.png`), alt: '' }), h('b', null, S.name), h('small', null, lock ? `Clear Sector ${k} to unlock` : S.info));
    }));
    const ups = h('div', { class: 'ss-ups' }, Object.entries(UPGRADES).map(([id, U]) => {
      const lv = sv.up[id] || 0, cost = lv < U.max ? upCost(id, lv) : null;
      return h('div', { class: 'ss-up' }, h('div', null, h('b', null, U.name), h('small', null, U.info)), h('div', { class: 'ss-pips' }, Array.from({ length: U.max }, (_, i) => h('i', { class: i < lv ? 'on' : '' }))),
        cost == null ? h('span', { class: 'ss-max' }, 'MAX') : h('button', { class: 'btn small' + (sv.cores >= cost ? ' primary' : ''), disabled: sv.cores < cost, onclick: () => { const s2 = load(); if (s2.cores < cost) return; s2.cores -= cost; s2.up[id] = (s2.up[id] || 0) + 1; save(s2); ctx.input({ load: loadout() }); overKey = ''; renderOver(); } }, `${cost} ◆`));
    }));
    const crew = cur.hang ? h('div', { class: 'ss-crew' }, cur.hang.map(([sh, rd], s) => h('span', { class: rd ? 'rd' : '', style: { borderColor: COLORS[s % COLORS.length] } }, `${ctx.players[s]?.name || '?'} · ${sh >= 0 ? SHIPS[SHIP_IDS[sh]].name : '…'}${rd ? ' ✓' : ''}`))) : null;
    const best = sv.best?.[cur.mode === 'endless' ? 'endless' : 'campaign'];
    return h('div', { class: 'ss-card hangar' },
      h('h2', null, 'HANGAR'), cur.note ? h('p', { class: 'ss-note' }, cur.note) : null, mode, ships,
      h('details', { class: 'ss-shop' }, h('summary', null, `Upgrades · ${sv.cores.toLocaleString()} ◆ cores`, best ? h('span', { class: 'muted' }, ` · best ${best.toLocaleString()}`) : null), ups,
        h('div', { class: 'ss-medals' }, Object.entries(MEDALS).map(([id, [n, d]]) => h('span', { class: sv.medals[id] ? 'on' : '', title: d }, (sv.medals[id] ? '★ ' : '☆ ') + n)))),
      crew, h('div', { class: 'row center' }, cur.me?.ready ? h('p', { class: 'muted' }, 'Ready! Waiting for the crew…') : btn('Launch', () => ctx.input({ ship: mine, ready: 1 }), 'primary big'), h('span', { class: 'ss-timer' }, Math.ceil(cur.pt) + 's')));
  };
  const perkCard = m => h('div', { class: 'ss-card' }, h('h2', null, m.picks > 1 ? `Pick ${m.picks} perks` : 'Pick a perk'),
    h('div', { class: 'ss-perks' }, m.offer.map((k, i) => h('button', { class: 'ss-perk', onclick: () => { ctx.input({ perk: i }); } }, h('b', null, PERKS[k][0]), h('span', null, PERKS[k][1]), m.perks?.[k] ? h('small', null, `you have ${m.perks[k]}`) : null))),
    h('div', { class: 'ss-timer' }, Math.ceil(cur.pt) + 's'));
  const results = () => {
    const d = cur.done, row = d.table.find(r => r.seat === seat);
    if (recorded !== d && row && !ctx.players[seat]?.bot) recorded = d, recorded.res = record(row, d);
    const res = recorded?.res;
    const title = d.win ? 'VICTORY' : 'GAME OVER';
    return h('div', { class: 'ss-card results' },
      h('h2', { class: d.win ? 'win' : '' }, title),
      h('p', { class: 'muted' }, d.mode === 'daily' ? `Daily challenge · ${MODS[d.mod]?.[0]}` : d.mode === 'endless' ? `Endless · loop ${d.loop + 1}, sector ${d.sector + 1}` : d.win ? 'All three sectors cleared!' : `Fell in Sector ${d.sector + 1}: ${SECTORS[d.sector].name}`),
      h('div', { class: 'ss-table' }, d.table.map((r, k) => h('div', { class: r.seat === seat ? 'me' : '' }, h('i', { style: { background: COLORS[r.seat % COLORS.length] } }), `${k + 1}. ${r.name}`, h('span', null, `${r.score.toLocaleString()} · ${r.kills} kills · ${SHIPS[r.ship]?.name || ''}`)))),
      res ? h('div', { class: 'ss-gain' },
        h('div', null, `+${res.cores.toLocaleString()} ◆ cores`, res.best ? h('b', null, ' · new best!') : null),
        res.unlocked.length ? h('div', { class: 'ss-unlock' }, res.unlocked.map(k => ['Sector 2 and the Striker unlocked!', 'Sector 3 and the Bulwark unlocked!', 'Endless mode and the Phantom unlocked!'][k - 1]).join(' ')) : null,
        res.medals.length ? h('div', { class: 'ss-newmedals' }, res.medals.map(m => h('span', null, '★ ' + MEDALS[m][0]))) : null) : null,
      h('div', { class: 'row center' },
        !d.win ? btn(`Retry Sector ${d.sector + 1}`, () => ctx.input({ retry: 1 }), 'primary') : null,
        ctx.host ? btn('New run', () => ctx.again(), d.win ? 'primary' : '') : null,
        ctx.host ? btn('Lobby', () => ctx.lobby(), 'ghost') : h('p', { class: 'muted' }, 'The host can start a new run')));
  };

  return {
    update(snap) {
      prev = cur; cur = snap; recvAt = performance.now(); pace.got();
      if (snap.S) shots = { S: snap.S, at: recvAt };
      if (!cur.sc && prev?.sc) cur.sc = prev.sc;
      handleEvents(snap.ev);
      if (snap.ph !== lastPh) {
        if (snap.ph === 'warn') sfx('alarm');
        if (snap.ph === 'clear' || snap.ph === 'sclear') sfx('taskdone');
        if (snap.ph === 'intro') sfx('turn');
        if (snap.ph === 'over' && snap.done) sfx(snap.done.win ? 'win' : 'bad');
        if (snap.ph === 'hangar') sentLoad = false;
        lastPh = snap.ph;
      }
      if (++hudTick % 3 === 0 || !prev) renderTop();
      renderOver();
    },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
  };
}
