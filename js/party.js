// Winmuziek: Chase the Sun in de officiële YouTube-speler, die pas laadt als er iemand wint. De app bevat het nummer zelf niet.
const SONG = 'yp-3HWjBMBA', FROM = 11; // begint na 11 seconden
// box: plek voor de speler, die van YouTube altijd zichtbaar moet zijn (minstens 200 x 200). text: { play, pause } als [icoon, naam]. Geeft een stopfunctie.
export function party(box, button, text) {
  let player, dead = false, playing = false, ended = false;
  const label = () => { const [icon, t] = playing ? text.pause : text.play; if (button.title !== t) { button.innerHTML = icon; button.title = t; button.setAttribute('aria-label', t); } };
  const fail = () => { box.hidden = true; button.hidden = true; };
  button.onclick = () => { if (!player?.playVideo) return; if (playing) return player.pauseVideo(); if (ended) player.seekTo(FROM, true); player.playVideo(); };
  label();
  api().then(() => {
    if (dead) return;
    player = new YT.Player(box.firstElementChild, { host: 'https://www.youtube-nocookie.com', videoId: SONG, width: '100%', height: '100%', playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: FROM }, events: {
      onReady: e => { if (!dead) e.target.playVideo(); },
      onStateChange: e => { if (e.data === 3) return; playing = e.data === 1; ended = e.data === 0; label(); },
      onError: fail,
    } });
  }, fail);
  return () => { if (dead) return; dead = true; try { player?.destroy(); } catch { /* al weg */ } };
}
let loading;
const api = () => loading ||= new Promise((ok, no) => {
  if (globalThis.YT?.Player) return ok(); globalThis.onYouTubeIframeAPIReady = ok;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { loading = null; no(new Error('geen internet')); }; document.head.append(s);
});
