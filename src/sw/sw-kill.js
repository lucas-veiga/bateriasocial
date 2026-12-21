// Emergency service worker: deploy it (SW_KILL=1 npm run build) if a broken
// service worker ever reaches users. It takes over right away, deletes every
// cache, unregisters itself and reloads open pages, which then load straight
// from the network. Afterwards, a normal build brings the real one back.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url);
  })());
});
