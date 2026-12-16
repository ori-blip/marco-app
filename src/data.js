// data.js - everything about talking to the cloud. No HTML here.
//
// The UI only uses these functions:
//   await data.start()                 sign this phone in (anonymously, kept in the browser)
//   data.myMarcos()                    -> [{id}]  Marcos this phone is linked to
//   await data.pair(code)              -> device id, or null if the code is wrong / expired
//   await data.invite(deviceId)        -> a 6-digit code for linking another phone
//   data.watch(deviceId, onChange)     -> stop()   calls onChange(snapshot) whenever anything changes
//   await data.send(deviceId, kind, args)   kinds: add, edit, delete, done, undo, move, pause, pause_all {on},
//          done / undo take an optional {day: 'yesterday'} (fixed-day habits; Marco recounts the streak);
//          it is sent as the real date ("2026-12-15", Marco's local date) to firmware that reads it, so a tap made
//          offline at 23:58 still counts for that day. Every change gets a random cid: a retry is never applied twice.
//          Changes go out one at a time, in order, also across tabs. Names are cleaned (no control characters)
//          and cut to Marco's 39 bytes on a whole letter or emoji.
//                                       settings, tz, restore, put, update. Works offline: waits on the phone and goes out later.
//                                       pause_all = vacation: on pauses all; off brings back only the ones it paused.
//   await data.interest(deviceId, feature)   "I want this" (e.g. 'buddy'): saved once, safe to repeat, queued offline
//   data.ref(habit, i)                 -> {uid, i, match}  how a command names a habit
//   await data.setLook(deviceId, uid, {color, emoji, remind})   colour, emoji, reminder minutes (-1 = off)
//   await data.history(deviceId, uid, days)  -> [day numbers it was done] (days since 1970, Marco's date)
//   await data.backups()               -> [{device_id, day, state}] newest first, all linked Marcos
//   data.restoreArgs(backup)           -> args for send('restore', ...)
//   data.tzArgs()                      -> args for send('tz', ...) from this phone's time zone
//   data.push.supported() / .enabled() / await .enable(deviceId) / await .disable() / await .test()
//   data.cards(snapshot)               -> ready-to-draw view of every habit (see habitCards below)
//   const undo = await data.deleteHabits(deviceId, snapshot, uids)   delete one or several (swipe / select)
//   await undo()                       puts them all back where they were, with streaks and history
//
// snapshot = { state, confirmed, stateAt, seenAt, online, pending: [{id, kind, args}], failed: [{kind, result}],
//              looks: {uid: {color, emoji, remind}}, queued }   queued = changes waiting for internet
//   state = what to SHOW: Marco's last state with the app's not-yet-applied changes already applied
//           (so a tap shows instantly). Items still on their way have  pending: true.
//   confirmed = exactly what Marco last sent (see pet/sync.cpp build_state):
//   { v, hero:{title,sub,mood}, done, total,
//     today, tz, boops (side-button presses ever), vacation (true while pause_all is on),
//     habits:[{uid, name, deadline, days, goal, paused, wdone, due, mood, streak, best, week:[["M",1],...],
//              raw:{streak, last, hist, anchor, met}}],
//     screen:{bright, bed, wake} }
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';

const SUPABASE_URL = 'https://tuzpclofiakkoyxuteae.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ySLoZW8tMNbtflEjxf09qQ_UJjl1_qt';   // public by design; the database rules protect the data

const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'marco-auth' },
});

let marcos = [];

export async function start() {
  let { data: { session } } = await db.auth.getSession();
  if (!session) {
    const { error } = await db.auth.signInAnonymously();
    if (error) throw error;
  }
  await refreshMarcos();
}

async function refreshMarcos() {
  const { data, error } = await db.from('members').select('device_id, created_at').order('created_at');
  if (error) throw error;
  marcos = data.map(r => ({ id: r.device_id }));
  return marcos;
}

export function myMarcos() { return marcos; }

export async function pair(code) {
  const { data, error } = await db.rpc('pair_claim', { p_code: String(code).trim() });
  if (error) throw error;
  if (data) await refreshMarcos();
  return data;
}

export async function invite(deviceId) {
  const { data, error } = await db.rpc('invite_code', { p_device: deviceId });
  if (error) throw error;
  return data;
}

let watcher = null;    // the live view, so send() can show a change before the cloud even answers

export const ref = (h, i) => (h.uid ? { uid: h.uid, i, match: h.name } : { i, match: h.name });

