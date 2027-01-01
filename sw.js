// sw.js - Solo Marco installs, opens instantly offline, and takes nudge answers right on the lock screen.
// The app's files are kept as one whole version per publish (never single newer files in an older version), under a name
// with this address in it: the icon at /marco-app/ and the page at /marco-solo/ share one storage and must not clear each other.
const HERE = '@' + new URL('./', self.location.href).pathname, CACHE = 'solo-20270101010013' + HERE;
const SHELL = ['./', 'index.html', 'base.css', 'solo.css', 'manifest.webmanifest', 'src/app.js', 'src/face.js', 'src/alive.js', 'src/runs.js', 'src/ranks.js', 'src/rank-art.js', 'src/rank-ui.js', 'src/voice.js', 'src/chat.js', 'src/board.js', 'src/brain.js', 'src/backup.js', 'src/account.js', 'src/works.js', 'src/habit.js', 'src/hours.js',
  'src/nudge.js', 'src/config.js', 'src/link.js', 'src/marco.js', 'src/tz.js', 'src/supabase.js', 'src/install.js', 'src/hello.js',
  'src/friends.js', 'src/friends-ui.js', 'src/friends-chat.js', 'src/friends-photo.js', 'src/friends-order.js', 'src/camera.js', 'src/screen.js', 'src/friends-live.js', 'src/friends-face.js', 'src/friends-group.js', 'src/friends-share.js', 'src/looks.js', 'src/friends-words.js', 'src/friends-rules.js', 'src/qrcode.js', 'privacy.html', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png'];

const fill = c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(fill).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Only this address's older versions: its own, those from before names had an address, and at the old address the old app's.
  const mine = k => k !== CACHE && (k.endsWith(HERE) || (/^solo-(v1|\d+)$/.test(k) && !HERE.includes('marco-app')) || (/^marco-/.test(k) && HERE.includes('marco-app')));
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(mine).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;     // the cloud and fonts go to the network
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    if (e.request.mode === 'navigate') e.waitUntil(fill(c).catch(() => {}));       // our files are gone (the old Marco app, opened on this phone, clears them): keep them again
    return fetch(e.request).catch(() => new Response('Offline', { status: 503, statusText: 'Offline' }));
  }));
});

// A nudge from the cloud: { title, body, tag, day, ids, open, actions:[{action,title}], replies:{action: line} }. ids = the habits it is about (app.js, unring)
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { m = { title: 'Marco', body: e.data?.text() }; }
  // Also check for a newer sw.js, so a fix to how nudges look reaches the phone without opening the app first.
  // A message about a habit stands till it is done; the next day it goes, like the word after a Done.
  const old = async () => { for (const n of await self.registration.getNotifications()) if (n.tag === 'reply' || (/^(h:|last:|mid)/.test(n.tag) && n.data?.day && n.data.day < m.day)) n.close(); };
  e.waitUntil(Promise.all([old().catch(() => {}).then(() => show(m)), self.registration.update().catch(() => {})]));
});
// Android puts the title on one line with the site name (ori-blip.github.io), so a habit's name was cut to "Put on Te…".
// The title is just Marco; the message (habit name first) goes in the body, which has the whole width (Ori, 2026-12-21).
const join = (t, b) => !t ? b : !b ? t : t + (/[.?!…]$/.test(t) ? ' ' : '. ') + b;
// The closed notification shows one line of the body, so it must fit (Ori, 2026-12-22: "Sleep report? Tonig…", then
// "Slept ok? Tonight’s the com…"). The phone showed 27 letters next to the face on the right, so FIT is 25: the whole
// message is cut into sentences and only the first ones that fit are kept (the question always comes first).
const FIT = 25;
const fit = (t, b) => {
  const all = join(t, b), s = all.split(/(?<=[.?!…])\s+/);
  let out = s.shift() || '';
  for (const x of s) { if ((out + ' ' + x).length > FIT) break; out += ' ' + x; }
  return out;
};
const show = m => self.registration.showNotification('Marco', {
  body: fit((m.title || '').replace(/^Marco$/, ''), m.body || ''), tag: m.tag || 'marco', renotify: !m.hush, ...(m.hush ? { silent: true } : {}), icon: 'icons/icon-192.png', badge: 'icons/badge-96.png',
  actions: m.actions || [], data: m,
});

