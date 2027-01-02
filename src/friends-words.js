// Friends: every word, and what a challenge says right now. Plain text in, plain text out: no HTML and no esc() in here,
// friends-ui.js escapes. Kind (design/solo/VOICE.md): the friend is never shamed, whoever is behind never roasted.
//   pair(race, day, o)  -> all that the page, the tile and home say about a running challenge, worked out in one place
//   week(race, w)       -> the same for a week that was called: who won, and what for
//   friend(name, ms, o) -> the headline on a friend's page and their line in the list, from all the habits the two share
// A name can have 14 letters and a habit 18, so the two never share a line.

const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const dayName = day => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(day + 'T12:00:00Z').getUTCDay()] ?? '';
// The day it starts, as people say it: "Monday" for the next one, "Jan 4" when it is further away than this week.
export const dated = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), startDay = (day, today) => (gap(today, day) > 6 ? dated(day) : dayName(day));
export const codeText = code => (/^[A-Z0-9]{8}$/.test(code ?? '') ? `${code.slice(0, 4)}-${code.slice(4)}` : String(code ?? ''));
// "6 PM", "6:30 PM", on this phone's clock.
export const hour = iso => { const d = new Date(iso), m = d.getMinutes(); return `${d.getHours() % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${d.getHours() < 12 ? 'AM' : 'PM'}`; };
export const daysText = n => (n === 1 ? '1 day' : `${n} days`), aWeek = n => (n === 7 ? 'Every day' : `${n === 1 ? '' : 'Any '}${daysText(n)} a week`), perWeek = n => (n === 7 ? 'Every day' : `${daysText(n)} a week`), only = n => `Only ${daysText(n)} a week count${n === 1 ? 's' : ''}.`;      // only: somebody did more

// "Christopher J." at the end of a sentence: one full stop is enough.
export const stop = t => String(t ?? '').replace(/([^.])\.\.(?=\s|$)/g, '$1.');

