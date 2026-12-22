// オフラインでも遊べるようにする。VER と FILES は tools/build.mjs が書き換える
const VER = 'dev';
const FILES = [];
self.addEventListener('install', (e) => e.waitUntil(caches.open('isshu-' + VER).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('isshu-') && k !== 'isshu-' + VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open('isshu-' + VER).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
