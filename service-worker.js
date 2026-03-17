const CACHE_NAME = 'kids-events-v1';
const SHELL = [
  '/', '/index.html', '/css/style.css',
  '/js/app.js', '/js/ticketmaster.js', '/js/skiddle.js',
  '/js/distance.js', '/js/events.js', '/js/settings.js',
  '/images/icon-192.svg', '/images/icon-512.svg', '/images/placeholder.svg',
  '/manifest.json',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Network-first for API calls
  if (url.hostname !== self.location.hostname) {
    e.respondWith(
      fetch(e.request).then(r => {
        if (r.ok) {
          const clone = r.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return r;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  // Cache-first for app shell
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(r => {
        if (r.ok) {
          const clone = r.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return r;
      });
    }).catch(() => { if (e.request.destination === 'document') return caches.match('/index.html'); })
  );
});
