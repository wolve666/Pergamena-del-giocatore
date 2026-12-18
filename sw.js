// Service worker: rende la Pergamena installabile e usabile offline.
// Serve SEMPRE dalla sua cache: gli aggiornamenti li porta js/aggiorna.js, che scarica solo i file
// cambiati da GitHub e li mette in questa stessa cache (tutto o niente). Così pagina, codice e immagini
// sono sempre della stessa versione, anche nei minuti in cui GitHub Pages non si è ancora aggiornato.
const CACHE = 'pergamena-app';
const FILE = ['./', 'index.html', 'manifest.json', 'version.json', 'css/font.css', 'css/grimorio.css', 'css/pergamena.css',
  'js/lib/three.min.js', 'js/grimorio.js', 'js/lib/peerjs.min.js', 'js/stanza.js', 'js/ridisegno.js', 'js/demo-tavolo.js', 'js/tavolo.js', 'js/aggiorna.js', 'js/pergamena.js',
  'img/sfondo.jpg', 'img/logo.webp', 'img/logo-piccolo.webp', 'img/icon-192.png', 'img/icon-512.png',
  'fonts/almendra-latin-400-normal.woff2', 'fonts/almendra-latin-700-normal.woff2',
  'fonts/alegreya-sans-latin-400-normal.woff2', 'fonts/alegreya-sans-latin-500-normal.woff2', 'fonts/alegreya-sans-latin-700-normal.woff2'];
// Installazione: aggiunge solo i file che mancano (non sovrascrive quelli portati da un aggiornamento).
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILE.map(f => c.match(f).then(m => m || c.add(new Request(f, { cache: 'reload' })))))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // GitHub, PeerJS ecc.: rete normale
  const nav = r.mode === 'navigate';
  e.respondWith(caches.match(nav ? './' : r, { ignoreSearch: nav }).then(m => m || fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); }
    return res;
  }).catch(() => caches.match('./'))));
});
