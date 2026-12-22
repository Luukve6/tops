// Pijlherkenning. Alles draait op het toestel zelf, zonder model of server.
// 1. calibrate(): zoekt het bord via het rood/groene ringpatroon.
// 2. findDart():  vergelijkt het beeld met het beeld van vóór de worp en zoekt de punt.
// 3. Tracker:     bewaakt de videostroom en meldt pijl, verwijderd, leeg of verschoven.
import { R, project, unproject, scoreAt } from './board.js';
import { guess } from './guess.js';

const RAD = Math.PI / 180;

/* ---------- Kalibratie ---------- */

function signals(px, w, h, step) {
  const W = Math.floor(w / step), H = Math.floor(h / step), rg = new Float32Array(W * H), lu = new Float32Array(W * H);
  const s = Math.max(1, Math.floor(step)), skip = s > 3 ? 2 : 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0; const X = Math.floor(x * step), Y = Math.floor(y * step);
    for (let j = 0; j < s; j += skip) for (let i = 0; i < s; i += skip) { const k = ((Y + j) * w + X + i) * 4; r += px[k]; g += px[k + 1]; b += px[k + 2]; n++; }
    r /= n; g /= n; b /= n;
    // Licht wegdelen; de drempel haalt crème en houtkleur grotendeels weg.
    let c = (r - g) / (r + g + b + 40); const m = Math.abs(c) - .035;
    c = m > 0 ? Math.sign(c) * Math.min(1, m / .16) : 0;
    rg[y * W + x] = c; lu[y * W + x] = (r + g + b) / 765;
  }
  return { rg, lu, w: W, h: H };
}
function blur(a, w, h, n) {
  let s = a, d = new Float32Array(a.length);
  for (let p = 0; p < n; p++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; d[i] = (s[x ? i - 1 : i] + 2 * s[i] + s[x < w - 1 ? i + 1 : i]) / 4; }
    const e = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; e[i] = (d[y ? i - w : i] + 2 * d[i] + d[y < h - 1 ? i + w : i]) / 4; }
    s = e; d = new Float32Array(a.length);
  }
  return s;
}
const at = (a, w, h, u, v) => {
  if (!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) return 0;
  const x = u | 0, y = v | 0, f = u - x, g = v - y, i = y * w + x;
  return (a[i] * (1 - f) + a[i + 1] * f) * (1 - g) + (a[i + w] * (1 - f) + a[i + w + 1] * f) * g;
};

function samples(tight) {
  const d = tight ? 4.5 : 9, out = [];
  for (let i = 0; i < 20; i++) {
    const s = i % 2 ? -1 : 1;
    for (const o of [-6, -2, 2, 6]) {
      const a = (i * 18 + o) * RAD, S = Math.sin(a) / R.d1, C = Math.cos(a) / R.d1;
      const add = (r, k, q) => out.push([S * r, C * r, k, q]);
      add(166, 0, s * 1.2); add(103, 0, s);
      add(162 - d, 1, -.45); add(170 + d, 1, -.45); add(99 - d, 1, -.4); add(107 + d, 1, -.4);
      add(134, 2, -s * .7); add(58, 2, -s * .5);
    }
    const a = i * 18 * RAD;
    out.push([Math.sin(a) * 11 / R.d1, Math.cos(a) * 11 / R.d1, 0, -.25]);
  }
  out.push([0, 0, 0, 2]);
  return out;
}
const LOOSE = samples(false), TIGHT = samples(true);
function fitness(S, H, pts) {
  let sum = 0;
  for (const [x, y, k, q] of pts) {
    const w = H[6] * x + H[7] * y + 1; if (w < .2) return -9;
    const u = (H[0] * x + H[1] * y + H[2]) / w, v = (H[3] * x + H[4] * y + H[5]) / w;
    const z = at(k === 2 ? S.lu : S.rg, S.w, S.h, u, v);
    sum += q * (k === 1 ? Math.abs(z) : z);
  }
  return sum / 80;
}
function nelderMead(f, x0, step, iters) {
  const n = x0.length; let P = [[f(x0), x0]];
  for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += step[i]; P.push([f(x), x]); }
  for (let t = 0; t < iters; t++) {
    P.sort((a, b) => a[0] - b[0]);
    const c = new Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += P[i][1][j] / n;
    const go = k => { const x = c.map((v, j) => v + k * (P[n][1][j] - v)); return [f(x), x]; };
    const r = go(-1);
    if (r[0] < P[0][0]) { const e = go(-2); P[n] = e[0] < r[0] ? e : r; }
    else if (r[0] < P[n - 1][0]) P[n] = r;
    else { const k = go(r[0] < P[n][0] ? -.5 : .5); if (k[0] < Math.min(r[0], P[n][0])) P[n] = k; else for (let i = 1; i <= n; i++) { const x = P[i][1].map((v, j) => (v + P[0][1][j]) / 2); P[i] = [f(x), x]; } }
    if (P[n][0] - P[0][0] < 1e-7) break;
  }
  P.sort((a, b) => a[0] - b[0]); return P[0];
}

