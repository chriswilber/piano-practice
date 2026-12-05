const scope = self.registration.scope;
const cachePrefix = 'piano-studio:' + scope;
const release = 12;
const cacheName = cachePrefix + ':v' + release;
const entry = new URL('index.html', scope).href;
const assets = ['manifest.webmanifest', 'piano-192.png', 'piano-512.png', 'music.js', 'chord-chart.js', 'chord-chart.css', 'lessons.js', 'navigation.css', 'content-library.js', 'content/manifest.json', 'content/studio-v1.json', 'piano-instrument.js', 'piano-samples.json']
    .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        await cache.addAll([entry, ...assets].map(url => new Request(url, {cache: 'reload'})));
        if (await entryVersion(await cache.match(entry)) !== release) throw Error('Release files are not yet available together.');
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

let refreshingEntry;

async function entryVersion(response) {
    if (!response) return 0;
    const html = await response.text();
    return Number(html.match(/<meta name="piano-app-version" content="(\d+)">/)?.[1] || 0);
}

function refreshEntry() {
    if (!refreshingEntry) {
        refreshingEntry = (async () => {
            const cache = await caches.open(cacheName);
            const saved = await cache.match(entry);
            const savedVersion = await entryVersion(saved);
            try {
                const response = await fetch(entry, {cache: 'no-cache'});
                if (!response.ok || response.redirected) return savedVersion;
                const version = await entryVersion(response.clone());
                if (version !== release || version <= savedVersion) return savedVersion;
                await cache.put(entry, response);
                return version;
            } catch {
                return savedVersion;
            }
        })().finally(() => { refreshingEntry = undefined; });
    }
    return refreshingEntry;
}

self.addEventListener('message', event => {
    if (event.data?.type !== 'CHECK_APP_UPDATE' || !event.source) return;
    event.waitUntil((async () => {
        const version = await refreshEntry();
        event.source.postMessage({type: 'APP_UPDATE_READY', version});
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    url.search = '';
    if (request.mode === 'navigate' && (url.href === scope || url.href === entry)) {
        event.waitUntil(refreshEntry());
        event.respondWith((async () => {
            const cache = await caches.open(cacheName);
            return await cache.match(entry) || fetch(request);
        })());
    } else if (url.href.startsWith(new URL('content/',scope).href) && url.pathname.endsWith('.json')) {
        event.respondWith((async () => {
            const cache = await caches.open(cacheName);
            try {
                const response = await fetch(request);
                if (response.ok) await cache.put(url.href,response.clone());
                return response;
            } catch {
                return await cache.match(url.href) || Response.error();
            }
        })());
    } else if (assets.includes(url.href)) {
        event.respondWith((async () => {
            const cache = await caches.open(cacheName);
            return await cache.match(url.href) || fetch(request);
        })());
    }
});