// ---- Outbox: changes made without internet wait here (saved on the phone) and go out when it's back ----
const OUTBOX = 'marco-outbox';
const outbox = () => JSON.parse(localStorage.getItem(OUTBOX) || '[]');
const saveOutbox = list => localStorage.setItem(OUTBOX, JSON.stringify(list));
const isNetErr = e => !navigator.onLine || /fetch|network|load failed|timed? ?out/i.test(String(e?.message ?? e));

async function insert(c) {
  const { data: { session } } = await db.auth.getSession();
  const { error } = await db.from('commands').insert({ device_id: c.device, kind: c.kind, args: c.args, created_by: session.user.id });
  if (error && error.code !== '23505') throw error;          // 23505 = this change (same cid) is already in: fine
}

// One sender at a time, also across tabs (the installed app and a browser tab share the outbox),
// so changes reach the cloud in the order they were made and nothing goes out twice at once.
let chain = Promise.resolve();
const inTurn = fn => (navigator.locks?.request ? navigator.locks.request('marco-send', () => fn())
  : (chain = chain.then(fn, fn)));
const newId = () => crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

// Names: no control characters; at most 39 bytes (what Marco keeps), cut on a whole letter or emoji.
export function cleanName(n) {
  const s = String(n ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const enc = new TextEncoder();
  if (enc.encode(s).length <= 39) return s;
  const parts = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)].map(x => x.segment) : [...s];
  let out = '', len = 0;
  for (const p of parts) { const b = enc.encode(p).length; if (len + b > 39) break; out += p; len += b; }
  return out.trim();
}

// done / undo: the real day, for firmware that reads it (state.v >= ABS_DAY_FW); older firmware gets 'yesterday'.
const ABS_DAY_FW = 4;
const dayFmts = {};
function dayIn(tz) {                                         // today's day number (days since 1970) in that zone
  try {
    const f = dayFmts[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' });
    const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, p.month - 1, +p.day) / 864e5;
  } catch { return null; }
}
function prepArgs(deviceId, kind, a) {
  a = { ...a };
  if (typeof a.name === 'string') a.name = cleanName(a.name);
  if (a.habit && typeof a.habit.name === 'string') a.habit = { ...a.habit, name: cleanName(a.habit.name) };
  if (Array.isArray(a.habits)) a.habits = a.habits.map(h => (typeof h?.name === 'string' ? { ...h, name: cleanName(h.name) } : h));
  if ((kind === 'add' || kind === 'edit') && !a.name) throw new Error('Give the habit a name');
  const st = watcher?.device === deviceId ? watcher.state() : null;
  if ((kind === 'done' || kind === 'undo') && st?.v >= ABS_DAY_FW) {
    const ago = a.day === 'yesterday' || a.ago === 1 ? 1 : a.day == null || a.day === 'today' ? 0 : null;
    const today = dayIn(st.tz) ?? st.today;
    if (ago !== null && today != null) { a.day = new Date((today - ago) * 864e5).toISOString().slice(0, 10); delete a.ago; }
  }
  if (kind === 'tz' && typeof a.rule === 'string') { localStorage.setItem(TZ_SENT(deviceId), a.rule); delete a.until; }
  a.cid = newId();
  return a;
}

// ---- "I want this" taps on coming features (e.g. 'buddy'). Insert-only, safe to repeat, queued offline. ----
const WANTS = 'marco-interest-out';
const wants = () => JSON.parse(localStorage.getItem(WANTS) || '[]');
async function sendWant(w) {
  const { error } = await db.from('interest').insert({ device_id: w.device, feature: w.feature, at: w.at });
  if (error && error.code !== '23505') throw error;           // 23505 = already said so: fine
}
export async function interest(deviceId, feature) {
  const w = { device: deviceId, feature, at: new Date().toISOString() };
  try { await sendWant(w); }
  catch (e) {
    if (!isNetErr(e)) throw e;
    localStorage.setItem(WANTS, JSON.stringify([...wants().filter(x => x.device !== deviceId || x.feature !== feature), w]));
  }
}
async function flushWants() {
  for (const w of wants()) {
    try { await sendWant(w); } catch (e) { if (isNetErr(e)) return; console.warn('dropped interest', w, e); }
    localStorage.setItem(WANTS, JSON.stringify(wants().filter(x => x.device !== w.device || x.feature !== w.feature)));
  }
}

async function flush() {
  flushWants().catch(() => {});
  if (!outbox().length) return;
  try {
    await inTurn(async () => {
      for (const c of outbox()) {                            // read again each time: another tab may have sent some
        try { await insert(c); watcher?.sent(c.id); }
        catch (e) { if (isNetErr(e)) return; console.warn('dropped change', c, e); }   // refused for good: drop it
        saveOutbox(outbox().filter(x => x.id !== c.id));
      }
    });
  } finally { watcher?.refresh(); }
}
addEventListener('online', flush);
setInterval(flush, 15_000);

