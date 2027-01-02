// Solo Marco: Marco lives in the app, no device. One screen (design/solo/today-v3-LOCKED.png), rhythm in RHYTHM.md.
// Everything is saved on this phone first (works offline). The cloud sends nudges (src/nudge.js) and answers chat (src/chat.js); it stores no health data.
import { marco, ORB_DARK, ICONS, ICON_WORDS } from './face.js';
import { line, say, kind, LOCK, REV, HEALTH, HELLO, shortName, startName, wholeName, tipName, clipName, named, swapLine, cueLine, generic } from './voice.js';
import * as N from './nudge.js';
import { openChat, redraw, KEYS, CAM } from './chat.js'; import { pick as pickPhoto } from './friends-photo.js'; import { keys } from './screen.js';
import { digest, seenDue, aliases, todayKey, dayNow, insights, tidy, unlock, monday, earlyFix, back as backReset, rungOf, movedOn, mondayOf, daysFrom, planFrom,
  health, snoozed, brainEmpty, counted, rate, setClock, marcoClock, wall, clock, calDay, ahead, byTime, whenTx, windowOf } from './brain.js';
import { hoursText, hoursToday, needsSun, parseHours, placeFrom, stateOf, within } from './hours.js';
import * as L from './link.js';
import { openWorks } from './works.js';
import { parts, lines, isFood, KEYS5, label, portion, savedFood, SAVED } from './board.js';
import { cut, cardHtml, formHtml, formIcon, iconKey, iconOfKey, iconSheet, flexLine, onDay, every, scheduleText, iconPath, kindOf, hkind, KINDS, atOf, atText, atShort, deadline,
  unsure, nameTime, vague, whenRow, cleanTill, autoTiny, badDay, setupFor, suggest, cueWord, MOMENT, WHEN, shapeReady, setVague, retime } from './habit.js';
import { ACCOUNTS, CLOUD, FN_ACCOUNT, FN_CHAT, LINK, VERSION } from './config.js';
import * as B from './backup.js';
import * as P from './install.js';
import { helloHtml, IDEAS } from './hello.js';
import * as F from './friends.js';
import { weekPlan, HABITS } from './friends-rules.js';
import { and } from './friends-words.js';
import { keepWeeks, backAgain, longest, MARKS, monday as weekStart } from './runs.js';
import { keepRank, risen, seen as rankSeen, view as rankView, mine as myRank } from './ranks.js';
import { badgeBy, rankPage, friendRank, rankUp, rankPicture } from './rank-ui.js';
import { wear, lookName, lookPage, bigLook } from './looks.js';
import { alive, sleeping, peeking, winking, zs, turning, surprise, drops, LASTS } from './alive.js';

const KEY = 'solo-marco-1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now());

// ---------- state ----------
const fresh = () => ({
  spicy: true,
  habits: [{ id: 'feel', name: 'Feel', sub: 'How did your day go?', icon: 'heart', check: true }],   // = the evening check-in; his own come from hello.js
  v: 1, todos: [], days: {}, seen: null, secret: uid(), notes: [], gone: [],
  nudge: { on: false, wake: 510, mid: 780, eve: 1230 },      // minutes: 8:30, 1:00 PM, 8:30 PM
});
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { S = fresh(); }
tidy(S);
S.v ??= 1; S.spicy ??= true; S.notes ??= []; S.gone ??= []; S.nudge ??= { on: false, wake: 510, mid: 780, eve: 1230 }; S.bk ??= B.newCode(); S.known ??= [];
if (S.nudge.rem) { const l = S.nudge.rem, first = l.length && l.reduce((a, b) => (b[1] < a[1] ? b : a)); if (!first) delete S.nudge.rem; else if (!l.some(r => r[1] === S.nudge.mid)) first[1] = S.nudge.mid; if (first) S.nudge.mid = Math.min(...l.map(r => r[1])); }      // an app from before moved the one it knows
S.tapped ??= Object.values(S.days).some(D => Object.keys(D.done || {}).length > 0);   // has ticked a habit before                // older saves: add the newer fields
// Habit-lock fields (design/solo/habit-lock-spec.md, section 5), all optional so old saves keep working:
// kind (do / by / no, from the name), startedAt (the add day; for old habits the first done day).
// An old habit never ticked (no add day known) gets a fresh plan today: 2 weeks before it's judged, like any new plan,
// never a review over days it may not have existed (unknown is not a miss). startedAt stays empty until its first tick.
// The old voice marker (h.kind = 'move' | 'off' | 'any') moves to h.voice.
function fixHabit(h, first = {}) {
  if (['move', 'off', 'any'].includes(h.kind)) { h.voice = h.kind; delete h.kind; }
  if (h.check) return h;
  if (!KINDS.includes(h.kind)) h.kind = kindOf(h.name);
  if (!h.startedAt && first[h.id]) h.startedAt = first[h.id];
  if (!h.startedAt) h.planAt ??= todayKey();
  return h;
}
{ const first = {}; for (const k of Object.keys(S.days).sort()) for (const id in S.days[k].done) first[id] ??= k;
  S.habits.forEach(h => fixHabit(h, first));
  // The first screen after the old Marco app: his last saved Marco, before the cloud answers (draft = not confirmed yet).
  if (LINK && L.untouched(S)) try {
    const dev = localStorage.getItem('marco-device'), sn = JSON.parse(localStorage.getItem('marco-snap') || 'null'), st = sn?.confirmed || sn?.state;
    if (dev && localStorage.getItem('marco-auth') && st?.habits?.length) { setClock(st.tz); L.link(S, dev, st, todayKey()); S.link.draft = 1; S.seen = todayKey(); }
  } catch {}
  S.habits.forEach(h => { if (h.check || hkind(h) !== 'do') return; if (h.tiny === '2 minutes' && !badDay(h.name)) delete h.tiny; if (!h.tiny && badDay(h.name)) h.tiny = badDay(h.name); });   // older habits get their bad day too
  // Until 2026-12-24 "Screen off by 11pm" got the laptop's set-up by itself ("Alarm 11pm: Lid down"; with no time the charger):
  // one never used becomes the phone's. Once per save (v 2), so a set-up he tells Marco himself is never touched.
  if (!(S.v >= 2)) { S.v = 2;
    S.habits.forEach(h => { if (/\bscreen/i.test(h.name) && !h.setupAt && !setupFor(h).includes(h.setup)
      && (/^Alarm \d\S*: Lid down$/.test(h.setup) || (h.setup === 'Laptop charger in hall' && atOf(h) == null))) h.setup = setupFor(h)[0]; }); } }
// A new habit (Add page, chat): kind from the name, the plan starts today. A `by` / `no` habit gets its first setup template
// (spec 2A): the home item offers it once on the add day ("Set an alarm for 8pm?"), plus one return. No template = no setup.
// The bad-day test (spec 0): a `no` habit always has a tiny, "Clean till {moment}", evening when no moment was picked
// (so "No gambling" with no template still has a Shrink step). The Edit page changes it.
function newHabit(name, plan = {}) {
  const h = { id: uid(), name, sub: 'Habit', kind: kindOf(name), startedAt: todayKey(), planAt: todayKey(), addM: mins(), ...plan };
  if (unsure(h) && !h.setup) { const s = setupFor(h)[0]; if (s) h.setup = s; }
  if (hkind(h) === 'no' && !h.tiny) h.tiny = cleanTill('Evening');
  else if (hkind(h) === 'do' && !h.tiny && badDay(name)) h.tiny = badDay(name);
  return h;
}
let lastRaw = null; try { lastRaw = localStorage.getItem(KEY); } catch {}
// Asks the phone to keep Marco's storage when it runs low on space (2026-12-27: Ori's phone opened him empty). Only from the home screen, where no browser asks a question.
if (S.habits.length > 1 && matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {});
const persist = () => { try { const t = JSON.stringify(S); localStorage.setItem(KEY, t); lastRaw = t; } catch {} };
// Another open copy of Solo (the icon and a browser tab share one storage) saved since: take its data before touching ours,
// so an old copy never overwrites newer ticks or to-dos. Into the same object: the chat keeps a pointer to it.
function reread() {
  let raw; try { raw = localStorage.getItem(KEY); } catch { return false; }
  if (!raw || raw === lastRaw) return false;
  let x; try { x = JSON.parse(raw); } catch { return false; }
  for (const k of Object.keys(S)) delete S[k]; Object.assign(S, x); unlock(S); lastRaw = raw; return true;
}
// ---------- a real Marco (link.js: the rules, marco.js: the line to him; solo/PLAN-marco-mode.md) ----------
// Every save passes the translator, so whatever changed a habit or a tick, it reaches Marco.
let M = null;                                            // marco.js, loaded only on a linked phone
const linked = () => LINK && L.linked(S) && !S.link.off, tnum = () => L.dayNo(todayKey());
const zone = () => setClock(linked() ? S.link.tz || Intl.DateTimeFormat().resolvedOptions().timeZone : null); zone();
const weeks = () => { keepWeeks(S, todayKey(), h => F.breakSince(h) ?? onBreak(h)); keepRank(S, todayKey(), mins()); };       // runs.js: what each week needed, written down; ranks.js: was it a strong one
const save = () => { weeks(); if (linked()) L.push(S, tnum()); F.keep(); persist(); N.sync(S.secret, snapshot(), synced); B.schedule(S, CLOUD.key); if (linked()) M?.flush(); F.sync(); unring(); };
// A reminder still on the lock screen goes away once nothing it asks is open any more: its question is answered, and the habits it is about (ids) are done
// or not due any more. A to-do's goes with that to-do. Own words about no habit, friends, replies and the battery stay till he swipes them away.
// On a day that is over only its question counts, or what that day says is done. (On an iPhone the browser may not do any of it.)
async function unring() {
  try {
    const r = await navigator.serviceWorker?.getRegistration?.(), live1 = live();
    for (const n of await r?.getNotifications?.() ?? []) {
      const m = n.data ?? {}, todo = /^todo:(.+)/.exec(m.tag)?.[1], ask = /^\?do=(sleep|day)$/.exec(m.open)?.[1], D = S.days[m.day] ?? {}, today = m.day === todayKey();
      const open = id => { const h = S.habits.find(h => h.id === id || 'm' + h.mid === id); if (!h && linked() && /^m\d+$/.test(id) && !S.link.uids?.includes(+id.slice(1))) return true; return !D.done?.[h?.id] && (today ? live1.includes(h) : !ask); };      // m<number>: one the server only knows from his Marco, and maybe this phone not yet
      if (todo ? !S.todos.some(t => t.id === todo && !t.done) : Array.isArray(m.ids) && (ask ? D[ask] != null : m.ids.length) && !m.ids.some(open)) n.close();
    }
  } catch {}
}
const stuck = (h, k = todayKey()) => (linked() ? L.blocked(S, h, L.dayNo(k), tnum()) : null);   // why a day can't be ticked on Marco
// With a friend his own limits (this week is full, a rest day, yesterday) hold nobody back: the tick counts for the two and stays on the phone (link.js).
const cant = (h, k = todayKey()) => { const w = stuck(h, k); return ['goal', 'week', 'rest'].includes(w) && F.sharedWith(h) ? null : w; };
const WHY = { old: 'Marco only takes today or yesterday', week: 'Marco only takes today for that one', goal: 'that week is already full', rest: 'it’s a rest day', paused: 'it’s paused' };
// The nudge sync's result (spec 5d rule 3b), only while nudges are on: a failure counts once per day (2 days = the alert).
// Kept on this phone only (persist, never save: a sync must not start another sync).
let proved = false, tried;                               // once per open: the cloud was told which Marco this phone is linked to; it was put right about on / off
function synced(ok, dev, forgot) {
  if (!S.nudge?.on) { if (ok && tried !== SES) { tried = SES; nudge(false, 'auto'); } return; }      // turned off, but the cloud never heard it (no internet, or the app closed too soon)
  if (ok && linked() && M && !proved && dev !== S.link.dev) { proved = true; M.token().then(t => t && N.prove(S.secret, t, S.link.dev)).catch(() => {}); }
  const H = HS(), k = todayKey();
  if (ok) { H.syncOk = k; delete H.syncFail; } else if (H.syncFail?.day !== k) H.syncFail = { n: (H.syncFail?.n | 0) + 1, day: k };
  // The cloud doesn't know this phone any more (its push address had died): it signs up again by itself, with a new address, and
  // when that worked the next sync clears the failure. At most 3 times a day (installing the app anew can kill it more than once; 2026-12-30, Ori), so one that keeps dying still ends in the alert (a try
  // that didn't get through doesn't count, the next open tries again).
  const again = forgot && window.Notification?.permission === 'granted' && tried !== SES && !(H.again === k && (H.againN ?? 1) >= 3);
  persist(); if (again) { tried = SES; nudge(true, 'auto', true).then(on => { if (on) { const X = HS(), d = todayKey(); X.againN = X.again === d ? (X.againN ?? 1) + 1 : 1; X.again = d; persist(); } }); }
}

const pad = n => String(n).padStart(2, '0');
const dk = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = (k = todayKey()) => (S.days[k] ??= { done: {}, skip: [] });
// Clock minutes; midnight to 4 AM still belongs to the evening before (so 1 AM = 1500).
// (Linked: Marco's clock, midnight to midnight.)
const mins = () => { const d = wall(), m = d.getHours() * 60 + d.getMinutes(); return m < 240 && !marcoClock() ? m + 1440 : m; };
// Between midnight and 4 AM a linked phone is already on the new day, but "How did your day go?" is still about the day that ended.
const lateN = () => marcoClock() && mins() < 240, rk = k => (k !== 'sleep' && lateN() ? ykey() : todayKey()), rated = () => S.days[rk('day')]?.day;
const isDone = (h, D = day()) => h.check ? D.day != null : !!D.done[h.id];
// Honest logging (spec 5): a done clears an explicit No (and an old late flag); undo clears the tap minute and late flag too.
// back = logged on a later day ("Last night?" Yes, Forgot a day, chat): D.bf marks it, so it never makes that day look
// active (a `do` habit's miss needs a day he really used the app, spec 2D / 6).
const unset = (D, f, id) => { if (D[f]) { delete D[f][id]; if (!Object.keys(D[f]).length) delete D[f]; } };
function markDone(k, h, back = false) { const D = day(k); D.done[h.id] = 1; unset(D, 'off', h.id); D.skip = D.skip.filter(i => i !== h.id); unset(D, 'no', h.id); unset(D, 'late', h.id);
  if (back) (D.bf ??= {})[h.id] = 1; else unset(D, 'bf', h.id); h.startedAt ??= k; return D; }
function unDone(D, id) { delete D.done[id]; unset(D, 't', id); unset(D, 'late', id); unset(D, 'bf', id); }
// A `by` habit tapped 30+ min after its deadline asks "By 8" · "Late" (he may have shut at 7:55 and logged at 9:40).
// So does one whose hours are over ("Tefillin until sundown"): "By 4:49" · "Late". lateAt = that minute, or null: nothing to ask.
const lateAt = h => { const w = windowOf(S, h), at = timeOf(h); return deadline(h) && at != null && mins() >= wrap(at) + 30 ? at : stateOf(w, mins()) === 'closed' ? w.to : null; }, lateNow = h => lateAt(h) != null;
// How often, as in the Marco app: set days (h.days, bit 0 = Sunday) or N a week (h.goal); paused = off.
const skipped = h => !!S.days[todayKey()]?.off?.[h.id];       // "skip it today" (chat): off for one day, like a rest day
const onBreak = h => F.breakOf(h) === 1;                     // "Pause habit" / "Take a break" (friends), once it has begun: not left, nobody asks. A desk Marco still counts his own
const dueToday = h => h.check || !skipped(h) && (linked() && L.linkedHabit(h) ? !stuck(h) : !h.paused && !onBreak(h) && (h.goal ? weekCount(h) < h.goal : onDay(h, dayNow().getDay())));
// The hours in which it is possible at all (hours.js): 'before' they start, 'open', 'last' (their last hour), or 'closed' till its next day. Closed
// and not done = it isn't left any more and nobody asks for it. The day still counts as it always did.
const hrs = (h, m = mins()) => (h.hours ? stateOf(windowOf(S, h), m) : 'open'), shut = h => !h.check && !isDone(h) && hrs(h) === 'closed';
const shutNow = () => S.habits.filter(h => shut(h) && dueToday(h));
// The time it is planned for, or null: none, or one after its hours are over that day ("Tefillin at 5pm" until a 4:51 sundown): then only the hours count.
const timeOf = h => { const at = atOf(h), w = windowOf(S, h); return at != null && w?.to != null && wrap(at) >= w.to ? null : at; };
const lastNow = (m = mins()) => live().filter(h => !isDone(h) && hrs(h, m) === 'last').sort((a, b) => windowOf(S, a).to - windowOf(S, b).to)[0] || null;
// Habits are things you do; the Feel check-in is Marco's question, not a habit (Ori's home pass, 2026-12-18): it's not counted.
const habitsFull = () => S.habits.filter(h => !h.check).length >= HABITS;      // nine of his own: the hidden evening check-in never takes a place (Ori, 2026-12-31)
const live = () => S.habits.filter(h => !h.check && (isDone(h) || dueToday(h) && !shut(h)));      // today's habits: due, or done anyway
const doneN = () => S.habits.filter(h => !h.check && isDone(h)).length, dayN = () => live().length + shutNow().length, allDone = () => doneN() >= dayN();      // of how many: one whose hours are over stays in the day's score and in Marco's ring
// Marco's 6 moods (same faces and colours as the Marco gadget). Mood follows each open habit's cue (spec 3 #9, 2C, 2E):
// a `do` habit at a time waits from cue + 10, is restless from + 30 and grumpy from + 60; one to do "By" a time waits from 30 minutes before, restless from
// + 10. A `by` / `no` habit: restless from cue − 30, after the cue the waiting face (unknown is not failure). A habit with no time means "some time today" (Ori, 2026-12-26): waiting from 6 PM, restless only from 9 PM, never grumpy
// (`by` / `no` never past waiting). The most pressing open habit sets the face. Calm, never grumpy, after a Rough or Meh day,
// after 22:00 and while the miss line shows. Heartbroken only when you come back after 2+ days away, until your first tap.
// Done = proud. A phone with a desk Marco: always the gadget's face instead (Ori, 2026-12-23). Only the words stay kind.
let missed = false;                                      // set at start when you were away 2+ days
const wrap = at => (at < 240 ? (marcoClock() ? L.DAY_END : at + 1440) : at);          // a time after midnight belongs to the evening before (like mins())
// Not yet (Ori, 2026-12-27): a habit whose time is still more than an hour away can't be done now, so it isn't "left" and Marco doesn't wait for it.
// A `no` habit without a time can only be answered in the evening: from 18:00.
// "By 8pm" on something to do (every time from a desk Marco) is a last moment, not a start: it can be done all day, so it is left.
const anyTime = h => hkind(h) === 'do' && /^By \d/.test(h.cue ?? '');
const notYet = (h, m = mins()) => { const at = timeOf(h), w = hrs(h, m); return w === 'before' || w !== 'last' && (at != null ? !anyTime(h) && m < wrap(at) - 60 : hkind(h) === 'no' && m < 18 * 60); };
const starts = h => { const at = timeOf(h), w = hrs(h) === 'before' ? windowOf(S, h).from : null; return at == null ? w : Math.max(wrap(at), w ?? 0); };      // when one that is still to come can be done; null = some time tonight
// "3 left today", or "1 left · 2 tonight" (yellow = now, grey = later), or only "2 tonight".
function leftText(m = mins()) {
  const open = live().filter(h => !isDone(h)), later = open.filter(h => notYet(h, m)), now = open.length - later.length; if (!later.length) return `<b>${now} left today</b>`;
  return `${now ? `<b>${now} left</b> · ` : ''}${later.length} ${later.every(h => starts(h) == null || starts(h) >= 17 * 60) ? 'tonight' : 'later'}`;
}
// From 6 PM on he waits for what is open, at noon nobody is done yet (Ori, 2026-12-30: "I have work"). One whose hours end before that: 2 hours before they do.
const WAITS = 18 * 60, GRACE = 10;
function habitMood(h, m) {
  const w = hrs(h, m); if (w === 'before') return 0; if (w === 'last') return Math.max(2, habitMood({ ...h, hours: undefined }, m));      // its last hour: restless, like 9 PM for one with no time
  const k = hkind(h), at = timeOf(h), end = windowOf(S, h)?.to ?? 1440, noon = m >= Math.min(WAITS, end - 120) && !notYet(h, m) ? 1 : 0;
  if (at == null) { const clock = m >= 21 * 60 ? 2 : noon; return k === 'do' ? clock : Math.min(clock, 1); }
  const a = wrap(at);                                    // with a time only that time counts, 6 PM has no say (Ori, 2026-12-30)
  if (k !== 'do') return m >= a ? 1 : m >= a - 30 ? 2 : 0;
  if (anyTime(h)) return m >= a + 60 ? 3 : m >= a + GRACE ? 2 : m >= a - 30 ? 1 : 0;      // "By 7pm": a sign half an hour before, or it comes too late
  return m >= a + 60 ? 3 : m >= a + 30 ? 2 : m >= a + GRACE ? 1 : 0;                       // "At noon": calm till it has passed
}
function mood() {
  if (linked()) return L.face(S, mins(), tnum());
  const q0 = queue()[0]?.type;
  if (q0 === 'health') return 1;                         // a data health alert: the waiting face (spec 5d)
  if (live().length && allDone()) return 5;
  if (['back', 'fix', 'grow', 'proof', 'work'].includes(q0)) return 0;   // the review's items (spec 6): calm ("You're back", a Fix: no shame; the proof lines: settled, not waiting)
  if (shutNow().length && live().every(h => isDone(h))) return 0;      // nothing can be done any more today: a calm evening, not proud, never sad
  if (missed) return 4;
  const open = live().filter(h => !h.check && !isDone(h) && h.startedAt !== todayKey()), m = mins(), v = rated();   // added today: no impatient face yet (Ori, 2026-12-27)
  if (!open.length || v === 1 || v === 2 || m >= 22 * 60 || missSay(m)) return 0;
  return Math.max(...open.map(h => habitMood(h, m)));
}
const soft = () => { const v = rated(); return v === 1 || v === 2; };   // a Rough or Meh day (spec 2E): no roasting today
const spicy = () => S.spicy && !soft();

// This week (Mon-Sun): how many days each habit was done.
function weekCount(h) {
  const d = dayNow(), back = (d.getDay() + 6) % 7;
  let n = 0;
  for (let i = 0; i <= back; i++) { const x = new Date(d); x.setDate(d.getDate() - i); const D = S.days[dk(x)]; if (D && isDone(h, D)) n++; }
  return n;
}

