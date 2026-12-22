// Maakt telefoonbeeld vergelijkbaar: een houder trilt, lampen flikkeren en de camera regelt steeds de belichting bij.
// align() zoekt de kleine verschuiving ten opzichte van een vast beeld, warp() trekt het recht, lightmap() rekent het licht weg.

// Lichtheid in blokjes, gedeeld door de omgeving: ander licht geeft dan hetzelfde plaatje
function flat(p, w, h, s, mask) {
  const W = Math.floor(w / s), H = Math.floor(h / s), g = new Float32Array(W * H), m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = ((y * s + j) * w + x * s + i) * 3; q += p[k] + p[k + 1] * 2 + p[k + 2]; } g[y * W + x] = q / (4 * s * s); m[y * W + x] = mask[(y * s + (s >> 1)) * w + x * s + (s >> 1)]; }
  const Z = W + 1, I = new Float64Array(Z * (H + 1)), R = Math.max(2, Math.round(40 / s)); for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += g[y * W + x]; I[(y + 1) * Z + x + 1] = I[y * Z + x + 1] + r; } }
  const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, x - R), b = Math.min(W, x + R + 1), c = Math.max(0, y - R), d = Math.min(H, y + R + 1); o[y * W + x] = g[y * W + x] / ((I[d * Z + b] - I[c * Z + b] - I[d * Z + a] + I[c * Z + a]) / ((b - a) * (d - c)) + 12); }
  return { o, m, W, H, s };
}
export const anchor = (p, w, h, mask) => [8, 4, 2].map(s => flat(p, w, h, s, mask));
function solve(M, n) {
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-9) return null; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; } }
  return M.map((r, i) => r[n] / r[i]);
}
// Geeft [a, b, c, d, e, f]: punt (x, y) van het vaste beeld ligt nu op (x + a + b*X + c*Y, y + d + e*X + f*Y), X en Y vanaf het midden, gedeeld door de breedte
export function align(A, cur, w, h, mask) {
  const q = [0, 0, 0, 0, 0, 0];
  for (const a of A) {
    const b = flat(cur, w, h, a.s, mask), { W, H, s } = a, step = s === 2 ? 2 : 1;
    for (let it = 0; it < (s === 8 ? 12 : 7); it++) {
      const M = Array.from({ length: 6 }, () => new Float64Array(7));
      for (let y = 1; y < H - 1; y += step) for (let x = 1; x < W - 1; x += step) {
        const i = y * W + x; if (!a.m[i]) continue; const gx = (a.o[i + 1] - a.o[i - 1]) / 2, gy = (a.o[i + W] - a.o[i - W]) / 2; if (gx * gx + gy * gy < .0009) continue;
        const X = (x + .5) * s / w - .5, Y = (y + .5) * s / w - h / w / 2, u = x + (q[0] + q[1] * X + q[2] * Y) / s, v = y + (q[3] + q[4] * X + q[5] * Y) / s; if (!(u >= 0 && v >= 0 && u < W - 1 && v < H - 1)) continue;
        const U = u | 0, V = v | 0, f = u - U, g = v - V, k = V * W + U, e = a.o[i] - ((b.o[k] * (1 - f) + b.o[k + 1] * f) * (1 - g) + (b.o[k + W] * (1 - f) + b.o[k + W + 1] * f) * g);
        const z = 1 / (1 + (e / .12) ** 2), t = z * z, J = [gx, gx * X, gx * Y, gy, gy * X, gy * Y]; // pijlen en handen tellen nauwelijks mee
        for (let r = 0; r < 6; r++) { for (let c = 0; c < 6; c++) M[r][c] += t * J[r] * J[c]; M[r][6] += t * J[r] * e; }
      }
      for (let r = 0; r < 6; r++) M[r][r] += 1e-3; const d = solve(M, 6); if (!d) return null; let big = 0; for (let r = 0; r < 6; r++) { q[r] += d[r] * s; big = Math.max(big, Math.abs(d[r])); } if (big < .004) break;
    }
  }
  return q;
}
export const shift = (q, w, h, u, v) => { const X = u / w - .5, Y = v / w - h / w / 2; return [u + q[0] + q[1] * X + q[2] * Y, v + q[3] + q[4] * X + q[5] * Y]; };
export const reach = q => Math.max(Math.hypot(q[0], q[3]), Math.hypot(q[1], q[4]) / 2, Math.hypot(q[2], q[5]) / 2);
export function warp(p, w, h, q) {
  const o = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let [u, v] = shift(q, w, h, x + .5, y + .5); u = Math.max(0, Math.min(w - 1.001, u - .5)); v = Math.max(0, Math.min(h - 1.001, v - .5));
    const U = u | 0, V = v | 0, f = u - U, g = v - V, k = (V * w + U) * 3, i = (y * w + x) * 3, a = (1 - f) * (1 - g), b = f * (1 - g), c = (1 - f) * g, d = f * g, r = w * 3;
    for (let j = 0; j < 3; j++) o[i + j] = p[k + j] * a + p[k + 3 + j] * b + p[k + r + j] * c + p[k + r + 3 + j] * d;
  }
  return o;
}
const mid = q => { q.sort((a, b) => a - b); return q[q.length >> 1]; };
// Lichtverhouding per kleur en plek: eerst per strook (flikkerlicht geeft banen), dan per tegel. Middelste waarde, dus een pijl telt niet mee.
export function lightmap(ref, cur, w, h, mask, all) {
  const N = 6, B = 40, rows = new Float32Array(B * 3), out = new Float32Array(N * N * 3), ok = (i, c) => mask[i] && ref[i * 3 + c] > 22 && ref[i * 3 + c] < 247 && cur[i * 3 + c] < 247;
  for (let c = 0; c < 3; c++) {
    for (let b = 0; b < B; b++) { const q = []; for (let y = b * h / B | 0; y < ((b + 1) * h / B | 0); y += 3) for (let x = y % 5; x < w; x += 5) { const i = y * w + x; if (ok(i, c)) q.push(cur[i * 3 + c] / ref[i * 3 + c]); } rows[b * 3 + c] = q.length > 40 ? mid(q) : 0; }
    for (let b = 0; b < B; b++) if (!rows[b * 3 + c]) { let g = all[c]; for (let d = 1; d < B; d++) { const l = rows[(b - d) * 3 + c], r = rows[(b + d) * 3 + c]; if (b - d >= 0 && l) { g = l; break; } if (b + d < B && r) { g = r; break; } } rows[b * 3 + c] = -g; }
    for (let b = 0; b < B; b++) rows[b * 3 + c] = Math.abs(rows[b * 3 + c]);
  }
  const row = (y, c) => { const t = Math.max(0, Math.min(B - 1.001, y / h * B - .5)), b = t | 0, f = t - b; return rows[b * 3 + c] * (1 - f) + rows[(b + 1) * 3 + c] * f; };
  for (let c = 0; c < 3; c++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { // tegels overlappen, zo dekt een pijl er nooit een half af
    const q = [], x0 = Math.max(0, (k - .4) * w / N | 0), x1 = Math.min(w, (k + 1.4) * w / N | 0), y0 = Math.max(0, (j - .4) * h / N | 0), y1 = Math.min(h, (j + 1.4) * h / N | 0);
    for (let y = y0; y < y1; y += 5) { const r = row(y, c); for (let x = x0 + y % 5; x < x1; x += 5) { const i = y * w + x; if (ok(i, c)) q.push(cur[i * 3 + c] / ref[i * 3 + c] / r); } }
    out[(j * N + k) * 3 + c] = q.length > 60 ? Math.max(.6, Math.min(1.6, mid(q))) : 1;
  }
  return (x, y, g) => { const u = Math.max(0, Math.min(N - 1.001, x / w * N - .5)), v = Math.max(0, Math.min(N - 1.001, y / h * N - .5)), U = u | 0, V = v | 0, f = u - U, e = v - V, i = (V * N + U) * 3; for (let c = 0; c < 3; c++) g[c] = row(y, c) * ((out[i + c] * (1 - f) + out[i + 3 + c] * f) * (1 - e) + (out[i + N * 3 + c] * (1 - f) + out[i + N * 3 + 3 + c] * f) * e); };
}
