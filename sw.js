// Moon finder service worker: keeps the app on the phone so it opens with no signal.
// When any app file changes, raise VERSION (keep it equal to APP_VERSION in index.html).
const VERSION = '1.2.1';
const CACHE = 'moon-finder-' + VERSION;
const FONTS = 'moon-finder-fonts';
const TERRAIN = 'moon-finder-terrain'; // elevation tiles, kept across app updates
const SHELL = 'index.html'; // the app itself: required for offline use
const EXTRAS = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-192.png',
                'maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png'];
const abs = u => new URL(u, self.registration.scope).href;

// Save a clean copy: no Vary / encoding headers and no redirect flag, so the saved copy
// always matches when the phone asks for it offline.
async function save(cache, url, keys) {
  const res = await fetch(new Request(abs(url), { cache: 'reload' }));
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const h = new Headers();
  for (const k of ['content-type', 'last-modified', 'etag']) { const v = res.headers.get(k); if (v) h.set(k, v); }
  const body = await res.arrayBuffer();
  for (const key of keys || [url]) await cache.put(abs(key), new Response(body, { status: 200, headers: h }));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await save(c, SHELL, [SHELL, './']);                                  // must succeed
    await Promise.allSettled(EXTRAS.map(u => save(c, u)));                // best effort
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('moon-finder-') && k !== CACHE && k !== FONTS && k !== TERRAIN) await caches.delete(k);
    await self.clients.claim();
  })());
});

// The page asks for this when you tap "Update available".
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

const OPTS = { ignoreSearch: true, ignoreVary: true };
async function findShell() {
  return (await caches.match(abs(SHELL), OPTS)) || (await caches.match(abs('./'), OPTS));
}
async function offlinePage() {
  const saved = [];
  for (const k of await caches.keys()) saved.push(k + ': ' + (await (await caches.open(k)).keys()).length + ' files');
  const html = `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Moon finder</title><body style="margin:0;padding:32px 20px;background:#070b18;color:#ecebe4;font:16px/1.5 system-ui,sans-serif">
<h1 style="font-size:28px;margin:0 0 12px">Moon finder isn't saved yet</h1>
<p>The offline copy wasn't found on this phone. Turn off airplane mode, open the app once and wait for
"works offline" at the bottom of the page. After that it opens without signal.</p>
<p style="color:#9aa3b8;font-size:13px">Service worker ${VERSION} · saved: ${saved.join('; ') || 'nothing'}</p></body>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Opening the app (any page inside it): always the saved app, network only if not saved yet.
  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith((async () => (await findShell()) || fetch(req).catch(offlinePage))());
    return;
  }

  // App files: saved copy first.
  if (url.origin === location.origin) {
    e.respondWith((async () => (await caches.match(req, OPTS)) || fetch(req).catch(() => Response.error()))());
    return;
  }

  // Elevation tiles: saved copy first (they never change), so terrain works offline.
  if (url.pathname.includes('/terrarium/')) {
    e.respondWith((async () => {
      const c = await caches.open(TERRAIN);
      const hit = await c.match(req, OPTS);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    })());
    return;
  }

  // Web font: use the saved copy, refresh it in the background when online.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONTS);
      const hit = await c.match(req, OPTS);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; })
                            .catch(() => hit || Response.error());
      return hit || net;
    })());
  }
});
