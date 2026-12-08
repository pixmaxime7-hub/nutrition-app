/* NutriPanel : mode hors ligne.
   - La page elle-même : réseau d'abord (pour avoir toujours la dernière
     version), et la copie en cache si pas de connexion.
   - Polices et librairies : cache d'abord, mises à jour en arrière-plan.
   - Supabase et Open Food Facts : toujours le réseau, jamais de cache. */
const CACHE = 'nutripanel-v12';
const CORE = ['./', './index.html', './ciqual.json', './manifest.webmanifest', './icon-180-v2.png', './icon-192-v2.png', './icon-512-v2.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/supabase\.co$|openfoodfacts\.org$/.test(url.hostname)) return;

  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'))) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
