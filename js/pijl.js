// Heet bewust niet naar "dart": reclameblokkeerders houden dat bestand tegen (oud advertentiesysteem van Google).
// Pijl zoeken met een 3D-model. We weten waar de camera staat (uit H) en hoe een pijl eruitziet: punt in het bord,
// flight zo'n 12 cm ervoor. Voor elke plek op het bord meten we hoe goed "punt hier, flight daar" bij het beeld past.
// Dat geeft meteen een kans per vak.
import { scoreAt } from './board.js';
const P0 = { yes: 1, no: .9, dark: .25, past: .8, side: .6, beta: .5, sx: .15, sy: .16, my: .1, zf: 122, back: 2.2, rf: 23, near: .2, wing: .1, len: 38 };

// Assenstelsel van het bord in de camera: P(x, y, z) in mm, z = uit het bord naar de camera toe
export function pose(H, K) {
  const col = (a, b, c) => [(a - K.cx * c) / K.f, (b - K.cy * c) / K.f, c], a = col(H[0], H[3], H[6]), b = col(H[1], H[4], H[7]), t = col(H[2], H[5], 1);
  const l = Math.sqrt(Math.hypot(...a) * Math.hypot(...b)), A = a.map(z => z / l), B = b.map(z => z / l), C = t.map(z => z / l);
  let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const m = Math.hypot(...n); n = n.map(z => z / m); if (n[0] * C[0] + n[1] * C[1] + n[2] * C[2] > 0) n = n.map(z => -z);
  const to = (x, y, z) => { const q = [0, 1, 2].map(i => C[i] + (A[i] * x + B[i] * y + n[i] * z) / 170); return [K.cx + K.f * q[0] / q[2], K.cy + K.f * q[1] / q[2], K.f / q[2] / 170]; };
  // Punt op hoogte z dat je op pixel (u, v) ziet
  const from = (u, v, z) => {
    const q = [(u - K.cx) / K.f, (v - K.cy) / K.f, 1], r = [0, 1, 2].map(i => -C[i] - n[i] * z / 170), d3 = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
    const g = q.map(z => -z), D = d3(A, B, g); return [d3(r, B, g) / D * 170, d3(A, r, g) / D * 170];
  };
  return { to, from };
}

