/* The build prepends the list of local assets and a version for this bundle. */
const scope = self.registration.scope;
const prefix = `matematik:${scope}:`;
const cacheName = prefix + buildVersion;
const shell = new URL('index.html', scope).href;
const urls = new Set(offlineAssets.map(asset => new URL(asset, scope).href));

self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...urls])));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) {
            if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    const isAppPage = request.mode === 'navigate' && (url.href.split('?')[0] === scope || url.href.split('?')[0] === shell);
    if (!isAppPage && !urls.has(url.href)) return;
    event.respondWith(caches.open(cacheName).then(async cache =>
        await cache.match(isAppPage ? shell : request) ?? fetch(request)));
});
