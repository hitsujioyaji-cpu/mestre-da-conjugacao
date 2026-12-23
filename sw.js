// Service worker: makes the app work offline once it has been opened online.
// Bump VERSION whenever you change index.html so installed copies pick up the update.
const VERSION = 'v10';
const CACHE = `conjugation-master-${VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/pt-icon-192.png',
  './icons/pt-icon-512.png',
  './icons/pt-icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never stores stale files
  event.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' })))
  ));
  self.skipWaiting();
});

// Other apps live on the same address, so only delete this app's own old copies.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('conjugation-master-') && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Pages: network first (so updates show up), fall back to the cached copy offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // App manifest: network first too, so the browser always sees the current app identity/name/icons.
  if (new URL(req.url).pathname.endsWith('/manifest.webmanifest')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./manifest.webmanifest', copy));
          return res;
        })
        .catch(() => caches.match('./manifest.webmanifest'))
    );
    return;
  }

  // Everything else (icons, Tailwind CDN script, Google Fonts): cache first,
  // refresh the cache in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