// D: verschilbeeld { d, T }, dim(i): is dit punt voor én na donker (dan zie je een donkere barrel niet)
export function fitDart(D, w, h, H, K, dim, img) {
  const { d, T } = D, { to, from } = pose(H, K), c = to(0, 0, P0.zf), rp = to(0, 0, 0)[2];
  const g = new Float32Array(w * h); let any = 0; for (let i = 0; i < g.length; i++) if (d[i] > T * .6) { g[i] = Math.min(1, (d[i] - T * .6) / (T * .8)); any += g[i]; }
  if (any < Math.max(20, 14 * rp * rp)) return null;
  // Flight: de plek met de meeste verandering binnen een rondje van 1 cm
  const I = new Float32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  const R = Math.max(3, Math.round(11 * c[2])), box = (x, y) => { const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), e = Math.max(0, y - R), f = Math.min(h, y + R + 1); return I[f * (w + 1) + b] - I[e * (w + 1) + b] - I[f * (w + 1) + a] + I[e * (w + 1) + a]; };
  const tops = [], st = Math.max(1, R >> 2), L = []; for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) { const s = box(x, y); if (s > 0) L.push([s, x, y]); }
  L.sort((a, b) => b[0] - a[0]); for (const t of L) { if (tops.length >= 3 || t[0] < L[0][0] * .45) break; if (!tops.some(o => Math.hypot(o[1] - t[1], o[2] - t[2]) < R * 1.6)) tops.push(t); }
  const flights = tops.map(([s, x, y]) => { let a = 0, b = 0, q = 0; for (let j = Math.max(0, y - R); j <= Math.min(h - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(w - 1, x + R); i++) { const z = g[j * w + i]; a += z * i; b += z * j; q += z; } return { u: a / q, v: b / q, s: Math.log(s / L[0][0]) * 1.5 }; });
  const at = (u, v) => { const x = Math.round(u), y = Math.round(v); return x < 0 || y < 0 || x >= w || y >= h ? 0 : g[y * w + x]; };
  // Vleugels van de flight: zelfde kleur als het midden en er vlakbij. Die zeggen niets over waar de punt zit.
  for (const F of flights) {
    const S = [[], [], []], r = Math.max(2, Math.round(6 * c[2])), a = Math.round(F.u), b = Math.round(F.v);
    for (let y = Math.max(0, b - r); y <= Math.min(h - 1, b + r); y++) for (let x = Math.max(0, a - r); x <= Math.min(w - 1, a + r); x++) if (g[y * w + x] > .5) for (let k = 0; k < 3; k++) S[k].push(img[(y * w + x) * 3 + k]);
    const m = S.map(q => q.sort((x, y) => x - y)[q.length >> 1] || 0), l = Math.max(8, m[0] + m[1] + m[2]), R2 = (P0.rf * c[2]) ** 2;
    F.wing = (u, v) => { if ((u - F.u) ** 2 + (v - F.v) ** 2 > R2) return false; const x = Math.round(u), y = Math.round(v); if (x < 0 || y < 0 || x >= w || y >= h) return false; const i = (y * w + x) * 3, L = Math.max(8, img[i] + img[i + 1] + img[i + 2]); return (Math.abs(img[i] / L - m[0] / l) + Math.abs(img[i + 1] / L - m[1] / l) + Math.abs(img[i + 2] / L - m[2] / l)) + Math.abs(L - l) / Math.max(L, l) * .5 < P0.near; };
  }
  // Vervaging rekt de pijl iets op: P0.back trekt dat eraf.
  // Hoe goed past punt p (pixel) met flight F? Loop per mm langs de pijl.
  const path = (p, F, off) => {
    let dx = F.u - p[0], dy = F.v - p[1]; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len; p = [p[0] - dx * P0.back, p[1] - dy * P0.back]; const nx = -dy, ny = dx, fu = F.u + nx * off, fv = F.v + ny * off; let s = 0;
    const N = Math.max(8, Math.ceil(len / 1.5)), unit = len / N / rp, ex = (fu - p[0]) / N, ey = (fv - p[1]) / N;
    for (let i = 1; i < N; i++) {
      const u = p[0] + ex * i, v = p[1] + ey * i, q = i / N, z = Math.max(at(u, v), at(u + nx * rp, v + ny * rp), at(u - nx * rp, v - ny * rp));
      if (q < .75 && F.wing(u, v)) { s -= unit * P0.wing; continue; }
      const x = Math.round(u), y = Math.round(v), blind = q > .2 && q < .75 && x >= 0 && y >= 0 && x < w && y < h && dim(y * w + x);
      s += unit * (z * P0.yes - (1 - z) * (blind ? P0.dark : P0.no));
      if (q < .7) { const k = 7.5 * rp; s -= unit * P0.side * Math.min(at(u + nx * k, v + ny * k) + at(u - nx * k, v - ny * k), 1); }
    }
    for (let t = 2.5; t < 22; t += 1) { const u = p[0] - dx * t * rp, v = p[1] - dy * t * rp; if (!F.wing(u, v)) s -= P0.past * Math.max(at(u, v), at(u + nx * rp, v + ny * rp), at(u - nx * rp, v - ny * rp)); }
    return s;
  };
  const score = (x, y) => {
    const p = to(x, y, 0); let best = -1e9;
    for (const F of flights) {
      F.b ||= from(F.u, F.v, P0.zf); const tx = (F.b[0] - x) / P0.zf, ty = (F.b[1] - y) / P0.zf, pr = -(tx * tx / P0.sx ** 2 + (ty - P0.my) ** 2 / P0.sy ** 2) / 2 + F.s; if (pr < -9) continue;
      for (const o of [-6, -4, -2, 0, 2, 4, 6]) best = Math.max(best, pr - (o / 5) ** 2 / 2 + P0.beta * path(p, F, o * c[2]));
    }
    return best;
  };
  let cells = [], top = -1e9; const seen = new Set();
  for (const F of flights) { const b = F.b = from(F.u, F.v, P0.zf); for (let y = b[1] - 72; y <= b[1] + 48; y += 4) for (let x = b[0] - 60; x <= b[0] + 60; x += 4) { const X = Math.round(x / 4) * 4, Y = Math.round(y / 4) * 4, k = X * 1000 + Y; if (seen.has(k)) continue; seen.add(k); const s = score(X, Y); if (s > -1e8) { cells.push([s, X, Y]); top = Math.max(top, s); } } }
  if (!cells.length) return null;
  cells.sort((a, b) => b[0] - a[0]); const beds = new Map(), fine = []; let best = [-1e9], sum = 0;
  // Kijkt de camera langs de pijl, dan zit de flight voor de punt. Hoe korter de pijl in beeld, hoe minder zeker: dan vraagt de app het liever.
  const e0 = to(cells[0][1], cells[0][2], 0), seen0 = Math.min(...flights.map(F => Math.hypot(F.u - e0[0], F.v - e0[1]))) / c[2], cool = Math.max(.12, Math.min(1, seen0 / P0.len) ** 2);
  for (const [s, X, Y] of cells.slice(0, cool < 1 ? 220 : 90)) { if (s < top - 7 / cool) break; for (let i = -1.5; i <= 1.5; i++) for (let j = -1.5; j <= 1.5; j++) { const q = score(X + i, Y + j); fine.push([q, X + i, Y + j]); if (q > best[0]) best = [q, X + i, Y + j]; } }
  for (const [q, x, y] of fine) { const e = Math.exp((q - best[0]) * cool); if (e < 1e-4) continue; sum += e; const s = scoreAt(x, y), k = s.n * 4 + s.m, o = beds.get(k); if (o) o.p += e; else beds.set(k, { ...s, p: e }); }
  const all = [...beds.values()].map(b => ({ ...b, p: b.p / sum })).sort((a, b) => b.p - a.p);
  // Punt binnen het meest waarschijnlijke vak
  let tip = best; for (const f of fine) { const s = scoreAt(f[1], f[2]); if (s.n === all[0].n && s.m === all[0].m && (tip === best && !(scoreAt(best[1], best[2]).n === s.n && scoreAt(best[1], best[2]).m === s.m) || tip !== best && f[0] > tip[0])) tip = f; }
  const [u, v] = to(tip[1], tip[2], 0), px = []; for (let i = 0; i < g.length; i++) if (d[i] > T) px.push(i);
  return { x: tip[1], y: tip[2], u, v, tail: [flights[0].u, flights[0].v], base: flights[0].b, guess: all, px, fit: best[0] };
}

export const SURE = .6; // onder deze kans vraagt de app het, gemeten met test/hard.test.js
// Drie keuzes als het twijfelachtig is, anders niets
export const options = g => g[0].p >= SURE ? null : g.slice(0, 3).map(({ n, m, v }) => ({ n, m, v }));