// ---------- habit lock, step 5: misses, comeback, Day 1, "Last night?", the cue hour, bad days (spec 2C-2E) ----------
const ykey = (k = todayKey()) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - 1); return dk(d); };
// "tonight" for a habit whose time is in the evening (17:00 on), else "today" (`no` habits run all day).
const night = h => { const at = timeOf(h); return hkind(h) !== 'no' && at != null && (at >= 17 * 60 || at < 240); };
const tonight = h => (night(h) || (hrs(h) === 'before' && windowOf(S, h).from >= 17 * 60) ? 'tonight' : 'today');
// He used the app that day: a tap that day (not one logged later) or a rating. An explicit No is given the day after.
const active = D => !!D && (Object.keys(D.done || {}).some(id => !D.bf?.[id]) || D.sleep != null || D.day != null);
// One past day of a habit (spec 2D): done; miss = an explicit No, or for `do` a planned day with no done on a day he was
// active (any tap or rating); null = doesn't count (unknown for by / no, an inactive day, not planned, flexible, before it started).
// The add day only counts with an explicit No (Day 1 may have said "Gym starts tomorrow."); days before a resume (h.missFrom,
// set when a pause ends) never count: paused means off, not a miss.
function dayState(h, k) {
  const D = S.days[k];
  if (D?.done?.[h.id]) return 'done';
  if (!h.startedAt || k < h.startedAt || (h.missFrom && k < h.missFrom)) return null;
  if (D?.no?.[h.id]) return 'miss';
  if (k === h.startedAt || D?.off?.[h.id]) return null;
  if (unsure(h) || h.goal || !onDay({ ...h, paused: false }, new Date(k + 'T12:00').getDay())) return null;
  return active(D) || seenDue(h, D) ? 'miss' : null;
}
// The misses before day k, newest first, over 14 days: n = misses in a row (days that don't count are skipped), last = the
// newest miss, fresh = the newest planned day was a miss (so "Missed one" never talks about last week).
function misses(h, k = todayKey()) {
  let n = 0, last = null, fresh = null;
  const d = new Date(k + 'T12:00');
  for (let i = 0; i < 14; i++) {
    d.setDate(d.getDate() - 1); const key = dk(d);
    if ((h.startedAt && key < h.startedAt) || (h.missFrom && key < h.missFrom)) break;
    const s = dayState(h, key);
    if (fresh == null && (h.goal || onDay({ ...h, paused: false }, d.getDay()))) fresh = s === 'miss';
    if (s === 'done') break;
    if (s === 'miss') { n++; last ??= key; }
  }
  return { n, last, fresh: !!fresh };
}
// The first done after a miss: COMEBACK, once per miss (h.comeFor = the day of the miss it answered). The miss day, or null.
const comebackOf = (h, k) => { const { last } = misses(h, k); return last && h.comeFor !== last ? last : null; };
// The miss line (2D): an open habit due today after 1 or 2 misses in a row (3+: no new line, no repeat shame). Most misses first.
function missNow(hs = live()) {
  let best = null;
  for (const h of hs) {
    if (h.check || isDone(h)) continue;
    const r = misses(h); if (!r.fresh || r.n < 1 || r.n > 2) continue;
    if (!best || r.n > best.n || (r.n === best.n && (atOf(h) ?? 9999) < (atOf(best.h) ?? 9999))) best = { h, n: r.n };
  }
  return best;
}
const bad = h => { const t = String(h?.tiny ?? '').trim(); return t ? lc(t) : ''; };   // the bad-day step, as Marco says it
const missText = ({ h, n }) => (n >= 2 ? LOCK.miss2(tonight(h), bad(h)) : hkind(h) === 'no' ? LOCK.slip1 : LOCK.miss1(tonight(h)));
// Day 1 (2A): a habit added today, not done yet. "Read starts tonight." before the cue ("today" for cues before 17:00), "...
// tomorrow." after it, or the next planned day when today isn't one. No counter: it ends with the day. Something to do in the evening
// ("Read, after dinner", added at 20:20) still starts tonight: its time is a start, not a limit. now = today or tonight.
function day1() {
  const k = todayKey(), h = S.habits.find(x => !x.check && !x.paused && x.startedAt === k && !isDone(x)); if (!h) return null;
  const at = timeOf(h), k2 = hkind(h), after = shut(h) || k2 !== 'no' && at != null && mins() >= wrap(at) && !(k2 === 'do' && night(h) && !anyTime(h)), as = (w, now) => ({ h, now, t: LOCK.rep1(w, startName(h)), short: LOCK.rep1(w), own: !startName(h) });
  if (dueToday(h) && !after) return as(tonight(h), true);
  return as(nextDay(h), false);
}
const nextDay = h => { const k = todayKey(), nx = nextPlanned(h, k), tm = new Date(k + 'T12:00'); tm.setDate(tm.getDate() + 1); return nx === dk(tm) ? 'tomorrow' : nx === '9999' ? 'soon' : new Date(nx + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' }); };
// The hour before the cue (2C): the open habit whose time comes within the hour, earliest first.
function cueNow(m = mins()) {
  return live().filter(h => !h.check && !isDone(h) && timeOf(h) != null && m >= wrap(atOf(h)) - 60 && m < wrap(atOf(h)))
    .sort((a, b) => wrap(atOf(a)) - wrap(atOf(b)))[0] || null;
}
const cueSay = h => cueLine(h, { kind: hkind(h), t: atShort(atOf(h)), when: h.cue && !/^\d/.test(h.cue) ? h.cue.toLowerCase() : `at ${atText(atOf(h))}` });
// A bad day (2E): a Rough or Meh day rating, or after 22:00 (unless the day was rated Good): an open `by` habit reads
// "Rough one. Tiny counts." (it shrinks the ask instead of telling).
const rough = () => { const v = rated(); return v === 1 || v === 2 || (mins() >= 22 * 60 && v !== 3); };
const roughH = () => { if (!rough()) return null; const o = live().filter(x => !x.check && !isDone(x) && hrs(x) !== 'before');
  return o.find(x => hkind(x) === 'by' && x.tiny) || o.find(x => hkind(x) === 'by') || o.find(x => hkind(x) === 'do' && x.tiny) || null; };
const roughBy = () => !!roughH();
// What he says then: { h, t, small: the small line and the tap go with it }. "Late still counts" only once a time has passed; in the hour before it the
// usual line says when ("Screens off at 11.", null here), and earlier than that home is as on any day.
function roughSay(m = mins()) {
  if (!rough()) return null;
  const o = live().filter(x => !x.check && !isDone(x) && hrs(x) !== 'before'), small = x => ({ h: x, t: LOCK.rough(bad(x)), small: true });
  const tiny = o.find(x => hkind(x) === 'by' && bad(x)); if (tiny) return small(tiny);
  const c = cueNow(m); if (c) return hkind(c) === 'do' && bad(c) ? small(c) : null;
  const late = o.find(x => deadline(x) && timeOf(x) != null && m >= wrap(atOf(x))); if (late) return { h: late, t: LOCK.rough('') };
  const d = o.find(x => hkind(x) === 'do' && bad(x)); return d ? small(d) : null;
}
// The miss line as shown (spec 3, #3 with its two exceptions): never over another habit's cue hour (the cue line catches the
// moment; the missed habit's own cue hour keeps its miss line), and never right after a bad day rating while a `by` habit
// is open ("Rough one. Tiny counts." shrinks the ask instead of "Missed one"). Marco is calm only while it shows.
function missLine(m = mins()) {
  if (roughBy() || S.back?.day === todayKey()) return null;      // "You're back": no miss lines that day (spec 2H)
  const c = cueNow(m);
  return missNow(c ? [c] : live());
}
// "Last night?" (2C): `by` / `no` habits planned yesterday with no answer. 2+ = one item, "Last night: all kept?" Yes · One by one;
// else one at a time, Yes · No. Shown from the morning until 18:00 (from noon, until the habit's own cue hour if that's
// earlier): the evening belongs to the day check-in and the cue line. Ignored = the night stays unknown, never a miss.
// Not asked: a night he skipped, nights before a resume (paused = off), and the add night of a `by` habit added after its cue ("... starts tomorrow.").
const lateAdd = (h, k) => k === h.startedAt && hkind(h) === 'by' && h.addM != null && atOf(h) != null && h.addM >= wrap(atOf(h));
function unknownY(m = mins()) {
  const yk = ykey(), Y = S.days[yk], wd = new Date(yk + 'T12:00').getDay();
  return S.habits.filter(h => !h.check && !h.paused && unsure(h) && !stuck(h, yk) && h.startedAt && h.startedAt <= yk && !(h.missFrom && yk < h.missFrom) && !lateAdd(h, yk) && (h.goal || onDay(h, wd))
    && !Y?.done?.[h.id] && !Y?.no?.[h.id] && !Y?.off?.[h.id] && m < Math.min(18 * 60, Math.max(12 * 60, (atOf(h) == null ? Infinity : wrap(atOf(h))) - 60)));
}
// Pause and resume: the paused days are off, never misses. Resuming after a paused day starts the miss count again
// (h.missFrom = today); a pause undone the same day changes nothing.
function resumed(h) {
  const k = todayKey();
  if (h.paused) { h.pausedAt = k; return; }
  if (h.pausedAt !== k) { h.paused = true; weeks(); h.paused = false; backAgain(S, h, k); h.missFrom = k; }      // the weeks he was away first, while it is known since when
  else delete h.weeks?.[weekStart(k)];      // undone the same day: this week is worked out again
  delete h.pausedAt;
}
// Yes = an on-time done for yesterday (a comeback when it follows a miss); No = an explicit no, then the miss line.
function lastNight(hs, yes) {
  const yk = ykey(); let come = false;
  for (const h of hs) {
    if (yes) { const c = comebackOf(h, yk); markDone(yk, h, true); if (c) { h.comeFor = c; come = true; } }
    else { const Y = day(yk); delete Y.done[h.id]; (Y.no ??= {})[h.id] = 1; h.startedAt ??= yk; }
  }
  if (yes) { S.tapped = true; if (come) { fx = { seg: -1, big: true }; buzz(); joy(); toast(LOCK.comeback); } else toast(LOCK.logged(spicy())); return; }
  // The miss line only when there's an ask today ("Tonight counts." on a rest day or after today's done would be false).
  const h0 = hs[0], r = misses(h0); toast(r.n <= 2 && dueToday(h0) && !isDone(h0) ? missText({ h: h0, n: Math.max(1, r.n) }) : LOCK.noted, true);
}

// Set it up (spec 2A, no-AI path): a habit with a setup that isn't done yet. Shown on the first view after it's added
// (all that day, until answered), then once more on the next planned day at any open before cue − 60 (the cue hour
// belongs to the cue line). Not shown by then = its 2nd showing used. setupN counts showings, setupDay = the last one.
const SU = h => 'setup:' + h.id;                         // "Later" hides it for the day (D.skip)
function nextPlanned(h, from) {
  const d = new Date(from + 'T12:00');
  for (let i = 0; i < 14; i++) { d.setDate(d.getDate() + 1); if (onDay({ ...h, paused: false }, d.getDay())) return dk(d); }
  return '9999';
}
function setupState(h, k = todayKey(), m = mins()) {
  if (h.check || h.paused || !h.setup || h.setupAt) return null;
  const n = h.setupN || 0, at = atOf(h), cut = at == null ? Infinity : wrap(at) - 60;
  if (n === 0) return 'show';                              // the first view after the add
  if (h.setupDay === k) return n === 1 || m < cut ? 'show' : null;
  if (n >= 2) return null;
  const ret = nextPlanned(h, h.setupDay || h.startedAt || k);
  return k < ret ? null : k === ret && m < cut ? 'show' : 'gone';
}
const setupDue = () => S.habits.find(h => setupState(h) === 'show' && !day().skip.includes(SU(h)));
// Counted once per day it's actually on screen (home, no page over it).
function setupSeen(h) {
  const k = todayKey(); if (layers.length || h.setupDay === k) return;
  h.setupN = Math.min(2, (h.setupN || 0) + 1); h.setupDay = k; save();
}
const setupGone = () => { for (const h of S.habits) if (setupState(h) === 'gone') h.setupN = 2; };

// ---------- habit lock, step 6: the review (spec 6) and its home items (spec 3, one list in queue()) ----------
// S.mon = this week's ONE Monday item (or an early Fix) { day, kind, id, ... }; S.back = "You're back".
// Shown once: an ask (buttons) stays the day it first shows, until answered; a statement (no buttons) stays for the open it
// first showed in (SES changes on every open). Not on screen yet = it waits behind a higher item for a later open that week.
const ASKS = ['fix', 'grow'];
let SES = uid(), inboxLast = '';
function itemLive(it, k = todayKey()) {
  if (!it?.kind || it.done || !S.habits.some(h => h.id === it.id && !h.check)) return false;
  return !it.at || (it.at === k && (ASKS.includes(it.kind) || it.ses === SES));
}
// Daily on open: the week's Monday item (Monday, or the first open later that week), then an early Fix
// when nothing else of the week is pending. Never on the "You're back" day: a fresh start, no report.
function review() {
  const k = todayKey(); if (S.back?.day === k) return;
  if (!S.mon || mondayOf(S.mon.day) !== mondayOf(k)) { let r = null; try { r = monday(S, new Date(), getI()); } catch {} S.mon = { day: k, ...(r || { kind: null }) }; }
  if (!itemLive(S.mon)) { const f = earlyFix(S, k), h = f && S.habits.find(x => x.id === f.id); if (h) { h.fixFor = planFrom(h) || 'none'; S.mon = { day: k, ...f }; } }
}
// An open: the last open or lock-screen answer was 4+ days ago (3+ silent days) = "You're back. New week starts now." (spec 2H).
// Habits with too few counted days get a fresh plan; this week's report is skipped. Returns the gap in days.
function opened() {
  // Linked: a tick on Marco counts as being here, and as long as we haven't heard from him we don't know: never "away".
  const k = todayKey(), last = [S.seen, inboxLast, linked() && L.lastTick(S)].filter(Boolean).sort().at(-1), gap = last && !(linked() && !M?.now.online) ? daysFrom(last, k) : 0;
  S.seen = k; setupGone();
  if (gap >= 4 && S.habits.some(h => !h.check)) { S.back = { day: k }; backReset(S, k); S.mon = { day: k, kind: null }; }
  review();
  checkup();
  return gap;
}

// ---------- habit lock, step 7: the data health alert (spec 5d) ----------
// S.health (brain.js health()): the days the app was opened, the nudge sync, the pattern brain, Later. ENV = what the
// phone knows outside S (notification permission, push subscription), read before each open (pipes()).
// One alert at a time: the one picked at the open (the first that applies and isn't on Later). It never pops in mid-way;
// it goes as soon as its rule stops applying (fixed), and after Later the next alert waits for the next open.
const HS = () => (S.health ??= {});
const ENV = { perm: null, sub: null };
let HA = null, howTo = false;
const envNow = () => ({ backupAt: B.newer(S.bk) ? Date.now() : B.lastBackup(), backupFails: B.newer(S.bk) ? 0 : B.fails(), perm: ENV.perm, sub: ENV.sub });
async function pipes() {
  ENV.perm = 'Notification' in window ? Notification.permission : null;
  if (!S.nudge?.on) return;
  try {
    const reg = await Promise.race([navigator.serviceWorker?.getRegistration?.(), new Promise(r => setTimeout(() => r('wait'), 800))]);
    if (reg !== 'wait') ENV.sub = !!(reg && await reg.pushManager?.getSubscription?.());
  } catch {}
}
function checkup() {
  const k = todayKey(), H = HS(), I = getI();
  H.opens = [...(H.opens || []).filter(x => x !== k), k].slice(-10);
  if (!I.err) { const n = brainEmpty(S, I, k) ? (H.brainEmpty | 0) + 1 : 0; if (n || H.brainEmpty) H.brainEmpty = n; }
  const list = health(S, k, envNow());
  for (const key of Object.keys(H.later || {})) if (!list.some(a => a.key === key)) delete H.later[key];   // fixed: a new Later starts at 24 h
  // Ignored = Later (like Set it up, 2A): an alert that was on screen in an earlier open with no tap is snoozed now, so it
  // never becomes a standing nag on every open.
  const sh = H.shown;
  if (sh && sh.ses !== SES) { if (!sh.tap && list.some(a => a.key === sh.key) && !snoozed(S, sh.key)) laterOn(sh.key); delete H.shown; }
  HA = list.find(a => !snoozed(S, a.key))?.key ?? null; howTo = false;
}
// Later on an alert: 24 h; a second Later on the same alert = 7 days (snoozed()).
function laterOn(key) { const H = HS(), L = (H.later ??= {}); L[key] = { ts: Date.now(), n: (L[key]?.n | 0) + 1 }; delete H.shown; }
// Counted once it's really on screen (home, no page over it), once per open. Kept on this phone only (persist, no sync).
function alertSeen(key) {
  const H = HS(); if (layers.length || (H.shown?.key === key && H.shown.ses === SES)) return;
  H.shown = { key, ses: SES }; persist();
}
const alertNow = () => (HA && !snoozed(S, HA) ? health(S, todayKey(), envNow()).find(a => a.key === HA) ?? null : null);
let fixing = false;
async function fixAlert(key) {
  if (fixing) return;
  const H = HS(); if (H.shown?.key === key) H.shown.tap = 1;             // a tap: not ignored
  if (key === 'blind') return void feelSheet();                          // Check in: today's ratings, the alert goes with them
  if (key === 'blocked') { howTo = true; return void render(); }         // How to fix: the one-line how-to in the sub
  fixing = true;
  try {
    if (key === 'backup') {
      toast(HEALTH.backingUp, true); render();
      try { await B.push(S, CLOUD.key, true); toast(HEALTH.backedUp); } catch { toast(HEALTH.backupFail, true); }
    } else if (key === 'nudge') {
      // "Trying again…" at once (a permission prompt, the service worker, 2 calls): never a dead tap. 8 s at most, then
      // "Still stuck"; a late success still counts (the alert goes on the next render).
      const ok = () => { ENV.sub = true; H.syncOk = todayKey(); delete H.syncFail; save(); };
      const keep = setInterval(() => toast(HEALTH.retrying, true), 2000);
      toast(HEALTH.retrying, true); render();
      try {
        await Promise.race([who().then(w => N.turnOn(S.secret, snapshot(), w, true)).then(ok), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 8000))]);
        clearInterval(keep); joy(); toast(HEALTH.nudgeOk);
      } catch (e) { clearInterval(keep); if (String(e?.message) === 'blocked') { ENV.perm = 'denied'; HA = 'blocked'; } toast(HEALTH.nudgeFail, true); }
    } else if (key === 'brain') {
      Ik = ''; const I = getI();
      if (!I.err && !brainEmpty(S, I, todayKey())) { delete H.brainErr; delete H.brainEmpty; joy(); toast(HEALTH.brainOk); } else toast(HEALTH.brainFail, true);
    }
  } finally { fixing = false; }
  save(); render();
}
// The item as it shows on home: { type, h, it } (a Fix only while a rung is left).
function revItem() {
  const it = S.mon; if (!itemLive(it)) return null;
  const h = S.habits.find(x => x.id === it.id);
  if ((it.kind === 'fix' && !rungOf(S, h, todayKey())) || (it.kind === 'grow' && !h.shrunk && !movedOn(h))) return null;
  return { type: it.kind, h, it };
}
// Counted once it's really on screen (home, no page over it). Proof sets proofAt (once per habit).
function revSeen(q) {
  if (layers.length || q.it.at) return;
  q.it.at = todayKey(); q.it.ses = SES; if (q.type === 'proof') q.h.proofAt = todayKey(); save();
}
const lc = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
// A tip in words: [the big line, shorter versions], the small line (HTML, the habit's name bright), yes, no. r = the Fix rung (spec 6.1).
const bright = s => `<em>${esc(s)}</em>`;
function tipView(h, r) {
  const n = bright(tipName(h)), t = lc(String(h.tiny ?? '').replace(/[.?!\s]+$/, '').trim()), no = 'No thanks';
  if (r.step === 0) return [[suggest(r.setup)], REV.helps(n), 'I’ll do it', no];
  if (r.step === 1) return [REV.tipSmall(t), REV.counts(n), 'Start small', no];        // a `do` habit with no tiny: "Just 2 minutes for now?"
  if (r.step === 2 && r.from == null) return [REV.tipSet(atText(r.at)), REV.usual(n), 'Set it', no];
  if (r.step === 2) return [(hkind(h) === 'by' ? REV.tipMoveBy : REV.tipMove)(atText(r.at)), (r.usual ? REV.usual : REV.later)(n), 'Move it', no];
  if (r.step === 3) return [REV.tipLate(t, clipName(h)), REV.counts(n), 'Add plan B', no];
  return [REV.tipPause, REV.rest(n), 'Pause it', no];
}
// The same page for the way back, once the smaller version or the later time is easy (Grow, spec 6.3).
const growView = h => [...(h.shrunk ? [REV.tipFull, REV.easy(bright(tipName(h))), 'Full version'] : [REV.tipTime(atText(atOf(h) - 30)), REV.easy(bright(tipName(h))), 'Move it']), 'Not yet'];
// A from-to in a name ("Gym 6pm-7pm") keeps his words when the habit moves: the tile shows the new time.
const SPAN = /(?:\d\s*[ap]\.?m\.?|:[0-5]\d|\b(?:noon|midnight)|\bat\s+\d{1,2})\s*(?:-|–|—|to|till|until)\s*(?:\d|noon|midnight)|\d\s*(?:-|–|—|to|till|until)\s*(?:\d{1,2}(?::[0-5]\d|\s*[ap]\.?m\b)|noon|midnight)/i;
function applyRung(h, r) {
  const k = todayKey();
  if (r.step === 0) { h.setup = r.setup; h.setupAt = k; h.setupN = 2; }
  else if (r.step === 1) {                               // the ask really gets smaller: a `do` habit with no tiny gets one
    if (!String(h.tiny ?? '').trim()) { const t = `${shortName(h)} 2 min`; h.tiny = t.length <= 30 ? t : '2 minutes'; }
    h.shrunk = true;
  }
  else if (r.step === 2) {                               // a time in the name moves with it ("Meditate at 7am" too), and so does the app's own bad-day step
    const was = h.name, by = hkind(h) === 'by';
    h.name = by ? retime(was, r.at) : SPAN.test(was) ? was : nameAt(was, r.at) ?? was; if (by) h.moved = true;
    if (h.tiny && h.tiny === badDay(was)) h.tiny = badDay(h.name) || h.tiny;
    h.at = r.at; h.cue = atText(r.at);
  }
  else if (r.step === 3) h.ifThen = `If late: just ${lc(String(h.tiny).trim())}`.slice(0, 40);
  else { h.paused = true; resumed(h); }
  h.step = r.step + 1; h.planAt = k;
}
// No thanks: that tip is gone for good (an unused set-up too), so the next Fix brings the next idea. True = there is one.
function dropTip(h, r) {
  if (r.step === 0 && !h.setupAt) delete h.setup;
  h.step = r.step + 1; return !!rungOf(S, h, todayKey());
}
// Grow: the full version back (shrunk first), or the deadline back to its time (and in the name).
function grow(h) {
  if (h.shrunk) { delete h.shrunk; return; }
  const at = ((atOf(h) - 30) % 1440 + 1440) % 1440; h.name = retime(h.name, at); h.at = at; h.cue = atText(at); delete h.moved;
}
// What Marco asks on home (his big line + the bottom buttons). Only his check-ins (Ori, 2026-12-17: clean open,
// nothing picked; you tick a habit by tapping its tile). The gut question only comes right after a
// Rough or Meh answer, and is gone an hour later, so it never shows up out of context.
// Plus one home item at a time (spec 3): "Last night?" (Yes · No), then Set it up ("Set an alarm for 8pm?" I’ll do it · Later). They come
// after a due check-in: the rating is time-boxed and feeds patterns and proof, so ignoring an item never costs that day's rating.
// After the items, Marco's line (no buttons) in the spec's order: miss / comeback, Day 1, then the cue-hour line (home()).
function queue() {
  const D = day(), R = S.days[rk('day')] ?? { done: {}, skip: [] }, m = mins(), out = [];
  if (linked() && S.link.lost && S.link.later !== SES) out.push({ type: 'lost' });      // "Marco forgot your habits." (wiped or replaced)
  if (S.back?.day === todayKey() && !S.back.done) out.push({ type: 'back' });           // 1. "You're back" (Go)
  { const w = accAsk(); if (w) out.push({ type: w }); }                                 // accounts: which phone's, or which Marco
  if (bugAsk()) out.push({ type: 'bug' });
  if (R.day != null && R.day < 3 && R.gut == null && R.dayAt && Date.now() - R.dayAt < 3600e3 && !R.skip.includes('gut')) out.push({ type: 'gut' });
  // The hour before a habit's cue belongs to the cue line (spec 2C, mockup 4): the check-in waits (it stays open after).
  const cue = cueNow(m) || lastNow(m), met = !S.hello || S.tapped;                                  // someone new: nothing is asked before the first tick
  if (met && !cue && (m >= 18 * 60 || lateN()) && R.day == null && !R.skip.includes('day')) out.push({ type: 'day' });
  if (met && !cue && m >= 4 * 60 && m < 12 * 60 && D.sleep == null && !D.skip.includes('sleep')) out.push({ type: 'sleep' });
  { const u = unknownY(m); if (u.length > 1 && !D.skip.includes('ln1')) out.push({ type: 'lnall', hs: u }); else if (u.length) out.push({ type: 'ln', h: u[0] }); }
  // The spec's order (3): the miss line 3rd, the Monday item (or an early Fix) 5th, Set it up 6th: while a miss
  // line is due they wait (a setup return not shown = used; a review item waits for a later open). A habit newly proven to
  // help ("Move is working", once ever, that day only) also goes first: the week's item has the rest of the week.
  const ml = missLine(m);
  // Friends (friends.js): one question per open of the app, after "Last night?".
  { const f = F.item({ cue: !!cue, miss: !!ml, back: S.back?.day === todayKey(), met }); if (f) out.push({ type: 'friend', key: f.key, f }); }
  // 4. a data health alert. Like the check-ins it never takes a habit's cue hour (it comes back after). Never on the
  // "You're back" day (2H: a clean slate, no problem report), and never once every habit is done (proud Marco stays).
  { const a = !ml && !cue && S.back?.day !== todayKey() && !(live().length && doneN() >= live().length) && alertNow();
    if (a) out.push({ type: 'health', key: a.key, sub: a.sub }); }
  if (!ml && !announcing()) { const r = revItem(); if (r) out.push(r); }
  { const h = setupDue(); if (h && !ml) out.push({ type: 'setup', h }); }
  return out;
}

// What the cloud needs to send the right nudge (and nothing when it's done). Every habit goes with its plan, so the messages
// stay right on days he doesn't open the app (solo-nudges/rules.ts; the rule: solo/PLAN-marco-mode.md 3b).
// To-dos with a time (from chat): off home until their day, then first, once: after that he can move them.
function todosNow() {
  const k = calDay(), up = S.todos.filter(t => !t.done && t.on && t.on <= k && !t.up).sort(byTime);
  if (up.length) { up.forEach(t => { t.up = 1; }); S.todos = [...up, ...S.todos.filter(t => !up.includes(t))]; }
  return S.todos.filter(t => !t.done && !(t.on > k));
}
// wk = the message about a weekly goal (12:30 PM, or as he told Marco; 0 = off): only when there is such a habit.
const weekly = () => (S.nudge.wk !== 0 && S.habits.some(h => h.goal && h.goal < 7 && !h.check && !h.paused) ? S.nudge.wk ?? 750 : 0);
// each = one message for each habit, at its own moment (each.ts); rem = only the ones he made himself, on top.
const times = () => { const { wk, rem, ...n } = S.nudge, w = weekly(); n.each = 1; if (rems().length) n.rem = rems(); if (n.rem) n.rem = n.rem.map(([k, m, o]) => { const { h, ...x } = o ?? {}, y = h && S.habits.some(q => q.id === h) ? o : x; return Object.keys(y).length ? [k, m, y] : [k, m]; });      // about a habit that is gone: a reminder like any other
  return w ? { ...n, wk: w } : n; };
function snapshot() {
  const D = day(), k = todayKey();
  return {
    day: k, tz: (linked() && S.link.tz) || Intl.DateTimeFormat().resolvedOptions().timeZone, spicy: spicy(), times: times(),
    habits: S.habits.filter(h => !h.check && !h.paused).map(h => plan(h, k)),
    sleep: D.sleep != null, feel: D.day != null, seen: S.seen, v: VERSION,     // seen: the silent days (spec 2H, solo-nudges); v: the version this phone runs
    act: active(D) || (open => !!open.length && open.every(h => seenDue(h, D)))([...live(), ...shutNow()].filter(h => !h.check && !unsure(h) && !isDone(h))), mat: linked() ? S.link.at : undefined, uids: linked() ? S.link.uids : undefined,      // how new Marco's own state was when the phone last read it, and the habits he had
    todos: S.todos.filter(t => !t.done && ahead(t, new Date(Date.now() - 36e5))).sort(byTime).slice(0, 20).map(({ id, name, on, at }) => ({ id, name, on, at })),   // pings still to come (and the last hour's, if one is late)
  };
}
// The hours it is possible, day by day for the next 8 (minutes, -1 = no limit): the cloud never asks for it outside them, and never hears where he is.
function win(h, k) {
  if (!h.hours) return; const d = new Date(k + 'T12:00');
  return Array.from({ length: 8 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); const w = windowOf(S, h, dk(x)); return [dk(x), w?.from ?? -1, w?.to ?? -1, w?.tail ?? -1]; });
}
// One habit for the cloud: its time, days (bit 0 = Sunday), N a week with this week's done days (wk, same bits), and what the
// words need: rate (14 days), its set-up (for the 7 days after it was done,
// spec 2C), its misses in a row before today (missN: the tiny is named after 2), cnt = today would count as a miss without a done (dayState's rules: a planned `do` day after its add
// day; no startedAt = an older habit never ticked = never a miss), so the cloud can tell yesterday's ending the next morning.
const brkFrom = (h, k) => { const b = F.breakOf(h); if (b == null) return; const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + (b ? 0 : 7)); return dk(d); };      // a friend's challenge: the Monday his break counts from
function plan(h, k) {
  const mk = linked() && L.linkedHabit(h), on = d => !!S.days[d]?.done?.[h.id], str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
  const back = n => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - n); return d; }, wd = back(0).getDay();
  let wk = 0; for (let i = (wd + 6) % 7; i >= 0; i--) if (on(dk(back(i)))) wk |= 1 << back(i).getDay();
  const brk = brkFrom(h, k), off = !!S.days[k]?.off?.[h.id] || !!brk && brk <= k;      // on a break = like a skipped day: no reminder names it
  const f = { id: h.id, name: h.name, kind: hkind(h), voice: kind(h), at: atOf(h) ?? undefined, any: anyTime(h) || undefined, days: (h.goal && !mk) || every(h) ? 127 : h.days || 127, goal: h.goal || undefined, wk, done: on(k) || off, off: off && !on(k) ? true : undefined, win: win(h, k), mid: mk ? h.mid : undefined, brk };
  try {
    const r = misses(h, k), su = h.setupAt ? daysFrom(h.setupAt, k) : -1;
    Object.assign(f, { rate: +rate(counted(S, h, k)).toFixed(2), missN: r.fresh ? r.n : 0,
      cnt: !unsure(h) && !h.goal && !!h.startedAt && k > h.startedAt && !(h.missFrom && k < h.missFrom) && onDay(h, wd),
      tiny: str(h.tiny, 30), shrunk: h.shrunk ? true : undefined, ifThen: str(h.ifThen, 40), swap: str(h.swap, 20), setup: su >= 0 && su <= 7 ? str(h.setup, 28) : undefined });
  } catch {}
  for (const x in f) if (f[x] === undefined) delete f[x];
  return f;
}

