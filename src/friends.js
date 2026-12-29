// Friends: up to three friends, and up to three habits with each of them. This file remembers, sends and reacts; what counts is worked out in friends-rules.js, what
// it looks like in friends-ui.js, what it says in friends-words.js. app.js gives it its hands in init() and calls the exports.
//   S.fr (in the saved state, so in the backup): who I am for the server, the letters of the habits I share, which habit counts in
//     which challenge (one), and which of them has a break (rest).
//   C (localStorage solo-friends-1, on this phone only): the last answer, what counts per day, what I've already seen, the last messages (friends-chat.js).
//     acts = taps that show at once and are still on their way to the server; st = its answer with those on top, srv = that answer alone (see "at once").
// Only a habit that is shared leaves the phone: its name as it stands in the question to the friend, and as a letter which days it was done.
// Nothing about the others, not even that they exist. The key (S.fr.key) is never in a link, a log line or an answer.
// Nothing here may stop the habits: no answer, a wrong answer or a full phone only means "no news".
import { CLOUD, CONTACT, FN_FRIENDS, FRIENDS } from './config.js';
import { cut, hkind } from './habit.js';
import { address, place } from './install.js';
import { ui, ownSays, SHEETS, headFace, visitor, guest as guestHtml, badge } from './friends-ui.js';
import * as chat from './friends-chat.js';
import * as photo from './friends-photo.js';
import { undone, stop, codeText, pair, tiles, week, friend as says, talk as talkTop, dayLine, clock, cardLine, starts, perWeek, news as words, stopping, removing, and, invitation, share, sees, err, ERR, offline, UNHEARD, dayName, startDay, dated, hour, MOVIE } from './friends-words.js';
import { slotsFor, planOf, marksOf, keepOf, prevOf, scoreOf, weekPlan, countsFor, alike, cleanCode } from './friends-rules.js';

const BOX = 'solo-friends-1', MIN = 60_000, HOUR = 60 * MIN, NO_ANSWER = 15_000, SOON = 8000, LONG = 30_000, MOST = 3, ALL = 9;       // MOST = friends, and habits with one of them; ALL = habits with all of them. SOON = an invite says "No connection" after that, and its call goes on till LONG
let ctx = null;                                            // app.js's hands, from init()
const mine = () => ctx.S.fr ?? {}, habits = () => ctx.S.habits, today = () => ctx.today();
const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const utc = () => new Date().toISOString().slice(0, 10), isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
const oops = e => console.warn('Friends:', e?.message ?? e);
// An id the server takes. Older phones have no crypto.randomUUID.
export const uuid = () => crypto.randomUUID?.() ?? (r => { r[6] = r[6] & 15 | 64; r[8] = r[8] & 63 | 128; return [...r].map(b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); })(crypto.getRandomValues(new Uint8Array(16)));

// ---------- on or off ----------
// 'invite': Friends opens on a phone once a code (or the word RACE) was used there. codes() = there is Friends at all.
export const codes = () => !!FN_FRIENDS && FRIENDS !== 'off';
export const on = () => codes() && !!ctx && (FRIENDS === 'all' || !!C.on || !!mine().ok);

// ---------- what this phone remembers ----------
let C = {}, raw;
const parse = t => { try { const it = JSON.parse(t); return it && typeof it === 'object' && !Array.isArray(it) ? it : {}; } catch { return {}; } };
const box = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Another open copy (the icon and a browser tab share one storage) may have written since: its news first, then ours on top.
function load() {
  let t = null; try { t = localStorage.getItem(BOX); } catch {}
  if (t === raw) return; raw = t; const it = parse(t);
  C = { ...it, st: isState(it.st) ? readable(it.st) : null, marks: box(it.marks), asked: box(it.asked), cid: box(it.cid), inv: box(it.inv), ans: box(it.ans), read: Array.isArray(it.read) ? it.read : [], bye: box(it.bye), chat: box(it.chat), sends: Array.isArray(it.sends) ? it.sends : [], acts: isState(it.st) && Array.isArray(it.acts) ? it.acts.filter(a => a && text(a.id) && a.k in SHAPE) : [], srv: isState(it.srv) ? readable(it.srv) : undefined };      // ans = the Sunday I've answered for, per challenge; bye = stopped here, the server hears it later: { challenge: the week its sheet gave away, or 0 }. sends = my invites to be friends: { cid, code, tag, until, nth, sent (not there: nobody has seen it yet, 0: it never left, 1) }
}
// undefined takes a field out. A full phone: it stays in memory, and the next start asks the server again.
function put(patch) { load(); C = { ...C, ...patch }; try { const t = JSON.stringify(C); localStorage.setItem(BOX, t); raw = t; } catch {} }
const later = (key, v) => put({ asked: { ...C.asked, [key]: v } }), without = (o, key) => { const { [key]: _, ...rest } = o; return rest; };
// Everything that belongs to the person on this phone, thrown away. dev = the phone itself.
function wipe() {
  const { dev, on, code, nth } = C; C = {}; put({ dev, on, code, nth, st: null, marks: {}, asked: {}, cid: {}, inv: {}, ans: {}, read: [], bye: {}, chat: {}, sends: [], acts: [], who: ctx.S.fr?.key }); return lockScreen();
}
function person() { load(); const key = mine().key; if (C.who === key) return; if (C.who == null && !C.st) put({ who: key }); else wipe().catch(oops); }
// app.js, right before a backup replaces everything on this phone: the old person's things go.
export async function restored() {
  try { if (ctx && codes()) await Promise.race([wipe(), new Promise(ok => setTimeout(ok, 1000))]); } catch (e) { oops(e); }      // whatever goes wrong here, the backup is put back
}

// Is this an answer the pages can draw? A challenge that isn't readable is left out, never an error on the screen.
const text = v => typeof v === 'string', num = v => Number.isFinite(v), each = (v, ok) => Array.isArray(v) && v.every(it => it && typeof it === 'object' && ok(it)), daysOk = v => v == null || /^[012]{7}$/.test(v);
const rowOk = p => num(p.n) && num(p.done) && daysOk(p.days);
const raceOk = r => text(r.id) && r.what === 'one' && r.how === 'two' && text(r.habit?.name) && r.habit.goal >= 1 && r.habit.goal <= 7 && ['open', 'on', 'done', 'off'].includes(r.state) && isDay(r.start) && isDay(r.end) && [r.wish, r.day].every(d => d == null || isDay(d)) && num(r.week) && (r.prize == null || text(r.prize))
  && each(r.people, p => num(p.n) && text(p.name) && text(p.state) && daysOk(p.days) && Array.isArray(p.cheers)) && r.people.length <= 2 && r.people.filter(p => p.me === true).length === 1
  && (r.closing == null || (isDay(r.closing.from) && isDay(r.closing.to) && !Number.isNaN(Date.parse(r.closing.close)) && each(r.closing.people, rowOk))) && each(r.past, w => num(w.week) && each(w.people, rowOk)) && (r.owed == null || (num(r.owed.to) && r.owed.times > 0));
const isState = s => !!s && typeof s === 'object' && text(s.me?.name) && text(s.me.ref) && !!s.can && typeof s.can === 'object' && !!s.mine && typeof s.mine === 'object' && Object.values(s.mine).every(text)
  && each(s.friends, f => text(f.id) && text(f.name)) && Array.isArray(s.races) && each(s.news, n => text(n.id) && text(n.kind));
const readable = s => ({ ...s, races: s.races.filter(r => { try { return raceOk(r); } catch { return false; } }) });

// ---------- which habits are shared ----------
let picked = null;                                         // a habit on its way into a challenge: it has its letter before the answer is here
const LIVE = ['open', 'on'], runs = r => LIVE.includes(r.state) && !r.declined, liveIds = () => (C.st ? C.st.races.filter(r => runs(r) && !(r.id in C.bye)).map(r => r.id) : Object.keys(mine().one ?? {}));
const racesOf = f => { const live = liveIds(); return Object.entries(mine().one ?? {}).filter(([id, own]) => own === f?.id && live.includes(id)).map(([id]) => id); };
const held = f => C.acts.some(a => !a.done && a.k === 'cancel' && mine().one?.[a.race] === f.id), shares = f => f.id === picked || racesOf(f).length > 0 || held(f), onBreak = f => racesOf(f).some(id => mine().rest?.[id]), away = f => !f || !!f.paused || onBreak(f);      // a break counts for everybody I share that habit with
const habitOf = r => habits().find(f => f.id === mine().one?.[r.id]) ?? null, habitBy = id => habits().find(f => f.id === id && !f.check && !f.paused) ?? null;
// Something you do, at any time of the day: "by 11 PM" and "don't" have no moment a friend could answer.
const plain = f => !f.check && !f.paused && hkind(f) === 'do', room = () => habits().length < 6, others = () => { const k = habits().filter(f => !f.check && !f.paused).map(hkind), w = ['no', 'by'].filter(x => k.includes(x)); return w.length ? w : null; };
const sentPlan = () => parse(C.sent).plan;
const letters = (more = []) => slotsFor([...habits().filter(shares), ...more], mine().slots, keepOf({ marks: C.marks, st: C.st, one: mine().one, slots: mine().slots, plan: sentPlan() }));
const planNow = (slots, more = []) => planOf([...habits().filter(f => shares(f) && !onBreak(f)), ...more], slots);
// Its name as the friend reads it: 18 letters, never through the middle of a word.
function shortName(f) { const name = f.name.replace(/\s+/g, ' ').trim(); if ([...name].length <= 18) return name; const t = cut(name, 18); return (name[t.length] === ' ' ? t : t.replace(/\s+\S*$/, '')).trim(); }

// The letters something still hangs on: my open and running challenges and their last week. The days of any other never leave the phone.
// One that ended here without a connection still counts till the server hears it: what I did up to then decides what it was worth.
const inGame = () => C.st && new Set([...C.st.races.filter(r => runs(r) && !r.asked).flatMap(r => [r.slot, mine().slots?.[mine().one?.[r.id]], ...[...(r.slots ?? []), ...(r.closing?.slots ?? [])].map(p => p[0])]), picked && mine().slots?.[picked]].filter(Boolean));
// Inside save(), before it is written: my letters and what counts are always as new as my ticks. Only the sending waits.
export function keep() {
  try {
    if (!ctx || !on()) return; person(); const fr = ctx.S.fr; if (!fr?.key) return;
    const live = [...liveIds(), ...C.acts.filter(a => !a.done && a.k === 'cancel').map(a => a.race)], only = o => Object.fromEntries(Object.entries(o ?? {}).filter(([id]) => live.includes(id))), one = only(fr.one), rest = only(fr.rest);
    for (const r of C.st?.races ?? []) if (live.includes(r.id) && r.slot && !one[r.id]) { const id = Object.keys(fr.slots ?? {}).find(k => fr.slots[k] === r.slot); if (id) one[r.id] = id; }      // closed before it was noted
    if (JSON.stringify(one) !== JSON.stringify(fr.one ?? {})) fr.one = one; if (JSON.stringify(rest) !== JSON.stringify(fr.rest ?? {})) fr.rest = rest;
    const slots = letters(); if (JSON.stringify(slots) !== JSON.stringify(fr.slots)) fr.slots = slots;
    const day = today(), play = inGame(), shown = play ? Object.fromEntries(Object.entries(slots).filter(([, letter]) => play.has(letter))) : slots, marks = marksOf({ days: ctx.S.days, slots: shown, today: day, prev: prevOf({ marks: C.marks, st: C.st, today: day }), st: C.st });
    if (JSON.stringify(marks) !== JSON.stringify(C.marks)) put({ marks });
    lockScreen();
  } catch (e) { oops(e); }
}

// ---------- a challenge as this phone sees it right now ----------
// The last answer with my own row from my own ticks, also when that answer is from yesterday or from last week. The friend stays as
// the server said, but never "today" from yesterday.
const NONE = '0000000', ones = days => [...days].filter(k => k !== '0').length;
function local(race) {
  const day = today(), old = C.day !== day, f = habitOf(race), off = away(f), letter = race.slot ?? mine().slots?.[mine().one?.[race.id]] ?? '?', known = { ...C.st.mine, ...C.marks };
  let r = { ...race, people: race.people.map(p => ({ ...p, days: p.days ?? NONE, ...(old ? { today: 0, poked: false } : {}) })) }; if (r.state !== 'on') return r;
  // Whoever invited lives further east: there it's Monday already, here last week's Sunday isn't over. Till it is, that week is the one that runs.
  if (r.closing?.to >= day) {
    const c = r.closing; r = { ...r, week: c.week, start: c.from, end: c.to, slots: c.slots, closing: null, held: true,
      people: r.people.map(p => { const w = c.people.find(q => q.n === p.n), days = w?.days ?? NONE; return { ...p, days, done: w?.done ?? 0, out: w?.out ?? null, late: !!w?.late, today: days[gap(c.from, day)] === '1' ? 1 : 0 }; }) };
  }
  // The very first week has begun there, and here it's still the Sunday before: for me it is the warm-up till tonight.
  if (r.week === 1 && day < r.start) r = { ...r, week: 0, people: r.people.map(p => ({ ...p, done: 0, today: 0, days: NONE })) };
  const did = (from, was, warm) => Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i), k = was?.[i] ?? '0'; return warm && race.day && race.day < race.start && d < race.day ? '0' : known[d] == null || (warm && d < (C.day ?? day)) ? k : known[d].includes(letter) ? '1' : '0'; }).join('');
  const own = (p, from, warm) => { const days = did(from, p.days, warm); return { ...p, days, done: Math.min(r.habit.goal, ones(days)) }; };
  const fresh = o => ({ ...o, people: o.people.map(p => ({ ...p, done: 0, today: 0, days: NONE, late: false, out: (p.me ? off : p.rest) ? 'tap' : null })) });
  if (!r.week && day >= r.start) r = fresh({ ...r, week: 1 });
  while (r.week && day > r.end) r = fresh({ ...r, week: r.week + 1, start: addDays(r.start, 7), end: addDays(r.end, 7),
    closing: { week: r.week, from: r.start, to: r.end, close: new Date(addDays(r.end, 1) + 'T18:00').toISOString(), guess: true, slots: r.slots, people: r.people.map(p => ({ n: p.n, done: p.done, plan: r.habit.goal, out: p.out, sure: false, late: !!p.late, days: p.days })) } });
  const me = r.people.find(p => p.me), from = r.week ? r.start : addDays(r.start, -7), k = gap(from, day);
  const row = own(me, from, !r.week); row.today = k >= 0 && k < 7 && row.days[k] !== '0' ? 1 : 0;
  if (r.closing) r.closing = { ...r.closing, people: r.closing.people.map(p => (p.n === me.n ? { ...own(p, r.closing.from), sure: p.sure || C.ans[race.id] >= r.closing.to } : p)) };
  r.people = r.people.map(p => (p.me ? row : p)); return r;
}
const RANK = { on: 0, open: 1, off: 2, done: 2 };
const races = () => (C.st?.races ?? []).filter(r => !r.asked && !(r.id in C.bye)).map(local).sort((a, b) => RANK[a.state] - RANK[b.state]), raceOf = id => { const r = id in C.bye ? null : C.st?.races.find(it => it.id === id); return r ? local(r) : null; };
const them = r => r?.people.find(p => !p.me) ?? null, asksMe = () => (C.st?.races ?? []).filter(r => r.asked && r.state === 'open' && !(r.id in C.bye));
// Everybody there is: my friends with what we share, and whoever isn't one any more while something with them is still open (ex = that habit).
const friends = () => C.st?.friends ?? [];
// A habit that is over leaves the pages once its own page was open, unless something is still owed or last week isn't called yet. Five cards at most: what still
// counts comes first, the rest when there is room.
const done = r => r.state === 'off' && !r.owed && !r.waits && !!C.asked['over:' + r.id], open5 = r => runs(r) || !!r.owed || !!r.waits, shown = p => { const all = p.races.filter(r => !done(r)); return all.length < 6 ? all : all.sort((a, b) => open5(b) - open5(a)).filter((r, i) => i < 5 || open5(r)); }, readOver = id => { if (raceOf(id)?.state === 'off') kin(id).filter(it => it === id || !called(it)).forEach(it => later('over:' + it, 1)); };
// Somebody who removed me ended all of it in one go: that is one card and one line on home, not one for each habit.
const ex = r => r.state === 'off' && !r.owed && !r.waits && !friends().some(f => f.id === them(r)?.friend), kin = id => { const r = raceOf(id); return r && ex(r) ? [id, ...races().filter(it => it.id !== id && ex(it) && them(it)?.name === them(r)?.name).map(it => it.id)] : [id]; };
function people() {
  const all = races(), asks = asksMe();
  return [...friends().map(f => ({ id: f.id, name: f.name || 'Your friend', races: all.filter(r => them(r)?.friend === f.id), asks: asks.filter(r => them(r)?.friend === f.id) })),
    ...all.filter(r => them(r) && !done(r) && !friends().some(f => f.id === them(r).friend) && (!ex(r) || all.find(it => ex(it) && !done(it) && them(it)?.name === them(r).name) === r)).map(r => ({ id: 'x:' + r.id, ex: r, name: them(r).name || 'Your friend', races: [r], asks: [] }))];
}
const person1 = id => people().find(p => p.id === id) ?? null, live = p => p.races.filter(runs), full = () => friends().length >= MOST;
// Room for one more habit with this friend? Also what they have just asked me for takes a place.
const roomWith = p => live(p).length + p.asks.length < MOST && races().filter(runs).length < ALL;
// My habits that fit: any I do, except what the two of us have already.
const fitting = p => habits().filter(f => plain(f) && !racesOf(f).some(id => p?.races.some(r => r.id === id)) && !p?.races.some(r => runs(r) && countsFor(r.habit.name, [{ ...f, name: shortName(f) }])));
// The invites that wait for a yes: to be friends, and those to a habit from before friends came first.
const invites = () => [...C.sends.filter(e => e.sent !== undefined && Date.parse(e.until) > Date.now()).map(e => ({ id: 'c:' + e.cid, till: e.until, sent: !!e.sent, e })), ...races().filter(r => r.state === 'open' && !them(r)).map(r => ({ id: 'r:' + r.id, till: C.inv[r.id]?.until ?? r.until, sent: !!C.asked['sent:' + r.id], r }))];
const roomToInvite = () => friends().length + invites().length < MOST;
// The last day is over for sure without asking: my habit is ticked or has a No, or has all its days already.
function known(r) { const c = r.closing, f = habitOf(r), D = ctx.S.days[c.to]; return !f || !!f.paused || !!D?.done?.[f.id] || !!D?.no?.[f.id] || !!ctx.cant(f, c.to) || rowIn(r).done >= r.habit.goal; }
const rowIn = r => r.closing?.people.find(p => p.n === r.people.find(q => q.me).n), closes = r => r.state === 'on' && !!r.closing && r.closing.to < today() && Date.parse(r.closing.close) > Date.now() && !r.closing.people.some(p => p.out) && !!rowIn(r), unsaid = r => closes(r) && !rowIn(r).sure;
const asks = r => unsaid(r) && !known(r);
// The newest day I've said "that's all" for: tapped, or known. The server takes one date for all my challenges, so one that still asks holds it back.
function sureDay() {
  const all = races().filter(closes); let last = C.sure ?? ''; for (const day of [...new Set(all.map(r => r.closing.to))].sort()) { if (all.some(r => r.closing.to === day && asks(r))) break; if (day > last) last = day; }
  return last && last < today() && last >= addDays(today(), -8) ? last : null;
}
const inviting = () => C.st?.can.invites !== false;         // new invitations can be switched off on the server
// What page, tile and home say about it: always this one answer.
function look(r) {
  const f = habitOf(r), day = today();
  return pair(r, day, { can: !!f && !f.paused && !ctx.S.days[day]?.done?.[f.id] && !ctx.cant(f, day) && !ctx.shut?.(f), paused: away(f), off: lost, ask: asks(r), friend: friends().some(it => it.id === them(r)?.friend), spicy: !!ctx.spicy?.() });
}
// ... and what a friend's page and the list need on top of it: did = they did it today, clap = the day I can still clap for, week = its result is new.
function rich(r) {
  const m = look(r), A = r.people.find(p => p.me), B = them(r), at = r.state === 'on' && B?.today ? B.days.lastIndexOf('1') : -1, day = at < 0 ? null : addDays(r.week ? r.start : addDays(r.start, -7), at), f = habitOf(r);
  return Object.assign(m, { did: at >= 0, clap: day && !B.cheers.some(it => it.n === A.n && it.day === day) ? day : null, week: !!called(r.id), done: !!ctx.S.days[today()]?.done?.[f?.id] });
}
// The two faces come only from what we share, the same on every screen; nothing shared = calm. Behind anywhere = worried, else ahead anywhere = smug.
// Theirs says worried only when they are behind in all of it: the big headline may well be about what they did today.
const top1 = (fs, a) => a.find(f => fs.includes(f)) ?? 'calm';
function faces(ms) {
  const on = ms.filter(it => ['on', 'warm', 'wait'].includes(it.kind)), run = on.some(it => it.counts) ? on.filter(it => it.counts) : on, me = run.map(it => it.me.f), him = run.map(it => it.him.f);
  return { me: top1(me, ['worried', 'smug', 'calm', 'proud', 'asleep']), him: him.length && him.every(f => f === him[0]) ? him[0] : top1(him, ['asleep', 'smug', 'calm', 'proud', 'worried']) };
}

