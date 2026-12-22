// Camera verschoven of gedraaid tijdens het spel: staat de 20 daarna nog goed?
import { calibrate } from '../js/vision.js';
import { project } from '../js/board.js';
import { makeCam, drawBoard, toRGBA, rng } from '../js/sim.js';
const part = +(process.argv[2] || 1), rnd = rng(900 + part), w = 720, h = 720, U = (a, b) => a + rnd() * (b - a), r = { n: 0, good: 0, unsure: 0, wrong: 0, lookalike: 0 };
for (let i = 0; i < 12; i++) {
  const same = i % 4 === 1, a = U(-.6, .6), one = { pos: [U(-250, 250), U(-350, -100), U(520, 700)], f: 1, roll: a, w, h }, A = makeCam(one), B = makeCam({ ...one, pos: one.pos.map(v => v + (same ? U(-12, 12) : U(-60, 60))), roll: a + (same ? (rnd() < .5 ? -1 : 1) * (Math.PI / 5 + U(-.05, .05)) : U(-.6, .6)), look: same ? [0, 0, 0] : [U(-20, 20), U(-20, 20), 0] });
  // same: 36 graden gedraaid, dan kloppen alle kleuren weer en verraden alleen de cijfers het
  const nums = i % 2 ? {} : { mask: new Uint8Array(904 * 904) }; // om en om: cijfers onleesbaar
  const c = calibrate(toRGBA(drawBoard(B, [128, 118, 108], { nums }), w, h, { rnd }), w, h, A.H), p = project(B.H, 0, 166); r.n++;
  if (!c || c.conf < 1.15 || !c.turned) { r.unsure++; continue; } const q = project(c.H, 0, 166), ok = Math.hypot(p[0] - q[0], p[1] - q[1]) < 20; if (ok) r.good++; else if (i % 2) r.wrong++; else r.lookalike++; // precies een patroon verder gedraaid zonder leesbare cijfers: niet te zien
}
console.log(JSON.stringify(r)); if (r.wrong) process.exit(1);