// ---- Delete one or several habits, with Undo ----
// Each habit is deleted by its id, so the order and other changes can't mix them up.
// Returns undo(): puts them back at their old places with streak and history (Marco's 'put' command).
export async function deleteHabits(deviceId, snap, uids) {
  const list = snap.state?.habits ?? [];
  const gone = list.map((h, i) => ({ h, i })).filter(x => uids.includes(x.h.uid));
  for (const { h, i } of gone) await send(deviceId, 'delete', ref(h, i));
  return async function undo() {
    for (const { h, i } of gone) {                 // lowest place first, so each lands where it was
      const { uid, name, deadline, days, goal, paused, best, streak, raw } = h;
      await send(deviceId, 'put', { at: i, habit: { uid, name, deadline, days, goal: goal || 0, paused: !!paused, best, streak, raw } });
    }
  };
}

export async function send(deviceId, kind, args = {}) {
  args = prepArgs(deviceId, kind, args);
  const local = { id: args.cid, device: deviceId, kind, args, at: Date.now() };
  watcher?.addLocal(local);
  let later = false;
  await inTurn(async () => {
    if (outbox().length) { saveOutbox([...outbox(), local]); later = true; return; }    // keep the order
    try { await insert(local); watcher?.sent(local.id); }
    catch (e) {
      if (isNetErr(e)) { saveOutbox([...outbox(), local]); watcher?.refresh(); return; }
      watcher?.dropLocal(local); throw e;
    }
  });
  if (later) await flush();
}

