// Winmuziek: Chase the Sun in de officiële YouTube-speler, die pas laadt als er iemand wint. De app bevat het nummer zelf niet.
const SONG = 'yp-3HWjBMBA', FROM = 11; // begint na 11 seconden
// box: plek voor de speler, die van YouTube altijd zichtbaar moet zijn (minstens 200 x 200). text: { play, pause } als [icoon, naam]. Geeft een stopfunctie.
// soft(): praat de omroeper nog? Dan staat de muziek zachter (op iPhone regelt alleen het toestel het volume).
export function party(box, button, text, soft = () => false) {
  let player, duck = 0, dead = false, playing = false, fresh = true; // fresh: nog niet vanaf FROM begonnen
  const label = () => { const [icon, t] = playing ? text.pause : text.play; if (button.title !== t) { button.innerHTML = icon; button.title = t; button.setAttribute('aria-label', t); } };
  const fail = () => { box.hidden = true; button.hidden = true; };
  button.onclick = () => { if (!player?.playVideo) return; if (playing) return player.pauseVideo(); player.playVideo(); };
  label();
  api().then(() => {
    if (dead) return;
    player = new YT.Player(box.firstElementChild, { host: 'https://www.youtube-nocookie.com', videoId: SONG, width: '100%', height: '100%', playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: FROM }, events: {
      onReady: e => { if (dead) return; let was = null; duck = setInterval(() => { const now = soft(); if (now !== was) { was = now; e.target.setVolume(now ? 30 : 100); } }, 120); e.target.loadVideoById({ videoId: SONG, startSeconds: FROM }); },
      onStateChange: e => { if (e.data === 3) return; playing = e.data === 1; label();
        // YouTube slaat de startplek soms over, bijvoorbeeld na zelf op play tikken of opnieuw afspelen
        if (e.data === 0) fresh = true; else if (playing && fresh) { fresh = false; if (e.target.getCurrentTime() < FROM - .5) e.target.seekTo(FROM, true); }
      },
      onError: fail,
    } });
  }, fail);
  return () => { if (dead) return; dead = true; clearInterval(duck); try { player?.destroy(); } catch { /* al weg */ } };
}
let loading;
// Alvast ophalen zodra iemand kan uitgooien, dan start de muziek meteen
export const api = () => loading ||= new Promise((ok, no) => {
  if (globalThis.YT?.Player) return ok(); globalThis.onYouTubeIframeAPIReady = ok;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { loading = null; no(new Error('geen internet')); }; document.head.append(s);
});
