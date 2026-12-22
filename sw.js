// Eerst het netwerk, anders de bewaarde versie: altijd actueel en ook offline te starten.
const C = 'tops-34', F = ['./', 'index.html', 'css/tops.css', 'manifest.webmanifest', 'fonts/tops-cijfer.woff2', 'fonts/archivo.woff2', 'vendor/peerjs.min.js', 'vendor/qrcode.js', 'icons/logo.svg', 'icons/icon-192.png', ...['app', 'art', 'board', 'bot', 'caller', 'camera', 'pijl', 'demo', 'find', 'i18n', 'net', 'numbers', 'names', 'party', 'remote', 'roep', 'rules', 'sim', 'steady', 'talen', 'vision', 'voice'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tops-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
