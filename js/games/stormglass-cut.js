// The attack shots: the character jumps in over the dimmed board and the attack crosses to whoever it hits.
// The figures are paintings moved by stormglass-rig.js, the effects are painted sheets of frames.
// Everything is worked out as if the attacker stood on the left; the whole picture is mirrored for the right side.
import { asset } from '../assets.js';
import { pack, image, figure, spot, alive } from './stormglass-rig.js';

const DIR = 'assets/stormglass/', END = 1.95, SWAP = .667, FONT = 'IM Fell English SC';
const cl = (t, a = 0, b = 1) => Math.max(a, Math.min(b, t)), p = (t, a, b) => cl((t - a) / (b - a)), out = t => 1 - (1 - t) ** 3, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, mix = (a, b, t) => a + (b - a) * t;
const LEFTIES = new Set(['brute', 'bellman', 'siren', 'eel', 'pike', 'boiler', 'baron']);   // painted facing left

// ---------- the painted sheets ----------
const I = {}, TINT = {
  gold: (d, i) => { const v = d[i]; d[i] = d[i + 2]; d[i + 1] *= .82; d[i + 2] = v * .7; },
  green: (d, i) => { const v = d[i + 2]; d[i + 2] = d[i] * .8; d[i + 1] = Math.max(d[i + 1], v); d[i] *= .7; },
  white: (d, i) => { const v = Math.min(255, (d[i] * .34 + d[i + 1] * .62 + d[i + 2] * .3) * 1.12); d[i] = v * .93; d[i + 1] = v * .98; d[i + 2] = v; },
  amber: (d, i) => { const v = Math.max(d[i], d[i + 1]); d[i] = v; d[i + 1] = v * .68; d[i + 2] = v * .22; },
};
const sheets = {};
const sheet = n => sheets[n] ||= (async () => {   // 'water', or 'water-gold' for the same frames in another colour
  const [name, tint] = n.split('-'), im = await image(DIR + (name === 'gear' ? 'gear.webp' : `x_${name}.webp`)); if (!tint) { I[n] = im; return; }
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const q = g.getImageData(0, 0, c.width, c.height), f = TINT[tint]; for (let i = 0; i < q.data.length; i += 4) f(q.data, i); g.putImageData(q, 0, 0); I[n] = c;
})().catch(e => { delete sheets[n]; throw e; });


class Shot {
  constructor(g, o) { Object.assign(this, o); this.g = g; }
  // six painted frames, each melting into the next
  six(n, x, y, z, t, o = {}) {
    const im = I[n]; if (!im || t <= 0 || t >= 1) return; const g = this.g, w = im.width / 3, h = im.height / 2, e = o.at || [0, .17, .33, .5, .67, .83, 1], k = e.findIndex((v, i) => t < e[i + 1]), q = (t - e[k]) / (e[k + 1] - e[k]), Z = z * (1 + t * (o.grow ?? .12)), [ax, ay] = o.pin || [.5, .5];
    const d = (k, a) => { g.save(); g.globalAlpha *= a * (o.al ?? 1); g.translate(x, y); g.rotate(o.rot || 0); g.scale(o.flip ? -1 : 1, o.up ? -1 : 1); g.drawImage(im, k % 3 * w + 1, (k / 3 | 0) * h + 1, w - 2, h - 2, -Z * ax, -Z * ay, Z, Z); g.restore(); };
    d(k, k === 5 ? 1 - q : 1); if (k < 5 && q > .6) d(k + 1, (q - .6) * 2);
  }
  burst(x, y, z, t0, t1, n = 'water', o) { this.six(n, x, y, z, p(this.t, t0, t1), { rot: .4, ...o }); }
  stand(n, x, y, z, t0, t1, o) { this.six(n, x, y, z, p(this.t, t0, t1), { pin: [.5, .86], grow: .04, ...o }); }   // rises from the ground
  // fire, steam or shot leaving a muzzle at x, y along `rot`
  jet(x, y, z, t0, t1, rot = 0, n = 'blast') { this.six(n, x, y, z, p(this.t, t0, t1), { flip: true, rot, pin: [.965, .482], at: [0, .05, .12, .28, .46, .72, 1], grow: .25 }); }
  streak(x0, y0, x1, y1, h, t0, t1, n = 'stab') {
    const im = I[n], t = p(this.t, t0, t1); if (!im || t <= 0 || t >= 1) return; const g = this.g, e = [0, .1, .5, .76, 1], k = e.findIndex((v, i) => t < e[i + 1]), q = (t - e[k]) / (e[k + 1] - e[k]), r = im.height / 4, w = Math.hypot(x1 - x0, y1 - y0) * 1.04;
    g.save(); if (k === 3) g.globalAlpha *= 1 - q; g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) + Math.PI); g.drawImage(im, 0, k * r + 2, im.width, r - 4, -w, -h / 2, w, h); g.restore();
  }
  bolt(x0, y0, x1, y1, h, t0, t1) {
    const im = I.bolt, t = this.t; if (!im || t < t0 || t > t1) return; const g = this.g, k = Math.floor((t - t0) * 15), r = im.height / 4, row = [0, 2, 1, 3, 0, 1, 3, 2, 1, 0, 2][k % 11], w = Math.hypot(x1 - x0, y1 - y0) * 1.12 * out(p(t, t0, t0 + .08)), H = h * (k % 2 ? 1 : .86);
    g.save(); g.globalAlpha *= (1 - p(t, t1 - .16, t1)) * (k % 4 === 3 ? .65 : 1); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0) + Math.PI); g.scale(1, k % 3 === 1 ? -1 : 1); g.drawImage(im, 0, row * r + 2, im.width, r - 4, -w, -H / 2, w, H); g.drawImage(im, 0, (row + 1) % 4 * r + 2, im.width, r - 4, -w, -H * .36, w, H * .72); g.restore();
  }
  // a glow, taken from the bright first frame of a sheet
  glow(x, y, z, a, n = 'water') { const im = I[n]; if (!im || a <= 0) return; const g = this.g, w = im.width / 3, h = im.height / 2, k = z * (1.9 + .16 * Math.sin(this.t * 60)); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= cl(a); g.translate(x, y); g.rotate(this.t * 2.4); g.drawImage(im, 1, 1, w - 2, h - 2, -k / 2, -k / 2, k, k); g.restore(); }
  harp(x, y, r, len, al = 1) { const g = this.g; if (!I.harp) return; g.save(); g.globalAlpha *= al; g.translate(x, y); g.rotate(r); g.drawImage(I.harp, -len * .985, -len / 6, len, len / 3); g.restore(); }
  // a piece of gear from the port's picture sheet: 1 pistol, 18 flask, 19 cannon, 23 anchor
  gear(k, x, y, z, rot = 0, al = 1) { const g = this.g, im = I.gear, w = im?.width / 8, h = im?.height / 3; if (!im || al <= 0) return; g.save(); g.globalAlpha *= al; g.translate(x, y); g.rotate(rot); g.drawImage(im, k % 8 * w, (k / 8 | 0) * h, w, h, -z / 2, -z / 2, z, z); g.restore(); }
  // the parrot or the gull, out to the other side and back
  bird(t0, t1, z) {
    const u = p(this.t, t0, t1); if (!this.fly || u <= 0 || u >= 1) return; const g = this.g, go = u < .5 ? 1 - (1 - u * 2) ** 2 : 1 - (u * 2 - 1) ** 2, x = mix(this.sx, this.tx, go), y = mix(this.sy, this.ty, go) - Math.sin(go * Math.PI) * this.H * .1;
    g.save(); g.translate(x, y); g.rotate((u < .5 ? 1 : -1) * .16); g.scale((u < .5) === this.birdLeft ? -1 : 1, 1); figure(g, this.fly, this.t, z, this.px, true); g.restore();
  }
}

