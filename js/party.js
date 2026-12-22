// Winnaar: publiek dat "hey hey hey" roept en Chase the Sun, zoals in Ally Pally.
// Het nummer zelf zit niet in de app: het speelt in de officiële YouTube-speler van het label, die pas laadt als er iemand wint.
const SONG = 'FiOpY6YtolI';
let ctx, hum;
// iPhone laat geluid pas toe na een tik; daarna meteen weer stil
export function unlock() {
  if (ctx) return; try { ctx = new AudioContext(); ctx.resume().then(() => ctx.suspend()); } catch { ctx = null; }
}
// Eén roep van een groep: veel stemmen, elk net anders, door de klanken van "e" en "i"
function hey(out, t, loud) {
  hum ||= (() => { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const mouth = [[560, 380, 1, 7], [1850, 2250, .5, 9], [2600, 2900, .28, 10]].map(([a, b, g, q]) => { const f = ctx.createBiquadFilter(), v = ctx.createGain(); f.type = 'bandpass'; f.Q.value = q * .6; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + .24); v.gain.value = g * loud; f.connect(v).connect(out); return f; });
  for (let i = 0; i < 16; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = t + Math.random() * .045, p = (i % 4 ? 135 : 235) * (.85 + Math.random() * .4), len = .2 + Math.random() * .1; o.type = 'sawtooth';
    o.frequency.setValueAtTime(p, s); o.frequency.linearRampToValueAtTime(p * 1.18, s + .07); o.frequency.linearRampToValueAtTime(p * .8, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.07, s + .03); g.gain.setValueAtTime(.07, s + len * .55); g.gain.linearRampToValueAtTime(0, s + len); o.connect(g); for (const m of mouth) g.connect(m); o.start(s); o.stop(s + len + .02);
  }
  noise(out, t - .01, .09, 1700, .1 * loud); // de h
}
function noise(out, t, len, freq, loud, swell = .02) {
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = hum; n.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7;
  t = Math.max(t, ctx.currentTime); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + swell); g.gain.linearRampToValueAtTime(0, t + len); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + len + .02);
}
const BEAT = 60 / 128; // tempo van het nummer
// box: plek voor de speler, die van YouTube altijd zichtbaar moet zijn (minstens 200 x 200). text: { play, pause } als [icoon, naam]. Geeft een stopfunctie.
export function party(box, button, text) {
  let player, dead = false, playing = false, wanted = true, next = 0, timer, out, begun = false;
  const label = () => { const [icon, t] = wanted && playing ? text.pause : text.play; if (button.title !== t) { button.innerHTML = icon; button.title = t; button.setAttribute('aria-label', t); } };
  const crowd = () => { // steeds drie keer hey en een tel rust, zolang de muziek loopt
    if (dead || !out || !(playing || !begun) || !wanted) return; const now = ctx.currentTime; if (next < now) next = now + .08;
    while (next < now + .6) { for (let k = 0; k < 3; k++) hey(out, next + k * BEAT, begun ? .55 : 1); next += 4 * BEAT; }
  };
  const start = async () => {
    unlock(); if (ctx) { await ctx.resume().catch(() => {}); if (dead) return; if (ctx.state === 'running') { const lim = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = .8; out.connect(lim).connect(ctx.destination); hey(out, ctx.currentTime + .05, 0); noise(out, ctx.currentTime, 5, 1100, .16, .5); crowd(); } } timer = setInterval(crowd, 200);
    try { await api(); } catch { box.hidden = true; button.hidden = true; begun = true; return; } if (dead) return;
    player = new YT.Player(box.firstElementChild, { host: 'https://www.youtube-nocookie.com', videoId: SONG, width: '100%', height: '100%', playerVars: { autoplay: 1, playsinline: 1, rel: 0 }, events: {
      onReady: e => { if (!dead && wanted) e.target.playVideo(); setTimeout(() => { begun = true; label(); }, 5000); },
      onStateChange: e => { if (e.data === 3) return; playing = e.data === 1; if (playing) { begun = true; wanted = true; } else if (e.data === 0 || e.data === 2) wanted = false; if (!playing) next = 0; label(); },
      onError: () => { box.hidden = true; button.hidden = true; begun = true; wanted = false; },
    } });
  };
  button.onclick = () => { if (!player?.playVideo) return; if (playing) { wanted = false; player.pauseVideo(); } else { wanted = true; ctx?.resume(); player.playVideo(); } label(); };
  label(); start();
  return () => { if (dead) return; dead = true; clearInterval(timer); out?.disconnect(); ctx?.suspend(); try { player?.destroy(); } catch { /* al weg */ } };
}
let loading;
const api = () => loading ||= new Promise((ok, no) => {
  if (globalThis.YT?.Player) return ok(); globalThis.onYouTubeIframeAPIReady = ok;
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { loading = null; no(new Error('geen internet')); }; document.head.append(s);
});
