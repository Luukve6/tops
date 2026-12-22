// Vindt een dartbord in een foto. Alle vaklijnen lopen door de bull, ook schuin van opzij: dat punt zoeken we eerst.
// Daarna passen we per punt het patroon van twintig vakken en vier ringen. Alles is een vergelijking (correlatie), dus geel licht,
// weinig licht of een bleek bord maakt niet uit.
import { R, project } from './board.js';

const RAD = Math.PI / 180;
// Beeld verkleinen tot lichtheid en rood-min-groen
export function planes(px, w, h, step) {
  const W = Math.floor(w / step), H = Math.floor(h / step), rg = new Float32Array(W * H), lu = new Float32Array(W * H), s = Math.max(1, Math.floor(step)), near = (x, m) => Math.max(0, Math.min(m - s, Math.round((x + .5) * step - s / 2)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0; const X = near(x, w), Y = near(y, h);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = ((Y + j) * w + X + i) * 4; r += px[k]; g += px[k + 1]; b += px[k + 2]; }
    const n = s * s; r /= n; g /= n; b /= n; rg[y * W + x] = (r - g) / (r + g + b + 60); lu[y * W + x] = Math.sqrt((r + g + b) / 765); // wortel: donker telt mee
  }
  return { rg, lu, w: W, h: H, step };
}
const at = (a, w, h, u, v) => { if (!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) return NaN; const x = u | 0, y = v | 0, f = u - x, g = v - y, i = y * w + x; return (a[i] * (1 - f) + a[i + 1] * f) * (1 - g) + (a[i + w] * (1 - f) + a[i + w + 1] * f) * g; };

/* Punten waar lijnen uit veel richtingen samenkomen */
function centers(S, max) {
  const { lu, w, h } = S, G = new Float32Array(w * h), A = new Float32Array(w * h), C = 9, acc = new Float32Array(w * h * C);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = lu[i - w + 1] + 2 * lu[i + 1] + lu[i + w + 1] - lu[i - w - 1] - 2 * lu[i - 1] - lu[i + w - 1], gy = lu[i + w - 1] + 2 * lu[i + w] + lu[i + w + 1] - lu[i - w - 1] - 2 * lu[i - w] - lu[i - w + 1];
    G[i] = Math.hypot(gx, gy); A[i] = Math.atan2(gx, -gy); // langs de rand
  }
  const q = []; for (let i = 0; i < G.length; i += 7) q.push(G[i]); q.sort((a, b) => a - b); const T = Math.max(.12, q[q.length * .8 | 0]), L = Math.min(w, h) * .55;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (G[i] < T) continue;
    const dx = Math.cos(A[i]), dy = Math.sin(A[i]), a = ((A[i] % Math.PI) + Math.PI) % Math.PI, c = Math.min(C - 1, a / Math.PI * C | 0);
    // alleen het midden van de rand: scherper punt
    const n = (dx > .5 || dx < -.5) && Math.abs(dy) < .9 ? w : 1; if (G[i] < Math.max(G[i - n], G[i + n]) * .75) continue;
    for (const s of [-1, 1]) for (let d = 3; d < L; d += 1) { const u = x + s * dx * d + .5 | 0, v = y + s * dy * d + .5 | 0; if (u < 1 || v < 1 || u >= w - 1 || v >= h - 1) break; acc[(v * w + u) * C + c] += 1 / (1 + d / 22); }
  }
  let sum = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { let t = 0; for (let c = 0; c < C; c++) t += Math.sqrt(acc[i * C + c]); sum[i] = t; }
  const sm = new Float32Array(w * h); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; sm[i] = (sum[i] * 2 + sum[i - 1] + sum[i + 1] + sum[i - w] + sum[i + w]) / 6; }
  // Steekt het punt boven zijn omgeving uit?
  const I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += sm[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; } }
  const mean = (x, y, r) => { const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1), Z = w + 1; return (I[d * Z + b] - I[c * Z + b] - I[d * Z + a] + I[c * Z + a]) / ((b - a) * (d - c)); };
  const P = []; for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const v = sm[y * w + x]; if (v < sm[y * w + x - 1] || v < sm[y * w + x + 1] || v < sm[(y - 1) * w + x] || v < sm[(y + 1) * w + x]) continue; P.push([v - mean(x, y, 9), x, y]); }
  P.sort((a, b) => b[0] - a[0]); const out = []; for (const p of P) { if (out.length >= max) break; if (!out.some(o => Math.hypot(o[1] - p[1], o[2] - p[2]) < 4)) out.push(p); } return out;
}

