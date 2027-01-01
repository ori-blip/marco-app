// Nudges: web push through Solo Marco's own cloud function (supabase/functions/nudges).
// The phone keeps a random secret; the cloud only knows that secret, the push address and today's snapshot.
import { CLOUD, FN } from './config.js';

export const cloudReady = () => !!FN;
export const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const call = (body, last = false, signal) => fetch(FN, {
  method: body ? 'POST' : 'GET', keepalive: last, signal,  // last = it may finish after the app is closed
  headers: { apikey: CLOUD.key, 'Content-Type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
}).then(r => { if (!r.ok) throw new Error('cloud ' + r.status); return r.json(); });

const b64 = s => {
  const p = '='.repeat((4 - (s.length % 4)) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

// Never without an end: On and Off wait for each other, so one that hangs would leave the switch dead until the app is opened anew.
const soon = (job, ms) => { let t; return Promise.race([job, new Promise((_, no) => { t = setTimeout(() => no(new Error('slow')), ms); })]).finally(() => clearTimeout(t)); };
// The service worker. Clearing the browser's history throws it away under the open app (Ori, 2026-12-31), and then `ready` never comes: so it is put back first.
async function worker() {
  const c = navigator.serviceWorker; try { if (c.getRegistration && !await soon(c.getRegistration(), 3000)) await soon(c.register('sw.js'), 8000); } catch {}
  return soon(c.ready, 8000);
}

// The service worker needs the secret to record answers given on the lock screen.
export async function shareConfig(secret) {
  try {
    const c = await caches.open('solo-cfg');
    await c.put('cfg', new Response(JSON.stringify({ fn: FN, key: CLOUD.key, secret })));
  } catch {}
}

// The key a push address was made with (the old Marco app's stays: the cloud signs with the matching one).
export const keyOf = sub => { const k = sub?.options?.applicationServerKey; return k ? btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : undefined; };

// who = { token, dev }: the linked Marco, proven with his sign-in (marco.js). anew = with a new push address: the old one is
// most likely dead (the cloud drops a phone when its address stops working).
export async function turnOn(secret, state, who, anew = false) {
  if (!cloudReady() || !pushOk()) throw new Error('not here');
  if (await Notification.requestPermission() !== 'granted') throw new Error('blocked');
  return soon(signUp(secret, state, who, anew), 25_000);      // after the question: he may take his time with that
}
async function signUp(secret, state, who, anew) {
  const pm = (await worker()).pushManager;
  const fresh = async () => pm.subscribe({ userVisibleOnly: true, applicationServerKey: b64((await call()).key) });
  let sub = await pm.getSubscription(); if (sub && anew) { await sub.unsubscribe(); sub = null; }
  sub ??= await fresh();
  await shareConfig(secret);
  const send = () => call({ secret, sub: sub.toJSON(), vk: keyOf(sub), state, ...who });
  if ((await send())?.key === 'other') { await sub.unsubscribe(); sub = await fresh(); await send(); }     // made with a key the cloud doesn't have
}
export const prove = (secret, token, dev) => call({ secret, token, dev });

export async function turnOff(secret) {
  try { await soon(call({ secret, off: true }, true), 8000); } catch {}
  try { const sub = await (await worker()).pushManager.getSubscription(); await soon(sub?.unsubscribe(), 8000); } catch {}
}

// Today's snapshot, so the cloud knows what to nudge (and stays quiet about what's done).
// done(ok, dev) feeds the data health alert (spec 5d rule 3b): ok = the cloud has this phone (ok: 1). Offline isn't a failure.
// dev = the Marco the cloud knows this phone is linked to. forgot = the cloud answered that it doesn't know this phone.
// Leaving the app right after a change (a reminder just set in chat) sends it at once. What didn't get through is kept, and
// goes out when he leaves, when the connection is back, or with the next change. Only ever the newest: it stops an older one that
// is still on its way, and an older one that failed is not kept.
let t, news = null, nth = 0, going;
export function sync(secret, state, done) {
  if (!cloudReady()) return;
  news = { secret, state, done, nth: ++nth }; clearTimeout(t); t = setTimeout(deliver, 1500);
}
function deliver() {
  clearTimeout(t); const n = news; if (!n) return; news = null; going?.abort(); going = new AbortController();
  call({ secret: n.secret, state: n.state }, true, going.signal).then(j => n.done?.(j?.ok === 1, j?.dev, j?.ok === 0), () => { if (n.nth !== nth) return; news = n; if (navigator.onLine !== false) n.done?.(false); });
}
addEventListener('visibilitychange', () => { if (document.hidden) deliver(); });
addEventListener('online', deliver);
