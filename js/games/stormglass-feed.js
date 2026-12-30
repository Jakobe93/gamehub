// Stormglass, what just happened: a line for every match, ability and tide, newest first. It is read from the same events the
// board plays, so the numbers are what each move really paid. On a wide screen it fills the room under the enemy's abilities;
// where there is none (phones, duels) the newest line runs along the wood under the board, and a tap opens the rest.
import { h } from '../ui.js';
import { GLASS, kindOf } from './stormglass-core.js';
import { panel } from './stormglass-port.js';

const ANCHOR = 4, COIN = 5, FLOAT = 6, KEEP = 24, ROW = 30, MOST = 5;
const spr = g => h('i', { class: `sg-g g${g}`, title: GLASS[g] });

export class Feed {
  constructor() { this.rows = []; this.el = h('div', { class: 'so-feed' }); this.line = h('button', { class: 'so-line', 'aria-label': 'What just happened', onclick: () => this.open() }); }
  // whose screen it is; nobody's when several people share it
  set(st, ctx) { this.st = st; this.me = ctx.local && st.p.filter(p => !p.bot).length > 1 ? -1 : ctx.seat; }
  name(i, long) { const f = this.st.f[i]; return i == null ? 'Tide' : i === this.me ? 'You' : f.foe && !long ? f.name.split(' ').at(-1) : f.name; }
  row(who, r = {}) { this.rows.unshift({ who, glass: [], parts: [], dmg: new Map(), ...r }); if (this.rows.length > KEEP) this.rows.pop(); return this.rows[0]; }
  // e: an event as it is shown; was: everyone's numbers just before it
  add(e, was) {
    if (e.night || ['dusk', 'dawn', 'loot'].includes(e.k)) return;
    const top = this.rows[0], on = i => top?.who === i && !top.shut ? top : this.row(i), you = i => i === this.me, put = (i, t, c = '') => on(i).parts.push([t, c]);
    switch (e.k) {
      case 'clear': {
        const n = Array(8).fill(0), now = e.f[e.who], old = was[e.who], up = []; for (const c of e.cells) if (kindOf(c[1]) >= 0) n[kindOf(c[1])]++;
        for (let c = 0; c < 4; c++) if (now[2 + c] > old.m[c]) up.push([now[2 + c] - old.m[c], c]);
        const kinds = n.flatMap((x, c) => x && c < 7 ? [c] : []), one = kinds.length === 1 ? kinds[0] : -1, r = this.row(e.who), gold = now[8] - old.gold, sh = now[1] - old.sh;
        if (one >= 0) {
          r.glass = n[one] > 5 ? [[one, n[one]]] : Array(n[one]).fill([one, 0]); const got = up.find(x => x[1] === one);
          if (one < 4) r.parts.push([got ? `+${got[0]} ${GLASS[one]}` : `${GLASS[one]} is full`, '']); else if (one === COIN && gold > 0) r.parts.push([`+${gold} gold`, '']); else if (one === FLOAT) r.parts.push([sh > 0 ? `+${sh} shield` : 'Shield is full', '']);
        } else { r.glass = [...up.map(([x, c]) => [c, `+${x}`]), ...(sh > 0 ? [[FLOAT, `+${sh}`]] : []), ...(gold > 0 ? [[COIN, `+${gold}`]] : []), ...(n[ANCHOR] ? [[ANCHOR, n[ANCHOR]]] : [])]; }
        break; }
      case 'cast': this.row(e.who, { title: e.name }); break;
      case 'uncork': this.row(e.who, { title: 'The Rum Storm' }); break;
      case 'gun': this.row(e.who, { title: 'Cannon' }); break;
      case 'hit': { const r = on(e.who), d = r.dmg.get(e.to) || [0, 0]; r.dmg.set(e.to, [d[0] + e.n, d[1] + (e.block || 0)]); break; }
      case 'miss': put(e.who, 'missed'); break;
      case 'heal': if (e.n) put(e.who, `+${e.n} health`, 'up'); break;
      case 'shield': put(e.who, `+${e.n} shield`, 'up'); break;
      case 'steal': put(e.who, `took ${e.n} ${GLASS[e.c]}`); break;
      case 'drain': if (top) top.parts.push(['-3 every meter', 'bad']); break;
      case 'bind': if (top) top.parts.push([you(e.to) ? 'you’re tangled' : 'tangled', 'bad']); break;
      case 'free': if (top) top.parts.push(['slipped free', 'up']); break;
      case 'smoke': put(e.who, 'hidden in smoke', 'up'); break;
      case 'saved': if (top) top.parts.push([you(e.to) ? 'you hang on' : 'hangs on', 'up']); break;
      case 'curse': if (e.n) put(e.who, `curse costs ${e.n} health`, 'bad'); break;
      case 'storm': this.row(e.to, { parts: [[`storm, -${e.n} health`, 'bad']], shut: 1 }); break;
      case 'again': this.row(e.who, { parts: [['Another turn', 'up']], shut: 1 }); break;
      case 'stuck': this.row(e.who, { parts: [[you(e.who) ? 'lose a turn' : 'loses a turn', 'bad']], shut: 1 }); break;
      case 'tide': this.row(null, { parts: [[e.rows > 3 ? 'spring tide' : e.rows ? 'comes in' : 'goes out', '']], shut: 1 }); break;
      case 'turnto': if (top) top.shut = 1; break;
    }
  }
  // brief: the line under the board, where there is less room
  what(r, brief) {
    const to = i => i === this.me ? ' to you' : !this.st.f[i].foe && this.st.f.length > 2 ? ` to ${this.name(i)}` : '';
    const hits = [...r.dmg].map(([i, [n, b]]) => h('em', null, n ? (brief ? `-${n}` : `${n} damage`) + to(i) : b ? `${b} blocked` : 'no damage'));
    return [r.title ? h('span', null, r.title) : null, ...r.glass.map(([g, n]) => n ? h('span', { class: 'n' }, String(n), spr(g)) : spr(g)), ...hits, ...r.parts.map(([t, c]) => h('span', { class: c }, t))].filter(Boolean);
  }
  item(r, old) { return h('p', { class: (r.who === this.me ? 'me' : r.who != null && this.st.f[r.who].foe ? 'foe' : '') + (old ? ' old' : '') }, h('b', null, this.name(r.who)), h('span', { class: 'x' }, this.what(r))); }
  // room: how much height there is under the enemy's abilities
  draw(root, room) {
    const n = Math.min(MOST, Math.floor(room / ROW)), top = this.rows[0]; root.classList.toggle('so-thin', n < 2);
    this.el.replaceChildren(...(n < 2 ? [] : this.rows.slice(0, n).map(r => this.item(r, r.who !== top.who)))); this.line.classList.toggle('on', !!top);
    while (this.el.offsetHeight > room && this.el.children.length > 1) this.el.lastChild.remove();   // a long line takes two
    if (n < 2 && top) for (const long of [true, false]) { this.line.replaceChildren(h('b', null, this.name(top.who, long) + ':'), ...this.what(top, true), h('u', null, '▴')); if (this.line.scrollWidth <= this.line.clientWidth) break; }
  }
  open() { if (this.rows.length) panel('What just happened', h('div', { class: 'so-feed all' }, this.rows.map(r => this.item(r)))); }
}
