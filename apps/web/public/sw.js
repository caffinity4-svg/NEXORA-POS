// NEXORA POS Service Worker — POS-only Offline Support + Online Web SaaS
const CACHE_NAME = "nexora-pos-offline-v1";
const POS_SHELL_URLS = ["/pos", "/manifest.json", "/icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(POS_SHELL_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API calls
  if (url.pathname.startsWith("/api/")) return;

  // Static Next.js assets & icons: Stale-While-Revalidate so POS UI works offline
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json"
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // /pos route: Network-first with automatic offline cache fallback
  if (url.pathname === "/pos" || url.pathname.startsWith("/pos/")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then(
            (cached) =>
              cached ||
              caches.match("/pos") ||
              new Response("POS offline cache not ready yet. Please open /pos once while online.", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          )
        )
    );
    return;
  }

  // All other routes remain Online-only; show friendly redirect to /pos if offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline - NEXORA POS</title><style>body{font-family:system-ui,sans-serif;background:#0a0f1e;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{max-width:420px;background:#111827;border:1px solid #374151;border-radius:16px;padding:28px}a{display:inline-block;margin-top:16px;padding:12px 20px;background:#d4af37;color:#0a0f1e;font-weight:700;border-radius:10px;text-decoration:none}</style></head><body><div class="card"><h2>You are currently Offline</h2><p style="color:#9ca3af;font-size:14px">Dashboard, Reports &amp; Admin require internet. Your <strong>POS Terminal</strong> works 100% offline and auto-syncs when online.</p><a href="/pos">Open Offline POS Terminal →</a></div></body></html>`,
            { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
          )
      )
    );
  }
});
