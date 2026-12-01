// Venue Pad Deck offline cache.
// App page: network first (picks up updates), falls back to the saved copy.
// Pads, icons, fonts: saved the first time, then served from the device.
const SHELL = "pad-deck-shell-v1";
const PADS = "pad-deck-pads-v1";
const SHELL_FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== PADS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return; // let media range requests go straight through
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((r) => { const copy = r.clone(); caches.open(SHELL).then((c) => c.put("index.html", copy)); return r; })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  const isPad = url.origin === location.origin && url.pathname.includes("/pads/");
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  const bucket = isPad ? PADS : SHELL;
  if (isPad || isFont || url.origin === location.origin) {
    e.respondWith(
      caches.open(bucket).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const r = await fetch(req);
        if (r.ok || r.type === "opaque") c.put(req, r.clone());
        return r;
      })
    );
  }
});
