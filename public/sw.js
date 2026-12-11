// Offline-Cache: App startet auch ohne Internet. /api wird nie zwischengespeichert.
const CACHE = "lern-zentrale-v4";
const FILES = ["./", "index.html", "inhalte.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "img/mathilda.png", "img/papa.png", "img/hoop.svg", "img/ball.svg", "einheiten/en-unit2.html", "einheiten/nl-les34.html", "einheiten/noten-detektiv.html"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // Netz zuerst (immer aktuell), offline aus dem Cache
  e.respondWith(fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
