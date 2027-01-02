// Friends: up to seven friends, and up to three habits with each of them. This file remembers, sends and reacts; what counts is worked out in friends-rules.js, what
// it looks like in friends-ui.js, what it says in friends-words.js. app.js gives it its hands in init() and calls the exports.
//   S.fr (in the saved state, so in the backup): who I am for the server, the letters of the habits I share, which habit counts in
//     which challenge or group (one), and which of them has a break (rest).
//   C (localStorage solo-friends-1, on this phone only): the last answer, what counts per day, what I've already seen, the last messages (friends-chat.js).
//     acts = taps that show at once and are still on their way to the server; st = its answer with those on top, srv = that answer alone (see "at once").
// Only a habit that is shared leaves the phone: its name as it stands in the question to the friend, and as a letter which days it was done.
// Nothing about the others, not even that they exist. The key (S.fr.key) is never in a link, a log line or an answer.
// Nothing here may stop the habits: no answer, a wrong answer or a full phone only means "no news".
import { CLOUD, CONTACT, FN_FRIENDS, FRIENDS } from './config.js';
import { cut, hkind } from './habit.js';
import { address, place } from './install.js';
import { ui, tap, svg, IC, ownSays, SHEETS, foundHtml, addFoot, headFace, visitor, guest as guestHtml, badge } from './friends-ui.js';
import { okLook } from './looks.js';
import { okBadge } from './ranks.js';
import { picture } from './friends-share.js';
import { group as gsays, result, cardOf, GERR } from './friends-group.js';
import * as chat from './friends-chat.js';
import * as photo from './friends-photo.js'; import { keys } from './screen.js';
import * as order from './friends-order.js';
import { qr } from './qrcode.js';
import { undone, stop, codeText, pair, tiles, week, friend as says, talk as talkTop, dayLine, clock, cardLine, short, starts, perWeek, news as words, card as cardP, stopping, removing, and, invitation, share, sees, err, ERR, offline, UNHEARD, dayName, startDay, dated, hour, MOVIE, myInvite, turned as swapped, inFor, saidIt, keeps } from './friends-words.js';
import { HABITS, slotsFor, planOf, marksOf, keepOf, prevOf, scoreOf, weekPlan, countsFor, alike, cleanCode } from './friends-rules.js';

const BOX = 'solo-friends-1', MIN = 60_000, HOUR = 60 * MIN, NO_ANSWER = 15_000, SOON = 8000, LONG = 30_000, PALS = 7, MOST = 3, ALL = 9;       // PALS = friends; MOST = habits with one of them (and friends, on a server that knows no names yet); ALL = habits with all of them. SOON = an invite says "No connection" after that, and its call goes on till LONG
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
  C = { ...it, st: isState(it.st) ? readable(it.st) : null, marks: box(it.marks), asked: box(it.asked), cid: box(it.cid), inv: box(it.inv), ans: box(it.ans), read: Array.isArray(it.read) ? it.read : [], bye: box(it.bye), grp: box(it.grp), gbye: box(it.gbye), chat: box(it.chat), sends: Array.isArray(it.sends) ? it.sends : [], acts: isState(it.st) && Array.isArray(it.acts) ? it.acts.filter(a => a && text(a.id) && a.k in SHAPE) : [], srv: isState(it.srv) ? readable(it.srv) : undefined };      // ans = the Sunday I've answered for, per challenge; bye = stopped here, the server hears it later: { challenge: the week its sheet gave away, or 0 }. sends = my invites to be friends: { cid, code, tag, until, nth, sent (not there: nobody has seen it yet, 0: it never left, 1) }
}
// undefined takes a field out. A full phone: it stays in memory, and the next start asks the server again.
function put(patch) { load(); C = { ...C, ...patch }; try { const t = JSON.stringify(C); localStorage.setItem(BOX, t); raw = t; } catch {} }
const reKey = (id, f) => `re:${id}:${f ?? ''}`, reDone = (id, f) => C.asked[reKey(id, f)] === today();      // asked again today: once a day
const later = (key, v) => put({ asked: { ...C.asked, [key]: v } }), without = (o, key) => { const { [key]: _, ...rest } = o; return rest; };
// Everything that belongs to the person on this phone, thrown away. dev = the phone itself.
function wipe() {
  photo.clear();
  const { dev, on, code, nth } = C; C = {}; put({ dev, on, code, nth, st: null, marks: {}, asked: {}, cid: {}, inv: {}, ans: {}, read: [], bye: {}, grp: {}, gbye: {}, chat: {}, sends: [], acts: [], who: ctx.S.fr?.key }); return lockScreen();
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
const groupOk = g => text(g.id) && text(g.habit?.name) && g.habit.goal >= 1 && g.habit.goal <= 7 && isDay(g.start) && isDay(g.week) && (g.slot == null || text(g.slot)) && (g.prize == null || text(g.prize)) && (g.treat == null || (isDay(g.treat.week) && [g.treat.by, g.treat.to].every(l => Array.isArray(l) && l.length && l.every(num)))) && (g.last == null || (isDay(g.last.week) && each(g.last.people, p => num(p.n) && num(p.done) && daysOk(p.days)))) && (g.together == null || num(g.together)) && each(g.people, p => num(p.n) && text(p.name) && ['in', 'asked'].includes(p.state) && daysOk(p.days)) && g.people.filter(p => p.me === true).length === 1;
const fine = (l, ok) => l.filter(it => { try { return ok(it); } catch { return false; } }), readable = s => ({ ...s, races: fine(s.races, raceOk), ...(Array.isArray(s.groups) ? { groups: fine(s.groups, groupOk) } : {}), ...(Array.isArray(s.requests) ? { requests: fine(s.requests, r => text(r.id) && text(r.name) && typeof r.mine === 'boolean') } : {}) });

// ---------- which habits are shared ----------
let picked = null;                                         // a habit on its way into a challenge: it has its letter before the answer is here
const LIVE = ['open', 'on'], runs = r => LIVE.includes(r.state) && !r.declined, liveIds = () => (C.st ? C.st.races.filter(r => runs(r) && !(r.id in C.bye)).map(r => r.id) : Object.keys(mine().one ?? {}));
const racesOf = f => { const live = liveIds(); return Object.entries(mine().one ?? {}).filter(([id, own]) => own === f?.id && live.includes(id)).map(([id]) => id); };
// The groups I'm in. st.groups: a list; null = the server knows none; not there = nobody has asked yet (an older app wrote that answer). Without a list the ones I knew stay (C.grp: { group: [habit, break] }):
// an older app on the same storage drops them from S.fr, and with v: 2 a letter that isn't sent is a break.
// C.gbye: left with its habit, the server hears it later.
const inG = () => (Array.isArray(C.st?.groups) ? C.st.groups.filter(g => !g.asked && !(g.id in (C.gbye ?? {}))) : []), gids = () => (Array.isArray(C.st?.groups) ? inG().map(g => g.id) : Object.keys(C.grp ?? {}).filter(id => !(id in (C.gbye ?? {}))));
const groupsOf = f => { const live = gids(); return Object.entries(mine().one ?? {}).filter(([id, own]) => own === f?.id && live.includes(id)).map(([id]) => id); }, linksOf = f => [...new Set([...racesOf(f), ...groupsOf(f)])];
const ENDS = ['cancel', 'gleave'], held = f => C.acts.some(a => !a.done && ENDS.includes(a.k) && mine().one?.[a.race] === f.id), shares = f => f.id === picked || linksOf(f).length > 0 || held(f), onBreak = f => linksOf(f).some(id => mine().rest?.[id]), away = f => !f || !!f.paused || onBreak(f);      // a break counts for everybody I share that habit with
const habitOf = r => habits().find(f => f.id === mine().one?.[r.id]) ?? null, habitBy = id => habits().find(f => f.id === id && !f.check && !f.paused) ?? null;
// Something you do, at any time of the day: "by 11 PM" and "don't" have no moment a friend could answer.
const plain = f => !f.check && !f.paused && hkind(f) === 'do', room = () => habits().filter(f => !f.check).length < HABITS, others = () => { const k = habits().filter(f => !f.check && !f.paused).map(hkind), w = ['no', 'by'].filter(x => k.includes(x)); return w.length ? w : null; };
const sentPlan = () => parse(C.sent).plan;
const letters = (more = []) => slotsFor([...habits().filter(shares), ...more], mine().slots, keepOf({ marks: C.marks, st: C.st, one: mine().one, slots: mine().slots, plan: sentPlan() }));
const planNow = (slots, more = []) => planOf([...habits().filter(f => shares(f) && !onBreak(f)), ...more], slots);
// Its name as the friend reads it: 18 letters, never through the middle of a word.
function shortName(f) { const name = f.name.replace(/\s+/g, ' ').trim(); if ([...name].length <= 18) return name; const t = cut(name, 18); return (name[t.length] === ' ' ? t : t.replace(/\s+\S*$/, '')).trim(); }

// The letters something still hangs on: my open and running challenges and their last week. The days of any other never leave the phone.
// One that ended here without a connection still counts till the server hears it: what I did up to then decides what it was worth.
const inGame = () => C.st && new Set([...C.st.races.filter(r => runs(r) && !r.asked).flatMap(r => [r.slot, mine().slots?.[mine().one?.[r.id]], ...[...(r.slots ?? []), ...(r.closing?.slots ?? [])].map(p => p[0])]), ...inG().map(g => g.slot), ...gids().map(id => mine().slots?.[mine().one?.[id]]), picked && mine().slots?.[picked]].filter(Boolean));
// Inside save(), before it is written: my letters and what counts are always as new as my ticks. Only the sending waits.
export function keep() {
  try {
    if (!ctx || !on()) return; person(); const fr = ctx.S.fr; if (!fr?.key) return;
    const live = [...liveIds(), ...gids(), ...C.acts.filter(a => !a.done && ENDS.includes(a.k)).map(a => a.race)], only = o => Object.fromEntries(Object.entries(o ?? {}).filter(([id]) => live.includes(id))), one = only(fr.one), rest = only(fr.rest);
    for (const r of C.st?.races ?? []) if (live.includes(r.id) && r.slot && !one[r.id]) { const id = Object.keys(fr.slots ?? {}).find(k => fr.slots[k] === r.slot); if (id) one[r.id] = id; }      // closed before it was noted
    for (const id of gids()) if (!one[id]) { const g = inG().find(it => it.id === id), was = C.grp[id], own = habits().some(f => f.id === was?.[0]) ? was[0] : Object.keys(fr.slots ?? {}).find(k => fr.slots[k] === g?.slot); if (own) { one[id] = own; const both = liveIds().filter(r => one[r] === own); if (was?.[1] && (!both.length || both.some(r => rest[r]))) rest[id] = was[1]; } }      // an older app dropped it. A break it ended in a challenge is over here too
    if (Array.isArray(C.st?.groups)) { const grp = Object.fromEntries(gids().filter(id => one[id]).map(id => [id, [one[id], rest[id] || 0]])); if (JSON.stringify(grp) !== JSON.stringify(C.grp)) put({ grp }); }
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
// The same for a group: my own days from my own ticks, and on a Monday everybody begins anew. What counts begins with the day the server says (since).
const monday = day => addDays(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
function localG(g) {
  if (g.asked) return g; const day = today(), now = monday(day), week = now > g.week ? now : g.week, f = habitOf(g), letter = mine().slots?.[f?.id] ?? g.slot, known = { ...C.st.mine, ...C.marks }, anew = week !== g.week;
  return { ...g, week, nudged: !!g.nudged && C.day === day, people: g.people.map(p => { const had = anew ? NONE : p.days ?? NONE; if (p.state !== 'in') return p; const it = { ...p, ...(p.me ? { look: myLook() } : {}), rank: p.me ? ctx.rank() : rankOf(p.friend), days: had, clapped: p.clapped && C.day === day, nudge: !!p.nudge && C.day === day }; if (!p.me) return it;
    return { ...it, rest: f ? away(f) : p.rest, days: [...had].map((k, i) => { const d = addDays(week, i); return !p.since || d < p.since ? '0' : known[d] == null ? k : known[d].includes(letter) ? '1' : '0'; }).join('') }; }) };
}
// A habit for two that a friend has joined goes on as a group from that Monday on. Both are in the state till then: the pages show the two, and from the Monday on the group, with the two only while
// their last week isn't over and settled.
const coming = g => !!g?.pair && g.start > today() && (C.st?.races ?? []).some(r => r.id === g.pair && !(r.id in C.bye)), turned = r => !!r?.into && !r.owed && !r.closing && !called(r.id) && (C.st?.groups ?? []).some(g => g.id === r.into && g.start <= today() && !(g.id in C.gbye)), plus = () => C.st?.can.plus === true;
const groups = () => (Array.isArray(C.st?.groups) ? C.st.groups : []).filter(g => !(g.id in C.gbye)).map(localG), groupOf = id => groups().find(g => g.id === id) ?? null, asksG = () => groups().filter(g => g.asked && (!g.offer || g.offer === 'kept')), ideas = () => groups().flatMap(g => { const p = !g.asked && g.people.find(p => p.offer); return p ? [{ g, p }] : []; }), withG = pair => groups().filter(g => !g.asked && g.people.some(p => p.friend === pair && p.state === 'in'));
// What we wear: mine is what this phone says, a friend's comes with the state.
const myLook = () => (okLook(ctx.S.look) ? ctx.S.look : null), lookOf = id => (id && friends().find(f => f.id === id)?.look) || null;
const rankOf = id => { const b = id && friends().find(f => f.id === id)?.rank; return okBadge(b) ? b : null; };      // their badge: only a friend's, never of somebody I only share a group with
// The result of last week that this phone hasn't shown yet (Monday's page), and whether home may still say that it is there.
const fresh7 = g => { const l = g && !g.asked && g.last; return l && l.week === addDays(g.week, -7) && C.crown?.[g.id] !== l.week && l.people.some(p => p.n === g.people.find(q => q.me).n) ? result(g) : null; }, tells7 = g => !!fresh7(g)?.made && C.asked['crown:' + g.id] !== g.last.week;
function lookG(g) { const f = habitOf(g), day = today(); return Object.assign({ icon: f?.icon }, gsays(g, day, { early: early(), can: !!f && !f.paused && !ctx.S.days[day]?.done?.[f.id] && !ctx.cant(f, day) && !ctx.shut?.(f), off: lost })); }
// What a friend did in our groups today, for their line in the list, and their face when that is all we share.
// Nobody is late in the morning: a face only turns yellow from 6 PM on (2026-12-30, Ori: "I just woke up"). After midnight it still is that evening, until the new day begins.
const early = () => ctx.mins() < 18 * 60;
function inGroups(pair) { const all = withG(pair).map(g => { const m = lookG(g); return { m, p: m.people.find(p => p.friend === pair) }; }), fs = all.map(it => it.p.f); return { group: all.length > 0, did: all.filter(it => it.p.today).map(it => it.m.habit), f: ['proud', 'worried', 'zz'].find(f => fs.includes(f)) ?? 'calm' }; }
// Whoever's app can show a group. Three groups for each: the ones that ask me count too.
const eligible = () => friends().filter(f => f.groups), roomG = () => C.st?.can.groups === true && friends().length > 1 && groups().length < 6;      // eligible = whose app knows groups. The way in stands there from two friends on; with fewer than two of those a tap says who has to update
const RANK = { on: 0, open: 1, off: 2, done: 2 };
const races = () => (C.st?.races ?? []).filter(r => !r.asked && !(r.id in C.bye)).map(local).sort((a, b) => RANK[a.state] - RANK[b.state]), raceOf = id => { const r = id in C.bye ? null : C.st?.races.find(it => it.id === id); return r ? local(r) : null; };
const them = r => r?.people.find(p => !p.me) ?? null, asksMe = () => (C.st?.races ?? []).filter(r => r.asked && r.state === 'open' && !(r.id in C.bye));
// Everybody there is: my friends with what we share, and whoever isn't one any more while something with them is still open (ex = that habit).
const friends = () => C.st?.friends ?? [];
// A habit that is over leaves the pages once its own page was open, unless something is still owed or last week isn't called yet. Five cards at most: what still
// counts comes first, the rest when there is room.
const done = r => r.state === 'off' && !r.owed && !r.waits && !!C.asked['over:' + r.id], open5 = r => runs(r) || !!r.owed || !!r.waits, shown = p => { const all = p.races.filter(r => !done(r) && !turned(r)); return all.length < 6 ? all : all.sort((a, b) => open5(b) - open5(a)).filter((r, i) => i < 5 || open5(r)); }, readOver = id => { if (raceOf(id)?.state === 'off') kin(id).filter(it => it === id || !called(it)).forEach(it => later('over:' + it, 1)); };
// Somebody who removed me ended all of it in one go: that is one card and one line on home, not one for each habit.
const ex = r => r.state === 'off' && !r.owed && !r.waits && !friends().some(f => f.id === them(r)?.friend), kin = id => { const r = raceOf(id); return r && ex(r) ? [id, ...races().filter(it => it.id !== id && ex(it) && them(it)?.name === them(r)?.name).map(it => it.id)] : [id]; };
function people() {
  const all = races(), asks = asksMe();
  return [...friends().map(f => ({ id: f.id, name: f.name || 'Your friend', races: all.filter(r => them(r)?.friend === f.id), asks: asks.filter(r => them(r)?.friend === f.id) })),
    ...all.filter(r => them(r) && !done(r) && !friends().some(f => f.id === them(r).friend) && (!ex(r) || all.find(it => ex(it) && !done(it) && them(it)?.name === them(r).name) === r)).map(r => ({ id: 'x:' + r.id, ex: r, name: them(r).name || 'Your friend', races: [r], asks: [] }))];
}
const person1 = id => people().find(p => p.id === id) ?? null, live = p => p.races.filter(runs), most = () => (names3() ? PALS : MOST), full = () => friends().length >= most(), fullSays = () => (names3() ? ERR.friends : 'Three friends is the most.');
// Friends by name. false = a server from before: then an invite is the only way, as it was. Without an answer yet the new way counts. st.requests: a list, or null = the server knows none, as with groups.
const names3 = () => !C.st || C.st.can.names === true, reqs = () => C.st?.requests ?? [], reqsIn = () => reqs().filter(r => !r.mine);
// Room for one more habit with this friend? Also what they have just asked me for takes a place.
const roomWith = p => live(p).length + p.asks.length < MOST && races().filter(runs).length < ALL;
// My habits that fit: any I do, except what the two of us have already.
const fitting = p => habits().filter(f => plain(f) && !racesOf(f).some(id => p?.races.some(r => r.id === id)) && !p?.races.some(r => runs(r) && countsFor(r.habit.name, [{ ...f, name: shortName(f) }])));
// The invites that wait for a yes: to be friends, and those to a habit from before friends came first.
const invites = () => [...C.sends.filter(e => e.sent !== undefined && Date.parse(e.until) > Date.now()).map(e => ({ id: 'c:' + e.cid, till: e.until, sent: !!e.sent, e })), ...races().filter(r => r.state === 'open' && !them(r)).map(r => ({ id: 'r:' + r.id, till: C.inv[r.id]?.until ?? r.until, sent: !!C.asked['sent:' + r.id], r }))];
// In the list: where friends are added by name or with my own link, one that was made and never sent is no second way for the same thing (Ori, 2026-12-29).
const listed = () => (names3() || C.st?.can.link === true ? invites().filter(it => it.sent) : invites());
const roomToInvite = () => friends().length + invites().length < most();
// The last day is over for sure without asking: my habit is ticked or has a No, or has all its days already.
function known(r) { const c = r.closing, f = habitOf(r), D = ctx.S.days[c.to]; return !f || !!f.paused || !!D?.done?.[f.id] || !!D?.no?.[f.id] || !!ctx.cant(f, c.to) || rowIn(r).done >= r.habit.goal; }
const rowIn = r => r.closing?.people.find(p => p.n === r.people.find(q => q.me).n), closes = r => r.state === 'on' && !!r.closing && r.closing.to < today() && Date.parse(r.closing.close) > Date.now() && !r.closing.people.some(p => p.out) && !!rowIn(r), unsaid = r => closes(r) && !rowIn(r).sure;
const asks = r => unsaid(r) && !known(r);
// The newest day I've said "that's all" for: tapped, or known. The server takes one date for all my challenges, so one that still asks holds it back.
// A group doesn't ask, but its week waits for my late tick in the same way: true = nothing more can come for last Sunday, false = it still can. One answer for each group whose
// last week isn't called yet and counts me: in since its Monday, and not on a break that began before it was over his way (solo-friends, breaks).
function sundays(to) {
  const from = addDays(to, -6), all = { ...C.st?.mine, ...C.marks }, D = ctx.S.days[to];
  return inG().filter(g => { const me = g.people.find(p => p.me), rest = mine().rest?.[g.id]; return g.on && (g.closing || g.week <= from) && g.last?.week !== from && me.since && me.since <= from && !(rest && (!isDay(rest) || rest <= from)); }).map(g => {
    const f = habitOf(g), letter = mine().slots?.[f?.id] ?? g.slot, since = g.people.find(p => p.me).since; if (!f || f.paused || D?.done?.[f.id] || D?.no?.[f.id] || ctx.cant(f, to) || racesOf(f).some(id => C.ans[id] >= to)) return true;
    return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(from, i)).filter(d => d >= since && all[d]?.includes(letter)).length >= g.habit.goal; });
}
function sureDay() {
  const all = races().filter(closes), sun = addDays(monday(today()), -1), too = sundays(sun); let last = C.sure ?? ''; for (const day of [...new Set([...all.map(r => r.closing.to), ...(too.length ? [sun] : [])])].sort()) { if (all.some(r => r.closing.to === day && asks(r)) || (day === sun && too.includes(false))) break; if (day > last) last = day; }
  return last && last < today() && last >= addDays(today(), -8) ? last : null;
}
const inviting = () => C.st?.can.invites !== false;         // new invitations can be switched off on the server
// What page, tile and home say about it: always this one answer.
function look(r) {
  const f = habitOf(r), day = today(), dressed = m => { m.icon = f?.icon; if (m.me) m.me.look = myLook(); if (m.him) m.him.look = lookOf(them(r)?.friend); return m; };
  return dressed(pair(r, day, { early: early(), can: !!f && !f.paused && !ctx.S.days[day]?.done?.[f.id] && !ctx.cant(f, day) && !ctx.shut?.(f), paused: away(f), off: lost, ask: asks(r), friend: friends().some(it => it.id === them(r)?.friend), spicy: !!ctx.spicy?.() }));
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
const WORDS = new Set(['who', 'moved', 'stop', 'gone', 'mine', 'full', 'late', 'small', 'many', 'name', 'words', 'age', 'busy', 'two', 'money', 'twice', 'asked', 'limit', 'down', 'bad', 'out', 'closed', 'old', 'taken']);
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
function setLost(yes) { if (!yes) badAt = 0; if (yes === lost) return; lost = yes; if (!yes || ['friend', 'pair', 'group', 'stop', 'talk'].includes(cur()?.name)) setTimeout(refresh, 0); if (yes) setTimeout(() => chat.listen(true), 0); }      // the page for two says so, and what wasn't sent goes out
function isDark() { if (document.hidden || navigator.onLine !== false) return; if (dark()) setLost(true); else setTimeout(isDark, WAKES + 50 - (Date.now() - cameAt)); }
const inLine = (job, first = false) => new Promise((ok, no) => { const it = { job, ok, no, first }, i = first ? line.findIndex(q => !q.first) : -1; if (i < 0) line.push(it); else line.splice(i, 0, it); nextCall(); });
async function nextCall() { if (calling || !line.length) return; calling = true; await null; const it = line.shift(); try { it.ok(await it.job()); } catch (e) { it.no(e); } calling = false; nextCall(); }
// v: 7 = what v: 6 says, and "I know another treat with the yes". v: 6 = what v: 5 says, and "I know a friend more in a habit that runs, and nudges in a group". v: 5 = what v: 4 says, and "I know ranks". v: 4 = what v: 3 says, and "I know own links, a treat in a group and its messages". v: 3 = what v: 2 says, and "I know names and requests". v: 2 = "I know all my groups": then a letter that isn't sent is a break, and an empty day is a day taken back. So only once an answer has told me of them; the first question (up), coming
// back to this phone (take) and everything about names send none of it, so they may always ask (BLANK). And not
// while a group has no habit here (an older app lost the link too, mend() looks for one).
// anew = what to send when it goes out again (a sync always says what is true by then). single = nobody waits for it, or it is asked again soon anyway: one try. It may be a question: does somebody still wait? cut = the app went to the back meanwhile: that says nothing about the connection.
// An answer to v: 1 says nothing about groups and names: what I knew of them stays.
const BLANK = ['up', 'take', 'gleave', 'find', 'request', 'reply', 'unrequest', 'peek', 'renew'];
const withOld = s => (C.st?.groups === undefined ? s : { ...s, races: s.races.map(r => { const o = C.st.races.find(q => q.id === r.id); return o && 'into' in o ? { ...r, invites: o.invites, add: o.add, adding: o.adding, into: o.into, was: o.was } : r; }), groups: C.st.groups, requests: C.st.requests, me: { ...s.me, found: C.st.me.found, account: C.st.me.account, code: C.st.me.code }, can: { ...s.can, ...Object.fromEntries(['groups', 'names', 'link', 'treats', 'talk', 'ranks', 'plus', 'swap'].filter(k => k in C.st.can).map(k => [k, C.st.can[k]])) }, friends: s.friends.map(f => { const o = C.st.friends.find(o => o.id === f.id); return { ...f, groups: !!o?.groups, treats: !!o?.treats, rank: o?.rank ?? null }; }) });
async function post(body, { keepalive = false, said, wait = NO_ANSWER, before, anew, single } = {}) {
  person(); const key = mine().key, alone = () => (typeof single === 'function' ? single() : single); let a = null, nth = 0, tries = 0, since = 0, v = 1;      // since = badAt for this call alone
  for (;; tries++) {
    const it = { hid, stop: new AbortController(), slow: wait > LONG }, at = Date.now(), t = setTimeout(() => { it.late = !it.slow; it.stop.abort(); }, wait <= NO_ANSWER && at - cameAt < PATIENT ? 4000 : wait); a = null; nth = Math.max((C.nth || 0) + 1, at); put({ nth, dev: C.dev ?? uuid() }); flights.add(it); v = BLANK.some(k => k in body) || (C.st?.groups !== undefined && !Object.keys(C.gbye).length && gids().every(id => mine().slots?.[mine().one?.[id]] || body.gmake || body.ganswer?.group === id)) ? 7 : 1;      // right after coming back a line from before may swallow it: not 15 seconds
    try { a = await (await fetch(FN_FRIENDS, { method: 'POST', keepalive, signal: it.stop.signal, headers: { apikey: CLOUD.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(key ? { me: key } : {}), dev: C.dev, v, nth, ...body }) })).json(); } catch {} finally { clearTimeout(t); flights.delete(it); }
    if (a && typeof a === 'object' && (a.ok || a.error !== undefined)) { okAt = Date.now(); setLost(false); if (missed) { missed = false; setTimeout(chat.retry, 0); } break; } a = null; missed = true; const cut = document.hidden || hid !== it.hid || !!it.cut, now = Date.now(); if (cut) since = 0;
    if (!cut) { if (!cur()) { badAt = 0; if (dark()) setLost(true); break; } if (!badAt || at - badTill > GAP) badAt = it.late && !alone() ? Math.max(at, cameAt, okAt) : now; badTill = now; since ||= it.late || it.slow && now - at >= wait ? at : now;
      if (lost || dark() || (now - badAt >= PATIENT && (tries || it.late || alone()))) { setLost(true); break; } if (now - since >= PATIENT) { missed = false; break; } if (alone()) break; }      // the others get through, only this one doesn't: the next answer to them is no reason to send it again
    if (!document.hidden && !(cut && !tries)) await nap(Math.min(2500, 500 * 2.5 ** tries, Math.max(250, since ? PATIENT - (now - since) : PATIENT))); if (document.hidden || mine().key !== key) return { a: {}, word: 'net', nth, cut: true }; if (!cut && alone()) break; if (anew) [body, { said }] = anew();
  }
  if (!a || mine().key !== key) return { a: {}, word: 'net', nth };                           // no net, not a real answer, or another person by now
  const word = a.error === undefined ? null : WORDS.has(a.error) ? a.error : 'net', state = !word && isState(a.state);
  try { if (word) refused(word); else if (state) before?.(a), accept(readable(v > 1 ? { ...a.state, groups: a.state.groups ?? null, requests: a.state.requests ?? null } : withOld(a.state)), nth, said); } catch (e) { oops(e); return { a: {}, word: 'net', nth }; }      // a page must never stay dimmed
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
const notReq = id => s => (s.requests ? { ...s, requests: s.requests.filter(r => r.id !== id) } : s);
const inGroup = (id, f) => s => (s.groups ? { ...s, groups: s.groups.map(g => (g.id === id ? f(g) : g)) } : s);
const notGroup = id => s => (s.groups ? { ...s, groups: s.groups.filter(g => g.id !== id) } : s);
const SHAPE = {
  cancel: a => notRace(r => r.id === a.race),                                               // also when his yes comes in meanwhile: it is being ended
  no: a => notRace(r => r.id === a.race && r.asked), away: a => notRace(r => r.id === a.race), uninvite: () => s => ({ ...s, ...(s.codes ? { codes: [] } : {}) }),
  clap: a => inSeat(a, p => (p.cheers.some(q => q.n === a.me && q.day === a.day) ? p : { ...p, cheers: [...p.cheers, { day: a.day, n: a.me, r: 'clap' }] })), poke: a => inSeat(a, p => ({ ...p, poked: true })), gpoke: a => inGroup(a.race, g => ({ ...g, nudged: true })),
  open: a => s => inGroup(a.race, g => ({ ...g, invites: true }))(inRace(a.race, r => ({ ...r, invites: true }))(s)),
  gadd: a => (a.g ? inGroup(a.race, g => (g.people.some(p => p.friend === a.f) ? g : { ...g, people: [...g.people, { n: Math.max(...g.people.map(p => p.n)) + 1, me: false, name: a.name, friend: a.f, state: 'asked', since: null, days: null, rest: false, asleep: false, away: false, clapped: false, nudge: false }] })) : inRace(a.race, r => (r.adding?.some(p => p.friend === a.f) ? r : { ...r, adding: [...(r.adding ?? []), { name: a.name, friend: a.f, mine: true, until: null }] }))),
  got: a => s => notRace(r => r.id === a.race && a.last)(inRace(a.race, r => ((r.past.at(-1)?.week ?? 0) > a.week ? r : { ...r, owed: null }))(s)),
  mute: a => s => ({ ...s, friends: s.friends.map(f => (f.id === a.f ? { ...f, muted: a.on } : f)) }), push: () => s => ({ ...s, me: { ...s.me, push: true } }),
  again: a => inRace(a.race, r => ({ ...r, declined: false, ...(r.wish === undefined ? {} : { wish: a.make.start ?? null }), slot: a.make.slot, people: r.people.map(p => (p.me ? p : { ...p, state: 'asked' })) })), unsay: same, clapmsg: same, reask: same,
  rno: a => notReq(a.race), unrequest: a => notReq(a.race),      // race = the request
  gsettle: a => inGroup(a.race, g => (g.treat?.week === a.week ? { ...g, treat: null, ...(g.last?.treat ? { last: { ...g.last, treat: null } } : {}) } : g)),
  gmute: a => inGroup(a.race, g => ({ ...g, muted: a.on })),
  gno: a => notGroup(a.race), gleave: a => notGroup(a.race), gclap: a => s => (s.groups ? { ...s, groups: s.groups.map(g => (g.id !== a.race ? g : { ...g, people: g.people.map(p => (p.days?.[gap(g.week, a.day)] === '1' ? { ...p, clapped: true } : p)) })) } : s),      // race = the group
};
const BODY = {
  cancel: a => ({ leave: { race: a.race, lose: 0 } }), no: a => ({ answer: { race: a.race, yes: false } }), away: a => ({ leave: { race: a.race, gone: true } }), uninvite: () => ({ uninvite: {} }),      // lose 0: somebody may have said yes a moment ago
  clap: a => ({ cheer: { race: a.race, n: a.n, day: a.day, r: 'clap' } }), poke: a => ({ poke: { race: a.race, n: a.n } }), gpoke: a => ({ gpoke: { group: a.race } }), reask: a => ({ reask: { [a.g ? 'group' : 'race']: a.race, ...(a.f ? { friend: a.f } : {}) } }), open: a => ({ open: { [a.g ? 'group' : 'race']: a.race } }), gadd: a => ({ gadd: { [a.g ? 'group' : 'race']: a.race, friends: [a.f] } }), got: a => ({ got: { race: a.race, week: a.week } }), mute: a => ({ mute: { friend: a.f, on: a.on } }),
  push: () => telling({ push: true, phone: ctx.S.secret })[0], again: a => ({ make: a.make }), unsay: a => ({ unsay: a.g ? { group: a.f, id: a.msg } : a.msg }), clapmsg: a => ({ clapmsg: { ...(a.g ? { group: a.f } : {}), id: a.msg, on: true } }), gmute: a => ({ mute: { group: a.race, on: a.on } }),
  gsettle: a => ({ gsettle: { group: a.race, week: a.week } }),
  rno: a => ({ reply: { id: a.race, yes: false } }), unrequest: a => ({ unrequest: { id: a.race } }), gno: a => ({ ganswer: { group: a.race, yes: false } }), gleave: a => ({ gleave: { group: a.race } }), gclap: a => ({ gclap: { group: a.race, day: a.day } }),
};
const BARE = new Set(['uninvite', 'poke', 'unsay', 'clapmsg']), GONE = new Set(['cancel', 'no', 'away', 'unsay', 'gno', 'gleave', 'rno', 'unrequest', 'gsettle']);      // BARE = their answer brings no state. GONE = when the server doesn't know it any more, that is what I wanted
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
  const next = (good ? DONE : BACK)[a.k]?.(a, r, word); if (good && !BARE.has(a.k)) ctx.save(); if (word === 'gone' || word === 'late' || (word && ['gpoke', 'gadd', 'open'].includes(a.k) && word !== 'net')) send().catch(oops);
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
  reask(a) { put({ asked: without(C.asked, reKey(a.race, a.f)) }); },
  got(a) { const c = cur(); if (c?.paid === a.race) swap(c, 'pair', { race: a.race }); },
  again(a, r, word) {      // they asked me for the same one a moment ago: that question is the one to answer
    if (word !== 'net') uncid(a); if (!['asked', 'twice'].includes(word)) return; send().then(() => { const c = cur(), q = word === 'asked' && person1(a.f)?.asks.find(it => countsFor(a.make.habit.name, [{ name: it.habit.name }])); if (q && ['friend', 'talk'].includes(c?.name) && c.f === a.f) goAsked(q.id); else refresh(); }).catch(oops); return false;
  },
};
// What was left when the app was closed. A nudge is for the day it was tapped.
function carryOn() { load(); const old = C.acts.filter(a => ['poke', 'gpoke', 'gclap', 'reask'].includes(a.k) && !a.done && a.made !== today()); if (old.length) waitsNow(C.acts.filter(a => !old.includes(a))); for (const a of C.acts) if (!a.done) carry(a.id).catch(oops); }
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
  if (['who', 'out'].includes(word)) photo.clear(); if (word === 'who') { ctx.update(state => { const fr = state.fr; if (fr) { delete fr.ok; delete fr.one; delete fr.rest; } }); put({ st: null, sent: undefined, marks: {}, sure: undefined, inv: {}, chat: {}, sends: [], on: 1, out: undefined, moved: undefined }); lockScreen(); const c = cur(); if (c) swap(c, 'lost', { d: { head: 'Friends starts fresh.', line: 'Your habits are all here.', main: ['frdone', 'OK'] } }); else refresh(); }      // the key stays; a new start only by hand. Also for whoever was let back in, or left Friends on his other phone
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
  const acts = C.acts.filter(a => !(a.done && nth > a.done)), now = shaped(st, acts), anew = !C.st || !!C.moved, before = JSON.stringify(C.st), has = new Set(st.news.map(n => n.id)), ids = new Set([...st.races, ...(st.groups ?? [])].map(r => r.id)), own = o => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k)));
  const stays = (id, b) => (b?.g ? !st.groups || st.groups.some(g => g.id === id) : st.friends.some(f => f.id === id));      // the messages with whoever is still here
  const tags = st.codes && new Set(st.codes.map(it => it.tag)), out = e => (tags && nth > e.nth && !tags.has(e.tag)) || Date.parse(e.until) <= Date.now(), sends = C.sends.filter(e => !out(e));
  const nobody = C.st?.races.some(r => r.state === 'open' && r.people.length < 2 && !ids.has(r.id) && Date.parse(C.inv[r.id]?.until ?? r.until) <= Date.now()) || C.sends.some(e => e.sent && Date.parse(e.until) <= Date.now());      // seven days, and nobody took it
  for (const id of Object.keys(C.chat ?? {})) if (!stays(id, C.chat[id])) chat.clear(id);
  put({ st: now, srv: acts.length ? st : undefined, acts, used: nth, at: Date.now(), day: today(), rest: undefined, moved: undefined, out: undefined, ...(nobody ? { nobody: 1 } : {}), ...(said ? { sent: said, sure: [parse(said).sure, C.sure].filter(Boolean).sort().at(-1) } : {}), read: C.read.filter(id => has.has(id)), sends, chat: Object.fromEntries(Object.entries(C.chat ?? {}).filter(([id, b]) => stays(id, b))), inv: own(C.inv), ans: own(C.ans), bye: own(C.bye), ...(st.groups ? { gbye: own(C.gbye) } : {}),
    asked: Object.fromEntries(Object.entries(C.asked).filter(([k]) => !k.includes(':') || ids.has(k.split(':')[1]))) });
  ctx.update(state => { const fr = state.fr; if (!fr) return; fr.ok = 1; if (st.me.name) fr.name = st.me.name; if (anew) learn([...st.races, ...inG().map(g => ({ ...g, state: 'on' }))]); keep(); });
  if (st.can.invites !== false && shutDay !== utc()) shutCode = '';                         // it answers again: the invitation comes first again
  if (JSON.stringify(now) !== before) refresh();
  sync();                                                                                   // the answer may have changed what counts
}

