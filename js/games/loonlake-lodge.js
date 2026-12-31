// Reel Lakes: the Lodge. Fish you landed hang on the wall and sing, and swim in the tank, where they are fed once a day.
import { h, toast } from '../ui.js';
import { audio, isMuted, buzz } from '../sfx.js';
import { LAKES } from './loonlake-core.js';
import { FISH, THINGS, load, landed, starTotal, fedToday, feed, buy, place } from './loonlake-save.js';
import { Choir, SONGS, DOES, learn, forget, knows } from './loonlake-song.js';
import { pic, img, bg, button, chart, snd, still } from './loonlake-view.js';

// a fish is a sheet of eight frames, four across. sing: 0 at rest, 1 to 3 turning to you, 4 and 5 mouth open, 6 and 7 with a flick of the tail. swim: one beat of the tail
const frame = (el, i) => { el.style.backgroundPosition = `${i % 4 / 3 * 100}% ${i >> 2 ? 100 : 0}%`; };
export const fishPic = (id, how, at = 0) => { const el = h('i', { class: 'fish', style: bg(`fish/${id}-${how}`) }); frame(el, at); return el; };
const a = n => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n.toLowerCase();

export class Lodge {
  constructor(lake, tab = 'wall', news) { this.lake = lake; this.song = SONGS[0]; this.root = lake.root; lake.mode = 'lodge'; this[tab](news); }
  frame(kind, name, ...kids) {
    this.quiet(); cancelAnimationFrame(this.raf); this.lake.close(); this.root.className = `loon at-lodge ${kind}`;
    this.root.replaceChildren(h('div', { class: 'loon-back', style: bg(kind) }), ...kids, h('div', { class: 'loon-top' }, this.lake.hud(['coin', 'star']), h('button', { class: 'loon-bar round', 'aria-label': 'Back to the map', onclick: () => this.leave() }, '✕')), h('div', { class: 'loon-name' }, h('h2', null, name[0]), this.sub = h('p', null, name[1]))); this.lake.worms();
  }
  leave() { this.quiet(); forget(this.song.id); cancelAnimationFrame(this.raf); snd('tap'); this.lake.map(); }
  tab(art, name, on, cls) { return h('button', { class: 'loon-thing ' + cls, onclick: () => { snd('tap'); on(); } }, h('span', null, art), name); }

