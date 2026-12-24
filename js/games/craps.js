import { h, btn, dieEl, logEl, COLORS } from '../ui.js';
import { fail, say, rnd, humanSeats } from '../engine.js';
import { fmt, chipCls } from '../casino.js';
import { sfx } from '../sfx.js';

// Craps: pass/don't pass with odds, field, place 6 and 8, hard ways and any seven. Play chips only.
const MIN = 5, CHIPS = [5, 25, 100, 500];
const POINTS = [4, 5, 6, 8, 9, 10];
const ODDS = { 4: [2, 1], 10: [2, 1], 5: [3, 2], 9: [3, 2], 6: [6, 5], 8: [6, 5] };
// key: [label, when it can be placed: 'out' (come-out only), 'on' (point on), 'any']
const BETS = {
  pass: ['Pass line', 'out'], dont: ['Don\'t pass', 'out'], odds: ['Pass odds', 'on'], field: ['Field', 'any'],
  p6: ['Place 6', 'any'], p8: ['Place 8', 'any'], h4: ['Hard 4', 'any'], h6: ['Hard 6', 'any'], h8: ['Hard 8', 'any'], h10: ['Hard 10', 'any'], any7: ['Any 7', 'any'],
};
const total = st => st.dice[0] + st.dice[1];

// Settle every bet for this roll. Returns per-seat net change for this roll.
function settle(st) {
  const [a, b] = st.dice, n = a + b, hard = a === b, pt = st.point, net = st.p.map(() => 0);
  const pay = (s, k, win, mult = 1) => { const amt = st.bets[s][k]; if (!amt) return; if (win === true) { const w = Math.floor(amt * mult); st.chips[s] += amt + w; net[s] += w; delete st.bets[s][k]; } else if (win === false) { net[s] -= amt; delete st.bets[s][k]; } else if (win === 'push') { st.chips[s] += amt; delete st.bets[s][k]; } };
  st.p.forEach((_, s) => {
    // one-roll bets
    pay(s, 'field', [2, 3, 4, 9, 10, 11, 12].includes(n) ? true : false, n === 2 ? 2 : n === 12 ? 3 : 1);
    pay(s, 'any7', n === 7 ? true : false, 4);
    // hard ways: win on the hard number, lose on 7 or the easy way
    for (const v of [4, 6, 8, 10]) { const k = 'h' + v; if (!st.bets[s][k]) continue; if (n === v && hard) pay(s, k, true, v === 4 || v === 10 ? 7 : 9); else if (n === 7 || n === v) pay(s, k, false); }
    // place bets work only while a point is on
    if (pt) { if (n === 6) { const w = Math.floor(st.bets[s].p6 * 7 / 6 || 0); if (w) { st.chips[s] += w; net[s] += w; } } if (n === 8) { const w = Math.floor(st.bets[s].p8 * 7 / 6 || 0); if (w) { st.chips[s] += w; net[s] += w; } } if (n === 7) { pay(s, 'p6', false); pay(s, 'p8', false); } }
    // line bets
    if (!pt) {
      if (n === 7 || n === 11) { pay(s, 'pass', true); pay(s, 'dont', false); }
      else if (n === 2 || n === 3) { pay(s, 'pass', false); pay(s, 'dont', true); }
      else if (n === 12) { pay(s, 'pass', false); pay(s, 'dont', 'push'); }
    } else if (n === pt) { const [x, y] = ODDS[pt]; pay(s, 'odds', true, x / y); pay(s, 'pass', true); pay(s, 'dont', false); }
    else if (n === 7) { pay(s, 'odds', false); pay(s, 'pass', false); pay(s, 'dont', true); }
  });
  return net;
}

