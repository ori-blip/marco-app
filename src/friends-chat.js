// Friends: what two friends write each other, and the page it stands on: who leads at the top, the scores fixed under it, the messages, the bar to write in.
// Pictures: design/solo/friends/flow2/camera/2-chat.png, 3-camera.png, 4-get-photo.png and a-or-c/FINAL.png. The .tk part at the end of solo.css.
//   C.chat (friends.js, on this phone only) = { friend: { msgs: the newest 60, out: [{ id, text or pic: 1, race, habit, at, fail }] what isn't sent yet (tried: the server may have it all the same), read: up to which n, knows: up to
//   which n the server has heard that, del: my messages the server still has to take back, live: where the pings of this friendship come in (friends-live.js) } }
//   Older ones are only in memory, and so is what is half written. A message keeps the id this phone gave it, so sent twice it is still one.
//   A group has the same box under its own id (g: 1), and the same calls with "group" in them. Its messages also say who wrote (by) and who clapped (claps).
// This page is written once and then only touched where something changed (paint): nobody loses his place, his word or his keyboard.
// The pictures themselves are in friends-photo.js and never kept: one that wasn't sent when the app was closed has to be taken again.
import { pairFace } from './friends-face.js';
import { ui, esc, svg, tap, ib, pts, dots3, hint, IC, DUSK, EXTRA } from './friends-ui.js';
import { dayLine, clock, short } from './friends-words.js';
import * as photo from './friends-photo.js';
import * as live from './friends-live.js';
import { todayKey } from './brain.js';

const MOST = 60, LETTERS = 500, SEC = 1000, MIN = 60 * SEC, HERE = 45 * SEC, STAYS = 7 * 24 * 60 * MIN;
let H = null;                                              // friends.js's hands, from init()
export const init = hands => { H = hands; photo.init(hands); };
const older = {}, more = {}, drafts = {}, sent = new Map(), dropped = new Set(), told = {}, here = {}; let turn = 0;       // sent = my message: the turn it got through in; told = up to which n the server knows I've read; here = when it last heard that I look

// ---------- what is kept ----------
const topicOk = t => (typeof t === 'string' && /^[0-9a-f]{32,64}$/.test(t) ? t : undefined);
const isMsg = m => !!m && typeof m === 'object' && Number.isSafeInteger(m.n) && typeof m.id === 'string' && !Number.isNaN(Date.parse(m.at)) && ['text', 'photo', 'habit'].every(k => m[k] == null || typeof m[k] === 'string'), isOut = m => !!m && typeof m === 'object' && typeof m.id === 'string' && (typeof m.text === 'string' || m.pic === 1) && !Number.isNaN(Date.parse(m.at));
const boxOf = f => { const b = H.C.chat?.[f]; return { got: Array.isArray(b?.msgs), msgs: Array.isArray(b?.msgs) ? b.msgs.filter(isMsg) : [], out: Array.isArray(b?.out) ? b.out.filter(isOut) : [], read: Number.isSafeInteger(b?.read) ? b.read : 0, knows: Number.isSafeInteger(b?.knows) ? b.knows : null, del: Array.isArray(b?.del) ? b.del.filter(id => typeof id === 'string') : [], live: topicOk(b?.live), ...(b?.g ? { g: 1 } : {}) }; };
// A friend, or a group: how the server is asked about it, and my number in it (undefined = two friends).
const inG = f => !!H.C.chat?.[f]?.g || !!H.group(f), whose = f => (inG(f) ? { group: f } : { friend: f }), myN = f => H.group(f)?.people.find(p => p.me)?.n, nameOf = (f, n) => H.group(f)?.people.find(p => p.n === n)?.name || 'Somebody';
const withClaps = f => { if (!inG(f)) return m => m; const me = myN(f); return m => { const got = Array.isArray(m.claps) ? m.claps.filter(Number.isSafeInteger) : [], claps = !m.me && H.clap(m.id) && !got.includes(me) ? [...got, me] : got; return { ...m, claps, my: claps.includes(me), clap: claps.length > 0 }; }; };
// What the server counts and says last, on this phone at once.
const mark = (f, { unread, last }) => H.patch(s => (inG(f) ? { ...s, groups: (s.groups ?? []).map(q => (q.id === f ? { ...q, unread: unread ?? q.unread, said: last ?? q.said } : q)) } : { ...s, friends: s.friends.map(q => (q.id === f ? { ...q, unread: unread ?? q.unread, last: last ?? q.last } : q)) }));
function keep(f, patch) { H.load(); const { got, ...b } = boxOf(f), it = { ...b, ...patch, ...(inG(f) ? { g: 1 } : {}) }; if (!got && !patch.msgs) delete it.msgs; H.put({ chat: { ...H.C.chat, [f]: it } }); }
const all = f => [...(older[f] ?? []), ...boxOf(f).msgs];
// How many of theirs I haven't read: what this phone has shown counts at once, the server may still say the old number.
// Those it hasn't heard of are taken off.
export const unread = f => { const b = boxOf(f.id); return !(f.unread > 0) || (f.last?.n ?? Infinity) <= b.read ? 0 : Math.max(1, Math.min(99, f.unread - b.msgs.filter(m => !m.me && m.n > (b.knows ?? 0) && m.n <= b.read).length)); };
export const find = (f, id) => { const b = boxOf(f), out = b.out.find(m => m.id === id); return out ? { ...out, me: true, out: true } : all(f).find(m => m.id === id) ?? null; };

