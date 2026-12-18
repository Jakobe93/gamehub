// Cribbage board skins (approved in the board mockup, 2026-12-18): each returns one SVG string with no player text in it. Two layouts share the game's rules:
// 'rail' (out along one row and back along the next, as the game draws it now) and 'loop' (one continuous racetrack).
import { COLORS } from '../ui.js';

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
  walnut: { name: 'Walnut & Brass', layout: 'rail', blurb: 'The classic: dark oiled walnut, brass-lined holes, a brass finish hole and polished pegs.' },
  river: { name: 'Lake Superior', layout: 'rail', blurb: 'A live-edge maple board with a blue resin river running through it.' },
  felt: { name: 'High Roller', layout: 'rail', blurb: 'Casino table: green felt panel in a black lacquer frame with gold trim.' },
  marble: { name: 'Marble & Gold', layout: 'rail', blurb: 'White marble, gold inlay lines and ivory pegs.' },
  maple: { name: 'Racetrack', layout: 'loop', blurb: 'One continuous track around a maple board, with ebony inlay lanes and a skunk line.' },
  neon: { name: 'Neon Circuit', layout: 'loop', blurb: 'Game Night\'s own look: dark glass, and each lane lights up as you move.' },
};

export function board(id, st) {
  const n = st.score.length;
  return (id === 'maple' || id === 'neon') ? loopBoard(id, st, n) : railBoard(id, st, n);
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

function skunk(n, color, font) {
  // the skunk line sits between holes 90 and 91: finish behind it and you've been skunked
  const [x1, y1] = loopXY(0, 90.5 | 0, n), [x2, y2] = loopXY(n - 1, 90, n), [x3, y3] = loopXY(0, 91, n), [x4, y4] = loopXY(n - 1, 91, n);
  const ax = (x1 + x3) / 2, ay = (y1 + y3) / 2, bx = (x2 + x4) / 2, by = (y2 + y4) / 2, dx = ax - bx, dy = ay - by, L = Math.hypot(dx, dy);
  const ex = ax + dx / L * 9, ey = ay + dy / L * 9, sx = bx - dx / L * 9, sy = by - dy / L * 9;
  return `<line x1="${f(ex)}" y1="${f(ey)}" x2="${f(sx)}" y2="${f(sy)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/><text x="${f(sx - dx / L * 16)}" y="${f(sy - dy / L * 16 + 3)}" text-anchor="middle" font-family="${font}" font-size="7" font-weight="700" letter-spacing="1" fill="${color}">SKUNK</text>`;
}
function star(cx, cy, r, fill, hi) {
  let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; d += (k ? 'L' : 'M') + f(cx + Math.cos(a) * rr) + ' ' + f(cy + Math.sin(a) * rr); }
  return `<path d="${d}Z" fill="${fill}" stroke="${hi}" stroke-width=".6"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="#0b0603"/>`;
}
