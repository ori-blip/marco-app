// sw.js - lets the app install and open instantly. App files: cache first, refreshed in the background.
// The cloud data itself is never cached here (it is always live).
const CACHE = 'marco-20261215201115';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/data.js', 'src/ui.js',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const mine = url.origin === location.origin;
  const lib = url.hostname === 'cdn.jsdelivr.net';
  if (e.request.method !== 'GET' || (!mine && !lib)) return;     // database calls go straight to the network
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: mine });
    const fresh = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || fresh;
  }));
});

// Phone reminders (sent by the cloud's "reminders" function).
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { m = { title: 'Marco', body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Marco', {
    body: m.body || '', tag: m.tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