export default {
  meta: { id: 'craps', name: 'Craps', min: 1, max: 6, botDelay: 1000, wide: true,
    blurb: 'Bet with the shooter, or against them. Play chips only.',
    rules: 'One player is the <b>shooter</b>; everyone bets on their rolls. The first roll is the <b>come-out</b>.<br><br><b>Pass line:</b> on the come-out, 7 or 11 wins and 2, 3 or 12 loses. Any other number becomes the <b>point</b>. Roll the point again before a 7 and pass wins; a 7 first (<b>seven out</b>) loses and the dice move to the next shooter. <b>Don\'t pass</b> is the opposite (12 on the come-out is a push). Once a point is on, back your pass bet with <b>odds</b> (up to 3×) paid at true odds: 2:1 on 4/10, 3:2 on 5/9, 6:5 on 6/8.<br><br><b>Field</b> (one roll): 3, 4, 9, 10, 11 pay even money, 2 pays double, 12 pays triple. <b>Place 6/8</b>: pays 7:6 every time it rolls while a point is on, until a 7. <b>Hard ways</b>: a pair (2+2, 3+3…) before a 7 or the easy way; 9:1 on 6 and 8, 7:1 on 4 and 10. <b>Any 7</b> (one roll) pays 4:1.<br><br>Bet, then tap <b>Ready</b>. When everyone is ready the shooter rolls. Play chips only, no real money.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000]] }] },
  setup(p, o = {}) {
    const chips = o.chips || 1000;
    return { p, chips: p.map(() => chips), start: chips, bets: p.map(() => ({})), ready: p.map(() => false), shooter: 0, point: null, dice: [3, 4], rollId: 0, phase: 'bet', net: null, last: null, streak: 0, log: [], done: null };
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'roll') return [st.shooter];
    return st.p.map((_, i) => i).filter(i => !st.ready[i]);
  },
  act(st, seat, a) {
    if (a.type === 'rebuy') { if (st.chips[seat] >= MIN) fail('You still have chips'); st.chips[seat] += st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'roll') {
      if (seat !== st.shooter || a.type !== 'roll') fail('Waiting for the shooter');
      const pt = st.point;
      st.dice = [rnd(6) + 1, rnd(6) + 1]; st.rollId++;
      const n = total(st);
      st.net = settle(st);
      let msg = `${st.p[seat].name} rolls ${n}${st.dice[0] === st.dice[1] && n !== 2 && n !== 12 ? ' the hard way' : ''}`;
      if (!pt) {
        if ([4, 5, 6, 8, 9, 10].includes(n)) { st.point = n; msg += `. The point is ${n}`; }
        else msg += n === 7 || n === 11 ? '. Winner on the come-out!' : '. Craps!';
      } else if (n === pt) { msg += '. Point made!'; st.point = null; st.streak++; }
      else if (n === 7) { msg += '. Seven out'; st.point = null; const prev = seat; do st.shooter = (st.shooter + 1) % st.p.length; while (st.p.length > 1 && st.shooter !== prev && st.chips[st.shooter] < MIN && !Object.keys(st.bets[st.shooter]).length); st.streak = 0; }
      say(st, msg);
      st.last = { n, pt, id: st.rollId };
      st.phase = 'bet'; st.ready = st.p.map(() => false);
      if (st.p.every((p, i) => p.bot && st.chips[i] < MIN && !Object.keys(st.bets[i]).length)) st.done = { w: [] };
      return;
    }
    if (st.ready[seat]) fail('You\'re set. Waiting for the roll');
    const mine = st.bets[seat];
    if (a.type === 'bet') {
      const k = String(a.key), amt = a.amt | 0;
      if (!BETS[k]) fail('Not a bet'); if (!CHIPS.includes(amt)) fail('Pick a chip');
      const when = BETS[k][1];
      if (when === 'out' && st.point) fail(`${BETS[k][0]} goes down on the come-out`);
      if (when === 'on' && !st.point) fail('Odds go on after a point is set');
      if (k === 'odds') { if (!mine.pass) fail('Odds back a pass line bet'); if ((mine.odds || 0) + amt > mine.pass * 3) fail('Odds are up to 3× your pass bet'); }
      if (amt > st.chips[seat]) fail('Not enough chips');
      st.chips[seat] -= amt; mine[k] = (mine[k] || 0) + amt; return;
    }
    if (a.type === 'take') { // take down a bet that's allowed to come down
      const k = String(a.key); if (!mine[k]) fail('Nothing there');
      if ((k === 'pass' && st.point) || (k === 'dont' && st.point)) fail('Line bets stay up until they win or lose');
      st.chips[seat] += mine[k]; delete mine[k]; return;
    }
    if (a.type === 'ready') {
      st.ready[seat] = true;
      if (st.ready.every(Boolean)) st.phase = 'roll';
      return;
    }
    fail('Unknown move');
  },
  bot(st, seat) {
    if (st.phase === 'roll') return { type: 'roll' };
    const mine = st.bets[seat], c = st.chips[seat];
    const unit = [...CHIPS].reverse().find(x => x <= Math.max(MIN, c / 25)) || MIN;
    if (c >= unit) {
      if (!st.point && !mine.pass && !mine.dont) return { type: 'bet', key: Math.random() < 0.85 ? 'pass' : 'dont', amt: unit };
      if (st.point && mine.pass && (mine.odds || 0) + unit <= mine.pass * 2) return { type: 'bet', key: 'odds', amt: unit };
      if (st.point && !mine.p6 && Math.random() < 0.3 && c >= unit) return { type: 'bet', key: Math.random() < 0.5 ? 'p6' : 'p8', amt: unit === 5 ? 5 : unit };
      if (!mine.field && Math.random() < 0.12) return { type: 'bet', key: 'field', amt: MIN };
    }
    return { type: 'ready' };
  },
  render(el, st, ctx) { renderCraps(el, st, ctx); },
};

