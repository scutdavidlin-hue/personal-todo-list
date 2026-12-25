const CACHE_NAME = "personal-os-shell-planner-20261225-r5-aac070092d58";
// Keep exactly the previously published shell for still-open old clients.
const PREVIOUS_CACHE_NAME = "personal-os-shell-planner-20261222-fast-interactions-v2-calendar-format";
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
  "./planner/goal-periods.mjs",
  "./planner/planner-assets/static/chunks/86c61396-2a6677427a417a92.js",
  "./planner/planner-assets/static/chunks/936-60540a362891b8fe.js",
  "./planner/planner-assets/static/chunks/app/layout-6e9133d978154290.js",
  "./planner/planner-assets/static/chunks/app/page-ed0181d2b9093b55.js",
  "./planner/planner-assets/static/chunks/main-app-73a19eca7752a09a.js",
  "./planner/planner-assets/static/chunks/polyfills-42372ed130431b0a.js",
  "./planner/planner-assets/static/chunks/webpack-f98f580181e92b69.js",
  "./planner/planner-assets/static/css/862db0530276466b.css",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("personal-os-shell-") && key !== CACHE_NAME && key !== PREVIOUS_CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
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
      // Only immutable same-origin fingerprinted assets may be read from the
      // last known shell; never reuse old navigation, bridge, OAuth or data.
      try {
        if ((await caches.keys()).includes(PREVIOUS_CACHE_NAME)) {
          const prior = await caches.open(PREVIOUS_CACHE_NAME);
          const oldAsset = await prior.match(request);
          if (oldAsset) return oldAsset;
        }
      } catch { /* An unavailable previous cache must not prevent network loading. */ }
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
