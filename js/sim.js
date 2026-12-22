// Nagebootst dartbord met camera, licht, schaduw en ruis. Voor de tests en de demostand.
import { R, ORDER, fromPoints, inverse } from './board.js';
import { inkDist } from './numbers.js';

const CREAM = [214, 196, 160], BLACK = [30, 29, 30], RED = [184, 38, 40], GREEN = [22, 112, 66];
export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// Cijferring als plaatje op 1 mm; style: { hh, ww, rc, up, dik } hoogte, breedte, straal, onderste cijfers rechtop, lijndikte
const rings = new Map();
function ring(style = {}) {
  if (style.mask) return style.mask; const { hh = 25, ww = 15, rc = 197, up = false, thick = 1.5 } = style, key = [hh, ww, rc, up, thick].join(); if (rings.has(key)) return rings.get(key);
  const Z = 904, m = new Uint8Array(Z * Z);
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, S = Math.sin(a), C = Math.cos(a), q = up && i > 5 && i < 15 ? -1 : 1;
    for (let r = rc - hh / 2 - 3; r < rc + hh / 2 + 3; r += .35) for (let t = -26; t <= 26; t += .35) if (inkDist(ORDER[i], t * q, (r - rc) * q, hh, ww) < thick) { const X = Math.round((S * r + C * t + 226) * 2), Y = Math.round((C * r - S * t + 226) * 2); if (X >= 0 && Y >= 0 && X < Z && Y < Z) m[Y * Z + X] = 1; } }
  rings.set(key, m); return m;
}
function colorAt(x, y, nums) {
  const r = Math.hypot(x, y);
  if (r > R.edge) return null;
  if (r < R.bull) return RED;
  if (r < R.outer) return GREEN;
  const a = Math.atan2(x, y) / (Math.PI / 10), i = ((Math.round(a) % 20) + 20) % 20;
  const edge = Math.abs(a - Math.round(a));
  if (r < 171 && (0.5 - edge) * r * 0.314 < 0.7) return [150, 150, 148];
  if (r > R.d1) {
    if (nums && nums[Math.round((y + 226) * 2) * 904 + Math.round((x + 226) * 2)]) return [222, 222, 218];
    return [24, 24, 25];
  }
  for (const w of [R.t0, R.t1, R.d0, R.d1]) if (Math.abs(r - w) < 0.6) return [150, 150, 148];
  const even = i % 2 === 0;
  if ((r > R.t0 && r < R.t1) || r > R.d0) return even ? RED : GREEN;
  return even ? BLACK : CREAM;
}

// Camera: positie [x,y,z] in mm t.o.v. bull (z = voor het bord), kijkt naar look.
export function makeCam({ pos = [250, -420, 900], look = [0, 0, 0], roll = 0, f = 1.25, w = 640, h = 480, k1 = 0 } = {}) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), n = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fw = n(sub(look, pos)); let ri = n(X(fw, [0, 1, 0])), up = X(ri, fw);
  const c = Math.cos(roll), s = Math.sin(roll);
  [ri, up] = [ri.map((v, i) => v * c + up[i] * s), up.map((v, i) => v * c - ri[i] * s)];
  const F = f * Math.max(w, h), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const flat = P => { const d = sub(P, pos), z = dot(d, fw); return [w / 2 + F * dot(d, ri) / z, h / 2 - F * dot(d, up) / z, F / z]; };
  const half = Math.hypot(w, h) / 2, bend = (u, v) => { const x = u - w / 2, y = v - h / 2, q = 1 + k1 * (x * x + y * y) / half / half; return [w / 2 + x * q, h / 2 + y * q]; }; // tonvervorming van de lens
  const p = P => { const q = flat(P); if (!k1) return q; const [u, v] = bend(q[0], q[1]); return [u, v, q[2]]; };
  const src = [[0, 170], [170, 0], [0, -170], [-170, 0]];
  const H = fromPoints(src, src.map(q => flat([q[0], q[1], 0])));
  const straight = (u, v) => { if (!k1) return [u, v]; let x = u, y = v; for (let i = 0; i < 6; i++) { const [a, b] = bend(x, y); x += u - a; y += v - b; } return [x, y]; };
  return { w, h, p, H, straight };
}