// ---------- calls ----------
// One at a time, and what somebody tapped for goes before what the app only wants to know. Every call has a number (nth); an answer older than the last
// one used is thrown away.
const WORDS = new Set(['who', 'moved', 'stop', 'gone', 'mine', 'full', 'late', 'small', 'many', 'name', 'words', 'age', 'busy', 'two', 'money', 'twice', 'asked', 'limit', 'down', 'bad', 'out', 'closed']);
let calling = false, due = null, timer = 0, tried = 0; const line = [];
// ---------- is there a connection? ----------
// lost = there is none, and the pages say so: the phone itself says it is offline, or for 5 seconds nothing got through while somebody looked. One call that fails is
// no reason: the phone cuts it off when the app goes to the back, and right after coming back its radio still wakes up. Every call goes out again by itself until then
// (all of them can be sent twice). cameAt = the last return, okAt = the last answer, hid = how often the app went to the back and hidAt when. badAt = since when one try after the other fails, badTill = the
// last of them: with a longer pause in between (GAP) nobody tried, so it begins anew. How long a try took that then failed doesn't count, only one that somebody waited for and that got no answer at all (late).
// Without a page of ours on the screen nobody waits: one try, as ever, and nothing is said. missed = something didn't get through: the next answer lets what wasn't sent go out.
const PATIENT = 5000, WAKES = 2500, GAP = 5000; let lost = false, missed = false, cameAt = 0, okAt = 0, badAt = 0, badTill = 0, hid = 0, hidAt = 0; const flights = new Set(), naps = new Set();
const dark = () => navigator.onLine === false && Date.now() - cameAt >= WAKES;
const nap = ms => new Promise(ok => { const end = () => { clearTimeout(t); naps.delete(end); ok(); }, t = setTimeout(end, ms); naps.add(end); });
function setLost(yes) { if (!yes) badAt = 0; if (yes === lost) return; lost = yes; if (!yes || ['friend', 'pair', 'stop', 'talk'].includes(cur()?.name)) setTimeout(refresh, 0); if (yes) setTimeout(() => chat.listen(true), 0); }      // the page for two says so, and what wasn't sent goes out
function isDark() { if (document.hidden || navigator.onLine !== false) return; if (dark()) setLost(true); else setTimeout(isDark, WAKES + 50 - (Date.now() - cameAt)); }
const inLine = (job, first = false) => new Promise((ok, no) => { const it = { job, ok, no, first }, i = first ? line.findIndex(q => !q.first) : -1; if (i < 0) line.push(it); else line.splice(i, 0, it); nextCall(); });
async function nextCall() { if (calling || !line.length) return; calling = true; await null; const it = line.shift(); try { it.ok(await it.job()); } catch (e) { it.no(e); } calling = false; nextCall(); }
// anew = what to send when it goes out again (a sync always says what is true by then). single = nobody waits for it, or it is asked again soon anyway: one try. It may be a question: does somebody still wait? cut = the app went to the back meanwhile: that says nothing about the connection.
async function post(body, { keepalive = false, said, wait = NO_ANSWER, before, anew, single } = {}) {
  person(); const key = mine().key, alone = () => (typeof single === 'function' ? single() : single); let a = null, nth = 0, tries = 0, since = 0;      // since = badAt for this call alone
  for (;; tries++) {
    const it = { hid, stop: new AbortController(), slow: wait > LONG }, at = Date.now(), t = setTimeout(() => { it.late = !it.slow; it.stop.abort(); }, wait <= NO_ANSWER && at - cameAt < PATIENT ? 4000 : wait); a = null; nth = Math.max((C.nth || 0) + 1, at); put({ nth, dev: C.dev ?? uuid() }); flights.add(it);      // right after coming back a line from before may swallow it: not 15 seconds
    try { a = await (await fetch(FN_FRIENDS, { method: 'POST', keepalive, signal: it.stop.signal, headers: { apikey: CLOUD.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(key ? { me: key } : {}), dev: C.dev, v: 1, nth, ...body }) })).json(); } catch {} finally { clearTimeout(t); flights.delete(it); }
    if (a && typeof a === 'object' && (a.ok || a.error !== undefined)) { okAt = Date.now(); setLost(false); if (missed) { missed = false; setTimeout(chat.retry, 0); } break; } a = null; missed = true; const cut = document.hidden || hid !== it.hid || !!it.cut, now = Date.now(); if (cut) since = 0;
    if (!cut) { if (!cur()) { badAt = 0; if (dark()) setLost(true); break; } if (!badAt || at - badTill > GAP) badAt = it.late && !alone() ? Math.max(at, cameAt, okAt) : now; badTill = now; since ||= it.late || it.slow && now - at >= wait ? at : now;
      if (lost || dark() || (now - badAt >= PATIENT && (tries || it.late || alone()))) { setLost(true); break; } if (now - since >= PATIENT) { missed = false; break; } if (alone()) break; }      // the others get through, only this one doesn't: the next answer to them is no reason to send it again
    if (!document.hidden && !(cut && !tries)) await nap(Math.min(2500, 500 * 2.5 ** tries, Math.max(250, since ? PATIENT - (now - since) : PATIENT))); if (document.hidden || mine().key !== key) return { a: {}, word: 'net', nth, cut: true }; if (!cut && alone()) break; if (anew) [body, { said }] = anew();
  }
  if (!a || mine().key !== key) return { a: {}, word: 'net', nth };                           // no net, not a real answer, or another person by now
  const word = a.error === undefined ? null : WORDS.has(a.error) ? a.error : 'net', state = !word && isState(a.state);
  try { if (word) refused(word); else if (state) before?.(a), accept(readable(a.state), nth, said); } catch (e) { oops(e); return { a: {}, word: 'net', nth }; }      // a page must never stay dimmed
  return { a, word, state, nth, again: tries > 0 };
}
// need = what a good answer must have. Without it nothing happened as far as we know.
const call = (body, need = 'state', o) => inLine(async () => { const r = await post(body, o); return r.word || (need === 'state' ? r.state : r.a[need] !== undefined) ? r : { ...r, word: 'net' }; }, o?.first);

// ---------- at once ----------
// A tap that can't really be refused shows at once and goes out behind it: quick({ k: what, ... }). It is kept on this phone until the server has
// said yes, so closing the app loses nothing: it goes out then, or with the next start. Every answer from the server gets these taps on top (SHAPE), also one
// that was on its way before the tap or beside it: what is gone never comes back for a moment. What doesn't work comes back, with a line that says so.
//   done = the server has it, and the last call that had begun by then: only an answer to a later one is sure to know it.
const inRace = (id, f) => s => ({ ...s, races: s.races.map(r => (r.id === id ? f(r) : r)) }), notRace = ok => s => ({ ...s, races: s.races.filter(r => !ok(r)) });
const inSeat = (a, f) => inRace(a.race, r => ({ ...r, people: r.people.map(p => (p.n === a.n ? f(p) : p)) })), same = () => s => s;
const SHAPE = {
  cancel: a => notRace(r => r.id === a.race),                                               // also when his yes comes in meanwhile: it is being ended
  no: a => notRace(r => r.id === a.race && r.asked), away: a => notRace(r => r.id === a.race), uninvite: () => s => ({ ...s, ...(s.codes ? { codes: [] } : {}) }),
  clap: a => inSeat(a, p => (p.cheers.some(q => q.n === a.me && q.day === a.day) ? p : { ...p, cheers: [...p.cheers, { day: a.day, n: a.me, r: 'clap' }] })), poke: a => inSeat(a, p => ({ ...p, poked: true })),
  got: a => s => notRace(r => r.id === a.race && a.last)(inRace(a.race, r => ((r.past.at(-1)?.week ?? 0) > a.week ? r : { ...r, owed: null }))(s)),
  mute: a => s => ({ ...s, friends: s.friends.map(f => (f.id === a.f ? { ...f, muted: a.on } : f)) }), push: () => s => ({ ...s, me: { ...s.me, push: true } }),
  again: a => inRace(a.race, r => ({ ...r, declined: false, ...(r.wish === undefined ? {} : { wish: a.make.start ?? null }), slot: a.make.slot, people: r.people.map(p => (p.me ? p : { ...p, state: 'asked' })) })), unsay: same, clapmsg: same,
};
const BODY = {
  cancel: a => ({ leave: { race: a.race, lose: 0 } }), no: a => ({ answer: { race: a.race, yes: false } }), away: a => ({ leave: { race: a.race, gone: true } }), uninvite: () => ({ uninvite: {} }),      // lose 0: somebody may have said yes a moment ago
  clap: a => ({ cheer: { race: a.race, n: a.n, day: a.day, r: 'clap' } }), poke: a => ({ poke: { race: a.race, n: a.n } }), got: a => ({ got: { race: a.race, week: a.week } }), mute: a => ({ mute: { friend: a.f, on: a.on } }),
  push: () => telling({ push: true, phone: ctx.S.secret })[0], again: a => ({ make: a.make }), unsay: a => ({ unsay: a.msg }), clapmsg: a => ({ clapmsg: { id: a.msg, on: true } }),
};
const BARE = new Set(['uninvite', 'poke', 'unsay', 'clapmsg']), GONE = new Set(['cancel', 'no', 'away', 'unsay']);      // BARE = their answer brings no state. GONE = when the server doesn't know it any more, that is what I wanted
const shaped = (srv, acts) => acts.reduce((s, a) => SHAPE[a.k](a)(s), srv);
// What still waits, and what stands on the pages with it.
const waitsNow = acts => { const srv = C.srv ?? C.st; put({ acts, srv: acts.length && srv ? srv : undefined, st: srv && shaped(srv, acts) }); }, patch = f => put({ st: C.st && f(C.st), ...(C.srv ? { srv: f(C.srv) } : {}) });
const hurry = new Map();                                   // what is on its way or waits for its turn
// Put away, everything goes out side by side. Not what needs another one to be through first: "ask again" and what was tapped on that question since (it gets a
// new id), or news on and off. Those keep their order, here or with the next start.
const behind = id => { const a = C.acts.find(q => q.id === id); return !!a && (a.k === 'mute' ? [...hurry].some(([k, job]) => k !== id && job.f === a.f) : C.acts.some(q => q !== a && q.race === a.race && !q.done && (q.k === 'again' || a.k === 'again'))); };
function quick(a) { load(); const it = { ...a, id: uuid(), made: today() }; waitsNow([...C.acts.filter(q => q.k !== 'mute' || a.k !== 'mute' || q.f !== a.f), it]); carry(it.id).catch(oops); }
// "Take it back" after "ask again" means the new question: it waits until that one is through and has its id (carryOn, below).
const tiedUp = a => C.acts.slice(0, C.acts.findIndex(q => q.id === a.id)).some(q => q.k === 'again' && !q.done && q.race === a.race);
// One that is over, read, with nothing owed or open: once its page is closed the server hears that too, quietly, or it would be news again on his next phone.
// Not while another tap on it is on its way. Nobody tapped for it: never while the server rests, and once per race and start of the app.
const swept = new Set();
function tidyOver() { if (!auto()) return; tidyPages(); const here = new Set(pages.map(c => c.race)); for (const r of races()) if (done(r) && !here.has(r.id) && !swept.has(r.id) && !C.acts.some(a => a.race === r.id)) { swept.add(r.id); quick({ k: 'away', race: r.id, quiet: 1 }); } }
const nextTap = () => { if (!document.hidden && may() && C.acts.some(a => !a.done && !hurry.has(a.id))) carryOn(); };
async function carry(id) {
  if (hurry.has(id)) return; const was = hid, now = () => C.acts.find(a => a.id === id); let going = null;
  const once = async () => {
    const a = now(); if (!a || tiedUp(a)) return null; if (a.k === 'mute') job.f = a.f; const go = () => ((a.quiet ? auto() : may()) ? post(BODY[a.k](a), { keepalive: true, single: a.quiet, before: got => moveOn(a, got) }) : { a: {}, word: 'net' }), t = Date.now(); let r = await go();
    if (r.word === 'net' && !a.quiet && navigator.onLine !== false && !document.hidden && Date.now() - t < 4000) { await new Promise(ok => setTimeout(ok, 700)); if (now()) r = await go(); } return r;      // a hiccup: once more. Every one of these can be sent twice
  }, job = () => (going ??= once());
  hurry.set(id, job); let r; try { r = await inLine(job, true); } finally { hurry.delete(id); }
  const a = now(); if (!r || !a) return; const word = r.word ?? ((BARE.has(a.k) ? r.a.ok : r.state) ? null : 'net');
  if (word === 'net' && !a.quiet && (document.hidden || hid !== was)) return nextTap();               // the app was put away meanwhile: the next time it is open it goes out (resume), or now when he is back already
  const rest = C.acts.filter(q => q !== a && q.id !== id), before = JSON.stringify(C.st), good = !word || (['gone', 'late'].includes(word) && GONE.has(a.k));
  if (good) waitsNow(!word && r.state && C.nth === r.nth ? rest : C.acts.map(q => (q.id === id ? { ...q, done: C.nth } : q))); else waitsNow(rest);
  const next = (good ? DONE : BACK)[a.k]?.(a, r, word); if (good && !BARE.has(a.k)) ctx.save(); if (word === 'gone' || word === 'late') send().catch(oops);
  if (!good && next !== false && !a.quiet && !rest.some(q => q.k === a.k && q.race === a.race && q.f === a.f)) tell(undone(a.k, word, a.name, a.no)); else if (JSON.stringify(C.st) !== before || next === true) refresh();      // tapped again since: that one counts
  nextTap();
}
// Asked again is a new question: what was tapped on it meanwhile means that one, and so does the page that shows it.
function moveOn(a, got) { if (a.k !== 'again' || !text(got.race)) return; put({ acts: C.acts.map(q => (q.id !== a.id && q.race === a.race ? { ...q, race: got.race } : q)) }); for (const c of pages) if (c.race === a.race) c.race = got.race; }
const uncid = a => put({ cid: without(C.cid, a.key) });
// Once it is through ...
const DONE = {
  again(a, r) { uncid(a); const id = r.a.race; if (r.a.state.races.some(q => q.id === id)) { const fr = ctx.S.fr; fr.one = { ...fr.one, [id]: a.habit }; if (raceOf(id)) put({ last: id }); } else if (!a.anew) quick({ ...a, anew: 1, done: undefined, make: { ...a.make, cid: uuid() } }); },      // the same question from before, taken back since: ask anew
};
// ... and when it isn't. false = nothing to say.
const BACK = {
  uninvite(a) { put({ sends: [...a.sends.filter(e => e.sent !== undefined), ...C.sends] }); const c = cur(); if (c?.name === 'friends' && !c.d.id) c.d.id = invites()[0]?.id; },
  unsay: a => chat.undrop(a.f, a.m), clapmsg(a, r, word) { chat.clapped(a.f, a.msg, false); if (word === 'gone') { chat.hide(a.f, a.msg); refresh(); return false; } },
  got(a) { const c = cur(); if (c?.paid === a.race) swap(c, 'pair', { race: a.race }); },
  again(a, r, word) {      // they asked me for the same one a moment ago: that question is the one to answer
    if (word !== 'net') uncid(a); if (!['asked', 'twice'].includes(word)) return; send().then(() => { const c = cur(), q = word === 'asked' && person1(a.f)?.asks.find(it => countsFor(a.make.habit.name, [{ name: it.habit.name }])); if (q && ['friend', 'talk'].includes(c?.name) && c.f === a.f) goAsked(q.id); else refresh(); }).catch(oops); return false;
  },
};
// What was left when the app was closed. A poke is for the day it was tapped.
function carryOn() { load(); const old = C.acts.filter(a => a.k === 'poke' && !a.done && a.made !== today()); if (old.length) waitsNow(C.acts.filter(a => !old.includes(a))); for (const a of C.acts) if (!a.done) carry(a.id).catch(oops); }
// One line about something that didn't work: on the page he is on, else over whatever he looks at by now.
const MUTE = new Set(['habits', 'days', 'starts', 'counts', 'sees', 'rules', 'plus', 'own']); let noteT = 0;
function tell(t) {
  const c = cur(); if (c && !MUTE.has(c.name) && !c.busy && !typing(c)) { c.status = t; c.sureOf = null; return refresh(); } refresh();
  if (document.hidden) return void document.addEventListener('visibilitychange', () => tell(t), { once: true });
  let el = document.querySelector('.fr-no'); if (!el) { el = document.createElement('div'); el.className = 'fr-no'; el.setAttribute('role', 'status'); document.body.append(el); } el.textContent = t; clearTimeout(noteT); noteT = setTimeout(() => el.remove(), 4500);
}