// ---------- pieces ----------
const svg = (d, c = 'rgba(246,238,243,.9)', s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const HEART = '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>';
// A tile name on two lines breaks between phrases, not inside one (Ori, 2026-12-21): "by 11pm" and "10 pages" stay together.
const glue = n => n.replace(/\b(by|at|before|after|until|till) (\d)/gi, '$1\u00a0$2').replace(/(\d[\d,.:]*(?:[ap]m)?) (?=[A-Za-z])/gi, '$1\u00a0');
const iconOf = h => {
  const k = h.icon || ICON_WORDS.find(([re]) => re.test(h.name))?.[1];
  if (k === 'heart') return svg(HEART);
  const own = iconOfKey(h.icon); if (own) return svg(own);   // the one he chose
  const d = iconPath(h.name); if (d) return svg(d);
  return svg(ICONS.sprout);                                // no word matched: the sprout, never a letter (Ori, 2026-12-21)
};
const chk = (s = 14, c = '#10251C') => `<svg width="${s}" height="${s}" viewBox="0 0 14 14"><path d="M3 7.4l2.6 2.6L11 4.4" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const GEAR = `<svg viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.55)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
const DUO = `<svg viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.55)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.2A5 5 0 0 1 21.5 19"/></svg>`;
const SPARK = `<svg viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.55)" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/><path d="M19 17v4M17 19h4"/></svg>`;
const ASKBAR = `<div class="askbar" data-act="chat" role="button"><i data-act="snap" role="button" aria-label="Photo for Marco">${CAM}</i>Ask Marco anything…<span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1A1420" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg></span></div>`;
const PLUS = `<svg viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
const ASK = {
  sleep: { t: 'How’d you sleep?', s: 'Morning check-in', o: [['😴', 'Rough'], ['😐', 'Okay'], ['😎', 'Great']] },
  day: { t: 'How did your day go?', s: 'Daily check-in', o: [['😖', 'Rough'], ['😐', 'Meh'], ['😎', 'Good']] },
  gut: { t: 'Gut part of it?', s: 'Just curious', o: [['👍', 'Yes'], ['👎', 'No']] },
};

const me = (...a) => wear(marco(...a), S.look);            // his own Marco, with what he wears (looks.js)
let boopM = null, boopT;                                 // tap Marco: his happy face for a moment
let pose = null;                                         // 'wink', or 'peek' = asleep, one eye open
// Asleep from 11pm to 6am when nothing is due and he has nothing to ask or say. (After midnight it is still the evening before, up to 4.)
const asleep = () => { const m = mins(); return (m >= 1380 || m < 360) && !!live().length && !said && boopM == null && !fx && !missed && !announcing() && !live().some(h => !isDone(h) && !notYet(h, m)) && !queue().length; };
// His face on home. He is awake again for the moment he is happy (a tap on a habit), and sleeps on after it.
const homeFace = (o = {}, vis = false, zz = asleep()) => { const m = mood(), open = pose === 'wink' || zz && pose === 'peek', s = marco(open && m === 5 ? 0 : m, dayN(), doneN(), { ...o, joy: o.joy || smiles || zz && !open });
  const f = turning(wear(zz ? (open ? peeking(s) : sleeping(s)) : open ? winking(s) : s, S.look)); return zz && !open && !vis ? zs(f) : f; };
let smiles = false;                                      // while home says that a friend clapped: his happy eyes, his own colour
let fx = null;                                           // one-shot hop + burst on the next render
function face(by = '', glad = false) {                                 // by = a friend's Marco next to him, while home tells about that friend
  const f = fx, zz = asleep(); fx = null; smiles = glad;
  return `<div class="mw${f ? ' hop' : boopM != null ? ' boop' : zz ? ' zz' : ''}" data-act="boop" data-mood="${mood()}" role="button" aria-label="Marco"><div class="msh"></div>${f ? burst(f.big) : ''}<div class="mbox">${homeFace({ fresh: f?.seg ?? -1, close: !!f?.close, joy: boopM != null }, !!by, zz)}</div>${by}</div>`;
}
// The comeback (2D) gets the big burst: more, bigger and farther pieces.
function burst(big = false) {
  const N = big ? 32 : 18;
  let s = `<div class="burst${big ? ' big' : ''}" aria-hidden="true">`;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 2 * Math.PI + (k % 2) * .17, r = big ? 118 + (k % 3) * 34 : 104 + (k % 3) * 22, z = big ? 8 + (k % 3) * 3.5 : 7 + (k % 3) * 2.5;
    s += `<i style="--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;--z:${z}px;background:${['#3FB58C', '#7FDDB8', '#C4F5E1'][k % 3]};animation-delay:${100 + (k % 3) * 50}ms"></i>`;
  }
  return s + '</div>';
}

// Home (LOCKED 2026-12-18, design/solo/home-c-middle.png, right): today's check-in as a soft pill on Marco's line
// (the day's answer once given, else last night's sleep; tap to change), and one "What's working" card, only when proven.
// One question at a time (Ori, 2026-12-21): until 6pm the pill is about last night's sleep, from 6pm about today. Unanswered,
// it asks ("How did your day go?", in the due colour); answered, it shows the answer. A tap opens just that one question.
const EVE = 18 * 60;
function checkPill() {                                   // answered = gone until the next question (Ori, 2026-12-21)
  const D = S.days[rk('day')] ?? {}, k = lateN() || D.day != null || mins() >= EVE ? 'day' : 'sleep';
  if ((k === 'day' ? D : day())[k] != null) return '';
  return `<span class="pill${k === 'day' ? ' due' : ''}" data-act="ask" data-k="${k}" role="button">🙂 ${ASK[k].p ?? ASK[k].t}</span>`;
}
function worksCard() {
  if (S.habits.filter(h => !h.check).length === 0) return '';
  const w = getI().habits.find(x => x.proven && x.good && S.habits.some(h => h.id === x.id)); if (!w) return '';
  return `<div class="hw" data-act="ww" role="button"><div class="wo"><svg width="19" height="19" viewBox="0 0 24 24" fill="#10251C"><path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/></svg></div>
    <div class="wt"><b class="serif">${esc(w.name)}, ${w.to === 'sleep' ? 'better nights' : 'better days'}</b><span><em>${esc(w.big)}</em> ${esc(w.small)}</span></div>
    <svg class="wc" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.45)" stroke-width="2.2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></div>`;
}
// The schedule in one short tile line: Daily, 3× a week, Weekdays, Mon, Thu, or "4 days a week" (never wraps).
const tileSched = h => { if (every(h)) return 'Daily'; const n = [0, 1, 2, 3, 4, 5, 6].filter(i => h.days >> i & 1).length;
  return h.goal || n <= 3 || h.days === 0x3E || h.days === 0x41 ? scheduleText(h) : `${n} days a week`; };
// The longest run of weeks he has going, beside "Habits" (runs.js). Never a 0, nothing when a run ends. A tap opens that habit. Without room for the
// name (fitRun), or with one that doesn't read well after "of" ("Be in bed by 11pm"), only the weeks.
const FLAME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="rgba(246,238,243,.9)" aria-hidden="true"><path d="M12.6 2.2c.5 3.6-1 5.2-2.7 7.2C8.3 11.2 6 13 6 16.2A6.2 6.2 0 0 0 12.2 22.4 6 6 0 0 0 18.2 16.4c0-3-1.6-5.2-2.7-6.4-.2 1.5-.8 2.4-1.7 3C14.4 9 14.7 5 12.6 2.2z"/></svg>';
const runLine = () => { const r = longest(S, todayKey(), onBreak); if (!r) return ''; const nm = startName(r.h);
  return `<span class="run" data-act="run" data-id="${r.h.id}" role="button" aria-label="${r.n} weeks in a row: ${esc(r.h.name)}">${FLAME}<span>${r.n} weeks${nm ? `<i> of ${esc(nm)}</i>` : ''}</span></span>`; };
const fitRun = () => { const r = app.querySelector('.run'), t = r?.querySelector('span'); if (!t) return; r.classList.remove('few'); if (t.scrollWidth > t.clientWidth) r.classList.add('few'); };
// The 10th, 25th, 50th, 100th, 200th and 365th Done of a habit: the big burst and his line.
const markLine = h => { const n = doneCount(h), nm = startName(h); return MARKS.includes(n) ? `${n} days${nm && nm.length <= 20 ? ` of ${nm}` : ''}.` : ''; };
function markUp(h) { const t = markLine(h); if (!t) return false; fx = { seg: -1, ...fx, big: true }; buzz(); joy(); toast(t, false, h.id); return true; }
// His rank (ranks.js, rank-ui.js): the badge beside "Marco", there with the first habit. A new one gets its page once, on home and in its own turn: never over
// something open, over what Marco just said, right under a finger, or before Monday's page of a group.
const ranked = () => (S.rank?.now && S.habits.some(h => !h.check) ? myRank(S) : null); let upT, upPic = null, tapAt = 0;
addEventListener('pointerdown', () => { tapAt = Date.now(); }, true);
function rankSoon(ms = 900) { clearTimeout(upT); if (ranked() && risen(S)) upT = setTimeout(rankNow, ms); }
function rankNow() {
  const s = ranked() && risen(S); if (!s) return; if (closing || said || !clear() || Date.now() - tapAt < 800 || F.crowns()) { if (!document.hidden && !layers.length) rankSoon(2000); return; }
  rankSeen(S); save(); upPic = null; page(rankUp(s)); const at = pg, t = Date.now(); buzz();
  rankPicture(s).then(f => { if (f) setTimeout(() => { upPic = f; const b = at.querySelector('[data-act="rankshare"]'); if (b) b.hidden = false; }, Math.max(0, 700 - (Date.now() - t))); }).catch(() => {});
}
addEventListener('popstate', () => rankSoon());
// A habit of the evening that was missed waits with its line until 5 PM: "Easy does it tonight." says nothing in the morning (Ori, 2026-12-30). What else waits for a miss line (queue()) doesn't change.
const EVENING = 17 * 60;
function missSay(m = mins()) { const all = missLine(m); return !all || m >= EVENING || tonight(all.h) !== 'tonight' ? all : missNow(live().filter(h => tonight(h) !== 'tonight')); }
// The small line under Marco's: one thing that is worth knowing now. A friend did what I haven't; in the evening what is still to come; what the week still needs. '' = how many are left.
// one = the habit his big line is about: then this line is about that one too, or says how many are left (Ori, 2026-12-30).
function useful(one = null, m = mins()) {
  const open = one ? [one] : live().filter(h => !isDone(h)), fits = t => t.length <= 38 && t, say = t => `<span class="use">${esc(t)}</span>`;
  for (const h of open) { const l = F.didIt(h), nm = shortName(h), t = l.length && (fits(`${and(l)} did ${nm} today`) || fits(l.length > 1 ? `${l.length} friends did ${nm} today` : `${l[0]} did it today`)); if (t) return say(t); }
  if (m >= EVENING) { const h = open.filter(x => notYet(x, m) && timeOf(x) != null).sort((a, b) => wrap(timeOf(a)) - wrap(timeOf(b)))[0], n = h && String(h.name).trim(), t = h && fits(nameTime(n) != null ? n : `${shortName(h)} at ${atText(timeOf(h))}`); if (t) return say(t); }
  const h = open.filter(x => x.goal && x.goal < 7 && x.goal > weekCount(x)).map(x => ({ x, n: x.goal - weekCount(x) })).sort((a, b) => b.n - a.n)[0], t = h && fits(`${h.n} more ${shortName(h.x)} this week`); return t ? say(t) : '';
}
// ---------- the one screen ----------
// Tap guard for the home items: an item's buttons answer only once its own question has been on screen for 450 ms
// (a double tap, or a tap during the toast, never answers the next item unseen).
let shownItem = '', itemAt = 0, hadItem = false, barAt = 0;   // barAt: the Ask bar just took an answered item's place (same guard)
const itemKey = q => (q ? `${q.type}:${q.h?.id ?? q.hs?.map(h => h.id).join(',') ?? q.key ?? ''}` : '');
const itemUnseen = () => itemKey(queue()[0]) !== shownItem || Date.now() - itemAt < 450;
function home() {
  const q = queue(), now = q[0], n = doneN(), tot = live().length, D = day(), ann = announcing();
  if (!document.hidden) { const m = mins(), was = { op: D.op }; if (!(D.op >= m)) { D.op = m; if (S.habits.some(h => seenDue(h, D) && !seenDue(h, was))) setTimeout(save); } }      // home was open at this time (seenDue(), brain.js)
  if (!said && itemKey(now) !== shownItem) { shownItem = itemKey(now); itemAt = Date.now(); }
  if (!now && hadItem) barAt = Date.now(); hadItem = !!now;
  const wait = waiting(), left = wait ? `<b>${wait}</b>` : S.tapped ? leftText() : '<b>Tap the circle when it’s done</b>';
  const tail = x => (S.tapped && checkPill() ? '' : x);                                 // the check-in pill needs the room: both don't fit a phone
  const over = shutNow(), last = lastNow();
  let title, sub, l2 = '', acts = ASKBAR, miss, d1, alt = [], rev = false, bd = '';   // bd: tap the line to change the bad-day step
  const yn = (a, b, x = '') => `<div class="pick3 yn" data-act="${a[0]}"${x} role="button">${a[1]}</div><div class="pick3 yn" data-act="${b[0]}"${x} role="button">${b[1]}</div>`;
  if (now) {
    if (now.type === 'lost') {                          // a wiped or replaced Marco: nothing is copied from him before he says so
      title = 'Marco forgot your habits.'; sub = '<b>Put them back?</b>'; acts = `<div class="pri" data-act="lostyes" role="button">Put them back</div><div class="lt" data-act="lostno" role="button">Later</div>`;
    } else if (now.type === 'newer') {                 // two phones on one account: nothing is saved over the other's before he says so
      title = 'Your other phone has newer progress.'; sub = '<b>Pick one. The other one is kept</b>'; rev = true; acts = yn(['acuse', 'Use it here'], ['ackeep', 'Keep this phone’s']);
    } else if (now.type === 'which') {
      title = 'Which progress?'; sub = '<b>Your account has other progress</b>'; acts = `<div class="pri" data-act="acwhich" role="button">Pick one</div><div class="lt" data-act="aclater" role="button">Later</div>`;
    } else if (now.type === 'ln') {                            // "Laptop shut by 8pm last night?" Yes · No (spec 2C)
      const when = night(now.h) ? 'last night' : 'yesterday', full = `${now.h.name} ${when}?`;
      // A long name doesn't fit one line: "Kept it last night?" with the name in the sub (like the "all kept?" item).
      if (full.length > 30) { title = esc(`Kept it ${when}?`); sub = esc(now.h.name); } else { title = esc(full); sub = n < tot ? left : ''; }
      acts = yn(['lnyes', 'Yes'], ['lnno', 'No'], ` data-id="${now.h.id}"`);
    } else if (now.type === 'lnall') {                  // 2+ unknown: one item, Yes backfills all of them
      title = now.hs.some(night) ? 'Last night: all kept?' : 'Yesterday: all kept?'; sub = esc(now.hs.map(h => h.name).join(' · '));
      acts = yn(['lnall', 'Yes'], ['lnone', 'One by one']);
    } else if (now.type === 'back') {                   // "You're back. New week starts now." Go (spec 2H)
      title = esc(REV.back); sub = n < tot ? left : ''; acts = `<div class="pri" data-act="rgo" role="button">Go</div>`;
      alt = [[REV.backShort, REV.backSub]];               // too long for one row near full size: the rest moves to the sub
    } else if (ASKS.includes(now.type) || ['proof', 'work'].includes(now.type)) {   // the review (spec 6), shown once
      const h = now.h, it = now.it, nm = shortName(h), tip = ['fix', 'grow'].includes(now.type);
      let t = [], s = null;
      if (tip) { let yes, no; [t, s, yes, no] = now.type === 'fix' ? tipView(h, rungOf(S, h, todayKey())) : growView(h);
        acts = `<div class="pri" data-act="${now.type === 'fix' ? 'rfix' : 'rgrow'}" role="button">${yes}</div><div class="lt" data-act="rkeep" role="button">${no}</div>`; }
      else if (now.type === 'proof') { t = REV.proof(nm, it.to); s = it.w ? REV.proofSub(it.w, it.a, it.b) : null; }
      else { t = REV.work(nm, it.a, it.n); s = it.sa != null ? REV.workSetup(it.sa, it.sn) : h.why ? REV.said(lc(String(h.why).trim())) : null; }
      // A shorter version that drops the name names the habit in its sub: the name alone, or in front of the sub.
      // (A tip's small line has its own words. It waits, empty, while Marco's reply to the item before is in his big line.)
      title = esc(t[0]); alt = t.slice(1).map(a => (tip || a.includes(nm) ? a : [a, s == null ? h.name : named(nm, s)])); sub = tip ? (said ? '&nbsp;' : s) : s != null ? esc(s) : n < tot ? left : ''; rev = true; revSeen(now);
    } else if (now.type === 'health') {                        // "I'm blind on your days." sub · fix button · Later (spec 5d)
      const [t, fix] = HEALTH[now.key], how = now.key === 'blocked' && howTo;
      title = esc(t); sub = esc(how ? HEALTH.howTo : now.sub); rev = true; alertSeen(now.key);
      acts = how ? `<div class="pri" data-act="allater" role="button">Got it</div>`
        : `<div class="pri" data-act="alfix" role="button">${esc(fix)}</div><div class="lt" data-act="allater" role="button">Later</div>`;
    } else if (now.type === 'bug') {                           // someone new, after the first tick: may he remind?
      title = esc(HELLO.bug); sub = HELLO.bugSub; if (!S.bugDay) { S.bugDay = todayKey(); persist(); }
      acts = `<div class="pri" data-act="bugyes" role="button">Yes, bug me</div><div class="lt" data-act="bugno" role="button">Not now</div>`;
    } else if (now.type === 'setup') {                         // his plan's set-up, not done yet: the same page as a tip · I’ll do it · Later (spec 2A)
      title = esc(suggest(now.h.setup)); sub = said ? '&nbsp;' : REV.helps(bright(tipName(now.h))); rev = true; setupSeen(now.h);
      acts = `<div class="pri" data-act="sudone" data-id="${now.h.id}" role="button">I’ll do it</div><div class="lt" data-act="sulater" data-id="${now.h.id}" role="button">Later</div>`;
    } else if (now.type === 'friend') {
      const a = F.itemHtml(now.f); title = a.t; sub = a.s; acts = a.main + a.side; rev = true;
    } else {
      if (now.type === 'gut') { const [e, w] = ASK.day.o[rated() - 1]; title = `${w} day. Gut part of it?`; sub = `<span class="chip">${e} ${w}, saved</span> · 1 more tap`; }
      else { title = ASK[now.type].t; sub = `<b>${ASK[now.type].why ?? ASK[now.type].s}</b> · 1 tap`; }   // the day: what it asks and why (Ori, 2026-12-21)
      acts = picks(now.type);
    }
  } else if (last) {                                     // "Tefillin: until 4:49.": the last hour in which it can be done
    const t = atShort(windowOf(S, last).to), nm = startName(last); title = esc(LOCK.until(nm, t)); sub = nm ? left : esc(wholeName(last, 34)); alt = nm ? [[LOCK.until('', t), wholeName(last, 34)]] : [];
  } else if ((miss = missSay())) {                      // "Missed one. Tonight counts." No sub of its own: the yellow subline stays
    // The sub names the habit it's about (Ori, 2026-12-21: "which habit?"), with the count when both fit on one line.
    const nm = shortName(miss.h), cnt = left.replace(/<[^>]+>/g, '');
    title = esc(missText(miss)); sub = `${esc(nm)}${(nm + ' · ' + cnt).length <= 34 ? ' · ' + left : ''}`;
    if (miss.n >= 2 && hkind(miss.h) !== 'no') { bd = miss.h.id; if (bad(miss.h)) sub = '<b>Small still counts. I’m with you.</b>'; }
  } else if (ann) {
    title = `${esc(ann.name)} is working`; l2 = ' ok" data-act="ww" role="button';
    sub = `${ann.to === 'sleep' ? 'You sleep better after it' : 'Your days go better'} · <span class="lav">See why ›</span>`;
  } else if ((d1 = day1())) {                            // "Read starts tonight." Tomorrow or later: no "1 left today" under it
    const plain = !S.tapped || wait; title = esc(d1.t); sub = n < tot && (d1.now || plain) ? left : '';
    // Too long for one line, or a name that has a time in it: "Starts tonight." and the whole name below.
    const cnt = sub && tail(` · ${sub.replace(/<[^>]+>/g, '')}`), nm = wholeName(d1.h, tail('x') ? 34 : 22), low = !cnt || (nm + cnt).length > 34 ? nm : /[\u0590-\u08ff]/.test(nm) ? `\u2068${nm}\u2069${cnt}` : nm + cnt;
    if (d1.own && !plain) sub = esc(low); alt = d1.own ? [] : [plain ? d1.short : [d1.short, low]];
  } else if (over.length && live().every(x => isDone(x) || notYet(x))) {      // their hours are over: "Tefillin’s back tomorrow.", and the day is finished
    const w = nextDay(over[0]), all = over.length > 1 && over.every(h => nextDay(h) === w), nm = startName(over[0]), names = over.map(h => h.name).join(' · '), end = n ? `${n} of ${tot + over.length}${tail(` · ${LOCK.dayOver}`)}` : LOCK.dayOver;
    title = esc(all ? LOCK.backAll(w) : LOCK.backOn(nm, w)); sub = wait || live().some(x => !isDone(x)) ? left : all && names.length <= 34 ? esc(names) : nm || all ? end : esc(wholeName(over[0], 34));
    if (!all && nm) alt = [[LOCK.backOn('', w), wholeName(over[0], 34)]];
  } else if (!tot && S.habits.some(skipped)) {
    title = 'Rest day'; sub = `Nothing due.${tail(' Enjoy it.')}`;
  } else if (!tot && linked() && S.habits.some(h => !h.check)) {      // linked: vacation, or nothing due today, in the gadget's own words
    const off = S.habits.every(h => h.check || h.paused); title = off ? (M?.now.vacation ? 'On vacation' : 'All paused') : 'Rest day'; sub = wait ? left : off ? `<b>Enjoy it.</b>${tail(' I’ll wait.')}` : `<b>Nothing due.</b>${tail(' Enjoy it.')}`;
  } else if (!tot) {
    title = 'Add a habit'; sub = `<b>Tap +</b>${tail(' · Marco’s waiting')}`;
  } else if (n === tot) {
    title = asleep() ? 'Zzz.' : 'All done'; sub = wait ? left : asleep() ? '<span class="dn">All done</span>' : `<b>${n} of ${tot}</b>${tail(' · Marco sleeps happy')}`;
  } else {
    // A bad day shrinks the ask for an open `by` habit; else the cue hour's line ("Lid at 8. First line, shut."); else his joke.
    // The joke is for a `do` habit, or a `by` / `no` habit with its own jokes before its time: never "Laptop shut by 8pm. Do
    // it." after the deadline (unknown is not failure, 2E). Else the all-quiet line. While any open habit is in a miss run
    // (3+ included: no new line, 2D), the kind voice: no roast.
    const open = live().filter(x => !x.check && !isDone(x)), m = mins(), c = cueNow(), rs = roughSay();
    const can = open.filter(x => !notYet(x, m)), h = can.find(x => hkind(x) === 'do' && F.didIt(x).length) || can.find(x => hkind(x) === 'do') || can.find(x => !generic(x) && (timeOf(x) == null || m < wrap(atOf(x))));
    if (rs?.small) { bd = rs.h.id; sub = '<b>Small still counts today</b>'; }
    if (!rs && c && deadline(c) && cueSay(c).length > 28) alt = [[`You have until ${atShort(atOf(c))}.`, clipName(c)]];      // a long name moves down
    title = rs ? esc(rs.t)
      : c ? esc(cueSay(c)) : open.length && !can.length ? (n ? 'Done for now' : 'Nothing due yet') : h ? esc(say(h, spicy() && !open.some(x => misses(x).n), todayKey())) : open.length ? esc(LOCK.quiet) : 'Almost there';
    sub = bd ? sub : wait || !S.tapped ? left : useful(rs ? rs.h ?? null : c || h || null) || left;
  }
  const tiles = shownHabits().map(h => {
    const ok = isDone(h, D);                                 // same look for every tile, the Feel check-in too (Ori, 2026-12-17)
    const rest = !ok && !dueToday(h), wc = weekCount(h);
    // Never a 0 (spec 2C): the time ("At 8pm") or the schedule until the week's first rep, then the count.
    // A `no` habit's time is its riskiest moment, not an appointment: it shows the schedule. "After dinner" shows as is.
    const at = hkind(h) === 'no' ? null : timeOf(h), when = h.cue && !/^\d/.test(h.cue) && at != null ? esc(h.cue) : at != null ? `At ${atText(at)}` : '';
    const line = h.paused ? 'Paused' : !ok && skipped(h) ? 'Skipped today' : rest && onBreak(h) ? 'On a break' : rest && !h.goal ? 'Rest day' : !ok && over.includes(h) ? cap(nextDay(h)) : !ok && hrs(h) === 'last' ? `Until ${atShort(windowOf(S, h).to)}`
      : wc ? (h.goal ? `<em>${wc}</em>/${h.goal} this week` : `<em>${wc}</em> this week`)
      : (at != null && nameTime(h.name) === at ? '' : when) || tileSched(h), fr = F.tile(h);   // the time is in the name: say it once (Ori, 2026-12-21); fr: a friend does it too, his letter and the score
    const hit = ok && said && just === h.id;
    return `<div class="tile${ok ? ' ok' : ''}${rest || over.includes(h) ? ' rest' : ''}${hit ? ' just' : ''}"${hit ? ` style="--ago:-${Date.now() - justAt}ms"` : ''} data-act="habit" data-id="${h.id}" role="button">
      <div class="ring" data-act="tick" data-id="${h.id}" role="button">${ok ? chk() : iconOf(h)}</div><b>${glue(esc(h.name))}</b><span>${fr?.line && !h.paused ? esc(fr.line) : line}</span>${fr ? `<div class="wths">${fr.letters.map((l, i) => `<em class="wth ${fr.marks[i]}">${esc(l)}</em>`).join('')}</div>` : ''}</div>`;
  }).join('');
  // Up to 3 to-dos between the habits and the buttons (Ori, 2026-12-17). 1-2 sit centred in the free space,
  // 3 start just under the habits. If the phone is too short for all of them, fitTodos() hides the last ones into "N more".
  const open = todosNow(), shown = open.slice(0, 3);
  const todo = shown.map((x, i) => `<div class="todo" data-act="all" data-id="${x.id}" role="button"><div class="bx" data-act="todo" data-id="${x.id}" role="checkbox" aria-checked="false" aria-label="${esc(x.name)}"></div><b>${esc(x.name)}</b>${ahead(x) ? `<span class="tm">${clock(x.at)}</span>` : ''}${i === shown.length - 1 && open.length > shown.length ? `<span class="more" data-act="all" role="button">${open.length - shown.length} more</span>` : ''}</div>`).join('');
  // Layout (Ori, 2026-12-17): Marco and his line on top, the habits right under them (room for 6),
  // then the next to-do (a small gap below the habits), free space, and the buttons for what Marco asks at the bottom.
  // "Add photo" stands in the place of the second line, which keeps its room. Something he asks waits behind his answer till then: without its second line it wouldn't be clear.
  const pill = offered(), under = `${sub}${now || l2 || !S.tapped || asleep() ? '' : checkPill()}`, tells = said || (pill && now ? offer.says : null), tellsKind = said ? saidKind : offer?.kind, held = pill && offer.room ? ` style="box-sizing:border-box;height:${offer.room}px;margin-bottom:-5px;padding:0;line-height:${offer.room - 5}px"` : ''; if (pill) alt = alt.map(a => (Array.isArray(a) ? a[0] : a));
  return `<div class="V3 lay-d${S.habits.length > 3 ? ' six' : ''}${S.habits.filter(h => !h.check).length > 6 ? ' nine' : ''}"><div class="wash" style="--mood:${ORB_DARK[mood()]};--top:#120B11"></div>
    <div class="top"><h1 class="serif">Marco</h1>${ranked() ? badgeBy(ranked(), 'Your') : ''}<a class="ib frd${S.ann && !S.ann.seen ? ' dot' : ''}" data-act="ww" role="button" aria-label="What’s working">${SPARK}</a><a class="ib${F.head() ? ' headf' : ''}${F.count() ? ' cts' : F.dot() ? ' dot' : ''}" data-act="friends" role="button" aria-label="Friends${F.count() ? `, ${F.count()} new` : ''}">${F.head() || DUO + F.counted()}</a><a class="ib" data-act="menu" role="button" aria-label="Settings">${GEAR}</a></div>
    <i class="g0"></i>${face((now?.type === 'friend' && !said && F.visitorOf(now.f)) || F.guest(!!now), now?.type === 'friend' && !said && F.smiles(now.f))}
    ${tells ? `<h2 class="serif said${tellsKind ? ' kind' : ''}"${held}>${esc(tells)}</h2>` : `<h2 class="serif"${held}${alt.length ? ` data-alt="${esc(JSON.stringify(alt))}"` : ''}${rev ? ' data-rev="1"' : ''}${bd ? ` data-act="bday" data-id="${bd}" role="button" aria-label="Change the bad-day step"` : ''}>${title}</h2>`}<div class="l2${l2}${pill ? ' add' : ''}">${pill ? `<i class="was" aria-hidden="true">${under}</i>${pill}` : under}</div>
    <div class="lbl"><h3>Habits</h3>${runLine()}<a class="ib s" data-act="log" role="button" aria-label="Add">${PLUS}</a></div>
    <div class="hab">${tiles}</div><div class="tz n${shown.length}" data-open="${open.length}">${todo}${shown.length < 3 && !ann ? worksCard() : ''}</div>
    <div class="next"><div class="acts">${acts}</div></div></div>`;
}

// ---------- sheets ----------
// Back goes back one step (Ori, 2026-12-17, the Bowerbird rule): every sheet adds one Back step, so the phone's Back
// returns to the sheet before it (Backup -> Settings), then closes it. Only from home does Back leave the app.
// A sheet redrawing itself (same title) is not a new step.
const shBack = []; let shSkip = 0, shAt = 0;      // shAt: when it came up. A second quick tap lands behind it while it still slides, and must not close it
const titleOf = s => (s.match(/<h3>(.*?)<\/h3>/) || [])[1];
function sheet(html) {
  const o = document.getElementById('sheet'), sh = o.querySelector('.sh');
  if (o.hidden) { o.classList.remove('cut'); shAt = performance.now(); shBack.length = 0; history.pushState({ sheet: 1, pg: layers.length }, ''); }
  else if (titleOf(sh.innerHTML) !== titleOf(html)) { shBack.push(sh.innerHTML); history.pushState({ sheet: 1, pg: layers.length }, ''); }
  sh.innerHTML = html; o.hidden = false;
}
// Marco's reply ended while a sheet was up: home comes back whole as the sheet goes, never a tip's buttons under an old reply.
const afterReply = () => { if (!said && app.querySelector('.V3 h2.said')) render(); };
const closeSheet = () => {
  editing?.();
  const o = document.getElementById('sheet'); if (o.hidden) return;
  o.hidden = true; const n = shBack.length + 1; shBack.length = 0;
  shSkip++; history.go(-n);   // take our steps back off (one popstate for the whole jump)
  afterReply();
};
addEventListener('popstate', e => {
  if (shSkip) { shSkip--; return; }
  const o = document.getElementById('sheet'); if (o.hidden) return;
  if (listUp()) { editing?.(); half = document.getElementById('nm').value; }
  if (shBack.length) o.querySelector('.sh').innerHTML = shBack.pop(); else { o.classList.toggle('cut', !!e.hasUAVisualTransition); o.hidden = true; afterReply(); }      // cut: an iPhone's own swipe slid it away already
});
const picks = k => ASK[k].o.map(([e, w], i) =>
  `<div class="pick3" data-act="ans" data-k="${k}" data-v="${k === 'gut' ? (i === 0 ? 1 : 0) : i + 1}" role="button"><span>${e}</span>${w}</div>`).join('');
// Already answered: that button is lit; tap another to change it, tap it again to clear it (Ori, 2026-12-17).
const askSheet = k => { const v = S.days[rk(k)]?.[k];
  sheet(`<h3>${ASK[k].t}</h3><div class="acts">${picks(k).replace(v != null && k !== 'gut' ? `data-v="${v}" role="button"` : '\0', `data-v="${v}" role="button" aria-pressed="true"`)}</div><div class="lnk" data-act="close" role="button">Close</div>`); };
// One question at a time everywhere (Ori, 2026-12-21): the Feel tile and Check in ask what's due, sleep until 6pm, then today.
function feelSheet() { askSheet(lateN() || day().day != null || mins() >= EVE ? 'day' : 'sleep'); }
// Step 2 in the Feel card, right after a Rough or Meh answer (Ori, 2026-12-17).
const gutStep = () => { const [e, w] = ASK.day.o[rated() - 1];
  sheet(`<div class="gstep"><span>${e} ${w}, saved</span><i>Step 2 of 2</i></div><h3>Gut part of it?</h3><div class="acts">${picks('gut')}</div><div class="lnk" data-act="gutskip" role="button">Skip</div>`); };
// Full pages and the habit card, as in the Marco app (habit.js). One layer; Back steps through it.
// Bowerbird's rules (2026-12-17): each page or card is its own layer with its own history step; home stays in the
// DOM underneath and is never redrawn on Back (only if something changed); a layer animates in once, and out at once.
const layers = []; let pg = null, homeKey = '', invited = false;      // invited: a page right at the start, over a home nobody has seen yet: it stands at once
function page(html, cls = 'pg', push = true) {
  if (!push && pg) { pg.classList.add('still'); pg.innerHTML = html; fitPage(); return; }   // redraw in place: no second slide-in (Ori's video, 2026-12-18)
  if (!layers.length) homeKey = JSON.stringify(S);
  const el = document.createElement('div'); el.className = cls + (invited ? ' now in' : ' in'); el.innerHTML = html;
  document.body.appendChild(el); layers.push(el); pg = el; fitPage();
  history.pushState({ pg: layers.length }, '');
  document.documentElement.classList.add('lock');
}
// One close at a time: a second tap (Save twice, Back + X) does nothing until the first close lands, so nothing runs
// twice and we never step back out of the app. If the browser drops the Back step, the layers close anyway.
// Closing starts on the tap itself: the layers leave at once, then ONE history.go(-n) catches history up (Bowerbird).
// While that step is in flight, extra taps are ignored (no double Save/Delete, never stepping out of the app).
let closing = false, closeT;
function closePage(all = false) {                         // true = all of them, a number = that many
  if (!layers.length || closing) return;
  const n = all === true ? layers.length : Math.min(layers.length, all || 1);
  settle(layers.length - n); closing = true;
  history.go(-n);
  clearTimeout(closeT); closeT = setTimeout(() => { closing = false; }, 500);   // if the step never arrives, unlock anyway
}
function dropLayer(el, cut) {
  if (cut) return el.remove();      // the phone slid it away itself (swipe from the edge)
  el.classList.remove('in'); el.classList.add('out');
  setTimeout(() => el.remove(), 200);
}
function settle(keep, cut) {
  while (layers.length > keep) dropLayer(layers.pop(), cut);
  pg = layers[layers.length - 1] || null;
  if (!pg) { document.documentElement.classList.remove('lock'); if (JSON.stringify(S) !== homeKey) render(); }
}
// Every history step carries the page depth under it ({pg: n}), so Back from a sheet or chat never drops the pages below.
addEventListener('popstate', e => {
  if (closing) { closing = false; clearTimeout(closeT); return; }          // our own step: the layers already match
  if (layers.length) settle(Math.min(history.state?.pg ?? 0, layers.length), e.hasUAVisualTransition);
});
window.soloDepth = () => layers.length;
// Restored by Android at an old depth with nothing open: start clean, so the first Back isn't a dead press.
if (history.state && (history.state.pg || history.state.sheet || history.state.chat || history.state.works)) history.replaceState(null, '');
const cantTx = h => { const w = cant(h); return w && !(day().done[h.id]) ? { rest: 'Rest day', paused: 'Paused', goal: `${weekCount(h)}/${h.goal} this week` }[w] || '' : ''; };
const hrsTx = h => (h.hours ? hoursToday(h.hours, windowOf(S, h)) : '');
const openCard = (h, pick, again, late, month) => page(cardHtml(h, S, dayNow(), { pick, late: late ? lateAt(h) : null, month, who: F.cardRow(h), pic: isDone(h) ? F.photoPill(h) : '', can: k => !cant(h, k), no: cantTx(h) }), 'ov', !again);
const afterSheet = go => { if (!document.getElementById('sheet').hidden) { addEventListener('popstate', () => setTimeout(go, 30), { once: true }); closeSheet(); } else go(); };
// What's working: proven links from brain.js, worked out again when a new day starts, or when a past day or a habit changes.
// Of today only the sleep answer counts (it belongs to yesterday's habits). Working it out takes a moment, so a tick must not wait for it.
let I = null, Ik = '';
// A snag in the pattern brain never breaks a screen (spec 5d rule 4): an empty answer, brainErr = the day, the alert.
function getI() {
  const k = todayKey() + JSON.stringify([{ ...S.days, [todayKey()]: S.days[todayKey()]?.sleep ?? 0 }, S.habits.map(h => [h.id, h.name, h.kind, h.days, h.goal, h.paused, h.startedAt, h.check])]);
  if (k !== Ik) {
    Ik = k;
    try { I = insights(S); if (S.health?.brainErr) delete S.health.brainErr; }
    catch { I = { habits: [], chain: null, days: 0, err: 1 }; HS().brainErr = todayKey(); }
  }
  return I;
}
const announcing = () => (S.ann && !S.ann.seen && S.ann.day === todayKey() ? S.ann : null);
// A habit newly proven to help: Marco says it once on home that day, and the ✦ gets a dot until you look.
function checkNew() {
  const good = getI().habits.filter(h => h.good), fresh = good.find(h => !S.known.includes(h.id));
  if (!fresh) return;
  S.known = [...new Set([...S.known, ...good.map(h => h.id)])];
  S.ann = { id: fresh.id, name: fresh.name, to: fresh.to, day: todayKey(), seen: false };
  save(); if (document.getElementById('sheet').hidden) render();
}
function showWorks() {
  if (S.ann) S.ann.seen = true; save(); render();
  const go = () => openWorks({ ticked: id => !!S.days[todayKey()]?.done?.[id], I: getI(), icon: id => iconOf(S.habits.find(h => h.id === id) || { name: '?' }), onClose: () => render() });
  if (!document.getElementById('sheet').hidden) { addEventListener('popstate', () => setTimeout(go, 30), { once: true }); closeSheet(); } else go();
}
const fmt = m => { const h = Math.floor(m / 60), h12 = h % 12 || 12; return `${h12}${m % 60 ? ':' + pad(m % 60) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const timeSel = (k, from, to, at = S.nudge[k], no = [], more = '') => {
  let o = '';
  for (let m = from; m <= to; m += 30) if (!no.includes(m)) o += `<option value="${m}"${at === m ? ' selected' : ''}>${fmt(m)}</option>`;
  return `<select data-time="${k}">${o}${more}</select>`;
};
// Every open habit has a message of its own (each.ts). These are the reminders he makes on top: up to 3, [number, minute]. 1 PM as the only one was never his choice, so it is none.
// Kept as S.nudge.rem only when there are more than the first one; S.nudge.mid is
// (told to Marco, the third thing in it: { t: own words, d: weekdays, h: one habit }); S.nudge.mid is always the earliest, all that a cloud or an app from before knows. The number stays with its reminder, so a new time never repeats today's.
const REM = { from: 480, to: 1290, max: 3 }, MID = 780, rems = () => S.nudge.rem ?? (S.nudge.mid === MID ? [] : [[1, S.nudge.mid]]);
function setRems(l) {
  S.nudge.mid = l.length ? Math.min(...l.map(r => r[1])) : MID; if (!l.length || (l.length === 1 && l[0][0] === 1 && !l[0][2] && l[0][1] !== MID)) delete S.nudge.rem; else S.nudge.rem = l;
}
const remNew = l => { let n = Math.max(1, ...l.map(r => r[0])); do n = n % 9 + 1; while (l.some(r => r[0] === n) || n === 1); return n; };
function remAdd() {
  const l = rems(), T = l.map(r => r[1]), free = m => !T.includes(m) && m !== S.nudge.wake && m !== S.nudge.eve, all = Array.from({ length: 28 }, (_, i) => REM.from + i * 30);
  const at = [1020, 1140, 780, 960, 600].find(m => free(m) && T.every(t => Math.abs(t - m) >= 120)) ?? all.find(free); if (l.length < REM.max) setRems([...l, [remNew(l), at]]);
}
// A list of times from the chat: what is there already keeps its number, a changed one too, the rest are new.
function remSet(T) {
  T = [...new Set(T)].sort((a, b) => a - b); const l = rems(), old = l.filter(r => !T.includes(r[1])); let out = l.filter(r => T.includes(r[1])).map(r => [...r]);
  for (const t of T) if (!out.some(r => r[1] === t)) { const o = old.length && T.length <= l.length ? old.shift() : null; out.push(o ? [o[0], t, ...o.slice(2)] : [remNew([...l, ...out]), t]); } setRems(out);
}
const remHabit = o => S.habits.find(h => h.id === o?.h), remName = o => o?.t || (remHabit(o) ? `${startName(remHabit(o)) || remHabit(o).name} reminder` : 'Habit reminder');
const timesBox = () => { const l = rems(), T = l.map(r => r[1]); return `<div class="times"><label><span>😴</span>How’d you sleep?${timeSel('wake', 360, 660)}</label>${
  l.map(([n, m, o], i) => `<label><span>💪</span><b class="rn"><em>${esc(remName(o))}</em>${o?.d ? `<i class="soft">${esc(scheduleText({ days: o.d }))}</i>` : ''}</b>${timeSel(i ? `rem${n}` : 'mid', REM.from, REM.to, m, T.filter(t => t !== m), '<option value="x">Remove</option>').replace('<select', `<select data-rem="${n}"`)}</label>`).join('')}${
  l.length < REM.max ? '<div class="radd" data-act="remadd" role="button">+ Add a reminder</div>' : ''}<label><span>🌙</span>How did your day go?${timeSel('eve', 1080, 1290)}</label></div>`; };
const mostDay = () => `One per habit${F.myName() ? ', plus friends' : ''}`;      // one switch for his reminders and what friends do
function remDraw(n) {                                              // in place: the rows stay where they are, by time again when Settings opens
  const box = document.querySelector('#sheet .times'); if (!box) return; box.outerHTML = timesBox();
  if (n) document.querySelector(`#sheet [data-rem="${n}"]`)?.focus({ preventScroll: true });
}
function settings() {
  S.nudge.rem?.sort((a, b) => a[1] - b[1]);
  const cloud = N.cloudReady() && N.pushOk();
  sheet(`<h3>Settings</h3>
    <div class="set"><b>Marco’s jokes</b><div class="seg"><span class="${S.spicy ? 'on' : ''}" data-act="voice" data-v="1" role="button">Spicy</span><span class="${S.spicy ? '' : 'on'}" data-act="voice" data-v="0" role="button">Nice</span></div></div>
    <div class="set"><b>Notifications<i class="sub soft">${mostDay()}</i></b>${cloud
      ? `<div class="seg"><span class="${S.nudge.on ? 'on' : ''}" data-act="nudge" data-v="1" role="button">On</span><span class="${S.nudge.on ? '' : 'on'}" data-act="nudge" data-v="0" role="button">Off</span></div>`
      : `<span class="soft">${N.cloudReady() && P.place() ? 'Home screen first' : 'Coming soon'}</span>`}</div>${note ? `<div class="note soft">${esc(note)}</div>` : ''}
    ${cloud && S.nudge.on ? timesBox() : ''}
    
    ${P.place() ? '<div class="set" data-act="install" role="button"><b>Home screen<i class="sub soft">Opens like an app</i></b><span class="go">Add me</span></div>' : ''}
    ${LINK ? `<div class="set" data-act="gadget" role="button"><b>Desk Marco<i class="sub soft">${gadgetLine()}</i></b><span class="go">${linked() ? 'Open' : 'Link'}</span></div>` : ''}
    ${KEYS.get() || noKey() ? `<div class="set" data-act="ckey" role="button"><b>Chat<i class="sub soft">${keyLine()}</i></b><span class="go">${KEYS.get() ? 'Change' : 'Add key'}</span></div>` : ''}
    <div class="set" data-act="looks" role="button"><b>Your Marco<i class="sub soft">${lookName(S.look)}</i></b><span class="go">Change</span></div>
    ${inApp && S.habits.some(h => !h.check && !h.paused) ? '<div class="set" data-act="places" role="button"><b>Place reminders<i class="sub soft">I ask when you arrive</i></b><span class="go">Set</span></div>' : ''}
    ${F.hasLink() ? '<div class="set" data-act="frmyqr" role="button"><b>My QR code<i class="sub soft">Friends scan it to add you</i></b><span class="go">Show</span></div>' : ''}
    ${F.myName() ? `<div class="set" data-act="frme" role="button"><b>Friends<i class="sub soft">Name, rules, delete</i></b><span class="go">Open</span></div>` : ''}
    ${accRow()}
    <div class="lnk" data-act="close" role="button">Close</div>`);
}
// ---------- his own Claude key (Settings > Chat; not where Ori's key pays) ----------
const keyLine = () => (!KEYS.get() ? 'Needs a Claude key' : { nocredit: 'Key is out of credit', badkey: 'Key stopped working', scope: 'Key needs one workspace' }[S.chatErr?.e] ?? `Your key ends in ${KEYS.get().slice(-4)}`);
const keySheet = (note = '') => sheet(`<h3>Chat with Marco</h3><div class="soft bk-note ks-n">${note ? esc(note) : 'You pay Claude, about 1¢ a message.'}</div>
  ${KEYS.get() && !S.chatErr ? '' : '<ol class="ks"><li><span>Sign in at <a class="klink" href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noopener">platform.claude.com</a></span></li><li>Add some credit</li><li>Create a key and paste it here</li></ol>'}
  <form data-form="ckey" class="bk-in"><input id="ck" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="sk-ant-…"><button class="lt" type="submit">Save</button></form>
  ${KEYS.get() ? '<div class="lnk" data-act="ckeyno" role="button">Remove key</div>' : ''}<div class="lnk" data-act="close" role="button">Close</div>`);
async function newKey(v) {                                // one tiny message proves it before it's kept; a key with no credit is right, so it's kept too
  const k = KEYS.find(v); if (!k) return keySheet('A Claude key starts with sk-ant-.');
  keySheet('Trying it…'); const r = await KEYS.check(k, S.secret, CLOUD.key);
  if (!r.error || r.error === 'nocredit') { KEYS.set(k); if (r.error) S.chatErr = { at: Date.now(), e: r.error }; else delete S.chatErr; save(); render(); }
  if (!r.error) { closeSheet(); toast('It works. Come talk to me!'); return render(); }
  if (document.getElementById('sheet').hidden || !document.getElementById('ck')) return;   // the sheet was closed meanwhile
  keySheet({ nocredit: 'Key saved. It has no credit yet.', badkey: 'Claude says that key doesn’t work.', scope: 'Make the key for one workspace.', net: 'No connection. Try again.', busy: 'Too many tries. Wait a minute.', limit: 'Too many tries. Try tomorrow.' }[r.error] ?? (r.why ? `Claude says: ${r.why}` : 'Couldn’t try it. Try again.'));
}
// ---------- the gadget (Settings > Desk Marco; "Your Marco" is what he wears) ----------
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${Math.max(1, m)} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
const gadgetLine = () => { if (!linked()) return S.link ? 'Link is gone. Link him again' : 'Not linked'; const G = M?.now; if (!G?.known) return 'Looking for him…';
  return G.online ? `Online${G.bat ? ` · ${G.bat.pct}%${G.bat.charging ? ', charging' : ''}` : ''}` : `Offline for ${ago(G.seen)}`; };
// A change that hasn't reached Marco for a while says why, on home's yellow line.
function waiting() {
  if (!linked() || !M || !S.link.out.length || Date.now() - Math.min(...S.link.out.map(o => o.at)) < 8000) return '';
  return navigator.onLine === false ? 'No internet, will send' : M.now.known && !M.now.online ? 'Marco’s offline, will send' : '';
}
const HALF = (id, v) => { let o = ''; for (let m = 0; m < 1440; m += 30) o += `<option value="${m}"${m === v ? ' selected' : ''}>${fmt(m)}</option>`; if (v % 30) o += `<option value="${v}" selected>${fmt(v)}</option>`; return `<select data-g="${id}">${o}</select>`; };
function gadget({ note = '', code = '', vac = null } = {}) {
  if (!linked()) return void sheet(`<h3>Desk Marco</h3><div class="soft bk-note">${esc(note || 'Get a code on marco.local, or from a phone that’s already linked.')}</div>
    <form data-form="gcode" class="bk-in"><input id="gc" inputmode="numeric" maxlength="7" autocomplete="one-time-code" placeholder="6-digit code"><button class="lt" type="submit">Link</button></form>
    <div class="lnk" data-act="close" role="button">Close</div>`);
  const G = M?.now ?? {}, s = G.screen ?? { bright: 70, bed: 1380, wake: 420 }, v = vac ?? G.vacation, z = M?.phoneZone(), diff = z && S.link.tz && z !== S.link.tz;
  sheet(`<h3>Desk Marco</h3><div class="soft bk-note">${esc(note || gadgetLine())}</div>
    <div class="set"><b>Brightness</b><input type="range" data-g="bright" min="10" max="100" value="${s.bright}" aria-label="Marco’s brightness"></div>
    <div class="set"><b>Sleeps</b><div class="gt">${HALF('bed', s.bed)}<i>to</i>${HALF('wake', s.wake)}</div></div>
    <div class="set"><b>Vacation<i class="sub soft">Pauses every habit</i></b><div class="seg"><span class="${v ? 'on' : ''}" data-act="gvac" data-v="1" role="button">On</span><span class="${v ? '' : 'on'}" data-act="gvac" data-v="0" role="button">Off</span></div></div>
    ${diff ? `<div class="set" data-act="gzone" role="button"><b>Phone is on ${esc(z.split('/').pop().replace(/_/g, ' '))} time<i class="sub soft">Marco isn’t</i></b><span class="go">Use it</span></div>` : ''}
    <div class="set" data-act="ginv" role="button"><b>Link another phone${code ? `<i class="sub">Type ${esc(code)} on it</i>` : ''}</b><span class="go">${code ? '' : 'Get a code'}</span></div>
    <div class="set" data-act="gdemo" role="button"><b>Show his moods</b><span class="go">Play</span></div>
    <div class="lnk" data-act="close" role="button">Close</div>`);
}
async function gcode(v) {
  const c = String(v).replace(/\D/g, ''); if (c.length !== 6) return gadget({ note: 'The code has 6 numbers.' });
  gadget({ note: 'Linking…' });
  try { await marcoUp(); if (await M.pair(c)) { closeSheet(); toast('Linked. Hi, Marco!'); render(); } else gadget({ note: 'That code isn’t right, or it ran out.' }); }
  catch (e) { gadget({ note: /too many/i.test(e?.message) ? 'Too many tries. Wait 10 minutes.' : 'No connection. Try again.' }); }
}
// marco.js is loaded only when it's needed, and a failure never stops Solo.
const HANDS = { get S() { return S; }, today: () => todayKey(),
  update(fn) { reread(); weeks(); fn(S); if (S.link) tidyDays(); if (JSON.stringify(S) !== lastRaw) persist(); },
  changed() { zone(); save(); if (!layers.length && document.getElementById('sheet').hidden) render(); },
  linked() { zone(); delete S.link.off; S.seen = todayKey(); save(); if (S.nudge.on || window.Notification?.permission === 'granted') M.oldReminders().then(had => { if (S.nudge.on || had) nudge(true, 'auto'); }); if (document.getElementById('sheet').hidden) render(); },
  gone() { if (!S.link) return; if (S.link.draft) { for (const h of S.habits) { delete h.mid; } delete S.link; } else S.link.off = 1; zone(); save(); render(); },
  say: t => toast(t, true), paused: h => resumed(h) };
const tidyDays = () => { for (const D of Object.values(S.days)) { D.done ??= {}; D.skip ??= []; } };
let loading = null;
const marcoUp = () => (loading ??= import('./marco.js').then(async m => { M = m; const was = linked(); await m.start(HANDS);
  if (was && S.nudge.on) m.oldReminders().then(had => { if (had) nudge(true, 'auto'); });   // he went back to the old app and turned its reminders on: now ours again, never both
}).catch(e => { console.warn('Marco link', e); loading = null; if (!M) throw e; }));
// This phone is linked, or was linked by the old Marco app. If marco.js itself couldn't load (no internet on a first open), a
// signal that's back, the next minute and the next return try again.
const hasMarco = () => LINK && !!(S.link || localStorage.getItem('marco-auth')), upAgain = () => (!M && hasMarco() ? marcoUp().catch(() => {}) : null);
addEventListener('online', upAgain);
if (B.lastBackup()) B.schedule(S, CLOUD.key);      // what didn't get out last time goes now; nothing new = nothing is sent
const backedUp = () => { if (B.newer(S.bk)) return 'Not saved. Your other phone is newer'; const t = B.lastBackup(); if (!t) return 'Not yet'; const m = Math.round((Date.now() - t) / 6e4);
  return m < 2 ? 'Saved just now' : m < 60 ? `Saved ${m} min ago` : m < 1440 ? `Saved ${Math.round(m / 60)} h ago` : `Saved ${Math.round(m / 1440)} days ago`; };
// Backup: the code unlocks your data on any phone. Restore replaces what's on this phone (asks first).
const backupSheet = (msg = '') => sheet(`<h3>Backup</h3><div class="bk-code">${S.bk}</div>
  <div class="soft bk-note">${msg ? esc(msg) : (ACC && backedUp() !== 'Not yet' ? backedUp() + '<br>' : '') + 'Type it on a new phone to get it all back.'}</div>
  <div class="acts"><div class="pri" data-act="bkcopy" role="button">Copy code</div></div>
  <form data-form="restore" class="bk-in"><input id="bkc" maxlength="24" autocomplete="off" autocapitalize="characters" placeholder="Restore from a code"><button class="lt" data-act="save" type="submit">Restore</button></form>
  ${ACC && (S.bks?.length || kept().length) ? '<div class="lnk lav" data-act="bkold" role="button">Get your other progress back</div>' : ''}<div class="lnk" data-act="close" role="button">Close</div>`);
// ---------- accounts (account.js, loaded only when it's needed; design/solo/account/BUILD.md) ----------
// Beside S, on this phone only: { name, in: signed in, over: signed out (1: by itself, 2: he did it; the name stays), tell: a new account, he wasn't shown the backup code yet, todo: signed in, but the account wasn't reached yet, look: when the account was last asked, other: it has another backup code than this phone,
// hi: everything just came back (2: the other phone's), del: "Delete account" was sent and never answered,
// no: he was offered it here, whatever an older backup says }.
// In S: acNo = he was offered it once (goes along to a new phone), bks = the backup codes of the progress he didn't pick.
// kept() = the last two states another one took the place of, only on this phone: what he ticked here and nowhere else is never just gone.
const ACC = ACCOUNTS !== 'off' && !!FN_ACCOUNT, ACK = 'solo-account';
const acc = () => { try { return (ACC && JSON.parse(localStorage.getItem(ACK))) || {}; } catch { return {}; } };
const accKeep = o => { try { localStorage.setItem(ACK, JSON.stringify({ ...acc(), ...o })); } catch {} };
const kept = () => { try { return JSON.parse(localStorage.getItem('solo-kept')) || []; } catch { return []; } };
const keepCopy = (state = S, at = new Date().toISOString(), not = null) => { const l = [...kept().filter(x => x.id !== not), { id: uid(), at, state }]; for (const n of [2, 1]) try { return localStorage.setItem('solo-kept', JSON.stringify(l.slice(-n))); } catch {} };
let accM = null, accLater = '';
const accUp = () => (accM ??= import('./account.js').then(m => { m.init(ACH); return m; }).catch(e => { accM = null; throw e; }));
const accAsk = () => { if (!ACC) return null; if (B.newer(S.bk)) return 'newer'; return acc().other && accLater !== SES ? 'which' : null; };
const helloUp = () => !!pg?.querySelector('.hello'), sheetUp = () => !document.getElementById('sheet').hidden;
// Every sheet before this one goes, also from the phone's Back: signed in, nobody goes back to a used code.
function onlySheet(html) {
  if (!sheetUp()) return sheet(html); const n = shBack.length; shBack.length = 0; document.querySelector('#sheet .sh').innerHTML = html; if (n) { shSkip++; history.go(-n); }
}
// A backup takes this phone's place. The phone keeps its own secret, its reminders and its link to a desk Marco; the codes of other progress
// that were here are kept, and what was on it: in its own box, or else as a copy on this phone. copy: the state is that kept copy.
async function putBack(state, at, copy = null, hi = 1) {
  if (ACC) {
    if (copy) state = { ...state, bk: S.bk }; const own = !isNew(), two = state.bk !== S.bk;      // a kept copy goes on under this phone's code
    const safe = own && two && await Promise.race([B.push(S, CLOUD.key).catch(() => false), new Promise(r => setTimeout(r, 3000))]); if (own && !safe) keepCopy(S, undefined, copy);
    const bks = [...new Set([...(state.bks ?? []), ...(S.bks ?? []), ...(own ? [S.bk] : [])])].filter(c => c !== state.bk).slice(-5); state = { ...state, ...(bks.length ? { bks } : {}) }; ownLink(state);
    if (state.nudge?.on && !S.nudge.on) Object.assign(state, { hello: state.hello ?? todayKey(), bugged: S.bugged, bugDay: S.bugDay });      // reminders were on there and are off here: he may ask once more, unless he got his answer here
    B.stop();
  }
  await F.restored(state); localStorage.setItem(KEY, JSON.stringify({ ...state, secret: S.secret, nudge: { ...state.nudge, on: S.nudge.on }, health: undefined }));
  for (const k of ['solo-backup-at', 'solo-backup-sig', 'solo-backup-fail']) localStorage.removeItem(k); if (ACC) { B.saw(state.bk, at); accKeep({ look: 0, other: undefined, hi }); } location.reload();
}
// The link belongs to the phone: a backup from a phone without one says "off", and the changes for Marco that wait here still have to go. The
// habits and what they agreed on with Marco stay a pair, from the backup; Marco's own state puts the rest right (merge). Another Marco's: link anew.
function ownLink(state) {
  let me; try { me = LINK && localStorage.getItem('marco-auth'); } catch {} if (!me || !S.link || S.link.draft || !state.link) return;
  if (state.link.dev === S.link.dev) { state.link = { ...state.link, tz: S.link.tz, out: S.link.out, off: S.link.off }; return; }
  delete state.link; state.habits = state.habits.map(({ mid, solo, ...h }) => h);
}
const ACH = { get S() { return S; }, acc, keep: accKeep, save, persist, render, sheet, onlySheet, closeSheet, toast, isNew: () => isNew(), putBack, kept, keepCopy, ask: r => { restoring = r; askRestore(); }, find: c => findBackup(c), found: () => (isNew() && !S.fr?.key ? putBack(restoring.state, restoring.at) : askRestore('close')), copy: t => copy(t), sheetUp, saved: () => savedTx(),
  free: () => !sheetUp() && (!layers.length || (layers.length === 1 && helloUp())), hello: () => { if (helloUp()) page(helloHtml(P.greeting(), helloAcc()), 'pg', false); } };
const helloAcc = () => { const A = acc(); return !ACC ? '' : !A.in ? 'in' : A.todo ? 'todo' : 'ok'; };      // todo: signed in, but nothing came back or was stored yet: it opens again
const savedTx = () => (B.lastBackup() ? backedUp().toLowerCase() : 'not saved yet');
function accRow() {
  const row = (act, name, sub, go) => `<div class="set" data-act="${act}" role="button"><b>${name}<i class="sub soft">${sub}</i></b><span class="go">${go}</span></div>`, A = acc();
  if (!ACC) return row('backup', 'Backup', backedUp(), 'Your code');
  if (!A.in) return row('acset', 'Account', A.over ? (A.over === 2 ? 'You’re signed out' : 'You were signed out') : 'Keep your progress safe', A.over ? 'Sign in' : 'Create');
  if (A.other) return row('acwhich', 'Account', 'Your account has other progress', 'Pick one'); if (A.todo) return row('acretry', 'Account', 'Not saved yet', 'Finish'); if (B.newer(S.bk)) return row('acnewer', 'Account', backedUp(), 'Pick one');
  return row('acopen', 'Account', `<span class="acl"><span>${esc(A.name)}</span>, ${savedTx()}</span>`, 'Open');
}
function accAct(a, el) {
  if (!ACC || (el.closest('.next') && itemUnseen())) return; if (a === 'aclater') { accLater = SES; return render(); }
  accUp().then(m => m.act(a, el)).catch(() => sheet('<h3>Sign in</h3><div class="soft acs">No connection. Try again.</div><div class="lnk" data-act="close" role="button">Close</div>'));
}
// Does the account still have this phone's code? The other phone may have picked other progress. At most every 3 hours.
function accLook(every = 3 * 3600e3) {
  const A = acc(); if (!A.in || navigator.onLine === false || (!A.todo && !A.del && A.chat !== undefined && Math.abs(Date.now() - (A.look || 0)) < every)) return;
  accUp().then(m => m.settle({ quiet: true }).then(() => { if (clear()) { render(); m.tell(); } redraw(); })).catch(() => {});
}
// Offered once ever: ticks on 3 days, nothing else asked or open, online. Shown = offered: closing it is a no.
const accOffer = () => setTimeout(() => { const A = acc(); if (!ACC || A.in || A.over || A.no || S.acNo || !S.tapped || said || inst || instSoon || navigator.onLine === false || !clear() || closing || queue().length) return;
  if (Object.values(S.days).filter(D => Object.keys(D?.done ?? {}).length).length < 3) return; accUp().then(m => { if (!clear() || said) return; S.acNo = 1; persist(); accKeep({ no: 1 }); m.offer(); }).catch(() => {}); }, 1500);
// Each open and return.
function accStart(first = false) {
  if (!ACC) return; const A = acc();
  if (first && A.hi) { accKeep({ hi: undefined }); toast(A.hi === 2 ? 'Now the same as your other phone.' : 'It’s all back.'); render(); }
  accLook(); accOffer();
}
if (ACC) { B.holds(async () => { if (!acc().del) return false; if (navigator.onLine !== false) await accUp().then(m => m.settle({ quiet: true })).catch(() => {}); return !!acc().del; });
  B.told(() => { if (clear()) render(); else homeKey = ''; }); addEventListener('online', () => accLook()); }
// ---------- Marco on the home screen (install.js) ----------
// Closing it any way (Not now, Back) counts as an answer; opening the page again without one shows it again.
let inst = null;                                         // { at, bring, save, note }: what the open page shows
const instPage = (o, anew = false, cls = 'pg') => { inst = o; page(P.installHtml(o.at, o), cls, anew); };
const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };      // "Copied" is only ever said after it worked
function showInstall() {
  const at = P.place(); if (!at) return;
  const bring = at === 'ios' && !isNew(); instPage({ at, bring }, true);
  addEventListener('popstate', () => { inst = null; P.notNow(); if (isNew()) setTimeout(showHello, 30); else render(); }, { once: true });
  if (bring) saveFirst();
}
// The same page from a friend's invite. friend = { code, by }: before the yes (an iPhone, a browser inside another app: the invite goes
// along; on an iPhone it takes the place of the invite without moving in), without = after it (Android: nothing gets lost there).
// then = when it's closed. Answers whether it is shown.
function friendHome(friend, then) {
  if (friend ? !P.inviteFirst(isNew()) : !P.askLater()) return false; instPage({ at: P.place(), friend, joined: !friend }, true, friend ? 'pg now' : 'pg');
  addEventListener('popstate', () => { inst = null; P.notNow(); if (then) setTimeout(then, 60); }, { once: true }); return true;
}
// The code is only handed out once there's something behind it. Saved before the tap: Safari copies only right on a tap.
async function saveFirst() {
  const o = inst; let save = 'ok'; instPage({ ...o, save: 'wait', note: '' }); const mine = inst;
  try { if (!await B.push(S, CLOUD.key, true)) save = 'fail'; } catch { save = 'fail'; }
  if (inst === mine) instPage({ ...o, save, note: save === 'ok' ? '' : 'Couldn’t save them. Try again.' });
}
const instShut = () => { inst = null; closePage(); };        // at once: nothing still on its way may bring it back
const instSay = (note, link = '') => { if (inst) instPage({ ...inst, note, link }); };
const clear = () => !layers.length && document.getElementById('sheet').hidden && !document.hidden && !document.querySelector('body > .chat, body > .wk');
let instSoon = false;                                    // the offer is on its way: his other question waits for it
const offerInstall = () => { if (linked() || !P.askLater()) return; instSoon = true;
  setTimeout(() => { instSoon = false; if (!clear()) return; if (P.askLater()) showInstall(); else render(); }, 3200); };   // after his cheer