// Kleinste-kwadraten-homografie: P = [x, y (gedeeld door 170), u, v, nx, ny]; alleen de afwijking langs (nx, ny) telt
function solveH(P) {
  const M = Array.from({ length: 8 }, () => new Float64Array(9)); let mu = 0, mv = 0, q = 0;
  for (const p of P) { mu += p[2]; mv += p[3]; } mu /= P.length; mv /= P.length;
  for (const p of P) q += Math.hypot(p[2] - mu, p[3] - mv); q /= P.length;
  for (const [x, y, u0, v0, nx, ny] of P) {
    const u = (u0 - mu) / q, v = (v0 - mv) / q;
const r = [nx * x, nx * y, nx, ny * x, ny * y, ny, -(nx * u + ny * v) * x, -(nx * u + ny * v) * y, nx * u + ny * v];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) M[i][j] += r[i] * r[j];
  }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let j = 0; j < 8; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c < 9; c++) M[j][c] -= f * M[i][c]; }
  }
  const h = M.map((r, i) => r[8] / r[i]);
  return [h[0] * q + mu * h[6], h[1] * q + mu * h[7], h[2] * q + mu, h[3] * q + mv * h[6], h[4] * q + mv * h[7], h[5] * q + mv, h[6], h[7]];
}
// Meet waar ringen en vakgrenzen echt liggen en trek de homografie daarnaartoe.
function refine(S, H) {
  const rgAt = (r, a) => { const [u, v] = project(H, Math.sin(a) * r, Math.cos(a) * r); return at(S.rg, S.w, S.h, u, v); };
  for (let it = 0; it < 10; it++) {
    const E = [], span = it < 3 ? 14 : 9;
    for (const c of [103, 166]) for (let i = 0; i < 20; i++) {
      const rad = o => { let s = 0, m = 0, pk = 0; for (let r = -span; r <= span; r += .5) { const z = Math.abs(rgAt(c + r, (i * 18 + o) * RAD)); s += z; m += z * r; pk = Math.max(pk, z); } return pk > .3 && s > 3 ? m / s : null; };
      for (const o of [-5, 0, 5]) { const q = rad(o); if (q !== null) E.push([c, (i * 18 + o) * RAD, q, 0, 0]); }
      const b = (i * 18 + 9) * RAD, sg = i % 2 ? -1 : 1; let zl = null; // rood naar groen
      const f = o => sg * rgAt(c, b + o * RAD); if (f(-5) > .2 && f(5) < -.2) { let n = 0, sum = 0; for (let o = -5; o < 5; o += .25) if (f(o) > 0 && f(o + .25) <= 0) { sum += o + .125; n++; } if (n === 1) zl = sum; }
      if (zl !== null) E.push([c, b, 0, zl * RAD, 1]);
    }
    if (E.length < 40) return H;
    const mag = E.map(e => Math.abs(e[2]) + Math.abs(e[3]) * e[0]).sort((a, b) => a - b), cut = Math.max(1.5, mag[E.length >> 1] * 3);
    const P = E.filter(e => Math.abs(e[2]) + Math.abs(e[3]) * e[0] < cut).map(([r, a, dr, da, tan]) => {
      const p = project(H, Math.sin(a) * r, Math.cos(a) * r), e = tan ? project(H, Math.sin(a + .02) * r, Math.cos(a + .02) * r) : project(H, Math.sin(a) * (r + 2), Math.cos(a) * (r + 2)), l = Math.hypot(e[0] - p[0], e[1] - p[1]);
      return [Math.sin(a) * r / R.d1, Math.cos(a) * r / R.d1, ...project(H, Math.sin(a + da) * (r + dr), Math.cos(a + da) * (r + dr)), (e[0] - p[0]) / l, (e[1] - p[1]) / l];
    });
    const G = P.length > 30 && solveH(P); if (!G) return H; H = G;
  }
  return H;
}

