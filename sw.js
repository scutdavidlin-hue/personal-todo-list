const CACHE_NAME = "personal-os-shell-planner-20261216-instant-shell-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./today.html",
  "./planner/",
  "./planner-entry.js",
  "./runtime-config.js",
  "./manifest.webmanifest",
  "./src/core.js",
  "./src/cloud-client.js",
  "./src/goals.js",
  "./src/calendar-view.js",
  "./planner/cloud-bridge.mjs",
  "./planner/icon-192-2d-v1.png",
  "./planner/icon-512-2d-v1.png",
  "./planner/apple-touch-2d-v1.png",
  "./planner/paper-motif-v1.png",
  "./planner/favicon-2d-v1.png",
  "./planner/manifest.webmanifest",
  "./planner/task-editor-core.mjs",
  "./planner/follow-up-core.mjs",
  "./planner/planner-assets/static/css/529ccabe7661ae70.css",
  "./planner/planner-assets/static/chunks/webpack-707e7814a00cf125.js",
  "./planner/planner-assets/static/chunks/4783e1a2-00298594ee0860ae.js",
  "./planner/planner-assets/static/chunks/264-5d0012d6ad5625c1.js",
  "./planner/planner-assets/static/chunks/main-app-d930b8106ff4943e.js",
  "./planner/planner-assets/static/chunks/app/layout-2229c67c636a38d9.js",
  "./planner/planner-assets/static/chunks/app/page-cfe1e37056dcf03b.js",
  "./planner/planner-assets/static/chunks/polyfills-42372ed130431b0a.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("personal-os-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

async function networkFirst(request, fallbackPath) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || cache.match(fallbackPath);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    if (["code", "access_token", "refresh_token", "error"].some(key => url.searchParams.has(key))) return;
    const fallback = url.pathname.includes("/planner/") ? "./planner/" : "./index.html";
    // Only the public, query-free launch document may paint from disk.
    // Auth callbacks, API calls, task/calendar data and their caches are unchanged.
    const canonical = new URL("./planner/", self.registration.scope);
    if (url.href === canonical.href) {
      const stored = caches.open(CACHE_NAME).then(cache => cache.match(request)).catch(() => undefined);
      const update = stored.then(() => networkFirst(request, "./planner/"));
      event.waitUntil(update.then(() => undefined, () => undefined));
      event.respondWith(stored.then(hit => hit || update));
      return;
    }
    event.respondWith(networkFirst(request, fallback));
    return;
  }

  // Fingerprinted Next assets are immutable; mutable bridge/config remain network-first.
  if (url.pathname.includes("/planner/planner-assets/static/") &&
      /-[a-f0-9]{12,}\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
    return;
  }

  if (/\.(?:m?js|css)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request, url.pathname));
    return;
  }

  event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) cache.put(request, response.clone());
    return response;
  }));
});