const OUT = { out: 1, head: 'Friends is off.', line: 'You can’t use it any more.', main: ['frdone', 'OK'] };      // taken out of Friends after a report
function refused(word) {
  if (['moved', 'who', 'out'].includes(word)) waitsNow([]);                                 // somebody else's now, or nobody's: nothing of it goes out any more
  if (word === 'moved') { put({ moved: 1 }); lockScreen(); const c = cur(); if (c?.going) return; if (c) swap(c, 'moved'); else refresh(); }      // going = on his way out of Friends: from this phone too
  if (word === 'who') { ctx.update(state => { const fr = state.fr; if (fr) { delete fr.ok; delete fr.one; delete fr.rest; } }); put({ st: null, sent: undefined, marks: {}, sure: undefined, inv: {}, chat: {}, sends: [], on: 1, out: undefined, moved: undefined }); lockScreen(); const c = cur(); if (c) swap(c, 'lost', { d: { head: 'Friends starts fresh.', line: 'Your habits are all here.', main: ['frdone', 'OK'] } }); else refresh(); }      // the key stays; a new start only by hand. Also for whoever was let back in, or left Friends on his other phone
  if (word === 'out') { put({ out: 1, st: null, sent: undefined, marks: {}, sure: undefined, ans: {}, inv: {}, chat: {}, sends: [], code: undefined }); lockScreen(); const c = cur(); if (c) swap(c, 'lost', { d: OUT }); else refresh(); }
  if (word === 'stop') { const was = resting(); put({ rest: Date.now() + HOUR }); if (!was) setTimeout(refresh, 0); }
}
// The first answer on this phone (a new one, or Friends comes back to it): days that counted meanwhile come into my own history too. Only
// added, never taken away, and never over a No. By the challenge, not by the letter: an old backup may know another habit under it.
function learn(list) {
  for (const r of list) {
    const f = r.slot && !r.asked && runs(r) && habitOf(r); if (!f) continue;
    for (const [day, had] of Object.entries(C.st.mine)) { const D = ctx.S.days[day]; if (isDay(day) && day <= today() && had.includes(r.slot) && !D?.done?.[f.id] && !D?.no?.[f.id]) ctx.mark(day, f, true); }
  }
}
function accept(st, nth, said) {
  if (nth <= (C.used || 0)) return;
  const acts = C.acts.filter(a => !(a.done && nth > a.done)), now = shaped(st, acts), anew = !C.st || !!C.moved, before = JSON.stringify(C.st), has = new Set(st.news.map(n => n.id)), ids = new Set(st.races.map(r => r.id)), own = o => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k)));
  const tags = st.codes && new Set(st.codes.map(it => it.tag)), out = e => (tags && nth > e.nth && !tags.has(e.tag)) || Date.parse(e.until) <= Date.now(), sends = C.sends.filter(e => !out(e));
  const nobody = C.st?.races.some(r => r.state === 'open' && r.people.length < 2 && !ids.has(r.id) && Date.parse(C.inv[r.id]?.until ?? r.until) <= Date.now()) || C.sends.some(e => e.sent && Date.parse(e.until) <= Date.now());      // seven days, and nobody took it
  put({ st: now, srv: acts.length ? st : undefined, acts, used: nth, at: Date.now(), day: today(), rest: undefined, moved: undefined, out: undefined, ...(nobody ? { nobody: 1 } : {}), ...(said ? { sent: said, sure: [parse(said).sure, C.sure].filter(Boolean).sort().at(-1) } : {}), read: C.read.filter(id => has.has(id)), sends, chat: Object.fromEntries(Object.entries(C.chat ?? {}).filter(([id]) => st.friends.some(f => f.id === id))), inv: own(C.inv), ans: own(C.ans), bye: own(C.bye),
    asked: Object.fromEntries(Object.entries(C.asked).filter(([k]) => !k.includes(':') || ids.has(k.split(':')[1]))) });
  ctx.update(state => { const fr = state.fr; if (!fr) return; fr.ok = 1; if (st.me.name) fr.name = st.me.name; if (anew) learn(st.races); keep(); });
  if (st.can.invites !== false && shutDay !== utc()) shutCode = '';                         // it answers again: the invitation comes first again
  if (JSON.stringify(now) !== before) refresh();
  sync();                                                                                   // the answer may have changed what counts
}

// Everything the server needs from me. As text it says whether anything is new since the last time.
function news() {
  const fr = mine(), sure = sureDay(), open = (C.st?.races ?? []).filter(r => runs(r) && !r.asked && fr.slots?.[fr.one?.[r.id]]), pushes = C.st?.can.push && ctx.pushOn();      // one switch for all of it, in Settings (Ori, 2026-12-28)
 
  const desk = ctx.deskNow(), there = desk ? Object.fromEntries(habits().filter(f => shares(f) && fr.slots?.[f.id] && Number.isInteger(f.mid) && f.mid >= 0).slice(0, 8).map(f => [fr.slots[f.id], f.mid])) : {};      // what is ticked on my desk Marco counts too
  const plan = (Object.keys(C.bye).length && sentPlan()) || planNow(fr.slots ?? {});                     // a deleted habit mustn't look like a break before the server hears that it's over
  return { tz: ctx.tz(), mid: ctx.mid(), plan, days: C.marks, one: Object.fromEntries(open.map(r => [r.id, fr.slots[fr.one[r.id]]])), ...(sure ? { sure } : {}), ...(pushes ? { push: true, phone: ctx.S.secret } : {}), ...(Object.keys(there).length ? { desk: { phone: desk, slots: there } } : {}) };
}
// Is something of the week that is awaited (or of this one) still only on this phone?
function toSend(r) { const had = parse(C.sent), now = news(), w = r.closing ?? { from: r.start, to: r.end }, in7 = days => JSON.stringify(Object.entries(days ?? {}).filter(([d, s]) => s && d >= w.from && d <= w.to).sort()); return (r.closing && (now.sure ?? '') > (had.sure ?? '')) || in7(now.days) !== in7(had.days); }
const unsent = () => JSON.stringify(news()) !== C.sent, plays = () => (C.st?.races ?? []).some(r => runs(r) && !r.asked) || (!!C.st?.can.push && !C.st.me.push && ctx.pushOn());      // or he switched notifications on, and Friends doesn't know yet
const resting = () => C.rest > Date.now() && C.rest <= Date.now() + HOUR, may = () => on() && !!mine().key && !!mine().ok && !C.moved;
const auto = () => may() && !C.out && !resting() && C.quiet !== utc();                               // calls nobody tapped for
const telling = (more = {}) => { const it = news(); return [{ sync: { ...it, ...(C.read.length ? { seen: C.read.slice(0, 100) } : {}), ...more } }, { said: JSON.stringify(it) }]; };
// A waiting one is always sent with what is true when its turn comes.
const send = (first = false) => (due ??= inLine(async () => { due = null; if (!may()) return { a: {}, word: 'net' }; tried = Date.now(); const [body, o] = telling(); return told(await post(body, { ...o, anew: telling })); }, first));
function told(r) { if (r.word === 'limit') put({ quiet: utc() }); else if (!r.word && r.state) { mend(); Object.keys(C.bye).forEach(farewell); } return r; }
// What I did has to be there before anything ends, and what the friend did has to be here: the server says on the spot what this week was
// worth. Answers why not, or nothing. 'new' = the sheet says something else by now: it stands there, and waits for another tap.
// halts = then nothing ends. Any other error doesn't stop anybody from stopping. Nor does a sheet that was closed meanwhile: nobody could tell
// him any more that it didn't work, so his tap counts, and it costs what stood there when he tapped (c.cost).
const OVER = ['moved', 'who', 'out'], halts = word => ['new', 'net', 'down', ...OVER].includes(word);
async function first(c) {
  if (!may() || C.out) return null; const now = () => price(view(c)), was = c.said ?? now();      // was = what stood under his finger, not what has come in since
  c.busy = true; c.status = ''; draw(c); const { word } = await send(true); await fingerUp(); c.busy = false; c.word = word; const same = now() === was;
  if (word && (same || OVER.includes(word))) { c.status = c.d.del ? '' : err(word); draw(c); return word; }
  if (same) return null; if (!here(c)) return 'new';
  if (c.name === 'stop' && view(c).over) ctx.closePage(); else { c.status = 'This just changed.'; draw(c); } return 'new';      // he stopped a moment ago: the page below says so
}
// Stopped here while there was no connection: now the server hears it. The week that runs costs what its sheet said, whatever the friend did since;
// one that is over by now still counts.
const farewell = id => call({ leave: { race: id, lose: C.bye[id] } }).then(({ word }) => { if (word && word !== 'gone') return; put({ bye: without(C.bye, id) }); refresh(); }).catch(oops);
// "I'm in" got through and its answer didn't: I'm in, but nobody noted with which habit. The one I chose, else mine with that name, else it is added.
function mend() {
  for (const r of C.st?.races ?? []) {
    if (!r.slot || r.asked || r.id in C.bye || !runs(r) || mine().one?.[r.id] || ctx.isNew()) continue;
    const w = C.asked.with, chose = C.asked['with:' + r.id] ?? (w?.habit === r.habit.name && w.by === them(r)?.name ? w.id : null);
    const f = habits().find(it => it.id === chose && plain(it)) ?? mineLike(r.habit.name, it => !racesOf(it).some(id => them(raceOf(id))?.friend === them(r)?.friend)); if (!f && !room()) continue;
    took(r.id, f ? { f, slot: r.slot } : { f: ctx.newHabit(r.habit.name, r.habit.goal < 7 ? { goal: r.habit.goal } : {}), slot: r.slot, add: true }); learn([r]); ctx.save(); refresh();
  }
}

// app.js, at the end of every save().
export function sync() {
  try {
    if (!ctx || !on()) return; clearTimeout(timer); timer = 0; if (!auto() || !plays() || !unsent()) return;
    if (document.hidden) return leave(); timer = setTimeout(() => { timer = 0; send().catch(oops); }, 1500);
  } catch (e) { oops(e); }
}
// The app goes to the back: what waits goes out at once, in a way that survives closing. It can't wait for its turn; nth sorts it out.
function leave() { clearTimeout(timer); timer = 0; if (!auto() || !plays() || !unsent()) return; const [body, o] = telling(); post(body, { ...o, keepalive: true }).then(told).catch(oops); }
// Back in the app. Several events say so (visible, from the page cache, in front, online): the first one counts. What the phone cut off goes out again right now, and the open
// chat listens and asks at once, before app.js has done its own things (then it calls pull). how: '' = it was away, 'focus' = perhaps it never was, 'net' = another connection.
function returned(how = '') {
  if (!ctx || document.hidden || !on()) return; const now = Date.now(), away = hidAt > 0; if (!away && how === 'focus') { if (now - cameAt > 1500) chat.back('focus'); return; } if (!away && !how && now - cameAt < 1500) return;
  const long = away && now - hidAt > 1000; hidAt = 0; cameAt = now; if (away && lost && navigator.onLine !== false) { lost = false; refresh(); } if (!lost) badAt = 0; for (const it of flights) if (it.hid !== hid || how === 'net') setTimeout(() => { if (flights.has(it)) { it.cut = true; it.stop.abort(); } }, it.slow ? (long ? 2000 : 20_000) : long || how === 'net' ? 0 : 1000);      // a photo on its way may still get there, but after a real absence what was written behind it doesn't wait long
  for (const end of [...naps]) end(); isDark(); photo.back(); if (may()) { chat.back(how); chat.retry(); nextTap(); }
}
// Ask what's new: on start, on return, when a page opens. now = a tap needs it.
export function pull(now = false) {
  if (!ctx || document.hidden) return; stale(); if (may()) { carryOn(); tidyOver(); } chat.retry(); chat.back(); if (!(now ? may() : auto())) return; const ago = t => Math.abs(Date.now() - (t || 0));
  if (!now && ago(C.at) < MIN) return void sync(); if (!now && ago(tried) < MIN / 3) return;
  const first = chat.heard(); if (first) first.then(() => send()).catch(oops); else send().catch(oops);
}
// While a Friends page is open: every minute for 5 minutes after a tap, then every 5 minutes for an hour.
let tapped = 0, beat = 0;
function watch() {
  clearInterval(beat); beat = setInterval(() => { if (!cur()) { clearInterval(beat); return; } if (!document.hidden) stale(); const idle = Date.now() - tapped, ago = Date.now() - Math.max(C.at || 0, tried) + 5e3; if (!document.hidden && auto() && ago > (idle < 5 * MIN + 5e3 && cur().name !== 'talk' ? MIN : 5 * MIN) && idle < HOUR + 5 * MIN) send().catch(oops); }, MIN);
}

// Somebody waits for an answer in front of the open page: a light question every 5 seconds for 2 minutes, then every 30 for 20. Only when
// its answer changes is it worth a sync. The first one always is: it may have changed before anybody looked. A friend's page asks too, for what they write: then the
// messages are fetched at once, and the scores after them, at most twice a minute (owed): one change can be a photo and its tick, or a message taken back.
let ears = 0, since = 0, glanced, owed = false;
const reads = c => c?.name === 'friend' && chatOn() && !!friends().some(f => f.id === c.f), hopes = c => !!c && (c.name === 'friends' ? !!c.d.id : c.name === 'list' ? invites().length > 0 : c.name === 'friend' && !!person1(c.f)?.races.some(r => r.state === 'open' && !r.declined));
function hear(anew) {
  if (cur()?.name === 'talk') return chat.listen(anew); if (reads(cur())) setTimeout(() => { if (reads(cur())) chat.near(cur().f); }, 0); const asks = () => hopes(cur()) || reads(cur());
  if (anew) { since = Date.now(); glanced = undefined; clearTimeout(ears); ears = 0; } if (ears || document.hidden || !auto() || !asks()) return; const run = Date.now() - since; if (run > 20 * MIN) return;
  ears = setTimeout(async () => { const it = ears; try { if (!document.hidden && asks() && auto()) { if (reads(cur()) && C.v !== undefined) await chat.beat(cur().f); const { a, word } = await post({ glance: 1 }); if (word === 'limit') { if (ears === it) ears = 0; return; } const c = cur(); if (!word && reads(c)) chat.resend(c.f); if (!word && hopes(c)) { if (a.v !== glanced) { glanced = a.v; await send(); } } else if (!word && reads(c)) { if (a.v !== C.v) { put({ v: a.v }); if (await chat.peek(c.f) === null) put({ v: undefined }); else owed = true; } if (owed && Date.now() - tried > MIN / 2) { owed = false; await send(); } } } } catch (e) { oops(e); } if (ears !== it) return; ears = 0; hear(); }, anew ? 400 : run < 2 * MIN ? 5000 : 30_000);
}

// The lock screen's "Done" tells the friend too (sw.js). It reads this; the names of the habits aren't in it.
let locked = null;
async function lockScreen() {
  const fr = ctx.S.fr, want = on() && fr?.ok && fr.key && C.dev && !C.moved && !C.out ? JSON.stringify({ fn: FN_FRIENDS, key: CLOUD.key, me: fr.key, dev: C.dev, slots: fr.slots ?? {} }) : ''; if (want === locked) return; locked = want;
  try { if (!want && !await caches.has('solo-cfg')) return; const c = await caches.open('solo-cfg'); if (want) await c.put('fr', new Response(want)); else await c.delete('fr'); } catch {}
}

