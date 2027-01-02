// Marco's brain: turns everything on this phone into a compact text digest for the chat.
// Reviewed 2026-12-17 by three reviewers (Claude Opus, Fable, adversarial QA); fixes from that review are in here.
//
// Patterns: see the rules above patterns(). Born from OMNI's correlation engine, which showed the same link many
// times, flipped, with no direction. Known-truth suite: tools/brain-truth.mjs (must pass before any change here).
//  - gut is only asked after a rough day, so it's reported as a count, never compared.
//  - belly = a gut note from chat, any day (1 bad, 2 meh, 3 good + a few words). Too irregular for the stats: it goes
//    in the day rows, with what was eaten that day and the day before, so Marco can spot food links himself.
import { goalLine, boardLine, okFoods, KEYS5 } from './board.js';
import { onDay, unsure, hkind, atOf, nameTime, setupFor, scheduleText } from './habit.js';
import { tidyLink } from './link.js';
import { HABITS } from './friends-rules.js';
import { okLook } from './looks.js';
import { okWeeks } from './runs.js';
import { okRank } from './ranks.js';
import { hoursOn, hoursToday, okHours, okPlace, stateOf, within } from './hours.js';
const pad = n => String(n).padStart(2, '0');
export const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// The day starts at 4 AM (Ori, 2026-12-17): something ticked at 1 AM still counts for the day before.
// A phone linked to a real Marco uses his clock instead: his time zone and his midnight, so both always mean the same day.
export const DAY_START_H = 4;
let ZONE = null, zf = null;                               // zf reads his clock; a zone this phone doesn't know = the phone's own clock
export function setClock(zone) {
  ZONE = zone || null; zf = null; if (!zone) return;
  try { zf = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch {}
}
export const marcoClock = () => !!ZONE;
export function wall(now = new Date()) {                  // the clock on the wall (Marco's when linked), as a local Date
  if (!zf) return now;
  const p = {}; for (const x of zf.formatToParts(now)) p[x.type] = +x.value; return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
export const dayNow = (now = new Date()) => (ZONE ? wall(now) : new Date(now.getTime() - DAY_START_H * 3600e3));
export const todayKey = (now = new Date()) => dk(dayNow(now));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ---------- to-dos with a time (made in chat only; Ori, 2026-12-23) ----------
// { on: "2026-12-30", at: 900 } = one ping at 3pm that day. Both are the clock on the wall, so at 1 AM "today" is the new date
// (Solo's own day starts at 4 AM). Off home until its day, then a to-do like any other.
export const clock = m => { m = ((m % 1440) + 1440) % 1440; return `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + pad(m % 60) : ''}${m < 720 ? 'am' : 'pm'}`; };
export const calDay = (now = new Date()) => dk(wall(now));
export const ahead = (t, now = new Date()) => { const w = wall(now), k = dk(w); return !!t?.on && (t.on > k || (t.on === k && t.at > w.getHours() * 60 + w.getMinutes())); };
export const byTime = (a, b) => (a.on === b.on ? a.at - b.at : a.on < b.on ? -1 : 1);
// "3pm" today, "tomorrow 3pm", "Wed 3pm" in the next 6 days, else "Dec 30, 3pm".
export function whenTx(t, now = new Date()) {
  const n = Math.round((new Date(t.on + 'T12:00') - new Date(calDay(now) + 'T12:00')) / 864e5), d = new Date(t.on + 'T12:00');
  return n === 0 ? clock(t.at) : n === 1 ? `tomorrow ${clock(t.at)}` : n > 1 && n < 7 ? `${WD[d.getDay()]} ${clock(t.at)}` : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${clock(t.at)}`;
}
const clean = s => String(s).replace(/[\r\n\t]+/g, ' ').replace(/"/g, "'").trim();

function lastDays(n, from = new Date()) {
  const out = [], d = new Date(from);
  for (let i = 0; i < n; i++) { out.push(dk(d)); d.setDate(d.getDate() - 1); }
  return out;                                                     // newest first
}

// Short names for the AI: h1..h6 for habits, t1.. for to-dos. chatAct maps them back.
export function aliases(S) {
  const h = {}, t = {};
  S.habits.forEach((x, i) => { h['h' + (i + 1)] = x.id; });
  S.todos.filter(x => !x.done).filter((x, i) => i < 30 || x.on).slice(0, 50).forEach((x, i) => { t['t' + (i + 1)] = x.id; });
  return { h, t, hOf: id => Object.keys(h).find(k => h[k] === id) };
}

// Seeded random numbers, so the same data always gives the same answer.
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296; }
// Permutation test. pairs: [groupBool, value, stratum, dayIndex, block]. Returns { p, gap } (gap = with - without).
//  - values are first detrended (centred on their two-week block), so "both slowly got better" isn't a finding;
//  - labels are only shuffled WITHIN a stratum (the control: what already happened, x weekday/weekend), and
//    values are centred on their stratum's mean, so weekends or an earlier cause can't pass as this one;
//  - streaks: if both series run in streaks, neighbouring days aren't separate evidence, so the result is
//    weakened by Bartlett's factor (1 + r1*r2) / (1 - r1*r2) from each series' day-to-day correlation.
const ncdf = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const q = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
const nquant = p => { let lo = -9, hi = 9; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (ncdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; };
function lag1(pairs, f) {                                         // day-to-day correlation over consecutive days
  const by = new Map(pairs.map(p => [p[3], f(p)])), x = [], y = [];
  for (const [d, v] of by) if (by.has(d + 1)) { x.push(v); y.push(by.get(d + 1)); }
  if (x.length < 8) return 0;
  const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; });
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}
const centre = (v, keyOf) => { const g = {}; v.forEach((x, i) => (g[keyOf(i)] ??= []).push(i));
  for (const ix of Object.values(g)) { const m = ix.reduce((a, i) => a + v[i], 0) / ix.length; ix.forEach(i => { v[i] -= m; }); } return g; };
function perm(pairs, seed, R = 2000) {
  const v = pairs.map(p => p[1]);
  centre(v, i => pairs[i][4]);                                    // detrend
  const groups = centre(v, i => pairs[i][2]);                     // like with like
  const g = pairs.map(p => p[0]), n1 = g.filter(Boolean).length, tot = v.reduce((a, b) => a + b, 0);
  const gapOf = lab => { let s = 0; lab.forEach((x, i) => { if (x) s += v[i]; }); return s / n1 - (tot - s) / (v.length - n1); };
  const idx = Object.values(groups).filter(ix => ix.length > 1);
  const gap = gapOf(g), obs = Math.abs(gap), r = rng(seed), lab = g.slice();
  let hit = 0;
  for (let k = 0; k < R; k++) {
    for (const ix of idx) for (let a = ix.length - 1; a > 0; a--) { const b = Math.floor(r() * (a + 1)); [lab[ix[a]], lab[ix[b]]] = [lab[ix[b]], lab[ix[a]]]; }
    if (Math.abs(gapOf(lab)) >= obs - 1e-9) hit++;
  }
  let p = (hit + 1) / (R + 1);
  const rr = lag1(pairs, q => q[0] ? 1 : 0) * lag1(pairs, q => q[1]);
  if (rr > 0) p = Math.min(1, 2 * (1 - ncdf(nquant(1 - p / 2) / Math.sqrt((1 + rr) / (1 - rr)))));
  return { p, gap };
}

// Patterns, built to avoid OMNI's problem (the same link shown 4 times, flipped, in an endless loop):
//  1. Forward in time only. A day runs: last night's sleep -> today's habits -> how today went -> tonight's sleep.
//  2. No echoes: each link is checked against what already happened (yesterday's habit, last night's sleep).
//  3. One line per thing you can change (sleep or a habit), listing everything it leads to. Both directions of
//     one link ("sleep -> Gym" and "Gym -> sleep") become one "feeds each other" line, never two.
//  4. Only differences big enough to notice in real life (MIN), and one "start here": the thing that leads to the
//     most. Never "how the day went" as a cause: that's the result we care about, not a lever.
const Q = 0.05;                                                    // false-finding rate (Benjamini-Hochberg)
const MIN = { day: 0.3, sleep: 0.3, habit: 0.2 };                  // smallest difference worth saying (1-3 scale / share)
export function patterns(S, keys, today, raw = false) {
  const past = keys.filter(k => k !== today && S.days[k]);
  const pos = Object.fromEntries(keys.map((k, i) => [k, i]));     // 0 = today, counting back
  const shift = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dk(d); };
  const D = k => S.days[k], done = (k, h) => !!D(k)?.done?.[h.id];
  const we = k => { const w = new Date(k + 'T12:00').getDay(); return w === 0 || w === 6 ? 'we' : 'wd'; };
  const row = (k, x, y, ctl) => [x, y, `${we(k)}:${ctl}`, -pos[k], Math.floor(pos[k] / 14)];
  const cnt = (ks, f) => `${ks.filter(f).length} of ${ks.length}`;
  const habits = S.habits.filter(h => !h.check);
  const tests = [];
  const add = (t, ks, xf, yf, ctl, seed) => {
    const rows = ks.map(k => row(k, xf(k), yf(k), ctl(k)));
    const y = rows.filter(r => r[0]).length;
    if (y < 7 || rows.length - y < 7) return;
    tests.push({ ...t, ks, xf, yf, ctl, seed, ...perm(rows, seed) });
  };
  const withDay = past.filter(k => D(k).day != null), withSleep = past.filter(k => D(k).sleep != null);
  const sleptTonight = past.filter(k => D(shift(k, 1))?.sleep != null);
  // Sleep is compared as "great vs not", or "rough vs not" for someone who rarely sleeps great (Fable round 4).
  const split = withSleep.filter(k => D(k).sleep === 3).length >= 7 ? 3 : 1, good = k => split === 3 ? D(k).sleep === 3 : D(k).sleep !== 1;
  const SL = split === 3 ? 'great sleep' : 'okay-or-better sleep';
  // last night's sleep -> how today went (control: yesterday's day)
  add({ lever: 'sleep', to: 'day' }, withDay.filter(k => D(k).sleep != null), good, k => D(k).day, k => D(shift(k, -1))?.day ?? 'u', 7);
  habits.forEach((h, i) => {
    // last night's sleep -> doing the habit today (control: did it yesterday)
    add({ lever: 'sleep', to: 'habit', h }, withSleep, good, k => done(k, h) ? 1 : 0, k => D(shift(k, -1)) ? +done(shift(k, -1), h) : 'u', 11 + i);
    // habit -> how today went (control: last night's sleep, which could drive both)
    add({ lever: h, to: 'day' }, withDay, k => done(k, h), k => D(k).day, k => D(k).sleep ?? 'u', 31 + i);
    // habit -> tonight's sleep (control: last night's sleep)
    add({ lever: h, to: 'sleep' }, sleptTonight, k => done(k, h), k => D(shift(k, 1)).sleep, k => D(k).sleep ?? 'u', 51 + i);
  });
  // Benjamini-Hochberg across every test, then the "big enough to notice" bar.
  tests.sort((a, b) => a.p - b.p);
  let cut = -1; tests.forEach((t, i) => { if (t.p <= Q * (i + 1) / tests.length) cut = i; });
  const real = tests.filter((t, i) => i <= cut && Math.abs(t.gap) >= MIN[t.to]);
  // Words for one link, with the counts behind it.
  const avg = (ks, f) => ks.reduce((a, k) => a + f(k), 0) / ks.length;
  const say = t => {
    const yes = t.ks.filter(k => t.xf(k)), no = t.ks.filter(k => !t.xf(k)), up = t.gap > 0;
    if (Math.sign(avg(yes, t.yf) - avg(no, t.yf)) !== Math.sign(t.gap)) {     // plain counts point the other way: don't show them
      const by = t.lever === 'sleep' ? 'what happened the day before' : "last night's sleep";
      return `${up ? 'better' : 'worse'} ${t.to === 'day' ? 'days' : t.to === 'sleep' ? 'sleep that night' : `odds of ${t.h.name}`} once ${by} is taken into account (plain counts hide it)`;
    }
    if (t.to === 'habit') return `you did ${t.h.name} ${cnt(yes, k => t.yf(k))} days vs ${cnt(no, k => t.yf(k))} otherwise (${up ? 'more' : 'less'})`;
    const what = t.to === 'day' ? 'days' : 'nights';
    return `${up ? 'better' : 'worse'} ${t.to === 'day' ? (t.lever === 'sleep' ? 'days' : 'days (same day: they go together, which came first is unknown)') : "sleep that night"}: rough ${what} ${cnt(yes, k => t.yf(k) === 1)} vs ${cnt(no, k => t.yf(k) === 1)}, great ${cnt(yes, k => t.yf(k) === 3)} vs ${cnt(no, k => t.yf(k) === 3)}`;
  };
  // Group by lever. Sleep -> habit and habit -> sleep together = one "feeds each other" line under the habit.
  const lines = new Map();
  // "Start here" score: every effect on one 0-1 scale (1-3 ratings / 2), helping or hurting alike; a same-day
  // habit -> day link counts half, since it can't show which came first.
  const size = t => Math.abs(t.gap) / (t.to === 'habit' ? 1 : 2) * (t.to === 'day' && t.lever !== 'sleep' ? 0.5 : 1);
  const put = (key, name, t) => { const L = lines.get(key) ?? { name, parts: [], score: 0, hurts: 0, helps: 0 }; L.parts.push(t); L.score += size(t); L[t.gap > 0 ? 'helps' : 'hurts']++; lines.set(key, L); };
  for (const t of real) {
    if (t.lever === 'sleep' && t.to === 'habit' && real.some(u => u.lever === t.h && u.to === 'sleep')) { put(t.h.id, t.h.name, { ...t, loop: true }); continue; }
    if (t.lever === 'sleep') put('sleep', SL, t); else put(t.lever.id, t.lever.name, t);
  }
  // Chains read in order, as one line: "after great sleep you do Gym more -> on Gym days, better days".
  const one = (name, t) => t.to === 'sleep' ? `${name} -> ${say(t)}` : `${name === SL ? `after ${SL}` : `on ${name} days`}: ${say(t)}`;
  const sl = lines.get('sleep');
  if (sl) sl.parts = sl.parts.map(t => {
    const next = t.to === 'habit' && lines.get(t.h.id);
    if (!next) return t;
    lines.delete(t.h.id); sl.score += next.score;
    return { ...t, ends: next.parts.map(u => u.to), chain: next.parts.map(u => u.loop ? `${t.h.name} and sleep feed each other: after ${SL} ${say(u)}` : one(t.h.name, u)).join('; ') };
  });
  // Drop the direct "sleep -> better days" only if the chain explains it: re-test it among days alike in that habit.
  if (sl) sl.parts = sl.parts.filter(t => {
    if (t.to !== 'day') return true;
    const via = sl.parts.filter(c => c.ends?.includes('day')).map(c => c.h);
    if (!via.length) return true;
    const rows = t.ks.map(k => row(k, t.xf(k), t.yf(k), `${t.ctl(k)}:${via.map(h => +done(k, h)).join('')}`));
    return perm(rows, t.seed + 900).p < 0.10;                      // still there on its own: keep it (lean to keeping)
  });
  const ranked = [...lines.values()].sort((a, b) => b.score - a.score || b.parts.length - a.parts.length);
  if (raw) return { real, split, D };                               // for the What's working page (insights)
  const out = ranked.slice(0, 3).map((L, i) => {
    const loop = L.parts.find(t => t.loop), rest = L.parts.filter(t => !t.loop);
    const bits = rest.map(t => one(L.name, t) + (t.chain ? `, and then ${t.chain}` : ''));
    if (loop) bits.push(`${L.name} and sleep feed each other: after ${SL} ${say(loop)}`);
    return `${i === 0 ? `[strong, start here${L.hurts && !L.helps ? ': cut back' : ''}] ` : '[strong] '}${bits.join('; ')}`;
  });
  if (out.length) return out;
  const hint = tests.find(t => t.p < 0.01 && Math.abs(t.gap) >= MIN[t.to]);   // one weak lead at most, clearly labelled
  return hint ? [`[hint] ${one(hint.lever === 'sleep' ? SL : hint.lever.name, hint)}`] : [];
}

// The card's honest stats (no streak: for by / no habits an unlogged night is unknown, not a break): total, best Mon-Sun week.
function totals(S, h, today) {
  const wk = {}; let n = 0;
  for (const [k, D] of Object.entries(S.days)) if (k <= today && D?.done?.[h.id]) {
    n++; const m = new Date(k + 'T12:00'); m.setDate(m.getDate() - (m.getDay() + 6) % 7); wk[dk(m)] = (wk[dk(m)] || 0) + 1;
  }
  return `total ${n}, best week ${Math.max(0, ...Object.values(wk))}`;
}
const kindOf = h => (['by', 'no'].includes(h.kind) ? h.kind : 'do');
// The habit's plan, as set on the Add / Edit page (spec 5): when, the tiny version, the setup (and whether he said he'll do it);
// and the review's state (spec 6): shrunk, paused.
// The habit's memory (spec 5b: why, cue, tiny, ifThen, swap, setup), so the one chat knows every plan.
const plan = h => [h.why && `why "${clean(h.why)}"`, h.cue && `when "${clean(h.cue)}"`, h.tiny && `tiny "${clean(h.tiny)}"`, h.ifThen && `if-then "${clean(h.ifThen)}"`,
  h.swap && `then "${clean(h.swap)}"`, h.setup && `setup "${clean(h.setup)}" (${h.setupAt ? 'agreed' : 'not done yet'})`,
  h.shrunk && 'shrunk (the tiny version is the daily ask)', h.paused && 'paused']
  .filter(Boolean).map(x => ' ' + x).join(',');
function weekCounts(S, h) {                                        // Mon-Sun: this week so far, last week
  const d = dayNow(), back = (d.getDay() + 6) % 7;
  const n = (from, len) => { let c = 0; for (let i = from; i < from + len; i++) { const x = new Date(d); x.setDate(d.getDate() - i); if (S.days[dk(x)]?.done?.[h.id]) c++; } return c; };
  return `${n(0, back + 1)} this week, ${n(back + 1, 7)} last week`;
}

// Food logged from photos or chat: [{ n, kcal, p }] per day. Returns the day's totals, or null.
const num = v => (Number.isFinite(+v) && +v > 0 ? Math.min(+v, 20000) : 0);       // a broken entry counts as 0, never NaN
const food = D => D?.food?.length ? { kcal: Math.round(D.food.reduce((a, f) => a + num(f.kcal), 0)), p: Math.round(D.food.reduce((a, f) => a + num(f.p), 0)) } : null;
// more = lines only the app knows (home's question, the desk Marco). At most MAX letters: the oldest days go first.
const MAX = 14000;
// The foods of the last 7 days one by one, so he can name, correct or move one (Ori, 2027-01-01). The newest days first, 3,000 letters at most.
function ateLines(S, keys) {
  const out = []; let n = 0;
  for (const k of keys.sort().reverse()) {
    const l = S.days[k]?.food; if (!l?.length) continue;
    const t = `${WD[new Date(k + 'T12:00').getDay()]} ${k}: ${l.map(f => `"${clean(f.n)}" ${KEYS5.map(x => (f[x] == null ? '?' : num(f[x]))).join('|')}`).join('; ')}`; if ((n += t.length) > 3000) break; out.push(t);
  }
  return out.length ? [`food of the days before, each kcal|protein|fats|carbs|fiber: ${out.join(' · ')}`] : [];
}
export function digest(S, now = new Date(), more = []) {
  S = tidy(structuredClone(S));
  const L = dayNow(now), A = aliases(S), keys = lastDays(42, L), today = dk(L), T = S.days[today] || { done: {}, skip: [] };
  const W = wall(now), cal = dk(W), next = [...Array(14).keys()].map(i => { const d = new Date(cal + 'T12:00'); d.setDate(d.getDate() + i + 1); return `${WD[d.getDay()]} ${dk(d)}`; });
  const name = id => S.habits.find(h => h.id === id)?.name ?? (S.gone || []).find(g => g.id === id)?.name;
  const hs = S.habits.map((h, i) => h.check
    ? `h${i + 1}="${clean(h.name)}" (evening "how was today" check-in; it's logged with the day action, not done)`
    : `h${i + 1}="${clean(h.name)}"${h.sub && h.sub !== 'Habit' ? ` (${clean(h.sub)})` : ''} [${kindOf(h)}] ${scheduleText(h).toLowerCase()}${plan(h) && ','}${plan(h)}${h.hours ? `, only possible ${hoursToday(h.hours, windowOf(S, h, today))}` : ''}: ${weekCounts(S, h)}, ${totals(S, h, today)}`);
  const todos = Object.entries(A.t).map(([a, id]) => { const t = S.todos.find(x => x.id === id);
    return `${a}="${clean(t.name)}"${t.on ? ahead(t, now) ? ` (you ping them ${WD[new Date(t.on + 'T12:00').getDay()]} ${t.on} ${clock(t.at)})` : ` (its ping was ${t.on === cal ? 'today' : t.on} ${clock(t.at)})` : ''}`; });
  const rows = keys.filter(k => k !== today && S.days[k]).map(k => {
    const D = S.days[k], ids = Object.keys(D.done || {}).filter(id => D.done[id]);
    const hab = ids.map(id => A.hOf(id) || (name(id) ? `"${clean(name(id))}"` : null)).filter(Boolean);
    const F = food(D), B = D.belly;
    const ate = (B?.v ?? 3) < 3 || (S.days[dk(new Date(new Date(k + 'T12:00').getTime() + 864e5))]?.belly?.v ?? 3) < 3 ? (D.food || []).map(f => clean(f.n)).slice(0, 5) : [];
    return `${k.slice(5)} ${WD[new Date(k + 'T12:00').getDay()]}${D.sleep != null ? ` s${D.sleep}` : ''}${F ? ` f${F.kcal}/${F.p}` : ''}${D.day != null ? ` d${D.day}` : ''}${D.gut != null ? ` g${D.gut}` : ''}${B ? ` b${B.v}${B.t ? ` "${clean(B.t)}"` : ''}` : ''}${ate.length ? ` ate[${ate.join('; ')}]` : ''} ${hab.length ? hab.join(' ') : '-'}`;
  });
  const wk = h => { let n = 0; const d = new Date(today + 'T12:00'); for (let i = (d.getDay() + 6) % 7; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); if (S.days[dk(x)]?.done?.[h.id]) n++; } return n; };
  const left = S.habits.filter(h => !h.check && !T.done?.[h.id]), due = h => !T.off?.[h.id] && onDay(h, L.getDay()) && !(h.goal && wk(h) >= h.goal);
  const openNow = left.filter(due).map(h => A.hOf(h.id)), off = left.filter(h => !due(h)).map(h => `${A.hOf(h.id)} (${h.paused ? 'paused' : T.off?.[h.id] ? 'skipped today' : h.goal ? 'week is full' : 'rest day'})`);
  const over = openNow.filter(a => stateOf(windowOf(S, S.habits.find(h => A.hOf(h.id) === a), today), W.getHours() * 60 + W.getMinutes() + (dk(W) === today ? 0 : 1440)) === 'closed'), still = openNow.filter(a => !over.includes(a));
  const later = (T.skip || []).map(id => A.hOf(id)).filter(Boolean);
  const rough = keys.filter(k => k !== today && S.days[k]?.day === 1), gutYes = rough.filter(k => S.days[k].gut === 1).length;
  let p; try { p = patterns(S, keys, today); } catch { p = null; }              // a snag never stops the chat (spec 5d rule 4)
  const head = [
    `now ${today} ${WD[L.getDay()]}, clock ${clock(W.getHours() * 60 + W.getMinutes())} (the day starts at ${ZONE ? 'midnight' : '4 AM'}), voice=${S.spicy ? 'spicy' : 'nice'}${T.day === 1 ? ', TODAY IS A ROUGH DAY: be kind, no teasing' : ''}`,
    `habits (${S.habits.length} of 6 max; [do] = a thing they do, [by] = stop by a time, [no] = keep off it; for [by]/[no] an unticked day is unknown, never a miss): ${hs.join(' · ')}`,
    ...(ZONE ? ['linked to their real desk Marco: a habit can only be ticked or un-ticked for today or yesterday (an N-a-week one only for today), never on its rest day or once its week is full; say so instead of logging it'] : []),
    `today: sleep ${T.sleep ?? '?'}, day ${T.day ?? '?'}${T.gut != null ? `, gut ${T.gut}` : ''}${T.belly ? `, gut note ${T.belly.v}${T.belly.t ? ` "${clean(T.belly.t)}"` : ''}` : ''}; done ${Object.keys(T.done || {}).map(id => A.hOf(id)).filter(Boolean).join(' ') || 'nothing yet'}; still open ${still.join(' ') || 'none'}${over.length ? `; not possible any more today, their hours are over: ${over.join(' ')}` : ''}${off.length ? `; not due today ${off.join(' ')}` : ''}${later.length ? `; tapped Later on ${later.join(' ')}` : ''}`,
    `food today: ${T.food?.length ? T.food.map(f => `"${clean(f.n)}" ${num(f.kcal)} kcal ${num(f.p)}g protein${f.f == null ? '' : ` ${num(f.f)}g fats ${num(f.c)}g carbs ${num(f.fi)}g fiber`}`).join(' · ') + ` (total ${food(T).kcal} kcal, ${food(T).p}g protein)` : 'nothing logged'}`,
    goalLine(S), ...boardLine(S, clean), ...ateLines(S, lastDays(8, L).filter(k => k !== today)),
    `open to-dos in order: ${todos.length ? todos.join(' · ') : 'none'}`,
    `settings: voice ${S.spicy ? 'spicy' : 'nice'}; phone check-ins ${!S.nudge?.on ? 'off (no pings at all, so no reminders either)' : globalThis.Notification?.permission === 'denied' ? 'blocked in the phone\'s own settings (nothing can ring, no reminders either)' : 'on'}, sleep question (wake) ${clock(S.nudge?.wake ?? 510)}, one message by itself for each open habit, and their own habit reminders ${(S.nudge?.rem ?? ((S.nudge?.mid ?? 780) === 780 ? [] : [[1, S.nudge.mid]])).map(([n, m, o]) => `r${n} ${clock(m)}${o?.d ? ` ${scheduleText({ days: o.d })}` : ''}${o?.h && A.hOf(o.h) ? ` about ${A.hOf(o.h)}` : ''}${o?.t ? ` saying "${clean(o.t)}"` : ''}`).join(' + ') || 'none'}, weekly goals (week) ${S.nudge?.wk === 0 ? 'off' : clock(S.nudge?.wk ?? 750)}, day question (eve) ${clock(S.nudge?.eve ?? 1230)}; their city: ${S.place ? `${clean(S.place.n)}${placeOff(S) ? ' (but the phone is in another time zone now: ask which city)' : ''}` : 'not known'}`,
    `calendar for reminders: it's ${WD[W.getDay()]} ${cal} ${clock(W.getHours() * 60 + W.getMinutes())}; next ${next.join(' · ')}`,
    ...more,
    `removed habits (history kept, can come back): ${(S.gone || []).map(g => `"${clean(g.name)}"`).join(' ') || 'none'}`,
    `suggested this week (don't offer again): ${(S.offered || []).filter(o => Date.now() - o.at < 7 * 864e5 && !S.habits.some(h => h.name.toLowerCase() === o.n.toLowerCase())).map(o => `"${clean(o.n)}"`).join(' ') || 'none'}`,
    `remembered: ${(S.notes || []).length ? S.notes.map(n => clean(n)).join(' · ') : 'nothing yet'}`,
    `gut: part of ${gutYes} of ${rough.length} rough days; gut notes: ${(() => { const b = keys.filter(k => S.days[k]?.belly); return b.length ? `${b.length} (bad ${b.filter(k => S.days[k].belly.v === 1).length}, meh ${b.filter(k => S.days[k].belly.v === 2).length}, good ${b.filter(k => S.days[k].belly.v === 3).length})` : 'none yet'; })()}`,
    `patterns (forward in time, one line per thing they can change; [strong] = probably real, [hint] = could be coincidence): ${!p ? 'not available right now' : p.length ? '\n' + p.join('\n') : 'not enough data yet'}`,
    `past days, newest first. s = sleep the night before (1 rough, 2 okay, 3 great), d = how the day went (same scale), f = food logged (kcal/protein g, only what was logged), g = after a rough day, was the gut part of it (1 yes, 0 no), b = gut note (1 bad, 2 meh, 3 good) with their words, ate[...] = foods logged that day (shown around bad or meh gut days); then habits ticked; "-" = app opened, nothing ticked. Days not listed = app not opened. Unticked can also mean forgot to tick.`,
  ].join('\n');
  const out = rows.length ? [] : ['(none yet)']; let n = head.length;
  for (const r of rows) { if ((n += r.length + 1) > MAX) break; out.push(r); }
  return head + '\n' + out.join('\n');
}

// What's working (Ori, 2026-12-17): the same proven links as the chat's patterns, as numbers for the screen.
// Only links that passed every check above. A habit with none yet is "testing" (about 21 days of data are needed).
export const NEED_DAYS = 21;
export function insights(S, now = new Date()) {
  S = tidy(structuredClone(S));
  const L = dayNow(now), keys = lastDays(42, L), today = dk(L);
  const { real, split, D } = patterns(S, keys, today, true);
  const past = keys.filter(k => k !== today && S.days[k]);
  const share = (ks, f) => ks.length ? ks.filter(f).length / ks.length : 0;
  const goodN = v => split === 3 ? v === 3 : v !== 1;
  const x = r => r >= 1.95 ? `${Math.round(r)}×` : `${r.toFixed(1)}×`;
  // One link as a big number + a few words. Helps: "2×" more good nights/days; or fewer rough ones if that says it better.
  const stat = t => {
    const yes = t.ks.filter(k => t.xf(k)), no = t.ks.filter(k => !t.xf(k));
    const good = t.to === 'sleep' ? goodN : v => v === 3, word = t.to === 'sleep' ? (split === 3 ? 'great nights' : 'good nights') : 'good days';
    const gw = share(yes, k => good(t.yf(k))), gn = share(no, k => good(t.yf(k)));
    const rw = share(yes, k => t.yf(k) === 1), rn = share(no, k => t.yf(k) === 1);
    if (t.gap > 0) {
      if (gn > 0 && gw / gn >= 1.2) return { big: x(gw / gn), small: word };
      if (rw > 0 && rn / rw >= 1.2) return { big: x(rn / rw), small: `fewer rough ${t.to === 'sleep' ? 'nights' : 'days'}` };
      if (gn === 0 && gw > 0) return { big: `${Math.round(gw * 10)} of 10`, small: word };
      return { big: 'Better', small: t.to === 'sleep' ? 'sleep' : 'days' };
    }
    return { big: 'Worse', small: t.to === 'sleep' ? 'sleep' : 'days' };
  };
  const size = t => Math.abs(t.gap) / 2 * (t.to === 'day' ? 0.5 : 1);
  // The Monday Proof (spec 6) in counts he can check against his own taps, out of 10: good nights (or days) on habit days vs
  // other days; else fewer rough ones. { w, a, b } (a = habit days), or null when the rounded counts show no difference.
  const proofOf = t => {
    const yes = t.ks.filter(k => t.xf(k)), no = t.ks.filter(k => !t.xf(k)), ten = v => Math.round(v * 10), nt = t.to === 'sleep' ? 'nights' : 'days';
    const good = t.to === 'sleep' ? goodN : v => v === 3, gw = ten(share(yes, k => good(t.yf(k)))), gn = ten(share(no, k => good(t.yf(k))));
    if (gw > gn) return { w: `${t.to === 'sleep' ? (split === 3 ? 'Great' : 'Good') : 'Good'} ${nt}`, a: gw, b: gn };
    const rw = ten(share(yes, k => t.yf(k) === 1)), rn = ten(share(no, k => t.yf(k) === 1));
    return rw < rn ? { w: `Rough ${nt}`, a: rw, b: rn } : null;
  };
  const habits = S.habits.filter(h => !h.check).map(h => {
    const links = real.filter(t => t.lever === h && (t.to === 'sleep' || t.to === 'day')).sort((a, b) => size(b) - size(a));
    const first = past.filter(k => D(k).done?.[h.id]).at(-1);                 // oldest day it was ticked
    const days = first ? past.filter(k => k >= first).length : 0;
    // Nothing to compare (spec 5d rule 6): done on 95%+ or 5%- of its planned days over 21+ days, so there are no
    // other days to compare with. flat = 'all' | 'none' (only for a habit with no proven link, and never while paused).
    // 'none' only for a `do` habit: for `by` / `no` an unticked day is unknown, never a miss (2C).
    const start = h.startedAt || first, span = start ? past.filter(k => k >= start) : [];
    const planned = span.filter(k => onDay({ ...h, paused: false }, new Date(k + 'T12:00').getDay()));
    const share = planned.length ? planned.filter(k => D(k).done?.[h.id]).length / planned.length : null;
    const flat = !h.paused && !links.length && span.length >= NEED_DAYS && share != null
      ? (share >= 0.95 ? 'all' : share <= 0.05 && hkind(h) === 'do' ? 'none' : null) : null;
    const helps = links.filter(t => t.gap > 0).map(t => t.to === 'sleep' ? 'better sleep' : 'better days');
    const hurts = links.filter(t => t.gap < 0).map(t => t.to === 'sleep' ? 'worse sleep' : 'worse days');
    return { id: h.id, name: h.name, proven: links.length > 0, good: links.length > 0 && links[0].gap > 0, to: links[0]?.to,
      score: links.reduce((a, t) => a + size(t), 0), ...(links.length ? stat(links[0]) : {}), helps, hurts, days, prf: links.length ? proofOf(links[0]) : null, ...(flat ? { flat } : {}) };
  }).sort((a, b) => (b.proven - a.proven) || (b.score - a.score) || (b.days - a.days));
  const sd = real.find(t => t.lever === 'sleep' && t.to === 'day' && t.gap > 0);
  // Great nights -> good days: "8 of 10 times" when most are; otherwise how many times likelier ("2× more good days").
  let chain = null;
  if (sd) {
    const gw = share(sd.ks.filter(k => sd.xf(k)), k => sd.yf(k) === 3), gn = share(sd.ks.filter(k => !sd.xf(k)), k => sd.yf(k) === 3);
    const c = gw >= .5 ? { big: `${Math.round(gw * 10)} of 10`, small: 'times' } : gn > 0 && gw / gn >= 1.2 ? { big: x(gw / gn), small: 'more good days' } : { big: 'Better', small: 'days after' };
    chain = { ...c, night: split === 3 ? 'Great' : 'Good' };
  }
  return { habits, chain, days: past.length };
}

// ---------- the automatic review (design/solo/habit-lock-spec.md, section 6; build plan step 6) ----------
// Fixed rules, no AI. Counted days: the last 14 days before today, on/after the plan's start (planAt, else startedAt),
// planned for the habit, not before a resume. `do`: planned days he was active (a tap that day or a rating); an inactive
// day is skipped, not failed. `by` / `no`: days with an answer (done or an explicit No); unknown days are skipped.
// Rate = on-time dones / counted days (a Late done counts for Total, not here). A plan is judged with 10+ counted days.
// Paused days never count (paused means off, not a miss).
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dk(d); };
export const daysFrom = (a, b) => (a ? Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) : Infinity);
export const active = D => !!D && (Object.keys(D.done || {}).some(id => D.done[id] && !D.bf?.[id]) || D.sleep != null || D.day != null);
// Home was open once the habit's time had come (18:00 when it has none) and it was not ticked: for a `do` habit that day counts,
// so somebody with one habit has misses too. An earlier look at the app says nothing. D.op = the latest minute home was shown.
export const seenDue = (h, D) => { const at = atOf(h); return D?.op != null && !unsure(h) && D.op >= (at == null ? 1080 : at < 240 ? at + 1440 : at); };
// The hours in which a habit is possible at all, on day k (hours.js), by the clock and the day everything else here goes by.
export const windowOf = (S, h, k = todayKey()) => (h?.hours ? hoursOn(h.hours, k, { place: S.place, zone: ZONE, start: ZONE ? 0 : DAY_START_H * 60 }) : null);
export const placeOff = S => !!S.place && !hoursOn({ to: { sun: 'set' } }, todayKey(), { place: { ...S.place, lat: 0 }, zone: ZONE, start: 0 });
export const planFrom = h => h.planAt || h.startedAt || '';
const weekOf = k => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dk(d); };
export const mondayOf = weekOf;
// One past day for the review: 'on' (done on time), 'late', 'miss' (an explicit No; for `do` a planned active day with no
// done), or null (doesn't count). The add day only counts when done or with an explicit No (Day 1 may say "Gym starts tomorrow.").
export function dayOf(S, h, k, from = planFrom(h)) {
  if ((from && k < from) || (h.missFrom && k < h.missFrom) || (h.paused && h.pausedAt && k >= h.pausedAt)) return null;
  if (!h.goal && !onDay({ ...h, paused: false }, new Date(k + 'T12:00').getDay())) return null;
  const D = S.days[k];
  if (D?.done?.[h.id]) return D.late?.[h.id] ? 'late' : 'on';
  if (D?.no?.[h.id]) return 'miss';
  if (unsure(h) || k === h.startedAt || D?.off?.[h.id]) return null;      // off: skipped that day, like a rest day
  return active(D) || seenDue(h, D) ? 'miss' : null;
}
// The counted days over the n days before today: { on, late, n (counted), run (misses in a row, newest first) }.
// Flexible habits (N a week): done days / (goal x active weeks), whole Mon-Sun weeks only: the n/7 weeks that end before
// this week's Monday (this week isn't over, so its reps aren't owed yet; the same history scores the same any day of the
// week). A week counts when it is all inside the plan (from, missFrom, no pause) and he was active (or answered) in it.
// wk = how many weeks counted (flexible habits are judged on weeks, see judged()).
export function counted(S, h, today, n = 14, from = planFrom(h)) {
  if (h.goal) {
    const mon = weekOf(today), plain = { ...h, goal: 0, days: 0 };
    let on = 0, late = 0, cnt = 0, wk = 0;
    for (let w = Math.ceil(n / 7); w >= 1; w--) {
      const ks = []; for (let i = 0; i < 7; i++) ks.push(addDays(mon, -7 * w + i));
      if (ks.some(k => (from && k < from) || (h.missFrom && k < h.missFrom) || (h.pausedAt && k >= h.pausedAt && h.paused))) continue;
      let o = 0, l = 0, act = false;
      for (const k of ks) { const s = dayOf(S, plain, k, from); if (s === 'on') o++; else if (s === 'late') l++; if (s || active(S.days[k])) act = true; }
      if (!act) continue;
      const a = Math.min(o, h.goal); on += a; late += Math.min(l, h.goal - a); cnt += h.goal; wk++;
    }
    return { on, late, n: cnt, run: 0, wk };
  }
  const keys = []; for (let i = n; i >= 1; i--) keys.push(addDays(today, -i));
  let on = 0, late = 0, cnt = 0, run = 0, lead = true;
  for (let i = keys.length - 1; i >= 0; i--) {
    const s = dayOf(S, h, keys[i], from); if (!s) continue;
    cnt++; if (s === 'on') on++; else if (s === 'late') late++;
    if (lead && s === 'miss') run++; else lead = false;
  }
  return { on, late, n: cnt, run };
}
export const rate = c => (c.n ? c.on / c.n : 0);
// How far back a plan is judged: 14 days, or 28 for a habit on only 1 or 2 days a week.
const perWeek = h => (h.days > 0 && h.days < 127 ? [0, 1, 2, 3, 4, 5, 6].filter(d => h.days >> d & 1).length : 7);
export const spanOf = h => (!h.goal && perWeek(h) <= 2 ? 28 : 14);
// Enough data to judge a plan: 10+ counted days, or 70% of its planned days when it has fewer (4 at least); a flexible habit: every whole week of the window counted (2 for the
// 14-day review, 4 for the 28-day lock rule). early = the early Fix (spec 6.1): 4+ counted days, or 1 whole week.
export const judged = (h, c, n = 14, early = false) => (h.goal ? c.wk >= (early ? 1 : Math.ceil(n / 7)) : c.n >= (early ? 4 : Math.max(4, Math.min(10, Math.ceil(perWeek(h) * n / 7 * .7)))));
// The Fix ladder (spec 6): the first rung at or after h.step that applies. 0 Set up, 1 Shrink, 2 Move, 3 Backup, 4 Pause.
// Returns { step, setup | at, from } or null (step 5: nothing left, Marco stays quiet on it).
export function rungOf(S, h, today) {
  const fits = at => !h.hours || within(windowOf(S, h, today), at < 240 && !ZONE ? at + 1440 : at);      // never a time at which it isn't possible
  for (let s = Math.max(0, h.step | 0); s <= 4; s++) {
    if (s === 0) {                                          // a better setup before a smaller ask
      const list = setupFor(h);
      let offer = h.setup && !h.setupAt ? h.setup : null;
      if (!offer) { const i = h.setup ? list.indexOf(h.setup) : -1; offer = i >= 0 ? list[i + 1] : list.find(x => x !== h.setup); }
      if (offer) return { step: 0, setup: offer };
    } else if (s === 1) { if (!h.shrunk && (hkind(h) === 'do' || h.tiny)) return { step: 1 };
    } else if (s === 2) {
      const at = atOf(h), k = hkind(h);
      if (k === 'by') { if (!h.moved && /\d/.test(h.name) && nameTime(h.name) != null && at != null) return { step: 2, at: (at + 30) % 1440, from: at }; }
      else if (k === 'do') {
        const t = []; for (let i = 1; i <= 14; i++) { const v = S.days[addDays(today, -i)]?.t?.[h.id]; if (Number.isFinite(v)) t.push(v); }
        t.sort((a, b) => a - b);
        const med = t.length ? Math.round((t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2) / 15) * 15 % 1440 : null;
        const wrapped = at == null ? null : (at < 240 ? at + 1440 : at), m2 = med == null ? null : (med < 240 ? med + 1440 : med);
        if (med != null && fits(med) && (at == null || Math.abs(m2 - wrapped) >= 30)) return { step: 2, at: med, from: at, usual: true };
        if (at != null && fits((at + 60) % 1440)) return { step: 2, at: (at + 60) % 1440, from: at };
      }
    } else if (s === 3) { if (!h.ifThen && h.tiny) return { step: 3 };
    } else return Object.values(S.fr?.one ?? {}).includes(h.id) ? null : { step: 4 };                      // a habit somebody does with a friend is never paused by a tip
  }
  return null;
}
// Moved later by a tip, and it still has a time (he may have taken it out since: then there's nothing to move back).
export const movedOn = h => !!h.moved && atOf(h) != null;
// The Monday item (spec 6): ONE for the whole app, the first match wins. I = insights() (for Proof).
// fix (rate under 50%, plan 14+ days old, worst first) · proof (21+ days, a proven helpful link, once per habit) ·
// grow (shrunk or moved, 80%+) · work (70%+). Middle (50-69%): nothing.
export function monday(S, now = new Date(), I = null) {
  const today = todayKey(now);
  // A habit with no plan start (an old save, never ticked) is never judged on an endless age (app.js gives it a fresh plan).
  const hs = S.habits.filter(h => !h.check && !h.paused && planFrom(h)).map(h => ({ h, c: counted(S, h, today, spanOf(h)), age: daysFrom(h.startedAt, today) }))
    .map(x => ({ ...x, r: rate(x.c), ok: judged(x.h, x.c, spanOf(x.h)) }));
  const fix = hs.filter(x => x.ok && x.r < 0.5 && daysFrom(planFrom(x.h), today) >= 14 && rungOf(S, x.h, today)).sort((a, b) => a.r - b.r)[0];
  if (fix) return { kind: 'fix', id: fix.h.id };
  const ins = (I || insights(S, now)).habits;
  for (const x of hs) {
    const p = ins.find(y => y.id === x.h.id && y.good && y.prf);
    if (!x.h.proofAt && x.age >= 21 && p) return { kind: 'proof', id: x.h.id, to: p.to, ...p.prf };
  }
  const grow = hs.find(x => x.ok && (x.h.shrunk || movedOn(x.h)) && x.r >= 0.8);
  if (grow) return { kind: 'grow', id: grow.h.id };
  const work = hs.filter(x => x.ok && x.r >= 0.7).sort((a, b) => b.r - a.r)[0];
  if (work) {
    const s = work.h.setupAt ? counted(S, work.h, today, 42, work.h.setupAt > planFrom(work.h) ? work.h.setupAt : planFrom(work.h)) : null;
    return { kind: 'work', id: work.h.id, a: work.c.on, n: work.c.n, ...(s && s.n >= 4 ? { sa: s.on, sn: s.n } : {}) };
  }
  return null;
}
// An early Fix (spec 6.1), any day: the plan is 7-13 days old with 4+ counted days and at most 1 done (week 1 was too big),
// or 4 misses in a row. Once per plan (h.fixFor = the plan it was offered for); a new plan (yes or No thanks) starts fresh.
export function earlyFix(S, today) {
  for (const h of S.habits) {
    if (h.check || h.paused || !planFrom(h) || h.fixFor === planFrom(h)) continue;
    const c = counted(S, h, today), age = daysFrom(planFrom(h), today);
    const w1 = age >= 7 && age <= 13 && judged(h, c, 14, true) && c.on + c.late <= 1;
    if ((w1 || c.run >= 4) && rungOf(S, h, today)) return { kind: 'fix', id: h.id, early: w1 ? 'w1' : 'm4' };
  }
  return null;
}
// "You're back" (spec 2H): after 3+ silent days (no open, no push answer). Habits with too few counted days in the last
// 14 get a fresh plan (planAt = today). Returns the habits it reset.
export function back(S, today) {
  const out = S.habits.filter(h => { if (h.check) return false; const n = spanOf(h); return !judged(h, counted(S, h, today, n), n); });
  for (const h of out) h.planAt = today;
  return out;
}

