// link.js - the translator between Solo and a real Marco (solo/PLAN-marco-mode.md, "Rules for building it").
// Only rules: no screen, no network, so qa/marco tests it directly against Marco's own software.
//
// Marco (the gadget) owns the habit list, names, days, weekly goal, time, pause, order, done days and streaks. Solo owns the
// rest. Everything a linked habit does in Solo passes push() at every save, so any feature that changes a habit or a
// tick reaches Marco with no extra work. Everything Marco sends passes merge(). Both compare three things: what both last
// agreed on (S.link.base, saved in the same write as the habits), what Solo has now, what Marco has now.
//
// S.link = { dev (which Marco), tz, base { [uid]: { m (Marco's values), s (what Solo asked for), d { [day]: done }, r (streak,
//   best, raw: to bring a deleted habit back) } }, out [waiting changes], ord ("uid,uid": the agreed order), at (how new his last
//   state was), uids (the habits he had in it), lost, seen }
// h.mid = Marco's number for a habit. h.solo = 1: this habit stays on the phone (it was here before linking).
// S.days[k].po[id] = a tick Marco couldn't take: it stays in Solo (phone only). .gm[id] = a tick made on Marco himself.
import { HABITS } from './friends-rules.js';
import { atOf, hkind, atText, kindOf } from './habit.js';

export const FW_DAYS = 2;                                 // Marco v5 takes today and yesterday
const DAY = 864e5, pad = n => String(n).padStart(2, '0');
export const dayNo = key => Date.parse(key + 'T00:00:00Z') / DAY;
export const keyOf = n => new Date(n * DAY).toISOString().slice(0, 10);
export const weekday = n => ((n % 7) + 11) % 7;            // day 0 (1970-01-01) was a Thursday; 0 = Sunday
const monday = n => n - ((weekday(n) + 6) % 7);
export const doneOn = (r, d) => { const last = r?.raw?.last ?? -1; return last >= 0 && d <= last && last - d < 64 && ((BigInt(r.raw.hist ?? 0) >> BigInt(last - d)) & 1n) === 1n; };

// Names: no control characters or half emoji, at most 39 bytes (what Marco keeps), cut on a whole letter or emoji.
export function cleanName(n) {
  const s = String(n ?? '').replace(/[\u0000-\u001f\u007f]|\p{Surrogate}/gu, ' ').replace(/\s+/g, ' ').trim(), enc = new TextEncoder();
  if (enc.encode(s).length <= 39) return s;
  const parts = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)].map(x => x.segment) : [...s];
  let out = '', len = 0;
  for (const p of parts) { const b = enc.encode(p).length; if (len + b > 39) break; out += p; len += b; }
  return out.trim();
}

// ---------- what a habit is on each side ----------
// Every field of a Solo habit is in one of these two lists; the publish check stops a new one that isn't (qa/check.mjs).
export const TO_MARCO = ['name', 'kind', 'at', 'days', 'goal', 'paused'];
export const PHONE_ONLY = ['id', 'mid', 'solo', 'mr', 'sub', 'icon', 'check', 'voice', 'cue', 'tiny', 'why', 'ifThen', 'swap', 'setup', 'setupAt', 'setupN', 'setupDay',
  'startedAt', 'planAt', 'addM', 'missFrom', 'pausedAt', 'hours', 'comeFor', 'shrunk', 'moved', 'step', 'fixFor', 'proofAt', 'weeks', 'restFrom'];
export const EVENING = 1200, DAY_END = 1439;
// Marco's time for a habit: its own time; no time = 8 PM (the old app's default, and Solo's own evening moods); a `no` habit
// (its time is only the riskiest moment) or a time after midnight = the end of the day, so he never cries over it.
export function deadlineOf(h) { const at = atOf(h); return hkind(h) === 'no' ? DAY_END : at == null ? EVENING : at < 240 ? DAY_END : Math.min(DAY_END, at); }
export const want = h => ({ name: cleanName(h.name), deadline: deadlineOf(h), days: (h.days || 0x7F) & 0x7F, goal: h.goal || 0 });
const EDIT = ['name', 'deadline', 'days', 'goal'], pick = r => ({ name: r.name, deadline: r.deadline, days: r.days, goal: r.goal || 0 });
const same = (a, b) => EDIT.every(k => a[k] === b[k]);
export const linkedHabit = h => !!h && !h.check && !h.solo && h.mid != null;

