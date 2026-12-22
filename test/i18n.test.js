import assert from 'node:assert/strict';
import fs from 'node:fs';
import { T, setLang, detect, keys } from '../js/i18n.js';
assert.equal(detect(['nl-NL'], 'Asia/Tokyo'), 'nl'); assert.equal(detect(['en-US'], 'Europe/Amsterdam'), 'nl'); assert.equal(detect(['en-US', 'nl'], 'America/New_York'), 'en'); assert.equal(detect(['de-DE'], 'Europe/Berlin'), 'en');
setLang('en'); assert.equal(T('{0} gooit', 'Sam'), 'Sam to throw'); setLang('nl'); assert.equal(T('{0} gooit', 'Sam'), 'Sam gooit');
// Elke T('...') in de code moet een Engelse tekst hebben, en elke vertaling moet gebruikt worden
const src = ['app', 'art', 'rules', 'bot'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
const used = [...src.matchAll(/\bT\('([^']+)'/g)].map(m => m[1]);
assert.deepEqual([...new Set(used)].filter(k => !keys.includes(k) ), []);
assert.deepEqual(keys.filter(k => !src.includes(k)), []);
console.log('taal: alles goed,', keys.length, 'teksten');
