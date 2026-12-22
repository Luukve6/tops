// Eerst het netwerk, anders de bewaarde versie: altijd actueel en ook offline te starten.
const C = 'tops-35', F = ['./', 'index.html', 'css/tops.css', 'manifest.webmanifest', 'fonts/tops-cijfer.woff2', 'fonts/archivo.woff2', 'vendor/peerjs.min.js', 'vendor/qrcode.js', 'icons/logo.svg', 'icons/icon-192.png', ...['app', 'art', 'board', 'bot', 'caller', 'camera', 'pijl', 'demo', 'find', 'i18n', 'net', 'numbers', 'names', 'party', 'remote', 'roep', 'rules', 'sim', 'steady', 'talen', 'vision', 'voice'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tops-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
let slow = 0; // laatste keer dat het net te lang duurde: dan wachten de volgende bestanden niet meer
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  let came = false; const net = fetch(e.request, { cache: 'no-cache' }).then(r => { came = true; if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => saved().then(r => r || caches.match('index.html')));
  // Wifi die wel verbonden is maar niets doet: na 4 seconden de bewaarde versie
  e.respondWith(Promise.race([net, new Promise(ok => setTimeout(ok, Date.now() - slow < 20000 ? 250 : 4000)).then(() => saved().then(r => { if (r && !came) slow = Date.now(); return r; })).then(r => r || net)]));
});
