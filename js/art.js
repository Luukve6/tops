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

// Drie keuzes op het startscherm, opgebouwd uit de ring en bull van het logo
const pic = s => `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;
const ring = (x, y, r, w, c, b) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/><circle cx="${x}" cy="${y}" r="${b}" fill="${c}"/>`;
const half = (c, turn) => `<g fill="${c}" transform="translate(24 24) rotate(${turn})"><path d="M-21-1A21 21 0 0 1 21-1H13.500A13.500 13.500 0 0 0-13.500-1ZM-6.500-1A6.500 6.500 0 0 1 6.500-1Z"/></g>`;
export const PIC = {
  // Twee borden met een lijn ertussen
  online: pic(`${ring(13, 13, 9.500, 5, 'var(--bone)', 3)}${ring(35, 35, 9.500, 5, 'var(--sky)', 3)}<path fill="none" stroke="var(--bone)" stroke-width="3" d="M29 8.500H39.500V19"/><path fill="none" stroke="var(--sky)" stroke-width="3" d="M8.500 29V39.500H19"/>`),
  // Bord op een beeldscherm
  bot: pic(`<path fill="var(--bone)" fill-rule="evenodd" d="M2 4H46V37H29V41H36V45H12V41H19V37H2ZM7 9V32H41V9Z"/>${ring(24, 20.500, 6.500, 3.500, 'var(--sky)', 2)}`),
  // Een bord, twee helften
  local: pic(`${half('var(--bone)', 0)}${half('var(--sky)', 180)}`),
};
// Groot bord achter het startscherm, in de kleuren van de muur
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