// ---------- pages ----------
// Each page or sheet of ours: { name, el (its layer in app.js), race or f (whose it is: a habit, a friend), d (its draft), status, busy, sureOf }. Only the one on top is
// ever drawn, and only in its own layer: never a second Back step, never somebody else's page.
let pages = [];
let emptied = false;                                        // the last page of ours went away, and home isn't drawn again yet (settled)
const tidyPages = () => { const had = pages.length; pages = pages.filter(c => c.el?.isConnected && !c.el.classList.contains('out')); if (had) emptied = !pages.length; };
const cur = () => { tidyPages(); const c = pages.at(-1); return c && c.el === ctx.top() ? c : null; }, under = c => { tidyPages(); return pages[pages.indexOf(c) - 1] ?? null; };
const typing = c => document.activeElement?.tagName === 'INPUT' && c.el.contains(document.activeElement);
const price = v => [v.lines, v.gives, v.over].flat().join('|');                             // what a sheet says that ending it costs. c.said = as it was drawn last, c.cost = the week it gives away, for each challenge (0 = none)
function html(c) { c.day = today(); try { const v = view(c); c.said = price(v); c.cost = v.cost; return v.gone ? ui.lost(v) : ui[c.name](v); } catch (e) { oops(e); return ui.lost({ head: 'That didn’t work.', line: 'Your habits are fine.', main: ['frdone', 'OK'] }); } }
// A quick second tap must never hit a button that has just become another one ("Done today" turns into "Poke Sam"): for a moment the
// bottom row takes no taps. The same on a page or a sheet that has just come up, and on what a closed one leaves behind, home too.
const doing = c => c.el.querySelector('.bd-foot .go')?.dataset.act ?? '';
function hush(c, ms) { const el = c.el; clearTimeout(el.hushed); el.classList.add('hush'); el.hushed = setTimeout(() => el.classList.remove('hush'), ms); }
const QUICK = new Set(['plus', 'invite', 'friends', 'asked', 'talk', 'check', 'photo']), headline = c => c.el.querySelector('.du h2')?.textContent;      // on these the buttons say something new because of the tap itself: 300 ms is enough
function draw(c) {
  if (!c || c !== cur()) return; if (c.name === 'talk' && c.el.querySelector('.tk')) { let v; try { v = view(c); } catch (e) { return oops(e); } if (!v.gone) { c.day = today(); return chat.paint(c, v); } }
  const was = doing(c), t = headline(c), glow = c.el.querySelector('.wash'); ctx.page(html(c), '', false); c.fresh = null; if (doing(c) !== was) hush(c, QUICK.has(c.name) ? 300 : 900);
  if (t != null && headline(c) !== t) { c.el.classList.add('chg'); setTimeout(() => c.el?.classList.remove('chg'), 200); }      // new words fade in, and so does the glow behind them
  const now = c.el.querySelector('.wash'); if (glow && now && glow.getAttribute('style') !== now.getAttribute('style')) { now.before(glow); now.classList.add('glow'); setTimeout(() => glow.remove(), 400); }
  if (c.name === 'talk' && c.el.querySelector('.tk')) { chat.dress(c); return draw(c); } hear();
}
// A page left open over midnight still shows yesterday. Answers whether it did.
function stale() { const c = cur(); if (!c?.day || c.day === today() || typing(c)) return false; c.undo = c.fresh = null; refresh(); return true; }
function open(name, o = {}) {
  const c = { ...o, name, d: o.d ?? {} }, was = document.activeElement; if (name !== 'plus') was?.blur?.(); ctx.page(html(c), SHEETS.has(name) ? 'pg shp' : name === 'talk' ? 'pg now tkp' : o.now ? 'pg now' : 'pg'); c.el = ctx.top(); c.el.classList.add('up'); setTimeout(() => c.el.classList.remove('up'), 300); pages.push(c); hush(c, QUICK.has(name) ? 300 : 450); watch(); hear(true); if (['name', 'own', 'paste'].includes(name)) c.el.querySelector('input')?.focus({ preventScroll: true }); if (name === 'talk' && c.el.querySelector('.tk')) { chat.dress(c); draw(c); } if (name === 'plus') chat.menu(c, under(c)); return c;
}
// The same layer shows another page.
function swap(c, name, o = {}) { const i = pages.indexOf(c); if (i < 0) return null; const it = { ...o, name, d: o.d ?? {}, el: c.el }; pages[i] = it; it.el.classList.toggle('shp', SHEETS.has(name)); it.el.classList.toggle('tkp', name === 'talk'); if (it === cur()) draw(it); else it.el.innerHTML = html(it); return it; }
// Something new came in: the page on top, or home. Not under somebody's fingers (typing), nor while a finger is down: what it is on
// would be gone before it counts as a tap.
let finger = 0, waits = false, touched = 0;                // touched = the last time a finger was on the screen
const pressed = () => finger > 0 && Math.abs(Date.now() - finger) < 1e4;
const lifted = () => setTimeout(() => { finger = 0; touched = Date.now(); if (waits) refresh(); }, 80);            // the tap itself comes right after the finger
const fingerUp = async () => { while (pressed()) await new Promise(ok => setTimeout(ok, 40)); };      // the same for the answer to a tap: he may be closing that sheet right now
function refresh() { if (pressed()) { waits = true; return; } waits = false; const c = cur(); if (c) { if (typing(c) || c.name === 'plus') return; if (c.name === 'talk' && C.st && (!chatOn() || (!person1(c.f) && under(c)?.name === 'friend' && under(c).f === c.f))) return void toWeek(c); if (c.name === 'pair' && called(c.race)) return void showWeek(c); if (c.name === 'friends' && arrived(c)) return; if (c.name === 'habit' && wasSent(c)) return; readHere(c); draw(c); } else if (ctx.clear()) ctx.render(); }
// What comes in while their page is open is read right there, so home needn't say it again.
function readHere(c) {
  if (document.hidden || !['friend', 'pair', 'talk'].includes(c.name) || Date.now() - c.back < 1000) return; const talk = c.name === 'talk', ids = c.race ? [c.race] : person1(c.f)?.races.map(r => r.id) ?? [], fresh = unread().filter(n => ids.includes(n.race) && ['did', 'cheer', ...(talk ? [] : ['joined'])].includes(n.kind));      // who has said yes stands on the page under the messages, not on them
  if (!fresh.length) return; c.joined = fresh.find(n => n.kind === 'joined')?.race ?? c.joined; seen(n => fresh.includes(n));
}
// One step back, then go: a sheet is gone before the next one comes.
const back = go => { addEventListener('popstate', () => setTimeout(go, 40), { once: true }); ctx.closePage(); };
const from = (c, go) => (c && SHEETS.has(c.name) ? back(go) : go());
// A sheet closes on something that shows at once: what is under it says the new thing from the first frame.
function shutNow(c, n = 1) { ctx.closePage(n); draw(cur()); }
// Everything closed, then go: the app's own sheets and the hello never open over or under a page of ours.
let leaving = false;
function after(go) {
  if (!ctx.top()) return go(); leaving = true;
  addEventListener('popstate', () => setTimeout(() => { leaving = false; tidyPages(); go(); }, 40), { once: true }); ctx.closePage(true);
}
// After a step back what lies on top now shows the newest, and home as well. What is new there counts as told after a second in view, not in the pocket.
let resume = null;                                         // Add a habit was opened while asking a friend: saving it closes everything, then those two pages stand there again, with it chosen
function settled() {
  if (leaving) return; tidyOver(); chat.tune(); const c = cur(), had = emptied; if (c) { resume = null; hush(c, ['talk', 'friend'].includes(c.name) ? 300 : 900); const p = c.name === 'friend' && person1(c.f); if (p && !p.ex) { c.back = Date.now(); tellsOn(c, p, false); const seen = () => { if (cur() !== c || leaving) return; if (document.hidden) return void document.addEventListener('visibilitychange', () => { c.back = Date.now(); setTimeout(seen, 1000); }, { once: true }); c.back = 0; tellsOn(c, person1(c.f) ?? p); refresh(); }; setTimeout(seen, 1000); } if (c.name === 'friend') hear(true); return void refresh(); } if (!had || !ctx.clear()) return; emptied = false;
  const r = resume; resume = null; if (r && habits().length > r.had) { const f = habits().at(-1), fits = fitting(person1(r.f)).includes(f), d = fits ? { ...r.d, habit: f.id, goal: weekPlan(f) } : r.d; if (r.f) open('friend', { f: r.f, now: 1 }); return void open('habit', { f: r.f, now: 1, d, status: fits ? '' : plain(f) ? ERR.twice : 'Only habits you do can be shared.' }); } hush({ el: document.getElementById('app') }, 700); ctx.render(); if (ctx.isNew()) ctx.hello();
}

// A week without a page of its own (away, a break) is no news: somebody who comes back after three weeks reads how it stands, not an old result.
const hasPage = id => { const r = raceOf(id), w = r?.past.at(-1); return !!w && !['away', 'break'].includes(week(r, w).kind); };
const befriended = n => n.kind === 'joined' && !n.race && friends().some(f => f.id === n.friend), unread = () => { const ids = new Set([...races(), ...asksMe()].map(r => r.id)); return (C.st?.news ?? []).filter(n => (befriended(n) || ids.has(n.race)) && !C.read.includes(n.id) && (n.kind !== 'week' || hasPage(n.race))); }, called = id => unread().find(n => n.kind === 'week' && n.race === id);
const seen = ok => { const ids = unread().filter(ok).map(n => n.id); if (ids.length) put({ read: [...C.read, ...ids] }); return ids.length; };
const nameIn = r => r?.people.find(p => !p.me)?.name || 'Your friend', palIn = r => r?.people.find(p => !p.me)?.name || 'your friend';      // pal = inside a sentence
const works = till => { if (!till) return 'Works for 7 days.'; const d = new Date(till); return `Works till ${d.toLocaleDateString('en-CA') === today() ? hour(till) : dayName(d.toLocaleDateString('en-CA'))}.`; };
function view(c) {
  const d = c.d, r = c.race ? raceOf(c.race) : null, v = { busy: !!c.busy, doing: c.busy ? c.hot : '', why: c.hotv, status: c.status || (resting() ? ERR.stop : ''), sure: c.sureOf != null, again: c.sureOf ?? '' }, p = c.f ? person1(c.f) : null;
  if (c.name === 'asked') return askedView(c, v, r);
  if (c.f && !p) return { gone: true, head: 'You’re not friends now.', line: 'Your habits are all here.', main: ['frdone', 'OK'] };
  if (c.race && !r) return { gone: true, head: 'This one is over.', line: 'Your habit stays yours.', main: ['frback', 'OK'] };
  const m = r && look(r), name = m?.name;
  switch (c.name) {
    // nobody yet, or an invite that waits
    case 'friends': {
      const it = d.id && invites().find(w => w.id === d.id), paste = [['frpaste', 'Paste invite']], seat = it ? 'Your friend' : 'A friend', head = d.add ? 'Add a friend' : 'Friends';
      if (it) return { ...v, head, seat, menu: true, code: d.hold && codeText(d.hold), title: it.sent ? 'Waiting for a yes.' : 'Your invite is ready.', line: works(it.till), main: ['frshare', it.sent ? 'Send again' : 'Send invite', { id: it.id }], links: full() ? [] : paste };
      if (!codes()) return { ...v, head, seat, status: '', title: 'Not right now.', line: ERR.stop, main: ['frdone', 'OK'], links: [] };
      const can = on() && inviting() && roomToInvite(); return { ...v, head, seat, title: full() ? ERR.friends : 'Do habits together', line: 'They only see the habits you share.', main: can ? ['frinvite', 'Invite a friend'] : full() ? ['frback', 'OK'] : ['frpaste', 'Paste invite'], links: can ? paste : [] };
    }
    case 'invite': return { ...v, name: d.by ?? '', ...INVITE[d.at]?.(d) };
    case 'list': {
      const all = people().map(it => { const ms = shown(it).map(rich), w = says(it.name, ms, { ask: it.asks[0], joined: joinedIn(it, ms) }); return { id: it.id, name: it.name, f: faces(ms).him, say: it.ex ? cardLine(ms[0], it.name)?.[0] ?? '' : w.say, fresh: w.fresh, ask: !!it.asks.length, ...board(ms, it.name), ...wrote(it.id) }; });
      return { ...v, list: [...all.sort((a, b) => b.ask - a.ask || !!b.n - !!a.n || b.fresh - a.fresh), ...invites().map(it => ({ id: it.id, name: it.sent ? 'Invite sent' : 'Invite ready', say: works(it.till).replace(/^Works (.)|\.$/g, (_, l) => l?.toUpperCase() ?? ''), wait: it.sent ? 'Resend' : 'Send' }))], main: inviting() && roomToInvite() ? ['frinvite', 'Invite a friend'] : null, links: full() ? [['', ERR.friends]] : [['frpaste', 'Paste invite']] };
    }
    case 'talk': {
      const ms = shown(p).map(rich);
      return { ...v, status: v.status || (lost ? 'No connection.' : chat.stuck(p.id)), name: p.name, plus: extras(p), f: faces(ms), board: board(ms, p.name).board, owes: owes(ms), ...talkTop(p.name, ms, p.asks[0]) };
    }
    case 'plus': return { it: d.it };
    case 'msg': { const it = chat.find(c.f, d.id), at = it && new Date(it.at); return { ...v, name: p.name, me: d.me, out: it?.out, text: it?.text, pic: !!it && it.text == null, ...(it ? { when: `${dayLine(at.toLocaleDateString('en-CA'), new Date().toLocaleDateString('en-CA'))}, ${clock(it.at)}` } : { when: ERR.gone, none: true }) }; }
    case 'photo': { const it = chat.large(c.f, d.id); return it ? { ...v, ...it, name: p.name, status: v.status || (it.no === 'net' ? 'No connection.' : it.no ? err(it.no) : '') } : { gone: true, head: 'This photo is gone.', line: 'Photos stay 7 days.', main: ['frback', 'OK'] }; }
    case 'check': { const all = shotFor(p), on = all.some(q => q.id === d.at) ? d.at : ''; return { ...v, ...d.pic, name: p.name, from: d.from, for: [...all.map(q => ({ id: q.id, name: q.habit.name, on: q.id === on })), { id: '', name: 'Just a photo', on: !on }] }; }
    case 'friend': {
      const chat1 = reads({ name: 'friend', f: p.id }), ms = shown(p).map(rich), w = says(p.name, ms, { ask: p.asks[0], joined: ms.find(q => q.id === c.joined) }), cards = ms.map(q => { const l = cardLine(q, p.name), s = score(q); return { id: q.id, name: q.habit, act: q.kind === 'open' ? 'fraskit' : 'frhabit', done: q.done, k: q.k, me: q.me.n, him: q.him.n, score: s, pic: chat1 && q.kind !== 'open' && q.kind !== 'off' ? chat.photoFor(p.id, q.habit) : null, rows: s ? [q.me.days, q.him.days] : null, line: l?.[0] ?? '', fresh: !!l?.[1] }; });
      const none = !cards.length && !p.asks.length; if (none && chat1) Object.assign(w, { line: '', act: ['fradd', 'Pick a habit'] });
      return { ...v, status: v.status || (lost ? 'No connection.' : chat1 ? chat.unsent(p.id) : ''), ...w, bar: chat1 ? barOf(friends().find(f => f.id === p.id)) : null, name: p.name, f: w.glad ? { me: 'proud', him: 'proud' } : faces(ms), cards, plus: cards.length > 0 && roomWith(p), main: none && !chat1 ? ['fradd', 'Pick a habit'] : null };
    }
    case 'habit': {
      const all = fitting(p); if (d.habit === undefined) { const f = (d.like && mineLike(d.like, it => all.includes(it))) || all[0]; d.habit = f?.id; d.goal = f && !d.like ? weekPlan(f) : d.goal ?? 3; delete d.like; }      // only at first: what I chose is never changed for another one
      return { ...v, name: p.name, goal: d.goal, prize: d.prize, ...(anyDay() ? startRow(d, mineAt()) : {}), room: room(), habits: all.map(it => ({ id: it.id, name: shortName(it), on: it.id === d.habit })) };
    }
    case 'habits': return { some: others(), full: !room(), habits: fitting(p).map(it => ({ id: it.id, name: shortName(it), on: it.id === d.habit })) };
    case 'name': return { ...v, name: d.name, first: !mine().ok, button: d.button ?? 'Save' };
    case 'days': return { goal: d.goal };
    case 'stakes': return { prize: d.prize };
    case 'own': return { ...v, text: d.text };
    case 'paste': return { ...v, text: d.text ?? '' };
    case 'waits': { const it = invites().find(w => w.id === d.id); return { ...v, till: it?.e && invites().filter(w => w.e).length > 1 ? 'Cancel ends your other one too.' : works(it?.till) }; }
    case 'askit': return { ...v, pal: name, habit: m.habit, no: m.declined, ...(m.declined && anyDay() ? startRow(d, mineAt(r.wish)) : {}) };
    case 'counts': return { pal: d.pal, some: others(), habit: d.habit, list: d.all.map(it => ({ ...it, at: it.key, on: it.key === d.at })) };
    case 'starts': { if (d.it.wish !== undefined) return dayPage(d); const all = mondays(d.it); return { list: all.map(day => ({ day, name: mondayName(day), on: day === (all.includes(d.start) ? d.start : all[0]) })) }; }
    case 'pair': {
      const A = r.people.find(p => p.me), B = r.people.find(p => !p.me), f = habitOf(r), y = addDays(today(), -1), at = (p, o) => (p?.cheers ?? []).filter(it => it.n === o?.n).map(it => gap(m.from, it.day));
      const fix = m.kind === 'off' || !f || m.me.out ? [] : [y, today()].filter(day => day >= m.from && gap(m.from, day) < 7 && (m.kind !== 'warm' || day === today()) && (ctx.S.days[day]?.done?.[f.id] || !ctx.cant(f, day))).map(day => gap(m.from, day));
      const links = { off: (r.owed || r.waits) && c.sureOf === 'fraway' ? [['fraway', m.gives ? `Tap again. You give up ${m.gives.includes(' and ') ? 'both' : m.gives}.` : 'Tap again to confirm']] : [...(r.owed || r.waits ? [['fraway', 'Don’t show again']] : []), ...(B?.friend ? [] : [['frreport', 'Report']])] }[m.kind] ?? (c.undo != null && fix.includes(c.undo) && m.me.days[c.undo] === '1' ? [['frday', 'Undo', { k: c.undo }]] : m.kind === 'on' && m.counts && m.owed && m.stake ? [] : m.won ? [['', m.won]] : m.kind === 'on' && m.me.n < m.goal && fix.includes(m.k - 1) && m.me.days[m.k - 1] !== '1' ? [['', `Forgot ${dayName(y)}? Tap its ring.`]] : []);
      return { ...v, status: v.status || (lost && !(c.undoTill > Date.now()) ? offline(m, toSend(r)) : ''), m: Object.assign(m, { done: !!ctx.S.days[today()]?.done?.[f?.id] }), fix, fresh: c.fresh, claps: { me: at(A, B), him: at(B, A) }, links };
    }
    case 'week': return { w: week(r, r.past.at(-1)) };
    case 'more': { const on = playing(p), hs = mineIn(p); return { ...v, name: p.name, news: newsOn(p.id), plays: on.length > 0, ...breakRow(on, hs), room: !full() && roomToInvite() && inviting() }; }
    case 'dots': return { ...v, rests: canRest(r), pal: m.pal, habit: m.habit, ...breakRow([r], [habitOf(r)].filter(Boolean)) };
    case 'sees': return { pal: p.name, desk: !!ctx.deskNow(), habits: p.races.filter(q => runs(q) || q.state === 'on').map(q => { const f = habitOf(q), h = q.habit.name; return f && !countsFor(h, [{ ...f, name: shortName(f) }]) ? `${shortName(f)}, as ${h}` : h; }) };
    case 'stop': { const f = d.del && habits().find(it => it.id === d.del), list = f ? racesOf(f).map(raceOf).sort((x, y) => RANK[x.state] - RANK[y.state]) : [r], all = list.map(look); return { ...v, cost: Object.fromEntries(list.map((it, i) => [it.id, all[i].ends.lose])), status: c.status || (!d.del ? v.status : lost ? UNHEARD.net : resting() ? UNHEARD.stop : ''), over: !d.del && m.kind === 'off', pal: m.pal, habit: f ? shortName(f) : m.habit, del: !!d.del, lines: stopping(all, !!d.del) }; }
    case 'remove': { const ms = p.races.map(look); return { ...v, pal: p.name, cost: Object.fromEntries(ms.filter(q => q.kind !== 'open').map(q => [q.id, q.ends.lose])), lines: removing(ms) }; }
    case 'report': { const q = d.f ? person1(d.f) : null, ms = q ? q.races.map(look) : r ? [m] : []; return { ...v, name: d.pal, pal: d.pal, none: !ms.some(it => ['on', 'warm', 'wait'].includes(it.kind)), over: ms.length === 1 && ms[0].kind === 'off', gives: givesIn(ms) }; }
    case 'thanks': { const it = d.f ? person1(d.f)?.races ?? [] : [raceOf(d.who.race)].filter(Boolean); return { ...v, pal: d.pal, gives: givesIn(it.map(look)), ref: d.ref, danger: d.danger, mail: CONTACT }; }
    case 'bell': return { ...v, name: d.name };
    case 'me': return { ...v, name: C.st?.me.name ?? mine().name, ref: C.st?.me.ref ?? '', mail: CONTACT };
    case 'lost': return { ...v, ...d, ...(d.out ? { links: [['frforget', v.sure ? 'Tap again to delete' : 'Delete me from Friends']] } : {}) };
  }
  return v;
}
// What a photo can be for: what the two of us have running. Chosen at first: what I ticked within the last hour, else the only one still open today.
const shotFor = p => p.races.filter(r => r.state === 'on' && !r.asked && them(r)?.state !== 'left' && habitOf(r) && !habitOf(r).paused);
function firstFor(p) {
  const D = ctx.S.days[today()], all = shotFor(p).map(r => ({ id: r.id, f: habitOf(r) })), ago = it => ctx.mins() - (D?.t?.[it.f.id] ?? -1e4), now = all.filter(it => D?.done?.[it.f.id] && ago(it) >= 0 && ago(it) <= 60).sort((a, b) => ago(a) - ago(b))[0];
  const open = all.filter(it => !D?.done?.[it.f.id] && !ctx.cant(it.f, today()) && !ctx.shut?.(it.f)); return now?.id ?? (open.length === 1 ? open[0].id : '');
}
const extras = p => [...(roomWith(p) ? ['fradd'] : []), ...(photosOn() ? ['frcam'] : [])];      // behind the plus
const barOf = f => { const n = chat.unread(f), m = n ? chat.newestOf(f) : null; return { cam: photosOn(), n, say: !m ? 'New message' : m.text ?? (m.photo ? 'sent a photo' : 'New message') }; };      // the bar on their page, and the newest message in it while I haven't read it
const photosOn = () => chatOn() && C.st?.can.photos === true;
// From the camera or my photos: the sheet becomes the page to check it, and that page shows another one.
async function shoot(from) {
  const was = cur(); if (!was || !['snap', 'check'].includes(was.name)) return;
  photo.pick(from, async file => {
    const c = pages.includes(was) ? was : null; if (!c?.el.isConnected || c !== pages.at(-1)) return; c.busy = true; c.status = ''; draw(c); let it = null; try { it = await photo.small(file, from); } catch (e) { oops(e); }
    c.busy = false; if (!pages.includes(c) || !c.el.isConnected) return; if (!it) { c.status = 'That photo didn’t work.'; return draw(c); }
    if (c.name === 'check') { URL.revokeObjectURL(c.d.pic.src); Object.assign(c.d, { pic: it, from }); return draw(c); } const p = person1(c.f); swap(c, 'check', { f: c.f, d: { pic: it, from, re: c.d.re, at: !p ? '' : c.d.re ? c.d.at : firstFor(p) } });
  });
}
// A friend's card: what stands between us, habit by habit, and who leads (in more habits). Before the first Monday there is no score yet.
const board = (ms, name) => { const on = ms.filter(q => ['on', 'warm', 'wait'].includes(q.kind)), list = on.map(q => { const s = score(q); return { name: q.habit, me: q.me.n, him: q.him.n, score: s, line: s ? '' : q.run ? 'Warm-up' : cardLine(q, name)?.[0] ?? '', won: !!q.week || q.kind === 'wait', warm: q.kind === 'warm', no: q.run ? 'Warm-up' : q.kind === 'warm' ? q.on : q.week || q.kind === 'wait' ? 'Who won?' : q.paused || q.rest ? 'Break' : 'No score' }; }), up = list.filter(h => h.score), d = up.reduce((n, h) => n + Math.sign(h.me - h.him), 0);
  return { board: list, lead: !up.length || name.length > 10 ? '' : d > 0 ? 'You lead' : d < 0 ? (name.length > 8 ? 'They lead' : `${name} leads`) : 'Tied' }; };
