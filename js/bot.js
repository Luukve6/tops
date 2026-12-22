// Computertegenstander: mikt als een darter en mist met een normale spreiding in millimeters.
import { scoreAt, centerOf, dart } from './board.js';
import { route } from './rules.js';

// avg = gemeten gemiddelde per beurt in 501 dubbel uit (zie test/bot.test.js)
export const LEVELS = [
  { s: 62, avg: 13 }, { s: 46, avg: 20 }, { s: 35, avg: 26 }, { s: 27, avg: 32 }, { s: 21, avg: 39 },
  { s: 17, avg: 48 }, { s: 13.5, avg: 59 }, { s: 11, avg: 70 }, { s: 9, avg: 80 }, { s: 7, avg: 93 },
];
export function aim(rem, left, out, s) {
  const r = route(rem, left, out); if (r) { const d = r.r[0]; return s > 30 && d.m === 3 ? dart(d.n, 1) : d; }
  // Geen uitgooi deze beurt: scoren, maar laat iets speelbaars over
  const pick = s > 40 ? dart(25, 1) : s > 19 ? dart(19, 3) : dart(20, 3);
  if (rem - 60 >= 2 && rem > 110) return pick;
  if (rem <= 60) for (const t of [32, 40, 24, 16, 8, 4, 2]) { const v = rem - t; if (v > 0 && v <= 20) return dart(v, 1); }
  return rem > 62 ? dart(20, 1) : dart(1, 1);
}
export function throwDart(rem, left, out, level, rnd = Math.random) {
  const s = LEVELS[level].s, t = aim(rem, left, out, s), [x, y] = centerOf(t.n, t.m);
  const k = Math.sqrt(-2 * Math.log(1 - rnd())) * s, a = rnd() * Math.PI * 2;
  const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k;
  return { x: px, y: py, ...scoreAt(px, py) };
}
