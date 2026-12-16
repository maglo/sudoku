// Bump VERSION whenever any file changes, so phones pick up the new copy.
const VERSION = "sudoku-v2";
const FILES = [
  "./", "./index.html", "./manifest.webmanifest",
  "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./fonts/familjen-grotesk-latin-400-normal.woff2", "./fonts/familjen-grotesk-latin-500-normal.woff2",
  "./fonts/familjen-grotesk-latin-600-normal.woff2", "./fonts/familjen-grotesk-latin-700-normal.woff2",
  "./fonts/fraunces-latin-400-normal.woff2", "./fonts/fraunces-latin-600-normal.woff2"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Cache first: the game starts instantly and works with no network at all.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit ||
      fetch(e.request).catch(() => e.request.mode === "navigate" ? caches.match("./index.html") : Response.error()))
  );
});