// What I have just deleted or clapped for stays so, whatever an answer from before that says (friends.js, "at once"). The newest 60 are what the server says now. What is older stays only if nothing can be missing in between.
function merge(f, list, rest, since) {
  list = list.map(withClaps(f)).map(m => (!m.clap && !m.me && H.clap(m.id) ? { ...m, clap: true } : m));
  const b = boxOf(f), off = m => m.me && (dropped.has(m.id) || b.del.includes(m.id) || H.leaving(m.id)), still = list.filter(m => off(m) && !b.del.includes(m.id) && !H.going(m.id)).map(m => m.id), had = all(f), was = JSON.stringify([had.length, b.msgs]), first = list[0]?.n ?? Infinity, last = list.at(-1)?.n ?? 0, joins = rest && (had.at(-1)?.n ?? 0) >= first, old = joins ? had.filter(m => m.n < first) : [];
  const now = [...old, ...list, ...had.filter(m => m.n > last && (sent.get(m.id) ?? 0) > since)].filter(m => !off(m)), ids = new Set(now.map(m => m.id));      // sent while this answer was on its way: not in it yet
  for (const m of b.out) if (m.pic && ids.has(m.id)) photo.moved(m.id, now.find(it => it.id === m.id).photo);
  photo.lose(had.filter(m => m.photo && (!rest || m.n >= first) && now.find(q => q.id === m.id)?.photo !== m.photo).map(m => m.photo)); more[f] = old.length ? more[f] ?? true : rest; older[f] = now.slice(0, -MOST); keep(f, { msgs: now.slice(-MOST), out: b.out.filter(m => !ids.has(m.id)), del: [...b.del, ...still] }); if (still.length) takeBack(f);      // I deleted it, and the server has it
  return JSON.stringify([now.length, now.slice(-MOST)]) !== was;
}
// Asks for the newest. Answers whether there was anything new, null = no answer. One at a time; asked again meanwhile, it looks once more.
const hisPic = f => all(f).findLast(m => !m.me && m.photo && m.habit)?.n ?? 0;       // his newest photo of a habit. The tick comes a moment after each: so the scores are asked for after 4 seconds, and once more by look (owe)
const asking = {}, again = new Set(), failed = {}, gotAt = {}, hisLast = f => all(f).findLast(m => !m.me)?.n ?? 0, hasPic = f => all(f).findLast(m => m.photo && (photo.pic(m.photo) || photo.isGone(m.photo)))?.photo ?? 1;           // failed = when the server last said no to it: then not every 4 seconds
export const stuck = f => (failed[f] && !boxOf(f).got ? 'Messages don’t load right now.' : '');
function get(f) {
  if (asking[f]) { again.add(f); return asking[f]; }
  return asking[f] = (async () => { let any = false; const newest = all(f).findLast(m => m.photo)?.photo; if (newest && !photo.pic(newest)) await Promise.race([photo.stored(newest), new Promise(ok => setTimeout(ok, 150))]); for (;;) { again.delete(f); const since = turn, his = hisLast(f); gotAt[f] = Date.now(); const { a, word, cut } = await H.post({ chat: { ...whose(f), live: 1, ...(photo.wanted() ? { pic: hasPic(f) } : {}) } }, { single: () => H.talk()?.f !== f }); if (cut) return any || null; if (word || !Array.isArray(a.msgs)) { if (!H.lost) failed[f] = Date.now(); show(f); if (['gone', 'closed'].includes(word)) H.pull(true); return any || null; } delete failed[f]; here[f] = Date.now(); if (a.pic) await photo.take(a.pic.id, a.pic.img); if (boxOf(f).live !== topicOk(a.live)) keep(f, { live: topicOk(a.live) }); tune(); const got = boxOf(f).got, pic = hisPic(f); any = merge(f, a.msgs.filter(isMsg), !!a.more, since) || any; if (got && hisPic(f) > pic) { picAt = Date.now(); owe = 2; clearTimeout(after); after = setTimeout(() => { if (!document.hidden && H.auto()) H.send().catch(H.oops); }, 4 * SEC); } if (hisLast(f) > his) types(f, false); show(f); if (!again.has(f)) return any; } })().finally(() => { delete asking[f]; });
}
// Their page (friends.js) shows what is new without opening it: the messages are asked for, none counts as read, and what came goes into the friend itself, so home and the list say
// the same. near = whenever that page is drawn: only when the server has a newer one than this phone, and in vain not again for half a minute.
const near1 = {};
export async function peek(f) {
  const any = await get(f), it = H.friend(f), l = boxOf(f).msgs.at(-1), was = it?.last?.n ?? 0; if (!it || H.talk()?.f === f || !l || l.n <= was) return any;
  const more = all(f).filter(m => !m.me && m.n > was && m.n > boxOf(f).read).length, last = { n: l.n, me: !!l.me, text: l.text ?? null, photo: l.photo ?? null, habit: l.habit ?? null, at: l.at, ...(l.by == null ? {} : { by: l.by }) }; mark(f, { last, unread: (it.unread || 0) + more }); H.came(); return any;
}
export function near(f) { const n = H.friend(f)?.last?.n, b = boxOf(f), t = near1[f]; if (!n || !H.auto() || document.hidden || asking[f] || (b.got && n <= (b.msgs.at(-1)?.n ?? 0)) || (t?.n === n && ago(t.at) < MIN / 2)) return; near1[f] = { n, at: Date.now() }; return peek(f).catch(H.oops); }
// While he looks at that page the server hears it, as from the messages (read), or a push would come about words that stand in front of him. n: 0 = nothing is read by it.
// Always before the question whether there is something new: what came before it is then fetched, and what comes after it still rings if he has left.
export async function beat(f) { if (ago(here[f]) < 25 * SEC || !H.friend(f)) return; here[f] = Date.now(); await H.post({ readto: { ...whose(f), n: 0 } }, { single: true }); }
// Their newest one.
export const newestOf = f => { const l = H.friend(f.id)?.last, m = all(f.id).findLast(q => !q.me); return l && !l.me && l.n > (m?.n ?? 0) ? l : m ?? null; };
// Today's photos (the app's day) for their page and a habit's own: the newest of each person, one that is still on its way too. habits = only for these, null = any.
export function photosOf(f, habits = null) {
  const last = new Map(); for (const m of [...all(f), ...boxOf(f).out.map(q => ({ ...q, me: true }))]) if (isPic(m) && stands(m) && (!habits || habits.includes(m.habit)) && todayKey(new Date(m.at)) === H.today()) last.set(m.me ? 'me' : m.by ?? 'him', m);
  return [...last].map(([k, m]) => { const p = picOf(m); if (!p && m.photo) photo.want(m.photo); return { id: m.id, src: p?.src ?? '', me: k === 'me', by: m.by ?? null }; }).sort((a, b) => b.me - a.me).slice(0, 4);
}
// Which days of a week have a photo: { 'me3': id, '2.0': id }, the newest of each. who = me, his number in a group, him between two; 3 = Thursday.
export function picDays(f, week, habits = null) {
  const o = {}; for (const m of [...all(f), ...boxOf(f).out.map(q => ({ ...q, me: true }))]) if (isPic(m) && (m.habit || inG(f)) && stands(m) && (!habits || habits.includes(m.habit))) { const k = Math.round((Date.parse(todayKey(new Date(m.at))) - Date.parse(week)) / 864e5); if (k >= 0 && k < 7) o[(m.me ? 'me' : (m.by ?? 'him') + '.') + k] = m.id; }
  return o;
}
let reaching = false;
async function reach(c) {                                  // further back, when he scrolls there. What he looks at stays where it is
  const f = c.f, first = all(f)[0]; if (reaching || !more[f] || !first) return; reaching = true;
  try { const { a, word } = await H.post({ chat: { ...whose(f), before: first.n } }); if (word || !Array.isArray(a.msgs) || all(f)[0]?.id !== first.id) return; older[f] = [...a.msgs.filter(m => isMsg(m) && m.n < first.n && !dropped.has(m.id) && !H.leaving(m.id) && !boxOf(f).del.includes(m.id)).map(withClaps(f)), ...(older[f] ?? [])]; more[f] = !!a.more; show(f); } finally { reaching = false; }
}

