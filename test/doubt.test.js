// Meet of de app op tijd twijfelt: hoe vaak vraagt hij, zit het goede vak bij de drie keuzes, en hoe vaak gokt hij stil fout.
// Gebruik: node test/doubt.test.js [camera] [worp-reeks]. De helft van de beurten zit dicht op elkaar rond T20.
import { calibrate, Tracker } from '../js/vision.js';
import { scoreAt } from '../js/board.js';
import { options } from '../js/guess.js';
import { makeCam, drawBoard, drawDart, toRGBA, rng } from '../js/sim.js';
const w = 720, h = 720, cams = {
  recht: { pos: [60, -150, 900], f: 1.7 }, onder: { pos: [0, -550, 800], f: 1.8 }, schuin: { pos: [420, -380, 850], f: 1.8 },
  links: { pos: [-600, -200, 750], f: 1.7, roll: .12 }, boven: { pos: [250, 500, 800], f: 1.7 }, ver: { pos: [300, -500, 1300], f: 1.9, look: [60, 40, 0] },
};
const only = process.argv[2], seed = +(process.argv[3] || 4), same = (a, b) => a.n === b.n && a.m === b.m, tot = { n: 0, miss: 0, first: 0, ask: 0, in3: 0, silent: 0 };
for (const [name, c] of Object.entries(cams)) {
  if (only && only !== name) continue;
  const rnd = rng(seed * 991 + name.length * 13), cam = makeCam({ ...c, w, h }), base = drawBoard(cam), cal = calibrate(toRGBA(base, w, h, { rnd }), w, h), T = new Tracker(), r = { n: 0, miss: 0, first: 0, ask: 0, in3: 0, silent: 0 };
  T.setBoard(cal.H, w, h, { cx: w / 2, cy: h / 2, f: w * 1.3 }); let t = 0;
  const show = (img, g) => { const o = []; for (let k = 0; k < 6; k++) { const x = T.feed(toRGBA(img, w, h, { rnd, gain: g }), t += 90); if (x) o.push(x); } return o; }; show(base, 1);
  for (let v = 0; v < 24; v++) {
    const img = base.slice();
    for (let k = 0; k < 3; k++) {
      const a = rnd() * 6.283, q = Math.sqrt(rnd()) * 168, [x, y] = v % 2 ? [(rnd() - .5) * 30, 103 + (rnd() - .5) * 24] : [Math.cos(a) * q, Math.sin(a) * q];
      drawDart(img, cam, { x, y, tx: (rnd() - .5) * .3, ty: -.02 + rnd() * .3, col: [[230, 230, 235], [200, 40, 60], [40, 60, 160]][v % 3] });
      const f = show(img, .94 + rnd() * .12).find(x => x.type === 'dart'), truth = scoreAt(x, y); r.n++; if (!f) { r.miss++; continue; }
      const ok = same(f.score, truth), o = options(f.guess); if (ok) r.first++; if (o) { r.ask++; if (o.some(z => same(z, truth))) r.in3++; } else if (!ok) r.silent++;
    }
    show(base, 1);
  }
  for (const k in tot) tot[k] += r[k];
  console.log(`${name.padEnd(7)} ${JSON.stringify(r)}`);
}
if (tot.silent / tot.n > .08 || tot.in3 / tot.ask < .75) { console.error('twijfel: niet goed genoeg'); process.exit(1); }
