const CACHE_NAME = "personal-os-shell-planner-20261214-v14";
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
  "./planner/icon-192-orbit-v4.png",
  "./planner/icon-512-orbit-v4.png",
  "./planner/apple-touch-orbit-v4.png",
  "./planner/brand-orbit-v4.png",
  "./planner/favicon-orbit-v4.png",
  "./planner/manifest.webmanifest",
  "./planner/task-editor-core.mjs",
  "./planner/follow-up-core.mjs",
  "./planner/planner-assets/static/chunks/130-14c4406408ca954d.js",
  "./planner/planner-assets/static/chunks/756a9ece-433924cf5e690cc1.js",
  "./planner/planner-assets/static/chunks/app/layout-d28e01a305b37be4.js",
  "./planner/planner-assets/static/chunks/app/page-39ec293b87d1d44c.js",
  "./planner/planner-assets/static/chunks/main-app-64df09b78e723d9f.js",
  "./planner/planner-assets/static/chunks/polyfills-42372ed130431b0a.js",
  "./planner/planner-assets/static/chunks/webpack-2169c0508a710cbc.js",
  "./planner/planner-assets/static/css/22492d6feaa0e625.css",
  "./planner/planner-assets/static/css/59d3afbdce7e29cb.css"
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
