// Omroeper zoals een caller op tv. Altijd Engels, los van de taal van de app.
// Regels: score van de beurt, daarna wat de volgende speler nodig heeft als die kan uitgooien.
// Alleen het getal, nooit welke dubbel (WDF-regels). Kapot of nul is "No score".
import { derive, route } from './rules.js';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function words(n) {
  if (n < 20) return ONES[n]; if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return `${ONES[n / 100 | 0]} hundred${n % 100 ? ` and ${words(n % 100)}` : ''}`;
}
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const cap = t => t[0].toUpperCase() + t.slice(1);
export const calledName = (g, i, bot) => g.players[i].name || (bot && i === 1 ? 'Computer' : `Player ${words(i + 1)}`);

// g.cur is een volle beurt
export function visitCall(g, bot) {
  const s = derive(g), me = calledName(g, s.turn, bot);
  if (s.cur.won) return s.pl[s.turn].legs + 1 >= g.legs ? `Game shot, and the match, ${me}! ${me} wins!` : `Game shot, and the ${ORD[s.leg]} leg, ${me}!`;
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

// Beste Engelse stem: Britse man eerst, nooit een Nederlandse of grapstem
const JOKE = /albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|good news|jester|junior|organ|superstar|ralph|trinoids|whisper|zarvox|fred|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
const MALE = /daniel|arthur|oliver|male|ryan|george|thomas|james/i;
export function pickVoice(list) {
  const rank = v => { const l = v.lang.replace('_', '-').toLowerCase(); if (!l.startsWith('en')) return -1; return (l === 'en-gb' ? 40 : /en-(ie|au)/.test(l) ? 20 : 10) + (JOKE.test(v.name) ? -9 : 0) + (MALE.test(v.name) && !/female/i.test(v.name) ? 15 : 0) + (/enhanced|premium|natural/i.test(v.name) ? 3 : 0); };
  return [...list].map(v => [rank(v), v]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}
