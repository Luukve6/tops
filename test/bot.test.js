// Speelt hele legs en meet of de computer echt het gemiddelde van elk niveau gooit.
// Gebruik: node test/bot.test.js [start uitgooien], zonder argumenten alles.
import assert from 'node:assert/strict';
import { newGame, derive, addDart, endVisit } from '../js/rules.js';
import { throwDart, spread, oldLevel, LEVELS } from '../js/bot.js';
import { rng } from '../js/sim.js';
const [A, B] = process.argv.slice(2), sets = A ? [[+A, B]] : [301, 501, 701].flatMap(s => ['double', 'straight'].map(o => [s, o]));
assert.equal(LEVELS.length, 10); for (let a = 10; a < 180; a++) assert.ok(spread(a) >= spread(a + 1), `oploop ${a}`);
assert.equal(oldLevel(3), 32); assert.equal(oldLevel(undefined), 40);
for (const [start, out] of sets) {
  const line = [];
  for (const want of LEVELS) {
    const r = rng(want + start); let d = 0, p = 0;
    for (let k = 0; k < 600 && d < 20000; k++) {
      const g = newGame({ start, out, players: [{}] }); let s;
      while ((s = derive(g)).winner < 0 && g.visits.length < 400) { while (!(s = derive(g)).cur.full) addDart(g, throwDart(s.cur.rem, s.left, out, want, start, r)); endVisit(g); }
      d += s.pl[0].darts; p += s.pl[0].points;
    }
    const got = p / d * 3, goal = want; line.push(`${want}:${got.toFixed(1)}`);
    assert.ok(Math.abs(got - goal) < Math.max(1.5, goal * .04), `${start} ${out} ${want} gaf ${got.toFixed(1)}`);
  }
  console.log(start, out, line.join('  '));
}
