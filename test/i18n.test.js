import assert from 'node:assert/strict';
import fs from 'node:fs';
import { T, setLang, detect, keys, LANGS, flag } from '../js/i18n.js';
import { MORE } from '../js/talen.js';
assert.equal(detect(['nl-NL'], 'Asia/Tokyo'), 'nl'); assert.equal(detect(['en-US'], 'Europe/Amsterdam'), 'nl'); assert.equal(detect(['en-US', 'nl'], 'America/New_York'), 'en'); assert.equal(detect(['de-DE'], 'Europe/Berlin'), 'de'); assert.equal(detect(['fr-BE'], 'Europe/Brussels'), 'fr'); assert.equal(detect(['es-MX'], 'America/Mexico_City'), 'es'); assert.equal(detect(['it-IT'], 'Europe/Rome'), 'en');
setLang('en'); assert.equal(T('{0} gooit', 'Sam'), 'Sam to throw'); setLang('nl'); assert.equal(T('{0} gooit', 'Sam'), 'Sam gooit');
// Elke T('...') in de code moet een Engelse tekst hebben, en elke vertaling moet gebruikt worden
const src = ['app', 'art', 'rules', 'bot'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
const used = [...src.matchAll(/\bT\('([^']+)'/g)].map(m => m[1]);
assert.deepEqual([...new Set(used)].filter(k => !keys.includes(k) ), []);
assert.deepEqual(keys.filter(k => !src.includes(k)), []);
// Elke tekst bestaat in elke taal, met dezelfde invulplekken
const holes = s => [...s.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join();
assert.deepEqual(keys.filter(k => !MORE[k]), []); assert.deepEqual(Object.keys(MORE).filter(k => !keys.includes(k)), []);
for (const [k, v] of Object.entries(MORE)) { assert.equal(v.length, 3, k); for (const s of v) { assert.ok(s, k); assert.equal(holes(s), holes(k), k); } }
for (const l of Object.keys(LANGS)) { assert.ok(flag(l).includes('path')); setLang(l); assert.ok(T('Klaar')); } setLang('fr'); assert.equal(T('{0} wint', 'Sam'), 'Sam gagne');
console.log('taal: alles goed,', keys.length, 'teksten');
