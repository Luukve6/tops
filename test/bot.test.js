import { newGame, derive, addDart, endVisit } from '../js/rules.js';
import { throwDart, LEVELS } from '../js/bot.js';
import { rng } from '../js/sim.js';
LEVELS.forEach((L, i) => { const r = rng(i + 1); let d = 0, p = 0; for (let k = 0; k < 400; k++) { const g = newGame({ players: [{}] }); let s; while ((s = derive(g)).winner < 0 && g.visits.length < 200) { while (!(s = derive(g)).cur.full) addDart(g, throwDart(s.cur.rem, s.left, 'double', i, r)); endVisit(g); } d += s.pl[0].darts; p += s.pl[0].points; } console.log(i + 1, L.s, (p / d * 3).toFixed(1), L.avg); });