// hint: vorige H (zelfde beeldmaat) voor snel bijstellen.
export function calibrate(px, w, h, hint) {
  const big = Math.max(w, h), S1 = signals(px, w, h, Math.max(1, big / 200));
  const ab = blur(S1.rg.map(Math.abs), S1.w, S1.h, 1), step1 = Math.max(1, big / 200);
  let starts = [];
  if (hint) { const k = 1 / step1; starts.push([hint[0] * k, hint[1] * k, hint[2] * k, hint[3] * k, hint[4] * k, hint[5] * k, hint[6], hint[7]]); }
  const cand = [], ms = Math.min(S1.w, S1.h), stp = Math.max(3, ms / 32);
  const ring = (cx, cy, a, b, c, d, r) => { let s = 0; for (let i = 0; i < 24; i++) { const X = Math.sin(i * 15 * RAD + .06) * r, Y = Math.cos(i * 15 * RAD + .06) * r; const u = cx + a * X + b * Y | 0, v = cy + c * X + d * Y | 0; if (u >= 0 && v >= 0 && u < S1.w && v < S1.h) s += ab[v * S1.w + u]; } return s / 24; };
  for (const q of [1, .84, .68]) for (const th of q === 1 ? [0] : [0, 45, 90, 135]) {
    const C = Math.cos(th * RAD), Q = Math.sin(th * RAD), a = C * C + q * Q * Q, b = (1 - q) * C * Q, d = Q * Q + q * C * C;
    for (let r = ms * .14; r < ms * .62; r *= 1.07) for (let cy = r * .6; cy < S1.h - r * .6; cy += stp) for (let cx = r * .6; cx < S1.w - r * .6; cx += stp) {
      const e = ring(cx, cy, a * r, b * r, b * r, d * r, .976) * 1.3 + ring(cx, cy, a * r, b * r, b * r, d * r, .606) - ring(cx, cy, a * r, b * r, b * r, d * r, .79) - .8 * ring(cx, cy, a * r, b * r, b * r, d * r, 1.12) - .5 * ring(cx, cy, a * r, b * r, b * r, d * r, .4);
      if (e > .12) cand.push([e, cx, cy, a * r, b * r, d * r]);
    }
  }
  cand.sort((x, y) => y[0] - x[0]);
  const keep = [];
  for (const c of cand) { if (keep.length >= 10) break; if (!keep.some(k => Math.hypot(k[1] - c[1], k[2] - c[2]) < stp * 1.1 && Math.abs(k[3] / c[3] - 1) < .1 && Math.abs(k[5] / c[5] - 1) < .1)) keep.push(c); }
  for (const [, cx, cy, a, b, d] of keep) {
    let best = null; const L = { ...S1 };
    for (let g = -18; g < 18; g += 3) { // draaiing: 20 staat (ongeveer) boven
      const c = Math.cos(g * RAD), s = Math.sin(g * RAD);
      const H = [a * c + b * s, a * s - b * c, cx, b * c + d * s, b * s - d * c, cy, 0, 0], f = fitness(L, H, LOOSE);
      if (!best || f > best[0]) best = [f, H];
    }
    starts.push(best[1]);
  }
  if (!starts.length) return null;
  const B1 = { ...S1, rg: blur(S1.rg, S1.w, S1.h, 2), lu: blur(S1.lu, S1.w, S1.h, 1) };
  const opt = (S, H, pts, k, it) => { const r = Math.hypot(H[0], H[3]), st = [r * k, r * k, r * k, r * k, r * k, r * k, k, k]; return nelderMead(x => -fitness(S, x, pts), H, st, it); };
  let top = starts.map(H => opt(B1, H, LOOSE, .08, 260)).sort((a, b) => a[0] - b[0]).slice(0, 4);
  // Perspectief zit niet in de startwaarden: probeer enkele kantelingen en ga door vanaf de beste
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
  for (let round = 0; round < 3; round++) {
    const next = top.slice();
    for (const [, H] of top) for (const [g, q] of round ? [[0, 0], [0, 0]] : [[.12, 0], [-.12, 0], [0, .12], [0, -.12]]) {
      const G = H.slice(), r = Math.hypot(H[0], H[3]); G[6] += g; G[7] += q; G[0] += g * G[2]; G[3] += g * G[5]; G[1] += q * G[2]; G[4] += q * G[5];
      if (round) { for (let i = 0; i < 6; i++) G[i] += rnd() * r * .06; G[6] += rnd() * .08; G[7] += rnd() * .08; }
      next.push(opt(round > 1 ? S1 : B1, G, LOOSE, .05, 240));
    }
    top = next.map(t => round === 1 ? opt(S1, t[1], LOOSE, .03, 160) : t).sort((a, b) => a[0] - b[0]).slice(0, 3);
  }
  // Fijn: hogere resolutie, strakke ringgrenzen
  const step2 = Math.max(1, big / 640), S2 = signals(px, w, h, step2), k = step1 / step2;
  let H, res = [9];
  for (const t of top.slice(0, 2)) { let G = t[1].map((v, i) => i < 6 ? v * k : v), q; for (const s of [.02, .01, .01, .004]) { q = opt(S2, G, TIGHT, s, 300); G = q[1]; } if (q[0] < res[0]) { res = q; H = G; } }
  H = refine(S2, H);
  // Pixelmidden van het verkleinde beeld terugrekenen
  H = H.map((v, i) => i < 6 ? v * step2 : v); const o = (step2 - 1) / 2;
  H = [H[0] + o * H[6], H[1] + o * H[7], H[2] + o, H[3] + o * H[6], H[4] + o * H[7], H[5] + o, H[6], H[7]];
  return { H, conf: -res[0] };
}