// ---- Colours, emoji, reminder time (the app's own; Marco doesn't need them) ----
export async function setLook(deviceId, uid, look) {
  watcher?.setLook(uid, look);
  const { error } = await db.from('habit_meta')
    .upsert({ device_id: deviceId, uid, ...look, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// ---- History ----
export async function history(deviceId, uid, days = 120) {
  const st = watcher?.state();
  const today = st?.today ?? Math.floor(Date.now() / 864e5);
  const { data, error } = await db.from('checkins').select('day')
    .eq('device_id', deviceId).eq('uid', uid).gte('day', today - days).order('day');
  if (error) throw error;
  return data.map(r => r.day);
}

// ---- Backups and restore ----
export async function backups() {
  const { data, error } = await db.from('backups').select('device_id, day, state').order('day', { ascending: false }).limit(60);
  if (error) throw error;
  return data;
}
export function restoreArgs(b) {
  const habits = (b.state.habits || []).map(h => ({
    uid: h.uid, name: h.name, deadline: h.deadline, days: h.days, goal: h.goal || 0, paused: !!h.paused,
    best: h.best ?? h.streak, streak: h.streak, raw: h.raw,
  }));
  return { habits, screen: b.state.screen };
}

// ---- Time zone: turn this phone's zone into the rule Marco's clock understands ----
// The rule is checked against the real changes for the next 6 years (Israel's "Friday before the last Sunday" etc.).
// Zones with no fixed yearly rule (Morocco) get exact dates for the next year plus  until  (when to send it again).
// ---- Time zone: turn this phone's zone into the POSIX TZ rule Marco's clock (newlib tzset) understands ----
const MIN = 6e4, DAY = 864e5, YEAR = 365 * DAY;
const fmts = new Map(), tzMemo = new Map();        // one Intl formatter per zone; one answer per zone+day
const hm = m => { const a = Math.abs(m); return `${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`; };
const posix = m => (m > 0 ? '-' : '') + hm(m);     // POSIX counts west as positive
const tm = t => (t < 0 ? '-' : '') + hm(t);        // rule time, may be <0 or >24 h
function offsetMin(tz, ms) {                       // minutes ahead of UTC at that moment
  let f = fmts.get(tz);
  if (!f) fmts.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  const [mo, d, y, h, mi] = f.format(ms).match(/\d+/g);   // "12/15/2026, 14:05"
  return Math.round((Date.UTC(y, mo - 1, d, h, mi) - Math.floor(ms / MIN) * MIN) / MIN);
}
function changes(tz, a, b) {                       // real offset changes in (a, b]: step a day, bisect to the minute
  const out = []; let lo = a, prev = offsetMin(tz, a);
  while (lo < b) {
    const t = Math.min(lo + DAY, b);
    if (offsetMin(tz, t) === prev) { lo = t; continue; }
    let hi = t;
    while (hi - lo > MIN) { const mid = lo + Math.floor((hi - lo) / 2 / MIN) * MIN; if (offsetMin(tz, mid) === prev) lo = mid; else hi = mid; }
    out.push({ at: hi, from: prev, to: prev = offsetMin(tz, hi) });
    lo = hi;
  }
  return out;
}

// POSIX TZ evaluator, as newlib/glibc read it. Mm.w.d (w=5: last), n (0-based, counts Feb 29), Jn (1-based, no Feb 29)
function parseTZ(s) {
  const m = /^(<[^>]+>|[A-Za-z]{3,})([+-]?[\d:]+)(?:(<[^>]+>|[A-Za-z]{3,})([+-]?[\d:]+)?(?:,([^,]+),([^,]+))?)?$/.exec(s);
  if (!m) throw Error('bad TZ ' + s);
  const hms = x => { const [h, mi = 0, se = 0] = x.replace(/^[+-]/, '').split(':').map(Number); return (x[0] === '-' ? -1 : 1) * (h * 60 + mi + se / 60); };
  const date = x => { const [d, t] = x.split('/'); return { d, t: t ? hms(t) : 120 }; };
  const std = -hms(m[2]);
  return m[3] ? { std, dst: m[4] ? -hms(m[4]) : std + 60, on: date(m[5] || 'M3.2.0'), off: date(m[6] || 'M11.1.0') } : { std };
}
function ruleDay(y, d) {                           // UTC ms of that rule date's midnight in year y
  if (d[0] === 'M') {
    const [mo, w, wd] = d.slice(1).split('.').map(Number), first = Date.UTC(y, mo - 1, 1);
    let day = 1 + (wd - new Date(first).getUTCDay() + 7) % 7 + 7 * (w - 1);
    if (day > new Date(Date.UTC(y, mo, 0)).getUTCDate()) day -= 7;   // w=5 = last
    return first + (day - 1) * DAY;
  }
  if (d[0] === 'J') { const n = +d.slice(1); return Date.UTC(y, 0, 1) + (n - 1 + (n >= 60 && new Date(Date.UTC(y, 1, 29)).getUTCDate() === 29)) * DAY; }
  return Date.UTC(y, 0, 1) + +d * DAY;
}
const ruleAt = (y, r, before) => ruleDay(y, r.d) + (r.t - before) * MIN;   // rule time is local time before the change
function ruleEvents(p, a, b) {                     // the rule's own changes in [a, b)
  const out = [];
  for (let y = new Date(a).getUTCFullYear() - 1; y <= new Date(b).getUTCFullYear() + 1; y++)
    for (const [r, to, before] of [[p.on, p.dst, p.std], [p.off, p.std, p.dst]]) {
      const at = ruleAt(y, r, before); if (at >= a && at < b) out.push({ at, to });
    }
  return out.sort((x, y) => x.at - y.at);
}
function posixOffset(s, ms) {               // minutes ahead of UTC that rule s gives at ms
  const p = typeof s === 'string' ? parseTZ(s) : s;
  if (p.dst === undefined) return p.std;
  const ev = ruleEvents(p, ms - 2 * YEAR, ms + 1);
  return ev.length ? ev[ev.length - 1].to : p.std;
}
function firstBad(p, cur, now, real, end) {        // first instant rule p disagrees with the real changes (Infinity: none)
  if (posixOffset(p, now) !== cur) return now;
  const ev = ruleEvents(p, now + 1, end + 1);
  for (let i = 0; ; i++) {
    const r = ev[i], x = real[i];
    if (!r && !x) return Infinity;
    if (!r || !x || r.at !== x.at || r.to !== x.to) return Math.min(r ? r.at : Infinity, x ? x.at : Infinity);
  }
}

// Rule times past 24 h (Israel's M3.4.4/26) are standard POSIX but not yet checked on Marco's board (newlib):
// until they are, such zones get exact dates for the next year (+ until), which Marco surely reads.
const TZ_OVER_24 = false;
function build(tz, now) {
  now = Math.floor(now / MIN) * MIN;
  const end = now + 6 * YEAR, real = changes(tz, now, end), cur = offsetMin(tz, now), [c1, c2] = real;
  if (!c1) return { rule: `STD${posix(cur)}`, name: tz };                    // no DST
  if (!c2 || c2.at >= now + YEAR || c2.to !== c1.from) return { rule: `STD${posix(cur)}`, name: tz, until: c1.at }; // dropping/adding DST
  const std = Math.min(c1.from, c1.to), dst = Math.max(c1.from, c1.to);    // negative DST (Morocco) = same thing, wrapped
  const head = `STD${posix(std)}DST${dst - std === 60 ? '' : posix(dst)}`;
  const onC = c1.to === dst ? c1 : c2, offC = onC === c1 ? c2 : c1;
  const spell = r => r.d + (r.t === 120 ? '' : '/' + tm(r.t));
  const cands = (c, before) => {                   // Mm.w.d/time spellings of this change: plain, then day-shifted (+h, then -h)
    const loc = c.at + before * MIN, mins = Math.round(((loc % DAY) + DAY) % DAY / MIN), out = [];
    for (const k of [0, 1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6]) {
      const d = new Date(loc - mins * MIN - k * DAY), dd = d.getUTCDate();
      const last = dd + 7 > new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      for (const w of new Set(last ? [5, Math.ceil(dd / 7)] : [Math.ceil(dd / 7)]))
        out.push({ d: `M${d.getUTCMonth() + 1}.${w}.${d.getUTCDay()}`, t: mins + k * 1440 });
    }
    return out.filter(r => TZ_OVER_24 || (r.t >= 0 && r.t <= 1440));
  };
  const fits = (r, before, list) => {              // does this one date rule hit every real change of its kind (6 years)?
    let i = 0;
    for (let y = new Date(now).getUTCFullYear() - 1; y <= new Date(end).getUTCFullYear() + 1; y++) {
      const at = ruleAt(y, r, before);
      if (at > now && at <= end && (i >= list.length || list[i++].at !== at)) return false;
    }
    return i === list.length;
  };
  const ons = real.filter(c => c.to === dst && c.from === std), offs = real.filter(c => c.to === std && c.from === dst);
  if (ons.length + offs.length === real.length) {
    const on = cands(onC, std).find(r => fits(r, std, ons)), off = on && cands(offC, dst).find(r => fits(r, dst, offs));
    const rule = off && `${head},${spell(on)},${spell(off)}`;
    if (rule && firstBad(parseTZ(rule), cur, now, real, end) === Infinity) return { rule, name: tz };
  }
  const nth = (c, before) => {                     // fallback: zero-based day of year, right until the dates drift
    const loc = c.at + before * MIN, y0 = Date.UTC(new Date(loc).getUTCFullYear(), 0, 1), t = Math.round((loc - y0) % DAY / MIN);
    return Math.floor((loc - y0) / DAY) + (t === 120 ? '' : '/' + hm(t));
  };
  const rule = `${head},${nth(onC, std)},${nth(offC, dst)}`, until = firstBad(parseTZ(rule), cur, now, real, end);
  return until === Infinity ? { rule, name: tz } : { rule, name: tz, until };
}
export function tzArgs(tz = Intl.DateTimeFormat().resolvedOptions().timeZone, nowMs = Date.now()) {
  const key = tz + '|' + Math.floor(nowMs / DAY);
  let r = tzMemo.get(key);
  if (!r || r.until <= nowMs) tzMemo.set(key, r = build(tz, nowMs));
  return { ...r };
}

// Marco's zone is this phone's zone but the rule he has may be old (a fixed rule, its  until  passed,
// or a rule from before this fix): send it once more. Explicit sends from Settings are remembered too.
const TZ_SENT = id => 'marco-tz-' + id;
function keepTz(deviceId, st) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!st?.tz || st.tz !== tz || !navigator.onLine) return;
  const { rule, name, until } = tzArgs(tz);
  if (localStorage.getItem(TZ_SENT(deviceId)) === rule) return;
  send(deviceId, 'tz', { rule, name, ...(until ? { until } : {}) }).catch(() => {});
}

// ---- Phone reminders (web push) ----
const FN = `${SUPABASE_URL}/functions/v1/reminders`;
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function swReg() { return navigator.serviceWorker?.ready; }
export const push = {
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  async enabled() {                                     // on = this phone is subscribed AND the cloud has it
    const r = await swReg(), sub = await r?.pushManager.getSubscription();
    if (!sub || Notification.permission !== 'granted') return false;
    const { data, error } = await db.from('push_subs').select('endpoint').eq('endpoint', sub.endpoint).maybeSingle();
    return error ? true : !!data;                         // can't check (offline): trust the phone
  },
  async enable(deviceId) {
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked in settings');
    const r = await swReg();
    const { key } = await (await fetch(FN, { headers: { apikey: SUPABASE_KEY } })).json();
    let sub = await r.pushManager.getSubscription();
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const j = sub.toJSON();
    const { error } = await db.rpc('push_register', { p_endpoint: j.endpoint, p_device: deviceId, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (error) throw error;
  },
  async disable() {
    const r = await swReg(), sub = await r?.pushManager.getSubscription();
    if (!sub) return;
    await db.from('push_subs').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  },
  async test() {
    const r = await swReg(), sub = await r?.pushManager.getSubscription();
    if (!sub) return;
    await fetch(FN, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ test: sub.endpoint }) });
  },
};

