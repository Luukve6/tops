import { options } from './pijl.js';
import { bounds, label, dart, MISS, project, fromPoints, unproject } from './board.js';
import { turn } from './numbers.js';
import { newGame, derive, addDart, setDart, endVisit, undo, routeText, route, addTotal, totalError } from './rules.js';
import { throwDart, rank, oldLevel, LEVELS } from './bot.js';
import { Camera, place } from './camera.js';
import { RemoteCam, CamSender, unit, sized } from './remote.js';
import { party, prepare } from './party.js';
import { FOUND } from './vision.js';
import * as voice from './voice.js';
import { sayable } from './names.js';
import { Demo } from './demo.js';
import { Link, makeCode, cleanCode, readGame } from './net.js';
import { mark, PIC, wall, vinyl } from './art.js';
import { lastCall, legCall, legFresh, matchCall } from './caller.js';
import { T, lang, setLang, detect, flag, LANGS } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tops.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tops.' + k, JSON.stringify(v)); } catch { /* privémodus */ } }, del(k) { try { localStorage.removeItem('tops.' + k); } catch { /* idem */ } } };
const prefs = { name: '', bot: 4, start: 501, legs: 1, out: 'double', voice: true, vol: 100, airplay: false, party: true, talk: true, count: 'cam', ...store.get('prefs', {}) };
const save = () => store.set('prefs', prefs);
// Potjes op dit toestel, een dag lang. Het adres bevat welk potje open is, dus herladen brengt je terug.
const games = {
  all() { return store.get('games', []).filter(o => o?.id && o.g && Date.now() - o.at < 24 * 36e5); },
  put(o) { store.set('games', [o, ...games.all().filter(x => x.id !== o.id)].slice(0, 5)); },
  get(id) { return games.all().find(o => o.id === id); },
  drop(id) { store.set('games', games.all().filter(o => o.id !== id)); },
  last() { return games.all().find(o => Date.now() - o.at < 3 * 36e5 && derive(o.g).winner < 0); },
};
{ const o = store.get('match', null); if (o?.g) games.put({ ...o, id: o.code || makeCode(), met: true, placed: true }); store.del('match'); } // potje van een oudere versie
const keepGame = (open = true) => { if (S?.id && S.g) games.put({ id: S.id, at: Date.now(), mode: S.mode, me: S.me, avg: S.avg, code: S.code, g: S.g, met: S.met, placed: S.placed, board: S.board, open }); };
const pin = () => { const h = '#' + (S.mode === 'online' ? S.code : 'p-' + S.id); if (location.hash !== h) history.replaceState(history.state, '', location.pathname + location.search + h); };
const unpin = () => { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); };
setLang(prefs.lang || detect()); // eigen keuze gaat voor; taal wordt nooit naar de ander gestuurd
voice.volume(prefs.vol);
const demoMode = new URLSearchParams(location.search).has('demo');

/* ---------- Toestand ---------- */
const wipe = () => { doubt = {}; spots = {}; shots = {}; }; // kansen, plek en foto per pijl van deze beurt
let S = null;       // sessie: { mode: bot|local|online, g, me, avg, code }
let link = null, linkState = '', cam = null, demo = null, micTrack = null, remote = null, remoteView = null, remoteCam = false;
let phone = null, sender = null, stopParty = null; // telefoon als camera (dit scherm / deze telefoon), winmuziek
let screen = '', timers = [], queue = [], doubt = {}, spots = {}, shots = {}, closing = false, status = '', winSeen = -1, wake = null;
const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
const useCam = () => !!cam?.H;

