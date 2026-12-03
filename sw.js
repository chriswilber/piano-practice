const scope = self.registration.scope;
const cachePrefix = 'piano-studio:' + scope;
const cacheName = cachePrefix + ':v3';
const entry = new URL('index.html', scope).href;
const assets = ['manifest.webmanifest', 'piano-192.png', 'piano-512.png']
    .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        await cache.addAll([entry, ...assets].map(url => new Request(url, {cache: 'reload'})));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter(name => name.startsWith(cachePrefix + ':') && name !== cacheName)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    url.search = '';
    if (request.mode === 'navigate' && (url.href === scope || url.href === entry)) {
        const cache = caches.open(cacheName);
        const refresh = fetch(request, {cache: 'no-cache'}).then(async response => {
            if (response.ok && !response.redirected) {
                try { await (await cache).put(entry, response.clone()); } catch {}
            }
            return response;
        });
        event.waitUntil(refresh.catch(() => {}));
        event.respondWith((async () => {
            const saved = await (await cache).match(entry);
            if (saved) return saved;
            try { return await refresh; }
            catch { return Response.error(); }
        })());
    } else if (assets.includes(url.href)) {
        event.respondWith((async () => {
            const cache = await caches.open(cacheName);
            return await cache.match(url.href) || fetch(request);
        })());
    }
});