// ---------- photos ----------
// Its picture, or null while it isn't here yet; over = expired, taken away or reported.
const over = m => (m.photo ? photo.isGone(m.photo) || Date.now() - Date.parse(m.at) > STAYS : !m.pic), picOf = m => photo.pic(m.photo ?? m.id), isPic = m => m.text == null, stands = m => isPic(m) && !over(m);
// One that can't go out: its picture went with the app, or photos are switched off on the server. It never holds up what was written after it.
const without = m => !!m.pic && !photo.pic(m.id), waits = m => without(m) || (!!m.pic && !H.photos());
// What of mine didn't get through, for their page: none of my messages stands there. The chat says it with the way out.
export const unsent = f => { const m = boxOf(f).out.findLast(m => m.fail || waits(m)); return !m ? '' : `${m.pic ? 'Photo' : 'Message'} not sent.${m.fail === H.today() ? ' Try tomorrow.' : ''}`; };
export const label = m => { const d = dayLine(dayOf(m.at), dayOf(Date.now())); return m.habit ? `${m.habit}, ${/^(To|Yester)day$/.test(d) ? d.toLowerCase() : d}` : d; };
// The large one. Null = there is nothing to see any more.
export function large(f, id) { const m = find(f, id); if (!m || !stands(m)) return null; const p = picOf(m); if (!p && m.photo) photo.want(m.photo); return { src: p?.src ?? '', w: p?.w ?? 4, h: p?.h ?? 5, me: !!m.me, by: inG(f) && !m.me ? nameOf(f, m.by) : '', who: inG(f) && m.me && m.claps?.length ? (m.claps.length > 1 ? String(m.claps.length) : nameOf(f, m.claps[0])) : '', out: !!m.out, clap: inG(f) && !m.me ? !!m.my : !!m.clap, title: label(m), no: p ? '' : photo.lost(m.photo) }; }
export const seeAgain = (f, id) => { const m = find(f, id); if (m?.photo) photo.again(m.photo); };
const change = (f, id, patch) => { const on = l => l.map(m => (m.id === id ? { ...m, ...patch } : m)), b = boxOf(f); older[f] = on(older[f] ?? []); keep(f, { msgs: on(b.msgs) }); show(f); };
export const clapped = (f, id, clap = true) => { const me = myN(f), m = me === undefined ? null : find(f, id); if (!m) return change(f, id, { clap }); const claps = [...(m.claps ?? []).filter(n => n !== me), ...(clap ? [me] : [])]; change(f, id, { claps, my: clap, clap: claps.length > 0 }); }, hide = (f, id) => { const m = find(f, id); if (m?.photo) { photo.forget(m.photo, true); change(f, id, {}); } };
// c = the page with the messages, which lies under the one with the photo.
export function sendPhoto(f, p, r, c) { const id = H.uuid(); photo.hold(id, p); keep(f, { out: [...boxOf(f).out, { id, pic: 1, ...(r ? { race: r.id, habit: r.habit.name } : {}), at: new Date().toISOString() }] }); if (c) c.low = true; active = Date.now(); retry(f, true); }
// Did I send one today (the app's day, till 4 AM), here? r = the habit it has to be for; in a group every photo is for its habit. One that still waits counts.
export const sentToday = (f, r) => [...all(f), ...boxOf(f).out.map(m => ({ ...m, me: true }))].some(m => m.me && isPic(m) && (!r || m.race === r.id || m.habit === r.habit.name) && todayKey(new Date(m.at)) === H.today());
// What stands on the screen, or nearly, is fetched.
function nearby(list) { if (!list) return; const q = list.getBoundingClientRect(); for (const el of list.querySelectorAll('.im[data-p]')) { const r = el.getBoundingClientRect(); if (r.bottom > q.top - 300 && r.top < q.bottom + 100) photo.want(el.dataset.p); } }

// Whose messages are no longer here at all (no friend any more, a group I left): their photos go too.
export const clear = f => photo.lose(all(f).map(m => m.photo).filter(Boolean));

