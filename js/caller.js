// Omroeper zoals een caller op tv. Altijd Engels, los van de taal van de app.
// Regels: score van de beurt, daarna wat de volgende speler nodig heeft als die kan uitgooien.
// Alleen het getal, nooit welke dubbel (WDF-regels). Kapot of nul is "No score".
import { derive, route } from './rules.js';
import { sayable } from './names.js';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function words(n) {
  if (n < 20) return ONES[n]; if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return `${ONES[n / 100 | 0]} hundred${n % 100 ? ` and ${words(n % 100)}` : ''}`;
}
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const cap = t => t[0].toUpperCase() + t.slice(1);
const own = n => { const t = sayable(n); return /[a-z\d]/i.test(t) ? t : ''; }; // alleen wat een Engelse stem kan zeggen
export const calledName = (g, i, bot) => own(g.players[i].name) || (bot && i === 1 ? 'Computer' : `Player ${words(i + 1)}`);

export const matchCall = (g, i, bot) => { const me = calledName(g, i, bot); return `Game shot, and the match, ${me}! ${me} wins!`; };
// g.cur is een volle beurt
export function visitCall(g, bot) {
  const s = derive(g), me = calledName(g, s.turn, bot);
  if (s.cur.won) return s.pl[s.turn].legs + 1 >= g.legs ? matchCall(g, s.turn, bot) : `Game shot, and the ${ORD[s.leg]} leg, ${me}!`;
  const next = (s.turn + 1) % g.players.length, rem = s.pl[next].rem, score = s.cur.sum ? `${cap(words(s.cur.sum))}${s.cur.sum === 180 ? '!' : '.'}` : 'No score.';
  return route(rem, 3, g.out) ? `${score} ${calledName(g, next, bot)}, you require ${words(rem)}.` : score;
}
export function legCall(g, bot) {
  const s = derive(g), who = `${calledName(g, s.turn, bot)} to throw first. Game on!`;
  return g.legs > 1 ? `${cap(ORD[s.leg])} leg. ${who}` : who;
}
// Laatste volle beurt, ook als die al is afgesloten: { n: hoeveelste beurt, text }
export function lastCall(g, bot) {
  const s = derive(g), open = s.winner < 0 && s.cur.full, n = g.visits.length + (open ? 1 : 0);
  return n ? { n, text: visitCall(open ? g : { ...g, visits: g.visits.slice(0, -1), cur: g.visits.at(-1) }, bot) } : { n: 0, text: '' };
}
export const legFresh = g => { const s = derive(g); return s.winner < 0 && !g.cur.length && s.pl.every(p => p.last === null); };
