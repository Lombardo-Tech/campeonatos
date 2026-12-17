const CACHE = 'campeonatos-pwa-23';
const assets = [
  './', 'index.html', 'inicio.html', 'registro.html', 'cuenta.html', 'crear-torneo.html',
  'pago.html', 'css/style.css', 'css/cup.css', 'css/matchday.css', 'js/matchday.js', 'js/private-bets.js', 'js/install.js', 'js/qrcode.js',
  'js/public.js', 'js/registration.js', 'js/bracket.js', 'js/knockout.js', 'js/common.js', 'js/acta.js', 'js/crests.js', 'js/champion.js', 'js/podium-share.js',
  'js/firebase.js', 'js/saas.js', 'js/locations.js', 'manifest.webmanifest',
  'img/favicon-192.png', 'img/favicon-512.png', 'offline.html'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('campeonatos-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.pathname.endsWith('.apk') || request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const navigation = request.mode === 'navigate';
  const path = url.href.slice(self.registration.scope.length).split('?')[0] || './';
  if (!navigation && !assets.includes(path)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, {cache:'no-cache'});
      if (!navigation && response.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(path, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return await caches.match(navigation ? 'offline.html' : path) || Response.error();
    }
  })());
});
