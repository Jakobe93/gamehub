// Motion between renders. Game screens are rebuilt from state on every update, so animation works by
// comparing the screen before and after, using attributes the game renderers put on elements:
//   data-k="id"        the same thing on both screens (a card, a piece, a token). If it moved, it slides.
//   data-v="value"     with data-k: when the value changes in place, the element pulses (scores, flips).
//   data-from="name"   a new element flies in from the element marked data-anchor="name" (deal, play).
//   data-to="name"     when the element disappears, a copy flies to data-sink="name", or fades if none.
// Everything is skipped under "reduce motion".
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.75,.25,1)';

export function snapshot(root) {
  const m = new Map();
  if (!root) return m;
  root.querySelectorAll('[data-k]').forEach(el => m.set(el.dataset.k, { rect: el.getBoundingClientRect(), el, v: el.dataset.v, to: el.dataset.to }));
  return m;
}

const center = r => [r.left + r.width / 2, r.top + r.height / 2];

// Returns what happened, so the caller can play matching sounds: {cards, deals, pieces, left}
export function play(root, before) {
  const stats = { cards: 0, deals: 0, pieces: 0, left: 0, dealAt: [] };
  if (!before || !before.size || typeof Element === 'undefined' || !Element.prototype.animate) return stats;
  const kind = el => el.classList.contains('card') || el.classList.contains('cc') || el.classList.contains('face') ? 'card' : el.matches('.pc, .ck, .tok, .tkn, .tile, .dm') ? 'piece' : null;
  const still = reduced();
  const after = new Map();
  root.querySelectorAll('[data-k]').forEach(el => after.set(el.dataset.k, el));
  const find = (attr, name) => name ? root.querySelector(`[${attr}~="${CSS.escape(name)}"]`) : null;
  let n = 0;
  // several new cards at once are dealt one by one; data-deal fixes the order (table order, round by round)
  let fresh = 0; for (const [k, el] of after) if (!before.has(k) && kind(el) === 'card') fresh++;
  const step = fresh >= 3 ? 115 : 65;
  for (const [k, el] of after) {
    const old = before.get(k), r = el.getBoundingClientRect();
    if (old) {
      const dx = old.rect.left - r.left, dy = old.rect.top - r.top;
      const sx = old.rect.width && r.width ? old.rect.width / r.width : 1;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        const kd = kind(el); if (kd === 'card') stats.cards++; else if (kd === 'piece') stats.pieces++;
        if (!still) el.animate([{ translate: `${dx}px ${dy}px`, scale: `${sx}`, zIndex: 20 }, { translate: '0 0', scale: '1', zIndex: 20 }],
          { duration: Math.min(560, 260 + Math.hypot(dx, dy) * 0.45), easing: EASE });
      } else if (el.dataset.v != null && old.v !== el.dataset.v) {
        if (el.dataset.flip != null) stats.cards++;
        if (!still) el.animate(el.dataset.flip != null
          ? [{ rotate: 'y 90deg' }, { rotate: 'y 0deg' }]
          : [{ scale: '1.18', filter: 'brightness(1.5)' }, { scale: '1', filter: 'none' }],
          { duration: 360, easing: EASE });
      }
      continue;
    }
    // new element
    const isCard = kind(el) === 'card';
    const delay = el.dataset.deal != null ? +el.dataset.deal * 240 : Math.min(n++, 20) * (isCard ? step : 65);
    if (isCard) { stats.deals++; stats.dealAt.push(delay); }
    if (still) continue;
    const from = find('data-anchor', el.dataset.from);
    if (from) {
      const [ax, ay] = center(from.getBoundingClientRect()), [bx, by] = center(r);
      el.animate([{ translate: `${ax - bx}px ${ay - by}px`, scale: '.55', rotate: '-8deg', opacity: 0 }, { opacity: 1, offset: 0.15 }, { translate: '0 0', scale: '1', rotate: '0deg', opacity: 1 }],
        { duration: 420, delay, easing: EASE, fill: 'backwards' });
    } else if (el.dataset.enter !== 'none') {
      el.animate([{ scale: '.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 260, delay, easing: EASE, fill: 'backwards' });
    }
  }
  // things that left: a copy flies to its sink, or fades where it was
  for (const [k, old] of before) {
    if (after.has(k) || old.to == null) continue;
    stats.left++;
    if (still) continue;
    const sink = find('data-sink', old.to);
    const g = old.el.cloneNode(true);
    Object.assign(g.style, { position: 'fixed', left: old.rect.left + 'px', top: old.rect.top + 'px', width: old.rect.width + 'px', height: old.rect.height + 'px', margin: 0, zIndex: 60, pointerEvents: 'none' });
    g.removeAttribute('data-k');
    document.body.append(g);
    let end = 'scale(.85)';
    if (sink) { const [sx, sy] = center(sink.getBoundingClientRect()), [ox, oy] = center(old.rect); end = `translate(${sx - ox}px, ${sy - oy}px) scale(.4)`; }
    g.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: sink ? 0.2 : 0 }], { duration: sink ? 480 : 300, delay: sink ? 150 : 0, easing: EASE, fill: 'both' }).onfinish = () => g.remove();
  }
  return stats;
}