// ---------- screen ----------
function renderCraps(el, st, ctx) {
  const me = ctx.seat, S = (ctx.store['c' + me] ||= {});
  S.chip ||= 25;
  const mine = st.bets[me] || {};
  el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score' + (st.phase === 'roll' && st.shooter === i ? ' active' : ''), style: { borderColor: COLORS[i] }, 'data-anchor': `seat-${i}` },
    h('div', { class: 'sname' }, (i === me ? 'You' : p.name) + (st.shooter === i ? ' · shooter' : '') + (st.phase === 'bet' && st.ready[i] ? ' · set' : '')),
    h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
  const fresh = S.rid !== st.rollId; S.rid = st.rollId;
  if (fresh && st.last) { sfx('dice'); const nt = st.net?.[me]; if (nt > 0) setTimeout(() => sfx('payout'), 600); }
  // status
  let status;
  if (st.phase === 'roll') status = st.shooter === me ? 'You\'re the shooter: roll!' : `${st.p[st.shooter].name} is shooting…`;
  else status = st.ready[me] ? 'Waiting for everyone to be ready…' : st.point ? `Point is ${st.point}. Place bets, then Ready` : 'Come-out roll. Place bets, then Ready';
  const L = h('div', { class: 'cr-left' }), R = h('div', { class: 'cr-right' });
  L.append(h('div', { class: 'status' }, status));
  if (st.last && st.net && st.phase === 'bet' && fresh !== undefined) {
    const nt = st.net[me];
    L.append(h('div', { class: 'cr-roll' }, h('div', { class: 'dice-row' }, st.dice.map(v => dieEl(v, { roll: fresh }))),
      h('div', { class: 'cr-said' }, h('b', null, String(st.last.n)), nt ? h('span', { class: nt > 0 ? 'good' : 'bad' }, `${nt > 0 ? '+' : '−'}${fmt(Math.abs(nt))}`) : null)));
  } else L.append(h('div', { class: 'cr-roll' }, h('div', { class: 'dice-row' }, st.dice.map(v => dieEl(v)))));
  // the felt
  const betting = st.phase === 'bet' && !st.ready[me];
  const can = k => betting && st.chips[me] >= S.chip && !(BETS[k][1] === 'out' && st.point) && !(BETS[k][1] === 'on' && (!st.point || !mine.pass || (mine.odds || 0) + S.chip > mine.pass * 3));
  const area = (k, title, sub, cls = '') => {
    const others = st.p.map((_, i) => i !== me && st.bets[i][k] ? i : -1).filter(i => i >= 0);
    const ok = can(k);
    return h('div', { class: `cr-a ${cls}` + (ok ? ' can' : '') + (!betting || ok ? '' : ' off'), onclick: ok ? () => ctx.send({ type: 'bet', key: k, amt: S.chip }) : null },
      h('div', { class: 'cr-t' }, title), sub ? h('div', { class: 'cr-s' }, sub) : null,
      mine[k] ? h('b', { class: 'rl-chip ' + chipCls(mine[k]), 'data-k': 'cb-' + k, onclick: betting ? e => { e.stopPropagation(); ctx.send({ type: 'take', key: k }); } : null }, fmt(mine[k])) : null,
      others.length ? h('i', { class: 'rl-dots' }, others.map(i => h('em', { style: { background: COLORS[i] } }))) : null);
  };
  const pts = h('div', { class: 'cr-pts' }, POINTS.map(v => h('div', { class: 'cr-pt' + (st.point === v ? ' on' : '') }, String(v === 6 ? 'SIX' : v === 9 ? 'NINE' : v), st.point === v ? h('i', { class: 'puck' }, 'ON') : null)),
    !st.point ? h('i', { class: 'puck off' }, 'OFF') : null);
  R.append(h('div', { class: 'cr-felt' }, pts,
    h('div', { class: 'cr-grid' },
      area('p6', 'Place 6', 'pays 7:6', 'half'), area('p8', 'Place 8', 'pays 7:6', 'half'),
      area('field', 'Field', '2 pays 2× · 3 4 9 10 11 · 12 pays 3×', 'wide field'),
      area('h4', 'Hard 4', '7:1', 'q'), area('h6', 'Hard 6', '9:1', 'q'), area('h8', 'Hard 8', '9:1', 'q'), area('h10', 'Hard 10', '7:1', 'q'),
      area('any7', 'Any 7', 'one roll · 4:1', 'wide seven'),
      area('dont', 'Don\'t pass', 'bar 12', 'wide dont'),
      area('pass', 'Pass line', null, 'wide pass'),
      area('odds', 'Odds', st.point ? `true odds ${ODDS[st.point].join(':')} · up to 3×` : 'after the point', 'wide odds'))));
  const dock = h('div', { class: 'dock' });
  if (betting) {
    dock.append(h('div', { class: 'row center rl-chips' }, CHIPS.map(c => h('button', { class: 'pchip c' + c + (S.chip === c ? ' on' : ''), onclick: () => { S.chip = c; ctx.rerender(); } }, fmt(c)))));
    const tot = Object.values(mine).reduce((s, v) => s + v, 0);
    R.append(h('div', { class: 'muted center small' }, 'Tap an area to bet. Tap your chip to take a bet down.'));
    dock.append(h('div', { class: 'row center' }, btn(tot ? `Ready · ${fmt(tot)} riding` : 'Ready (no bets)', () => ctx.send({ type: 'ready' }), 'primary big'),
      st.chips[me] < MIN && !tot ? btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn') : null));
  }
  if (st.phase === 'roll' && st.shooter === me) dock.append(h('div', { class: 'row center' }, btn('Roll the dice', () => ctx.send({ type: 'roll' }), 'primary big')));
  if (dock.childNodes.length) R.append(dock);
  // a plain-words guide for first-timers
  let seen = false; try { seen = localStorage.getItem('gn.crapsGuide') === '1'; } catch { }
  L.append(h('details', { class: 'cr-guide', open: seen ? null : true, ontoggle: e => { try { if (!e.currentTarget.open) localStorage.setItem('gn.crapsGuide', '1'); } catch { } } },
    h('summary', null, 'New to craps? Start here'),
    h('ol', null,
      h('li', null, h('b', null, 'Put a chip on the Pass Line'), ' and tap Ready. That\'s the main bet; you can ignore everything else.'),
      h('li', null, h('b', null, 'First roll: '), '7 or 11 wins right away. 2, 3 or 12 loses. Anything else (4, 5, 6, 8, 9, 10) becomes ', h('b', null, 'the point'), ' and the ON puck goes on it.'),
      h('li', null, h('b', null, 'Then: '), 'the shooter keeps rolling. Roll the point again and you win. Roll a 7 first and you lose, and the dice pass to the next player.'),
      h('li', null, h('b', null, 'Want more? '), 'Once there\'s a point, add ', h('b', null, 'Odds'), ' behind your pass bet. It pays fair odds, so it\'s the best bet on the table.'))));
  el.append(h('div', { class: 'cr-layout' }, L, R));
  el.append(logEl(st.log));
}