// Marco's face for a habit at minute m (pet/habit.cpp stage_for): 0 on track, 1 due, 2 30 min late, 3 hours late, 4 heartbroken.
export function stage(S, h, m, today) {
  if (h.goal) { let left = 0; for (let d = today; d < monday(today) + 7; d++) left += (h.days || 0x7F) >> weekday(d) & 1; if (left > h.goal - weekBefore(S, h, today)) return 0; }
  const D = S.link?.base[h.mid]?.m.deadline ?? deadlineOf(h); return m < D - 120 ? 0 : m < D + 30 ? 1 : m < D + 60 ? 2 : m < D + 120 ? 3 : 4;
}

// The gadget's face (habit_hero): the most overdue habit still open today decides, finished ones don't soften it. All done = 5.
// A linked phone always shows exactly this one (Ori, 2026-12-23): also after a rough day, after 10 PM and the day after a miss.
export function face(S, m, today) {
  const done = h => his(S, h, today), due = S.habits.filter(h => { if (!linkedHabit(h)) return false; const why = blocked(S, h, today, today); return !why || (why === 'goal' && done(h)); }), open = due.filter(h => !done(h));
  return !due.length ? 0 : !open.length ? 5 : Math.max(...open.map(h => stage(S, h, m, today)));
}

// ---------- the limits of Marco v5 (what Solo offers on a linked habit) ----------
const ticked = (S, h, d) => !!S.days[keyOf(d)]?.done?.[h.id], his = (S, h, d) => ticked(S, h, d) && !S.days[keyOf(d)].po?.[h.id];      // his: ticked, and Marco has it too
export const weekBefore = (S, h, d) => { let n = 0; for (let x = monday(d); x < d; x++) n += his(S, h, x); return n; };
// Why a tick for day d can't be made: null = fine, else 'paused' | 'rest' | 'goal' | 'week' (weekly goal: only today) | 'old'.
export function blocked(S, h, d, today) {
  if (!linkedHabit(h)) return null;
  if (h.paused) return 'paused';
  if (d > today || today - d >= FW_DAYS) return 'old';
  if (!((h.days || 0x7F) >> weekday(d) & 1)) return 'rest';
  return !h.goal ? null : d !== today ? 'week' : weekBefore(S, h, d) >= h.goal ? 'goal' : null;
}

