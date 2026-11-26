const CACHE_NAME = 'moreira-v10';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/logo.png',
  '/icon.ico',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    STATIC_ASSETS.map((url) =>
      fetch(url, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) return cache.put(url, res);
        })
        .catch(() => {})
    )
  );

  // Parse index.html and pre-cache all hashed Vite JS/CSS bundles (/assets/*)
  try {
    const indexRes = await cache.match('/') || await cache.match('/index.html');
    if (indexRes) {
      const html = await indexRes.clone().text();
      const assetMatches = html.match(/\/assets\/[^"'\s>]+/g) || [];
      const uniqueAssets = [...new Set(assetMatches)];
      await Promise.all(
        uniqueAssets.map((assetUrl) =>
          fetch(assetUrl)
            .then((res) => {
              if (res && res.ok) return cache.put(assetUrl, res);
            })
            .catch(() => {})
        )
      );
    }
  } catch {
    // ignore
  }
}

function fetchWithTimeout(request, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Network timeout')), timeoutMs);
    fetch(request, { cache: 'no-store' })
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

// Install: pre-cache shell + hashed JS/CSS bundles & activate immediately
self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell());
  self.skipWaiting();
});

// Activate: remove older caches (preserving CACHE_NAME) and claim all tabs
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Fetch strategy
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (!url.protocol.startsWith('http')) return;

  // Cache Google Fonts so typography works offline too
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request)
          .then((res) => {
            if (res && res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 200 }));
      })
    );
    return;
  }

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Never cache version.json or sw.js
  if (url.pathname === '/version.json' || url.pathname === '/sw.js') {
    event.respondWith(
      fetchWithTimeout(event.request, 2000).catch(
        () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })
      )
    );
    return;
  }

  // SPA Navigation requests (/, /clientes, /orcamentos, /ordens, /relatorios, etc.):
  // Try network with 2.5s timeout; if offline or ISP dropped, serve cached index.html immediately!
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetchWithTimeout(event.request, 2500)
        .then((response) => {
          if (response && response.ok) {
            const clone1 = response.clone();
            const clone2 = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/', clone1);
              cache.put('/index.html', clone2);
            }).catch(() => {});
            return response;
          }
          throw new Error('Bad navigation response');
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedRoot = (await cache.match('/')) || (await cache.match('/index.html')) || (await caches.match('/')) || (await caches.match('/index.html'));
          return cachedRoot || new Response('Aplicativo offline. Conecte-se uma vez para salvar o sistema no computador.', { status: 503 });
        })
    );
    return;
  }

  // Hashed Vite assets (/assets/*) and static files: cache-first with network fallback
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const fallback = await caches.match(event.request);
          return fallback || new Response('', { status: 504 });
        });
    })
  );
});
