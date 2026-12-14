const CACHE_NAME = "personal-os-shell-planner-20261214-v8";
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
  "./planner/planner-assets/static/chunks/402-b2101d9411ea41a3.js",
  "./planner/planner-assets/static/chunks/app/layout-ce9207181e33e109.js",
  "./planner/planner-assets/static/chunks/app/page-ac170386a05f6d80.js",
  "./planner/planner-assets/static/chunks/d1854134-26dc40b955a8be5c.js",
  "./planner/planner-assets/static/chunks/main-app-dff2462b0e285ee1.js",
  "./planner/planner-assets/static/chunks/polyfills-42372ed130431b0a.js",
  "./planner/planner-assets/static/chunks/webpack-579ecbebf1dda03c.js",
  "./planner/planner-assets/static/css/22492d6feaa0e625.css",
  "./planner/planner-assets/static/css/cd9ff605a299746d.css"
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
