// The rank: one badge for all his habits together, from the weeks he kept to his plan. No DOM, no clock: S, today's day key and the minute in.
// A week (Mon-Sun) is strong when the Dones of all habits together reach 70% of what he planned, to the nearest whole. Each habit counts at most what it
// planned, so more of one never hides another, and one habit or five go up equally fast. Strong weeks add up: RANKS says how many each rank takes.
//   One weak week: nothing. Two in a row: the badge is dull until the next strong one. Every four in a row: one rank down, never below Bronze once he
//   had it. Two strong ones in a row win a lost rank back. A week that doesn't count (a break, a pause, fewer than 3 planned) neither adds nor breaks a row.
// S.rank = { w: { 'its monday': 1 strong | -1 weak | 0 doesn't count }, now: { k: monday, p: { habit: planned } }, last: the same for the week before,
//   up: the highest step he was shown }. Results are written down, so a habit deleted later never changes them.
// The plan of a week is the one of its Monday (now.p): a habit taken away or lowered on a Wednesday counts from the next Monday on, like a new one.
// The week before (last) can still become strong, never weak again: Sunday is answered on Monday, a day he forgot or a tick from his desk Marco comes later.
import { monday, needs, met, daysOf } from './runs.js'; import { weekPlan } from './friends-rules.js';

export const RANKS = [['Iron', 0], ['Bronze', 1], ['Silver', 3], ['Gold', 6], ['Platinum', 10], ['Diamond', 16], ['Master', 24], ['Legend', 36]], STAR = 12, LEAST = 3, LATE = 18 * 60;      // LATE: on Monday, as in the groups (friends.js, closing)
const TOP = RANKS.length - 1, plus = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sum = o => Object.values(o).reduce((a, n) => a + n, 0);
export const target = planned => Math.max(1, Math.floor(.7 * planned + .5));      // 7 -> 5, 12 -> 8, 35 -> 25 (as tried out on made-up people: qa/marco/ranks.mjs)

// ---------- one week ----------
const dones = (S, id, k) => met(S, { id }, k), didIn = (S, w) => Object.entries(w.p).reduce((a, [id, n]) => a + Math.min(n, dones(S, id, w.k)), 0);
const resultOf = (S, w) => { const n = sum(w.p); return n < LEAST ? 0 : didIn(S, w) >= target(n) ? 1 : -1; };
// Left out of this week: paused, on a break, begun or come back in the middle of it, or every day of it taken off beforehand.
const out = (S, h, k, rest) => (h.weeks?.[k] < 0) || needs(S, h, k) < 0 || !!h.paused && !h.pausedAt || !!rest && (!!h.paused || !!rest(h));
const freshPlan = (S, k, rest) => Object.fromEntries(S.habits.filter(h => !h.check && !out(S, h, k, rest)).map(h => [h.id, weekPlan(h)]));      // the whole plan: planNow takes the days off away, once
// What is left of Monday's plan: days taken off beforehand and breaks go; a habit that is gone stays in it.
function planNow(S, w, rest) {
  const p = {}; for (const [id, n] of Object.entries(w.p)) { const h = S.habits.find(x => x.id === id); if (!h) { p[id] = n; continue; } if (out(S, h, w.k, rest)) continue;
    const off = h.goal ? 0 : daysOf(w.k).filter(k => (h.days || 0x7F) >> new Date(k + 'T12:00').getDay() & 1 && S.days[k]?.off?.[id]).length; if (n > off) p[id] = n - off; }
  return { k: w.k, p };
}
const written = (S, all, k) => ({ k, p: Object.fromEntries(all.filter(h => !h.check && h.weeks?.[k] > 0 && !(h.paused && !h.pausedAt && !dones(S, h.id, k))).map(h => [h.id, h.weeks[k]])) });      // from what runs.js wrote down

// Runs right after keepWeeks (runs.js), before every save. at = the minute of the day. Pauses and breaks are in h.weeks already. The first time: his whole past, with the habits he has deleted since.
export function keepRank(S, today, at = 0) {
  const k = monday(today), r = S.rank ??= { w: {} }, first = !r.now, before = plus(k, -7); 
  if (!first && r.now.k > k) { for (const m in r.w) if (m >= k) delete r.w[m]; r.now = r.last?.k === k ? r.last : { k, p: freshPlan(S, k) }; if (!(r.last?.k < k)) delete r.last; }      // the clock (or he) went back: what it wrote from this week on never happened
  if (first || r.now.k < k) {
    const all = first ? [...S.habits, ...(S.gone ?? []).filter(g => g?.id != null && !S.habits.some(h => h.id === g.id))] : S.habits, keys = all.flatMap(h => (h.check ? [] : Object.keys(h.weeks ?? {}))).sort();
    if (r.last && r.last.k < before) close(S, r, r.last);
    const weekOf = m => (!first && m === r.now.k ? planNow(S, r.now) : written(S, all, m));
    for (let m = first ? keys[0] ?? k : r.now.k; m < before; m = plus(m, 7)) r.w[m] ??= resultOf(S, weekOf(m));
    const l = weekOf(before); delete r.last; if (first ? keys[0] < k : true) r.last = l; r.now = { k, p: freshPlan(S, k) };
  }
  if (today === k) r.now.p = { ...freshPlan(S, k) };      // on Monday itself he may still change his plan
  if (r.last) { const v = resultOf(S, r.last), had = r.w[r.last.k]; if (had == null ? v >= 0 || today > k || at >= LATE : had < 0 && v > 0) r.w[r.last.k] = v; }
  if (first) r.up = Math.max(r.up ?? 0, step(stand(r.w)));
}
function close(S, r, w) { if (r.w[w.k] == null || r.w[w.k] < 0) { const v = resultOf(S, w); if (r.w[w.k] == null || v > 0) r.w[w.k] = v; } }