// ---------- the attacks ----------
// clip: the movement (its own name if left out). hit: when it lands. ms: how long the fight waits before the outcome shows (left out: until the hit).
// need: the sheets. under / over: what is drawn behind and in front of the figure. snd: [sound, when, how loud]. aim: how far they lean back to aim up on a phone.
const G = 'water-gold';
const heal = n => ({ hit: .9, ms: 900, need: ['heal' + n], snd: [['heal', .62, .55]], under: c => c.stand('heal' + n, c.fx, c.H * 1.02, c.s * 1.05, .5, 1.7), over: c => c.stand('heal' + n, c.fx, c.H * 1.04, c.s * .95, .62, 1.8, { flip: true, al: .75 }) });
const guard = (n = '') => ({ hit: .9, ms: 900, need: ['shield' + n], snd: [['shield', .66, .6]], over: c => c.burst(c.fx + c.s * .04, c.fy + c.s * .02, c.s * 1.2, .5, 1.75, 'shield' + n, { rot: 0, grow: .03, al: .72 }) });
const sweep = (n = '') => ({ hit: 1, ms: 1450, need: ['wave' + n, 'water' + n], snd: [['water', .55, .5], ['tidein', .75, .6]], under: c => { for (const [d, z, a] of [[0, 1, 1], [.16, .8, .8]]) { const u = p(c.t, .7 + d, 1.7 + d * .8); c.six('wave' + n, mix(c.W * -.1, c.W * .95, u), c.H * 1.02, Math.max(c.W * .62, c.H * .72) * z, u, { pin: [.5, .87], grow: 0, al: a }); } }, over: c => c.glow(c.x, c.y, c.s * .3, p(c.t, .45, .8) * (1 - p(c.t, 1.3, 1.7)), 'water' + n) });
const A = {
  // the Lamplighter
  swing: { hit: .84, need: ['slash-gold', 'blast', G], snd: [['slide', .62, .6], ['fire', .72, .6]], over: c => { c.six('slash-gold', c.fx + c.s * .32, c.fy - c.s * .1, c.s * 1.05, p(c.t, .66, 1.05), { rot: -.5 }); c.jet(c.x, c.y, c.s * .72, .75, 1.55, c.an); c.streak(c.x, c.y, c.tx, c.ty, c.s * .28, .77, 1.15); } },
  burn: { hit: 1, ms: 1250, need: ['blast', G], snd: [['fire', .72, .7], ['fire', 1.0, .4]], over: c => { c.glow(c.x, c.y, c.s * .5, p(c.t, .55, .85) * (1 - p(c.t, 1.5, 1.8)), G); c.jet(c.x, c.y, c.s * 1.05, .86, 1.75, c.am); } },
  oilskin: { ...guard(), clip: 'oilskin' },
  flare: { hit: 1.16, aim: .1, need: ['blast', G], snd: [['fire', .72, .6], ['bolt', 1.1, .6]], over: c => { const u = p(c.t, .78, 1.14); c.jet(c.x, c.y, c.s * .4, .76, 1.3, -1.1); if (u > 0 && u < 1) { for (let i = 5; i >= 0; i--) { const v = Math.max(0, u - i * .035), k = (a, b, d) => mix(mix(a, b, v), mix(b, d, v), v); c.glow(k(c.x, mix(c.x, c.tx, .5), c.tx), k(c.y, -c.H * .25, c.ty), c.s * (.34 - i * .04), .9 - i * .14, G); } } } },
  // the Harpooner
  harpoon: { hit: .9, need: ['harp', 'water'], cold: true, burst: 1.15, snd: [['slide', .05, .5], ['water', .58, .55], ['anchor', .88, .8]], under: c => {
    if (c.t < SWAP) return; const len = c.ph ? c.W * .6 : c.s * .72, al = 1 - p(c.t, 1.62, 1.88), q = c.t > .9 ? Math.sin((c.t - .9) * 60) * Math.exp(-(c.t - .9) * 8) * .05 : 0, fly = (x0, y0, x1, y1, f, r) => { if (f < 1) for (let i = 4; i > 0; i--) { const e = Math.max(0, f - i * .07); c.harp(mix(x0, x1, e), mix(y0, y1, e), r, len, .16); } c.harp(mix(x0, x1, f), mix(y0, y1, f), r + q, len, al); };
    if (c.ph) { const f = p(c.t, SWAP, SWAP + .12); if (f < 1) fly(c.x + len * .3, c.y, c.W + len * 1.3, c.y - 60, f, -.05); else fly(-len * .1, c.ty - c.H * .04, c.tx, c.ty, p(c.t, SWAP + .12, .9), .12); } else fly(c.x + len * .3, c.y, c.tx, c.ty, p(c.t, SWAP, .9), c.an); } },
  broadside: { hit: .9, need: ['blast', 'stab', 'gear', G], snd: [['cannon', .7, .7], ['cannon', .82, .6], ['cannon', .95, .7]], over: c => { for (const [t, dx, dy] of [[.95, .3, .1], [.82, .46, .24], [.7, .34, .4]]) { const z = c.s * .36, kick = Math.exp(-Math.max(0, c.t - t) * 9) * (c.t > t), x = c.fx + c.s * dx - z * .22 * kick - c.s * .5 * (1 - out(p(c.t, .2 + dy * .4, .5 + dy * .4))) , y = c.fy + c.s * dy, a = -.12, mx = x + z * .42, my = y - z * .28; c.gear(19, x, y, z, a - kick * .12, p(c.t, .2, .35)); c.jet(mx, my, c.s * .78, t, t + .9, Math.atan2(c.ty - my, c.tx - mx)); c.streak(mx, my, c.tx, c.ty, c.s * .24, t + .02, t + .4); } c.burst(c.tx + c.hitS * .2, c.ty + c.hitS * .2, c.hitS * .8, .96, 1.4, G); c.burst(c.tx - c.hitS * .2, c.ty - c.hitS * .1, c.hitS * .9, 1.08, 1.6, G); } },
  haul: { hit: 1, ms: 1350, self: true, need: ['water', 'gear'], snd: [['tangle', .4, .5], ['tangle', .9, .6], ['anchor', 1.05, .6]], over: c => { c.burst(c.bx, c.by, c.s * .8, .42, .95); c.burst(c.bx, c.by, c.s, .9, 1.55, 'water', { al: .8 }); for (let i = 0; i < 5; i++) { const u = p(c.t, .92 + i * .03, 1.6 + i * .03); if (u > 0) c.gear(23, c.bx + (i - 2) * c.s * .15 * (.5 + u), c.by + c.s * .12 - Math.sin(u * 2.7) * c.s * (.34 + .1 * (i % 2)), c.s * .22, (i - 2) * .5 * u, 1 - p(u, .8, 1)); } } },
  blubber: heal(''),
  // the Tidecaller
  undertow: { hit: 1, need: ['wave', 'water'], cold: true, aim: .08, snd: [['water', .6, .6], ['tidein', .72, .6]], over: c => { const u = p(c.t, .74, 1.34); c.glow(c.x, c.y, c.s * .34, 1 - p(c.t, .72, .84)); c.glow(c.x, c.y, c.s * .22, p(c.t, .72, .78) * (1 - p(c.t, 1, 1.2))); c.six('wave', mix(c.x + c.s * .1, c.tx, out(p(c.t, .74, 1.08))), mix(c.y, c.ty, out(p(c.t, .74, 1.08))) + c.s * .2, c.s * (c.ph ? .75 : .95), u, { pin: [.6, .72], rot: c.an, grow: .1 }); } },
  spring: sweep(), mend: heal(''),
  bind: { hit: .95, ms: 1000, need: ['kelp', 'heal'], quiet: true, snd: [['tangle', .66, .6], ['tangle', 1.05, .5]], over: c => { c.glow(c.x, c.y, c.s * .24, p(c.t, .55, .7) * (1 - p(c.t, 1.4, 1.7)), 'kelp'); c.stand('kelp', c.tx, c.ty + c.hitS * .42, c.hitS * 1.05, .66, 1.85, { at: [0, .1, .22, .36, .62, .88, 1] }); } },
  // the Smuggler
  blades: { hit: .82, need: ['slash'], quiet: true, snd: [['slide', .7, .8], ['anchor', .8, .5], ['slide', 1.03, .8], ['anchor', 1.12, .5]], over: c => { c.six('slash', c.fx + c.s * .36, c.fy - c.s * .05, c.s * .95, p(c.t, .68, 1), { rot: -.35 }); c.six('slash', c.fx + c.s * .36, c.fy, c.s * .95, p(c.t, 1.01, 1.34), { rot: .35, up: true }); c.six('slash', c.tx, c.ty, c.hitS, p(c.t, .78, 1.12), { rot: -.2 }); c.six('slash', c.tx, c.ty, c.hitS * 1.1, p(c.t, 1.1, 1.5), { rot: .2, up: true }); } },
  pick: { hit: 1.1, need: ['slash', G], hold: true, bird: ['gul', false], snd: [['slide', .7, .6], ['parrot', .72, .3], ['coins', 1.05, .6]], over: c => { c.bird(.7, 1.56, c.ph ? c.W * .42 : c.s * .5); c.glow(c.tx, c.ty, c.hitS * .3, p(c.t, 1.02, 1.1) * (1 - p(c.t, 1.15, 1.4)), G); } },
  smoke: { hit: .9, ms: 950, need: ['smoke'], fade: true, snd: [['fire', .5, .35], ['slide', .5, .5]], over: c => { c.burst(c.fx - c.s * .1, c.fy + c.s * .2, c.s * 1.25, .46, 1.8, 'smoke', { rot: 0 }); c.burst(c.fx + c.s * .25, c.fy - c.s * .05, c.s * .95, .56, 1.86, 'smoke', { rot: 2, al: .9 }); } },
  melt: { hit: 1, ms: 1350, self: true, need: ['slash-gold', G, 'blast'], snd: [['slide', .56, .8], ['fire', .62, .5], ['slide', 1.04, .8], ['fire', 1.06, .6]], over: c => { c.six('slash-gold', c.x - c.s * .08, c.y + c.s * .06, c.s * .6, p(c.t, .54, .86), {}); c.six('slash-gold', c.x - c.s * .08, c.y + c.s * .06, c.s * .7, p(c.t, 1.02, 1.4), { up: true }); c.burst(c.bx, c.by, c.s * 1.05, 1.04, 1.7, G); } },
  // the Barnacle Brute
  crush: { hit: .84, shake: 2.2, cold: true, need: ['slash', 'water', 'smoke'], snd: [['slide', .66, .6], ['cannon', .8, .8], ['anchor', .9, .6]], over: c => { c.six('slash', c.fx + c.s * .28, c.fy + c.s * .02, c.s * 1.15, p(c.t, .68, 1.02), { rot: .25 }); c.burst(c.tx, c.ty + c.hitS * .1, c.hitS * 1.15, .84, 1.5, 'smoke', { rot: 1 }); } },
  crust: { ...guard('-green'), shake: .8 },
  // the Drowned Bellman
  toll: { hit: 1, need: ['rings'], quiet: true, snd: [['bell', .74, .9], ['bell', 1.02, .5]], over: c => { c.six('rings', c.x, c.y, c.s * 1.15, p(c.t, .74, 1.5), { rot: .3 }); for (const d of [0, .12, .24]) { const u = p(c.t, .78 + d, 1.06 + d); if (u < 1) c.six('rings', mix(c.x, c.tx, u), mix(c.y, c.ty, u), c.hitS * mix(.4, .8, u), .2 + u * .3, { grow: 0 }); } c.six('rings', c.tx, c.ty, c.hitS * 1.2, p(c.t, 1, 1.7), {}); } },
  drag: { hit: .95, ms: 1000, need: ['kelp'], quiet: true, snd: [['bell', .36, .4], ['tangle', .5, .6], ['tangle', .95, .6]], over: c => { c.glow(c.x, c.y, c.s * .3, p(c.t, .3, .5) * (1 - p(c.t, 1.4, 1.7)), 'kelp'); c.stand('kelp', c.tx, c.ty + c.hitS * .42, c.hitS * 1.1, .5, 1.8, { at: [0, .1, .22, .36, .62, .88, 1] }); } },
  // the Lure Siren
  lure: { hit: 1, quiet: true, need: ['rings-green', 'kelp'], snd: [['bell', .5, .35], ['bell', .95, .4]], over: c => { for (const d of [.42, .74, 1.06]) c.six('rings-green', c.x, c.y, c.s * .95, p(c.t, d, d + .75), {}); c.six('rings-green', c.tx, c.ty, c.hitS, p(c.t, .8, 1.6), {}); const u = p(c.t, .98, 1.4); if (u > 0 && u < 1) c.glow(mix(c.tx, c.x, u), mix(c.ty, c.y, u) - Math.sin(u * 3.14) * c.H * .06, c.hitS * .36, 1, 'kelp'); } },
  bite: { hit: .86, need: ['slash', 'water-green'], tint: 'green', snd: [['slide', .7, .5], ['anchor', .84, .8]], over: c => { c.six('slash', c.tx - c.hitS * .06, c.ty - c.hitS * .12, c.hitS, p(c.t, .78, 1.16), { rot: -.9, flip: true }); c.six('slash', c.tx - c.hitS * .06, c.ty + c.hitS * .12, c.hitS, p(c.t, .78, 1.16), { rot: .1 }); } },
  // the Storm Eel
  arc: { hit: .82, aim: .15, need: ['bolt', 'water'], cold: true, snd: [['bolt', .66, .7]], burst: 1.05, over: c => { c.glow(c.x, c.y, c.s * (c.t < .69 ? .24 : .36), p(c.t, .28, .66) * (1 - p(c.t, 1.32, 1.46))); c.bolt(c.x, c.y, c.tx, c.ty, c.s * .46, .69, 1.42); c.glow(c.tx, c.ty, c.hitS * .4, p(c.t, .78, .84) * (1 - p(c.t, 1.25, 1.42))); } },
  surge: { ...sweep(), aim: 0 }, shed: heal(''),
  // Sergeant Pike
  jab: { hit: .8, lunge: .2, need: ['stab', G], burst: 1, snd: [['slide', .66, .8], ['anchor', .78, .7]], under: c => { if (c.ph) { c.streak(c.x - c.s * .12, c.y, c.W * 1.25, c.y - 20, c.s * .28, .72, 1.12); c.streak(c.W * -.02, c.ty - c.H * .025, c.tx, c.ty, c.hitS * .55, .79, 1.22); } else c.streak(c.x - c.s * .16, c.y, c.tx, c.ty, c.s * .35, .72, 1.2); } },
  whistle: { ...guard(), quiet: true, need: ['shield', 'rings'], snd: [['level', .55, .5], ['shield', .72, .6]], under: c => { c.six('rings', c.fx + c.s * .1, c.fy - c.s * .22, c.s * .8, p(c.t, .54, 1.1), {}); c.six('rings', c.fx + c.s * .1, c.fy - c.s * .22, c.s * .95, p(c.t, .88, 1.5), {}); } },
  // Old Boiler
  steam: { hit: .92, aim: .16, need: ['blast-white', 'smoke'], quiet: true, snd: [['fire', .68, .6], ['fire', .85, .5]], over: c => { c.jet(c.x, c.y, c.s * .85, .72, 1.5, c.an, 'blast-white'); c.jet(c.x, c.y, c.s * 1.05, .86, 1.8, c.an, 'blast-white'); c.burst(c.tx, c.ty, c.hitS * 1.15, .9, 1.7, 'smoke'); } },
  spill: { ...sweep('-gold'), snd: [['fire', .8, .6], ['water', .9, .5]] },
  // the Rum Baron
  blunder: { hit: .95, aim: .15, need: ['blast', 'stab', G], burst: 0, snd: [['cannon', .78, .8], ['parrot', .98, .5]], over: c => { c.jet(c.x, c.y, c.s * .85, .8, 1.75, c.an); c.streak(mix(c.x, c.tx, .35), mix(c.y, c.ty, .35), c.tx, c.ty, c.s * .28, .85, 1.22); } },
  round: heal('-amber'),
  parrot: { hit: 1.08, hold: true, bird: ['par', true], need: [G], snd: [['parrot', .6, .7], ['coins', 1.05, .6]], over: c => { c.bird(.64, 1.6, c.ph ? c.W * .52 : c.s * .56); c.glow(c.tx, c.ty, c.hitS * .3, p(c.t, 1, 1.08) * (1 - p(c.t, 1.14, 1.4)), G); } },
  uncork: { ...sweep(), hit: .7, ms: 1550, shake: 1.6, need: ['wave', 'water', 'bolt'], snd: [['bolt', .6, .8], ['tidein', .8, .7], ['bolt', 1.05, .6]], over: c => { for (const [t, x] of [[.6, .55], [.8, .8], [1.05, .66]]) c.bolt(c.W * x, -c.H * .05, c.W * (x - .06), c.H * .8, c.H * .4, t, t + .34); } },
  // gear, used with the sailor's own movements
  pistol: { clip: { lamplighter: 'swing', harpooner: 'broadside', tidecaller: 'undertow', smuggler: 'blades' }, hit: .92, need: ['blast', 'stab', 'gear', G], snd: [['cannon', .76, .7]], over: c => { const z = c.s * .42, kick = Math.exp(-Math.max(0, c.t - .78) * 7) * (c.t > .78), x = c.fx + c.s * (c.ph ? .3 : .42) - z * .2 * kick, y = c.fy - c.s * .02, a = Math.atan2(c.ty - y, c.tx - x) * .6, r = a - kick * .5, mx = x + Math.cos(r) * z * .44 + Math.sin(r) * z * .28, my = y + Math.sin(r) * z * .44 - Math.cos(r) * z * .28; c.jet(mx, my, c.s * .62, .78, 1.6, a); c.streak(mx, my, c.tx, c.ty, c.s * .25, .8, 1.18); c.gear(1, x, y + c.s * .5 * (1 - back(p(c.t, .25, .5))), z, r, p(c.t, .25, .38) * (1 - p(c.t, 1.5, 1.75))); } },
  flask: { ...heal('-amber'), need: ['heal-amber', 'gear'], over: c => { const u = back(p(c.t, .25, .5)); c.stand('heal-amber', c.fx, c.H * 1.04, c.s * .95, .62, 1.8, { al: .75 }); c.gear(18, c.fx + c.s * .4, c.fy + c.s * (.5 - .5 * u), c.s * .4, .35 * Math.sin(c.t * 5), p(c.t, .25, .38) * (1 - p(c.t, 1.5, 1.75))); }, clip: { lamplighter: 'oilskin', harpooner: 'blubber', tidecaller: 'mend', smuggler: 'smoke' } },
};
// ---------- the attacks learned on the voyage: the same pictures and movements, put together differently ----------
// a sailor using an enemy's attack moves the way they do for one of their own
const HITS = { lamplighter: 'swing', harpooner: 'harpoon', tidecaller: 'undertow', smuggler: 'blades' }, HELPS = { lamplighter: 'oilskin', harpooner: 'blubber', tidecaller: 'mend', smuggler: 'smoke' }, WORKS = { lamplighter: 'burn', harpooner: 'haul', tidecaller: 'spring', smuggler: 'melt' }, CALLS = { ...WORKS, harpooner: 'harpoon' };
for (const [id, clip] of Object.entries({ jab: HITS, arc: HITS, toll: CALLS, lure: CALLS, parrot: CALLS, spill: WORKS, crust: HELPS })) A[id].clip = clip;
Object.assign(A, {
  cinder: { ...A.burn, clip: 'burn', ms: 1300, over: c => { A.burn.over(c); [[-.3, -.2], [.25, .05], [-.05, .3], [.32, -.32], [-.34, .2]].forEach(([x, y], i) => c.burst(c.bx + x * c.hitS * 1.3, c.by + y * c.hitS * 1.5, c.s * .42, 1 + i * .07, 1.6 + i * .06, G)); } },
  house: { ...guard('-gold'), clip: 'flare', ms: 0, hit: 1, need: ['shield-gold', 'blast', G], snd: [['fire', .72, .6], ['shield', .9, .5]], over: c => { for (const d of [0, .12, .24]) c.jet(c.x, c.y, c.s * (.6 + d), .72 + d, 1.5 + d, c.an); c.streak(c.x, c.y, c.tx, c.ty, c.s * .34, .8, 1.25); c.burst(c.fx + c.s * .04, c.fy + c.s * .02, c.s * 1.2, .85, 1.85, 'shield-gold', { rot: 0, grow: .03, al: .72 }); } },
  wild: { ...A.burn, clip: 'burn', hit: 1.05, ms: 1400, shake: 1.4, snd: [['fire', .66, .7], ['fire', .9, .7], ['cannon', 1.05, .4]], over: c => { c.glow(c.x, c.y, c.s * .7, p(c.t, .5, .85) * (1 - p(c.t, 1.5, 1.8)), G); c.jet(c.x, c.y, c.s * 1.1, .8, 1.7, c.am); c.jet(c.x, c.y, c.s * 1.35, .92, 1.85, c.am + .14); c.burst(c.bx, c.by, c.s * 1.05, 1, 1.75, G); } },
  barb: { ...A.harpoon, clip: 'harpoon', snd: [...A.harpoon.snd, ['tangle', 1.15, .5]] },
  stand: { ...A.blubber, clip: 'blubber', need: ['heal', 'shield'], snd: [['shield', .6, .5], ['heal', .8, .5]], over: c => { A.blubber.over(c); c.burst(c.fx + c.s * .04, c.fy + c.s * .02, c.s * 1.2, .5, 1.75, 'shield', { rot: 0, grow: .03, al: .6 }); } },
  whale: { ...A.harpoon, clip: 'harpoon', shake: 2.4, need: ['harp', 'water', 'wave'], snd: [['tidein', .4, .7], ['cannon', .88, .8], ['water', .95, .7]], over: c => { c.six('wave', c.tx, c.ty + c.hitS * .5, c.hitS * 1.9, p(c.t, .86, 1.75), { pin: [.5, .82], grow: .15 }); c.burst(c.tx, c.ty, c.hitS * 1.5, .9, 1.6); } },
  rip: { ...sweep(), clip: 'spring', hit: .95, ms: 1300 },
  mist: { ...A.undertow, clip: 'undertow', need: ['wave', 'water', 'smoke'], over: c => { A.undertow.over(c); c.burst(c.fx + c.s * .1, c.fy + c.s * .15, c.s * 1.15, .95, 1.88, 'smoke', { rot: 0, al: .85 }); } },
  wave: { ...sweep(), clip: 'spring', ms: 1350, shake: 1.8, snd: [['water', .5, .6], ['tidein', .7, .8], ['cannon', 1, .4]], over: c => { sweep().over(c); c.six('wave', c.tx, c.ty + c.hitS * .5, c.hitS * 1.8, p(c.t, 1, 1.8), { pin: [.5, .82] }); } },
  short: { ...A.melt, clip: 'melt', snd: [['slide', .56, .6], ['coins', .8, .6], ['coins', 1.06, .7]] },
  dash: { ...A.blades, clip: 'blades', fade: true, need: ['slash', 'smoke'], snd: [['slide', .7, .8], ['anchor', .8, .5], ['slide', 1.1, .5]], over: c => { c.six('slash', c.fx + c.s * .36, c.fy - c.s * .05, c.s * .95, p(c.t, .68, 1), { rot: -.35 }); c.six('slash', c.tx, c.ty, c.hitS * 1.1, p(c.t, .78, 1.16), { rot: -.2 }); c.burst(c.fx - c.s * .05, c.fy + c.s * .2, c.s * 1.1, .95, 1.88, 'smoke', { rot: 0 }); } },
  clean: { ...A.pick, clip: 'pick', need: ['slash', G], snd: [['slide', .7, .7], ['parrot', .72, .3], ['coins', 1.05, .6], ['coins', 1.25, .6]], over: c => { c.six('slash', c.tx, c.ty, c.hitS * 1.1, p(c.t, 1.02, 1.4), { rot: -.2 }); c.six('slash', c.tx, c.ty, c.hitS * 1.1, p(c.t, 1.16, 1.55), { rot: .25, up: true }); A.pick.over(c); } },
});
const POINT = { lamplighter: 'lamp', harpooner: 'hand', tidecaller: ['a', 'ball'], smuggler: 'tip', brute: 'claw', bellman: 'mouth', siren: 'lure', eel: 'jaw', pike: 'tip', boiler: 'spout', baron: 'muzzle' };
const BIRDS = { smuggler: 'gul', baron: 'par' };

