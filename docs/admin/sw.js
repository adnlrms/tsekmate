/* TsekMate Admin needs the internet, so the newest files always win. The saved copy only lets the app open and say that it is offline. */
const CACHE = 'tsekmate-admin-1', HOME = new URL('./', location).href;
const FILES = ['./', 'manifest.webmanifest', 'css/admin.css', 'icons/icon.svg', '../app/css/app.css', '../app/fonts/archivo.woff2', '../app/config.js', '../app/js/core/crypto.js', '../app/js/core/draw.js', '../app/js/core/layout.js', '../app/js/core/net.js', '../app/js/core/pdf.js', '../app/js/core/presets.js', '../app/js/core/shapes.js', '../app/js/core/xlsx.js', '../app/js/ui/design.js', '../app/js/ui/dom.js', '../app/js/ui/icons.js', '../app/js/ui/install.js', '../app/js/ui/words.js', 'js/api.js', 'js/lists.js', 'js/main.js', 'js/pages.js', 'js/people.js', 'js/templates.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tsekmate-admin-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const page = e.request.mode === 'navigate', key = page ? HOME : e.request;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); } return r; }).catch(async (x) => (await (await caches.open(CACHE)).match(key, { ignoreSearch: true })) || Promise.reject(x)));
});
