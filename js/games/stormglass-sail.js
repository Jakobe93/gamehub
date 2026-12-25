// The ship on the sea map: finds a way round the land and sails it. Positions are % of the map picture.
const W = 64, H = 36;
// Open water, one hex row per line of the grid. Made from the painted map by tools/art/sea_chart.py.
const CHART = 'fc07f9fc7ffff8f8 f0003ff01ffe8018 f0001ff000fc001c c0000f0000780007 80000f8000300001 00000e0000380000 8009df00001c0001 801dff00001c03c0 800fffe0001c0000 f9dfffe0007e8000 ffffffe2007fe00e fbdfffff03ffffbe f0003fafffffff3c 80002f99bfff9d3e 00000f0003fe0012 00007f8001fc0003 0000fc0000fc0001 0000f80003f80000 c00ffc0007fc0000 fb5ffe0003fc0001 ffffff8107f84003 fffc0ff03ff8f03f ff18007cfffc7ebf fc04041ffffcffde f807f807ffc07ffe f40ffe03fe400fff ec3fff07fc000f1f c03fff03f000030f c03ffe01f080019f e433fc09fe00003f f001f803fe00000f fe004003ff200007 ff20002fffc00047 ff1814ffffc000ff fff84ffffff5fffe ffff6ffffffffffc'
  .split(' ').flatMap(r => [...r].flatMap(c => [8, 4, 2, 1].map(b => !!(parseInt(c, 16) & b))));
const wet = (x, y) => x >= 0 && y >= 0 && x < W && y < H && CHART[y * W + x];
const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Deep water is cheap, water beside land is dear, so the ship keeps its distance where it can.
const COST = CHART.map((ok, i) => { const x = i % W, y = i / W | 0; return !ok ? 0 : near.some(([a, b]) => !wet(x + a, y + b) && x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) ? 5 : near.some(([a, b]) => !wet(x + 2 * a, y + 2 * b)) ? 2 : 1; });
const cell = p => { const cx = p.x / 100 * W - .5, cy = p.y / 100 * H - .5; let best = 0, d = 1e9; for (let i = 0; i < W * H; i++) if (CHART[i]) { const e = Math.hypot(i % W - cx, (i / W | 0) - cy); if (e < d) { d = e; best = i; } } return best; };
const mid = i => ({ x: (i % W + .5) / W * 100, y: ((i / W | 0) + .5) / H * 100 });

function route(a, b) {
  const cost = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), open = new Set([a]); cost[a] = 0;
  while (open.size) {
    let i = -1; for (const o of open) if (i < 0 || cost[o] < cost[i]) i = o;
    if (i === b) break;
    open.delete(i);
    const x = i % W, y = i / W | 0;
    for (const [dx, dy] of near) {
      const j = (y + dy) * W + x + dx; if (!wet(x + dx, y + dy) || dx && dy && !(wet(x + dx, y) && wet(x, y + dy))) continue;
      const c = cost[i] + Math.hypot(dx, dy) * (COST[i] + COST[j]) / 2; if (c < cost[j]) { cost[j] = c; from[j] = i; open.add(j); }
    }
  }
  const way = []; for (let i = b; i >= 0; i = from[i]) way.unshift(i); return way[0] === a ? way : [a, b];
}
// A straight run is as good as the winding one if it never costs more water near land.
function clear(a, b) { const n = Math.max(Math.abs(a % W - b % W), Math.abs((a / W | 0) - (b / W | 0))) * 2, most = Math.max(COST[a], COST[b], 2); for (let k = 0; k <= n; k++) { const t = k / (n || 1), i = Math.round((a / W | 0) + ((b / W | 0) - (a / W | 0)) * t) * W + Math.round(a % W + (b % W - a % W) * t); if (!CHART[i] || COST[i] > most) return false; } return true; }

// The course from one place to another: a smooth line with the distance along it at each point.
export function course(p, q) {
  const way = route(cell(p), cell(q)), turns = [way[0]]; let i = 0;
  while (i < way.length - 1) { let j = way.length - 1; while (j > i + 1 && !clear(way[i], way[j])) j--; turns.push(way[j]); i = j; }
  const pts = [p, ...turns.slice(1, -1).map(mid), q], line = [{ ...p, d: 0 }], at = k => pts[Math.max(0, Math.min(pts.length - 1, k))];
  for (let k = 0; k < pts.length - 1; k++) for (let s = 1; s <= 10; s++) {
    const t = s / 10, [a, b, c, e] = [at(k - 1), at(k), at(k + 1), at(k + 2)], f = n => .5 * (2 * b[n] + (c[n] - a[n]) * t * .6 + (6 * (c[n] - b[n]) - (2 * (c[n] - a[n]) + (e[n] - b[n])) * .6) * t * t + (4 * (b[n] - c[n]) + ((c[n] - a[n]) + (e[n] - b[n])) * .6) * t ** 3);
    const x = f('x'), y = f('y'), l = line.at(-1); line.push({ x, y, d: l.d + Math.hypot((x - l.x) * 16 / 9, y - l.y) });
  }
  return line;
}