// Zelfde lijn als de iconen op het startscherm
const thin = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${d}</svg>`;
const ICON = {
  share: thin('<path d="M12 15V3.500M7.500 7.500 12 3 16.500 7.500M8 10.500H5.500V21H18.500V10.500H16"/>'),
  dots: thin('<path d="M12 5v.010M12 12v.010M12 19v.010" stroke-width="3" stroke-linecap="round"/>'),
  back: thin('<path d="M14.500 5 7.500 12 14.500 19"/>'),
  del: thin('<path d="M8.500 5.500H21V18.500H8.500L3 12ZM12 9.500 17 14.500M17 9.500 12 14.500"/>'),
  cam: thin('<path d="M3 7.500H7.500L9.500 4.500H14.500L16.500 7.500H21V19H3Z"/><circle cx="12" cy="13" r="3.250"/>'),
  minus: thin('<path d="M5 12H19"/>'),
  plus: thin('<path d="M5 12H19M12 5V19"/>'),
  play: thin('<path d="M7.500 4.500 19 12 7.500 19.500Z"/>'),
  pause: thin('<path d="M8.500 5V19M15.500 5V19"/>'),
  up: thin('<path d="M5 15 12 8 19 15"/>'),
  shut: thin('<path d="M6 6 18 18M18 6 6 18"/>'),
  menu: thin('<path d="M4 9H20M4 15H20"/>'),
};
const BACK = () => `<button type="button" class="icon back" id="back" aria-label="${T('Terug')}">${ICON.back}</button>`, head = t => `<header class="hd">${BACK()}<h1>${t}</h1></header>`;
function show(name, html) {
  if (stopParty) { stopParty(); stopParty = null; } screen = name; app.innerHTML = html; window.scrollTo(0, 0);
  if (name !== 'home' && !history.state?.in) history.pushState({ in: 1 }, ''); // terugknop van de telefoon = pijl linksboven
}
window.addEventListener('popstate', () => { if (screen === 'home' || !screen) return; history.pushState({ in: 1 }, ''); const x = $('.sheet .shut') || $('#back'); x?.click(); });
const on = (sel, f, ev = 'click') => app.querySelectorAll(sel).forEach(e => e.addEventListener(ev, x => f(e, x)));
const seg = (key, opts, num) => `<div class="seg ${num ? 'num' : ''}" role="group">${opts.map(([v, t]) => `<button type="button" data-seg="${key}" data-v="${v}" aria-pressed="${String(prefs[key]) === String(v)}">${t}</button>`).join('')}</div>`;
// Aan/uit als schuifje; de hele regel is de knop
const flip = (key, t, on = prefs[key]) => `<button type="button" class="flip" role="switch" data-flip="${key}" aria-checked="${!!on}"><span>${t}</span><i aria-hidden="true"></i></button>`;
// Omroeper, volume van alleen Tops en winmuziek. AirPlay alleen waar de browser het laat kiezen (iPhone en iPad).
const sound = () => flip('voice', T('Omroeper')) + `<label class="vol"><span>${T('Volume')}</span><input type="range" id="vol" min="0" max="100" step="5" value="${prefs.vol}"><output id="voln">${prefs.vol}</output></label>` + flip('party', T('Winmuziek'))
  + (APPLE && navigator.audioSession ? flip('airplay', `${T('Mee met AirPlay')}<small>${T('Aan: muziek op dit toestel stopt dan.')}</small>`) : '');
function wireFlip(box) {
  box.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.flip, v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v);
    if (k === 'mic') { if (micTrack) micTrack.enabled = v; return; }
    prefs[k] = v; save(); if (k === 'voice') v ? say('Game on!') : hush();
    if (k === 'airplay') { speaker(); if (prefs.voice) say('Game on!'); }
  }));
  const r = box.querySelector('#vol'); if (!r) return;
  r.addEventListener('input', () => { prefs.vol = +r.value; box.querySelector('#voln').textContent = r.value; voice.volume(prefs.vol); save(); });
  r.addEventListener('change', () => { if (prefs.voice && !talkingNow()) say('Game on!'); }); // even horen hoe hard het nu is
}
function wireSeg() { wireFlip(app); on('[data-seg]', e => { const k = e.dataset.seg, v = e.dataset.v; prefs[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; save(); app.querySelectorAll(`[data-seg=${k}]`).forEach(b => b.setAttribute('aria-pressed', b === e)); if (k === 'count') tip(); }); tip(); }
// Uitleg onder de keuze, alleen waar die nodig is
function tip() { const e = $('#tip'); if (!e) return; e.hidden = prefs.count !== 'phone'; e.textContent = T('Je telefoon filmt het bord. De stand zie je hier.'); }

/* ---------- Geluid en scherm ---------- */
// iPhone: 'ambient' klinkt naast Spotify in plaats van als muziekspeler. Keerzijde: met de beltoon uit is hij stil,
// en hij gaat niet mee naar AirPlay. 'playback' doet dat allebei wel, maar zet andere muziek op het toestel stil. Meer keus geeft Safari niet.
function speaker() {
  const a = navigator.audioSession; if (!a || micTrack) return; // bij praten met een vriend regelt de microfoon dit
  const t = prefs.airplay ? 'playback' : 'ambient'; try { if (a.type !== t) a.type = t; } catch { /* niet ondersteund */ }
}
speaker();
const DESK = matchMedia('(hover: hover) and (pointer: fine)').matches; // computer: speaker open tijdens het hele potje
const keep = () => DESK && !!S;
// Browsers geven pas geluid na een tik. Alvast ophalen zodra er een potje aankomt.
function ear() { if (document.hidden || !S || !prefs.voice) { if (!S || !prefs.voice || document.hidden) voice.rest(600); return; } speaker(); voice.wake(keep()); voice.load().catch(() => {}); }
document.addEventListener('click', () => setTimeout(ear)); document.addEventListener('visibilitychange', ear);
// Praat hij nog, dan maakt hij zijn zin af. queue: achter de wachtende zin aan, anders vervangt de nieuwe zin wat nog wachtte.
let waiting = [], talking = null;
function say(t, queue) {
  if (!prefs.voice) return; if (talking) { waiting = queue ? [...waiting, t] : [t]; return; }
  const me = talking = {}; speaker();
  voice.talk(t, calledNames(), keep()).catch(() => {}).then(() => new Promise(r => setTimeout(r, 160))).then(() => {
    if (talking !== me) return; talking = null; if (waiting.length) { const [n, ...rest] = waiting; waiting = []; say(n); waiting = rest; }
  });
}
const hush = () => { waiting = []; talking = null; voice.quiet(); };
// Roept elke volle beurt een keer om, ook die van de ander, en daarna het begin van een leg
function callOut() {
  if (derive(S.g).winner < 0 && mine(derive(S.g)) && unsure() >= 0) return; // eerst antwoord, dan pas omroepen
  const bot = S.mode === 'bot', c = lastCall(S.g, bot), old = S.called; S.called = c; let spoke = false;
  if (old && c.n && (c.n > old.n || (c.n === old.n && c.text !== old.text))) { if (derive(S.g).winner >= 0) hush(); say(c.text); spoke = true; } // winst wacht niet op de vorige zin
  if (legFresh(S.g)) { const leg = derive(S.g).leg; if (S.leg !== leg) { S.leg = leg; say(legCall(S.g, bot), spoke); } }
}
// Rekent in een stil moment, nooit terwijl hij praat
const asked = new WeakMap(); // per potje: winzinnen die al klaarstaan
function wins(text, g) {
  const had = asked.get(g) || new Set(); if (!prefs.voice || had.has(text)) return; asked.set(g, had.add(text));
  const go = () => { if (S?.g !== g || screen !== 'play') return; if (talkingNow()) return setTimeout(go, 500); voice.ahead(text, calledNames()).catch(() => {}); }; setTimeout(go, 700);
}
const calledNames = () => (S?.g?.players || []).map(p => sayable(p.name));
const announce = t => { $('#live').textContent = t; };
async function keepAwake() { try { if ((S || sender) && !wake) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); } } catch { /* niet ondersteund */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (S || sender)) keepAwake(); });

/* ---------- Start ---------- */
let stale = false;
function renew() { if (stale && (screen === 'home' || screen === 'install') && document.activeElement?.tagName !== 'INPUT') location.reload(); }
const LANG = () => `<button class="lang" id="lang" aria-haspopup="dialog" aria-label="${T('Taal')}: ${LANGS[lang]}">${flag(lang)}${lang.toUpperCase()}</button>`;
function pickLang(redraw) {
  sheet(T('Taal'), (b, close) => { for (const [l, n] of Object.entries(LANGS)) { const x = document.createElement('button'); x.className = 'btn tongue'; x.lang = l; x.setAttribute('aria-pressed', l === lang); x.innerHTML = `${flag(l)}<span>${n}</span>`; x.onclick = () => { close(); prefs.lang = l; save(); setLang(l); redraw(); $('#lang').focus(); }; b.append(x); } }, 'menu');
}
// Op een telefoon hoort Tops op het beginscherm: volledig scherm, eigen icoon. In de browser vragen we dat eerst.
// Wie via een link of code binnenkomt, of nog een potje open heeft, gaat gewoon door.
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), PHONE = APPLE || /Android/.test(navigator.userAgent);
const isApp = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);
let installer = null, inBrowser = demoMode, installed = false;
window.addEventListener('beforeinstallprompt', e => { if (!PHONE) return; e.preventDefault(); installer = e; if (screen === 'install') install(); });
window.addEventListener('appinstalled', () => { installed = true; installer = null; if (screen === 'install') install(); });
function install() {
  const inside = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly/.test(navigator.userAgent); // browser binnen een andere app kan niets op het beginscherm zetten
  const li = (t, icon = '') => `<li>${icon}<span>${T(t)}</span></li>`;
  const steps = inside ? li(APPLE ? 'Open deze site in Safari.' : 'Open deze site in Chrome.') : APPLE ? li('Tik op Deel. Niet te zien? Tik eerst op de drie puntjes.', ICON.share) + li('Kies Zet op beginscherm.', ICON.plus) + li('Open Tops vanaf je beginscherm.', mark()) : li('Tik rechtsboven op de drie puntjes.', ICON.dots) + li('Kies Toevoegen aan startscherm.', ICON.plus) + li('Open Tops vanaf je startscherm.', mark());
  show('install', `${wall()}<div class="page"><div class="brand">${mark()}<span>Tops</span>${LANG()}</div>
    <h1>${installed ? T('Tops staat erop') : T('Zet Tops op je telefoon')}</h1><p class="lead">${installed ? T('Open Tops vanaf je startscherm.') : T('Dan werkt het als echte app, op je hele scherm.')}</p>
    ${installed ? '' : installer ? `<button class="btn go" id="put">${T('Installeren')}</button>` : `<ol class="put">${steps}</ol>`}
    <div class="end"><button class="btn bare" id="stay">${T('Toch in de browser')}</button></div></div>`);
  on('#lang', () => pickLang(install));
  on('#put', async () => { const e = installer; installer = null; e.prompt(); await e.userChoice.catch(() => {}); if (screen === 'install') install(); });
  on('#stay', () => { inBrowser = true; home(); });
}
function home() {
  if (S?.placed) keepGame(false); unpin(); if (stale) { screen = 'home'; return location.reload(); }
  leave(); const old = games.last(), resume = !!old;
  if (PHONE && !inBrowser && !resume && !isApp()) return install();
  show('home', `${wall()}<div class="page"><div class="brand">${mark()}<span>Tops</span>${LANG()}</div>
    <h1>${T('Potje darten?')}</h1>
    <label class="field"><span>${T('Jouw naam')}</span><input type="text" id="name" maxlength="14" autocomplete="nickname" placeholder="${T('Naam')}" value="${esc(prefs.name)}"></label>
    ${resume ? `<button class="btn go" id="resume">${T('Speel verder')}</button>` : ''}
    <div class="modes wide">
      <button class="pick" data-mode="online">${PIC.online}<span><b>Online</b><small>${T('Met een vriend, ver weg')}</small></span></button>
      <button class="pick" data-mode="bot">${PIC.bot}<span><b>${T('Computer')}</b><small>${T('Kies niveau 1 tot 10')}</small></span></button>
      <button class="pick" data-mode="local">${PIC.local}<span><b>${T('Samen')}</b><small>${T('Twee spelers, één bord')}</small></span></button>
      <button class="pick" id="only">${PIC.cam}<span><b>${T('Alleen camera')}</b><small>${T('Dit toestel filmt, je telt op een ander')}</small></span></button>
    </div>
    <p class="lead end">${T('Gratis, zonder account.')}</p></div>`);
  $('#name').addEventListener('input', e => { prefs.name = e.target.value.trim(); save(); });
  on('#lang', () => pickLang(home));
  on('[data-mode]', e => setup(e.dataset.mode)); on('#only', () => camJoin('')); on('#resume', () => restore(old));
}
const myName = () => prefs.name;
// Zonder eigen naam: standaardnaam in de taal van dit toestel
const who = i => S.g.players[i].name || (S.mode === 'local' ? T('Speler {0}', i + 1) : i === S.me ? T('Jij') : S.mode === 'bot' ? T('Computer') : T('Vriend'));
const name = d => d.v ? label(d) : T('Mis');

function setup(mode) {
  show('setup', `<div class="page">${head(`${{ online: 'Online', bot: T('Computer'), local: T('Samen') }[mode]}`)}<div class="side">
    ${mode === 'bot' ? `<div class="level"><output id="avg"></output><p><b id="rank"></b><span id="ravg"></span></p><div class="slide"><button type="button" class="step" id="less" aria-label="${T('Lager')}">${ICON.minus}</button><input type="range" id="lvl" min="1" max="10" value="${prefs.bot}" aria-label="${T('Niveau van de computer')}"><button type="button" class="step" id="more" aria-label="${T('Hoger')}">${ICON.plus}</button></div></div>` : ''}
    ${mode === 'local' ? `<label class="field"><span>${T('Speler {0}', 2)}</span><input type="text" id="p2" maxlength="14" placeholder="${T('Naam')}"></label>` : ''}
    ${mode === 'online' ? `<button class="btn" id="join">${T('Ik heb een code')}</button>` : ''}
    </div><div class="opts wide">
    <div class="opt"><span>${T('Tellen')}</span>${seg('count', [['cam', T('Camera')], ['phone', T('Telefoon')], ['hand', T('Zelf')]])}</div><p class="note tip" id="tip"></p>
    <div class="opt"><span>${T('Punten')}</span>${seg('start', [[301, 301], [501, 501], [701, 701]], 1)}</div>
    <div class="opt"><span>Legs</span>${seg('legs', [[1, 1], [2, 2], [3, 3], [5, 5]], 1)}</div>
    <div class="opt"><span>${T('Laatste pijl')}</span>${seg('out', [['double', T('Dubbel')], ['straight', T('Alles')]])}</div>
    <div class="flips">${sound()}
    ${mode === 'online' ? flip('talk', T('Praten')) : ''}</div>
    </div><div class="end"><button class="btn go" id="go">${mode === 'online' ? T('Maak potje') : T('Start')}</button></div></div>`);
  wireSeg(); if (prefs.voice) voice.load().catch(() => {}); on('#back', home); on('#join', () => join(''));
  if (mode === 'bot') {
    const l = $('#lvl'), f = () => {
      const v = prefs.bot = +l.value, avg = LEVELS[v - 1]; save(); $('#avg').textContent = v; $('#rank').textContent = T(rank(avg)); $('#ravg').textContent = T('gooit {0} per beurt', avg);
      l.setAttribute('aria-valuetext', `${v}, ${$('#rank').textContent}`); $('#less').disabled = v <= 1; $('#more').disabled = v >= 10;
    };
    l.addEventListener('input', f); on('#less', () => { l.value = +l.value - 1; f(); }); on('#more', () => { l.value = +l.value + 1; f(); }); f();
  }
  on('#go', () => {
    const base = { start: prefs.start, legs: prefs.legs, out: prefs.out };
    if (mode === 'online') return hostGame(base);
    const other = mode === 'bot' ? '' : $('#p2').value.trim();
    S = { mode, id: makeCode(), me: 0, avg: LEVELS[prefs.bot - 1], g: newGame({ ...base, players: [{ name: myName() }, { name: other }] }) }; begin();
  });
}

/* ---------- Online ---------- */
const LINKTEXT = { open: 'Wacht op je vriend', connecting: 'Verbinden', missing: 'Nog niemand met deze code.', offline: 'Geen internet.', busy: 'Code is nog bezet.', blocked: 'Lukt niet op dit netwerk. Wissel tussen wifi en mobiel.', full: 'Dit potje is vol.', lost: 'Opnieuw verbinden', unsupported: 'Deze browser kan dit niet.' };
const inviteUrl = code => location.origin + location.pathname + (demoMode ? '?demo' : '') + '#' + code;
function openLink(code, host) {
  link?.close(true); linkState = ''; remote = null; remoteView = null;
  link = new Link({ code, host, on(type, d) {
    if (type === 'status') { linkState = d; if (d === 'live') hello(); onLink(); }
    else if (type === 'stream') { remote = d; if (screen === 'play') stage(true); }
    else if (type === 'message') onMessage(d);
  } });
  sendStream();
}
function hello() { link.send({ t: 'hello', name: myName() }); if (S?.g) link.send({ t: 'state', g: S.g }); sendView(); }
function sendView() { link?.send({ t: 'view', v: cam?.view() || null, cam: useCam() }); }
function sendStream() { if (!link) return; const v = cam?.stream?.getVideoTracks()[0]; const tr = [v, micTrack].filter(Boolean); link.setStream(tr.length ? new MediaStream(tr) : null); }
async function mic() { if (!prefs.talk || micTrack || demoMode) return; try { micTrack = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })).getAudioTracks()[0]; } catch { micTrack = null; } }
function push() { if (S?.mode === 'online') link?.send({ t: 'state', g: S.g }); keepGame(); }
function onMessage(m) {
  if (!S) return;
  if (m.t === 'hello' && S.g) { const i = 1 - S.me, n = String(m.name || '').slice(0, 14); if (S.me === 0 && S.g.players[i].name !== n) { S.g.players[i].name = n; S.g.rev++; } S.met = true; push(); onLink(); }
  if (m.t === 'state') {
    const g = readGame(m.g); if (!g) return;
    if (!S.g || g.rev > S.g.rev) { const first = !S.g; S.g = g; keepGame(); if (first) { S.met = true; onLink(); } if (screen === 'end') derive(g).winner < 0 ? play() : tally(); else if (screen === 'play') refresh(true); }
    else if (g.rev < S.g.rev) link.send({ t: 'state', g: S.g });
  }
  if (m.t === 'view') { remoteCam = !!m.cam; remoteView = Array.isArray(m.v) && m.v.length === 4 && m.v.every(n => Number.isFinite(n) && n > -3 && n < 4) && m.v[2] > .05 && m.v[3] > .05 ? m.v : null; if (screen === 'play') { stage(); fit(); } }
  if (m.t === 'bye') { linkState = 'gone'; onLink(); }
}
function onLink() {
  if (screen === 'lobby') lobbyText(); if (screen === 'join') { const n = $('#msg'); if (n) { n.hidden = false; n.textContent = T(LINKTEXT[linkState] || '') || T('Verbonden'); } if (S?.met && S.g) begin(); }
  if (screen === 'play') chips();
}
function hostGame(base) {
  const code = makeCode(); S = { mode: 'online', id: code, me: 0, code, g: newGame({ ...base, players: [{ name: myName() }, { name: '' }] }) }; openLink(code, true); lobby();
}
function lobby() {
  const code = S.code; keepGame(); pin();
  const url = inviteUrl(code), q = qrcode(0, 'M'); q.addData(url); q.make();
  show('lobby', `<div class="page">${head(T('Vriend uitnodigen'))}<p class="lead">${T('Stuur de link naar je vriend.')}</p>
    <div class="codebox" aria-label="Code ${code.split('').join(' ')}">${code}</div><div class="qr wide">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>
    <div class="end"><p class="note" id="msg" role="status"></p><button class="btn go" id="share">${T('Deel link')}</button><button class="btn" id="next">${T('Naar het bord')}</button></div></div>`);
  lobbyText(); on('#back', home); on('#next', begin);
  on('#share', async e => { try { if (navigator.share) await navigator.share({ title: 'Tops darts', text: T('Darten? Code {0}', code), url }); else { await navigator.clipboard.writeText(url); e.textContent = T('Gekopieerd'); } } catch { /* geannuleerd */ } });
}
function lobbyText() { const n = $('#msg'); if (!n) return; n.textContent = S?.met && linkState === 'live' ? T('{0} is er.', who(1)) : T(LINKTEXT[linkState] || '') || T('Verbinden'); if (S?.met) { $('#next').classList.add('go'); $('#share').classList.remove('go'); } }
function join(code) {
  leave(); show('join', `<form class="page" id="f">${head(T('Meedoen'))}
    <label class="field"><span>Code</span><input class="code" type="text" id="code" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(code)}"></label>
    <label class="field"><span>${T('Jouw naam')}</span><input type="text" id="name" maxlength="14" autocomplete="nickname" placeholder="${T('Naam')}" value="${esc(prefs.name)}"></label>
    <div class="opt"><span>${T('Tellen')}</span>${seg('count', [['cam', T('Camera')], ['phone', T('Telefoon')], ['hand', T('Zelf')]])}</div>
    <div class="flips">${flip('talk', T('Praten'))}</div>
    <div class="end"><p class="note" id="msg" role="status" hidden></p><button class="btn go">${T('Meedoen')}</button></div></form>`);
  wireSeg(); on('#back', () => { history.replaceState(null, '', location.pathname + location.search); home(); });
  $('#f').addEventListener('submit', e => {
    e.preventDefault(); const c = cleanCode($('#code').value), m = $('#msg'); m.hidden = false; prefs.name = $('#name').value.trim(); save();
    if (c.length !== 6) { m.textContent = T('De code is 6 tekens.'); return; }
    S = { mode: 'online', id: c, me: 1, code: c, g: null }; m.textContent = T('Verbinden'); openLink(c, false);
  });
}
function restore(o) {
  if (o.mode === 'online') { const g = readGame(o.g); if (!g) return home(); S = { ...o, g }; openLink(o.code, o.me === 0); if (!o.placed && !o.met) return lobby(); }
  else S = { ...o, avg: o.avg ?? oldLevel(o.level) };
  // S.back: net terug na herladen. Telde je met de hand, of is het potje klaar, dan meteen door; anders gaat de camera vanzelf weer aan.
  S.back = true; pin(); if (derive(S.g).winner >= 0) return play(); if (!o.placed || S.board) return begin();
  if (S.mode === 'online') mic().then(sendStream); play();
}
async function begin() {
  pin(); if (S.board ? S.board.kind !== 'phone' && S.back : false) return cameraScreen(play); if (S.board && S.back) return phoneScreen(play, home);
  if (prefs.count !== 'hand') return cameraScreen(play);
  if (S.mode === 'online') { await mic(); sendStream(); } play();
}

/* ---------- Camera ---------- */
function onCam(e) {
  if (e.type === 'lost') { cam.stop(); status = ''; if (screen === 'play') play(); return; }
  if (e.type === 'moved') { recalibrate(); return; }
  if (screen !== 'play') return;
  if (e.type === 'moving') { status = 'moving'; return chips(); }
  if (['ready', 'still', 'removed'].includes(e.type)) status = 'ready';
  if (e.type === 'dart') { status = 'ready'; autoDart(e); }
  if (e.type === 'cleared') {
    status = 'ready'; const s = derive(S.g), me = mine(s) && S.g.cur.length; if (!closing) queue = [];
    // Open vraag: wacht op het antwoord. Zijn er intussen alweer pijlen gegooid en weggehaald, dan telt de beste gok.
    if (me && unsure() >= 0 && !closing) { closing = true; refresh(); } else if (me) { const late = closing && queue.length; finishVisit(); if (late && S?.g && screen === 'play' && mine(derive(S.g)) && S.g.cur.length) finishVisit(); }
  }
  chips();
}
function recalibrate() {
  if (cam.finding) return; cam.finding = true; status = 'lost'; if (screen === 'play') chips(); let n = 0;
  const step = () => {
    if (!cam?.stream || screen !== 'play') { if (cam) cam.finding = false; return; }
    const c = cam.find(true); if (c > OK) { cam.finding = false; if (!cam.sure) return align(play, true, true); cam.setBoard(cam.found); saveBoard(); status = 'ready'; sendView(); fit(); chips(); return; }
    if (++n === 8) { status = 'gone'; chips(); } later(step, n < 8 ? 700 : 1500); // blijft zelf zoeken
  };
  later(step, 600);
}
const OK = FOUND; // minimale zekerheid van de bordherkenning
// Onthoud waar het bord zit: staat de camera na herladen nog stil, dan hoef je niets opnieuw in te stellen
function saveBoard() { const { videoWidth: w, videoHeight: h } = cam.video; if (!S || !cam.H || !w) return; S.board = { kind: cam === phone ? 'phone' : cam.demo ? 'demo' : 'cam', H: unit(cam.H, w, h), form: w / h, hard: cam.hard, device: cam.device, facing: cam.facing }; keepGame(); }
const noBoard = () => { if (S) { S.board = null; keepGame(); } };
async function aim(done) {
  const b = S?.back && S.board, v = cam.video; if (!b || Math.abs(v.videoWidth / v.videoHeight - b.form) > .02) return align(done, true);
  if (b.hard > 1) { await cam.setHard(b.hard); if (!cam || Math.abs(cam.hard - b.hard) > .05) return cam && align(done, true); }
  cam.setBoard(sized(b.H, v.videoWidth, v.videoHeight)); cam.paused = false; sendView(); done(); if (screen === 'play') recalibrate();
}
function cameraScreen(done) {
  const back = () => { stopTimers(); if (S?.g && derive(S.g).winner < 0 && (S.g.rev || S.mode === 'online') && S.met !== false) return play(); home(); };
  if (cam?.stream) return aim(done);
  const again = S?.back && S.board; if (!again && prefs.count === 'phone') return phoneScreen(done, back);
  show('camask', `<div class="page">${head(T('Zet je camera klaar'))}
    <p class="lead">${T('Schuin onder of naast het bord, 60 tot 120 cm ver. Zet hem vast, met genoeg licht.')}</p>
    <svg class="scheme wide" viewBox="0 0 320 150" aria-hidden="true"><path d="M20 10v130" stroke="var(--line)" stroke-width="4"/><path d="M26 28v72" stroke="var(--sky)" stroke-width="12"/><path d="M34 32 176 116M34 96 176 116" stroke="var(--ice)" stroke-width="2"/><path d="m172 100 14 28" stroke="var(--bone)" stroke-width="10"/><path d="M180 122v20" stroke="var(--line)" stroke-width="4"/><circle cx="288" cy="46" r="10" fill="var(--bone)"/><path d="M288 60v44l-10 36m10-36 10 36m-10-72-26-4" stroke="var(--bone)" stroke-width="7" fill="none"/></svg>
    <div class="end"><p class="note bad" id="msg" role="alert" hidden></p><button class="btn go" id="open">${T('Camera aan')}</button><button class="btn" id="hand">${T('Zelf tellen')}</button><button class="btn bare" id="demo">${T('Geen bord? Probeer de demo')}</button></div></div>`);
  on('#back', back); on('#hand', () => { noBoard(); done(); });
  const open = async d => {
    const b = $('#open'); b.disabled = true; b.textContent = T('Momentje');
    if (cam === phone) cam = null; if (!cam) { cam = new Camera(onCam); if (again && !d) { cam.device = again.device; cam.facing = again.facing || cam.facing; } }
    try { if (d) demo ||= new Demo(); await cam.open(d ? demo : null).catch(e => { if (!cam?.device) throw e; cam.device = null; return cam.open(null); }); if (S?.mode === 'online') { await mic(); sendStream(); } if (screen === 'camask') aim(done); }
    catch (e) {
      const m = $('#msg'); if (!m) return; m.hidden = false; b.disabled = false; b.textContent = T('Probeer opnieuw');
      m.textContent = camError(e);
    }
  };
  on('#open', () => open(false)); on('#demo', () => open(true)); if (demoMode || again) open(demoMode || again.kind === 'demo');
}

/* ---------- Telefoon als losse camera ---------- */
// Dit scherm toont de stand.
const camUrl = code => location.origin + location.pathname + (demoMode ? '?demo' : '') + '#cam-' + code;
function phoneScreen(done, back) {
  // Niet verbonden: altijd een nieuwe code. Alleen midden in een potje houdt een telefoon die al gekoppeld was zijn code, dan komt hij zelf terug.
  const busy = !!(S?.g?.visits.length || S?.g?.cur.length || (S?.back && S.board)), used = cleanCode(store.get('camcode', '')), keep = phone?.there || (busy && used.length === 6), code = keep ? phone?.code || used : makeCode();
  if (phone && phone.code !== code) { phone.quit(); phone = null; } if (!keep) store.del('camcode');
  phone ||= new RemoteCam(code, phoneChanged); phone.attach(onCam); cam = phone;
  const q = qrcode(0, 'M'); q.addData(camUrl(code)); q.make();
  show('phone', `<div class="page">${head(T('Telefoon als camera'))}
    <ol class="steps"><li>${T('Open Tops op je telefoon.')}</li><li>${T('Tik op Alleen camera.')}</li><li>${T('Vul deze code in.')}</li></ol>
    <div class="codebox" aria-label="Code ${code.split('').join(' ')}">${code}</div><div class="qr wide">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>
    <div class="end"><p class="note" id="msg" role="status"></p><button class="btn" id="hand">${T('Zelf tellen')}</button></div></div>`);
  phone.go = async () => { if (S?.mode === 'online') { await mic(); sendStream(); } if (screen === 'phone') aim(done); };
  on('#back', back); on('#hand', () => { phone.stop(); cam = null; noBoard(); done(); }); phoneChanged();
}
const CAMTEXT = { open: 'Wacht op je telefoon', connecting: 'Verbinden', live: 'Beeld komt eraan', missing: 'Geen scherm met deze code. Klopt de code?', offline: 'Geen internet.', busy: 'Tops staat al open in een ander tabblad.', blocked: 'Lukt niet op dit netwerk. Zet beide op dezelfde wifi.', full: 'Er is al een telefoon verbonden.', lost: 'Opnieuw verbinden', unsupported: 'Deze browser kan dit niet.' };
function phoneChanged() {
  if (!phone) return; const m = $('#msg'); if (phone.there) store.set('camcode', phone.code); // gekoppeld geweest
  if (screen === 'phone' && m) { m.textContent = T(CAMTEXT[phone.state] || 'Verbinden'); if (phone.there && phone.go) { const g = phone.go; phone.go = null; g(); } }
  if (screen === 'play' && cam === phone) { if (!phone.there) status = 'phone'; else if (status === 'phone') { status = 'ready'; if (cam.H) stage(true); sendStream(); } fit(); chips(); }
}
// Deze telefoon filmt alleen. Code invullen, camera aan, in de houder zetten; de rest gaat op het andere scherm.
function camJoin(code) {
  leave(); show('camjoin', `<form class="page" id="f">${head(T('Alleen camera'))}
    <ol class="steps"><li>${T('Open Tops op je laptop of tablet.')}</li><li>${T('Kies een spel en zet Tellen op Telefoon.')}</li><li>${T('Vul hier de code van dat scherm in.')}</li></ol>
    <label class="field"><span>Code</span><input class="code" type="text" id="code" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(code)}"></label>
    <div class="end"><p class="note bad" id="msg" role="alert" hidden></p><button class="btn go" id="open">${T('Camera aan')}</button></div></form>`);
  on('#back', () => { film(null); home(); });
  $('#f').addEventListener('submit', async e => {
    e.preventDefault(); const c = cleanCode($('#code').value), m = $('#msg'), b = $('#open'); if (c.length !== 6) { m.hidden = false; m.textContent = T('De code is 6 tekens.'); return; }
    b.disabled = true; m.hidden = true; const own = new Camera(ev => { if (ev.type === 'lost') return camJoin(c); sender?.event(ev); }); if (demoMode) demo ||= new Demo();
    try { await own.open(demoMode ? demo : null); } catch (x) { b.disabled = false; m.hidden = false; m.textContent = camError(x); return; }
    if (screen !== 'camjoin') return own.stop(); cam = own; sender = new CamSender(c, own, camState); film(c); filming();
  });
}
// Herladen op de telefoon in de houder: camera gaat vanzelf weer aan en zoekt hetzelfde scherm
function film(c) { try { if (c) sessionStorage.setItem('tops.film', c); else sessionStorage.removeItem('tops.film'); } catch { /* mag */ } if (c) history.replaceState(history.state, '', location.pathname + location.search + '#cam-' + c); }
function filming() {
  show('filming', `<div class="setup"><div class="stage" id="st"><div class="bar">${BACK()}</div>${cam.lens ? ZOOM() : ''}</div><div class="tray"><h2 id="t" role="status"></h2><p class="lead" id="p"></p></div></div>`);
  $('#st').prepend(cam.video); cam.video.play().catch(() => {}); const lay = () => { if (screen === 'filming' && cam) place(cam.video, $('#st'), [.5, .5, 1, 1], 0, 44); }; cam.video.onresize = lay; window.addEventListener('resize', lay); lay(); if (cam.lens) zoomer($('#st'), done => { if (done) { cam.look = { z: cam.hard, x: .5, y: .5 }; if (cam.H) { cam.H = null; cam.tracker.H = null; sender?.event({ type: 'moved' }); } } });
  on('#back', () => { film(null); home(); }); camState(sender.state); keepAwake();
}
function camState(st) {
  if (screen !== 'filming') return; const ok = st === 'live';
  $('#t').textContent = ok ? T('Verbonden') : T(CAMTEXT[st === 'open' ? 'connecting' : st] || 'Verbinden');
  $('#p').textContent = ok ? T('Zet je telefoon in de houder, hele bord in beeld. De rest doe je op je andere scherm.') : T('Laat Tops open. Hij blijft het proberen.');
}
const camError = e => e.name === 'NotAllowedError' ? T('Camera is geblokkeerd. Sta hem toe in je browser.') : e.name === 'NotFoundError' ? T('Geen camera gevonden.') : e.name === 'NoSupport' ? T('Open de site in Safari of Chrome.') : T('Camera start niet. Sluit andere apps.');

// Zoomen op het camerabeeld: knijpen, scrollen of de knoppen; slepen schuift. change(true) = klaar met bewegen
const ZOOM = () => `<div class="zoom" role="group" aria-label="${T('Zoom')}"><button class="icon" data-z="-1" aria-label="${T('Uitzoomen')}">${ICON.minus}</button><output>1×</output><button class="icon" data-z="1" aria-label="${T('Inzoomen')}">${ICON.plus}</button></div>`;
function zoomer(st, change, busy = () => false) {
  const el = $('.zoom', st), out = $('output', el), at = new Map(); let gap = 0, from = 1, wait = 0;
  const show = () => { out.textContent = (Math.round(cam.look.z * 10) / 10).toLocaleString(lang) + '×'; $('[data-z="-1"]', el).disabled = cam.look.z <= 1.01; $('[data-z="1"]', el).disabled = cam.look.z >= 7.99; };
  const set = z => { cam.look.z = Math.min(8, Math.max(1, z)); if (cam.look.z < 1.02) cam.look = { z: 1, x: .5, y: .5 }; show(); change(false); clearTimeout(wait); wait = setTimeout(async () => { if (!st.isConnected || !cam) return; await cam.setHard(busy() === 'ring' ? cam.hard : cam.look.z); if (st.isConnected && cam) change(true); }, 220); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b) set(cam.look.z * (b.dataset.z > 0 ? 1.4 : 1 / 1.4)); });
  st.addEventListener('wheel', e => { if (busy() === true) return; e.preventDefault(); set(cam.look.z * Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .003))); }, { passive: false });
  const dist = () => { const [a, b] = [...at.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; at.set(e.pointerId, [e.clientX, e.clientY]); if (at.size === 2) { gap = dist(); from = cam.look.z; } });
  window.addEventListener('pointermove', function move(e) {
    if (!st.isConnected) return window.removeEventListener('pointermove', move); const p = at.get(e.pointerId); if (!p || busy() === true) return; at.set(e.pointerId, [e.clientX, e.clientY]);
    if (at.size === 2) return set(from * dist() / Math.max(20, gap)); if (at.size > 2 || busy() === 'grip') return;
    const [x, y, k] = cam.area(); if (k > .99) return; const s = +(/scale\(([\d.]+)/.exec(cam.video.style.transform) || [0, 1])[1]; cam.look.x = x - (e.clientX - p[0]) / s / cam.video.videoWidth; cam.look.y = y - (e.clientY - p[1]) / s / cam.video.videoHeight; [cam.look.x, cam.look.y] = cam.area(); set(cam.look.z);
  });
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, function up(e) { if (!st.isConnected) return window.removeEventListener(n, up); at.delete(e.pointerId); });
  show(); return { el, many: () => at.size > 1 };
}
// auto: zodra het bord twee keer op dezelfde plek is gevonden, begint het spel vanzelf
function align(done, auto = false, again = false) { // again: vanuit het spel, terug houdt de oude stand
  stopTimers(); cam.paused = true; let H = auto ? null : cam.H, manual = false, tap = false, tries = 0, drag = -1, P, last = null, zoom; const hard0 = cam.hard;
  const mm = [[0, 170], [170, 0], [0, -170], [-170, 0]], names = [20, 6, 3, 11];
  show('camset', `<div class="setup"><div class="stage" id="st"><svg class="over"></svg><div class="bar">${BACK()}</div>${ZOOM()}</div><div class="tray"><h2 id="t" role="status"></h2><p class="lead" id="p"></p><div class="pair" id="yes" hidden><button class="btn go" id="ok">${T('Ja')}</button><button class="btn" id="no">${T('Nee')}</button></div><div class="pair" id="more"><button class="btn" id="hand">${T('Zelf richten')}</button><button class="btn" id="skip">${T('Zelf tellen')}</button></div></div></div>`);
  const st = $('#st'), svg = $('.over'); st.prepend(cam.video); cam.video.play().catch(() => {});
  // Stappen: bord zoeken, dan "Klopt de 20?". Kon de app de cijfers niet lezen of zeg je nee, dan tik je zelf op de 20.
  const text = () => {
    $('#yes').hidden = !H || tap; $('#more').hidden = !!H && !tap && !manual; $('#hand').hidden = manual; if (zoom) zoom.el.hidden = !!H && !manual;
    $('#t').textContent = !H ? T('Bord zoeken') : tap ? T('Tik op de 20') : manual ? T('Zet de ring op het bord') : T('Klopt de 20?');
    $('#p').textContent = !H ? (tries > 6 ? T('Niet gevonden. Zoom in op het bord of doe een lamp aan.') : T('Hele bord in beeld.')) : tap ? T('Tik in beeld op het vak van de 20.') : manual ? T('Sleep de punten naar de rand, 20 op 20.') : T('Het blauwe vak moet op de 20 liggen.') + ' ' + advice();
  };
  // Wat er beter kan aan de plek van de camera
  const advice = () => {
    const c = project(H, 0, 0), rim = Array.from({ length: 24 }, (_, i) => { const p = project(H, Math.sin(i * Math.PI / 12) * 170, Math.cos(i * Math.PI / 12) * 170); return Math.hypot(p[0] - c[0], p[1] - c[1]); }), hi = Math.max(...rim), lo = Math.min(...rim);
    return hi < cam.video.videoWidth * .07 ? T('Tip: zet hem dichterbij.') : lo / hi > .93 ? T('Tip: zet hem schuiner, dan ziet hij de punt.') : '';
  };
  const draw = () => {
    const V = cam.video, b = H && !manual && bounds(H, 235), W = V.videoWidth || 16, L = V.videoHeight || 9; // hele beeld, en zodra het bord er is: het hele bord
    P = place(V, st, b ? [(b.x0 + b.x1) / 2 / W, (b.y0 + b.y1) / 2 / L, (b.x1 - b.x0) / W, (b.y1 - b.y0) / L] : cam.area(), 0, manual ? 0 : 44); if (!H) { svg.innerHTML = ''; return; }
    const q = (x, y) => { const [u, v] = project(H, x, y); return [u * P.s + P.x, v * P.s + P.y]; };
    const ring = (r, c) => `<polygon class="ring ${c}" points="${Array.from({ length: 60 }, (_, i) => q(Math.sin(i * Math.PI / 30) * r, Math.cos(i * Math.PI / 30) * r).map(n => n.toFixed(1)).join()).join(' ')}"/>`;
    // Vak van de 20 als vlak, zodat je in een oogopslag ziet of hij goed staat
    const edge = (r, a, b) => Array.from({ length: 7 }, (_, i) => { const t = (a + (b - a) * i / 6) * Math.PI / 180; return q(Math.sin(t) * r, Math.cos(t) * r).map(n => n.toFixed(1)).join(); }).join(' ');
    svg.innerHTML = (tap ? '' : `<polygon class="twenty" points="${edge(224, -9, 9)} ${edge(16, 9, -9)}"/>`) + ring(170, 'main') + (manual ? ring(162, '') + ring(107, '') + ring(99, '') + ring(15.9, '') : '')
      + mm.map(([x, y], i) => { const a = q(x, y), t = q(x * 1.24, y * 1.24); return (!manual ? '' : `<text class="${i ? '' : 'big'}" x="${t[0]}" y="${t[1] + 7}">${names[i]}</text>`) + (manual ? `<circle class="grip" cx="${a[0]}" cy="${a[1]}" r="10"/><circle class="hit" data-i="${i}" cx="${a[0]}" cy="${a[1]}" r="26"/>` : ''); }).join('');
  };
  const same = (a, b) => mm.every(q => { const [u, v] = project(a, ...q), [x, y] = project(b, ...q); return Math.hypot(u - x, v - y) < cam.video.videoWidth * .012; });
  const look = () => {
    if (screen !== 'camset' || manual) return;
    const ok = cam.find() > OK; tries++;
    if (ok && last && same(last, cam.found)) { H = cam.found; text(); draw(); if (cam.sure) later(use, 4000); return; } // cijfers niet gelezen: dan wacht hij op Ja
    last = ok ? cam.found : null; text(); later(look, ok ? 250 : 600);
  };
  const pts = () => mm.map(p => project(H, ...p));
  svg.addEventListener('click', e => { if (tap && H) { // dichtstbijzijnde vak met de kleur van de 20
      const b = st.getBoundingClientRect(), [x, y] = unproject(H, (e.clientX - b.left - P.x) / P.s, (e.clientY - b.top - P.y) / P.s); if (Math.hypot(x, y) < 20) return;
      const step = manual ? 1 : 2; H = turn(H, Math.round(Math.atan2(x, y) / (Math.PI / 10) / step) * step); tap = false; text(); draw(); } });
  svg.addEventListener('pointerdown', e => { const i = e.target.dataset.i; if (i === undefined || tap || zoom.many()) return; drag = +i; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (drag < 0) return; const b = st.getBoundingClientRect(), q = pts(); q[drag] = [(e.clientX - b.left - P.x) / P.s, (e.clientY - b.top - P.y) / P.s]; const G = fromPoints(mm, q); if (G) { H = G; draw(); } });
  for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { drag = -1; });
  on('#hand', () => { stopTimers(); manual = true; tap = false; if (!H) { const { videoWidth: w, videoHeight: h } = cam.video, [x, y, k] = cam.area(), r = Math.min(w, h) * .33 * k; H = [r, 0, w * x, 0, -r, h * y, 0, 0]; } text(); draw(); });
  on('#no', () => { stopTimers(); tap = true; text(); draw(); });
  const out = () => { stopTimers(); cam.paused = false; sendView(); done(); };
  const use = () => { if (screen !== 'camset' || !H) return; cam.setBoard(H); saveBoard(); status = ''; out(); };
  on('#ok', use); on('#back', () => { if (cam.H && (again || !auto)) { cam.setHard(hard0); return out(); } cam.stop(); sendStream(); S?.g?.rev || S?.mode === 'online' ? out() : home(); }); on('#skip', () => { noBoard(); cam.stop(); sendStream(); out(); });
  // Andere zoom: opnieuw zoeken in het nieuwe beeld. Bij zelf richten blijft de ring staan.
  zoom = zoomer(st, done => { if (screen !== 'camset') return; if (manual) return draw(); if (H) return; last = null; draw(); if (done) { tries = 0; stopTimers(); text(); later(look, 200); } }, () => H && !manual ? true : drag >= 0 ? 'grip' : manual ? 'ring' : false);
  text(); draw(); if (!manual) later(look, 250);
}

/* ---------- Wedstrijd ---------- */
const mine = s => S.mode === 'local' || s.turn === S.me;
const WIDE = matchMedia('(min-width: 700px) and (min-height: 481px) and (min-aspect-ratio: 9/10)');
WIDE.addEventListener('change', () => { if (screen === 'play' && !$('.sheet')) play(); });
// Op smal scherm lopen de buitenste vakken door tot buiten beeld
const beds = (e = WIDE.matches ? 1 : 1.5) => [0, 1, 2].map(i => { const d = Math.PI / 180, a = (i - 1) * 15.6 * d; return { a, d: arc(468, 520, a - 7.8 * d * (i === 0 ? e : 1), a + 7.8 * d * (i === 2 ? e : 1)), x: 195 + Math.sin(a) * 494, y: -438 + Math.cos(a) * 494 }; });
function arc(r0, r1, a, b) { const p = (r, t) => `${(195 + Math.sin(t) * r).toFixed(1)} ${(-438 + Math.cos(t) * r).toFixed(1)}`; return `M${p(r1, a)}A${r1} ${r1} 0 0 0 ${p(r1, b)}L${p(r0, b)}A${r0} ${r0} 0 0 1 ${p(r0, a)}Z`; }

function play() {
  stopTimers(); if (!S?.g) return home(); if (derive(S.g).winner >= 0) return ended();
  if (cam) cam.paused = false; keepAwake(); winSeen = -1; shownTurn = -1;
  const hand = S.hand = !useCam(); S.back = false; S.placed = true; keepGame(); pin();
  // Overgestapt op zelf invoeren: volle beurt telt, halve beurt voer je opnieuw als totaal in
  if (hand && S.g.cur.length && mine(derive(S.g))) { if (derive(S.g).cur.full) endVisit(S.g); else { S.g.cur = []; S.g.rev++; } wipe(); closing = false; push(); if (derive(S.g).winner >= 0) return ended(); }
  const bar = `<div class="bar">${BACK()}<span class="chip" id="chip" role="status"></span><button class="icon" id="camb" aria-label="${hand ? T('Camera gebruiken') : T('Bord opnieuw zoeken')}">${ICON.cam}</button><button class="icon" id="menu" aria-label="Menu">${ICON.menu}</button></div>`;
  if (hand) show('play', `<div class="match hand">${bar}<section class="low"><div class="board" id="tv"></div></section><section class="desk"><div id="stage"></div><div id="call"></div></section></div>`);
  else {
    show('play', `<div class="match"><section class="top"><div id="stage"></div>${bar}<div id="call"></div><svg class="beds" viewBox="0 0 390 84" role="group" aria-label="${T('Pijlen van deze beurt')}"><path class="fill" id="under"/></svg></section>
    <section class="low"><div class="board" id="tv"></div><div class="acts"><button class="btn" id="undo">${T('Herstel')}</button><button class="btn" id="miss">${T('Mis')}</button><button class="btn go" id="next">${T('Klaar')}</button></div><div class="acts ask" id="ask" role="group" hidden></div></section></div>`);
    $('#under').setAttribute('d', `M-300 88L-300 36L${(195 - 520 * Math.sin(.44)).toFixed(1)} ${(-438 + 520 * Math.cos(.44)).toFixed(1)}A520 520 0 0 0 ${(195 + 520 * Math.sin(.44)).toFixed(1)} ${(-438 + 520 * Math.cos(.44)).toFixed(1)}L690 36V88Z`);
    $('.beds').insertAdjacentHTML('beforeend', beds().map((b, i) => `<g class="bed" data-i="${i}" role="button" tabindex="0"><path d="${b.d}"/><text transform="translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${(-b.a * 57.3).toFixed(1)})">${i + 1}</text></g>`).join(''));
  }
  on('.bed', e => fixDart(+e.dataset.i)); on('.bed', (e, k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); fixDart(+e.dataset.i); } }, 'keydown');
  on('#undo', takeBack); on('#back', home);
  on('#miss', () => manualDart(MISS)); on('#next', () => { if (mine(derive(S.g))) finishVisit(); });
  on('#camb', () => cam?.stream ? align(play, true, true) : cameraScreen(play)); on('#menu', menu);
  refresh(true);
}
function takeBack() { if (canUndo() && undo(S.g, t => S.mode === 'local' || t === S.me)) { stopTimers(); wipe(); closing = false; queue = []; push(); refresh(true); } }
// Online mag je de pijlen van de ander niet weghalen
const canUndo = () => { const g = S.g, s = derive(g); return mine(s) ? g.cur.length + g.visits.length > 0 : g.visits.length > 0 && (S.mode === 'bot' || !g.cur.length); };
// De ander gooit en er is geen beeld: naam, pijlen en totaal groot in beeld
function otherPanel(s) {
  const c = S.g.cur, tiles = S.mode === 'bot' || remoteCam;
  return `<div class="other"><b>${esc(T('{0} gooit', who(s.turn)))}</b>${tiles ? `<div class="got">${[0, 1, 2].map(i => `<span class="${c[i] ? 'in' : ''}">${c[i] ? name(c[i]) : ''}</span>`).join('')}</div><output>${s.cur.bust ? T('Te veel') : s.cur.won ? T('Uit!') : s.cur.sum}</output>` : ''}</div>`;
}
// Eigen camera, camera van de ander, paneel van de ander of toetsen
let stageKind = '', shownTurn = -1;
function stage(force) {
  const s = derive(S.g), me = mine(s), kind = me ? (S.hand ? 'pad' : 'cam') : remote ? 'remote' : 'other';
  const box = $('#stage'); if (!box) return;
  if (kind === 'other') { box.innerHTML = otherPanel(s); stageKind = kind; return; }
  if (kind === stageKind && !force) return; stageKind = kind;
  if (kind === 'pad') { box.innerHTML = ''; box.append(calc()); return; }
  box.innerHTML = '<div class="stage"><svg class="over marks" aria-hidden="true"></svg></div>'; const st = $('.stage', box);
  if (kind === 'cam') { st.prepend(cam.video); cam.video.play().catch(() => {}); if (demo && cam.demo) st.addEventListener('pointerdown', e => { const b = st.getBoundingClientRect(), P = st._p; demo.throwPx((e.clientX - b.left - P.x) / P.s, (e.clientY - b.top - P.y) / P.s); }); }
  else { const v = rv(); st.prepend(v); v.play().catch(() => {}); }
  fit();
}
let rvEl; function rv() { rvEl ||= Object.assign(document.createElement('video'), { playsInline: true, autoplay: true }); rvEl.setAttribute('playsinline', ''); if (rvEl.srcObject !== remote) { rvEl.srcObject = remote; rvEl.onresize = rvEl.onloadedmetadata = fit; } return rvEl; }
function fit() { const st = $('#stage .stage'), v = st && $('video', st); if (v) st._p = place(v, st, v === rvEl ? remoteView : cam?.view(), S.hand ? 0 : ($('.beds')?.getBoundingClientRect().height || 0) * .64, S.hand ? 0 : 44); marks(); photo(); }
window.addEventListener('resize', () => { if (screen === 'play') fit(); });
// Op het levende beeld: waar de 20 zit, en bij elke gevonden pijl wat de app telt
function marks() {
  const e = $('#stage .marks'), P = $('#stage .stage')?._p; if (!e) return; if (!P || !cam?.H || !mine(derive(S.g)) || stageKind !== 'cam') { e.innerHTML = ''; return; }
  const at = (x, y) => { const [u, v] = project(cam.H, x, y); return [u * P.s + P.x, v * P.s + P.y]; }, t = at(0, 197), used = [];
  e.innerHTML = `<text class="n20" x="${t[0].toFixed(1)}" y="${(t[1] + 6).toFixed(1)}">20</text>` + S.g.cur.map((d, i) => {
    if (!spots[i]) return ''; const [x, y] = at(...spots[i]), txt = name(d), w = 14 + txt.length * 11; let lx = x + (x > e.clientWidth / 2 ? -1 : 1) * (w / 2 + 18), ly = y; while (used.some(q => Math.abs(q[1] - ly) < 27 && Math.abs(q[0] - lx) < 70)) ly += 28; used.push([lx, ly]);
    return `<g class="${doubt[i] ? 'doubt' : ''}"><path d="M${x} ${y}L${lx} ${ly}"/><circle cx="${x}" cy="${y}" r="5"/><rect x="${lx - w / 2}" y="${ly - 13}" width="${w}" height="26"/><text x="${lx}" y="${ly + 7}">${txt}</text></g>`;
  }).join('');
}
// Bij een vraag: stilstaande foto, ingezoomd op die ene pijl, de rest donker
function photo() {
  const box = $('#stage'), i = S?.g && !S.hand && mine(derive(S.g)) ? unsure() : -1, s = shots[i]; let c = $('.shot', box); if (!s) { c?.remove(); return; }
  if (!c) { c = document.createElement('canvas'); c.className = 'shot'; box.append(c); } c.setAttribute('role', 'img'); c.setAttribute('aria-label', T('Foto van pijl {0}', i + 1));
  const W = box.clientWidth, H = box.clientHeight, r = devicePixelRatio || 1, low = ($('.beds')?.getBoundingClientRect().height || 0) * .64, top = 48; c.width = W * r; c.height = H * r;
  const x = c.getContext('2d'), [a, b] = s.tip, [p, q] = s.tail, len = Math.hypot(p - a, q - b), k = Math.min(W, H - low - top) / Math.max(len + 75 * s.mm, 105 * s.mm), X = u => (u - (a * .6 + p * .4)) * k + W / 2, Y = v => (v - (b * .6 + q * .4)) * k + top + (H - low - top) / 2;
  x.scale(r, r); const css = getComputedStyle(document.documentElement), tint = v => css.getPropertyValue(v).trim(); x.fillStyle = tint('--ink'); x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(s.c, X(0), Y(0), s.c.width * k, s.c.height * k);
  const rad = 24 * s.mm * k, hole = new Path2D(), g = Math.atan2(Y(q) - Y(b), X(p) - X(a)); hole.rect(0, 0, W, H); hole.moveTo(X(a) + Math.cos(g + Math.PI / 2) * rad, Y(b) + Math.sin(g + Math.PI / 2) * rad); hole.arc(X(a), Y(b), rad, g + Math.PI / 2, g - Math.PI / 2); hole.arc(X(p), Y(q), rad, g - Math.PI / 2, g + Math.PI / 2); hole.closePath();
  x.fillStyle = tint('--shade'); x.globalAlpha = .72; x.fill(hole, 'evenodd'); x.globalAlpha = 1;
  x.lineWidth = 3; x.strokeStyle = tint('--warn'); x.beginPath(); x.arc(X(a), Y(b), Math.max(11, 7 * s.mm * k), 0, 7); x.stroke();
}

function chips() {
  const c = $('#chip'); if (!c) return; const s = derive(S.g), me = mine(s); let t, k = '';
  if (S.mode === 'online' && linkState !== 'live') { t = linkState === 'gone' ? T('Vriend is weg') : linkState === 'lost' ? T('Opnieuw verbinden') : T('Wacht op je vriend'); k = 'wait'; }
  else if (!me) { t = T('{0} gooit', who(s.turn)); k = remote ? 'wait' : 'dup'; }
  else if (S.hand) t = S.mode === 'local' ? T('{0} gooit', who(s.turn)) : T('Jij gooit');
  else if (status === 'phone') { t = T('Telefoon kwijt'); k = 'wait'; } else if (status === 'lost') { t = T('Bord zoeken'); k = 'wait'; } else if (status === 'gone') { t = T('Bord kwijt'); k = 'wait'; }
  else if (unsure() >= 0) { t = T('Wat was pijl {0}?', unsure() + 1); k = 'ask'; } else if (s.cur.full) t = T('Pak je pijlen'); else if (status === 'moving') { t = T('Even stil'); k = 'wait'; } else if (status === 'ready') { t = demo && cam.demo ? T('Tik om te gooien') : S.mode === 'local' ? T('{0} gooit', who(s.turn)) : T('Jij gooit'); k = 'set'; } else { t = T('Momentje'); k = 'wait'; }
  c.textContent = t; c.className = 'chip ' + k; marks(); photo();
}
function refresh(force) {
  if (screen !== 'play') return; callOut(); const g = S.g, s = derive(g); if (s.winner >= 0) return ended();
  if (s.pl.some(p => p.rem <= 170)) { // muziek en winzin klaarzetten
    if (prefs.party) prepare($('.tube', tunes())).catch(() => {});
    s.pl.forEach((p, i) => { if (p.rem <= 170 && p.legs + 1 >= g.legs) wins(matchCall(g, i, S.mode === 'bot'), g); });
  }
  const me = mine(s), hint = r => { const t = routeText(r, s.left || 3, g.out); return t ? t.join('  ') : ''; };
  $('#tv').innerHTML = `<div class="head"><span>${g.legs > 1 ? T('Leg {1}, tot {0}', g.legs, s.leg) : g.start}</span><span>Legs</span><span>${T('Nog')}</span></div>` + g.players.map((p, i) => {
    const q = s.pl[i], now = i === s.turn, avg = T('Gemiddeld {0}', q.avg.toFixed(1));
    // Aan de beurt: hoe je uitgooit of wat er ligt. Anders: wat hij net gooide, met de losse pijlen.
    const sub = now ? (!s.cur.full ? hint(s.cur.rem) || (g.cur.length ? T('Gooide {0}', s.cur.sum) : avg) : s.cur.bust ? T('Te veel') : T('Gooide {0}', s.cur.sum)) : q.last === null ? avg : q.hits.some(d => d.t) ? '' : q.hits.map(name).join('  ');
    return `<div class="row ${now ? 'on' : ''}"${now ? ' aria-current="true"' : ''}><div class="who">${now ? `<em>${T('Gooit nu')}</em>` : ''}<b>${esc(who(i))}</b>${!now && q.last !== null ? `<strong>${q.bust ? T('Te veel') : T('Gooide {0}', q.last)}</strong>` : ''}${sub ? `<small>${sub}</small>` : ''}</div><div class="legs">${q.legs}</div><div class="rem">${now ? s.cur.rem : q.rem}</div></div>`;
  }).join('');
  app.querySelectorAll('.bed').forEach((b, i) => { const d = g.cur[i]; b.setAttribute('class', `bed ${d ? 'in' : i === g.cur.length && !s.cur.full ? 'next' : ''} ${d && doubt[i] ? 'doubt' : ''}`); $('text', b).textContent = d ? name(d) : i + 1; b.setAttribute('aria-label', d ? T('Pijl {0}: {1}, wijzigen', i + 1, name(d)) : T('Pijl {0} invoeren', i + 1)); });
  if (!S.hand) { $('#undo').disabled = !canUndo(); $('#next').disabled = !me; $('#miss').disabled = !me || s.cur.full; }
  const call = $('#call'), key = s.cur.full && (me ? unsure() < 0 : remote) ? `${g.visits.length}:${s.cur.sum}:${s.cur.bust}` : '';
  if (call.dataset.k !== key) {
    call.dataset.k = key;
    call.innerHTML = !key ? '' : s.cur.bust ? `<div class="call bust"><b>${T('Te veel')}</b></div>` : s.cur.won ? `<div class="call win"><b>${T('Uit!')}</b></div>` : `<div class="call"><b>${s.cur.sum}</b></div>`;
    if (key) announce(s.cur.bust ? T('Te veel') : s.cur.won ? T('Uit') : T('{0} gegooid', s.cur.sum));
  }
  // Bij elke wissel groot in beeld: wie er gooit en wat de ander net gooide
  if (!S.hand && (me || remote) && shownTurn !== s.turn && !g.cur.length) {
    const o = (s.turn + 1) % g.players.length, q = s.pl[o];
    call.innerHTML = `<div class="call turn"><b>${me && S.mode !== 'local' ? T('Jij gooit') : esc(T('{0} gooit', who(s.turn)))}</b>${q.last === null ? '' : `<span>${esc(q.bust ? T('{0} gooide te veel', who(o)) : T('{0} gooide {1}', who(o), q.last))}</span>`}</div>`;
    const c = call.firstChild; setTimeout(() => c.remove(), 2400);
  }
  shownTurn = s.turn; stage(force); ask(); chips();
  if (S.mode === 'bot' && !me) botTurn();
}
// Camera twijfelt: drie waarschijnlijkste vakken in plaats van de gewone knoppen. Doorgooien mag, de vraag blijft staan.
const unsure = () => S.g.cur.findIndex((_, i) => doubt[i]);
function ask() {
  const e = $('#ask'); if (!e) return; const i = mine(derive(S.g)) ? unsure() : -1; e.hidden = i < 0; $('#undo').parentElement.hidden = i >= 0;
  const key = i < 0 ? '' : `${i}:${doubt[i].map(name)}`; if (e.dataset.k === key) return; e.dataset.k = key; if (i < 0) return;
  e.setAttribute('aria-label', T('Wat was pijl {0}?', i + 1));
  e.innerHTML = doubt[i].map((d, k) => `<button class="btn" data-k="${k}" aria-label="${T('Pijl {0}: {1}', i + 1, name(d))}">${name(d)}</button>`).join('') + `<button class="btn bare" data-k="x">${T('Anders')}</button>`;
  e.onclick = x => { const b = x.target.closest('[data-k]'); if (!b || b === e) return; if (b.dataset.k === 'x') fixDart(i); else settle(i, doubt[i][b.dataset.k]); };
}
// Antwoord op de vraag. Waren de pijlen er al uit, dan is de beurt daarna klaar.
function settle(i, d) {
  if (!setDart(S.g, i, d)) return; doubt[i] = false; for (const k in doubt) if (k >= S.g.cur.length) delete doubt[k];
  if (unsure() < 0) { if (closing) return finishVisit(); queue.splice(0).forEach(autoDart); } changed();
}
// Rekenmachine: totaal van de beurt
function calc() {
  let v = ''; const e = document.createElement('div'); e.className = 'calc';
  e.innerHTML = `<div class="entry"><button class="btn" data-k="undo">${T('Herstel')}</button><output aria-live="polite">0</output><p role="alert"></p></div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del" aria-label="${T('Wis cijfer')}">${ICON.del}</button><button data-k="0">0</button><button data-k="ok" class="ok">OK</button></div>`;
  const out = $('output', e), err = $('p', e), draw = () => { out.textContent = v || '0'; out.classList.toggle('empty', !v); }; draw(); $('[data-k=undo]', e).disabled = !canUndo();
  const enter = used => {
    const n = +v, s = derive(S.g), rem = s.pl[s.turn].rem, bad = totalError(S.g, n); if (bad) { err.textContent = T(...bad); v = ''; draw(); return; }
    if (n === rem && !used && s.pl[s.turn].legs + 1 < S.g.legs) { const min = [1, 2, 3].find(k => route(rem, k, S.g.out)); if (min < 3) return sheet(T('Uit met welke pijl?'), (b, close) => { const r = document.createElement('div'); r.className = 'seg num'; for (let k = min; k <= 3; k++) { const x = document.createElement('button'); x.textContent = k; x.onclick = () => { close(); enter(k); }; r.append(x); } b.append(r); }, 'menu'); }
    const bust = n > rem || (S.g.out === 'double' && rem - n === 1);
    addTotal(S.g, n, used || 3); announce(bust ? T('Te veel') : T('{0} gegooid', n)); push(); refresh(true);
    if (bust && screen === 'play') { const c = $('#call'); c.innerHTML = `<div class="call bust"><b>${T('Te veel')}</b></div>`; setTimeout(() => { if (c.isConnected && $('.bust', c)) c.innerHTML = ''; }, 1200); }
  };
  const press = k => { err.textContent = ''; if (k === 'undo') return takeBack(); if (k === 'ok') return enter(); if (k === 'del') v = v.slice(0, -1); else if (v.length < 3) v = String(+(v + k)); draw(); };
  e.addEventListener('click', x => { const b = x.target.closest('[data-k]'); if (b) press(b.dataset.k); }); e.press = press; return e;
}
document.addEventListener('keydown', e => { const c = $('.calc'); if (!c || $('.sheet') || e.metaKey || e.ctrlKey) return; const k = /^\d$/.test(e.key) ? e.key : { Backspace: 'del', Enter: 'ok' }[e.key]; if (k) { e.preventDefault(); c.press(k); } });
// Toetsenbord bij camera: Enter = volgende, Backspace = herstel, M = mis
document.addEventListener('keydown', e => { if (screen !== 'play' || S?.hand || $('.sheet') || e.metaKey || e.ctrlKey || e.repeat || e.target.closest?.('button, .bed')) return; const b = !$('#ask')?.hidden && /^([1-3]|Enter)$/.test(e.key) ? $(`#ask [data-k="${e.key === 'Enter' ? 0 : e.key - 1}"]`) : $({ Enter: '#next', Backspace: '#undo', m: '#miss', M: '#miss' }[e.key] || '#geen'); if (b && !b.disabled) { e.preventDefault(); b.click(); } });
function changed() { push(); refresh(); const s = derive(S.g); if (s.cur?.full && mine(s) && !useCam()) { stopTimers(); later(finishVisit, 1700); } if (s.cur?.full && demo && cam?.demo && useCam() && mine(s)) later(() => demo.clear(), 1500); }
function autoDart(e) {
  const s = derive(S.g); if (!mine(s)) { if (S.mode === 'bot') queue.push(e); return; }
  if (s.cur.full || closing) { if (unsure() >= 0) queue.push(e); return; } const i = S.g.cur.length; doubt[i] = options(e.guess); spots[i] = [e.x, e.y]; shots[i] = e.shot; addDart(S.g, e.score); navigator.vibrate?.(30); changed();
}
function manualDart(d) { if (!mine(derive(S.g)) || !addDart(S.g, d)) return; const i = S.g.cur.length - 1; doubt[i] = false; delete spots[i]; delete shots[i]; changed(); }
function finishVisit() {
  const s = derive(S.g); if (!mine(s) || s.winner >= 0) return; stopTimers(); endVisit(S.g); wipe(); closing = false; push(); refresh();
  const n = derive(S.g); if (screen === 'play' && queue.length && mine(n)) queue.splice(0).forEach(autoDart);
}
// De computer gooit in het tempo van een echte speler: eerst praat de omroeper uit, dan loopt hij naar de lijn,
// mikt, en haalt na drie pijlen de pijlen uit het bord. Zonder omroeper blijven de pauzes even lang.
const PACE = { walk: 1900, breath: 700, aim: 1100, look: 1400 };
const talkingNow = () => prefs.voice && !!(talking || waiting.length);
let botBusy = false;
function botTurn() {
  if (botBusy) return; botBusy = true; const game = S.g;
  const mineNow = () => screen === 'play' && S?.g === game && derive(game).turn === 1;
  // Wacht minstens ms, en nog breath na de laatste zin van de omroeper (hooguit 12 s)
  const pause = (ms, then) => {
    const from = Date.now(); let quiet = from - PACE.breath;
    const tick = () => { if (!mineNow()) { botBusy = false; return; } const t = Date.now(); if (talkingNow()) quiet = t; if (t - from >= 12000 || (t - from >= ms && t - quiet >= PACE.breath)) then(); else setTimeout(tick, 100); };
    setTimeout(tick, 100);
  };
  const step = () => {
    const s = derive(game);
    if (s.cur.full) return pause(PACE.look, () => { botBusy = false; if (!derive(game).cur.full) return refresh(true); endVisit(game); push(); refresh(true); queue.splice(0).forEach(autoDart); });
    addDart(game, throwDart(s.cur.rem, s.left, game.out, S.avg, game.start)); push(); refresh(); if (derive(game).winner >= 0) { botBusy = false; return; }
    if (derive(game).cur.full) return step(); setTimeout(() => pause(0, step), PACE.aim - 100 + Math.random() * 700);
  };
  pause(PACE.walk, step);
}

