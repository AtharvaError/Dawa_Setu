// Offline: keep the app shell and the government lists on the phone after the first visit.
// Pages: network first (so a new deploy shows up), cached copy when offline. Hashed assets: cache first.
const CACHE = 'dawa-setu-v10';
const EXTRA = ['https://cdn.jsdelivr.net', 'https://tessdata.projectnaptha.com']; // tesseract files, cached after first use

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const page = await fetch('/', { cache: 'no-store' });
    const html = await page.clone().text();
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
    // The CDSCO alerts and Jan Aushadhi lists are lazy chunks; fetch it now so batch checks also work offline. Tesseract stays lazy (online first use).
    for (const a of [...assets]) {
      const js = await (await fetch(a)).text();
      for (const m of js.matchAll(/\.\/((?:alerts|jan_aushadhi|brands)-[\w-]+\.js)/g)) assets.push('/assets/' + m[1]);
    }
    await c.put('/', page);
    await c.addAll([...assets, '/manifest.webmanifest', '/icon-192.png', '/img/strip.webp', '/img/worry.webp', '/img/village.webp', '/fonts/mukta-800-dev.woff2', '/fonts/mukta-800-lat.woff2']);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  // ponytail: old hashed assets stay until the CACHE name changes; bump it if storage ever matters
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('/', copy)); return r; })
      .catch(() => caches.match('/')));
    return;
  }
  if (url.origin !== location.origin && !EXTRA.includes(url.origin)) return;
  e.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  })));
});
