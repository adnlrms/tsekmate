/* Up to version 1.3.0 the teacher app lived at this address. It is now in app/. This file retires the old offline copy; teachers' records are not touched.
   Do not delete it while some devices may still have the older app. */
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^tsekmate-\d/.test(n)).map(n => caches.delete(n)))).then(() => self.registration.unregister())));
