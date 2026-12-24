import { h, btn, cardEl, logEl, COLORS } from '../ui.js';
import { fail, say, shuffle, humanSeats } from '../engine.js';
import { SUITS } from '../cards.js';
import { fmt, betPicker } from '../casino.js';

const MIN_BET = 10, DECKS = 8;
const pts = c => c.r >= 10 ? 0 : c.r;
export const score = cards => cards.reduce((a, c) => a + pts(c), 0) % 10;
const SIDES = { player: 'Player', banker: 'Banker', tie: 'Tie' };
const sideAmt = amt => Math.max(MIN_BET, Math.round(amt / 5 / 5) * 5);
function shoe() { const d = []; for (let k = 0; k < DECKS; k++) for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push({ r, s }); return shuffle(d); }

// Punto banco drawing rules
export function play(draw) {
  const P = [draw(), draw()], B = [draw(), draw()];
  const p0 = score(P), b0 = score(B);
  if (p0 < 8 && b0 < 8) {
    let third = null;
    if (p0 <= 5) { third = draw(); P.push(third); }
    const b = score(B);
    if (third == null) { if (b <= 5) B.push(draw()); }
    else {
      const x = pts(third);
      if (b <= 2 || (b === 3 && x !== 8) || (b === 4 && x >= 2 && x <= 7) || (b === 5 && x >= 4 && x <= 7) || (b === 6 && (x === 6 || x === 7))) B.push(draw());
    }
  }
  const ps = score(P), bs = score(B);
  return { P, B, ps, bs, win: ps > bs ? 'player' : bs > ps ? 'banker' : 'tie' };
}