// ---------- sending ----------
// One after the other, so they arrive in the order he wrote them. The first that doesn't get through stops the rest: they say so, and go out later by themselves.
const going = new Set(), tries = {};                         // tries = when something last didn't get through
async function flush(f) {
  if (going.has(f)) return; going.add(f); let downs = 0;
  try {
    for (;;) {
      const it = boxOf(f).out.find(m => !m.fail && !waits(m)); if (!it) return; if (!it.tried && H.may() && !H.resting()) keep(f, { out: boxOf(f).out.map(m => (m.id === it.id ? { ...m, tried: 1 } : m)) }); const body = it.pic ? { img: photo.pic(it.id).img, ...(H.runs(it.race) ? { race: it.race } : {}) } : { text: it.text }, { a, word, cut } = H.may() && !H.resting() ? await H.post({ say: { ...whose(f), id: it.id, ...body } }, it.pic ? { wait: MIN } : { wait: 8 * SEC, keepalive: true }) : { a: {}, word: 'net' }, b = boxOf(f); if (cut) return; if (typeof a.k === 'string') mine(a.k);      // cut = the app went to the back: it goes out on the return (retry)
      if (word === 'down' && !document.hidden && downs++ < 2) { await new Promise(ok => setTimeout(ok, 700 * downs)); continue; }      // the server stumbled: twice more before it says so
      if (!word && isMsg(a.msg)) { mineAt = Date.now(); if (it.pic) photo.moved(it.id, a.msg.photo); if (dropped.has(it.id)) continue; sent.set(it.id, ++turn); keep(f, { msgs: [...b.msgs.filter(m => m.id !== it.id), withClaps(f)(a.msg)].sort((x, y) => x.n - y.n).slice(-MOST), out: b.out.filter(m => m.id !== it.id) }); if (b.msgs.length >= MOST) older[f] = [...(older[f] ?? []), b.msgs[0]]; show(f); continue; }
      if (body.race && word === 'gone') { keep(f, { out: b.out.map(m => { if (m.id !== it.id) return m; const { race, habit, ...rest } = m; return rest; }) }); show(f); H.pull(true); continue; }      // that habit has just ended: the photo goes all the same. "gone" once more = no friend any more
      if (it.pic && ['limit', 'bad'].includes(word)) { if (word === 'bad') photo.forget(it.id); keep(f, { out: b.out.map(m => (m.id === it.id ? { ...m, fail: word === 'limit' ? H.today() : 1 } : m)) }); show(f); continue; }      // only this one: photos have their own limit
      tries[f] = Date.now(); const fail = word === 'limit' ? H.today() : 1; keep(f, { out: b.out.map(m => ({ ...m, fail: m.fail || fail })) }); show(f); if (['gone', 'closed'].includes(word)) H.pull(true); return;
    }
  } catch (e) { H.oops(e); } finally { going.delete(f); takeBack(f); }
}
// Deleted here after it was on its way: whether it arrived or not, the server hears it, also after the app was closed. "gone" = it never had it.
const taking = new Set();
async function takeBack(f) {
  if (taking.has(f) || going.has(f) || !H.may() || H.resting()) return; taking.add(f);
  try { for (let id; (id = boxOf(f).del[0]);) { const { word } = await H.post({ unsay: inG(f) ? { group: f, id } : id }); if (word && !['gone', 'bad'].includes(word)) { tries[f] = Date.now(); return; } if (!H.C.chat?.[f]) return; keep(f, { del: boxOf(f).del.filter(it => it !== id) }); } } catch (e) { H.oops(e); } finally { taking.delete(f); }
}
// Everything that waits goes out again: after a tap, when the net is back, when the app comes back. By itself not on the day the server said "enough".
export function retry(f, tapped = false) {
  if (!H.may()) return; for (const it of f ? [f] : Object.keys(H.C.chat ?? {})) { const { out } = boxOf(it); takeBack(it); tellRead(it); if (!out.length) continue; if (out.some(m => m.fail && (tapped || m.fail !== H.today()))) keep(it, { out: out.map(({ fail, ...m }) => (tapped || fail !== H.today() ? m : { ...m, fail })) }); flush(it); show(it); }
}
const tidy = t => String(t ?? '').replace(/\r\n?/g, '\n').trim(), size = t => [...t].length, fits = t => /[^\s\p{Default_Ignorable_Code_Point}\u2800]/u.test(t) && size(t) <= LETTERS;
// One tap, ready words (a group): "Going now" and "Me too". goes = were they said today, by me, by somebody else? Once a day is enough.
export const GOING = name => `Going to ${name}. Who’s in?`, TOO = 'Me too.', goes = f => { const go = t => /^Going to .+\. Who’s in\?$/.test(t), l = [...all(f), ...boxOf(f).out.map(m => ({ ...m, me: true }))].filter(m => typeof m.text === 'string' && todayKey(new Date(m.at)) === H.today()); return { me: l.some(m => m.me && (go(m.text) || m.text === TOO)), them: l.some(m => !m.me && go(m.text)) }; };
export function tellAll(c, text) { active = Date.now(); keep(c.f, { out: [...boxOf(c.f).out, { id: H.uuid(), text, at: new Date().toISOString() }] }); c.low = true; H.draw(c); retry(c.f, true); }
export function say(c) {
  const box = c.el.querySelector('.tk-i textarea'), text = tidy(box?.value); if (!box || !fits(text)) return; const on = document.activeElement === box, f = c.f; active = Date.now();
  keep(f, { out: [...boxOf(f).out, { id: H.uuid(), text, at: new Date().toISOString() }] }); drafts[f] = ''; box.value = ''; typedAt = 0; c.low = true; typing(c); H.draw(c); if (on) box.focus(); retry(f, true);
}
// Off this phone at once. Of a message that is on its way: it is taken back as soon as that is over.
export function drop(f, id) { const m = find(f, id); photo.forget(m?.photo ?? id); if (m?.photo) photo.lose([m.photo]); dropped.add(id); mineAt = Date.now(); const b = boxOf(f), late = b.out.some(m => m.id === id && m.tried); older[f] = (older[f] ?? []).filter(m => m.id !== id); keep(f, { ...(b.got ? { msgs: b.msgs.filter(m => m.id !== id) } : {}), out: b.out.filter(m => m.id !== id), del: late ? [...b.del, id] : b.del }); if (late) takeBack(f); show(f); }
// The server never heard that: it stands where it stood.
export function undrop(f, m) { if (!m || !H.C.chat?.[f]) return; dropped.delete(m.id); const put1 = l => [...l.filter(q => q.id !== m.id), m].sort((a, b) => a.n - b.n), old = older[f] ?? []; if (old.length && m.n < (boxOf(f).msgs[0]?.n ?? 0)) older[f] = put1(old); else keep(f, { msgs: put1(boxOf(f).msgs) }); show(f); }