/* Tien golven per rondje: zo sterk en met welke draaiing past het vakkenpatroon hier? */
const N = 40, CA = Array.from({ length: N }, (_, i) => Math.cos(i * 9 * RAD + .05)), SA = Array.from({ length: N }, (_, i) => Math.sin(i * 9 * RAD + .05)), C10 = Array.from({ length: N }, (_, i) => Math.cos(10 * (i * 9 * RAD + .05))), S10 = Array.from({ length: N }, (_, i) => Math.sin(10 * (i * 9 * RAD + .05)));
function wave(P, w, h, cx, cy, a, b, c, d, r, g, q) {
  let m = 0, e = 0, x = 0, y = 0, n = 0;
  for (let i = 0; i < N; i++) { const X = SA[i] * r, Y = CA[i] * r, k = 1 + g * X + q * Y, u = cx + (a * X + b * Y) / k | 0, v = cy + (c * X + d * Y) / k | 0; if (u < 0 || v < 0 || u >= w || v >= h) continue; const z = P[v * w + u]; m += z; e += z * z; x += z * C10[i]; y += z * S10[i]; n++; }
  if (n < N * .8) return null; const sd = Math.sqrt(Math.max(0, e / n - m * m / n / n)); return [x / n / (sd + .012), y / n / (sd + .012)];
}
// q: hoe plat, t: welke kant op, p: hoeveel dichterbij de ene kant is (telt pas bij schuin)
const TILT = []; for (const q of [1, .86, .72, .58, .46, .37, .3]) for (const t of q === 1 ? [0] : q > .8 ? [0, 45, 90, 135] : [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5]) for (const p of q > .8 ? [0] : q > .6 ? [-.14, .14] : [-.36, -.18, 0, .18, .36]) TILT.push([q, t, p]);
function shapes(S, [, cx, cy], lo, hi) {
  const out = [];
  for (const [q, t, p] of TILT) {
    const C = Math.cos(t * RAD), Q = Math.sin(t * RAD), a = C * C + q * Q * Q, b = (1 - q) * C * Q, d = Q * Q + q * C * C, G = -Q * p, K = -C * p;
    for (let r = lo; r < hi; r *= 1.075) {
      // y omhoog op het bord is omlaag in beeld
      const f = k => (k < 2 ? wave(S.lu, S.w, S.h, cx, cy, a * r, -b * r, b * r, -d * r, [.78, .48][k], G, K) : wave(S.rg, S.w, S.h, cx, cy, a * r, -b * r, b * r, -d * r, [.976, .606][k - 2], G, K));
      const L = f(0), M = L && Math.hypot(...L) > .3 && f(1); if (!M) continue; const U = f(2), V = f(3); if (!U || !V) continue;
      // vak 20 is donker met rode ringen: licht en kleur zijn tegengesteld
      const x = U[0] + V[0] - L[0] - M[0], y = U[1] + V[1] - L[1] - M[1], e = Math.hypot(x, y); if (e < 1) continue;
      const g = Math.atan2(y, x) / 10, c = Math.cos(g), s = Math.sin(g); // draaiing tussen -18 en 18 graden
      out.push([e, lean([r * (a * c + b * s), r * (a * s - b * c), cx, r * (b * c + d * s), r * (b * s - d * c), cy, 0, 0], G * c - K * s, G * s + K * c), r]);
    }
  }
  return out.sort((x, y) => y[0] - x[0]).slice(0, 5);
}

