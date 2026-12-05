/* build manifest */
const scope = new URL(self.registration.scope);
const prefix = `epic-duel:${scope.pathname}:`;
const cacheName = prefix + build.version;
const assetUrls = build.resources.map(path => new URL(path, scope).href);
const appShell = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assetUrls)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (request.mode === 'navigate') return await cache.match(appShell) ?? fetch(request);
    return await cache.match(request) ?? fetch(request);
  })());
});
