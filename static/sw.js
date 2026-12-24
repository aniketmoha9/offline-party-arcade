const CACHE_NAME = "party-arcade-v10";
const PRECACHE_URLS = [
  "/",
  "/manifest.json",
  "/static/icon.svg",
  "/static/styles.css",
  "/static/js/fx.js",
  "/static/js/net.js",
  "/static/js/app.js",
  "/static/js/games/contact.js",
  "/static/js/games/connect4.js",
  "/static/js/games/dobble.js",
  "/static/js/games/sequence.js",
  "/static/js/games/mafia.js",
  "/static/js/games/wordle.js",
  "/static/js/games/monopoly.js",
  "/static/js/games/imposter.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/") || url.pathname === "/ws") {
    return;
  }

  // Network-first with cache fallback so updates apply automatically when connected,
  // while Pass & Play loads 100% offline when the server isn't reachable.
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/")))
  );
});
