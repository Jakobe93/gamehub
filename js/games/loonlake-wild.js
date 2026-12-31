// Reel Lakes: who walks past the Trail Cam. The photos are real ones (see the README), and this is what the camera draws them by.
import { load, keep, dayNo, NEWBEAST, AGAIN } from './loonlake-save.js';

// every photo: its number, the season (w snow, g green, a either), day or night, and the spot it was taken at, if it is one of the three
const read = t => t.split(' ').map(x => { const [, n, season, tod, spot] = /^(\d+)(.)(.)(.?)$/.exec(x); return { n, season, tod, spot }; });
const PHOTOS = Object.fromEntries(Object.entries({
  moose: '1wnb 2wnb 3wn 4wd 5wd 6wd 7wd 8gd 9gdc 10gd 11gd 12gd 13gn 14gnb 15gnb 16gda',
  white: '1an',
  bear: '1gd 2gda 3gda 4gdb 5gdc 6gdc 7gdb 8gnb 9gnc 10gd 11gd 12gd 13gd',
  lynx: '1wna 2wd 3wd 4wnc 5wna 6wnc 7wd 8wd 9wd 10wd 11wd 12gdc 13gd',
  fox: '1wnb 2wna 3wdc 4wn 5wn 6wd 7wn 9gn 10gn 11gd',
  deer: '1wd 2wn 3wn 4wd 5wn 6gda 7gdc 8gnb 9gda 10gda 11gdc 12gd 13gd 14gd',
  coyote: '1wn 2wdc 3wdb 4wd 6wd 7gdc 8gdb 9gnc 10gnc 11gd',
  hare: '1wn 2wnb 3wna 4wnb 5wnb 6wnb 7wn 8wn 9gdc 10gn',
  fisher: '1wdb 2wdc 3wdb 4wdb 5wdc 6wdb 7wd 8wn 9gda 10gdc 11gda 12gd',
  marten: '1wd 2wdb 3wdb 4wdb 5wd 6wd 7wda 8wd 9gda 10gd 11gd',
  bobcat: '1wd 2wd 3wd 4wn 5wd 6gdc 7gdb 8gdb 9gdb 10gn',
  porc: '1wn 2wn 3wn 4wn 5wn 6gnb 7gnb 8gnb 9gd 10gd',
  coon: '1wn 2wn 3wn 4wn 5wn 6wn 7gn 9gn',
  turkey: '1wdc 2wd 3wd 4wd 5wd 6wd 7gdb 8gd 9gd 10gd',
  jay: '1wd 2wd 3wd 4wd 5wd 6wd 7gd 8gd 9gd',
  owl: '1wd 2wd 3gd 5gd 6gn',
  empty: '1wda 2wdc 3wna 4wnb 5wda 6wd 7gda 8gnb 9gdc 10gna 11gd',
  oops: '1wn 2wn 3wda 4wdc 5wd 6wda 7gn 8gd 9gnb 10gnb 11gda 12gd 13gdc 14gn 15gd',
}).map(([k, t]) => [k, read(t).map(x => ({ ...x, id: k + x.n }))]));
export const countOf = k => PHOTOS[k].length;

