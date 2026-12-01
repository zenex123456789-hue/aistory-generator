// Service worker: makes the app installable, and lets it reopen (and keep working
// for anything that doesn't need the AI) without a network connection.
// /api/* is never cached. See networkFirst / staleWhileRevalidate below.
const CACHE = 'ass-static-v16';
const CORE = [
  '/', '/index.html', '/css/app.css', '/manifest.webmanifest',
  '/js/theme-init.js', '/js/app.js', '/js/ai.js', '/js/anim.js', '/js/audio.js', '/js/bodies2d.js', '/js/bodies3d.js', '/js/body.js', '/js/cartoon2d.js', '/js/chars3d.js',
  '/js/cosmic.js', '/js/design.js', '/js/fx.js', '/js/fx-more.js', '/js/fx-schema.js', '/js/gfx.js', '/js/gfx-schema.js', '/js/refs.js', '/js/gl3d.js', '/js/impact.js', '/js/install.js', '/js/motion.js', '/js/moves.js', '/js/speech.js', '/js/sizes.js', '/js/overlay.js', '/js/render2d.js', '/js/render3d.js',
  '/js/ambient.js', '/js/assets2d.js', '/js/assets3d.js', '/js/life.js', '/js/props.js', '/js/floors.js', '/js/crowd.js', '/js/places.js', '/js/placekit.js',
  '/js/powers.js', '/js/packkit.js', '/js/packs.js', '/js/packs-anime.js', '/js/packs-anime2.js', '/js/packs-hero.js',
  '/js/sample.js', '/js/scenery2d.js', '/js/scenery3d.js', '/js/sets3d.js', '/js/studio.js',
  '/data/library.json', '/data/effects.json', '/data/graphics.json',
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

// Pages, scripts and styles: ask the network first so a new deploy shows up on the very next open. If the network is
// slow (for example a sleeping free-plan server waking up) or offline, show the saved copy straight away instead of waiting.
const FRESH_MS = 4000;
const isCode = (req, url) => req.mode === 'navigate' || url.pathname === '/' || /\.(?:html|js|css|json|webmanifest)$/.test(url.pathname);

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => { if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()); return res; });
  net.catch(() => {}); // a late or failed answer must not be reported as unhandled
  let timer;
  const slow = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('slow')), FRESH_MS); });
  try { return await Promise.race([net, slow]); }
  catch {
    const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' }) || (req.mode === 'navigate' ? await cache.match('/index.html') : undefined);
    if (cached) return cached;
    try { return await net; } catch { return new Response('Offline', { status: 503, statusText: 'Offline' }); }
  } finally { clearTimeout(timer); }
}

// Fonts, icons and pictures rarely change: serve the saved copy and refresh it quietly in the background.
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const network = fetch(req).then((res) => { if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()); return res; }).catch(() => null);
  if (cached) { network.catch(() => {}); return cached; }
  return (await network) || new Response('Offline', { status: 503, statusText: 'Offline' });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/.well-known/')) return;
  if (req.headers.has('range')) return; // let the browser handle media range requests
  e.respondWith(isCode(req, url) ? networkFirst(req) : staleWhileRevalidate(req));
});
