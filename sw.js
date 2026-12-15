// Guarda la app en el teléfono para que funcione sin internet en campo.
// Cambia la versión cada vez que actualices los archivos para que los teléfonos reciban la nueva.
const CACHE = 'limpieza-solem-v13';
const FILES = ['./', './index.html', './manifest.webmanifest', './logo.png', './icon-192.png', './icon-512.png', './icon-maskable.png', './apple-touch-icon.png',
  './libs/jspdf.umd.min.js', './libs/jspdf.plugin.autotable.min.js', './libs/xlsx.full.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Las fotos se guardan dentro del celular; esta parte las entrega a la app como /_blob/<id>
function fotoGuardada(id) {
  return new Promise(ok => {
    const r = indexedDB.open('limpieza-solem', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'path' }); if (!d.objectStoreNames.contains('assets')) d.createObjectStore('assets', { keyPath: 'id' }); };
    r.onerror = () => ok(null);
    r.onsuccess = () => { try { const q = r.result.transaction('assets').objectStore('assets').get(id); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (_) { ok(null); } };
  });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/_blob/')) {
    e.respondWith(fotoGuardada(decodeURIComponent(url.pathname.slice(7))).then(a => a ? new Response(a.blob, { headers: { 'Content-Type': a.type || 'image/jpeg' } }) : new Response('', { status: 404 })));
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const guardada = await cache.match(e.request, { ignoreSearch: true });
      const nueva = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => null);
      if (guardada) { e.waitUntil(nueva); return guardada; }
      return (await nueva) || (await cache.match('./index.html')) || Response.error();
    })
  );
});
