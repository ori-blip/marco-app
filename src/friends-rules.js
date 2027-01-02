// Friends: what the phone counts, without a screen, a clock or a network. The server counts the same way (solo-friends/rules.ts);
// qa/marco/friends-rules.mjs and friends-weeks.mjs compare the two.
//
// A slot is an anonymous letter for one of my habits: friends and the server never learn its name. S.fr.slots says which habit has
// which letter. A plan is [['a', 7], ['b', 3]]: letter and days a week. Marks are what counts, per day: { '2026-12-28': 'ab' }.
const LETTERS = 'abcdefghijklmnopqrstuvwxyz', WINDOW = 9;
export const HABITS = 9;      // how many of his own somebody can have (Ori, 2027-01-01; it was 6). The server takes as many letters in a plan and on a day
const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const sorted = letters => [...new Set(letters)].sort().join('');
const isLetter = l => typeof l === 'string' && /^[a-z]$/.test(l);
// The last 9 days, oldest first, up to today. A week that waits to be called always lies inside.
const lately = today => Array.from({ length: WINDOW }, (_, i) => addDays(today, i - WINDOW + 1));

// How many days a week a habit asks for: its goal, its set days, or every day.
export function weekPlan(f) {
  if (f.goal) return Math.min(7, Math.max(1, Math.round(+f.goal) || 7));
  return [0, 1, 2, 3, 4, 5, 6].filter(i => f.days >> i & 1).length || 7;
}

const mine = st => (st?.races ?? []).flatMap(race => [{ from: race.start, to: race.end, slots: race.slots }, { from: race.closing?.from, to: race.closing?.to, slots: race.closing?.slots }]).filter(w => w.slots);

// The letters that must stay with their habit: those in my marks, in my locked plans, and of the habits in Same habit. plan = the plan
// the server took last: it may have been locked since. Without an answer yet (a new phone) nobody knows, so all of them stay.
export function keepOf({ marks, st, one, slots, plan }) {
  if (!st) return sorted(Object.values(slots ?? {}).filter(isLetter));
  const locked = [...mine(st).flatMap(w => w.slots), ...(plan ?? [])].map(p => p[0]), shared = [...Object.values(one ?? {}).map(id => slots?.[id]), ...[...(st.races ?? []), ...(st.groups ?? [])].map(it => it.slot)];
  return sorted([...Object.values(marks ?? {}).join(''), ...Object.values(st.mine ?? {}).join(''), ...locked, ...shared].filter(isLetter));
}

// Each habit's letter. A habit keeps its own; a new one gets the first free one. A removed or paused habit keeps its letter only while
// it is in `keep`, and a letter in `keep` is never given to another habit: its ticks would count for the wrong one.
export function slotsFor(habits, slots, keep) {
  const stay = new Set(keep ?? ''), active = habits.filter(f => !f.check && !f.paused).map(f => String(f.id)), out = {}, taken = new Set();
  const give = (id, letter) => { out[id] = letter; taken.add(letter); };
  const old = Object.entries(slots ?? {}).filter(([, letter]) => isLetter(letter)), first = old.filter(([id]) => active.includes(id)), rest = old.filter(([id, letter]) => !active.includes(id) && stay.has(letter));
  for (const [id, letter] of [...first, ...rest]) if (!taken.has(letter)) give(id, letter);
  for (const id of active) if (!(id in out)) { const free = [...LETTERS].find(l => !taken.has(l) && !stay.has(l)); if (free) give(id, free); }
  return out;
}

// My plan as the server gets it: letters and days a week, nothing else.
export const planOf = (habits, slots) => habits.filter(f => !f.check && !f.paused && slots?.[f.id]).slice(0, HABITS).map(f => [slots[f.id], weekPlan(f)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));

// What is known to have counted on the older days: my own marks together with what the server has. With an answer every day is known;
// without one only the days this phone wrote down itself.
export function prevOf({ marks, st, today }) {
  const known = lately(today).filter(day => st || marks?.[day] != null);
  return Object.fromEntries(known.map(day => [day, sorted((marks?.[day] ?? '') + (st?.mine?.[day] ?? ''))]));
}

