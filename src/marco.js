// marco.js - the line to a real Marco: sign-in, sending, fetching. The rules are in link.js; this file has none.
// The same door as the old Marco app: its sign-in ("marco-auth"), members, pair_claim, commands, devices. Nothing in Marco's
// cloud changes, and because this phone counts as linked, Marco never covers his face with the link QR.
// Loaded only on a linked phone, or when someone links one; a failure here never stops Solo.
import { createClient } from './supabase.js';
import { CLOUD } from './config.js';
import * as L from './link.js';
import { tzArgs } from './tz.js';

// On a weak signal a request can hang for minutes, and everything behind it. After 15 seconds it counts as failed; the next look tries again.
const soon = (u, o) => fetch(u, { ...o, signal: o?.signal ?? AbortSignal.timeout?.(15e3) }).catch(e => { throw e?.name === 'TimeoutError' ? new DOMException('timed out', 'AbortError') : e; });
const db = createClient(CLOUD.url, CLOUD.key, { global: { fetch: soon }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'marco-auth' } });
const never = e => /^22|^23(502|503|514)$/.test(e?.code ?? '');      // the change itself is wrong, trying again can't help. Anything else (the cloud is busy, restarting, full) waits.
const netErr = e => !navigator.onLine || /fetch|network|load failed|timed? ?out|abort/i.test(`${e?.name} ${e?.message ?? e}`);
let A = null;                                              // the app: { S, today(), update(fn), changed(), say(text), paused(h), gone() }
// What the screens show: online (seen in the last 90 s, on the server's clock), known = we have heard from the cloud.
export const now = { known: false, online: false, seen: 0, bat: null, screen: null, vacation: false, member: true };
let skew = 0;
// Who is signed in; null = nobody. A sign-in that couldn't be renewed (no internet) throws: that is never "nobody".
const user = async () => { const { data, error } = await db.auth.getSession(); if (error) throw error; return data.session?.user?.id ?? null; };
export const token = async () => (await db.auth.getSession()).data.session?.access_token ?? null;
async function signIn() { if (await user()) return; const { error } = await db.auth.signInAnonymously(); if (error) throw error; }
export async function mine() { if (!await user()) return []; const { data, error } = await db.from('members').select('device_id, created_at').order('created_at'); if (error) throw error; return data.map(r => r.device_id); }

// ---------- linking ----------
async function row(dev) { const { data, error } = await db.from('devices').select('state, state_at, seen_at').eq('id', dev).maybeSingle(); if (error) throw error; return data; }
// Changes the old app couldn't send any more (no internet): they go first.
async function leftovers(dev) {
  let list; try { list = JSON.parse(localStorage.getItem('marco-outbox') || '[]'); } catch { list = []; }
  for (const c of list.filter(x => x.device === dev)) { const { error } = await insert(dev, c.kind, c.args); if (error && error.code !== '23505' && !never(error)) throw error; }
  localStorage.removeItem('marco-outbox');
}
export async function link(dev) {
  await leftovers(dev); const d = await row(dev); if (!d) throw new Error('not linked');
  if (A.S.link?.dev !== dev || A.S.link.draft) A.update(S => {
    if (S.link?.dev === dev) delete S.link.draft;          // the first screen's copy was right
    else if (S.link && !S.link.draft && Object.keys(S.link.base).length) { S.link.dev = dev; S.link.out = []; }   // a replaced gadget: merge() asks "Put them back?"
    else L.link(S, dev, d.state, L.keyOf(d.state?.today > 0 ? d.state.today : L.dayNo(A.today())));
  });
  try { const { data } = await db.from('checkins').select('uid, day').eq('device_id', dev).order('day'); if (data) A.update(S => { L.history(S, data.map(r => [Number(r.uid), r.day])); }); } catch {}
  A.linked?.(); await pull(); run();
}
// A 6-digit code, from Marco's screen, marco.local or a phone that is already linked. True = linked.
export async function pair(code) {
  await signIn(); const { data, error } = await db.rpc('pair_claim', { p_code: String(code).trim() }); if (error) throw error;
  if (!data) return false; await link(data); return true;
}
export async function invite() { const { data, error } = await db.rpc('invite_code', { p_device: A.S.link.dev }); if (error) throw error; return data; }

// ---------- sending: one at a time, in order, also across open copies ----------
const insert = async (dev, kind, args) => { try { return await db.from('commands').insert({ device_id: dev, kind, args, created_by: await user() }); } catch (error) { return { error }; } };
const inTurn = fn => (navigator.locks?.request ? navigator.locks.request('marco-send', fn) : fn());
let sending = false, again = false;
export async function flush() {
  if (A.S.link?.draft || !now.member) return; if (sending) { again = true; return; } sending = true;
  try { do { again = false; await inTurn(async () => {
    for (;;) {
      A.update(() => {}); const o = A.S.link?.out.find(x => !x.sent); if (!o || !navigator.onLine) return;
      const { error } = await insert(A.S.link.dev, o.kind, { ...o.args, cid: o.cid });
      if (error && error.code !== '23505') {               // 23505: this very change is already there
        if (!never(error)) return;                         // no internet, not signed in (yet), the cloud has a bad moment: it waits, the next look tries again
        A.update(S => { if (S.link) L.drop(S, o); });
        console.warn('Marco link: dropped', o.kind, error.message); continue;
      }
      A.update(S => { const x = S.link?.out.find(y => y.cid === o.cid); if (x) x.sent = 1; });
    } }); } while (again); } finally { sending = false; }
}
// A change that isn't about a habit: brightness, sleep hours, vacation, time zone, the moods show.
export function tell(kind, args, f = kind) { A.update(S => { if (['settings', 'all', 'tz'].includes(f)) S.link.out = S.link.out.filter(o => o.sent || o.f !== f); L.queue(S, kind, args, f, null); }); again = true; return flush().then(() => { quick(); }); }

