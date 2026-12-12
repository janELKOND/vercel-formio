// Formio service worker – HTML vždy zo siete (aby sa nové verzie hneď prejavili), offline záloha z cache.
const CACHE = 'formio-v10';
const FILES = ['/', '/app.css', '/config.js', '/calc.js', '/menu.js', '/app.js', '/merania.html', '/merania.js', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // pixel, Clarity, Cal.com, Supabase idú priamo
  // Všetko najprv zo siete, aby sa nikdy nestretlo nové HTML so starým skriptom. Cache je len offline záloha.
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && !url.search) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  );
});
