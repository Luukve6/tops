import { calibrate, Tracker } from '../js/vision.js';
import { project, scoreAt, unproject } from '../js/board.js';
import { makeCam, drawBoard, drawDart, toRGBA, rng } from '../js/sim.js';
const w = 720, h = 720, cams = {
  recht: { pos: [60, -150, 900], f: 1.7 }, onder: { pos: [0, -550, 800], f: 1.8 }, schuin: { pos: [420, -380, 850], f: 1.8 },
  links: { pos: [-600, -200, 750], f: 1.7, roll: .12 }, boven: { pos: [250, 500, 800], f: 1.7 }, ver: { pos: [300, -500, 1300], f: 1.9, look: [60, 40, 0] },
};
const only = process.argv[2], truth = process.argv[3] === 'truth';
let ok = 0, all = 0, miss = 0; const errs = [];
for (const [name, c] of Object.entries(cams)) {
  if (only && only !== name) continue;
  const rnd = rng(name.length * 77 + 5), cam = makeCam({ ...c, w, h }), base = drawBoard(cam);
  let t0 = performance.now(); const cal = calibrate(toRGBA(base, w, h, { rnd }), w, h); const ms = performance.now() - t0;
  let e = 0; if (cal) for (let i = 0; i < 20; i++) { const p = [Math.sin(i * .314) * 168, Math.cos(i * .314) * 168], q = project(cam.H, ...p), r = unproject(cal.H, ...q); e = Math.max(e, Math.hypot(r[0] - p[0], r[1] - p[1])); }
  let o = 0, n = 0, m = 0, T = new Tracker(), clears = 0, visits = 12; const E = [];
  if (cal) { T.setBoard(truth ? cam.H : cal.H, w, h, { cx: w / 2, cy: h / 2, f: w * 1.3 });
    let t = 0; const show = (img, g) => { let r = []; for (let k = 0; k < 9; k++) { const x = T.feed(toRGBA(img, w, h, { rnd, gain: g }), t += 90); if (x) r.push(x); } return r; };
    show(base, 1);
    for (let v = 0; v < visits; v++) {
      const img = base.slice();
      for (let k = 0; k < 3; k++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 168, d = { x: Math.cos(a) * r, y: Math.sin(a) * r, tx: (rnd() - .5) * .3, ty: -.02 + rnd() * .3, col: [[230, 230, 235], [200, 40, 60], [40, 60, 160]][v % 3] };
        drawDart(img, cam, d); const f = show(img, .94 + rnd() * .12).find(x => x.type === 'dart'); n++;
        if (!f) { m++; continue; } const s = scoreAt(d.x, d.y); E.push(Math.hypot(f.x - d.x, f.y - d.y)); if (process.env.V && E.at(-1) > 5) console.log(d, f); if (s.n === f.score.n && s.m === f.score.m) o++;
      }
      if (show(base, 1).some(x => x.type === 'cleared')) clears++;
    } }
  E.sort((a, b) => a - b); errs.push(...E); ok += o; all += n; miss += m;
  console.log(name.padEnd(7), 'kalibratie', cal ? `${e.toFixed(1)}mm conf ${cal.conf.toFixed(2)} ${ms | 0}ms` : 'MISLUKT', `goed ${o}/${n} gemist ${m} mediaan ${E[E.length >> 1]?.toFixed(1)}mm p90 ${E[E.length * .9 | 0]?.toFixed(1)}mm leeg ${clears}/${visits}`);
}
console.log(`totaal ${ok}/${all} = ${(100 * ok / all).toFixed(1)}%, gemist ${miss}`);
if (ok / all < .8) process.exit(1);
