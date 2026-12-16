// sw.js - lets the app install and open instantly. App files: cache first, refreshed in the background.
// The cloud data itself is never cached here (it is always live).
const CACHE = 'marco-20261215222847';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/data.js', 'src/ui.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png'];

// The database library (same URL as in src/data.js) and every module it imports, so the very first
// start without internet works too. Best effort: a CDN hiccup must not stop the app from installing.
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';
async function cacheLib(c) {
  const seen = new Set(), todo = [LIB];
  while (todo.length && seen.size < 40) {
    const u = todo.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    const r = await fetch(u, { cache: 'reload' });
    if (!r.ok) return;
    const text = await r.clone().text();
    await c.put(u, r);
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["'](\/npm\/[^"']+)["']/g)) todo.push(new URL(m[1], u).href);
  }
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))),
    cacheLib(c).catch(() => {}),
  ])).then(() => self.skipWaiting()));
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
  // badge: a white face on a clear background, because Android draws it as a one-colour mask in the status bar.
  e.waitUntil(self.registration.showNotification(m.title || 'Marco', {
    body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: './' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});

// The browser renewed this phone's push address: subscribe again and tell the cloud, so reminders keep coming.
// (If the browser doesn't say what the old address was, Settings shows Reminders as off and one tap fixes it.)
const FN = 'https://tuzpclofiakkoyxuteae.supabase.co/functions/v1/reminders';
const KEY = 'sb_publishable_ySLoZW8tMNbtflEjxf09qQ_UJjl1_qt';   // public by design (same as src/data.js)
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const old = e.oldSubscription;
    const key = old?.options?.applicationServerKey || (await (await fetch(FN, { headers: { apikey: KEY } })).json()).key;
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    if (!old) return;
    const j = sub.toJSON();
    await fetch(FN, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ resub: { old: old.endpoint, endpoint: j.endpoint, keys: j.keys } }) });
  })());
});