/* Hoe goed past H? Correlatie van vakken (licht) plus ringen (kleur), samen hooguit 2 */
function points(tight) {
  const d = tight ? 5 : 8, lu = [], rg = [];
  for (let i = 0; i < 20; i++) {
    const s = i % 2 ? -1 : 1, put = (l, r, o, v, q) => { const a = (i * 18 + o) * RAD; l.push([Math.sin(a) * r / R.d1, Math.cos(a) * r / R.d1, v, q]); };
    for (const o of [-6, -2, 2, 6]) { for (const r of [40, 70, 88, 118, 134, 152]) put(lu, r, o, -s, 1); put(rg, 166, o, s, 1.2); put(rg, 103, o, s, 1); put(rg, 162 - d, o, 0, .8); put(rg, 170 + d, o, 0, .8); put(rg, 99 - d, o, 0, .8); put(rg, 107 + d, o, 0, .8); }
    for (const o of [-4, 4]) for (const r of [182, 196]) put(lu, r, o, -1, .6); // zwarte cijferrand: hier geen lichte vakken meer
    put(rg, 11.5, 0, -1, .7); put(rg, 3, 0, 1, .4); // groene rand om de rode bull: legt de maat vast
  }
  return { lu, rg };
}
const LOOSE = points(false), TIGHT = points(true);
function ncc(P, w, h, H, pts) {
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0, miss = 0;
  for (const [x, y, v, q] of pts) { const k = H[6] * x + H[7] * y + 1; if (k < .15) return -1; const z = at(P, w, h, (H[0] * x + H[1] * y + H[2]) / k, (H[3] * x + H[4] * y + H[5]) / k); if (z !== z) { miss += q; continue; } n += q; a += q * v; b += q * z; aa += q * v * v; bb += q * z * z; ab += q * v * z; }
  if (n < miss * 3) return -1; const sz = Math.sqrt(Math.max(0, bb / n - b * b / n / n)), sv = Math.sqrt(aa / n - a * a / n / n);
  return (ab / n - a * b / n / n) / (sv * (sz + .008)) * (n / (n + miss));
}
export const parts = (S, H, pts = TIGHT) => [ncc(S.lu, S.w, S.h, H, pts.lu), ncc(S.rg, S.w, S.h, H, pts.rg)];
const fit = (S, H, pts) => ncc(S.lu, S.w, S.h, H, pts.lu) + ncc(S.rg, S.w, S.h, H, pts.rg);
function nelderMead(f, x0, step, iters) {
  const n = x0.length; let P = [[f(x0), x0]];
  for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += step[i]; P.push([f(x), x]); }
  for (let t = 0; t < iters; t++) {
    P.sort((a, b) => a[0] - b[0]);
    const c = new Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += P[i][1][j] / n;
    const go = k => { const x = c.map((v, j) => v + k * (P[n][1][j] - v)); return [f(x), x]; }, r = go(-1);
    if (r[0] < P[0][0]) { const e = go(-2); P[n] = e[0] < r[0] ? e : r; }
    else if (r[0] < P[n - 1][0]) P[n] = r;
    else { const k = go(r[0] < P[n][0] ? -.5 : .5); if (k[0] < Math.min(r[0], P[n][0])) P[n] = k; else for (let i = 1; i <= n; i++) { const x = P[i][1].map((v, j) => (v + P[0][1][j]) / 2); P[i] = [f(x), x]; } }
    if (P[n][0] - P[0][0] < 1e-5) break;
  }
  P.sort((a, b) => a[0] - b[0]); return P[0];
}
const size = H => Math.sqrt(Math.abs(H[0] * H[4] - H[1] * H[3]));
const scale = (H, k) => H.map((v, i) => i < 6 ? v * k : v);
const tune = (S, H, pts, k, it) => { const r = size(H), st = [r * k, r * k, r * k, r * k, r * k, r * k, k, k], q = nelderMead(x => -fit(S, x, pts), H, st, it); return [-q[0], q[1]]; };
// Kantelen rond de bull: de bull blijft op zijn plek
const lean = (H, g, q) => { const G = H.slice(); G[6] += g; G[7] += q; G[0] += g * G[2]; G[3] += g * G[5]; G[1] += q * G[2]; G[4] += q * G[5]; return G; };

