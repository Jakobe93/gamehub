import { level, pickRandom, mcPick, die, freshDice, hideFuture } from '../botkit.js';
import { h, dieEl, scoreStrip } from '../ui.js';
import { fail, say, rnd } from '../engine.js';

// Score a set of dice. Returns {pts, used} where used = how many dice counted.
export function scoreDice(d) {
  const n = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => n[v]++);
  const len = d.length;
  if (len === 6) {
    if (n.slice(1).every(x => x === 1)) return { pts: 1500, used: 6 };
    const pairs = n.filter(x => x === 2).length, quads = n.filter(x => x === 4).length;
    if (pairs === 3 || (quads === 1 && pairs === 1)) return { pts: 1500, used: 6 };
    if (n.filter(x => x === 3).length === 2) return { pts: 2500, used: 6 };
  }
  let pts = 0, used = 0;
  for (let f = 1; f <= 6; f++) {
    let c = n[f];
    if (c >= 3) { pts += c === 3 ? (f === 1 ? 300 : f * 100) : c === 4 ? 1000 : c === 5 ? 2000 : 3000; used += c; c = 0; }
    if (f === 1) { pts += c * 100; used += c; }
    if (f === 5) { pts += c * 50; used += c; }
  }
  return { pts, used };
}
// Best set of dice to keep from a roll (greedy: keep everything that scores)
function bestKeep(roll) {
  const n = [0, 0, 0, 0, 0, 0, 0]; roll.forEach(v => n[v]++);
  const all = scoreDice(roll);
  if (all.used === roll.length) return roll.map((_, i) => i);
  const keep = [];
  roll.forEach((v, i) => { if (n[v] >= 3 || v === 1 || v === 5) keep.push(i); });
  return keep;
}

