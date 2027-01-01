// Friends: the pictures in the messages. From the camera or my photos, made small on this phone, and those of a friend while they are looked at.
// Those that were here once are kept on this phone too, the newest 60 and never longer than the server's 7 days, so opening the app again fetches none twice (the store,
// below). One of mine that isn't sent yet lives in memory only. What is kept about them (who, when, for which habit) is a message, friends-chat.js.
import { camera, inside } from './camera.js';
const SIDE = 1280, MOST = 280_000, ROOM = 24, SEC = 1000;     // the server takes 1600 and 300,000. ROOM = how many of the friends' stay in memory
let H = null; export const init = hands => { H = hands; };
const pics = new Map(), gone = new Set(), failed = {}, queue = [], under = new Set(); let busy = 0, enough = '';      // pics = by the photo's id, a photo of mine that isn't sent yet by its message's: { src, w, h, img (mine till it is sent) }. queue = to fetch, under = on its way, enough = the day the server said so

const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)), urlOf = b64 => URL.createObjectURL(new Blob([bytes(b64)], { type: 'image/jpeg' }));
export const pic = id => pics.get(id) ?? null, isGone = id => gone.has(id), hold = (id, p) => { pics.set(id, p); };
export const copy = p => ({ ...p, src: urlOf(p.img) });      // the same picture for somebody else too: each has an address of its own, so one that goes away takes no other with it
export function forget(id, forGood = false) { const p = pics.get(id); if (p) { pics.delete(id); setTimeout(() => URL.revokeObjectURL(p.src), 5 * SEC); } if (forGood) { gone.add(id); lose([id]); } }
// Mine got through: under the server's id it needn't be fetched again.
export function moved(id, to) { const p = pics.get(id); if (!p) return; pics.delete(id); if (to) { pics.set(to, { src: p.src, w: p.w, h: p.h }); if (p.img) save(to, p.img); } }
// ---------- the store ----------
// One picture per answer, the oldest first. Whatever goes wrong here (a full phone, a browser without it), the picture is fetched as ever.
const STORE = 'solo-pics', KEPT = 60, STAYS = 7 * 24 * 3600 * SEC, key = id => 'p/' + encodeURIComponent(id); let storing = Promise.resolve();
const inStore = job => (storing = storing.then(async () => { if (globalThis.caches) return await job(await caches.open(STORE)); }).catch(() => {}));
function save(id, img) { inStore(async c => { await c.put(key(id), new Response(new Blob([bytes(img)], { type: 'image/jpeg' }), { headers: { 'x-at': String(Date.now()) } })); const all = await c.keys(); for (const it of all.slice(0, Math.max(0, all.length - KEPT))) await c.delete(it); }); }
// Into memory, if it is here. true = it is.
export async function stored(id) {
  if (!id || pics.has(id)) return true; if (gone.has(id)) return false; let b = null; await inStore(async c => { const r = await c.match(key(id)); if (r) { if (Date.now() - r.headers.get('x-at') < STAYS) b = await r.blob(); else await c.delete(key(id)); } }); return !!b && await show(id, URL.createObjectURL(b));
}
// The message or the photo is gone: here as well. clear = everything: another person, or nobody any more.
export function lose(ids) { if (ids.length) inStore(async c => { for (const id of ids) await c.delete(key(id)); }); }
export function clear() { for (const id of [...pics.keys()]) forget(id); return inStore(() => caches.delete(STORE)); }

