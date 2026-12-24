/* Suivi Process : ouvre l'application même sans réseau. La page vient toujours du réseau quand il répond,
   donc une mise à jour arrive toute seule ; les fichiers ?v=… ne changent jamais et sont gardés. */
const V = '9fa7b4ca', CACHE = 'suivi-process-' + V, LISTE = ["./","manifest.webmanifest","img/icon-192.png","app/style.css?v=fbbbcaea41","app/config.js?v=21fa327d5f","app/firebase.js?v=dd7a8e557e","app/app.js?v=1e2257c4f5","app/xlsx.js?v=3120abba1f","app/pptx.js?v=4fb9eac5cf","app/tete.js?v=9fa7b4ca"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(LISTE.map(u => fetch(u, { cache: u.includes('?v=') ? 'default' : 'reload' }).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return c.put(u, r); })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('suivi-process-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || /\.apk$|version\.json$/.test(u.pathname)) return;
  if (u.search.startsWith('?v=')) { e.respondWith(caches.match(q).then(r => r || fetch(q).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(q, y)); } return x; }))); return; }
  const page = q.mode === 'navigate', net = fetch(page ? './' : q.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const y = r.clone(); caches.open(CACHE).then(c => c.put(page ? './' : q, y)); } return r; }); net.catch(() => {});
  const garde = () => caches.match(page ? './' : q);
  e.respondWith(Promise.race([net, new Promise(ok => setTimeout(ok, 5000)).then(async () => (await garde()) || net)]).catch(async x => { const r = await garde(); if (r) return r; throw x; }));
});
