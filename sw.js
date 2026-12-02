/* MY SCRIPTS — service worker: funziona anche senza rete */
const VER = 'ms-v5';
const CORE = ['./', './index.html', './data.js', './engine.js', './app.js', './spell.js', './editor.js', './views.js', './io.js', './boot.js', './style.css', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    /* i file dell'app: prima la rete (gli aggiornamenti arrivano), poi la copia */
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
  } else {
    /* icone, dizionari e librerie: copia subito (così vanno anche offline), poi aggiorna */
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); } return res; })));
  }
});
