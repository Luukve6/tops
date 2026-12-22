// De omroeper: een kleine AI-stem (Edwin, Brits) die op het toestel zelf rekent. Alleen eigen geluid via Web Audio, nooit de
// ingebouwde stem van het toestel: die opent en sluit de speaker bij elke zin, en dat hoor je als een tik.
import { nameSounds } from './names.js';
import { sing, force, hall } from './roep.js';
const DIR = new URL('../vendor/stem/', import.meta.url), RATE = 24000;
// Iets langzamer afspelen maakt de stem lager en ouder
const LOW = .93, LEAD = .12, GAP = .2, STEP = 1.7; // STEP: stilte tussen de score en wat de ander nodig heeft, zoals op tv
let engine = null, ctx = null, master = null, loud = 1, cur = null, resting = 0, tone = null;
const get = async (f, kind) => { const r = await fetch(new URL(f, DIR)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r[kind](); };
// Haalt de stem een keer op (7 MB) en houdt hem vast. Lukt het niet, dan mag een volgende zin het opnieuw proberen.
export const load = () => engine ||= (async () => {
  const [pdn, plx, tok, mis, chain] = await Promise.all(['pdn.mjs', 'plx2.mjs', 'tokenizer.mjs', 'misaki_lite.mjs', 'espeak_chain.mjs'].map(f => import(new URL(f, DIR).href)));
  const fast = pdn.relaxedSimdSupported(), [model, wasm, words, nn, json, big] = await Promise.all([get('edwin.pdn', 'arrayBuffer'), get(fast ? 'pdn_r.wasm' : 'pdn.wasm', 'arrayBuffer'), get('us.plx2', 'arrayBuffer'), get('plx2_nn.wasm', 'arrayBuffer'), get('tokenizer.json', 'json'), get('one-eighty.wav', 'arrayBuffer')]);
  chain.setEspeak(async () => ({ phonemize: async t => t })); await tok.loadTokenizer(json);
  const lex = plx.parsePlx2(new Uint8Array(words), { wasmBytes: new Uint8Array(nn) }); mis.useFullLexicon(lex, { get: () => undefined, has: () => false, raw: () => undefined });
  const e = await pdn.createEngine(new Uint8Array(model), { wasm: new Uint8Array(wasm), relaxed: fast, warmup: true });
  // ONEEE HUNDRED AND EIIIGHTYYY: een keer met zorg gemaakt van dezelfde stem, dus overal precies gelijk
  const max = Float32Array.from(new Int16Array(big.slice(44)), x => x / 32768);
  return { max, sounds: mis.g2p, say: (ps, speed) => e.synth(tok.tokenize(ps), speed) };
})().catch(e => { engine = null; throw e; });
// Tekst naar klanken; namen apart, zodat een Nederlandse naam niet op zijn Engels gaat
export async function sounds(v, text, names = []) {
  const own = new Map(); for (const n of names) for (const w of n.split(' ')) { const s = w && nameSounds(w); if (s) own.set(w, s); }
  if (!own.size) return v.sounds(text);
  const out = []; for (const part of text.split(/(\p{L}+)/u)) { if (own.has(part)) out.push({ own: own.get(part) }); else if (out.length && !out.at(-1).own) out.at(-1).t += part; else out.push({ t: part }); }
  let s = ''; for (const p of out) { if (p.own) { s += p.own; continue; } const [, a, b, c] = p.t.match(/^([\s\p{P}]*)([^]*?)(\s*)$/u); s += a + (b ? await v.sounds(b) : '') + c; } return s;
}
// Stilte eraf, zachte randen, gelijk volume
export function tidy(y) {
  let top = 0; for (const x of y) top = Math.max(top, Math.abs(x)); if (top < 1e-4) return new Float32Array(0);
  const F = 240, lim = top * .012; let a = 0, b = y.length; const loud = o => { for (let i = o; i < Math.min(o + F, y.length); i++) if (Math.abs(y[i]) > lim) return true; return false; };
  while (a < y.length && !loud(a)) a += F; while (b > a && !loud(b - F)) b -= F;
  a = Math.max(0, a - 480); b = Math.min(y.length, b + 1440); const z = y.slice(a, b), n = z.length, g = .82 / top, up = Math.min(360, n >> 2), down = Math.min(1440, n >> 1), ease = t => .5 - .5 * Math.cos(Math.PI * t);
  for (let i = 0; i < n; i++) z[i] *= g * (i < up ? ease(i / up) : 1) * (i >= n - down ? ease((n - 1 - i) / down) : 1); return z;
}
// Toon omhoog en met meer verschil tussen hoog en laag
const lift = (y, up, wide) => sing(y, { tone: h => 150 * up * (h / 150) ** wide });
// Winzin vooraf maken: op het moment zelf hoeft er dan niets gerekend te worden, want dat houdt ook de winmuziek op
const done = new Map(); const id = (text, names) => JSON.stringify([text, names]);
export async function ahead(text, names) { const k = id(text, names); if (done.has(k)) return; const y = await render(text, names); if (done.size > 5) done.clear(); done.set(k, y); }
export async function render(text, names = []) {
  const ready = done.get(id(text, names)); if (ready) return ready;
  const v = await load(), parts = [], gaps = [];
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    gaps.push(parts.length ? (/you require/.test(s) ? STEP : GAP) * RATE | 0 : 0);
    if (/^one hundred and eighty!$/i.test(s)) { parts.push(tidy(v.max)); continue; }
    // Een score of winst roept hij, wat je nog nodig hebt zegt hij rustiger
    const call = !s.includes(',') || s.endsWith('!'), y = tidy(v.say(await sounds(v, call ? s.replace(/\.$/, '!') : s, names), 1));
    parts.push(tidy(call ? force(lift(y, 1.12, 1.3), .75) : force(y, .4)));
  }
  const out = new Float32Array(parts.reduce((n, p, i) => n + p.length + gaps[i], 0)); let o = 0; parts.forEach((p, i) => { o += gaps[i]; out.set(p, o); o += p.length; });
  return tidy(hall(out));
}
// Moet uit een tik van de speler komen; anders geeft de browser geen geluid. Bij een computer blijft de speaker het hele potje open.
export function wake(keep) {
  try {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createGain(); master.gain.value = loud; master.connect(ctx.destination); }
    if (keep && !tone) { tone = ctx.createOscillator(); const g = ctx.createGain(); tone.frequency.value = 15; g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(.0006, ctx.currentTime + .5); tone.connect(g).connect(ctx.destination); tone.start(); }
    clearTimeout(resting); if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (!cur && !keep) rest();
  } catch { /* geen geluid mogelijk */ }
}
// Speaker pas loslaten als het al even helemaal stil is
export function rest(ms = 2500) { clearTimeout(resting); resting = setTimeout(() => { if (!cur) ctx?.suspend().catch(() => {}); }, ms); }
// Volume van alleen Tops, 0 tot 100. Je oor hoort niet recht evenredig, vandaar het kwadraat.
export function volume(v) { loud = (v / 100) ** 2; if (master) master.gain.setTargetAtTime(loud, ctx.currentTime, .03); }
// Zegt een zin en wacht tot hij klaar is
export async function talk(text, names, keep) {
  const me = cur = { stop: null, off: false }; let y; try { y = await render(text, names); } finally { if (!y && cur === me) cur = null; }
  if (me.off || !y.length) { if (cur === me) cur = null; return; }
  wake(keep); if (!ctx) { cur = null; return; }
  const live = await Promise.race([ctx.resume().then(() => true, () => false), new Promise(r => setTimeout(r, 1500, false))]);
  if (!live || me.off) { if (cur === me) cur = null; return; }
  const b = ctx.createBuffer(1, y.length, RATE), n = ctx.createBufferSource(), g = ctx.createGain(); b.copyToChannel(y, 0); n.buffer = b; n.playbackRate.value = LOW; n.connect(g).connect(master);
  await new Promise(done => {
    const t = setTimeout(done, (y.length / RATE / LOW + LEAD) * 1000 + 1500); n.onended = () => { clearTimeout(t); done(); };
    me.stop = () => { g.gain.setValueAtTime(1, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + .08); n.stop(ctx.currentTime + .1); }; // afkappen ook zacht
    n.start(ctx.currentTime + LEAD);
  });
  n.disconnect(); g.disconnect(); if (cur === me) cur = null; if (!keep) rest();
}
export function quiet() { if (!cur) return; cur.off = true; cur.stop?.(); cur = null; }
export const state = () => ({ audio: ctx?.state, busy: !!cur });
