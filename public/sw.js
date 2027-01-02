// Funciona sin conexión: la app se pide a la red primero (para recibir mejoras) y cae a la copia guardada.
const V = 'playbit-v37';
const SHELL = ['./', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/figtree.woff2', 'fonts/modak.woff2', 'vendor/three-2.js',
  ...['air', 'aircraft', 'app', 'avatares', 'backend', 'billar', 'board', 'boardscene', 'cars', 'core', 'countries', 'deportes', 'drive', 'escena', 'expertos', 'express', 'flipper', 'frases', 'futbol', 'fx', 'golazo', 'golf', 'hang', 'hoyos', 'icons', 'inventos', 'kids', 'letras', 'match', 'medallas', 'models', 'palabras', 'party', 'pics', 'pinball', 'play', 'progress', 'road', 'salon', 'sparks', 'siluetas', 'soft', 'splash', 'squad', 'stage', 'store', 'taco', 'toys', 'trivia', 'trivia-mas', 'ui'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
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
  // Fijos: nunca se vuelven a pedir. Si cambia uno de vendor hay que darle otro nombre (three-2.js, three-3.js...)
  const fixed = /\/(flags|fonts|vendor|icons)\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(e.request, { ignoreSearch: true });
    if (fixed && hit) return hit;
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { if (hit) return hit; if (e.request.mode === 'navigate') return c.match('./'); throw err; }
  })());
});

/* Avisos: llegan aunque la app esté cerrada */
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { /* aviso sin texto */ }
  e.waitUntil((async () => {
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'aviso' });
    await self.registration.showNotification(m.title || 'playbit', { body: m.body || 'Tienes novedades', tag: m.tag, renotify: !!m.tag, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', lang: 'es', data: { url: m.url || './#notificaciones' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!c) return self.clients.openWindow(url);
    c.postMessage({ type: 'abrir', hash: new URL(url).hash }); return c.focus();
  })());
});
