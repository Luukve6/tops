// Spelregels x01. De hele stand volgt uit de lijst beurten: herstellen = laatste pijl weghalen,
// online gelijk lopen = dezelfde lijst sturen.
import { dart, label } from './board.js';

export function newGame({ start = 501, out = 'double', legs = 1, players }) {
  return { start, out, legs, players, visits: [], cur: [], rev: 0 };
}

export function derive(g) {
  const n = g.players.length, pl = g.players.map(() => ({ rem: g.start, legs: 0, darts: 0, points: 0, best: 0, finish: 0, tons: 0, max: 0, last: null, hits: [], bust: false }));
  let starter = (g.first || 0) % n, turn = starter, winner = -1, leg = 1;
  const play = (ds, open) => {
    const p = pl[turn]; let rem = p.rem, bust = false, won = false, used = 0;
    for (const d of ds) {
      if (bust || won || used === 3) break; used += d.t || 1; // d.t: beurttotaal met d.t pijlen
      const r = rem - d.v, dbl = d.m === 2 || d.t;
      if (r < 0 || (g.out === 'double' && (r === 1 || (r === 0 && !dbl)))) bust = true; else { rem = r; won = r === 0; }
    }
    const sum = bust ? 0 : p.rem - rem, full = bust || won || used === 3;
    if (open) return { rem: bust ? p.rem : rem, sum, bust, won, full, used };
    p.darts += used; p.points += sum; p.last = sum; p.hits = ds; p.bust = bust; p.best = Math.max(p.best, sum);
    if (sum === 180) p.max++; else if (sum >= 100) p.tons++;
    if (won) {
      p.finish = Math.max(p.finish, sum); p.legs++;
      if (p.legs >= g.legs) { winner = turn; p.rem = 0; return; }
      starter = (starter + 1) % n; turn = starter; leg++; for (const q of pl) { q.rem = g.start; q.last = null; }
    } else { if (!bust) p.rem = rem; turn = (turn + 1) % n; }
  };
  for (const v of g.visits) if (winner < 0) play(v, false);
  const cur = winner < 0 ? play(g.cur, true) : { rem: 0, sum: 0, bust: false, won: true, full: true, used: 0 };
  for (const p of pl) p.avg = p.darts ? p.points / p.darts * 3 : 0;
  return { pl, turn, cur, winner, leg, starter, left: cur.full ? 0 : 3 - cur.used };
}

export function addDart(g, d) { if (derive(g).cur.full) return false; g.cur.push(dart(d.n, d.m)); g.rev++; return true; }
// Totaal van een hele beurt, zoals op een rekenmachine. used = pijlen gebruikt (minder dan 3 kan bij uitgooien).
const NEVER = [163, 166, 169, 172, 173, 175, 176, 178, 179];
export function totalError(g, v) {
  const s = derive(g), rem = s.pl[s.turn].rem;
  if (!Number.isInteger(v) || v < 0 || v > 180) return ['Meer dan 180 kan niet'];
  if (NEVER.includes(v)) return ['{0} kan niet', v];
  if (v === rem && !route(rem, 3, g.out)) return ['{0} kan niet uit', v];
  return '';
}
export function addTotal(g, v, used = 3) {
  if (totalError(g, v)) return false; const s = derive(g), done = v === s.pl[s.turn].rem;
  g.cur = [{ n: 0, m: 0, v, t: done ? used : 3 }]; return endVisit(g);
}
export function setDart(g, i, d) {
  if (i > g.cur.length || i > 2) return false;
  g.cur[i] = dart(d.n, d.m); g.cur.length = Math.max(g.cur.length, i + 1);
  // Na een correctie kan de beurt eerder klaar zijn
  g.cur.length = derive(g).cur.used; g.rev++; return true;
}
export function endVisit(g) {
  if (derive(g).winner >= 0) return false;
  while (!derive(g).cur.full) g.cur.push(dart(0, 0));
  g.visits.push(g.cur); g.cur = []; g.rev++; return true;
}
// Haalt de laatste pijl weg; opent zo nodig de vorige beurt van `who` weer.
export function undo(g, who) {
  if (g.cur.length && who(derive(g).turn)) { g.cur.pop(); g.rev++; return true; }
  if (!g.visits.length) return false;
  const back = g.visits.slice(), cur = back.pop(); let probe = { ...g, visits: back, cur };
  while (!who(derive(probe).turn)) { if (!back.length) return false; probe = { ...g, visits: back, cur: back.pop() }; }
  g.visits = back; g.cur = probe.cur[0]?.t ? [] : probe.cur; g.rev++; return true;
}

/* Uitgooien */
const ALL = [];
for (const n of [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]) ALL.push(dart(n, 3), dart(n, 1), dart(n, 2));
ALL.push(dart(25, 1), dart(25, 2));
const FAV = { 40: 0, 32: 1, 24: 2, 36: 2, 16: 2, 20: 3, 8: 3, 12: 4, 28: 4, 4: 5, 50: 7 };
const memo = new Map();
const costLast = d => 10 + (FAV[d.v] ?? 6);
const cost = d => d.n === 25 ? (d.m === 2 ? 22 : 13) : d.m === 1 ? 4 : d.m === 3 ? 12 + (20 - d.n) * .35 : 15;
export function route(rem, darts, out = 'double') {
  const key = rem + '/' + darts + out; if (memo.has(key)) return memo.get(key);
  let best = null;
  if (darts > 0 && rem > 0 && rem <= darts * 60) for (const d of ALL) {
    let c, r;
    if (d.v === rem && (out !== 'double' || d.m === 2)) { c = out === 'double' ? costLast(d) : cost(d); r = [d]; }
    else if (darts > 1 && d.v < rem) { const q = route(rem - d.v, darts - 1, out); if (!q) continue; c = cost(d) + 14 + q.c; r = [d, ...q.r]; }
    else continue;
    if (!best || c < best.c) best = { c, r };
  }
  memo.set(key, best); return best;
}
export const routeText = (rem, darts, out) => route(rem, darts, out)?.r.map(label) || null;