// ---------- someone new (hello.js): hi, one habit, and after its first tick: may he remind? ----------
// S.hello = the day he said hi. S.bugged = the answer ('yes' / 'no'); without one he asks on two days, then lets it go.
const isNew = () => L.untouched(S) && !S.tapped;           // nothing of his own here, and nothing ever ticked
const hi = () => { S.habits = S.habits.filter(h => h.check); S.hello ??= todayKey(); };      // the old starter habits, never touched, make room
function showHello() {
  hi(); save(); render();
  page(helloHtml(P.greeting(), helloAcc()), 'pg');
}
const bugAsk = () => !!S.hello && S.tapped && !S.bugged && !S.nudge.on && !linked() && !said && !inst && !instSoon
  && N.cloudReady() && N.pushOk() && Notification.permission !== 'denied' && (!S.bugDay || daysFrom(S.bugDay, todayKey()) < 2);
let bugging = false;
async function bugYes() {
  if (bugging) return; bugging = true; const ok = await nudge(true, 'ask'), perm = Notification.permission; bugging = false;
  if (ok || perm !== 'granted') S.bugged = ok ? 'yes' : 'no';                              // no internet: he may ask again
  save(); if (ok || perm !== 'default') toast(ok ? HELLO.deal : perm === 'denied' ? HELLO.blocked : HELLO.lost, !ok); render();   // 'default': the phone's question was closed = not now
}

