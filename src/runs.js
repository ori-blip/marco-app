// Weeks in a row: the line on home ("4 weeks of Gym") and "In a row" on the habit card. No DOM, no clock: S and today's day key in, numbers out.
// A week (Mon-Sun) counts when it met the habit's own plan: its N a week, or as many days as it had planned (any days of that week). The week that
// runs counts from the moment it is met and never against him before it is over. A week he paused, took a break in, started or came back in counts
// when it was met all the same; else it is skipped: it neither adds nor ends anything.
// h.weeks = { 'its monday': n }: |n| = the days that week needed, below 0 = one of those skipped weeks. What was needed is written down, so a new plan
// never judges an old week again; whether it was met is always read from the days themselves, so correcting one of the last 7 days repairs the run.
import { weekPlan } from './friends-rules.js';

const pad = n => String(n).padStart(2, '0'), dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dk(d); };
export const monday = k => plus(k, -(new Date(k + 'T12:00').getDay() + 6) % 7);
const MOST = 260;                                                                   // 5 years back is enough
export const daysOf = mon => Array.from({ length: 7 }, (_, i) => plus(mon, i));
export const met = (S, h, mon) => daysOf(mon).filter(k => S.days[k]?.done?.[h.id]).length;

// What a week asks by the plan as it is now. Days he took off beforehand ("skip it today") are not asked.
export function needs(S, h, mon) {
  if (h.goal) return weekPlan(h);
  const set = h.days || 0x7F, off = daysOf(mon).filter(k => set >> new Date(k + 'T12:00').getDay() & 1 && S.days[k]?.off?.[h.id]).length, n = weekPlan(h) - off;
  return n > 0 ? n : -weekPlan(h);
}
// Broken off: it began in this week, or he was away from it for a part of it.
function broken(h, mon, from) {
  const sun = plus(mon, 6);
  return mon <= from && from <= sun && from !== mon || !!h.paused && !!h.pausedAt && h.pausedAt <= sun || !!h.missFrom && h.missFrom > mon && h.missFrom <= sun;
}
const minus = n => -Math.abs(n);

// h.restFrom = the day his break with friends began (or was first seen), kept till it is over: the app may stay closed for weeks, also over its end.
// Writes down every week that is over and not written down yet; the first time that is his whole history, by today's plan. Also what this week needed
// once it is met (asking for more on Thursday doesn't take it back), and that it has a break. Runs before every save and before a plan changes.
// onBreak(habit): false, true, or the day the break began.
export function keepWeeks(S, today, onBreak = () => false) {
  const now = monday(today), first = {};
  for (const k in S.days) if (k <= today) for (const id in S.days[k]?.done ?? {}) if (!(first[id] <= k)) first[id] = k;
  for (const h of S.habits) {
    if (h.check) continue;
    const from = [first[h.id], h.startedAt].filter(k => k && k <= today).sort()[0]; if (!from) continue;
    const w = h.weeks && typeof h.weeks === 'object' ? h.weeks : {}, start = monday(from), brk = onBreak(h), since = [h.restFrom, brk].filter(k => typeof k === 'string').sort()[0], last = Object.keys(w).sort().at(-1);
    const rests = m => (since ? plus(m, 6) >= since : !!brk && !!last && m > last);      // not known since when: whatever came after the newest week written down
    for (let m = plus(now, -7), i = 0; m >= start && i < MOST; m = plus(m, -7), i++) {
      if (w[m] != null) continue;
      const n = needs(S, h, m), away = h.missFrom && plus(m, 6) < h.missFrom && !met(S, h, m);      // before he came back, and nothing done: he was away
      w[m] = broken(h, m, from) || away || rests(m) ? minus(n) : n;
    }
    const n = needs(S, h, now), had = w[now], c = met(S, h, now);
    if (had < 0 || broken(h, now, from) || brk || h.restFrom) w[now] = minus(n);
    else if (had > 0 && c >= had) w[now] = Math.min(had, Math.abs(n));
    else if (n > 0 && c >= n) w[now] = n;
    else delete w[now];
    if (brk) h.restFrom = since ?? today; else delete h.restFrom;
    if (Object.keys(w).length) h.weeks = w;
  }
}
// The week he comes back, and the one he left in: skipped, unless met.
export function backAgain(S, h, today) { if (h.weeks || h.startedAt) (h.weeks ??= {})[monday(today)] = minus(needs(S, h, monday(today))); }

// How many weeks in a row, up to now.
export function run(S, h, today) {
  let m = monday(today), n = 0; const w = h.weeks ?? {}, c = met(S, h, m), need = w[m] ?? needs(S, h, m);
  if (c && c >= Math.abs(need)) n++;
  for (m = plus(m, -7); w[m] != null; m = plus(m, -7)) { const d = met(S, h, m); if (d && d >= Math.abs(w[m])) n++; else if (w[m] > 0) break; }
  return n;
}
// The longest one that is going on now, from two weeks: { h, n } or null. A paused habit waits; of two as long, the upper one on home.
export function longest(S, today, onBreak = () => false) {
  let best = null;
  for (const h of S.habits) if (!h.check && !h.paused && !onBreak(h)) { const n = run(S, h, today); if (n >= 2 && n > (best?.n ?? 0)) best = { h, n }; }
  return best;
}
export const MARKS = [10, 25, 50, 100, 200, 365];                                   // the Dones Marco makes something of
export const okWeeks = w => { const o = {}; if (w && typeof w === 'object' && !Array.isArray(w)) for (const [k, n] of Object.entries(w)) if (/^\d{4}-\d\d-\d\d$/.test(k) && monday(k) === k && Number.isInteger(n) && n && Math.abs(n) <= 7) o[k] = n; return Object.keys(o).length ? o : null; };
