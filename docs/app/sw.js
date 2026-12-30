/* Offline copy of the teacher app. When you change any file, raise VERSION so installed devices update. */
const VERSION = 'tsekmate-app-1.4.1';
const FILES = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/app.css', 'fonts/archivo.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['layout', 'shapes', 'records', 'crypto', 'net', 'presets', 'draw', 'pdf', 'omr', 'worker', 'camera', 'stats', 'xlsx', 'vault', 'cloud', 'model'].map(f => `js/core/${f}.js`),
  ...['dom', 'icons', 'install', 'main', 'auth', 'tests', 'design', 'words', 'classes', 'scan', 'review', 'reports', 'setup', 'help'].map(f => `js/ui/${f}.js`),
  'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tsekmate-app-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : fetch(e.request))))); });