// ---- Show app changes right away (Marco confirms them a few seconds later) ----
const fmtDue = m => { const h = Math.floor(m / 60), mm = m % 60, h12 = h % 12 || 12; return `by ${h12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const findHabit = (list, a) => {
  if (a.uid) { const k = list.findIndex(x => x.uid === a.uid); if (k >= 0) return k; }
  const h = list[a.i]; return h && h.name === a.match ? a.i : list.findIndex(x => x.name === a.match);
};

function applyPending(confirmed, pending) {
  if (!confirmed || !pending.length) return confirmed;
  const st = structuredClone(confirmed);
  st.habits ||= [];
  for (const { kind, args: a = {} } of pending) {
    const i = findHabit(st.habits, a);
    const yday = a.day === 'yesterday' || a.ago === 1 || (/^\d{4}-\d{2}-\d{2}$/.test(a.day ?? '') && Date.parse(a.day) / 864e5 === st.today - 1);
    if ((kind === 'done' || kind === 'undo') && yday && i >= 0) {   // log / take back yesterday: just mark the day
      const h = st.habits[i], y = st.today - 1;
      const raw = { hist: '0', last: -1, ...h.raw };
      let hist = BigInt(raw.hist), last = raw.last;
      if (kind === 'done') {
        if (last < 0) { hist = 1n; last = y; }
        else if (last >= y) hist |= 1n << BigInt(last - y);
        else { hist = (hist << BigInt(y - last)) | 1n; last = y; }
      } else if (last >= y) hist &= ~(1n << BigInt(last - y));
      h.raw = { ...raw, hist: String(hist), last }; h.pending = true;   // Marco sends back the recounted streak
    } else if (kind === 'done' && i >= 0) {
      const h = st.habits[i];
      const today = (h.week || []).find(w => w[1] === 2);
      if (!today) continue;                                  // not due today / already done
      today[1] = 1; h.mood = 5; h.streak += 1; h.pending = true; st.done += 1;
      h.raw = { ...h.raw, last: st.today };
      if (st.done >= st.total) st.hero = { title: 'All done today', sub: 'Marco is happy', mood: 5 };
    } else if (kind === 'undo' && i >= 0) {
      const h = st.habits[i];
      if (h.raw?.last !== st.today) continue;
      const L = 'MTWTFSS'[((st.today % 7) + 7 + 3) % 7];       // today's letter (day 0 was a Thursday)
      const w = (h.week || []).filter(x => x[0] === L && x[1] === 1).pop();
      if (w) w[1] = 2;
      h.raw = { ...h.raw, last: -1 }; h.streak = Math.max(0, h.streak - 1); h.mood = 0; h.pending = true;
      st.done = Math.max(0, st.done - 1);
    } else if (kind === 'move' && i >= 0) {
      const [h] = st.habits.splice(i, 1); st.habits.splice(Math.min(a.to, st.habits.length), 0, h);
    } else if (kind === 'pause' && i >= 0) {
      Object.assign(st.habits[i], { paused: !!a.on, mood: 0, pending: true });
    } else if (kind === 'pause_all') {          // vacation; on "off" Marco decides which come back
      st.vacation = !!a.on;
      if (a.on) for (const h of st.habits) if (!h.paused) Object.assign(h, { paused: true, mood: 0, pending: true });
    } else if (kind === 'tz') {
      st.tz = a.name;
    } else if (kind === 'put') {
      if (!st.habits.some(x => x.uid === a.habit.uid))
        st.habits.splice(Math.min(a.at, st.habits.length), 0, { ...a.habit, due: fmtDue(a.habit.deadline), mood: 0, week: [], pending: true });
    } else if (kind === 'restore') {
      st.habits = a.habits.map(h => ({ ...h, due: fmtDue(h.deadline), mood: 0, week: [], pending: true }));
    } else if (kind === 'add') {
      st.habits.push({ uid: a.uid, name: a.name, deadline: a.deadline, days: a.days, goal: a.goal || 0, due: fmtDue(a.deadline), mood: 0, streak: 0, week: [], pending: true });
    } else if (kind === 'edit' && i >= 0) {
      Object.assign(st.habits[i], { name: a.name, deadline: a.deadline, days: a.days, due: fmtDue(a.deadline), pending: true },
        a.goal !== undefined ? { goal: a.goal } : {});
    } else if (kind === 'delete' && i >= 0) {
      st.habits.splice(i, 1);
    } else if (kind === 'settings') {
      st.screen = { ...st.screen, ...a };
    }
  }
  return st;
}

// Live view of one Marco: his last state + app changes he hasn't applied yet.
let skew = 0, channels = 0;                                  // server clock minus phone clock (ms)
export function watch(deviceId, onChange) {
  let snap = { state: null, confirmed: null, stateAt: null, seenAt: null, online: false, pending: [], failed: [], looks: {}, queued: 0 };
  let stopped = false, loaded = [], quick = null, tzChecked = false;
  let locals = outbox().filter(c => c.device === deviceId);     // waiting for internet since last time
  const emit = () => {
    const seen = Math.max(Date.parse(snap.seenAt || 0) || 0, Date.parse(snap.stateAt || 0) || 0);
    snap.online = Date.now() + skew - seen < 90_000;       // on the server's clock (the phone's may be off)
    snap.pending = [...loaded, ...locals];
    snap.queued = outbox().filter(c => c.device === deviceId).length;
    snap.state = applyPending(snap.confirmed, snap.pending);
    if (!stopped) onChange({ ...snap });
    // A change is on its way to Marco: look every 1.5 s too, in case the live connection is asleep
    // (only for changes made in the last 2 minutes: after that the 15 s check is enough)
    const young = snap.pending.some(p => (p.at ? Date.now() - p.at : Date.now() + skew - Date.parse(p.created_at)) < 120_000);
    if (!stopped && !quick && navigator.onLine && young && snap.pending.length > snap.queued)
      quick = setTimeout(() => { quick = null; safeLoad(); }, 1500);
  };

  async function load() {
    const since = new Date(Date.now() - 60_000).toISOString();
    const [dev, looks, cmds] = await Promise.all([
      db.from('devices').select('state, state_at, seen_at').eq('id', deviceId).maybeSingle(),
      db.from('habit_meta').select('uid, color, emoji, remind').eq('device_id', deviceId),
      db.from('commands').select('id, kind, args, created_at, done_at, result')
        .eq('device_id', deviceId).or(`done_at.is.null,done_at.gt.${since}`).order('id'),
    ]);
    if (looks.data) snap.looks = Object.fromEntries(looks.data.map(r => [Number(r.uid), { color: r.color, emoji: r.emoji, remind: r.remind }]));
    if (dev.data) { snap.confirmed = dev.data.state; snap.stateAt = dev.data.state_at; snap.seenAt = dev.data.seen_at; }
    if (!tzChecked && snap.confirmed) { tzChecked = true; keepTz(deviceId, snap.confirmed); }
    if (cmds.data) {
      loaded = cmds.data.filter(c => !c.done_at);
      snap.failed = cmds.data.filter(c => c.done_at && c.result && c.result !== 'ok');
      // A local change is now in the cloud's list (or already applied): stop showing our own copy.
      const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object'
        ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);   // the cloud may reorder keys
      const same = (l, c) => (l.args?.cid ? c.args?.cid === l.args.cid
        : c.kind === l.kind && JSON.stringify(sorted(c.args)) === JSON.stringify(sorted(l.args)));
      const waiting = new Set(outbox().map(c => c.id));
      // (and never show a sent change as on its way for more than 90 s: Marco's reply would have come by then)
      locals = locals.filter(l => waiting.has(l.id) || (!cmds.data.some(c => same(l, c)) && Date.now() - (l.sentAt ?? l.at ?? 0) < 90_000));
    }
    emit();
  }

  const ch = db.channel(`marco-${deviceId}-${++channels}`)   // a new name each time: the old one may still be closing
    .on('postgres_changes', { event: '*', schema: 'public', table: 'devices', filter: `id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commands', filter: `device_id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_meta', filter: `device_id=eq.${deviceId}` }, load)
    .subscribe();

  watcher = {
    device: deviceId,
    addLocal(c) { locals.push(c); emit(); },
    dropLocal(c) { locals = locals.filter(l => l !== c); emit(); },
    setLook(uid, look) { snap.looks = { ...snap.looks, [uid]: { ...snap.looks[uid], ...look } }; emit(); },
    refresh() { load().catch(() => emit()); },
    sent(id) { for (const l of locals) if (l.id === id) l.sentAt = Date.now(); },
    state: () => snap.confirmed,
  };
  const safeLoad = () => load().catch(() => emit());        // offline: keep showing what we know
  // Tell the cloud the app is open: Marco then asks for changes every second instead of every 5 s.
  const here = () => {
    if (document.visibilityState !== 'visible') return;
    const t0 = Date.now();
    db.rpc('app_here', { p_device: deviceId }).then(({ data }) => {   // also gives the server's time
      const at = Date.parse(data);
      if (at) { skew = at - (t0 + Date.now()) / 2; emit(); }
    }, () => {});
  };
  here();
  const herePing = setInterval(here, 20_000);
  safeLoad();
  flush();
  const poll = setInterval(safeLoad, 15_000);                 // backup in case the live connection drops
  const tick = setInterval(emit, 10_000);                 // keep "last seen" fresh
  const onVisible = () => { if (document.visibilityState === 'visible') { here(); safeLoad(); } };
  document.addEventListener('visibilitychange', onVisible);

  return function stop() {
    stopped = true;
    watcher = null;
    clearInterval(poll); clearInterval(tick); clearInterval(herePing); clearTimeout(quick);
    document.removeEventListener('visibilitychange', onVisible);
    db.removeChannel(ch);
  };
}

