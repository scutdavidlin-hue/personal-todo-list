const CACHE_NAME = "personal-os-shell-planner-20261229-bridge-closure-c05476e2aaf9";
// Keep exactly the previously published shell for still-open old clients.
const PREVIOUS_CACHE_NAME = "personal-os-shell-planner-20261229-metadata-preview-90b05c64f7cd";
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
  "./planner/cloud-bridge-fe3ce9e181190945.mjs",
  "./planner/bridge-assets/cfe776d55e082786/core.js",
  "./planner/bridge-assets/cfe776d55e082786/cloud-client.js",
  "./planner/bridge-assets/cfe776d55e082786/calendar-view.js",
  "./planner/bridge-assets/cfe776d55e082786/goals.js",
  "./planner/bridge-assets/cfe776d55e082786/task-editor-core.mjs",
  "./planner/bridge-assets/cfe776d55e082786/follow-up-core.mjs",
  "./planner/bridge-assets/cfe776d55e082786/goal-periods.mjs",
  "./planner/icon-192-2d-v1.png",
  "./planner/icon-512-2d-v1.png",
  "./planner/apple-touch-2d-v1.png",
  "./planner/paper-motif-v1.png",
  "./planner/favicon-2d-v1.png",
  "./planner/manifest.webmanifest",
  "./planner/task-editor-core.mjs",
  "./planner/follow-up-core.mjs",
  "./planner/goal-periods.mjs",
  "./planner/planner-assets/static/css/00098e0a869495ea.css",
  "./planner/planner-assets/static/chunks/webpack-e61aaec43391640f.js",
  "./planner/planner-assets/static/chunks/281ac232-0db0651e9ef2464f.js",
  "./planner/planner-assets/static/chunks/980-e8e78c716de03dfc.js",
  "./planner/planner-assets/static/chunks/main-app-63bff6c81ff53637.js",
  "./planner/planner-assets/static/chunks/app/layout-0ef0588c75fcb92b.js",
  "./planner/planner-assets/static/chunks/app/page-c0120f9005c03fb5.js",
  "./planner/planner-assets/static/chunks/polyfills-42372ed130431b0a.js",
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

  // Fingerprinted Next assets and exact bridge URL are immutable; stable bridge/config stay network-first.
  const fingerprintedBridge = /^\/personal-todo-list\/planner\/cloud-bridge-[a-f0-9]{16}\.mjs$/.test(url.pathname);
  const fingerprintedBridgeDependency = /^\/personal-todo-list\/planner\/bridge-assets\/[a-f0-9]{16}\/(?:core\.js|cloud-client\.js|calendar-view\.js|goals\.js|task-editor-core\.mjs|follow-up-core\.mjs|goal-periods\.mjs)$/.test(url.pathname);
  if (fingerprintedBridge || fingerprintedBridgeDependency || (url.pathname.includes("/planner/planner-assets/static/") &&
      /-[a-f0-9]{12,}\.(?:js|css)$/i.test(url.pathname))) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      const hit = await cache.match(request);
      if (hit) return hit;
      // Only immutable same-origin fingerprinted assets may be read from the
      // last known shell; never reuse old navigation, mutable bridge, OAuth or data.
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