/* ---------- Pijl zoeken ---------- */

// Beeld naar vervaagde RGB (3x3), dempt ruis.
export function prep(px, w, h) {
  const o = new Uint8Array(w * h * 3), t = new Uint16Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i;
    for (let c = 0; c < 3; c++) t[i * 3 + c] = px[l * 4 + c] + 2 * px[i * 4 + c] + px[r * 4 + c];
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, u = y ? i - w : i, d = y < h - 1 ? i + w : i;
    for (let c = 0; c < 3; c++) o[i * 3 + c] = (t[u * 3 + c] + 2 * t[i * 3 + c] + t[d * 3 + c]) >> 4;
  }
  return o;
}

// Masker met pixels waarvan de afstand tot de bull binnen `r` mm valt.
export function zone(H, w, h, r) {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = unproject(H, x, y); if (Math.hypot(a, b) < r) m[y * w + x] = 1; }
  return m;
}

// Verschil tussen twee beelden, gecorrigeerd voor belichting en schaduw.
export function diff(ref, cur, w, h, mask) {
  const g = [1, 1, 1];
  for (let c = 0; c < 3; c++) {
    const q = []; for (let i = 0; i < w * h; i += 37) if (mask[i] && ref[i * 3 + c] > 40) q.push(cur[i * 3 + c] / ref[i * 3 + c]);
    if (q.length > 50) { q.sort((a, b) => a - b); g[c] = Math.min(1.6, Math.max(.6, q[q.length >> 1])); }
  }
  const d = new Uint8Array(w * h), raw = new Uint8Array(w * h), hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) {
    const k = i * 3, a = ref[k] * g[0], b = ref[k + 1] * g[1], c = ref[k + 2] * g[2], A = cur[k], B = cur[k + 1], C = cur[k + 2];
    let m = Math.max(Math.abs(A - a), Math.abs(B - b), Math.abs(C - c));
    const s = (A + B + C) / (a + b + c + 1);
    raw[i] = Math.min(255, m);
    if (s < .98) { // zelfde kleur, alleen donkerder: schaduw
      const e = Math.max(Math.abs(A - a * s), Math.abs(B - b * s), Math.abs(C - c * s));
      if (e < 5 + .045 * Math.max(a, b, c)) m *= .05;
    }
    d[i] = Math.min(255, m); hist[d[i]]++; n++;
  }
  let q = 0, med = 0; while (med < 255 && (q += hist[med]) < n * .5) med++;
  const T = Math.max(15, med * 4 + 6); let over = 0;
  for (let v = Math.ceil(T); v < 256; v++) over += hist[v];
  return { d, raw, T, frac: over / Math.max(1, n), n };
}

