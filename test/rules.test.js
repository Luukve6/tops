import assert from 'node:assert/strict';
import { newGame, derive, addDart, endVisit, undo, setDart, routeText, route, addTotal, totalError } from '../js/rules.js';
import { dart, scoreAt, centerOf, ORDER } from '../js/board.js';
const T = n => dart(n, 3), D = n => dart(n, 2), S = n => dart(n, 1), P = [{ name: 'a' }, { name: 'b' }];
const visit = (g, ...d) => { d.forEach(x => addDart(g, x)); endVisit(g); };
let g = newGame({ start: 501, legs: 2, players: P });
visit(g, T(20), T(20), T(20)); let s = derive(g); assert.equal(s.pl[0].rem, 321); assert.equal(s.turn, 1); assert.equal(s.pl[0].max, 1); assert.equal(s.pl[0].avg, 180);
visit(g, S(1), S(1), S(1)); visit(g, T(20), T(20), T(20)); visit(g, S(1), S(1), S(1));
addDart(g, T(20)); addDart(g, T(19)); addDart(g, S(12)); s = derive(g); assert.equal(s.cur.rem, 12); assert(!s.cur.bust); // 141 - 129
undo(g, () => true); addDart(g, D(12)); s = derive(g); assert(s.cur.won); assert(!addDart(g, S(1)));
endVisit(g); s = derive(g); assert.equal(s.pl[0].legs, 1); assert.equal(s.turn, 1, 'tweede leg begint de ander'); assert.equal(s.pl[0].rem, 501); assert.equal(s.pl[0].finish, 141); assert.equal(s.winner, -1);
undo(g, t => t === 0); s = derive(g); assert.equal(s.turn, 0); assert.equal(g.cur.length, 3);
// bust
g = newGame({ start: 101, players: P }); addDart(g, T(20)); addDart(g, S(20)); addDart(g, S(20)); s = derive(g); assert(s.cur.bust); assert.equal(s.cur.rem, 101); endVisit(g); assert.equal(derive(g).pl[0].rem, 101); assert.equal(derive(g).pl[0].darts, 3);
g = newGame({ start: 40, players: P }); addDart(g, S(20)); addDart(g, S(20)); assert(derive(g).cur.bust, '0 zonder dubbel'); setDart(g, 1, D(10)); assert(derive(g).cur.won); endVisit(g); assert.equal(derive(g).winner, 0);
g = newGame({ start: 40, out: 'straight', players: P }); addDart(g, S(20)); addDart(g, S(20)); assert(derive(g).cur.won);
g = newGame({ start: 40, players: P }); addDart(g, S(20)); endVisit(g); assert.equal(derive(g).pl[0].darts, 3);
g = newGame({ start: 501, players: P }); visit(g, S(20), S(5), S(1)); addDart(g, S(7)); undo(g, t => t === 0); assert.deepEqual(g.cur.map(d => d.v), [20, 5, 1]);
// beurttotalen
g = newGame({ start: 301, players: P }); assert(addTotal(g, 180)); assert(addTotal(g, 45)); s = derive(g); assert.equal(s.pl[0].rem, 121); assert.equal(s.pl[0].darts, 3); assert.equal(s.turn, 0);
assert(totalError(g, 179)); assert(totalError(g, 181)); assert.equal(totalError(g, 121), ''); undo(g, () => true); assert.equal(g.cur.length, 0); assert.equal(derive(g).turn, 1); addTotal(g, 45);
addTotal(g, 120); s = derive(g); assert.equal(s.pl[0].rem, 121, 'rest 1 is kapot'); addTotal(g, 0); addTotal(g, 121, 3); assert.equal(derive(g).winner, 0); assert.equal(derive(g).pl[0].finish, 121);
g = newGame({ start: 40, players: P }); addTotal(g, 40, 1); assert.equal(derive(g).pl[0].darts, 1);
// uitgooien
for (const n of [159, 162, 163, 165, 166, 168, 169]) assert.equal(route(n, 3), null, n + ' kan niet');
for (let n = 2; n <= 170; n++) { const r = route(n, 3); if (r) { assert.equal(r.r.reduce((a, d) => a + d.v, 0), n); assert.equal(r.r.at(-1).m, 2); } else assert([159, 162, 163, 165, 166, 168, 169].includes(n)); }
assert.deepEqual(routeText(170, 3), ['T20', 'T20', 'Bull']); assert.deepEqual(routeText(40, 3), ['D20']);
console.log([170, 141, 121, 100, 81, 60, 57, 32, 7].map(n => n + ': ' + routeText(n, 3).join(' ')).join(' | '));
for (const n of [...ORDER, 25]) for (const m of n === 25 ? [1, 2] : [1, 2, 3]) { const q = scoreAt(...centerOf(n, m)); assert(q.n === n && q.m === m); }
console.log('regels: alles goed');