  // ---------- the singing wall ----------
  wall(news) {
    const s = load(), have = landed(s), stars = starTotal(s, LAKES[0]), next = FISH[have.length]; this.have = have.map(f => f.id); this.mounts = {}; if (!isMuted()) learn(this.song.id, this.have);
    const grid = h('div', { class: 'mounts' }, FISH.map((f, k) => {
      const on = k < have.length, fish = fishPic(f.id, 'sing'); fish.style.setProperty('--size', f.size);
      return this.mounts[f.id] = h('button', { class: 'mount' + (on ? '' : ' none'), 'aria-label': on ? `${f.name}, ${DOES[f.id]}. Tap to hear it` : `${f.name}, landed at ${f.stars} stars`, onclick: () => on ? this.tap(f.id) : this.tell(f, stars) }, img('plaque'), on ? h('u') : null, fish, h('b', null, on ? f.name : `${f.stars} ★`), on ? h('small', null, DOES[f.id]) : null);
    }));
    this.go = button('Everybody!', have.length ? () => this.show ? this.quiet() : this.add(this.have) : null); this.hint = next ? `${have.length} of 8 · next is ${a(next.name)} at ${next.stars} ★` : 'Tap a fish to hear its tune';
    const step = (d, sign, label) => h('button', { class: 'loon-bar round', 'aria-label': label, onclick: () => this.turn(d) }, sign); this.title = h('span', null, this.song.name);
    this.frame('wall', [[step(-1, '‹', 'Song before'), this.title, step(1, '›', 'Next song')], this.hint], h('div', { class: 'beams' }, h('i'), h('i'), h('i')), grid, h('div', { class: 'loon-foot' }, this.tab([img('tankicon')], 'Tank', () => this.tank(), 'tankicon'), this.go, this.tab(chart(this.lake.lake), 'Map', () => this.leave(), 'chart')));
    const el = news && this.mounts[news]; if (el) { el.scrollIntoView?.({ block: 'nearest' }); if (!still()) el.animate([{ scale: 1.9, rotate: '-9deg', opacity: 0 }, { scale: .95, rotate: '2deg', opacity: 1, offset: .7 }, { scale: 1, rotate: '0deg', opacity: 1 }], { duration: 620, easing: 'ease-in' }); setTimeout(() => { snd('boot', .7); buzz(20); }, 430); setTimeout(() => { if (el.isConnected && !this.show) this.tap(news); }, 900); }
  }
  tell(f, stars) { snd('no'); toast(`${f.name}: ${f.stars - stars} more star${f.stars - stars > 1 ? 's' : ''} on Loon Lake`); }
  // another song; whoever was singing carries on with it
  turn(d) { const who = this.show?.who, was = this.song; snd('tap'); this.quiet(); forget(was.id); this.song = SONGS[(SONGS.indexOf(was) + d + SONGS.length) % SONGS.length]; this.title.textContent = this.song.name; if (who) this.add(who); else if (!isMuted()) learn(this.song.id, this.have); }
  tap(id) { if (!this.show?.parts[id]) { this.add([id]); return; } this.show.leave(id); this.rest(id); if (this.show.who.length) this.count(); else this.quiet(); }
  // these fish join in. The first time a song is picked its recordings have to arrive first
  async add(ids) {
    const song = this.song.id; if (isMuted()) { if (!this.show) toast('The sound is off, so they are only miming'); } else if (!knows(song, ids)) { this.sub.textContent = 'Warming up…'; await learn(song, ids); if (!this.go.isConnected || this.song.id !== song) return; }
    if (!this.show) { this.lake.choir = true; this.lake.music(); this.show = new Choir(audio(), song); this.came = {}; this.last = {}; this.root.classList.add('singing'); this.go.firstChild.textContent = 'Stop'; this.dance(this.show); }
    for (const id of ids) this.show.join(id); this.count();
  }
  count() { const n = this.show.who.length; this.sub.textContent = ['', 'Solo', 'Duet', 'Trio', 'Quartet', 'Five of them', 'Six of them', 'Seven of them', 'The whole wall!'][n]; this.root.classList.toggle('giant', n === FISH.length); }
  rest(id) { const el = this.mounts[id]; el.classList.remove('loud', 'in'); frame(el.querySelector('.fish'), 0); }
  dance(show) {
    const step = () => {
      if (this.show !== show) return; if (!this.root.isConnected || document.hidden || !this.go.isConnected) { this.quiet(); return; }
      const { who } = show, now = show.now(), beat = Math.max(0, now / show.beat), big = who.length === FISH.length;
      who.forEach((id, k) => {
        const el = this.mounts[id], age = show.on(id), base = Math.min(3, Math.max(0, Math.floor((now - show.parts[id].from + .2) / .07))), flick = big && Math.floor(beat * 2 + k) % 2;
        const f = base < 3 ? base : age == null ? flick ? 6 : 3 : age < .06 ? 4 : flick ? 7 : 5; if (this.last[id] !== f) { this.last[id] = f; frame(el.querySelector('.fish'), f); }
        el.classList.add('in'); el.classList.toggle('loud', age != null); if (age != null && !still()) { const n = now - age; if (Math.abs((this.came[id] ?? -9) - n) > .05) { this.came[id] = n; if (who.length === 1 || (Math.floor(n * 7) + k) % (who.length > 4 ? 4 : 2) === 0) this.note(el, k); } }
      });
      if (!still()) this.root.style.setProperty('--beat', (1 - (beat % 1)).toFixed(2)); requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
  note(el, k) { const n = h('i', { class: 'note', style: { color: ['#ffe27a', '#9fe8ff', '#ffb0a0', '#b8f59a'][k % 4] } }, '♪♫'[Math.random() * 2 | 0]); el.append(n); n.animate([{ translate: '0 0', opacity: 0, scale: .5 }, { opacity: 1, scale: 1, offset: .2 }, { translate: `${-10 - Math.random() * 26}px ${-46 - Math.random() * 26}px`, rotate: `${Math.random() * 40 - 20}deg`, opacity: 0, scale: 1.1 }], { duration: 1100, easing: 'ease-out', fill: 'both' }).finished.then(() => n.remove(), () => n.remove()); }
  quiet() {
    if (!this.show) return; const { who } = this.show; this.show.end(); this.show = null; this.lake.choir = false; this.root.classList.remove('singing', 'giant'); who.forEach(id => this.rest(id));
    if (this.go.isConnected) { this.go.firstChild.textContent = 'Everybody!'; this.sub.textContent = this.hint; }
  }

  // ---------- the tank ----------
  tank() {
    const s = load(), have = landed(s), next = FISH[have.length]; this.food = []; const water = this.water = h('div', { class: 'water', onpointerdown: e => { if (e.target === water) this.drop(e.offsetX, Math.min(e.offsetY, 60)); } });
    this.meal = button(fedToday(s) ? 'Fed today' : 'Feed the fish', have.length ? () => this.dinner() : null);
    this.frame('tank', ['The tank', !have.length ? `Your first fish is ${a(next.name)} at ${next.stars} ★` : fedToday(s) ? 'Full bellies. Tap the water for a snack' : `Feed them for ${have.length * 5} coins`], water, h('div', { class: 'loon-foot' }, this.tab([img('plaque'), fishPic(have.at(-1)?.id || 'perch', 'sing', 4)], 'Wall', () => this.wall(), 'lodge'), this.meal, this.tab([img('box')], 'Decorate', () => this.shop(), 'box')));
    this.things(); const W = water.clientWidth, H = water.clientHeight, unit = this.unit = Math.min(210, Math.max(120, W * .3, H * .26));
    this.school = have.map((f, k) => { const el = fishPic(f.id, 'swim'), w = unit * f.size; el.classList.add('swims'); el.style.width = `${w}px`; el.style.zIndex = k % 3 === 0 ? 1 : 4; water.append(el); return { el, w, h: w / 2, x: W * (.15 + .7 * Math.random()), y: H * (.12 + .6 * ((k * .37 + .2) % 1)), vx: 0, vy: 0, face: k % 2 ? 1 : -1, turn: k % 2 ? 1 : -1, beat: Math.random() * 8, rest: 0, deep: .1 + .72 * ((k * .37 + .2) % 1) }; });
    let was = performance.now(); const loop = now => { if (!water.isConnected) return; const dt = Math.min(.05, (now - was) / 1000); was = now; this.swim(dt, now / 1000); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
  }
  swim(dt, now) {
    const W = this.water.clientWidth, H = this.water.clientHeight;
    for (const f of this.food) { f.y += f.v * dt; f.x += Math.sin(now * 2 + f.v) * 9 * dt; if (f.y > H * .9) f.v = 0; f.el.style.translate = `${f.x}px ${f.y}px`; f.age += dt; if (f.age > 14) this.eaten(f); }
    for (const f of this.school) {
      const bait = this.food.length && this.food.reduce((b, x) => { const d = Math.hypot(x.x - f.x, x.y - f.y) * (x.by && x.by !== f ? 3 : 1); return !b || d < b[1] ? [x, d] : b; }, null)?.[0];
      if (bait) { f.to = [bait.x, bait.y]; bait.by ||= f; } else if (!f.to || f.bait || Math.hypot(f.to[0] - f.x, f.to[1] - f.y) < 40 || (f.rest -= dt) < -9) { f.to = [W * (.08 + Math.random() * .84), H * Math.min(.8, Math.max(.08, f.deep + (Math.random() - .5) * .26))]; f.rest = Math.random() * 3; } f.bait = bait;
      const dx = f.to[0] - f.x, dy = f.to[1] - f.y, d = Math.hypot(dx, dy) || 1, top = still() ? 14 : bait ? 190 : 34 + 16 * Math.sin(now * .4 + f.w), k = Math.min(1, dt * (bait ? 3.4 : 1.1)); f.vx += (dx / d * top - f.vx) * k; f.vy += (dy / d * top * .7 - f.vy) * k;
      for (const o of this.school) if (o !== f) { const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy * 2); if (od < 90 && od) { f.vy += Math.sign(oy || 1) * (90 - od) * .5 * dt; } }
      f.x += f.vx * dt; f.y += f.vy * dt; if (Math.abs(f.vx) > 6) f.face = f.vx > 0 ? -1 : 1; f.turn += (f.face - f.turn) * Math.min(1, dt * 7); const speed = Math.hypot(f.vx, f.vy); f.beat = (f.beat + dt * (4 + speed * .075)) % 8;
      const tilt = Math.max(-22, Math.min(22, Math.atan2(f.vy, Math.abs(f.vx) + 14) * 57)) * -Math.sign(f.turn); frame(f.el, Math.floor(f.beat)); f.el.style.transform = `translate(${f.x - f.w / 2}px, ${f.y - f.h / 2}px) scaleX(${Math.abs(f.turn) < .12 ? .12 * Math.sign(f.turn || 1) : f.turn}) rotate(${tilt * Math.sign(f.turn)}deg)`;
      if (bait) { const mx = f.x - f.w * .36 * Math.sign(f.turn); if (Math.hypot(bait.x - mx, bait.y - f.y) < f.w * .2) { this.eaten(bait, f); f.el.animate([{ scale: 1 }, { scale: 1.13 }, { scale: 1 }], { duration: 220 }); } }
    }
  }
  drop(x, y, coin) { if (this.food.length > 40) return; const el = h('i', { class: 'flake', style: { rotate: `${Math.random() * 360}deg` } }); this.water.append(el); this.food.push({ el, x, y, v: 46 + Math.random() * 34, age: 0, coin }); }
  eaten(f, who) { f.el.remove(); this.food.splice(this.food.indexOf(f), 1); if (!who) return; snd('land', 1.5); if (f.coin) { snd('star', 1 + Math.random() * .3); const el = h('b', { class: 'earn', style: { left: `${who.x}px`, top: `${who.y}px` } }, img('coin'), '+5'); this.water.append(el); el.animate([{ translate: '-50% -50%', opacity: 0, scale: .6 }, { translate: '-50% -110%', opacity: 1, scale: 1.1, offset: .25 }, { translate: '-50% -230%', opacity: 0, scale: 1 }], { duration: 1300, easing: 'ease-out', fill: 'both' }).finished.then(() => el.remove(), () => el.remove()); } }
  dinner() {
    const W = this.water.clientWidth, n = this.school.length, paid = feed(); snd('lily'); for (let i = 0; i < (paid ? n + 8 : 6); i++) setTimeout(() => { if (this.water.isConnected) this.drop(W * (.12 + Math.random() * .76), 8, paid && i < n); }, i * 90);
    if (paid) { this.meal.firstChild.textContent = 'Fed today'; this.root.querySelector('.loon-name p').textContent = `+${paid} coins. See you tomorrow`; this.lake.worms(); }
  }
  // what stands in the tank. Slide a thing along to move it
  things() {
    this.water.querySelectorAll('.stands').forEach(e => e.remove()); const { tank } = load(), W = () => this.water.clientWidth;
    for (const t of THINGS) {
      const x = tank.put?.[t.id]; if (x == null) continue; const el = h('button', { class: 'stands ' + t.id + (t.top ? ' top' : ''), 'aria-label': `${t.name}. Slide it to move it`, style: `left: ${x * 100}%; --w: ${t.w}` }, img(t.id)); let from = null;
      el.onpointerdown = e => { from = e.clientX - parseFloat(el.style.left) / 100 * W(); el.setPointerCapture(e.pointerId); el.classList.add('held'); }; el.onpointermove = e => { if (from != null) el.style.left = `${Math.max(4, Math.min(96, (e.clientX - from) / W() * 100))}%`; };
      el.onpointerup = el.onpointercancel = () => { if (from == null) return; from = null; el.classList.remove('held'); place(t.id, parseFloat(el.style.left) / 100); snd('land'); }; el.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { el.style.left = `${Math.max(4, Math.min(96, parseFloat(el.style.left) + d))}%`; place(t.id, parseFloat(el.style.left) / 100); } }; this.water.append(el);
    }
  }
  shop() {
    const s = load(), own = s.tank.own || [], put = s.tank.put || {}, again = () => { this.things(); this.lake.worms(); this.shop(); };
    this.lake.open(h('h3', null, 'Decorate'), h('p', null, h('span', { class: 'have' }, img('coin'), s.coins.toLocaleString())), h('div', { class: 'shop' }, THINGS.map(t => { const mine = own.includes(t.id), out = put[t.id] != null; return h('button', { class: mine ? 'mine' : '', disabled: !mine && s.coins < t.cost, onclick: () => { if (mine) { place(t.id, out ? null : .5); snd('tap'); } else { if (!buy(t.id)) return; snd('win'); } again(); } }, img(t.id), h('b', null, t.name), mine ? h('small', null, out ? 'Put away' : 'Put out') : h('small', { class: 'price' }, img('coin'), String(t.cost))); })), button('Done', () => this.lake.close(), 'blue', 'low'));
  }
}