// ---------- playing one ----------
const loaded = {};
// loads what these characters can do: called when a fight opens, so an attack never waits
export function prepare(who, ids) {
  if (who !== 'baron' && ids.includes('parrot') && !loaded.baron) pack('baron').then(k => { loaded.baron ||= k; }).catch(() => {});
  delete loaded[who]; const need = [...new Set(ids.flatMap(id => A[id]?.need || []))];
  return Promise.all([pack(who), document.fonts?.load(`40px "${FONT}"`), ...need.map(sheet)]).then(([k]) => { loaded[who] = k; }).catch(e => console.warn('attack shots off:', e.message));
}
export const has = (who, id) => { const a = A[id], k = loaded[who]; return !!(a && k && alive() && k.clip[clipOf(a, who, id)] && (a.need || []).every(n => I[n])); };
const clipOf = (a, who, id) => (typeof a.clip === 'object' ? a.clip[who] : a.clip) || id;
const birdOf = (who, id, K) => id === 'parrot' ? (loaded.baron || K).clip.par : BIRDS[who] && K.clip[BIRDS[who]];   // the Admiral comes from the Baron's own pictures
// how long the fight waits before it shows what the attack did
export const waitOf = id => { const a = A[id]; return a ? a.ms || Math.round(a.hit * 1000) : 800; };

