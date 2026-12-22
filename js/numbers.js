// Cijferring. De kleuren van een dartbord herhalen zich elke 36 graden, dus zonder de cijfers kan het bord
// tien kanten op staan. Hier vergelijken we alle twintig cijfers tegelijk met elke mogelijke draaiing.
import { ORDER, project } from './board.js';

const arc = (cx, cy, rx, ry, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
// Lijntekening per cijfer, x en y van 0 tot 1, y omhoog
export const DIGIT = [
  [arc(.5, .5, .42, .5, 0, 360, 24)],
  [[[.2, .78], [.55, 1], [.55, 0]]],
  [[...arc(.5, .72, .4, .28, 165, -35), [.08, 0], [.95, 0]]],
  [[...arc(.46, .75, .38, .25, 150, -90), ...arc(.46, .26, .44, .26, 90, -150)]],
  [[[.72, 0], [.72, 1], [.05, .3], [1, .3]]],
  [[[.88, 1], [.2, 1], [.14, .56], ...arc(.48, .32, .44, .32, 110, -150)]],
  [[...arc(.6, .5, .5, .5, 75, 180), ...arc(.5, .3, .4, .3, 180, -180, 20)]],
  [[[.05, 1], [.95, 1], [.4, 0]]],
  [arc(.5, .75, .34, .25, 0, 360, 18), arc(.5, .26, .42, .26, 0, 360, 18)],
  [[...arc(.5, .7, .4, .3, 0, 360, 20), ...arc(.4, .5, .5, .5, 0, -75)]],
];
// Afstand van (x, y) in mm tot de lijnen van getal n, hoogte hh, cijferbreedte ww
export function inkDist(n, x, y, hh, ww) {
  const s = String(n), gap = ww * .28, W = s.length * ww + (s.length - 1) * gap; let best = 99;
  for (let c = 0; c < s.length; c++) {
    const X = x + W / 2 - c * (ww + gap), Y = y + hh / 2; if (X < -8 || X > ww + 8) continue;
    for (const L of DIGIT[+s[c]]) for (let i = 1; i < L.length; i++) {
      const ax = L[i - 1][0] * ww, ay = L[i - 1][1] * hh, bx = L[i][0] * ww - ax, by = L[i][1] * hh - ay, t = Math.max(0, Math.min(1, ((X - ax) * bx + (Y - ay) * by) / (bx * bx + by * by || 1)));
      best = Math.min(best, Math.hypot(X - ax - bx * t, Y - ay - by * t));
    }
  }
  return best;
}
const TS = [], RS = []; for (let t = -24; t <= 24; t += 2) TS.push(t); for (let r = 176; r <= 222; r += 2) RS.push(r);
const norm = a => { let m = 0; for (const v of a) m += v; m /= a.length; let s = 0; for (let i = 0; i < a.length; i++) { a[i] -= m; s += a[i] * a[i]; } s = Math.sqrt(s) || 1; for (let i = 0; i < a.length; i++) a[i] /= s; return a; };
let bank;
function templates() {
  if (bank) return bank; bank = [];
  for (const flip of [0, 1]) for (const rc of [190, 196, 202]) for (const hh of [18, 24, 30]) for (const wr of [.5, .68]) {
    const T = {}; for (const n of ORDER) { const a = new Float32Array(TS.length * RS.length); let k = 0; for (const r of RS) for (const t of TS) { const q = flip ? -1 : 1, d = inkDist(n, t * q, (r - rc) * q, hh, hh * wr); a[k++] = Math.max(0, 1 - Math.max(0, d - 1.2) / 2.6); } T[n] = norm(a); }
    bank.push({ flip, rc, hh, wr, T });
  }
  return bank;
}
// Draait H zodat vak i op de plek van vak i + k komt (k * 18 graden)
export function turn(H, k) {
  const a = k * Math.PI / 10, c = Math.cos(a), s = Math.sin(a);
  return [H[0] * c + H[1] * s, -H[0] * s + H[1] * c, H[2], H[3] * c + H[4] * s, -H[3] * s + H[4] * c, H[5], H[6] * c + H[7] * s, -H[6] * s + H[7] * c];
}
// lum(u, v): helderheid. Geeft { k, sure }: hoeveel vakken H gedraaid moet worden, en de voorsprong op de een na beste stand.
export function readNumbers(lum, H) {
  const P = [];
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10, S = Math.sin(a), C = Math.cos(a), p = new Float32Array(TS.length * RS.length); let k = 0, out = 0;
    for (const r of RS) for (const t of TS) { const [u, v] = project(H, S * r + C * t, C * r - S * t), z = lum(u, v); if (z === null) out++; p[k++] = z ?? 0; }
    if (out > p.length * .1) { P.push(null); continue; }
    // Een spiegelend plekje mag niet alles bepalen
    const q = Float32Array.from(p).sort(), lo = q[q.length * .3 | 0], hi = Math.max(lo + .06, q[q.length * .95 | 0]); for (let j = 0; j < p.length; j++) p[j] = Math.max(0, Math.min(1, (p[j] - lo) / (hi - lo)));
    P.push(norm(p));
  }
  const seen = P.filter(Boolean).length, best = Array(20).fill(-9); if (seen < 8) return { k: 0, sure: 0, seen };
  for (const { flip, T } of templates()) {
    // flip: op sommige borden staan de onderste cijfers rechtop
    const M = P.map(p => p && ORDER.map(n => { let s = 0; const t = T[n]; for (let j = 0; j < p.length; j++) s += p[j] * t[j]; return s; }));
    M.flip = flip; (bank.M ||= []).push(M);
  }
  const Ms = bank.M; bank.M = null; const half = Ms.length / 2;
  for (let m = 0; m < half; m++) for (const mix of [0, 1]) for (let k = 0; k < 20; k += 2) {
    let s = 0; for (let i = 0; i < 20; i++) if (P[i]) { const j = (i + k) % 20; s += (mix && j > 5 && j < 15 ? Ms[m + half] : Ms[m])[i][j]; }
    best[k] = Math.max(best[k], s / seen);
  }
  let k = 0; for (let i = 0; i < 20; i += 2) if (best[i] > best[k]) k = i; let second = -9; for (let i = 0; i < 20; i += 2) if (i !== k) second = Math.max(second, best[i]);
  return { k, sure: best[k] - second, score: best[k], seen };
}