// A break from these habits, for the three dots: has it begun, from when would it be, and everybody who sees it.
const breakRow = (on, hs) => ({ paused: hs.length > 0 && hs.every(away), begun: on.some(q => !!q.people.find(it => it.me)?.out), from: on.some(q => q.week && today() === q.start) ? 'today' : 'Monday', pals: and([...new Set(hs.flatMap(f => racesOf(f)).map(raceOf).filter(q => q?.state === 'on').map(nameIn))]) });
// One habit has its own break once its first week runs, and for as long as that break lasts. Before that, and once the friend is gone, there is only the end of it.
const canRest = r => { const f = r?.state === 'on' && them(r)?.state !== 'left' ? habitOf(r) : null; return !!f && (r.week > 0 || away(f)); };
const score = m => (m.kind === 'on' && m.counts && !m.week ? `${m.me.n} – ${m.him.n}` : ''), playing = p => p.races.filter(r => r.state === 'on'), mineIn = p => [...new Set(playing(p).map(habitOf).filter(Boolean))], joinedIn = (p, ms) => ms.find(m => unread().some(n => n.kind === 'joined' && n.race === m.id));
// Who still owes something, for the scoreboard over the messages: one picture each at most, and all of it in words for whoever has it read out.
const owes = ms => { const of = mine => { const all = ms.filter(m => m.owed?.mine === mine).map(m => m.owed); return all.length ? { e: all[0].e, says: all.map(o => `${o.who} ${o.what}`).join('. ') } : null; }; return { me: of(false), him: of(true) }; };
const givesIn = ms => and([...new Set(ms.map(m => m.gives).filter(Boolean))]);           // what blocking them gives up, all habits together
const newsOn = id => !!C.st?.can.push && ctx.pushOn() && !friends().find(f => f.id === id)?.muted;
// The invite, one screen that changes in place. d.at says where it stands.
const INVITE = {
  look: () => ({}),
  ask: d => ({ title: `Be friends with ${d.by}?`, line: `You choose what ${d.by} sees.`, main: ['fryes', `Add ${d.by}`], links: [['frno', 'No thanks']] }),
  in: () => ({ glad: true, title: 'You’re friends.', line: 'Pick a habit.', main: ['frfirst', 'Pick a habit'], links: [['frdone', 'Later']] }),
  have: d => ({ title: 'You’re already friends.', line: 'Pick a habit any time.', main: ['frto', `See ${d.by}`, { id: d.friend }] }),
  net: () => ({ title: 'No connection.', line: 'Your invite is safe.', main: ['frlook', 'Try again'] }),
  over: () => ({ seat: true, name: 'A friend', title: 'This invite is over.', line: 'Ask for a new one.', main: ['frdone', 'OK'] }),
  mine: () => ({ seat: true, name: 'A friend', title: ERR.mine, line: 'Send it to a friend.', main: ['frdone', 'OK'] }),
  full: () => ({ title: ERR.friends, line: 'Your invite is safe.', main: ['frdone', 'OK'] }),
  word: d => ({ title: 'Not right now.', line: ERR[d.word] ?? ERR.net, main: ['frlook', 'Try again'], links: [['frdone', 'Later']] }),
};
// Asked for a habit: by a friend, or with an old invitation to a habit (d.peek). Once it runs I'm in, also when the answer to my tap got lost.
function askedView(c, v, r) {
  const d = c.d; if (r && !r.asked && runs(r)) d.in ??= r.id; if (d.in) { const it = raceOf(d.in); return { ...v, in: true, name: d.by, title: 'You’re in.', line: it ? starts(look(it)) : '', main: ['frin', 'Done'] }; }
  const it = r ?? d.peek?.race; if (!it || d.over) return { ...v, over: true, title: d.peek ? 'This invite is over.' : `${d.by} took it back.`, line: d.peek ? 'Ask for a new one.' : 'Your habits stay as they are.', main: ['frback', 'OK'] };
  const anew = ctx.isNew(), all = choices(it.habit, r && person1(them(r)?.friend)), pick = all.find(it => it.key === d.at) ?? null, none = !anew && !all.length; if (r) d.by = nameIn(r); d.all = all;
  return { ...v, name: d.by, prize: it.prize, skip: d.skip, title: `${it.habit.name} with ${d.by}?`, none, line: none ? 'Your list is full. Take one off first.' : `${d.by} asked you.`, goal: it.habit.goal, ...startRow(d, it), counts: anew || none ? null : pick ? { name: pick.name, add: pick.add } : { full: true }, main: none ? ['frback', 'OK'] : ['frjoin', anew || pick ? 'I’m in' : 'Choose a habit'], links: [['frno', d.peek ? 'No thanks' : 'Not now']] };
}

// The Mondays I can pick with my yes: the first one possible (today, when it is one) and the four after it. The first is what happens without picking, so it is never sent.
// The clock of whoever asked counts (it.first; it.start of an invite says the same), and never one that is over here. The first one is only sent when it isn't
// today: where the other one lives last Monday may not be over yet, and I'd get that one.
function mondays(it) { const first = it.asked ? it.first ?? today() : it.start; let day = first > today() ? first : today(); while (dayName(day) !== 'Monday') day = addDays(day, 1); return [0, 7, 14, 21, 28].map(n => addDays(day, n)); }
const mondayName = day => (day <= today() ? 'Today' : startDay(day, today())), chosen = (d, it) => { const day = startOf(d, it); return day > today() || dayName(day) !== 'Monday' ? { start: day } : {}; };
// A cloud function that takes any day (wish is there, if only null): today and the 28 days after it. Not a Monday that is over where the other one lives. What stands there
// is what I picked, else what was suggested, else the first Monday. The score counts from the first Monday on or after it; the days before that are the warm-up.
const anyDay = () => C.st?.can.days === true, mineAt = (wish = null) => ({ wish: wish ?? null, start: today() });      // mineAt = I'm the one who asks
const daysOf = it => { const [first] = mondays(it); return Array.from({ length: 29 }, (_, i) => addDays(today(), i)).filter(day => day >= first || dayName(day) !== 'Monday').concat(it.wish === addDays(today(), 29) ? it.wish : []); };      // whoever asked may be a day ahead of him: that last day counts too
const startOf = (d, it) => { const any = it.wish !== undefined, all = any ? daysOf(it) : mondays(it), wish = any && it.wish && (it.wish < today() ? today() : it.wish); return [d.start, wish].find(day => all.includes(day)) ?? mondays(it)[0]; };
const scoreFrom = day => { let m = day; while (dayName(m) !== 'Monday') m = addDays(m, 1); return m === day ? '' : startDay(m, today()); }, startRow = (d, it) => { const day = startOf(d, it); return { start: mondayName(day), score: scoreFrom(day) }; };
function dayPage(d) {
  const at = startOf(d, d.it), ok = daysOf(d.it), day0 = today(), lead = (new Date(day0 + 'T12:00:00Z').getUTCDay() + 6) % 7;
  return { lead, days: Array.from({ length: 29 }, (_, i) => { const day = addDays(day0, i), n = +day.slice(8); return { day, n, on: day === at, no: !ok.includes(day), tag: i ? (n === 1 ? dated(day).split(' ')[0] : '') : 'Today', name: `${i ? dayName(day) : 'Today'}, ${dated(day)}` }; }) };
}
// What goes with my question: the day, if it isn't the one that comes without a word.
const suggest = (d, it = mineAt()) => { const day = anyDay() && startOf(d, it); return day && day !== mondays(it)[0] ? { start: day } : {}; };

// ---------- asking the server for something, from a page ----------
// The page's button is dimmed while it is on its way; the answer stands in its quiet line. Answers null when it didn't work.
async function ask(c, body, { need = 'state', name, wait } = {}) {
  c.busy = true; c.status = ''; draw(c); const { a, word, again } = await call(body, need, { wait, first: true }); await fingerUp(); c.busy = false; c.word = word; c.again = !!again; if (!word) return a;      // again = it went out more than once: the first one may have done it
  c.status = err(word, name); draw(c); if (['gone', 'late'].includes(word)) pull(true); return null;
}
const here = c => c === cur(), good = (c, status = '') => { c.status = status; c.sureOf = null; draw(c); };
// "Tap again": the first tap only changes the words. A quick double tap is not a second one.
function twice(c, a) { if (c.sureOf === a) return Date.now() - c.sureAt > 450; c.sureOf = a; c.sureAt = Date.now(); draw(c); return false; }
// Under a fresh tick stands "Undo". Without a connection the line about that waits a moment, so that Undo can be tapped.
function ticked(c, k) { c.fresh = c.undo = k; c.undoTill = k == null ? 0 : Date.now() + 8e3; draw(c); if (k != null) setTimeout(() => { if (lost && here(c)) refresh(); }, 8100); }
// go = what comes right after my name, still in that sheet: what goes wrong is said there. Answers whether it worked.
const nameSheet = (go, button) => open('name', { d: { name: mine().name ?? '', button }, go });

// A poke that home hadn't said yet stands here: whoever opens the page has heard of it.
function goPair(id, status = '') { const r = raceOf(id), poke = r?.state === 'on' && unread().some(n => n.kind === 'poke' && n.race === id); status ||= poke ? `${nameIn(r)} poked you.` : ''; put({ last: id }); seen(n => n.race === id && ['joined', 'poke', 'did', 'cheer', ...(called(id) ? [] : ['off'])].includes(n.kind)); const c = open('pair', { race: id, status }); if (called(id)) return showWeek(c); seen(n => n.kind === 'off' && kin(id).includes(n.race)); readOver(id); return c; }
// A friend's page. What is new there stands on it, so it has been told; who won waits on its card. c = the page that becomes it.
// What they wrote last and I haven't read, for their card: instead of who leads.
const wrote = id => { const f = chatOn() && friends().find(it => it.id === id), n = f ? chat.unread(f) : 0; return n ? { n, say: textOf(f.last) || 'New message' } : {}; }, textOf = m => (!m || m.me ? '' : m.text ?? (m.photo ? `Photo${m.habit ? `: ${m.habit}` : ''}` : ''));
// Messages can be switched off on the server, and one from before them knows none: then a friend's page is the week, as it was.
const chatOn = () => C.st?.can.chat === true;
// The messages with a friend lie on their page, so one step back is always there, and there is never a second one. What that page has to tell stays new until it is seen (settled).
function goTalk(id) {
  const p = person1(id); if (!p || p.ex || !chatOn()) return goFriend(id); const c = cur(); if (!(c?.name === 'friend' && c.f === id)) open('friend', { f: id, now: 1 });
  seen(n => (befriended(n) && n.friend === id)); return open('talk', { f: id });
}
// Back from the messages to that page. However they came to be open, it is under them.
const toWeek = c => { const u = under(c); if (u?.name === 'friend' && u.f === c.f) { ctx.closePage(); nowRead(); } else goFriend(c.f); };
// What was read there is no news in its bar any more, from the first frame: settled() comes a moment later.
function nowRead() { const c = cur(), f = c?.name === 'friend' && friends().find(f => f.id === c.f); if (f && c.el.querySelector('.fb-t i') && !chat.unread(f)) draw(c); }
// Where a friend opens. What is new there is marked as told: a poke stands in its quiet line, the habit they have just said yes to is its headline.
function tells(p, told = true) {
  const ids = new Set(p.races.map(r => r.id)), poke = unread().find(n => n.kind === 'poke' && ids.has(n.race)), joined = unread().find(n => n.kind === 'joined' && ids.has(n.race))?.race;
  if (told) seen(n => (befriended(n) && n.friend === p.id) || (ids.has(n.race) && ['joined', 'poke', 'did', 'cheer', 'off'].includes(n.kind))); return { joined, status: poke ? `${p.name} poked you: ${raceOf(poke.race).habit.name}.` : '' };
}
// After Back it counts as told a second later: two quick Backs only pass through that page, then home tells it.
const tellsOn = (c, p, told) => { const it = tells(p, told); c.joined = it.joined ?? c.joined; c.status ||= it.status; };
function goFriend(id, c, status = '') {
  const p = person1(id); if (!p) return null; if (p.ex) return goPair(p.ex.id, status); const it = tells(p), o = { f: id, joined: it.joined, status: status || it.status }; return c ? swap(c, 'friend', o) : open('friend', o);
}
// The page that waits: whoever said yes has just come in, and this page becomes theirs.
function arrived(c) {
  if (!c.d.id || invites().some(it => it.id === c.d.id)) return false; const late = C.sends.find(e => 'c:' + e.cid === c.d.id && e.sent && Date.parse(e.until) <= Date.now()); if (late) put({ nobody: 1, sends: C.sends.filter(e => e !== late) }); const race = c.d.id.startsWith('r:') && raceOf(c.d.id.slice(2)), id = race ? them(race)?.friend : unread().filter(befriended).at(-1)?.friend; c.d.id = undefined;
  if (id && friends().some(f => f.id === id)) { goFriend(id, c); return true; } if (C.nobody) { put({ nobody: undefined }); c.status = NOBODY; } return false;
}
// "Ask Sam" got through and its answer didn't: their page says so. It is never asked a second time, and never for another habit.
function wasSent(c) {
  const p = c.d.sent && !c.busy && person1(c.f); if (!p || !live(p).some(r => countsFor(c.d.sent, [{ name: r.habit.name }]))) return false;
  put({ cid: Object.fromEntries(Object.entries(C.cid).filter(([k]) => !k.startsWith('make:'))) }); c.d.sent = undefined; if (under(c)?.f === p.id) ctx.closePage(); else goFriend(p.id, c); return true;
}
const NOBODY = 'Nobody took your invite.';
function showWeek(c) { const id = c.race; seen(n => n.kind === 'week' && n.race === id); return swap(c, 'week', { race: id }); }
// The sign on home, or a tapped push.
export function show(pair) {
  if (!ctx) return; if (!codes()) return void open('friends');      // switched off for everybody: the page says so, nothing is sent
  tapped = Date.now(); person(); if (C.moved) return void open('moved'); if (C.out) { open('lost', { d: OUT }); return pull(true); } if (pair && chatOn() && friends().some(f => f.id === pair)) { goTalk(pair); return void pull(); } if (C.code && !full() && !((lost || shutCode === C.code || !inviting()) && people().length)) return void visit();
  const all = people(), out = invites(), status = C.nobody ? NOBODY : ''; if (status) put({ nobody: undefined });
  if (!all.length) open('friends', { d: { id: out[0]?.id }, status }); else if (all.length === 1 && !out.length) goFriend(all[0].id, null, status); else open('list', { status });
  spare().catch(oops); pull();
}
// A tapped push while the app is open: their chat, also over another page of ours. What somebody is filling in elsewhere in the app stays.
export function pushed(pair) { const c = cur(); if (c?.name === 'talk' && (c.f === pair || !pair)) return pull(true); if (c?.name === 'friend' && c.f === pair && !leaving) { if (chatOn()) goTalk(pair); return pull(true); } if (c || leaving) after(() => show(pair)); else if (ctx.clear()) show(pair); }