// A short burst of confetti over the page (game won)
export function confetti() {
  if (reduced() || typeof document === 'undefined') return;
  const c = document.createElement('canvas'), W = c.width = innerWidth, H = c.height = innerHeight;
  Object.assign(c.style, { position: 'fixed', inset: 0, zIndex: 70, pointerEvents: 'none' });
  document.body.append(c);
  const g = c.getContext('2d'), cols = ['#34c9e8', '#84cc16', '#f5a524', '#f5556d', '#eab308', '#a855f7'];
  const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4, c: cols[Math.floor(Math.random() * 6)], w: 6 + Math.random() * 6 }));
  const t0 = performance.now();
  const step = t => {
    g.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -3, p.w, 6); g.restore(); }
    if (t - t0 < 2200) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

// Count a number up or down to its new value (scores, chips, money)
export function tweenNumbers(root, before) {
  let changed = 0;
  if (!before) return changed;
  root.querySelectorAll('[data-k][data-num]').forEach(el => {
    const old = before.get(el.dataset.k);
    const a = old ? +old.el.dataset.num : NaN, b = +el.dataset.num;
    if (!Number.isFinite(a) || a === b) return;
    changed++;
    if (reduced()) return;
    const fmt = el.dataset.fmt === 'plain' ? x => String(x) : x => x.toLocaleString('en-US');
    const prefix = el.dataset.prefix || '', t0 = performance.now(), dur = 500;
    const step = t => { const f = Math.min(1, (t - t0) / dur), v = Math.round(a + (b - a) * (1 - (1 - f) ** 3)); el.textContent = prefix + fmt(v); if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    el.animate([{ color: b > a ? '#a3e635' : '#f5556d' }, { color: 'inherit' }], { duration: 900 });
  });
  return changed;
}

// Stable ids for pieces on a board between renders, so a moved piece keeps its id and slides.
// board: array of piece codes ('' / '.' / null = empty). Pieces that stay put keep their id; a piece
// that appears is matched to the nearest same-type piece that vanished; anything else gets a new id.
let nextId = 1;
export function trackPieces(store, board, empty = p => !p || p === '.', width = 8) {
  const prev = store.tpBoard, prevIds = store.tpIds;
  const ids = Array(board.length).fill(null);
  if (!prev || prev.length !== board.length) {
    board.forEach((p, i) => { if (!empty(p)) ids[i] = nextId++; });
  } else {
    const gone = [];
    board.forEach((p, i) => { if (!empty(p) && prev[i] === p) ids[i] = prevIds[i]; });
    prev.forEach((p, i) => { if (!empty(p) && !(board[i] === p && ids[i] === prevIds[i])) gone.push(i); });
    board.forEach((p, i) => {
      if (empty(p) || ids[i] != null) return;
      let best = -1, bd = 1e9;
      for (const j of gone) if (prev[j] === p) { const d = Math.abs((j % width) - (i % width)) + Math.abs(Math.floor(j / width) - Math.floor(i / width)); if (d < bd) { bd = d; best = j; } }
      if (best >= 0) { ids[i] = prevIds[best]; gone.splice(gone.indexOf(best), 1); } else ids[i] = nextId++;
    });
  }
  store.tpBoard = board.slice(); store.tpIds = ids;
  return ids;
}