// ---------- how fresh ----------
// While the page is in view: a light question every 4 seconds, slower when nothing happens. Only when its answer changes are the messages asked for, and if
// those don't explain it, the scores (at most twice a minute: they have a limit for the day). What I did myself changes it too: then the scores can wait, unless a photo of theirs has just come (picAt).
// With the live line up that is only the net under it: every 25 seconds, later every minute. When something just didn't get through, 4 seconds: is there a connection or not?
let ear = 0, active = 0, mineAt = 0, picAt = 0, after = 0, owe = 0, lookAt = 0; const ago = t => Math.abs(Date.now() - (t || 0)), talking = () => { const c = H.cur(); return c?.name === 'talk' && !document.hidden ? c : null; };
export function listen(anew) {
  tune(); if (anew) { active = Date.now(); clearTimeout(ear); ear = 0; } if (ear || !talking() || !H.auto()) return; const idle = ago(active); if (idle > 120 * MIN) return;
  ear = setTimeout(async () => { const it = ear; let on = true; try { on = await look(); } catch (e) { H.oops(e); } if (ear !== it) return; ear = 0; if (on) listen(); }, anew ? 400 : H.lost || H.missed ? 4 * SEC : hearing() ? (idle < 10 * MIN ? 25 * SEC : MIN) : idle < 2 * MIN ? 4 * SEC : idle < 20 * MIN ? 15 * SEC : MIN);
}
// The server stumbled: again after half a minute, here and on their page. A photo after 5: the server counts every try, and 20 a day is all there is.
export function resend(f) { if (tries[f] && ago(tries[f]) > (boxOf(f).out.find(m => !waits(m))?.pic ? 5 * MIN : MIN / 2) && (boxOf(f).out.some(m => !waits(m)) || boxOf(f).del.length)) retry(f); }
async function look() {
  const c = talking(); if (!c || !H.auto() || asking[c.f]) return true; const at = Date.now(), sure = hearing() && live.up() < lookAt, { a, word } = await H.post({ glance: 1 }, { single: true }); if (word) return word !== 'limit';
  nearby(c.el.querySelector('.tk-l')); resend(c.f);
  if (a.v !== H.C.v && ago(failed[c.f]) > MIN / 2) { H.put({ v: a.v }); const his = hisLast(c.f), any = await get(c.f); if (sure && hisLast(c.f) > his && ago(pingAt) > 5 * SEC) deaf = true; if (any) { active = Date.now(); vain = nextAt = 0; } if (any === null) H.put({ v: undefined }); else if (!any) owe = Math.max(owe, ago(mineAt) < 10 * SEC && ago(picAt) > MIN / 2 ? 1 : 2); }
  lookAt = at; if ((owe && ago(H.tried) > (owe > 1 ? MIN / 2 : 3 * MIN)) || (ago(H.C.at) > 5 * MIN && ago(H.tried) > MIN)) { owe = 0; await H.send(); }
  if (ago(here[c.f]) > HERE && ago(active) < 10 * MIN && talking() === c) read(c, true); return true;
}
// The live line (friends-live.js), as long as the page with the messages is open, also under a sheet. deaf = something came that it never told of: then the questions go on as without it.
let deaf = false, pingAt = 0; const hearing = () => live.up() > 0 && !deaf, heardK = new Set(), mine = k => { heardK.add(k); if (heardK.size > 300) heardK.delete(heardK.values().next().value); };      // heardK = pings that need nothing any more: my own messages', and those that were here before
export function tune() { const c = H.talk(), t = c && !document.hidden && H.auto() ? boxOf(c.f).live : null; if (!t) return live.leave(); live.join(t, { up: yes => { deaf = false; if (!yes) types(c.f, false); listen(true); }, news: k => ping(c.f, k), typing: (yes, by) => { if (H.talk()?.f === c.f && !(inG(c.f) && by === myN(c.f))) types(c.f, yes, by); } }); }
// "Something is new". It may be forged, or come a hundred times: so it only ever makes this phone ask, one question at a time, and the longer in vain the later the next one. While
// something of mine is on its way it is probably about that, and the answer to it says so in a moment.
let pulling = false, more1 = false, vain = 0, nextAt = 0, soon = 0;
function ping(f, k, late) {
  if (!late) { pingAt = Date.now(); deaf = false; } if (k && heardK.has(k)) return; if (!late && going.has(f)) return void setTimeout(() => ping(f, k, true), 500); if (k) mine(k);
  if (pulling) { more1 = true; return; } if (soon) return; soon = setTimeout(() => { soon = 0; fetchNew().catch(H.oops); }, Math.max(0, Math.min(nextAt - Date.now(), 5 * MIN)));
}
async function fetchNew() {
  const c = H.talk(); if (!c || document.hidden || !H.auto() || pulling) return; pulling = true; more1 = false; let any = null; try { any = await get(c.f); } finally { pulling = false; } if (any) active = Date.now(); vain = any ? 0 : vain + 1; if (any === false && ago(H.tried) > 3 * SEC) { owe = 0; await H.send(); }      // no message: somebody said yes, or ticked
  nextAt = Date.now() + (vain < 4 ? 250 : Math.min(5 * MIN, SEC * 2 ** (vain - 3))); if (more1) ping(c.f, '', true);
}
// "Sam is typing…", till 4 seconds after the last sign of it. It stands where the page says what is wrong, that place is always there: nothing moves.
let typer = '', typerBy, typeT = 0, typedAt = 0;
function types(f, yes, by) { if (!yes && f !== typer) return; clearTimeout(typeT); if (yes) typeT = setTimeout(() => types(f, false), 4 * SEC); const now = yes ? f : ''; if (now === typer && by === typerBy) return; typer = now; typerBy = by; const c = H.talk(); if (c?.el.querySelector('.tk-i')) typing(c); }
// The same from here: at most every 2 seconds, and once more when the field is empty again.
function tell(t) { if (tidy(t)) { if (ago(typedAt) >= 2 * SEC) { typedAt = Date.now(); live.type(true, myN(H.talk()?.f)); } } else if (typedAt) { typedAt = 0; live.type(false, myN(H.talk()?.f)); } }
// What stands on the screen is read. n = up to where; the friend is never told.
function read(c, beat) {
  if (!talking() || (!beat && !c.low)) return; const f = c.f, n = boxOf(f).msgs.at(-1)?.n ?? 0; if (!H.friend(f)) return; if (c.low && n > boxOf(f).read) keep(f, { read: n }); tellRead(f, beat);
}
// Until the server has heard it, it counts the old ones and lets no push through: so it is said again on every return (retry), wherever she is by then.
let saying = null; export const heard = () => saying;       // on its way: a sync after it has the right number
function tellRead(f, beat) {
  const st = H.friend(f), b = boxOf(f), upTo = b.msgs.findLast(m => !m.me && m.n <= b.read)?.n ?? 0; if (!st) return;
  if (told[f] === undefined) { told[f] = b.knows ?? (st.unread > 0 || !(st.last?.n >= upTo) ? 0 : upTo); if (b.knows === null && told[f]) keep(f, { knows: told[f] }); } if (!beat && upTo <= told[f]) return;
  const was = told[f]; told[f] = Math.max(was, upTo); here[f] = mineAt = Date.now(); const p = saying = H.post({ readto: { ...whose(f), n: upTo } }, { keepalive: true }).then(({ word }) => {
    if (word) { told[f] = was; here[f] = 0; return; } if (!H.C.chat?.[f] || upTo <= (boxOf(f).knows ?? 0)) return; const it = H.friend(f), n = it && unread(it); keep(f, { knows: upTo }); if (it && n !== it.unread) mark(f, { unread: n }), H.came();
  }).catch(H.oops).finally(() => { if (saying === p) saying = null; });
}

