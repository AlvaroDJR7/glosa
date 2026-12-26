// Glosa: la app abre aunque no haya conexión (los datos necesitan internet).
const CACHE = 'glosa-v3';
const FILES = ['./', './index.html', './estilos.css', './app.js', './comun.js', './config.js', './fsrs.js', './juego.js', './hoy.js', './anadir.js', './palabras.js', './biblioteca.js', './repasar.js', './progreso.js', './reto.js', './manifest.webmanifest', './icono-180.png', './icono-192.png', './icono-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const propio = u.origin === location.origin, libreria = u.hostname === 'cdn.jsdelivr.net' || u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com');
  if (!propio && !libreria) return; // los datos y la IA nunca se guardan aquí
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
