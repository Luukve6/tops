// Taal van dit toestel: Engels, Nederlands, Duits, Frans of Spaans. Engels is standaard. De Nederlandse tekst is de sleutel. {0}, {1} zijn invulplekken.
import { MORE } from './talen.js';
const EN = {
  'Taal': 'Language', 'Computer': 'Computer', 'Camera': 'Camera', 'Start': 'Start', 'Menu': 'Menu', 'Triple': 'Triple',
  'Terug': 'Back', 'Potje darten?': 'Game of darts?', 'Jouw naam': 'Your name', 'Naam': 'Name',
  'Speel verder': 'Resume', 'Met een vriend, ver weg': 'With a friend, anywhere', 
  'Kies niveau 1 tot 10': 'Pick level 1 to 10', 'Samen': 'Together', 'Twee spelers, één bord': 'Two players, one board', 
  'Gratis, zonder account.': 'Free, no account.', 
  'gooit {0} per beurt': 'throws {0} a turn', 'Niveau van de computer': 'Computer level', 'Lager': 'Lower', 'Hoger': 'Higher',
  'Kroegspeler': 'Pub player', 'Clubspeler': 'Club player', 'Topspeler': 'Top player', 'Prof van tv': 'TV pro', 'Beter dan elke prof': 'Better than any pro', 'Beginner': 'Beginner',
  'Speler {0}': 'Player {0}', 'Ik heb een code': 'I have a code', 
  'Tellen': 'Scoring', 'Zelf': 'By hand', 'Punten': 'Points', 'Laatste pijl': 'Last dart', 'Dubbel': 'Double', 'Alles': 'Any', 'Omroeper': 'Caller', 'Uit': 'Off', 'Praten': 'Talk', 'Maak potje': 'Create game', 
  'Verbinden': 'Connecting', 'Verbonden': 'Connected', 'Nog niemand met deze code.': 'Nobody on this code yet.', 'Geen internet.': 'No internet.', 'Code is nog bezet.': 'Code still in use.', 
  'Lukt niet op dit netwerk. Wissel tussen wifi en mobiel.': 'Blocked by this network. Switch between Wi-Fi and mobile.', 'Dit potje is vol.': 'This game is full.', 'Opnieuw verbinden': 'Reconnecting', 'Deze browser kan dit niet.': 'This browser can’t do this.', 
  'Vriend uitnodigen': 'Invite a friend', 'Stuur de link naar je vriend.': 'Send your friend the link.', 'Deel link': 'Share link', 'Naar het bord': 'To the board', 'Gekopieerd': 'Copied', 'Darten? Code {0}': 'Darts? Code {0}', '{0} is er.': '{0} is here.', 
  'Meedoen': 'Join', 'De code is 6 tekens.': 'The code is 6 characters.', 
  'Zet je camera klaar': 'Set up your camera', 'Schuin onder of naast het bord, 60 tot 120 cm ver. Zet hem vast, met genoeg licht.': 'Below or beside the board, 60 to 120 cm away. Fix it in place, with good light.', 
  'Camera aan': 'Camera on', 'Zelf tellen': 'Score by hand', 'Geen bord? Probeer de demo': 'No board? Try the demo', 'Probeer opnieuw': 'Try again',
  'Camera is geblokkeerd. Sta hem toe in je browser.': 'Camera is blocked. Allow it in your browser.', 'Geen camera gevonden.': 'No camera found.', 'Open de site in Safari of Chrome.': 'Open this site in Safari or Chrome.', 'Camera start niet. Sluit andere apps.': 'Camera won’t start. Close other apps.', 
  'Zet Tops op je telefoon': 'Put Tops on your phone', 'Dan werkt het als echte app, op je hele scherm.': 'It then works like a real app, full screen.', 'Installeren': 'Install', 'Toch in de browser': 'Stay in the browser', 'Tops staat erop': 'Tops is installed',
  'Tik op Deel. Niet te zien? Tik eerst op de drie puntjes.': 'Tap Share. Not there? Tap the three dots first.', 'Kies Zet op beginscherm.': 'Choose Add to Home Screen.', 'Open Tops vanaf je beginscherm.': 'Open Tops from your Home Screen.',
  'Tik rechtsboven op de drie puntjes.': 'Tap the three dots at the top right.', 'Kies Toevoegen aan startscherm.': 'Choose Add to Home screen.', 'Open Tops vanaf je startscherm.': 'Open Tops from your home screen.', 'Open deze site in Safari.': 'Open this site in Safari.', 'Open deze site in Chrome.': 'Open this site in Chrome.',
  'Zelf richten': 'Aim by hand', 'Zet de ring op het bord': 'Put the ring on the board', 'Bord zoeken': 'Finding the board', 
  'Niet gevonden. Zoom in op het bord of doe een lamp aan.': 'Not found. Zoom in on the board or turn on a lamp.', 'Zoom': 'Zoom', 'Inzoomen': 'Zoom in', 'Uitzoomen': 'Zoom out', 'Tip: zet hem dichterbij.': 'Tip: move it closer.', 'Tip: zet hem schuiner, dan ziet hij de punt.': 'Tip: angle it more so it sees the point.', 'Hele bord in beeld.': 'Whole board in view.', 
  'Camera gebruiken': 'Use camera', 'Bord opnieuw zoeken': 'Find board again', 'Herstel': 'Undo', 'Mis': 'Miss', 'Klaar': 'Done', 'Pijlen van deze beurt': 'Darts this turn', 
  'Vriend is weg': 'Friend left', 'Wacht op je vriend': 'Waiting for your friend', '{0} gooit': '{0} to throw', 'Jij gooit': 'Your throw', 'Bord kwijt': 'Board lost', 'Pak je pijlen': 'Get your darts', 'Even stil': 'Hold still', 'Tik om te gooien': 'Tap to throw', 'Momentje': 'One moment', 
  'Leg {1}, tot {0}': 'Leg {1}, first to {0}', 'Nog': 'Left', 'Gemiddeld {0}': 'Average {0}', 'Gooide {0}': 'Threw {0}', 'Te veel': 'Bust', 'Uit!': 'Out!', '{0} gegooid': '{0} scored',
  'Jij': 'You', 'Vriend': 'Friend', 'Jij wint': 'You win', 'Gooit nu': 'Throwing', '{0} gooide {1}': '{0} threw {1}', '{0} gooide te veel': '{0} went bust',
  'Klopt de 20?': 'Is the 20 right?', 'Tik op de 20': 'Tap the 20', 'Tik in beeld op het vak van de 20.': 'Tap the 20 bed in the picture.', 'Het blauwe vak moet op de 20 liggen.': 'The blue bed must cover the 20.', 'Sleep de punten naar de rand, 20 op 20.': 'Drag the points to the rim, 20 on 20.', 'Ja': 'Yes', 'Nee': 'No', 'Foto van pijl {0}': 'Photo of dart {0}',
  'Alleen camera': 'Camera only', 'Dit toestel filmt, je telt op een ander': 'This device films, another keeps score', 'Telefoon': 'Phone', 'Winmuziek': 'Win music', 'Volume': 'Volume', 'Mee met AirPlay': 'Follow AirPlay', 'Aan: muziek op dit toestel stopt dan.': 'On: music on this device will stop.', 'Je telefoon filmt het bord. De stand zie je hier.': 'Your phone films the board. The score shows here.', 'Telefoon als camera': 'Phone as camera', 'Open Tops op je telefoon.': 'Open Tops on your phone.', 'Tik op Alleen camera.': 'Tap Camera only.', 'Vul deze code in.': 'Enter this code.', 'Wacht op je telefoon': 'Waiting for your phone', 'Beeld komt eraan': 'Picture on its way', 'Geen scherm met deze code. Klopt de code?': 'No screen with this code. Is it right?', 'Tops staat al open in een ander tabblad.': 'Tops is already open in another tab.', 'Lukt niet op dit netwerk. Zet beide op dezelfde wifi.': 'Blocked by this network. Put both on the same Wi-Fi.', 'Er is al een telefoon verbonden.': 'A phone is already connected.', 'Open Tops op je laptop of tablet.': 'Open Tops on your laptop or tablet.', 'Kies een spel en zet Tellen op Telefoon.': 'Pick a game and set Scoring to Phone.', 'Vul hier de code van dat scherm in.': 'Enter the code from that screen here.', 'Zet je telefoon in de houder, hele bord in beeld. De rest doe je op je andere scherm.': 'Put your phone in the holder, whole board in view. Do the rest on your other screen.', 'Laat Tops open. Hij blijft het proberen.': 'Keep Tops open. It keeps trying.', 'Telefoon kwijt': 'Phone lost', 'Speel Chase the Sun': 'Play Chase the Sun', 'Pauze': 'Pause', 'Video groter': 'Bigger video', 'Video kleiner': 'Smaller video', 'Muziek stoppen': 'Stop music',
  'Wat was pijl {0}?': 'What was dart {0}?', 'Pijl {0}: {1}': 'Dart {0}: {1}', 'Anders': 'Other',
  'Pijl {0}: {1}, wijzigen': 'Dart {0}: {1}, change', 'Pijl {0} invoeren': 'Enter dart {0}', 'Pijl {0}': 'Dart {0}', 'Wis cijfer': 'Delete digit', 'Uit met welke pijl?': 'Out on which dart?', 'Enkel': 'Single',
  'Meer dan 180 kan niet': '180 is the most', '{0} kan niet': '{0} is not possible', '{0} kan niet uit': 'You can’t finish {0}', 
  'Sluiten': 'Close', 'Microfoon': 'Microphone', 'Andere camera': 'Other camera', 'Stop potje': 'End game', 
  '{0} wint': '{0} wins', 'Onderdeel': 'Statistic', 'Gemiddelde': 'Average', 'Beste beurt': 'Best turn', 'Beste uitgooi': 'Best finish', 'Pijlen': 'Darts', 'Nog een keer': 'Again', 'Stoppen': 'Quit', 
};
export const LANGS = { en: 'English', nl: 'Nederlands', de: 'Deutsch', fr: 'Français', es: 'Español' };
const COL = { fr: 0, es: 1, de: 2 };
// Staat het toestel op een van onze talen, dan die; in Nederland krijgt een Engels toestel Nederlands
export function detect(langs = navigator.languages || [navigator.language], zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const l = (langs[0] || '').toLowerCase().slice(0, 2); return l === 'nl' || l in COL ? l : zone === 'Europe/Amsterdam' ? 'nl' : 'en';
}
export let lang = 'en';
export function setLang(l) { lang = Object.hasOwn(LANGS, l) ? l : 'en'; if (globalThis.document) document.documentElement.lang = lang; }
export const T = (k, ...a) => { const s = lang === 'nl' ? k : (lang in COL && MORE[k]?.[COL[lang]]) || (EN[k] ?? k); return a.length ? s.replace(/\{(\d)\}/g, (_, i) => a[i]) : s; };
export const keys = Object.keys(EN);
// Vlaggen
const F = { nl: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#ae1c28" d="M0 0h30v6.670H0z"/><path fill="#21468b" d="M0 13.330h30V20H0z"/>',
  en: '<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="m0 0 30 20M30 0 0 20"/><path stroke="#c8102e" stroke-width="1.500" d="m0 0 30 20M30 0 0 20"/><path stroke="#fff" stroke-width="6.670" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/>',
  de: '<path d="M0 0h30v20H0z"/><path fill="#d00" d="M0 6.670h30V20H0z"/><path fill="#ffce00" d="M0 13.330h30V20H0z"/>',
  fr: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#0055a4" d="M0 0h10v20H0z"/><path fill="#ef4135" d="M20 0h10v20H20z"/>',
  es: '<path fill="#c60b1e" d="M0 0h30v20H0z"/><path fill="#ffc400" d="M0 5h30v10H0z"/>' };
export const flag = l => `<svg viewBox="0 0 30 20" aria-hidden="true">${F[l]}</svg>`;