// When it was taken, written into the picture itself (Ori, 2026-12-28): a photo is a proof, so it says its own time wherever it is shown. Only one out of the camera just now
// has a time, the phone's. Any other says that it is from the photos and nothing more (Ori, 2026-12-31): so a time always means "taken in Marco".
const LATE = 600 * SEC, day = t => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), clock = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' ');
export function stampOf(from, { taken, saved }, now = Date.now()) {
  return from === 'cam' && Math.abs(now - (taken ?? (saved || now))) <= LATE ? `${day(now)} · ${clock(now)}` : 'From photos';
}
// The camera's own note in a JPEG (Exif, DateTimeOriginal), in the time of the place it was taken. null = there is none, or nobody can read it.
export async function takenAt(file) {
  try {
    const v = new DataView(await file.slice(0, 262_144).arrayBuffer()); if (v.getUint16(0) !== 0xffd8) return null;
    for (let p = 2; p + 10 < v.byteLength && v.getUint8(p) === 0xff; p += 2 + v.getUint16(p + 2)) {
      if (v.getUint8(p + 1) === 0xda) break; if (v.getUint8(p + 1) !== 0xe1 || v.getUint32(p + 4) !== 0x45786966) continue;
      const o = p + 10, le = v.getUint16(o) === 0x4949, dir = at => Object.fromEntries(Array.from({ length: v.getUint16(o + at, le) }, (_, i) => { const e = o + at + 2 + i * 12; return [v.getUint16(e, le), v.getUint32(e + 8, le)]; })), sub = dir(v.getUint32(o + 4, le))[0x8769], at = sub && dir(sub)[0x9003]; if (!at) return null;
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(Array.from({ length: 19 }, (_, i) => String.fromCharCode(v.getUint8(o + at + i))).join('')), t = m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN; return m && +m[1] > 1990 && !isNaN(t) ? t : null;
    }
  } catch {} return null;
}
function stamp(g, w, h, text) {
  let px = Math.max(11, Math.round(Math.min(w, h * 1.4) * .052)); const font = () => { g.font = `600 ${px}px Inter, system-ui, sans-serif`; return g.measureText(text).width; }; while (px > 8 && font() > w * (w > h ? .68 : .9)) px--; font();
  const top = h - px * 3.4, dark = g.createLinearGradient(0, top, 0, h); dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = dark; g.fillRect(0, top, w, h - top); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(text, px * 1.1, h - px * 1.05);
}
// Make it small. Drawn anew, so nothing of the file itself is left (no place, no camera), only the time that is written on it.
export async function small(file, from = 'lib') {
  const text = stampOf(from, { taken: await takenAt(file), saved: file.lastModified }), it = await open(file); let img = '', w = 0, h = 0;
  try { for (let side = SIDE, q = .82; ; side *= .85, q = Math.max(.6, q - .07)) {
    const k = Math.min(1, side / Math.max(it.width, it.height)), c = document.createElement('canvas'); w = c.width = Math.max(1, Math.round(it.width * k)); h = c.height = Math.max(1, Math.round(it.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(it.pic ?? it, 0, 0, w, h); stamp(g, w, h, text); img = c.toDataURL('image/jpeg', q).split(',')[1] ?? ''; c.width = c.height = 0;
    if (img.length * .75 <= MOST) break; if (side < 300) throw new Error('too large'); } } finally { it.close?.(); }
  if (!img.startsWith('/9j/')) throw new Error('not a JPEG'); return { src: urlOf(img), w, h, img };
}
async function open(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  const src = URL.createObjectURL(file), i = new Image(); try { i.src = src; await i.decode(); return { pic: i, width: i.naturalWidth, height: i.naturalHeight }; } finally { setTimeout(() => URL.revokeObjectURL(src), 10 * SEC); }
}

// The camera (camera.js; the phone's own where that one can't be), or my photos. The two fields stay in the page: a sheet may be drawn again while the camera is open. Only on a tap.
const fields = {};
// many: several at once from the photos (Marco's chat), then gets the list. then(what, 'cam' or 'lib'): where it really came from, for the time on it. In his own camera my
// photos are a button, everywhere (Ori, 2026-12-31): so there no sheet asks first. direct = that is how it goes on this phone; an iPhone's camera has no such button, there the sheet stays.
export const direct = inside;
export function pick(from, then, many = false) {
  if (from === 'cam' && inside()) return camera({ then: f => then(many ? [f] : f, 'cam'), own: () => field('cam', then, many), photos: () => field('lib', then, many) });
  field(from, then, many);
}
function field(from, then, many) {
  let f = fields[from]; if (!f) { f = fields[from] = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.hidden = true; f.className = 'fr-' + from; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); if (from === 'cam') f.setAttribute('capture', 'environment'); document.body.append(f); }
  f.multiple = many && from === 'lib'; f.onchange = () => { const l = [...f.files ?? []]; f.value = ''; if (l.length) then(many ? l : l[0], from); }; f.click();
}

// The newest one comes along with the messages (friends-chat.js). wanted = may it, today?
const good = img => /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(img ?? '');
export const wanted = () => enough !== H.today(), back = () => { for (const id in failed) delete failed[id]; };
export async function take(id, img) {
  if (typeof id !== 'string' || !good(img) || pics.has(id) || gone.has(id)) return; save(id, img); await show(id, urlOf(img));
}
async function show(id, src) {
  const i = new Image(); i.src = src; try { await i.decode(); } catch {} if (pics.has(id) || gone.has(id)) { URL.revokeObjectURL(src); return pics.has(id); } delete failed[id]; pics.set(id, { src, w: i.naturalWidth || 3, h: i.naturalHeight || 4 });
  const old = [...pics].filter(([, p]) => !p.img); for (const [k] of old.slice(0, Math.max(0, old.length - ROOM))) forget(k); return true;
}
// A photo that is looked at, or nearly: fetched, three at a time. No connection: again after a while, if somebody still looks (came() asks for it anew).
export function want(id) { if (!id || pics.has(id) || gone.has(id) || queue.includes(id) || enough === H.today() || Date.now() - (failed[id] ?? 0) < 10 * SEC) return; queue.push(id); next(); }
export const again = id => { delete failed[id]; want(id); };      // on a tap: now
export const lost = id => (enough === H.today() ? 'limit' : failed[id] ? 'net' : '');
async function next() {
  if (busy > 2) return; const id = queue.find(it => !under.has(it)); if (!id) return; busy++; under.add(id);
  delete failed[id]; try {
    if (await stored(id)) return; const { a, word } = await H.post({ see: id }); if (word === 'gone') gone.add(id); else if (word === 'limit') enough = H.today(); else if (word || !good(a.img)) failed[id] = Date.now(); else await take(id, a.img);
  } catch (e) { failed[id] = Date.now(); H.oops(e); } finally { busy--; under.delete(id); queue.splice(queue.indexOf(id), 1); H.came(); if (failed[id]) setTimeout(H.came, 11 * SEC); next(); }
}
