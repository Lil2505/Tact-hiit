/* TACT'HIIT — Service Worker
 *
 * Stratégies :
 *  - pages (navigation) : réseau d'abord (contenu à jour), repli sur le cache hors ligne ;
 *  - ressources Next (/_next/static, fichiers hachés et immuables) : cache d'abord ;
 *  - autres ressources du site (icônes, manifest) : cache puis mise à jour en arrière-plan.
 * Les séances étant stockées dans le navigateur (localStorage), elles restent consultables
 * et jouables hors connexion dès que l'application a été chargée une fois.
 */
const VERSION = "v1";
const CACHE = `tacthiit-${VERSION}`;
const ROUTES = ["/", "/generer", "/seance", "/entrainement", "/bibliotheque", "/seances", "/profil", "/partage", "/admin"];
const ASSETS = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icon.svg"];

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(ASSETS).catch(() => {});
  const assetUrls = new Set();
  await Promise.all(
    ROUTES.map(async (route) => {
      try {
        const res = await fetch(route, { credentials: "same-origin" });
        if (!res.ok) return;
        const html = await res.clone().text();
        await cache.put(route, res);
        for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assetUrls.add(m[0]);
      } catch {
        /* hors ligne pendant l'installation : la page sera mise en cache à la première visite */
      }
    }),
  );
  await Promise.all(
    [...assetUrls].map((u) =>
      cache.match(u).then((hit) => hit || fetch(u).then((r) => r.ok && cache.put(u, r)).catch(() => {})),
    ),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("tacthiit-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  try {
    const res = await Promise.race([fetch(request), timeout(4000)]);
    if (res.ok) cache.put(url.pathname, res.clone());
    return res;
  } catch {
    return (
      (await cache.match(url.pathname)) ||
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match("/")) ||
      new Response("Hors ligne", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Données RSC des navigations côté client : toujours le réseau (Next.js repasse en navigation classique en cas d'échec).
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (!url.pathname.startsWith("/_next/")) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
