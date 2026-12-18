// Peakbreak service worker. Files under assets/ carry a content hash in
// their names and never change, so they are served from this cache first.
// Everything else (index.html, unhashed textures, the API) goes to the
// network as usual, so a new release never mixes with old files.
// The page registers sw.js?v=<build>; each build gets its own cache and
// the caches of earlier builds are deleted when it takes over.
const version = new URL(self.location.href).searchParams.get('v') || 'dev';
const cacheName = 'peakbreak-assets-' + version;
const scope = new URL(self.registration.scope).pathname;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('peakbreak-assets-') && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scope + 'assets/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    return response;
  })());
});
