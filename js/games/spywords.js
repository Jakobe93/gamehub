import { h, btn, logEl } from '../ui.js';
import { fail, say, shuffle } from '../engine.js';

const WORDS = ('AFRICA AGENT AIR ALIEN ALPS AMAZON AMBULANCE ANGEL ANTARCTICA APPLE ARM ATLANTIS AUSTRALIA BACK BALL BAND BANK BAR BARK BAT BATTERY BEACH BEAR BEAT BED BELL BELT BERRY BILL BLOCK BOARD BOLT BOMB BOND BOOT BOTTLE BOW BOX BRIDGE BRUSH BUCK BUFFALO BUG BUTTON CALF CANADA CAP CAPITAL CAR CARD CARROT CASINO CAST CAT CELL CENTAUR CENTER CHAIR CHANGE CHARGE CHECK CHEST CHICK CHINA CHOCOLATE CHURCH CIRCLE CLIFF CLOAK CLUB CODE COLD COMIC COMPOUND CONCERT CONDUCTOR CONTRACT COOK COPPER COTTON COURT COVER CRANE CRASH CRICKET CROSS CROWN CYCLE DANCE DATE DAY DECK DEGREE DIAMOND DICE DINOSAUR DISEASE DOCTOR DOG DRAFT DRAGON DRESS DRILL DROP DUCK DWARF EAGLE EGYPT ENGINE EYE FACE FAIR FALL FAN FENCE FIELD FIGHTER FIGURE FILE FILM FIRE FISH FLUTE FLY FOOT FORCE FOREST FORK FRANCE GAME GAS GENIUS GERMANY GHOST GIANT GLASS GLOVE GOLD GRACE GRASS GREECE GREEN GROUND HAM HAND HAWK HEAD HEART HELICOPTER HOLE HOLLYWOOD HONEY HOOD HOOK HORN HORSE HOSPITAL HOTEL ICE ICE-CREAM INDIA IRON IVORY JACK JAM JET JUPITER KANGAROO KETCHUP KEY KID KING KIWI KNIFE KNIGHT LAB LAP LASER LAWYER LEAD LEMON LEPRECHAUN LIFE LIGHT LIMOUSINE LINE LINK LION LITTER LOCH LOCK LOG LONDON LUCK MAIL MAMMOTH MAPLE MARBLE MARCH MASS MATCH MERCURY MEXICO MICROSCOPE MILLIONAIRE MINE MINT MISSILE MODEL MOLE MOON MOOSE MOUNT MOUSE MOUTH MUG NAIL NEEDLE NET NIGHT NINJA NOTE NOVEL NURSE NUT OCTOPUS OIL OLIVE OLYMPUS OPERA ORANGE ORGAN PALM PAN PANTS PAPER PARACHUTE PARK PART PASS PASTE PENGUIN PHOENIX PIANO PIE PILOT PIN PIPE PIRATE PISTOL PIT PITCH PLANE PLASTIC PLATE PLATYPUS PLAY PLOT POINT POISON POLE POLICE POOL PORT POST POUND PRESS PRINCESS PUCK PUMPKIN PUPIL PYRAMID QUEEN RABBIT RACKET RAY REVOLUTION RING ROBIN ROBOT ROCK ROME ROOT ROSE ROULETTE ROUND ROW RULER SATELLITE SATURN SCALE SCHOOL SCIENTIST SCORPION SCREEN SCUBA SEAL SERVER SHADOW SHAKESPEARE SHARK SHIP SHOE SHOP SHOT SINK SKYSCRAPER SLIP SLUG SMUGGLER SNOW SNOWMAN SOCK SOLDIER SOUL SOUND SPACE SPELL SPIDER SPIKE SPINE SPOT SPRING SPY SQUARE STADIUM STAFF STAR STATE STICK STOCK STRAW STREAM STRIKE STRING SUB SUIT SUPERHERO SWING SWITCH TABLE TABLET TAG TAIL TAP TEACHER TELESCOPE TEMPLE THIEF THUMB TICK TIE TIME TOKYO TOOTH TORCH TOWER TRACK TRAIN TRIANGLE TRIP TRUNK TUBE TURKEY UNDERTAKER UNICORN VACUUM VAN VET WAKE WALL WAR WASHER WATCH WATER WAVE WEB WELL WHALE WHIP WIND WITCH WORM YARD').split(' ');