// A button on the nudge: keep the answer for the app, tell the cloud (so it stays quiet), and reply in Marco's voice.
// action = "<kind>:<value>", e.g. "sleep:3", "day:1", "gut:1", "done:move", "todo:<to-do id>", "on:<habit id>"
// "on" = a cue push's On it (spec 2C): seen only. It logs nothing (the app only counts the day as not silent), no reply.
self.addEventListener('notificationclick', e => {
  const n = e.notification, m = n.data || {};
  n.close();
  if (!e.action) {
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const open = list.find(c => c.url.startsWith(self.registration.scope)), friends = /(?:^|open=)friends(?:&(pair|group)=([\w-]+)(&chat=1)?)?$/.exec(m.open || '');
      if (open && friends) open.postMessage({ open: 'friends', ...(friends[1] ? { [friends[1]]: friends[2] } : {}), ...(friends[3] ? { chat: 1 } : {}) });      // before focus(): it may never answer
      return open ? open.focus() : self.clients.openWindow(self.registration.scope + (friends && m.open[0] !== '#' ? '#open=' : '') + (m.open || ''));
    }));
    return;
  }
  const [k, raw] = e.action.split(':'), v = k !== 'todo' && /^\d+$/.test(raw) ? +raw : raw;
  if (k === 'done') e.waitUntil(tellFriends(raw, m.day));
  e.waitUntil((async () => {
    const ans = { day: m.day, k, v, at: Date.now() };
    await (await caches.open('solo-inbox')).put(`a/${ans.at}`, new Response(JSON.stringify(ans)));
    try {
      const cfg = await (await (await caches.open('solo-cfg')).match('cfg'))?.json();
      if (cfg?.fn) await fetch(cfg.fn, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: cfg.secret, answer: ans }) });
    } catch {}
    if (k === 'on') return;
    // A rough day: one more tap, only today.
    if (k === 'day' && v < 3) {
      const r = m.left || (v === 1 ? 'Sorry it was rough.' : 'Meh days happen.');      // as in the app (voice.js)
      return show({ title: 'Gut part of it?', body: 'Just curious. 1 tap.', tag: 'marco', day: m.day,
        actions: [{ action: 'gut:1', title: 'Yes' }, { action: 'gut:0', title: 'No' }], replies: { 'gut:1': r, 'gut:0': r } });
    }
    const reply = m.replies?.[e.action];
    if (reply) return show({ title: reply, body: m.after || '', tag: /^(h:|last:|mid)/.test(m.tag || '') ? 'reply' : m.tag || 'marco', day: m.day, hush: k === 'done' });      // he just tapped: no second buzz
  })());
});

// Friends (src/friends.js keeps `fr`): a Done here counts in a race too, as a letter, never the habit's name. On its own: neither call waits for the other.
async function tellFriends(habit, day) {
  try {
    const fr = await (await (await caches.open('solo-cfg')).match('fr'))?.json(), slot = fr?.slots?.[habit]; if (!fr?.fn || !slot) return;
    await fetch(fr.fn, { method: 'POST', headers: { apikey: fr.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ me: fr.me, dev: fr.dev, v: 1, tick: { day, slot } }) });
  } catch {}
}

// The browser renewed this phone's push address: sign up again and tell the cloud, so nudges keep coming.
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const cfg = await (await (await caches.open('solo-cfg')).match('cfg'))?.json(); if (!cfg?.fn) return;
    const key = e.oldSubscription?.options?.applicationServerKey || (await (await fetch(cfg.fn, { headers: { apikey: cfg.key } })).json()).key;
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const made = sub.options?.applicationServerKey, vk = made && btoa(String.fromCharCode(...new Uint8Array(made))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await fetch(cfg.fn, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: cfg.secret, renew: sub.toJSON(), vk }) });
  })().catch(() => {}));
});