// ---------- all of them ----------
const rawOf = n => RANKS.findLastIndex(([, t]) => n >= t);
// { rank, dull, stars, total, lost, row }: lost = ranks to win back, row = strong weeks in a row.
export function stand(w = {}) {
  let total = 0, lost = 0, weak = 0, row = 0; for (const k of Object.keys(w).sort()) { const v = w[k]; if (!v) continue;
    if (v > 0) { total++; row++; weak = 0; if (lost && row % 2 === 0) lost--; } else { weak++; row = 0; if (weak % 4 === 0 && rawOf(total) - lost > 1) lost++; } }
  const rank = rawOf(total) - lost; return { rank, dull: weak > 1, stars: rank === TOP ? Math.floor((total - RANKS[TOP][1]) / STAR) : 0, total, lost, row };
}
const step = s => s.rank + s.stars;                                                  // up to Legend a rank, then a star
// He is higher than he was ever shown: { rank, stars, total }, or null. seen() writes it down.
export function risen(S) { const s = stand(S.rank?.w); return S.rank?.now && !s.dull && step(s) > (S.rank.up ?? 0) ? s : null; }
export function seen(S) { if (S.rank) S.rank.up = Math.max(S.rank.up ?? 0, step(stand(S.rank.w))); }

// Everything his page says. next = strong weeks to go to `to` (a rank, or null = the next star); bar = [all, full]; week = { of, did, need, strong, can } or
// { why: 'rest' | 'new' | 'few' } when this week doesn't count.
export function view(S, today, rest = () => false) {
  const s = stand(S.rank?.w), raw = rawOf(s.total), from = RANKS[raw][1], size = raw < TOP ? RANKS[raw + 1][1] - from : STAR, full = raw < TOP ? s.total - from : (s.total - from) % STAR;
  const o = { ...s, next: s.lost ? 2 - s.row % 2 : size - full, to: s.lost ? s.rank + 1 : raw < TOP ? raw + 1 : null, bar: s.lost ? [2, s.row % 2] : [size, full] };
  const now = S.rank?.now, w = now && now.k === monday(today) ? planNow(S, now, rest) : { k: monday(today), p: {} }, planned = sum(w.p), did = didIn(S, w), of = target(planned);
  if (planned < LEAST) { const mine = S.habits.filter(h => !h.check), up = mine.filter(h => !h.paused && !rest(h)); return { ...o, week: { why: mine.length && !up.length ? 'rest' : up.reduce((a, h) => a + Math.abs(needs(S, h, w.k)), 0) >= LEAST ? 'new' : 'few' } }; }
  const left = daysOf(w.k).filter(k => k >= today).length, can = Object.entries(w.p).reduce((a, [id, n]) => a + Math.min(n, dones(S, id, w.k) + (S.habits.some(h => h.id === id) ? left - !!S.days[today]?.done?.[id] : 0)), 0);
  return { ...o, week: { of, did, need: Math.max(0, of - did), strong: did >= of, can: can >= of } };
}
export const mine = S => { const { rank, dull } = stand(S.rank?.w); return { n: rank, dull }; };      // what friends see: never a number of weeks

// A backup, an old save: only what can be read stays.
const isWeek = k => /^\d{4}-\d\d-\d\d$/.test(k) && !Number.isNaN(Date.parse(k)) && monday(k) === k, obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const okPlan = x => obj(x) && isWeek(x.k) && obj(x.p) && Object.values(x.p).every(n => Number.isInteger(n) && n > 0 && n <= 7);
export function okRank(x) {
  const up = Number.isInteger(x?.up) && x.up >= 0 ? x.up : null; if (!obj(x) || !obj(x.w) || !okPlan(x.now)) return up == null ? null : { w: {}, up };      // worked out again, and nothing told twice
  const w = Object.fromEntries(Object.entries(x.w).filter(([k, v]) => isWeek(k) && [1, 0, -1].includes(v)));
  return { w, now: { k: x.now.k, p: { ...x.now.p } }, up: up ?? step(stand(w)), ...(okPlan(x.last) && x.last.k < x.now.k ? { last: { k: x.last.k, p: { ...x.last.p } } } : {}) };
}
export const okBadge = b => obj(b) && Number.isInteger(b.n) && b.n >= 0 && b.n <= TOP && typeof b.dull === 'boolean';
