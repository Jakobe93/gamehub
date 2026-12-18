// Cribbage board skins (approved in the board mockup, 2026-12-18): each returns one SVG string with no player text in it. Two layouts share the game's rules:
// 'rail' (out along one row and back along the next, as the game draws it now) and 'loop' (one continuous racetrack).
import { COLORS } from '../ui.js';
import { LAKE, TRACK } from './cribbage-lake.js';
import { BOARD as UNI } from './cribbage-unicorn.js';
import { BOARD as PENGUIN } from './cribbage-penguin.js';
import { asset } from '../assets.js';

// ---------- geometry ----------
const HX = j => 46 + j * 8.35 + Math.floor(j / 5) * 5.4; // 12 groups of five end at x≈598, clear of the finish hole
function railXY(lane, hole, n) {
  const y0 = 30 + lane * 40;
  if (hole <= 0) return [20, y0 + 6.5];
  if (hole >= 121) return [620, 16.5 + n * 20];
  const k = hole - 1;
  return k < 60 ? [HX(k), y0] : [HX(119 - k), y0 + 13];
}
// loop: lanes are offset curves of one stadium, so the holes line up across lanes like a drilled board
const LP = { cx: 320, cy: 150, a: 190, r: 86, gap: 0.9 };
function stadium(s, d) {
  const { cx, cy, a } = LP, r = LP.r + d, P = 4 * a + 2 * Math.PI * LP.r, rr = LP.r;
  s = ((s % P) + P) % P;
  // run along the reference (radius rr), then step out by d along the normal
  if (s < a) return [cx - s, cy + rr + d];
  s -= a;
  if (s < Math.PI * rr) { const t = s / rr; return [cx - a - (rr + d) * Math.sin(t), cy + (rr + d) * Math.cos(t)]; }
  s -= Math.PI * rr;
  if (s < 2 * a) return [cx - a + s, cy - rr - d];
  s -= 2 * a;
  if (s < Math.PI * rr) { const t = s / rr; return [cx + a + (rr + d) * Math.sin(t), cy - (rr + d) * Math.cos(t)]; }
  s -= Math.PI * rr;
  return [cx + a - s, cy + rr + d];
}
const loopP = () => 4 * LP.a + 2 * Math.PI * LP.r;
const loopOff = (lane, n) => (n - 1 - lane - (n - 1) / 2) * 15; // lane 0 outside
function loopXY(lane, hole, n) {
  const P = loopP(), start = 34, sp = (P - start - 14) / (119 + 23 * LP.gap), d = loopOff(lane, n);
  if (hole <= 0) return stadium(14, d);
  if (hole >= 121) return [LP.cx, LP.cy + 30];
  const k = hole - 1;
  return stadium(start + (k + Math.floor(k / 5) * LP.gap) * sp, d);
}

// ---------- shared pieces ----------
const f = x => Math.round(x * 10) / 10;
function holes(xy, n, cls) { let o = ''; for (let l = 0; l < n; l++) for (let k = 1; k <= 120; k++) { const [x, y] = xy(l, k, n); o += `<use href="#${cls}" x="${f(x)}" y="${f(y)}"/>`; } return o; }
function pegs(xy, st, peg) {
  let o = '';
  st.score.forEach((v, l) => {
    const c = COLORS[st.lanes[l]];
    for (const [val, back] of [[st.prev[l], 1], [v, 0]]) { const [x, y] = xy(l, val, st.score.length); o += `<g data-k="${back ? 'pegb' : 'peg'}-${l}">${peg(x, y, c, back, l)}</g>`; }
  });
  return o;
}
const pegDefs = id => `
  <radialGradient id="${id}-hi" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="#fff" stop-opacity=".25"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  <filter id="${id}-sh" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1.4"/></filter>`;
const glossPeg = (id, r = 5.2) => (x, y, c, back) => `<g opacity="${back ? .55 : 1}"><ellipse cx="${f(x + 1.6)}" cy="${f(y + 2.4)}" rx="${r}" ry="${r * .8}" fill="#000" opacity=".55" filter="url(#${id}-sh)"/><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c}"/><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#${id}-hi)"/></g>`;
const metalPeg = (id, r = 5) => (x, y, c, back) => `<g opacity="${back ? .6 : 1}"><ellipse cx="${f(x + 1.6)}" cy="${f(y + 2.4)}" rx="${r}" ry="${r * .8}" fill="#000" opacity=".6" filter="url(#${id}-sh)"/><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#${id}-metal)"/><circle cx="${f(x)}" cy="${f(y)}" r="${r * .55}" fill="${c}" stroke="#0006" stroke-width=".6"/><circle cx="${f(x - r * .2)}" cy="${f(y - r * .25)}" r="${r * .22}" fill="#fff" opacity=".7"/></g>`;
const metalDef = (id, a, b, c) => `<radialGradient id="${id}-metal" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
// a drilled hole: dark core, a lighter lip on the far side where light hits the inside wall
const holeSym = (id, r, core, lip, ring) => `<symbol id="${id}" overflow="visible"><circle r="${r + .55}" fill="${ring}"/><circle r="${r}" fill="url(#${id}-g)"/></symbol>
  <radialGradient id="${id}-g" cx="42%" cy="38%" r="65%"><stop offset="0" stop-color="${core}"/><stop offset=".7" stop-color="${core}"/><stop offset="1" stop-color="${lip}"/></radialGradient>`;
const grain = (id, fx, fy, seed, dark, amt) => `<filter id="${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="4" seed="${seed}"/><feColorMatrix values="0 0 0 0 ${dark[0]}  0 0 0 0 ${dark[1]}  0 0 0 0 ${dark[2]}  ${amt} 0 0 0 ${-amt * .48}"/></filter>`;
const rgb = hex => [1, 3, 5].map(i => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3));
function railMarks(n, color, font) {
  let o = '';
  for (const [m, t] of [[15, '15 · 105'], [30, '30 · 90'], [45, '45 · 75'], [60, '60']]) { const [x] = railXY(0, m, n); o += `<text x="${f(x)}" y="${f(25 + n * 40)}" text-anchor="middle" font-family="${font}" font-size="8" font-weight="700" fill="${color}" letter-spacing="1">${t}</text>`; }
  return o;
}