// ---------- the page ----------
// v: name, f { me, him } faces, owes { me, him } = the picture on whoever still owes something, board = the habits [{ id, act, name, me, him, score, won, no = what stands there without a score }], or row = [action, words, button, data] instead of it.
const head = v => `<div class="tk-n"><b>${esc(v.name)}</b></div>`;
const seat = (f, name, owes, look) => `<span class="tk-f"><i${f === 'zz' ? ' class="zz"' : ''}>${pairFace(f, 0, 0, look)}${owes ? `<u role="img" aria-label="${esc(owes.says)}">${owes.e}</u>` : ''}</i><em>${esc(short(name))}</em></span>`;
const seats = l => `<div class="tk-g${l.length > 6 ? ' many' : l.length > 4 ? ' five' : ''}">${l.map(p => `<span class="tk-f"><i${p.f === 'zz' ? ' class="zz"' : ''}>${pairFace(p.f || 'calm', 0, 0, p.look)}</i><em>${esc(p.name)}</em></span>`).join('')}</div>`;      // a group: everybody who is in
// The habits over the messages: each opens its own page; with only one, all of it does.
const bar2 = (l, html) => (l.length > 1 ? `<div class="tk-b">${html}</div>` : tap('tk-b', l[0]?.act ?? 'none', html, { id: l[0]?.id }));
const top = v => (v.seats ? seats(v.seats) : v.row ? tap(`tk-b tk-r${v.row[2] || v.row[4] ? '' : ' mid'}`, v.row[0], `<b>${esc(v.row[1])}</b>${v.row[2] ? `<span>${esc(v.row[2])}</span>` : v.row[4] ? svg(IC.go, 18, 2.2) : ''}`, v.row[3])
  : bar2(v.board, `${seat(v.f.me, 'You', v.owes?.me, v.look?.me)}<span class="tk-c">${v.board.map(h => `<span${v.board.length > 1 ? ` data-act="${h.act}" data-id="${esc(h.id)}" role="button" tabindex="0"` : ''}>${h.score ? pts(h) : `<b class="pt no${h.won ? ' won' : ''}">${esc(h.no)}</b>`}<em>${esc(h.name)}</em></span>`).join('')}</span>${seat(v.f.him, v.name, v.owes?.him, v.look?.him)}`));
const to = v => esc(`Message ${v.name.replace(/\.$/, '')}`);
// Says what a tap does: with one thing to choose it is that one, else a menu opens over it.
const plus = v => { const n = v.plus.length > 1; return { hidden: v.seats && !v.plus.length ? '' : null, 'aria-label': n ? 'Start a habit or send a photo' : EXTRA[v.plus[0] ?? 'fradd'][1], 'aria-haspopup': n ? 'menu' : null, 'aria-expanded': n ? 'false' : null }; };
ui.talk = v => `<div class="wash" style="${DUSK}"></div><div class="bd du tk"><div class="bd-top">${ib('frback', 'Back', 'back')}<div class="tk-h">${head(v)}</div>${dots3}</div><div class="tk-t">${top(v)}</div>
  <div class="tk-w"><div class="tk-l" role="log" aria-label="Messages" tabindex="-1"></div>${tap('tk-p', 'frnewest', `${svg('<path d="M12 5v14M5.5 12.5 12 19l6.5-6.5"/>', 16, 2.6)}New message`, {}, { hidden: true })}<div class="tk-ok" role="status"></div></div><div class="tk-st" role="status"></div>${v.seats ? '<div class="tk-now"></div>' : ''}
  <form class="tk-i" data-form="frsay">${tap('tk-plus', 'frplus', svg(IC[v.seats ? 'cam' : 'plus'], 21, v.seats ? 1.9 : 2.2), {}, plus(v))}<textarea rows="1" name="say" dir="auto" autocomplete="off" enterkeyhint="send" placeholder="${esc(hint(v.name))}…" aria-label="${to(v)}"></textarea><button type="submit" class="tk-go" aria-label="Send" disabled>${svg('<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>', 20, 2.4)}</button></form></div>`;

