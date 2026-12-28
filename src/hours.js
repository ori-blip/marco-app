// hours.js - the hours in which a habit is possible at all ("Tefillin until sundown", "the gym is open 6am to 10pm"). Set in chat.
// Outside them it can't be done, so nothing asks for it. Not the same as a time it is planned for, or a "by 8pm" he can be late for.
//   h.hours = { from, to }, one of them may be missing. Each is a clock minute (0-1439) or { sun: 'rise' | 'set', off: minutes }.
//   S.place = { n: 'Los Angeles', lat, lon, tz }: where the sun rises and sets. tz = the phone's zone when it was set.
// Everything here is worked out on the phone: no network, no AI. The place never leaves it, but for the city's name (the chat) and the locked backup.
const DAY = 864e5, MIN = 6e4, RAD = Math.PI / 180, pad = n => String(n).padStart(2, '0');

// ---------- the sun (NOAA's formulas, right to about a minute below the polar circles) ----------
function solar(ms) {                                      // the sun's declination (radians) and the equation of time (minutes) at that moment
  const t = (ms / DAY + 2440587.5 - 2451545) / 36525, L = (280.46646 + t * (36000.76983 + t * .0003032)) % 360 * RAD, M = (357.52911 + t * (35999.05029 - .0001537 * t)) * RAD, e = .016708634 - t * (.000042037 + .0000001267 * t);
  const C = (Math.sin(M) * (1.914602 - t * (.004817 + .000014 * t)) + Math.sin(2 * M) * (.019993 - .000101 * t) + Math.sin(3 * M) * .000289) * RAD, om = (125.04 - 1934.136 * t) * RAD;
  const lam = L + C - (.00569 + .00478 * Math.sin(om)) * RAD, ob = (23.439291 - .0130042 * t + .00256 * Math.cos(om)) * RAD, y = Math.tan(ob / 2) ** 2;
  return { dec: Math.asin(Math.sin(ob) * Math.sin(lam)), eq: 4 / RAD * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - .5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M)) };
}
const fmts = new Map();
function wallOf(ms, zone) {                               // the clock on the wall there: { k: day key, m: minute }
  if (!zone) { const d = new Date(ms); return { k: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, m: d.getHours() * 60 + d.getMinutes() }; }
  let f = fmts.get(zone); if (!f) fmts.set(zone, f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, x.value])); return { k: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute };
}
const num = k => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / DAY;
// Sunrise and sunset of day k at that place, in minutes from that day's midnight on the wall clock there (a midsummer sunset may be after 1440).
// null = the sun doesn't rise or set that day. noon: the sun at its highest.
export function sun(k, place, zone) {
  const at = (base, sign) => { let t = base; for (let i = 0; i < 5; i++) { const s = solar(t), c = sign ? (Math.cos(90.833 * RAD) - Math.sin(place.lat * RAD) * Math.sin(s.dec)) / (Math.cos(place.lat * RAD) * Math.cos(s.dec)) : 0;
    if (Math.abs(c) > 1) return null; t = base - s.eq * MIN + (sign ? sign * Math.acos(c) / RAD * 4 * MIN : 0); } return t; };
  const rel = ms => { if (ms == null) return null; const w = wallOf(Math.round(ms / MIN) * MIN, zone); return (num(w.k) - num(k)) * 1440 + w.m; };
  let base = num(k) * DAY + DAY / 2 - place.lon * 4 * MIN; base -= Math.floor(rel(at(base, 0)) / 1440) * DAY;      // a zone far from its longitude (Samoa): noon on that day's own date
  return { rise: rel(at(base, -1)), set: rel(at(base, 1)), noon: rel(at(base, 0)) };
}