// What counts, per day. Today and yesterday: everything that is done. Older: done and tapped that day, or it counted before (prev) and
// is still done, so a tick logged days later stays in my own history only. A day prev knows nothing about isn't sent.
// It goes over the letters, not over my habits: what a removed habit did still counts.
export function marksOf({ days, slots, today, prev, st }) {
  const yesterday = addDays(today, -1), out = {};
  for (const day of lately(today)) {
    if (day < yesterday && prev?.[day] == null) continue;
    const D = days?.[day], counts = ([id, letter]) => D?.done?.[id] && (day >= yesterday || !D.bf?.[id] || prev[day].includes(letter));
    out[day] = fit(sorted(Object.entries(slots ?? {}).filter(counts).map(([, letter]) => letter)), day, st);
  }
  return out;
}
// The server takes as many letters a day as there can be habits. More happen when habits are removed and added on one day: then those of that week's plan go first.
function fit(letters, day, st) {
  if (letters.length <= HABITS) return letters;
  const locked = mine(st).filter(w => w.from <= day && day <= w.to).flatMap(w => w.slots.map(p => p[0]));
  return sorted([...letters].sort((a, b) => locked.includes(b) - locked.includes(a)).slice(0, HABITS));
}

// Points from one day to another: each letter's days, up to its target. Extra days stay mine alone.
export function scoreOf(plan, marks, from, to) {
  const days = Object.entries(marks ?? {}).filter(([day]) => from <= day && day <= to), list = plan ?? [];
  return { done: list.reduce((sum, [letter, target]) => sum + Math.min(target, days.filter(([, l]) => l.includes(letter)).length), 0), plan: list.reduce((sum, [, target]) => sum + target, 0) };
}

const plain = name => String(name ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
// My habit with the same name (letters and numbers, nothing else), or null. A paused one can't take part.
export const countsFor = (name, habits) => (plain(name) && (habits ?? []).find(f => !f.check && !f.paused && plain(f.name) === plain(name))) || null;

// "Gym" is my "Go to the Gym" (Ori, 2026-12-26): what is left of a name without the small words, the numbers and the endings. Only a guess about
// which habit of mine somebody means, shown before the yes; whether two habits are the same one is still countsFor, as on the server.
const SMALL = new Set('a an the my to of for in on at by it do go get put hit have take some more daily every each day days today morning evening night time times session sessions min mins minute minutes hour hours page pages book books am pm x'.split(' '));
const TWIN = { workout: 'gym', lift: 'gym', weight: 'gym', jog: 'run', meditation: 'meditat', tefilin: 'tefillin' };
const stem = w => { let s = w; if (s.length > 5 && s.endsWith('ing')) s = s.slice(0, -3).replace(/([bdgmnprt])\1$/, '$1'); else if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) s = s.slice(0, -1); if (s.length > 3) s = s.replace(/e$/, ''); return TWIN[s] ?? s; };
const core = name => [...new Set((String(name ?? '').normalize('NFC').toLowerCase().replace(/['’]/g, '').replace(/\bwork(ing)? out\b/g, 'workout').replace(/\bbefore (bed|sleep)\b/g, '').match(/[\p{L}\p{M}]+/gu) ?? []).filter(w => !SMALL.has(w)).map(stem))].sort().join(' ');
export const alike = (name, habits) => countsFor(name, habits) ?? ((core(name) && (habits ?? []).find(f => !f.check && !f.paused && core(f.name) === core(name))) || null);

// An invite code as people type or paste it (small, with spaces or a dash, the link, the whole message or only its last line): its 8 letters, or null. As on the server.
export function cleanCode(text) {
  if (typeof text !== 'string') return null;
  const code = (/friend=([a-z0-9-]+)/i.exec(text)?.[1] ?? /(?:^|[^a-z0-9])([a-hjkmnp-z2-9]{4}\p{Pd}[a-hjkmnp-z2-9]{4})(?![a-z0-9])/iu.exec(text)?.[1] ?? text).replace(/[\s\p{Pd}]/gu, '').toUpperCase();
  return /^[A-HJKMNP-Z2-9]{8}$/.test(code) ? code : null;
}