// Geeft { H, conf, lu, rg } in pixels van het beeld. conf loopt tot 2.
export function findBoard(px, w, h, hint) {
  const big = Math.max(w, h), lv = {}, level = n => lv[n] ||= planes(px, w, h, Math.max(1, big / n)), A = level(320), start = [];
  if (hint) start.push([9, scale(hint, 1 / A.step), size(hint) / A.step]);
  const ms = Math.min(A.w, A.h), all = []; for (const c of centers(A, 26)) all.push(...shapes(A, c, Math.max(9, ms * .055), ms * .6));
  all.sort((a, b) => b[0] - a[0]);
  for (const s of all) { if (start.length >= 9) break; if (!start.some(o => Math.hypot(o[1][2] - s[1][2], o[1][5] - s[1][5]) < 5 && Math.abs(o[2] / s[2] - 1) < .12 && Math.abs(size(o[1]) / size(s[1]) - 1) < .15)) start.push(s); }
  // Per bord het detail kiezen waarbij de straal zo'n 45 tot 90 pixels is
  const pick = r0 => { const r = r0 * A.step; for (const n of [200, 320, 480, 640]) if (r / Math.max(1, big / n) >= 45) return level(n); return level(big); };
  let top = start.map(([, H]) => { const S = pick(size(H)), G = scale(H, A.step / S.step), t = tune(S, G, LOOSE, .06, 150); return [t[0], scale(t[1], S.step / A.step)]; }).sort((a, b) => b[0] - a[0]).slice(0, 3);
  if (!top.length) return null;
  top = top.map(([, H]) => {
    const S = pick(size(H)); let G = scale(H, A.step / S.step), best = tune(S, G, LOOSE, .04, 160);
    for (const [g, q] of [[.15, 0], [-.15, 0], [0, .15], [0, -.15]]) { const t = tune(S, lean(best[1], g, q), LOOSE, .06, 170); if (t[0] > best[0]) best = t; }
    return [best[0], scale(best[1], S.step / A.step)];
  }).sort((a, b) => b[0] - a[0]);
  // De twee ringen lijken op elkaar: probeer ook of dit de binnenste is
  for (const f of [170 / 107, 107 / 170]) { const G0 = top[0][1], r = size(G0) * f; if (r > ms * .75 || r < ms * .05) continue; const S = pick(r), k = A.step / S.step, G = scale(G0, k), z = [G[0] * f, G[1] * f, G[2], G[3] * f, G[4] * f, G[5], G[6] * f, G[7] * f], t = tune(S, z, LOOSE, .05, 200); if (t[0] > top[0][0]) top.unshift([t[0], scale(t[1], S.step / A.step)]); }
  const S = level(big / Math.max(1, big / 640) >= 640 && size(top[0][1]) * A.step * 640 / big >= 90 ? 640 : big); let q = [-9, scale(top[0][1], A.step / S.step)];
  for (const s of [.03, .012, .005]) q = tune(S, q[1], TIGHT, s, 260);
  const [l, c] = parts(S, q[1]), H = scale(q[1], S.step), o = (S.step - 1) / 2;
  return { H: [H[0] + o * H[6], H[1] + o * H[7], H[2] + o, H[3] + o * H[6], H[4] + o * H[7], H[5] + o, H[6], H[7]], conf: l + c, lu: l, rg: c };
}