// 4–6 players: even seats are Red (seat 0 is its spymaster), odd seats are Blue (seat 1 is its spymaster).
// 2–3 players: co-op. Seat 0 is the spymaster for Red; everyone else guesses. Blue is a rival
// that uncovers one of its own words after each of your turns.
const spymasters = st => st.coop ? [0] : [0, 1];
const teamOf = (st, seat) => st.coop ? 0 : seat % 2;
const isMaster = (st, seat) => spymasters(st).includes(seat);
const left = (st, t) => st.key.filter((k, i) => k === t && !st.shown[i]).length;
const TEAM = ['Red', 'Blue'];

function win(st, t, why) { st.done = { team: t, w: st.p.map((_, i) => i).filter(i => st.coop ? t === 0 : i % 2 === t), why }; say(st, `${TEAM[t]} wins${why ? ': ' + why : ''}!`); }
function endTurn(st) {
  if (st.coop) {
    const blue = st.key.map((k, i) => k === 1 && !st.shown[i] ? i : -1).filter(i => i >= 0);
    if (blue.length) { const i = shuffle(blue)[0]; st.shown[i] = true; say(st, `The rival uncovers ${st.words[i]}`); }
    if (!left(st, 1)) { win(st, 1, 'the rival found all their agents first'); return; }
    st.team = 0;
  } else st.team = 1 - st.team;
  st.phase = 'clue'; st.clue = null; st.guesses = 0; clock(st);
}
const clock = st => { st.endsAt = st.timer ? Date.now() + st.timer * 1000 * (st.phase === 'clue' ? 1.5 : 1) : 0; };

