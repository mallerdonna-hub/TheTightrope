// Opens the app without a signal. Always prefers the live version; never touches /api/.
const V = 'v12', FILES = ['/', '/styles.css', '/app.js', '/score.js', '/brand.js', '/manifest.webmanifest', '/icons/192.png', ...['b400', 'b600', 'b700', 'c700', 'c800'].map(f => `/fonts/${f}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('push', e => { let m = {}; try { m = e.data.json() } catch {} e.waitUntil(self.registration.showNotification(m.title || 'Jog4UrGrog', { body: m.body || '', tag: m.tag, icon: '/icons/192.png', badge: '/icons/badge.png' })) });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('/'))) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith((async () => { const c = await caches.open(V), hit = await c.match(u.pathname);
    const live = fetch(e.request).then(r => { if (r.ok) c.put(u.pathname, r.clone()); return r });
    if (!hit) return live; if (u.pathname.startsWith('/fonts/')) { live.catch(() => {}); return hit }
    return Promise.race([live.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 2500))]) })());
});
