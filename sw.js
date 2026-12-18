// Service worker: rende la Pergamena installabile e usabile offline (come quello del Grimorio).
// Pagina, codice e version.json: prima la rete, così gli aggiornamenti arrivano subito; poi la cache.
// Immagini, caratteri e librerie: prima la cache.
const CACHE = 'pergamena-cache-v10';
const FILE = ['./', 'index.html', 'manifest.json', 'css/font.css', 'css/grimorio.css', 'css/pergamena.css',
  'js/lib/three.min.js', 'js/grimorio.js', 'js/lib/peerjs.min.js', 'js/stanza.js', 'js/ridisegno.js', 'js/demo-tavolo.js', 'js/tavolo.js', 'js/pergamena.js',
  'img/sfondo.jpg', 'img/logo.webp', 'img/logo-piccolo.webp', 'img/icon-192.png', 'img/icon-512.png',
  'fonts/almendra-latin-400-normal.woff2', 'fonts/almendra-latin-700-normal.woff2',
  'fonts/alegreya-sans-latin-400-normal.woff2', 'fonts/alegreya-sans-latin-500-normal.woff2', 'fonts/alegreya-sans-latin-700-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), p = u.pathname;
  const fresh = r.mode === 'navigate' || /\.(html|js|css|json)$/.test(p);
  if (fresh) {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('./'))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
  }
});