export default {
  meta: { id: 'spywords', name: 'Spy Words', min: 2, max: 6, bots: false, hidden: true, blurb: 'One-word clues, secret agents, don\'t touch the assassin.',
    rules: 'Twenty-five words, and only the <b>spymasters</b> see which belong to which team. The spymaster gives a <b>one-word clue and a number</b> (e.g. "ocean 3"). Teammates then tap words they think match, getting up to number + 1 guesses. Hit a neutral or enemy word and your turn ends; hit the <b>assassin ☠</b> and you lose instantly. First team to find all its agents wins.<br><br><b>4–6 players:</b> two teams, seated alternately; the first player on each team is its spymaster. <b>2–3 players:</b> co-op against a rival that uncovers one of its own words after every turn. Beat them to it!<br><br><b>Turn timer</b> (option): guessers get 60 or 120 seconds (spymasters get half as long again to think of a clue). When time runs out the turn passes.',
    options: [{ key: 'timer', label: 'Turn timer', def: 0, choices: [['Off', 0], ['60 s', 60], ['120 s', 120]] }] },
  setup(p, o = {}) {
    const coop = p.length < 4;
    const words = shuffle(WORDS.slice()).slice(0, 25);
    const key = shuffle([...Array(9).fill(0), ...Array(8).fill(1), ...Array(7).fill(2), 3]); // 0 red, 1 blue, 2 neutral, 3 assassin
    const st = { p, timer: o.timer || 0, endsAt: 0, coop, words, key, shown: Array(25).fill(false), team: 0, phase: 'clue', clue: null, guesses: 0, log: [], done: null };
    clock(st); return st;
  },
  tick(st, now) {
    if (st.done || !st.timer || !st.endsAt || now < st.endsAt) return false;
    say(st, `Time's up for ${TEAM[st.team]}`);
    endTurn(st); return true;
  },
  view(st, seat) {
    if (st.done || isMaster(st, seat)) return { ...st, now: Date.now() };
    return { ...st, now: Date.now(), key: st.key.map((k, i) => st.shown[i] ? k : null) };
  },
  turn(st) {
    if (st.done) return [];
    if (st.phase === 'clue') return [st.coop ? 0 : st.team];
    return st.p.map((_, i) => i).filter(i => !isMaster(st, i) && teamOf(st, i) === st.team);
  },
  act(st, seat, a) {
    if (st.done) fail('Game over');
    if (a.type === 'clue') {
      if (st.phase !== 'clue' || !isMaster(st, seat) || teamOf(st, seat) !== st.team) fail('Not your clue to give');
      const word = String(a.word || '').trim().toUpperCase();
      if (!/^[A-Z'-]{2,20}$/.test(word)) fail('Clue must be a single word');
      if (st.words.some((w, i) => !st.shown[i] && (w === word || (word.length >= 3 && (w.includes(word) || word.includes(w)))))) fail('Clue can\'t match or contain a word on the board');
      const n = Math.max(0, Math.min(9, a.n | 0));
      st.clue = { word, n }; st.phase = 'guess'; st.guesses = 0; clock(st);
      say(st, `${TEAM[st.team]} clue: ${word} ${n}`);
      return;
    }
    if (st.phase !== 'guess' || isMaster(st, seat) || teamOf(st, seat) !== st.team) fail('Not your turn to guess');
    if (a.type === 'stop') { if (!st.guesses) fail('Make at least one guess'); say(st, `${TEAM[st.team]} ends their turn`); endTurn(st); return; }
    const i = a.i | 0;
    if (a.type !== 'guess' || i < 0 || i > 24 || st.shown[i]) fail('Pick a hidden word');
    st.shown[i] = true; st.guesses++;
    const k = st.key[i];
    say(st, `${st.p[seat].name} picks ${st.words[i]}: ${['RED', 'BLUE', 'neutral', '☠ ASSASSIN'][k]}`);
    if (k === 3) { win(st, 1 - st.team, `${TEAM[st.team]} found the assassin`); return; }
    if (!left(st, 0)) { win(st, 0, 'all agents found'); return; }
    if (!left(st, 1)) { win(st, 1, 'all agents found'); return; }
    if (k !== st.team || (st.clue.n > 0 && st.guesses > st.clue.n)) endTurn(st);
  },
  bot: () => ({ type: 'stop' }),
  render(el, st, ctx) {
    const me = ctx.seat, master = isMaster(st, me);
    const mine = !st.done && ctx.seat >= 0 && teamOf(st, me) === st.team;
    const roster = t => st.p.map((p, i) => teamOf(st, i) === t ? p.name + (isMaster(st, i) ? ' (spymaster)' : '') : null).filter(Boolean).join(' · ');
    el.append(h('div', { class: 'sw-head' },
      h('div', { class: 'sw-team red' + (st.team === 0 ? ' on' : '') }, `Red ${left(st, 0)} left`, h('div', { class: 'small' }, roster(0))),
      h('div', { class: 'sw-team blue' + (st.team === 1 ? ' on' : '') }, `Blue ${left(st, 1)} left`, h('div', { class: 'small' }, st.coop ? 'Rival' : roster(1)))));
    let status;
    if (st.done) status = `${TEAM[st.done.team]} wins! ${st.done.why}`;
    else if (st.phase === 'clue') status = master && mine ? 'Give your team a clue' : `${TEAM[st.team]} spymaster is thinking…`;
    else status = h('span', null, 'Clue: ', h('b', { class: 'clue' }, `${st.clue.word} ${st.clue.n}`), mine && !master ? ` · guess ${st.guesses + 1} of ${st.clue.n ? st.clue.n + 1 : '∞'}` : '');
    el.append(h('div', { class: 'status' }, status));
    if (ctx.store.iv) { clearInterval(ctx.store.iv); ctx.store.iv = null; }
    if (st.timer && st.endsAt && !st.done) {
      const deadline = Date.now() + (st.endsAt - (st.now || Date.now()));
      const t = h('div', { class: 'sw-timer' });
      const upd = () => { const sec = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); t.textContent = `${sec}s`; t.classList.toggle('low', sec <= 10); if (!t.isConnected && ctx.store.iv) { clearInterval(ctx.store.iv); ctx.store.iv = null; } };
      upd(); ctx.store.iv = setInterval(upd, 500);
      el.append(t);
    }
    if (master && !st.done) el.append(h('div', { class: 'muted center small' }, 'You are the spymaster: only you can see the colors'));
    const canGuess = mine && !master && st.phase === 'guess';
    el.append(h('div', { class: 'sw-grid' }, st.words.map((w, i) => {
      const k = st.key[i], cls = k == null ? '' : ['r', 'b', 'n', 'x'][k];
      return h('div', { 'data-k': `sw-${i}`, 'data-v': st.shown[i] ? 'shown' : '', 'data-flip': '', class: `sw-card ${cls}` + (st.shown[i] ? ' shown' : '') + (canGuess && !st.shown[i] ? ' clickable' : ''), onclick: canGuess && !st.shown[i] ? () => ctx.confirm(`Guess ${w}?`, () => ctx.send({ type: 'guess', i })) : null }, k === 3 && !st.shown[i] ? '☠ ' + w : w);
    })));
    if (master && mine && st.phase === 'clue') {
      const word = h('input', { class: 'inp', placeholder: 'One-word clue', maxlength: 20, autocomplete: 'off' });
      const n = h('select', { class: 'inp', style: { width: '80px' } }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(k => h('option', { value: k }, k === 0 ? '∞' : k)));
      el.append(h('div', { class: 'join-row' }, word, n, btn('Give clue', () => ctx.send({ type: 'clue', word: word.value, n: +n.value }), 'primary')));
    }
    if (canGuess && st.guesses) el.append(h('div', { class: 'row center' }, btn('End turn', () => ctx.send({ type: 'stop' }), 'ghost')));
    el.append(logEl(st.log));
  }
};