// hint: shown in the album until it has been seen. sign: what it leaves behind at a spot. say: under its photos
export const BEASTS = [
  { id: 'moose', name: 'Moose', hint: 'Can’t say no to a salt lick', sign: ['Hoofprints ', 'the size of a dinner plate'], say: ['Eats the measuring stick more than the grass.', 'Taller than the camera. Taller than most things.', 'Just passing through. All of it.'] },
  { id: 'bear', name: 'Black bear', hint: 'Asleep from December to April', sign: ['A stump ', 'torn to bits'], say: ['Every bear hates the measuring stick. Nobody knows why.', 'Smelled your lunch from the next township.', 'Checking if the camera is food. It isn’t.'] },
  { id: 'lynx', name: 'Canada lynx', hint: 'Wherever the hares are', sign: ['Hare trails everywhere, and ', 'one big round track'], say: ['Big paws, short tail, no hurry.', 'Walks on top of snow you’d sink in.', 'Out looking for a hare.'] },
  { id: 'fox', name: 'Red fox', hint: 'Out most nights', sign: ['Little prints ', 'in one straight line'], say: ['Always has somewhere to be.', 'Heard a mouse under there.', 'Trotting home.'] },
  { id: 'deer', name: 'White-tailed deer', hint: 'Likes an apple', sign: ['Two-toed tracks ', 'under the apple boughs'], say: ['Heard the camera click. Did not approve.', 'One ear on you the whole time.', 'Stopped for a snack.'] },
  { id: 'hare', name: 'Snowshoe hare', hint: 'All over the old logging road', sign: ['Twigs ', 'nipped off low'], say: ['White in winter, brown in summer.', 'All feet.', 'Late for something.'] },
  { id: 'coyote', name: 'Coyote', hint: 'Works the clearings', sign: ['Something ', 'was howling last night'], say: ['Singing later. Bring earplugs.', 'Nose down, all business.', 'You can hear a whole choir, and it’s two of them.'] },
  { id: 'fisher', name: 'Fisher', hint: 'Cedars and deep snow', sign: ['Porcupine quills, and ', 'no porcupine'], say: ['Doesn’t fish. Does everything else.', 'You hear about them. You hardly ever see one.', 'Built like a scarf with teeth.'] },
  { id: 'marten', name: 'Marten', hint: 'Peanut butter. That’s the hint', sign: ['Small prints ', 'that go straight up a tree'], say: ['Came for the peanut butter.', 'Lives up there. Shops down here.', 'Gone before you could say marten.'] },
  { id: 'bobcat', name: 'Bobcat', hint: 'Quiet clearings', sign: ['A scratched log, ', 'and no bark left on it'], say: ['Looks like a house cat. Isn’t.', 'Saw you first.', 'The bob is the tail.'] },
  { id: 'porc', name: 'Porcupine', hint: 'Loves a salt lick', sign: ['Somebody ', 'chewed the outhouse door'], say: ['Thirty thousand quills and not one worry.', 'Top speed: this.', 'Do not pat.'] },
  { id: 'coon', name: 'Raccoon', hint: 'Whatever you leave out, really', sign: ['Tiny handprints ', 'on the cooler'], say: ['Was not here. You saw nothing.', 'Washing up before supper.', 'Knows how the lid works.'] },
  { id: 'turkey', name: 'Wild turkey', hint: 'Moss clearing, in daylight', sign: ['The leaves are ', 'scratched up all over'], say: ['Walks like it owns the place.', 'Strutting. Again.', 'Has friends just out of frame.'] },
  { id: 'jay', name: 'Canada jay', hint: 'Will find your peanut butter', sign: ['Something ', 'stole your sandwich'], say: ['Will steal your lunch. Has stolen your lunch.', 'Also known as the whisky jack.', 'Hiding snacks for February.'] },
  { id: 'owl', name: 'Barred owl', hint: 'Lands for a second, if at all', sign: ['Who cooks for you, ', 'it kept asking'], say: ['Who cooks for you?', 'You don’t hear them. That’s the idea.', 'Not a branch.'] },
  { id: 'white', name: 'White moose', hint: 'Hardly anybody has ever seen it', legend: true, say: ['White as snow! Or is that only the night vision? Nobody will ever know.'] },
];
export const beast = id => BEASTS.find(b => b.id === id);
const SAY = {
  moose4: 'Hello. Yes. Hello.', moose7: 'A family meeting.', moose8: 'Is this for me?', moose14: 'The big fella himself.', bear1: 'A hug for the stick.', bear2: 'Him and that stick.', bear6: 'Two of them! The little one’s in charge.', bear10: 'Broke it. Not sorry.', bear12: 'Taste test.', bear13: 'That’s the spot.',
  lynx3: 'Three! That’s a whole family.', fox3: 'Only here for half a photo.', fisher2: 'Up the stick. Why? No idea.', fisher8: 'Whatever’s in there, it wants it.', deer12: 'Asking for the manager.', coon1: 'Hugging a tree. No questions.', owl1: 'Look at the wings on it!', owl6: 'Wings, right at the lens.', turkey2: 'Excuse me.', turkey7: 'The neck has arrived.', hare1: 'Standing up for a better look.', jay2: 'In flight!',
  oops1: 'Whoever this is, they’re close.', oops2: 'Not the good side.', oops3: 'Four legs. That’s all we got.', oops4: 'Nice boots.', oops5: 'Something stood in the way.', oops6: 'It licked the camera.', oops7: 'Good evening to you too.', oops8: 'Ear. Just ear.', oops9: 'Missed it.', oops10: 'Thinks we can’t see it.', oops11: 'Too close.', oops12: 'Peekaboo.', oops13: 'All knees.', oops14: 'Get a room.', oops15: 'Somebody knocked the camera over.',
}, NOBODY = { d: ['Nobody. Nice trees, though.', 'Wind. Definitely wind.', 'You just missed something.'], n: ['Something set it off. Something quick.', 'Dark. Very dark.', 'Two hours of this.'] };
export const pic = id => 'wild/' + id;