function components(d, w, h, T) {
  const m = new Uint8Array(w * h), lab = new Int32Array(w * h).fill(-1), out = [], st = new Int32Array(w * h);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (d[i] > T) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) m[i + j * w + k] = 1; }
  for (let i = 0; i < w * h; i++) if (m[i] && lab[i] < 0) {
    let sp = 0; st[sp++] = i; lab[i] = out.length; const px = []; let W = 0;
    while (sp) {
      const p = st[--sp]; if (d[p] > T) { px.push(p); W += d[p]; }
      const x = p % w;
      if (x && m[p - 1] && lab[p - 1] < 0) { lab[p - 1] = out.length; st[sp++] = p - 1; }
      if (x < w - 1 && m[p + 1] && lab[p + 1] < 0) { lab[p + 1] = out.length; st[sp++] = p + 1; }
      if (p >= w && m[p - w] && lab[p - w] < 0) { lab[p - w] = out.length; st[sp++] = p - w; }
      if (p < w * (h - 1) && m[p + w] && lab[p + w] < 0) { lab[p + w] = out.length; st[sp++] = p + w; }
    }
    out.push({ px, W });
  }
  return out.filter(c => c.px.length > 6).sort((a, b) => b.W - a.W);
}
function axis(px, d, w) {
  let s = 0, mx = 0, my = 0; for (const p of px) { const q = d[p]; s += q; mx += q * (p % w); my += q * (p / w | 0); }
  mx /= s; my /= s; let a = 0, b = 0, c = 0;
  for (const p of px) { const q = d[p], x = p % w - mx, y = (p / w | 0) - my; a += q * x * x; b += q * x * y; c += q * y * y; }
  const t = .5 * Math.atan2(2 * b, a - c), m = (a + c) / 2, k = Math.hypot((a - c) / 2, b);
  return { mx, my, dx: Math.cos(t), dy: Math.sin(t), L: Math.sqrt((m + k) / s), W: Math.sqrt(Math.max(0, m - k) / s) };
}
// Kant waar de pijl in beeld naartoe steekt (loodrecht uit het bord), uit H en geschatte lens.
function outward(H, u, v, K) {
  const col = (a, b, c) => [(a - K.cx * c) / K.f, (b - K.cy * c) / K.f, c];
  const a = col(H[0], H[3], H[6]), b = col(H[1], H[4], H[7]), t = col(H[2], H[5], 1);
  const l = Math.sqrt(Math.hypot(...a) * Math.hypot(...b)), A = a.map(z => z / l), B = b.map(z => z / l), Tn = t.map(z => z / l);
  let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
  if (n[0] * Tn[0] + n[1] * Tn[1] + n[2] * Tn[2] > 0) n = n.map(z => -z); // naar de camera toe
  const [x, y] = unproject(H, u, v), P = [0, 1, 2].map(i => Tn[i] + A[i] * x / R.d1 + B[i] * y / R.d1 + n[i] * 140 / R.d1);
  return [K.cx + K.f * P[0] / P[2] - u, K.cy + K.f * P[1] / P[2] - v];
}

