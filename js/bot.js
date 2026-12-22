// Computertegenstander: mikt als een darter en mist met een normale spreiding in millimeters.
import { scoreAt, centerOf, dart } from './board.js';
import { route } from './rules.js';

// Gemeten gemiddelde per beurt bij elke spreiding (mm), per speltype. Alles goed = uit in zo min mogelijk pijlen.
const SPREAD = [0, 1, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 11, 13.5, 17, 21, 27, 35, 46, 62, 80, 100, 130, 170, 220];
const AVG = {
  '301 double': [150.5, 150.5, 149.6, 144.1, 134.5, 125.5, 116.3, 102.3, 91.4, 84.5, 78, 72.1, 63.1, 53.6, 42.9, 34.7, 27.3, 20.6, 14.2, 9.8, 6.6, 4.4, 2.6, 1.6, 1],
  '301 straight': [150.5, 150.5, 148.5, 143.6, 136.2, 128.3, 121, 108.6, 99.8, 93.6, 87.4, 82.1, 72.7, 63.5, 53.4, 45.8, 39.6, 33.5, 28.4, 24.3, 20.4, 16.3, 11.7, 8, 5.3],
  '501 double': [167, 166.9, 156, 145.7, 136.8, 130.3, 123.8, 111.7, 101.1, 92.9, 86.4, 80, 69.7, 59.3, 47.8, 39.9, 32.6, 25.6, 19.1, 13.8, 9.5, 6.6, 4.1, 2.6, 1.6],
  '501 straight': [167, 167, 159.7, 150.3, 141.2, 133.9, 127.6, 116.6, 107.2, 99.8, 93.4, 87.5, 76.8, 66.3, 55.3, 47.7, 41.6, 36.3, 31.2, 28, 24, 19.7, 14.3, 9.8, 6.5],
  '701 double': [175.3, 175.2, 164.4, 154.8, 145.8, 137.2, 129.1, 116.5, 105.9, 97.6, 90, 84.2, 72.7, 61.9, 50.8, 42.7, 35.2, 28.5, 22, 16.3, 12, 8.7, 5.2, 3.4, 2.1],
  '701 straight': [175.3, 175.2, 164.3, 155, 146.7, 139.3, 131.9, 120.1, 110.1, 102.5, 95.8, 89.4, 78.1, 67.2, 56.2, 48.6, 42.5, 37.4, 32.6, 30, 26.3, 21.7, 16, 10.9, 7],
};
export const AVG_MIN = 10, AVG_MAX = 180;
const row = (start, out) => AVG[`${start} ${out}`] || AVG[`501 ${out}`];
// Hoogst haalbare gemiddelde: 501 kan niet sneller dan in 9 pijlen
export const ceiling = (start, out) => row(start, out)[0];
// Spreiding die bij het gekozen gemiddelde hoort
export function spread(avg, start = 501, out = 'double') {
  const t = row(start, out); if (avg >= t[0]) return 0;
  for (let i = 1; i < t.length; i++) if (avg >= t[i]) { const d = t[i - 1] - t[i]; return d ? SPREAD[i] - (avg - t[i]) / d * (SPREAD[i] - SPREAD[i - 1]) : SPREAD[i]; }
  return SPREAD.at(-1);
}
// Bewaarde partijen van voor de vrije keuze hadden niveau 0 tot en met 9
export const oldLevel = l => [13, 20, 26, 32, 39, 48, 59, 70, 80, 93][l] ?? 40;
export const rank = avg => avg < 25 ? 'Beginner' : avg < 45 ? 'Kroegspeler' : avg < 65 ? 'Clubspeler' : avg < 85 ? 'Topspeler' : avg < 105 ? 'Prof van tv' : avg < 135 ? 'Beter dan elke prof' : 'Bijna foutloos';
export function aim(rem, left, out, s) {
  const r = route(rem, left, out); if (r) { const d = r.r[0]; return s > 30 && d.m === 3 ? dart(d.n, 1) : d; }
  // Geen uitgooi deze beurt: scoren, maar laat iets speelbaars over
  const pick = s > 40 ? dart(25, 1) : s > 19 ? dart(19, 3) : dart(20, 3);
  if (rem - 60 >= 2 && rem > 110) return pick;
  if (rem <= 60) for (const t of [32, 40, 24, 16, 8, 4, 2]) { const v = rem - t; if (v > 0 && v <= 20) return dart(v, 1); }
  return rem > 62 ? dart(20, 1) : dart(1, 1);
}
export function throwDart(rem, left, out, avg, start = 501, rnd = Math.random) {
  const s = spread(avg, start, out), t = aim(rem, left, out, s), [x, y] = centerOf(t.n, t.m);
  const k = Math.sqrt(-2 * Math.log(1 - rnd())) * s, a = rnd() * Math.PI * 2;
  const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k;
  return { x: px, y: py, ...scoreAt(px, py) };
}