export const SPOTS = [
  { id: 'a', name: 'Old logging road', pic: { w: 'empty5', g: 'empty7' }, who: { hare: 8, fox: 4, lynx: 2.2, deer: 5, moose: 4, bear: 5, coyote: 3, turkey: 1, bobcat: 1.2, coon: 1.5, jay: 1, porc: .8 } },
  { id: 'b', name: 'Cedar hollow', pic: { w: 'empty6', g: 'empty11' }, who: { hare: 6, fox: 3, fisher: 2.4, marten: 2.2, moose: 4, porc: 2.4, coon: 3, jay: 2.5, owl: 1.2, bear: 4, deer: 3, lynx: .8 } },
  { id: 'c', name: 'Moss clearing', pic: { w: 'empty2', g: 'empty9' }, who: { deer: 5, turkey: 4, bear: 5, coyote: 3.6, bobcat: 2.2, fox: 3, moose: 4, marten: .8, owl: .8, jay: 2, lynx: 1, hare: 3 } },
];
export const BAITS = [
  { id: 'none', name: 'Nothing', cost: 0, for: {} }, { id: 'apple', name: 'Apples', cost: 20, for: { deer: 3, moose: 2, bear: 3, coon: 2.5, porc: 2, turkey: 2, hare: 1.5 } },
  { id: 'nut', name: 'Peanut butter', cost: 30, for: { marten: 5, fisher: 4, jay: 4, coon: 3, bear: 3, owl: 1.5 } }, { id: 'salt', name: 'Salt lick', cost: 30, for: { moose: 4, deer: 3, porc: 5, hare: 2 } },
];
export const seasonOf = (d = new Date()) => [11, 0, 1, 2].includes(d.getMonth()) ? 'w' : 'g';
const rng = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const fits = (k, season) => PHOTOS[k].filter(p => p.season === season || p.season === 'a');
function draw(odds, R) { let n = R() * Object.values(odds).reduce((a, b) => a + b, 0); for (const [k, w] of Object.entries(odds)) if ((n -= w) < 0) return k; return Object.keys(odds)[0]; }
// what the ground says at a spot today: an animal you have not got yet, if there is one, and it really is about
export function signAt(spot, cam, day = dayNo(), season = seasonOf()) {
  const here = Object.entries(spot.who).filter(([k]) => fits(k, season).length), fresh = here.filter(([k]) => !cam.seen[k]); return draw(Object.fromEntries(fresh.length ? fresh : here), rng(day * 31 + spot.id.charCodeAt(0) * 977));
}

