// Service worker. The build prepends VERSION (a hash of everything precached) and
// PRECACHE (the list of URLs), so any change to any file changes this file and
// the browser installs the new version. Never edit a version by hand.
//
// Rules (each one avoids a way a PWA gets stuck on an old version):
// - pages: network first (3 s limit), the cache only when offline or too slow;
// - /assets/: cache first — their names carry a content hash, so they never change;
// - everything else (share images, manifests, sitemap): straight to the network;
// - installing downloads with cache: "reload", skipping the HTTP cache;
// - a new version waits until the page asks for it (SKIP_WAITING): the page
//   offers an "Update" button and applies it on its own when the app is hidden.

/* global VERSION, PRECACHE */
const CACHE = `bs-${VERSION}`;
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("bs-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(page(request, url));
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(asset(request));
  }
});

async function page(request, url) {
  const network = fetch(request);
  network.catch(() => {}); // a late failure after a cache hit is not an error
  try {
    const res = await Promise.race([network, timeout(NETWORK_TIMEOUT_MS)]);
    if (res) return res;
  } catch {
    // offline: fall through to the cache
  }
  const cached = await cachedPage(url);
  if (cached) return cached;
  return network; // nothing cached: keep waiting for the network (or fail like a normal page)
}

// The cached copy of a page, ignoring the query (?s=1&t=… of shared links), then
// the language home, then the site root.
async function cachedPage(url) {
  const cache = await caches.open(CACHE);
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  const lang = path.split("/")[1];
  for (const candidate of [path, `/${lang}/`, "/"]) {
    const hit = await cache.match(candidate, { ignoreSearch: true });
    if (hit) return hit;
  }
  return null;
}

async function asset(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

const timeout = (ms) => new Promise((resolve) => setTimeout(() => resolve(null), ms));