export function drawBoard(cam, wall = [128, 118, 108], { nums = {}, slope = [-.12, .1] } = {}) {
  const { w, h, H, straight } = cam, N = nums && ring(nums), out = new Float32Array(w * h * 3), I = inverse(H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let k = 0; k < 4; k++) {
      const [u, v] = straight(x + (k & 1) * .5 - .25, y + (k >> 1) * .5 - .25);
      const W = I[6] * u + I[7] * v + I[8], bx = (I[0] * u + I[1] * v + I[2]) / W * 170, by = (I[3] * u + I[4] * v + I[5]) / W * 170;
      const c = colorAt(bx, by, N) || wall, l = Math.max(.3, 1 + slope[0] * bx / 300 + slope[1] * by / 300);
      r += c[0] * l; g += c[1] * l; b += c[2] * l;
    }
    const i = (y * w + x) * 3; out[i] = r / 4; out[i + 1] = g / 4; out[i + 2] = b / 4;
  }
  return out;
}
function disc(img, w, h, x, y, r, col, al) {
  for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(h - 1, y + r + 1); j++)
    for (let i = Math.max(0, Math.floor(x - r - 1)); i <= Math.min(w - 1, x + r + 1); i++) {
      const a = Math.min(1, Math.max(0, r + .5 - Math.hypot(i - x, j - y))) * al;
      if (a > 0) { const k = (j * w + i) * 3; for (let c = 0; c < 3; c++) img[k + c] = img[k + c] * (1 - a) + col[c] * a; }
    }
}
// d: {x, y, tx, ty, col, size, barrel, lamps}: punt in mm, tx/ty = scheefstand, lamps: [dx, dy, sterkte] per schaduw
export function drawDart(img, cam, d) {
  const { size: Z = 1, lamps = [[.25, -.35, .45]], barrel = [[120, 118, 116], [80, 78, 78]] } = d, l = Math.hypot(d.tx, d.ty, 1), dir = [d.tx / l, d.ty / l, 1 / l], at = t => [d.x + dir[0] * t, d.y + dir[1] * t, dir[2] * t];
  // Zachte schaduw: het bord houdt zijn kleur maar wordt tot 45% donkerder
  for (const [lx, ly, dark] of lamps) {
  const sh = new Map();
  for (let t = 0; t < 150 * Z; t += 1) {
    const P = at(t), q = cam.p([P[0] + P[2] * lx, P[1] + P[2] * ly, 0]), r = (t > 115 * Z ? 12 : 2.6) * q[2], soft = 1 + t * .02 * q[2];
    for (let j = Math.max(0, Math.floor(q[1] - r - soft)); j <= Math.min(cam.h - 1, q[1] + r + soft); j++)
      for (let i = Math.max(0, Math.floor(q[0] - r - soft)); i <= Math.min(cam.w - 1, q[0] + r + soft); i++) {
        const v = dark * Math.min(1, Math.max(0, (r + soft - Math.hypot(i - q[0], j - q[1])) / (2 * soft))), k = j * cam.w + i;
        if (v > (sh.get(k) || 0)) sh.set(k, v);
      }
  }
  for (const [k, v] of sh) for (let c = 0; c < 3; c++) img[k * 3 + c] *= 1 - v;
  }
  for (let t = 0; t < 150 * Z; t += .5) {
    const P = at(t), q = cam.p(P);
    const [r, c] = t < 28 * Z ? [1.1, [165, 165, 170]] : t < 78 * Z ? [3.2, barrel[(t | 0) % 4 < 2 ? 0 : 1]] : [2.2, d.col || [225, 225, 230]];
    disc(img, cam.w, cam.h, q[0], q[1], r * q[2], c, 1);
    if (t > 114 * Z) {
      const s = t < 114 * Z + 10 ? (t - 114 * Z) * 1.9 : 19;
      for (const [ax, ay] of [[.7, .7], [-.7, .7]]) for (let k = -s; k <= s; k += .7) { const v = cam.p([P[0] + ax * k, P[1] + ay * k, P[2]]); disc(img, cam.w, cam.h, v[0], v[1], .7 * v[2], d.col || [225, 225, 230], .8); }
    }
  }
}
export function toRGBA(img, w, h, { gain = 1, noise = 3, rnd = Math.random, out } = {}) {
  const o = out || new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const n = (rnd() + rnd() - 1) * noise * 1.7;
    for (let c = 0; c < 3; c++) o[i * 4 + c] = img[i * 3 + c] * gain + n + (rnd() - .5) * noise;
    o[i * 4 + 3] = 255;
  }
  return o;
}