// Everything the server needs from me. As text it says whether anything is new since the last time.
function news() {
  const fr = mine(), sure = sureDay(), open = (C.st?.races ?? []).filter(r => runs(r) && !r.asked && fr.slots?.[fr.one?.[r.id]]), pushes = C.st?.can.push && ctx.pushOn();      // one switch for all of it, in Settings (Ori, 2026-12-28)
 
  const desk = ctx.deskNow(), there = desk ? Object.fromEntries(habits().filter(f => shares(f) && fr.slots?.[f.id] && Number.isInteger(f.mid) && f.mid >= 0).slice(0, 8).map(f => [fr.slots[f.id], f.mid])) : {};      // what is ticked on my desk Marco counts too
  const plan = (Object.keys(C.bye).length && sentPlan()) || planNow(fr.slots ?? {});                     // a deleted habit mustn't look like a break before the server hears that it's over
  return { tz: ctx.tz(), mid: ctx.mid(), ...(C.st?.can.looks === true ? { look: myLook() } : {}), ...(C.st?.can.ranks === true ? { rank: ctx.rank() } : {}), plan, days: C.marks, one: Object.fromEntries([...open.map(r => r.id), ...gids().filter(id => fr.slots?.[fr.one?.[id]])].map(id => [id, fr.slots[fr.one[id]]])), ...(sure ? { sure } : {}), ...(pushes ? { push: true, phone: ctx.S.secret } : {}), ...(Object.keys(there).length ? { desk: { phone: desk, slots: there } } : {}) };
}
// Is something of the week that is awaited (or of this one) still only on this phone?
function toSend(r) { const had = parse(C.sent), now = news(), w = r.closing ?? { from: r.start, to: r.end }, in7 = days => JSON.stringify(Object.entries(days ?? {}).filter(([d, s]) => s && d >= w.from && d <= w.to).sort()); return (r.closing && (now.sure ?? '') > (had.sure ?? '')) || in7(now.days) !== in7(had.days); }
const unsent = () => JSON.stringify(news()) !== C.sent, plays = () => (C.st?.races ?? []).some(r => runs(r) && !r.asked) || gids().length > 0 || (!!C.st?.can.push && !C.st.me.push && ctx.pushOn());      // or he switched notifications on, and Friends doesn't know yet
const resting = () => C.rest > Date.now() && C.rest <= Date.now() + HOUR, may = () => on() && !!mine().key && !!mine().ok && !C.moved;
const auto = () => may() && !C.out && !resting() && C.quiet !== utc();                               // calls nobody tapped for
const telling = (more = {}) => { const it = news(); return [{ sync: { ...it, ...(C.read.length ? { seen: C.read.slice(0, 100) } : {}), ...more } }, { said: JSON.stringify(it) }]; };
// Nobody has asked for my groups yet: a new version of the app, or an older one wrote the last answer. My name again changes nothing and brings them. Answers what went wrong, if then nothing else will get through either.
// The same while a group of mine has no habit here (his list is full): then only this brings the others' days. Three times a minute at most.
let askedWho = 0, toldIn = null;
// Signed in to an account: Friends hears it with my name (tok), so that I may have my account's name and am found by it. Signed out: that too, once. in = null: nobody can tell right now.
const linkDue = () => !!C.st && names3() && ctx.signedIn() !== null && ctx.signedIn() !== !!C.st.me.account && toldIn !== ctx.signedIn();
// Is the switch on? Not known (a backup was put back): left out, and the server leaves it as it was.
async function tok() { const yes = ctx.signedIn(); if (C.st && !names3()) return {}; toldIn = yes; if (!yes) return yes === false && C.st?.me.account ? { tok: null } : {}; if (C.st?.me.account) return {}; try { const t = await Promise.race([ctx.token(), new Promise(ok => setTimeout(ok, 5000))]); return t ? { tok: t, ...(C.st ? { found: !!C.st.me.found } : {}) } : {}; } catch { return {}; } }
const unlinked = () => gids().some(id => !mine().slots?.[mine().one?.[id]]) && Math.abs(Date.now() - askedWho) >= MIN / 3;
async function whoAmI(single) { askedWho = Date.now(); const name = C.st?.me.name || mine().name; if (!name) return null; const r = await post({ up: { name, tz: ctx.tz(), mid: ctx.mid(), ...await tok() } }, { single }); if (r.word === 'age') { refused('who'); return { ...r, word: 'who' }; } if (!r.word && !r.state) r.word = 'net'; return r.word && !['name', 'bad', 'taken'].includes(r.word) ? told(r) : null; }
// A waiting one is always sent with what is true when its turn comes.
const send = (first = false) => (due ??= inLine(async () => { due = null; if (!may()) return { a: {}, word: 'net' }; tried = Date.now(); if (C.st?.groups === undefined || unlinked() || linkDue()) { const r = await whoAmI(!first); if (r) return r; mend(); } const [body, o] = telling(); return told(await post(body, { ...o, anew: telling })); }, first));
function told(r) { if (r.word === 'limit') put({ quiet: utc() }); else if (!r.word && r.state) { mend(); Object.keys(C.bye).forEach(farewell); Object.keys(C.gbye).forEach(leftG); } return r; }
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
const leftG = id => call({ gleave: { group: id } }).then(({ word }) => { if (word && word !== 'gone') return; put({ gbye: without(C.gbye, id) }); refresh(); }).catch(oops);
const farewell = id => call({ leave: { race: id, lose: C.bye[id] } }).then(({ word }) => { if (word && word !== 'gone') return; put({ bye: without(C.bye, id) }); refresh(); }).catch(oops);
// "I'm in" got through and its answer didn't: I'm in, but nobody noted with which habit. The one I chose, else mine with that name, else it is added.
function mend() {
  for (const r of C.st?.races ?? []) {
    if (!r.slot || r.asked || r.id in C.bye || !runs(r) || mine().one?.[r.id] || ctx.isNew()) continue;
    const w = C.asked.with, chose = C.asked['with:' + r.id] ?? (w?.habit === r.habit.name && w.by === them(r)?.name ? w.id : null);
    const f = habits().find(it => it.id === chose && plain(it)) ?? mineLike(r.habit.name, it => !racesOf(it).some(id => them(raceOf(id))?.friend === them(r)?.friend)); if (!f && !room()) continue;
    took(r.id, f ? { f, slot: r.slot } : { f: ctx.newHabit(r.habit.name, r.habit.goal < 7 ? { goal: r.habit.goal } : {}), slot: r.slot, add: true }); learn([r]); ctx.save(); refresh();
  }
  for (const g of inG()) {
    if (!g.slot || mine().one?.[g.id] || ctx.isNew()) continue; const w = C.asked.gwith, chose = C.asked['with:' + g.id] ?? (w?.habit === g.habit.name ? w.id : null), f = habits().find(it => it.id === chose && plain(it)) ?? sameIn(g) ?? mineLike(g.habit.name); if (!f && !room()) continue;
    const it = f ?? ctx.newHabit(g.habit.name, g.habit.goal < 7 ? { goal: g.habit.goal } : {}), has = mine().slots ?? {}; took(g.id, { f: it, slot: has[it.id] ?? (Object.values(has).includes(g.slot) ? letters([it])[it.id] : g.slot), add: !f }); learn([{ ...g, state: 'on' }]); ctx.save(); refresh();      // his letter goes along with the next sync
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
  if (!now && ago(C.at) < MIN && !(C.st && (C.st.groups === undefined || C.st.requests === undefined))) return void sync(); if (!now && ago(tried) < MIN / 3) return;
  const first = chat.heard(); if (first) first.then(() => send()).catch(oops); else send().catch(oops);
}
// While a Friends page is open: every minute for 5 minutes after a tap, then every 5 minutes for an hour.
let tapped = 0, beat = 0;
function watch() {
  clearInterval(beat); beat = setInterval(() => { if (!cur()) { clearInterval(beat); return; } if (!document.hidden) stale(); const idle = Date.now() - tapped, ago = Date.now() - Math.max(C.at || 0, tried) + 5e3; if (!document.hidden && auto() && ago > (idle < 5 * MIN + 5e3 && cur().name !== 'talk' ? MIN : 5 * MIN) && idle < HOUR + 5 * MIN) send().catch(oops); }, MIN);
}

// Somebody waits for an answer in front of the open page: a light question every 5 seconds for a minute after the page opened, a touch or something new, then every 15 for 20 minutes. None in the pocket. Only when
// its answer changes is it worth a sync. The first one always is: it may have changed before anybody looked. A group's page asks too, for what they write: then the
// messages are fetched at once, and the scores after them, at most twice a minute (owed): one change can be a photo and its tick, or a message taken back.
let ears = 0, since = 0, glanced, owed = false, slow = false;      // slow = the next question is one of the later ones, or there is none any more: a touch brings it forward
const pal1 = c => (c?.name === 'pair' && chatOn() && friends().find(f => f.id === them(raceOf(c.race))?.friend)) || null, reads = c => (c?.name === 'group' ? talks(groupOf(c.group)) : !!pal1(c)), box1 = c => c.group ?? pal1(c)?.id, hopes = c => !!c && (c.name === 'friends' ? !!c.d.id : c.name === 'group' ? !reads(c) || groupOf(c.group).people.some(p => p.state !== 'in') : c.name === 'add' ? !!c.d.hit?.sent || !!myLink() : c.name === 'invite' ? c.d.at === 'sent' : c.name === 'reqs' ? true : c.name === 'list' ? true : c.name === 'friend' && !!person1(c.f)?.races.some(r => r.state === 'open' && !r.declined));
function hear(anew) {
  if (cur()?.name === 'talk') return chat.listen(anew); if (cur()?.name === 'list' && chatOn()) setTimeout(() => { if (cur()?.name === 'list') for (const f of friends().filter(f => chat.unread(f)).slice(0, 2)) chat.near(f.id); }, 0); if (reads(cur())) setTimeout(() => { const c = cur(); if (reads(c)) chat.near(box1(c))?.then(() => { if (c.name === 'pair' && here(c)) refresh(); }); }, 0); const asks = () => hopes(cur()) || reads(cur());
  if (anew) { since = Date.now(); glanced = undefined; clearTimeout(ears); ears = 0; } if (ears || document.hidden || !auto() || !asks()) return; const run = Date.now() - Math.max(since, touched); slow = run >= MIN; if (run > 20 * MIN) return;
  ears = setTimeout(async () => { const it = ears; try { if (!document.hidden && asks() && auto()) { if (reads(cur()) && C.v !== undefined) await chat.beat(box1(cur())); const { a, word } = await post({ glance: 1 }); if (word === 'limit') { if (ears === it) ears = 0; return; } const c = cur(); if (!word && a.v !== (hopes(c) ? glanced : C.v)) since = Date.now(); if (!word && reads(c)) chat.resend(box1(c)); if (!word && hopes(c)) { if (a.v !== glanced) { glanced = a.v; await send(); } } else if (!word && reads(c)) { if (a.v !== C.v) { put({ v: a.v }); const any = await chat.peek(box1(c)); if (any === null) put({ v: undefined }); else if (c.group && !any) { owed = false; await send(); } else owed = true; } if (owed && Date.now() - tried > MIN / 2) { owed = false; await send(); } } } } catch (e) { oops(e); } if (ears !== it) return; ears = 0; hear(); }, anew ? 400 : run < MIN ? 5000 : 15_000);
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
// A quick second tap must never hit a button that has just become another one ("Done today" turns into "Nudge Sam"): for a moment the
// bottom row takes no taps. The same on a page or a sheet that has just come up, and on what a closed one leaves behind, home too.
const doing = c => c.el.querySelector('.bd-foot .go')?.dataset.act ?? '';
function hush(c, ms) { const el = c.el; clearTimeout(el.hushed); el.classList.add('hush'); el.hushed = setTimeout(() => el.classList.remove('hush'), ms); }
const QUICK = new Set(['plus', 'invite', 'friends', 'asked', 'talk', 'check', 'photo']), headline = c => c.el.querySelector('.du h2')?.textContent;      // on these the buttons say something new because of the tap itself: 300 ms is enough
function draw(c) {
  if (!c || c !== cur()) return; if (c.name === 'talk' && c.el.querySelector('.tk')) { let v; try { v = view(c); } catch (e) { return oops(e); } if (!v.gone) { c.day = today(); return chat.paint(c, v); } }
  if (c.name === 'add' && c.el.querySelector('.fd-r')) { const v = view(c); c.day = today(); c.el.querySelector('.fd-r').innerHTML = foundHtml(v); c.el.querySelector('.bd-foot').innerHTML = addFoot(v); return hear(); }      // never the field: the cursor stays where it is
  const was = doing(c), t = headline(c), glow = c.el.querySelector('.wash'), down = c.el.querySelector('.roll')?.scrollTop, seats = () => (c.name === 'list' ? [...c.el.querySelectorAll('.frd1')].map(f => f.dataset.id).join() : ''), sat = seats(); ctx.page(html(c), '', false); if (sat && sat !== seats()) hush(c, 400); if (down) c.el.querySelector('.du-m').scrollTop = down; c.fresh = null; if (doing(c) !== was) hush(c, QUICK.has(c.name) ? 300 : 900);
  if (t != null && headline(c) !== t) { c.el.classList.add('chg'); setTimeout(() => c.el?.classList.remove('chg'), 200); }      // new words fade in, and so does the glow behind them
  const now = c.el.querySelector('.wash'); if (glow && now && glow.getAttribute('style') !== now.getAttribute('style')) { now.before(glow); now.classList.add('glow'); setTimeout(() => glow.remove(), 400); }
  if (c.name === 'talk' && c.el.querySelector('.tk')) { chat.dress(c); return draw(c); } hear();
}
// A page left open over midnight still shows yesterday. Answers whether it did.
function stale() { const c = cur(); if (!c?.day || c.day === today() || typing(c)) return false; c.undo = c.fresh = null; refresh(); return true; }
function open(name, o = {}) {
  const c = { ...o, name, d: o.d ?? {} }, was = document.activeElement; if (name !== 'plus') was?.blur?.(); ctx.page(html(c), SHEETS.has(name) ? 'pg shp' : name === 'talk' ? 'pg now tkp' : o.now ? 'pg now' : 'pg'); c.el = ctx.top(); c.el.classList.add('up'); setTimeout(() => c.el.classList.remove('up'), 300); pages.push(c); hush(c, QUICK.has(name) ? 300 : 450); watch(); hear(true); if (['name', 'own', 'paste'].includes(name) || (name === 'add' && !myLink())) c.el.querySelector('input')?.focus({ preventScroll: true }); if (name === 'talk' && c.el.querySelector('.tk')) { chat.dress(c); draw(c); } if (name === 'plus') chat.menu(c, under(c)); return c;
}
// The same layer shows another page.
function swap(c, name, o = {}) { const i = pages.indexOf(c); if (i < 0) return null; const it = { ...o, name, d: o.d ?? {}, el: c.el }; pages[i] = it; it.el.classList.toggle('shp', SHEETS.has(name)); it.el.classList.toggle('tkp', name === 'talk'); if (it === cur()) draw(it); else it.el.innerHTML = html(it); return it; }
// Something new came in: the page on top, or home. Not under somebody's fingers (typing), nor while a finger is down: what it is on
// would be gone before it counts as a tap.
let finger = 0, waits = false, touched = 0;                // touched = the last time a finger was on the screen
const pressed = () => order.moving() || finger > 0 && Math.abs(Date.now() - finger) < 1e4;
const lifted = () => setTimeout(() => { finger = 0; touched = Date.now(); if (waits) refresh(); }, 80);            // the tap itself comes right after the finger
const fingerUp = async () => { while (pressed()) await new Promise(ok => setTimeout(ok, 40)); };      // the same for the answer to a tap: he may be closing that sheet right now
function refresh() { if (pressed()) { waits = true; return; } waits = false; withNow(); const c = cur(); if (c) { if ((typing(c) && c.name !== 'add') || c.name === 'plus') return; if (c.name === 'talk' && c.group && C.st && (C.st.can.talk !== true || !groupOf(c.group))) return void toWeek(c); if (c.name === 'talk' && !c.group && C.st && !chatOn()) return void toWeek(c); if (c.name === 'friend' && chatOn() && friends().some(f => f.id === c.f)) return void goTalk(c.f, c); if (c.name === 'pair' && called(c.race)) return void showWeek(c); if (c.name === 'group' && fresh7(groupOf(c.group))) return void showG(c); if (c.name === 'friends' && (arrived(c) || filled(c))) return; if (c.name === 'habit' && wasSent(c)) return; if (c.name === 'gasked' && !c.busy && groupOf(c.group)?.asked === false) return void goGroup(c.group, c); readHere(c); draw(c); } else if (ctx.clear()) ctx.render(); }
// What comes in while their page is open is read right there, so home needn't say it again.
function readHere(c) {
  if (c.name === 'group' && !document.hidden) seen(n => n.group === c.group);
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
  if (leaving) return; tidyOver(); chat.tune(); const c = cur(), had = emptied; if (c) { resume = null; hush(c, ['talk', 'friend', 'list'].includes(c.name) ? 300 : 900); const p = c.name === 'friend' && person1(c.f); if (p && !p.ex) { c.back = Date.now(); tellsOn(c, p, false); const seen = () => { if (cur() !== c || leaving) return; if (document.hidden) return void document.addEventListener('visibilitychange', () => { c.back = Date.now(); setTimeout(seen, 1000); }, { once: true }); c.back = 0; tellsOn(c, person1(c.f) ?? p); refresh(); }; setTimeout(seen, 1000); } if (['friend', 'list'].includes(c.name)) hear(true); return void refresh(); } if (!had || !ctx.clear()) return; emptied = false;
  const r = resume; resume = null; if (r && habits().length > r.had) { const f = habits().at(-1), fits = fitting(person1(r.f)).includes(f), d = fits ? { ...r.d, habit: f.id, goal: weekPlan(f) } : r.d; if (r.f && chatOn()) goTalk(r.f); else if (r.f) open('friend', { f: r.f, now: 1 }); else open('list', { now: 1 }); return void open(r.f ? 'habit' : 'gmake', { f: r.f, now: 1, d, status: fits ? '' : plain(f) ? ERR.twice : 'Only habits you do can be shared.' }); } hush({ el: document.getElementById('app') }, 700); ctx.render(); if (ctx.isNew()) ctx.hello();
}

// A week without a page of its own (away, a break) is no news: somebody who comes back after three weeks reads how it stands, not an old result.
const hasPage = id => { const r = raceOf(id), w = r?.past.at(-1); return !!w && !['away', 'break'].includes(week(r, w).kind); };
const befriended = n => n.kind === 'joined' && !n.race && !n.group && friends().some(f => f.id === n.friend), unread = () => { const ids = new Set([...races(), ...asksMe(), ...groups()].map(r => r.id)); return (C.st?.news ?? []).filter(n => (befriended(n) || ids.has(n.group ?? n.race)) && !C.read.includes(n.id) && (n.kind !== 'week' || hasPage(n.race))); }, called = id => unread().find(n => n.kind === 'week' && n.race === id);
const seen = ok => { const ids = unread().filter(ok).map(n => n.id); if (ids.length) put({ read: [...C.read, ...ids] }); return ids.length; };
const nameIn = r => r?.people.find(p => !p.me)?.name || 'Your friend', palIn = r => r?.people.find(p => !p.me)?.name || 'your friend';      // pal = inside a sentence
const works = till => { if (!till) return 'Works for 7 days.'; const d = new Date(till); return `Works till ${d.toLocaleDateString('en-CA') === today() ? hour(till) : dayName(d.toLocaleDateString('en-CA'))}.`; };
function view(c) {
  const d = c.d, r = c.race ? raceOf(c.race) : null, v = { busy: !!c.busy, doing: c.busy ? c.hot : '', why: c.hotv, status: c.status || (resting() ? ERR.stop : ''), sure: c.sureOf != null, again: c.sureOf ?? '', pic: !!c.pic, look: { me: myLook(), him: lookOf(c.group ? null : c.f ?? d.friend ?? them(r)?.friend) } }, p = c.f && !c.group ? person1(c.f) : null;
  if (c.name === 'asked') return askedView(c, v, r);
  if (c.f && !c.group && !p) return { gone: true, head: 'You’re not friends now.', line: 'Your habits are all here.', main: ['frdone', 'OK'] };
  if (c.race && !r) return { gone: true, head: 'This one is over.', line: 'Your habit stays yours.', main: ['frback', 'OK'] };
  const g = c.group ? groupOf(c.group) : null, m = r && look(r), name = m?.name; if (c.group && !g) return { gone: true, head: 'This one is over.', line: 'Your habit stays yours.', main: ['frback', 'OK'] };
  switch (c.name) {
    // nobody yet, or an invite that waits
    case 'friends': {
      const it = d.id && invites().find(w => w.id === d.id), byName = on() && names3(), paste = byName ? [] : [['frpaste', 'Paste invite']], seat = it ? 'Your friend' : 'A friend', head = d.add ? 'Add a friend' : 'Friends';
      if (it) return { ...v, head, seat, menu: true, code: d.hold && codeText(d.hold), title: it.sent ? 'Waiting for a yes.' : 'Your invite is ready.', line: works(it.till), main: ['frshare', it.sent ? 'Send again' : 'Send invite', { id: it.id }], links: full() ? [] : !byName ? paste : inviting() ? [['fradder', 'Add a friend']] : [] };
      if (!codes()) return { ...v, head, seat, status: '', title: 'Not right now.', line: ERR.stop, main: ['frdone', 'OK'], links: [] };
      if (byName) return { ...v, head, seat, title: 'Do habits together', line: inviting() ? 'They only see the habits you share.' : ERR.closed, main: inviting() ? ['fradder', 'Add a friend'] : ['frback', 'OK'], links: [] };
      const can = on() && inviting() && roomToInvite(); return { ...v, head, seat, title: full() ? fullSays() : 'Do habits together', line: 'They only see the habits you share.', main: can ? ['frinvite', 'Invite a friend'] : full() ? ['frback', 'OK'] : ['frpaste', 'Paste invite'], links: can ? paste : [] };
    }
    case 'invite': if (d.at === 'sent' && friends().some(f => f.id === d.req)) { Object.assign(d, { at: 'in', friend: d.req }); seen(n => befriended(n) && n.friend === d.req); } return { ...v, name: d.by ?? '', ...INVITE[d.at]?.(d) };
    case 'list': {
      // The faces: my friends. The cards: every habit we do together, with one or with several, what waits for me first. A friend with nothing yet has a way to the first habit (two of them at most, the others from their messages).
      const all = people(), pals = order.inOrder(all.filter(it => !it.ex).map(it => { const gr = inGroups(it.id); return { id: it.id, name: it.name, look: lookOf(it.id), rank: rankOf(it.id), f: gr.group && !playing(it).length ? gr.f : faces(shown(it).map(rich)).him, n: wrote(it.id).n ?? 0, chat: chatOn(), bare: !gr.group && !shown(it).length && !it.asks.length && !groups().some(g => g.people.some(q => q.friend === it.id)) }; }), mine().ord);
      const cards = [...groups().filter(g => !coming(g) || chat.unread(seatG(g))).map(g => cardOf({ ...lookG(g), wrote: talks(g) ? wroteIn(g) : null })), ...asksMe().map(r => ({ id: r.id, act: 'frsee', at: 0, habit: r.habit.name, right: 'See it', hot: true, note: r.was === 'kept' ? keeps(nameIn(r), r.prize).replace(/\.$/, '') : r.was ? `${nameIn(r)} has another idea` : `${nameIn(r)} asked you` })), ...all.flatMap(shown).map(r => cardP(rich(r)))].sort((a, b) => a.at - b.at);
      const waits = [...reqs().filter(r => r.mine).map(r => ({ id: r.id, name: r.name, req: true })), ...listed().map(it => ({ id: it.id, name: it.sent ? 'Invite sent' : 'Invite ready', say: works(it.till).replace(/^Works (.)|\.$/g, (_, l) => l?.toUpperCase() ?? ''), wait: it.sent ? 'Resend' : 'Send' }))];
      const can = inviting() && (names3() ? !full() : roomToInvite()), gs = C.st?.can.groups === true; return { ...v, reqs: reqsIn(), pals, cards, none: pals.filter(it => it.bare).slice(0, 2), waits, two: can && gs && roomG(), main: !can ? null : gs ? ['fradder', 'Add a friend'] : ['frinvite', 'Invite a friend'], links: roomG() ? [['frgnew', 'Do a habit together']] : full() ? [['', fullSays()]] : !names3() ? [['frpaste', 'Paste invite']] : inviting() ? [] : [['', ERR.closed]] };
    }
    // by name: the field and what was found, the requests when there is more than one, and the question whether I can be found
    case 'add': { const w = d.hit, id = w && (w.friend ?? (friends().some(f => f.id === w.req) ? w.req : null)); return { ...v, text: d.who ?? '', at: d.at, hit: w && { ...w, friend: id }, invite: inviting() && roomToInvite(), mine: mineCard() }; }
    case 'mycode': return { ...v, code: codeText(C.st?.me.code) };
    case 'reqs': return { ...v, reqs: reqsIn() };
    case 'findable': return { ...v, name: C.st?.me.name ?? mine().name };
    case 'talk': {
      if (g) { const q = lookG(g); return { ...v, status: v.status || (lost ? 'No connection.' : chat.stuck(g.id)), name: g.habit.name, plus: photosOn() ? ['frcam'] : [], seats: q.people.filter(it => it.state === 'in').sort((a, b) => !!b.me - !!a.me || a.n - b.n).map(it => ({ n: it.n, f: it.f, look: it.look, name: short(it.name) })), now: nowIn(g, q) }; }
      const ms = shown(p).map(rich), gs = boardG(p.id);
      return { ...v, status: v.status || (lost ? 'No connection.' : chat.stuck(p.id)), name: p.name, plus: extras(p), f: gs.length && !playing(p).length ? { me: gs[0].f, him: inGroups(p.id).f } : faces(ms), board: [...board(ms), ...gs].slice(0, 5), owes: owes(ms), ...talkTop(p.name, ms, p.asks[0], gs.length > 0) };
    }
    case 'plus': return { it: d.it };
    case 'update': return { ...v, who: d.names.length > 3 ? `${d.names.length} friends` : and(d.names), many: d.names.length > 1 };
    case 'msg': { const it = chat.find(c.f, d.id), at = it && new Date(it.at); return { ...v, name: g ? g.people.find(q => q.n === it?.by)?.name || 'Somebody' : p.name, clap: !!g && !!it && !it.me && !it.my && (it.text != null || !!it.photo), me: d.me, out: it?.out, text: it?.text, pic: !!it && it.text == null, ...(it ? { when: `${dayLine(at.toLocaleDateString('en-CA'), new Date().toLocaleDateString('en-CA'))}, ${clock(it.at)}` } : { when: ERR.gone, none: true }) }; }
    case 'photo': { const it = chat.large(c.f, d.id); return it ? { ...v, ...it, name: g ? it.by : p.name, status: v.status || (it.no === 'net' ? 'No connection.' : it.no ? err(it.no) : '') } : { gone: true, head: 'This photo is gone.', line: 'Photos stay 7 days.', main: ['frback', 'OK'] }; }
    case 'check': if (d.all) { const to = photoTo(habitBy(d.all)); return to.length || !photosOn() ? { ...v, ...d.pic, name: toWhom(to), from: d.from, for: [] } : { gone: true, head: 'This one is over.', line: 'Your habit stays yours.', main: ['frback', 'OK'] }; } else { const all = g ? (habitOf(g) ? [{ id: g.id, habit: g.habit }] : []) : shotFor(p), on = all.some(q => q.id === (d.at ?? (g ? g.id : ''))) ? d.at ?? g.id : ''; return { ...v, ...d.pic, name: g ? g.habit.name : p.name, from: d.from, for: [...all.map(q => ({ id: q.id, name: q.habit.name, on: q.id === on })), { id: '', name: 'Just a photo', on: !on }] }; }
    case 'friend': {
      const ms = shown(p).map(rich), w = says(p.name, ms, { ask: p.asks[0], joined: ms.find(q => q.id === c.joined) }), cards = ms.map(q => { const l = cardLine(q, p.name), s = score(q); return { id: q.id, name: q.habit, icon: q.icon, act: q.kind === 'open' ? 'fraskit' : 'frhabit', done: q.done, k: q.k, me: q.me.n, him: q.him.n, score: s, rows: s ? [q.me.days, q.him.days] : null, line: l?.[0] ?? '', fresh: !!l?.[1] }; });
      const none = !cards.length && !p.asks.length;
      return { ...v, ranks: { me: ctx.rank(), him: rankOf(p.id) }, status: v.status || (lost ? 'No connection.' : ''), ...w, name: p.name, f: w.glad ? { me: 'proud', him: 'proud' } : faces(ms), cards, plus: cards.length > 0 && roomWith(p), main: none ? ['fradd', 'Pick a habit'] : null };
    }
    case 'habit': {
      const all = fitting(p); if (d.habit === undefined) { const f = (d.like && mineLike(d.like, it => all.includes(it))) || all[0]; d.habit = f?.id; d.goal = f && !d.like ? weekPlan(f) : d.goal ?? 3; delete d.like; }      // only at first: what I chose is never changed for another one
      return { ...v, name: p.name, goal: d.goal, prize: d.prize, ...(anyDay() ? startRow(d, mineAt()) : {}), ...invRow(d), room: room(), habits: all.map(it => ({ id: it.id, name: shortName(it), on: it.id === d.habit })) };
    }
    // a habit with several of them
    case 'gmake': {
      const pals = eligible(), all = fitting(null); d.with ??= pals.map(f => f.id); if (d.habit === undefined) { d.habit = all[0]?.id; d.goal = all[0] ? weekPlan(all[0]) : 3; }
      return { ...v, with: pals.map(f => ({ id: f.id, name: f.name || 'Your friend', on: d.with.includes(f.id), f: friendFace(f.id), look: f.look })), goal: d.goal, start: mondayName(startOf(d, mineAt())), treats: C.st?.can.treats === true, prize: d.prize, ...invRow(d), room: room(), habits: all.map(it => ({ id: it.id, name: shortName(it), on: it.id === d.habit })) };
    }
    case 'gasked': { if (g.offer && g.offer !== 'kept') return { ...v, sent: true, title: saidIt(g.offer), line: `Now ${g.by || 'your friend'} decides.`, main: ['frback', 'OK'] }; const swap = canSwap() && g.swap === true, want = swap ? wanted(d, g) : undefined, q = lookG(g), pick = (d.all = choices(g.habit)).find(it => it.key === d.at); return { ...v, title: q.title, line: g.offer === 'kept' ? keeps(g.by || 'Your friend', g.prize) : q.line, goal: q.goal, start: mondayName(g.start), swap, prize: want === undefined ? q.prize : want, none: !d.all.length, counts: pick ? { name: pick.name, add: pick.add } : { name: 'Choose' }, main: !d.all.length ? ['frback', 'OK'] : ['frgjoin', !pick ? 'Choose a habit' : want === undefined ? 'I’m in' : inFor(want)] }; }
    case 'group': {
      const q = lookG(g), idea = canSwap() && !g.asked && q.people.find(p => p.offer); if (idea) return { ...v, turn: { ...swapped(idea.offer, g.prize), line: `${idea.name} is in for ${g.habit.name}.`, goal: g.habit.goal, start: mondayName(g.start), look: lookOf(idea.friend) } };
      for (const p of q.people) if (p.state === 'asked' && p.friend) p.re = reDone(g.id, p.friend) ? 2 : 1;
      const f = habitOf(g), y = addDays(today(), -1), since = g.people.find(it => it.me).since, fix = !f || ['rest', 'none', 'wait'].includes(q.kind) || !since ? [] : [y, today()].filter(day => day >= since && day >= g.week && (ctx.S.days[day]?.done?.[f.id] || !ctx.cant(f, day))).map(day => gap(g.week, day));
      if (q.all && !c.play && !fresh7(g) && C.all?.[g.id] !== today() && !document.hidden) { c.play = Date.now(); put({ all: { ...C.all, [g.id]: today() } }); }
      picToo(q, f);
      return { ...v, tell: chatOn() && (canSwap() ? 2 : 1), play: q.all ? goneBy(c) : 0, status: v.status || (lost && !(c.undoTill > Date.now()) ? 'No connection. Your ticks still count.' : talks(g) ? chat.unsent(g.id) : ''), m: q, pics: talks(g) && photosOn() ? chat.picDays(g.id, g.week) : {}, photos: talks(g) && photosOn() ? chat.photosOf(g.id).map(x => ({ ...x, name: short(g.people.find(it => it.n === x.by)?.name ?? '') || 'Somebody' })) : [], bar: talks(g) ? { ...barOf(seatG(g)), who: short(g.people.find(it => it.n === (g.said?.by ?? -1))?.name ?? '') } : null, fix, fresh: c.fresh, links: c.undo != null && fix.includes(c.undo) && q.people.find(it => it.me).days[c.undo] === '1' ? [['frday', 'Undo', { k: c.undo }]] : [] };
    }
    case 'addm': return { ...v, name: d.name, sent: d.sent || !!sentTo(d.name) };
    case 'result': { return { ...v, play: goneBy(c), m: result(g, d.last) ?? { habit: g.habit.name, goal: g.habit.goal, people: [], title: 'New week.' } }; }
    case 'gadd': {
      const f = d.habit ? habitBy(d.habit) : null; if (!f && !g && !r) return { gone: true, head: 'This one is over.', line: 'Your habit stays yours.', main: ['frback', 'OK'] };
      const inn = f ? [] : g ? g.people.filter(q => q.state === 'in').map(q => q.friend) : [them(r)?.friend], out = f ? [] : (g ? g.people.filter(q => q.state === 'asked') : r.adding ?? []).map(q => q.friend);
      return { ...v, ask: !!f, habit: f ? shortName(f) : (g ?? r).habit.name, line: f ? 'Who do you want to ask?' : g && !(g.on && g.start <= today()) ? 'They start with you.' : 'They start next Monday.', can: !!f || !!(g ?? r).add, fresh: inviting() && !full(), list: friends().filter(q => !inn.includes(q.id) && (!f || couldAsk(f, q.id))).map(q => ({ id: q.id, name: q.name || 'Your friend', f: friendFace(q.id), look: q.look, asked: out.includes(q.id) })) };
    }
    case 'gdots': return { ...v, add: !!g.add, opens: plus() && g.host && g.invites === false, habit: g.habit.name, talk: C.st?.can.talk === true && g.on, news: C.st?.can.push && ctx.pushOn() ? !g.muted : false };
    case 'habits': return { some: others(), full: !room(), habits: fitting(p).map(it => ({ id: it.id, name: shortName(it), on: it.id === d.habit })) };
    case 'name': return { ...v, name: d.name, find: names3(), found: d.found ?? !!C.st?.me.found, adult: !!d.adult, first: !mine().ok, button: d.button ?? 'Save' };
    case 'days': return { goal: d.goal, all: d.all };
    case 'stakes': return { prize: d.prize, group: d.group };
    case 'own': return { ...v, text: d.text, group: d.group };
    case 'paste': return { ...v, text: d.text ?? '' };
    case 'waits': if (d.req) return { ...v, who: d.pal, over: !reqs().some(r => r.id === d.req) }; else { const it = invites().find(w => w.id === d.id); return { ...v, till: it?.e && invites().filter(w => w.e).length > 1 ? 'Cancel ends your other one too.' : works(it?.till) }; }
    case 'askit': return { ...v, pal: name, habit: m.habit, no: m.declined, re: reDone(r.id), ...(m.declined && anyDay() ? startRow(d, mineAt(r.wish)) : {}) };
    case 'counts': return { pal: d.pal, some: others(), habit: d.habit, list: d.all.map(it => ({ ...it, at: it.key, on: it.key === d.at })) };
    case 'starts': { if (d.it.wish !== undefined) return dayPage(d); const all = mondays(d.it); return { list: all.map(day => ({ day, name: mondayName(day), on: day === (all.includes(d.start) ? d.start : all[0]) })) }; }
    case 'pair': {
      const A = r.people.find(p => p.me), B = r.people.find(p => !p.me), f = habitOf(r), y = addDays(today(), -1), at = (p, o) => (p?.cheers ?? []).filter(it => it.n === o?.n).map(it => gap(m.from, it.day));
      const fix = m.kind === 'off' || !f || m.me.out ? [] : [y, today()].filter(day => day >= m.from && gap(m.from, day) < 7 && (m.kind !== 'warm' || day === today()) && (ctx.S.days[day]?.done?.[f.id] || !ctx.cant(f, day))).map(day => gap(m.from, day));
      const next = r.into && groupOf(r.into), more = next && coming(next) ? next.people.filter(p => !p.me && p.state === 'in' && p.friend !== B?.friend).map(p => short(p.name)) : [], into = !more.length ? '' : `${more.length > 1 ? `${more.length} friends join` : `${more[0]} joins`} on ${startDay(next.start, today())}`;
      const links = { off: (r.owed || r.waits) && c.sureOf === 'fraway' ? [['fraway', m.gives ? `Tap again. You give up ${m.gives.includes(' and ') ? 'both' : m.gives}.` : 'Tap again to confirm']] : [...(r.owed || r.waits ? [['fraway', 'Don’t show again']] : []), ...(B?.friend ? [] : [['frreport', 'Report']])] }[m.kind] ?? (c.undo != null && fix.includes(c.undo) && m.me.days[c.undo] === '1' ? [['frday', 'Undo', { k: c.undo }]] : m.kind === 'on' && m.counts && m.owed && m.stake ? [] : m.won ? [['', m.won]] : into ? [['frgroup', into, { id: r.into }]] : m.kind === 'on' && m.me.n < m.goal && fix.includes(m.k - 1) && m.me.days[m.k - 1] !== '1' ? [['', `Forgot ${dayName(y)}? Tap its ring.`]] : []);
      if (m.kind === 'on') picToo(m, f);
      return { ...v, status: v.status || (lost && !(c.undoTill > Date.now()) ? offline(m, toSend(r)) : reads(c) ? chat.unsent(B.friend) : ''), bar: reads(c) && m.kind !== 'off' ? { ...barOf(pal1(c)), name: B.name } : null, m: Object.assign(m, { done: !!ctx.S.days[today()]?.done?.[f?.id] }), pics: B?.friend && photosOn() && chatOn() ? chat.picDays(B.friend, m.from, [r.habit.name]) : {}, photos: B?.friend && photosOn() && chatOn() ? chat.photosOf(B.friend, [r.habit.name]) : [], fix, fresh: c.fresh, claps: { me: at(A, B), him: at(B, A) }, adding: m.kind === 'on' || m.kind === 'warm' ? (r.adding ?? []).map(p => ({ name: short(p.name), friend: p.friend, re: !p.friend ? 0 : reDone(r.id, p.friend) ? 2 : 1 })) : [], links };
    }
    case 'week': return { ...v, w: week(r, r.past.at(-1)) };
    case 'more': { const on = playing(p), hs = mineIn(p); return { ...v, name: p.name, news: newsOn(p.id), plays: on.length > 0, ...breakRow(on, hs), room: !full() && (names3() || roomToInvite()) && inviting(), byName: names3() }; }
    case 'dots': return { ...v, add: !!addTo(r), opens: plus() && r.host && r.invites === false, rests: canRest(r), pal: m.pal, habit: m.habit, ...breakRow([r], [habitOf(r)].filter(Boolean)) };
    case 'sees': return { pal: p.name, desk: !!ctx.deskNow(), habits: p.races.filter(q => runs(q) || q.state === 'on').concat(withG(p.id).filter(q => !p.races.some(o => runs(o) && habitOf(o) === habitOf(q)))).map(q => { const f = habitOf(q), h = q.habit.name; return f && !countsFor(h, [{ ...f, name: shortName(f) }]) ? `${shortName(f)}, as ${h}` : h; }) };
    case 'stop': { const f = d.del && habits().find(it => it.id === d.del), list = f ? racesOf(f).map(raceOf).sort((x, y) => RANK[x.state] - RANK[y.state]) : [r], all = list.map(look), left = f ? groupsOf(f).length : 0; return { ...v, cost: Object.fromEntries(list.map((it, i) => [it.id, all[i].ends.lose])), status: c.status || (!d.del ? v.status : lost ? UNHEARD.net : resting() ? UNHEARD.stop : ''), over: !d.del && m.kind === 'off', pal: m?.pal, habit: f ? shortName(f) : m?.habit ?? '', del: !!d.del, lines: [...stopping(all, !!d.del), ...(left ? [left > 1 ? 'You leave your groups with it.' : 'You leave the group.'] : [])] }; }
    case 'remove': { const ms = p.races.map(look); return { ...v, pal: p.name, cost: Object.fromEntries(ms.filter(q => q.kind !== 'open').map(q => [q.id, q.ends.lose])), lines: [...removing(ms), ...(withG(p.id).length ? [`You both stay in ${and(names(withG(p.id)))}.`] : [])] }; }
    case 'report': { if (d.g) return { ...v, name: d.pal, pal: d.pal, none: true, over: false, gives: '', leaves: groupOf(d.g)?.habit.name ?? '' }; const q = d.f ? person1(d.f) : null, ms = q ? q.races.map(look) : r ? [m] : []; return { ...v, name: d.pal, pal: d.pal, none: !ms.some(it => ['on', 'warm', 'wait'].includes(it.kind)), over: ms.length === 1 && ms[0].kind === 'off', gives: givesIn(ms), leaves: d.f ? and(names(withG(d.f))) : '' }; }
    case 'thanks': { if (d.g) return { ...v, pal: d.pal, gives: '', leaves: groupOf(d.g)?.habit.name ?? '', ref: d.ref, danger: d.danger, mail: CONTACT }; const it = d.f ? person1(d.f)?.races ?? [] : [raceOf(d.who.race)].filter(Boolean); return { ...v, pal: d.pal, gives: givesIn(it.map(look)), leaves: d.f ? and(names(withG(d.f))) : '', ref: d.ref, danger: d.danger, mail: CONTACT }; }
    case 'bell': return { ...v, name: d.name };
    case 'me': return { ...v, name: C.st?.me.name ?? mine().name, found: !!C.st?.me.found, ref: C.st?.me.ref ?? '', mail: CONTACT };
    case 'lost': return { ...v, ...d, ...(d.out ? { links: [['frforget', v.sure ? 'Tap again to delete' : 'Delete me from Friends']] } : {}) };
  }
  return v;
}
// How long this page's one movement has been going, in ms (0 = none, or over): a page that is drawn again in the middle goes on from there.
const goneBy = c => { const t = Date.now() - (c.play ?? 0) + 1; return t > 0 && t < 2400 ? t : 0; };
const names = gs => [...new Set(gs.map(g => g.habit.name))], friendFace = id => { const p = person1(id), gr = inGroups(id); return gr.group && !playing(p).length ? gr.f : faces(p.races.map(look)).him; };
// What a photo can be for: what the two of us have running. Chosen at first: what I ticked within the last hour, else the only one still open today.
const shotFor = p => p.races.filter(r => r.state === 'on' && !turned(r) && !r.asked && them(r)?.state !== 'left' && habitOf(r) && !habitOf(r).paused);
function firstFor(p) {
  const D = ctx.S.days[today()], all = shotFor(p).map(r => ({ id: r.id, f: habitOf(r) })), ago = it => ctx.mins() - (D?.t?.[it.f.id] ?? -1e4), now = all.filter(it => D?.done?.[it.f.id] && ago(it) >= 0 && ago(it) <= 60).sort((a, b) => ago(a) - ago(b))[0];
  const open = all.filter(it => !D?.done?.[it.f.id] && !ctx.cant(it.f, today()) && !ctx.shut?.(it.f)); return now?.id ?? (open.length === 1 ? open[0].id : '');
}
const extras = p => [...(roomWith(p) ? ['fradd'] : []), ...(photosOn() ? ['frcam'] : [])];      // behind the plus
const barOf = f => { const n = chat.unread(f), m = n ? chat.newestOf(f) : null; return { cam: photosOn(), n, say: !m ? 'New message' : m.text ?? (m.photo ? 'sent a photo' : 'New message') }; };      // the bar on their page, and the newest message in it while I haven't read it
// The messages of a group: on, and somebody else is in it, or something was said. seatG = it as the chat knows a friend, boxed = whose sheet it is, handed on.
const talks = g => !!g && !g.asked && C.st?.can.talk === true && (!!g.said || g.people.some(p => !p.me && p.state === 'in')), seatG = g => g && { id: g.id, name: g.habit.name, unread: g.unread || 0, last: g.said ?? null, muted: !!g.muted }, boxed = c => (c.group ? { f: c.group, group: c.group } : { f: c.f ?? pal1(c)?.id });
const photosOn = () => (C.st?.can.talk === true || chatOn()) && C.st?.can.photos === true;
// "Add photo" on home, right after a Done: one photo for everybody I share that habit with, two friends and groups alike. A friend who is in one of its groups too gets it there, never twice.
const photoTo = f => { if (!f || f.paused || !photosOn()) return []; const gs = groupsOf(f).map(groupOf).filter(g => talks(g) && !coming(g)), there = new Set(gs.flatMap(g => g.people.filter(p => p.state === 'in' && p.friend).map(p => p.friend)));
  return [...racesOf(f).map(raceOf).filter(r => r && !there.has(them(r)?.friend)).map(r => ({ r, p: person1(them(r)?.friend) })).filter(({ r, p }) => p && !p.ex && shotFor(p).some(q => q.id === r.id)).map(({ r, p }) => ({ f: p.id, r, names: [p.name] })), ...gs.map(g => ({ f: g.id, g, names: g.people.filter(p => !p.me && p.state === 'in').map(p => p.name) }))]; };
const toWhom = to => { const all = [...new Set(to.flatMap(t => t.names))], said = and(all); return all.length < 2 ? said || 'the group' : all.length > 3 || said.length > 24 || all.some(n => !n) ? (all.length === 2 ? 'both' : `all ${all.length}`) : said; };
// From the camera or my photos: the sheet becomes the page to check it, and that page shows another one.
async function shoot(from) {
  const was = cur(); if (!was || !['snap', 'check'].includes(was.name)) return;
  photo.pick(from, async (file, from) => {
    const c = pages.includes(was) ? was : null; if (!c?.el.isConnected || c !== pages.at(-1)) return; c.busy = true; c.status = ''; draw(c); let it = null; try { it = await photo.small(file, from); } catch (e) { oops(e); }
    c.busy = false; if (!pages.includes(c) || !c.el.isConnected) return; if (!it) { c.status = 'That photo didn’t work.'; return draw(c); }
    if (c.name === 'check') { URL.revokeObjectURL(c.d.pic.src); Object.assign(c.d, { pic: it, from }); return draw(c); } const p = c.group ? null : person1(c.f); swap(c, 'check', { ...boxed(c), d: { pic: it, from, all: c.d.all, re: c.d.re, at: !p ? undefined : c.d.at ?? firstFor(p) } });
  });
}
// A photo, from any of our pages or from home: Marco's camera at once where he has one (Ori, 2026-12-31), else the sheet that asks where from. o = whose it is and what for.
function snap(o) {
  if (!photo.direct()) return open('snap', o); const was = cur();
  photo.pick('cam', async (file, from) => {
    let it = null; try { it = await photo.small(file, from); } catch (e) { oops(e); } if (leaving || cur() !== was) return;
    if (!it) return open('snap', { ...o, status: 'That photo didn’t work.' }); const p = o.group || !o.f ? null : person1(o.f); open('check', { ...o, d: { ...o.d, pic: it, from, at: !p ? undefined : o.d.at ?? firstFor(p) } });
  });
}
// Over the messages with a friend: what stands between us, habit by habit. Before the first Monday there is no score yet.
const board = ms => ms.filter(q => ['on', 'warm', 'wait'].includes(q.kind)).map(q => { const s = score(q); return { id: q.id, act: 'frhabit', name: q.habit, me: q.me.n, him: q.him.n, score: s, won: !!q.week || q.kind === 'wait', no: q.run ? 'Warm-up' : q.kind === 'warm' ? q.on : q.week || q.kind === 'wait' ? 'Who won?' : q.paused || q.rest ? 'Break' : 'No score' }; });
// ... and in the groups we are both in: my days and theirs. Five habits at most, that is what fits.
const boardG = pair => withG(pair).filter(g => !coming(g)).map(g => { const m = lookG(g), me = m.people.find(p => p.me), him = m.people.find(p => p.friend === pair), on = m.kind === 'on' && !me.rest && !him.rest; return { id: g.id, act: 'frgroup', name: m.habit, me: me.done, him: him.done, score: on ? `${me.done} – ${him.done}` : '', no: me.rest || him.rest ? 'Break' : m.soon ? m.on : 'No score', f: me.f || 'calm' }; });
// A break from these habits, for the three dots: has it begun, from when would it be, and everybody who sees it.
const breakRow = (on, hs) => ({ paused: hs.length > 0 && hs.every(away), begun: on.some(q => !!q.people.find(it => it.me)?.out), from: on.some(q => q.week && today() === q.start) ? 'today' : 'Monday', pals: and([...new Set([...hs.flatMap(f => racesOf(f)).map(raceOf).filter(q => q?.state === 'on').map(nameIn), ...hs.flatMap(groupsOf).flatMap(id => groupOf(id)?.people.filter(q => !q.me && q.state === 'in').map(q => q.name) ?? [])])]) });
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
  ask: d => ({ title: d.own ? `Add ${d.by} as a friend?` : `Be friends with ${d.by}?`, line: `You choose what ${d.by} sees.`, main: ['fryes', d.own ? 'Add friend' : `Add ${d.by}`], links: [['frno', 'No thanks']] }),
  sent: d => ({ title: 'Request sent.', line: `Now ${d.by} has to say yes.`, main: ['frdone', 'OK'] }),      // their own link only asks: they say yes in their Marco
  in: () => ({ glad: true, title: 'You’re friends.', line: 'Pick a habit.', main: ['frfirst', 'Pick a habit'], links: [['frdone', 'Later']] }),
  have: d => ({ title: 'You’re already friends.', line: 'Pick a habit any time.', main: ['frto', `See ${d.by}`, { id: d.friend }] }),
  net: () => ({ title: 'No connection.', line: 'Your invite is safe.', main: ['frlook', 'Try again'] }),
  over: () => ({ seat: true, name: 'A friend', title: 'This invite is over.', line: 'Ask for a new one.', main: ['frdone', 'OK'] }),
  mine: () => ({ seat: true, name: 'A friend', title: ERR.mine, line: 'Send it to a friend.', main: ['frdone', 'OK'] }),
  full: () => ({ title: fullSays(), line: 'Your invite is safe.', main: ['frdone', 'OK'] }),
  word: d => ({ title: 'Not right now.', line: d.say ?? ERR[d.word] ?? ERR.net, main: ['frlook', 'Try again'], links: [['frdone', 'Later']] }),
};
// Asked for a habit: by a friend, or with an old invitation to a habit (d.peek). Once it runs I'm in, also when the answer to my tap got lost.
function askedView(c, v, r) {
  const d = c.d; if (r && !r.asked && r.state === 'open') return { ...v, over: true, title: saidIt(r.prize), line: `Now ${nameIn(r)} decides.`, main: ['frback', 'OK'] }; if (r && !r.asked && runs(r)) d.in ??= r.id; if (d.in) { const it = raceOf(d.in); return { ...v, in: true, name: d.by, title: 'You’re in.', line: it ? starts(look(it)) : '', main: ['frin', 'Done'] }; }
  const it = r ?? d.peek?.race; if (!it || d.over) return { ...v, over: true, title: d.peek ? 'This invite is over.' : `${d.by} took it back.`, line: d.peek ? 'Ask for a new one.' : 'Your habits stay as they are.', main: ['frback', 'OK'] };
  const anew = ctx.isNew(), all = choices(it.habit, r && person1(them(r)?.friend)), pick = all.find(it => it.key === d.at) ?? null, none = !anew && !all.length; if (r) d.by = nameIn(r); d.all = all; const swap = !!r && canSwap(), t = swap && r.was && r.was !== 'kept' && !none ? swapped(r.prize, r.was) : null, want = swap ? wanted(d, it) : undefined;
  return { ...v, name: d.by, swap: swap && !t, idea: t?.idea, prize: t ? null : want === undefined ? it.prize : want, skip: d.skip, title: t?.title ?? `${it.habit.name} with ${d.by}?`, none, line: none ? 'Your list is full. Take one off first.' : t ? `${d.by} is in for ${it.habit.name}.` : r?.was === 'kept' ? keeps(d.by, r.prize) : `${d.by} asked you.`, goal: it.habit.goal, ...startRow(d, it), counts: anew || none || (t && pick) ? null : pick ? { name: pick.name, add: pick.add } : { full: true }, main: none ? ['frback', 'OK'] : ['frjoin', !anew && !pick ? 'Choose a habit' : t ? t.yes : want ? inFor(want) : 'I’m in'], links: t ? [['frkeep', t.keep]] : [['frno', d.peek ? 'No thanks' : 'Not now']] };
}

// The Mondays I can pick with my yes: the first one possible (today, when it is one) and the four after it. The first is what happens without picking, so it is never sent.
// The clock of whoever asked counts (it.first; it.start of an invite says the same), and never one that is over here. The first one is only sent when it isn't
// today: where the other one lives last Monday may not be over yet, and I'd get that one.
function mondays(it) { const first = it.asked ? it.first ?? today() : it.start; let day = first > today() ? first : today(); while (dayName(day) !== 'Monday') day = addDays(day, 1); return [0, 7, 14, 21, 28].map(n => addDays(day, n)); }
const mondayName = day => (day <= today() ? 'Today' : startDay(day, today())), chosen = (d, it) => { const day = startOf(d, it); return day > today() || dayName(day) !== 'Monday' ? { start: day } : {}; };
// Another treat with the yes: what I'd play for instead of theirs (d.prize, '' = nothing). undefined = I changed nothing.
const canSwap = () => C.st?.can.swap === true, wanted = (d, it) => { const p = d.prize === undefined ? null : { to: d.prize || null }; return p && p.to !== (it.prize ?? null) ? p.to : undefined; }, askKey = r => `asked:${r.id}${r.was ? ':' + r.was : ''}`;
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
async function ask(c, body, { need = 'state', name, wait, other } = {}) {
  c.busy = true; c.status = ''; draw(c); const { a, word, again } = await call(body, need, { wait, first: true }); await fingerUp(); c.busy = false; c.word = word; c.again = !!again; if (!word) return a;      // again = it went out more than once: the first one may have done it
  c.status = other?.[word] ?? err(word, name); draw(c); if (['gone', 'late', 'changed'].includes(word)) pull(true); return null;
}
const here = c => c === cur(), good = (c, status = '') => { c.status = status; c.sureOf = null; draw(c); };
// "Tap again": the first tap only changes the words. A quick double tap is not a second one.
function twice(c, a) { if (c.sureOf === a) return Date.now() - c.sureAt > 450; c.sureOf = a; c.sureAt = Date.now(); draw(c); return false; }
// Under a fresh tick stands "Undo". Without a connection the line about that waits a moment, so that Undo can be tapped.
function ticked(c, k) { c.fresh = c.undo = k; c.undoTill = k == null ? 0 : Date.now() + 8e3; draw(c); if (k != null) setTimeout(() => { if (lost && here(c)) refresh(); }, 8100); }
// go = what comes right after my name, still in that sheet: what goes wrong is said there. Answers whether it worked.
const nameSheet = (go, button, status = '', found) => open('name', { d: { name: mine().name ?? '', button, found }, go, status });

// A nudge that home hadn't said yet stands here: whoever opens the page has heard of it.
function goPair(id, status = '') { const r = raceOf(id), poke = r?.state === 'on' && unread().some(n => n.kind === 'poke' && n.race === id); status ||= poke ? `${nameIn(r)} nudged you.` : ''; put({ last: id }); seen(n => n.race === id && ['joined', 'poke', 'did', 'cheer', ...(called(id) ? [] : ['off'])].includes(n.kind)); const c = open('pair', { race: id, status }); if (called(id)) return showWeek(c); seen(n => n.kind === 'off' && kin(id).includes(n.race)); readOver(id); return c; }
// A friend's page. What is new there stands on it, so it has been told; who won waits on its card. c = the page that becomes it.
// What they wrote last and I haven't read, for their card: instead of who leads.
const wrote = id => { const f = chatOn() && friends().find(it => it.id === id), n = f ? chat.unread(f) : 0; return n ? { n, say: textOf(f.last) || 'New message' } : {}; }, textOf = m => (!m || m.me ? '' : m.text ?? (m.photo ? `Photo${m.habit ? `: ${m.habit}` : ''}` : ''));
const wroteIn = g => { const n = chat.unread(seatG(g)), by = g.people.find(p => p.n === g.said?.by); return n ? { n, say: `${by ? `${short(by.name)}: ` : ''}${textOf(g.said) || 'New message'}` } : null; };
// Messages can be switched off on the server, and one from before them knows none: then a friend has a page of their own, with what we share.
const chatOn = () => C.st?.can.chat === true;
// A friend opens on the messages with them (2026-12-29, Ori: no page in between). The list is always the one step back, however they came to be open. c = the page that becomes them.
// What is new between us stands in their quiet line, so it has been told. What ended stays new: home says it.
function goTalk(id, c, status = '') {
  const p = person1(id); if (!p || p.ex || !chatOn()) return goFriend(id, c, status); const it = tells(p, true, true), j = it.joined && raceOf(it.joined), o = { f: id, status: status || it.status || (j ? `${p.name}’s in. ${starts(look(j))}` : '') };
  if (c) { if (under(c)?.name === 'list') return swap(c, 'talk', o); swap(c, 'list'); } else if (cur()?.name !== 'list') open('list', { now: 1 });
  return open('talk', o);
}
// The messages of a group lie over its page. However they came to be open, it is under them.
const goTalkG = id => { const g = groupOf(id); if (!talks(g)) return goGroup(id); const c = cur(); if (!(c?.name === 'group' && c.group === id)) open('group', { group: id, now: 1 }); return open('talk', { f: id, group: id }); };
// "Going now", or "Me too" when somebody else is going: [the button, the words that go out]. Only while my habit is open today, and once a day.
function nowIn(g, q = lookG(g)) { const f = habitOf(g); if (q.kind !== 'on' || lost || !f || ctx.S.days[today()]?.done?.[f.id] || ctx.cant(f, today()) || ctx.shut?.(f) || C.went?.[g.id] === today()) return null; const said = chat.goes(g.id); return said.me ? null : said.them ? ['Me too', chat.TOO] : ['Going now', chat.GOING(g.habit.name)]; }
const toWeek = c => { const u = under(c); if (c.group) { if (u?.name === 'group' && u.group === c.group) { ctx.closePage(); nowRead(); } else goGroup(c.group, c); return; } swap(c, 'friend', { f: c.f }); };
// What was read there is no news in its bar any more, from the first frame: settled() comes a moment later.
function nowRead() { const c = cur(); if (['group', 'pair'].includes(c?.name) && c.el.querySelector('.fb-t i') && !chat.unread((c.group ? seatG(groupOf(c.group)) : pal1(c)) ?? {})) return draw(c); if (c?.name === 'list' && c.el.querySelector('.ct')) draw(c); }
// Where a friend opens. What is new there is marked as told: a nudge stands in its quiet line, the habit they have just said yes to is its headline.
function tells(p, told = true, chat1 = false) {
  const ids = new Set(p.races.map(r => r.id)), poke = unread().find(n => n.kind === 'poke' && ids.has(n.race)), joined = unread().find(n => n.kind === 'joined' && ids.has(n.race))?.race;
  if (told) seen(n => (befriended(n) && n.friend === p.id) || (ids.has(n.race) && ['joined', 'poke', 'did', 'cheer', ...(chat1 ? [] : ['off'])].includes(n.kind))); return { joined, status: poke ? `${p.name} nudged you: ${raceOf(poke.race).habit.name}.` : '' };
}
// After Back it counts as told a second later: two quick Backs only pass through that page, then home tells it.
const tellsOn = (c, p, told) => { const it = tells(p, told); c.joined = it.joined ?? c.joined; c.status ||= it.status; };
function goFriend(id, c, status = '') {
  const p = person1(id); if (!p) return null; if (p.ex) return goPair(p.ex.id, status); if (chatOn()) return goTalk(id, c, status); const it = tells(p), o = { f: id, joined: it.joined, status: status || it.status }; return c ? swap(c, 'friend', o) : open('friend', o);
}
// The page that waits: whoever said yes has just come in, and this page becomes theirs.
function arrived(c) {
  if (!c.d.id || invites().some(it => it.id === c.d.id)) return false; const late = C.sends.find(e => 'c:' + e.cid === c.d.id && e.sent && Date.parse(e.until) <= Date.now()); if (late) put({ nobody: 1, sends: C.sends.filter(e => e !== late) }); const race = c.d.id.startsWith('r:') && raceOf(c.d.id.slice(2)), id = race ? them(race)?.friend : unread().filter(befriended).at(-1)?.friend; c.d.id = undefined;
  if (id && friends().some(f => f.id === id)) { goFriend(id, c); return true; } if (C.nobody) { put({ nobody: undefined }); c.status = NOBODY; } return false;
}
// "Nobody yet" isn't true any more (a friend, a group or a request came in): the list, or one step back to it when it is under this page.
function filled(c) {
  if (c.d.id || c.d.add || !codes() || !(people().length || groups().length || reqs().length)) return false; const u = under(c); if (u?.name !== 'list') return !!swap(c, 'list', { status: c.status }); u.status = c.status; shutNow(c); return true;
}
// "Ask Sam" got through and its answer didn't: their page says so. It is never asked a second time, and never for another habit.
function wasSent(c) {
  const p = c.d.sent && !c.busy && person1(c.f); if (!p || !live(p).some(r => countsFor(c.d.sent, [{ name: r.habit.name }]))) return false;
  put({ cid: Object.fromEntries(Object.entries(C.cid).filter(([k]) => !k.startsWith('make:'))) }); c.d.sent = undefined; if (under(c)?.f === p.id) ctx.closePage(); else goFriend(p.id, c); return true;
}
const NOBODY = 'Nobody took your invite.';
function showWeek(c) { const id = c.race; seen(n => n.kind === 'week' && n.race === id); const it = swap(c, 'week', { race: id }), r = raceOf(id), w = r && week(r, r.past.at(-1)); if (it && w?.party) shared(it, { habit: r.habit.name, faces: [{ look: myLook() }, ...(w.kind === 'both' ? [{ look: lookOf(them(r)?.friend) }] : [])], days: w.kind === 'both' ? w.a + w.b : w.a }); return it; }
// Monday's page of a group: once on this phone for each week, in place of the group's own page.
function showG(c) {
  const g = groupOf(c.group), ids = new Set(groups().map(q => q.id)), it7 = fresh7(g), told = (C.st?.news ?? []).filter(n => n.kind === 'week' && n.group === g.id && !C.read.includes(n.id)).map(n => n.id); put({ crown: { ...Object.fromEntries(Object.entries(C.crown ?? {}).filter(([id]) => ids.has(id))), [g.id]: g.last.week }, ...(told.length ? { read: [...C.read, ...told] } : {}) });
  const it = swap(c, 'result', { group: g.id, d: { last: g.last }, play: Date.now() }); if (it && it7.pic) shared(it, it7.pic); return it;
}
// Its picture, made before anybody taps "Share". The button comes when it is ready and the page has come to rest.
async function shared(c, what) { const t = Date.now(); try { const pic = await picture(what); if (!pic) return; await new Promise(ok => setTimeout(ok, Math.max(0, 1300 - (Date.now() - t)))); await fingerUp(); if (!pages.includes(c)) return; c.pic = pic; if (here(c)) draw(c); } catch (e) { oops(e); } }
// Monday's page of a group waits for him: a new rank comes after it (app.js).
export const crowns = () => guard(() => groups().some(tells7), false);
// The sign on home, or a tapped push.
export function show(pair, group, push = false, words = false) {
  if (!ctx) return; if (!codes()) return void open('friends');      // switched off for everybody: the page says so, nothing is sent
  tapped = Date.now(); person(); if (C.moved) return void open('moved'); if (C.out) { open('lost', { d: OUT }); return pull(true); } if (pair && friends().some(f => f.id === pair)) { goFriend(pair); return void pull(); } if (group && (words && talks(groupOf(group)) ? goTalkG(group) : goGroup(group))) return void pull(); if (C.code && !full() && !((lost || shutCode === C.code || !inviting()) && people().length)) return void visit();
  const all = people(), out = listed(), status = C.nobody ? NOBODY : ''; if (status) put({ nobody: undefined });
  if (!all.length && !groups().length && !reqs().length && out.length < 2) open('friends', { d: { id: (out[0] ?? invites()[0])?.id }, status }); else if (all.length === 1 && all[0].ex && !friends().length && !groups().length && !reqs().length && !out.length && !status) goPair(all[0].ex.id); else open('list', { status });      // nobody is left but somebody who stopped: that page at once
  spare().catch(oops); const c = cur(); if (!group && push) return void send(true).catch(oops); canFind(); if (!group) return pull(); send(true).then(() => { if (here(c)) (words ? goTalkG : goGroup)(group); }).catch(oops);      // the push was faster than its news
}
// A tapped push while the app is open: their chat, also over another page of ours. What somebody is filling in elsewhere in the app stays.
export function pushed(pair, group, words) { const c = cur(); if (group && c?.group === group && !leaving) { if (words && c.name === 'group') goTalkG(group); return pull(true); } if (!group && c?.name === 'talk' && c.f === pair) return pull(true); if (!group && !pair && c?.name === 'talk') return void send(true).then(() => { if (here(c) && !leaving && reqsIn().length) after(() => show('', '', true)); else refresh(); }).catch(oops);      // it doesn't say whose: a request opens the list, anything else leaves the messages open
  if (pair && !leaving && (c?.name === 'list' || (c?.name === 'friend' && c.f === pair))) { goFriend(pair, c.name === 'friend' ? c : null); return pull(true); } if (c || leaving) after(() => show(pair, group, true, words)); else if (ctx.clear()) show(pair, group, true, words); }

// ---------- getting in ----------
let badLink = false, shutCode = '', shutDay = '';          // shutCode = a code the server won't take right now (all of shutDay: too many tries): what runs comes first
export const redraw = () => { if (cur()) refresh(); };                                  // a tick was made on a card over one of these pages
// app.js, before it starts anew for an update: something half written, or a picture that isn't sent yet, would be gone.
export const busy = () => { try { return !!ctx && chat.busy(); } catch (e) { oops(e); return false; } };
export const waiting = () => (codes() && ctx && C.code ? C.code : '');                  // for "Open me in Safari": the copied link takes it along
// A link was opened (…#friend=ABCDEFGH), or a tapped push (#open=friends): out of the address, kept on this phone. Answers which.
let tappedPair = '', tappedGroup = '', tappedChat = false;
export function link() {
  if (!codes()) return ''; const m = /[#&](friend|open)=([^&]*)/.exec(location.hash), at = location.hash; if (!m) return ''; history.replaceState(history.state, '', location.pathname + location.search);
  if (m[1] === 'open') { tappedPair = /[#&]pair=([\w-]+)/.exec(at)?.[1] ?? ''; tappedGroup = /[#&]group=([\w-]+)/.exec(at)?.[1] ?? ''; tappedChat = !!tappedGroup && /[#&]chat=1/.test(at); } if (m[1] === 'open') return on() && m[2] === 'friends' ? 'open' : ''; let t = m[2]; try { t = decodeURIComponent(t); } catch {}
  const code = cleanCode(t); badLink = !code; if (code) put({ code }); return 'friend';
}
const peekOk = a => text(a.by) && (a.race == null || (a.race.what === 'one' && a.race.how === 'two' && text(a.race.habit?.name) && a.race.habit.goal > 0 && isDay(a.race.start) && (a.race.wish == null || isDay(a.race.wish))));
// app.js, once home stands. fresh = the link was opened just now. Answers whether the screen is taken.
export function start(fresh = false) {
  if (!ctx || !codes()) return false; person(); if (fresh === 'open') { show(tappedPair, tappedGroup, true, tappedChat); return true; }
  if (fresh || (C.code && ctx.isNew())) return visit();
  if (C.code && C.shown !== C.code) call({ peek: C.code }, 'by').then(({ a, word }) => { if (word) return void (['gone', 'mine'].includes(word) && put({ code: undefined })); if (peekOk(a) && ctx.clear() && !pressed() && !full()) { put({ shown: C.code }); found(open('invite', { d: { code: C.code, at: 'look' } }), a).catch(oops); } }).catch(oops);      // by itself only once: after that the dot on Friends says so
  return false;
}
function visit() {
  if (badLink) { badLink = false; open('invite', { d: { at: 'over' } }); return true; }
  if (!C.code) return false; if (!on()) put({ on: 1 }); openInvite(null, C.code); return true;
}
// An invite that is good is opened: over the page that lies there, or instead of the one that only waited for it.
function openInvite(c, code) { put({ code }); const d = { code, at: 'look' }; return find(['friends', 'paste', 'add'].includes(c?.name) ? swap(c, 'invite', { d }) : open('invite', { d })).catch(oops); }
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
  const d = c.d, by = a.by || 'your friend'; d.own = !!a.own; put({ code: d.code, on: 1 }); if ((a.friend && !friends().some(f => f.id === a.friend)) || (a.have && !raceOf(a.have))) await send(); if (!pages.includes(c)) return;
  if (a.have && raceOf(a.have)) { put({ code: undefined, last: a.have }); swap(c, 'pair', { race: a.have, status: a.race.late ? '' : ERR.twice }); return pull(true); }      // the same link once more
  if (a.race) { const all = choices(a.race.habit), it = swap(c, 'asked', { d: { code: d.code, by, peek: a, at: firstOf(all), skip: false } }); if (it) moveIn(it, by); return; }
  if (a.friend) { put({ code: undefined }); return became(c, 'have', { by, friend: a.friend }); }
  if (a.sent) { put({ code: undefined }); became(c, 'sent', { by }); if (!sentTo(by)) await send(); d.req = sentTo(by); return; } became(c, full() ? 'full' : 'ask', { by }); if (d.at === 'ask') moveIn(c, by);
}
// An iPhone's home screen starts empty, and so does the browser inside another app: whoever is new is asked first where Marco will live.
// An iPhone's Safari shares nothing with the home screen: whoever closes that question closes the invite under it too, or one tap there would
// use it up for a Marco nobody opens again. It waits, as before.
const moveIn = (c, by) => {
  const ios = place() === 'ios'; if (here(c) && ctx.home({ code: c.d.code, by, own: c.d.own }, () => { if (ios && c === cur()) ctx.closePage(true); }) && ios) c.el.style.visibility = 'hidden';
};
// "Add Ori". c = the invite, or the name sheet on top of it. Only the server's yes makes friends.
async function add(c) {
  const p = c.name === 'name' ? under(c) : c, d = p?.d; if (!d) return; p.busy = c.busy = true; c.status = ''; draw(c);
  soon(d, () => { p.busy = c.busy = false; if (c === p || !pages.includes(c)) became(p, 'net'); else { c.status = ERR.net; draw(c); } }); if (d.going) return;
  d.going = true; const { a, word } = await call(d.own ? { request: { code: d.code } } : { join: { code: d.code } }, 'friend', { wait: LONG, first: true }); clearTimeout(d.soon); await fingerUp(); d.going = p.busy = false;
  const on = pages.slice(pages.indexOf(p) + 1), s = on.find(it => it.name === 'name'), shut = () => { if (on.length && on.at(-1) === cur()) ctx.closePage(on.length); }; if (s) s.busy = false;      // s = the name sheet, still open over it
  if (!word) { put({ code: undefined }); if (!pages.includes(p)) return refresh(); if (a.friend) seen(n => befriended(n) && n.friend === a.friend); const at = a.friend ? 'in' : 'sent'; Object.assign(d, { at, friend: a.friend, req: a.friend ? undefined : sentTo(d.by) }); if (on.length) shut(); else became(p, at); return; }
  if (['gone', 'late'].includes(word)) pull(true); if (s && ['net', 'down', 'bad', 'limit', 'busy', 'taken'].includes(word)) { s.status = err(word); return draw(s); } p.status = '';
  if (d.own && word === 'taken') return void nameSheet(() => back(() => { if (here(p)) add(p).catch(oops); }), 'Save', ERR.taken); if (d.own && ['full', 'busy'].includes(word)) became(p, 'word', { word, say: noRequest(d.by, d.wants)[word] }); else failed(p, word); shut();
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
const runsOn = id => raceOf(id)?.state === 'on';
// "I'm in". c = that page, or the name sheet on top of it.
// keep = their treat was my idea's answer: I stay with mine.
async function join(c, keep = false) {
  const p = c.name === 'name' ? under(c) : c, d = p?.d; if (!d) return; const r = d.peek?.race ?? raceOf(p.race), anew = ctx.isNew(); if (!r) return draw(p); if (!d.peek && !r.asked && runs(r)) { if (c !== p) ctx.closePage(); else draw(p); return; }      // it got through the first time
  const pick = choices(r.habit, person1(them(d.peek ? null : r)?.friend)).find(it => it.key === d.at);
  if (!pick) return void open('counts', { d: { all: d.all, at: d.at, pal: d.by, habit: r.habit.name } });
  if (!mine().ok) return void nameSheet(join, 'I’m in');
  const b = bring(r.habit, pick), want = wanted(d, r); if (!b) return; const own = { plan: b.plan, slot: b.slot, ...(r.prize && d.skip ? { noprize: true } : {}), ...(d.peek || !canSwap() ? {} : keep && r.was ? { prize: r.was === 'none' ? null : r.was } : want === undefined ? {} : want ? { prize: want } : { noprize: true }), ...chosen(d, r) }, turns = 'prize' in own; let id = null;
  later(...(d.peek ? ['with', { by: d.by, habit: r.habit.name, id: b.f.id }] : ['with:' + r.id, b.f.id]));      // if the answer gets lost, mend() knows which one I meant
  const a = await holding(b, async () => { const it = await ask(c, d.peek ? { join: { code: d.code, ...own } } : { answer: { race: r.id, yes: true, ...own } }, { need: 'race' }); id = it && C.st.races.some(x => x.id === it.race) ? it.race : null; if (id) took(id, b); return it; }); if (c.word !== 'net') put({ asked: without(C.asked, 'with') });
  if (id && turns && !runsOn(id)) { seen(n => n.race === id); return here(p) ? draw(p) : refresh(); }
  if (id) { if (d.peek) put({ code: undefined }); put({ last: id }); seen(n => n.race === id); d.in = id; d.anew = anew; p.race = undefined; if (c !== p) { if (here(c)) ctx.closePage(); } else if (here(p)) draw(p); else refresh(); return; }
  if (a || ['gone', 'late'].includes(c.word)) { if (d.peek) put({ code: undefined }); d.over = true; c.status = ''; }
  else if (c.word === 'twice') { const had = races().find(it => runs(it) && nameIn(it) === d.by && countsFor(r.habit.name, [{ name: it.habit.name }])); if (d.peek) put({ code: undefined }); if (had && c === p && here(p)) return void swap(p, 'pair', { race: had.id, status: ERR.twice }); d.over = true; } else return;
  if (c !== p) { if (here(c)) ctx.closePage(); } else if (here(p)) draw(p);
}

// ---------- a friend by name ----------
// Only the exact name finds somebody. Whatever is wrong with it (nobody, switched off, blocked), the server says the same. An invite link that was pasted here is opened.
// Its code, typed: a name comes first, and only a code that is good is opened. Tries are few, so only what looks like one is asked for: a number in it, or two halves, or large letters only.
// Somebody's own code is found like their name; an invite's opens the invite.
async function search(c) {
  const d = c.d, t = clean(d.who), k = /[#&]friend=/.test(t) && cleanCode(t), typed = /\d|^\S{4}[\s\p{Pd}]+\S{4}$|^[A-Z]{8}$/u.test(t) && cleanCode(t); if (!t) return void c.el.querySelector('input')?.focus(); if (k) return openInvite(c, k);
  const n = d.n = (d.n ?? 0) + 1; d.at = 'look'; d.hit = null; draw(c); const { a, word } = await call({ find: t.slice(0, 200) }, 'who', { first: true }), old = () => d.n !== n || !pages.includes(c); if (old()) return;      // n: only what was typed last counts
  let hit = word ? null : a.who, at = word ?? 'hit';
  if (word === 'gone' && typed) { const it = await call({ peek: typed }, 'by', { first: true }); if (old()) return; if (it.word === 'mine') at = 'mine'; else if (!it.word && it.a.own) { hit = { name: it.a.by, friend: it.a.friend, sent: it.a.sent, wants: it.a.wants, code: typed }; at = 'hit'; } else if (!it.word && peekOk(it.a)) { const p = swap(c, 'invite', { d: { code: typed, at: 'look' } }); return p && found(p, it.a); } if (it.word === 'net') { d.at = 'net'; return draw(c); } }
  const w = d.hit = hit; d.at = at; draw(c); if (!w?.sent) return; if (!sentTo(w.name)) await send(true); w.req = sentTo(w.name);      // asked before: which request it is, so that a yes shows here
  if (d.hit === w) draw(c);
}
const sentTo = name => reqs().find(r => r.mine && r.name === name)?.id, noRequest = (name, wants) => ({ many: fullSays(), full: wants ? `${name} has seven friends already.` : `${name} has too many requests. Try later.`, busy: 'Ten of your requests are still open.' });
// "Add". When they had asked me too we are friends at once. My own name belongs to somebody else: another one first, then it goes out.
async function askName(c) {
  const w = c.d.hit, n = c.d.n; if (!w) return; const a = await ask(c, { request: w.code ? { code: w.code } : { name: w.name } }, { need: 'friend', other: { ...noRequest(w.name, w.wants), gone: 'Not found.', mine: 'That’s you.', taken: ' ' } });
  if (c.d.n !== n) { c.status = ''; return draw(c); }                                       // another name stands there by now: nothing about the one before
  if (c.word === 'taken' && here(c)) { c.status = ''; draw(c); return void nameSheet(() => back(() => { if (here(c)) askName(c).catch(oops); }), 'Save', ERR.taken); } if (!a) return; if (a.friend) return goIn(c, w.name, a.friend);
  w.sent = true; w.req = sentTo(w.name); if (here(c)) draw(c);
}
// Friends now: the same page as after an invite.
function goIn(c, by, friend) { seen(n => befriended(n) && n.friend === friend); if (!here(c)) return refresh(); const o = { d: { at: 'in', by, friend } }; if (c.name === 'add') swap(c, 'invite', o); else open('invite', o); }
// Whoever was in Friends before there were names is asked once (S.fr.fq, so also after a new phone; and in C, an older app drops the first one). New people choose with their name.
const askedFind = () => { later('find', 1); ctx.update(state => { if (state.fr) state.fr.fq = 1; }); };
function canFind() { if (!C.st || !names3() || C.st.me.found || mine().fq || C.asked.find || !mine().ok || !inviting()) return; askedFind(); open('findable'); }
// ---------- my own link ----------
// It stays the same until I make a new one: the link, the QR code of it and its 8 letters are one thing. Whoever opens it asks me, I say yes in the list. '' = a server from before.
const myLink = () => { const k = C.st?.can.link === true && inviting() && !full() && cleanCode(C.st.me.code); return k ? address() + '#friend=' + k : ''; };
let drawn = ['', '']; const mineCard = () => { const to = myLink(); if (to && drawn[0] !== to) drawn = [to, qr(to)]; return to ? { qr: drawn[1], name: C.st.me.name, code: codeText(C.st.me.code) } : null; };      // drawn once, not with every letter that is typed
async function shareMine(c) {
  const to = myLink(), t = to && myInvite(to, C.st.me.code), say = status => { c.status = status; draw(c); }; if (!to) return draw(c);
  if (navigator.share) try { return await navigator.share({ text: t }); } catch (e) { if (['AbortError', 'NotAllowedError', 'InvalidStateError'].includes(e?.name)) return; }
  try { await navigator.clipboard.writeText(t); say('Copied. Paste it to your friend.'); } catch { say('Hold the code to copy it.'); }
}
const goAdd = () => { if (names3()) open('add'); else open('friends', { d: { add: true } }); spare().catch(oops); };

// ---------- inviting, and asking for a habit ----------
const cidOf = key => { if (!C.cid[key]) put({ cid: { ...Object.fromEntries(Object.entries(C.cid).slice(-9)), [key]: uuid() } }); return C.cid[key]; };      // the same try again must not make a second one
// The code of the next invite is here before anybody taps: the share sheet opens only right on a tap. One that lay here for a day is made anew.
let getting = null; const next = () => C.sends.find(e => e.sent === undefined && Date.parse(e.until) - Date.now() > 6 * 24 * HOUR);
// Made before "cancel" was through: it is ended with the others, whatever this phone thinks.
const ended = nth => C.acts.some(a => a.k === 'uninvite' && !(a.done < nth));
async function spare(first = false) {
  if (C.acts.some(a => a.k === 'uninvite' && !a.done && !hurry.has(a.id))) return 'net';      // "cancel" ends every code there is: it has to be through before there is a new one
  if (next() || !may() || C.out || resting() || !inviting() || !roomToInvite() || myLink()) return null;      // with a link of my own nobody needs a code made for him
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
// From the page "Add a friend": sent = the page that waits (the one before it, if that is it); closed again = still that page, with the same code for the next tap.
// The code of an old invitation to a habit is kept on this phone. Gone from here (a new phone)? The server makes another one.
async function codeOf(c, id) {
  const had = C.inv[id]; if (had?.code) return had.code; const a = await ask(c, { invite: { cid: cidOf('invite:' + id), race: id } }, { need: 'code' }), it = cleanCode(a?.code); if (!it) return null;
  put({ inv: { ...C.inv, [id]: { code: it, until: a.until } }, cid: without(C.cid, 'invite:' + id) }); return it;
}
async function shareIt(c, it) {
  if (!it) return; const id = it.r?.id, k = it.e?.code ?? await codeOf(c, id); if (!k) return; const link = address() + '#friend=' + k, t = it.e ? invitation(link, k) : share(it.r, link, k);
  const left = (ok, hold) => { if (c.name === 'add' && !ok && !hold) return void draw(c); if (it.e) put({ sends: C.sends.map(e => (e.cid === it.e.cid ? { ...e, sent: ok || e.sent ? 1 : 0 } : e)) }); else if (ok) later('sent:' + id, 1); put({ nobody: undefined }); if (c.name === 'add') { const say = c.status, u = under(c); if (here(c) && u?.name === 'friends' && !friends().length && !reqs().length) { ctx.closePage(); c = u; } else c = swap(c, 'friends') ?? c; c.status = say; } if (c.name === 'friends') { c.d.id = it.id; c.d.hold = ok ? undefined : hold; } if (here(c)) draw(c); else if (pages.includes(c)) c.el.innerHTML = html(c); spare().catch(oops); };
  if (navigator.share) try { await navigator.share({ text: t }); return left(true); } catch (e) { if (['AbortError', 'NotAllowedError', 'InvalidStateError'].includes(e?.name)) return left(false); }      // closed again, or the tap was too long ago: it is ready, and one tap away
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch {} c.status = ok ? 'Copied. Paste it to your friend.' : ['friends', 'add'].includes(c.name) ? '' : `Their code: ${codeText(k)}`; left(ok, k);      // nothing left this phone: the code stands there large, to hold and copy
}
// A question to a friend: a habit, how often, what for. f = my own habit that counts for it.
async function request(c, p, f, { goal, prize, start, inv }, name = shortName(f), again = false) {
  const b = bring(null, { id: f.id }), it = { what: 'one', how: 'two', habit: { name, goal }, weeks: 1, photos: 0, prize: prize || null, friends: [p.id], ...suggest({ start }), ...(inv === false ? { invites: false } : {}) }, key = 'make:' + JSON.stringify(it); let id = null, got = false;
  await holding(b, async () => { const a = await ask(c, { make: { cid: cidOf(key), ...it, plan: b.plan, slot: b.slot } }, { need: 'race' }); if (a || c.word !== 'net') put({ cid: without(C.cid, key) }); if (!a) return; got = true; id = C.st.races.some(r => r.id === a.race) ? a.race : null; if (id) took(id, b); });
  if (id) { put({ last: id }); return id; } if (got && !again) return request(c, p, f, { goal, prize, start, inv }, name, true);      // the same question from before, taken back since: ask anew
  if (['net', 'twice'].includes(c.word)) { c.d.sent = name; if (c.word === 'twice') { await send(); if (here(c)) wasSent(c); } } if (c.word !== 'asked') return null;
  const theirs = () => person1(p.id)?.asks.find(r => countsFor(name, [{ name: r.habit.name }])); if (!theirs()) await send(); if (theirs() && here(c)) { c.status = ''; goAsked(theirs().id, c); } return null;      // they asked me for the same one a moment ago
}
function goAsked(id, c) { const r = raceOf(id); if (!r) return; seen(n => n.kind === 'asked' && n.race === id); const all = choices(r.habit, person1(them(r)?.friend)), own = r.was && mine().one?.[id], d = { by: nameIn(r), at: all.some(it => it.key === own) ? own : firstOf(all), skip: false }; return c ? swap(c, 'asked', { race: id, d }) : open('asked', { race: id, d }); }
// ---------- a group: opening it, starting one, being asked ----------
// The habit of mine that already counts with one of them for the same thing.
function sameIn(g) { const ids = g.people.map(p => p.friend).filter(Boolean), r = races().find(it => runs(it) && ids.includes(them(it)?.friend) && countsFor(g.habit.name, [{ name: it.habit.name }])), f = r && habitOf(r); return f && plain(f) ? f : null; }
function goGroup(id, c) {
  const g = groupOf(id); if (!g) return null; const by = unread().find(n => n.kind === 'poke' && n.group === id)?.from; seen(n => n.group === id); const o = { group: id, status: by && !g.asked ? `${by} nudged you.` : '', d: g.asked ? { at: sameIn(g)?.id ?? firstOf(choices(g.habit)) } : {} }, name = g.asked ? 'gasked' : 'group'; const it = c ? swap(c, name, o) : open(name, o); return it && name === 'group' && fresh7(g) ? showG(it) : it;
}
async function startG(c) {
  const d = c.d, f = habitBy(d.habit), to = eligible().filter(p => d.with.includes(p.id)); if (!f || !to.length) return draw(c);
  const treats = C.st?.can.treats === true, old = treats && d.prize ? to.filter(p => !p.treats) : []; if (old.length) { c.status = old.length > 1 ? 'Some can’t show a treat yet.' : `${old[0].name || 'Your friend'} can’t show a treat yet.`; return draw(c); }
  const b = bring(null, { id: f.id }), day = startOf(d, mineAt()), it = { habit: { name: shortName(f), goal: d.goal }, friends: to.map(p => p.id), ...(treats ? { prize: d.prize || null } : {}), ...(day > today() ? { start: day } : {}), ...(d.inv === false ? { invites: false } : {}) }, key = 'gmake:' + JSON.stringify(it); let id = null; later('gwith', { habit: it.habit.name, id: f.id });      // for mend(), if the answer gets lost
  await holding(b, async () => { const a = await ask(c, { gmake: { cid: cidOf(key), ...it, plan: b.plan, slot: b.slot } }, { need: 'group', other: GERR }); if (a || c.word !== 'net') put({ cid: without(C.cid, key) }); id = a && inG().some(g => g.id === a.group) ? a.group : null; if (id) took(id, b); });
  if (id && here(c)) { goGroup(id, c); bell(to[0].name || 'your friends'); } else refresh();
}
async function joinG(c) {
  const g = groupOf(c.group), d = c.d, pick = g && choices(g.habit).find(it => it.key === d.at); if (!g?.asked) return refresh(); if (!pick) return void DO.frcounts(c);
  const b = bring(g.habit, pick), want = canSwap() && g.swap ? wanted(d, g) : undefined; if (!b) return; later('with:' + g.id, b.f.id); let id = null;
  await holding(b, async () => { const a = await ask(c, { ganswer: { group: g.id, yes: true, plan: b.plan, slot: b.slot, ...(canSwap() ? { saw: g.prize ?? null } : {}), ...(want === undefined ? {} : { prize: want }) } }, { need: 'group', other: GERR }); if (c.word === 'changed') d.prize = undefined; id = a && inG().some(it => it.id === g.id) ? g.id : null; if (id) took(id, b); });
  if (id && here(c)) { goGroup(id, c); bell(g.by || 'your friends'); } else if (id) refresh(); else if (want !== undefined && !c.word && here(c)) { draw(c); bell(g.by || 'your friend'); }
}
// Whoever started it says yes or no to another treat.
async function turnG(c, yes) {
  const g = groupOf(c.group), p = g?.people.find(p => p.offer); if (!p) return refresh(); const a = await ask(c, { gprize: { group: g.id, n: p.n, yes, prize: p.offer === 'none' ? null : p.offer } }, { need: 'group', other: { ...GERR, full: `${p.name} is in six groups already.` } }); if (a && here(c)) draw(c);
}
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
  frinvite: c => invite(c), frshare: (c, d) => { const it = invites().find(w => w.id === d.id); return it ? shareIt(c, it) : refresh(); }, frwait: (c, d) => open('friends', { d: { id: d.id } }), fradder: c => from(c, () => (mine().ok || !names3() ? goAdd() : void nameSheet(() => back(goAdd), 'Next'))),
  // my own link: from Settings, sent, and a new one instead of it (the old one opens nothing any more)
  frmyqr: () => ctx.afterSheet(goAdd), frmine: c => shareMine(c), async frrenew(c) { if (!twice(c, 'frrenew')) return; if (await ask(c, { renew: { code: C.st.me.code } }) && here(c)) shutNow(c); },
  // by name: search and ask, answer (a no shows at once), the name on a card, my own request, and whether they can find me
  // The Marco of somebody in the group: our messages, with the group one step back. No friend yet: a sheet that asks him.
  frmsg(c, d) { const p = groupOf(c.group)?.people.find(it => String(it.n) === String(d.n)); if (!p) return; if (p.friend && person1(p.friend)) return void open('talk', { f: p.friend }); open('addm', { group: c.group, d: { n: p.n, name: p.name } }); },
  async fraddm(c) { const a = await ask(c, { request: { group: c.group, n: c.d.n } }, { need: 'friend', other: noRequest(c.d.name) }); if (!a) return; if (a.friend) { seen(n => befriended(n) && n.friend === a.friend); return here(c) ? void swap(c, 'talk', { f: a.friend }) : refresh(); } c.d.sent = true; if (here(c)) draw(c); },
  frfind: c => search(c), frget: c => askName(c), frreqs: () => open('reqs'), frwho: (c, d) => { const r = reqs().find(q => q.id === d.id); if (r) open('report', { d: { pal: r.name, who: { request: r.id } } }); }, frreq: (c, d) => open('waits', { d: { req: d.id, pal: reqs().find(r => r.id === d.id)?.name ?? 'Your friend' } }),
  async frryes(c, d) { const r = reqs().find(q => q.id === d.id); if (!r) return draw(c); const a = await ask(c, { reply: { id: r.id, yes: true } }, { need: 'friend', other: { many: fullSays(), full: `${r.name} has seven friends already.`, gone: 'That request no longer works.' } }); if (a?.friend) goIn(c, r.name, a.friend); },
  frrno(c, d) { quick({ k: 'rno', race: d.id }); if (c.name === 'reqs' && !reqsIn().length) return shutNow(c); draw(c); hush(c, 450); },
  fradult(c, d, el) { c.d.adult = !c.d.adult; el.setAttribute('aria-checked', c.d.adult); if (c.d.adult) c.el.querySelector('.fst')?.remove(); },
  frfound(c, d, el) { const on = c.d.found = !(c.d.found ?? !!C.st?.me.found); el.setAttribute('aria-checked', on); el.querySelector('.tg').classList.toggle('on', on); },      // only the switch: the name may be half typed
  async frfindme(c) { c.busy = true; const t = await tok(); c.busy = false; if (await ask(c, { up: { name: C.st?.me.name ?? mine().name, tz: ctx.tz(), mid: ctx.mid(), ...t, found: true } })) { if (here(c)) ctx.closePage(); } else if (c.word === 'taken' && here(c)) nameSheet(() => ctx.closePage(2), 'Save', ERR.taken, true); }, frnofind: () => ctx.closePage(),
  // the invite
  fryes: c => (mine().ok ? add(c) : nameSheet(add, `Add ${c.d.by}`)),
  async frno(c) { if (c.name !== 'asked' || c.d.peek) { put({ code: undefined }); return ctx.closePage(true); } quick({ k: 'no', race: c.race }); shutNow(c); },
  frfirst(c) { if (goFriend(c.d.friend, c)) open('habit', { f: c.d.friend, d: { prize: '' } }); else ctx.closePage(true); },
  async frto(c, d) {
    if (!person1(d.id)) { c.busy = true; const { word } = await send(true); await fingerUp(); c.busy = false; if (!here(c)) return; if (!person1(d.id)) { c.status = err(word || 'gone'); return draw(c); } }      // friends since a moment ago: this phone hasn't heard it
    goFriend(d.id, ['invite', 'add'].includes(c.name) ? c : null);
  },
  // the messages (friends-chat.js): the bar that opens them, ready to write (the keyboard comes only right on the tap), the pill, one that didn't get through, and what a held one can do
  // The plus: a habit, or a photo. With only one of them to choose, that one right away.
  frplus(c) {
    if (c.group) return photosOn() ? DO.frcam(c, {}) : draw(c);
    const p = person1(c.f); if (!p) return; const it = extras(p); if (!it.length) { c.status = ERR.many; return draw(c); } if (it.length < 2) return DO[it[0]](c, {});
    open('plus', { f: c.f, d: { it } });
  },
  frtalk: c => { if (!reads(c)) return draw(c); const f = c.group ? null : box1(c); if (f && under(c)?.name === 'talk' && under(c).f === f) { ctx.closePage(); return nowRead(); } const t = f ? open('talk', { f }) : goTalkG(c.group); if (!t) return; t.tapped = Date.now(); t.el.querySelector('.tk-i textarea')?.focus({ preventScroll: true }); }, frpic: (c, d) => open('photo', { ...(c.race ? { f: them(raceOf(c.race))?.friend } : boxed(c)), d: { id: d.id } }),
  frnewest: c => chat.newest(c), fragainst: c => chat.retry(c.f, true),
  async frcopy(c) { const it = under(c), t = chat.find(c.f, c.d.id)?.text ?? ''; let ok = true; try { await navigator.clipboard.writeText(t); } catch { ok = false; } if (!ok) { c.status = 'That didn’t work.'; return draw(c); } if (it) chat.copied(it); if (here(c)) ctx.closePage(); },
  frunsay(c) { const { id } = c.d, m = chat.find(c.f, id), n = under(c)?.name === 'photo' ? 2 : 1; if (m && !m.out) quick({ k: 'unsay', f: c.f, msg: id, m, ...(c.group ? { g: 1 } : {}) }); chat.drop(c.f, id); shutNow(c, n); },
  frtell: c => { if (c.group) { const id = c.d.id, m = chat.find(c.f, id), pal = groupOf(c.group)?.people.find(q => q.n === m?.by)?.name || 'Somebody'; return back(() => open('report', { d: { f: c.f, g: c.group, n: m?.by, pal, who: { group: c.group, msg: id } } })); } const p = person1(c.f), { id } = c.d; back(() => open('report', { d: { f: p.id, pal: p.name, who: { msg: id } } })); },
  // a photo: where from, what for, off it goes. With a habit it ticks that one for today, like the tap on home; one that is done stays done.
  // One that was lost with the app (re): for the same habit again, and it stays until the new one goes.
  frcam: (c, d) => from(c, () => snap({ ...boxed(c), d: d.id ? { re: d.id, at: chat.find(c.f, d.id)?.race ?? '' } : c.race ? { at: c.race } : {} })), frseeagain(c) { chat.seeAgain(c.f, c.d.id); draw(c); }, frshot: (c, d) => shoot(d.v), frfor(c, d) { c.d.at = d.id; draw(c); },
  frafter(c, d) { snap({ d: { all: d.id } }); },      // from home: for everybody at once, each with a picture of their own. What they wrote and I haven't read is fetched first, or mine would hide it
  frsend(c) { if (c.d.all) { const to = photoTo(habitBy(c.d.all)); if (c.gone) return; if (!to.length) { c.status = 'Photos are off right now.'; return draw(c); } c.gone = 1; to.forEach(({ f, r }, i) => { const s = friends().find(q => q.id === f) ?? seatG(groupOf(f)); if (s && chat.unread(s)) chat.peek(f).catch(oops); chat.sendPhoto(f, i ? photo.copy(c.d.pic) : c.d.pic, r); }); return back(() => { ctx.told('Photo on its way.'); withNow(); }); } const p = c.group ? groupOf(c.group) : person1(c.f), r = !c.group && p && shotFor(p).find(q => q.id === c.d.at); if (!p || c.gone) return; if (!photosOn()) { c.status = 'Photos are off right now.'; return draw(c); } c.gone = 1; if (c.d.re) chat.drop(c.f, c.d.re); chat.sendPhoto(c.f, c.d.pic, r, under(c)); const t = c.group ? (c.d.at ?? c.group) && p : r; back(() => { if (t && tick(t)) refresh(); }); },      // the tick last: its hours may be over, then he is asked first, over the page under this one
  frclapmsg(c) { const { id } = c.d; quick({ k: 'clapmsg', f: c.f, msg: id, ...(c.group ? { g: 1 } : {}) }); chat.clapped(c.f, id); if (c.group && c.name === 'msg') return shutNow(c); good(c, c.group ? 'They see it in Marco.' : sees(person1(c.f)?.name ?? 'Your friend')); },
  frnow(c) { const g = groupOf(c.group), it = g && nowIn(g); if (!it) return draw(c); put({ went: { ...Object.fromEntries(Object.entries(C.went ?? {}).filter(([, day]) => day === today())), [g.id]: today() } }); chat.tellAll(c, it[1]); },
  frguest: (c, d) => { if (Date.now() - guestAt > 500) (groupOf(d.id) ? goTalkG : goTalk)(d.id); },
  // a friend's page
  frhabit: (c, d) => { const u = under(c); if (c.name === 'talk' && u?.name === 'pair' && u.race === d.id) { ctx.closePage(); return nowRead(); } goPair(d.id); }, fraskit: (c, d) => open('askit', { race: d.id }), frsee: (c, d) => goAsked(d.id), fradd: (c, d) => { const f = c.f ?? d.id; return from(c, () => open('habit', { f, d: { prize: '' } })); },
  frclapall(c) { for (const m of person1(c.f).races.map(rich).filter(it => it.clap)) clapFor(raceOf(m.id), m.clap); good(c, sees(person1(c.f)?.name ?? 'Your friend')); },
  // asking for a habit
  frpick(c, d) { const f = habitBy(d.id), it = c.name === 'habits' ? under(c) : c; if (!f || !it) return; it.d.habit = f.id; it.d.goal = weekPlan(f); if (it === c) draw(c); else ctx.closePage(); },
  frhabits: c => open('habits', { f: c.f, d: { habit: c.d.habit } }), frdays: c => open('days', { d: { goal: c.d.goal, all: c.name === 'gmake' } }),
  frgoal(c, d) { const it = under(c); if (it) it.d.goal = +d.v; ctx.closePage(); },
  // What they play for. His own words take the place of the list, so one step back from there is the page that asks.
  frstakes(c) { const it = c.name === 'asked' ? raceOf(c.race) : c.name === 'gasked' ? groupOf(c.group) : null; open('stakes', { f: c.f, d: { prize: c.d.prize ?? it?.prize ?? '', group: ['gmake', 'gasked'].includes(c.name) } }); },
  frstake(c, d) { const it = c.name === 'stakes' ? under(c) : c; if (it) it.d.prize = d.v; if (it === c) draw(c); else ctx.closePage(); },
  frown(c) { const p = c.d.prize ?? '', o = { f: c.f, d: { group: c.d.group, text: /^own:/.test(p) && p !== MOVIE ? p.slice(4) : '' } }; if (c.name !== 'stakes') return void open('own', o); const it = swap(c, 'own', o); if (!it) return; hush(it, 450); it.el.querySelector('input')?.focus({ preventScroll: true }); },
  frnew(c) { if (!room()) { c.status = 'Nine habits is the most.'; return draw(c); } resume = { d: c.d, f: c.f, had: habits().length }; return ctx.addHabit(); },
  async frask(c) { const p = person1(c.f), f = habitBy(c.d.habit); if (!p || !f) return draw(c); if (!await request(c, p, f, c.d)) return; if (!here(c)) return refresh(); if (c.d.edit) return void back(() => { withNow(); bell(p.name); }); const u = under(c), more = playing(p).length || withG(p.id).length ? `You asked for ${shortName(f)}.` : ''; if (u?.f === p.id) { u.status = more; back(() => bell(p.name)); } else { goFriend(p.id, c, more); bell(p.name); } },      // with others over the messages the new one isn't seen there yet: said once
  // Said no once: the same question again, as it was. Without that habit of mine there is something to choose first.
  fragain(c) {
    const r = raceOf(c.race), p = person1(them(r)?.friend); if (!p) return; const f = mineLike(r.habit.name), at = anyDay() ? startOf(c.d, mineAt(r.wish)) : undefined, like = { like: r.habit.name, goal: r.habit.goal, prize: r.prize ?? '', start: at };
    if (!f || c.name !== 'askit') { const go = () => open('habit', { f: p.id, d: like }); return c.name === 'askit' ? back(go) : swap(c, 'habit', { f: p.id, d: like }); }
    const b = bring(null, { id: f.id }), it = { what: 'one', how: 'two', habit: { name: r.habit.name, goal: r.habit.goal }, weeks: 1, photos: 0, prize: r.prize || null, friends: [p.id], ...suggest({ start: at }), ...(r.invites === false ? { invites: false } : {}) }, key = 'make:' + JSON.stringify(it);      // it was good once, so it stands there at once
    quick({ k: 'again', race: r.id, f: p.id, habit: f.id, key, make: { cid: cidOf(key), ...it, plan: b.plan, slot: b.slot } }); const fr = ctx.S.fr; fr.slots = { ...fr.slots, [f.id]: b.slot }; fr.one = { ...fr.one, [r.id]: f.id }; ctx.save(); shutNow(c);
  },
  // "Ask again" while nobody answered: next to a name in a group, or for two.
  frreask(c, d) { const id = c.group ?? c.race, f = d.id || undefined; if (reDone(id, f)) return draw(c); later(reKey(id, f), today()); quick({ k: 'reask', race: id, ...(c.group ? { g: true } : {}), ...(f ? { f } : {}) }); draw(c); },
  // From a habit's card on home: to where it is done together. More than one such place: the list of them. The card closes, or it would stand there with what was true before.
  frshared(c, d) {
    const f = habits().find(it => it.id === d.id); if (!f) return; const gs = groupsOf(f), rs = racesOf(f).filter(id => { const r = raceOf(id); return r && !turned(r); });
    back(() => { if (gs.length + rs.length !== 1) return show(); if (gs.length) return void (goGroup(gs[0]) || show()); if (raceOf(rs[0])?.state === 'open' && them(raceOf(rs[0]))) return void open('askit', { race: rs[0] }); goPair(rs[0]); });
  },
  // An invite, or a question nobody answered yet.
  frcancel(c) {
    if (c.d.req) { if (!twice(c, 'frcancel')) return; quick({ k: 'unrequest', race: c.d.req }); return shutNow(c); }
    const it = c.name === 'waits' ? invites().find(w => w.id === c.d.id) : null, race = it ? it.r?.id : c.race; if (it && !twice(c, 'frcancel')) return;
    if (it?.e) { quick({ k: 'uninvite', sends: C.sends }); put({ sends: [] }); } else if (race) quick({ k: 'cancel', race, no: !!raceOf(race)?.declined });
    const u = it && under(c); if (u) u.d.id = undefined; spare().catch(oops); shutNow(c, u && under(u)?.name === 'list' ? 2 : 1);      // opened from the list: back there
  },
  // being asked
  frjoin: c => join(c), frkeep: c => join(c, true), frturn: (c, d) => turnG(c, String(d.v) === '1'), frskip: c => { c.d.skip = !c.d.skip; draw(c); },
  frcounts: c => open('counts', { d: { all: c.d.all, at: c.d.at, pal: c.group ? '' : c.d.by, habit: (c.d.peek?.race ?? groupOf(c.group) ?? raceOf(c.race)).habit.name } }), frcount(c, d) { const it = under(c); if (it) it.d.at = d.v; ctx.closePage(); },
  // the day it starts: mine to suggest, or theirs with my yes
  frstart: c => open('starts', { d: { it: ['habit', 'gmake'].includes(c.name) ? mineAt() : c.name === 'askit' ? mineAt(raceOf(c.race).wish) : c.d.peek?.race ?? raceOf(c.race), start: c.d.start } }), frmonday(c, d) { const it = under(c); if (it) it.d.start = d.v; ctx.closePage(); },
  frin(c) { const id = them(raceOf(c.d.in))?.friend, by = c.d.by, news = () => bell(by); if (!id) return ctx.closePage(true); if (under(c)?.f === id) back(news); else { goFriend(id, c); if (!(c.d.anew && ctx.home(null, news))) news(); } },
  // a group
  frgroup: (c, d) => { if (!goGroup(d.id)) refresh(); }, frgnew: () => (eligible().length > 1 ? open('gmake') : open('update', { d: { names: friends().filter(f => !f.groups).map(f => f.name || 'Your friend') } })), frgask: c => startG(c), frgjoin: c => joinG(c), frgno(c) { quick({ k: 'gno', race: c.group }); shutNow(c); },
  frgwith(c, d) { c.d.with = c.d.with.includes(d.id) ? c.d.with.filter(id => id !== d.id) : [...c.d.with, d.id]; draw(c); },
  frgleave(c) { if (!twice(c, 'frgleave')) return; quick({ k: 'gleave', race: c.group }); ctx.save(); shutNow(c, c.name === 'gdots' ? 2 : 1); },
  // a friend more: the line "With?" on Edit habit, the same behind the three dots, and the switch for the others
  frwith(c, d) {
    const f = habits().find(it => it.id === d.id), t = f && withOf(f).to; if (!f) return; if (t) return void open('gadd', t); if (!mine().ok || !friends().length) return DO.fradder(c); const l = friends().filter(p => couldAsk(f, p.id));
    if (!l.length) return tell(ERR.many); if (l.length < 2) askWith(f, l[0].id); else open('gadd', { d: { habit: f.id } });
  },
  fraddto(c) { const t = c.group ? { group: c.group } : addTo(raceOf(c.race)); if (t) from(c, () => open('gadd', t)); },
  frinv(c, d) {
    const p = friends().find(f => f.id === d.id), f = c.d.habit && habitBy(c.d.habit); if (!p) return refresh(); if (f) return from(c, () => askWith(f, p.id)); const t = c.group ? groupOf(c.group) : raceOf(c.race), name = p.name || 'Your friend'; if (!t?.add) return draw(c);
    if (!p.groups || (t.prize && !p.treats)) { c.status = `${name} needs the new Marco first.`; return draw(c); } quick({ k: 'gadd', race: t.id, g: !!c.group, f: p.id, name }); good(c); withNow();
  },
  frinvites(c) { c.d.inv = c.d.inv === false; draw(c); },
  fropen(c) { if (!twice(c, 'fropen')) return; quick({ k: 'open', race: c.group ?? c.race, g: !!c.group }); good(c, 'Your friends can invite others now.'); },
  // the page for two
  frtick(c) { if (c.group) { const g = groupOf(c.group); if (tick(g)) ticked(c, gap(g.week, today())); return; } const r = raceOf(c.race), m = look(r); if (tick(r)) ticked(c, m.k); },
  frday(c, d) {
    const g = groupOf(c.group), r = g ?? raceOf(c.race), f = habitOf(r), day = addDays(g ? g.week : look(r).from, +d.k), did = !!ctx.S.days[day]?.done?.[f?.id]; if (day > today()) return draw(c); if (!f || (!did && ctx.cant(f, day))) return; if (!did && day === today()) return DO.frtick(c);
    ctx.mark(day, f, !did); ctx.save(); ticked(c, did ? null : +d.k);
  },
  frclap(c, d) { if (c.group) { quick({ k: 'gclap', race: c.group, day: today() }); return good(c, 'They see it in Marco.'); } const r = raceOf(c.race); clapFor(r, d.day); good(c, sees(nameIn(r))); },
  frpoke(c) { if (c.group) { const l = lookG(groupOf(c.group)).people.filter(p => p.nudge && !p.today); quick({ k: 'gpoke', race: c.group }); return good(c, l.length === 1 ? sees(l[0].name) : 'They see it in Marco.'); } const r = raceOf(c.race); quick({ k: 'poke', ...whom(r), name: nameIn(r) }); good(c, sees(nameIn(r))); },
  frfixed: c => good(c, 'It stays. To change it, stop and ask again.'),
  frsunday(c, d) { const day = sunday(raceOf(c.race), d.v === '1'); return sure(c, c.race, day); },
  frgot(c) { if (!twice(c, 'frgot')) return; if (c.group) { const t = groupOf(c.group)?.treat; if (t) quick({ k: 'gsettle', race: c.group, week: t.week }); return good(c, 'All square.'); } const r = raceOf(c.race); if (!r) return; quick({ k: 'got', race: c.race, week: r.past.at(-1)?.week ?? 0, last: r.people.find(p => p.me).state === 'left' && !r.waits }); if (raceOf(c.race)) { good(c, 'All square.'); if (raceOf(c.race).state === 'off') setTimeout(() => { if (here(c) && c.status === 'All square.') good(c); }, 3000); return; } swap(c, 'lost', { paid: c.race, d: { head: 'All square.', line: 'Your habit stays yours.', main: ['frdone', 'OK'] } }); },      // I had stopped: with this the last of it is gone
  frgweek(c) { swap(c, 'group', { group: c.group }); },
  frsharepic(c) { if (c.pic) navigator.share({ files: [c.pic] }).catch(e => { if (!['AbortError', 'InvalidStateError'].includes(e?.name)) good(c, 'That didn’t work.'); }); },
  frweek(c) { seen(n => n.kind === 'off' && n.race === c.race); readOver(c.race); swap(c, 'pair', { race: c.race }); },      // he may have stopped since: the page says so
  // the three dots
  frdots(c) { if (c.group && c.name !== 'photo') return open('gdots', { group: c.group }); if (c.name === 'friends') return open('waits', { d: { id: c.d.id } }); if (c.name === 'add') return open('mycode'); if (c.name === 'photo') return open('msg', { ...boxed(c), d: { id: c.d.id, me: !!chat.find(c.f, c.d.id)?.me } }); if (['friend', 'talk'].includes(c.name)) return open('more', { f: c.f }); { const r = raceOf(c.race); open(canRest(r) || (r && (addTo(r) || (plus() && r.host && r.invites === false && r.state === 'on'))) ? 'dots' : 'stop', { race: c.race }); } pull(true); }, frstop: c => from(c, () => { open('stop', { race: c.race }); pull(true); }), frsees: c => open('sees', { f: c.f }),      // the newest score, for what the sheet says
  async frnews(c, d) {
    if (c.group) { const on = d.v === '1'; if (on && !ctx.pushOn() && !await pushes(c)) return; if (!on || groupOf(c.group)?.muted) quick({ k: 'gmute', race: c.group, on: !on }); return good(c); }
    const pal = c.f, on = d.v === '1'; if (on && !ctx.pushOn() && !await pushes(c)) return;
    if (!on || friends().find(f => f.id === pal)?.muted) quick({ k: 'mute', f: pal, on: !on }); good(c);
  },
  frbreak(c) { const fr = ctx.S.fr; fr.rest = { ...fr.rest, ...Object.fromEntries((c.race ? [habitOf(raceOf(c.race))] : mineIn(person1(c.f))).flatMap(linksOf).map(id => [id, fr.rest?.[id] || today()])) }; ctx.save(); send().catch(oops); ctx.closePage(); },      // the day it began (an older app wrote 1)
  frresume(c) {
    const list = c.group ? [groupOf(c.group)] : c.race ? [raceOf(c.race)] : playing(person1(c.f)), fr = ctx.S.fr, off = new Set(list.flatMap(r => [r.id, ...linksOf(habitOf(r))])); fr.rest = Object.fromEntries(Object.entries(fr.rest ?? {}).filter(([id]) => !off.has(id)));
    for (const r of list) { const f = habitOf(r); if (f?.paused) ctx.wake(f); if (f) continue; if (!room()) { c.status = 'Your list is full. Take one off first.'; ctx.save(); return draw(c); } took(r.id, { f: ctx.newHabit(r.habit.name, r.habit.goal < 7 ? { goal: r.habit.goal } : {}), slot: r.slot, add: true }); }
    ctx.save(); send().catch(oops); if (SHEETS.has(c.name)) ctx.closePage(); else draw(c);
  },
  frremove: c => from(c, () => { open('remove', { f: c.f }); pull(true); }),
  async frremoveyes(c) { const lose = c.cost ?? {}, no = await first(c); if (halts(no) && (no !== 'new' || here(c))) return; if (!await ask(c, { drop: { friend: c.f, lose } }) && c.word !== 'gone') return; if (here(c)) ctx.closePage(true); else refresh(); },
  // Edit's "Delete": a shared habit asks once more, with what it means for the friend.
  frdel(c, d) { const f = habits().find(it => it.id === d.id), id = racesOf(f)[0]; if (id || groupsOf(f).length) { open('stop', { race: id, d: { del: f.id } }); pull(true); } },
  async frstopyes(c) {
    const f = c.d.del && habits().find(it => it.id === c.d.del), lose = c.cost ?? {}, no = await first(c), all = f ? [...new Set([...Object.keys(lose), ...racesOf(f)])] : [c.race], bye = id => put({ bye: { ...C.bye, [id]: lose[id] ?? 0 } });
    if (OVER.includes(no) || (here(c) && (no === 'new' || (!f && (halts(no) || no === 'stop'))))) return;      // the sheet says why
    // My last ticks didn't get through: it ends here now, and the server hears both later, in that order. So deleting a habit works without a connection too, and while Friends is off.
    if (no && !['new', 'bad', 'limit'].includes(no)) all.forEach(bye);
    else for (const id of all) if (!await ask(c, { leave: { race: id, lose: lose[id] ?? 0 } })) { if (OVER.includes(c.word) || (!f && here(c) && c.word !== 'limit')) return; if (c.word !== 'gone') bye(id); }      // "enough for today" keeps nobody in
    if (f) { const out = groupsOf(f); put({ gbye: { ...C.gbye, ...Object.fromEntries(out.map(id => [id, 1])) } }); ctx.remove(f); ctx.save(); out.forEach(leftG); } else if (here(c)) return ctx.closePage(under(c)?.name === 'pair' ? 2 : 1); if (here(c) || (f && ctx.top()?.querySelector('form')?.dataset.id === f.id)) ctx.closePage(true); else refresh();      // Edit goes with its habit
  },
  fraway(c) { const r = raceOf(c.race); if ((r?.owed || r?.waits) && !twice(c, 'fraway')) return; quick({ k: 'away', race: c.race }); ctx.closePage(true); },
  frreport(c) {      // from "Remove", or from a habit that is over with somebody who is no friend any more
    if (!c.f) { const r = raceOf(c.race); return open('report', { race: r.id, d: { pal: palIn(r), who: whom(r) } }); }
    const p = person1(c.f), r = playing(p)[0] ?? p.races.find(it => them(it)?.n); return from(c, () => open('report', { d: { f: p.id, pal: p.name, who: r ? whom(r) : { friend: p.id }, lose: c.cost } }));
  },
  async frwhy(c, d) { const a = await ask(c, { report: { ...c.d.who, why: d.v } }, { need: 'ref' }); if (a && c.d.who.msg) chat.hide(c.d.f, c.d.who.msg); if (a && here(c)) swap(c, 'thanks', { d: { ...c.d, ref: String(a.ref), danger: d.v === 'danger' } }); },
  // Whoever comes here from "Stop" has read there what it costs, and pays no more than that.
  async frblock(c) { if (!twice(c, 'frblock')) return; const no = await first(c); if ((halts(no) && (no !== 'new' || here(c))) || (!await ask(c, { block: { ...(c.d.g ? { group: c.d.g, n: c.d.n } : c.d.f ? { friend: c.d.f } : c.d.who), lose: c.d.lose } }) && !(c.word === 'gone' && c.again))) return; if (here(c)) ctx.closePage(true); },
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
  if (['pair', 'group'].includes(c?.name) && !['frback', 'frdone'].includes(a) && stale()) return;            // left open over midnight: first today's page, then a tap
  if (c) { c.hot = a; c.hotv = el?.dataset.v; c.status = ''; if (c.sureOf && c.sureOf !== a) c.sureOf = null; }
  try { DO[a](c, el?.dataset ?? {}, el)?.catch?.(oops); } catch (e) { oops(e); }
}
const askFor = (c, status) => { c.status = status; draw(c); c.el.querySelector('input')?.focus(); return null; };      // an empty field: it says what's missing, and the cursor stays in it
const clean = t => String(t ?? '').replace(/\s+/g, ' ').trim();
export function submit(form) {
  const c = cur(), name = form.dataset.form; if (!ctx || !c || (c.busy && name !== 'frfind') || !c.el.contains(form)) return; tapped = Date.now(); c.status = ''; for (const f of form.elements) if (f.name) c.d[f.name === 'code' ? 'text' : f.name] = f.value;
  try {
    if (name === 'frsay') return void (Date.now() - (c.tapped ?? 0) < 300 || chat.say(c));      // the bar on their page stands where this one does: a quick second tap on it must not send what was half written
    if (name === 'frcode') code(c.d.text).catch(oops); if (name === 'frname') named(c).catch(oops); if (name === 'frfind') search(c).catch(oops);
    if (name === 'frown') { const t = clean(c.d.own), it = under(c); if (!t) return void askFor(c, 'Your idea first.'); if (it) { it.d.prize = 'own:' + t; it.status = ''; } ctx.closePage(); }
  } catch (e) { oops(e); }
}
// My name, the first time with the box "I'm 18 or older and OK with the rules": nothing is sent before it is ticked. Saved before the first call: a lost answer never makes a second me.
async function named(c) {
  const name = clean(c.d.name), anew = !mine().ok; if (!name) return askFor(c, 'Your name first.'); if (anew && !c.d.adult) { c.status = 'Tick the box first.'; return draw(c); } const fr = mine(), key = fr.key ?? uuid(); if (!fr.key) { put({ who: key }); ctx.S.fr = { ...fr, key, name }; ctx.save(); }
  c.busy = true; const t = await tok(); c.busy = false; if (!pages.includes(c)) return; const a = await ask(c, { up: { name, ...(anew ? { adult: true, terms: 1 } : {}), tz: ctx.tz(), mid: ctx.mid(), ...t, ...(c.d.found === undefined ? {} : { found: c.d.found }), ...(C.code && !mine().ok ? { code: C.code } : {}) } });
  if (!a) return; askedFind(); if (here(c)) return c.go ? c.go(c) : ctx.closePage();
}
// What is being typed stays, also when the page is drawn again.
function typed(e) { const c = cur(), t = e.target; if (!c || !t?.name || !c.el.contains(t)) return; c.d[{ code: 'text', own: 'own' }[t.name] ?? t.name] = t.value; if (c.name === 'add' && (c.d.at || c.status)) { c.d.n = (c.d.n ?? 0) + 1; c.d.at = undefined; c.d.hit = null; c.status = ''; draw(c); } if (t.name === 'own') { c.d.text = t.value; const p = c.el.querySelector('.sp'); if (p) p.textContent = ownSays(t.value); } tapped = Date.now(); }

// ---------- on home ----------
// One piece of news per open of the app, except Sunday's question. What happens once (who won, he's in, he stopped) comes before
// "Missed one", which stays all day; a nudge, a clap or a tick waits. A clap comes right after the nudge that was answered. app.js puts it in Marco's queue and says what else is going on:
// gate = { cue (a habit's hour), miss (a miss line is due), back (the "You're back" day), met (has ticked something before) }
let session = null, one = null, answered = new Set();
export function item(gate = {}) {
  try {
    if (!ctx || !on() || gate.met === false) return null; if (session !== ctx.session()) { session = ctx.session(); one = null; answered = new Set(); }
    for (const it of asking(gate)) if (!answered.has(it.key) && (it.kind === 'sure' || !one || one === it.key || (['poke', 'cheer'].includes(it.kind) && answered.has(one)))) return it; return null;
  } catch (e) { oops(e); return null; }
}
function* asking({ cue, miss, back }) {
  const ofG = kind => unread().flatMap(n => { const g = n.kind === kind && n.group && groupOf(n.group); return g ? [{ kind, key: kind + ':' + n.id, group: g, news: n.id, from: n.from, friend: n.friend, day: n.day, how: n.r, at: n.at }] : []; }), day = today(), put2 = key => C.asked[key] === day; if (C.moved) { if (!cue && !miss && !back && !put2('moved')) yield { kind: 'moved', key: 'moved' }; return; } if (!C.st || !mine().ok) return; const all = races();
  for (const r of all.filter(asks)) if (!put2('sure:' + r.id) && (!cue || Date.parse(r.closing.close) - Date.now() < 2 * HOUR)) yield { kind: 'sure', key: 'sure:' + r.id, race: r };
  if (cue) return; const fresh = unread(), of = (kind, ok = () => true) => fresh.flatMap(n => { const r = n.kind === kind && all.find(it => it.id === n.race); return r && ok(n, r) ? [{ kind, key: kind + ':' + n.id, race: r, news: n.id, how: n.r, at: n.at }] : []; });
  yield* of('week'); for (const g of groups()) if (tells7(g)) yield { kind: 'crowns', key: `crowns:${g.id}:${g.last.week}`, group: g }; for (const r of asksMe()) if (!put2(askKey(r))) yield { kind: 'asked', key: askKey(r), race: r }; for (const { g, p } of ideas()) if (!put2('swap:' + g.id)) yield { kind: 'swap', key: `swap:${g.id}:${p.n}`, group: g, from: p.name, friend: p.friend, offer: p.offer }; for (const g of asksG()) if (!put2('asked:' + g.id)) yield { kind: 'asked', key: 'asked:' + g.id, group: g, from: g.by }; yield* of('off', (n, r) => r.state === 'off'); yield* of('joined', (n, r) => r.state === 'on' && !r.past.length); for (const n of fresh.filter(befriended)) yield { kind: 'friends', key: 'friends:' + n.id, news: n.id, friend: n.friend, how: friends().find(f => f.id === n.friend).name || 'your friend' }; yield* ofG('joined');
  if (miss || back) return; const near = n => String(n.at).slice(0, 10) >= addDays(day, -1), own = it => habitOf(it.group ?? it.race)?.id ?? '';
  yield* joined([...of('poke', (n, r) => r.state === 'on' && near(n)), ...ofG('poke').filter(it => it.group.on && near(it))], own);
  yield* joined([...of('cheer', (n, r) => r.state === 'on' && n.day >= addDays(day, -2)), ...ofG('cheer').filter(it => it.day >= addDays(day, -2))], () => '', own);
  yield* of('did', (n, r) => n.day === day && r.state === 'on'); yield* ofG('did').filter(it => it.day === day);
}
// The same from several friends is one: all nudges for a habit of mine (by), and all claps. The first of them stands beside my Marco, names = all of them, ids = all their news.
function joined(list, by, own) {
  const all = new Map(), who = it => it.friend ?? them(it.race)?.friend ?? it.from, name = it => it.from || nameIn(it.race); for (const it of [...list].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) all.set(by(it), [...(all.get(by(it)) ?? []), it]);
  return [...all.values()].map(l => { const each = l.filter((it, i) => l.findIndex(q => who(q) === who(it)) === i); return { ...l[0], ids: l.map(it => it.news), names: each.map(name), mixed: each.length > 1 && !!own && new Set(l.map(own)).size > 1 }; });
}
// What home's words need of a group: whoever it is about, and how it stands.
const homeG = it => { const m = lookG(it.group), name = it.from || 'Your friend', on = it.group.start; return { name, pal: name, all: and(m.names), habit: m.habit, goal: m.goal, tile: m.tile, main: m.main, clap: m.clap, kind: on > today() ? 'warm' : 'on', on: startDay(on, today()), k: on === today() ? 0 : 1 }; };
const sayKind = kind => (kind === 'cheer' ? 'clap' : kind);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Another treat on home: theirs, or that they keep the one there is. null = the usual words.
function turnSays(it) {
  if (it.kind === 'swap') return [swapped(it.offer, it.group.prize).title, `${it.from} is in for ${it.group.habit.name}.`, 'See it', 'Later']; if (it.kind !== 'asked') return null;
  const r = it.race, g = it.group; if (r?.was && r.was !== 'kept') return [swapped(r.prize, r.was).title, `${nameIn(r)} is in for ${r.habit.name}.`, 'See it', 'Later'];
  return r?.was === 'kept' || g?.offer === 'kept' ? [words('asked', g ? homeG(it) : look(r))[0], keeps(g ? it.from || 'Your friend' : nameIn(r), (r ?? g).prize), 'See it', 'Later'] : null;
}
// The question itself, ready to be put in, with the friend's Marco next to mine. Once it is on screen it is this open's news.
// day = that tap is a tick: mint, as on the page for two. Everything else of theirs is lavender.
export function itemHtml(it) {
  if (it.kind !== 'sure') one = it.key;
  try { const m = it.group ? homeG(it) : it.race ? look(it.race) : null, [t, s, main, side] = turnSays(it) ?? words(sayKind(it.kind), it.mixed ? { ...m, habit: '' } : m, it.how, it.names), day = it.kind === 'sure' || (['poke', 'did'].includes(it.kind) && m?.main?.[0] === 'frtick'), b = (cls, v, tx) => (tx ? `<div class="${cls}" data-act="frhome" data-v="${v}" role="button">${esc(tx)}</div>` : ''); return { t: esc(stop(t)), s: esc(stop(s)), main: b(day ? 'pri did' : 'pri', 'main', main), side: b('lt', 'side', side) }; } catch (e) { oops(e); return { t: '', s: '', main: '', side: '' }; }
}
async function answer(it, yes) {
  answered.add(it.key); if (it.ids) seen(n => it.ids.includes(n.id)); const r = it.race && raceOf(it.race.id), read = () => seen(n => n.id === it.news || (it.kind === 'poke' && n.kind === 'poke' && n.race === r?.id) || (it.kind === 'off' && n.kind === 'off' && kin(r?.id).includes(n.race)) || (it.kind === 'cheer' && n.kind === 'cheer' && them(raceOf(n.race))?.friend === them(r)?.friend) || (r && ['did', 'cheer'].includes(it.kind) && n.kind === it.kind && n.group && n.friend && n.friend === them(r)?.friend));      // one clap of theirs covers all they saw that day
  if (it.kind === 'moved') { later('moved', today()); return yes ? void open('moved') : ctx.render(); }
  if (it.kind === 'friends') { read(); return yes && goFriend(it.friend) ? undefined : ctx.render(); }
  if (it.group) return answerG(it, yes);
  if (!r) { read(); return ctx.render(); }
  if (it.kind === 'asked') { if (yes) return void goAsked(r.id); later(askKey(r), today()); return ctx.render(); }
  if (yes && it.kind === 'cheer') { read(); ctx.render(); return bell(nameIn(r)); }      // whoever likes a clap may want the next one on the phone: asked once, only if news is off
  if (yes && it.kind === 'week') return void goPair(r.id);      // the week's page first: what came after it ("Sam stopped.") is only read once it has been shown
  if (it.kind === 'sure') { sure(null, r.id, sunday(r, yes)).catch(oops); return ctx.render(); }
  if (yes && it.kind === 'joined' && them(r)?.friend && goFriend(them(r).friend)) return void read();      // its page says who's in, so it is read there
  read(); if (!yes || it.kind === 'cheer') return ctx.render(); if (['joined', 'off'].includes(it.kind)) return void goPair(r.id);
  const m = look(r); if (m.main?.[0] === 'frtick' && tick(r)) return ctx.render(); if (it.kind === 'did' && m.main?.[0] === 'frclap') { clapFor(r, m.main[2].day); return ctx.render(); } goPair(r.id);
}
// A tick or a clap of theirs says the same in every group we share: read once.
function answerG(it, yes) {
  const g = groupOf(it.group.id), go = () => { if (!goGroup(it.group.id)) ctx.render(); }; if (['asked', 'swap'].includes(it.kind)) { if (yes) return go(); later(`${it.kind}:${it.group.id}`, today()); return ctx.render(); } if (it.kind === 'crowns') { if (yes) return go(); later('crown:' + it.group.id, it.group.last.week); return ctx.render(); }
  seen(n => n.id === it.news || (['did', 'cheer'].includes(it.kind) && n.kind === it.kind && n.group && n.day === it.day && n.friend && n.friend === it.friend)); if (!yes || !g) return ctx.render(); if (it.kind === 'cheer') { ctx.render(); return bell(it.from); } if (it.kind === 'joined') return go();
  const act = lookG(g).main[0]; if (act === 'frtick' && tick(g)) return ctx.render(); if (it.kind === 'did' && lookG(g).clap) { quick({ k: 'gclap', race: g.id, day: today() }); return ctx.render(); } go();
}
const guard = (job, no) => { try { return on() && !C.moved && C.st ? job() : no; } catch (e) { oops(e); return no; } };
// Home's top right: the Marco of my only friend. '' = nobody yet, or several: the two people.
export const head = () => guard(() => { const all = people(); return all.length === 1 ? headFace({ f: faces(all[0].races.map(look)).him, look: lookOf(all[0].id), name: all[0].name, n: count() }) : ''; }, '');
// The groups somebody wrote in; one whose news I switched off never calls from home.
const writers = () => groups().filter(g => talks(g) && !g.muted).map(seatG).filter(g => chat.unread(g));
// New messages from all of them, on the sign.
export const count = () => guard(() => (chatOn() ? Math.min(99, friends().reduce((n, f) => n + chat.unread(f), 0)) : 0) + writers().reduce((n, g) => n + chat.unread(g), 0), 0), counted = () => (head() ? '' : badge(count()));
// Whoever wrote stands beside my Marco until the chat was opened: of several the newest. He is there when home opens; later he only comes in when nobody has
// touched the screen for 2 seconds, so he never stands under a finger. asks = Marco asks something himself: then only how many.
let inside = null, guestAt = 0, soonIn = 0;
export const guest = asks => guard(() => {
  const all = [...(chatOn() ? friends().filter(f => chat.unread(f)) : []), ...writers()].sort((a, b) => Date.parse(b.last?.at ?? 0) - Date.parse(a.last?.at ?? 0) || (b.last?.n ?? 0) - (a.last?.n ?? 0)); let f = all[0]; const wait = 2000 - (Date.now() - touched);
  if (f && inside !== null && f.id !== inside && (pressed() || wait > 0)) { clearTimeout(soonIn); soonIn = setTimeout(() => { if (ctx.clear()) ctx.render(); }, Math.max(wait, 200) + 50); f = all.find(it => it.id === inside); }
  if ((f?.id ?? '') !== inside) { inside = f?.id ?? ''; guestAt = Date.now(); } if (!f) return '';
  const g = groupOf(f.id), by = g?.people.find(p => p.n === f.last?.by); if (g) return guestHtml({ id: g.id, f: lookG(g).people.find(p => p.n === by?.n)?.f || 'calm', look: by?.look, name: by ? short(by.name) : g.habit.name, n: chat.unread(f), ...said(f.last, asks), asks });
  return guestHtml({ id: f.id, look: f.look, f: faces(races().filter(r => them(r)?.friend === f.id).map(look)).him, name: f.name || 'Your friend', n: chat.unread(f), ...said(f.last, asks), asks });
}, '');
// The words over him, or a small picture and what it is for.
function said(m, asks) { if (!m || m.me || !m.photo) return { text: textOf(m).replace(/\b(https?:\/\/|www\.)\S+/gi, 'Link') }; if (!asks) photo.want(m.photo); return photo.isGone(m.photo) ? { text: '' } : { photo: true, src: photo.pic(m.photo)?.src, text: m.habit || 'Photo' }; }
// A tile on home: the letter of every friend who does it with me, and what stands under its name ('' = its own line stays).
// A break from the challenge this habit is in: 1 = this week, 0 = from Monday, null = none (the weekly-goal message stays quiet then).
export const breakSince = f => guard(() => linksOf(f).map(id => mine().rest?.[id]).filter(isDay).sort()[0] ?? null, null);      // the day he tapped it, also while it hasn't begun
export const breakOf = f => guard(() => { const id = racesOf(f).find(id => mine().rest?.[id]), r = id && raceOf(id); return r ? +!!r.people.find(p => p.me)?.out : groupsOf(f).some(id => mine().rest?.[id]) ? 1 : null; }, null);      // the week that runs, also while last week still waits for its winner
export const tile = f => guard(() => { const gs = groupsOf(f).map(groupOf).filter(g => g?.on && !coming(g)).map(lookG), pals = gs.flatMap(m => m.people.filter(p => !p.me && p.state === 'in').map(p => p.name)), asked = gs.flatMap(m => m.people.filter(p => !p.me && p.state === 'asked').map(p => p.name)), did = gs.flatMap(m => m.people.filter(p => !p.me && p.state === 'in' && p.today).map(p => p.name)); return tiles(racesOf(f).map(raceOf).filter(r => r?.state === 'on' && !turned(r)).map(look).sort((a, b) => (a.name < b.name ? -1 : 1)), pals.length ? { names: pals, asked, did, line: lineG(gs) } : null); }, null);
// One habit in several groups: one line for all of them, and everybody in it counts once.
const lineG = gs => { const on = gs.filter(m => m.kind === 'on' && m.of > 1); if (on.length < 2) return gs.find(m => m.tile)?.tile ?? ''; const all = new Map(on.flatMap(m => m.count).map(p => [p.me ? '' : p.friend ?? p.name, p.today])), did = [...all.values()].filter(Boolean).length; return did ? `${did} of ${all.size} today` : ''; };
// The button on home after a Done: only for a habit somebody else does too, while photos are on, and till one went out for it today.
const canPic = f => { const to = photoTo(f); return to.length > 0 && !to.some(t => chat.sentToday(t.f, t.r)); };
// Done, and no photo of it yet: the habit's page with a friend or a group offers it beside the nudge or the clap, for as long as it is today (2026-12-30, Ori: "you didn't know to add a photo").
const half = t => { const s = t.replace(/ friends$/, ''); return s.length < 11 ? s : s.replace(/^(\S+ \S+).*$/, '$1'); };      // on half a button: "Nudge 7", "Nudge", "Clap": more doesn't fit on the smallest phone
function picToo(m, f) {
  if (!f || !ctx.S.days[today()]?.done?.[f.id] || !canPic(f)) return; const go = ['frafter', '📷 Add photo', { id: f.id }], [act, text] = m.main ?? [];
  if (!act || act === 'frback') Object.assign(m, { side: act ? null : m.main, main: go }); else if (['frpoke', 'frclap'].includes(act)) Object.assign(m, { main: [act, half(text)], side: go });
}
export const photoPill = f => guard(() => { return canPic(f) ? tap('pill', 'frafter', `${svg(IC.cam, 21, 2)}Add photo`, { id: f.id }) : ''; }, '');
// Who does this habit with me? { name, days } or null. A question nobody answered yet counts too.
export const sharedWith = f => guard(() => { const id = racesOf(f)[0], r = id && raceOf(id); const g = !r && groupOf(groupsOf(f)[0]); return r ? { name: palIn(r), days: r.habit.goal } : g ? { name: 'the group', days: g.habit.goal } : null; }, null);
export const visitorOf = it => guard(() => {
  if (!it || ['sure', 'off', 'moved', 'crowns'].includes(it.kind)) return ''; const p = person1(it.friend ?? them(raceOf(it.race?.id) ?? it.race)?.friend), q = !p && it.group ? groupOf(it.group.id)?.people.find(o => !o.me && o.name === it.from) : null, e = { poke: '👋', cheer: '👏' }[it.kind], f = ['cheer', 'friends', 'joined'].includes(it.kind) ? 'proud' : p ? faces(p.races.map(look)).him : 'calm'; return visitor({ f, look: lookOf(p?.id) ?? q?.look, name: p?.name ?? it.from ?? nameIn(it.race), n: wrote(p?.id).n, e });
}, ''), smiles = it => it?.kind === 'cheer';      // smiles = my own Marco does, while it stands there
// "With?" on Edit habit: everybody who does it with me, whoever is only asked a little dimmer, and the way to one more. Three names at most, or how many more. to = where a friend comes in.
const addTo = r => { if (!r || !plus()) return null; const g = r.into && groupOf(r.into); return g?.add ? { group: g.id } : r.add ? { race: r.id } : null; }, couldAsk = (f, id) => { const p = person1(id); return !!p && !p.ex && roomWith(p) && fitting(p).includes(f); }, invRow = d => (plus() ? { inv: d.inv !== false } : {});
const askWith = (f, id) => open('habit', { f: id, d: { prize: '', habit: f.id, goal: weekPlan(f), edit: 1 } });
function withOf(f) {
  const gs = groupsOf(f).map(groupOf).filter(Boolean), rs = racesOf(f).map(raceOf).filter(r => r && !turned(r)), all = [...gs.flatMap(g => g.people.filter(p => !p.me).map(p => [p.name, p.state === 'in', p.friend])), ...rs.flatMap(r => [[nameIn(r), r.state === 'on', them(r)?.friend], ...(r.adding ?? []).map(p => [p.name, false, p.friend])])];
  const names = []; for (const [name, inn, id] of all.sort((a, b) => b[1] - a[1])) if (!names.some(p => (id ? p.id === id : p.name === name))) names.push({ name: name || 'Your friend', inn, id }); const g = gs.find(q => q.add); return { names, to: g ? { group: g.id } : rs.map(addTo).find(Boolean) ?? null };
}
export const withRow = f => guard(() => {
  if (!f || !plus()) return ''; const { names, to } = withOf(f), alone = !names.length && !linksOf(f).length, add = alone ? plain(f) && inviting() : !!to && !f.paused; if (!names.length && !add) return ''; const l = names.length > 3 ? names.slice(0, 2) : names;
  return `<div class="whn who"><div class="whq">With?</div><div class="wch">${l.map(p => `<span class="wc${p.inn ? '' : ' as'}">${esc(short(p.name))}</span>`).join('')}${names.length > l.length ? `<span class="wc">+${names.length - l.length}</span>` : ''}${add ? tap('wc add', 'frwith', alone ? '+ Add a friend' : '+ Add', { id: f.id }) : ''}</div>${names.length ? '<small class="only">Changes here are only for you</small>' : ''}</div>`;
}, '');
// Who did it today, by first name: for the small line on home.
export const didIt = f => guard(() => { const gs = groupsOf(f).map(groupOf).filter(g => g?.on && !coming(g)).map(lookG), rs = racesOf(f).map(raceOf).filter(r => r?.state === 'on' && !turned(r)).map(look); return [...new Set([...gs.flatMap(m => m.people.filter(p => !p.me && p.state === 'in' && p.today).map(p => p.name)), ...rs.filter(m => m.him.today).map(m => m.name)])].map(short); }, []);
// Under the name on a habit's card: who does it with me, and the way there. Nobody yet: the way to ask somebody (2026-12-30, Ori).
export const cardRow = f => guard(() => {
  if (!f) return ''; const { names } = withOf(f), links = linksOf(f).length; if (!links) return plus() && plain(f) && inviting() ? tap('sub2 wf solo', 'frwith', '<span>+ Do it with a friend</span>', { id: f.id }) : '';
  const did = didIt(f), l = names.length > 3 ? names.slice(0, 2) : names, call = l.map(p => short(p.name)), more = names.length - l.length, text = !names.length ? 'Nobody joined yet' : `${names.some(p => p.inn) ? 'With' : 'Asked'} ${more ? `${call.join(', ')} +${more}` : and(call)}`;
  return tap('sub2 wf', 'frshared', `${l.length ? `<i class="wfs">${l.map((p, i) => `<em class="${!p.inn ? 'ask' : did.includes(call[i]) ? 'dn' : ''}">${esc([...p.name][0].toUpperCase())}</em>`).join('')}</i>` : ''}<span>${esc(text)}</span>${svg(IC.go, 16, 2.6, '#C3B1FF')}`, { id: f.id });
}, '');
// The page stays open while a friend is asked over it: its line says the new thing.
function withNow() { const pic = document.querySelector('.cy-h .pill'), o = document.querySelector('.open2.cy .wf'), g = o && habits().find(it => it.id === o.dataset.id), n = g && cardRow(g); if (n && n !== o.outerHTML) o.outerHTML = n;
  if (pic && !photoPill(habits().find(it => it.id === pic.dataset.id))) pic.remove();      // it went out
  const w = document.querySelector('.se.edit .who'), f = w && habits().find(it => it.id === w.closest('form').dataset.id), t = f && withRow(f); if (t && t !== w.outerHTML) w.outerHTML = t; }
export const hasLink = () => guard(() => !!mine().ok && !!myLink(), false);
export const myName = () => guard(() => (mine().ok ? C.st.me.name : ''), '');
export function dot() { try { return on() && (!!C.moved || (!!C.code && inviting() && !full() && !(shutCode === C.code && people().length)) || asksMe().length > 0 || asksG().length > 0 || ideas().length > 0 || reqsIn().length > 0 || groups().some(tells7) || unread().some(n => ['week', 'off', 'joined', 'poke', 'did', 'cheer'].includes(n.kind)) || races().some(asks)); } catch (e) { oops(e); return false; } }

// ---------- start ----------
// hands: { S, update(fn), save, render, page, top, closePage, clear, today, session, mins, tz, mid, cant, mark, done, remove, wake, newHabit,
//   signedIn, token, addHabit, home(friend, then), isNew, hi, hello, afterSheet, asked, backup { ok, own, find, ask }, desk, deskNow, pushOn, pushOk, askPush, blocked }
export function init(hands) {
  chat.init({ get C() { return C; }, pal: c => pal1(c)?.id, get tried() { return tried; }, get lost() { return lost; }, get missed() { return missed; }, get cameAt() { return cameAt; }, talk: () => { tidyPages(); return pages.findLast(c => c.name === 'talk') ?? null; }, photos: () => photosOn(), runs: id => raceOf(id)?.state === 'on', came: () => { const c = cur(); if (!c || ['list', 'friend', 'talk', 'photo', 'group', 'pair'].includes(c.name)) refresh(); }, large: (c, id) => open('photo', { ...boxed(c), d: { id } }), shut: () => ctx.closePage(), patch, leaving: id => C.acts.some(a => a.k === 'unsay' && a.msg === id), going: id => C.acts.some(a => a.k === 'unsay' && a.msg === id && !a.done), clap: id => C.acts.some(a => a.k === 'clapmsg' && a.msg === id), load, put, post, send, pull, cur, draw, may, auto, resting, today, uuid, oops, friend: id => friends().find(f => f.id === id) ?? seatG(groupOf(id)), group: id => groupOf(id), menu: (c, id) => open('msg', { ...boxed(c), d: { id, me: !!chat.find(c.f, id)?.me } }) });
  ctx = hands; load(); person(); lockScreen(); if (!codes()) return;
  order.init({ can: () => cur()?.name === 'list' && !cur().busy, drop: (shown, id) => { if (id) { const l = friends(); ctx.S.fr = { ...mine(), ord: order.moved(l.map(f => f.id), mine().ord, shown, id, l.filter(f => wrote(f.id).n).map(f => f.id)) }; ctx.save(); } if (cur()?.name === 'list') draw(cur()); } });
  addEventListener('pointerdown', () => { finger = touched = Date.now(); if (slow && cur()) { slow = false; clearTimeout(ears); ears = 0; hear(); } }, true); for (const it of ['pointerup', 'pointercancel']) addEventListener(it, lifted, true);
  addEventListener('popstate', () => { if (resume && !leaving && !ctx.top()) return settled(); if (!leaving) nowRead(); setTimeout(settled, 30); });      // a new habit for a friend: back there at once, home isn't seen in between
  addEventListener('storage', e => { if (e.key === BOX) { load(); refresh(); } });
  addEventListener('online', () => { returned('net'); if (!on() || document.hidden) return; if (may()) carryOn(); chat.retry(); if (lost || (plays() && unsent())) { if (auto()) send().catch(oops); } else pull(); }); addEventListener('offline', isDark);
  addEventListener('pageshow', e => { if (e.persisted) returned(); }); addEventListener('focus', () => returned('focus'));
  document.addEventListener('visibilitychange', () => { if (document.hidden && on()) { hid++; for (const [id, go] of hurry) if (!behind(id)) go().catch(oops); leave(); } if (document.hidden) { hidAt = Date.now(); badAt = 0; if (lost && navigator.onLine !== false) { lost = false; refresh(); } chat.away(); } else { inside = null; returned(); hear(true); } });
  document.addEventListener('input', typed);
  const vv = window.visualViewport, lift = () => document.documentElement.style.setProperty('--kb', keys(vv) + 'px'); if (vv) for (const it of ['resize', 'scroll']) vv.addEventListener(it, lift);      // a sheet stands on the keyboard
}
