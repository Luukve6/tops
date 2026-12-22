// Logo, iconen en het bord achter het startscherm.
import { R, ORDER } from './board.js';
const pt = (r, a) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
export function sector(r0, r1, a0, a1) {
  const g = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${g} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${g} 0 ${pt(r0, a0)}Z`;
}
const d = Math.PI / 180;
// Logo: ring en bull, doorgesneden onder 18 graden (een bordvak) en verschoven, zoals de snede in de cijfers.
// Draaiende plaat bij de winmuziek: eigen tekening, met de titel op het label
export const vinyl = () => `<svg class="vinyl" viewBox="0 0 200 200" aria-hidden="true"><circle class="wax" cx="100" cy="100" r="99"/><path class="shine" d="M100 100 68 7A99 99 0 0 1 104 1ZM100 100 132 193A99 99 0 0 1 96 199Z"/><g class="turn">${[90, 80, 70, 60, 51].map((r, i) => `<circle class="groove" cx="100" cy="100" r="${r}" pathLength="100" stroke-dasharray="${88 - i * 5} ${12 + i * 5}" stroke-dashoffset="${i * 23}"/>`).join('')}<circle class="disc" cx="100" cy="100" r="43"/><text x="100" y="82">CHASE</text><text x="100" y="131">THE SUN</text><circle class="hole" cx="100" cy="100" r="5"/></g></svg>`;
export const mark = (c = 'var(--sky)') => `<svg viewBox="-32 -32 64 64" aria-hidden="true"><g fill="${c}" transform="rotate(-18)"><path transform="translate(2.6)" d="M-29.95-1.7A30 30 0 0 1 29.95-1.7H18.92A19 19 0 0 0-18.92-1.7ZM-8.84-1.7A9 9 0 0 1 8.84-1.7Z"/><path transform="translate(-2.6) rotate(180)" d="M-29.95-1.7A30 30 0 0 1 29.95-1.7H18.92A19 19 0 0 0-18.92-1.7ZM-8.84-1.7A9 9 0 0 1 8.84-1.7Z"/></g></svg>`;
// Drie keuzes op het startscherm: een kleur, een lijndikte, zo min mogelijk vormen
const pic = s => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">${s}</svg>`;
const DOT = (x, y, r = 2.75) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
export const PIC = {
  online: pic('<circle cx="16" cy="16" r="12"/><ellipse cx="16" cy="16" rx="5" ry="12"/><path d="M4 16H28"/>'), // wereldbol
  bot: pic(`<path d="M4.250 5.750H27.750V22.250H4.250ZM10 27.500H22"/>${DOT(16, 14)}`), // scherm met bull
  cam: pic(`<path d="M3.750 9.750H10.500L12.500 5.750H19.500L21.500 9.750H28.250V26.250H3.750Z"/><circle cx="16" cy="17.500" r="5.750"/>${DOT(16, 17.5, 2)}<path d="M5.500 6.750H8.500"/>`), // fototoestel
  local: pic(`${DOT(10, 10, 4)}${DOT(22, 10, 4)}<path d="M3.750 26V24A6.250 6.250 0 0 1 16 24V26M16 24A6.250 6.250 0 0 1 28.250 24V26"/>`), // twee spelers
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
