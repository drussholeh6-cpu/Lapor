/* ══════════════════════════════════════════════════════════════
   PantauKota — Service Worker (PWA)
   Offline caching, fast loading & background sync resilience
   ══════════════════════════════════════════════════════════════ */

const CACHE_NAME = 'pantaukota-v9';
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/glass.css',
  '/theme-init.js',
  '/chat.js',
  '/script.js',
  '/manifest.webmanifest',
  '/icons/logo.png',
  '/icons/favicon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet/leaflet.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // API responses are marked no-store by the server and may contain private data.
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Static Assets: Stale-While-Revalidate
  const updatePromise = fetch(request).then((networkResponse) => {
    if (networkResponse && networkResponse.status === 200) {
      return caches.open(CACHE_NAME)
        .then((cache) => cache.put(request, networkResponse.clone()))
        .then(() => networkResponse)
        .catch((error) => {
          console.warn('[SW] Static cache update failed:', error);
          return networkResponse;
        });
    }
    return networkResponse;
  });

  event.waitUntil(updatePromise.then(() => undefined, () => undefined));
  event.respondWith(
    caches.match(request).then((cachedResponse) => (
      cachedResponse || updatePromise.catch(() => caches.match(request))
    ))
  );
});
