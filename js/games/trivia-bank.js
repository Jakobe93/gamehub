// Every Trivia question. Three kinds: the written ones (trivia-data, trivia-more, and HAND in each file under trivia/),
// fact tables (one template and rows of key=answer; wrong answers come from the same line, so they are always alike), and
// tables of numbers and years, whose wrong answers are near misses worked out when the question is asked.
import { shuffle } from '../engine.js';
import { QUESTIONS as BASE } from './trivia-data.js';
import { MORE } from './trivia-more.js';
import geo, { HAND as H1 } from './trivia/geography.js';
import hist, { HAND as H2 } from './trivia/history.js';
import sci, { HAND as H3 } from './trivia/science.js';
import nat, { HAND as H4 } from './trivia/nature.js';
import mt, { HAND as H5 } from './trivia/mathtech.js';
import pop, { HAND as H6 } from './trivia/pop.js';
import sf, { HAND as H7 } from './trivia/sportfood.js';
import wd, { HAND as H8 } from './trivia/words.js';

export const CATS = ['Geography', 'History', 'Science', 'Nature', 'Tech', 'Math', 'Pop Culture', 'Sports', 'Food', 'Words'];
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), num = n => Math.abs(n) >= 10000 ? n.toLocaleString('en-CA') : String(n);
export const QUESTIONS = [], seenQ = new Set();
const add = q => { const k = norm(q.q + (q.spell ? q.a : '')); if (seenQ.has(k)) return; seenQ.add(k); QUESTIONS.push(q); };
// near repeats of an older question, worded differently: the newer wording is dropped
const REPEATS = new Set(['Which gas makes up most of Earth\'s atmosphere?', 'What gas do plants take in from the air for photosynthesis?', 'Which planet is known as the Red Planet?', 'Which planet has the most famous rings?', 'What is H2O more commonly known as?', 'What is the boiling point of water at sea level in Celsius?', 'How long does light from the Sun take to reach Earth, roughly?', 'Which strait separates Europe and Africa?', 'Which country has the city of Marrakesh?', 'In what year did the Berlin Wall fall?', 'In what year did Canada become a country (Confederation)?', 'Who was Canada\'s first prime minister?', 'Which civilization built Machu Picchu?', 'Which ancient wonder stood in Alexandria?', 'Who invented the telephone (credited with the 1876 patent)?', 'What is a baby kangaroo called?', 'What is the largest mammal?', 'What is the only mammal that can truly fly?', 'Which tree gives us maple syrup?', 'How many players does a hockey team have on the ice, including the goalie?', 'How many players does a soccer team have on the field?', 'What trophy is awarded to the NHL champion?', 'What trophy is awarded to the CFL champion?', 'How many points is a touchdown worth (before the extra point)?', 'In bowling, what is it called when you knock all pins down with the first ball?', 'What is a perfect score in a game of ten-pin bowling?', 'How long is a marathon, roughly?', 'In chess, which piece can only move diagonally?', 'Which country is famous for sushi?', 'Which spice comes from the dried stigmas of a crocus flower?', 'What kind of pastry are profiteroles made from?', 'Nanaimo bars are named after a city in which province?', 'Pi rounded to two decimal places is?', 'What does "RAM" stand for?', 'What does "Wi-Fi" let you do?', 'What is the name of the coffee shop in "Friends"?', 'Which ship sank in 1912 after hitting an iceberg?', 'What is the main gas in the air we breathe out that plants use?', 'Loons are the bird on which Canadian coin?', 'Which famous wall stretches thousands of kilometres across northern China?']);
for (const [cat, q, a, ...w] of [...BASE, ...MORE]) if (!REPEATS.has(q)) add({ cat, q, a, w });
for (const text of [H1, H2, H3, H4, H5, H6, H7, H8]) for (const l of text.trim().split('\n')) { const [cat, q, a, ...w] = l.split('|'); add({ cat, q, a, w }); }
for (const T of [geo, hist, sci, nat, mt, pop, sf, wd].flat()) {
  const lines = T.rows.trim().split('\n').map(l => l.split(';').filter(Boolean).map(x => { const i = x.lastIndexOf('='); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; })), all = [...new Set(lines.flat().map(x => x[1]))];
  for (const line of lines) { const vals = [...new Set(line.map(x => x[1]))]; for (const [k, a] of line) {
    if (T.spell) { add({ cat: T.cat, fam: T.id, q: T.q, a: k, w: a.split(','), spell: 1 }); continue; }
    const q = T.q.replace('{k}', k).replace('{a}', /^[aeiou]/i.test(k) ? 'an' : 'a').replace(/,(["?])/g, '$1').replace(',?', '?'); add(T.num || T.year ? { cat: T.cat, fam: T.id, q, a: T.year ? a : num(+a), n: +a, year: T.year } : { cat: T.cat, fam: T.id, q, a, vals, all, never: T.never });
  } }
}
// three wrong answers for a question
export function wrongs(q) {
  if (q.w) return q.w;
  if (q.year) { const now = new Date().getFullYear(), d = q.n > 1900 ? [2, 3, 4, 5, 7, 8, 10, 12] : q.n > 1700 ? [3, 5, 8, 11, 14, 20, 27] : [9, 14, 22, 35, 50, 61]; return shuffle(d.flatMap(x => [q.n - x, q.n + x]).filter(y => y <= now)).slice(0, 3).map(String); }
  if (q.n != null) { const n = q.n, d = n >= 1000 ? [100, 200, 500, n % 100 ? 10 : 1000] : n >= 100 && n % 50 === 0 ? [10, 50, 100, 25] : n > 30 ? [1, 2, 4, 10, 12] : n > 12 ? [1, 2, 3, 5] : [1, 2, 3, 4]; return shuffle([...new Set(d.flatMap(x => [n - x, n + x]))].filter(x => x > 0)).slice(0, 3).map(num); }
  const ok = v => v !== q.a && !q.never?.includes(v), near = shuffle(q.vals.filter(ok)); return near.length >= 3 ? near.slice(0, 3) : [...near, ...shuffle(q.all.filter(v => ok(v) && !near.includes(v)))].slice(0, 3);
}