// ---- Ready-made view for the habit cards (the design's home screen) ----
// cards(snap) -> { done, total, habits: [card] }   (done/total = today's)
// card = { i, uid, name, emoji, color, remind, deadline, due ("by 8 PM"), schedule ("Mon–Fri", "Every day", "3× a week"),
//          goal, weekDone, paused, pending, mood, streak, best, streakUnit ("day" | "week"),
//          today: 'done' | 'due' | 'off' | 'paused',
//          days: [{ day, date: "2026-12-15", weekday: 0-6 (0 = Sunday), state: 'done' | 'missed' | 'off' | 'pending' | 'future' }]
//                last 35 days, oldest first, ending today (from Marco's 64-day memory, no cloud call),
//          week: the same entries for Monday..Sunday of this week (7 items, later days 'future') }
// 'missed' = a day it was due and wasn't done. Weekly goals have no fixed days, so their open days are 'off'.
// A pause has no saved dates: while paused, only today shows as 'off'.
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdayOf = d => ((d % 7) + 7 + 4) % 7;                 // day 0 (1970-01-01) was a Thursday
export function scheduleText(days, goal) {
  if (goal) return `${goal}× a week`;
  if ((days & 0x7F) === 0x7F) return 'Every day';
  if (days === 0b0111110) return 'Mon–Fri';
  if (days === 0b1000001) return 'Weekends';
  return [1, 2, 3, 4, 5, 6, 0].filter(b => days & (1 << b)).map(b => DAY_NAMES[b]).join(' ');
}
export function cards(snap) {
  const st = snap?.state;
  if (!st) return { done: 0, total: 0, habits: [] };
  const today = st.today ?? Math.floor(Date.now() / 864e5);
  const habits = (st.habits || []).map((h, i) => {
    const look = snap.looks?.[h.uid] ?? {};
    const raw = h.raw ?? {};
    const hist = BigInt(raw.hist ?? 0), last = raw.last ?? -1;
    const doneOn = d => last >= 0 && d <= last && last - d < 64 && ((hist >> BigInt(last - d)) & 1n) === 1n;
    const allowed = d => (h.days >> weekdayOf(d)) & 1;
    const dueNow = (h.week || []).some(w => w[1] === 2);
    const stateOf = d => {
      if (d > today) return 'future';
      if (doneOn(d)) return 'done';
      if (d === today) return h.paused ? 'off' : dueNow ? 'pending' : 'off';
      return !h.goal && allowed(d) ? 'missed' : 'off';
    };
    const entry = d => ({ day: d, date: new Date(d * 864e5).toISOString().slice(0, 10), weekday: weekdayOf(d), state: stateOf(d) });
    const monday = today - ((weekdayOf(today) + 6) % 7);
    return {
      i, uid: h.uid, name: h.name, emoji: look.emoji ?? null, color: look.color ?? null, remind: look.remind ?? 30,
      deadline: h.deadline, due: h.due, schedule: scheduleText(h.days, h.goal), goal: h.goal || 0, weekDone: h.wdone ?? 0,
      paused: !!h.paused, pending: !!h.pending, mood: h.mood, streak: h.streak, best: Math.max(h.best ?? 0, h.streak),
      streakUnit: h.goal ? 'week' : 'day',
      today: h.paused ? 'paused' : doneOn(today) || last === today ? 'done' : dueNow ? 'due' : 'off',
      days: Array.from({ length: 35 }, (_, k) => entry(today - 34 + k)),
      week: Array.from({ length: 7 }, (_, k) => entry(monday + k)),
    };
  });
  return { done: st.done ?? 0, total: st.total ?? 0, habits };
}