// ---------- the data health alert (spec 5d; build plan step 7) ----------
// Runs on every open (app.js). Returns every alert that applies, in the spec's order; app.js shows one at a time, in
// Marco's line, with one fix button and Later (24 h; a second Later on the same alert = 7 days, snoozed()).
// env (what the phone knows outside S): backupAt (ms of the last backup, 0 = never), backupFails (tries failed in a row),
// perm (notification permission), sub (push subscription: true / false / null = unknown).
// S.health = { opens (the last days the app was opened), syncOk, syncFail { n, day }, brainErr, brainEmpty, later,
//   shown { key, ses, tap } (the alert on screen in that open: ignored through the next open = Later, app.js checkup()) }.
//  1 blind: habits ticked on 3+ of the last 4 days, no sleep or day rating on any of them (and none yet today).
//  2 backup: the last backup 3+ days old although the app was opened on 2+ of those days, or the last 2 tries failed.
//  3 blocked / nudge: nudges on, but notifications denied; or no subscription, or the nudge sync failed on 2+ days.
//  4 brain: insights() threw, or returned nothing on 3 opens in a row with 21+ days of data.
// Rules 5 (chat) and 6 (nothing to compare) live in chat.js and on What's working (insights().habits[i].flat).
const isDay = k => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k);
const when = (k, today) => (daysFrom(k, today) < 7 ? WD[new Date(k + 'T12:00').getDay()] : new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
export function health(S, today, env = {}) {
  const out = [], H = S.health || {}, D = k => S.days?.[k];
  const rated = X => X?.sleep != null || X?.day != null;
  const ticked = X => !!X && Object.keys(X.done || {}).some(id => X.done[id] && !X.bf?.[id] && !X.gm?.[id]);       // a real tap here, not logged later, not on Marco himself
  const last4 = [1, 2, 3, 4].map(i => addDays(today, -i)), tk = last4.filter(k => ticked(D(k)));
  if (tk.length >= 3 && !tk.some(k => rated(D(k))) && !rated(D(today))) out.push({ key: 'blind', sub: `${last4.filter(k => !rated(D(k))).length} days, no ratings` });
  const at = +env.backupAt || 0, bd = at ? todayKey(new Date(at)) : null;
  const stale = bd && daysFrom(bd, today) >= 3 && (H.opens || []).filter(k => k > bd && k <= today).length >= 2;
  if (stale || (env.backupFails | 0) >= 2) out.push({ key: 'backup', sub: bd ? `Last one: ${when(bd, today)}` : 'No backup yet' });
  if (S.nudge?.on) {
    if (env.perm === 'denied') out.push({ key: 'blocked', sub: 'Notifications blocked' });
    else if (env.sub === false || (H.syncFail?.n | 0) >= 2) out.push({ key: 'nudge', sub: 'Setup failed' });
  }
  if (H.brainErr || (H.brainEmpty | 0) >= 3) out.push({ key: 'brain', sub: 'Your data is safe' });
  return out;
}
// Later: hidden 24 h; the second Later on the same alert, 7 days. later = { key: { ts, n } }.
export const snoozed = (S, key, now = Date.now()) => { const l = S.health?.later?.[key]; return !!l && now < l.ts + (l.n >= 2 ? 7 * 864e5 : 864e5); };
// insights() returned nothing (no rows for the habits, or no days) although 21+ of the last 42 days have data.
export function brainEmpty(S, I, today) {
  const n = Object.keys(S.days || {}).filter(k => k < today && daysFrom(k, today) <= 42).length;
  return n >= NEED_DAYS && (!I || !Array.isArray(I.habits) || !I.days || (S.habits.some(h => !h.check) && !I.habits.length));
}

// The autopilot question and what hung on it are gone (Ori, 2026-12-27). A save or backup from before may still say a habit is locked in,
// or wait with that question: that goes, and the week gets another item, unless he had already answered this one.
export function unlock(x) {
  for (const h of Array.isArray(x.habits) ? x.habits : []) if (h) for (const f of ['lockedAt', 'autoN', 'autoAt']) delete h[f];
  if (['auto', 'lock'].includes(x.mon?.kind)) { if (x.mon.done) x.mon = { day: x.mon.day, kind: null }; else delete x.mon; }
  delete x.note; return x;
}
// Repair saved data (old versions, a bad backup, a bad AI action): no NaN, no ghosts, nothing that can crash a screen.
export function tidy(x) {
  const ok = (v, a, b) => Number.isInteger(+v) && +v >= a && +v <= b && v !== '' && v != null;
  x.habits = (Array.isArray(x.habits) ? x.habits : []).filter(h => h && h.id != null && String(h.name ?? '').trim()); { let n = 0; x.habits = x.habits.filter(h => h.check || ++n <= HABITS); }      // nine of his own; the hidden check-in takes no place
  for (const h of x.habits) {                        // optional step-5 fields: resume day, pause day, the add minute
    for (const f of ['missFrom', 'pausedAt', 'restFrom']) if (h[f] != null && !/^\d{4}-\d\d-\d\d$/.test(h[f])) delete h[f];
    if (h.addM != null && !(Number.isFinite(h.addM) && h.addM >= 0 && h.addM < 1680)) delete h.addM;
    // the review's fields (spec 5, step 6): day keys, the ladder step 0-5
    for (const f of ['planAt', 'setupAt', 'proofAt', 'startedAt']) if (h[f] != null && !/^\d{4}-\d\d-\d\d$/.test(h[f])) delete h[f];
    if (h.fixFor != null && typeof h.fixFor !== 'string') delete h.fixFor;
    if (h.hours !== undefined) { const w = okHours(h.hours); if (w) h.hours = w; else delete h.hours; }      // the hours it is possible at all (hours.js)
    if (h.weeks !== undefined) { const w = okWeeks(h.weeks); if (w) h.weeks = w; else delete h.weeks; }      // what each week needed (runs.js)
    if (h.step != null && !(Number.isInteger(h.step) && h.step >= 0 && h.step <= 5)) delete h.step;
  }
  if (x.place !== undefined) { const p = okPlace(x.place); if (p) x.place = p; else delete x.place; }
  if (x.look !== undefined && (!okLook(x.look) || x.look === 'none')) delete x.look;      // what his Marco wears (looks.js)
  if (x.rank !== undefined) { const r = okRank(x.rank); if (r) x.rank = r; else delete x.rank; }      // his weeks and what they add up to (ranks.js)
  // the data health (spec 5): all optional; anything broken is dropped, never a crash
  if (x.seen != null && !isDay(x.seen)) delete x.seen;
  if (x.health != null && (typeof x.health !== 'object' || Array.isArray(x.health))) delete x.health;
  if (x.health) {
    const H = x.health;
    if (H.opens != null) { if (Array.isArray(H.opens)) H.opens = H.opens.filter(isDay).slice(-10); else delete H.opens; }
    for (const f of ['syncOk', 'brainErr']) if (H[f] != null && !isDay(H[f])) delete H[f];
    if (H.syncFail != null && !(typeof H.syncFail === 'object' && Number.isInteger(H.syncFail.n) && isDay(H.syncFail.day))) delete H.syncFail;
    if (H.brainEmpty != null && !(Number.isInteger(H.brainEmpty) && H.brainEmpty >= 0)) delete H.brainEmpty;
    if (H.later != null && (typeof H.later !== 'object' || Array.isArray(H.later))) delete H.later;
    if (H.shown != null && !(typeof H.shown === 'object' && typeof H.shown.key === 'string' && typeof H.shown.ses === 'string' && (H.shown.tap == null || H.shown.tap === 1))) delete H.shown;
    for (const [k, l] of Object.entries(H.later || {})) if (!l || !Number.isFinite(l.ts) || !Number.isInteger(l.n)) delete H.later[k];
  }
  unlock(x); for (const f of ['mon', 'back']) if (x[f] != null && (typeof x[f] !== 'object' || Array.isArray(x[f]) || !/^\d{4}-\d\d-\d\d$/.test(x[f].day))) delete x[f];
  x.todos = (Array.isArray(x.todos) ? x.todos : []).filter(t => t && t.id != null && String(t.name ?? '').trim());
  for (const t of x.todos) if ((t.on != null || t.at != null) && !(isDay(t.on) && dk(new Date(t.on + 'T12:00')) === t.on && Number.isInteger(t.at) && t.at >= 0 && t.at < 1440)) { delete t.on; delete t.at; delete t.up; }
  const days = {};
  for (const [k, D] of Object.entries(x.days && typeof x.days === 'object' ? x.days : {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !D || typeof D !== 'object') continue;
    D.done = D.done && typeof D.done === 'object' ? D.done : {}; D.skip = Array.isArray(D.skip) ? D.skip : [];
    for (const f of ['sleep', 'day']) if (D[f] != null) { if (ok(D[f], 1, 3)) D[f] = +D[f]; else delete D[f]; }
    if (D.gut != null) { if (ok(D.gut, 0, 1)) D.gut = +D.gut; else delete D.gut; }
    if (D.op != null && !(Number.isInteger(D.op) && D.op >= 0 && D.op < 1680)) delete D.op;
    if (D.food != null && !Array.isArray(D.food)) delete D.food;
    for (const f of ['t', 'late', 'no', 'bf', 'po', 'gm', 'off']) if (D[f] != null && (typeof D[f] !== 'object' || Array.isArray(D[f]))) delete D[f];   // tap minute, late done, explicit No, logged later
    days[k] = D;
  }
  if (x.foods !== undefined) { x.foods = okFoods(x.foods); if (!x.foods.length) delete x.foods; }      // the labels they sent (board.js)
  x.days = days; tidyLink(x); tidyFriends(x); return x;
}
// Friends (friends.js): who I am for the server, the letters of the habits I share, which one counts where, which has a break. Broken
// parts go; without a key nothing stays.
function tidyFriends(x) {
  if (x.fr === undefined) return; const fr = x.fr && typeof x.fr === 'object' ? x.fr : {}, pairs = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([, v]) => typeof v === 'string' && ok(v)));
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(fr.key)) { delete x.fr; return; }
  const used = new Set(), slots = pairs(fr.slots, v => /^[a-z]$/.test(v) && !used.has(v) && !!used.add(v));
  x.fr = { key: fr.key, name: typeof fr.name === 'string' ? cutTo(fr.name, 14) : '', ...(fr.ok ? { ok: 1 } : {}), ...(fr.fq ? { fq: 1 } : {}), ...(Array.isArray(fr.ord) ? { ord: fr.ord.filter(v => typeof v === 'string' && v.length < 65).slice(0, 40) } : {}), slots, one: pairs(fr.one, v => !!v), ...(fr.rest && typeof fr.rest === 'object' && !Array.isArray(fr.rest) && Object.keys(fr.rest).length ? { rest: Object.fromEntries(Object.keys(fr.rest).slice(0, 20).map(id => [id, 1])) } : {}) };
}
const cutTo = (t, n) => t.slice(0, n).replace(/[\uD800-\uDBFF]$/, '');      // never through the middle of an emoji