// ---------- checked before anything is used ----------
const endOk = e => (Number.isInteger(e) && e >= 0 && e < 1440 ? e : e && ['rise', 'set'].includes(e.sun) ? { sun: e.sun, ...(Number.isInteger(e.off) && e.off && Math.abs(e.off) <= 180 ? { off: e.off } : {}) } : null);
export function okHours(x) {
  const from = endOk(x?.from), to = endOk(x?.to); if ((from == null && to == null) || JSON.stringify(from) === JSON.stringify(to)) return null;
  return { ...(from == null ? {} : { from }), ...(to == null ? {} : { to }) };
}
export function okPlace(p) {
  const n = String(p?.n ?? '').replace(/\s+/g, ' ').trim().slice(0, 40).replace(/[\uD800-\uDBFF]$/, ''), ok = (v, max) => typeof v === 'number' && Math.abs(v) <= max;
  return n && ok(p.lat, 90) && ok(p.lon, 180) ? { n, lat: p.lat, lon: p.lon, ...(typeof p.tz === 'string' && p.tz.length < 65 ? { tz: p.tz } : {}) } : null;
}
export const needsSun = x => [x?.from, x?.to].some(e => e?.sun);
// "32.08,34.78" and the city's name from the chat. Its noon has to be around noon on this phone's clock, or a sign or the city is wrong.
export function placeFrom(name, at, k, zone) {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,|]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(String(at ?? '')), p = m && okPlace({ n: name, lat: +m[1], lon: +m[2], tz: zone || Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (!p) return null; const noon = sun(k, p, zone).noon; return noon >= 600 && noon <= 1020 ? p : null;
}
// "06:00-22:00", "-sundown", "sunrise+30-", "18:00-02:00". null = not hours.
const END = '(\\d{1,2}(?::\\d\\d)?\\s*(?:[ap]\\.?m\\.?)?|sun(?:rise|down|set)(?:\\s*[+-]\\s*\\d{1,3}(?![\\d:]))?)?', RANGE = new RegExp(`^${END}\\s*(?:-|–|to|until)\\s*${END}$`, 'i');
function endOf(t) {
  if (!t) return { v: null }; const s = /^sun(rise|down|set)\s*(?:([+-])\s*(\d+))?$/i.exec(t); if (s) return s[3] > 180 ? null : { v: { sun: s[1].toLowerCase() === 'rise' ? 'rise' : 'set', off: +((s[2] ?? '') + (s[3] ?? 0)) } };
  const m = /^(\d{1,2})(?::(\d\d))?\s*(?:([ap])\.?m\.?)?$/i.exec(t), h = !m ? 99 : m[3] ? (+m[1] >= 1 && +m[1] <= 12 ? +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0) : 99) : m[2] == null ? 99 : +m[1];
  return h > 24 || +(m[2] ?? 0) > 59 || (h === 24 && +m[2]) ? null : { v: (h % 24) * 60 + +(m[2] ?? 0) };
}
export function parseHours(text) { const m = RANGE.exec(String(text ?? '').trim()), a = m && endOf(m[1]), b = m && endOf(m[2]); return a && b ? okHours({ from: a.v, to: b.v }) : null; }

// ---------- the hours on one day ----------
// { from, to, tail } in minutes from day k's midnight; null = no limit that day (none set, no place known, a place in another time zone than
// the phone is in now, or a sun that doesn't rise or set). start = when a day begins: 4 AM (240), or midnight on Marco's clock (0): 1 AM is minute
// 1500 of the evening before. tail: hours past midnight still run in the first hours of the day, till then.
const memo = new Map();
export function hoursOn(x, k, { place, zone, start = 240 } = {}) {
  if (!x) return null; const key = JSON.stringify([x, k, place, zone, start, zone ? 0 : new Date(num(k) * DAY).getTimezoneOffset()]); if (memo.has(key)) return memo.get(key);
  if (memo.size > 400) memo.clear(); const w = work(x, k, place, zone, start); memo.set(key, w); return w;
}
function work(x, k, place, zone, start) {
  if (needsSun(x)) { if (!place) return null; const noon = num(k) * DAY + DAY / 2; if (place.tz) try { const a = wallOf(noon, place.tz), b = wallOf(noon, zone); if (a.k !== b.k || a.m !== b.m) return null; } catch { return null; } }
  const next = new Date((num(k) + 1) * DAY).toISOString().slice(0, 10), end = (e, d = k) => { if (!e?.sun) return e ?? null; const v = sun(d, place, zone)[e.sun]; return v == null ? NaN : v + (e.off ?? 0); };
  let a = end(x.from), b = end(x.to); if (Number.isNaN(a) || Number.isNaN(b)) return null;
  if (a != null && b != null) {
    if (b <= a) { if (x.to?.sun === 'set') return null; b = end(x.to, next) + 1440; if (Number.isNaN(b)) return null; }      // past midnight. "5pm to sundown" in December: no limit is better than never
    if (a < start) { if (b > start && b - start >= start - a) a = null; else { a += 1440; b += 1440; } }
  } else if (b != null && b <= start) b += 1440; else if (a != null && a < start) a += 1440;
  if (a != null && a <= start) a = null; const tail = b != null && b - 1440 > start ? b - 1440 : null; if (b >= start + 1440) b = null;
  return a == null && b == null ? null : { from: a, to: b, tail };
}
// Minute m of that day: 'before' it opens, 'open', 'last' (the hour before it closes) or 'closed' for good.
export const stateOf = (w, m) => (!w || (w.tail != null && m < w.tail) ? 'open' : w.from != null && m < w.from ? 'before' : w.to == null || m < w.to - 60 ? 'open' : m < w.to ? 'last' : 'closed');
export const within = (w, m) => ['open', 'last'].includes(stateOf(w, m));

// ---------- in words ----------
const t = m => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + pad(mm) : ''}${h < 12 ? 'am' : 'pm'}`; };
const word = e => { if (!e.sun) return t(e); const s = e.sun === 'rise' ? 'sunrise' : 'sundown'; return e.off ? `${Math.abs(e.off)} min ${e.off < 0 ? 'before' : 'after'} ${s}` : s; };
export const hoursText = x => (x.from == null ? `until ${word(x.to)}` : x.to == null ? `from ${word(x.from)}` : `${word(x.from)} to ${word(x.to)}`);
// ... with today's times where the sun decides: "until sundown (4:49pm)".
export function hoursToday(x, w) {
  const of = [x.from?.sun && w?.from != null && t(w.from), x.to?.sun && w?.to != null && t(w.to)].filter(Boolean); return hoursText(x) + (of.length ? ` (${of.join(' to ')})` : '');
}
