// Funciona sin conexión: la app se pide a la red primero (para recibir mejoras) y cae a la copia guardada.
const V = 'playbit-v6';
const SHELL = ['./', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/figtree.woff2', 'fonts/modak.woff2', 'vendor/three.js',
  ...['app', 'backend', 'cars', 'core', 'countries', 'drive', 'fx', 'icons', 'kids', 'models', 'party', 'pics', 'play', 'road', 'splash', 'stage', 'store', 'toys', 'trivia', 'ui'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
  // Banderas en segundo plano, para jugar sin red
  const src = await (await caches.match('js/countries.js')).text(), c = await caches.open(V);
  const codes = [...src.matchAll(/^ \["([A-Z]{2})"/gm)].map(m => `flags/${m[1].toLowerCase()}.svg`);
  for (let i = 0; i < codes.length; i += 12) await Promise.allSettled(codes.slice(i, i + 12).map(async u => (await c.match(u)) || c.add(u)));
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  const fixed = /\/(flags|fonts|vendor|icons)\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(e.request, { ignoreSearch: true });
    if (fixed && hit) return hit;
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { if (hit) return hit; if (e.request.mode === 'navigate') return c.match('./'); throw err; }
  })());
});
