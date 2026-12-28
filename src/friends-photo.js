// Friends: the pictures in the messages. From the camera or my photos, made small on this phone, and those of a friend while they are looked at.
// They live in memory only and are gone with the app; the server keeps them 7 days. What is kept about them (who, when, for which habit) is a message, friends-chat.js.
const SIDE = 1280, MOST = 280_000, ROOM = 24, SEC = 1000;     // the server takes 1600 and 300,000. ROOM = how many of the friends' stay in memory
let H = null; export const init = hands => { H = hands; };
const pics = new Map(), gone = new Set(), failed = {}, queue = [], under = new Set(); let busy = 0, enough = '';      // pics = by the photo's id, a photo of mine that isn't sent yet by its message's: { src, w, h, img (mine till it is sent) }. queue = to fetch, under = on its way, enough = the day the server said so

const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)), urlOf = b64 => URL.createObjectURL(new Blob([bytes(b64)], { type: 'image/jpeg' }));
export const pic = id => pics.get(id) ?? null, isGone = id => gone.has(id), hold = (id, p) => { pics.set(id, p); };
export function forget(id, forGood = false) { const p = pics.get(id); if (p) { pics.delete(id); setTimeout(() => URL.revokeObjectURL(p.src), 5 * SEC); } if (forGood) gone.add(id); }
// Mine got through: under the server's id it needn't be fetched again.
export function moved(id, to) { const p = pics.get(id); if (!p) return; pics.delete(id); if (to) pics.set(to, { src: p.src, w: p.w, h: p.h }); }

// Make it small. Drawn anew, so nothing of the file itself is left: no place, no time, no camera.
export async function small(file) {
  const it = await open(file); let img = '', w = 0, h = 0;
  try { for (let side = SIDE, q = .82; ; side *= .85, q = Math.max(.6, q - .07)) {
    const k = Math.min(1, side / Math.max(it.width, it.height)), c = document.createElement('canvas'); w = c.width = Math.max(1, Math.round(it.width * k)); h = c.height = Math.max(1, Math.round(it.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(it.pic ?? it, 0, 0, w, h); img = c.toDataURL('image/jpeg', q).split(',')[1] ?? ''; c.width = c.height = 0;
    if (img.length * .75 <= MOST) break; if (side < 300) throw new Error('too large'); } } finally { it.close?.(); }
  if (!img.startsWith('/9j/')) throw new Error('not a JPEG'); return { src: urlOf(img), w, h, img };
}
async function open(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  const src = URL.createObjectURL(file), i = new Image(); try { i.src = src; await i.decode(); return { pic: i, width: i.naturalWidth, height: i.naturalHeight }; } finally { setTimeout(() => URL.revokeObjectURL(src), 10 * SEC); }
}

// The phone's own camera, or its photos. The two fields stay in the page: a sheet may be drawn again while the camera is open. Only on a tap.
const fields = {};
export function pick(from, then) {
  let f = fields[from]; if (!f) { f = fields[from] = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.hidden = true; f.className = 'fr-' + from; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); if (from === 'cam') f.setAttribute('capture', 'environment'); document.body.append(f); }
  f.onchange = () => { const file = f.files?.[0]; f.value = ''; if (file) then(file); }; f.click();
}

// The newest one comes along with the messages (friends-chat.js). wanted = may it, today?
const good = img => /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(img ?? '');
export const wanted = () => enough !== H.today(), back = () => { for (const id in failed) delete failed[id]; };
export async function take(id, img) {
  if (typeof id !== 'string' || !good(img) || pics.has(id) || gone.has(id)) return; const src = urlOf(img), i = new Image(); i.src = src; try { await i.decode(); } catch {} if (pics.has(id) || gone.has(id)) return URL.revokeObjectURL(src); delete failed[id]; pics.set(id, { src, w: i.naturalWidth || 3, h: i.naturalHeight || 4 });
  const old = [...pics].filter(([, p]) => !p.img); for (const [k] of old.slice(0, Math.max(0, old.length - ROOM))) forget(k);
}
// A photo that is looked at, or nearly: fetched, three at a time. No connection: again after a while, if somebody still looks (came() asks for it anew).
export function want(id) { if (!id || pics.has(id) || gone.has(id) || queue.includes(id) || enough === H.today() || Date.now() - (failed[id] ?? 0) < 10 * SEC) return; queue.push(id); next(); }
export const again = id => { delete failed[id]; want(id); };      // on a tap: now
export const lost = id => (enough === H.today() ? 'limit' : failed[id] ? 'net' : '');
async function next() {
  if (busy > 2) return; const id = queue.find(it => !under.has(it)); if (!id) return; busy++; under.add(id);
  delete failed[id]; try {
    const { a, word } = await H.post({ see: id }); if (word === 'gone') gone.add(id); else if (word === 'limit') enough = H.today(); else if (word || !good(a.img)) failed[id] = Date.now(); else await take(id, a.img);
  } catch (e) { failed[id] = Date.now(); H.oops(e); } finally { busy--; under.delete(id); queue.splice(queue.indexOf(id), 1); H.came(); if (failed[id]) setTimeout(H.came, 11 * SEC); next(); }
}
