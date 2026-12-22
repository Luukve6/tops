// Leest de app de cijfers goed bij elke draaiing, lettervorm, hoek en slecht licht?
import { calibrate } from '../js/vision.js';
import { project } from '../js/board.js';
import { makeCam, drawBoard, toRGBA, rng } from '../js/sim.js';
const part = +(process.argv[2] || 0), rnd = rng(100 + part), w = 960, h = 720, N = +(process.argv[3] || 6); let good = 0, sure = 0, bad = 0, none = 0;
for (let t = 0; t < N; t++) {
  const a = rnd() * 6.28, r = 150 + rnd() * 650, z = 650 + rnd() * 500, cam = makeCam({ pos: [Math.cos(a) * r, Math.sin(a) * r, z], f: .82 + rnd() * .5, roll: rnd() * 6.28, look: [rnd() * 80 - 40, rnd() * 80 - 40, 0], k1: -rnd() * .06, w, h });
  const nums = { hh: 19 + rnd() * 10, ww: 9 + rnd() * 8, rc: 192 + rnd() * 9, up: rnd() < .3, thick: 1 + rnd() * 1.1 };
  const img = drawBoard(cam, [90 + rnd() * 120, 90 + rnd() * 100, 80 + rnd() * 100], { nums, slope: [rnd() * .8 - .4, rnd() * .8 - .4] }), c = calibrate(toRGBA(img, w, h, { rnd, gain: .45 + rnd() * .7, noise: 3 + rnd() * 6 }), w, h);
  if (!c) { none++; continue; } const p = project(cam.H, 0, 166), q = project(c.H, 0, 166), size = Math.hypot(project(cam.H, 166, 0)[0] - project(cam.H, 0, 0)[0], project(cam.H, 166, 0)[1] - project(cam.H, 0, 0)[1]), e = Math.hypot(p[0] - q[0], p[1] - q[1]) / size, ok = e < .15;
  if (process.env.V) console.log(ok ? 'goed ' : 'FOUT', 'zeker', c.sure?.toFixed(3), 'score', c.score?.toFixed(2), 'conf', c.conf.toFixed(2), 'afw', e.toFixed(2)); if (ok) good++; if (c.turned) { sure++; if (!ok) bad++; }
}
console.log(JSON.stringify({ n: N, good, sure, bad, none })); if (bad) process.exit(1);
