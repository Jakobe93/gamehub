// Curling's screen: aim from behind the near rings, the camera rides down the sheet with the stone, a small map of the
// house top left, a weight gauge on the right and the scoreboard on top.
import { h, btn } from '../ui.js';
import { sfx, buzz, playSound, preloadSounds, loopSound } from '../sfx.js';
import { fitCanvas, pacer } from '../rt.js';
import { SKILLS, R, HALF, HOG, BACK, HOUSE, START, KNEE, powerTo, speedTo, stone, slide, PAL, ICE, paintEnd } from './curling-core.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), AIM_X = 2.6, FULL = 2.5;   // seconds of holding to fill the gauge
const MIX = 0.6, KEY = 'gn.curling', CUP = ['Quarter-final', 'Semi-final', 'Final'], snd = (n, vol = 1, rate = 1, fb) => { if (!playSound('curl-' + n, { vol: vol * MIX, rate }) && fb) sfx(fb); };

const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return s; } catch { } return {}; }, keep = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } };

export function mountCurling(el, ctx) {
  const touchy = matchMedia('(pointer: coarse)').matches, local = ctx.mode === 'local', mine = local ? ctx.players.map((p, i) => i).filter(i => !ctx.players[i].bot) : [ctx.seat], couch = mine.length > 1, save = load();
  // what this screen shows; everybody has their own
  const see = { players: true, crowd: true, replays: true, ...save.see }, look = () => { r3?.people(see.players); r3?.crowd(see.crowd); };
  const cv = h('canvas', { class: 'bf-cv' }), sb = h('div', { class: 'cu-sb' }), map = h('canvas', { class: 'cu-map', title: 'The house from above. Drag here to aim too' }), note = h('div', { class: 'cu-note' }), over = h('div', { class: 'bf-over cu-over' }), held = h('div', { class: 'bf-over cu-over cu-held' }), fade = h('div', { class: 'cu-fade' });
  const curl = h('button', { class: 'cu-b curl', title: 'Which way the stone curls (C)', onclick: () => flip() }), hold = h('button', { class: 'cu-b hold' }), eye = h('button', { class: 'cu-b eye', title: 'Look at the house (V)', onclick: () => { peek = !peek; ctl(); } }), extra = h('div', { class: 'cu-extra' }), viewB = h('button', { class: 'cu-b sm', 'aria-expanded': 'false', onclick: () => { menu2.hidden = !menu2.hidden; viewB.setAttribute('aria-expanded', String(!menu2.hidden)); } }, 'View'),
    menu2 = h('div', { class: 'cu-view', hidden: '' }, [['players', 'Players'], ['crowd', 'Crowd'], ['replays', 'Replays']].map(([k, n]) => { const b = h('button', { class: 'cu-sw', role: 'switch', onclick: () => { see[k] = !see[k]; save.see = see; keep(save); paint(); look(); if (!see.replays) play = null; } }, h('span', null, n), h('i')), paint = () => b.setAttribute('aria-checked', String(see[k])); paint(); return b; })), foot = h('div', { class: 'cu-foot' }, eye, hold, curl), clock = h('div', { class: 'cu-clock' });
  const pauseB = h('button', { class: 'cu-b sm', title: 'Pause (Escape)', onclick: () => pause(true) }, 'Pause');
  const wrap = h('div', { class: 'bf-wrap cu-wrap' }, cv, sb, h('div', { class: 'cu-side' }, map, clock, extra, pauseB, viewB, menu2), note, foot, fade, over, held); el.append(wrap);
  const g = cv.getContext('2d'), fit = fitCanvas(cv, wrap, g, 2.4e6), ro = new ResizeObserver(fit); ro.observe(wrap); fit(); preloadSounds(['hit', 'crowd', 'slide', 'sweep', 'yell'].map(n => 'curl-' + n));
  let r3 = null, no3 = new URLSearchParams(location.search).has('cu2d'), dead = false; if (!no3) import('./curling3d.js').then(m => { if (dead) return; r3 = m.make3D(wrap, { coarse: touchy }); if (!r3) no3 = true; else look(); }).catch(e => { no3 = true; console.warn('Curling 3D unavailable', e); });

  let S = null, prev = null, raf = 0, last = performance.now(), peek = false, charge = null, bx = 0, sp = 1, sentA = 0, shotSeen = 0, cam = null, noteKey = '', keys = {}, doneSeen = false, lastPw = {}, gone = new Map(), yelled = 0, rec = [], recHit = 0, play = null, cheer = 0, cheerTeam = 0, dressed = false, meas = 0, idle = 0, heldBy = 0;   // idle: how long it has been paused in all, so replays and the measure wait too
  const COL = [PAL[0][1], PAL[1][1]], hex = c => PAL[c][1];   // the two colours on the ice right now
  const pace = pacer(20), loops = {}, seen = { sb: '', ctl: '', over: '' };
  const now = () => performance.now() - idle, act = () => S && !S.pa && S.ph === 'aim' && mine.includes(S.seat) ? S.seat : -1, send = (seat, i) => couch && ctx.inputAs ? ctx.inputAs(seat, i) : ctx.input(i);
  // who on this screen may sweep
  const sweeper = () => { if (!S || S.pa || S.ph !== 'roll') return -1; if (!couch) return S.can ? mine[0] : -1; const l = S.S.find(q => q[0] === S.live); if (!l || l[3] < -28.3) return -1; if (S.m === 'skills') return mine.includes(S.seat) ? S.seat : -1; const t = l[3] < 0 ? l[1] : 1 - l[1]; return mine.find(i => S.solo || (S.m === 'cup' ? 0 : i % 2) === t) ?? -1; };
  const flip = () => { if (act() < 0 || charge) return; sp = -sp; tellAim(true); ctl(); sfx('tick'); };
  const tellAim = now => { const s = act(), t = performance.now(); if (s < 0 || (!now && t - sentA < 60)) return; sentA = t; send(s, { a: [bx, sp, charge ? charge.p : 0] }); };
  const setAim = x => { bx = clamp(x, -AIM_X, AIM_X); tellAim(); };

  // ---------- aiming and throwing ----------
  const begin = () => { if (act() < 0 || charge) return; charge = { t: now(), p: 0 }; ctl(); };
  const let_go = () => { if (!charge) return; const c = charge; charge = null; const s = act(); if (s >= 0 && c.p > 0.03) { lastPw[S.seat] = c.p; send(s, { throw: [bx, c.p, sp] }); buzz(15); } ctl(); };
  const cancel = () => { charge = null; tellAim(true); ctl(); };
  // ---------- sweeping: how fast the pointer is being rubbed ----------
  let rub = 0, rubX = null, holdSw = false, swAt = 0, lastP = null;
  const pt = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, down = new Map();
  const onDown = e => {
    if (!S || e.target.closest('.bf-over.on, button, .cu-map')) return; if (S.ph === 'look' && (S.solo || S.rp || S.m === 'skills')) send(mine[0], { go: 1 }); if (e.button === 2) { charge ? cancel() : flip(); return; } if (e.button) return;
    const p = pt(e); down.set(e.pointerId, p); lastP = p; if (act() >= 0 && e.pointerType === 'mouse') { point(p); begin(); }
  };
  const point = p => { if (peek) { const q = r3?.pick(p[0], p[1]); if (q) setAim(q[0]); } else if (!r3 && flat) setAim((p[0] - flat.x) / flat.s); };
  const onMove = e => {
    const p = pt(e), d = down.get(e.pointerId), was = d || lastP; if (d) down.set(e.pointerId, p); lastP = p;
    if (sweeper() >= 0) { if (was && (d || e.pointerType === 'mouse')) rub += Math.min(90, Math.hypot(p[0] - was[0], p[1] - was[1])); rubX = p; return; }
    if (act() < 0 || charge) return; if (e.pointerType === 'mouse') { if (!e.target.closest?.('button, .cu-map, .cu-sb') && wrap.contains(e.target) && was && (p[0] !== was[0] || p[1] !== was[1])) peek || !r3 ? point(p) : setAim(bx + (p[0] - was[0]) * 0.013); } else if (d && was) setAim(bx + (p[0] - was[0]) * (peek ? 0.012 : 0.011));
  };
  const onUp = e => { const had = down.delete(e.pointerId); if (charge?.id === e.pointerId || (had && charge && charge.id == null && e.pointerType === 'mouse')) e.type === 'pointerup' ? let_go() : cancel(); if (holdSw === e.pointerId) holdSw = false; };
  hold.addEventListener('pointerdown', e => { e.preventDefault(); if (act() >= 0) { begin(); if (charge) charge.id = e.pointerId; } else if (sweeper() >= 0) holdSw = e.pointerId; });
  const wheel = e => { if (act() < 0) return; e.preventDefault(); setAim(bx + Math.sign(e.deltaY) * 0.02); }, menu = e => e.preventDefault();
  const kd = e => {
    if (!S || e.target.matches?.('input,textarea')) return; const c = e.code; if (['ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    if (c === 'Space') { if (e.repeat) return; if (S.pa) { pause(false); return; } if (S.ph === 'end' || S.ph === 'look' || S.ph === 'cup') { send(mine[0], { go: 1 }); return; } if (act() >= 0) { begin(); if (charge) charge.key = 1; } holdSw = 'key'; } else if (c === 'Escape') { if (charge) cancel(); else if (!e.repeat) pause(!S.pa); } else if (e.repeat) return; else if (c === 'KeyC' || c === 'ArrowUp' || c === 'ArrowDown') flip(); else if (c === 'KeyV') { peek = !peek; ctl(); } else if (c === 'KeyP') menu2.children[0].click(); else keys[c] = true;
  }, ku = e => { keys[e.code] = false; if (e.code === 'Space') { if (charge?.key) let_go(); if (holdSw === 'key') holdSw = false; } };
  // the small map: drag to aim
  let onMap = false; const mapAim = e => { if (act() < 0 || charge) return; const r = map.getBoundingClientRect(); setAim((e.clientX - r.left - r.width / 2) / (r.width / 5.1)); };
  map.addEventListener('pointerdown', e => { onMap = true; try { map.setPointerCapture(e.pointerId); } catch { } mapAim(e); }); map.addEventListener('pointermove', e => { if (onMap) mapAim(e); }); for (const n of ['pointerup', 'pointercancel']) map.addEventListener(n, () => onMap = false);
  wrap.addEventListener('pointerdown', onDown); wrap.addEventListener('wheel', wheel, { passive: false }); wrap.addEventListener('contextmenu', menu); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  // ---------- what's around the ice ----------
  const who = t => S.sd[t][1], swatch = c => h('i', { class: 'cu-dot', style: { background: hex(c) } }), dot = t => swatch(S.sd[t][0]), mmss = v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`, sum = a => a.reduce((x, y) => x + y, 0);
  function board() {
    const s = S; if (s.ph === 'dress' || s.ph === 'cup') { sb.hidden = true; return; } sb.hidden = false; const key = [s.end, s.ph, s.turn, s.ham, s.sc, s.line, s.th, s.pot, s.seat, s.clk, s.sd, s.sk?.i, JSON.stringify(s.sk?.got)].join(); if (key === seen.sb) return; seen.sb = key; sb.classList.toggle('sk', s.m === 'skills'); sb.classList.toggle('clk', !!s.clk);
    if (s.m === 'skills') {
      const N = SKILLS.length; sb.replaceChildren(h('div', { class: 'hd' }, h('b', null, `Shot ${s.sk.i + 1} of ${N}`), h('span', { class: 'cells' }, SKILLS.map((_, i) => h('u', null, String(i + 1))))), ...s.sk.got.map((g, i) => h('div', { class: 'r' + (s.ph !== 'done' && i === s.seat ? ' on' : '') }, dot(i), h('b', null, who(i)), h('span', { class: 'cells' }, SKILLS.map((_, k) => h('u', { class: k === s.sk.i ? 'now' : g[k] === 10 ? 'ten' : '' }, g[k] != null ? String(g[k]) : ''))), h('strong', null, String(sum(g)))))); return;
    }
    const n = Math.max(s.ends, s.line[0].length + (s.ph === 'end' || s.done ? 0 : 1)), from = Math.max(0, n - 10);
    const row = t => h('div', { class: 'r' + (s.ph !== 'done' && s.ph !== 'end' && s.turn === t ? ' on' : '') }, dot(t), h('b', null, who(t)), h('span', { class: 'cells' }, Array.from({ length: n - from }, (_, i) => { const e = i + from, v = s.line[t][e]; return h('u', { class: e === s.end - 1 ? 'now' : '' }, v != null ? String(v) : e === s.end - 1 && s.ham === t && s.ph !== 'end' ? h('i', { class: 'ham', title: 'Has the hammer: throws last' }) : ''); })), h('strong', null, String(s.sc[t])), s.clk ? h('em', { class: 'tm' + (s.clk[t] <= 30 ? ' low' : '') }, mmss(s.clk[t])) : null, h('span', { class: 'left', title: 'Stones left' }, Array.from({ length: s.per }, (_, i) => h('i', { class: i < s.per - s.th[t] ? '' : 'used', style: i < s.per - s.th[t] ? { background: hex(s.sd[t][0]) } : {} }))));
    sb.replaceChildren(h('div', { class: 'hd' }, h('b', null, s.solo ? 'Practice' : s.m === 'cup' ? `${CUP[s.rd]}, ${s.end > s.ends ? 'extra end' : 'end ' + s.end}` : s.end > s.ends ? 'Extra end' : `End ${s.end} of ${s.ends}`, s.pot > 1 ? `, ${s.pot} skins` : ''), h('span', { class: 'cells' }, Array.from({ length: n - from }, (_, i) => h('u', null, String(i + from + 1))))), row(0), row(1));
  }
  const arrow = d => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${d > 0 ? 'M12 40 C12 22 18 14 34 14 M26 6 L35 14 L26 22' : 'M36 40 C36 22 30 14 14 14 M22 6 L13 14 L22 22'}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function ctl() {
    if (!S) return; const a = act() >= 0, w = sweeper() >= 0, key = [no3, a, w, sp, !!charge, peek, S.ph, S.un, S.solo, S.pa].join(); if (key === seen.ctl) return; seen.ctl = key;
    pauseB.hidden = ['dress', 'cup', 'done'].includes(S.ph); wrap.classList.toggle('aiming', a); wrap.classList.toggle('sweeping', w); hold.hidden = !a && !w; hold.textContent = w ? 'Hold to sweep' : charge ? 'Let go to throw' : 'Hold to throw'; hold.classList.toggle('on', !!charge); curl.hidden = !a; eye.hidden = S.ph !== 'aim' || no3; map.hidden = no3 || S.ph === 'dress' || S.ph === 'cup' || S.ph === 'done'; eye.classList.toggle('on', peek); eye.textContent = peek ? 'Sheet' : 'House';
    const t = document.createElement('span'); t.textContent = sp > 0 ? 'Curls right' : 'Curls left'; const svg = document.createElement('i'); svg.innerHTML = arrow(sp); curl.replaceChildren(svg, t);
    extra.replaceChildren(...(S.solo && S.ph === 'aim' ? [h('button', { class: 'cu-b sm', disabled: S.un ? null : '', onclick: () => send(mine[0], { undo: 1 }) }, 'Take back'), h('button', { class: 'cu-b sm', onclick: () => send(mine[0], { clear: 1 }) }, 'Clear ice')] : []));
  }
  // ---------- pausing ----------
  const pause = on => { if (S && !pauseB.hidden) send(mine[0], { pause: on ? 1 : 0 }); };
  function drawHeld() {
    const by = S.pa; if (by === heldBy) return; heldBy = by; held.classList.toggle('on', !!by); if (!by) { held.replaceChildren(); return; }
    const alone = ctx.players.filter(p => !p.bot).length < 2, go = btn('Resume', () => pause(false), 'primary big');
    held.replaceChildren(h('div', { class: 'bf-card' }, h('h2', null, 'Paused'), alone ? null : h('p', { class: 'muted' }, !couch && mine.includes(by - 1) ? 'You paused it. Anyone can go on' : couch ? 'Anyone can go on' : `${ctx.players[by - 1].name} paused it. Anyone can go on`), go)); go.focus({ preventScroll: true });
  }
  // what the stone will do if left alone, in a skip's words
  function call() {
    const p = S.pj; if (!p) return ''; const [x, y, hit, , y1, hit1] = p, wide = Math.abs(x) + R > HALF; if (hit) return 'Going to hit'; if (hit1) return 'Sweep to reach the stone'; if (wide) return 'Drifting off the side';
    if (y - R < HOG) return y1 - R < HOG ? 'Way light!' : 'Light! Sweep it over the hog line'; if (y > BACK + R) return 'Heavy, leave it'; const d = Math.hypot(x, y); if (d < 0.3) return 'Right on the button'; if (y < -HOUSE) return y1 > -HOUSE ? 'Guard weight. Sweep to reach the rings' : 'Guard weight'; if (y < -0.35) return y1 > -0.4 ? 'Front of the rings. Sweep to go deeper' : 'Front of the rings'; return y > 0.6 ? 'Back of the rings, leave it' : 'In the rings';
  }
  function message() {
    const cl = S.ph === 'roll' ? call() : '', key = [S.note, S.sk?.i, S.ph, S.k, cl, sweeper(), !!play].join('|'); if (key === noteKey) return; noteKey = key; if (['done', 'end', 'dress', 'cup'].includes(S.ph)) { note.classList.remove('on'); return; }
    const mineNow = act() >= 0; let txt = S.msg, sub = '';
    if (S.ph === 'aim') { const nm = S.solo ? `${PAL[S.sd[S.turn][0]][0]} stone` : mineNow && !couch ? 'Your stone' : mineNow ? `${S.who}'s stone` : `${S.who} is aiming`; if (S.m === 'skills') txt = `${SKILLS[S.sk.i].n}`; else if (S.k > 0 || S.solo) txt = ''; sub = S.m === 'skills' ? SKILLS[S.sk.i].how + (ctx.players.length > 1 ? `. ${nm}` : '') : nm; }
    else if (S.ph === 'roll') { txt = cl; sub = sweeper() >= 0 ? touchy ? 'Rub the ice to sweep' : 'Wiggle the mouse to sweep' : ''; } else if (S.ph === 'meas') { txt = 'Out comes the measure'; } else if (play) sub = 'Tap to skip the replay';
    note.replaceChildren(...(txt ? [h('b', null, txt)] : []), ...(sub ? [h('span', null, sub)] : [])); note.classList.toggle('on', !!(txt || sub));
  }
  // ---------- choosing colours and a name ----------
  function dressCard() {
    const caps = S.sd.map((q, t) => ({ t, c: q[0], cap: q[2], ok: q[3] })).filter(q => mine.includes(q.cap) && !q.ok);
    if (!dressed) { dressed = true; const f = caps[0]; if (f && save.c != null) send(f.cap, { dress: { c: save.c, n: S.m === 'skills' ? '' : save.n || '' } }); return h('div', { class: 'bf-card cu-dress' }); }
    const one = q => { const inp = S.m === 'skills' ? null : h('input', { class: 'inp', maxlength: 18, placeholder: 'Team name (optional)', 'aria-label': 'Team name', value: caps[0] === q && save.n || '', onchange: e => { if (caps[0] === q) { save.n = e.target.value.trim(); keep(save); } send(q.cap, { dress: { c: S.sd[q.t][0], n: e.target.value } }); } });
      return h('div', { class: 'side' }, couch || S.m === 'skills' && caps.length > 1 ? h('b', null, ctx.players[q.cap].name) : null, inp, h('div', { class: 'pals', role: 'group', 'aria-label': 'Stone colour' }, PAL.map(([n, c], i) => h('button', { title: n, 'aria-label': n, 'aria-pressed': String(i === q.c), class: i === q.c ? 'on' : '', style: { background: c }, onclick: () => { if (caps[0] === q) { save.c = i; keep(save); } send(q.cap, { dress: { c: i } }); } }))), btn('Ready', () => send(q.cap, { ...(inp ? { dress: { c: S.sd[q.t][0], n: inp.value } } : {}), ok: 1 }), 'primary big')); };
    return h('div', { class: 'bf-card cu-dress' }, h('h2', null, caps.length ? 'Pick your stones' : 'Waiting for the others'), caps.length ? h('div', { class: 'sides' }, one(caps[0])) : h('p', { class: 'muted' }, S.sd.filter(q => !q[3]).map(q => q[1]).join(', ')));
  }
  function bracket() {
    const C = S.cup, next = C.out || C.rounds.length > 3 ? -1 : C.rounds.length - 1, team = (i, sc, win) => h('div', { class: (i === 0 ? 'me ' : '') + (win ? 'win' : sc != null ? 'lost' : '') }, i == null ? h('i', { class: 'cu-dot none' }) : swatch(C.teams[i][1]), h('span', null, i == null ? '' : C.teams[i][0]), h('b', null, sc != null ? String(sc) : ''));
    return h('div', { class: 'cu-cup' }, [0, 1, 2].map(r => h('div', { class: 'rd' + (r === next ? ' next' : '') }, h('h3', null, CUP[r]), Array.from({ length: 4 >> r }, (_, m) => { const L = C.rounds[r] || [], a = L[m * 2], b = L[m * 2 + 1], q = C.res[r]?.[m]; return h('div', { class: 'mt' }, team(a, q?.[0], q && q[0] > q[1]), team(b, q?.[1], q && q[1] > q[0])); }))));
  }
  const host = () => ctx.host ? h('div', { class: 'row center' }, btn('Play again', () => ctx.again(), 'primary'), btn('Lobby', () => ctx.lobby(), 'ghost')) : h('p', { class: 'muted' }, 'The host can start another game');
  function sheet() {
    const s = S, key = s.ph === 'dress' ? 'p' + JSON.stringify(s.sd) + dressed : s.ph === 'cup' ? 'c' + s.cup.rounds.length : s.ph === 'end' ? 'e' + s.end + s.fin : s.done ? 'd' : ''; if (key === seen.over) return; if (key[0] === 'p' && over.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && seen.over[0] === 'p') { for (const [t, q] of s.sd.entries()) over.querySelectorAll('.side')[0]?.querySelectorAll('.pals button').forEach((b, i) => { if (t === s.sd.findIndex(z => mine.includes(z[2]))) b.classList.toggle('on', i === q[0]); }); return; }
    seen.over = key; over.className = 'bf-over cu-over' + (key ? ' on' : '') + (key[0] === 'e' || key[0] === 'p' ? ' low' : ''); over.replaceChildren(); if (!key) return;
    if (key[0] === 'p') { over.append(dressCard()); if (dressed && !over.querySelector('h2')) { seen.over = ''; } return; }
    if (key[0] === 'c') { const C = s.cup, won = C.rounds.length > 3 && !C.out; over.append(h('div', { class: 'bf-card mg-final' }, h('h2', null, won ? 'Champions!' : C.out ? 'Knocked out' : C.rounds.length > 1 ? `Through to the ${CUP[C.rounds.length - 1].toLowerCase()}` : 'The draw'), bracket(), btn(won || C.out ? 'Finish' : 'Next match', () => send(mine[0], { go: 1 }), 'primary big'))); if (won) { snd('crowd', 1); } return; }
    if (s.done && s.m === 'skills') {
      const t = s.done.sum.map((v, i) => ({ i, v })).sort((a, b) => b.v - a.v), my = Math.max(...mine.map(i => s.done.sum[i])), was = save.best || 0, rec2 = my > was; if (!doneSeen) { doneSeen = true; if (rec2) { save.best = my; keep(save); } snd('crowd', my > 59 ? 1 : 0.5, 1, 'win'); }
      over.append(h('div', { class: 'bf-card mg-final' }, h('h2', null, t.length > 1 ? `${who(t[0].i)} wins` : `${t[0].v} out of 100`), h('p', { class: 'muted' }, rec2 ? `New best: ${my}` : `Your best is ${was}`), h('div', { class: 'mg-scroll' }, h('table', { class: 'mg-card' }, h('tr', null, h('th', null, 'Shot'), t.map(q => h('th', null, t.length > 1 ? who(q.i) : 'Points'))), SKILLS.map((k, n) => h('tr', null, h('td', { class: 'wide' }, k.n), t.map(q => h('td', { class: s.sk.got[q.i][n] === 10 ? 'under' : '' }, String(s.sk.got[q.i][n]))))), h('tr', null, h('td', null, 'Total'), t.map(q => h('td', { class: 'tot' }, String(q.v)))))), host())); return;
    }
    if (s.done && s.m === 'cup') { if (!doneSeen) { doneSeen = true; if (s.done.champ) { save.cups = (save.cups || 0) + 1; keep(save); } } over.append(h('div', { class: 'bf-card mg-final' }, h('h2', null, s.done.champ ? `${who(0)}: champions!` : `Out in the ${CUP[s.done.r - 1].toLowerCase()}`), bracket(), save.cups ? h('p', { class: 'muted' }, `Tournaments won: ${save.cups}`) : null, host())); return; }
    const n = s.line[0].length, tbl = h('table', { class: 'mg-card' }, h('tr', null, h('th', null, 'End'), Array.from({ length: n }, (_, i) => h('th', null, String(i + 1))), h('th', null, 'Total')), [0, 1].map(t => h('tr', null, h('td', null, dot(t), ' ' + who(t)), s.line[t].map(v => h('td', null, String(v))), h('td', { class: 'tot' }, String(s.sc[t])))));
    if (!s.done) { over.append(h('div', { class: 'bf-card' }, h('h2', null, s.msg), h('div', { class: 'mg-scroll' }, tbl), s.fin ? null : btn(s.solo ? 'Fresh ice' : 'Next end', () => send(mine[0], { go: 1 }), 'primary'))); return; }
    const w = s.done.t, win = !couch && s.done.w.includes(ctx.seat); if (!doneSeen) { doneSeen = true; snd('crowd', win || couch ? 1 : 0.5, 1, win ? 'win' : 'lose'); }
    over.append(h('div', { class: 'bf-card mg-final' }, h('h2', null, win ? 'You win!' : `Winner: ${who(w)}`), h('p', { class: 'muted' }, `${s.sc[w]} to ${s.sc[1 - w]}`), h('div', { class: 'mg-scroll' }, tbl), host()));
  }

  // ---------- drawing ----------
  let flat = null, mapBase = null, guideKey = '', guide = [];
  const shown = u => { const list = []; for (const q of S.S) { const p = prev?.get(q[0]); let x = q[2], y = q[3], a = q[4]; if (p && Math.abs(p[3] - y) < 3) { x = mix(p[2], x, u); y = mix(p[3], y, u); a = mix(p[4], a, u); } list.push({ id: q[0], t: q[1], x, y, a, out: q[5] }); } return list; };
  const live = l => l.find(q => q.id === S.live), cnt = l => { const f = q => Math.hypot(q.x, q.y), on = l.filter(q => !q.out && f(q) <= HOUSE + R).sort((a, b) => f(a) - f(b)), ids = new Set(); for (const q of on) { if (q.t !== on[0].t) break; ids.add(q.id); } return ids; };
  // where a stone thrown at tee weight would curl, as a help while aiming
  function guideFor(x, d) { const key = x.toFixed(2) + d; if (key === guideKey) return guide; guideKey = key; const s = stone(0, 0, x, speedTo(0), d), L = [s], out = []; let n = 0; while (slide(L, 1 / 50) && n++ < 900) if (n % 14 === 0) out.push([s.x, s.y]); out.push([s.x, s.y]); return guide = out; }
  function drawMap(list, lit, aim) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = map.clientWidth, hh = map.clientHeight; if (!w) return; if (map.width !== Math.round(w * dpr) || map.height !== Math.round(hh * dpr)) { map.width = Math.round(w * dpr); map.height = Math.round(hh * dpr); mapBase = null; }
    const m = map.getContext('2d'), s = w / 5.1, X = w / 2, Y = 2.5 * s; if (!mapBase) { mapBase = document.createElement('canvas'); mapBase.width = map.width; mapBase.height = map.height; const b = mapBase.getContext('2d'); b.scale(dpr, dpr); b.fillStyle = '#1687b4'; b.fillRect(0, 0, w, hh); b.fillStyle = ICE; b.fillRect(X - HALF * s, 0, HALF * 2 * s, hh); b.save(); b.beginPath(); b.rect(X - HALF * s, 0, HALF * 2 * s, hh); b.clip(); paintEnd(b, s, X, Y); b.restore(); }
    m.setTransform(1, 0, 0, 1, 0, 0); m.drawImage(mapBase, 0, 0); m.setTransform(dpr, 0, 0, dpr, 0, 0); if (S.ic) S.ic.forEach((v, i) => { m.fillStyle = `rgba(40,150,205,${v / 100 * 0.5})`; const lw = HALF * 2 * s / 10; m.fillRect(X - HALF * s + i * lw, Y + 2 * s, lw + 0.5, hh); }); topDown(m, s, X, Y, list, lit, aim);
  }
  function topDown(m, s, X, Y, list, lit, aim) {
    if (aim) { m.strokeStyle = '#0b2a4a99'; m.lineWidth = 1.5; m.setLineDash([3, 4]); m.beginPath(); aim.path.forEach(([x, y], i) => i ? m.lineTo(X + x * s, Y - y * s) : m.moveTo(X + x * s, Y - y * s)); m.stroke(); m.setLineDash([]); }
    for (const q of list) { const x = X + q.x * s, y = Y - q.y * s, r = Math.max(3.4, R * s); if (q.out) continue; m.fillStyle = '#5d666c'; m.beginPath(); m.arc(x, y, r, 0, 7); m.fill(); m.fillStyle = COL[q.t]; m.beginPath(); m.arc(x, y, r * 0.72, 0, 7); m.fill(); if (lit.has(q.id)) { m.strokeStyle = '#fff'; m.lineWidth = 2; m.beginPath(); m.arc(x, y, r + 1.6, 0, 7); m.stroke(); m.strokeStyle = '#0b2a4a'; m.lineWidth = 1; m.beginPath(); m.arc(x, y, r + 3, 0, 7); m.stroke(); } }
    if (aim) { const x = X + aim.x * s; m.strokeStyle = '#0b1f38'; m.lineWidth = 4; m.lineCap = 'round'; m.beginPath(); m.moveTo(x, Y); m.lineTo(x, Y - 15); m.moveTo(x - 6, Y); m.lineTo(x + 6, Y); m.stroke(); m.strokeStyle = COL[S.turn]; m.lineWidth = 2; m.beginPath(); m.moveTo(x, Y); m.lineTo(x, Y - 15); m.moveTo(x - 6, Y); m.lineTo(x + 6, Y); m.stroke(); }
  }
  const ZONES = [[0, powerTo(HOG), '#64748b', ''], [powerTo(HOG), powerTo(-HOUSE), '#22a565', 'Guard'], [powerTo(-HOUSE), powerTo(HOUSE), '#2f63cf', 'House'], [powerTo(HOUSE), KNEE, '#64748b', ''], [KNEE, 0.9, '#e8862a', 'Takeout'], [0.9, 1, '#d92b35', 'Peel']];
  function gauge(p, my) {
    const W = wrap.clientWidth, Hh = wrap.clientHeight, small = W < 560, w = small ? 20 : 26, hh = Math.min(330, Hh * 0.42), x = W - w - (small ? 12 : 22), y = Hh - hh - (small ? 118 : 104); const Yp = v => y + hh * (1 - v);
    g.fillStyle = '#071a2ecc'; g.beginPath(); g.roundRect(x - 58, y - 12, w + 68, hh + 24, 8); g.fill(); g.font = '700 13px Rajdhani, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const [a, b, c, n] of ZONES) { g.fillStyle = c; g.globalAlpha = p > a ? 1 : 0.42; g.fillRect(x, Yp(b), w, Yp(a) - Yp(b)); g.globalAlpha = 1; if (n) { g.fillStyle = '#e6f1f7'; g.fillText(n, x - 7, (Yp(a) + Yp(b)) / 2); } }
    const T = Yp(powerTo(0)); g.fillStyle = '#fff'; g.fillRect(x - 2, T - 1, w + 4, 2);   // the tee
    const lp = lastPw[S.seat]; if (my && lp != null) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.moveTo(x + w + 8, Yp(lp) - 5); g.lineTo(x + w + 1, Yp(lp)); g.lineTo(x + w + 8, Yp(lp) + 5); g.fill(); }   // where you let go last time
    if (p > 0) { g.fillStyle = '#ffffff66'; g.fillRect(x, Yp(p), w, Yp(0) - Yp(p)); g.fillStyle = '#fff'; g.fillRect(x - 5, Yp(p) - 2, w + 10, 4); } g.textBaseline = 'alphabetic';
  }
  function views(l, dt, list) {
    const A = r3 ? r3.aspect() : 1, tall = clamp((1.15 - A) / 0.65, 0, 1), house = { p: [0, mix(-7.6, -11.2, tall), mix(5.6, 8.2, tall)], l: [0, mix(-0.9, -1.3, tall), 0] }, top = { p: [0, mix(-4.2, -5.4, tall), mix(7.8, 11.5, tall)], l: [0, mix(-0.3, -0.9, tall), 0] }; let c;
    if (S.ph === 'dress') c = { p: [0, mix(-6, -8.3, tall), 1.35], l: [0, -1.8, mix(0.5, 0.05, tall)] };
    else if (S.ph === 'meas') { const d = 1.15 + Math.max(...(S.ms || []).map(q => q[1])) / 100 * mix(2.3, 4.9, tall); c = { p: [0, -0.02, d], l: [0, 0, 0] }; }
    else if (play) { const f = play.f, a = 0.5 + (now() - play.t) / 9000, d = mix(2.7, 4.7, tall); c = { p: [f[0] + Math.sin(a) * d, f[1] - Math.cos(a) * d, 1.05], l: [f[0], f[1], 0.05] }; }
    else if (S.ph === 'aim') c = peek ? top : { p: [0, START - mix(6.2, 9.4, tall), mix(3.1, 4.3, tall)], l: [0, START + mix(11, 13, tall), 0] };
    else if (l && !(l.out && l.y < -12)) { const k = smooth((l.y + 17) / 9), f = { p: [l.x * 0.5, l.y - mix(4.6, 6.4, tall), mix(2.5, 3.5, tall)], l: [l.x * 0.6, l.y + 4.5, 0] }, u = smooth((l.y + 4) / 5); c = { p: f.p.map((v, i) => mix(v, mix(house.p[i], top.p[i], u * 0.6), k)), l: f.l.map((v, i) => mix(v, mix(house.l[i], top.l[i], u * 0.6), k)) }; const back = l.y - mix(3.6, 6.6, tall); if (c.p[1] > back) { c.p[1] = back; c.l[1] = Math.min(c.l[1], back + mix(7, 9.4, tall)); } } else c = top;
    const cut = (play ? 'r' : S.ph === 'dress' ? 'd' : S.ph === 'meas' ? 'm' : '') + (S.ph === 'aim' ? 'a' : ''); const jump = views.k !== cut && (views.k + cut).replace('a', '') !== ''; views.k = cut;
    if (!cam || jump || Math.abs(cam.p[1] - c.p[1]) > 14) { if (cam) { fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go'); } cam = { p: [...c.p], l: [...c.l] }; } else { const e = 1 - Math.exp(-dt * (S.ph === 'roll' ? 6 : 3.2)); for (const n of ['p', 'l']) c[n].forEach((v, i) => cam[n][i] += (v - cam[n][i]) * e); } return cam;
  }
  function draw() {
    raf = requestAnimationFrame(draw); const raw = performance.now(), real = (raw - last) / 1000, dt = S?.pa ? 0 : Math.min(0.05, real); if (S?.pa) idle += raw - last; last = raw; const now = raw - idle; if (rec.length > 1200) rec.splice(0, 200); if (!S) return; const my = act() >= 0;
    if (my && !charge) { const v = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); if (v) setAim(bx + v * dt * 0.9); }
    if (charge) { const q = (now - charge.t) / 1000 / FULL % 2; charge.p = q <= 1 ? q : 2 - q; tellAim(); if (!my) charge = null; }   // hold too long and it comes back down
    const sw = sweeper(); if (now - swAt > 90) { const d = (now - swAt) / 1000; swAt = now; const v = sw < 0 ? 0 : Math.max(clamp(rub / d / 750, 0, 1), holdSw ? 0.85 : 0); rub = 0; if (v > 0.06) send(sw, { sw: Math.round(v * 100) / 100 }); }
    let list = shown(pace.t()); if (S.ph === 'roll' && !S.pa) rec.push({ t: now, S: list.map(q => ({ ...q })) }); if (play) list = playing(now) || list; const l = play ? null : live(list), lit = S.ph === 'roll' || play || S.m === 'skills' ? new Set() : cnt(list), aim = S.ph === 'aim' ? { x: my ? bx : S.a[0], sp: my ? sp : S.a[1], p: my ? charge?.p || 0 : S.a[2] } : null; if (aim) aim.path = S.gd ? guideFor(aim.x, aim.sp) : [];
    for (const q of list) { if (q.out) { let e = gone.get(q.id); if (!e) gone.set(q.id, e = { t: now }); q.vis = clamp(1 - (now - e.t - 350) / 600, 0, 1); } else { gone.delete(q.id); q.vis = 1; } q.lit = lit.has(q.id); }
    if (S.ph === 'dress') list.length = 0; if (aim) list.push({ id: -1 - S.turn, t: S.turn, x: 0, y: START, a: aim.sp * -0.5, vis: 1, lit: false });
    const v = l && prev?.get(l.id) ? Math.hypot(l.x - (draw.x ?? l.x), l.y - (draw.y ?? l.y)) / Math.max(0.004, dt) : 0; draw.x = l?.x; draw.y = l?.y; draw.v = mix(draw.v || 0, S.ph === 'roll' ? Math.min(12, v) : 0, 0.15);
    loop('slide', draw.v > 0.05 ? clamp(draw.v / 7, 0.05, 1) * 0.5 : 0, 0.75 + clamp(draw.v / 10, 0, 1) * 0.45); loop('sweep', S.ph === 'roll' && !S.pa && S.sw > 0.05 ? 0.15 + S.sw * 0.5 : 0, 0.85 + S.sw * 0.3);
    const c = views(l, dt, list); let off = null; if (r3 && sw >= 0 && rubX && l) { const q = r3.pick(rubX[0], rubX[1]); if (q) off = clamp(q[0] - l.x, -0.26, 0.26); }
    g.clearRect(0, 0, wrap.clientWidth, wrap.clientHeight);
    if (r3) r3.render({ col: S.col, crew: { ph: S.ph, shot: S.n, turn: S.turn, live: l, sw: S.sw, v: draw.v || 0, off, peek, aim: aim?.x || 0, sweepTeam: l && l.y > 0 && S.m !== 'skills' ? 1 - l.t : S.turn, replay: !!play || S.ph === 'meas', cheer: now < cheer, cheerTeam, sides: S.sd.length, ok: S.sd.map(q => q[3]) }, stones: list, mark: aim ? { x: aim.x, t: S.turn } : null, sweep: S.ph === 'roll' && l && !l.out && S.sw > 0.05 ? { x: l.x, y: l.y, k: S.sw, t: l.y < 0 ? l.t : 1 - l.t, off } : null, cam: c, dt, real }); else if (no3) flatView(list, lit, aim); else return;
    if (aim && r3) lines(aim, now); if (r3 && S.ph === 'roll' && S.pj && l) target(now); if (play && r3) tagReplay(now); if (S.ph === 'meas' && r3) measure(now, list); if (aim && (my || aim.p > 0)) gauge(aim.p, my); if (!map.hidden) drawMap(list.filter(q => q.id > 0), lit, aim);
  }
  function lines(aim, now) {   // the aim from the stone to the broom, and a pointer over the far-away broom
    const P = r3.project; g.lineCap = 'round'; if (!peek) { const a = P(0, START + 0.35), b = P(aim.x, 0); g.strokeStyle = COL[S.turn]; g.globalAlpha = 0.75; g.lineWidth = 2; g.setLineDash([2, 8]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    g.strokeStyle = '#10365e'; g.globalAlpha = 0.55; g.lineWidth = 2; g.setLineDash([6, 7]); g.beginPath(); let on = false; for (const [x, y] of aim.path) { if (cam && y < cam.p[1] + 2) continue; const q = P(x, y); on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    if (!peek) { const [x, y] = P(aim.x, 0, 1.45), b = Math.sin(now / 260) * 2.5; g.fillStyle = COL[S.turn]; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 3 + b); g.lineTo(x - 8, y - 17 + b); g.lineTo(x + 8, y - 17 + b); g.closePath(); g.stroke(); g.fill(); }
  }
  // where it will stop: a dashed ring if left alone, a solid one if swept all the way
  function target(now) {
    const p = S.pj, ringAt = (x, y, dash, a) => { const c = r3.project(x, y), q = r3.project(x + R * 1.15, y), z = r3.project(x, y + R * 1.15); if (!c[2]) return; const rx = Math.max(5, Math.abs(q[0] - c[0])), ry = Math.max(2.5, Math.abs(z[1] - c[1])); for (const [w, col] of [[5, '#06223c'], [2.5, '#ffffff']]) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash && w < 5 ? [5, 5] : []); g.beginPath(); g.ellipse(c[0], c[1], rx, ry, 0, 0, 7); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; };
    if (p[1] < BACK + 1) ringAt(p[0], p[1], true, 0.75); if (p[4] < BACK + 1 && Math.hypot(p[3] - p[0], p[4] - p[1]) > 0.25) ringAt(p[3], p[4], false, 0.5);
  }
  // ---------- slow motion ----------
  function startReplay() { if (rec.length < 20) return; const end = rec[rec.length - 1].t, from = recHit ? recHit - 900 : end - 3200, to = recHit ? Math.min(end, recHit + 2000) : end, k = Math.max(0, rec.findIndex(q => q.t >= from)), at = rec.reduce((a, q) => q.t <= (recHit || end) ? q : a, rec[k]), m = at.S.find(q => q.id === recId) || at.S.at(-1); play = { t: now(), a: rec[k].t, b: to, f: [m.x * 0.7, clamp(m.y * 0.75, -5, 1.2)], rows: rec.slice(k) }; }
  let recId = 0; const playing = now => { const t = play.a + Math.max(0, now - play.t - 250) * 0.45; if (t > play.b + 500) { play = null; return null; } let i = play.rows.findIndex(q => q.t >= t); if (i < 0) i = play.rows.length - 1; const B = play.rows[i], A = play.rows[Math.max(0, i - 1)], u = B.t > A.t ? clamp((t - A.t) / (B.t - A.t), 0, 1) : 1; return B.S.map(q => { const p = A.S.find(z => z.id === q.id) || q; return { ...q, x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), a: mix(p.a, q.a, u) }; }); };
  function tagReplay(now) { const x = wrap.clientWidth / 2, y = wrap.clientWidth < 641 ? 108 : 96; g.font = '700 20px Rajdhani, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#071a2ed9'; g.beginPath(); g.roundRect(x - 58, y - 20, 116, 30, 5); g.fill(); g.fillStyle = Math.sin(now / 260) > -0.3 ? '#ff5a5a' : '#ff5a5a55'; g.beginPath(); g.arc(x - 40, y - 5, 5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText('Replay', x + 10, y + 2); }
  // ---------- the measure ----------
  function measure(now, list) {
    if (!S.ms) return; const k = clamp((now - meas - 500) / 1700, 0, 1), done = k >= 1, best = Math.min(...S.ms.map(q => q[1])), O = r3.project(0, 0, 0.12);
    S.ms.forEach(([id, d], i) => { const q = list.find(z => z.id === id); if (!q) return; const p = r3.project(q.x * k, q.y * k, 0.12), e = r3.project(q.x, q.y, 0.12); g.strokeStyle = '#06223c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(p[0], p[1]); g.stroke(); g.strokeStyle = '#ffe14a'; g.lineWidth = 3.5; g.stroke(); const X = clamp(e[0], 74, wrap.clientWidth - 74), Y = e[1] + (e[1] >= O[1] ? 62 : -48), win = done && d === best; g.fillStyle = win ? '#1f9d57' : '#071a2ee6'; g.beginPath(); g.roundRect(X - 62, Y - 21, 124, 34, 5); g.fill(); g.font = '700 21px Rajdhani, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`${(d * k).toFixed(1)} cm`, X, Y + 3); });
  }
  // for devices without 3D: the house from above, filling the screen
  function flatView(list, lit, aim) { const W = wrap.clientWidth, Hh = wrap.clientHeight, s = Math.min(W / 5.1, (Hh - 130) / 10.5), X = W / 2, Y = 96 + 2.2 * s; flat = { x: X, s }; g.fillStyle = '#1687b4'; g.fillRect(0, 0, W, Hh); g.fillStyle = ICE; g.fillRect(X - HALF * s, 0, HALF * 2 * s, Hh); g.save(); g.beginPath(); g.rect(X - HALF * s, 0, HALF * 2 * s, Hh); g.clip(); paintEnd(g, s, X, Y); topDown(g, s, X, Y, list.filter(q => q.id > 0), lit, aim); g.restore(); }
  function loop(n, vol, rate) { let l = loops[n]; if (!l && vol > 0) l = loops[n] = loopSound('curl-' + n); l?.set(vol * MIX, rate); }

  raf = requestAnimationFrame(draw);
  return {
    update(s) {
      if (dead) return; pace.got(); prev = S && !(S.m === 'skills' && s.ph === 'aim') ? new Map(S.S.map(q => [q[0], q])) : null; const was = S; S = s; COL[0] = hex(s.col[0]); COL[1] = hex(s.col[1]);
      if (s.ph === 'roll' && was?.ph !== 'roll') { rec.length = 0; recHit = 0; recId = s.live; play = null; } if (was?.ph === 'roll' && s.ph === 'look' && s.rp) setTimeout(() => { if (dead || S.ph !== 'look') return; if (see.replays) startReplay(); else if (ctx.players.filter(p => !p.bot).length < 2) setTimeout(() => { if (!dead && S.ph === 'look') send(mine[0], { go: 1 }); }, 1000); }, 900); if (play && s.ph !== 'look') play = null; if (s.ph === 'meas' && was?.ph !== 'meas') meas = now();
      if (s.ph === 'aim' && (!was || was.k !== s.k || was.end !== s.end || was.ph !== 'aim')) { charge = null; bx = 0; holdSw = false; sp = s.a[1]; peek = false; gone.clear(); }
      for (const e of s.ev) { if (e[0] === 'hit') { if (!recHit) recHit = now(); const k = clamp(e[1] / 5, 0, 1); snd('hit', 0.12 + k * 0.9, 1.08 - k * 0.16, 'tock'); r3?.puff(e[2], e[3], 4 + k * 26, 0.4 + k * 1.6); if (e[1] > 1.5) buzz(Math.round(10 + k * 25)); } else if (e[0] === 'wow') { snd('crowd', 0.75, 1, 'good'); cheer = now() + 2600; cheerTeam = s.ph === 'end' ? s.line[0].at(-1) ? 0 : 1 : s.turn; } else if (e[0] === 'back') sfx('bad'); else if (e[0] === 'go') { shotSeen = s.n; if (s.ph === 'roll') peek = false; } }
      if (s.ph === 'roll' && s.sw > 0.6 && yelled !== s.n) { yelled = s.n; if (Math.random() < 0.45) snd('yell', 0.4, 0.96 + Math.random() * 0.08); }
      const tl = s.tl >= 0 && s.tl <= 20 ? String(s.tl) : ''; if (clock.textContent !== tl) clock.textContent = tl; board(); ctl(); message(); sheet(); drawHeld();
    },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); r3?.destroy(); for (const l of Object.values(loops)) l?.stop(); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
    _dbg: () => ({ S, bx, sp, cam }),
  };
}