// ---------- Solo -> Marco ----------
const newCid = () => globalThis.crypto?.randomUUID?.() ?? [...Array(32)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
// One waiting change. Its id (cid) is its own: only a retry of the same change uses it again (Marco and the cloud skip repeats).
export function queue(S, kind, args, f = kind, uid = args.uid ?? null, cid = newCid()) { S.link.out.push({ cid, kind, args, f, uid, at: Date.now() }); }
// A Done tapped on the lock screen: the cloud already sent it to Marco, with an id made from the tap itself. The app sends the
// same one when it opens (in case the cloud couldn't), so he takes it once. The same id is made in solo-nudges/rules.ts.
export const tapCid = (at, mid, day) => `t${at.toString(36)}-${mid.toString(36)}-${day.replaceAll('-', '')}`;
export function tapped(S, h, key, at, today) {
  const B = linkedHabit(h) && S.link.base[h.mid], d = dayNo(key); if (!B || B.d[d] || d > today || today - d >= FW_DAYS || !Number.isSafeInteger(at)) return;
  queue(S, 'done', { uid: h.mid, day: key }, 'd' + d, h.mid, tapCid(at, h.mid, key)); B.d[d] = true;
}
// The cloud will never take this change (a value it refuses). A tick he tapped stays, phone only; a new habit becomes a phone-only
// one, and what still waited for it goes too (removed and put back meanwhile: Marco would get a habit the phone no longer links).
// For the rest Marco's own state puts the phone right.
export function drop(S, o) {
  const L = S.link, h = S.habits.find(x => x.mid === o.uid && o.uid != null), n = L.out.findIndex(x => x.cid === o.cid);
  L.out = L.out.filter((x, i) => x.cid !== o.cid && !(h && o.kind === 'put' && i > n && x.uid === o.uid)); if (!h) return;
  if (o.kind === 'done') keepTick(S, h, o.args.day); else if (o.kind === 'put') { h.solo = 1; delete h.mid; delete L.base[o.uid]; L.ord = null; }
}
// Phone only: 1 = he refused it, 2 = never sent, more than his plan allows.
const keepTick = (S, h, k, why = 1) => { const D = S.days[k]; if (D?.done?.[h.id]) (D.po ??= {})[h.id] = why; }, free = (D, id) => { if (!D?.po) return; delete D.po[id]; if (!Object.keys(D.po).length) delete D.po; };
const busy = (L, uid, f) => L.out.some(o => o.uid === uid && (o.f === f || o.f === 'list'));
const listBusy = L => L.out.some(o => o.f === 'list' || o.f === 'order');
const freshUid = S => { for (;;) { const u = Math.floor(Math.random() * 4294967294) + 1; if (!S.habits.some(h => h.mid === u) && !S.link.base[u] && !(S.gone || []).some(g => g.mid === u)) return u; } };
export const linked = S => !!S?.link?.dev;

// At every save: what changed in Solo since both agreed goes out. today = Marco's day number.
export function push(S, today) {
  const L = S.link; if (!linked(S) || L.lost) return;
  // removed on purpose (it's in S.gone): never because something is missing
  for (const g of S.gone || []) { const B = g.mid != null && L.base[g.mid]; if (!B || S.habits.some(h => h.mid === g.mid)) continue;
    g.mr = B.r; queue(S, 'delete', { uid: g.mid }, 'list'); delete L.base[g.mid]; }
  for (const h of S.habits) {
    if (h.check || h.solo) continue;
    const w = want(h); if (!w.name) continue;
    let B = h.mid != null ? L.base[h.mid] : null;
    if (!B) {                                              // new, or brought back: `put` keeps streaks and can never double
      h.mid ??= freshUid(S); const r = h.mr; delete h.mr;
      const at = S.habits.filter(x => linkedHabit(x)).indexOf(h);
      queue(S, 'put', { uid: h.mid, at, habit: { uid: h.mid, ...w, paused: !!h.paused, best: r?.best ?? 0, streak: r?.streak ?? 0, ...(r?.raw ? { raw: r.raw } : {}) } }, 'list', h.mid);
      B = L.base[h.mid] = { m: { ...w, paused: !!h.paused }, s: { ...w, paused: !!h.paused }, d: { [today]: doneOn(r, today), [today - 1]: doneOn(r, today - 1) }, r: r ?? null };
      L.ord = null;
    }
    // name, days, goal and time always travel together (an edit without the days would keep Marco's old ones)
    if (!same(w, B.s)) { queue(S, 'edit', { uid: h.mid, ...w }, 'edit'); Object.assign(B.s, w); Object.assign(B.m, w); }
    if (!!h.paused !== B.s.paused) { queue(S, 'pause', { uid: h.mid, on: !!h.paused }, 'pause'); B.s.paused = B.m.paused = !!h.paused; }
    for (const d of [today - 1, today]) {
      const on = ticked(S, h, d), D = S.days[keyOf(d)], why = on ? blocked(S, h, d, today) : null; if (D?.po?.[h.id] === 2 && on && !why) { free(D, h.id); B.d[d] = false; }      // his plan has room for it by now
      if (on === !!B.d[d]) continue; if (!on) free(D, h.id);
      B.d[d] = on; if (['goal', 'week', 'rest'].includes(why)) { keepTick(S, h, keyOf(d), 2); continue; }      // it counts for a friend, he would refuse it: it stays on the phone
      queue(S, on ? 'done' : 'undo', { uid: h.mid, day: keyOf(d) }, 'd' + d);
    }
    for (const d of Object.keys(B.d)) if (+d < today - 1) delete B.d[d];
  }
  // the order, once both lists hold the same habits
  const ord = S.habits.filter(h => linkedHabit(h) && L.base[h.mid]).map(h => h.mid);
  if (L.ord != null && ord.join() !== L.ord) {
    const cur = L.ord ? L.ord.split(',').map(Number).filter(u => ord.includes(u)) : [];
    if (cur.length === ord.length) ord.forEach((u, i) => { if (cur[i] === u) return; queue(S, 'move', { uid: u, to: i }, 'order'); cur.splice(cur.indexOf(u), 1); cur.splice(i, 0, u); });
  }
  L.ord = ord.join();
}

// ---------- Marco -> Solo ----------
// snap = { state (exactly what Marco last sent), stateAt, seenAt (when he was last in touch), now, asked [cid], cmds [{ cid, done, doneAt, result }] }: asked = the sent
// changes the cloud was asked about, cmds = what it still knew of them. onPause(h) runs Solo's own
// pause / resume step. Returns { changed, said: [text] } (said = a change Marco refused, in words).
const FINE = /already|not done|not found|could not move/i;  // both sides agree, or there is nothing left to change
// Does his state show this change already? null = it can't tell.
const shows = (o, st) => { const r = st?.habits?.find(x => x.uid === o.uid), a = o.args; return o.kind === 'put' ? !!r : o.kind === 'delete' ? !r : o.kind === 'done' ? doneOn(r, dayNo(a.day)) : o.kind === 'undo' ? !doneOn(r, dayNo(a.day)) : o.kind === 'edit' ? !!r && same(pick(r), a) : o.kind === 'pause' ? !!r?.paused === !!a.on : null; };
const MAX = HABITS;                                             // Solo shows 9 habits (the hidden check-in takes no place)
export function merge(S, snap, today, onPause) {
  const L = S.link, st = snap.state, out = { changed: false, said: [] }; if (!linked(S)) return out;
  // 1. the changes Marco has answered. His answer counts once his state is at least as new as the answer. (Answered, but his
  // state got stuck on the way: it waits, or a new habit would look removed. Nothing to wait for if his state shows it already.)
  // He only sends a state that differs from the last one. So with two opposite changes at once none may follow: only the last
  // change of the same thing counts, and once he was in touch again without a new state, the one we have is the newest.
  const waiting = [], redo = [], now = snap.now ?? Date.now(), answer = o => snap.cmds?.find(x => x.cid === o.cid), took = c => !!c?.done && (!c.result || c.result === 'ok');
  for (const [i, o] of L.out.entries()) {
    const c = answer(o);
    if (!c && o.sent && snap.asked?.includes(o.cid)) {     // the cloud has cleaned it up: answered over a week ago, or nobody fetched it for 30 days
      out.changed = true; if (now - o.at > 29 * DAY) redo.push(o); continue; }
    const at = Date.parse(c?.doneAt), old = snap.stateAt && Date.parse(snap.stateAt) < at - 1500 && !(Date.parse(snap.seenAt) > at + 5000), just = old && now - at < 10e3, twin = x => o.uid != null && x.uid === o.uid && x.f === o.f;   // old: his state follows a moment later
    if (took(c) && L.out.some((x, j) => j > i && twin(x) && took(answer(x)))) { out.changed = true; continue; }
    if (!c?.done || (took(c) ? old && !(shows(o, st) ?? !just) : just && o.kind === 'done') || waiting.some(twin)) { waiting.push(o); continue; }   // (the same thing changed twice: the second waits for the first)
    out.changed = true; if (took(c)) continue;
    if (o.kind === 'done') {                               // a tick he tapped is never erased: it stays, phone only
      const h = S.habits.find(x => x.mid === o.uid); if (h && !doneOn(st?.habits?.find(x => x.uid === o.uid), dayNo(o.args.day))) keepTick(S, h, o.args.day);
    } else if (o.kind === 'put' && /already/.test(c.result)) redo.push(o);     // "Put them back", but he still had this one
    else if (!FINE.test(c.result) && o.f !== 'demo') out.said.push(o.kind === 'demo' ? 'Marco’s asleep' : 'Marco couldn’t do that');
  }
  L.out = waiting;
  if (!Array.isArray(st?.habits)) return out;
  if (st.tz && st.tz !== L.tz) { L.tz = st.tz; out.changed = true; }
  // 2. a blank or replaced Marco (he knows none of the habits he had when he was last read; one just added here proves nothing,
  // and neither does one removed on his own page): change nothing, ask first
  const here = new Set(st.habits.map(r => r.uid)), had = Object.keys(L.base).map(Number).filter(u => (!L.uids || L.uids.includes(u)) && !busy(L, u, 'list'));
  if (had.length && !had.some(u => here.has(u)) && !L.uids?.some(u => here.has(u))) { if (!L.lost) { L.lost = 1; out.changed = true; } return out; }
  if (L.lost) { delete L.lost; out.changed = true; }
  for (const o of redo) {                                  // compare this habit with his once more: what it is now goes to him, not what it was when the change was made
    const h = S.habits.find(x => x.mid === o.uid && o.uid != null), B = L.base[o.uid], r = st.habits.find(x => x.uid === o.uid);
    if (h && B && !r) { h.mr = B.r; delete L.base[o.uid]; } else if (h && B) { B.m = { ...pick(r), paused: !!r.paused }; B.s = { ...B.m }; }
    else if (o.uid == null ? !L.out.some(x => x.f === o.f) : r && o.kind === 'delete') queue(S, o.kind, o.args, o.f, o.uid);
  }
  if (snap.stateAt) { L.at = snap.stateAt; L.uids = [...here]; }   // how new his news is, and which habits he had then (the cloud's reminders compare both)
  const touch = () => { out.changed = true; };
  // older days are only ever added, never taken away (Marco remembers 64 days, Solo keeps them all)
  const older = (h, r, from) => { for (let d = from; d > from - 64 && d > 0; d--) { const k = keyOf(d); if (!doneOn(r, d) || S.days[k]?.done?.[h.id] || busy(L, r.uid, 'd' + d) || (h.startedAt && k < h.startedAt)) continue;
    const D = (S.days[k] ??= { done: {}, skip: [] }); D.done[h.id] = 1; (D.gm ??= {})[h.id] = 1; if (d >= today - 1) L.base[r.uid].d[d] = true; touch(); } };
  if (st.today !== today) {                                // his last news is from another day: only add what he did, wait for fresh news
    for (const r of st.habits) { const h = S.habits.find(x => x.mid === r.uid); if (h && L.base[r.uid]) older(h, r, Math.min(st.today, today)); }
    return out;
  }
  // 3. removed on Marco (marco.local)
  for (const h of [...S.habits]) if (linkedHabit(h) && L.base[h.mid] && !here.has(h.mid) && !busy(L, h.mid, 'list')) {
    S.gone = [...(S.gone || []).filter(g => g.id !== h.id), { ...h, mr: L.base[h.mid].r }].slice(-30); S.habits = S.habits.filter(x => x !== h); delete L.base[h.mid]; touch(); }
  // 4. every habit he has
  for (const r of st.habits) {
    let h = S.habits.find(x => x.mid === r.uid), B = L.base[r.uid];
    if (!B) {
      if (h || busy(L, r.uid, 'list') || S.habits.filter(x => !x.check).length >= MAX) continue;
      h = adopt(S, r, keyOf(today)); S.gone = (S.gone || []).filter(g => g.mid !== r.uid); S.habits.push(h); B = L.base[r.uid]; touch();
    }
    B.r = { best: r.best ?? 0, streak: r.streak ?? 0, raw: r.raw };
    if (!h) continue;
    if (!busy(L, r.uid, 'edit') && !busy(L, r.uid, 'list')) {
      if (r.name !== B.m.name) { h.name = r.name; h.kind = kindOf(r.name, Number.isFinite(h.at) ? h.at : undefined); touch(); }
      if (r.deadline !== B.m.deadline && hkind(h) !== 'no') { setTime(h, r.deadline); touch(); }
      if (r.days !== B.m.days) { if (r.days === 0x7F) delete h.days; else h.days = r.days; touch(); }
      if ((r.goal || 0) !== B.m.goal) { if (r.goal) h.goal = r.goal; else delete h.goal; touch(); }
      if (!same(pick(r), B.m)) { Object.assign(B.m, pick(r)); Object.assign(B.s, want(h)); }
    }
    if (!busy(L, r.uid, 'pause') && !busy(L, r.uid, 'all') && !L.out.some(o => o.f === 'all') && !!r.paused !== B.m.paused) { h.paused = !!r.paused; if (!h.paused) delete h.paused; onPause?.(h); B.m.paused = B.s.paused = !!r.paused; touch(); }
    // He is still to hear that it was removed and brought back: the days he has now are from before that, and say nothing about a tick (it was lost: random run 610058).
    if (busy(L, r.uid, 'list')) continue;
    for (const d of [today - 1, today]) {
      const on = doneOn(r, d), k = keyOf(d); if (on && S.days[k]?.po?.[h.id]) { free(S.days[k], h.id); touch(); }      // ticked on him as well: his, too
      if (busy(L, r.uid, 'd' + d) || on === !!B.d[d]) continue;
      const D = (S.days[k] ??= { done: {}, skip: [] });
      if (on) { if (!D.done[h.id]) { D.done[h.id] = 1; (D.gm ??= {})[h.id] = 1; } if (D.no) { delete D.no[h.id]; if (!Object.keys(D.no).length) delete D.no; } h.startedAt ??= k; }
      else if (D.po?.[h.id]) continue;                     // he tapped it, Marco couldn't take it: it stays
      else { delete D.done[h.id]; for (const f of ['t', 'late', 'bf', 'gm']) if (D[f]) { delete D[f][h.id]; if (!Object.keys(D[f]).length) delete D[f]; } }
      B.d[d] = on; touch();
    }
    older(h, r, today - 2);
  }
  // 5. his order (Solo's own phone-only habits stay after them)
  if (!listBusy(L)) {
    const at = u => st.habits.findIndex(r => r.uid === u), mine = S.habits.filter(h => linkedHabit(h) && L.base[h.mid]), ord = [...mine].sort((a, b) => at(a.mid) - at(b.mid));
    if (ord.some((h, i) => h !== mine[i])) { S.habits = [...S.habits.filter(h => h.check), ...ord, ...S.habits.filter(h => !h.check && !ord.includes(h))]; touch(); }
    L.ord = ord.map(h => h.mid).join();
  }
  return out;
}
// Marco's time on a Solo habit: "By 8pm". The end of the day (23:59) = no useful time.
export function setTime(h, m) { if (m >= DAY_END) { delete h.at; delete h.cue; return; } h.at = m; h.cue = 'By ' + atText(m); }

// ---------- linking ----------
// One of Marco's habits as a Solo habit. The plan starts on the link day, so nothing is judged on days before it.
function adopt(S, r, key) {
  const h = { id: 'm' + r.uid, mid: r.uid, name: r.name, sub: 'Habit', kind: kindOf(r.name), startedAt: key, planAt: key, missFrom: key };
  if (hkind(h) !== 'no') setTime(h, r.deadline);
  if (r.days !== 0x7F) h.days = r.days; if (r.goal) h.goal = r.goal; if (r.paused) { h.paused = true; h.pausedAt = key; }
  const today = dayNo(key); let first = null;
  for (let i = 63; i >= 0; i--) if (doneOn(r, today - i)) { const k = keyOf(today - i), D = (S.days[k] ??= { done: {}, skip: [] }); first ??= k; D.done[h.id] = 1; if (i) (D.bf ??= {})[h.id] = 1; }
  if (first) h.startedAt = first;
  agree(S, h, r, today); return h;
}
function agree(S, h, r, today) { S.link.base[r.uid] = { m: { ...pick(r), paused: !!r.paused }, s: { ...want(h), paused: !!r.paused }, d: { [today]: doneOn(r, today), [today - 1]: doneOn(r, today - 1) }, r: { best: r.best ?? 0, streak: r.streak ?? 0, raw: r.raw } }; }
// Solo's starter habits that were never ticked or changed: only these are replaced.
const STARTERS = { move: 'Move', off: 'Screens off' };
export const starter = (S, h) => STARTERS[h.id] === h.name && !Object.values(S.days).some(D => D?.done?.[h.id]);
export const untouched = S => !linked(S) && S.habits.every(h => h.check || starter(S, h)) && !(S.todos || []).length && !(S.gone || []).length
  && !Object.values(S.days).some(D => Object.keys(D?.done || {}).length || D?.sleep != null || D?.day != null);
const norm = s => cleanName(s).toLowerCase();
// Link this phone to a Marco. It never sends anything: his habits come in, habits already here are matched by number, then
// by name, and the rest stay on the phone.
export function link(S, dev, state, key) {
  const today = dayNo(key); S.link = { dev, tz: state?.tz || null, base: {}, out: [], ord: '', seen: null, uids: (state?.habits || []).map(r => r.uid) };
  S.habits = S.habits.filter(h => h.check || !starter(S, h));
  for (const r of state?.habits || []) {
    let h = S.habits.find(x => x.mid === r.uid) || S.habits.find(x => !x.check && x.mid == null && norm(x.name) === norm(r.name));
    if (h) {
      h.mid = r.uid; delete h.solo; h.name = r.name; if (hkind(h) !== 'no' && deadlineOf(h) !== r.deadline) setTime(h, r.deadline);
      if (r.days === 0x7F) delete h.days; else h.days = r.days; if (r.goal) h.goal = r.goal; else delete h.goal; if (r.paused) h.paused = true; else delete h.paused;
      h.planAt = h.missFrom = key; for (let i = 63; i >= 0; i--) if (doneOn(r, today - i)) { const D = (S.days[keyOf(today - i)] ??= { done: {}, skip: [] }); if (!D.done[h.id]) { D.done[h.id] = 1; if (i) (D.bf ??= {})[h.id] = 1; } }
      agree(S, h, r, today);
      for (const d of [today, today - 1]) if (ticked(S, h, d) && !S.link.base[r.uid].d[d]) { S.link.base[r.uid].d[d] = true; ((S.days[keyOf(d)].po) ??= {})[h.id] = 1; }   // Solo's own ticks from before: phone only
    } else if (S.habits.filter(x => !x.check).length < MAX) S.habits.push(adopt(S, r, key));
  }
  for (const h of S.habits) if (!h.check && !(h.mid != null && S.link.base[h.mid])) { h.solo = 1; delete h.mid; }
  S.habits = [...S.habits.filter(h => h.check), ...S.habits.filter(linkedHabit), ...S.habits.filter(h => h.solo)];
  S.link.ord = S.habits.filter(linkedHabit).map(h => h.mid).join(); S.tapped ||= Object.values(S.days).some(D => Object.keys(D?.done || {}).length > 0);
}
// Older days from the cloud's history ([[uid, day]]), only added.
export function history(S, rows) {
  let n = 0; for (const [uid, d] of rows) { const h = S.habits.find(x => x.mid === uid); if (!h) continue; const k = keyOf(d), D = (S.days[k] ??= { done: {}, skip: [] }); if (D.done[h.id]) continue; D.done[h.id] = 1; (D.bf ??= {})[h.id] = 1; if (!h.startedAt || k < h.startedAt) h.startedAt = k; n++; }
  return n;
}
// "Marco forgot your habits. Put them back?" Yes: each one goes back with its last streak and 64 days.
export function putBack(S, today) {
  const L = S.link; delete L.lost; L.out = L.out.filter(o => o.uid == null || o.kind === 'delete'); let i = 0;     // (a removed habit stays removed: its `put` may still be on its way)
  for (const h of S.habits) { if (!linkedHabit(h)) continue; const B = L.base[h.mid], w = want(h);
    queue(S, 'put', { uid: h.mid, at: i++, habit: { uid: h.mid, ...w, paused: !!h.paused, best: B?.r?.best ?? 0, streak: B?.r?.streak ?? 0, ...(B?.r?.raw ? { raw: B.r.raw } : {}) } }, 'list', h.mid);
    L.base[h.mid] = { m: { ...w, paused: !!h.paused }, s: { ...w, paused: !!h.paused }, d: { [today]: doneOn(B?.r, today), [today - 1]: doneOn(B?.r, today - 1) }, r: B?.r ?? null }; }
  L.ord = null;
}
// The newest day he ticked anything (on Marco or here): a tick on Marco counts as being here.
export function lastTick(S) { let last = null; for (const [k, D] of Object.entries(S.days)) if ((!last || k > last) && Object.keys(D?.done || {}).some(id => !D.bf?.[id])) last = k; return last; }
// Saved link data that isn't whole is dropped, never a crash (called from tidy()).
export function tidyLink(S) {
  const L = S.link; if (L == null) return; if (typeof L !== 'object' || typeof L.dev !== 'string' || !L.base || typeof L.base !== 'object') { delete S.link; return; }
  L.out = (Array.isArray(L.out) ? L.out : []).filter(o => o && typeof o.cid === 'string' && typeof o.kind === 'string' && o.args && typeof o.args === 'object');
  for (const [u, B] of Object.entries(L.base)) if (!B?.m || !B.s || !B.d) delete L.base[u];
}
