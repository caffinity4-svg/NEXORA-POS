// NEXORA POS Service Worker — Offline POS + Offline Inventory + Offline Accounting + Online Web SaaS
const CACHE_NAME = "nexora-pos-offline-v3";
const SHELL_URLS = ["/pos", "/inventory", "/accounting", "/manifest.json", "/icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS).catch(() => {}))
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

  // Static Next.js assets & icons: Stale-While-Revalidate so POS & Inventory UI work offline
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

  // /pos, /inventory and /accounting routes: Network-first with automatic offline cache fallback
  const isOfflineRoute =
    url.pathname === "/pos" ||
    url.pathname.startsWith("/pos/") ||
    url.pathname === "/inventory" ||
    url.pathname.startsWith("/inventory/") ||
    url.pathname === "/accounting" ||
    url.pathname.startsWith("/accounting/");

  if (isOfflineRoute) {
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
              caches.match(
                url.pathname.startsWith("/inventory")
                  ? "/inventory"
                  : url.pathname.startsWith("/accounting")
                  ? "/accounting"
                  : "/pos"
              ) ||
              new Response("Offline cache not ready yet. Please open this page once while online.", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          )
        )
    );
    return;
  }

  // All other routes remain Online-only; show friendly redirect to offline-ready modules
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline - NEXORA POS</title><style>body{font-family:system-ui,sans-serif;background:#0a0f1e;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{max-width:460px;background:#111827;border:1px solid #374151;border-radius:16px;padding:28px}.btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:18px}a{display:inline-block;padding:11px 16px;background:#d4af37;color:#0a0f1e;font-weight:700;border-radius:10px;text-decoration:none;font-size:13px}a.sec{background:#10b981;color:#052e16}a.acc{background:#3b82f6;color:#fff}</style></head><body><div class="card"><h2>You are currently Offline</h2><p style="color:#9ca3af;font-size:14px">Your <strong>POS Terminal</strong>, <strong>Inventory</strong>, and <strong>Accounting &amp; Office Expenses</strong> work 100% offline and auto-sync when online.</p><div class="btns"><a href="/pos">Open Offline POS →</a><a class="sec" href="/inventory">Inventory →</a><a class="acc" href="/accounting">Accounting &amp; Expenses →</a></div></div></body></html>`,
            { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
          )
      )
    );
  }
});
