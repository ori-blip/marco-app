// Habit card and Add / Edit habit: the Marco app's own screens (app/src/ui.js: openCard,
// habitForm), reused for Solo (Ori, 2026-12-17: "these designs are already done, just give me those").
// Solo habits: days = bitmask, bit 0 = Sunday (0x7F = every day), goal = N a week (flexible), paused.
// Left out on purpose: per-habit reminders (Marco's check-ins remind). A deadline comes only from the name ("by 8pm"), see kindOf.
import { marco, ICONS, ICON_WORDS } from './face.js';
import { run } from './runs.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const every = h => !h.goal && (!h.days || h.days === 0x7F);
export const onDay = (h, wday) => !h.paused && (h.goal ? true : every(h) || !!(h.days >> wday & 1));
export function scheduleText(h) {
  if (h.goal) return `${h.goal}× a week`;
  if (every(h)) return 'Every day';
  if (h.days === 0x3E) return 'Weekdays';
  if (h.days === 0x41) return 'Weekends';
  return [1, 2, 3, 4, 5, 6, 0].filter(i => h.days >> i & 1).map(i => NAMES[i]).join(', ');
}

// Habit kinds (design/solo/habit-lock-spec.md, sections 1 and 5b), set from the name on add:
// by = "by <time>", or a stop word plus a time (stop in time); no = a stop word, no time (not all day); do = the rest.
// For by / no habits a day with no answer is unknown, never a miss.
const STOP = /\b(stop|quit|don'?t|no|never|cut|less|fewer|limit|by)\b/i;
const AM = /\b(up|wake|woke|rise|morning|breakfast)\b/i;
const DAYW = /\b(noon|lunch|afternoon)\b/i;
const BED = /\b(bed|bedtime|sleep|asleep|lights?|night)\b/i, DEV = /\b(screens?|phone|laptop|tv)\b/i;
const nrm = s => String(s ?? '').replace(/[\u2018\u2019\u201B\u2032]/g, "'");
export const KINDS = ['do', 'by', 'no'];
export const hkind = h => (KINDS.includes(h?.kind) ? h.kind : 'do');
export const unsure = h => hkind(h) !== 'do';                           // by / no: an unlogged day is unknown
// A time in the name, in minutes from midnight ("by 8pm" = 1200, "20:00", "at 7" = 7pm unless it's a morning habit), else null.
export function nameTime(name) {
  const s = nrm(name);
  let m = /\b(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\b/i.exec(s);
  if (m) { const h = +m[1]; if (h < 1 || h > 12) return null; return (h % 12 + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +(m[2] || 0); }
  if (/\bnoon\b/i.test(s)) return 720;
  if (/\bmidnight\b/i.test(s)) return 0;
  m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s) || /\b(?:by|at|before|after|till|until)\s+(\d{1,2})(?::([0-5]\d))?\b/i.exec(s);
  if (!m) return null;
  const h = +m[1], mm = +(m[2] || 0);
  if (h > 23) return null;
  const clock24 = h >= 13 || h === 0 || /^0\d/.test(m[1]);              // "20:00", "07:30"
  if (clock24) return h * 60 + mm;
  // A bare 12 is midnight for a bedtime or a deadline ("Bed by 12"), noon only with a day word; a bare 1-3 is after
  // midnight for a night habit ("Lights out by 1"). Those land in the 0-240 band that counts as the evening before.
  const day = AM.test(s) || DAYW.test(s), night = !day && (BED.test(s) || DEV.test(s) && /\b(by|before|till|until|after)\s+\d/i.test(s));
  if (h === 12) return (night || (!day && /\b(by|before|till|until)\s+12\b/i.test(s)) ? 0 : 720) + mm;
  return (h <= 3 && night ? h : AM.test(s) ? h : h + 12) * 60 + mm;
}
// The name with its time changed to `at` (the Fix ladder's Move for a `by` habit, and Grow moving it back), in the name's
// own style: "Laptop shut by 8pm" → "Laptop shut by 8:30pm", "Off by 20:00" → "Off by 20:30", "Bed by 11" → "Bed by 11:30".
export function retime(name, at) {
  const s = String(name ?? ''), [h, mm] = hm(at), h12 = `${h % 12 || 12}${mm ? ':' + pad(mm) : ''}`;
  const put = (m, t) => s.slice(0, m.index) + t + s.slice(m.index + m[0].length);
  let m = /\b(\d{1,2})(?::([0-5]\d))?(\s*)([ap])(\.?m\b\.?)/i.exec(s);
  if (m) { const ap = h < 12 ? 'a' : 'p'; return put(m, `${h12}${m[3]}${/[A-Z]/.test(m[4]) ? ap.toUpperCase() : ap}${m[5]}`); }
  m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s);
  if (m) return put(m, +m[1] >= 13 || +m[1] === 0 || /^0\d/.test(m[1]) ? `${pad(h)}:${pad(mm)}` : `${h % 12 || 12}:${pad(mm)}`);
  m = /\b(by|at|before|after|till|until)(\s+)(\d{1,2})(?::([0-5]\d))?\b/i.exec(s);
  return m ? put(m, `${m[1]}${m[2]}${h12}`) : s;
}
// A deadline you can beat ("by 8pm"), not a time you keep off after ("No phone after 9pm"): only these ask By 8 · Late.
export const deadline = h => hkind(h) === 'by' && atOf(h) != null && (/\b(by|before|till|until)\s*\d/i.test(nrm(h.name)) || !/\bafter\b/i.test(nrm(h.name)));
export const kindOf = (name, at) => {
  const t = at ?? nameTime(name), s = nrm(name);
  if (t != null && (/\bby\s*\d/i.test(s) || STOP.test(s))) return 'by';
  return STOP.test(s) ? 'no' : 'do';
};
// The habit's time (the When row's `at`, else the time in its name), minutes from midnight or null.
export const atOf = h => (Number.isFinite(h?.at) ? h.at : nameTime(h?.name));
export const cut = (s, n) => s.slice(0, n).replace(/[\uD800-\uDBFF]$/, '');      // never through the middle of an emoji
// Times print like the cue: "8pm", "8:30" (atText); "8", "8:30" for "By 8" (atShort).
const hm = m => { m = ((m % 1440) + 1440) % 1440; return [Math.floor(m / 60), m % 60]; };
export const atText = m => { const [h, mm] = hm(m); return mm ? `${h % 12 || 12}:${pad(mm)}` : `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`; };
export const atShort = m => { const [h, mm] = hm(m); return `${h % 12 || 12}${mm ? ':' + pad(mm) : ''}`; };
const hhmm = m => { const [h, mm] = hm(m); return `${pad(h)}:${pad(mm)}`; };

// The plan (spec 2A, 5): the When row gives cue (the label) + at; `no` habits get the Riskiest moment row instead,
// and a picked moment also sets tiny = "Clean till {moment}" (so Shrink has a real step).
export const WHEN = [['After work', 1080], ['After dinner', 1200]];
export const MOMENT = [['Morning', 540], ['Lunch', 750], ['Evening', 1140]];
export const cleanTill = cue => `Clean till ${String(cue).toLowerCase()}`;
// The bad-day version (Ori, 2026-12-21): every `do` / `by` habit gets one when added, never called "tiny" on screen.
// A number up to 100 shrinks to 1 ("Read 10 pages" -> "Read 1 page", "20 push-ups" -> "1 push-up"); else "2 minutes".
export function badDay(name) {
  const s = String(name ?? '').replace(/\s+by\b.*$/i, '').trim(), m = /\b(\d[\d,]*)\s+([A-Za-z-]+)/.exec(s);
  const clock = m && (/^[ap]\.?m\.?$/i.test(m[2]) || s[m.index - 1] === ':');   // "7 am", "7:30 am" are times, not counts
  if (m && !clock && +m[1].replace(/,/g, '') > 1 && +m[1].replace(/,/g, '') <= 100) {
    const w = /sses$/i.test(m[2]) ? m[2].slice(0, -2) : /[^s]s$/i.test(m[2]) ? m[2].slice(0, -1) : m[2];
    const t = s.slice(0, m.index) + '1 ' + w + s.slice(m.index + m[0].length);
    if (t.length <= 30) return t;
  }
  return '';   // no amount to shrink (Tefillin, Gym): no made-up "2 minutes" (Ori, 2026-12-21)
}
export const autoTiny = t => /^clean till (morning|lunch|evening)$/i.test(String(t ?? '').trim());
// Vague wishes (5b, no AI): no digit, a vague word, and no stop word ("No dairy", "Quit sugar" are clear `no` habits).
const VAGUE = /\b(balance|better|less|more|health(y|ier)|happier|improve|earlier|later|fewer)\b/i, STOPW = /\b(no|stop|quit|cut|never|don'?t|limit)\b/i;
export const vague = name => { const s = nrm(name).trim(); return !!s && !/\d/.test(s) && VAGUE.test(s) && !STOPW.test(s); };
// The plan's time in words: the cue label ("After dinner", "8pm"), else the time ("8pm"), else ''.
export const cueText = h => { if (h?.cue) return h.cue; const at = atOf(h); return at != null ? atText(at) : ''; };
// "Make 8pm easy?": a time as is, a moment or "After work" in lower case; with no time the habit's own name
// ("Make no dairy easy?", the line stays 28 characters at most), else "it".
const lc1 = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
export const cueWord = h => { const c = cueText(h); if (c) return /^\d/.test(c) ? c : c.toLowerCase();
  const n = lc1(String(h?.name ?? '').trim()); return n && n.length <= 17 ? n : 'it'; };
// Shape it with Marco needs the shaping chat (build plan step 8: shape, chips, the plan action). Until that ships, vague
// names get the normal Add page, so the button never promises a plan the chat can't make. Step 8 turns this on.
// (QA can turn it on in the browser with globalThis.SOLO_SHAPE = true.)
export const SHAPE_READY = false;
export const shapeReady = () => SHAPE_READY || globalThis.SOLO_SHAPE === true;

// Setup templates (5b, no AI; first match wins). Each is a one-time change to the world; the first one takes under a minute
// on the phone. {at} prints like the cue. An entry that needs a time is left out when the habit has none. No match = none.
const SETUPS = [
  [/\b(laptop|claude|work(s|ing)?\b(?!\s*out)|computer|e-?mail|slack)/i, ['Alarm {at}: Lid down', 'Laptop charger in hall', 'Laptop sleeps {at+5}']],
  [/\b(phone|screen|scroll|instagram|insta\b|tiktok|social|youtube)/i, ['Phone sleeps in the hall', 'App limit at {at}']],
  [/\b(dairy|milk|cheese)/i, ['Oat milk on the list', 'No dairy in the house']],
  [/\b(sugar|sweet|snack|chocolate|alcohol|beer|wine|drink)/i, ['None in the house', 'Fruit on the counter'], /\bwater\b/i],
  [/\b(bed|sleep|lights?\b)/i, ['Alarm {at-30}: wind down', 'Phone sleeps in the hall']],
  [/\b(read|book)/i, ['Book on your pillow']],
  [/\bgym/i, ['Gym bag by the door']],                      // helps at any hour, also straight from work (shoes only help from home)
  [/\b(run|walk|workout)/i, ['Shoes by the door']],
];
// The same set-ups as Marco suggests them on home: with a verb, so it's a suggestion and never "is it there now?" (three of four
// fresh readers read "Gym bag by the door?" that way, 2026-12-24). His own set-up (chat) keeps his words.
const SUGGEST = [[/^Alarm (\d[\d:apm]*): (?:Lid|wind) down$/, 'Set an alarm for $1?'], [/^Laptop charger in hall$/, 'Keep your charger in the hall?'], [/^Laptop sleeps (\d[\d:apm]*)$/, 'Let the laptop sleep at $1?'],
  [/^Phone sleeps in the hall$/, 'Leave your phone in the hall?'], [/^App limit at (\d[\d:apm]*)$/, 'Set an app limit at $1?'], [/^Oat milk on the list$/, 'Put oat milk on the list?'],
  [/^No dairy in the house$/, 'Keep dairy out of the house?'], [/^None in the house$/, 'Keep it out of the house?'], [/^Fruit on the counter$/, 'Put fruit on the counter?'],
  [/^Book on your pillow$/, 'Put a book on your pillow?'], [/^Gym bag by the door$/, 'Put your gym bag by the door?'], [/^Shoes by the door$/, 'Put your shoes by the door?']];
export const suggest = s => { const t = String(s).replace(/[.?!\s]+$/, ''), x = SUGGEST.find(([re]) => re.test(t)); return x ? t.replace(...x) : `${t}?`; };
export function setupFor(h) {
  const n = nrm(h?.name), row = SETUPS.find(([re, , not]) => re.test(n) && !(not && not.test(n)));
  if (!row) return [];
  const at = atOf(h);
  return row[1].filter(s => at != null || !s.includes('{')).map(s => s.replace(/\{at([+-]\d+)?\}/g, (_, d) => atText(at + (+d || 0))).slice(0, 28));
}

// The When row (Add and Edit). Nothing picked = Anytime (no chip lit, as in the mockup).
// src = where the pick came from: auto (nothing picked, follows the name's time),
// name (the name's time), fixed (After work / a moment), own (Pick time), any (Anytime, tapped).
export function whenRow(kind, w, nameAt) {
  const risk = kind === 'no', opts = risk ? MOMENT : WHEN, cue = w?.cue || '';
  const chip = (label, at, on, src = '') => `<button type="button" class="wc${on ? ' on' : ''}" data-act="hwhen" data-v="${esc(label)}" data-at="${at}"${src ? ` data-src="${src}"` : ''} aria-pressed="${on}">${esc(label)}</button>`;
  let mid = '';
  // The name's time (Ori, 2026-12-21): lit, and a tap opens the time picker; a new time is written into the name.
  if (!risk && nameAt != null) mid = `<label class="wc wtm${w?.src === 'name' ? ' on' : ''}" aria-pressed="${w?.src === 'name'}"><span>${esc(atText(nameAt))}</span><input type="time" id="wtime" data-name="1" value="${hhmm(nameAt)}" aria-label="Change the time"></label>`;
  else if (!risk) { const own = w?.src === 'own' && Number.isFinite(w.at);
    mid = `<label class="wc wtm${own ? ' on' : ''}" aria-pressed="${own}"><span>${own ? esc(atText(w.at)) : 'Pick time'}</span><input type="time" id="wtime" value="${own ? hhmm(w.at) : ''}" aria-label="Pick time"></label>`; }
  return `<div class="whq">${risk ? 'Riskiest moment?' : 'When?'}</div><div class="wch">${opts.map(([l, a]) => chip(l, a, w?.src === 'fixed' && cue === l)).join('')}${mid}${chip('Anytime', '', w?.src === 'any')}</div>`;
}
// Where a saved habit's pick comes from (for the Edit page).
export function whenOf(h, kind = hkind(h)) {
  const nameAt = nameTime(h?.name), risk = kind === 'no';
  if (h?.cue && (risk ? MOMENT : WHEN).some(([l]) => l === h.cue)) return { src: 'fixed', cue: h.cue, at: Number.isFinite(h.at) ? h.at : (risk ? MOMENT : WHEN).find(([l]) => l === h.cue)[1] };
  if (!risk && Number.isFinite(h?.at)) return nameAt === h.at ? { src: 'name', cue: atText(h.at), at: h.at } : { src: 'own', cue: atText(h.at), at: h.at };
  if (!risk && nameAt != null) return { src: 'name', cue: atText(nameAt), at: nameAt };
  return { src: 'auto', cue: '', at: null };
}
// The card's plan line: "8pm · tiny: close Claude" (the schedule only when not daily). Opens Edit.
export function planLine(h, hrs = '') {
  if (h.paused) return 'Paused';
  const tiny = String(h.tiny ?? '').trim(), when = cueText(h), parts = [];
  if (when && !(tiny && tiny.toLowerCase().includes(when.toLowerCase()))) parts.push(when);
  if (hrs) parts.push(parts.length ? hrs : hrs[0].toUpperCase() + hrs.slice(1));      // the only hours it is possible: "8am · until sundown (4:49pm)"
  if (!every(h)) parts.push(scheduleText(h));
  return parts.join(' · ') || 'Anytime';
}

// Day states for the card (same words as the Marco app): done, missed, off, pending (today, not yet), future.
// An explicit "No" is a miss. For by / no habits an unlogged day is unknown, so it shows as off, never missed.
// From his first day with this habit (10 years at most) till today, and always the last 8 days.
function states(h, S, today) {
  const out = [], loose = unsure(h), tk = dk(today);
  let first = null, from = null;
  for (const [k, D] of Object.entries(S.days)) if (k <= tk && (D?.done?.[h.id] || D?.no?.[h.id])) { if (!from || k < from) from = k; if (D.done?.[h.id] && (!first || k < first)) first = k; }
  const n = from ? Math.round((new Date(tk + 'T12:00') - new Date(from + 'T12:00')) / 864e5) : 0;
  for (let i = Math.min(3660, Math.max(n, 7)); i >= 0; i--) {
    const d = new Date(today); d.setDate(today.getDate() - i); const k = dk(d), D = S.days[k], done = !!D?.done?.[h.id];
    const st = done ? 'done' : i === 0 ? (onDay(h, d.getDay()) ? 'pending' : 'off') : D?.no?.[h.id] ? 'missed'
      : (loose || !first || k < first || h.goal || D?.off?.[h.id] || !onDay(h, d.getDay())) ? 'off' : 'missed';
    out.push({ date: k, d, state: st, no: !!D?.no?.[h.id] });
  }
  return out;
}
// Never a 0 on the card (spec 2D): Total and Best week (Mon-Sun), with a dash until there's something.
const dash = n => (n ? n : '–');
function bestWeek(list) {
  const wk = {};
  for (const x of list) if (x.state === 'done') { const m = new Date(x.d); m.setDate(m.getDate() - (m.getDay() + 6) % 7); const k = dk(m); wk[k] = (wk[k] || 0) + 1; }
  return Math.max(0, ...Object.values(wk));
}

// The habit card (openCard): name, plan, one month with its score, Total and Best week, one main action + Edit (Ori, 2026-12-26).
// month = "2026-11": an earlier one, only to look at; the last 7 days can be corrected in any month.
// late = a `by` habit tapped 30+ min after its deadline: the action row asks "By 8" · "Late" (honest logging, spec 2C).
// can(date) = this day can still be ticked (a linked Marco takes today and yesterday); no = why today can't ("3/3 this week").
const ARROW = l => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${l ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
// The last 12 months at once (Settled 2026-12-29): a month is a block of dots, 7 in a row from the 1st on. Done = mint, every other day the same faint
// grey: a year only shows what is there, a miss is never marked. A tap on a month goes into it. Two paths per month, so only 12 things fade in.
const spots = l => l.map(n => `M${3.5 + 10 * ((n - 1) % 7)} ${3.5 + 10 * Math.floor((n - 1) / 7)}h0`).join('');
function yearHtml(h, list, tk, low) {
  const [y, m] = tk.split('-').map(Number), done = new Set(list.filter(x => x.state === 'done').map(x => x.date)); let sum = 0, out = '';
  for (let i = 11; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1), k = dk(d).slice(0, 7), dim = i ? new Date(y, m - i, 0).getDate() : +tk.slice(8), all = Array.from({ length: dim }, (_, j) => j + 1), on = all.filter(n => done.has(`${k}-${pad(n)}`)); sum += on.length;
    out += `<button type="button"${k >= low ? ` data-act="cymon" data-id="${h.id}" data-m="${k}"` : ' disabled'} aria-label="${d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}: ${on.length} ${on.length === 1 ? 'day' : 'days'}"><b>${d.toLocaleDateString('en-US', { month: 'short' })}</b><span><svg viewBox="0 0 67 47" aria-hidden="true"><path d="${spots(all.filter(n => !on.includes(n)))}"/></svg><svg viewBox="0 0 67 47" class="on" style="animation-delay:${(11 - i) * 40}ms" aria-hidden="true"><path d="${spots(on)}"/></svg></span></button>`;
  }
  return { sum, html: `<div class="cy-yr">${out}</div>` };
}
const DOWN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#C3B1FF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
export function cardHtml(h, S, today, { icon, pick, late, can = () => true, no = '', month, hrs = '' } = {}) {
  const list = states(h, S, today), last = list[list.length - 1], tk = dk(today), cur = tk.slice(0, 7);
  const row = run(S, h, tk);
  const total = Object.entries(S.days).filter(([k, D]) => k <= tk && D?.done?.[h.id]).length;
  // A day he forgot (Ori, 2026-12-18): tap one of the last 7 days, then confirm with the main button ("Mark Tue"). Only its ring says so (Ori, 2026-12-27).
  const past = h.paused ? [] : list.slice(-8, -1).filter(x => can(x.date)), sel = past.find(x => x.date === pick), selOn = sel?.state === 'done';
  const lost = past.filter(x => x.state !== 'done' && !x.no && onDay(h, x.d.getDay()) && !(h.startedAt && x.date < h.startedAt));
  const wd = x => x.d.toLocaleDateString('en-US', { weekday: 'short' }), dname = x => (x === list[list.length - 2] ? 'yesterday' : wd(x));
  // From the first month with something in it (or with a day he can still correct) till this one.
  const low = [cur, list.find(x => x.state === 'done' || x.no)?.date, lost[0]?.date, sel?.date].filter(Boolean).map(k => k.slice(0, 7)).sort()[0];
  const M = sel ? sel.date.slice(0, 7) : /^\d{4}-\d\d$/.test(month ?? '') && month >= low && month < cur ? month : cur, now = M === cur;
  const [y, m] = M.split('-').map(Number), step = n => dk(new Date(y, m - 1 + n, 1)).slice(0, 7), mName = k => new Date(k + '-01T12:00').toLocaleDateString('en-US', { month: 'long', ...(k.slice(0, 4) === cur.slice(0, 4) ? {} : { year: 'numeric' }) });
  const days = new Map(list.filter(x => x.date.startsWith(M)).map(x => [x.date, x])), all = [...days.values()], lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, dim = new Date(y, m, 0).getDate();
  // The score: "21 of 25 days", only days that are over (or done). by / no: unlogged nights are unknown, so "of" needs enough answers (4+, and
  // half the planned days so far). With a weekly goal or on a break nobody knows the days that were meant: just how many.
  const counted = all.filter(x => x.state === 'done' || x.state === 'missed').length, doneM = all.filter(x => x.state === 'done').length;
  const plan = all.filter(x => x !== last && onDay(h, x.d.getDay()) && !S.days[x.date]?.off?.[h.id] && !(h.startedAt && x.date < h.startedAt)).length;
  const of = !h.goal && !h.paused && (!unsure(h) || (counted >= 4 && counted >= plan / 2)), many = n => (n === 1 ? 'day' : 'days');
  const score = doneM ? `<b>${doneM}</b><span>${of ? `of ${counted} ${many(counted)}` : many(doneM)}</span>` : `<span>${now ? 'No days yet' : 'No days'}</span>`;
  // The year is there once there are two months to look back on.
  const first = list.find(x => x.state === 'done')?.date, back2 = new Date(today); back2.setDate(1); back2.setMonth(back2.getMonth() - 2);
  const hasY = !!first && first <= `${dk(back2).slice(0, 7)}-${tk.slice(8)}`, year = hasY && month === 'year' ? yearHtml(h, list, tk, low) : null;
  let cal = '<i></i>'.repeat(lead);
  for (let n = 1; n <= dim; n++) {
    const k = `${M}-${pad(n)}`, x = days.get(k), st = k > tk ? 'future' : x?.state ?? 'off', cls = [st, k === tk ? 'today' : ''];
    if (past.includes(x)) cls.push('yd', x === sel ? 'sel' : !h.goal && lost.includes(x) ? 'lost' : '');
    cal += `<i class="${cls.filter(Boolean).join(' ')}"${past.includes(x) ? ` data-act="cyday" data-id="${h.id}" data-k="${k}" role="button" aria-label="${dname(x)}: ${st === 'done' ? 'done' : 'not done'}"` : ''}><u>${n}</u></i>`;
  }
  const link = sel ? `<button type="button" class="cy-f sel" data-act="cyday" data-id="${h.id}" data-k="${sel.date}">Cancel</button>` : '';
  const arrow = (l, k, on) => `<button type="button" class="cy-a"${on ? ` data-act="cymon" data-id="${h.id}" data-m="${k}" aria-label="${mName(k)}"` : ` disabled aria-label="${l ? 'Earlier' : 'Later'}"`}>${ARROW(l)}</button>`;
  const edit = `<button class="btn2" data-act="hedit" data-id="${h.id}">Edit habit</button>`;
  const acts = sel ? `<button class="btn2${selOn ? '' : ' main'}" data-act="${selOn ? 'cyundo' : 'cydone'}" data-id="${h.id}" data-k="${sel.date}">${selOn ? 'Undo' : 'Mark'} ${dname(sel)}</button>${edit}`
    : !now ? `<button class="btn2" data-act="cymon" data-id="${h.id}" data-m="">Back to today</button>`
    : late != null ? `<button class="btn2" data-act="cby" data-id="${h.id}">By ${atShort(late)}</button><button class="btn2" data-act="clate" data-id="${h.id}">Late</button>`
    : last.state === 'done' ? `<button class="btn2" data-act="undo" data-id="${h.id}">Undo today</button>${edit}`
    : no ? `<button class="btn2 no" disabled>${esc(no)}</button>${edit}`
    : `<button class="btn2 main" data-act="cdone" data-id="${h.id}">Mark done</button>${edit}`;
  return `<div class="dim" data-act="cclose"></div><div class="open2 cy" role="dialog">
    <div class="hd"><div><h4>${esc(h.name)}</h4><div class="soft sub2 plan" data-act="hedit" data-id="${h.id}" role="button" aria-label="Change the plan"><span>${esc(planLine(h, hrs))}</span><i>›</i></div></div><button class="x" data-act="cclose" aria-label="Close">&#x2715;</button></div>
    ${year ? `<div class="cy-m"><b>Last 12 months</b></div>
    <div class="cy-h"><b>${year.sum}</b><span>${many(year.sum)}</span></div>${year.html}` : `<div class="cy-m">${hasY ? `<button type="button" class="cy-y" data-act="cymon" data-id="${h.id}" data-m="year" aria-label="${esc(mName(M))}. Last 12 months"><b>${esc(mName(M))}</b>${DOWN}</button>` : `<b>${esc(mName(M))}</b>`}${arrow(true, step(-1), M > low)}${arrow(false, step(1), !now)}</div>
    <div class="cy-h">${score}${link}</div>
    <div class="cy-w">${'MTWTFSS'.split('').map(L => `<b>${L}</b>`).join('')}</div><div class="cy-g${lead + dim > 35 ? ' six' : ''}">${cal}</div>`}
    <div class="cy-s">${row >= 2 ? `<span>In a row<b>${row} weeks</b></span>` : ''}<span>Total<b>${dash(total)}</b></span><span>Best week<b>${dash(bestWeek(list))}</b></span></div>
    <div class="acts">${acts}</div></div>`;
}

// Add / Edit habit (habitForm): icon, the name, the 7 days or "Flexible: N days a week", one Save; Pause · Delete.
const CAL = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="rgba(246,238,243,.75)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`;
const BACK = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
export const flexLine = (on, n) => on ? `<b>Flexible</b> · any days` : 'Flexible days';
// More icons for common habit words (Solo only; face.js's list is generated from the Marco app). Checked first.
const MORE = {
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  phoneoff: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/><path d="M3 3l18 18"/>',
  apple: '<path d="M12 6.5c0-1.4 1-3.5 3-3.5"/><path d="M12 6.5C10.5 5 8 5 6.5 6.5 4 9 5 15 8 18.5c1.3 1.5 2.7 1.5 4 .5 1.3 1 2.7 1 4-.5 3-3.5 4-9.5 1.5-12C16 5 13.5 5 12 6.5z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  laptop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  wallet: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M16 15h2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  sparkle: '<path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9z"/>',
  star: '<path d="M12 2.5 20.5 17h-17Z"/><path d="M12 21.5 3.5 7h17Z"/>',                       // Star of David (Ori, 2026-12-21)
  candle: '<path d="M9 10h6v11H9z"/><path d="M12 10V7"/><path d="M12 2.5c1.3 1.6 1.3 2.9 0 4-1.3-1.1-1.3-2.4 0-4z"/>',
  paw: '<circle cx="5.5" cy="10" r="1.8"/><circle cx="9.5" cy="5.8" r="1.8"/><circle cx="14.5" cy="5.8" r="1.8"/><circle cx="18.5" cy="10" r="1.8"/><path d="M12 11.5c-3 0-6 4.2-6 6.5 0 1.7 1.4 2.5 3 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.8 3-2.5 0-2.3-3-6.5-6-6.5z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  snow: '<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  cup: '<path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v3M10 2v3M14 2v3"/>',
  broom: '<path d="m13 11 9-9"/><path d="M14.6 12.6c.8.8.9 2.1.2 3L10 22l-8-8 6.4-4.8c.9-.7 2.2-.6 3 .2Z"/><path d="m6.8 10.4 6.8 6.8"/>',
};
// More words (Ori, 2026-12-21: no letters as icons). Checked before the older list, first match wins.
const MORE_WORDS = [[/tefill?in|daven|shul|torah|shabbat|shema|siddur|mezuzah|kosher|parsha|hebrew prayer/i, 'star'],
  [/\bpray|prayer|church|mass\b|bible|quran|mosque|faith|god\b|scripture|rosary|worship/i, 'candle'],
  [/\bdog|\bcat\b|\bpet\b|puppy|\bfeed the/i, 'paw'], [/plant|garden|flowers?\b/i, 'leaf'], [/cold shower|ice bath|cold plunge|\bcold\b/i, 'snow'],
  [/gratitude|thankful|grateful|\blove\b|partner|wife|husband|date night|kind(ness)?\b|hug/i, 'heart'],
  [/language|duolingo|spanish|french|hebrew|arabic|german|italian|japanese|vocab/i, 'globe'], [/\btea\b|coffee/i, 'cup'],
  [/feel|mood|happy|check.?in/i, 'smile'], [/screen|phone|scroll|social|tiktok|insta|youtube|\btv\b/i, 'phoneoff'],
  [/alcohol|beer|wine|booze|smok|vape|sugar|junk|soda|caffeine/i, 'ban'], [/\beat|food|meal|cook|veg|fruit|protein|breakfast|lunch|dinner|snack/i, 'apple'],
  [/journal|write|writing|diary/i, 'pen'], [/call|text|family|friend|mom|dad|parents/i, 'chat'], [/laptop|computer|claude|\bwork\b|code|focus|deep|email|inbox/i, 'laptop'],
  [/music|guitar|piano|sing|practi[cs]e/i, 'music'], [/money|budget|save|saving|spend/i, 'wallet'], [/outside|sunlight|daylight|\bsun\b/i, 'sun'], [/^move|cardio|sport|active|\bmove\b/i, 'pulse'],
  [/floss|teeth|brush|skin|shower|bath|self.?care/i, 'sparkle'],
  [/clean|tidy|dishes|laundry|chores?/i, 'broom'], [/creatine|magnesium|omega.?3|fish oil|collagen|melatonin|probiotic/i, 'pill']];
const SVG = (d, col) => `<svg viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// The best icon path for a habit name, or '' for none.
export function iconPath(name) { const k = iconKey(name); return k ? iconOfKey(k) : ''; }
export const iconOfKey = k => (Object.hasOwn(MORE, k ?? '') ? MORE[k] : Object.hasOwn(ICONS, k ?? '') ? ICONS[k] : '');
export function iconKey(name) {
  const n = String(name || ''), m = MORE_WORDS.find(([re]) => re.test(n))?.[1];
  return m ?? ICON_WORDS.find(([re]) => re.test(n))?.[1] ?? '';
}
// The ones to choose from (a tap on the circle beside the name). h.icon is only there when he chose one that the name doesn't bring by itself.
export const PICKS = ['drop', 'gym', 'book', 'stretch', 'sprout', 'walk', 'moon', 'pill', 'sparkle', 'music', 'apple', 'cup', 'ban', 'phoneoff', 'chat', 'broom', 'pen', 'laptop', 'globe', 'candle', 'star', 'snow', 'paw', 'leaf'];
const PNAME = { drop: 'Water', gym: 'Weights', book: 'Book', stretch: 'Stretch', sprout: 'Sprout', walk: 'Steps', moon: 'Moon', pill: 'Pill', sparkle: 'Sparkle', music: 'Music', apple: 'Apple', cup: 'Cup', ban: 'Stop', phoneoff: 'No phone', chat: 'Chat', broom: 'Broom', pen: 'Pen', laptop: 'Laptop', globe: 'Globe', candle: 'Candle', star: 'Star of David', snow: 'Snow', paw: 'Paw', leaf: 'Leaf' };
export const iconSheet = now => `<div class="shb" data-act="pgback" role="button" aria-label="Close"></div><div class="sh icp"><h3>Icon</h3><div class="icg">${PICKS.map(k => `<button type="button" data-act="icon" data-v="${k}" aria-label="${PNAME[k]}" aria-pressed="${k === now}">${SVG(iconOfKey(k), '#F6EEF3')}</button>`).join('')}</div></div>`;
export function formIcon(name, own) {
  const n = (name || '').trim(), d = iconOfKey(own) || iconPath(n);
  if (d && !n) return SVG(d, '#F6EEF3');
  if (!n) return SVG(ICONS.sprout, '#F6EEF3');
  return SVG(d || ICONS.sprout, 'rgba(246,238,243,.85)');   // no word matched: the sprout (a habit growing), never a letter
}
// Add also gets the When row; a vague name gets Marco's mini line, "Shape it with Marco" (lavender) and a quiet "Add as is"
// (only while shaping is up: chat = true). Edit adds the When row and the optional "Tiny" and "Setup" fields.
// The main button is one button on Add (Add habit, or Shape it with Marco for a vague name: only its label, action and colour
// change) and the quiet slot is always kept, so nothing moves while you type. Add habit sits where Edit's Save sits.
const mainBtn = vg => `<button class="go${vg ? ' shp' : ''}" data-act="${vg ? 'hshape' : 'hsave'}" type="button">${vg ? 'Shape it with Marco' : 'Add habit'}</button>`;
// The Add page's main button and quiet slot for a name that turned vague or concrete (formSync), in place.
export function setVague(f, vg) {
  f.classList.toggle('vague', vg); f.querySelector('.vg')?.setAttribute('aria-hidden', String(!vg));
  const b = f.querySelector('.foot2 .go'), a = f.querySelector('.asis');
  if (b) { b.classList.toggle('shp', vg); b.dataset.act = vg ? 'hshape' : 'hsave'; b.textContent = vg ? 'Shape it with Marco' : 'Add habit'; }
  if (a) { a.setAttribute('aria-hidden', String(!vg)); a.querySelector('button')?.setAttribute('tabindex', vg ? '0' : '-1'); }
}
// who = the line "With?" on Edit (friends.js, withRow), '' = none.
export function formHtml(h, { chat = false, hrs = '', who = '' } = {}) {
  const edit = !!h, name = h?.name ?? '', days = h?.days || 0x7F, weekly = (h?.goal ?? 0) > 0, n = weekly ? h.goal : 3;
  const kind = edit ? hkind(h) : 'do', w = edit ? whenOf(h, kind) : { src: 'auto', cue: '', at: null }, vg = !edit && chat && vague(name);
  let dz = '';
  for (let k = 0; k < 7; k++) { const bit = (k + 1) % 7; dz += `<input type="checkbox" id="d${bit}" ${days & (1 << bit) ? 'checked' : ''}><label for="d${bit}">${'MTWTFSS'[k]}</label>`; }
  const field = (id, label, v, max) => `<label class="pf"><span>${label}</span><input id="${id}" maxlength="${max}" dir="auto" enterkeyhint="done" placeholder="Optional" value="${esc(v ?? '')}"></label>`;
  return `<div class="wash" style="--mood:#3A3340;--top:#1B1419"></div>
  <form id="habit" class="se${weekly ? ' weekly' : ''}${vg ? ' vague' : ''}${edit ? ' edit' : ''}" data-id="${edit ? h.id : ''}" data-icon="${edit && iconOfKey(h.icon) && h.icon !== iconKey(name) ? h.icon : ''}" data-name0="${esc(name)}" data-kind0="${kind}" autocomplete="off" novalidate>
    <div class="se-top"><a class="ib" data-act="pgback" role="button" aria-label="Back">${BACK}</a></div>
    <div class="nmw"><button type="button" class="ico" id="ico" data-act="icons" aria-label="Icon">${formIcon(name, h?.icon)}</button><input id="n" class="nmx" dir="auto" maxlength="18" placeholder="New habit" value="${esc(name)}" aria-label="Habit name">${edit ? '' : `<div class="vg" aria-hidden="${!vg}"><span class="vgm">${marco(0, 0, 0)}</span>Make it a plan with Marco?</div>`}</div>
    <div class="mid3">
      <div class="dz">${dz}</div>
      <div class="wk" aria-live="polite"><button type="button" class="stp" data-act="hstep" data-v="-1" aria-label="Fewer"${n <= 1 ? ' disabled' : ''}>&minus;</button><span id="wkTx">${n}× a week</span><button type="button" class="stp" data-act="hstep" data-v="1" aria-label="More"${n >= 6 ? ' disabled' : ''}>+</button></div>
      <input type="hidden" id="goal" value="${n}">
      <div class="whn" data-kind="${kind}" data-src="${w.src}" data-cue="${esc(w.cue)}" data-at="${w.at ?? ''}">${whenRow(kind, w, kind === 'no' ? null : nameTime(name))}</div>
      ${who}
      ${hrs ? `<button type="button" class="hrs" data-act="hhours" aria-label="Remove: ${esc(hrs)}"><span>Only ${esc(hrs)}</span><i>&#x2715;</i></button>` : ''}
      <i class="gp"></i>
      <button type="button" class="q flex" data-act="hflex" role="switch" aria-checked="${weekly}">${CAL}<span id="flexTx">${flexLine(weekly, n)}</span><i class="tg${weekly ? ' on' : ''}"></i></button>
    </div>
    <div class="foot2">${edit ? `<button class="go" data-act="hsave" type="button">Save</button>
      <div class="quiet"><button type="button" class="lnk" data-act="hpause" data-id="${h.id}">${h.paused ? 'Resume' : 'Pause'}</button><span>·</span><button type="button" class="lnk red" data-act="hdel" data-id="${h.id}">Delete</button></div>`
      : `${mainBtn(vg)}<div class="quiet asis" aria-hidden="${!vg}"><button type="button" class="lnk" data-act="hsave" data-asis="1"${vg ? '' : ' tabindex="-1"'}>Add as is</button></div>`}</div>
  </form>`;
}
