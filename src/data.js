// data.js - everything about talking to the cloud. No HTML here.
//
// The UI only uses these functions:
//   await data.start()                 sign this phone in (anonymously, kept in the browser)
//   data.myMarcos()                    -> [{id}]  Marcos this phone is linked to
//   await data.pair(code)              -> device id, or null if the code is wrong / expired
//   await data.invite(deviceId)        -> a 6-digit code for linking another phone
//   data.watch(deviceId, onChange)     -> stop()   calls onChange(snapshot) whenever anything changes
//   await data.send(deviceId, kind, args)   kinds: add, edit, delete, done, undo, move, pause, pause_all {on},
//          done / undo take an optional {day: 'yesterday'} (fixed-day habits; Marco recounts the streak),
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
  if (error) throw error;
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

let flushing = false;
async function flush() {
  flushWants().catch(() => {});
  if (flushing || !outbox().length) return;
  flushing = true;
  try {
    for (const c of outbox()) {
      try { await insert(c); watcher?.sent(c.id); }
      catch (e) { if (isNetErr(e)) break; console.warn('dropped change', c, e); }   // refused for good: drop it
      saveOutbox(outbox().filter(x => x.id !== c.id));
    }
  } finally { flushing = false; watcher?.refresh(); }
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
  const local = { id: 'local-' + Math.random(), device: deviceId, kind, args, at: Date.now() };
  watcher?.addLocal(local);
  if (outbox().length) { saveOutbox([...outbox(), local]); return flush(); }    // keep the order
  try { await insert(local); }
  catch (e) {
    if (isNetErr(e)) { saveOutbox([...outbox(), local]); watcher?.refresh(); return; }
    watcher?.dropLocal(local); throw e;
  }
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
function offsetMin(tz, ms) {                       // minutes ahead of UTC at that moment
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 6e4) * 6e4) / 6e4);
}
export function tzArgs(tz = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const y = new Date().getUTCFullYear(), H = 36e5;
  const start = Date.UTC(y, 0, 1), changes = [];
  let prev = offsetMin(tz, start);
  for (let t = start + H; t < Date.UTC(y + 1, 0, 1); t += H) {
    const o = offsetMin(tz, t);
    if (o !== prev) {
      let lo = t - H, hi = t;                      // find the exact minute
      while (hi - lo > 6e4) { const mid = lo + Math.floor((hi - lo) / 12e4) * 6e4; if (offsetMin(tz, mid) === prev) lo = mid; else hi = mid; }
      changes.push({ at: hi, from: prev, to: o });
      prev = o;
    }
  }
  const hm = m => { const a = Math.abs(m); return `${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`; };
  const posix = m => (m > 0 ? '-' : '') + hm(m);  // POSIX counts west as positive
  if (changes.length !== 2) return { rule: `STD${posix(offsetMin(tz, Date.now()))}`, name: tz };
  const on = changes.find(c => c.to > c.from), off = changes.find(c => c.to < c.from);
  const std = off.to, dst = on.to;
  const when = (c, localOff) => {                   // Mm.w.d/time, in local time before the change
    const d = new Date(c.at + localOff * 6e4);
    const day = d.getUTCDate(), dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    const w = day + 7 > dim ? 5 : Math.ceil(day / 7);
    const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
    return `M${d.getUTCMonth() + 1}.${w}.${d.getUTCDay()}${mins === 120 ? '' : '/' + hm(mins)}`;
  };
  return { rule: `STD${posix(std)}DST${dst - std === 60 ? '' : posix(dst)},${when(on, std)},${when(off, dst)}`, name: tz };
}