// D = diff(...). Geeft { u, v, x, y, d, conf } of null.
export function findDart(D, w, h, H, K) {
  const { d, raw, T } = D, cs = components(d, w, h, T); if (!cs.length) return null;
  const c0 = project(H, 0, 0), rp = Math.hypot(project(H, 170, 0)[0] - c0[0], project(H, 170, 0)[1] - c0[1]) / 170; // px per mm
  const M = axis(cs[0].px, d, w), reach = 175 * rp;
  let px = cs[0].px.slice();
  for (const c of cs.slice(1, 14)) if (c.px.length > 7) { const B = axis(c.px, d, w); if (Math.hypot(B.mx - M.mx, B.my - M.my) < reach) px = px.concat(c.px); }
  if (px.length < 30 * rp * rp && px.length < 24) return null;
  const O = outward(H, M.mx, M.my, K), ol = Math.hypot(...O), steep = ol > 28 * rp, th0 = Math.atan2(O[1], O[0]);
  // Lijn met de meeste pijl erop. De schaduw wijst een andere kant op dan de camerahoek toelaat.
  const bw = Math.max(1.5, 3.2 * rp), ts = Math.max(1, 1.5 * rp), nb = Math.ceil(reach * 2 / bw), nt = Math.ceil(reach * 2 / ts);
  let best = null; const lim = steep ? Math.min(75, 24 + 1800 * rp / ol) : 88;
  for (let g = -lim; g <= lim; g += 2) {
    const th = th0 + g * RAD, dx = Math.cos(th), dy = Math.sin(th), H2 = new Uint8Array(nb * nt), cnt = new Uint16Array(nb);
    for (const p of px) {
      const x = p % w - M.mx, y = (p / w | 0) - M.my, q = ((x * dy - y * dx + reach) / bw) | 0, t = ((x * dx + y * dy + reach) / ts) | 0;
      if (q < 0 || t < 0 || q >= nb || t >= nt) continue; if (!H2[q * nt + t]) { H2[q * nt + t] = 1; cnt[q]++; }
    }
    const prior = steep ? 1 - .5 * (g / lim) ** 2 : 1;
    for (let q = 0; q < nb; q++) if (!best || cnt[q] * prior > best.s) best = { s: cnt[q] * prior, dx, dy, o: (q + .5) * bw - reach };
  }
  let { dx, dy } = best, ox = M.mx + dy * best.o, oy = M.my - dx * best.o;
  const wide = 13 * rp, along = p => (p % w - ox) * dx + ((p / w | 0) - oy) * dy, off = p => Math.abs((p % w - ox) * dy - ((p / w | 0) - oy) * dx);
  let q0 = px.filter(p => off(p) < 4 * rp + 1).map(along).sort((x, y) => x - y); if (q0.length < 8) return null;
  // Langste aaneengesloten stuk op de lijn
  let lo = q0[0], hi = lo, L0 = lo, L1 = lo; for (const t of q0) { if (t - hi > 16 * rp) { lo = t; } hi = t; if (hi - lo > L1 - L0) { L0 = lo; L1 = hi; } }
  const len = L1 - L0; if (len < 10 * rp) return null;
  const wid = (a, b) => { let s = 0, n = 0; for (const p of px) { const t = along(p), o = off(p); if (t >= a && t <= b && o < wide * 1.7) { s += o; n++; } } return n ? s / n : 0; };
  const wl = wid(L0, L0 + len * .3), wh = wid(L1 - len * .3, L1);
  const side = 1.6 * (wh - wl) / (wh + wl + .5) + (steep ? 1.6 : 1.2 * ol / (28 * rp + 1) * (O[0] * dx + O[1] * dy) / (ol + 1));
  let t0 = L0; if (side < 0) { dx = -dx; dy = -dy; t0 = -L1; }
  // As verfijnen op punt, barrel en shaft
  let A = { L: len / 3.4, W: 1 };
  for (let k = 0; k < 4; k++) {
    const lm = Math.max(2, (k < 1 ? 5.5 : 4) * rp), q = px.filter(p => { const t = along(p); return t > t0 - 4 * rp && t < t0 + len * .62 && off(p) < lm; });
    if (q.length < 10) break; const B = axis(q, d, w); if (B.L < B.W * 2) break;
    const g = B.dx * dx + B.dy * dy < 0 ? -1 : 1; if ((B.dx * dx + B.dy * dy) * g < .94) break;
    t0 += (ox - B.mx) * dx + (oy - B.my) * dy; dx = B.dx * g; dy = B.dy * g; ox = B.mx; oy = B.my; A = B;
  }
  // Langs de as naar de punt lopen, met een lagere drempel
  // Schaduw telt niet als pijl, maar een zwarte barrel mag de zoektocht niet stoppen
  const low = Math.max(10, T * .7), hit = (a, t) => { let m = 0; for (let k = -1.5; k <= 1.5; k += .75) { const u = Math.round(ox + dx * t - dy * k), v = Math.round(oy + dy * t + dx * k); if (u >= 0 && v >= 0 && u < w && v < h) m = Math.max(m, a[v * w + u]); } return m; };
  // Omslagpunt pijl/geen pijl: losse uitschieters in de schaduw schuiven de punt niet op
  let end = t0 + len * .5, sum = 0, top = 0;
  for (let t = end; t > t0 - 45 * rp && sum > top - 34 * rp; t -= .5) {
    sum += hit(d, t) > low ? .5 : hit(raw, t) > low ? -.3 : -.6;
    if (sum > top) { top = sum; end = t; }
  }
  const u = ox + dx * (end + 1), v = oy + dy * (end + 1), [x, y] = unproject(H, u, v);
  const conf = Math.min(1, Math.abs(side)) * Math.min(1, A.L / (A.W * 2.2 + .01)) * Math.min(1, len / (35 * rp));
  // Richting van de pijl op het bord: langs die lijn is de punt het minst zeker
  const [x2, y2] = unproject(H, u + dx * 12 * rp, v + dy * 12 * rp), al = Math.hypot(x2 - x, y2 - y) || 1, ax = (x2 - x) / al, ay = (y2 - y) / al;
  return { ol: ol / rp, u, v, x, y, ax, ay, score: scoreAt(x, y), conf, px, area: px.length, len: len / rp };
}

