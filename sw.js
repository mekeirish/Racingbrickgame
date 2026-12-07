(function offlineServiceWorker() {
    // Un cache par application : toutes partagent le même domaine github.io
    const cacheName = `lb-${self.registration.scope}`;
    const libraries = [
        'https://cdn.jsdelivr.net/npm/react@18.2.0/umd/react.production.min.js',
        'https://cdn.jsdelivr.net/npm/react-dom@18.2.0/umd/react-dom.production.min.js'
    ];
    // Seuls ces serveurs sont mis en cache, jamais les appels de données
    const hosts = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'i.ibb.co'];

    self.addEventListener('install', event => {
        self.skipWaiting();
        event.waitUntil(caches.open(cacheName).then(cache => Promise.allSettled([
            ...['./', 'manifest.json', ...libraries].map(url => cache.add(new Request(url, { cache: 'no-cache' }))),
            fetch('https://cdn.tailwindcss.com', { mode: 'no-cors' })
                .then(response => cache.put('https://cdn.tailwindcss.com', response))
        ])));
    });

    self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

    // Réseau d'abord : un redéploiement n'est jamais bloqué par le cache
    async function networkFirst(request, own) {
        const cache = await caches.open(cacheName);
        try {
            const response = own ? await fetch(request.url, { cache: 'no-cache' }) : await fetch(request);
            if (response.ok || response.type === 'opaque') {
                cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        } catch (err) {
            const saved = await cache.match(request, { ignoreSearch: own, ignoreVary: true })
                || (request.mode === 'navigate' && await cache.match('./'));
            if (saved) return saved;
            throw err;
        }
    }

    self.addEventListener('fetch', event => {
        const request = event.request;
        if (request.method !== 'GET' || request.headers.has('Authorization')) return;
        const own = request.url.startsWith(self.registration.scope);
        if (!own && !hosts.includes(new URL(request.url).hostname)) return;
        event.respondWith(networkFirst(request, own));
    });
})();