// ---------- the camera ----------
export const camReady = s => !!s.cam.card || !!s.cam.set && dayNo() > s.cam.set.day;
export function setCam(spot, bait, lake) {
  return keep(s => { const { cost } = BAITS.find(b => b.id === bait); if (s.cam.set || s.cam.card || s.coins < cost) return false; s.coins -= cost; s.cam.set = { day: dayNo(), spot, bait, lake, sign: signAt(SPOTS.find(x => x.id === spot), s.cam), season: seasonOf(), seed: Math.random() * 2 ** 31 | 0 }; return true; });
}
// the card is worked out, paid for and kept the first time it is opened. Photos come in the order they were taken, with the best news last
export function openCard() {
  return keep(s => {
    const { cam } = s; if (cam.card) return cam.card; if (!camReady(s)) return null;
    const { spot, bait, lake, sign, season, seed } = cam.set, R = rng(seed), at = SPOTS.find(x => x.id === spot), lure = BAITS.find(b => b.id === bait), found = Object.keys(cam.seen).length, first = !cam.nights, used = new Set();
    const have = id => (cam.pics[beast(id) ? id : 'oops'] || []).includes(id), odds = {}, shots = [];
    for (const [k, w] of Object.entries(at.who)) if (fits(k, season).length) odds[k] = w * (lure.for[k] || 1) * (k === sign ? 3 : 1) * (cam.seen[k] ? 1 : 1 + .35 * (cam.dry || 0) + (first ? 3 : 0));
    const take = (k, name) => { const all = fits(k, season).filter(p => !used.has(p.id)); if (!all.length) return; const kept = cam.pics[k] || [], best = p => (kept.includes(p.id) ? 0 : 2) + (p.spot === spot ? 1 : p.spot ? 0 : .7) + R() * 1.2, p = all.sort((a, b) => a.id < b.id ? -1 : 1).map(p => [best(p), p]).sort((a, b) => b[0] - a[0])[0][1]; used.add(p.id); shots.push({ p: p.id, tod: p.tod, who: name }); };
    for (let n = 2 + (R() < .35) + (bait === 'none' ? 0 : 1); n--;) { const k = draw(odds, R); take(k, k); odds[k] *= .15; }
    if (found > 4 && R() < (bait === 'salt' ? .016 : .007)) take('white', 'white');
    if (R() < .4) take('oops', 'oops'); if (R() < .55 || shots.length < 3) take('empty', null);
    // out it goes in the afternoon and back it comes in the morning
    const old = {}; for (const x of shots) { x.fresh = !!beast(x.who) && !cam.seen[x.who] && !old[x.who]; old[x.who] = 1; } const news = shots.filter(x => x.fresh).pop(), rest = shots.filter(x => x !== news), [dawn, dusk] = season === 'w' ? [495, 990] : [360, 1230];
    const spans = { eve: [840, dusk - 10], night: [dusk + 60, 1440 + dawn - 70], morn: [1440 + dawn, 1440 + 690] }, late = !news || news.tod === 'd'; for (const x of rest) x.when = x.tod === 'n' ? 'night' : late && R() < .4 ? 'morn' : 'eve'; if (news) news.when = news.tod === 'n' ? 'night' : 'morn';
    const stamp = x => { const [a, b] = spans[x.when]; x.t = Math.round(a + R() * (b - a)); }; shots.forEach(stamp); if (news) news.t = Math.max(news.t, ...rest.filter(x => x.when === news.when).map(x => x.t + 7)); shots.sort((a, b) => a.t - b.t);
    for (const x of shots) {
      const { who } = x, warm = x.tod === 'd' ? 1 : 0, b = beast(who); x.c = season === 'w' ? Math.round(-19 + warm * 9 + R() * 8) : Math.round(5 + warm * 9 + R() * 9); x.say = SAY[x.p] || (b ? b.say[Math.floor(R() * b.say.length)] : NOBODY[x.tod][Math.floor(R() * 3)]);
      if (b) { x.pay = x.fresh ? NEWBEAST : AGAIN; s.coins += x.pay; cam.seen[who] = (cam.seen[who] || 0) + 1; } if (who) { const l = cam.pics[who] ||= []; if (!l.includes(x.p)) l.push(x.p); } delete x.when; delete x.tod;
    }
    cam.nights = (cam.nights || 0) + 1; cam.dry = news ? 0 : (cam.dry || 0) + 1; cam.set = null; return cam.card = { spot, lake, shots };
  });
}
export const closeCard = () => keep(s => { s.cam.card = null; });
export const sayOf = id => SAY[id];