export default {
  meta: { levels: true, id: 'farkle', name: 'Farkle', min: 2, max: 6, blurb: 'Push your luck with six dice. First to 10,000.',
    rules: 'Roll six dice and set aside at least one scoring die each roll. Then keep rolling the rest or bank your points. Roll nothing that scores and you <b>Farkle</b>: the turn is worth 0. Use all six dice and you get <b>hot dice</b>: roll all six again.<br><br><b>Scoring:</b> 1 = 100, 5 = 50, three of a kind = face × 100 (three 1s = 300), four of a kind 1000, five 2000, six 3000, straight 1–6 1500, three pairs 1500, two triplets 2500.<br><br>When someone reaches the target, everyone else gets one last turn.<br><br><b>Options:</b> <b>500 to get on the board</b>: your first bank must be 500 or more. <b>Three-farkle penalty</b>: three farkles in a row cost you 1,000.',
    options: [
      { key: 'target', label: 'Play to', def: 10000, choices: [['5,000', 5000], ['10,000', 10000]] },
      { key: 'entry', label: '500 to get on the board', def: false, choices: [['Off', false], ['On', true]] },
      { key: 'three', label: 'Three-farkle penalty', def: false, choices: [['Off', false], ['On', true]] },
    ] },
  view: st => hideFuture(st),
  setup(p, o = {}) { return { p, target: o.target || 10000, entry: !!o.entry, three: !!o.three, fk: p.map(() => 0), onBoard: p.map(() => false), scores: p.map(() => 0), turn: 0, roll: [], left: 6, tp: 0, kept: [], phase: 'start', final: null, done: null, log: [], rollId: 0 }; },
  turn: st => st.done ? [] : [st.turn],
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (seat !== st.turn) fail('Not your turn');
    const endTurn = () => {
      st.roll = []; st.left = 6; st.tp = 0; st.kept = []; st.phase = 'start';
      st.turn = (st.turn + 1) % st.p.length;
      if (st.final != null && st.turn === st.final) {
        const best = Math.max(...st.scores);
        st.done = { w: st.scores.map((s, i) => s === best ? i : -1).filter(i => i >= 0) };
        say(st, `${st.done.w.map(i => st.p[i].name).join(' & ')} wins with ${best.toLocaleString()}!`);
      }
    };
    const doRoll = () => {
      st.roll = Array.from({ length: st.left }, () => die(st)); st.rollId++;
      if (scoreDice(st.roll).pts === 0 || !bestKeep(st.roll).length) {
        say(st, `${st.p[seat].name} FARKLES and loses ${st.tp} points!`);
        st.farkle = { roll: st.roll, id: st.rollId, seat };
        if (st.fk) { st.fk[seat]++; if (st.three && st.fk[seat] >= 3) { st.fk[seat] = 0; st.scores[seat] -= 1000; st.farkle.pen = true; say(st, `Third farkle in a row: ${st.p[seat].name} loses 1,000`); } }
        endTurn();
      } else st.phase = 'pick';
    };
    if (a.type === 'roll') { if (st.phase !== 'start') fail('Pick dice first'); st.farkle = null; doRoll(); return; }
    if (a.type === 'keep') {
      if (st.phase !== 'pick') fail('Roll first');
      const idx = [...new Set(a.idx)].filter(i => i >= 0 && i < st.roll.length);
      if (!idx.length) fail('Pick at least one scoring die');
      const sel = idx.map(i => st.roll[i]);
      const sc = scoreDice(sel);
      if (sc.used !== sel.length || !sc.pts) fail('Every kept die has to score');
      st.tp += sc.pts; st.kept.push(...sel); st.left -= sel.length;
      if (st.left === 0) { st.left = 6; st.kept = []; say(st, `${st.p[seat].name} has HOT DICE!`); }
      if (a.then === 'bank') {
        if (st.entry && !st.onBoard[seat] && st.tp < 500) fail('You need 500 in one turn to get on the board');
        if (st.onBoard) st.onBoard[seat] = true;
        if (st.fk) st.fk[seat] = 0;
        st.scores[seat] += st.tp;
        say(st, `${st.p[seat].name} banks ${st.tp.toLocaleString()}.`);
        if (st.final == null && st.scores[seat] >= (st.target || 10000)) { st.final = seat; say(st, `${st.p[seat].name} hits ${(st.target || 10000).toLocaleString()}! Everyone else gets one last turn.`); }
        endTurn();
      } else doRoll();
      return;
    }
    fail('Unknown action');
  },
  bot(st, seat) {
    if (st.phase === 'start') return { type: 'roll' };
    const lv = level(st, seat);
    if (lv === 1 || lv >= 4) {
      // every way to keep scoring dice, then bank or roll on
      const acts = [], R = st.roll;
      for (let m = 1; m < 1 << R.length; m++) {
        const idx = R.map((_, i) => i).filter(i => m >> i & 1), sc = scoreDice(idx.map(i => R[i]));
        if (sc.used === idx.length && sc.pts) for (const then of ['bank', 'roll']) acts.push({ type: 'keep', idx, then });
      }
      const ok = acts.filter(a => a.then === 'roll' || !(st.entry && !st.onBoard[seat] && st.tp + scoreDice(a.idx.map(i => R[i])).pts < 500));
      if (lv === 1) return pickRandom(ok);
      // Expert plays the rest of the turn out many times; Godlike knows the dice that are coming
      return mcPick(this, st, seat, ok, { rollouts: lv === 4 ? 24 : 1, peek: lv === 5, redeal: freshDice, rolloutLevel: 3, over: w => w.turn !== seat || !!w.done, score: (w, s) => w.scores[s] });
    }
    const idx = bestKeep(st.roll);
    const pts = st.tp + scoreDice(idx.map(i => st.roll[i])).pts;
    let left = st.left - idx.length; if (left === 0) left = 6;
    const need = st.final != null ? Math.max(...st.scores) - st.scores[seat] + 50 : 0;
    const thresh = lv === 2 ? { 6: 1e9, 5: 3000, 4: 1500, 3: 900, 2: 600, 1: 500 }[left] : lv === 3 ? { 6: 1e9, 5: 2500, 4: 1200, 3: 600, 2: 400, 1: 350 }[left] : { 6: 1e9, 5: 2000, 4: 1000, 3: 450, 2: 300, 1: 300 }[left];   // Normal pushes its luck too far
    const entry = st.entry && !st.onBoard[seat] ? 500 : 0;
    const bank = pts >= entry && (st.final != null ? pts >= need : (pts >= thresh || st.scores[seat] + pts >= (st.target || 10000)));
    return { type: 'keep', idx, then: bank ? 'bank' : 'roll' };
  },
  render(el, st, ctx) {
    const mine = !st.done && ctx.seat === st.turn;
    el.append(scoreStrip(st.p, st.scores, st.done ? st.done.w : [st.turn], v => v.toLocaleString()));
    el.append(h('div', { class: 'status' }, st.done ? `${st.done.w.map(i => st.p[i].name).join(' & ')} wins!` :
      (mine ? 'Your turn' : `${st.p[st.turn].name}'s turn`) + ` · turn points: ${st.tp.toLocaleString()}` + (st.final != null ? ' · FINAL ROUND' : '') + (st.three && st.fk?.[st.turn] ? ` · farkles in a row: ${st.fk[st.turn]}` : '')));
    if (ctx.store.rollId !== st.rollId) { ctx.store.rollId = st.rollId; ctx.store.pick = []; }
    const pick = ctx.store.pick ||= [];
    const tray = h('div', { class: 'fk-tray' });
    el.append(tray);
    if (st.farkle && st.phase === 'start') {
      tray.append(h('div', { class: 'dice-row farkle' }, st.farkle.roll.map(v => dieEl(v))));
      tray.append(h('div', { class: 'center bad' }, `FARKLE! ${st.p[st.farkle.seat].name} gets nothing.` + (st.farkle.pen ? ' Third in a row: −1,000.' : '')));
    } else if (st.phase === 'pick') {
      tray.append(h('div', { class: 'dice-row' }, st.roll.map((v, i) => dieEl(v, {
        held: pick.includes(i), roll: true,
        onclick: mine ? () => { const k = pick.indexOf(i); k >= 0 ? pick.splice(k, 1) : pick.push(i); ctx.rerender(); } : null }))));
    } else tray.append(h('div', { class: 'dice-row idle' }, [1, 2, 3, 4, 5, 6].map(v => dieEl(v))));
    if (st.kept.length) tray.append(h('div', { class: 'kept' }, h('span', { class: 'muted' }, 'Set aside: '), st.kept.map(v => dieEl(v, { held: true }))));
    if (mine) {
      const row = h('div', { class: 'row center' });
      if (st.phase === 'start') row.append(h('button', { class: 'btn primary big', onclick: () => ctx.send({ type: 'roll' }) }, 'Roll 6 dice'));
      else {
        const sc = scoreDice(pick.map(i => st.roll[i]));
        const ok = pick.length && sc.used === pick.length && sc.pts;
        let left = st.left - pick.length; if (left === 0) left = 6;
        el.append(h('div', { class: 'center' }, ok ? `Selected: +${sc.pts} (turn total ${(st.tp + sc.pts).toLocaleString()})` : pick.length ? 'Those dice don\'t all score' : 'Tap scoring dice to set them aside'));
        row.append(h('button', { class: 'btn primary', disabled: !ok, onclick: ok ? () => ctx.send({ type: 'keep', idx: pick.slice(), then: 'roll' }) : null }, `Keep & roll ${left}`));
        const low = st.entry && !st.onBoard[ctx.seat] && st.tp + sc.pts < 500;
        if (low && ok) el.append(h('div', { class: 'center muted small' }, 'You need 500 this turn to get on the board'));
        row.append(h('button', { class: 'btn', disabled: !ok || low, onclick: low ? null : ok ? () => ctx.send({ type: 'keep', idx: pick.slice(), then: 'bank' }) : null }, `Bank ${ok ? (st.tp + sc.pts).toLocaleString() : ''}`));
        row.append(h('button', { class: 'btn ghost', onclick: () => { ctx.store.pick = bestKeep(st.roll); ctx.rerender(); } }, 'Auto-pick'));
      }
      el.append(row);
    }
    el.append(h('div', { class: 'fk-card' }, [['1', 100], ['5', 50], ['1 1 1', 300], ['2 2 2', 200], ['3 3 3', 300], ['4 4 4', 400], ['5 5 5', 500], ['6 6 6', 600], ['4 of a kind', 1000], ['5 of a kind', 2000], ['6 of a kind', 3000], ['1 to 6', 1500], ['3 pairs', 1500], ['2 triples', 2500]]
      .map(([a, b]) => h('div', null, h('span', null, a), h('b', null, b.toLocaleString())))));
  }
};