/* ---------- Invoer en menu ---------- */
function pad(pick) {
  let m = 1; const e = document.createElement('div'); e.className = 'pad';
  const nums = Array.from({ length: 20 }, (_, i) => 20 - i), rows = [0, 5, 10, 15].map(i => nums.slice(i, i + 5));
  e.innerHTML = `<div class="seg" role="group">${[T('Enkel'), T('Dubbel'), T('Triple')].map((t, i) => `<button data-m="${i + 1}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div><div class="rows">${rows.map(r => `<div class="kr">${r.map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>`).join('')}</div><div class="fin"><button data-s="25,1">25</button><button data-s="25,2">Bull</button><button data-s="0,0">${T('Mis')}</button></div>`;
  const set = v => { m = v; e.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m)); };
  e.addEventListener('click', x => { const b = x.target.closest('button'); if (!b) return; if (b.dataset.m) return set(+b.dataset.m); if (b.dataset.n) { const k = m; set(1); pick(dart(+b.dataset.n, k)); } else { const [n, k] = b.dataset.s.split(',').map(Number); set(1); pick(dart(n, k)); } });
  return e;
}
function sheet(title, fill, cls = '') {
  const s = document.createElement('div'), back = document.activeElement; s.className = 'sheet'; s.innerHTML = `<div class="in ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2></div>`;
  const close = () => { s.remove(); document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); }, key = e => { if (e.key === 'Escape') close(); };
  s.addEventListener('click', e => { if (e.target === s) close(); }); document.addEventListener('keydown', key);
  const box = $('.in', s); fill(box, close); const c = document.createElement('button'); c.className = 'btn bare shut'; c.textContent = T('Sluiten'); c.onclick = close; box.append(c); app.append(s); $('button', box).focus({ preventScroll: true });
}
function fixDart(i) {
  const s = derive(S.g); if (!mine(s) || i > S.g.cur.length || (i === S.g.cur.length && s.cur.full)) return; stopTimers();
  sheet(T('Pijl {0}', i + 1), (b, close) => b.append(pad(d => { close(); settle(i, d); })));
}
function menu() {
  sheet(T('Menu'), (b, close) => {
    const f = document.createElement('div'); f.className = 'flips'; f.innerHTML = sound() + (micTrack ? flip('mic', T('Microfoon'), micTrack.enabled) : ''); b.append(f); wireFlip(f);
    const add = (t, f) => { const x = document.createElement('button'); x.className = 'btn'; x.textContent = t; x.onclick = () => { close(); f(); }; b.append(x); };
    if (!S.hand) add(T('Zelf tellen'), () => { noBoard(); cam.stop(); sendStream(); sendView(); play(); });
    if (cam?.stream && !cam.demo) add(T('Andere camera'), async () => { await cam.other(); try { await cam.open(); sendStream(); align(play, true); } catch { cameraScreen(play); } });
    if (S.mode === 'online') add(T('Deel link'), async () => { const url = inviteUrl(S.code); try { await (navigator.share ? navigator.share({ title: 'Tops darts', url }) : navigator.clipboard.writeText(url)); } catch { /* geannuleerd */ } });
    add(T('Stop potje'), () => { games.drop(S.id); S.id = null; home(); });
  }, 'menu');
}

