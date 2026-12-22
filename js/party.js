// Winmuziek: Chase the Sun in de officiële YouTube-speler. De app bevat het nummer zelf niet.
const SONG = 'yp-3HWjBMBA', FROM = 12; // begint na 12 seconden
let loading, player = null, ready = false, wanted = false, playing = false, fresh = true, duck = 0, on = {}; // fresh: nog niet vanaf FROM begonnen
const api = () => loading ||= new Promise((ok, no) => {
  if (globalThis.YT?.Player) return ok(); globalThis.onYouTubeIframeAPIReady = ok;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { loading = null; no(new Error('geen internet')); }; document.head.append(s);
});
// Zet de speler alvast klaar zodra iemand kan uitgooien: bij winst hoeft hij dan alleen nog op play. box blijft daarna op zijn plek in de
// pagina, want een verplaatste speler laadt opnieuw. Hij speelt pas als hij in beeld staat.
export function prepare(box) {
  if (player) return Promise.resolve();
  return api().then(() => {
    if (player) return; box.replaceChildren(document.createElement('div'));
    player = new YT.Player(box.firstElementChild, { host: 'https://www.youtube-nocookie.com', videoId: SONG, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, start: FROM }, events: {
      onReady: () => { ready = true; if (wanted) player.playVideo(); },
      onStateChange: e => {
        if (e.data === 3) return; if (e.data === 1 && !wanted) return player.pauseVideo(); playing = e.data === 1; on.change?.();
        // YouTube slaat de startplek soms over, bijvoorbeeld na zelf op play tikken of opnieuw afspelen
        if (e.data === 0) fresh = true; else if (playing && fresh) { fresh = false; if (player.getCurrentTime() < FROM - .3) player.seekTo(FROM, true); }
      },
      onError: () => { drop(); on.fail?.(); },
    } });
  });
}
function drop() { try { player?.destroy(); } catch { /* al weg */ } player = null; ready = playing = false; }
// Er is gewonnen: spelen. text: { play, pause } als [icoon, naam]. Geeft een stopfunctie.
// soft(): praat de omroeper nog? Dan staat de muziek zachter (op iPhone regelt alleen het toestel het volume).
export function party(box, button, text, soft = () => false, loud = () => 100) {
  let was = null, dead = false; wanted = fresh = true;
  const label = () => { box.parentElement.classList.toggle('spin', playing); const [icon, t] = playing ? text.pause : text.play; if (button.title !== t) { button.innerHTML = icon; button.title = t; button.setAttribute('aria-label', t); } };
  const fail = () => { if (dead) return; box.hidden = true; button.hidden = true; };
  on = { change: label, fail }; box.hidden = button.hidden = false; label();
  button.onclick = () => { if (ready) playing ? player.pauseVideo() : player.playVideo(); };
  const volume = () => { if (!ready) return; const now = Math.round(loud() * (soft() ? .55 : 1)); if (now !== was) { was = now; player.setVolume(now); } };
  volume(); duck = setInterval(volume, 120);
  if (ready) player.playVideo(); else prepare(box).catch(fail);
  // Stoppen: speler terug naar het begin, klaar voor het volgende potje
  return () => { if (dead) return; dead = true; wanted = playing = false; on = {}; clearInterval(duck); box.parentElement.classList.remove('spin'); if (ready) player.cueVideoById({ videoId: SONG, startSeconds: FROM }); };
}
