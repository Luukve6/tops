// Pijlherkenning. Alles draait op het toestel zelf, zonder model of server.
// 1. calibrate(): find.js zoekt het bord, hier wordt het op de pixel nauwkeurig gelegd.
//    De cijferring (numbers.js) bepaalt aan welke kant de 20 zit.
// 2. diff():      vergelijkt met het beeld van vóór de worp; pijl.js legt daar een 3D-pijl op en geeft een kans per vak.
// 3. Tracker:     bewaakt de videostroom en meldt pijl, verwijderd, leeg of verschoven.
import { R, project, unproject } from './board.js';
import { fitDart } from './pijl.js';
import { findBoard, planes, parts } from './find.js';
import { readNumbers, turn } from './numbers.js';
import { anchor, align, warp, shift, reach, lightmap } from './steady.js';

const RAD = Math.PI / 180;

/* ---------- Kalibratie ---------- */

const at = (a, w, h, u, v) => {
  if (!(u >= 0 && v >= 0 && u < w - 1 && v < h - 1)) return 0;
  const x = u | 0, y = v | 0, f = u - x, g = v - y, i = y * w + x;
  return (a[i] * (1 - f) + a[i + 1] * f) * (1 - g) + (a[i + w] * (1 - f) + a[i + w + 1] * f) * g;
};
// Kleur zo schalen dat neutraal 0 is en de ringen op dit bord ongeveer 1: ook bij geel of zwak licht
function level(S, H) {
  const rg = r => { const q = []; for (let i = 0; i < 40; i++) { const [u, v] = project(H, Math.sin(i * 9 * RAD) * r, Math.cos(i * 9 * RAD) * r), z = at(S.rg, S.w, S.h, u, v); if (z) q.push(z); } return q.sort((a, b) => a - b); };
  const n = [...rg(134), ...rg(60), ...rg(152)].sort((a, b) => a - b), mid = n[n.length >> 1] || 0, e = [...rg(103), ...rg(166)].map(z => Math.abs(z - mid)).sort((a, b) => a - b), amp = Math.max(.02, e[e.length * .7 | 0] || .1);
  return { ...S, rg: S.rg.map(z => { const c = (z - mid) / amp, m = Math.abs(c) - .25; return m > 0 ? Math.sign(c) * Math.min(1, m / .6) : 0; }) };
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

const NUMSURE = .06; // voorsprong waarbij de cijfers beslissen, gemeten met test/turn.test.js
export const FOUND = 1.3; // vanaf deze zekerheid is het een bord. Echte borden 1,4 tot 1,9; foto's zonder bord hooguit 0,4
// hint: vorige H (zelfde beeldmaat) voor snel bijstellen.
export function calibrate(px, w, h, hint) {
  const f = findBoard(px, w, h, hint); if (!f) return null;
  let H = f.H; const conf = f.conf;
  if (conf > 1) { // ringen en vakgrenzen op de pixel nauwkeurig
    const k = Math.max(1, Math.max(w, h) / 960), S = planes(px, w, h, k), o = (k - 1) / 2, down = G => [(G[0] - o * G[6]) / k, (G[1] - o * G[7]) / k, (G[2] - o) / k, (G[3] - o * G[6]) / k, (G[4] - o * G[7]) / k, (G[5] - o) / k, G[6], G[7]], up = G => [G[0] * k + o * G[6], G[1] * k + o * G[7], G[2] * k + o, G[3] * k + o * G[6], G[4] * k + o * G[7], G[5] * k + o, G[6], G[7]];
    const G = refine(level(S, down(H)), down(H)); if (parts(S, G)[1] > parts(S, down(H))[1] - .05) H = up(G);
  }
  // Welke kant op? De cijfers beslissen. Zijn die niet te lezen, dan geldt de stand van daarnet (hint) als de camera amper bewoog.
  // Alleen op de hint vertrouwen kan niet: 36 graden gedraaid ziet een bord er op de cijfers na hetzelfde uit.
  // Weten we het dan nog niet: 20 zo hoog mogelijk in beeld en turned = false, de app vraagt het.
  const lum = (u, v) => { const x = Math.round(u), y = Math.round(v); if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return (px[i] + px[i + 1] + px[i + 2]) / 765; };
  const rim = G => [0, 1, 2, 3].map(q => project(G, Math.sin(q * Math.PI / 2) * 170, Math.cos(q * Math.PI / 2) * 170)), size = Math.hypot(...[0, 1].map(q => project(H, 0, 170)[q] - project(H, 0, 0)[q]));
  const num = readNumbers(lum, H), turned = conf > FOUND && num.sure > NUMSURE && num.score > .25; let to = num.k;
  if (hint) { // nauwelijks verschoven: de stand van daarnet geldt nog
    const old = rim(hint); let best = 0, d = 1e9; for (let i = 0; i < 20; i += 2) { const e = Math.max(...rim(turn(H, i)).map((q, k) => Math.hypot(q[0] - old[k][0], q[1] - old[k][1]))); if (e < d) { d = e; best = i; } }
    const clear = turned && num.sure > NUMSURE * 2; // de oude stand omdraaien mag alleen als de cijfers heel duidelijk zijn (gemeten: leesbaar geeft .18 of meer)
    if (d < size * .15 && (num.k === best || !clear)) return { H: turn(H, best), conf, turned: num.k === best || !(num.sure > NUMSURE / 2 && num.score > .2) }; // cijfers spreken het half tegen: vragen
  }
  if (!turned) { const [cu, cv] = project(H, 0, 0); let d = 1e9; for (let i = 0; i < 20; i += 2) { const [u, v] = project(turn(H, i), 0, 170), e = (v - cv) / Math.hypot(u - cu, v - cv); if (e < d) { d = e; to = i; } } }
  return { H: turn(H, to), conf, turned, sure: num.sure, score: num.score };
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

const EDGE = .03, SHOTS = 4, SHADE = .52, V0 = { a: 2, b: .025 };
// Verschil tussen twee beelden, gecorrigeerd voor belichting en schaduw.
export function diff(ref, cur, w, h, mask) {
  const g = [1, 1, 1];
  for (let c = 0; c < 3; c++) {
    const q = []; for (let i = 0; i < w * h; i += 37) if (mask[i] && ref[i * 3 + c] > 40 && ref[i * 3 + c] < 247 && cur[i * 3 + c] < 247) q.push(cur[i * 3 + c] / ref[i * 3 + c]);
    if (q.length > 50) { q.sort((a, b) => a - b); g[c] = Math.min(1.6, Math.max(.6, q[q.length >> 1])); }
  }
  const d = new Uint8Array(w * h), hist = new Uint32Array(256); let n = 0;
  const lit = lightmap(ref, cur, w, h, mask, g.slice()), L = i => ref[i] + ref[i + 1] + ref[i + 2];
  for (let i = 0; i < w * h; i++) if (mask[i]) {
    const k = i * 3; if (!(i & 3) || !mask[i - 1]) lit(i % w, i / w | 0, g);
    const a = ref[k] * g[0], b = ref[k + 1] * g[1], c = ref[k + 2] * g[2], A = cur[k], B = cur[k + 1], C = cur[k + 2];
    // Overbelicht wit: hoe wit het echt was weten we niet, dus iets lichter of donkerder zegt niets
    const off = (v, z, r) => r >= 247 && v >= z * .9 ? 0 : z > 255 && v >= 247 ? 0 : Math.abs(v - z);
    let m = Math.max(off(A, a, ref[k]), off(B, b, ref[k + 1]), off(C, c, ref[k + 2]));
    const s = (A + B + C) / (a + b + c + 1);
    if (s < .98) { // zelfde kleur, alleen donkerder: schaduw
      const e = Math.max(Math.abs(A - a * s), Math.abs(B - b * s), Math.abs(C - c * s));
      // Een schaduw laat altijd nog licht door; veel donkerder is een donkere barrel
      // en een grijze barrel op crème heeft net een andere kleur dan schaduw op crème.
      const tint = (e / (V0.a + V0.b * Math.max(a, b, c) * s) - 1) / .8; if (tint < 1) m *= Math.max(.05, Math.min(1, Math.max((SHADE - s) / .15, tint)));
    }
    // Op een scherpe rand geeft een tiende pixel verschuiving al verschil
    if (i > w && i < w * h - w) m -= Math.max(Math.abs(L(k + 3) - L(k - 3)), Math.abs(L(k + w * 3) - L(k - w * 3))) * EDGE;
    d[i] = Math.max(0, Math.min(255, m)); hist[d[i]]++; n++;
  }
  let q = 0, med = 0; while (med < 255 && (q += hist[med]) < n * .5) med++;
  const T = Math.max(15, med * 4 + 6); let over = 0;
  for (let v = Math.ceil(T); v < 256; v++) over += hist[v];
  let big = 0; for (let v = 40; v < 256; v++) big += hist[v]; // vaste drempel: T schuift mee als alles verandert
  return { d, T, frac: over / Math.max(1, n), big: big / Math.max(1, n), n };
}

// Waar het bord vóór en na de worp donker is, valt een donkere pijl niet op
function darkIn(a, b, mask) {
  const l = (p, i) => p[i * 3] + p[i * 3 + 1] + p[i * 3 + 2], q = []; for (let i = 0; i < mask.length; i += 53) if (mask[i]) q.push(l(a, i)); q.sort((x, y) => x - y); const lim = q[q.length * .85 | 0] * .36;
  return i => l(a, i) < lim && l(b, i) < lim;
}

/* ---------- Videobewaking ---------- */

export class Tracker {
  constructor({ still = 260 } = {}) { this.still = still; this.H = null; }
  setBoard(H, w, h, K) {
    Object.assign(this, { H, w, h, K: K || { cx: w / 2, cy: h / 2, f: Math.max(w, h) } });
    this.mask = zone(H, w, h, 235); this.core = zone(H, w, h, 175); this.reset();
  }
  reset() { this.ref = this.empty = this.prev = this.fix = null; this.count = 0; this.lastMove = 0; this.fresh = true; this.stuck = 0; this.pile = null; this.calm = []; this.by = [0, 0, 0, 0, 0, 0]; }
  // Geeft null of { type: 'ready' | 'still' | 'moving' | 'dart' | 'removed' | 'cleared' | 'moved' }
  feed(px, t) {
    if (!this.H) return null;
    // Beweging: blokjes van 4 bij 4, licht per strook gelijkgetrokken, en op randen telt een kleine trilling niet
    const { w, h, mask } = this, W = w >> 2, V = h >> 2, sm = new Float32Array(W * V); let n = 0, ch = 0;
    for (let y = 0; y < V; y++) { let sum = 0, m = 0; for (let x = 0; x < W; x++) { const i = (y * 4 + 1) * w + x * 4 + 1; if (!mask[i]) continue; let q = 0; for (const k of [i, i + 2, i + 2 * w, i + 2 * w + 2]) q += px[k * 4] + 2 * px[k * 4 + 1] + px[k * 4 + 2]; sm[y * W + x] = q / 16; sum += q / 16; m++; } for (let x = 0; x < W; x++) sm[y * W + x] *= m ? 90 / (sum / m + 8) : 0; }
    if (this.prev) for (let y = 1; y < V - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!sm[i]) continue; n++; const p = this.prev, e = Math.max(Math.abs(p[i + 1] - p[i - 1]), Math.abs(p[i + W] - p[i - W])); if (Math.abs(sm[i] - p[i]) > 20 + e * .45) ch++; }
    const first = !this.prev; this.prev = sm;
    if (first) { this.lastMove = t; return null; }
    // Onrustig beeld (ruis, flikkering) heeft een eigen ondergrens: alleen wat daar duidelijk bovenuit komt is beweging
    const frac = ch / Math.max(1, n); this.calm.push(frac); if (this.calm.length > 40) this.calm.shift(); const floor = [...this.calm].sort((a, b) => a - b)[this.calm.length * .4 | 0];
    if (frac > Math.max(.0015, Math.min(.03, floor * 3 + .001))) { this.lastMove = t; const was = this.busy; this.fresh = this.busy = true; this.pile = null; return was ? null : { type: 'moving' }; }
    if (t - this.lastMove < this.still) return null;
    this.busy = false;
    if (!this.fresh && t - this.lastLook < 600) return null;
    // Vier stille beelden middelen: ruis weg, dunne punten blijven
    const one = prep(px, w, h), P = this.pile ||= { n: 0, sum: new Float32Array(one.length) }; P.n++; for (let i = 0; i < one.length; i++) P.sum[i] += one[i];
    if (P.n < SHOTS) return null;
    this.lastLook = t; this.pile = null;
    let cur = P.sum; for (let i = 0; i < cur.length; i++) cur[i] /= P.n;
    if (this.fix) { // camera een beetje verschoven: terugtrekken naar het eerste beeld
      const q = align(this.fix, cur, w, h, mask); if (q && reach(q) < w * .05) { this.by = q; if (reach(q) > .02) cur = warp(cur, w, h, q); }
    } else this.fix = anchor(cur, w, h, mask);
    if (!this.ref) { this.ref = this.empty = cur; this.fresh = false; return { type: 'ready' }; }
    const D = diff(this.ref, cur, w, h, mask);
    if (this.count && D.frac > .0004) {
      const E = diff(this.empty, cur, w, h, this.core);
      if (E.frac < .0012) { this.ref = this.empty = cur; this.count = 0; this.fresh = false; this.stuck = 0; return { type: 'cleared' }; }
    }
    if (D.frac > .1 || D.big > .12) { // hand, persoon of verschoven camera
      this.stuck ||= t; this.fresh = true;
      if (t - this.stuck > 3500) { this.stuck = 0; return { type: 'moved' }; }
      return null;
    }
    this.stuck = 0; this.fresh = false;
    const f = D.frac > .0004 ? fitDart(D, w, h, this.H, this.K, darkIn(this.ref, cur, mask), cur) : null;
    if (!f) { this.ref = cur; if (!this.count) this.empty = cur; return { type: 'still' }; }
    if (this.count) { // lijkt dit stuk weer op het lege bord? Dan is er een pijl uit.
      const E = diff(this.empty, cur, w, h, mask); let same = 0; for (const p of f.px) if (E.d[p] < E.T) same++;
      if (same > f.px.length * .75) { this.ref = cur; this.count = Math.max(0, this.count - 1); return { type: 'removed' }; }
    }
    this.ref = cur; this.count++;
    const { px: _, ...rest } = f, top = f.guess[0]; [rest.u, rest.v] = shift(this.by, w, h, f.u, f.v); rest.tail = shift(this.by, w, h, ...f.tail);
    return { type: 'dart', ...rest, score: { n: top.n, m: top.m, v: top.v } };
  }
}