/* ---------- Videobewaking ---------- */

export class Tracker {
  constructor({ still = 260 } = {}) { this.still = still; this.H = null; }
  setBoard(H, w, h, K) {
    Object.assign(this, { H, w, h, K: K || { cx: w / 2, cy: h / 2, f: Math.max(w, h) } });
    this.mask = zone(H, w, h, 235); this.core = zone(H, w, h, 175); this.reset();
  }
  reset() { this.ref = this.empty = this.prev = null; this.count = 0; this.tips = []; this.lastMove = 0; this.fresh = true; this.stuck = 0; }
  // Geeft null of { type: 'ready' | 'moving' | 'dart' | 'removed' | 'cleared' | 'moved' }
  feed(px, t) {
    if (!this.H) return null;
    const { w, h, mask } = this, sm = new Uint8Array(((w + 3) >> 2) * ((h + 3) >> 2)); let k = 0, n = 0, ch = 0;
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, k++) {
      const i = y * w + x; if (!mask[i]) continue; n++;
      const j = i * 4; sm[k] = (px[j] + 2 * px[j + 1] + px[j + 2]) >> 2;
      if (this.prev && Math.abs(sm[k] - this.prev[k]) > 20) ch++;
    }
    const first = !this.prev; this.prev = sm;
    if (first) { this.lastMove = t; return null; }
    if (ch > n * .0025) { this.lastMove = t; const was = this.busy; this.fresh = this.busy = true; return was ? null : { type: 'moving' }; }
    if (t - this.lastMove < this.still) return null;
    this.busy = false;
    if (!this.fresh && t - this.lastLook < 1200) return null;
    this.lastLook = t;
    const cur = prep(px, w, h);
    if (!this.ref) { this.ref = this.empty = cur; this.fresh = false; return { type: 'ready' }; }
    const D = diff(this.ref, cur, w, h, mask);
    if (this.count && D.frac > .0004) {
      const E = diff(this.empty, cur, w, h, this.core);
      if (E.frac < .0012) { this.ref = this.empty = cur; this.count = 0; this.tips = []; this.fresh = false; this.stuck = 0; return { type: 'cleared' }; }
    }
    if (D.frac > .16) { // hand, persoon of verschoven camera
      this.stuck ||= t; this.fresh = true;
      if (t - this.stuck > 3500) { this.stuck = 0; return { type: 'moved' }; }
      return null;
    }
    this.stuck = 0; this.fresh = false;
    const f = D.frac > .0004 ? findDart(D, w, h, this.H, this.K) : null;
    if (!f || f.len > 260) { this.ref = cur; if (!this.count) this.empty = cur; return null; }
    if (this.count) { // lijkt dit stuk weer op het lege bord? Dan is er een pijl uit.
      const E = diff(this.empty, cur, w, h, mask); let same = 0; for (const p of f.px) if (E.d[p] < E.T) same++;
      if (same > f.px.length * .75) { this.ref = cur; this.count = Math.max(0, this.count - 1); return { type: 'removed' }; }
    }
    this.ref = cur; this.count++;
    // Beste vak volgens de kansen, met de andere mogelijkheden erbij
    const { px: _, ...rest } = f, all = guess(f, this.tips), top = all[0]; this.tips.push([f.x, f.y]);
    return { type: 'dart', ...rest, score: { n: top.n, m: top.m, v: top.v }, guess: all };
  }
}