let restoring = null;
async function restore(code) {
  if (LINK && /^\d{6}$/.test(code.replace(/\s/g, ''))) return gcode(code);                 // a desk Marco's code (6 numbers): the hello has one box for both
  if (!B.codeOk(code)) return backupSheet('That code doesn’t look right.');
  if (B.normCode(code) === S.bk) return backupSheet('That’s this phone’s own code.');
  backupSheet('Looking for it…'); const no = await findBackup(code); if (no) return backupSheet(no); askRestore();
}
// '' = found (restoring), else what went wrong.
async function findBackup(code) {
  try { restoring = await B.pull(code, CLOUD.key); return ''; }
  catch (e) { return e.message === 'none' ? 'No backup for that code.' : e.message === 'bad' ? 'Couldn’t open that backup.' : 'No connection. Try again.'; }
}
function askRestore(cancel = 'backup') {
  const n = Object.keys(restoring.state.days || {}).length, m = (restoring.state.habits || []).filter(h => !h.check).length;
  sheet(`<h3>Replace this phone’s data?</h3><div class="soft bk-note">${n} day${n === 1 ? '' : 's'} of history, ${m} habit${m === 1 ? '' : 's'}. What’s on this phone now is replaced.${F.on() && S.fr?.key ? ' Your friends here go too.' : ''}</div>
    <div class="acts"><div class="pri" data-act="bkyes" role="button">Replace</div></div><div class="lnk" data-act="${cancel}" role="button">Cancel</div>`);
}
// Only the box ticks, here and on home: a tap beside it ticked one by accident (Ori, 2026-12-30). On home the rest of the row opens the list.
// The to-do list: one sheet, he adds, ticks, moves and deletes without leaving it. Only the rows scroll; the head and the add line stay.
// Today's come in his order, then the ones waiting for their day, then what he ticked today, crossed out, so one ticked by accident is still there
// (Ori, 2026-12-30): a tap on its box brings it back, tomorrow they are gone. What he ticks here stays in its place until the list closes. A tap on
// the words = edit them right there: every letter is kept as he types. New ones go to the end, as on paper. Hold = move (swipe left = delete); a screen reader and a keyboard
// get the same from the hidden buttons, Alt + up / down and Delete.
const tick = (t, yes = true) => { t.done = yes; if (yes) t.fin = todayKey(); else delete t.fin; };
let ticked = new Set(), half = '';                         // half = typed, then Back: it stands there the next time
const CLOSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const listUp = () => (document.getElementById('sheet').hidden ? null : document.querySelector('#sheet .tl'));
function todoRows() {
  todosNow(); const k = calDay(), show = S.todos.filter(x => !x.done || ticked.has(x.id)), now = show.filter(x => !(x.on > k)), wait = show.filter(x => x.on > k).sort(byTime), was = S.todos.filter(x => x.done && x.fin === todayKey() && !ticked.has(x.id));
  const hid = (a, x, w) => `<i class="vh" data-act="${a}" data-id="${x.id}" role="button" aria-label="${w} ${esc(x.name)}"></i>`;
  return (show.length ? '' : '<p class="tl0">Nothing to do. Enjoy it.</p>') + [...now, ...wait, ...was].map((x, i) => { const w = i >= now.length, tm = ahead(x) && !(x.done && w) ? whenTx(x) : '';
    return `<div class="todo${x.done ? ' ok' : ''}${w ? ' wait' : ''}" data-id="${x.id}" role="listitem"><div class="bx" data-act="todo" data-id="${x.id}" role="checkbox" tabindex="0" aria-checked="${!!x.done}" aria-label="${esc(x.name)}${tm && ', ' + tm}">${x.done ? chk() : ''}</div><b${x.done ? '' : ' data-act="tedit"'} data-id="${x.id}" aria-hidden="true">${esc(x.name)}</b>${tm && `<span class="tm" aria-hidden="true">${tm}</span>`}${!w && i ? hid('tup', x, 'Move up') : ''}${!w && i < now.length - 1 ? hid('tdown', x, 'Move down') : ''}${x.done ? '' : hid('tedit', x, 'Edit')}${hid('tdel', x, 'Delete')}</div>`; }).join('');
}
// The words become a field in the same place. Enter, a tap anywhere else, the X and Back all end it; emptied = the old words stay.
let editing = null;
function editTodo(id) {
  const t = S.todos.find(x => x.id === id && !x.done), b = t && listUp()?.querySelector(`.todo[data-id="${CSS.escape(id)}"] b`); if (!b) return;
  const f = document.createElement('textarea'), old = t.name, high = () => { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; };
  Object.assign(f, { className: 'te', value: old, rows: 1, maxLength: Math.max(80, old.length), enterKeyHint: 'done', dir: 'auto' }); f.setAttribute('aria-label', 'Edit to-do'); f.setAttribute('autocomplete', 'off');
  b.replaceWith(f); f.closest('.todo').classList.add('ed'); high(); f.focus({ preventScroll: true }); f.setSelectionRange(old.length, old.length); seeTodo(f.closest('.todo'));
  const name = v => { const x = S.todos.find(y => y.id === id); if (x) x.name = v; };
  const end = back => { if (editing !== end) return; editing = null; if (back === true) name(old); save(); if (document.getElementById('sheet').hidden) render(); else { f.blur(); render(); drawTodos(); } };
  f.oninput = () => { name(f.value.replace(/\s+/g, ' ').trim() || old); save(); high(); };
  f.onkeydown = e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); end(e.key === 'Escape'); } };
  f.onblur = () => { if (document.hasFocus()) end(); };      // another app in front: he goes on typing when he is back
  editing = end;
}
document.addEventListener('pointerdown', e => { if (editing && !e.target.closest('.te') && !e.target.closest('.tl')) editing(); }, true);
document.addEventListener('click', e => { if (editing && !e.target.closest('.te,[data-act]')) editing(); });      // the empty part of the list
function todoList(add) {
  editing?.();                                  // add = he came to write one: the keyboard is up at once
  const v = listUp() ? document.getElementById('nm').value : half; if (!listUp()) ticked = new Set(); half = '';
  sheet(`<h3>To-dos</h3><a class="shx" data-act="close" role="button" aria-label="Close">${CLOSE}</a><div class="tl" role="list">${todoRows()}</div><div class="hint soft">Tap to edit · hold to move · swipe to delete</div><i class="vh" role="status"></i>
    <form class="tds" data-form="todo"><input id="nm" value="${esc(v)}" maxlength="80" autocomplete="off" enterkeyhint="go" placeholder="Add a to-do" aria-label="Add a to-do"><div class="tds-go" data-act="save" data-first="1" role="button" aria-label="Add">${PLUS}</div></form>`); edges();
  if (add) { document.getElementById('nm').focus({ preventScroll: true }); seeTodo(); }          // inside the tap itself: an iPhone only opens the keyboard then
}
// The rows again, in place: the field keeps its text and the keyboard, the list its scroll, a keyboard user his row.
function drawTodos(say) {
  const l = listUp(); if (!l) return; if (drag || swiping || editing) { undrawn = true; return; } undrawn = false;
  const top = l.scrollTop, all = () => [...l.querySelectorAll('.todo')], a = l.contains(document.activeElement) && document.activeElement.closest('.todo'), i = all().indexOf(a);
  l.innerHTML = todoRows(); l.scrollTop = top; edges();
  if (a) { const r = all(), x = r.find(y => y.dataset.id === a.dataset.id) ?? r[Math.min(i, r.length - 1)]; (x?.querySelector('.bx') ?? document.getElementById('nm')).focus({ preventScroll: true }); seeTodo(x); }
  if (say) document.querySelector('#sheet [role=status]').textContent = say;
}
// Scrolls the list just far enough to show a row; without one, the last of today's (where a new one lands).
function seeTodo(r = [...(listUp()?.querySelectorAll('.todo:not(.wait)') ?? [])].at(-1)) {
  const l = listUp(); if (l && r) l.scrollTop = Math.max(r.offsetTop + r.offsetHeight + 22 - l.clientHeight, Math.min(l.scrollTop, r.offsetTop - 22)); edges();
}
// Where the list goes on, it fades out at that edge.
function edges() { const l = listUp(); if (l) { l.classList.toggle('up', l.scrollTop > 4); l.classList.toggle('dn', l.scrollHeight - l.clientHeight - l.scrollTop > 4); } }
document.addEventListener('scroll', e => { if (e.target.matches?.('.tl')) edges(); }, { capture: true, passive: true });
// What stands in the add line becomes a to-do: + and Enter, and also when he closes the list with it (the X, a tap beside it).
function addTodo() { const n = listUp() && document.getElementById('nm'), v = n && n.value.trim(); if (!v) return; S.todos.push({ id: uid(), name: v, done: false }); n.value = ''; save(); render(); return n; }
// Only these rows change places; every other to-do keeps its own.
function reorder(ids) {
  const order = ids.map(id => S.todos.find(x => x.id === id)).filter(Boolean), set = new Set(order); let k = 0;
  S.todos = S.todos.map(x => (set.has(x) ? order[k++] : x)); save(); render();
}
function moveTodo(id, d) {                                // one step, without a finger
  const ids = [...(listUp()?.querySelectorAll('.todo:not(.wait)') ?? [])].map(r => r.dataset.id), i = ids.indexOf(id), j = i + d; if (i < 0 || !(j in ids)) return;
  [ids[i], ids[j]] = [ids[j], ids[i]]; reorder(ids); drawTodos(`Moved to ${j + 1} of ${ids.length}`);
}
function killTodo(id) { S.todos = S.todos.filter(x => x.id !== id); toast(spicy() ? 'Deleted. Never happened.' : 'Deleted'); save(); render(); drawTodos('Deleted'); }
// What acts as a button without being one (a friend's card, a badge): Enter and space, as on a real one.
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.defaultPrevented && e.target.matches?.('[role="button"][data-act]:not(button):not(.todo)')) { e.preventDefault(); if (!e.repeat) e.target.click(); } });
document.addEventListener('keydown', e => {
  const r = e.target.closest?.('.tl .todo'); if (!r || e.target.closest('.te')) return; const id = r.dataset.id;
  if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) act('todo', r); } else if (e.altKey && /^Arrow(Up|Down)$/.test(e.key)) moveTodo(id, e.key === 'ArrowUp' ? -1 : 1); else if (e.key === 'Delete') killTodo(id); else if (e.key === 'F2') editTodo(id); else return;
  e.preventDefault();
});
document.addEventListener('mousedown', e => { if (e.target.closest('.tl,.tds-go') && !e.target.closest('.te')) e.preventDefault(); });      // a tap on a row or on + leaves the keyboard as it is
const logSheet = () => sheet(`<h3>Add</h3><div class="logs">
  <div data-act="addtodo" role="button"><span>✓</span>To-do</div>${habitsFull() ? '<div class="mx"><span>＋</span>9 habits max</div>' : '<div data-act="addhabit" role="button"><span>＋</span>New habit</div>'}
</div>
  <div class="lnk" data-act="close" role="button">Close</div>`);