const GONE = 'This photo is gone.', CLAP = '<em class="cl">👏</em>', clapOf = m => (m.claps?.length > 1 ? `<em class="cl n">👏 ${m.claps.length}</em>` : CLAP);
// A photo: its picture, under it what it is for. The box has its size before the picture is here, so nothing jumps.
const card = m => { const p = picOf(m); return `<span class="im"${p ? '' : m.photo ? ` data-p="${esc(m.photo)}"` : ''}>${p ? `<img src="${p.src}" alt="" decoding="sync" draggable="false">` : svg(IC.pic, 30, 1.7)}</span>${m.habit ? `<b dir="ltr"><bdi>${esc(m.habit)}</bdi>${esc(label(m).slice(m.habit.length))}</b>` : ''}${m.clap ? clapOf(m) : ''}`; };
const dayOf = at => new Date(at).toLocaleDateString('en-CA');
// Every row: a key that stays, its class, what is in it.
function rows(f, v) {
  const b = boxOf(f), list = [...all(f), ...b.out.map(m => ({ ...m, me: true, out: true }))], out = [], days = new Set(), last = list.at(-1), group = v.seats ? f : ''; let by = null;      // by = whose words came right before, in a group
  if (!list.length && v.seats) return b.got ? [{ k: 'none', c: 'tk-e', h: '<b>Say hi to everybody.</b><small>Messages stay 30 days.</small>' }] : [];
  if (!list.length) return b.got ? [{ k: 'none', c: 'tk-e', h: `<span>${pairFace(v.f.me, 0, 0, v.look?.me)}${pairFace(v.f.him, 0, 0, v.look?.him)}</span><b>${esc(`Say hi to ${v.name}`)}${/\.$/.test(v.name) ? '' : '.'}</b><small>Messages stay 30 days.</small>` }] : [];
  for (const m of list) {
    const d = dayOf(m.at); if (!days.has(d)) { days.add(d); by = null; out.push({ k: 'd' + d, c: 'tk-d', h: esc(dayLine(d, dayOf(Date.now()))) }); }
    const from = group && !m.me ? v.seats.find(p => p.n === m.by) : null, pic = stands(m), lost = without(m), who = !group ? v.name : m.me ? '' : nameOf(f, m.by), run = group && !m.me && by !== m.by; if (run) out.push({ k: 'w' + m.id, c: 'tk-who', h: esc(short(who)) }); by = m.me ? 'me' : m.by;
    out.push({ k: m.id, c: `tk-m ${m.me ? 'me' : 'him'}${m.out ? ' wait' : ''}${group && !m.me ? ' gr' : ''}`, h: `${run ? `<i class="tk-a" aria-hidden="true">${pairFace(from?.f || 'calm', 0, 0, from?.look)}</i>` : ''}<div class="bb${pic && !lost ? ` ph${m.habit ? '' : ' just'}` : ''}" dir="auto" role="button" tabindex="0" aria-haspopup="dialog" aria-label="${esc(`${m.me ? 'You' : who}, ${clock(m.at)}: ${m.text ?? (pic ? `Photo${m.habit ? `, ${m.habit}` : ''}${m.clap && !group ? `, ${m.me ? v.name : 'you'} clapped` : ''}` : GONE)}${group && m.clap ? `, ${m.claps.length} clapped` : ''}`)}">${m.text != null ? esc(m.text) + (group && m.clap ? clapOf(m) : '') : pic && !lost ? card(m) : `<i>${lost ? 'Photo' : GONE}</i>`}</div>` });
  }
  const no = b.out.findLast(m => m.fail || waits(m)) ?? (H.lost ? b.out.at(-1) : null); if (no) out.push({ k: 'end', c: 'tk-s', h: no.pic && !H.photos() ? 'Not sent. Photos are off.' : without(no) ? `Not sent. ${tap('pen', 'frcam', 'Take another', { id: no.id })}` : no.fail === H.today() ? 'Not sent. Try tomorrow.' : `Not sent. ${tap('pen', 'fragainst', 'Try again')}` }); else if (last.me) out.push({ k: 'end', c: 'tk-s', h: 'Sent' });
  return out;
}
const put = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; return true; } };
const low = el => el.scrollHeight - el.scrollTop - el.clientHeight, down = c => { const el = c.el.querySelector('.tk-l'); if (el) el.scrollTop = el.scrollHeight; };      // no list: the messages were switched off meanwhile
// friends.js, whenever something may have changed. Only what is different is touched.
export function paint(c, v) {
  const q = s => c.el.querySelector(s), list = q('.tk-l'); if (!list) return; put(q('.tk-h'), head(v)); if (put(q('.tk-t'), top(v))) board(q('.tk-t')); const more = q('.tk-plus'), shut = more.getAttribute('aria-expanded') === 'true'; for (const [k, t] of Object.entries(plus(v))) if (t == null) more.removeAttribute(k); else if (more.getAttribute(k) !== t) more.setAttribute(k, t); if (shut && document.activeElement === document.body) more.focus({ preventScroll: true }); c.say = v.status; c.pal = v.name; typing(c);
  const chip = q('.tk-now'); if (chip && put(chip, v.now ? tap('', 'frnow', esc(v.now[0])) : '')) chip.querySelector('button')?.addEventListener('mousedown', e => e.preventDefault());      // the keyboard stays as it is
  const want = rows(c.f, v), was = new Map([...list.children].map(el => [el._k, el])), any = was.size > 0, at0 = list.scrollTop, held = c.low === false && [...list.querySelectorAll('.tk-m')].find(el => el.offsetTop + el.offsetHeight > at0), was0 = held ? held.offsetTop : 0; let at = list.firstElementChild, grew = false, early = true;
  for (const r of want) {
    let el = was.get(r.k); if (el) early = false; else { el = document.createElement('div'); el._k = r.k; if (any && !early && r.c.startsWith('tk-m')) { r.c += ' new'; if (r.c.includes('him')) grew = true; } } was.delete(r.k);
    if (el._c !== r.c && !(el._c === r.c + ' new')) { el.className = r.c; el._c = r.c; } put(el, r.h); if (el === at) at = at.nextElementSibling; else list.insertBefore(el, at);
  }
  for (const el of was.values()) el.remove();
  if (c.low !== false) down(c); else { if (held?.isConnected && held.offsetTop !== was0) list.scrollTop = at0 + held.offsetTop - was0; if (grew) q('.tk-p').hidden = false; }
  nearby(list); read(c); listen();
}
const show = f => { const c = H.cur(); if ((c?.f ?? c?.group ?? H.pal(c)) !== f) return; if (c.name === 'talk') H.draw(c); else if (['group', 'pair'].includes(c.name)) H.came(); };
// The scoreboard: no word is ever broken, no name cut, and it is one or two rows high. First everything gets a little smaller, then a long word takes room from
// the short ones, then from the faces. The friend's name: the same, or it is left out, it stands in the title.
function board(el) {
  const b = el.querySelector('.tk-c')?.parentElement; if (!b) return; const him = b.querySelectorAll('.tk-f em')[1], names = [...b.querySelectorAll('.tk-c em')], says = [...b.querySelectorAll('.pt.no')], wide = e => e.scrollWidth > e.clientWidth;
  const smaller = (list, from, bad) => { for (let f = from; ; f -= .5) { for (const e of list) e.style.fontSize = f + 'px'; if (!list.some(bad)) return true; if (f <= 11) return false; } }, tall = e => e.offsetHeight > 2.5 * parseFloat(getComputedStyle(e).lineHeight), size = innerWidth < 340 ? 12 : 13;
  b.className = 'tk-b'; if (!smaller([him], size, wide) && (names.length > 2 || (b.classList.add('wide'), !smaller([him], size, wide)))) b.classList.add('bare');
  const row = b.querySelector('.tk-c'), all = () => [smaller(says, says.length && innerWidth < 340 ? 13 : 15, wide), smaller(names, size, e => wide(e) || tall(e) || wide(row))].every(Boolean); for (const how of ['free', 'slim', 'any']) { if (all()) break; b.classList.add(how); }
}
// Copied: a word over the messages, so nothing moves.
export function copied(c) { const el = c.el.querySelector('.tk-ok'); if (!el) return; el.textContent = 'Copied.'; clearTimeout(el._t); el._t = setTimeout(() => { el.textContent = ''; }, 2500); }
// Under the messages: what stands in the way, and how much too long it is. The arrow is bright when there is something to send.
function typing(c) {
  const box = c.el.querySelector('.tk-i textarea'), t = tidy(box.value), over = size(t) - LETTERS, no = c.el.querySelector('.tk-st'); if (box._t !== box.value) { box._t = box.value; box.style.height = 'auto'; box.style.height = Math.min(120, box.scrollHeight) + 'px'; }
  no.textContent = over > 0 ? `${over} ${over === 1 ? 'letter' : 'letters'} too many.` : c.say || (typer === c.f ? `${inG(c.f) ? short(nameOf(c.f, typerBy)) : c.pal} is typing…` : ''); if (typer === c.f && no.offsetHeight > 30) no.textContent = 'Typing…'; c.el.querySelector('.tk-go').disabled = !fits(t);
}
export function newest(c) { c.low = true; c.el.querySelector('.tk-p').hidden = true; c.el.querySelector('.tk-l').scrollTo({ top: 1e9, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); read(c); }

// Once, when the page has just been written. A finger that rests on a message (or a right click) opens what can be done with it.
export function dress(c) {
  const el = c.el, tk = el.querySelector('.tk'), list = tk.querySelector('.tk-l'), box = tk.querySelector('textarea'), form = tk.querySelector('form'), vv = window.visualViewport; c.low = true; let hold = 0, x = 0, y = 0, held = false, high = list.clientHeight, wide = innerWidth;
  box.value = drafts[c.f] ?? ''; box.addEventListener('input', () => { drafts[c.f] = box.value; active = Date.now(); typing(c); tell(box.value); });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } }); for (const it of ['.tk-go', '.tk-plus']) tk.querySelector(it).addEventListener('mousedown', e => e.preventDefault());      // the keyboard stays open
  const stop = () => { clearTimeout(hold); hold = 0; }, menu = b => { stop(); const id = b?.parentElement._k; if (id && H.cur() === c) H.menu(c, id); }, look = b => { const id = b.parentElement._k; if (H.cur() === c) H.large(c, id); };
  list.addEventListener('scroll', () => { stop(); nearby(list); if (list.clientHeight !== high) { high = list.clientHeight; if (c.low) return down(c); } const n = low(list);      // the keyboard came or went, that was no finger: the newest stays in view
     c.low = n < 60; if (c.low) { tk.querySelector('.tk-p').hidden = true; read(c); } if (list.scrollTop < 300 && n > 60) reach(c).catch(H.oops); }, { passive: true });
  list.addEventListener('pointerdown', e => { active = Date.now(); const b = e.target.closest('.bb'); stop(); held = false; if (!b || e.button) return; x = e.clientX; y = e.clientY; hold = setTimeout(() => { held = true; try { navigator.vibrate?.(8); } catch {} menu(b); }, 450); }); list.addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - x, e.clientY - y) > 9) stop(); }); for (const it of ['pointerup', 'pointercancel', 'pointerleave']) list.addEventListener(it, stop);
  list.addEventListener('contextmenu', e => { const b = e.target.closest('.bb'); if (b) { e.preventDefault(); menu(b); } }); list.addEventListener('click', e => { const b = e.target.closest('.bb'); if (b?.matches('.ph')) { if (!held) look(b); } else if (!e.detail) menu(b); }); list.addEventListener('keydown', e => { if (['Enter', ' '].includes(e.key) && e.target.matches('.bb')) { e.preventDefault(); if (e.target.matches('.ph')) look(e.target); else menu(e.target); } });      // detail 0: a screen reader's tap. A photo opens on a tap
  // Above the keyboard, on Android and on an iPhone (there the page would slide up under the bar). The newest message stays in view.
  let full = innerHeight; const fit = () => {
    if (!tk.isConnected) { for (const it of ['resize', 'scroll']) vv?.removeEventListener(it, fit); eye.disconnect(); return; } const on = document.activeElement === box, h = vv?.height ?? innerHeight; if (!on) full = innerHeight; const kb = on && full - h > 120; tk.classList.toggle('kb', kb); if (wide !== innerWidth) { wide = innerWidth; board(tk); }
    const s = kb && innerHeight - h > 1; tk.style.top = s ? vv.offsetTop + 'px' : ''; tk.style.bottom = s ? 'auto' : ''; tk.style.height = s ? h + 'px' : ''; tk.classList.toggle('low', list.clientHeight < 170); }, eye = new ResizeObserver(() => { if (!tk.isConnected) return fit(); if (c.low) down(c); });
  for (const it of ['resize', 'scroll']) vv?.addEventListener(it, fit); for (const it of ['focus', 'blur']) box.addEventListener(it, () => setTimeout(fit, 0)); eye.observe(list); fit();
  get(c.f).catch(H.oops); listen(true);
}
// The menu of the plus, right over the bar, wherever the keyboard has put it. below = the page with the messages. Whoever was writing keeps the keyboard and his
// place; for everybody else the menu itself has the focus (a line would look chosen). It is a layer like every sheet, so Back closes it.
export function menu(c, below) {
  const el = c.el, m = el.querySelector('.tk-mn'), bar = below?.el.querySelector('.tk-i'); if (!m || !bar) return; const all = [...m.children], vv = window.visualViewport, open = () => el.isConnected && !el.classList.contains('out');
  const place = () => { if (!open()) return stop(); const q = bar.getBoundingClientRect(), p = el.getBoundingClientRect(); m.style.left = q.left - p.left + 'px'; m.style.bottom = p.bottom - q.top + 10 + 'px'; };
  const keys = e => { if (!open()) return stop(); const i = all.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? -1 : i - 1, Tab: !e.shiftKey ? i + 1 : i < 0 ? -1 : i - 1, Home: 0, End: -1 }[e.key]; if (e.key === 'Escape') { e.preventDefault(); H.shut(); } else if (to !== undefined) { e.preventDefault(); all.at(to % all.length).focus(); } };
  const stop = () => { document.removeEventListener('keydown', keys, true); removeEventListener('resize', place); for (const it of ['resize', 'scroll']) vv?.removeEventListener(it, place); };
  document.addEventListener('keydown', keys, true); addEventListener('resize', place); for (const it of ['resize', 'scroll']) vv?.addEventListener(it, place); el.addEventListener('mousedown', e => e.preventDefault());
  bar.querySelector('.tk-plus').setAttribute('aria-expanded', 'true'); place(); if (document.activeElement !== bar.querySelector('textarea')) m.focus({ preventScroll: true });
}
// The app is in front again (friends.js: returned, and pull a little later). how = 'focus': perhaps it was never away.
export function back(how = '') {
  const c = H.talk(); if (!c || document.hidden) return; active = Date.now(); tune(); if (how) live.wake(how === 'net'); if (gotAt[c.f] >= H.cameAt && ago(gotAt[c.f]) < 5 * SEC) return; if (asking[c.f]) { gotAt[c.f] = Date.now(); return; } get(c.f).catch(H.oops);
}
// ... and in the back: nobody listens.
export const away = () => { live.leave(); types(typer, false); typedAt = 0; };
export const busy = () => Object.values(drafts).some(t => tidy(t)) || Object.keys(H.C.chat ?? {}).some(f => boxOf(f).out.some(m => m.pic && photo.pic(m.id)));