// ---------- skins ----------
export const SKINS = {
  classic: { name: 'Classic', layout: 'clip', blurb: 'The board everyone knows: a maple board with red, blue and green lanes that loop around and finish in the middle.' },
  walnut: { name: 'Walnut & Brass', layout: 'rail', blurb: 'The classic: dark oiled walnut, brass-lined holes, a brass finish hole and polished pegs.' },
  river: { name: 'Lake Superior', layout: 'shore', blurb: 'Pale ash with Lake Superior cut in layers of blue by depth, an engraved compass rose, and a track that follows the shoreline.' },
  felt: { name: 'High Roller', layout: 'rail', blurb: 'Casino table: green felt panel in a black lacquer frame with gold trim.' },
  marble: { name: 'Marble & Gold', layout: 'rail', blurb: 'White marble, gold inlay lines and ivory pegs.' },
  maple: { name: 'Racetrack', layout: 'loop', blurb: 'One continuous track around a maple board, with ebony inlay lanes and a skunk line.' },
  penguin: { name: 'Penguin Pal', layout: 'shape', blurb: 'A chubby penguin in a red scarf, with the track running all the way round him, frosty pegs and a snowflake at the finish.' },
  unicorn: { name: 'Unicorn Dream', layout: 'shape', blurb: 'A sparkly pink unicorn, with the track running all the way round her, pearly pegs and a heart at the finish.' },
  neon: { name: 'Neon Circuit', layout: 'loop', blurb: 'Game Night\'s own look: dark glass, and each lane lights up as you move.' },
};

// preview hook: draw a shaped board from given data (used to compare layouts)
export function shapePreview(id, st, data, img) { SHAPES[id] = { ...SHAPES[id], B: data, img }; return shapeBoard(id, st, st.lanes.length); }
export function board(id, st) {
  const n = st.score.length;
  return id === 'classic' ? classicBoard(id, st, n) : id === 'river' ? lakeBoard(id, st, n) : id === 'unicorn' || id === 'penguin' ? shapeBoard(id, st, n) : (id === 'maple' || id === 'neon') ? loopBoard(id, st, n) : railBoard(id, st, n);
}

