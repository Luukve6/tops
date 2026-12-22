// Van een gevonden pijl naar kansen per vak, zodat de app bij twijfel kan vragen in plaats van gokken.
// Twee soorten fouten: een paar millimeter ernaast (vooral langs de pijl), of de punt zit verstopt
// achter een andere pijl en ligt verder door in dezelfde lijn. De gewichten zijn gemeten met test/doubt.test.js.
import { scoreAt } from './board.js';

export const SURE = .8; // onder deze kans vraagt de app het
const G = [-2, -1.6, -1.2, -.8, -.4, 0, .4, .8, 1.2, 1.6, 2];

// f: pijl uit findDart, tips: punten van de pijlen die er al in zitten [[x, y], ...]
export function guess(f, tips = []) {
  const P = new Map(), add = (x, y, w) => { const s = scoreAt(x, y), k = s.n + ',' + s.m, o = P.get(k); if (o) o.p += w; else P.set(k, { ...s, p: w }); };
  const { x, y, ax, ay, ol } = f, r = f.len / (ol || 1), loose = 1 + (1 - Math.min(1, f.conf)) * 3;
  // Kans dat de punt verstopt zit: de zichtbare pijl is te kort voor deze camerahoek
  let hid = r < .5 ? .75 : r < .65 ? .35 : r < .8 ? .17 : r < 1 ? .05 : .015;
  const flat = ol < 62; if (flat) hid = Math.max(hid, .12); // bijna recht van voren: de pijl is een stip
  if (f.conf < .6) hid = Math.max(hid, .5);
  if (!tips.length) hid *= .4;
  let sum = 0; const core = []; for (const a of G) for (const b of G) { const w = Math.exp(-(a * a + b * b) / 2); sum += w; core.push([a * 1.1 * loose, b * .9 * loose, w]); }
  for (const [a, b, w] of core) add(x + ax * a - ay * b, y + ay * a + ax * b, (1 - hid) * w / sum);
  // Verstopte punt: verder langs de lijn, het liefst dicht bij een pijl die er al zat
  const far = []; let fs = 0;
  for (let t = -100; t <= (flat ? 60 : -6); t += 2) for (const b of [-8, -4, 0, 4, 8]) {
    const px = x + ax * t - ay * b, py = y + ay * t + ax * b; let w = Math.exp(-b * b / 60) * .08;
    for (const q of tips) w += Math.exp(-((px - q[0]) ** 2 + (py - q[1]) ** 2) / 900);
    fs += w; far.push([px, py, w]);
  }
  for (const [px, py, w] of far) add(px, py, hid * w / fs);
  return [...P.values()].sort((a, b) => b.p - a.p);
}
// Drie keuzes als het twijfelachtig is, anders niets
export const options = g => g[0].p >= SURE ? null : g.slice(0, 3).map(({ n, m, v }) => ({ n, m, v }));
