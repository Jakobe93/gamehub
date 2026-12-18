// Real-time sessions (snake arena, station game). The host's device runs the world at a fixed rate:
// it takes everyone's latest input, steps the game, and sends each player a small snapshot of what they can see.
// Games export: setup(players, opts), input(st, seat, inp), step(st, dt, now), snapshot(st, seat, frame),
// botInput(st, seat, now) and mount(el, ctx) -> { update(snap), destroy() } for drawing.
export class RTSession {
  constructor(game, players, opts = {}) {
    this.game = game; this.players = players; this.dead = false;
    this.state = game.setup(players.map(p => ({ name: p.name, bot: !!p.bot, ...(p.bot ? { level: p.level || 2 } : {}) })), opts.options || {});
    this.hz = game.meta.hz || 15;
    this.frame = 0; this.sinks = new Map(); // seat -> fn(snapshot)
    this.over = false;
  }
  input(seat, inp) { if (!this.dead && inp && typeof inp === 'object') try { this.game.input(this.state, seat, inp); } catch { } }
  // where to send each seat's snapshots: a local renderer or a network send
  sink(seat, fn) { if (fn) this.sinks.set(seat, fn); else this.sinks.delete(seat); }
  start() {
    let last = performance.now();
    const tick = () => {
      if (this.dead) return;
      const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
      const st = this.state;
      this.players.forEach((p, s) => { if (p.bot) try { const i = this.game.botInput(st, s, now); if (i) this.game.input(st, s, i); } catch (e) { console.error(e); } });
      this.game.step(st, dt, now);
      this.frame++;
      for (const [s, fn] of this.sinks) { try { fn(this.game.snapshot(st, s, this.frame)); } catch (e) { console.error(e); } }
      if (st.done && !this.over) { this.over = true; this.onDone?.(st.done); }
    };
    this.timer = setInterval(tick, 1000 / this.hz);
  }
  stop() { this.dead = true; clearInterval(this.timer); this.sinks.clear(); }
}

// Pointer/keyboard steering shared by the arena games: an angle from the screen centre, plus a boost button
export function steering(canvas, onChange) {
  let angle = 0, boost = false, keys = new Set();
  const send = () => onChange({ a: Math.round(angle * 1000) / 1000, b: boost ? 1 : 0 });
  const fromPoint = (x, y) => { const r = canvas.getBoundingClientRect(); angle = Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)); send(); };
  const mm = e => fromPoint(e.clientX, e.clientY);
  const md = e => { if (e.pointerType === 'mouse') { boost = true; send(); } else fromPoint(e.clientX, e.clientY); };
  const mu = e => { if (e.pointerType === 'mouse') { boost = false; send(); } };
  const tm = e => { const t = e.touches[0]; if (t) fromPoint(t.clientX, t.clientY); e.preventDefault(); };
  const kd = e => {
    if (e.code === 'Space') { boost = true; send(); e.preventDefault(); return; }
    keys.add(e.code); keyAngle();
  };
  const ku = e => { if (e.code === 'Space') { boost = false; send(); return; } keys.delete(e.code); };
  const keyAngle = () => {
    let x = 0, y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x--; if (keys.has('ArrowRight') || keys.has('KeyD')) x++;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y--; if (keys.has('ArrowDown') || keys.has('KeyS')) y++;
    if (x || y) { angle = Math.atan2(y, x); send(); }
  };
  canvas.addEventListener('pointermove', mm); canvas.addEventListener('pointerdown', md); window.addEventListener('pointerup', mu);
  canvas.addEventListener('touchstart', tm, { passive: false }); canvas.addEventListener('touchmove', tm, { passive: false });
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  return {
    setBoost(v) { boost = v; send(); },
    destroy() { canvas.removeEventListener('pointermove', mm); canvas.removeEventListener('pointerdown', md); window.removeEventListener('pointerup', mu); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
  };
}

// Canvas sizing for the arena games: sharp on phones but capped in total pixels, so big or high-DPI
// screens (and computers without GPU drawing) don't have to fill millions of pixels every frame.
export function fitCanvas(cv, wrap, g, maxPx = 1.6e6) {
  return () => {
    const r = wrap.getBoundingClientRect(), area = Math.max(1, r.width * r.height);
    const d = Math.max(0.75, Math.min(2, devicePixelRatio || 1, Math.sqrt(maxPx / area)));
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); g.setTransform(d, 0, 0, d, 0, 0);
  };
}
// Smooth motion between snapshots: track how often they really arrive (late ones included) instead of assuming 1/hz,
// so movement keeps gliding when the host or the network runs a bit slow.
export function pacer(hz) {
  let iv = 1000 / hz, at = 0;
  return {
    got() { const n = performance.now(); if (at) iv += (Math.min(250, Math.max(25, n - at)) - iv) * 0.25; at = n; },
    t() { return Math.min(1, (performance.now() - at) / iv); },
  };
}