function railBoard(id, st, n) {
  const W = 640, H = 40 + n * 40, xy = railXY;
  let defs = pegDefs(id), bg = '', top = '', peg;
  const frame = (fill, extra = '') => `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="16" ${fill} ${extra}/>`;
  const tex = (fill, extra) => `<g clip-path="url(#${id}-clip)">${frame(fill, extra)}</g>`;
  const bevel = `<linearGradient id="${id}-bev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".08" stop-color="#fff" stop-opacity="0"/><stop offset=".92" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
    <filter id="${id}-drop" x="-.05" y="-.1" width="1.1" height="1.3"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".55"/></filter>`;
  defs += bevel + `<clipPath id="${id}-clip"><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="16"/></clipPath>`;
  const lanes = st.lanes;
  if (id === 'walnut') {
    defs += grain(`${id}-g1`, .003, .11, 3, rgb('#1c0f07'), 2.2) + grain(`${id}-g2`, .004, .2, 9, rgb('#a0673a'), 1.4) +
      holeSym(`${id}-h`, 2.4, '#0b0603', '#4a2e18', '#a8843a') + metalDef(id, '#fff6d8', '#c9a24a', '#6b4e16') +
      `<linearGradient id="${id}-base" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a3520"/><stop offset=".5" stop-color="#4a2a18"/><stop offset="1" stop-color="#3a2012"/></linearGradient>`;
    bg = frame(`fill="url(#${id}-base)"`, `filter="url(#${id}-drop)"`) + tex(`fill="#000"`, `filter="url(#${id}-g1)" opacity=".9"`) + tex(`fill="#000"`, `filter="url(#${id}-g2)" opacity=".5"`) +
      `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="9" fill="none" stroke="#c9a24a" stroke-width="1.4" opacity=".8"/>` +
      lanes.map((s, l) => `<rect x="38" y="${22 + l * 40}" width="566" height="29" rx="14.5" fill="#000" opacity=".18"/><circle cx="30" cy="${36.5 + l * 40}" r="3.2" fill="${COLORS[s]}" stroke="#c9a24a" stroke-width="1"/>`).join('') +
      frame(`fill="url(#${id}-bev)"`) + railMarks(n, '#d9b66a', 'Georgia, serif');
    top = star(620, 16.5 + n * 20, 9, '#c9a24a', '#fff2c4');
    peg = metalPeg(id, 5.2);
  } else if (id === 'river') {
    const river = `M 0 ${H * .62} C 120 ${H * .2}, 220 ${H * 1.05}, 330 ${H * .5} S 520 ${H * .05}, 640 ${H * .42} L 640 ${H * .66} C 540 ${H * .35}, 470 ${H * .95}, 330 ${H * .82} S 130 ${H * .65}, 0 ${H * .9} Z`;
    defs += grain(`${id}-g1`, .0035, .14, 21, rgb('#8a6440'), 1.6) + grain(`${id}-g2`, .006, .3, 5, rgb('#fff3dc'), 1.2) +
      holeSym(`${id}-h`, 2.3, '#140d06', '#6e5235', '#3d2b18') +
      `<linearGradient id="${id}-water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b5566"/><stop offset=".45" stop-color="#0e4a5c"/><stop offset=".7" stop-color="#14506e"/><stop offset="1" stop-color="#0a3346"/></linearGradient>
      <filter id="${id}-ripple" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".02 .06" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .8  0 0 0 0 .95  0 0 0 0 1  1.4 0 0 0 -.62"/></filter>
      <radialGradient id="${id}-glint" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
    bg = frame(`fill="#d9b98a"`, `filter="url(#${id}-drop)"`) + `<g clip-path="url(#${id}-clip)">` + frame(`fill="#000"`, `filter="url(#${id}-g1)" opacity=".8"`) + frame(`fill="#000"`, `filter="url(#${id}-g2)" opacity=".35"`) +
      `<path d="${river}" fill="#3b2a18" opacity=".6" transform="translate(0 2)"/><path d="${river}" fill="url(#${id}-water)"/><path d="${river}" fill="#000" filter="url(#${id}-ripple)" opacity=".5"/>` +
      `<path d="${river}" fill="none" stroke="#7dd3fc" stroke-opacity=".35" stroke-width="1.2"/><ellipse cx="200" cy="${H * .55}" rx="120" ry="14" fill="url(#${id}-glint)" transform="rotate(-8 200 ${H * .55})"/></g>` +
      lanes.map((s, l) => `<circle cx="30" cy="${36.5 + l * 40}" r="3.2" fill="${COLORS[s]}" stroke="#2b1d10" stroke-width="1"/>`).join('') +
      frame(`fill="url(#${id}-bev)"`) + railMarks(n, '#4a3420', 'Georgia, serif');
    top = `<circle cx="620" cy="${16.5 + n * 20}" r="7" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1.2"/><use href="#${id}-h" x="620" y="${16.5 + n * 20}"/>`;
    peg = glossPeg(id, 5.2);
  } else if (id === 'felt') {
    defs += holeSym(`${id}-h`, 2.2, '#020a05', '#0f3d25', '#d4af37') + metalDef(id, '#fff7d6', '#d4af37', '#7a5c12') +
      `<filter id="${id}-nap" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 0 0 0 -.2"/></filter>
      <radialGradient id="${id}-vig" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#1c7a4a"/><stop offset=".7" stop-color="#0f5c35"/><stop offset="1" stop-color="#083b22"/></radialGradient>
      <linearGradient id="${id}-lac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a3a"/><stop offset=".15" stop-color="#111"/><stop offset=".85" stop-color="#050505"/><stop offset="1" stop-color="#2a2a2a"/></linearGradient>`;
    bg = frame(`fill="url(#${id}-lac)"`, `filter="url(#${id}-drop)"`) +
      `<rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="8" fill="url(#${id}-vig)"/><rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="8" fill="#000" filter="url(#${id}-nap)" opacity=".6"/>` +
      `<rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="8" fill="none" stroke="#d4af37" stroke-width="2"/><rect x="17" y="17" width="${W - 34}" height="${H - 34}" rx="6" fill="none" stroke="#d4af37" stroke-width=".6" opacity=".7"/>` +
      `<rect x="13" y="13" width="${W - 26}" height="8" rx="4" fill="#000" opacity=".25"/>` +
      lanes.map((s, l) => `<rect x="38" y="${22 + l * 40}" width="566" height="29" rx="4" fill="none" stroke="#d4af37" stroke-opacity=".28" stroke-dasharray="2 3"/><circle cx="30" cy="${36.5 + l * 40}" r="3.2" fill="${COLORS[s]}" stroke="#d4af37" stroke-width="1"/>`).join('') +
      railMarks(n, '#e9cf7a', 'Georgia, serif');
    top = `<circle cx="620" cy="${16.5 + n * 20}" r="8.5" fill="#111" stroke="#d4af37" stroke-width="1.6"/><text x="620" y="${16.5 + n * 20 + 3}" text-anchor="middle" font-size="7" font-weight="700" fill="#d4af37" font-family="Georgia, serif">121</text>`;
    peg = metalPeg(id, 5.2);
  } else if (id === 'marble') {
    defs += holeSym(`${id}-h`, 2.2, '#3a352d', '#cfc6b6', '#b8912e') +
      `<filter id="${id}-veins" x="0" y="0" width="1" height="1"><feTurbulence type="turbulence" baseFrequency=".006 .012" numOctaves="5" seed="13"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .34  0 0 0 0 .32  -3.2 0 0 0 .95"/></filter>
      <filter id="${id}-cloud" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .52  0 0 0 0 .48  1 0 0 0 -.45"/></filter>
      <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6a1c"/><stop offset=".3" stop-color="#f3d27a"/><stop offset=".55" stop-color="#b8912e"/><stop offset=".8" stop-color="#f6dc8e"/><stop offset="1" stop-color="#8a6a1c"/></linearGradient>
      <radialGradient id="${id}-ivory" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fffdf5"/><stop offset=".6" stop-color="#efe6cf"/><stop offset="1" stop-color="#b9ad8f"/></radialGradient>`;
    bg = frame(`fill="#f2efe9"`, `filter="url(#${id}-drop)"`) + tex(`fill="#000"`, `filter="url(#${id}-cloud)" opacity=".35"`) + tex(`fill="#000"`, `filter="url(#${id}-veins)" opacity=".55"`) +
      `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="10" fill="none" stroke="url(#${id}-gold)" stroke-width="2.2"/>` +
      lanes.map((s, l) => `<line x1="40" x2="602" y1="${43 + l * 40 + 13.5}" y2="${43 + l * 40 + 13.5}" stroke="url(#${id}-gold)" stroke-width="1" opacity="${l < n - 1 ? .9 : 0}"/><circle cx="30" cy="${36.5 + l * 40}" r="3.4" fill="${COLORS[s]}" stroke="url(#${id}-gold)" stroke-width="1.2"/>`).join('') +
      frame(`fill="url(#${id}-bev)"`, 'opacity=".5"') + railMarks(n, '#9a7a28', 'Georgia, serif');
    top = star(620, 16.5 + n * 20, 9, `url(#${id}-gold)`, '#fff8dc');
    peg = (x, y, c, back) => `<g opacity="${back ? .55 : 1}"><ellipse cx="${f(x + 1.6)}" cy="${f(y + 2.4)}" rx="5" ry="4" fill="#000" opacity=".4" filter="url(#${id}-sh)"/><circle cx="${f(x)}" cy="${f(y)}" r="5.2" fill="url(#${id}-ivory)" stroke="#b8912e" stroke-width=".8"/><circle cx="${f(x)}" cy="${f(y)}" r="2.3" fill="${c}"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cboard"><defs>${defs}</defs>${bg}${holes(xy, n, `${id}-h`)}${top}${pegs(xy, st, peg)}</svg>`;
}

function loopBoard(id, st, n) {
  const W = 640, H = 300, xy = loopXY, P = loopP();
  const path = d => { let o = ''; for (let s = 0; s <= P; s += 4) { const [x, y] = stadium(s, d); o += (o ? 'L' : 'M') + f(x) + ' ' + f(y); } return o + 'Z'; };
  const outer = loopOff(0, n) + 9, inner = loopOff(n - 1, n) - 9;
  let defs = pegDefs(id), bg = '', top = '', peg, under = '';
  if (id === 'maple') {
    defs += grain(`${id}-g1`, .003, .1, 31, rgb('#9a6b3c'), 1.7) + grain(`${id}-g2`, .01, .4, 8, rgb('#fff5e1'), 1) +
      holeSym(`${id}-h`, 2.3, '#140c05', '#7a5631', '#2a1a0d') + metalDef(id, '#ffffff', '#b8bec7', '#4b5563') +
      `<filter id="${id}-drop" x="-.05" y="-.1" width="1.1" height="1.3"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-opacity=".55"/></filter>
      <linearGradient id="${id}-bev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".05" stop-color="#fff" stop-opacity="0"/><stop offset=".95" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>`;
    const shape = `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="${H / 2 - 4}"`;
    defs += `<clipPath id="${id}-clip">${shape}/></clipPath>`;
    bg = `${shape} fill="#dcb98a" filter="url(#${id}-drop)"/><g clip-path="url(#${id}-clip)">${shape} fill="#000" filter="url(#${id}-g1)" opacity=".75"/>${shape} fill="#000" filter="url(#${id}-g2)" opacity=".35"/></g>${shape} fill="url(#${id}-bev)"/>` +
      `<path d="${path(outer)}" fill="none" stroke="#1d130b" stroke-width="2.4"/><path d="${path(inner)}" fill="none" stroke="#1d130b" stroke-width="2.4"/>` +
      Array.from({ length: n - 1 }, (_, l) => `<path d="${path((loopOff(l, n) + loopOff(l + 1, n)) / 2)}" fill="none" stroke="#3a2614" stroke-width=".8" opacity=".55"/>`).join('') +
      st.lanes.map((s, l) => { const [x, y] = stadium(14, loopOff(l, n)); return `<circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="none" stroke="${COLORS[s]}" stroke-width="1.6"/>`; }).join('') +
      skunk(n, '#7f1d1d', 'Georgia, serif') +
      `<ellipse cx="${LP.cx}" cy="${LP.cy}" rx="${LP.a - 10}" ry="${LP.r - 46}" fill="#1d130b" opacity=".92"/><ellipse cx="${LP.cx}" cy="${LP.cy}" rx="${LP.a - 16}" ry="${LP.r - 52}" fill="none" stroke="#c8a36b" stroke-width=".8"/>` +
      `<text x="${LP.cx}" y="${LP.cy - 6}" text-anchor="middle" font-family="Georgia, serif" font-size="11" letter-spacing="6" fill="#e8cfa0">CRIBBAGE</text><text x="${LP.cx}" y="${LP.cy + 12}" text-anchor="middle" font-family="Georgia, serif" font-size="9" letter-spacing="3" fill="#c8a36b">FIFTEEN TWO · FIFTEEN FOUR</text>` +
      `<text x="${LP.cx}" y="${LP.cy + LP.r + inner - 6}" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="#3a2614" letter-spacing="2">START · FINISH</text>`;
    top = star(LP.cx, LP.cy + 30, 8, '#b8bec7', '#ffffff') + `<use href="#${id}-h" x="${LP.cx}" y="${LP.cy + 30}"/>`;
    peg = metalPeg(id, 5.4);
  } else {
    // neon: lanes glow in the player's colour up to their front peg
    defs += holeSym(`${id}-h`, 2, '#0a0f1a', '#334155', '#334155') +
      `<filter id="${id}-glow" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="${id}-bg" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#121a2c"/><stop offset="1" stop-color="#070a12"/></radialGradient>
      <pattern id="${id}-grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#22d3ee" stroke-opacity=".06"/></pattern>`;
    const shape = `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="${H / 2 - 4}"`;
    bg = `${shape} fill="url(#${id}-bg)"/>${shape} fill="url(#${id}-grid)"/>${shape} fill="none" stroke="#22d3ee" stroke-opacity=".5" stroke-width="1.5" filter="url(#${id}-glow)"/>` +
      `<path d="${path(outer)}" fill="none" stroke="#22d3ee" stroke-opacity=".25"/><path d="${path(inner)}" fill="none" stroke="#22d3ee" stroke-opacity=".25"/>` +
      skunk(n, '#f472b6', 'Rajdhani, sans-serif') +
      `<text x="${LP.cx}" y="${LP.cy - 2}" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="22" letter-spacing="8" fill="#22d3ee" filter="url(#${id}-glow)">121</text><text x="${LP.cx}" y="${LP.cy + 16}" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="600" font-size="9" letter-spacing="5" fill="#94a3b8">GAME NIGHT CRIBBAGE</text>`;
    // lit trail
    st.score.forEach((v, l) => { const c = COLORS[st.lanes[l]]; let o = ''; for (let k = 1; k <= Math.min(v, 120); k++) { const [x, y] = loopXY(l, k, n); o += `<circle cx="${f(x)}" cy="${f(y)}" r="2.1" fill="${c}" opacity="${.35 + .65 * k / Math.max(1, v)}"/>`; } under += `<g filter="url(#${id}-glow)">${o}</g>`; });
    top = `<circle cx="${LP.cx}" cy="${LP.cy + 30}" r="6" fill="none" stroke="#a3e635" stroke-width="1.5" filter="url(#${id}-glow)"/>`;
    peg = (x, y, c, back) => `<g opacity="${back ? .45 : 1}" filter="url(#${id}-glow)"><circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#070a12" stroke="${c}" stroke-width="2"/><circle cx="${f(x)}" cy="${f(y)}" r="2.2" fill="#fff"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cboard"><defs>${defs}</defs>${bg}${holes(xy, n, `${id}-h`)}${under}${top}${pegs(xy, st, peg)}</svg>`;
}

function skunk(n, color, font, XY = loopXY, outside = false) {
  // the skunk line sits between holes 90 and 91: finish behind it and you've been skunked
  const [x1, y1] = XY(0, 90, n), [x2, y2] = XY(n - 1, 90, n), [x3, y3] = XY(0, 91, n), [x4, y4] = XY(n - 1, 91, n);
  const ax = (x1 + x3) / 2, ay = (y1 + y3) / 2, bx = (x2 + x4) / 2, by = (y2 + y4) / 2, dx = ax - bx, dy = ay - by, L = Math.hypot(dx, dy);
  const ex = ax + dx / L * 9, ey = ay + dy / L * 9, sx = bx - dx / L * 9, sy = by - dy / L * 9;
  return `<line x1="${f(ex)}" y1="${f(ey)}" x2="${f(sx)}" y2="${f(sy)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/><text x="${f(outside ? ex + dx / L * 16 : sx - dx / L * 16)}" y="${f((outside ? ey + dy / L * 16 : sy - dy / L * 16) + 3)}" text-anchor="middle" font-family="${font}" font-size="7" font-weight="700" letter-spacing="1" fill="${color}">SKUNK</text>`;
}
function star(cx, cy, r, fill, hi) {
  let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; d += (k ? 'L' : 'M') + f(cx + Math.cos(a) * rr) + ' ' + f(cy + Math.sin(a) * rr); }
  return `<path d="${d}Z" fill="${fill}" stroke="${hi}" stroke-width=".6"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="#0b0603"/>`;
}

// ---------- frame layout: the track runs around the edge of a rounded rectangle, art in the middle ----------
const FR = { L: 34, T: 34, R: 606, B: 386, r: 40, gap: 0.9 };
const frameP = () => 2 * (FR.R - FR.L - 2 * FR.r) + 2 * (FR.B - FR.T - 2 * FR.r) + 2 * Math.PI * FR.r;
function frame(s, d) {
  const { L, T, R, B, r } = FR, cx = (L + R) / 2, P = frameP(), hw = cx - L - r, w = R - L - 2 * r, hgt = B - T - 2 * r, q = Math.PI * r / 2;
  const arc = (ox, oy, a) => [ox + (r + d) * Math.cos(a), oy + (r + d) * Math.sin(a)];
  s = ((s % P) + P) % P;
  if (s < hw) return [cx - s, B + d]; s -= hw;
  if (s < q) return arc(L + r, B - r, Math.PI / 2 + s / r); s -= q;
  if (s < hgt) return [L - d, B - r - s]; s -= hgt;
  if (s < q) return arc(L + r, T + r, Math.PI + s / r); s -= q;
  if (s < w) return [L + r + s, T - d]; s -= w;
  if (s < q) return arc(R - r, T + r, 1.5 * Math.PI + s / r); s -= q;
  if (s < hgt) return [R + d, T + r + s]; s -= hgt;
  if (s < q) return arc(R - r, B - r, s / r); s -= q;
  return [R - r - s, B + d];
}
const frameOff = (lane, n) => (n - 1 - lane - (n - 1) / 2) * 13;
function frameXY(lane, hole, n) {
  const P = frameP(), start = 36, sp = (P - start - 16) / (119 + 23 * FR.gap), d = frameOff(lane, n);
  if (hole <= 0) return frame(18, d);
  if (hole >= 121) return frame(0, 0);
  const k = hole - 1;
  return frame(start + (k + Math.floor(k / 5) * FR.gap) * sp, d);
}
function compass(cx, cy, r, ink, id) {
  let o = `<g filter="url(#${id}-burn)" fill="${ink}" stroke="${ink}">`;
  o += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${r - 5}" fill="none" stroke-width=".8"/><circle cx="${cx}" cy="${cy}" r="${r * .42}" fill="none" stroke-width=".7"/>`;
  for (let k = 0; k < 72; k++) { const a = k * Math.PI / 36, l = k % 9 === 0 ? 5 : 2.4; o += `<line x1="${f(cx + Math.cos(a) * (r - 5))}" y1="${f(cy + Math.sin(a) * (r - 5))}" x2="${f(cx + Math.cos(a) * (r - 5 + l))}" y2="${f(cy + Math.sin(a) * (r - 5 + l))}" stroke-width=".6"/>`; }
  // eight points: each split down the middle, one half burnt in, one half left as wood
  const pt = (a, len, wd) => {
    const tip = [cx + Math.cos(a) * len, cy + Math.sin(a) * len], l = [cx + Math.cos(a - Math.PI / 2) * wd, cy + Math.sin(a - Math.PI / 2) * wd], rr = [cx + Math.cos(a + Math.PI / 2) * wd, cy + Math.sin(a + Math.PI / 2) * wd];
    return `<path d="M${f(cx)} ${f(cy)}L${f(l[0])} ${f(l[1])}L${f(tip[0])} ${f(tip[1])}Z" stroke-width=".5"/><path d="M${f(cx)} ${f(cy)}L${f(rr[0])} ${f(rr[1])}L${f(tip[0])} ${f(tip[1])}Z" fill="none" stroke-width=".7"/>`;
  };
  for (let k = 0; k < 4; k++) o += pt(-Math.PI / 4 + k * Math.PI / 2, r * .62, r * .09);
  for (let k = 0; k < 4; k++) o += pt(-Math.PI / 2 + k * Math.PI / 2, r * 1.0, r * .13);
  o += `<circle cx="${cx}" cy="${cy}" r="2" stroke="none"/></g>`;
  for (const [t, a] of [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]]) o += `<text x="${f(cx + Math.cos(a) * (r + 9))}" y="${f(cy + Math.sin(a) * (r + 9) + 4)}" text-anchor="middle" font-family="Georgia, serif" font-size="11" fill="${ink}" filter="url(#${id}-burn)">${t}</text>`;
  return o;
}
// the track follows the shoreline (positions from tools/art/make_lake.py)
const shoreXY = (lane, hole, n) => hole >= 121 ? TRACK[n].fin : TRACK[n].lanes[lane][Math.max(0, hole)];
function lakeBoard(id, st, n) {
  const W = 640, H = 420, xy = shoreXY, T = TRACK[n], ink = '#5e3d22';
  const blues = ['#8ee8f2', '#4fd0ea', '#27b0e8', '#1c8ade', '#1a64c9', '#1747a3', '#132f78'];
  let defs = pegDefs(id) + grain(`${id}-g1`, .0028, .13, 17, rgb('#a2825c'), 1.5) + grain(`${id}-g2`, .009, .35, 3, rgb('#fffaf0'), 1.1) +
    holeSym(`${id}-h`, 2.2, '#24160b', '#8a6a48', '#c4a886') +
    `<clipPath id="${id}-clip"><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="22"/></clipPath>
    <filter id="${id}-drop" x="-.05" y="-.1" width="1.1" height="1.3"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-opacity=".55"/></filter>
    <filter id="${id}-cut" x="-.05" y="-.05" width="1.1" height="1.1"><feDropShadow dx="0" dy="1.4" stdDeviation="1.3" flood-color="#08142c" flood-opacity=".6"/></filter>
    <filter id="${id}-burn" x="-.1" y="-.1" width="1.2" height="1.2"><feGaussianBlur in="SourceGraphic" stdDeviation=".7" result="b"/><feComponentTransfer in="b" result="h"><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="${id}-bev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".04" stop-color="#fff" stop-opacity="0"/><stop offset=".96" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>`;
  const shape = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="22"`;
  let bg = `${shape} fill="#efe4cf" filter="url(#${id}-drop)"/><g clip-path="url(#${id}-clip)">${shape} fill="#000" filter="url(#${id}-g1)" opacity=".6"/>${shape} fill="#000" filter="url(#${id}-g2)" opacity=".35"/></g>${shape} fill="url(#${id}-bev)"/>` +
    `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="14" fill="none" stroke="${ink}" stroke-width="1" opacity=".55" filter="url(#${id}-burn)"/>`;
  // burnt track edges hugging the shore, faint lane lines
  bg += `<g filter="url(#${id}-burn)"><path d="${T.outer}" fill="none" stroke="${ink}" stroke-width="1.3"/><path d="${T.inner}" fill="none" stroke="${ink}" stroke-width="1.3"/></g>` +
    T.seps.map(d => `<path d="${d}" fill="none" stroke="${ink}" stroke-width=".5" opacity=".45"/>`).join('');
  // the lake, layer on layer, each casting a little shadow on the one below
  bg += LAKE.map((d, i) => `<path d="${d}" fill="${blues[i]}" fill-rule="evenodd" filter="url(#${id}-cut)"/>`).join('');
  bg += compass(78, 92, 34, ink, id) +
    `<g fill="${ink}" filter="url(#${id}-burn)" font-family="Georgia, serif">
      <text x="320" y="354" text-anchor="middle" font-size="34" letter-spacing="1">Lake Superior</text>
      <text x="320" y="374" text-anchor="middle" font-size="12" letter-spacing="3">47.7° N · 87.5° W</text>
      <text x="40" y="382" font-size="9.5" letter-spacing=".6">Deepest point 1,333 ft</text>
      <text x="40" y="396" font-size="9.5" letter-spacing=".6">350 miles end to end</text>
      <text x="600" y="396" text-anchor="end" font-size="9.5" letter-spacing=".6" font-style="italic">Gichigami, the great sea</text>
    </g>` +
    skunk(n, '#8b1e1e', 'Georgia, serif', shoreXY, true) +
    st.lanes.map((s, l) => { const [x, y] = shoreXY(l, 0, n); return `<circle cx="${x}" cy="${y}" r="4.4" fill="none" stroke="${COLORS[s]}" stroke-width="1.6"/>`; }).join('');
  const [fx, fy] = T.fin;
  const top = `<circle cx="${fx}" cy="${fy}" r="${4 + n * 3.3}" fill="#132f78" stroke="${ink}" stroke-width="1.2"/><circle cx="${fx}" cy="${fy}" r="3" fill="#0b0603"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cboard"><defs>${defs}</defs>${bg}${holes(xy, n, `${id}-h`)}${top}${pegs(xy, st, glossPeg(id, 5))}</svg>`;
}