let live;
// o: who, id, name (written over it), left (stands on the left), target / board (elements to aim at), speed, snd
export function cutIn(o) {
  live?.(); const a = A[o.id], K = loaded[o.who], clip = K.clip[clipOf(a, o.who, o.id)], cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.className = 'sg-cut'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  const px = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, ph = W < H; cv.width = W * px; cv.height = H * px;
  const rect = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, L = o.left ? 1 : -1, X = x => o.left ? x : W - x;
  const T = rect(o.target), B = rect(o.board), R = o.root.getBoundingClientRect(), side = Math.max(0, o.left ? R.left : W - R.right), bottom = Math.min(H, Math.max(R.bottom, H * .8));
  const s = ph ? Math.min(W * 1.03, bottom * .54) : Math.min(bottom * 1.02, (R.width || W) * .53), hitS = ph ? Math.min(W * .52, T[3] * 2.3) : Math.min(T[2] * .95, s * .56), lit = hitS * .62;
  const home = side + s * (ph ? .4 : .42), sink = s * (ph ? .05 : .035), flip = LEFTIES.has(o.who), lunge = a.lunge && ph ? .06 : a.lunge || .05, lean = ph ? a.aim || 0 : 0, tx = X(T[0]), ty = T[1];
  const c = new Shot(g, { W, H: bottom, s, ph, tx, ty, bx: X(B[0]), by: B[1], hitS, px, fly: birdOf(o.who, o.id, K), birdLeft: a.bird?.[1] }), snd = (a.snd || []).slice(); let t0, raf, over;
  const stop = () => { if (over) return; over = true; cancelAnimationFrame(raf); cv.remove(); if (live === stop) live = null; }; live = stop;
  const font = Math.min(ph ? W * .155 : bottom * .155, 150); g.font = `${font}px "${FONT}"`; const wide = g.measureText(o.name).width, size = Math.min(font, font * (ph ? W * .92 : (R.width || W) * .5) / wide);
  const draw = t => {
    c.t = t; const hit = a.hit, shk = t > hit ? Math.exp(-(t - hit) * 9) * W * .007 * (a.self || a.ms && !a.shake ? .25 : a.shake || 1) : 0, end = p(t, END - .24, END);
    g.setTransform(px, 0, 0, px, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    g.fillStyle = `rgba(4,8,16,${.5 * out(p(t, 0, .16)) * (1 - end)})`; g.fillRect(0, 0, W, H);
    // whoever is hit comes back into the light
    const lift = p(t, hit, hit + .06) * (1 - p(t, END - .45, END - .05)); if (lift > 0 && !a.self) { const q = g.createRadialGradient(T[0], T[1], lit * .45, T[0], T[1], lit); q.addColorStop(0, `rgba(0,0,0,${lift})`); q.addColorStop(1, 'transparent'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(T[0] - lit, T[1] - lit, lit * 2, lit * 2); g.globalCompositeOperation = 'source-over'; }
    g.save(); if (!o.left) { g.translate(W, 0); g.scale(-1, 1); } g.translate(Math.sin(t * 95) * shk, Math.cos(t * 71) * shk); g.globalAlpha = 1 - p(t, END - .1, END);
    // the figure slides in, leans back, goes, and slides out again
    const go = out(p(t, SWAP, SWAP + .1)), x = home - s * 1.05 * (1 - back(p(t, 0, .26))) - s * 1.05 * end ** 3 - s * .03 * out(p(t, .24, SWAP)) * (t < SWAP) + s * lunge * go - s * lunge * .45 * p(t, SWAP + .12, END), y = bottom + sink, tilt = -lean * out(p(t, .24, SWAP + .1)), k = flip ? -1 : 1;
    const put = (t, x, al) => { g.save(); g.globalAlpha *= al; g.translate(x, y); g.rotate(tilt); g.translate(0, -s / 2); g.scale(k, 1); figure(g, clip, t, s, px); g.restore(); };
    const at = q => spot(clip, t, q, true), follow = N => { const n = [N].flat().find(q => at(q)) || 'mid', [u, v] = spot(clip, t, n), a = u * k * s / 2, b = v * s / 2 - s / 2; return [x + a * Math.cos(tilt) - b * Math.sin(tilt), y + a * Math.sin(tilt) + b * Math.cos(tilt)]; };
    [c.x, c.y] = o.id === 'bite' ? [x, y] : follow(POINT[o.who]); if (o.who === 'eel') { const [q, r, w] = ['hinge', 'snout', 'jaw'].map(follow); c.x = q[0] * .35 + (r[0] + w[0]) * .325; c.y = q[1] * .35 + (r[1] + w[1]) * .325; }
    c.fx = x; c.fy = y - s * .52; c.sx = x; c.sy = y - s * .86; c.an = Math.atan2(ty - c.y, tx - c.x); c.am = ph ? -1.85 : Math.atan2(c.by - c.y, c.bx - c.x);
    const im = a.cold ? 'water' : a.tint ? 'water-' + a.tint : G; if (a.burst) c.six(im, x + s * .02, y - s * .52, s * a.burst, p(t, SWAP - .1, SWAP + .6), { rot: .12, al: .9 });
    a.under?.(c); if (t > SWAP && t < SWAP + .12 && clip.length > 1) for (let i = 2; i > 0; i--) put(t - i / 30, x - s * .02 * i, .2);
    put(t, x, a.fade ? 1 - .85 * p(t, .72, .95) * (1 - p(t, 1.5, 1.8)) : 1); a.over?.(c); if (!a.ms && !a.quiet && !a.hold) c.burst(tx, ty, hitS, hit - .02, hit + .55, im); g.restore();
    const wi = out(p(t, .14, .32)), wo = 1 - p(t, END - .25, END - .05); if (wi * wo > 0) {
      const nx = ph ? W / 2 : (R.left + R.width * (o.left ? .6 : .4)) + (1 - wi) * W * .12 * L, ny = ph ? bottom * .425 : bottom * .85, z = 1 + (t > hit ? .05 * Math.exp(-(t - hit) * 6) : 0);
      g.save(); g.globalAlpha = wi * wo; g.translate(nx, ny); g.scale(z, z); g.font = `${size}px "${FONT}"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .14; g.strokeStyle = '#080e16'; g.strokeText(o.name, 0, 0); g.fillStyle = '#ffefcb'; g.fillText(o.name, 0, 0); g.restore();
    }
  };
  if (o.still) { draw(o.still); return stop; }   // one frame, for the pictures in the tests
  const tick = now => { t0 ??= now; const t = (now - t0) / 1000 * (o.speed || 1); if (over) return; if (t >= END || !o.root.isConnected) { stop(); return; } while (snd[0] && t >= snd[0][1]) { const q = snd.shift(); o.snd(q[0], q[2]); } draw(t); raf = requestAnimationFrame(tick); };
  raf = requestAnimationFrame(tick); return stop;
}
export const endCut = () => live?.();