// ---------- press and hold a to-do, then drag it to a new place ----------
let drag = null, held = 0, swiping = false, undrawn = false;      // undrawn = the rows changed while a finger held one of them
// Swipe a to-do left (from the right) to delete it. Works on the home row and in the list.
document.addEventListener('pointerdown', e => {
  const row = e.target.closest('.todo');
  if (!row || drag || editing || !e.isPrimary || e.target.closest('.more,.te')) return;
  const x0 = e.clientX, y0 = e.clientY, inList = !!row.closest('.tl, .tz') && !row.matches('.wait');      // one that waits for its day stands by its date
  let swipe = false, dx = 0;
  const timer = inList ? setTimeout(() => {
    const list = row.parentElement, rows = [...list.children].filter(c => c.matches('.todo:not(.wait)')), from = rows.indexOf(row), at = rows.map(r => ({ top: r.offsetTop, h: r.offsetHeight }));
    if (from < 0) return off();                          // redrawn under the finger
    drag = { row, list, rows, at, from, to: from, y0, y: y0, s0: list.scrollTop, z: row.getBoundingClientRect().height / row.offsetHeight || 1, box: list.getBoundingClientRect() };
    row.classList.add('lift'); list.classList.add('dragging'); buzz(); if (list.matches('.tl')) requestAnimationFrame(creep);
  }, 350) : 0;
  const move = ev => {
    if (drag) return;
    dx = ev.clientX - x0; const dy = ev.clientY - y0;
    if (!swipe && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { swipe = swiping = true; clearTimeout(timer); row.classList.add('swiping'); }
    else if (!swipe && Math.abs(dy) > 8) { clearTimeout(timer); off(); }
    if (swipe) { row.style.transform = `translateX(${Math.min(0, dx)}px)`; row.classList.toggle('kill', dx < -100); }
  };
  const up = ev => {
    clearTimeout(timer); off();
    const gone = ev.type === 'pointercancel';               // the phone took the finger away (a scroll, a call): nothing moves, nothing is deleted
    if (drag) { if (gone) drag.to = drag.from; return drop(); }
    if (!swipe) return;
    swiping = false;
    held = Date.now(); row.classList.remove('swiping');
    if (dx < -100 && !gone) {
      const id = row.dataset.id; row.style.transform = 'translateX(-110%)'; row.style.opacity = '0'; navigator.vibrate?.(15);
      setTimeout(() => killTodo(id), 180);
    } else { row.style.transform = ''; row.classList.remove('kill'); if (undrawn) drawTodos(); }
  };
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  e.preventDefault();
  drag.y = e.clientY; follow();
}, { passive: false });
// The row stays under the finger, inside the list (also while that scrolls); the others make room as it passes their middle. Rows may be one line or two.
function follow() {
  const { row, list, rows, at, from } = drag, me = at[from], last = at.at(-1), gap = at[1] ? at[1].top - at[0].top - at[0].h : 0;
  const d = Math.max(at[0].top - me.top, Math.min(last.top + last.h - me.top - me.h, (drag.y - drag.y0) / drag.z + list.scrollTop - drag.s0)), top = me.top + d, mid = i => at[i].top + at[i].h / 2;
  row.style.transform = `translateY(${d}px) scale(${list.matches('.tl') ? 1 : 1.03})`;
  let to = from; while (to > 0 && top < mid(to - 1)) to--; while (to < at.length - 1 && top + me.h > mid(to + 1)) to++;
  if (to === drag.to) return; drag.to = to;
  rows.forEach((el, i) => { if (el !== row) { const s = from < to ? (i > from && i <= to ? -1 : 0) : (i >= to && i < from ? 1 : 0); el.style.transform = s ? `translateY(${s * (me.h + gap)}px)` : ''; } });
  navigator.vibrate?.(8);
}
function creep() {                                        // held near the top or the bottom of a long list: it scrolls along, faster at the edge
  if (!drag) return; const { list, y, box: b } = drag, E = 56, v = y < b.top + E ? -Math.min(1, (b.top + E - y) / E) : y > b.bottom - E ? Math.min(1, (y - b.bottom + E) / E) : 0;
  if (v) { const s = list.scrollTop; list.scrollTop += v * 10; if (list.scrollTop !== s) follow(); }
  requestAnimationFrame(creep);
}
function drop() {
  const { rows, from, to } = drag; drag = null; held = Date.now();
  const ids = rows.map(r => r.dataset.id); ids.splice(to, 0, ids.splice(from, 1)[0]);
  reorder(ids); drawTodos(from !== to && `Moved to ${to + 1} of ${ids.length}`);
}
document.addEventListener('touchmove', e => { if (drag || hdrag || swiping) e.preventDefault(); }, { passive: false });

// ---------- press and hold a habit tile, then drag it to a new place in the grid (Ori, 2026-12-17) ----------
// On its rest day a habit stands last (Ori, 2026-12-27), ticked or not, so nothing jumps under his finger. Only on home: the order he made
// is never touched, and tomorrow it is back in its place.
const resting = h => (!h.goal || onBreak(h)) && !h.paused && !dueToday(h);
const shownHabits = () => { const all = S.habits.filter(h => !h.check); return [...all.filter(h => !resting(h)), ...all.filter(resting)]; };
let hdrag = null;
document.addEventListener('pointerdown', e => {
  const tile = e.target.closest('.hab .tile'); if (!tile || layers.length) return;
  const x0 = e.clientX, y0 = e.clientY;
  const timer = setTimeout(() => {
    const tiles = [...tile.parentElement.querySelectorAll('.tile')], slots = tiles.map(t => t.getBoundingClientRect());
    const from = tiles.indexOf(tile);
    hdrag = { tile, tiles, slots, from, to: from, x0, y0 };
    tile.classList.add('lift'); tile.parentElement.classList.add('dragging'); buzz();
  }, 380);
  const move = ev => { if (!hdrag && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) { clearTimeout(timer); off(); } };
  const up = () => { clearTimeout(timer); off(); if (hdrag) hdrop(); };
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
document.addEventListener('pointermove', e => {
  if (!hdrag) return;
  e.preventDefault();
  const { tile, tiles, slots, from } = hdrag, dx = e.clientX - hdrag.x0, dy = e.clientY - hdrag.y0, me = slots[from];
  tile.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`;
  const cx = me.left + me.width / 2 + dx, cy = me.top + me.height / 2 + dy;           // where the lifted tile's middle is now
  let to = from, best = Infinity;
  slots.forEach((r, i) => { const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < best) { best = d; to = i; } });
  if (to === hdrag.to) return;
  hdrag.to = to; navigator.vibrate?.(8);
  const order = tiles.map((_, i) => i); order.splice(from, 1); order.splice(to, 0, from);   // order[slot] = tile index
  order.forEach((ti, slot) => { if (ti === from) return; const a = slots[ti], b = slots[slot]; tiles[ti].style.transform = slot === ti ? '' : `translate(${b.left - a.left}px,${b.top - a.top}px)`; });
}, { passive: false });
function hdrop() {
  const { from, to, tiles } = hdrag; hdrag = null; held = Date.now();
  const ids = tiles.map(t => t.dataset.id), moved = ids.splice(from, 1)[0]; ids.splice(to, 0, moved);
  const by = Object.fromEntries(S.habits.map(h => [h.id, h]));
  if (from !== to && ids.every(id => by[id])) {      // the places of those that rest today stay theirs: each kind only changes places among itself
    const now = ids.map(id => by[id]), up = now.filter(h => !resting(h)), off = now.filter(resting);
    S.habits = [...S.habits.filter(h => h.check), ...S.habits.filter(h => !h.check).map(h => (ids.includes(h.id) ? (resting(h) ? off : up).shift() : h))]; save();      // one that came from Marco meanwhile keeps its place
  }
  render();
}

// ---------- actions ----------
let toastT, note = '';
let just = '', justAt = 0;                               // the habit he ticked a moment ago: its tile is green while Marco answers
let said = null, saidKind = false;                      // Marco's reaction: shown in his big line for a moment
// calm = a miss / noted reaction: white, not mint (mint is for done only).
function toast(t, calm = false, id = '') {
  said = t; saidKind = calm; just = id; justAt = Date.now();
  clearTimeout(toastT); toastT = setTimeout(() => { said = null; if (document.getElementById('sheet').hidden) render(); }, 2600);
}
const buzz = () => navigator.vibrate?.(18);

// "Add photo" under his line, after a Done of a habit somebody else does too (friends.js says for which). Its 5 seconds run only while home is really in front: not under
// a card, a sheet or a page, not with the app in the back. The next Done takes its place, Undo or a photo that went out ends it.
let offer = null, offerT; const OFFER = 5000;
// How high the big line is right now, before he answers: a long answer in smaller letters keeps that room, so nothing on home moves.
const headRoom = () => { const h = app.querySelector('.V3 h2'), l = h?.nextElementSibling; return h && l ? l.offsetTop - h.offsetTop : 0; };
const offered = () => { if (!offer) return ''; const h = S.habits.find(q => q.id === offer.id); return h && offer.day === todayKey() && S.days[offer.day]?.done?.[h.id] ? F.photoPill(h) : ''; };
function offerPhoto(h, k) {
  clearInterval(offerT); offer = { id: h.id, day: k, left: OFFER, at: Date.now(), says: said, kind: saidKind, room: headRoom() }; if (!offered()) { offer = null; return; }
  offerT = setInterval(() => { const t = Date.now(), front = !closing && clear(); if (front && offer.front) offer.left -= t - offer.at; offer.at = t; offer.front = front; if (offer.left > 0 && offered()) return; clearInterval(offerT); offer = null; if (front) render(); }, 200);
}
document.addEventListener('visibilitychange', () => { if (offer) offer.front = false; });
const doneCount = h => Object.values(S.days).filter(D => D?.done?.[h.id]).length;
// Marco's line after a done: COMEBACK with the big burst after a miss (once per miss), "Late counts. 8 tomorrow." for a late
// `by`, the swap rotation when the plan has one ("Lid down. Walk time."), else his usual cheer.
function doneHabit(h, late = false) { doneSays(h, late); offerPhoto(h, todayKey()); }
function doneSays(h, late) {
  missed = false; offerInstall();
  const before = doneN(), k = todayKey(), come = comebackOf(h, k), D = markDone(k, h);
  (D.t ??= {})[h.id] = mins();                           // minute of the tap (feeds the Move step later)
  if (late) (D.late ??= {})[h.id] = 1;                   // still a done: counts for Total and this week, not for the review rate
  const all = allDone(), own = late && deadline(h) && timeOf(h) != null;
  fx = { seg: before, close: all, big: !!come }; buzz();
  if (come) h.comeFor = come;
  if (markUp(h)) return;
  if (come) { joy(); return void toast(LOCK.comeback, false, h.id); }   // the happy face under the big burst (never a sceptic's frown)
  const sw = late ? null : swapLine(h, doneCount(h) - 1);
  toast(late ? (own ? LOCK.late(atShort(atOf(h))) : LOCK.lateBack(nextDay(h))) : sw || (all && (D.day === 1 || D.day === 2) ? line('allLow', spicy(), D.day - 1) : line(all ? 'all' : 'done', spicy())), false, h.id);
}
function answer(k, v) {
  const D = day(rk(k)), before = doneN();
  D[k] = v; D.skip = D.skip.filter(i => i !== k);
  if (k === 'day') { D.dayAt = Date.now(); fx = { seg: before, close: allDone() }; buzz(); if (v < 3) return; }
  toast(k !== 'gut' ? line(k, spicy(), v - 1) : D.day === 1 || D.day === 2 ? line('day', spicy(), D.day - 1) : line('gut', spicy()));      // the second tap ends it: his word on the day
}

// Apply one thing Marco logged from the chat. Returns the chip text ("Couldn’t …" when it didn't apply), or two of them.
// Marco names habits h1..h6 and to-dos t1..tN (brain.js aliases); d = "yesterday" logs on the day before.
// Everything a tap can do in the app has an action here (Ori, 2026-12-23: "every part of the app can work with the AI chat"),
// except what needs the phone itself or a private code: allowing notifications, Backup's code, the chat key, linking a Marco.
const DATED = ['done', 'undo', 'missed', 'sleep', 'day', 'gut', 'belly', 'clear', 'food', 'food_remove'];
// "2026-12-30 15:00" = { on, at }; a date alone = 10am, a time alone = the next time it comes round. Else { no: why not }.
// "In a minute" may be answered just after that minute: up to 5 minutes ago still counts, and rings right away.
function pingAt(x) {
  const m = /^(\d{4}-\d\d-\d\d)?[\sT,]*(?:(\d{1,2})(?:(?::(\d\d))(?::\d\d)?|(?=\s*[ap]))\s*(?:([ap])\.?m\.?)?)?$/i.exec(String(x ?? '').trim()), [, on, h, mm = 0, ap] = m ?? [];
  const hh = ap ? (+h >= 1 && +h <= 12 ? +h % 12 + (/p/i.test(ap) ? 12 : 0) : 99) : h, at = hh == null ? 600 : +hh * 60 + +mm;      // "15:00", and "3pm" too
  if ((!on && hh == null) || +hh > 23 || +mm > 59 || (on && dk(new Date(on + 'T12:00')) !== on)) return { no: 'no day or time' };
  const t = { on: on || calDay(), at }, soon = () => ahead(t, new Date(Date.now() - 3e5)); if (!on && !soon()) { const d = new Date(t.on + 'T12:00'); d.setDate(d.getDate() + 1); t.on = dk(d); }
  return !soon() ? { no: 'that time is past' } : daysFrom(calDay(), t.on) > 366 ? { no: 'over a year away' } : t;
}
// A to-do's ping: one notification at that minute, whatever the hour, on top of the 3 check-ins a day (solo-nudges ringing()).
function setPing(t, p) {
  delete t.up; t.on = p.on; t.at = p.at;
  const chip = `⏰ ${whenTx(t)}: ${t.name}`; return !S.nudge.on ? [chip, 'Couldn’t ping: notifications are off'] : window.Notification?.permission !== 'granted' ? [chip, 'Couldn’t ping: the phone blocks it'] : chip;
}
// A name with its time changed, am/pm included ("Laptop shut by 8" + 9pm), or null when there's no telling where it goes.
// Only the time itself gets the am/pm, never a count before it ("Read 5 pages at 9").
function nameAt(name, at) {
  const v = name.replace(/\bnoon\b/i, '12pm').replace(/\bmidnight\b/i, '12am'); let t = retime(v, at);
  if (nameTime(t) !== at) t = retime(v.replace(/\b((?:by|at|before|after|till|until)\s+\d{1,2}(?::[0-5]\d)?|\d{1,2}:[0-5]\d)\b(?!\s*[ap]\.?m)/i, '$1pm'), at);
  return nameTime(t) === at ? t : null;
}
// A plan changed from chat follows the Edit page's rules: an untouched setup follows it ("Alarm 8pm" → "Alarm 9pm"), and a
// plan that really changed gets its fresh weeks.
function replan(h, change) {
  const was = planKey(h), old = setupFor(h); change();
  if (h.setup && !h.setupAt && old.includes(h.setup)) { const now = setupFor(h), x = now[old.indexOf(h.setup)] ?? now[0]; if (x) h.setup = x; else delete h.setup; }
  if (was !== planKey(h)) h.planAt = todayKey();
}
// "daily", "weekdays", "weekends", "mon,wed,fri" or "3" (times a week, any days): { days } or { goal }, null when it's none of them.
function schedOf(x) {
  const w = String(x ?? '').toLowerCase().trim(), n = /^([1-7])\s*(x|×|times.*)?$/.exec(w)?.[1];
  if (n) return +n === 7 ? { days: 0x7F } : { goal: +n };
  if (/^(every ?day|daily|all)$/.test(w)) return { days: 0x7F };
  if (/^week ?days?$/.test(w)) return { days: 0x3E };
  if (/^week ?ends?$/.test(w)) return { days: 0x41 };
  const i = w.split(/[^a-z]+/).filter(Boolean).map(d => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(d.slice(0, 3)));
  return i.length && !i.includes(-1) ? { days: i.reduce((a, b) => a | 1 << b, 0) } : null;
}
// What home is asking under the chat, with its buttons, so chat can answer it like a tap. Sleep, day and gut have their own
// actions; a health alert's fix needs the phone; what friends do is never told to the chat.
function homeAsk() {
  const q = queue()[0]; if (!q || ['sleep', 'day', 'gut', 'health', 'friend', 'newer', 'which'].includes(q.type) || itemKey(q) !== shownItem) return null;
  const tx = e => e?.textContent.replace(/\s+/g, ' ').trim() || '', btns = [...app.querySelectorAll('.next .acts [data-act]')].filter(b => b.dataset.act !== 'chat');
  const text = [said ? '' : tx(app.querySelector('.V3 h2')), tx(app.querySelector('.V3 .l2 .was') ?? app.querySelector('.V3 .l2'))].filter(Boolean).join(' ');      // empty: a reply covers a tip
  return btns.length && text ? { key: itemKey(q), btns, q: text } : null;
}
// The lines of the chat's data only the app knows.
function chatMore() {
  const q = homeAsk(), G = linked() && M?.now, s = G?.screen;
  return [...(q ? [`home is asking them now: "${q.q.replace(/"/g, "'")}" (${q.btns.map((b, i) => `button ${i + 1} = "${b.textContent.trim()}"`).join(', ')})`] : []),
    ...(linked() ? [`their desk Marco: ${gadgetLine()}${s ? `; brightness ${s.bright} of 100, sleeps ${clock(s.bed)} to ${clock(s.wake)}` : ''}; vacation ${G?.vacation ? 'on (every habit is paused)' : 'off'}`] : []),
    `backup: ${backedUp().toLowerCase()}`];
}
const LV = ['', 'rough', 'okay', 'great'];
const norm = x => String(x ?? '').normalize('NFKC').replace(/[\u2018\u2019\u201B\u2032]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
function chatAct(a = {}, dayKey = todayKey(), A0) {
  const { k, v, d, to } = a, A = A0 || aliases(S);
  if (k === 'plan') return planAct(a, A);
  const key = whichDay(d, dayKey) ?? (DATED.includes(k) ? null : dayKey);
  if (key == null) return `Couldn’t: I can only change the last 14 days`;
  const D = S.days[key] ?? { done: {}, skip: [] }, keep = () => day(key), when = key === todayKey() ? '' : key === whichDay('yesterday', todayKey()) ? ' (yesterday)' : ` (${key.slice(5)})`;
  const text = oneRow(v, 38), newName = oneRow(to, 38);
  const h = S.habits.find(x => x.id === A.h[v] || norm(x.name) === norm(v));
  const t = S.todos.find(x => !x.done && (x.id === A.t[v] || norm(x.name) === norm(v)));
  if (h && (k === 'done' || k === 'undo' || (k === 'missed' && D.done[h.id])) && cant(h, key) && !(k !== 'done' && isDone(h, D) && ['goal', 'rest'].includes(cant(h, key)))) return `Couldn’t: ${WHY[cant(h, key)]}`;
  const lvl = (lo, hi) => { const n = Number(String(v).trim()); return String(v).trim() !== '' && Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
  const no = what => `Couldn’t ${what}`;
  const isToday = key === todayKey();
  switch (k) {
    case 'done':
      if (!h) return no('find that habit');
      if (h.check) return no('tick the check-in: tell me how the day went');
      { const late = norm(to) === 'late' && !!(deadline(h) || h.hours);         // "late" = it was done, but after its time
        if (!D.done[h.id]) { if (isToday) doneHabit(h, late); else { const Y = markDone(key, h, true); if (late) (Y.late ??= {})[h.id] = 1; } }
        return `✓ ${h.name}${late ? ' (late)' : ''}${when}`; }
    case 'undo': if (!h || !D.done[h.id]) return no('un-tick that'); unDone(D, h.id); return `↺ ${h.name} un-ticked${when}`;
    case 'missed': {                                             // an honest No for a by / no habit; a do habit just stays unticked
      if (!h || h.check) return no('find that habit');
      if (D.done[h.id]) unDone(D, h.id); else if (!unsure(h)) return;
      if (unsure(h)) { (keep().no ??= {})[h.id] = 1; h.startedAt ??= key; }
      return `Not this time: ${h.name}${when}`;
    }
    case 'sleep': case 'day': {
      const n = lvl(1, 3); if (n == null) return no(`log ${k}`);
      if (isToday) answer(k, n); else keep()[k] = n;
      return `${k === 'sleep' ? 'Sleep' : 'Day'}: ${LV[n]}${when}`;
    }
    case 'gut': { const n = lvl(0, 1); if (n == null) return no('log gut'); if (isToday) answer('gut', n); else keep().gut = n; return `Gut part of it: ${n ? 'yes' : 'no'}${when}`; }
    case 'belly': {                                              // a gut note, any day (Ori, 2026-12-18): 1 bad, 2 meh, 3 good + a few words
      const n = lvl(1, 3); if (n == null) return no('log that gut note');
      keep().belly = { v: n, ...(newName ? { t: newName } : {}) };
      return `Gut: ${['bad', 'meh', 'good'][n - 1]}${newName ? ` (${newName})` : ''}${when}`;
    }
    case 'clear': {                                              // wipe one logged answer
      const E = isToday && ['day', 'gut'].includes(text) ? S.days[rk(text)] : D;            // (after midnight on Marco's clock: the day that ended, as when it's logged)
      if (!['sleep', 'day', 'gut', 'belly'].includes(text) || E?.[text] == null) return no('find that entry');
      delete E[text]; if (text === 'day') { delete E.gut; delete E.dayAt; }
      return `Cleared ${text === 'day' ? 'day rating' : text}${when}`;
    }
    case 'todo': {                                               // to = "YYYY-MM-DD HH:MM": ping them then
      if (!text) return no('add an empty to-do');
      const ask = String(to ?? '').trim() || (/^\d{4}-\d\d-\d\d$/.test(d) && d > calDay() ? d : ''), p = ask ? pingAt(ask) : null;
      // The same name again is the same to-do, unless its own ping is still to come at another time ("water at 3 and at 5"; todo_time moves one).
      const had = S.todos.find(x => !x.done && norm(x.name) === norm(text) && !(p?.on && ahead(x, new Date(Date.now() - 3e5)) && (x.on !== p.on || x.at !== p.at)));
      const x = had ?? { id: uid(), name: text, done: false }; if (!had) S.todos.push(x);
      if (p?.on) return setPing(x, p);
      return [had ? `Already on your list: ${text}` : `+ To-do: ${text}`, ...(p ? [`Couldn’t ping: ${p.no}`] : [])];
    }
    case 'todo_time': {                                          // move its ping, or to = "" takes it away
      if (!t) return no('find that to-do');
      if (!String(to ?? '').trim()) { delete t.on; delete t.at; delete t.up; return `No ping: ${t.name}`; }
      const p = pingAt(to); return p.on ? setPing(t, p) : `Couldn’t ping: ${p.no}`;
    }
    case 'todo_done': if (!t) return no('find that to-do'); tick(t); return `✓ ${t.name}`;
    case 'todo_remove': if (!t) return no('find that to-do'); S.todos = S.todos.filter(x => x !== t); return `Removed to-do: ${t.name}`;
    case 'todo_rename': if (!t || !newName) return no('rename that to-do'); { const old = t.name; t.name = newName; return `Renamed: ${old} → ${newName}`; }
    case 'todo_first': if (!t) return no('find that to-do'); S.todos = [t, ...S.todos.filter(x => x !== t)]; return `First up: ${t.name}`;
    case 'habit': {
      if (!text) return no('add that habit');
      if (h) return `Already a habit: ${h.name}`;
      if (habitsFull()) return no('add it: 9 habits max');
      const back = (S.gone || []).find(g => norm(g.name) === norm(text));          // bring back an old one with its history
      S.habits.push(back ? fixHabit({ ...back }) : newHabit(text));
      if (back) S.gone = S.gone.filter(g => g !== back);
      return `+ Habit: ${back?.name ?? text}${back ? ' (history kept)' : ''}`;
    }
    case 'habit_remove':
      if (!h) return no('find that habit');
      if (h.check) return no('remove the evening check-in');
      if (S.habits.length <= 1) return no('remove your last habit');
      if (F.sharedWith(h)) return no('remove it: a friend does it with you');      // never the name: this line can go to the chat's model
      S.gone = [...(S.gone || []).filter(g => g.id !== h.id), { ...h }].slice(-30);
      S.habits = S.habits.filter(x => x !== h); return `Removed habit: ${h.name} (history kept)`;
    case 'habit_rename': if (!h || !newName) return no('rename that habit'); { const old = h.name; h.name = newName; h.voice = 'any';
      if (!h.check) { h.kind = kindOf(newName); if (nameTime(newName) != null) { delete h.cue; delete h.at; } h.planAt = todayKey(); }   // a time in the new name is the plan's time
      return `Renamed: ${old} → ${newName}`; }
    case 'habit_time': {                                         // to = "HH:MM" or "any"
      if (!h || h.check) return no('find that habit');
      const m = /^(\d{1,2}):(\d\d)$/.exec(newName), at = m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null, inName = nameTime(h.name) != null;
      if (at == null) { if (!/^any/i.test(newName)) return no('set that time'); if (inName) return no('do that: the time is in its name');
        replan(h, () => { delete h.at; delete h.cue; }); return `${h.name}: any time`; }
      const name = inName ? nameAt(h.name, at) : h.name; if (!name) return no('set that time');
      const w = windowOf(S, h), m2 = wrap(at); if (w && hkind(h) !== 'no' && !within(w, m2) && !(m2 === w.to && (deadline(h) || anyTime(h)))) return no(`set that time: only ${hrsTx(h)}`);
      replan(h, () => {
        h.name = name; h.at = at; h.cue = /^By \d/.test(h.cue ?? '') ? 'By ' + atText(at) : atText(at);
        if (hkind(h) === 'no') { const [l, x] = MOMENT[at < 660 ? 0 : at < 960 ? 1 : 2]; h.at = x; h.cue = l; if (!h.tiny || autoTiny(h.tiny)) h.tiny = cleanTill(l); }   // "keep off it" has a riskiest moment, not a time
      });
      return hkind(h) === 'no' ? `${h.name}: hardest in the ${h.cue === 'Lunch' ? 'middle of the day' : h.cue.toLowerCase()}` : inName ? `Renamed: ${h.name}` : `${h.name}: at ${clock(at)}`;
    }
    case 'habit_days': {                                         // to = "daily", "weekdays", "mon,wed" or "3" (a week)
      const w = schedOf(newName); if (!h || h.check) return no('find that habit'); if (!w) return no('set those days');
      replan(h, () => { delete h.days; delete h.goal; if (w.goal) h.goal = w.goal; else if (w.days !== 0x7F) h.days = w.days; });
      return `${h.name}: ${scheduleText(h)}`;
    }
    case 'habit_hours': {                                        // the only hours it is possible: to = "06:00-22:00", "-sundown"; "any" = no limit
      if (!h || h.check) return no('find that habit');
      if (/^(any|none|always)?$/i.test(newName.trim())) { delete h.hours; return `${h.name}: any hour`; }
      const w = parseHours(newName); if (!w) return no('set those hours');
      if (needsSun(w) && !S.place) return no('yet: which city?');
      h.hours = w; return `${h.name}: ${hrsTx(h)}`;
    }
    case 'place': {                                              // where the sun sets: v = the city, to = "34.05,-118.24"
      const p = placeFrom(text, newName, calDay(), marcoClock() ? S.link.tz : null); if (!p) return no('use that place');
      S.place = p; return `Your city: ${p.n}`;
    }
    case 'habit_skip': {                                         // one day off, today only; to = "off" takes it back
      if (!h || h.check) return no('find that habit');
      if (norm(to) === 'off') { if (!skipped(h)) return no('find that skip'); unset(D, 'off', h.id); return `Back on today: ${h.name}`; }
      if (!isToday) return no('skip another day');
      if (F.sharedWith(h)) return no('skip it: a friend does it with you');
      if (linked() && L.linkedHabit(h)) return no('skip it: your desk Marco counts today');
      if (isDone(h, D)) return no('skip it: it’s done'); if (shut(h)) return no('skip it: its hours are over');
      (keep().off ??= {})[h.id] = 1; return `Skipped today: ${h.name}`;
    }
    case 'todo_move': {                                          // to = its new place, 1 = first
      if (!t) return no('find that to-do');
      const up = todosNow(), n = Math.min(up.length, Number.parseInt(newName, 10)); if (!up.includes(t) || !(n >= 1)) return no('move it there');
      const rest = up.filter(x => x !== t); rest.splice(n - 1, 0, t); let i = 0; S.todos = S.todos.map(x => (up.includes(x) ? rest[i++] : x));
      return `${t.name} is ${['first', '2nd', '3rd'][n - 1] ?? `${n}th`} now`;
    }
    case 'habit_pause': case 'habit_resume': {
      if (!h || h.check) return no('find that habit');
      const off = k === 'habit_pause'; if (!!h.paused === off) return `${h.name} is already ${off ? 'paused' : 'on'}`;
      h.paused = off; resumed(h); return `${off ? 'Paused' : 'Back on'}: ${h.name}`;
    }
    case 'habit_move': {                                         // to = its new place, 1 = first
      if (!h || h.check) return no('find that habit');
      const rest = S.habits.filter(x => !x.check && x !== h), n = Math.min(rest.length + 1, Number.parseInt(newName, 10)); if (!(n >= 1)) return no('move it there');
      rest.splice(n - 1, 0, h); S.habits = [...S.habits.filter(x => x.check), ...rest];
      return `${h.name} is ${['first', '2nd', '3rd', '4th', '5th', '6th'][n - 1]} now`;
    }
    case 'setup_done': if (!h?.setup) return no('find that set-up'); h.setupAt = todayKey(); h.setupN = 2; joy(); return `Set up: ${h.setup}`;
    case 'home': {                                               // answer home's question: v = the button's number
      const q = homeAsk(), b = q && q.key === A.home && !itemUnseen() && q.btns[+text - 1]; if (!b) return no('answer that one here');
      const label = b.textContent.trim(); act(b.dataset.act, b); return `Answered: ${label}`;
    }
    case 'checkins': {                                           // off always works; on only once the phone has said yes
      const on = text === 'on'; if (!on && text !== 'off') return no('change notifications');
      if (!!S.nudge.on === on) return `Notifications are already ${text}`;
      if (on && window.Notification?.permission !== 'granted') return 'Couldn’t from here: tap On in Settings';
      return Promise.race([nudge(on, 'chat'), new Promise(r => setTimeout(r, 9000))]).then(() => (!!S.nudge.on === on ? `Notifications: ${text}` : no('reach the cloud. Try Settings')));
    }
    case 'marco': {                                              // the gadget on their desk (linked phones only)
      if (!linked() || !M) return no('reach a Marco on your desk');
      const scr = M.now.screen, set = (a, say) => { M.now.screen = a; M.tell('settings', a); return say; };
      if (text === 'moods') { M.tell('demo', {}); return 'Marco’s showing his moods'; }
      if (text === 'vacation' && ['on', 'off'].includes(norm(to))) { M.tell('pause_all', { on: norm(to) === 'on' }, 'all'); return `Vacation: ${norm(to)}`; }
      if (text === 'clock') { const z = M.phoneZone(); if (!z || z === S.link.tz) return 'Marco’s clock already matches'; M.useZone(); return 'Marco’s clock will follow this phone'; }
      if (!scr) return no('reach Marco yet. Try again soon');
      if (text === 'brightness' && +newName >= 1 && +newName <= 100) return set({ ...scr, bright: Math.max(10, Math.round(+newName)) }, `Marco’s brightness: ${Math.max(10, Math.round(+newName))}%`);
      const m = text === 'sleep' && /^(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)$/.exec(newName), bed = m && +m[1] * 60 + +m[2], wake = m && +m[3] * 60 + +m[4];
      if (m && bed < 1440 && wake < 1440 && bed !== wake) return set({ ...scr, bed, wake }, `Marco sleeps ${clock(bed)} to ${clock(wake)}`);
      return no('change that on Marco');
    }
    case 'food': {                                               // v = what it was, to = "kcal|protein|fats|carbs|fiber", grams. Its card is drawn by the chat (board.js)
      const own = /^x/i.test(newName) ? savedFood(S, v) : null, m = own ? portion(own, newName) : parts(to);      // "x2" = two servings of a saved label, worked out here
      if (!text || m?.kcal == null || m.p == null || m.kcal > 5000 || KEYS5.some(x => x !== 'kcal' && m[x] > 999)) return no('log that food');
      if (own) S.foods = [...S.foods.filter(x => x !== own), own];
      const F = keep(), it = { i: Date.now().toString(36) + (F.food?.length ?? 0) + Math.random().toString(36).slice(2, 5), n: text, ...(own ? {} : { g: 1 }), ...m }; F.food = [...(F.food || []), it].slice(-40);
      return { food: it, d: key };
    }
    case 'food_save': {                                          // a label: v = its name, to = "one serving|kcal|protein|fats|carbs|fiber"
      const n = oneRow(String(v ?? '').replace(/["|]/g, ' '), 38), m = label(to); if (!n || !m) return no('read that label');
      const it = { n, ...m }, had = savedFood(S, n); if (!had && (S.foods?.length ?? 0) >= SAVED) return no(`save more than ${SAVED} foods`);
      S.foods = [...(S.foods || []).filter(x => x !== had), it]; return { saved: it };
    }
    case 'food_forget': { const x = savedFood(S, v); if (!x) return no('find that saved food'); S.foods = S.foods.filter(y => y !== x); if (!S.foods.length) delete S.foods; return `Not saved any more: ${x.n}`; }
    case 'goals': {                                              // a day's food, same order; an empty part stays as it is, "off" clears them all
      if (/^off$/i.test(newName)) { delete S.goals; return 'Food goals: off'; }
      const m = parts(to); if (!m || !Object.keys(m).length || (m.kcal != null && (m.kcal < 800 || m.kcal > 9999)) || KEYS5.some(x => x !== 'kcal' && m[x] > 1500)) return no('set those goals');
      S.goals = { ...S.goals, ...m }; const N = { kcal: 'cal', p: 'g protein', f: 'g fat', c: 'g carbs', fi: 'g fiber' }; return `Goals: ${KEYS5.filter(x => m[x] != null).map(x => `${m[x].toLocaleString('en-US')}${x === 'kcal' ? ' ' : ''}${N[x]}`).join(', ')}`;
    }
    case 'board': {                                              // v = "food" (d = which day), "week", or the name of something they count: to = "Water|5|8|glasses;..."
      if (norm(v) === 'food') return { board: 'food', d: key };
      if (norm(v) === 'week') return { board: 'week' };
      if (norm(v) === 'saved') return { board: 'saved' };
      const n = oneRow(v, 24); if (!n) return no('show that');
      if (/^off$/i.test(newName)) { const was = S.boards?.length ?? 0; S.boards = (S.boards || []).filter(b => norm(b.n) !== norm(n)); return S.boards.length < was ? `Removed: ${n}` : no('find that board'); }
      const r = lines(to); if (isFood(n, r)) { S.boards = (S.boards || []).filter(b => !isFood(b.n, b.r)); return { board: 'food', d: key }; }      // calories and macros have one card, from the log itself
      if (!r) return no('show that');
      S.boards = [...(S.boards || []).filter(b => norm(b.n) !== norm(n)), { n, d: todayKey(), r }].slice(-6); return { board: 'own', n, r };
    }
    case 'food_remove': {
      const i = (D.food || []).findLastIndex(f => norm(f.n) === norm(v));
      if (i < 0) return no('find that food');
      const [f] = D.food.splice(i, 1); return `Removed: ${f.n}${when}`;
    }
    case 'voice': if (!['spicy', 'nice'].includes(text)) return no('change my voice'); S.spicy = text === 'spicy'; return `Voice: ${text}`;
    case 'nudge_time': {                                         // to = "HH:MM"; the habit reminder: every time they want, "13:00,16:00,19:00"
      if (text === 'mid') {
        const T = newName.split(',').map(x => /^(\d{1,2}):(\d{2})$/.exec(x.trim())).map(m => m && Math.round((+m[1] * 60 + +m[2]) / 30) * 30); if (T.some(t => t == null)) return no('change that time');
        if (T.some(t => t < REM.from || t > REM.to)) return no(`set it then (${clock(REM.from)} to ${clock(REM.to)})`); if (new Set(T).size > REM.max) return no(`set more than ${REM.max} habit reminders`);
        remSet(T); const l = rems().map(r => r[1]).sort((a, b) => a - b).map(clock); return `Habit reminder${l.length > 1 ? 's' : ''}: ${l.join(', ')}`;
      }
      if (text === 'week' && /^off$/i.test(newName)) { S.nudge.wk = 0; return 'Weekly goal reminder: off'; }
      const R = { wake: [360, 660], eve: [1080, 1290], week: [480, 1020] }[text], m = /^(\d{1,2}):(\d{2})$/.exec(newName);
      if (!R || !m) return no('change that time');
      const min = Math.round((+m[1] * 60 + +m[2]) / 30) * 30;
      if (min < R[0] || min > R[1]) return no(`set it then (${clock(R[0])} to ${clock(R[1])})`);
      S.nudge[text === 'week' ? 'wk' : text] = min; return `${{ wake: 'Sleep check', eve: 'Day check', week: 'Weekly goal reminder' }[text]}: ${clock(min)}`;
    }
    case 'reminder': {                                           // v = "r1" (its number) or "new", to = "HH:MM|days|habit|own words" ('' = as it is, "any" = none) or "off"
      const l = rems(), n = +/^r([1-9])$/.exec(norm(v))?.[1], was = l.find(r => r[0] === n), raw = String(to ?? '').replace(/\s+/g, ' ').trim(); if (!was && norm(v) !== 'new') return no('find that reminder');
      if (/^off$/i.test(raw)) { if (!was) return no('find that reminder'); setRems(l.filter(r => r !== was)); return `Reminder off: ${clock(was[1])}`; }
      if (!was && l.length >= REM.max) return no(`add a 4th: ${REM.max} is the most. Change one?`);
      const [tm, dy = '', hb = '', ...w] = raw.split('|').map(x => x.trim()), words = w.join('|'), any = x => /^(any|none|every ?day|daily)$/i.test(x), o = { ...was?.[2] }, m = /^(\d{1,2}):(\d{2})$/.exec(tm); if (tm ? !m || +m[1] > 24 || +m[2] > 59 : !was) return no('set that time');
      const at = m ? Math.round((+m[1] * 60 + +m[2]) / 30) * 30 : was[1]; if (at < REM.from || at > REM.to) return no(`set ${clock(at)}: ${at < REM.from ? `${clock(REM.from)} is the earliest` : `${clock(REM.to)} is the latest`}`);
      const taken = x => l.some(r => r !== was && r[1] === x); if (taken(at)) return no(`set ${clock(at)} twice: ${clock([30, -30, 60, -60, 90, -90].map(x => at + x).find(x => x >= REM.from && x <= REM.to && !taken(x)))} is free`);
      if (any(dy)) delete o.d; else if (dy) { const s = schedOf(dy); if (!s?.days) return no('set those days'); if (s.days === 0x7F) delete o.d; else o.d = s.days; }
      if (any(hb)) delete o.h; else if (hb) { const x = S.habits.find(x => !x.check && (x.id === A.h[hb] || norm(x.name) === norm(hb))); if (!x) return no('find that habit'); o.h = x.id; }
      if (/^any$/i.test(words)) delete o.t; else if (words) { if ([...words].length > 25) return no('use those words: 25 letters at most'); o.t = words; }
      const r = [was?.[0] ?? remNew(l), at, ...(Object.keys(o).length ? [o] : [])]; setRems(was ? l.map(x => (x === was ? r : x)) : [...l, r]);
      const chip = `Reminder ${clock(at)}${[o.d && scheduleText({ days: o.d }), remHabit(o)?.name, o.t && `“${o.t}”`].filter(Boolean).map(x => ` · ${x}`).join('')}`; return S.nudge.on ? chip : [chip, 'Couldn’t ping: notifications are off'];
    }
    case 'remember': {
      const note = oneRow(v, 120); if (!note) return;
      S.notes = [...(S.notes || []).filter(x => norm(x) !== norm(note)), note].slice(-12); return `Remembered: ${note}`;
    }
    case 'forget': {
      const q = norm(v), before = (S.notes || []).length; if (!q) return no('find that memory');
      S.notes = (S.notes || []).filter(x => !norm(x).includes(q));
      return S.notes.length < before ? 'Forgotten' : no('find that memory');
    }
  }
  return no('do that');
}
// Shape it with Marco (spec 2B, 5, 5b): Marco's `plan` action { v: alias or "new", name, kind, why, cue, at, tiny, ifThen,
// swap, setup }. In a shaping chat the app sets id = the shaped habit, so the plan always replaces the vague wish and never
// adds a second habit, whatever v says. A plan with only `setup` is the setup step's update (setup saved, not done yet).
// A partial plan (a why, a tiny...) changes only what it gives: When and kind stay unless it gives a cue, a time, a kind or
// a name with a time; planAt resets only when the plan itself changed (planKey, as on the Edit page), so a remark about
// motivation never restarts the counted days. Returns the chip text ("Couldn’t …" when it didn't apply).
const oneLine = (x, n) => cut(String(x ?? '').replace(/\s+/g, ' ').trim(), n).trim();
// A plan name fits the name field (18): cut at a word, never mid-word, and never end on a joining word ("… by").
const JOINER = /\s+(by|at|of|in|on|to|for|with|the|a|an|and|or|before|after|till|until)$/i;
function planName(x) {
  const s = oneLine(x, 200); if (s.length <= 18) return s;
  const c = s.slice(0, 19), i = c.lastIndexOf(' ');
  let t = i > 0 ? c.slice(0, i) : cut(s, 18);
  while (JOINER.test(t)) t = t.replace(JOINER, '');
  t = t.replace(/[\s,;:–—-]+$/, '');
  return t.length >= 4 ? t : '';
}
const oneRow = (x, n) => cut(String(x ?? '').replace(/[\r\n\t]+/g, ' ').trim(), n);
function planAct(a, A) {
  const P = { name: planName(a.name), why: oneLine(a.why, 40), cue: oneLine(a.cue, 20), tiny: oneLine(a.tiny, 30), ifThen: oneLine(a.ifThen, 40), swap: oneLine(a.swap, 20), setup: oneLine(a.setup, 28) };
  const at = Number.isInteger(a.at) && a.at >= 0 && a.at < 1440 ? a.at : null, kind = KINDS.includes(a.kind) ? a.kind : null;
  const only = !!P.setup && !P.name && !P.why && !P.cue && !P.tiny && !P.ifThen && !P.swap && at == null && !kind;
  let h = a.id ? S.habits.find(x => x.id === a.id) : S.habits.find(x => x.id === A.h[a.v]);
  if (!h) {
    if (a.id || a.v !== 'new' || !P.name) return 'Couldn’t find that habit';
    if (habitsFull()) return 'Couldn’t add it: 9 habits max';
    if (S.habits.some(x => norm(x.name) === norm(P.name))) return `Already a habit: ${P.name}`;
    h = newHabit(P.name); S.habits.push(h);
  }
  if (h.check) return 'Couldn’t plan the check-in';
  const was = planKey(h), old = setupFor(h);
  if (!only) {
    let renamed = false;
    if (P.name && P.name !== h.name && !S.habits.some(x => x !== h && norm(x.name) === norm(P.name))) { h.name = P.name; h.voice = 'any'; renamed = true; }
    const when = !!P.cue || at != null || (renamed && nameTime(h.name) != null);   // only a plan that gives a When changes it
    if (when) {
      const fixed = [...WHEN, ...MOMENT].find(([l]) => l.toLowerCase() === P.cue.toLowerCase());
      const t = at ?? fixed?.[1] ?? nameTime(h.name);
      if (t != null) { h.at = t; h.cue = fixed?.[0] || P.cue || atText(t); } else { h.cue = P.cue; delete h.at; }
    }
    if (kind || when || renamed) h.kind = kind && !(kind === 'by' && atOf(h) == null) ? kind : kindOf(h.name, atOf(h) ?? undefined);
    for (const f of ['why', 'tiny', 'ifThen', 'swap']) if (P[f]) h[f] = P[f];
    if (hkind(h) === 'no' && !h.tiny) h.tiny = cleanTill(MOMENT.find(([l]) => l === h.cue)?.[0] || 'Evening');   // the bad-day version
    else if (hkind(h) !== 'no' && !P.tiny && autoTiny(h.tiny)) delete h.tiny;
    // An untouched setup template follows the new name and time (as on the Edit page); none fits = none.
    if (!P.setup && h.setup && !h.setupAt && old.includes(h.setup)) { const now = setupFor(h)[old.indexOf(h.setup)] ?? setupFor(h)[0]; if (now) h.setup = now; else delete h.setup; }
  }
  if (P.setup && P.setup !== h.setup) { h.setup = P.setup; delete h.setupAt; }
  if (was !== planKey(h)) h.planAt = todayKey();
  return only ? `Setup: ${P.setup}` : `Plan: ${h.name}`;
}
// The shaping chat's setup step, handled here with no AI call (spec 2B): a tapped setup is saved at once, "Done ✓" sets
// setupAt, "Later" keeps the setup for the home item's one return (not today: the chat was its first showing), "Skip"
// leaves the habit with no setup. offer = the no-AI setup step when a shaping turn fails (setupFor templates).
const habitById = id => S.habits.find(x => x.id === id && !x.check);
const shapeSU = {
  offer(id) { const h = habitById(id), s = h && !h.setupAt ? setupFor(h).slice(0, 2) : []; return s.length ? { q: `Make ${cueWord(h)} easy?`, s } : null; },
  pick(id, t) { const h = habitById(id), v = oneLine(t, 28); if (!h || !v) return; if (h.setup !== v) { h.setup = v; delete h.setupAt; h.planAt = todayKey(); } save(); },
  done(id) { const h = habitById(id); if (!h) return ''; h.setupAt = todayKey(); h.setupN = 2; joy(); save(); return `Set. ${cap(cueWord(h))} just got easier.`; },
  later(id) {
    const h = habitById(id); if (!h) return; const D = day();
    D.skip = [...D.skip.filter(i => i !== SU(h)), SU(h)];
    if (!(h.setupN >= 1)) { h.setupN = 1; h.setupDay = todayKey(); }
    save();
  },
  skip(id) { const h = habitById(id); if (h && !h.setupAt && h.setup) { delete h.setup; h.planAt = todayKey(); } save(); },
  // A failed shaping turn (spec 5b): the wish stays saved as is and gets the same home item, its first setup template,
  // whatever its kind (every shaped wish gets a setup, 2B). No template = nothing.
  fail(id) { const h = habitById(id); if (h && !h.setup) { const s = setupFor(h)[0]; if (s) h.setup = s; } },
  name: id => habitById(id)?.name || '',
};
// "today", "yesterday" or a YYYY-MM-DD within the last 14 days (never the future); null otherwise.
function whichDay(d, from) {
  const base = new Date(from + 'T12:00');
  if (!d || d === 'today') return from;
  if (d === 'yesterday') { base.setDate(base.getDate() - 1); return dk(base); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || dk(new Date(d + 'T12:00')) !== d) return null;     // no 02-30
  const diff = Math.round((base - new Date(d + 'T12:00')) / 864e5);
  return diff >= 0 && diff <= 14 ? d : null;
}

// ---------- Add / Edit habit: the When row, the plan fields, save (spec 2A, 3, 5) ----------
// Chat counts as offline with no connection, or for a while after it failed (10 min; 6 h when it's off or talked out).
// Everybody chats on a Claude key of their own (Ori, 2026-12-28). Only an account Ori chose runs on Ori's: the server decides that and says so
// at each look (acc().chat: 1 yes, 0 no, not there = not asked yet, then a message finds out).
const guest = () => { const A = acc(); return !!A.in && A.chat !== 0; }, noKey = () => !KEYS.get() && !guest();
const chatUp = () => !!FN_CHAT && !noKey() && navigator.onLine !== false
  && !(S.chatErr && S.chatErr.e !== 'addkey' && Date.now() - S.chatErr.at < (['limit', 'nokey'].includes(S.chatErr.e) ? 6 * 3600e3 : 600e3));
const shapeUp = () => shapeReady() && chatUp();          // Shape it with Marco: only once the shaping chat ships (step 8)
const talk = (extra = {}) => { if (noKey() && acc().in) accLook(60e3); return openChat({ S, key: CLOUD.key, face: () => me(mood(), 0, 0, { joy: boopM != null }), su: shapeSU, digest: () => digest(S, new Date(), chatMore()), aliases: () => ({ ...aliases(S), home: homeAsk()?.key }), today: () => todayKey(),
  apply: chatAct, save: () => { save(); }, onClose: () => render(), refresh: () => render(), down: () => !chatUp(),
  own: async () => { if (KEYS.get()) return { own: 1, key: KEYS.get() }; const tok = guest() && await accUp().then(m => m.token()); return tok ? { tok } : null; }, barred: () => { if (acc().in) accKeep({ chat: 0 }); }, noKey, askKey: () => { addEventListener('popstate', () => setTimeout(keySheet, 30), { once: true }); history.back(); }, ...extra }); };
const cap = s => s[0].toUpperCase() + s.slice(1);
// A new face, and what he does with it (solo.css): only Marco is drawn again, never home. poseEnd: his own face, or asleep again.
function poseUp(cls) { const w = app.querySelector('.mw'), box = w?.querySelector('.mbox'); if (!box) return; w.querySelector('.snz')?.remove(); w.classList.remove('boop', 'hop', 'sneeze', 'hic', 'spin', 'zz');
  box.innerHTML = homeFace({ joy: boopM != null }, !!w.querySelector('.vis')); if (cls) { void w.offsetWidth; w.classList.add(cls); } else if (asleep()) w.classList.add('zz'); }
function poseEnd() { boopM = pose = null; poseUp(); }
alive({ home: () => (layers.length || !document.getElementById('sheet').hidden || asleep() ? null : app.querySelector('.V3 .mw')), look: () => S.look, quiet: () => { held = Date.now(); },
  pet: on => { clearTimeout(boopT); if (on) { boopM = 1; pose = null; buzz(); poseUp(); } else poseEnd(); } });
let joyT;                                                // Marco's happy face for a moment (no full redraw of its own)
function joy() { boopM = 1; clearTimeout(joyT); joyT = setTimeout(() => { boopM = null; }, 2500); }
const tidyText = (id, max) => (document.getElementById(id)?.value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// What counts as the plan (planAt resets when it changes): a cue that only spells out the time is the same plan.
const planKey = h => JSON.stringify([hkind(h), h.cue && atOf(h) != null && h.cue === atText(atOf(h)) ? '' : h.cue ?? '', atOf(h), h.tiny ?? '', h.setup ?? '', h.days ?? 0, h.goal ?? 0]);
// Pick on the When row: redraw it only when it changed; a `no` habit's moment also fills the Edit page's tiny.
function setWhen(w, pick) {
  const kind = w.dataset.kind, nameAt = kind === 'no' ? null : nameTime(document.getElementById('n')?.value);
  Object.assign(w.dataset, { src: pick.src, cue: pick.cue || '', at: pick.at ?? '' });
  const html = whenRow(kind, pick, nameAt); if (w._h !== html) { w.innerHTML = html; w._h = html; }
  const t = document.getElementById('tiny');
  if (t && kind === 'no' && (!t.value.trim() || autoTiny(t.value))) t.value = pick.cue ? cleanTill(pick.cue) : '';
  else if (t && kind !== 'no' && autoTiny(t.value)) t.value = '';
}
// As the name is typed: the row follows the kind (When? / Riskiest moment?) and the name's time (pre-picked);
// a vague wish on Add gets Marco's mini line, "Shape it with Marco" and "Add as is" (only while chat is up).
function formSync() {
  const f = document.getElementById('habit'), w = f?.querySelector('.whn'); if (!w) return;
  const name = document.getElementById('n').value, kind = f.dataset.id && name.trim() === f.dataset.name0 ? f.dataset.kind0 : kindOf(name);
  const nameAt = kind === 'no' ? null : nameTime(name);
  let pick = { src: w.dataset.src, cue: w.dataset.cue, at: w.dataset.at === '' ? null : +w.dataset.at };
  if (kind !== w.dataset.kind) { w.dataset.kind = kind; pick = { src: 'auto' }; }
  if (['auto', 'name'].includes(pick.src) || (pick.src === 'own' && nameAt != null))
    pick = nameAt != null ? { src: 'name', cue: atText(nameAt), at: nameAt } : { src: 'auto', cue: '', at: null };
  setWhen(w, pick);
  if (!f.dataset.id) setVague(f, shapeUp() && vague(name));
}
// Save the Add / Edit page. Returns the habit, or null (empty name, 9 habits). planAt = today whenever the plan changed.
function saveForm(f) {
  const v = document.getElementById('n').value.trim(); if (!v) { document.getElementById('n').focus(); return null; }
  let x = S.habits.find(y => y.id === f.dataset.id), was = null;
  const w = f.querySelector('.whn'), cue = w?.dataset.cue || '', at = cue && w.dataset.at !== '' ? +w.dataset.at : null;
  if (!x) {
    if (habitsFull()) return null;
    const plan = cue ? { cue, at } : {};
    if (kindOf(v) === 'no' && MOMENT.some(([l]) => l === cue)) plan.tiny = cleanTill(cue);       // the bad-day version, for free
    x = newHabit(v, plan); S.habits.push(x);
  } else {
    const old = setupFor(x), oldName = x.name, oldKind = hkind(x); was = planKey(x);
    if (x.name !== v) x.kind = kindOf(v);                // the kind follows the name
    x.name = v;
    if (cue) { x.cue = at != null && /^By \d/.test(x.cue ?? '') && cue === atText(at) ? 'By ' + cue : cue; x.at = at; } else { delete x.cue; delete x.at; }   // "By 8pm" (from Marco) stays a "by"
    // No Tiny / Setup rows on Edit any more (Ori, 2026-12-21): they're kept; a `no` habit's moment still renames its bad day.
    if (oldName !== v && (hkind(x) !== oldKind || x.tiny === badDay(oldName))) delete x.tiny;   // an automatic step follows the name
    if (hkind(x) === 'no' && (!x.tiny || autoTiny(x.tiny))) x.tiny = cleanTill(MOMENT.find(([l]) => l === x.cue)?.[0] || 'Evening');
    else if (hkind(x) === 'do' && (!x.tiny || autoTiny(x.tiny))) { if (badDay(x.name)) x.tiny = badDay(x.name); else delete x.tiny; }
    let setup = x.setup ?? '';
    // An untouched setup that was a template follows the new name and time ("Alarm 8pm" → "Alarm 9pm"; none = none).
    if (setup && setup === x.setup && !x.setupAt && old.includes(setup)) { const now = setupFor(x); setup = now[old.indexOf(setup)] ?? now[0] ?? ''; }
    if (setup !== (x.setup ?? '')) {                     // a new setup: not done yet, offered once on home (never a 3rd time)
      if (setup) x.setup = setup; else delete x.setup;
      delete x.setupAt; if ((x.setupN || 0) < 2) { x.setupN = 1; x.setupDay = todayKey(); }
    }
    delete x.days; delete x.goal; if (f.dataset.nohrs) delete x.hours;
  }
  if (f.classList.contains('weekly')) x.goal = +document.getElementById('goal').value;
  else { const bits = [...f.querySelectorAll('.dz input')].reduce((a, i) => a | (i.checked ? 1 << +i.id.slice(1) : 0), 0); if (bits && bits !== 0x7F) x.days = bits; }
  if (f.dataset.icon && f.dataset.icon !== iconKey(v)) x.icon = f.dataset.icon; else delete x.icon;      // the one the name brings anyway goes on following the name
  if (was != null && was !== planKey(x)) x.planAt = todayKey();
  return x;
}

// A habit goes, its name and history stay (S.gone).
const gone = h => { S.gone = [...(S.gone || []).filter(g => g.id !== h.id), { ...h }].slice(-30); S.habits = S.habits.filter(y => y.id !== h.id); };

function act(a, el) {
  if (closing) return;                                   // a page is closing: ignore the extra tap
  if (a.startsWith('ac')) return void accAct(a, el);
  if (a !== 'friends' && a.startsWith('fr')) return void F.act(a, el);
  const id = el.dataset.id, D = day();
  const h = S.habits.find(x => x.id === id), t = S.todos.find(x => x.id === id);
  switch (a) {
    case 'done': {
      const n = queue()[0]; if (!n) return;
      if (n.type === 'habit') doneHabit(n.h); else { tick(n.t); toast(line('todo', spicy())); }
      break;
    }
    case 'later': {
      const n = queue()[0]; if (!n) return;
      const key = n.type === 'habit' ? n.h.id : n.t.id;
      D.skip = [...D.skip.filter(i => i !== key), key];
      toast(line('later', spicy()));
      break;
    }
    case 'ans': {
      const k = el.dataset.k, v = +el.dataset.v, inSheet = !!el.closest('#sheet');
      if (!inSheet && itemUnseen()) return;
      const feel = !!el.closest('.feel2');
      if (el.getAttribute('aria-pressed') === 'true') { const R = day(rk(k)); delete R[k]; if (k === 'day') { delete R.gut; delete R.dayAt; } save(); render(); if (feel) feelSheet(); else closeSheet(); break; }
      answer(k, v);
      if (inSheet && k === 'day' && v < 3) gutStep(); else if (feel) feelSheet(); else if (inSheet) closeSheet();
      break;
    }
    case 'gutskip': { const R = day(rk('gut')); R.skip = [...R.skip.filter(i => i !== 'gut'), 'gut']; closeSheet(); break; }
    case 'habit':                                        // the tile: its card (Mark done / Undo, Edit)
      if (!h) return;
      if (h.check) { feelSheet(); return; }
      openCard(h); return;
    case 'feel': feelSheet(); return;
    case 'tick':                                         // the circle: done in one tap
      if (!h) return;
      if (h.check) { feelSheet(); return; }
      if (D.done[h.id]) { openCard(h); return; }
      if (cant(h)) { openCard(h); return; }                              // a rest day, paused, or this week is full
      if (lateNow(h)) { openCard(h, null, false, true); return; }        // after the deadline: By 8 · Late first
      doneHabit(h); S.tapped = true;
      break;
    case 'cdone': if (h && !D.done[h.id] && !cant(h)) { if (lateNow(h)) { openCard(h, null, true, true); return; } doneHabit(h); S.tapped = true; save(); closePage(); } return;
    case 'cby': case 'clate': if (!h) return;
      if (!D.done[h.id]) { doneHabit(h, a === 'clate'); S.tapped = true; } else if (a === 'clate') (D.late ??= {})[h.id] = 1; else unset(D, 'late', h.id);      // done already: ticked on the lock screen, asked now
      save(); closePage(); F.redraw(); return;
    case 'cyday': if (h) openCard(h, el.classList.contains('sel') ? null : el.dataset.k, true, false, el.dataset.k.slice(0, 7)); return;   // select / unselect a past day, also Cancel
    case 'run': if (h) openCard(h); return;
    case 'cymon': if (h) openCard(h, null, true, false, el.dataset.m); return;     // another month; none = this one
    case 'cydone': if (h && !cant(h, el.dataset.k)) { markDone(el.dataset.k, h, true); if (markUp(h)) { save(); closePage(); return; } toast(spicy() ? 'Logged. I believe you.' : 'Logged'); save(); openCard(h, null, true, false, el.dataset.k.slice(0, 7)); } return;      // a round number: home shows it
    case 'cyundo': if (h) { unDone(day(el.dataset.k), h.id); save(); toast('Undone'); openCard(h, null, true, false, el.dataset.k.slice(0, 7)); } return;
    case 'cclose': case 'pgback': closePage(); return;
    case 'hedit': if (h) page(formHtml(h, { hrs: hrsTx(h), who: F.withRow(h) })); return;
    case 'hhours': el.closest('form').dataset.nohrs = 1; el.remove(); return;      // gone with Save, like everything on this page
    case 'hflex': { const f = el.closest('form'), on = !f.classList.contains('weekly'); f.classList.toggle('weekly', on); el.setAttribute('aria-checked', on);
      el.querySelector('.tg').classList.toggle('on', on); document.getElementById('flexTx').innerHTML = flexLine(on, +document.getElementById('goal').value); return; }
    case 'hstep': { const g = document.getElementById('goal'), n = Math.min(6, Math.max(1, +g.value + +el.dataset.v)); g.value = n;
      document.getElementById('wkTx').textContent = `${n}× a week`; el.parentNode.querySelectorAll('.stp').forEach(b => { b.disabled = b.dataset.v < 0 ? n <= 1 : n >= 6; }); document.getElementById('flexTx').innerHTML = flexLine(true, n); return; }
    case 'hsave': { const x = saveForm(el.closest('form')); if (x) { save(); closePage(true); const w = F.sharedWith(x); if (w?.days && x.planAt === todayKey() && w.days !== weekPlan(x)) { toast(`With ${w.name} it stays ${w.days === 7 ? 'daily' : w.days + ' a week'}.`, true); render(); } } return; }
    case 'hshape': {                                     // save it as is (nothing is lost if chat fails), then shape it in chat
      const x = saveForm(el.closest('form')); if (!x) return;           // a failed turn: shapeSU.fail
      save(); addEventListener('popstate', () => setTimeout(() => talk({ first: `Make “${x.name}” a plan with me.`, shape: { name: x.name, ...(Number.isFinite(x.at) ? { at: x.at } : {}) }, shapeId: x.id }), 30), { once: true });
      closePage(true); return;
    }
    case 'hwhen': {                                      // a When / Riskiest moment chip
      const w = el.closest('.whn'), v = el.dataset.v === 'Anytime' ? '' : el.dataset.v;
      setWhen(w, { src: !v ? 'any' : el.dataset.src || 'fixed', cue: v, at: v ? +el.dataset.at : null });
      return;
    }
    case 'lostyes': if (itemUnseen()) return; L.putBack(S, tnum()); toast('They’re on their way.'); break;
    case 'lostno': if (itemUnseen()) return; S.link.later = SES; break;
    case 'gadget': gadget(); return;
    case 'rank': { const n = +el.dataset.n, dull = el.dataset.dull === '1'; page(el.dataset.name ? friendRank(el.dataset.name, { n, dull }) : rankPage(rankView(S, todayKey(), onBreak))); return; }      // a tap on a badge: mine, or a friend's
    case 'rankshare': if (upPic) navigator.share({ files: [upPic] }).catch(() => {}); return;
    case 'places': placeSheet(); return;
    case 'looks': afterSheet(() => page(lookPage(S.look ?? 'none'))); return;
    case 'look': {                                       // tried on: only the big one and the frame change, nothing is saved yet
      const f = el.closest('.lkp'), v = el.dataset.v, b = f.querySelector('.lkb'), now = f.dataset.look === v ? 'none' : v;      // the one he has on: off
      f.dataset.look = now; f.querySelectorAll('.lk').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === now)); b.innerHTML = bigLook(now); b.classList.remove('hopl'); void b.offsetWidth; b.classList.add('hopl'); buzz(); return;
    }
    case 'lookon': { const v = el.closest('.lkp').dataset.look; if (v === 'none') delete S.look; else S.look = v; save(); closePage(); return; }
    case 'ckey': keySheet(); return;
    case 'ckeyno': KEYS.set(''); delete S.chatErr; closeSheet(); toast(noKey() ? 'Key removed. Chat is off.' : 'Key removed.'); break;
    case 'gvac': { const on = el.dataset.v === '1'; M?.tell('pause_all', { on }, 'all'); gadget({ vac: on }); return; }
    case 'gdemo': M?.tell('demo', {}); toast('Watch Marco!'); closeSheet(); return render();
    case 'gzone': M?.useZone(); gadget({ note: 'Marco’s clock will follow this phone.' }); return;
    case 'ginv': gadget({ code: '…' }); M?.invite().then(c => gadget({ code: String(c).replace(/^(\d{3})/, '$1 ') }), () => gadget({ note: 'Couldn’t get a code. Try again.' })); return;
    case 'alfix': if (itemUnseen() || queue()[0]?.type !== 'health') return; fixAlert(queue()[0].key); return;
    case 'allater': {                                    // 24 h; a second Later on the same alert = 7 days. The next alert waits.
      const q = queue()[0]; if (itemUnseen() || q?.type !== 'health') return;
      laterOn(q.key); HA = null; howTo = false;
      break;
    }
    case 'sudone': if (itemUnseen()) return; if (h) { h.setupAt = todayKey(); joy(); toast(LOCK.setupYes); } break;      // he says he will: agreed, not done
    case 'bday': if (h) sheet(`<h3>On a bad day</h3><input id="bdv" maxlength="30" autocomplete="off" value="${esc(h.tiny ?? '')}" placeholder="${esc(badDay(h.name) || 'The smallest version')}"><div class="acts"><div class="pri" data-act="bdsave" data-id="${h.id}" role="button">Save</div></div><div class="lnk" data-act="close" role="button">Close</div>`); return;
    case 'bdsave': if (h) { const v = oneLine(document.getElementById('bdv')?.value ?? '', 30); if (v || badDay(h.name)) h.tiny = v || badDay(h.name); else delete h.tiny; closeSheet(); if (h.tiny) toast('Got it. Bad days: ' + lc(h.tiny) + '.'); } break;
    case 'sulater': if (itemUnseen()) return; if (h) D.skip = [...D.skip.filter(i => i !== SU(h)), SU(h)]; break;
    case 'lnyes': case 'lnno': if (itemUnseen() || !h || id !== queue()[0]?.h?.id) return; lastNight([h], a === 'lnyes'); break;   // "Last night?" Yes · No
    case 'lnall': { if (itemUnseen()) return; const u = unknownY(); if (u.length) lastNight(u, true); break; }  // "all kept?" Yes: every one, 1 tap
    case 'lnone': if (itemUnseen()) return; D.skip = [...D.skip.filter(i => i !== 'ln1'), 'ln1']; break;     // One by one: the single asks
    // The review's items (spec 6): every answer sets planAt where the spec says so; the item is answered once.
    case 'rgo': if (itemUnseen()) return; if (S.back) S.back.done = 1; break;                          // "You're back" Go
    case 'rfix': case 'rkeep': case 'rgrow': {
      if (itemUnseen()) return;
      const q = queue()[0], k = todayKey(), x = q?.h;
      if (!x || !q.it || !({ rfix: ['fix'], rkeep: ['fix', 'grow'], rgrow: ['grow'] })[a].includes(q.type)) return;
      q.it.done = 1;
      if (a === 'rfix') { const r = rungOf(S, x, k); if (r) applyRung(x, r); joy(); toast(r?.step === 4 ? REV.paused : REV.fixed); }        // "Nice. Fresh start today."
      else if (a === 'rkeep') { const r = q.type === 'fix' && rungOf(S, x, k), more = r && dropTip(x, r); x.planAt = k; toast(more ? REV.next : REV.kept, true); }
      else { grow(x); x.planAt = k; joy(); toast(REV.fixed); }
      break;
    }
    case 'hpause': if (h) { h.paused = !h.paused; resumed(h); save(); toast(h.paused ? 'Paused' : 'Back on'); closePage(true); } return;
    case 'hdel':
      if (!h) return;
      if (S.habits.length <= 1) return void toast('Keep at least one habit');
      if (F.sharedWith(h)) return void F.act('frdel', el);          // it stops with a friend too: that page says what it means
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to delete'; return; }
      gone(h); save(); closePage(true); return;
    case 'undo': if (h && D.done[h.id]) { unDone(D, h.id); if (pg) { save(); closePage(); } else closeSheet(); toast(spicy() ? 'Undone. Never happened.' : 'Undone'); } break;
    case 'ww': showWorks(); return;
    case 'boop': {                                        // tap Marco: happy face in his own colour + one smooth squish.
      const w = document.querySelector('.mw'), box = w?.querySelector('.mbox');    // Only the face changes (no full redraw).
      if (!box) return;
      clearTimeout(boopT); if (asleep()) { pose = 'peek'; poseUp(); boopT = setTimeout(poseEnd, 1300); return; }      // one eye, and he sleeps on
      const k = surprise(![1, 4].includes(mood())); pose = k === 'wink' ? k : null; boopM = k === 'hic' || k === 'wink' ? null : 1; buzz(); poseUp(k === 'wink' || !k ? 'boop' : k);
      if (k === 'sneeze') setTimeout(() => { if (w.isConnected && w.classList.contains('sneeze')) w.insertAdjacentHTML('beforeend', drops()); }, 500);
      boopT = setTimeout(poseEnd, LASTS[k] ?? 1100);
      return;
    }
    case 'todo':
      if (!t) return drawTodos();
      if (el.closest('.tl')) { editing?.(); tick(t, !t.done); if (t.done) { ticked.add(t.id); buzz(); toast(line('todo', spicy())); } else said = null; save(); render(); return drawTodos(); }      // taken back: so is the praise
      tick(t); toast(line('todo', spicy())); closeSheet(); break;
    case 'all': todoList(); return;
    case 'tedit': editing?.(); editTodo(id); return;
    case 'tup': moveTodo(id, -1); return;
    case 'tdown': moveTodo(id, 1); return;
    case 'tdel': killTodo(id); return;
    case 'log': logSheet(); return;
    case 'ask': askSheet(el.dataset.k); return;
    case 'addtodo': todoList(true); return;
    case 'addhabit': afterSheet(() => page(formHtml(null, { chat: shapeUp() }))); return;
    case 'save': {                                        // the add line of the list: the next one can be typed at once
      const n = addTodo(); if (!n) return; drawTodos('Added'); seeTodo(); n.focus({ preventScroll: true });
      return;
    }
    case 'menu': settings(); return;
    case 'chat': if (Date.now() - barAt < 450) return; talk(); return;
    case 'snap': if (Date.now() - barAt < 450) return; if (noKey()) talk(); else pickPhoto('cam', l => talk({ snap: l }), true); return;      // one tap to the camera, then his chat with the photo in the box: a meal (Ori, 2026-12-30)
    // Friends (friends.js), also where it isn't on yet: that page takes an invite.
    case 'friends': F.show(); return;
    case 'voice': S.spicy = el.dataset.v === '1'; save(); settings(); render(); return;
    case 'nudge': nudge(el.dataset.v === '1'); return;
    case 'remadd': remAdd(); save(); remDraw(); return;
    case 'rm':
      if (h) S.gone = [...(S.gone || []).filter(g => g.id !== h.id), { ...h }].slice(-30);   // keep the name so history still reads right
      S.habits = S.habits.filter(x => x.id !== id); save(); settings(); render(); return;
    case 'close': addTodo(); closeSheet(); return;
    case 'backup': backupSheet(); return;
    case 'bkold': if (S.bks?.length === 1 && !kept().length) restore(S.bks[0]); else accUp().then(m => m.old()).catch(() => backupSheet('No connection. Try again.')); return;
    case 'install': afterSheet(showInstall); return;
    case 'hpick': { const x = IDEAS[+el.dataset.v]; if (S.habits.some(y => !y.check)) return;
      const { name, ...more } = x; S.habits.push(newHabit(name, more)); save(); closePage(); return; }
    case 'icons': { const f = el.closest('form'), n = document.getElementById('n'); n.blur(); page(iconSheet(f.dataset.icon || iconKey(n.value) || 'sprout'), 'pg shp'); return; }
    case 'icon': { const f = document.getElementById('habit'), n = document.getElementById('n').value; f.dataset.icon = el.dataset.v; document.getElementById('ico').innerHTML = formIcon(n, el.dataset.v); el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); buzz(); closePage(); return; }
    case 'hown': page(formHtml(null, { chat: shapeUp() })); return;
    case 'hcode': if (F.codes()) return void F.act('frpaste', el); addEventListener('popstate', () => setTimeout(() => backupSheet(), 30), { once: true }); closePage(); return;
    case 'bugyes': if (itemUnseen() || queue()[0]?.type !== 'bug') return; bugYes(); return;
    case 'bugno': if (itemUnseen() || queue()[0]?.type !== 'bug') return; S.bugged = 'no'; break;
    case 'instno': instShut(); return;
    case 'instadd': P.tap().then(ok => { if (!inst) return; if (ok) instPage({ at: 'done' }); else instShut(); }); return;
    case 'instcode': if (inst?.save === 'fail') { saveFirst(); return; }
      copy(S.bk).then(ok => (ok ? instSay('Copied. Paste it there.') : instSay('Hold to copy: ', S.bk))); return;
    case 'insthas': { const o = inst, step = el.dataset.v; if (!o?.friend || o.step) return; copy(P.address(o.friend.code)).then(copied => { if (inst === o) instPage({ ...o, step, copied }); }); return; }
    case 'instback': if (inst) instPage({ ...inst, step: '' }); return;
    case 'instlink': { const to = P.address(inst?.friend?.code || F.waiting()); copy(to).then(ok => (ok ? instSay('Copied. Paste it there.') : instSay('Hold to copy: ', to))); return; }
    case 'bkcopy': copy(S.bk).then(ok => backupSheet(ok ? 'Copied.' : 'Hold the code to copy it.')); return;
    case 'bkyes': if (restoring?.state) { const { state, at, copy } = restoring; restoring = null; putBack(state, at, copy); } return;
  }
  save(); render();
}

const who = async () => (linked() && M ? { token: await M.token(), dev: S.link.dev } : null);
// One at a time, in the order they were asked, and the last tap wins: a sign-up still on its way never turns them on again after Off.
// how: '' = his tap in Settings, 'chat' = he asked for it in chat, 'auto' = by itself (right after linking, or the cloud forgot
// this phone). Answers whether it worked.
let taps = 0, turn = Promise.resolve();
function nudge(on, how = '', anew = false) {
  const auto = how === 'auto'; if (!auto) taps++; const mine = taps; if (!on && !auto) { S.nudge.on = false; if (S.hello) S.bugged ??= 'no'; persist(); }
  if (!how) document.querySelectorAll('#sheet [data-act="nudge"]').forEach(x => x.classList.toggle('on', (x.dataset.v === '1') === !!on));      // the switch moves with the tap; what came of it is drawn after
  return turn = turn.then(() => (auto && (mine !== taps || (!on && S.nudge.on)) ? false : setNudge(on, how, anew, () => mine === taps)));
}
async function setNudge(on, how, anew, last) {
  let ok = true;
  try {
    if (on) { await N.turnOn(S.secret, snapshot(), await who(), anew); if (last()) { S.nudge.on = true; if (linked()) M?.oldReminders(true); } }
    else await N.turnOff(S.secret);
    note = '';
  } catch (e) {
    ok = false; if (!how) note = String(e.message) === 'blocked' ? 'Blocked in your phone settings' : 'Couldn’t reach the cloud. Try again.';
  }
  save(); if (!how && last() && document.querySelector('#sheet:not([hidden]) [data-act="nudge"]')) settings(); return ok;      // closed meanwhile: it stays closed
}

// "Done" on the lock screen after its hours were over: the tick stays, and the app asks once whether it was in time (the card's By · Late).
// Two of them: one after the other. A page is open: when it closes.
let asked = [];
const askLate = () => { if (closing || !clear()) return; asked = asked.filter(id => S.habits.some(x => x.id === id && isDone(x) && lateNow(x))); const id = asked.shift(); if (id) openCard(S.habits.find(x => x.id === id), null, false, true); };
addEventListener('popstate', () => { if (asked.length) setTimeout(askLate, 300); });
// Answers given on the lock screen (sw.js keeps them until the app opens).
async function inbox() {
  let marked = null;
  try {
    const c = await caches.open('solo-inbox');
    for (const r of await c.keys()) {
      const m = await (await c.match(r)).json(); await c.delete(r);
      if (/^\d{4}-\d\d-\d\d$/.test(m.day) && m.day > inboxLast) inboxLast = m.day;      // a push answer: not a silent day
      if (m.k === 'on') continue;                         // On it (a cue push): seen only, it logs nothing (spec 2C)
      if (m.k === 'todo') { const x = S.todos.find(y => y.id === String(m.v)); if (x) tick(x); continue; }
      const D = day(m.day);
      if (m.k === 'done') { const x = S.habits.find(y => y.id === m.v); if (x) { if (!D.done[x.id]) marked = x; markDone(m.day, x); const w = m.day === todayKey() && windowOf(S, x), at = w && Number.isFinite(m.at) ? wall(new Date(m.at)) : null; if (at && w.to != null && (at.getHours() < 4 && !marcoClock() ? 1440 : 0) + at.getHours() * 60 + at.getMinutes() >= w.to) asked = [...asked.filter(i => i !== x.id), x.id]; if (linked()) L.tapped(S, x, m.day, m.at, tnum()); } else D.done[m.v] = 1; }
      else if (m.k === 'later') D.skip = [...D.skip.filter(i => i !== m.v), m.v];
      else if (['sleep', 'day', 'gut'].includes(m.k)) D[m.k] = m.v;
    }
  } catch {}
  if (marked) markUp(marked);
}

// ---------- start ----------
const app = document.getElementById('app');
// Mood colour (Ori, 2026-12-17): the Marco app's tint (mood 24% into the base at the top, a soft glow behind Marco),
// painted on the whole page so it reaches both edges, and fading to near-black at the very top so it melts into a dark status bar.
function washAt(m) {
  const A = /^#[0-9a-f]{6}$/i.test(m) ? [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16)) : null, B = [18, 11, 17]; if (!A) return;
  const r = document.documentElement.style; r.setProperty('--mood', m);
  r.setProperty('--sb', '#' + A.map((v, i) => Math.round(v * .24 + B[i] * .76).toString(16).padStart(2, '0')).join(''));
}
// Marco's line fades in when its words change (a toast and back), instead of jumping (Ori, 2026-12-17).
let lastLine = null;
// A friend's Marco beside mine, while home tells about them (design/solo/friends/flow2/a-or-c/FINAL.png, 1): mine moves 40 px to the left,
// more only when their name needs the room, as far as the cards' edge. Then the name gets a little smaller, or takes two rows.
function fitVis() {
  const m = app.querySelector('.mw'), v = m?.querySelector('.vis:not(.bye)'), b = v?.querySelector('b'); if (!m) return 0; if (!v) { m.style.translate = ''; return 0; }
  const half = m.parentElement.clientWidth / 2, most = Math.max(0, half - m.offsetWidth * .486), name = v.offsetLeft + v.offsetWidth + 8 - m.offsetWidth / 2; let x = Math.min(40, most);      // name = where it starts, from my middle
  if (b) {
    const z = m.getBoundingClientRect().width / m.offsetWidth || 1, wide = () => { const r = document.createRange(); r.selectNodeContents(b); return Math.ceil(r.getBoundingClientRect().width / z); }, room = half + most - name;
    let f = 14; const smaller = (min, big) => { b.style.fontSize = f + 'px'; while (big() && f > min) b.style.fontSize = (f -= .5) + 'px'; }; b.style.cssText = ''; smaller(12.5, () => wide() > room);
    if (wide() > room) { f = 14; b.style.cssText = `width:${room + 4}px;white-space:normal;margin-left:-4px`; smaller(11, () => b.scrollWidth > b.clientWidth); b.style.width = Math.min(room + 4, wide() + 1) + 'px'; }      // -4: closer to him
    x = Math.min(most, Math.max(x, name + wide() - half));
  }
  sayVis(m, v, half + x); m.style.translate = `${-x}px`; return x;
}
// What he says stands over him: 118 px at most, ends where the cards end, never lies on my ring. No room for it: how many, on his ring.
function sayVis(m, v, end) {
  const w = v.querySelector('.wrd'); if (!w) return; v.classList.remove('few'); w.style.cssText = ''; const R = m.offsetWidth * .486, mid = m.offsetWidth / 2, up = v.offsetTop - 7;      // up = where it ends, from my top
  const free = h => { const far = Math.max(0, mid - up, up - h - mid); return end - (far < R ? Math.sqrt(R * R - far * far) : 0) - 9; };
  // A word that is too long makes it smaller, then all of it is one row that ends in "…": never a word in two.
  const t = w.querySelector('i'), wide = () => t.scrollWidth > t.clientWidth, put = () => { for (let i = 0; i < 2; i++) w.style.maxWidth = Math.min(118, free(w.offsetHeight)) + 'px'; }; w.classList.remove('cutl'); put(); for (let f = 14; wide() && f >= 12.5; f -= .5) { w.style.fontSize = f + 'px'; put(); } if (wide()) { w.classList.add('cutl'); put(); } const room = parseFloat(w.style.maxWidth); if (room < 62) return v.classList.add('few');
  const r = document.createRange(); r.selectNodeContents(w.matches('.pic') ? w : w.firstChild); const z = m.getBoundingClientRect().width / m.offsetWidth || 1, s = getComputedStyle(w); w.style.width = Math.min(room, Math.ceil(r.getBoundingClientRect().width / z) + 1 + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight)) + 'px';      // two rows: no wider than the longer one
  const W = w.offsetWidth, at = v.offsetLeft + v.offsetWidth / 2 + 14, left = Math.max(mid + end - free(w.offsetHeight), Math.min(mid + end - W, at - W / 2));      // a short word stands over him, not over his name
  w.style.left = left - v.offsetLeft + 'px'; w.style.setProperty('--at', Math.max(14, Math.min(W - 26, at - left)) + 'px');
}
// He comes and goes calmly: from wherever the two stand right now, so another redraw on the way is no jump. The first picture of an open stands at once.
const VIS = { duration: 420, easing: 'cubic-bezier(.3,.7,.2,1)' }, visNow = () => { const m = app.querySelector('.mw'), v = m?.querySelector('.vis'); return m && { x: -parseFloat(getComputedStyle(m).translate) || 0, v, o: v ? +getComputedStyle(v).opacity : 0 }; };
function moveVis(was) {
  const x = fitVis(), m = app.querySelector('.mw'), v = m?.querySelector('.vis'); if (!was || !m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (Math.abs(was.x - x) > .5) m.animate([{ translate: `${-was.x}px` }, { translate: `${-x}px` }], VIS);
  if (v && was.o < 1) v.animate([{ opacity: was.o, scale: .85 + .15 * was.o }, { opacity: 1, scale: 1 }], VIS);
  if (!v && was.v) { was.v.classList.add('bye'); m.append(was.v); was.v.animate([{ opacity: was.o, scale: 1 }, { opacity: 0, scale: .85 }], { ...VIS, duration: 240, fill: 'forwards' }).finished.then(() => was.v.remove(), () => {}); }
}
function render() {
  rankSoon();
  const was = visNow(); app.innerHTML = home(); fit(); fitRun(); moveVis(was); fitTiles(); fitTodos();          // the names first: a 2-line name makes its row taller
  const w = app.querySelector('.wash'), r = document.documentElement.style;   // the mood colour fills the whole screen (behind the page)
  if (w) washAt(w.style.getPropertyValue('--mood').trim());
  const h = app.querySelector('.V3 h2'), t = h?.textContent;
  if (h && lastLine != null && t !== lastLine) h.classList.add('swap');
  lastLine = t ?? null;
}
// Not enough room for every to-do row: drop the last ones and count them in "N more" on the last row left.
function fitTodos() {
  const z = app.querySelector('.tz'); if (!z) return;
  const rows = () => [...z.querySelectorAll('.todo')];
  if (z.querySelector('.todo') && z.scrollHeight > z.clientHeight + 1) z.querySelector('.hw')?.remove();       // to-dos come first: the card gives way
  while (rows().length > 1 && z.scrollHeight > z.clientHeight + 1) {
    rows().at(-1).remove();
    const left = rows(), last = left.at(-1), extra = +z.dataset.open - left.length;
    last.querySelector('.more')?.remove();
    last.insertAdjacentHTML('beforeend', `<span class="more" data-act="all" role="button">${extra} more</span>`);
    z.className = `tz n${left.length}`;
  }
}
// Habit names stay one line: shrink each name until it fits (never below 11px), no "…" (Ori, 2026-12-17).
// Measured as the text's real width (scrollWidth is rounded, so a line 0.2px too wide was never shrunk and got cut with "…").
// The width is divided by the element's own scale (small phones scale the app, a line animates in) to compare like with like.
function over(el, spare = .5) {                         // spare = -.5: a box that is as wide as its text isn't too narrow
  if (el.tagName === 'INPUT') return el.scrollWidth > el.clientWidth;
  const r = document.createRange(); r.selectNodeContents(el);
  const z = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
  return r.getBoundingClientRect().width / (z || 1) > el.clientWidth - spare;
}
function shrink(el, min = 9, spare = .5) {              // one line, always: smaller letters until it fits
  el.style.fontSize = ''; let f = parseFloat(getComputedStyle(el).fontSize);
  while (over(el, spare) && f > min) el.style.fontSize = (f -= .5) + 'px';
}
// A card name that can't fit one line at 13px (an 18-char plan name like "Laptop shut by 8pm" in 3 columns) takes 2 lines
// instead of shrinking to unreadable or being cut (wave 8 review): 14px, smaller only if 2 lines still don't hold it.
// All 2-line names share one size, so cards side by side match.
function fitName(b) {
  b.classList.remove('two'); shrink(b, b.closest('.nine') ? 11.5 : 13); if (!over(b)) return;
  b.classList.add('two'); b.style.fontSize = ''; let f = parseFloat(getComputedStyle(b).fontSize);
  const big = () => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1;
  while (big() && f > 10) b.style.fontSize = (f -= .5) + 'px';
}
function fitTiles() {
  const bs = [...app.querySelectorAll('.tile b')]; bs.forEach(fitName);
  const two = bs.filter(b => b.classList.contains('two')), f = Math.min(...two.map(b => parseFloat(getComputedStyle(b).fontSize)));
  two.forEach(b => { b.style.fontSize = f + 'px'; });
  app.querySelectorAll('.hw .wt b').forEach(b => shrink(b, 14));
}
// A Friends page (.du): names and lines on one row each, three rows of habits at most, two on a low phone (the rest behind More), and when the phone is too
// low for the middle, all of it gets smaller evenly. Over the bar, with more rows than one screen takes, the faces get small first, then go (as on a low phone).
function fitDu(p, max = 3) {
  p.querySelectorAll('.ch.two').forEach(box => {
    const all = [...box.children], more = all.pop(), rows = () => new Set(all.concat(more).filter(b => !b.hidden).map(b => b.offsetTop)).size; all.forEach(b => { b.hidden = false; }); more.hidden = true; if (rows() <= max) return;
    more.hidden = false; for (const b of [...all].reverse()) { if (rows() <= max) break; if (!b.classList.contains('on')) b.hidden = true; }
  });
  const m = p.querySelector('.du-m'); if (!m) return; m.classList.remove('nof', 'sm', 'roll'); m.style.setProperty('--dz', 1); const names = () => { p.querySelectorAll('.du h2').forEach(h => { h.style.overflowWrap = ''; shrink(h, 18); }); p.querySelectorAll('.fp h2.wr').forEach(h => { if (over(h)) h.style.overflowWrap = 'anywhere'; let f = parseFloat(getComputedStyle(h).fontSize); while (f > 16 && h.offsetHeight > 2.5 * parseFloat(getComputedStyle(h).lineHeight)) { h.style.fontSize = (f -= 1) + 'px'; h.style.lineHeight = 1.2; } }); p.querySelectorAll('.hcd.two .tx b').forEach(b => { b.classList.remove('wr'); b.style.overflowWrap = ''; shrink(b, 14, -.5); if (over(b, -.5)) { b.style.fontSize = ''; b.classList.add('wr'); let f = parseFloat(getComputedStyle(b).fontSize); while (f > 11 && b.scrollWidth > b.clientWidth) b.style.fontSize = (f -= .5) + 'px'; if (b.scrollWidth > b.clientWidth) b.style.overflowWrap = 'anywhere'; } }); p.querySelectorAll('.pal b,.g-faces b,.wkg > span,.fs span,.du .bc-h b,.du .o-b .habit b,.ping2 b,.du .quiet,.fb-s').forEach(b => shrink(b, 11, -.5)); p.querySelectorAll('.g-faces .nb').forEach(n => { const [b, k] = n.children; k.hidden = false; shrink(b, 11, -.5); if (parseFloat(b.style.fontSize || 14) < 12.5) { k.hidden = true; shrink(b, 11, -.5); } }); p.querySelectorAll('.bd-top .ttl').forEach(b => shrink(b, 13, -.5));
    p.querySelectorAll('.fcd small:not(.msg),.hcd small').forEach(b => { b.classList.remove('wr'); shrink(b, 12, -.5); if (over(b, -.5)) { b.style.fontSize = ''; b.classList.add('wr'); } });
    p.querySelectorAll('.du p,.du .o-b .st b,.du .o-b .msg').forEach(b => { b.classList.remove('wr'); shrink(b, b.matches('.msg') ? 15 : 13, -.5); if (over(b, -.5)) { b.style.fontSize = ''; b.classList.add('wr'); } }); }; names();      // the longest name with the longest stake: two rows, never tiny
  const css = getComputedStyle(m), have = m.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom), t = document.createElement('i'); let z = 1;
  t.style.cssText = 'position:absolute;height:100px;zoom:.5'; m.append(t); const own = t.getBoundingClientRect().height > 60; t.remove();      // Apple's engine tells the size of a shrunk box as if it weren't
  for (let i = 0; i < 6; i++) { const all = [...m.children].filter(e => e.getClientRects().length), need = (all.at(-1).getBoundingClientRect().bottom - all[0].getBoundingClientRect().top) * (own ? z : 1); if (need <= have + .5) break; if (max > 2 && p.querySelector('.ch.two')) return fitDu(p, 2); if (z === 1 && have / need < .985 && m.closest('.duel.gb') && !m.classList.contains('sm')) { m.classList.add('sm'); names(); continue; } if (have / need < .93 && z === 1 && m.closest('.wb') && all.some(e => e.matches('.twin'))) { m.classList.add(m.classList.contains('sm') ? 'nof' : 'sm'); names(); continue; } z = Math.max(.6, z * have / need - .004); if (z < (m.closest('.frs') ? .93 : .8) && m.closest('.fls')) { z = 1; m.classList.add('roll'); } m.style.setProperty('--dz', z.toFixed(3)); names(); if (m.matches('.roll')) break; }
}
// A photo is seen whole, its time too (it stands in the lower corner): its box takes its shape, narrower where the window is low.
const fitShot = e => { e.style.width = ''; const r = +e.style.getPropertyValue('--r'), w = e.offsetHeight * r; if (w > 0 && w < e.offsetWidth - 1) e.style.width = `${w}px`; const q = e.offsetWidth / (e.offsetHeight || 1); e.classList.toggle('all', Math.min(r, q) / Math.max(r, q) < .985); };
const fitPage = (p = pg) => { if (!p) return; const pl = p.querySelector('.cy .plan span'); if (pl) shrink(pl, 11, -.5); const nr = p.querySelector('.cy-s'); if (nr) shrink(nr, 11, -.5); const nm = p.querySelector('.cy h4'); if (nm && nm.scrollWidth > nm.clientWidth) nm.classList.add('l2'); if (p.querySelector('.du')) fitDu(p); p.querySelectorAll('.snp').forEach(fitShot); if (p.matches('.shp')) { p.querySelectorAll('.sh h3').forEach(h => shrink(h, 14)); p.querySelectorAll('.sh .go,.sh .lt').forEach(b => shrink(b, 12, 28)); p.querySelectorAll('.set b:not(.no)').forEach(b => shrink(b, 13, -.5)); } p.querySelectorAll('.open2 h4').forEach(h => shrink(h, 14)); const n = p.querySelector('#n'); if (n) shrink(n, 18); };
// Marco's big line always stays one row: shrink the letters until it fits (never below 18px).
// The review's lines carry shorter versions in data-alt (a line, or [line, sub] when the shorter line drops the habit's
// name, so the sub names it). A shorter line near full size beats a long one shrunk hard: first the first version that
// fits at 24px or more, only then down to 18px. Each fit starts again from the full line (the real font may arrive later).
// The review's sub (it may carry the name) shrinks to fit too, never below 12px.
function fit() {
  const h = app.querySelector('.V3 h2'); if (!h) return;
  const size = min => { h.style.fontSize = ''; let f = parseFloat(getComputedStyle(h).fontSize); while (over(h) && f > min) h.style.fontSize = (f -= 1) + 'px'; return !over(h); };
  let alts = []; try { alts = JSON.parse(h.dataset.alt || '[]'); } catch {}
  const l2 = h.nextElementSibling;
  if (alts.length) {
    h._t0 ??= h.textContent; h._l2 ??= l2?.innerHTML;
    const put = a => { const [t, s] = Array.isArray(a) ? a : [a]; if (h.textContent !== t) h.textContent = t;
      if (l2) { const sub = s != null ? esc(s) + (/<span class="pill.*/s.exec(h._l2)?.[0] ?? '') : h._l2; if (l2.innerHTML !== sub) l2.innerHTML = sub; } };
    const all = [h._t0, ...alts];
    [24, 18].some(min => all.some(a => (put(a), size(min))));
  } else size(18);
  if (h.dataset.rev && l2) shrink(l2, 12);
  // The check-in pill beside it is always whole: the words before it get a little smaller, then a long name gets shorter.
  else if (l2?.querySelector('.pill')) { const t = l2.firstChild, own = t.nodeType === 3 && t.nextSibling.nodeType === 1; if (own) t.data = t._all ??= t.data; shrink(l2, 13); if (own) for (let n = t._all.length - 1; n > 5 && over(l2); n--) t.data = wholeName({ name: t._all }, n); }
}

document.addEventListener('click', e => { if (Date.now() - held < 400) return; const el = e.target.closest('[data-act]'); if (el) { e.stopPropagation(); act(el.dataset.act, el); } });
document.addEventListener('submit', e => { if (e.target.id === 'habit') { e.preventDefault();
  if (e.target.classList.contains('vague') || ['tiny', 'setup'].includes(document.activeElement?.id)) return void document.activeElement?.blur();   // a vague wish: Enter only closes the keyboard, so the choice is seen
  return void act('hsave', e.target.querySelector('[data-act=hsave]')); } if (!e.target.dataset.form) return; e.preventDefault();
  if (e.target.dataset.form.startsWith('fr')) return void F.submit(e.target);
  if (e.target.dataset.form.startsWith('ac')) return void accAct(e.target.dataset.form, e.target);
  if (e.target.dataset.form === 'restore') return void restore(document.getElementById('bkc').value);
  if (e.target.dataset.form === 'gcode') return void gcode(document.getElementById('gc').value);
  if (e.target.dataset.form === 'ckey') return void newKey(document.getElementById('ck').value);
  act('save', e.target.querySelector('[data-first]') || e.target.querySelector('[data-act=save]')); });
document.addEventListener('input', e => { if (e.target.id !== 'n') return; const i = document.getElementById('ico'); if (i) i.innerHTML = formIcon(e.target.value, i.closest('form').dataset.icon); shrink(e.target, 18); formSync(); });
document.addEventListener('change', e => {
  const k = e.target.dataset?.time, n = +e.target.dataset?.rem; if (n) { const v = e.target.value; setRems(v === 'x' ? rems().filter(r => r[0] !== n) : rems().map(r => (r[0] === n ? [n, +v, ...r.slice(2)] : r))); save(); remDraw(v === 'x' ? 0 : n); } else if (k) { S.nudge[k] = +e.target.value; save(); }
  if (e.target.dataset?.g && M) { const q = g => +document.querySelector(`[data-g=${g}]`).value, a = { bright: q('bright'), bed: q('bed'), wake: q('wake') }; M.now.screen = a; M.tell('settings', a); }
  if (e.target.id === 'wtime' && /^\d\d:\d\d/.test(e.target.value)) {     // Pick time: the phone's own time picker
    const [hh, mm] = e.target.value.split(':').map(Number), at = hh * 60 + mm, n = document.getElementById('n');
    if (e.target.dataset.name && n) {                                  // the name follows the time, am/pm included
      const t = nameAt(n.value, at); if (t) { n.value = t; shrink(n, 18); }
      return void formSync();
    }   // the name follows the time
    setWhen(e.target.closest('.whn'), { src: 'own', cue: atText(at), at });
  }
});
document.addEventListener('click', e => { if (e.target.id === 'wtime') try { e.target.showPicker(); } catch {} }, true);
addEventListener('online', formSync); addEventListener('offline', formSync);
document.getElementById('sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && performance.now() - shAt > 350) { addTodo(); closeSheet(); } });
// Small phones: home and the cards shrink evenly (solo.css --z) instead of squeezing (Ori, 2026-12-17). Designed for 360 x 660 and up.
let wideAt = 0, tall = 0;                                 // tall = the height without a keyboard
function scaleApp() { if (listUp() && innerWidth === wideAt) return; wideAt = innerWidth; tall = innerHeight;      // the to-do list is open and only the height changed: that's the keyboard, nothing gets smaller
  const z = Math.min(1, innerHeight / 660, innerWidth / 360); document.documentElement.style.setProperty('--z', z < .99 ? z.toFixed(3) : 1); }
scaleApp();
addEventListener('resize', () => { scaleApp(); render(); layers.forEach(fitPage); typingTodo(); });
// The keyboard lies over the page on most phones: --kb = how much of it, for the sheets that stand on it (friends.js does the same once Friends is on).
const typingTodo = () => { const f = document.activeElement; if (listUp() && f?.matches('.te')) seeTodo(f.closest('.todo')); else if (listUp() && document.activeElement?.id === 'nm') seeTodo(); };
{ const vv = window.visualViewport, lift = () => { document.documentElement.style.setProperty('--kb', keys(vv) + 'px'); document.getElementById('sheet').classList.toggle('kb', tall - vv.height > 120); typingTodo(); edges(); }; if (vv) for (const it of ['resize', 'scroll']) vv.addEventListener(it, lift); }
const refit = () => { fit(); fitRun(); fitVis(); fitTiles(); fitPage(); };
document.fonts?.ready.then(refit); document.fonts?.addEventListener?.('loadingdone', refit);   // names measured again once the real font is in, so none is cut
// Updates (Ori, 2026-12-21): Android resumes the app without reloading it, so a new version never showed. On each return
// ask for a new version; once one has taken over, the next return to the home screen reloads (never mid-page, nothing lost).
let stale = false;
const hadSW = !!navigator.serviceWorker?.controller;
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (hadSW) stale = true; });
const askUpdate = () => navigator.serviceWorker?.getRegistration?.().then(r => r?.update()).catch(() => {});
// Another open copy saved: show its data here too.
addEventListener('storage', e => { if (e.key === KEY && reread()) { Ik = ''; zone(); if (!layers.length && document.getElementById('sheet').hidden) render(); else drawTodos(); } });
// Linked: hear from Marco first (2.5 s at most), so days he was ticked on the desk never look like days away.
const heard = async () => { if (M ? linked() : hasMarco()) await Promise.race([M ? M.pull() : upAgain(), new Promise(r => setTimeout(r, 2500))]); };
document.addEventListener('visibilitychange', async () => { if (!document.hidden && reread()) { Ik = ''; zone(); } if (!document.hidden && stale && !F.busy() && !layers.length && document.getElementById('sheet').hidden) return location.reload();
  if (!document.hidden) askUpdate();
  if (!document.hidden) { await inbox(); await pipes(); await heard(); SES = uid(); opened(); save(); render(); askLate(); drawTodos(); F.pull(); setTimeout(checkNew, 400); accStart(); } });
// A new day while open: the review runs for it (the week's item, an early Fix).
let revDay = todayKey();
setInterval(() => { if (document.hidden) return; upAgain(); if (todayKey() !== revDay) { revDay = todayKey(); opened(); save(); } if (document.getElementById('sheet').hidden) render(); }, 60_000);   // new day, evening check-in

// ---------- friends (friends.js): the hands it works with ----------
F.init({
  get S() { return S; }, update: HANDS.update, save, render, page, top: () => pg, closePage, clear: () => !closing && clear(),
  today: () => todayKey(), mins: () => mins(), session: () => SES, tz: () => (linked() && S.link.tz) || Intl.DateTimeFormat().resolvedOptions().timeZone, mid: () => !!marcoClock(),
  asked: () => { const q = queue()[0]; return q?.type === 'friend' && !itemUnseen() ? q.f : null; },
  signedIn: () => { const A = acc(); return A.in ? true : A.over === 1 ? null : false; }, token: () => accUp().then(m => m.token()),      // the account, so Friends knows whose name it is. over: 1 = it ended by itself, 2 = he tapped "Sign out"
  spicy: () => spicy(), cant: (h, k) => !!cant(h, k), mark: (k, h, yes) => { if (yes) markDone(k, h, k !== todayKey()); else unDone(day(k), h.id); }, done: h => { if (shut(h)) { openCard(h, null, false, true); return false; } doneHabit(h); S.tapped = true; }, shut: h => shut(h), told: t => { toast(t, true); render(); }, remove: gone, wake: h => { h.paused = false; resumed(h); },
  deskNow: () => (linked() && S.nudge.on ? S.secret : null),                   // what's ticked on his desk Marco counts too: the cloud finds it by this phone's reminders
  rank: ranked, newHabit, addHabit: () => page(formHtml(null, { chat: shapeUp() })), afterSheet, home: friendHome, isNew, hi, hello: () => { if (isNew() && !closing && clear()) showHello(); },
  backup: { ok: B.codeOk, own: c => B.normCode(c) === S.bk, find: findBackup, ask: () => askRestore('close') }, desk: LINK ? gcode : null,
  pushOn: () => !!S.nudge.on, pushOk: N.pushOk, askPush: () => (S.nudge.on ? Promise.resolve(true) : nudge(true, 'ask')), blocked: HELLO.blocked,
});
// A tapped push, while the app was open. It comes before the app is in front again: then Friends opens as soon as it is.
navigator.serviceWorker?.addEventListener?.('message', e => { if (e.data?.open !== 'friends' || !F.on()) return; const go = () => F.pushed(e.data.pair, e.data.group, !!e.data.chat); if (document.hidden) document.addEventListener('visibilitychange', go, { once: true }); else go(); });

// ---------- "At the gym?" (only in the Android app, android/: it knows the place and asks. Marco never hears where he is) ----------
// A tap on that notification opens #here=<habit>: done, and "Add photo" stands there as after every Done. Too late for its hours: its card asks. Not today, or done already: just home.
const inApp = (() => { try { if (/[?&]app=1\b/.test(location.search)) sessionStorage.setItem('app', '1'); return sessionStorage.getItem('app') === '1'; } catch { return /[?&]app=1\b/.test(location.search); } })();
const HERE = () => { const id = /[#&]here=([\w-]+)/.exec(location.hash)?.[1]; if (id) history.replaceState(history.state, '', location.pathname); return id; };
function hereNow(id) {
  const h = habitById(id); if (!h || h.paused || day(todayKey()).done[h.id] || cant(h)) return;
  if (shut(h) || lateNow(h)) return void openCard(h, null, false, true); doneHabit(h); S.tapped = true; save(); render();
}
// Which place belongs to which habit is asked and kept by the app itself: a tap goes there.
const placeUrl = h => `intent://place?id=${encodeURIComponent(h.id)}&name=${encodeURIComponent(h.name)}#Intent;scheme=marcoplace;package=app.marco.pet;end`;
const placeSheet = () => sheet(`<h3>Place reminders</h3><div class="soft bk-note">Pick a habit while you’re at its place.<br>I’ll ask next time you arrive.</div>
  ${S.habits.filter(h => !h.check && !h.paused).map(h => `<a class="set" href="${esc(placeUrl(h))}"><b>${esc(h.name)}</b><span class="go">Set</span></a>`).join('')}<div class="lnk" data-act="close" role="button">Close</div>`);

const PAIR = () => LINK && /pair=(\d{6})/.exec(location.hash + location.search)?.[1];
(async () => {
  await inbox(); await pipes();
  const at = HERE(), code = PAIR(), from = F.link(); if (code) history.replaceState(null, '', location.pathname);
  const invite = from === 'friend' && !code; if (invite) { save(); render(); invited = true; F.start(from); invited = false; }      // a friend's link: the invite is the first thing he sees, home never
  // A phone that is linked, was linked by the old Marco app, or opened Marco's link. Never in the way: 2.5 s at most.
  if (code || hasMarco()) { save(); render(); await Promise.race([marcoUp().catch(() => {}), new Promise(r => setTimeout(r, 2500))]); }
  if (code) gcode(code);                                                               // also on a linked phone: a new Marco took the old one's place
  addEventListener('hashchange', () => { const id = HERE(); if (id) return void setTimeout(() => afterSheet(() => hereNow(id)), 60); const c = PAIR(); if (c) { history.replaceState(null, '', location.pathname); gcode(c); }
    const f = F.link(); if (f) setTimeout(() => afterSheet(() => F.start(f)), 60); });                 // the open pages close first: the new address is a step of its own
  const gap = opened();
  save(); render();
  if (gap >= 2 && gap < 4) { missed = true; render(); toast(line('back', spicy())); }   // 4+: "You're back" says it
  if (at) hereNow(at);
  setTimeout(checkNew, 400);
  const want = new URLSearchParams(location.search).get('do');
  if (want === 'todo') todoList(true); else if (want === 'day' || want === 'sleep') askSheet(want);
  else if (!invite && !F.start(from) && !code && !hasMarco() && isNew() && clear()) { if (P.askFirst()) showInstall(); else showHello(); }      // someone new
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.nudge.on) N.shareConfig(S.secret);
  askLate(); F.pull();
  accStart(true);
})();
document.addEventListener('contextmenu', e => { if (e.target.closest('.todo') && !e.target.closest('.te')) e.preventDefault(); });