// ---------- the classic "paperclip" board: out along the bottom, round the right end, back along the top,
// round the left end and in to the finish in the middle (lanes are offsets of one centre line, so holes line up)
const CL = { x0: 64, xr: 522, xl: 118, xe: 492, yb: 232, yt: 72, r1: 80, r2: 40 };
const clipSegs = (() => {
  const { x0, xr, xl, xe, yb, yt, r1, r2 } = CL;
  return [
    { k: 'line', len: xr - x0, at: t => [x0 + t, yb], dir: [1, 0] },
    { k: 'arc', len: Math.PI * r1, c: [xr, yb - r1], r: r1, a0: Math.PI / 2, sweep: -Math.PI },
    { k: 'line', len: xr - xl, at: t => [xr - t, yt], dir: [-1, 0] },
    { k: 'arc', len: Math.PI * r2, c: [xl, yt + r2], r: r2, a0: -Math.PI / 2, sweep: -Math.PI },
    { k: 'line', len: xe - xl, at: t => [xl + t, yt + 2 * r2], dir: [1, 0] },
  ];
})();
const clipP = clipSegs.reduce((a, g) => a + g.len, 0);
function clip(s, d) {                               // point at distance s along the centre line, d to the right of travel (outside)
  s = Math.max(0, Math.min(clipP - 0.001, s));
  for (const g of clipSegs) {
    if (s > g.len) { s -= g.len; continue; }
    if (g.k === 'line') { const [x, y] = g.at(s); return [x - g.dir[1] * d, y + g.dir[0] * d]; }
    const a = g.a0 + g.sweep * (s / g.len), rr = g.r + d;   // turning left: the outside is away from the centre
    return [g.c[0] + Math.cos(a) * rr, g.c[1] + Math.sin(a) * rr];
  }
}
const clipOff = (lane, n) => (n - 1 - lane - (n - 1) / 2) * 13;      // lane 0 on the outside
function clipXY(lane, hole, n) {
  const start = 40, sp = (clipP - start - 26) / (119 + 23 * 0.9), d = clipOff(lane, n);
  if (hole <= 0) return clip(14, d);
  if (hole >= 121) return clip(clipP, 0).map((v, k) => k === 0 ? v + 18 : v);
  const k = hole - 1;
  return clip(start + (k + Math.floor(k / 5) * 0.9) * sp, d);
}
function classicBoard(id, st, n) {
  const W = 640, H = 300, P = clipP;
  const path = (d, a = 0, b = P) => { let o = ''; for (let s = a; s <= b; s += 3) { const [x, y] = clip(s, d); o += (o ? 'L' : 'M') + f(x) + ' ' + f(y); } const [x, y] = clip(b, d); return o + 'L' + f(x) + ' ' + f(y); };
  let defs = pegDefs(id) + holeSym(`${id}-h`, 2.3, '#1a0f06', '#6b4a2a', '#2b1a0c') +
    `<clipPath id="${id}-clip"><rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="14"/></clipPath>
    <filter id="${id}-drop" x="-.05" y="-.1" width="1.1" height="1.3"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".55"/></filter>
    <linearGradient id="${id}-bev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".05" stop-color="#fff" stop-opacity="0"/><stop offset=".94" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>`;
  const shape = `<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="14"`;
  // the wood: a maple surface made with ElevenLabs
  let bg = `${shape} fill="#d9b37a" filter="url(#${id}-drop)"/><image href="${asset('assets/cribbage/maple.jpg')}" x="3" y="3" width="${W - 6}" height="${H - 6}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-clip)"/>${shape} fill="url(#${id}-bev)"/>`;
  // painted lanes, the players' colours like the red / blue / green of a real board
  st.lanes.forEach((s, l) => { const d = clipOff(l, n); bg += `<path d="${path(d)}" fill="none" stroke="${COLORS[s]}" stroke-width="12.2" stroke-opacity=".88" stroke-linecap="butt"/>`; });
  for (let l = 0; l <= n; l++) { const d = clipOff(0, n) + 6.5 - l * 13; bg += `<path d="${path(d)}" fill="none" stroke="#f6ead2" stroke-width="1.1" stroke-opacity=".9"/>`; }
  // start block and printed numbers every ten holes, on the outside of the track
  const outer = clipOff(0, n) + 14;
  for (let k = 10; k <= 120; k += 10) { const [x, y] = clipXY(0, k, n), [x2, y2] = clip(clipP * 0, 0); const [ox, oy] = (() => { const sp = (clipP - 66) / (119 + 23 * .9), s0 = 40 + (k - 1 + Math.floor((k - 1) / 5) * .9) * sp; return clip(s0, outer); })(); bg += `<text x="${f(ox)}" y="${f(oy + 3)}" text-anchor="middle" font-family="Georgia, serif" font-size="8" font-weight="700" fill="#5a3a1c">${k}</text>`; }
  bg += skunk(n, '#7f1d1d', 'Georgia, serif', clipXY, true) +
    st.lanes.map((s, l) => { const [x, y] = clipXY(l, 0, n); return `<circle cx="${f(x)}" cy="${f(y)}" r="4.4" fill="#f6ead2" stroke="${COLORS[s]}" stroke-width="1.6"/>`; }).join('') +
    `<text x="${f(clipXY(0, 0, n)[0] - 2)}" y="${f(CL.yb + 34)}" font-family="Georgia, serif" font-size="9" letter-spacing="2" fill="#5a3a1c">START</text>`;
  const [fx, fy] = clipXY(0, 121, n);
  const top = `<circle cx="${f(fx)}" cy="${f(fy)}" r="9" fill="#2b1a0c" stroke="#f6ead2" stroke-width="1.5"/><circle cx="${f(fx)}" cy="${f(fy)}" r="3.4" fill="#0b0603"/><text x="${f(fx)}" y="${f(fy - 14)}" text-anchor="middle" font-family="Georgia, serif" font-size="9" font-weight="700" fill="#5a3a1c">121</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cboard"><defs>${defs}</defs>${bg}${holes(clipXY, n, `${id}-h`)}${top}${pegs(clipXY, st, glossPeg(id, 5.4))}</svg>`;
}