// ---------- what they play for ----------
// Between two: whoever did fewer days treats the other. In a group: whoever misses the week treats those who made it.
// owe(n) = after "Sam owes you", low = in the middle of a sentence. Push-ups can't be chosen any more; older ones still run.
const STAKES = {
  coffee: { e: '☕', name: 'Coffee', low: 'coffee', owe: n => (n > 1 ? `${n} coffees` : 'a coffee') },
  pizza: { e: '🍕', name: 'Pizza', low: 'pizza', owe: n => (n > 1 ? `${n} pizzas` : 'a pizza') },
  pushups: { e: '💪', name: '50 push-ups', low: '50 push-ups', owe: n => `${50 * n} push-ups` },
  movie: { e: '🎬', name: 'Movie', low: 'a movie', owe: n => (n > 1 ? `${n} movies` : 'a movie') },      // only in a group
};
export const STAKE_KEYS = ['coffee', 'pizza'], MOVIE = 'own:movie tickets';      // the movie goes out as own words: every older app and server knows those
// The picture that goes with their own words, from a plain list: an emoji they wrote themselves, else the word that comes first, else a present.
// What a word means together with the next one ("ice cream", "gift card") stands above the word alone. Money only when nothing else is said.
const PICS = [['🎁', 'gifts?|presents?'], ['🍦', 'ice ?creams?|gelato|frozen yogh?urt|froyo|sundaes?'], ['🌭', 'hot ?dogs?'], ['🥞', 'pancakes?|waffles?'], ['🎲', 'board ?games?|monopoly|dice'], ['🎮', 'video ?games?|xbox|playstation|nintendo|fortnite'], ['🃏', 'pokemon|cards?|poker'],
  ['🍔', '(?:cheese|ham)?burgers?|mcdonald[\'’]?s|in-n-out|shake shack'], ['🍕', 'pizzas?'], ['☕', 'coffees?|lattes?|cappuccinos?|espressos?|starbucks'], ['🎬', 'movies?|films?|cinema|netflix'], ['🧋', 'boba|bubble tea|milkshakes?|smoothies?'], ['🍵', 'teas?|matcha'], ['🍺', 'beers?'], ['🍷', 'wines?'], ['🥤', 'drinks?|sodas?|cokes?|slushies?|juices?'],
  ['🍣', 'sushi'], ['🌮', 'tacos?'], ['🌯', 'burritos?'], ['🍜', 'ramen|noodles?|pho'], ['🍝', 'pasta|spaghetti'], ['🥩', 'steaks?'], ['🍗', 'chicken|wings|nuggets'], ['🍖', 'bbq|barbecue|ribs'], ['🍟', 'fries'], ['🥙', 'falafels?|shawarmas?|kebabs?|gyros?'], ['🥪', 'sandwich(?:es)?|subs?'], ['🥯', 'bagels?'], ['🥗', 'salads?'], ['🍿', 'popcorn'], ['🥟', 'dumplings?'], ['🥡', 'takeout|chinese'],
  ['🍩', 'donuts?|doughnuts?'], ['🍪', 'cookies?'], ['🧁', 'cupcakes?|muffins?'], ['🎂', 'cakes?'], ['🥧', 'pies?'], ['🍫', 'chocolates?|brownies?'], ['🍬', 'cand(?:y|ies)|sweets'], ['🍳', 'breakfasts?|brunch'], ['🍽️', 'dinners?|lunch(?:es)?|meals?|supper|cooks?|dish(?:es)?|restaurants?|dessert'],
  ['🚗', 'cars?|drives?|rides?|gas|uber'], ['🧺', 'laundry'], ['🗑️', 'trash|garbage|rubbish'], ['🧹', 'cleans?|chores?|vacuums?|tid(?:y|ies)|sweeps?'], ['🌱', 'lawn|grass|garden'], ['🐶', 'dogs?|puppy'], ['💆', 'massages?|back ?rubs?'], ['💇', 'haircuts?'], ['🧦', 'socks?'], ['👕', 't-?shirts?|hoodies?'], ['👟', 'shoes?|sneakers?'], ['💐', 'flowers?|roses?'],
  ['🎤', 'sings?|songs?|karaoke'], ['🎳', 'bowling'], ['⛳', '(?:mini )?golf'], ['🏀', 'basketball'], ['⚽', 'soccer'], ['🏈', 'football'], ['🎾', 'tennis|padel'], ['🎟️', 'tickets?|concerts?'], ['🎮', 'games?'], ['📚', 'books?'], ['💪', 'push-?ups?|burpees?|squats?|pull-?ups?|planks?|sit-?ups?'], ['🏃', 'runs?|laps?|jogs?'], ['🏖️', 'beach']]
  .map(([e, w]) => [e, new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?![\\p{L}\\p{N}])`, 'u')]);
export function picture(text) {
  const mine = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u.exec(text)?.[0]; if (mine && !/\p{Regional_Indicator}/u.test(mine)) return mine;
  const t = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); let best = null, at = Infinity; for (const [e, re] of PICS) { const k = t.search(re); if (k >= 0 && k < at) { best = e; at = k; } }
  return best ?? (/[$€£₪¥]\s*\d|\d\s*[$€£₪¥]|(?<!\p{L})(?:dollars?|bucks?|euros?|shekels?|cash|money)(?!\p{L})/u.test(t) ? '💵' : '🎁');
}
export const FEWER = 'Fewer days treats', MISS = 'Miss the week', forOthers = prize => { const s = stake(prize); return s ? `${s.name[0].toUpperCase()}${s.name.slice(1)} for the others` : 'Nothing'; }, missLine = prize => `${MISS}: ${stake(prize).low} for the others`;
export function stake(prize) {
  if (!prize) return null; const own = /^own:(.+)$/.exec(prize)?.[1], s = STAKES[prize]; if (!own && !s) return null;
  return own ? { e: picture(own), name: prize === MOVIE ? 'Movie' : own, low: own, line: `${FEWER}: ${own}`, owe: n => (n > 1 ? `${n}\u00a0×\u00a0${own}` : own) } : { ...s, line: `${FEWER}: ${s.low}` };
}

// Another treat with the yes (Ori, 2027-01-01): "Pizza, not coffee?". to = theirs, from = the one there was. null or 'none' = without one.
const played = p => (!p || p === 'none' ? null : stake(p)), fits = s => s.low.length <= 16;
export function turned(to, from) {
  const a = played(to), b = played(from), cap = s => s[0].toUpperCase() + s.slice(1), t = !a ? 'No treat?' : !b ? `Play for ${a.low}?` : `${cap(a.name)}, not ${b.low}?`;
  return { title: t.length > 30 ? 'Another treat?' : t, idea: t.length > 30 ? to : null, yes: !a ? 'OK, no treat' : fits(a) ? `${cap(a.name)} it is` : 'Yes', keep: !b ? 'No treat' : fits(b) ? `Keep ${b.low}` : 'Keep ours' };
}
export const inFor = prize => { const s = played(prize); return !s ? 'I’m in, without a treat' : fits(s) ? `I’m in, for ${s.low}` : 'I’m in, for this'; };
export const saidIt = prize => { const s = played(prize); return !s ? 'You said no treat.' : fits(s) ? `You said ${s.low}.` : 'Your idea is sent.'; };
export const keeps = (name, prize) => { const s = played(prize); return !s ? `${name} wants no treat.` : fits(s) ? `${name} keeps ${s.low}.` : `${name} keeps the treat.`; };

// ---------- a running challenge ----------
// r = the challenge as this phone sees it now (friends.js, local()). o: can = a tap on my habit counts today, paused = my habit is
// paused, sent = the invitation left this phone, off = no connection.
// A Marco in here is only about this one habit (friends-face.js): at the goal he's proud, ahead smug, behind worried, level calm, and after
// two days without news he sleeps. null = nobody sits there yet.
// ends = what "Stop" does now: behind, the week is the friend's (lose = its number), so what stands between them moves by one.
// pal = his name inside a sentence. o.invites = new invitations work. r.held = there it's Monday already, r.waits = I stopped and last week isn't called yet, r.up = and I'm ahead in it.
// start = the first Monday, on = how the day it starts is called; far = before the warm-up: nothing to tick, clap or nudge for yet. The warm-up is the week before
// that Monday, or it begins on the day they picked (r.day, unless that is the Monday itself). run = that day is here: from then on it says how long the warm-up goes on.
export function pair(r, day, o = {}) {
  const goal = r.habit.goal, A = r.people.find(p => p.me), B = r.people.find(p => !p.me) ?? null, name = B?.name || 'Your friend', pal = B?.name || 'your friend', wait = r.state === 'on' && !r.closing?.people.some(p => p.out) ? r.closing : null;      // a week that doesn't count needs no answer: Monday goes on with the new one
  const kind = r.state === 'open' ? 'open' : r.state !== 'on' ? 'off' : wait ? 'wait' : r.week ? 'on' : 'warm', from = wait ? wait.from : kind === 'warm' ? addDays(r.start, -7) : r.start, k = gap(from, day), last = k === 6, pick = kind === 'warm' && r.day < r.start ? r.day : null, far = kind === 'warm' && (pick ? day < pick : k < 0);
  const row = p => { const w = wait?.people.find(q => q.n === p?.n) ?? p; return { n: w?.done ?? 0, days: w?.days ?? '0000000', out: w?.out ?? null, sure: !!w?.sure || (p === A && (w?.done ?? 0) >= goal), late: !!w?.late, today: kind !== 'wait' && !!p?.today }; }, me = row(A), him = row(B), a = me.n, b = him.n;
  const gone = kind === 'off' && A.state === 'left', quiet = kind === 'off' && !gone && B?.state !== 'left', gift = kind === 'off' && !gone && !quiet && gaveUp(), rest = !!(me.out || him.out), counts = ['on', 'wait'].includes(kind) && !rest, both = counts && a >= goal && b >= goal, left = kind === 'open' || (kind === 'off' && !gone && !quiet);      // gone = I stopped, and something is still owed
  const face = (x, y, p) => (kind === 'warm' ? (p.today && !rest ? 'proud' : 'calm') : !counts ? 'calm' : x >= goal ? 'proud' : x > y ? 'smug' : x < y && !p.today && !(o.early && kind === 'on') ? 'worried' : 'calm'), extra = p => [...p.days].filter(d => d === '1').length > goal;
  me.f = gift ? 'proud' : face(a, b, me); him.f = left ? null : quiet || (B?.asleep && !(counts && b >= goal)) ? 'zz' : face(b, a, him);
  const won = r.people.some(p => p.won) ? `Weeks won: you ${A.won}, ${pal} ${B?.won ?? 0}` : '', s = stake(r.prize), mine = r.owed?.to === A.n;
  const it = {
    id: r.id, kind, start: r.start, on: startDay(far && pick ? pick : r.start, day), far, run: !!pick && !far, first: pick === day, from1: pick ?? r.start, name, pal, nobody: !B?.name, left: kind !== 'open' && B?.state === 'left', letter: [...name][0].toUpperCase(), habit: r.habit.name, goal, me, him, them: B?.n, k: k >= 0 && k < 7 ? k : -1, from, close: wait?.close, counts, over: counts && (extra(me) || extra(him)), won, off: !!o.off, paused: !!o.paused, rest: !!B?.rest, declined: !!r.declined, waits: r.waits ? (day < r.start ? 'this' : 'last') : '', gives: '', title: '', line: '', main: null, side: null, ends: ends(),
    stake: s && { e: s.e, name: s.name, line: s.line }, owed: s && r.owed ? { mine, e: s.e, who: mine ? `${name.length > 9 ? 'They' : name} owe${name.length > 9 ? '' : 's'} you` : `You owe ${name.length > 9 ? 'them' : name}`, what: s.owe(r.owed.times), times: r.owed.times, wait: !!r.waits } : null,
  };
  const up = r.waits ? r.up : it.ends.still && a > b; it.gives = loses(mine, s && up && (mine || !r.owed) ? it.waits || (kind === 'wait' ? 'last' : 'this') : '');      // not when I'm the one who owes: that week still takes one off
  return Object.assign(it, says(), taps(), { tile: tile() });

  function says() {
    const till = last ? 'Last day. It ends tonight.' : 'It ends Sunday night.', due = !me.today && o.can && a < goal;
    if (kind === 'open') return { title: `You asked ${name}.`, line: 'The answer shows up here.' };
    if (gone) return { title: 'You stopped.', line: it.waits ? `${it.waits === 'this' ? 'This' : 'Last'} week still counts.` : it.owed ? 'What’s owed stays owed.' : `${r.habit.name} stays yours.` };
    if (kind === 'off') return quiet ? { title: 'It went quiet.', line: 'Two weeks without news.' } : { title: `${B?.name ? `${name} stopped.` : 'Your friend left.'}${gift ? ' You win.' : ''}`, line: gift && s && !it.owed ? 'That makes you two even.' : `${r.habit.name} stays yours.` };
    if (kind === 'wait' && both) return { title: 'Both made it.', line: s ? 'Nobody pays.' : 'Marco’s proud of you two.' };
    if (kind === 'wait' && !rest) return !me.sure && o.ask ? { title: `${r.habit.name} ${addDays(wait.to, 1) === day ? 'yesterday' : 'on Sunday'}?`, line: him.sure ? 'Then we know who won.' : 'It still counts.' } : { title: 'No winner yet.', line: him.sure || (shut(wait.close) && !wait.guess) ? 'Marco is counting.' : `Waiting for ${pal}${wait.guess ? '' : `, till ${till6(wait.close)}`}.` };
    if (B.state === 'left') return { title: B.name ? `${name} stopped.` : 'Your friend left.', line: counts ? 'This week still counts.' : `${r.habit.name} stays yours.` };      // further east, where it's Monday already
    if (me.out) return o.paused ? { title: 'You’re on a break.', line: 'No score till you’re back.' } : { title: 'Back on Monday.', line: 'This week doesn’t count.' };
    if (him.out) return B.rest ? { title: `${name}’s on a break.`, line: `No score till ${pal}’s back.` } : { title: `${name}’s back on Monday.`, line: 'This week doesn’t count.' };
    const soon = o.paused ? 'Your break starts on Monday.' : B.rest ? `${name} takes a break from Monday.` : '';
    if (kind === 'warm') return { title: r.host ? `${name}’s in.` : 'You’re in.', line: it.far ? `It starts ${it.on}.` : soon || `Warm-up till ${it.on}. Then it counts.` };
    if (both) return { title: 'Both made it.', line: soon || (s ? 'Nobody pays. New week on Monday.' : 'New week on Monday.') };
    if (him.f === 'zz') return { title: `${name}’s Marco is asleep.`, line: soon || lastWeek() || 'No news for days.' };
    if (a >= goal) return { title: 'You made it.', line: soon || `${name} has till ${last ? 'tonight' : 'Sunday night'}.` };
    if (b >= goal) return { title: `${name} made it.`, line: soon || `You have till ${last ? 'tonight' : 'Sunday night'}.` };
    if (!a && !b) return { title: r.week === 1 ? 'It’s on.' : k ? 'Nobody’s started.' : 'New week.', line: soon || lastWeek() || `${goal === 7 ? 'Every day' : `${daysText(goal)} each`}, till Sunday night.` };
    return { title: a > b ? 'You’re ahead.' : a < b && me.today ? 'You did it today.' : a < b ? `${name}’s ahead.` : 'Tied so far.', line: soon || (him.today && due ? `${name} did it today. Your move.` : last || !o.spicy || a < b ? till : a > b ? 'Act natural till Sunday night.' : 'Nobody blink till Sunday night.') };      // the fact on top, his joke only under it, and none for whoever is behind
  }
  // A week that is over still counts, also when nobody has called it yet: then nobody knows what will be owed, and nothing is said about it.
  function ends() {
    const which = kind === 'wait' ? 'last' : 'this', none = (me.late && !a) || (him.late && !b), lose = counts && !none && a < b ? (wait ?? r).week : 0, still = counts && !none && !lose && (kind === 'wait' || !!r.held), now = (r.owed?.times ?? 0) * (mine ? 1 : -1), then = now - 1;
    return {
      lose, still, left: lose ? then : now, line: lose ? `You’re behind, so ${pal} wins ${which} week.` : counts ? `${which === 'last' ? 'Last' : 'This'} week ${still ? 'still counts' : 'won’t count'}.` : '',
      owed: !s || still || !B?.name ? '' : !lose ? (now ? 'What’s owed stays owed.' : '') : then > 0 ? `Then ${pal} still owes you ${s.owe(then)}.` : then < 0 ? `Then you owe ${pal} ${s.owe(-then)}.` : 'Then you’re even.',
    };
  }
  // He stopped while he was behind: that week is over at once, and mine.
  function gaveUp() { const w = r.past.at(-1), of = p => w.people.find(q => q.n === p?.n); return w?.week === r.week && !of(A)?.out && of(A)?.done > (of(B)?.done ?? 9); }
  // A week that didn't count is no news, but the first look at the new one says why.
  function lastWeek() { const w = r.past.at(-1); if (!w || w.week !== r.week - 1) return ''; const out = n => w.people.find(p => p.n === n)?.out === 'away'; return out(B?.n) && out(A.n) ? 'Last week had no winner.' : out(B?.n) ? `${name} was away, so no winner.` : out(A.n) ? 'You were away, so no winner.' : ''; }
  // One strong action, always the big one: my day, if it's still open. Else the friend: a clap for a day that's done, a nudge for one that isn't.
  function taps() {
    if (kind === 'open') return { main: null };
    if (kind === 'off') return { main: quiet && o.friend ? ['fragain', 'Ask again'] : ['frback', 'OK'] };
    if (kind === 'wait' && !rest && !me.sure && o.ask) return { main: ['frsunday', 'Yes', { v: 1 }], side: ['frsunday', 'No', { v: 0 }] };
    if (me.out && o.paused) return { main: ['frresume', 'End my break'] };
    if (it.far) return { main: ['frback', 'OK'] };
    const due = kind !== 'wait' && !me.today && !!o.can && !(kind === 'on' && a >= goal), newest = him.days.lastIndexOf('1'), day1 = newest < 0 ? null : addDays(from, newest);
    const did = B?.today && kind !== 'wait' && day1, clapped = did && B.cheers.some(c => c.n === A.n && c.day === day1), can = !o.off && !B?.today && !B?.out && !B?.rest && !(counts && b >= goal);
    const other = B?.state === 'left' ? null : did ? (clapped ? [null, due ? '👏 Clapped' : `👏 Clapped for ${pal}`] : o.off ? null : ['frclap', due ? '👏 Clap' : `👏 Clap for ${pal}`, { day: day1 }]) : can ? (B.poked ? [null, 'Nudged'] : ['frpoke', due ? '👋 Nudge' : `👋 Nudge ${pal}`]) : null;
    return due ? { main: ['frtick', 'Done today'], side: other } : { main: other ?? ['frback', 'OK'] };
  }
  // Under the habit's name on home. Never his own zero (spec 2C): then the friend's number alone, "Sam did 2". A long name is "They": the line stays one row, also on a small phone.
  function tile() { const n = B?.name ?? '', who = n.length < 8 ? n : n.split(/\s+/)[0], did = Math.max(b, [...(B?.days ?? '')].filter(d => d !== '0').length); return me.out && o.paused ? 'On a break' : kind !== 'on' || rest || !(a || b) ? '' : !a ? `${who && who.length < 8 ? who : 'They'} did ${did}` : `${a} – ${b} ${a > b ? 'ahead' : a < b ? 'behind' : 'tied'}`; }
}
// The same on home for a habit I do with several friends (ms = what pair() says about each): every letter (from three on the first and how many more: a tile is narrow), and where I stand among all of us. Without a day of my
// own it is the one who leads, as with one friend. One score says it for one of them only, and the other challenge seems to be gone (Ori, 2026-12-28).
// g = the group it is in: { names, asked, line }. wait = how many of the letters, at the end, haven't answered yet: hollow. Everybody in there does it with me too, and "2 of 4 today" says more than one score of several.
// marks = how each letter looks: 'dn' did it today, 'no' not yet, 'ask' hasn't answered. "+2" says it when all of them did (2026-12-30, Ori).
export function tiles(ms, g) {
  const pack = l => { const many = l.length > 2, rest = l.slice(1); return { letters: many ? [l[0][0], `+${rest.length}`] : l.map(x => x[0]), marks: many ? [l[0][1], rest.every(x => x[1] === 'dn') ? 'dn' : rest.every(x => x[1] === 'ask') ? 'ask' : 'no'] : l.map(x => x[1]) }; }, did = ms.filter(m => m.him?.today).map(m => m.name);
  if (g) { const t = tiles(ms), inn = [...new Set([...ms.map(m => m.name), ...g.names])].sort(), done = [...did, ...(g.did ?? [])], first = n => [...n][0].toUpperCase(); return { ...pack([...inn.map(n => [first(n), done.includes(n) ? 'dn' : 'no']), ...(g.asked ?? []).filter(n => !inn.includes(n)).sort().map(n => [first(n), 'ask'])]), line: g.line || t?.line || '' }; }
  if (!ms.length) return null; const packed = pack(ms.map(m => [m.letter, m.him?.today ? 'dn' : 'no'])), on = ms.filter(m => m.kind === 'on' && !m.rest && (m.me.n || m.him.n)); if (on.length < 2) return { ...packed, line: (on[0] ?? ms.find(m => m.tile) ?? ms[0]).tile };
  const me = m => Math.min(m.me.n, m.goal), him = m => Math.min(m.him.n, m.goal), top = on.reduce((a, b) => (him(b) > him(a) ? b : a)); if (!on.some(me)) return { ...packed, line: top.tile };
  const ahead = on.filter(m => him(m) > me(m)).length, level = on.some(m => him(m) === me(m)), place = ['1st', '2nd', '3rd'][ahead] ?? `${ahead + 1}th`; return { ...packed, line: level ? `Tied ${place} of ${on.length + 1}` : `${place} of ${on.length + 1}` };
}
// What "Remove" and "Block" cost me: a week I'm ahead in that isn't called yet, and what is owed to me. After "You give up".
const loses = (owed, week) => [week && `${week} week`, owed && 'what’s owed'].filter(Boolean).join(' and ');
// What the Stop sheet says, line by line. Delete: ms = everybody who shares that habit. Then the ones I'm behind come one by one, and what
// is the same for all of them once. Whoever has stopped himself (last week still waits) hears nothing of it any more.
export const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
export function stopping(ms, del) {
  if (!del) return ms.flatMap(m => [m.left || m.nobody ? 'You keep the habit.' : 'You both keep the habit. You stay friends.', ...(m.nobody ? [] : [m.ends.line, m.ends.owed])]).filter(Boolean);
  const on = ms.filter(m => m.kind !== 'open' && !m.nobody), lost = on.filter(m => m.ends.lose), rest = on.filter(m => !m.ends.lose), still = rest.filter(m => m.ends.still), all = still.length === on.length, here = on.filter(m => !m.left);      // all = else by name, it is true for some of them only
  return [here.length ? `It stops with ${and(here.map(m => m.pal))} too.` : '', ms.some(m => m.kind === 'open') ? 'Your question ends too.' : '', ...lost.flatMap(m => [m.ends.line, m.ends.owed]), ...new Set([...still.map(m => (all ? m.ends.line : m.ends.line.replace(' week ', ` week with ${m.pal} `))), ...rest.map(m => m.ends.owed)])].filter(Boolean);
}
// Removing a friend: what goes, and what it costs habit by habit. What they owe me is given up with it, what I owe stays.
export function removing(ms) {
  const on = ms.filter(m => m.kind !== 'open' && m.kind !== 'off'), costs = ms.filter(m => m.kind !== 'open').map(m => { const e = m.ends, t = e.lose ? [e.line, e.left > 0 ? 'You give up what’s owed.' : e.owed] : [m.gives ? `You give up ${m.gives}.` : on.includes(m) && on.length < 2 ? e.line : '', e.left < 0 ? e.owed : '']; return [m.habit, t.filter(Boolean).join(' ')]; }).filter(([, t]) => t);
  return [on.length ? `${and(on.map(m => m.habit))} end${on.length > 1 ? '' : 's'}. You both keep the habit${on.length > 1 ? 's' : ''}.` : 'You both keep your habits.', ...costs.map(([habit, t]) => (ms.length > 1 ? `${habit}: ${t[0].toLowerCase()}${t.slice(1)}` : t))];
}
// "6 PM", with its day when that isn't today any more (a friend far away).
const shut = iso => new Date(iso) <= new Date(), till6 = iso => { const d = new Date(iso), now = new Date(); return (d.toDateString() === now.toDateString() || d - now < 0 ? '' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ') + hour(iso); };

// ---------- a friend ----------
// ms = what pair() says about every habit the two share, with did = they did it today, clap = I may still clap for it, week = its result is new.
// done = I did it today. o: did = habits of our groups they did today, group = we are in one. ask = what they ask me for, joined = the habit they have just said yes to. title and line = the top of their page, say = their line in
// the list (new = something waits for me there), act = the pill under the headline.
export function friend(name, ms, o = {}) {
  const on = ms.filter(m => ['on', 'warm', 'wait'].includes(m.kind)), did = on.filter(m => m.did), open = ms.filter(m => m.kind === 'open'), asked = open.filter(m => !m.declined), theirs = on.length && on.every(m => m.rest), mine = on.length && on.every(m => m.me.out), owes = ms.find(m => m.owed)?.owed;
  const all = [...new Set([...did.map(m => m.habit), ...(o.did ?? [])])];
  const say = o.ask ? `Wants to do ${o.ask.habit.name} with you` : ms.some(m => m.week) ? 'Who won? See it' : o.joined?.kind === 'warm' ? `${o.joined.habit}: they’re in` : all.length ? `Did ${all.length === 1 ? all[0] : `${all.length} habits`} today` : !on.length ? (asked.length ? `You asked for ${asked[0].habit}` : o.group ? 'Nothing yet today' : 'No habits together yet') : theirs ? 'On a break' : 'Nothing yet today', it = { say, fresh: !!o.ask || ms.some(m => m.week) };
  if (o.ask) return { ...it, title: `${o.ask.habit.name} with ${name}?`, line: `${perWeek(o.ask.habit.goal)}, each.`, act: ['frsee', 'See it', { id: o.ask.id }] };
  const results = ms.filter(m => m.week).length; if (results) return { ...it, title: results > 1 ? 'The results are in.' : 'The result’s in.', line: '' };
  if (o.joined && (o.joined.kind === 'warm' || !did.length)) return { ...it, glad: true, title: `${name}’s in.`, line: starts(o.joined) };
  if (did.length) return { ...it, title: did.length === 1 ? `${name} did ${did[0].habit} today.` : `${name} did ${did.length} today.`, line: '', act: did.some(m => m.clap) ? ['frclapall', '👏 Clap'] : [null, '👏 Clapped'] };
  const owing = owes && { ...it, title: owes.mine ? `${name} owes you ${owes.what}.` : `You owe ${name} ${owes.what}.`, line: '', owes: true };      // until it is settled, also when that habit is over
  if (!on.length && !asked.length && owing) return owing;
  if (!on.length) return { ...it, ...(asked.length ? { title: `You asked ${name}.`, line: 'The answer shows up here.' } : { glad: !ms.length, title: 'You’re friends.', line: ms.length ? '' : 'Pick a habit.' }) };
  if (theirs) return { ...it, title: `${name}’s on a break.`, line: '' };
  if (mine) return { ...it, title: 'You’re on a break.', line: '' };
  if (on.some(m => m.him.f === 'zz')) return { ...it, title: `${name}’s Marco is asleep.`, line: '' };
  if (on.every(m => m.kind === 'warm')) return { ...it, title: soonest(on).run ? `${till(soonest(on))}.` : `${on.length > 1 ? 'It' : on[0].habit} starts ${soonest(on).on}.`, line: '' };
  return owing || { ...it, title: on.some(m => m.done || m.me.today) ? `Nothing from ${name} yet.` : 'Nothing yet today.', line: '' };
}
const soonest = ms => ms.reduce((a, b) => (b.from1 < a.from1 ? b : a)), till = m => `Warm-up till ${m.on}`, begins = m => (m.run ? till(m) : `Starts ${m.on}`);      // soonest = of several the first one
export const starts = m => (m.run && !m.first ? `${till(m)}.` : `${m.habit} ${m.first ? 'starts today' : m.kind === 'warm' ? `starts ${m.on}` : m.k === 0 ? 'starts today' : 'is on'}.`);
// The page with the messages. row = what stands there instead of the scores: [action, words, button, data, arrow]. ask = what they ask me for, group = we are in one together.
// A long name: its first word.
export const short = name => (name.length > 8 ? name.split(/\s+/)[0] : name);
// What the list of friends calls everybody: the first name, so that it is never cut. Two with the same one: "Nathan H." and "Nathan B.", and the whole name if that is the same too.
export const calls = names => { const all = [...new Set(names)], one = n => n === 'Your friend' ? n : n.trim().split(/\s+/)[0], two = n => { const w = n.trim().split(/\s+/); return w[1] ? `${w[0]} ${[...w[1]][0].toUpperCase()}.` : n; }, alone = (n, f) => all.filter(q => f(q).toLowerCase() === f(n).toLowerCase()).length < 2; return n => (alone(n, one) ? one(n) : alone(n, two) ? two(n) : n); };
export function talk(name, ms, ask, group = false) {
  const on = ms.filter(m => ['on', 'warm', 'wait'].includes(m.kind)), open = ms.filter(m => m.kind === 'open'), q = open.find(m => !m.declined), long = ask && `${ask.habit.name} with ${name}?`;
  return { row: ask ? ['frsee', long.length > 24 ? `${ask.habit.name}?` : long, 'See it', { id: ask.id }] : on.length || group ? null : q ? ['fraskit', `You asked for ${q.habit}`, '', { id: q.id }, 1] : open.length ? ['fraskit', `Not now, says ${name}`, '', { id: open[0].id }, 1] : ['fradd', 'Pick a habit', ''] };
}
// Over the messages of a day, and the hour on a held one.
export const dayLine = (day, today) => { const n = gap(day, today); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n > 1 && n < 7 ? dayName(day) : dated(day); };
export const clock = at => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
// The one line on a habit's card while there is no score to show: [words, whether it's something to look at].
export function cardLine(m, name) {
  if (m.kind === 'open') return m.declined ? [`Not now, says ${name}`] : [`Waiting for ${name}`]; if (m.week || m.kind === 'wait') return ['Who won? See it', 1];
  if (m.kind === 'off') return [m.owed ? (m.owed.mine ? 'They still owe you' : 'You still owe them') : m.title.replace(/\.$/, '')]; if (m.kind === 'warm') return [begins(m)]; return m.me.out || m.him.out ? [m.me.out && m.paused ? 'You’re on a break' : m.rest ? 'They’re on a break' : 'No score this week'] : null;
}

// The habit's card on the list of friends (ui.list): both bars, and when it ends or starts. at = its place in the list: what waits for me, what runs, what is to come, what is over.
export function card(m) {
  const base = { id: m.id, act: m.kind === 'open' ? 'fraskit' : 'frhabit', habit: m.habit, icon: m.icon, goal: m.goal, note: m.owed ? `${m.owed.who} ${m.owed.what}` : '' }, away = p => (p.out === 'away' ? 'Away' : 'On a break'), won = m.week || m.kind === 'wait';
  if (m.kind === 'off') return { ...base, at: won ? 1 : 5, note: base.note || m.title.replace(/\.$/, ''), ...(won ? { right: 'Who won?', hot: true } : {}) };
  const row = (p, name, me, off = '') => ({ name, me, done: Math.min(p.n, m.goal), today: !!p.today, off }), people = [row(m.me, 'You', true, m.me.out ? away(m.me) : ''), row(m.him, m.name, false, m.kind === 'open' ? (m.declined ? 'Not now' : 'Invited') : m.him.out || m.rest ? away(m.him) : '')];
  return { ...base, people, ...(won ? { at: 1, right: 'Who won?', hot: true } : m.kind === 'open' ? { at: 4 } : m.kind === 'warm' ? { at: 3, right: `Starts ${m.on}` } : { at: 2, right: m.k === 6 ? 'Ends today' : '' }) };
}

// ---------- a week that was called ----------
// kind: won, lost, tie, both, quiet; away and break have no page of their own.
export function week(r, w) {
  const A = r.people.find(p => p.me), B = r.people.find(p => !p.me), name = B?.name || 'Your friend', pal = B?.name || 'your friend', of = p => w.people.find(q => q.n === p?.n) ?? { done: 0, out: 'away' }, x = of(A), y = of(B), a = x.done, b = y.done, goal = r.habit.goal, s = stake(r.prize);
  const kind = [x, y].some(p => p.out === 'away') ? 'away' : x.out || y.out ? 'break' : !a && !b ? 'quiet' : a >= goal && b >= goal ? 'both' : a === b ? 'tie' : a > b ? 'won' : 'lost';
  // What stands between them now, all weeks together: one that was won back takes one away. Lost, and nothing is owed: it may be settled already.
  const owe = !s ? '' : !r.owed ? (kind === 'won' ? 'That makes you two even.' : 'Nobody owes anything now.') : r.owed.to === A.n ? `${name} ${kind === 'lost' ? 'still owes' : 'owes'} you ${s.owe(r.owed.times)}.` : `You ${kind === 'won' ? 'still owe' : 'owe'} ${pal} ${s.owe(r.owed.times)}.`;
  const [title, line] = { won: ['You win.', owe || 'Just for the glory.'], lost: [`${name} wins.`, owe || 'New week, new chance.'], both: ['Both made it.', s ? 'Nobody pays.' : 'Marco’s proud of you two.'], tie: ['It’s a tie.', s ? 'Nobody pays.' : 'Nobody wins this one.'], quiet: ['Quiet week.', s ? 'Nobody pays.' : 'Nobody wins this one.'], away: [`${x.out ? 'You were' : name + ' was'} away.`, 'Last week doesn’t count.'], break: ['Break week.', 'It doesn’t count.'] }[kind];
  return { kind, name, a, b, title, line, next: r.state === 'on' ? 'See the new week' : 'OK', won: r.people.some(p => p.won) ? `Weeks won: you ${A.won}, ${pal} ${B?.won ?? 0}` : '', f: ['won', 'both'].includes(kind) ? 'proud' : kind === 'lost' ? 'worried' : 'calm', party: ['won', 'both'].includes(kind) };
}

// ---------- on home ----------
// What Marco says about a friend, one at a time: [his big line, the line under it, the button, the quiet button].
// how = 'skip': whoever joined left out what they'd play for. names = everybody it comes from, when that is more than one: then they stand in the line under it, as far as they fit.
export function news(kind, m, how, names = []) {
  const many = names.length > 1 ? `${names.length} friends` : m?.name, line = t => { if (names.length < 2) return t; const some = names.length > 2 ? `${short(names[0])}, ${short(names[1])} and ${names.length - 2} more` : and(names.map(short)); return [and(names), and(names.map(short)), some].flatMap(n => (t ? [`${n} · ${t}`] : [n])).find(l => l.length <= 38) ?? (and(names.map(short)).length <= 38 ? and(names.map(short)) : some); };
  const at = m?.counts && !m.me.n ? '' : /ahead|behind/.test(m?.tile) ? `you’re ${m.tile}` : m?.tile, under = m && [m.habit, at].filter(Boolean).join(' · '), main = m?.main?.[0], fun = kind === 'joined' && how === 'skip' ? 'Just for fun. ' : '';
  return {
    sure: [m?.title, m?.line, 'Yes', 'No'],
    week: ['The result’s in.', `You and ${m?.pal}`, 'Who won?', ''],
    poke: [`${many} nudged you.`, line(main === 'frtick' ? `${m.habit} today?` : m?.habit), main === 'frtick' ? 'Done today' : 'Look', 'Later'],
    did: [`${m?.name} did it.`, under, main === 'frtick' ? 'Me too' : main === 'frclap' || m?.clap ? '👏 Clap' : 'Look', 'Later'],
    clap: [`${many} clapped for you.`, line(m?.habit), 'Nice', ''],
    joined: [`${m?.name}’s in.`, m && fun + starts(m), 'Look', 'Later'],
    asked: m?.all ? [`${m.habit} with ${m.all}?`.length > 32 ? `${m.habit} together?` : `${m.habit} with ${m.all}?`, `${m.name.length > 10 ? '' : `${m.name} asked. `}${perWeek(m.goal)}, each.`, 'See it', 'Later'] : m && `${m.habit} with ${m.name}?`.length > 32 ? [`${m.habit} together?`, `With ${m.name}. ${perWeek(m.goal)}, each.`, 'See it', 'Later'] : [`${m?.habit} with ${m?.name}?`, m && `${m.name.length > 10 ? '' : `${m.name} asked. `}${perWeek(m.goal)}, each.`, 'See it', 'Later'],
    crowns: ['The result’s in.', m?.habit, 'See it', 'Later'],
    friends: [`You and ${how} are friends.`, '', 'Pick a habit', 'Later'],
    off: [m?.title, m?.line, 'Look', 'Later'],
    moved: ['Friends moved phones.', 'It’s on your other one now.', 'Use it here', 'Later'],
  }[kind];
}

// ---------- what the server says ----------
export const ERR = {
  gone: 'That’s gone.', code: 'That’s not an invite.', mine: 'This is your own invite.', many: 'No room for another habit.', twice: 'You two do that one already.', friends: 'Seven friends is the most.', taken: 'Somebody has that name. Try another one.', limit: 'That’s enough for today. Try tomorrow.',
  stop: 'Friends is resting. Your habits work.', closed: 'No new friends right now.', name: 'Try another name.', words: 'Play for something else.', money: 'No money. Something small?', busy: 'Not now. Try tomorrow.', moved: 'Friends counts on your other phone.', who: 'Friends starts fresh here.',
  age: 'Friends is for 18 and older.', out: 'You can’t use Friends any more.', net: 'No connection. Try again.',
};
export const err = (word, name) => (word === 'busy' && name ? `${name}’s done for today.` : ERR[word] ?? (['full', 'late'].includes(word) ? ERR.gone : ERR.net));
// Something that showed at once and didn't get through: what stands there again, and why. no = it was his "Not now" that I took off.
const UNDONE = { no: 'Not answered.', away: 'Not removed.', uninvite: 'Not cancelled.', clap: 'Clap not sent.', clapmsg: 'Clap not sent.', poke: 'Nudge not sent.', reask: 'Not asked again.', gpoke: 'Nudge not sent.', gadd: 'Not invited.', open: 'Not changed.', unsay: 'Not deleted.', got: 'Not settled.', mute: 'Not changed.', push: 'Not changed.', again: 'Not asked again.', rno: 'Not answered.', unrequest: 'Not taken back.', gno: 'Not answered.', gleave: 'You’re still in.', gclap: 'Clap not sent.', gsettle: 'Not settled.' };
const NOADD = { old: 'Somebody’s Marco is too old for this. Try later.', full: 'Somebody is in six groups already.', many: 'There’s no room for one more.', closed: 'Only whoever started it can invite.' };
export const undone = (k, word, name, no) => (word === 'busy' && k === 'poke' ? err(word, name) : word === 'busy' && k === 'gpoke' ? 'Nobody is left to nudge.' : k === 'gadd' && NOADD[word] ? NOADD[word] : `${k === 'cancel' ? (no ? 'Not removed.' : 'Not taken back.') : UNDONE[k]} ${{ net: 'No connection.', limit: 'Try tomorrow.', stop: 'Try later.', gone: 'It’s over.', late: 'It’s over.', many: 'No room.' }[word] ?? 'Try again.'}`);
export const sees = name => `${name} sees it in Marco.`;                                // after a nudge or a clap: true with and without messages
// No connection. What isn't sent by Monday, 6 PM doesn't count: said on the last day and while the winner is awaited, but only while
// something of mine can still change that week. more = it isn't all sent yet. Where nothing counts (a break, an invite, over) nothing is promised.
export function offline(m, more = true) {
  const none = m.kind === 'wait' && m.me.n >= m.goal && m.him.n >= m.goal, then = !m.counts ? '' : m.kind === 'on' ? (m.k === 6 && (more || m.me.n < m.goal) ? 'Be online by Monday, 6 PM.' : 'Your ticks still count.')
    : !shut(m.close) && (more || !m.me.sure) ? `Be online by ${till6(m.close)}.` : none ? '' : 'Go online to see who won.';
  return `No connection.${then && ` ${then}`}`;
}
// Deleting a shared habit works all the same, but the server hears it only when Marco is open.
export const UNHEARD = { net: 'No connection. Open Marco online to end it.', stop: 'Friends is resting. Open Marco later to end it.' };

// The message that goes to the friend. It comes from the person, not from Marco.
export const invitation = (link, code) => `Be my friend on Marco, the habit app.\nTap here: ${link}\nCode, if Marco asks: ${codeText(code)}`;
export const myInvite = (link, code) => `Add me on Marco, the habit app.\nTap here: ${link}\nMy code: ${codeText(code)}`;      // my own link: it stays, and it is for everybody
// ... and the one of an invitation to a habit, from before friends came first: it works till its week is over.
export function share(r, link, code) {
  const s = stake(r.prize);
  return `Do this with me? ${r.habit.name}, ${aWeek(r.habit.goal).toLowerCase()}${s ? `, ${s.line[0].toLowerCase()}${s.line.slice(1)}` : ''}.\n${link}\nJust for you. On iPhone you’ll need this code: ${codeText(code)}`;
}
