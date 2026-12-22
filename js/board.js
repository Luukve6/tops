// Dartbord-geometrie in millimeters. Oorsprong = bull, x naar rechts, y omhoog.
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const R = { bull: 6.35, outer: 15.9, t0: 99, t1: 107, d0: 162, d1: 170, edge: 225 };

export const dart = (n, m) => ({ n, m, v: n * m });
export const MISS = Object.freeze({ n: 0, m: 0, v: 0 });

export function label(d) {
  if (!d || !d.v) return 'Mis';
  if (d.n === 25) return d.m === 2 ? 'Bull' : '25';
  return (d.m === 3 ? 'T' : d.m === 2 ? 'D' : '') + d.n;
}

export function scoreAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return dart(25, 2);
  if (r <= R.outer) return dart(25, 1);
  if (r > R.d1) return { ...MISS };
  const a = Math.atan2(x, y) / (Math.PI / 10);
  const n = ORDER[((Math.round(a) % 20) + 20) % 20];
  if (r >= R.t0 && r <= R.t1) return dart(n, 3);
  if (r >= R.d0) return dart(n, 2);
  return dart(n, 1);
}

// Midden van een vak, voor de computer en voor markeringen.
export function centerOf(n, m) {
  if (n === 25) return m === 2 ? [0, 0] : [0, 11];
  if (!n) return [0, 195];
  const a = ORDER.indexOf(n) * Math.PI / 10;
  const r = m === 3 ? 103 : m === 2 ? 166 : 134;
  return [Math.sin(a) * r, Math.cos(a) * r];
}

// Homografie: 8 getallen, h[8] = 1. Beeldt (x,y)/170 af op beeldcoördinaten.
export function project(H, x, y) {
  x /= R.d1; y /= R.d1;
  const w = H[6] * x + H[7] * y + 1;
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
export function inverse([a, b, c, d, e, f, g, h]) {
  return [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
}
export function unproject(H, u, v) {
  const I = inverse(H), w = I[6] * u + I[7] * v + I[8];
  return [(I[0] * u + I[1] * v + I[2]) / w * R.d1, (I[3] * u + I[4] * v + I[5]) / w * R.d1];
}
// Homografie uit vier puntparen; src in mm, dst in beeldcoördinaten.
export function fromPoints(src, dst) {
  const M = [];
  for (let i = 0; i < 4; i++) {
    const x = src[i][0] / R.d1, y = src[i][1] / R.d1, [u, v] = dst[i];
    M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let i = 0; i < 8; i++) {
    let p = i;
    for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let j = 0; j < 8; j++) if (j !== i) {
      const k = M[j][i] / M[i][i];
      for (let c = i; c < 9; c++) M[j][c] -= k * M[i][c];
    }
  }
  return M.map((r, i) => r[8] / r[i]);
}
// Verschaal/verschuif de beeldkant van H: u' = (u - ox) * s
export function remap(H, ox, oy, s) {
  const [a, b, c, d, e, f, g, h] = H;
  return [(a - ox * g) * s, (b - ox * h) * s, (c - ox) * s, (d - oy * g) * s, (e - oy * h) * s, (f - oy) * s, g, h];
}
// Omhullende van het bord in beeldcoördinaten.
export function bounds(H, r = R.edge) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20, [u, v] = project(H, Math.sin(a) * r, Math.cos(a) * r);
    x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
  }
  return { x0, y0, x1, y1 };
}
