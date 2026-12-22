// Laat de omroeper roepen: klinkers rekken, toonhoogte sturen en meer kracht in de stem, zonder dat de stem zelf verandert.
// Werkt per trilling van de stembanden: korte stukjes van twee trillingen, op een nieuwe afstand weer aan elkaar gelegd.
const RATE = 24000, HOP = 120;

// Toonhoogte per 5 ms; 0 is stemloos
export function pitch(y) {
  const n = Math.floor(y.length / HOP), f = new Float32Array(n), W = 720; let top = 0; for (const x of y) top = Math.max(top, Math.abs(x));
  for (let i = 0; i < n; i++) {
    const o = Math.max(0, Math.min(y.length - W - 330, i * HOP - W / 2 | 0)); if (o + W + 330 > y.length) continue; let e = 0; for (let k = 0; k < W; k++) e += y[o + k] ** 2; if (Math.sqrt(e / W) < top * .035) continue;
    const c = new Float32Array(330); let best = 0; for (let L = 90; L < 330; L++) { let a = 0, b = 0; for (let k = 0; k < W; k += 2) { a += y[o + k] * y[o + k + L]; b += y[o + k + L] ** 2; } c[L] = a / Math.sqrt(e / 2 * b + 1e-9); best = Math.max(best, c[L]); }
    if (best < .62) continue; let L = 90; while (L < 329 && !(c[L] > best * .9 && c[L] >= c[L + 1])) L++; f[i] = RATE / L; // kortste goede periode, anders een octaaf te laag
  }
  const g = f.slice(); for (let i = 2; i < n - 2; i++) { const q = [f[i - 2], f[i - 1], f[i], f[i + 1], f[i + 2]].sort((a, b) => a - b); g[i] = q[2]; } return g;
}
function marks(y, f) {
  const M = []; let t = 0; const lp = new Float32Array(y.length); let s = 0; for (let i = 0; i < y.length; i++) lp[i] = s += (y[i] - s) * .25;
  let on = false; while (t < y.length) {
    const h = f[Math.min(f.length - 1, t / HOP | 0)] || 0; if (!h) { M.push([Math.round(t), HOP, 0]); t += HOP; on = false; continue; }
    const P = RATE / h, a = Math.round(on ? t - P * .18 : t), b = Math.round(on ? t + P * .18 : t + P); let k = Math.max(0, a); for (let i = Math.max(0, a); i < Math.min(y.length, b); i++) if (lp[i] > lp[k]) k = i;
    M.push([k, P, h]); t = k + P; on = true;
  }
  return M;
}
// long(p): hoe vaak langer op plek p (0 tot 1); tone(h, p, s): nieuwe toonhoogte; h = nu, s = seconden sinds het begin
export function sing(y, { long = () => 1, tone = h => h, even = 0 }) {
  const f = pitch(y), M = marks(y, f); if (!M.length) return y;
  const at = [0]; for (let i = 1; i < M.length; i++) { const d = M[i][0] - M[i - 1][0]; at.push(at[i - 1] + d * (M[i][2] && M[i - 1][2] ? long(M[i][0] / y.length) : 1)); }
  const N = Math.ceil(at.at(-1)) + RATE / 10 | 0, out = new Float32Array(N), sum = new Float32Array(N), rms = M.map(([c, P]) => { let e = 0, n = 0; for (let k = Math.max(0, c - P | 0); k < Math.min(y.length, c + P); k++) { e += y[k] ** 2; n++; } return Math.sqrt(e / n); }), loud = [...rms].sort((a, b) => a - b)[rms.length * .85 | 0];
  let t = 0, i = 0, seed = 7; while (t < at.at(-1)) {
    while (i < M.length - 1 && at[i + 1] <= t) i++;
    const j0 = i < M.length - 1 && t - at[i] > at[i + 1] - t ? i + 1 : i; seed = seed * 16807 % 2147483647; let j = j0; // niet steeds hetzelfde stukje herhalen: dat zoemt
    const q = Math.max(0, Math.min(M.length - 1, j0 + seed % 5 - 2)); if (M[j0][2] && long(M[j0][0] / y.length) > 1.6 && M[q][2] && Math.abs(M[q][2] / M[j0][2] - 1) < .08) j = q;
    const [c, P, h] = M[j], w = Math.round(P), g = even && h ? Math.min(3.5, (loud / (rms[j] + 1e-5)) ** even) : 1, o = Math.round(t);
    for (let k = -w; k <= w; k++) { const a = c + k, b = o + k; if (a < 0 || b < 0 || a >= y.length || b >= N) continue; const v = .5 + .5 * Math.cos(Math.PI * k / w); out[b] += y[a] * v * g; sum[b] += v; }
    t += h ? RATE / Math.max(80, Math.min(320, tone(h, M[j0][0] / y.length, t / RATE))) : HOP;
  }
  for (let k = 0; k < N; k++) out[k] /= Math.max(.5, sum[k]); return out;
}
// Meer kracht: helderder rond 2,8 kHz, minder gebrom, en een beetje verzadigd zoals een zaalmicrofoon
export function force(y, much = 1) {
  const w = 2 * Math.PI * 2800 / RATE, A = 10 ** (7 * much / 40), al = Math.sin(w) / 1.6, c = Math.cos(w), a0 = 1 + al / A, b = [(1 + al * A) / a0, -2 * c / a0, (1 - al * A) / a0], a = [-2 * c / a0, (1 - al / A) / a0], o = new Float32Array(y.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, hp = 0, last = 0, top = 1e-6; for (let i = 0; i < y.length; i++) { hp = .974 * (hp + y[i] - last); last = y[i]; const x = y[i] * (1 - .5 * much) + hp * .5 * much, v = b[0] * x + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x; y2 = y1; y1 = v; o[i] = v; top = Math.max(top, Math.abs(v)); }
  // Een s of t mag niet meeschreeuwen: die wordt anders scherp
  const F = 120, n = Math.ceil(o.length / F) + 1, g = new Float32Array(n).fill(1); for (let k = 0; k < n; k++) { let e = 0, d = 0; for (let i = Math.max(1, k * F - F); i < Math.min(o.length, k * F + F); i++) { e += o[i] ** 2; d += (o[i] - o[i - 1]) ** 2; } if (e > 0 && d / e > .7) g[k] = 1 - .6 * Math.min(1, (d / e - .7) / .5); }
  for (let k = 1; k < n - 1; k++) g[k] = (g[k - 1] + g[k] + Math.min(g[k], g[k + 1])) / 3; for (let i = 0; i < o.length; i++) { const k = i / F | 0, f = i / F - k; o[i] *= g[k] * (1 - f) + g[Math.min(n - 1, k + 1)] * f; }
  top = 1e-6; for (const v of o) top = Math.max(top, Math.abs(v)); const d = (1 + 1.6 * much) / top; for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * d); return o;
}
// Een vleugje zaal: korte, zachte weerkaatsingen die in zo'n halve seconde wegsterven
export function hall(y, wet = .045, len = .7) {
  const n = len * RATE | 0, o = new Float32Array(y.length + n), z = new Float32Array(y.length); o.set(y);
  let l = 0; for (let i = 0; i < y.length; i++) z[i] = l += (y[i] - l) * .45; // doffer dan de stem zelf
  let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let d = .028 * RATE; d < n; d += 8 + r() * 28) { const g = (r() < .5 ? -1 : 1) * wet * Math.exp(-5 * d / n), D = d | 0; for (let i = 0; i < z.length; i++) o[D + i] += z[i] * g; }
  return o;
}
