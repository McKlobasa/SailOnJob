// Open water service worker.
// The page itself is fetched network-first, so every deploy reaches users as soon as they are online;
// the cached copy is only used offline (or when the network stalls). three.js is a pinned CDN version,
// so it is cache-first; fonts and icons are served from cache and refreshed in the background.
const CACHE = 'openwater-v1';
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    c.addAll(CORE),
    fetch(THREE, { mode: 'no-cors' }).then(r => c.put(THREE, r)).catch(() => {}),
  ])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function networkFirst(req, key) {
  return caches.open(CACHE).then(c => {
    const net = fetch(req, { cache: 'no-cache' }).then(r => {
      if (r.ok) c.put(key, r.clone());
      return r;
    });
    // fall back to the cached page if offline, or if the network is very slow (the fetch still refreshes the cache)
    const slow = new Promise(res => setTimeout(res, 6000)).then(() => c.match(key)).then(r => r || net);
    return Promise.race([net, slow]).catch(() => c.match(key).then(r => r || net));
  });
}

function cacheFirst(req) {
  return caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') c.put(req, r.clone());
    return r;
  })));
}

function staleWhileRevalidate(req) {
  return caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith(networkFirst(req, '/'));
  } else if (url.href === THREE) {
    e.respondWith(cacheFirst(req));
  } else if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com' ||
             (url.origin === location.origin && url.pathname.startsWith('/icons/'))) {
    e.respondWith(staleWhileRevalidate(req));
  } else if (url.origin === location.origin && url.pathname === '/manifest.webmanifest') {
    e.respondWith(networkFirst(req, '/manifest.webmanifest'));
  }
});