/* ---------- Uitslag ---------- */
// Balk met winmuziek, onder het scherm. Staat los van de schermen, zodat de speler klaar kan staan voor er iemand wint.
let bar = null;
function tunes() {
  if (!bar) { bar = document.createElement('div'); bar.className = 'party'; bar.inert = true; bar.setAttribute('role', 'group'); app.after(bar);
    bar.innerHTML = `${vinyl()}<div class="tube"></div><div class="song">${vinyl()}<p><b>Chase the Sun</b><small>The Darts Anthem</small></p><button class="icon go" id="tune"></button><button class="icon" id="fold">${ICON.up}</button><button class="icon" id="hush">${ICON.shut}</button></div>`;
    const fold = $('#fold'), grow = big => { bar.classList.toggle('big', big); fold.setAttribute('aria-expanded', big); fold.setAttribute('aria-label', big ? T('Video kleiner') : T('Video groter')); };
    fold.onclick = () => grow(!bar.classList.contains('big')); bar.grow = grow; $('#hush').onclick = () => { stopTimers(); stopParty?.(); stopParty = null; };
  }
  return bar;
}
function celebrate() {
  tunes(); bar.grow(false); bar.inert = false; bar.classList.add('on'); bar.setAttribute('aria-label', T('Winmuziek')); $('#hush').setAttribute('aria-label', T('Muziek stoppen'));
  const stop = party($('.tube'), $('#tune'), { play: [ICON.play, T('Speel Chase the Sun')], pause: [ICON.pause, T('Pauze')] }, talkingNow, () => prefs.vol);
  stopParty = () => { stop(); bar.classList.remove('on', 'big'); bar.inert = true; };
}
// Met de hand een totaal ingevoerd en uit: vanaf welke pijl kan dat? Leeg als er niets te kiezen valt.
function lastDarts(g) { const v = g.visits.at(-1), d = v?.length === 1 && v[0].t && v[0]; return d ? [1, 2, 3].filter(k => route(d.v, k, g.out)) : []; }
function ended() {
  if (screen === 'end') return; const music = prefs.party && !S.back; if (music) celebrate(); // eerst de muziek, dan pas de rest
  callOut(); S.leg = 0; stopTimers(); const g = S.g, w = derive(g).winner; S.placed = true; S.back = false; keepGame(); pin();
  const s = derive(g), pick = S.mode === 'local' || w === S.me ? lastDarts(g) : [], playing = stopParty; stopParty = null;
  show('end', `<div class="page"><div class="brand">${mark()}<span>Tops</span></div><div class="result">${s.pl[0].legs}-${s.pl[1].legs}</div><h1>${esc(w === S.me && S.mode !== 'local' ? T('Jij wint') : T('{0} wint', who(w)))}</h1>
    <table class="stats wide" id="tally"></table>
    <div class="end">${pick.length > 1 ? `<div class="out"><span>${T('Uit met welke pijl?')}</span><div class="seg num" role="group" aria-label="${T('Uit met welke pijl?')}">${pick.map(k => `<button data-k="${k}">${k}</button>`).join('')}</div></div>` : ''}${S.mode === 'online' && S.me === 1 ? `<p class="note">${T('Wacht op je vriend')}</p>` : `<button class="btn go" id="again">${T('Nog een keer')}</button>`}<button class="btn" id="home">${T('Stoppen')}</button></div></div>`);
  stopParty = playing; tally();
  on('.out [data-k]', e => { S.g.visits.at(-1)[0].t = +e.dataset.k; S.g.rev++; push(); tally(); });
  on('#home', home); on('#again', () => { S.g = { ...newGame({ ...g }), first: g.first ? 0 : 1, rev: S.g.rev + 1 }; push(); play(); });
}
function tally() {
  const g = S.g, s = derive(g), row = (t, f) => `<tr><td>${t}</td>${s.pl.map(p => `<td>${f(p)}</td>`).join('')}</tr>`;
  $('#tally').innerHTML = `<thead><tr><th><span class="sr">${T('Onderdeel')}</span></th>${g.players.map((p, i) => `<th>${esc(who(i))}</th>`).join('')}</tr></thead><tbody>${row(T('Gemiddelde'), p => p.avg.toFixed(1))}${row(T('Beste beurt'), p => p.best)}${row(T('Beste uitgooi'), p => p.finish || '0')}${row('180', p => p.max)}${row(T('Pijlen'), p => p.darts)}</tbody>`;
  app.querySelectorAll('.out [data-k]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.k === g.visits.at(-1)[0].t));
}
function leave() {
  stopTimers(); sender?.close(); sender = null; if (link) { link.send({ t: 'bye' }); link.close(true); link = null; } linkState = ''; remote = remoteView = null; if (rvEl) rvEl.srcObject = null;
  cam?.stop(); cam = null; micTrack?.stop(); micTrack = null; if (demo) { clearInterval(demo.timer); demo = null; }
  S = null; queue = []; wipe(); closing = false; botBusy = false; stageKind = ''; wake?.release?.(); wake = null; hush();
}
function boot() { const f = location.hash.match(/^#cam-(.+)$/i); if (f) { const c = cleanCode(f[1]); let was = ''; try { was = sessionStorage.getItem('tops.film'); } catch { /* mag */ } camJoin(c); if (was === c) $('#f').requestSubmit(); return; }
  const own = location.hash.match(/^#p-(\w{6})$/i), c = own ? cleanCode(own[1]) : cleanCode(location.hash.slice(1)), o = c.length === 6 && games.get(c); if (o) return restore(o);
  // App op het beginscherm heeft geen adresbalk: was het potje net nog open, ga er dan mee door
  const last = !location.hash && isApp() && games.last(); if (last?.open && Date.now() - last.at < 18e5) return restore(last);
  if (!own && c.length === 6) join(c); else home();
}
// Wifi terug: meteen opnieuw verbinden
window.addEventListener('online', () => { for (const l of [link, phone?.link, sender?.link]) l?.nudge(); });
window.addEventListener('hashchange', () => { if (!S) boot(); });
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
// Nieuwe versie: vanzelf herladen, maar alleen op het beginscherm, nooit tijdens een potje. Zo blijft een open tabblad niet dagen oud.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (!had) return; stale = true; renew(); });
  sw.register('sw.js').then(r => { const look = () => { if (!document.hidden) r.update().catch(() => {}); }; document.addEventListener('visibilitychange', look); setInterval(look, 6e5); }).catch(() => {});
}
if (demoMode) window.tops = { get S() { return S; }, get cam() { return cam; }, get demo() { return demo; }, get link() { return link; }, get phone() { return phone; }, get sender() { return sender; }, derive };
