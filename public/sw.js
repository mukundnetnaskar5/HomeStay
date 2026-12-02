/* Aangan service worker — app shell + static caching.
 * Scope rules:
 *  - Only same-origin GET requests are handled.
 *  - /api/* and cross-origin (Supabase, Groq) are never intercepted.
 *  - Static assets: stale-while-revalidate.
 *  - Navigations: network-first, falling back to the last cached page, then /offline.
 */
const VERSION = "v1";
const STATIC_CACHE = `aangan-static-${VERSION}`;
const PAGE_CACHE = `aangan-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.endsWith(VERSION))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // skip Supabase/Groq/etc.
  if (url.pathname.startsWith("/api")) return; // never cache API

  const isStatic =
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/icon") ||
    url.pathname === "/manifest.webmanifest";

  if (isStatic) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(req));
  }
});

async function staleWhileRevalidate(req) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(req);
  const fetching = fetch(req)
    .then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => cached);
  return cached || fetching;
}

async function networkFirstPage(req) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const cached = await cache.match(req);
    return cached || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}
