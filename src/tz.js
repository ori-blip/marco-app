// tz.js - this phone's time zone as the rule Marco's clock understands (moved here from the old Marco app, app/src/data.js).
// The rule is checked against the real changes for the next 6 years; a zone with no fixed yearly rule gets exact dates + until.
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
const TZ_OVER_24 = true;                                    // checked on the board (tztest, 2026-12-15); negative times are not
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
    return out.filter(r => r.t >= 0 && (TZ_OVER_24 || r.t <= 1440));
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
