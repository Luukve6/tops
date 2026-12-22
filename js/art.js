// Logo en getekend bord.
import { R, ORDER } from './board.js';
import { T } from './i18n.js';
const pt = (r, a) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
export function sector(r0, r1, a0, a1) {
  const g = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${g} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${g} 0 ${pt(r0, a0)}Z`;
}
const d = Math.PI / 180;
// Logo: ring en bull, doorgesneden onder 18 graden (een bordvak) en verschoven, zoals de snede in de cijfers.
export const mark = (c = 'var(--sky)') => `<svg viewBox="-32 -32 64 64" aria-hidden="true"><g fill="${c}" transform="rotate(-18)"><path transform="translate(2.6)" d="M-29.95-1.7A30 30 0 0 1 29.95-1.7H18.92A19 19 0 0 0-18.92-1.7ZM-8.84-1.7A9 9 0 0 1 8.84-1.7Z"/><path transform="translate(-2.6) rotate(180)" d="M-29.95-1.7A30 30 0 0 1 29.95-1.7H18.92A19 19 0 0 0-18.92-1.7ZM-8.84-1.7A9 9 0 0 1 8.84-1.7Z"/></g></svg>`;
let cache;
export function boardSvg(holes = []) {
  cache ||= (() => {
    let s = `<circle r="222" fill="var(--panel)"/>`;
    ORDER.forEach((n, i) => {
      const a = (i * 18 - 9) * d, b = a + 18 * d, e = i % 2 === 0;
      s += `<path d="${sector(R.outer, R.d1, a, b)}" fill="${e ? 'var(--ink)' : 'var(--bone)'}"/>`;
      for (const [p, q] of [[R.t0, R.t1], [R.d0, R.d1]]) s += `<path d="${sector(p, q, a, b)}" fill="${e ? 'var(--sky)' : 'var(--ice)'}"/>`;
      s += `<text x="${Math.sin(i * 18 * d) * 195}" y="${-Math.cos(i * 18 * d) * 195}" text-anchor="middle" dominant-baseline="central" style="font:400 27px var(--num)" fill="var(--mute)">${n}</text>`;
    });
    return s + `<circle r="${R.outer}" fill="var(--ice)"/><circle r="${R.bull}" fill="var(--sky)"/>`;
  })();
  return `<svg class="dartboard" viewBox="-226 -226 452 452" role="img" aria-label="${T('Dartbord')}">${cache}${holes.map(h => `<circle class="hole" cx="${h.x.toFixed(1)}" cy="${(-h.y).toFixed(1)}" r="8"/>`).join('')}</svg>`;
}

// Dart met de punt op 0,0. Uitgeknipt, dus niet symmetrisch.
export const dartArt = (x, y, turn, size = 1, flight = 'var(--sky)') => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" stroke="var(--ink)" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke"><path fill="var(--bone)" d="M0 0 8-.9 8.400-2.300 17-2 17.300-.9 23-.7 23 .8 17.200 1 16.800 2.300 8.200 2 8 .9Z"/><path fill="${flight}" d="M20.500-.6 25.500-6.200 34-5.600 31 .1 33.600 5.200 25 6 20.400.8Z"/><path fill="var(--ink)" stroke="none" d="M22.500-.3 31-.4 31 .4 22.500.4Z"/></g>`;
// Drie keuzes op het startscherm: elk ding heeft een dart in zich
const cutout = s => `<svg viewBox="0 0 50 50" aria-hidden="true">${s}</svg>`;
export const PIC = {
  online: cutout(`<path fill="var(--sky)" d="M7.500 6.800 10.200 9.300C1.500 18.500 3.500 33 14.500 38.600 21 41.800 28.500 41 34 37L36.300 39.800C32.800 42.300 29.300 43.500 25.800 43.900L26 46 33 46.300 32.800 49.500 12.500 49.300 12.700 46.200 21.800 46 21.700 44C17.800 43.700 15.300 43 12.500 41.500-.5 34.800-2.500 17.500 7.500 6.800Z"/><path fill="var(--bone)" d="M23.500 7 32 9.500 37.500 16.500 38 25 33.500 32.500 25.500 36 17 34.500 10.500 28.500 8.800 20 12.200 12Z"/><path fill="var(--raise)" d="M13 12.500 19 9.500 24.500 10.500 23 14.500 19.500 16 20.500 19 17.500 21.500 13.500 19.500 9.800 20.500ZM16.500 23 21.500 23.500 23.500 26.500 20.500 30.500 19.500 34.500 16.800 33.500 15 27.500ZM27 17.500 33 14.500 37 18 37 24.500 33.500 25 32 30.500 28.500 29.500 27.800 24.500 25.500 21.500Z"/>${dartArt(26, 18, -44, .82)}`),
  bot: cutout(`<path fill="var(--bone)" d="M3.500 13.500 39 11.600 40.800 36.200 25.600 37.300 26.500 41.800 33 42 33.200 45.600 10.800 46 10.600 42.400 17 42 16.600 37.800 4.600 38.400Z"/><path fill="var(--raise)" d="M7.600 17.300 35.500 15.700 36.700 32.400 8.300 34Z"/><path fill="var(--sky)" d="M13 21.200 17.600 20.800 18 25.600 13.300 25.800ZM15.500 28.800 27.400 28 27.500 30.500 15.700 31.200Z"/>${dartArt(27.500, 22.500, -44, .8)}`),
  local: cutout(`<path fill="var(--bone)" d="M24.800 9.300 34.200 12.200 41 19.600 42.300 29.500 37.800 38.700 29.200 44.300 19 43.900 10.800 38.300 6.900 29 8.600 19.200 15.200 11.800Z"/><path fill="var(--raise)" d="M24.700 14.600 32 16.900 37 22.500 37.800 29.800 34.200 36.400 28 40 20.400 39.500 14.500 35.300 12 28.700 13.200 21.300 18 16.400Z"/><path fill="var(--bone)" d="M24.900 21.700 30.300 24.300 31.200 29.800 27 33.700 21.300 32.800 18.900 27.800 20.800 23.300Z"/>${dartArt(26.500, 26.500, -48, .84)}${dartArt(23, 28, -128, .84, 'var(--warn)')}`),
};
// Groot bord achter het startscherm, in de kleuren van de muur, met een dart in de triple 20
export function wall() {
  let s = '<circle r="224" fill="var(--panel)"/>';
  ORDER.forEach((n, i) => {
    const a = (i * 18 - 9) * d, b = a + 18 * d, e = i % 2 === 0;
    if (e) s += `<path d="${sector(R.outer, R.d1, a, b)}" fill="var(--ink)"/>`;
    for (const [p, q] of [[R.t0, R.t1], [R.d0, R.d1]]) s += `<path d="${sector(p, q, a, b)}" fill="${e ? 'var(--raise)' : 'var(--ink)'}"/>`;
    s += `<text x="${Math.sin(i * 18 * d) * 196}" y="${-Math.cos(i * 18 * d) * 196}" text-anchor="middle" dominant-baseline="central" style="font:400 30px var(--num)" fill="var(--line)">${n}</text>`;
  });
  return `<svg class="wall" viewBox="-226 -226 452 452" aria-hidden="true">${s}</svg>`;
}
