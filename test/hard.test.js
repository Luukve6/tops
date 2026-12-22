// Pijlen onder echte omstandigheden: elke draaiing, lensvervorming, meerdere lampen, donker, zwarte en korte pijlen, belichting die verspringt.
// Gebruik: node test/hard.test.js [reeks] [aantal opstellingen]
import { calibrate, Tracker } from '../js/vision.js';
import { scoreAt, project, unproject } from '../js/board.js';
import { options } from '../js/pijl.js';
import { makeCam, drawBoard, drawDart, toRGBA, rng } from '../js/sim.js';
const part = +(process.argv[2] || 1), N = +(process.argv[3] || 6), rnd = rng(500 + part), w = 860, h = 860, same = (a, b) => a.n === b.n && a.m === b.m, U = (a, b) => a + rnd() * (b - a);
const tot = { boards: 0, lost: 0, n: 0, miss: 0, first: 0, ask: 0, in3: 0, silent: 0, extra: 0 };
for (let c = 0; c < N; c++) {
  const side = rnd() * 6.28, off = U(120, 520), z = U(480, 800), f = U(.72, .95), k1 = -U(0, .05), cam = makeCam({ pos: [Math.cos(side) * off, Math.sin(side) * off, z], f, roll: rnd() < .5 ? 0 : rnd() * 6.28, look: [U(-20, 20), U(-20, 20), 0], k1, w, h });
  const lamps = Array.from({ length: 1 + (rnd() * 3 | 0) }, () => [U(-.6, .6), U(-.7, .1), U(.15, .45)]), dark = U(.4, 1.1), noise = U(2.5, 7), size = U(.88, 1.05), black = rnd() < .4, col = [[230, 230, 235], [200, 40, 60], [40, 60, 160], [25, 25, 28], [240, 200, 30]][rnd() * 5 | 0];
  const base = drawBoard(cam, [U(60, 200), U(60, 200), U(60, 200)], { nums: { hh: U(20, 28), ww: U(11, 16), rc: U(193, 200), thick: U(1, 2) }, slope: [U(-.4, .4), U(-.4, .4)] }), cal = calibrate(toRGBA(base, w, h, { rnd, gain: dark, noise }), w, h);
  tot.boards++; if (!cal?.turned) { tot.lost++; continue; }
  const r = { n: 0, miss: 0, first: 0, ask: 0, in3: 0, silent: 0, extra: 0 }, T = new Tracker(), E = []; T.setBoard(cal.H, w, h, { cx: w / 2, cy: h / 2, f: w * .85 }); let t = 0;
  const show = (img, g, n = 9) => { const o = []; for (let k = 0; k < n; k++) { const x = T.feed(toRGBA(img, w, h, { rnd, gain: dark * g, noise }), t += 90); if (x) o.push(x); } return o; }; show(base, 1);
  for (let v = 0; v < 8; v++) {
    const img = base.slice(), aim = [[0, 103], [0, 103], [-32, -98], [0, 0], [U(-150, 150), U(-60, 60)]][rnd() * 5 | 0], sp = U(12, 45);
    for (let k = 0; k < 3; k++) {
      const x = aim[0] + (rnd() + rnd() - 1) * sp * 1.6, y = aim[1] + (rnd() + rnd() - 1) * sp * 1.6;
      const tx = U(-.18, .18), ty = U(-.02, .3);
      drawDart(img, cam, { x, y, tx, ty, col, size, lamps, barrel: black ? [[45, 45, 47], [28, 28, 30]] : [[150, 148, 146], [95, 93, 93]] });
      const fs = show(img, U(.9, 1.1)).filter(q => q.type === 'dart'), F = fs[0], truth = scoreAt(x, y); r.n++; r.extra += Math.max(0, fs.length - 1); if (!F) { r.miss++; continue; }
      const ok = same(F.score, truth), o = options(F.guess); E.push(Math.hypot(F.x - x, F.y - y)); if (ok) r.first++; if (o) { r.ask++; if (o.some(q => same(q, truth))) r.in3++; } else if (!ok) r.silent++;
    }
    show(base, 1);
  }
  E.sort((a, b) => a - b); for (const k in r) tot[k] += r[k];
  if (process.env.V) console.log(`hoek ${(Math.atan2(off, z) * 57.3).toFixed(0)} licht ${dark.toFixed(2)} lampen ${lamps.length} zwart ${black} mediaan ${E[E.length >> 1]?.toFixed(1)}mm`, JSON.stringify(r));
}
console.log('TOTAAL ' + JSON.stringify(tot));
