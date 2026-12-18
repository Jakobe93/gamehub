// Host-side game session. Runs the rules, keeps the true state, drives bots.
// Works the same in shared-screen mode and when hosting an online room.
export const rnd = n => Math.floor(Math.random() * n);
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const clone = o => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

// Shared helper for games: append to a short rolling log
export function say(st, msg) { (st.log ||= []).push(msg); if (st.log.length > 30) st.log.splice(0, st.log.length - 30); }

export class Session {
  constructor(game, players, opts = {}) {
    this.game = game;
    this.players = players;             // [{name, bot, cid}]
    this.listeners = new Set();
    this.botDelay = opts.botDelay || 750;
    this.timers = new Map();
    this.thinking = new Set();
    this.state = opts.state || game.setup(players.map(p => ({ name: p.name, bot: !!p.bot, ...(p.bot ? { level: p.level || 2 } : {}) })), opts.options || {}); // opts.state: resuming a saved game
    this.version = 0;
    this.dead = false;
    if (game.tick && !opts.noTicker) this.ticker = setInterval(() => this.act(-1, { type: '__tick' }), 500);
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.version++; for (const f of this.listeners) f(this); this.scheduleBots(); }
  turn() { return this.state.over ? [] : this.game.turn(this.state); }
  view(seat) { return this.game.view ? this.game.view(this.state, seat) : this.state; }

  // Apply an action from a seat. Returns an error string, or null when it worked.
  act(seat, action) {
    if (this.dead) return 'Game ended';
    if (action && action.type === '__tick') { // timer-driven games (Sketchy, Trivia)
      if (!this.game.tick) return null;
      const next = clone(this.state);
      if (this.game.tick(next, Date.now())) { this.state = next; this.emit(); }
      return null;
    }
    const next = clone(this.state);
    try {
      this.game.act(next, seat, action);
    } catch (e) {
      return e.message || String(e);
    }
    this.state = next;
    this.emit();
    return null;
  }

  scheduleBots() {
    if (this.dead || this.state.over) return;
    const seats = this.turn();
    for (const s of seats) {
      if (!this.players[s]?.bot || this.timers.has(s) || this.thinking.has(s)) continue;
      const t = setTimeout(() => {
        this.timers.delete(s);
        if (this.dead) return;
        if (!this.turn().includes(s)) { this.scheduleBots(); return; }
        let a;
        try { a = this.game.bot(clone(this.state), s); } catch (e) { console.error('bot crashed', e); return; }
        const v = this.version;
        this.thinking.add(s);
        Promise.resolve(a).then(move => {
          this.thinking.delete(s);
          if (this.dead || this.version !== v) { this.scheduleBots(); return; } // something changed while it thought
          const err = this.act(s, move);
          if (err) console.warn('bot move rejected', this.game.meta.id, s, move, err);
        });
      }, this.botDelay * (0.7 + Math.random() * 0.6));
      this.timers.set(s, t);
    }
  }
  // Live drawing strokes skip the full state broadcast; the game decides who may draw
  ink(seat, d) { if (!this.dead && this.game.ink && this.game.ink(this.state, seat, d)) this.onInk?.(seat, d); }
  stop() { this.dead = true; clearInterval(this.ticker); for (const t of this.timers.values()) clearTimeout(t); this.timers.clear(); }
}

// Error helper used by rules code
export function fail(msg) { throw new Error(msg); }

// Seats that should press "next round" style buttons: humans only, so bots never skip the result screen
export const humanSeats = st => { const s = st.p.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0); return s.length ? s : [0]; };