// a heart centred on (x, y), about s across each lobe
function heart(x, y, s) {
  return `M${f(x)} ${f(y + s)} C${f(x - s * 1.6)} ${f(y)} ${f(x - s * 1.1)} ${f(y - s * 1.2)} ${f(x)} ${f(y - s * .45)} C${f(x + s * 1.1)} ${f(y - s * 1.2)} ${f(x + s * 1.6)} ${f(y)} ${f(x)} ${f(y + s)}Z`;
}

// ---------- shaped boards: the board is the animal itself (painted with ElevenLabs, outline traced by tools/art/make_shape.py)
const SHAPES = {
  unicorn: { B: UNI, img: 'assets/cribbage/unicorn-board.jpg', hole: ['#9d174d', '#fbcfe8', '#f9a8d4'], glow: '#be185d', rim: '#f9a8d4', edge: '#f472b6', sep: '#f9a8d4',
    pearl: ['#ffffff', '#fdf2f8', '#e9d5ff'], skunk: '#db2777', shadow: '#9d174d', fin: (x, y, id) => `<path d="${heart(x, y, 8.5)}" fill="#ec4899" stroke="#fff" stroke-width="1.6" filter="url(#${id}-glow)"/><circle cx="${f(x)}" cy="${f(y - 1)}" r="2.3" fill="#831843"/>` },
  penguin: { B: PENGUIN, img: 'assets/cribbage/penguin-board.jpg', hole: ['#0c2a4a', '#dbeafe', '#93c5fd'], glow: '#1d4ed8', rim: '#bae6fd', edge: '#38bdf8', sep: '#7dd3fc',
    pearl: ['#ffffff', '#eff6ff', '#bfdbfe'], skunk: '#dc2626', shadow: '#0c4a6e', fin: (x, y, id) => `${star(x, y, 9.5, '#38bdf8', '#ffffff')}<circle cx="${f(x)}" cy="${f(y)}" r="2.3" fill="#0c2a4a"/>` },
};
function shapeBoard(id, st, n) {
  const S = SHAPES[id], B = S.B, W = B.w, H = B.h, T = B.track[n], [ix, iy, iw, ih] = B.img;
  const xy = (lane, hole, n) => hole >= 121 ? B.track[n].fin : B.track[n].lanes[lane][Math.max(0, hole)];
  const defs = holeSym(`${id}-h`, 2.3, ...S.hole) +
    `<clipPath id="${id}-clip"><path d="${B.outline}"/></clipPath>
    <filter id="${id}-drop" x="-.1" y="-.1" width="1.2" height="1.25"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="${S.glow}" flood-opacity=".5"/></filter>
    <filter id="${id}-glow" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="${id}-pearl" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${S.pearl[0]}"/><stop offset=".55" stop-color="${S.pearl[1]}"/><stop offset="1" stop-color="${S.pearl[2]}"/></radialGradient>`;
  const sk = B.sticker || B.outline;   // with the track round the outside, the sticker is wider than the animal
  const bg = `<path d="${sk}" fill="#fff" stroke="#fff" stroke-width="14" stroke-linejoin="round" filter="url(#${id}-drop)"/>` +
    `<path d="${sk}" fill="none" stroke="${S.rim}" stroke-width="16" stroke-linejoin="round" opacity=".55"/><path d="${sk}" fill="${B.sticker ? S.pearl[1] : '#fff'}" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>` +
    `<image href="${asset(S.img)}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="none" clip-path="url(#${id}-clip)"/>` +
    `<path d="${T.outer}${T.inner}" fill="#fff" fill-opacity=".58" fill-rule="evenodd"/>` +
    `<path d="${T.outer}" fill="none" stroke="${S.edge}" stroke-width="1.6"/><path d="${T.inner}" fill="none" stroke="${S.edge}" stroke-width="1.6"/>` +
    T.seps.map(d => `<path d="${d}" fill="none" stroke="${S.sep}" stroke-width=".8" stroke-dasharray="2 3"/>`).join('') +
    st.lanes.map((s, l) => { const [x, y] = xy(l, 0, n); return `<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="#fff" stroke="${COLORS[s]}" stroke-width="1.8"/>`; }).join('') +
    skunk(n, S.skunk, 'Georgia, serif', xy, false).replace(/<text[^]*?<\/text>/, '');   // just the line: a label would sit on the animal's face
  const [fx, fy] = T.fin;
  const peg = (x, y, c, back) => `<g opacity="${back ? .6 : 1}"><ellipse cx="${f(x + 1.4)}" cy="${f(y + 2.2)}" rx="4.6" ry="3.6" fill="${S.shadow}" opacity=".3"/><circle cx="${f(x)}" cy="${f(y)}" r="5.4" fill="url(#${id}-pearl)" stroke="${c}" stroke-width="2"/><circle cx="${f(x - 1.6)}" cy="${f(y - 1.8)}" r="1.4" fill="#fff"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cboard shaped ${id}"><defs>${defs}</defs>${bg}${holes(xy, n, `${id}-h`)}${S.fin(fx, fy, id)}${pegs(xy, st, peg)}</svg>`;
}
