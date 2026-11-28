// Service worker: makes the app installable, and lets it reopen (and keep working
// for anything that doesn't need the AI) without a network connection.
// Static files use stale-while-revalidate. /api/* is never cached.
const CACHE = 'ass-static-v2';
const CORE = [
  '/', '/index.html', '/css/app.css', '/manifest.webmanifest',
  '/js/theme-init.js', '/js/app.js', '/js/ai.js', '/js/anim.js', '/js/audio.js', '/js/chars3d.js',
  '/js/design.js', '/js/gl3d.js', '/js/install.js', '/js/overlay.js', '/js/render2d.js', '/js/render3d.js',
  '/js/sample.js', '/js/scenery2d.js', '/js/scenery3d.js', '/js/sets3d.js', '/js/studio.js',
  '/data/library.json',
  '/fonts/Poppins-Regular.ttf', '/fonts/Poppins-Medium.ttf', '/fonts/Poppins-Bold.ttf', '/fonts/ArchivoBlack-Regular.ttf',
  '/icons/favicon.svg', '/icons/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  // Cache each file on its own, so one missing file can't stop the whole install.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {}))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (req.headers.has('range')) return; // let the browser handle media range requests

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) { network.catch(() => {}); return cached; }
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') { const home = await cache.match('/index.html'); if (home) return home; }
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});