// ---------- fetching ----------
let pulling = null;
export const pull = () => (pulling ??= fetchNow().finally(() => { pulling = null; }));
async function fetchNow() {
  const dev = A.S.link?.dev; if (!dev || A.S.link.draft) return;
  try {
    if (!await user()) { if (now.member) { now.member = false; A.gone?.(); } return; }   // a new phone with his backup: link it again
    const ids = A.S.link.out.filter(o => o.sent).map(o => o.cid), ask = ids.length ? db.from('commands').select('cid, done_at, result').eq('device_id', dev).in('cid', ids) : { data: [] };      // (what it no longer knows, it has cleaned up)
    const [d, c] = await Promise.all([row(dev), ask]);
    if (!d) { const m = await mine(); if (!m.includes(dev) && now.member) { now.member = false; A.gone?.(); } return; }
    const healed = A.S.link.off; if (healed) A.update(S => { delete S.link.off; });      // it said "Link is gone", but Marco answers this phone: it isn't
    now.member = true; const st = d.state || {}; now.known = true; now.seen = Math.max(Date.parse(d.seen_at || 0) || 0, Date.parse(d.state_at || 0) || 0); now.bat = st.bat ?? null; now.screen = st.screen ?? null; now.vacation = !!st.vacation;
    const was = now.online; now.online = Date.now() + skew - now.seen < 90_000;
    let r; A.update(S => { L.push(S, L.dayNo(A.today())); r = L.merge(S, { state: d.state, stateAt: d.state_at, seenAt: d.seen_at, now: Date.now() + skew, asked: c.error ? [] : ids, cmds: (c.data || []).map(x => ({ cid: x.cid, done: !!x.done_at, doneAt: x.done_at, result: x.result })) }, L.dayNo(A.today()), h => A.paused(h)); });
    for (const t of new Set(r.said)) A.say(t); if (r.changed || healed || was !== now.online) A.changed(); freshRule(st);
    if (A.S.link?.out.some(o => !o.sent)) flush().then(quick);
  } catch (e) { if (netErr(e)) { const was = now.online; now.online = Date.now() + skew - now.seen < 90_000; if (was !== now.online) A.changed(); } else console.warn('Marco link', e); }
}
// "The app is open": Marco then asks for changes every second instead of every 5. Also gives the server's clock
// (not from a slow answer: the phone may have slept in between).
const here = () => { const dev = A.S.link?.dev, t0 = Date.now(); if (!dev || document.hidden) return; db.rpc('app_here', { p_device: dev }).then(({ data }) => { const at = Date.parse(data); if (at && Date.now() - t0 < 8000) skew = at - (t0 + Date.now()) / 2; }, () => {}); };
let loop = 0, ping = 0;
// (The library sits out a whole minute after a sign-in it couldn't renew. On a weak signal every look may try again.)
const beat = () => { db.auth.lastRefreshFailure = null; return look ? find().catch(() => {}) : pull(); };
const next = () => { clearTimeout(loop); if (document.hidden || !(A.S.link || look)) return; loop = setTimeout(async () => { await beat(); next(); }, look ? 5000 : !now.member ? 30_000 : A.S.link.out.length ? 1200 : 2500); };
export const quick = () => { clearTimeout(loop); loop = setTimeout(async () => { await pull(); next(); }, 700); };
export function run() { clearInterval(ping); here(); ping = setInterval(here, 20_000); flush().then(beat).then(next); }

// ---------- time zone ----------
export const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const SENT = () => 'marco-tz-' + A.S.link.dev;
export function useZone() { const { rule, name, until } = tzArgs(); localStorage.setItem(SENT(), rule); return tell('tz', { rule, name, ...(until ? { until } : {}) }, 'tz'); }
// The same zone, but the rule he has may be old (a zone whose dates change every year): send it once more.
let ruled = false;
function freshRule(st) { if (ruled || !st?.tz || st.tz !== phoneZone()) return; ruled = true; try { const r = tzArgs(); if (localStorage.getItem(SENT()) !== r.rule) useZone(); } catch {} }

// The old app's own reminders for this phone stop once Solo's are on.
export async function oldReminders(off = false) { try { if (off) await db.from('push_subs').delete().eq('user_id', await user()); else return (await db.from('push_subs').select('endpoint')).data?.length > 0; } catch { return false; } }

// The Marco this phone is already linked to (the old app's sign-in), if any. No internet: it throws, look stays on, and the
// loop tries again, so a first open on a weak signal links by itself a moment later.
let look = false, finding = null;
const find = () => (finding ??= (async () => {
  look = true; const m = await mine(); if (m.length) await link(m[0]); else if (A.S.link?.draft) { now.member = false; A.gone?.(); } look = false;
})().finally(() => { finding = null; }));
// Start with the app's own hands.
let ears = false;
export async function start(app) {
  A = app;
  if (!ears) { ears = true; document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(loop); else if (A.S.link || look) run(); });
    addEventListener('online', () => { if (A.S.link || look) run(); }); }
  if (A.S.link && !A.S.link.draft) { run(); return pull(); }
  const first = find(); run(); return first;
}
