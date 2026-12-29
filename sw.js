// オフラインでも遊べるようにする。VER と FILES は tools/build.mjs が書き換える
const VER = '722c5551e2e0';
const FILES = ["./","css/style.css","fonts/OFL.txt","fonts/dela.woff2","fonts/zen-700.woff2","fonts/zen-900.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","index.html","manifest.webmanifest","privacy.html","src/audio/audio.js","src/core/math.js","src/core/save.js","src/data/roles.js","src/data/stars.js","src/data/teams.js","src/data/traits.js","src/main.js","src/modes/career.js","src/modes/challenge.js","src/modes/cup.js","src/modes/deep.js","src/modes/far.js","src/modes/records.js","src/modes/tutorial.js","src/modes/world.js","src/render/camera.js","src/render/character.js","src/render/fx.js","src/render/stadium.js","src/render/view.js","src/sim/ai.js","src/sim/ball.js","src/sim/finish.js","src/sim/keeper.js","src/sim/match.js","src/sim/relay.js","src/sim/save.js","src/sim/style.js","src/ui/club.js","src/ui/deep.js","src/ui/dom.js","src/ui/hud.js","src/ui/input.js","src/ui/play.js","src/ui/player.js","src/ui/posui.js","src/ui/road.js","src/ui/screens.js","vendor/three.LICENSE.txt","vendor/three.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open('isshu-' + VER).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('isshu-') && k !== 'isshu-' + VER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open('isshu-' + VER).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
