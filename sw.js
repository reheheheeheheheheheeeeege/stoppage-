// Keeps the page itself available offline (always fresh when online) and opens the match when an alert is tapped.
const NAME = 'stoppage-shell';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(x => { if (x.ok && !x.redirected && x.type === 'basic') { const y = x.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(r, y))); } return x; }).catch(async err => (await caches.match(r, { cacheName: NAME })) || Promise.reject(err)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); const to = e.notification.data; e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { if (!l.length) return self.clients.openWindow('./' + to); l[0].postMessage({ go: to }); return l[0].focus(); })); });