export default {
  meta: { id: 'baccarat', name: 'Baccarat', min: 1, max: 6, blurb: 'Bet on Player, Banker or a Tie. Closest to 9 wins. Play chips only.',
    options: [{ key: 'chips', label: 'Starting chips', def: 1000, choices: [['1,000', 1000], ['5,000', 5000], ['10,000', 10000]] }],
    rules: 'Bet on the <b>Player</b> hand, the <b>Banker</b> hand, or a <b>Tie</b>. Each hand gets two cards, and a third card is drawn by fixed rules, so there are no decisions after betting. Cards count face value, with tens and face cards worth 0 and Aces worth 1. Only the last digit counts (7 + 8 = 5). Closest to 9 wins.<br><br>Player pays 1:1, Banker pays 0.95:1 (5% commission) and Tie pays 8:1. On a tie, Player and Banker bets are returned. Eight-deck shoe. Play chips only, no real money.<br><br><b>Pair side bets:</b> add a Player Pair or Banker Pair bet. It pays 11:1 if that hand\'s first two cards are the same rank.' },
  setup(p, opts) {
    const chips = opts.chips || 1000;
    return { p, chips: p.map(() => chips), start: chips, shoe: shoe(), bets: p.map(() => null), phase: 'bet', last: null, road: [], round: 0, log: [], done: null };
  },
  view: st => ({ ...st, shoe: st.shoe.length }),
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'bet') return st.p.map((_, i) => i).filter(i => st.bets[i] == null && (st.chips[i] >= MIN_BET || !st.p[i].bot));
    return humanSeats(st);
  },
  act(st, seat, a) {
    if (a.type === 'rebuy') { if (st.chips[seat] >= MIN_BET) fail('You still have chips'); st.chips[seat] += st.start; say(st, `${st.p[seat].name} rebuys`); return; }
    if (st.phase === 'result') { if (a.type !== 'next') fail('Round over'); st.phase = 'bet'; st.bets = st.p.map(() => null); return; }
    if (st.bets[seat] != null) fail('Bet already placed');
    if (a.type === 'sit') st.bets[seat] = { amt: 0 };
    else {
      const amt = Math.floor(+a.amount || 0);
      if (!SIDES[a.side]) fail('Pick Player, Banker or Tie');
      if (amt < MIN_BET) fail(`Minimum bet is ${MIN_BET}`);
      if (amt > st.chips[seat]) fail('Not enough chips');
      const pp = Math.max(0, Math.floor(+a.pp || 0)), bp = Math.max(0, Math.floor(+a.bp || 0));
      if (amt + pp + bp > st.chips[seat]) fail('Not enough chips');
      st.bets[seat] = { side: a.side, amt, pp, bp }; st.chips[seat] -= amt + pp + bp;
    }
    if (st.p.some((_, i) => st.bets[i] == null && st.chips[i] >= MIN_BET)) return;
    if (!st.bets.some(b => b?.amt)) { st.bets = st.p.map(() => null); if (st.p.every((p, i) => p.bot && st.chips[i] < MIN_BET)) st.done = { w: [] }; return; }
    if (st.shoe.length < 52) { st.shoe = shoe(); say(st, 'Fresh shoe'); }
    const r = play(() => st.shoe.pop());
    st.last = r; st.road.push(r.win[0].toUpperCase()); if (st.road.length > 30) st.road.shift();
    st.results = st.bets.map((b, i) => {
      if (!b?.amt) return null;
      let pay;
      if (r.win === 'tie') pay = b.side === 'tie' ? b.amt * 8 : 0;
      else pay = b.side === r.win ? (r.win === 'banker' ? Math.floor(b.amt * 0.95) : b.amt) : -b.amt;
      let side = 0;
      const pair = cs => cs[0].r === cs[1].r;
      if (b.pp) side += pair(r.P) ? b.pp * 12 : 0;
      if (b.bp) side += pair(r.B) ? b.bp * 12 : 0;
      st.chips[i] += b.amt + pay + side;
      return pay + side - (b.pp || 0) - (b.bp || 0);
    });
    say(st, `${SIDES[r.win]} ${r.win === 'tie' ? '' : 'wins '}${r.ps}–${r.bs}`);
    st.phase = 'result'; st.round++;
    if (st.p.every((p, i) => p.bot && st.chips[i] < MIN_BET)) st.done = { w: [] };
  },
  bot(st, seat) {
    if (st.phase === 'result') return { type: 'next' };
    if (st.chips[seat] < MIN_BET) return { type: 'sit' };
    const side = Math.random() < 0.55 ? 'banker' : Math.random() < 0.9 ? 'player' : 'tie';
    const amt = Math.min(st.chips[seat], Math.max(MIN_BET, Math.round(st.chips[seat] / 25 / 5) * 5));
    const main = side === 'tie' ? Math.max(MIN_BET, Math.round(amt / 3)) : amt;
    const pp = Math.random() < 0.15 && st.chips[seat] >= main + MIN_BET ? MIN_BET : 0;
    return { type: 'bet', side, amount: main, pp };
  },
  render(el, st, ctx) {
    const me = ctx.seat, S = ctx.store, r = st.phase === 'result' ? st.last : null;
    el.append(h('div', { class: 'scores' + (st.p.length > 4 ? ' many' : '') }, st.p.map((p, i) => h('div', { class: 'score', style: { borderColor: COLORS[i] } },
      h('div', { class: 'sname' }, i === me ? 'You' : p.name), h('div', { class: 'sval', 'data-k': `chips-${i}`, 'data-num': st.chips[i] }, fmt(st.chips[i]))))));
    // results wait until the last card has landed
    const nCards = r ? r.P.length + r.B.length : 0, fresh = r && S.shown !== st.round; if (r) S.shown = st.round;
    const reveal = fresh ? { animation: `appear .3s ${nCards * 240 + 250}ms both` } : null;
    const side = (key, cards, sc) => h('div', { class: 'bac-side' + (r && r.win === key ? ' win' : '') },
      h('div', { class: 'tag ' + (key === 'player' ? 'cy' : 'warn') }, SIDES[key]),
      h('div', { class: 'bj-cards' }, cards ? cards.map((c, k) => h('div', { class: k === 2 ? 'third' : '' }, cardEl(c, { k: `bac-${st.round}-${key}-${k}`, from: 'shoe', to: '', deal: k < 2 ? k * 2 + (key === 'banker' ? 1 : 0) : 4 + (key === 'banker' && r.P.length > 2 ? 1 : 0) }))) : [cardEl(null, { back: true }), cardEl(null, { back: true })]),
      h('div', { class: 'bac-score', style: reveal }, cards ? sc : '–'));
    el.append(h('div', { class: 'table bac', 'data-anchor': 'shoe' }, h('div', { class: 'bac-row' }, side('player', r?.P, r?.ps), side('banker', r?.B, r?.bs)),
      r ? h('div', { class: 'status', style: reveal }, r.win === 'tie' ? `Tie ${r.ps}–${r.bs}` : `${SIDES[r.win]} wins ${Math.max(r.ps, r.bs)} to ${Math.min(r.ps, r.bs)}`) : h('div', { class: 'muted center' }, 'Place your bets'),
      h('div', { class: 'road' }, st.road.map(x => h('i', { class: 'r' + x }, x)))));
    el.append(h('div', { class: 'bac-bets' }, st.p.map((p, i) => {
      const b = st.bets[i];
      return h('div', { class: 'small' }, h('b', { style: { color: COLORS[i] } }, (i === me ? 'You' : p.name) + ': '), b == null ? 'betting…' : b.amt ? `${fmt(b.amt)} on ${SIDES[b.side]}` + (b.pp ? ` + ${fmt(b.pp)} P pair` : '') + (b.bp ? ` + ${fmt(b.bp)} B pair` : '') : 'sitting out',
        r && st.results[i] != null ? h('span', { class: 'tag ' + (st.results[i] > 0 ? 'ok' : st.results[i] < 0 ? 'bad' : 'off') }, (st.results[i] > 0 ? '+' : '') + fmt(st.results[i])) : null);
    })));
    if (st.phase === 'bet' && me >= 0 && st.bets[me] == null) {
      if (st.chips[me] < MIN_BET) el.append(h('div', { class: 'row center' }, btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn')));
      else {
        S.amt = Math.min(st.chips[me], S.amt ?? 50); S.side ||= 'banker';
        el.append(h('div', { class: 'row center' }, h('div', { class: 'seg' }, Object.entries(SIDES).map(([k, l]) => h('button', { class: S.side === k ? 'on' : '', onclick: () => { S.side = k; ctx.rerender(); } }, `${l} ${k === 'tie' ? '8:1' : k === 'banker' ? '0.95:1' : '1:1'}`)))));
        el.append(betPicker({ value: S.amt, max: st.chips[me], onChange: v => { S.amt = v; ctx.rerender(); } }));
        const sa = sideAmt(S.amt), extra = (S.pp ? sa : 0) + (S.bp ? sa : 0);
        el.append(h('div', { class: 'row center' }, btn(`Player pair ${fmt(sa)} · 11:1`, () => { S.pp = !S.pp; ctx.rerender(); }, 'small' + (S.pp ? ' on' : '')), btn(`Banker pair ${fmt(sa)} · 11:1`, () => { S.bp = !S.bp; ctx.rerender(); }, 'small' + (S.bp ? ' on' : ''))));
        el.append(h('div', { class: 'row center dock' }, btn(`Bet ${fmt(S.amt + extra)}`, () => ctx.send({ type: 'bet', side: S.side, amount: S.amt, pp: S.pp ? sa : 0, bp: S.bp ? sa : 0 }), 'primary big', S.amt < MIN_BET || S.amt + extra > st.chips[me]), btn('Sit out', () => ctx.send({ type: 'sit' }), 'ghost')));
      }
    }
    if (st.phase === 'result') el.append(h('div', { class: 'row center dock' }, btn('Next round', () => ctx.send({ type: 'next' }), 'primary big'), st.chips[me] < MIN_BET ? btn(`Rebuy ${fmt(st.start)}`, () => ctx.send({ type: 'rebuy' }), 'warn') : null));
    el.append(logEl(st.log));
  }
};