// ---------- getting in ----------
let badLink = false, shutCode = '', shutDay = '';          // shutCode = a code the server won't take right now (all of shutDay: too many tries): what runs comes first
export const redraw = () => { if (cur()) refresh(); };                                  // a tick was made on a card over one of these pages
// app.js, before it starts anew for an update: something half written, or a picture that isn't sent yet, would be gone.
export const busy = () => { try { return !!ctx && chat.busy(); } catch (e) { oops(e); return false; } };
export const waiting = () => (codes() && ctx && C.code ? C.code : '');                  // for "Open me in Safari": the copied link takes it along
// A link was opened (…#friend=ABCDEFGH), or a tapped push (#open=friends): out of the address, kept on this phone. Answers which.
let tappedPair = '';
export function link() {
  if (!codes()) return ''; const m = /[#&](friend|open)=([^&]*)/.exec(location.hash), at = location.hash; if (!m) return ''; history.replaceState(history.state, '', location.pathname + location.search);
  if (m[1] === 'open') tappedPair = /[#&]pair=([\w-]+)/.exec(at)?.[1] ?? ''; if (m[1] === 'open') return on() && m[2] === 'friends' ? 'open' : ''; let t = m[2]; try { t = decodeURIComponent(t); } catch {}
  const code = cleanCode(t); badLink = !code; if (code) put({ code }); return 'friend';
}
const peekOk = a => text(a.by) && (a.race == null || (a.race.what === 'one' && a.race.how === 'two' && text(a.race.habit?.name) && a.race.habit.goal > 0 && isDay(a.race.start) && (a.race.wish == null || isDay(a.race.wish))));
// app.js, once home stands. fresh = the link was opened just now. Answers whether the screen is taken.
export function start(fresh = false) {
  if (!ctx || !codes()) return false; person(); if (fresh === 'open') { show(tappedPair); return true; }
  if (fresh || (C.code && ctx.isNew())) return visit();
  if (C.code && C.shown !== C.code) call({ peek: C.code }, 'by').then(({ a, word }) => { if (word) return void (['gone', 'mine'].includes(word) && put({ code: undefined })); if (peekOk(a) && ctx.clear() && !pressed() && !full()) { put({ shown: C.code }); found(open('invite', { d: { code: C.code, at: 'look' } }), a).catch(oops); } }).catch(oops);      // by itself only once: after that the dot on Friends says so
  return false;
}
function visit() {
  if (badLink) { badLink = false; open('invite', { d: { at: 'over' } }); return true; }
  if (!C.code) return false; if (!on()) put({ on: 1 }); openInvite(null, C.code); return true;
}
// An invite that is good is opened: over the page that lies there, or instead of the one that only waited for it.
function openInvite(c, code) { put({ code }); const d = { code, at: 'look' }; return find(c?.name === 'friends' || c?.name === 'paste' ? swap(c, 'invite', { d }) : open('invite', { d })).catch(oops); }
// An invite says "No connection" after 8 seconds, but its call goes on: whenever the answer comes, it counts. Tried again meanwhile, the same call is waited for.
function soon(d, say) { clearTimeout(d.soon); d.soon = setTimeout(async () => { await fingerUp(); if (d.going) say(); }, SOON); }
// What is behind a code.
async function find(c) {
  const d = c.d; d.at = 'look'; c.busy = false; if (here(c)) draw(c); soon(d, () => became(c, 'net')); if (d.going) return; d.going = true; const { a, word } = await call({ peek: d.code }, 'by', { wait: LONG, first: true }); clearTimeout(d.soon); await fingerUp(); d.going = false; if (!pages.includes(c)) return;
  shutCode = word && word !== 'net' ? d.code : ''; shutDay = word === 'limit' ? utc() : ''; if (word) return failed(c, word); if (!peekOk(a)) return failed(c, 'gone'); return found(c, a);
}
const became = (c, at, more) => { Object.assign(c.d, { at }, more); if (here(c)) draw(c); };
// Why there is no way in. What can still work later keeps the code.
function failed(c, word) {
  if (['gone', 'mine', 'late', 'full'].includes(word) && C.code === c.d.code) put({ code: undefined }); if (OVER.includes(word)) return;
  became(c, word === 'net' || word === 'down' ? 'net' : word === 'mine' ? 'mine' : word === 'many' ? 'full' : ['gone', 'late', 'full'].includes(word) ? 'over' : 'word', { word });
}
async function found(c, a) {
  const d = c.d, by = a.by || 'your friend'; put({ code: d.code, on: 1 }); if ((a.friend && !friends().some(f => f.id === a.friend)) || (a.have && !raceOf(a.have))) await send(); if (!pages.includes(c)) return;
  if (a.have && raceOf(a.have)) { put({ code: undefined, last: a.have }); swap(c, 'pair', { race: a.have, status: a.race.late ? '' : ERR.twice }); return pull(true); }      // the same link once more
  if (a.race) { const all = choices(a.race.habit), it = swap(c, 'asked', { d: { code: d.code, by, peek: a, at: firstOf(all), skip: false } }); if (it) moveIn(it, by); return; }
  if (a.friend) { put({ code: undefined }); return became(c, 'have', { by, friend: a.friend }); } became(c, full() ? 'full' : 'ask', { by }); if (d.at === 'ask') moveIn(c, by);
}
// An iPhone's home screen starts empty, and so does the browser inside another app: whoever is new is asked first where Marco will live.
// An iPhone's Safari shares nothing with the home screen: whoever closes that question closes the invite under it too, or one tap there would
// use it up for a Marco nobody opens again. It waits, as before.
const moveIn = (c, by) => {
  const ios = place() === 'ios'; if (here(c) && ctx.home({ code: c.d.code, by }, () => { if (ios && c === cur()) ctx.closePage(true); }) && ios) c.el.style.visibility = 'hidden';
};
// "Add Ori". c = the invite, or the name sheet on top of it. Only the server's yes makes friends.
async function add(c) {
  const p = c.name === 'name' ? under(c) : c, d = p?.d; if (!d) return; p.busy = c.busy = true; c.status = ''; draw(c);
  soon(d, () => { p.busy = c.busy = false; if (c === p || !pages.includes(c)) became(p, 'net'); else { c.status = ERR.net; draw(c); } }); if (d.going) return;
  d.going = true; const { a, word } = await call({ join: { code: d.code } }, 'friend', { wait: LONG, first: true }); clearTimeout(d.soon); await fingerUp(); d.going = p.busy = false;
  const on = pages.slice(pages.indexOf(p) + 1), s = on.find(it => it.name === 'name'), shut = () => { if (on.length && on.at(-1) === cur()) ctx.closePage(on.length); }; if (s) s.busy = false;      // s = the name sheet, still open over it
  if (!word) { put({ code: undefined }); if (!pages.includes(p)) return refresh(); seen(n => befriended(n) && n.friend === a.friend); Object.assign(d, { at: 'in', friend: a.friend }); if (on.length) shut(); else became(p, 'in'); return; }
  if (['gone', 'late'].includes(word)) pull(true); if (s && ['net', 'down', 'bad', 'limit', 'busy'].includes(word)) { s.status = err(word); return draw(s); } p.status = ''; failed(p, word); shut();
}
// What was typed or pasted by hand: a friend's code, RACE, a desk Marco's 6 numbers, or a backup code.
async function code(typed) {
  const c = cur(), t = String(typed ?? '').trim(); if (!c || c.busy) return; if (!t) return void askFor(c, 'Your invite first.'); const tell = status => { c.status = status; draw(c); }, friend = cleanCode(t);
  if (/^\d{3}\s?\d{3}$/.test(t) && ctx.desk) return void after(() => ctx.desk(t));
  if (friend) return void (under(c) ? back(() => openInvite(cur(), friend)) : openInvite(c, friend)); if (/^race$/i.test(t)) { put({ on: 1 }); return after(() => show()); }
  if (!ctx.backup.ok(t)) return tell(ERR.code); if (ctx.backup.own(t)) return tell('That’s this phone’s own code.');
  c.busy = true; tell('Looking for it.'); const no = await ctx.backup.find(t); c.busy = false; if (!pages.includes(c)) return; if (no) return tell(no); after(ctx.backup.ask);
}
// Paste invite. The clipboard only opens on the tap itself. From the hello: it closes first.
let reading = false;
async function paste(c) {
  if (reading) return; reading = true; let t = ''; try { t = await navigator.clipboard.readText(); } catch {} finally { reading = false; } const it = cleanCode(t);
  if (c ? !here(c) : cur()) return; const go = () => (it ? openInvite(c, it) : open('paste')); if (c || !ctx.top()) return void go(); after(go);
}

// Which habit counts for me: mine with that name, else a new one (when there is room), else one of my others. key = which one it is, also when the list changes meanwhile.
// Mine with that name; else the one that means the same.
const mineLike = (name, ok = () => true) => { const own = habits().filter(f => plain(f) && ok(f)); return own.find(f => countsFor(name, [{ ...f, name: shortName(f) }])) ?? own.find(f => alike(name, [{ ...f, name: shortName(f) }])); };
const NEWONE = '+new', firstOf = all => (all[0] && (all[0].add || all[0].same) ? all[0].key : null);
function choices(habit, p = null) {
  const own = habits().filter(plain), ours = f => racesOf(f).some(id => p?.races.some(r => r.id === id)), is = f => !!countsFor(habit.name, [{ ...f, name: shortName(f) }]), same = own.find(is) ?? mineLike(habit.name, f => !ours(f)), anew = { key: NEWONE, add: true, name: habit.name };
  return [...(same && !ours(same) ? [{ key: same.id, id: same.id, name: shortName(same), same: true }] : !same && room() ? [anew] : []), ...own.filter(f => f !== same && !ours(f)).map(f => ({ key: f.id, id: f.id, name: shortName(f) })), ...(same && !is(same) && room() ? [anew] : [])];      // only a guess: a new one stays a choice
}
// What I bring: the habit with its letter, and my plan. One that has to be added is only made here; it is mine when the answer is yes.
function bring(habit, pick) {
  const f = pick.add ? ctx.newHabit(habit.name, habit.goal < 7 ? { goal: habit.goal } : {}) : habitBy(pick.id); if (!f) return null;
  const slots = letters([f]); return { f, add: !!pick.add, slot: slots[f.id], plan: planNow(slots, shares(f) ? [] : [f]) };
}
// While a call is on its way the letter already belongs to that habit.
async function holding(b, job) { const fr = ctx.S.fr; fr.slots = { ...fr.slots, [b.f.id]: b.slot }; picked = b.f.id; try { return await job(); } finally { picked = null; } }
function took(id, b) {
  if (b.add) { if (ctx.isNew()) ctx.hi(); ctx.S.habits.push(b.f); }
  const fr = ctx.S.fr; fr.slots = { ...fr.slots, [b.f.id]: b.slot }; fr.one = { ...fr.one, [id]: b.f.id }; ctx.save();
}
// "I'm in". c = that page, or the name sheet on top of it.
async function join(c) {
  const p = c.name === 'name' ? under(c) : c, d = p?.d; if (!d) return; const r = d.peek?.race ?? raceOf(p.race), anew = ctx.isNew(); if (!r) return draw(p); if (!d.peek && !r.asked && runs(r)) { if (c !== p) ctx.closePage(); else draw(p); return; }      // it got through the first time
  const pick = choices(r.habit, person1(them(d.peek ? null : r)?.friend)).find(it => it.key === d.at);
  if (!pick) return void open('counts', { d: { all: d.all, at: d.at, pal: d.by, habit: r.habit.name } });
  if (!mine().ok) return void nameSheet(join, 'I’m in');
  const b = bring(r.habit, pick); if (!b) return; const own = { plan: b.plan, slot: b.slot, ...(r.prize && d.skip ? { noprize: true } : {}), ...chosen(d, r) }; let id = null;
  later(...(d.peek ? ['with', { by: d.by, habit: r.habit.name, id: b.f.id }] : ['with:' + r.id, b.f.id]));      // if the answer gets lost, mend() knows which one I meant
  const a = await holding(b, async () => { const it = await ask(c, d.peek ? { join: { code: d.code, ...own } } : { answer: { race: r.id, yes: true, ...own } }, { need: 'race' }); id = it && C.st.races.some(x => x.id === it.race) ? it.race : null; if (id) took(id, b); return it; }); if (c.word !== 'net') put({ asked: without(C.asked, 'with') });
  if (id) { if (d.peek) put({ code: undefined }); put({ last: id }); seen(n => n.race === id); d.in = id; d.anew = anew; p.race = undefined; if (c !== p) { if (here(c)) ctx.closePage(); } else if (here(p)) draw(p); else refresh(); return; }
  if (a || ['gone', 'late'].includes(c.word)) { if (d.peek) put({ code: undefined }); d.over = true; c.status = ''; }
  else if (c.word === 'twice') { const had = races().find(it => runs(it) && nameIn(it) === d.by && countsFor(r.habit.name, [{ name: it.habit.name }])); if (d.peek) put({ code: undefined }); if (had && c === p && here(p)) return void swap(p, 'pair', { race: had.id, status: ERR.twice }); d.over = true; } else return;
  if (c !== p) { if (here(c)) ctx.closePage(); } else if (here(p)) draw(p);
}

// ---------- inviting, and asking for a habit ----------
const cidOf = key => { if (!C.cid[key]) put({ cid: { ...Object.fromEntries(Object.entries(C.cid).slice(-9)), [key]: uuid() } }); return C.cid[key]; };      // the same try again must not make a second one
// The code of the next invite is here before anybody taps: the share sheet opens only right on a tap. One that lay here for a day is made anew.
let getting = null; const next = () => C.sends.find(e => e.sent === undefined && Date.parse(e.until) - Date.now() > 6 * 24 * HOUR);
// Made before "cancel" was through: it is ended with the others, whatever this phone thinks.
const ended = nth => C.acts.some(a => a.k === 'uninvite' && !(a.done < nth));
async function spare(first = false) {
  if (C.acts.some(a => a.k === 'uninvite' && !a.done && !hurry.has(a.id))) return 'net';      // "cancel" ends every code there is: it has to be through before there is a new one
  if (next() || !may() || C.out || resting() || !inviting() || !roomToInvite()) return null;
  return getting ??= (async () => {
    for (let i = 0; i < 2; i++) { const cid = cidOf('friend'), { a, word, nth } = await call({ invite: { cid } }, 'code', { first, single: !first }), it = !word && cleanCode(a.code); if (!it) return word ?? 'net'; put({ cid: without(C.cid, 'friend') }); if (!ended(nth)) { put({ sends: [...C.sends.filter(e => e.sent !== undefined), { cid, code: it, tag: a.tag, until: a.until, nth: C.nth }] }); return null; } }
    return 'net';
  })().finally(() => { getting = null; });
}
// Answers what went wrong, or nothing.
async function invite(c) {
  if (!mine().ok) return void nameSheet(invite, 'Send invite'); if (!next()) { c.busy = true; c.status = ''; draw(c); const word = await spare(true); await fingerUp(); c.busy = false; if (!here(c)) return; if (!next()) { c.status = err(word ?? 'net'); return draw(c); } }
  const e = next(), p = c.name === 'name' ? under(c) : c; if (c !== p) { if (!here(c)) return; ctx.closePage(); } else if (c.status) draw(c); return shareIt(p, { id: 'c:' + e.cid, e });
}
// The code of an old invitation to a habit is kept on this phone. Gone from here (a new phone)? The server makes another one.
async function codeOf(c, id) {
  const had = C.inv[id]; if (had?.code) return had.code; const a = await ask(c, { invite: { cid: cidOf('invite:' + id), race: id } }, { need: 'code' }), it = cleanCode(a?.code); if (!it) return null;
  put({ inv: { ...C.inv, [id]: { code: it, until: a.until } }, cid: without(C.cid, 'invite:' + id) }); return it;
}
async function shareIt(c, it) {
  if (!it) return; const id = it.r?.id, k = it.e?.code ?? await codeOf(c, id); if (!k) return; const link = address() + '#friend=' + k, t = it.e ? invitation(link, k) : share(it.r, link, k);
  const left = (ok, hold) => { if (it.e) put({ sends: C.sends.map(e => (e.cid === it.e.cid ? { ...e, sent: ok || e.sent ? 1 : 0 } : e)) }); else if (ok) later('sent:' + id, 1); put({ nobody: undefined }); if (c.name === 'friends') { c.d.id = it.id; c.d.hold = ok ? undefined : hold; } if (here(c)) draw(c); spare().catch(oops); };
  if (navigator.share) try { await navigator.share({ text: t }); return left(true); } catch (e) { if (['AbortError', 'NotAllowedError', 'InvalidStateError'].includes(e?.name)) return left(false); }      // closed again, or the tap was too long ago: it is ready, and one tap away
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch {} c.status = ok ? 'Copied. Paste it to your friend.' : c.name === 'friends' ? '' : `Their code: ${codeText(k)}`; left(ok, k);      // nothing left this phone: the code stands there large, to hold and copy
}
// A question to a friend: a habit, how often, what for. f = my own habit that counts for it.
async function request(c, p, f, { goal, prize, start }, name = shortName(f), again = false) {
  const b = bring(null, { id: f.id }), it = { what: 'one', how: 'two', habit: { name, goal }, weeks: 1, photos: 0, prize: prize || null, friends: [p.id], ...suggest({ start }) }, key = 'make:' + JSON.stringify(it); let id = null, got = false;
  await holding(b, async () => { const a = await ask(c, { make: { cid: cidOf(key), ...it, plan: b.plan, slot: b.slot } }, { need: 'race' }); if (a || c.word !== 'net') put({ cid: without(C.cid, key) }); if (!a) return; got = true; id = C.st.races.some(r => r.id === a.race) ? a.race : null; if (id) took(id, b); });
  if (id) { put({ last: id }); return id; } if (got && !again) return request(c, p, f, { goal, prize, start }, name, true);      // the same question from before, taken back since: ask anew
  if (['net', 'twice'].includes(c.word)) { c.d.sent = name; if (c.word === 'twice') { await send(); if (here(c)) wasSent(c); } } if (c.word !== 'asked') return null;
  const theirs = () => person1(p.id)?.asks.find(r => countsFor(name, [{ name: r.habit.name }])); if (!theirs()) await send(); if (theirs() && here(c)) { c.status = ''; goAsked(theirs().id, c); } return null;      // they asked me for the same one a moment ago
}
function goAsked(id, c) { const r = raceOf(id); if (!r) return; seen(n => n.kind === 'asked' && n.race === id); const all = choices(r.habit, person1(them(r)?.friend)), d = { by: nameIn(r), at: firstOf(all), skip: false }; return c ? swap(c, 'asked', { race: id, d }) : open('asked', { race: id, d }); }
// Once per person, right when it makes sense: may Marco tell him what the friend does?
function bell(name) { if (C.asked.bell || !C.st?.can.push || ctx.pushOn() || !ctx.pushOk()) return; later('bell', today()); open('bell', { d: { name } }); }
async function pushes(c) {
  if (!await ctx.askPush()) { c.status = ctx.blocked; draw(c); return false; }
  quick({ k: 'push' }); return true;
}

// "That's all": kept on this phone at once, so it also goes out later when there is no signal now.
// One tick or one No counts for everybody I share that habit with; another habit still asks for itself.
async function sure(c, id, day) {
  if (!day || day >= today()) return; put({ ans: { ...C.ans, ...Object.fromEntries([id, ...racesOf(habitOf({ id }))].map(it => [it, day])) } }); if (!c) return void send().catch(oops);
  c.busy = true; c.status = ''; draw(c); const { word } = await send(true); c.busy = false; c.status = !word || ['net', 'down', 'bad'].includes(word) ? '' : err(word); if (here(c)) refresh();
}
function sunday(r, yes) { const f = habitOf(r), day = r.closing?.to; if (!day) return null; if (yes && f && !ctx.S.days[day]?.done?.[f.id] && !ctx.cant(f, day)) { ctx.mark(day, f, true); ctx.save(); } return day; }
function tick(r) { const f = habitOf(r), day = today(); if (!f || f.paused || ctx.S.days[day]?.done?.[f.id] || ctx.cant(f, day)) return false; if (ctx.done(f) === false) return false; ctx.save(); return true; }      // false: its hours are over, so he is asked first whether it was in time

// ---------- every tap (data-act="fr…") ----------
const clapFor = (r, day) => quick({ k: 'clap', ...whom(r), me: r.people.find(p => p.me).n, day });
const whom = r => ({ race: r.id, n: them(r)?.n }), aim = c => (c.f ? { f: c.f } : { race: c.race });
const DO = {
  frback: () => { ctx.closePage(); nowRead(); },
  frdone: () => ctx.closePage(true),
  frpaste: c => paste(c), frlook: c => (c.d.by ? (became(c, 'ask'), add(c)) : find(c)),
  frrules: () => open('rules'), frme: () => ctx.afterSheet(() => open('me')), frname: () => nameSheet(null, 'Save'),
  // inviting
  frinvite: c => invite(c), frshare: (c, d) => { const it = invites().find(w => w.id === d.id); return it ? shareIt(c, it) : refresh(); }, frwait: (c, d) => open('friends', { d: { id: d.id } }), fradder: c => from(c, () => { open('friends', { d: { add: true } }); spare().catch(oops); }),
  // the invite
  fryes: c => (mine().ok ? add(c) : nameSheet(add, `Add ${c.d.by}`)),
  async frno(c) { if (c.name !== 'asked' || c.d.peek) { put({ code: undefined }); return ctx.closePage(true); } quick({ k: 'no', race: c.race }); shutNow(c); },
  frfirst(c) { if (goFriend(c.d.friend, c)) open('habit', { f: c.d.friend, d: { prize: '' } }); else ctx.closePage(true); },
  frto: (c, d) => goFriend(d.id, c.name === 'invite' ? c : null),
  // the messages (friends-chat.js): the bar that opens them, ready to write (the keyboard comes only right on the tap), their page behind the scores, the pill, one that didn't get through, and what a held one can do
  // The plus: a habit, or a photo. With only one of them to choose, that one right away.
  frplus(c) {
    const p = person1(c.f); if (!p) return; const it = extras(p); if (!it.length) { c.status = ERR.many; return draw(c); } if (it.length < 2) return DO[it[0]](c, {});
    open('plus', { f: c.f, d: { it } });
  },
  frtalk: c => { const p = person1(c.f); if (!p || p.ex || !chatOn()) return draw(c); const t = goTalk(c.f); if (!t) return; t.tapped = Date.now(); t.el.querySelector('.tk-i textarea')?.focus({ preventScroll: true }); }, frpic: (c, d) => open('photo', { f: c.f, d: { id: d.id } }),
  frwk: c => toWeek(c), frnewest: c => chat.newest(c), fragainst: c => chat.retry(c.f, true),
  async frcopy(c) { const it = under(c), t = chat.find(c.f, c.d.id)?.text ?? ''; let ok = true; try { await navigator.clipboard.writeText(t); } catch { ok = false; } if (!ok) { c.status = 'That didn’t work.'; return draw(c); } if (it) chat.copied(it); if (here(c)) ctx.closePage(); },
  frunsay(c) { const { id } = c.d, m = chat.find(c.f, id), n = under(c)?.name === 'photo' ? 2 : 1; if (m && !m.out) quick({ k: 'unsay', f: c.f, msg: id, m }); chat.drop(c.f, id); shutNow(c, n); },
  frtell: c => { const p = person1(c.f), { id } = c.d; back(() => open('report', { d: { f: p.id, pal: p.name, who: { msg: id } } })); },
  // a photo: where from, what for, off it goes. With a habit it ticks that one for today, like the tap on home; one that is done stays done.
  // One that was lost with the app (re): for the same habit again, and it stays until the new one goes.
  frcam: (c, d) => from(c, () => open('snap', { f: c.f, d: d.id ? { re: d.id, at: chat.find(c.f, d.id)?.race ?? '' } : {} })), frseeagain(c) { chat.seeAgain(c.f, c.d.id); draw(c); }, frshot: (c, d) => shoot(d.v), frfor(c, d) { c.d.at = d.id; draw(c); },
  frsend(c) { const p = person1(c.f), r = p && shotFor(p).find(q => q.id === c.d.at); if (!p || c.gone) return; if (!photosOn()) { c.status = 'Photos are off right now.'; return draw(c); } c.gone = 1; if (c.d.re) chat.drop(c.f, c.d.re); chat.sendPhoto(c.f, c.d.pic, r, under(c)); back(() => { if (r && tick(r)) refresh(); }); },      // the tick last: its hours may be over, then he is asked first, over the page under this one
  frclapmsg(c) { const { id } = c.d; quick({ k: 'clapmsg', f: c.f, msg: id }); chat.clapped(c.f, id); good(c, sees(person1(c.f)?.name ?? 'Your friend')); },
  frguest: (c, d) => { if (Date.now() - guestAt > 500) goTalk(d.id); },
  // a friend's page
  frhabit: (c, d) => goPair(d.id), fraskit: (c, d) => open('askit', { race: d.id }), frsee: (c, d) => goAsked(d.id), fradd: c => from(c, () => open('habit', { f: c.f, d: { prize: '' } })),
  frclapall(c) { for (const m of person1(c.f).races.map(rich).filter(it => it.clap)) clapFor(raceOf(m.id), m.clap); good(c, sees(person1(c.f)?.name ?? 'Your friend')); },
  // asking for a habit
  frpick(c, d) { const f = habitBy(d.id), it = c.name === 'habits' ? under(c) : c; if (!f || !it) return; it.d.habit = f.id; it.d.goal = weekPlan(f); if (it === c) draw(c); else ctx.closePage(); },
  frhabits: c => open('habits', { f: c.f, d: { habit: c.d.habit } }), frdays: c => open('days', { d: { goal: c.d.goal } }),
  frgoal(c, d) { const it = under(c); if (it) it.d.goal = +d.v; ctx.closePage(); },
  // What the loser owes. His own words take the place of the list, so one step back from there is the page that asks.
  frstakes: c => open('stakes', { f: c.f, d: { prize: c.d.prize } }),
  frstake(c, d) { const it = c.name === 'stakes' ? under(c) : c; if (it) it.d.prize = d.v; if (it === c) draw(c); else ctx.closePage(); },
  frown(c) { const p = c.d.prize ?? '', o = { f: c.f, d: { text: /^own:/.test(p) && p !== MOVIE ? p.slice(4) : '' } }; if (c.name !== 'stakes') return void open('own', o); const it = swap(c, 'own', o); if (!it) return; hush(it, 450); it.el.querySelector('input')?.focus({ preventScroll: true }); },
  frnew(c) { if (!room()) { c.status = 'Six habits is the most.'; return draw(c); } resume = { d: c.d, f: c.f, had: habits().length }; return ctx.addHabit(); },
  async frask(c) { const p = person1(c.f), f = habitBy(c.d.habit); if (!p || !f) return draw(c); if (!await request(c, p, f, c.d)) return; if (!here(c)) return refresh(); if (under(c)?.f === p.id) back(() => bell(p.name)); else { goFriend(p.id, c); bell(p.name); } },
  // Said no once: the same question again, as it was. Without that habit of mine there is something to choose first.
  fragain(c) {
    const r = raceOf(c.race), p = person1(them(r)?.friend); if (!p) return; const f = mineLike(r.habit.name), at = anyDay() ? startOf(c.d, mineAt(r.wish)) : undefined, like = { like: r.habit.name, goal: r.habit.goal, prize: r.prize ?? '', start: at };
    if (!f || c.name !== 'askit') { const go = () => open('habit', { f: p.id, d: like }); return c.name === 'askit' ? back(go) : swap(c, 'habit', { f: p.id, d: like }); }
    const b = bring(null, { id: f.id }), it = { what: 'one', how: 'two', habit: { name: r.habit.name, goal: r.habit.goal }, weeks: 1, photos: 0, prize: r.prize || null, friends: [p.id], ...suggest({ start: at }) }, key = 'make:' + JSON.stringify(it);      // it was good once, so it stands there at once
    quick({ k: 'again', race: r.id, f: p.id, habit: f.id, key, make: { cid: cidOf(key), ...it, plan: b.plan, slot: b.slot } }); const fr = ctx.S.fr; fr.slots = { ...fr.slots, [f.id]: b.slot }; fr.one = { ...fr.one, [r.id]: f.id }; ctx.save(); shutNow(c);
  },
  // An invite, or a question nobody answered yet.
  frcancel(c) {
    const it = c.name === 'waits' ? invites().find(w => w.id === c.d.id) : null, race = it ? it.r?.id : c.race; if (it && !twice(c, 'frcancel')) return;
    if (it?.e) { quick({ k: 'uninvite', sends: C.sends }); put({ sends: [] }); } else if (race) quick({ k: 'cancel', race, no: !!raceOf(race)?.declined });
    if (it && under(c)) under(c).d.id = undefined; spare().catch(oops); shutNow(c);
  },
  // being asked
  frjoin: c => join(c), frskip: c => { c.d.skip = !c.d.skip; draw(c); },
  frcounts: c => open('counts', { d: { all: c.d.all, at: c.d.at, pal: c.d.by, habit: (c.d.peek?.race ?? raceOf(c.race)).habit.name } }), frcount(c, d) { const it = under(c); if (it) it.d.at = d.v; ctx.closePage(); },
  // the day it starts: mine to suggest, or theirs with my yes
  frstart: c => open('starts', { d: { it: c.name === 'habit' ? mineAt() : c.name === 'askit' ? mineAt(raceOf(c.race).wish) : c.d.peek?.race ?? raceOf(c.race), start: c.d.start } }), frmonday(c, d) { const it = under(c); if (it) it.d.start = d.v; ctx.closePage(); },
  frin(c) { const id = them(raceOf(c.d.in))?.friend, by = c.d.by, news = () => bell(by); if (!id) return ctx.closePage(true); if (under(c)?.f === id) back(news); else { goFriend(id, c); if (!(c.d.anew && ctx.home(null, news))) news(); } },
  // the page for two
  frtick(c) { const r = raceOf(c.race), m = look(r); if (tick(r)) ticked(c, m.k); },
  frday(c, d) {
    const r = raceOf(c.race), m = look(r), f = habitOf(r), day = addDays(m.from, +d.k), did = !!ctx.S.days[day]?.done?.[f?.id]; if (day > today()) return draw(c); if (!f || (!did && ctx.cant(f, day))) return; if (!did && day === today()) return DO.frtick(c);
    ctx.mark(day, f, !did); ctx.save(); ticked(c, did ? null : +d.k);
  },
  frclap(c, d) { const r = raceOf(c.race); clapFor(r, d.day); good(c, sees(nameIn(r))); },
  frpoke(c) { const r = raceOf(c.race); quick({ k: 'poke', ...whom(r), name: nameIn(r) }); good(c, sees(nameIn(r))); },
  frfixed: c => good(c, 'It stays. To change it, stop and ask again.'),
  frsunday(c, d) { const day = sunday(raceOf(c.race), d.v === '1'); return sure(c, c.race, day); },
  frgot(c) { if (!twice(c, 'frgot')) return; const r = raceOf(c.race); if (!r) return; quick({ k: 'got', race: c.race, week: r.past.at(-1)?.week ?? 0, last: r.people.find(p => p.me).state === 'left' && !r.waits }); if (raceOf(c.race)) { good(c, 'All square.'); if (raceOf(c.race).state === 'off') setTimeout(() => { if (here(c) && c.status === 'All square.') good(c); }, 3000); return; } swap(c, 'lost', { paid: c.race, d: { head: 'All square.', line: 'Your habit stays yours.', main: ['frdone', 'OK'] } }); },      // I had stopped: with this the last of it is gone
  frweek(c) { seen(n => n.kind === 'off' && n.race === c.race); readOver(c.race); swap(c, 'pair', { race: c.race }); },      // he may have stopped since: the page says so
  // the three dots
  frdots(c) { if (c.name === 'friends') return open('waits', { d: { id: c.d.id } }); if (c.name === 'photo') return open('msg', { f: c.f, d: { id: c.d.id, me: !!chat.find(c.f, c.d.id)?.me } }); if (['friend', 'talk'].includes(c.name)) return open('more', { f: c.f }); open(canRest(raceOf(c.race)) ? 'dots' : 'stop', { race: c.race }); pull(true); }, frstop: c => from(c, () => { open('stop', { race: c.race }); pull(true); }), frsees: c => open('sees', { f: c.f }),      // the newest score, for what the sheet says
  async frnews(c, d) {
    const pal = c.f, on = d.v === '1'; if (on && !ctx.pushOn() && !await pushes(c)) return;
    if (!on || friends().find(f => f.id === pal)?.muted) quick({ k: 'mute', f: pal, on: !on }); good(c);
  },
  frbreak(c) { const fr = ctx.S.fr; fr.rest = { ...fr.rest, ...Object.fromEntries((c.race ? [habitOf(raceOf(c.race))] : mineIn(person1(c.f))).flatMap(racesOf).map(id => [id, 1])) }; ctx.save(); send().catch(oops); ctx.closePage(); },
  frresume(c) {
    const list = c.race ? [raceOf(c.race)] : playing(person1(c.f)), fr = ctx.S.fr, off = new Set(list.flatMap(r => [r.id, ...racesOf(habitOf(r))])); fr.rest = Object.fromEntries(Object.entries(fr.rest ?? {}).filter(([id]) => !off.has(id)));
    for (const r of list) { const f = habitOf(r); if (f?.paused) ctx.wake(f); if (f) continue; if (!room()) { c.status = 'Your list is full. Take one off first.'; ctx.save(); return draw(c); } took(r.id, { f: ctx.newHabit(r.habit.name, r.habit.goal < 7 ? { goal: r.habit.goal } : {}), slot: r.slot, add: true }); }
    ctx.save(); send().catch(oops); if (SHEETS.has(c.name)) ctx.closePage(); else draw(c);
  },
  frremove: c => from(c, () => { open('remove', { f: c.f }); pull(true); }),
  async frremoveyes(c) { const lose = c.cost ?? {}, no = await first(c); if (halts(no) && (no !== 'new' || here(c))) return; if (!await ask(c, { drop: { friend: c.f, lose } }) && c.word !== 'gone') return; if (here(c)) ctx.closePage(true); else refresh(); },
  // Edit's "Delete": a shared habit asks once more, with what it means for the friend.
  frdel(c, d) { const f = habits().find(it => it.id === d.id), id = racesOf(f)[0]; if (id) { open('stop', { race: id, d: { del: f.id } }); pull(true); } },
  async frstopyes(c) {
    const f = c.d.del && habits().find(it => it.id === c.d.del), lose = c.cost ?? {}, no = await first(c), all = f ? [...new Set([...Object.keys(lose), ...racesOf(f)])] : [c.race], bye = id => put({ bye: { ...C.bye, [id]: lose[id] ?? 0 } });
    if (OVER.includes(no) || (here(c) && (no === 'new' || (!f && (halts(no) || no === 'stop'))))) return;      // the sheet says why
    // My last ticks didn't get through: it ends here now, and the server hears both later, in that order. So deleting a habit works without a connection too, and while Friends is off.
    if (no && !['new', 'bad', 'limit'].includes(no)) all.forEach(bye);
    else for (const id of all) if (!await ask(c, { leave: { race: id, lose: lose[id] ?? 0 } })) { if (OVER.includes(c.word) || (!f && here(c) && c.word !== 'limit')) return; if (c.word !== 'gone') bye(id); }      // "enough for today" keeps nobody in
    if (f) { ctx.remove(f); ctx.save(); } else if (here(c)) return ctx.closePage(under(c)?.name === 'pair' ? 2 : 1); if (here(c) || (f && ctx.top()?.querySelector('form')?.dataset.id === f.id)) ctx.closePage(true); else refresh();      // Edit goes with its habit
  },
  fraway(c) { const r = raceOf(c.race); if ((r?.owed || r?.waits) && !twice(c, 'fraway')) return; quick({ k: 'away', race: c.race }); ctx.closePage(true); },
  frreport(c) {      // from "Remove", or from a habit that is over with somebody who is no friend any more
    if (!c.f) { const r = raceOf(c.race); return open('report', { race: r.id, d: { pal: palIn(r), who: whom(r) } }); }
    const p = person1(c.f), r = playing(p)[0] ?? p.races.find(it => them(it)?.n); return from(c, () => open('report', { d: { f: p.id, pal: p.name, who: r ? whom(r) : { friend: p.id }, lose: c.cost } }));
  },
  async frwhy(c, d) { const a = await ask(c, { report: { ...c.d.who, why: d.v } }, { need: 'ref' }); if (a && c.d.who.msg) chat.hide(c.d.f, c.d.who.msg); if (a && here(c)) swap(c, 'thanks', { d: { ...c.d, ref: String(a.ref), danger: d.v === 'danger' } }); },
  // Whoever comes here from "Stop" has read there what it costs, and pays no more than that.
  async frblock(c) { if (!twice(c, 'frblock')) return; const no = await first(c); if ((halts(no) && (no !== 'new' || here(c))) || (!await ask(c, { block: { ...(c.d.f ? { friend: c.d.f } : c.d.who), lose: c.d.lose } }) && !(c.word === 'gone' && c.again))) return; if (here(c)) ctx.closePage(true); },
  // me
  async frbell(c) { if (await pushes(c) && here(c)) ctx.closePage(); }, frnobell: () => ctx.closePage(),
  async frforget(c) { if (!twice(c, 'frforget')) return; c.going = 1; const no = await first(c); c.going = 0; if (halts(no) && !C.moved) return; const a = await ask(c, { forget: true }, { need: 'ok' }); if (!a) return; goodbye(!!a.stay); if (here(c)) ctx.closePage(true); },
  async frtake(c) { if (await ask(c, { take: 1 }) && here(c)) after(() => show()); },
  // the question on home
  frhome(c, d) { const it = ctx.asked(); if (it) return answer(it, d.v !== 'side'); },
};
// Nothing of me is left on this phone. stay = somebody who was taken out: his key stays, or he'd be back as somebody else.
function goodbye(stay) { ctx.update(state => { if (stay) state.fr = { key: state.fr.key }; else delete state.fr; }); wipe().catch(oops); }

export function act(a, el) {
  if (!ctx || !DO[a]) return; tapped = Date.now(); const c = cur();
  if (c?.busy && !['frback', 'frdone'].includes(a)) return;                                 // its call is still on its way: a second tap changes nothing
  if (c?.name === 'pair' && !['frback', 'frdone'].includes(a) && stale()) return;            // left open over midnight: first today's page, then a tap
  if (c) { c.hot = a; c.hotv = el?.dataset.v; c.status = ''; if (c.sureOf && c.sureOf !== a) c.sureOf = null; }
  try { DO[a](c, el?.dataset ?? {})?.catch?.(oops); } catch (e) { oops(e); }
}
const askFor = (c, status) => { c.status = status; draw(c); c.el.querySelector('input')?.focus(); return null; };      // an empty field: it says what's missing, and the cursor stays in it
const clean = t => String(t ?? '').replace(/\s+/g, ' ').trim();
export function submit(form) {
  const c = cur(), name = form.dataset.form; if (!ctx || !c || c.busy || !c.el.contains(form)) return; tapped = Date.now(); c.status = ''; for (const f of form.elements) if (f.name) c.d[f.name === 'code' ? 'text' : f.name] = f.value;
  try {
    if (name === 'frsay') return void (Date.now() - (c.tapped ?? 0) < 300 || chat.say(c));      // the bar on their page stands where this one does: a quick second tap on it must not send what was half written
    if (name === 'frcode') code(c.d.text).catch(oops); if (name === 'frname') named(c)?.catch(oops);
    if (name === 'frown') { const t = clean(c.d.own), it = under(c); if (!t) return void askFor(c, 'Your idea first.'); if (it) { it.d.prize = 'own:' + t; it.status = ''; } ctx.closePage(); }
  } catch (e) { oops(e); }
}
// My name, once with "I'm 18 or older and OK with the rules". Saved before the first call: a lost answer never makes a second me.
function named(c) {
  const name = clean(c.d.name); if (!name) return askFor(c, 'Your name first.'); const fr = mine(), key = fr.key ?? uuid(); if (!fr.key) { put({ who: key }); ctx.S.fr = { ...fr, key, name }; ctx.save(); }
  return ask(c, { up: { name, adult: true, terms: 1, tz: ctx.tz(), mid: ctx.mid(), ...(C.code && !mine().ok ? { code: C.code } : {}) } }).then(a => { if (!a || !here(c)) return; return c.go ? c.go(c) : ctx.closePage(); });
}
// What is being typed stays, also when the page is drawn again.
function typed(e) { const c = cur(), t = e.target; if (!c || !t?.name || !c.el.contains(t)) return; c.d[{ code: 'text', own: 'own' }[t.name] ?? t.name] = t.value; if (t.name === 'own') { c.d.text = t.value; const p = c.el.querySelector('.sp'); if (p) p.textContent = ownSays(t.value); } tapped = Date.now(); }

// ---------- on home ----------
// One piece of news per open of the app, except Sunday's question. What happens once (who won, he's in, he stopped) comes before
// "Missed one", which stays all day; a poke, a tick or a clap waits. app.js puts it in Marco's queue and says what else is going on:
// gate = { cue (a habit's hour), miss (a miss line is due), back (the "You're back" day), met (has ticked something before) }
let session = null, one = null, answered = new Set();
export function item(gate = {}) {
  try {
    if (!ctx || !on() || gate.met === false) return null; if (session !== ctx.session()) { session = ctx.session(); one = null; answered = new Set(); }
    for (const it of asking(gate)) if (!answered.has(it.key) && (it.kind === 'sure' || !one || one === it.key)) return it; return null;
  } catch (e) { oops(e); return null; }
}
function* asking({ cue, miss, back }) {
  const day = today(), put2 = key => C.asked[key] === day; if (C.moved) { if (!cue && !miss && !back && !put2('moved')) yield { kind: 'moved', key: 'moved' }; return; } if (!C.st || !mine().ok) return; const all = races();
  for (const r of all.filter(asks)) if (!put2('sure:' + r.id) && (!cue || Date.parse(r.closing.close) - Date.now() < 2 * HOUR)) yield { kind: 'sure', key: 'sure:' + r.id, race: r };
  if (cue) return; const fresh = unread(), of = (kind, ok = () => true) => fresh.flatMap(n => { const r = n.kind === kind && all.find(it => it.id === n.race); return r && ok(n, r) ? [{ kind, key: kind + ':' + n.id, race: r, news: n.id, how: n.r }] : []; });
  yield* of('week'); for (const r of asksMe()) if (!put2('asked:' + r.id)) yield { kind: 'asked', key: 'asked:' + r.id, race: r }; yield* of('off', (n, r) => r.state === 'off'); yield* of('joined', (n, r) => r.state === 'on' && !r.past.length); for (const n of fresh.filter(befriended)) yield { kind: 'friends', key: 'friends:' + n.id, news: n.id, friend: n.friend, how: friends().find(f => f.id === n.friend).name || 'your friend' };
  if (miss || back) return; yield* of('poke', (n, r) => r.state === 'on' && String(n.at).slice(0, 10) >= addDays(day, -1));
  yield* of('did', (n, r) => n.day === day && r.state === 'on'); yield* of('cheer', (n, r) => r.state === 'on' && n.day >= addDays(day, -2));
}
const sayKind = kind => (kind === 'cheer' ? 'clap' : kind);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The question itself, ready to be put in, with the friend's Marco next to mine. Once it is on screen it is this open's news.
// day = that tap is a tick: mint, as on the page for two. Everything else of theirs is lavender.
export function itemHtml(it) {
  if (it.kind !== 'sure') one = it.key;
  try { const m = it.race ? look(it.race) : null, [t, s, main, side] = words(sayKind(it.kind), m, it.how), day = it.kind === 'sure' || (['poke', 'did'].includes(it.kind) && m?.main?.[0] === 'frtick'), b = (cls, v, tx) => (tx ? `<div class="${cls}" data-act="frhome" data-v="${v}" role="button">${esc(tx)}</div>` : ''); return { t: esc(stop(t)), s: esc(stop(s)), main: b(day ? 'pri did' : 'pri', 'main', main), side: b('lt', 'side', side) }; } catch (e) { oops(e); return { t: '', s: '', main: '', side: '' }; }
}
async function answer(it, yes) {
  answered.add(it.key); const r = it.race && raceOf(it.race.id), read = () => seen(n => n.id === it.news || (it.kind === 'poke' && n.kind === 'poke' && n.race === r?.id) || (it.kind === 'off' && n.kind === 'off' && kin(r?.id).includes(n.race)) || (it.kind === 'cheer' && n.kind === 'cheer' && them(raceOf(n.race))?.friend === them(r)?.friend));      // one clap of theirs covers all they saw that day
  if (it.kind === 'moved') { later('moved', today()); return yes ? void open('moved') : ctx.render(); }
  if (it.kind === 'friends') { read(); return yes && goFriend(it.friend) ? undefined : ctx.render(); }
  if (!r) { read(); return ctx.render(); }
  if (it.kind === 'asked') { if (yes) return void goAsked(r.id); later('asked:' + r.id, today()); return ctx.render(); }
  if (yes && it.kind === 'cheer') { read(); ctx.render(); return bell(nameIn(r)); }      // whoever likes a clap may want the next one on the phone: asked once, only if news is off
  if (yes && it.kind === 'week') return void goPair(r.id);      // the week's page first: what came after it ("Sam stopped.") is only read once it has been shown
  if (it.kind === 'sure') { sure(null, r.id, sunday(r, yes)).catch(oops); return ctx.render(); }
  if (yes && it.kind === 'joined' && them(r)?.friend && goFriend(them(r).friend)) return void read();      // its page says who's in, so it is read there
  read(); if (!yes || it.kind === 'cheer') return ctx.render(); if (['joined', 'off'].includes(it.kind)) return void goPair(r.id);
  const m = look(r); if (m.main?.[0] === 'frtick' && tick(r)) return ctx.render(); if (it.kind === 'did' && m.main?.[0] === 'frclap') { clapFor(r, m.main[2].day); return ctx.render(); } goPair(r.id);
}
const guard = (job, no) => { try { return on() && !C.moved && C.st ? job() : no; } catch (e) { oops(e); return no; } };
// Home's top right: the Marco of my only friend. '' = nobody yet, or several: the two people.
export const head = () => guard(() => { const all = people(); return all.length === 1 ? headFace({ f: faces(all[0].races.map(look)).him, name: all[0].name, n: count() }) : ''; }, '');
// New messages from all of them, on the sign.
export const count = () => guard(() => (chatOn() ? Math.min(99, friends().reduce((n, f) => n + chat.unread(f), 0)) : 0), 0), counted = () => (head() ? '' : badge(count()));
// Whoever wrote stands beside my Marco until the chat was opened: of several the newest. He is there when home opens; later he only comes in when nobody has
// touched the screen for 2 seconds, so he never stands under a finger. asks = Marco asks something himself: then only how many.
let inside = null, guestAt = 0, soonIn = 0;
export const guest = asks => guard(() => {
  const all = chatOn() ? friends().filter(f => chat.unread(f)).sort((a, b) => (b.last?.n ?? 0) - (a.last?.n ?? 0)) : []; let f = all[0]; const wait = 2000 - (Date.now() - touched);
  if (f && inside !== null && f.id !== inside && (pressed() || wait > 0)) { clearTimeout(soonIn); soonIn = setTimeout(() => { if (ctx.clear()) ctx.render(); }, Math.max(wait, 200) + 50); f = all.find(it => it.id === inside); }
  if ((f?.id ?? '') !== inside) { inside = f?.id ?? ''; guestAt = Date.now(); } if (!f) return '';
  return guestHtml({ id: f.id, f: faces(races().filter(r => them(r)?.friend === f.id).map(look)).him, name: f.name || 'Your friend', n: chat.unread(f), ...said(f.last, asks), asks });
}, '');
// The words over him, or a small picture and what it is for.
function said(m, asks) { if (!m || m.me || !m.photo) return { text: textOf(m).replace(/\b(https?:\/\/|www\.)\S+/gi, 'Link') }; if (!asks) photo.want(m.photo); return photo.isGone(m.photo) ? { text: '' } : { photo: true, src: photo.pic(m.photo)?.src, text: m.habit || 'Photo' }; }
// A tile on home: the letter of every friend who does it with me, and what stands under its name ('' = its own line stays).
// A break from the challenge this habit is in: 1 = this week, 0 = from Monday, null = none (the weekly-goal message stays quiet then).
export const breakOf = f => guard(() => { const id = racesOf(f).find(id => mine().rest?.[id]), r = id && raceOf(id); return r ? +!!r.people.find(p => p.me)?.out : null; }, null);      // the week that runs, also while last week still waits for its winner
export const tile = f => guard(() => tiles(racesOf(f).map(raceOf).filter(r => r?.state === 'on').map(look).sort((a, b) => (a.name < b.name ? -1 : 1))), null);
// Who does this habit with me? { name, days } or null. A question nobody answered yet counts too.
export const sharedWith = f => guard(() => { const id = racesOf(f)[0], r = id && raceOf(id); return r ? { name: palIn(r), days: r.habit.goal } : null; }, null);
export const visitorOf = it => guard(() => {
  if (!it || ['sure', 'off', 'moved'].includes(it.kind)) return ''; const p = person1(it.friend ?? them(raceOf(it.race?.id) ?? it.race)?.friend), f = ['cheer', 'friends', 'joined'].includes(it.kind) ? 'proud' : p ? faces(p.races.map(look)).him : 'calm'; return visitor({ f, name: p?.name ?? nameIn(it.race), n: wrote(p?.id).n });
}, '');
export const myName = () => guard(() => (mine().ok ? C.st.me.name : ''), '');
export function dot() { try { return on() && (!!C.moved || (!!C.code && inviting() && !full() && !(shutCode === C.code && people().length)) || asksMe().length > 0 || unread().some(n => ['week', 'off', 'joined', 'poke', 'did', 'cheer'].includes(n.kind)) || races().some(asks)); } catch (e) { oops(e); return false; } }

// ---------- start ----------
// hands: { S, update(fn), save, render, page, top, closePage, clear, today, session, mins, tz, mid, cant, mark, done, remove, wake, newHabit,
//   addHabit, home(friend, then), isNew, hi, hello, afterSheet, asked, backup { ok, own, find, ask }, desk, deskNow, pushOn, pushOk, askPush, blocked }
export function init(hands) {
  chat.init({ get C() { return C; }, get tried() { return tried; }, get lost() { return lost; }, get missed() { return missed; }, get cameAt() { return cameAt; }, talk: () => { tidyPages(); return pages.findLast(c => c.name === 'talk') ?? null; }, photos: () => photosOn(), runs: id => raceOf(id)?.state === 'on', came: () => { const c = cur(); if (!c || ['friend', 'talk', 'photo'].includes(c.name)) refresh(); }, large: (c, id) => open('photo', { f: c.f, d: { id } }), shut: () => ctx.closePage(), patch, leaving: id => C.acts.some(a => a.k === 'unsay' && a.msg === id), going: id => C.acts.some(a => a.k === 'unsay' && a.msg === id && !a.done), clap: id => C.acts.some(a => a.k === 'clapmsg' && a.msg === id), load, put, post, send, pull, cur, draw, may, auto, resting, today, uuid, oops, friend: id => friends().find(f => f.id === id), menu: (c, id) => open('msg', { f: c.f, d: { id, me: !!chat.find(c.f, id)?.me } }) });
  ctx = hands; load(); person(); lockScreen(); if (!codes()) return;
  addEventListener('pointerdown', () => { finger = touched = Date.now(); }, true); for (const it of ['pointerup', 'pointercancel']) addEventListener(it, lifted, true);
  addEventListener('popstate', () => { if (resume && !leaving && !ctx.top()) return settled(); if (!leaving) nowRead(); setTimeout(settled, 30); });      // a new habit for a friend: back there at once, home isn't seen in between
  addEventListener('storage', e => { if (e.key === BOX) { load(); refresh(); } });
  addEventListener('online', () => { returned('net'); if (!on() || document.hidden) return; if (may()) carryOn(); chat.retry(); if (lost || (plays() && unsent())) { if (auto()) send().catch(oops); } else pull(); }); addEventListener('offline', isDark);
  addEventListener('pageshow', e => { if (e.persisted) returned(); }); addEventListener('focus', () => returned('focus'));
  document.addEventListener('visibilitychange', () => { if (document.hidden && on()) { hid++; for (const [id, go] of hurry) if (!behind(id)) go().catch(oops); leave(); } if (document.hidden) { hidAt = Date.now(); badAt = 0; if (lost && navigator.onLine !== false) { lost = false; refresh(); } chat.away(); } else { inside = null; returned(); hear(true); } });
  document.addEventListener('input', typed);
  const vv = window.visualViewport, lift = () => document.documentElement.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px'); if (vv) for (const it of ['resize', 'scroll']) vv.addEventListener(it, lift);      // a sheet stands on the keyboard
}