// ---- Phone reminders (web push) ----
const FN = `${SUPABASE_URL}/functions/v1/reminders`;
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function swReg() { return navigator.serviceWorker?.ready; }
export const push = {
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  async enabled() { const r = await swReg(); return !!(await r?.pushManager.getSubscription()) && Notification.permission === 'granted'; },
  async enable(deviceId) {
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked in settings');
    const r = await swReg();
    const { key } = await (await fetch(FN, { headers: { apikey: SUPABASE_KEY } })).json();
    let sub = await r.pushManager.getSubscription();
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const j = sub.toJSON();
    const { data: { session } } = await db.auth.getSession();
    const { error } = await db.from('push_subs').upsert({ endpoint: j.endpoint, device_id: deviceId, user_id: session.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth });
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
    const yday = a.day === 'yesterday' || a.ago === 1;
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
export function watch(deviceId, onChange) {
  let snap = { state: null, confirmed: null, stateAt: null, seenAt: null, online: false, pending: [], failed: [], looks: {}, queued: 0 };
  let stopped = false, loaded = [], quick = null;
  let locals = outbox().filter(c => c.device === deviceId);     // waiting for internet since last time
  const emit = () => {
    const seen = Math.max(Date.parse(snap.seenAt || 0) || 0, Date.parse(snap.stateAt || 0) || 0);
    snap.online = Date.now() - seen < 90_000;
    snap.pending = [...loaded, ...locals];
    snap.queued = outbox().filter(c => c.device === deviceId).length;
    snap.state = applyPending(snap.confirmed, snap.pending);
    if (!stopped) onChange({ ...snap });
    // A change is on its way to Marco: look every 1.5 s too, in case the live connection is asleep
    if (!stopped && !quick && navigator.onLine && snap.pending.length > snap.queued)
      quick = setTimeout(() => { quick = null; safeLoad(); }, 1500);
  };

  async function load() {
    const since = new Date(Date.now() - 60_000).toISOString();
    const [dev, looks, cmds] = await Promise.all([
      db.from('devices').select('state, state_at, seen_at').eq('id', deviceId).maybeSingle(),
      db.from('habit_meta').select('uid, color, emoji, remind').eq('device_id', deviceId),
      db.from('commands').select('id, kind, args, done_at, result')
        .eq('device_id', deviceId).or(`done_at.is.null,done_at.gt.${since}`).order('id'),
    ]);
    if (looks.data) snap.looks = Object.fromEntries(looks.data.map(r => [Number(r.uid), { color: r.color, emoji: r.emoji, remind: r.remind }]));
    if (dev.data) { snap.confirmed = dev.data.state; snap.stateAt = dev.data.state_at; snap.seenAt = dev.data.seen_at; }
    if (cmds.data) {
      loaded = cmds.data.filter(c => !c.done_at);
      snap.failed = cmds.data.filter(c => c.done_at && c.result && c.result !== 'ok');
      // A local change is now in the cloud's list (or already applied): stop showing our own copy.
      const key = a => JSON.stringify(a, Object.keys(a || {}).sort());       // the cloud may reorder keys
      const same = (l, c) => c.kind === l.kind && key(c.args) === key(l.args);
      const waiting = new Set(outbox().map(c => c.id));
      // (and never show a sent change as on its way for more than 90 s: Marco's reply would have come by then)
      locals = locals.filter(l => waiting.has(l.id) || (!cmds.data.some(c => same(l, c)) && Date.now() - (l.sentAt ?? l.at ?? 0) < 90_000));
    }
    emit();
  }

  const ch = db.channel('marco-' + deviceId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'devices', filter: `id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commands', filter: `device_id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_meta', filter: `device_id=eq.${deviceId}` }, load)
    .subscribe();

  watcher = {
    addLocal(c) { locals.push(c); emit(); },
    dropLocal(c) { locals = locals.filter(l => l !== c); emit(); },
    setLook(uid, look) { snap.looks = { ...snap.looks, [uid]: { ...snap.looks[uid], ...look } }; emit(); },
    refresh() { load().catch(() => emit()); },
    sent(id) { for (const l of locals) if (l.id === id) l.sentAt = Date.now(); },
    state: () => snap.confirmed,
  };
  const safeLoad = () => load().catch(() => emit());        // offline: keep showing what we know
  // Tell the cloud the app is open: Marco then asks for changes every second instead of every 5 s.
  const here = () => { if (document.visibilityState === 'visible') db.rpc('app_here', { p_device: deviceId }).then(() => {}, () => {}); };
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
