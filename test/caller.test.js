import assert from 'node:assert/strict';
import { newGame, addTotal, addDart, endVisit } from '../js/rules.js';
import { nameSounds, sayable } from '../js/names.js';
import { words, visitCall, legCall, lastCall, legFresh } from '../js/caller.js';
assert.equal(words(167), 'one hundred and sixty-seven'); assert.equal(words(100), 'one hundred'); assert.equal(words(20), 'twenty'); assert.equal(words(101), 'one hundred and one');
for (let i = 0; i <= 180; i++) assert.ok(!/undefined/.test(words(i)));
const G = (legs = 1, start = 501) => newGame({ start, legs, players: [{ name: 'Luuk' }, { name: '' }] }), T = (g, ...v) => { for (const x of v) assert.ok(addTotal(g, x), String(x)); return lastCall(g).text; };
let g = G(); assert.equal(legCall(g), 'Luuk to throw first. Game on!'); assert.ok(legFresh(g)); assert.equal(lastCall(g).n, 0);
assert.equal(T(g, 100), 'One hundred.'); assert.ok(!legFresh(g));
// Voorbeeld: ik gooi 167, speler 2 heeft nog 87
assert.equal(T(g, 180), 'One hundred and eighty!'); assert.equal(T(g, 60, 180, 60, 54, 167), 'One hundred and sixty-seven. Player two, you require eighty-seven.');
assert.equal(T(g, 0), 'No score. Luuk, you require one hundred and fourteen.');
assert.equal(T(g, 113), 'No score. Player two, you require eighty-seven.'); // kapot
assert.equal(T(g, 87), 'Game shot, and the match, Player two! Player two wins!');
// 169 kan niet uit: geen "you require"
g = G(); assert.equal(T(g, 180, 60, 152, 60), 'Sixty.');
// Legs
g = G(3, 301); assert.equal(legCall(g), 'First leg. Luuk to throw first. Game on!'); assert.equal(T(g, 180, 60, 121), 'Game shot, and the first leg, Luuk!'); assert.ok(legFresh(g)); assert.equal(legCall(g), 'Second leg. Player two to throw first. Game on!');
// Pijl voor pijl geeft dezelfde tekst voor en na afsluiten
g = G(1, 301); for (let i = 0; i < 3; i++) addDart(g, { n: 20, m: 3 }); const a = lastCall(g); endVisit(g); assert.deepEqual(lastCall(g), a);
// Namen: Nederlandse krijgen eigen klanken, Engelse laat de stem zelf doen, vreemde tekens storen niet
for (const [n, p] of [['Thijs', 'tˈIs'], ['LUUK', 'lˈuk'], ['Joost', 'jˈOst'], ['Xqz', 'ˈɛks kjˈu zˈɛd']]) assert.equal(nameSounds(n), p);
for (const n of ['James', 'Joey', 'Aaron', 'Michael', 'Joel']) assert.equal(nameSounds(n), null, n);
for (const n of ['Haaije', 'Sjaak', 'Dijkstra', 'Schuurman']) assert.match(nameSounds(n), /ˈ/, n);
assert.equal(sayable('  Zoë-Anne 🎯!'), 'Zoe Anne'); assert.equal(sayable('🎯'), ''); assert.equal(sayable("O’Brien'"), "O'Brien");
assert.equal(legCall(newGame({ start: 501, legs: 1, players: [{ name: '김민수' }, { name: '' }] })), 'Player one to throw first. Game on!');
console.log('omroeper: alles goed');
