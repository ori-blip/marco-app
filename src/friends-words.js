// Friends: every word, and what a challenge says right now. Plain text in, plain text out: no HTML and no esc() in here,
// friends-ui.js escapes. Kind (design/solo/VOICE.md): the friend is never shamed, whoever is behind never roasted.
//   pair(race, day, o)  -> all that the page, the tile and home say about a running challenge, worked out in one place
//   week(race, w)       -> the same for a week that was called: who won, and what for
// A name can have 14 letters and a habit 18, so the two never share a line.

const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const dayName = day => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(day + 'T12:00:00Z').getUTCDay()] ?? '';
export const codeText = code => (/^[A-Z0-9]{8}$/.test(code ?? '') ? `${code.slice(0, 4)}-${code.slice(4)}` : String(code ?? ''));
// "6 PM", "6:30 PM", on this phone's clock.
export const hour = iso => { const d = new Date(iso), m = d.getMinutes(); return `${d.getHours() % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${d.getHours() < 12 ? 'AM' : 'PM'}`; };
export const daysText = n => (n === 1 ? '1 day' : `${n} days`), aWeek = n => (n === 7 ? 'Every day' : `${n === 1 ? '' : 'Any '}${daysText(n)} a week`), only = n => `Only ${daysText(n)} a week count${n === 1 ? 's' : ''}.`;      // only: somebody did more

// ---------- what they play for ----------
// chip = after "Loser…", owe(n) = after "Sam owes you". Own words follow "Loser owes".
const STAKES = {
  coffee: { e: '☕', chip: 'buys coffee', owe: n => (n > 1 ? `${n} coffees` : 'a coffee') },
  pizza: { e: '🍕', chip: 'buys pizza', owe: n => (n > 1 ? `${n} pizzas` : 'a pizza') },
  pushups: { e: '💪', chip: 'does 50 push-ups', owe: n => `${50 * n} push-ups` },
};
export const STAKE_KEYS = Object.keys(STAKES);
export function stake(prize) {
  if (!prize) return null; const own = /^own:(.+)$/.exec(prize)?.[1], s = STAKES[prize]; if (!own && !s) return null;
  return own ? { e: '🤝', chip: `owes ${own}`, line: `Loser owes ${own}`, owe: n => (n > 1 ? `${n}\u00a0×\u00a0${own}` : own) } : { ...s, line: `Loser ${s.chip}` };
}

// ---------- a running challenge ----------
// r = the challenge as this phone sees it now (friends.js, local()). o: can = a tap on my habit counts today, paused = my habit is
// paused, sent = the invitation left this phone, off = no connection.
// A Marco in here is only about this one habit (friends-face.js): at the goal he's proud, ahead smug, behind worried, level calm, and after
// two days without news he sleeps. null = nobody sits there yet.
// ends = what "Stop" does now: behind, the week is the friend's (lose = its number), so what stands between them moves by one.
// pal = his name inside a sentence. o.invites = new invitations work. r.held = there it's Monday already, r.waits = I stopped and last week isn't called yet, r.up = and I'm ahead in it.
export function pair(r, day, o = {}) {
  const goal = r.habit.goal, A = r.people.find(p => p.me), B = r.people.find(p => !p.me) ?? null, name = B?.name || 'Your friend', pal = B?.name || 'your friend', wait = r.state === 'on' && !r.closing?.people.some(p => p.out) ? r.closing : null;      // a week that doesn't count needs no answer: Monday goes on with the new one
  const kind = r.state === 'open' ? 'open' : r.state !== 'on' ? 'off' : wait ? 'wait' : r.week ? 'on' : 'warm', from = wait ? wait.from : kind === 'warm' ? addDays(r.start, -7) : r.start, k = gap(from, day), last = k === 6;
  const row = p => { const w = wait?.people.find(q => q.n === p?.n) ?? p; return { n: w?.done ?? 0, days: w?.days ?? '0000000', out: w?.out ?? null, sure: !!w?.sure || (p === A && (w?.done ?? 0) >= goal), late: !!w?.late, today: kind !== 'wait' && !!p?.today }; }, me = row(A), him = row(B), a = me.n, b = him.n;
  const gone = kind === 'off' && A.state === 'left', quiet = kind === 'off' && !gone && B?.state !== 'left', gift = kind === 'off' && !gone && !quiet && gaveUp(), rest = !!(me.out || him.out), counts = ['on', 'wait'].includes(kind) && !rest, both = counts && a >= goal && b >= goal, left = kind === 'open' || (kind === 'off' && !gone && !quiet);      // gone = I stopped, and something is still owed
  const face = (x, y, p) => (kind === 'warm' ? (p.today && !rest ? 'proud' : 'calm') : !counts ? 'calm' : x >= goal ? 'proud' : x > y ? 'smug' : x < y ? 'worried' : 'calm'), extra = p => [...p.days].filter(d => d === '1').length > goal;
  me.f = gift ? 'proud' : face(a, b, me); him.f = left ? null : quiet || (B?.asleep && !(counts && b >= goal)) ? 'zz' : face(b, a, him);
  const won = r.people.some(p => p.won) ? `Weeks won: you ${A.won}, ${pal} ${B?.won ?? 0}` : '', s = stake(r.prize), mine = r.owed?.to === A.n;
  const it = {
    id: r.id, kind, name, pal, nobody: kind !== 'open' && !B?.name, left: kind !== 'open' && B?.state === 'left', letter: [...name][0].toUpperCase(), habit: r.habit.name, goal, each: `${aWeek(goal)}, each`, me, him, them: B?.n, k: k >= 0 && k < 7 ? k : -1, from, close: wait?.close, counts, over: counts && (extra(me) || extra(him)), won, off: !!o.off, waits: r.waits ? (day < r.start ? 'this' : 'last') : '', gives: '', title: '', line: '', main: null, side: null, ends: ends(),
    stake: s && { e: s.e, line: s.line }, owed: s && r.owed ? { mine, e: s.e, who: mine ? `${name.length > 9 ? 'They' : name} owe${name.length > 9 ? '' : 's'} you` : `You owe ${name.length > 9 ? 'them' : name}`, what: s.owe(r.owed.times), times: r.owed.times, wait: !!r.waits } : null,
  };
  const up = r.waits ? r.up : it.ends.still && a > b; it.gives = loses(mine, s && up && (mine || !r.owed) ? it.waits || (kind === 'wait' ? 'last' : 'this') : '');      // not when I'm the one who owes: that week still takes one off
  return Object.assign(it, says(), taps(), { tile: tile() });

  function says() {
    const till = last ? 'Last day. It ends tonight.' : 'It ends Sunday night.', due = !me.today && o.can && a < goal;
    if (kind === 'open') return { title: o.sent ? 'Invite sent.' : 'Invite ready.', line: !o.invites ? ERR.closed : dayName(day) === 'Monday' ? 'If they join today, it starts today.' : 'Once they’re in, it starts on Monday.' };
    if (gone) return { title: 'You stopped.', line: it.waits ? `${it.waits === 'this' ? 'This' : 'Last'} week still counts.` : it.owed ? 'What’s owed stays owed.' : `${r.habit.name} stays yours.` };
    if (kind === 'off') return quiet ? { title: 'It went quiet.', line: 'Two weeks without news.' } : { title: `${B?.name ? `${name} stopped.` : 'Your friend left.'}${gift ? ' You win.' : ''}`, line: gift && s && !it.owed ? 'That makes you two even.' : `${r.habit.name} stays yours.` };
    if (kind === 'wait' && both) return { title: 'Both made it.', line: s ? 'Nobody pays.' : 'Marco’s proud of you two.' };
    if (kind === 'wait' && !rest) return !me.sure && o.ask ? { title: `${r.habit.name} ${addDays(wait.to, 1) === day ? 'yesterday' : 'on Sunday'}?`, line: him.sure ? 'Then we know who won.' : 'It still counts.' } : { title: 'No winner yet.', line: him.sure || (shut(wait.close) && !wait.guess) ? 'Marco is counting.' : `Waiting for ${pal}${wait.guess ? '' : `, till ${till6(wait.close)}`}.` };
    if (B.state === 'left') return { title: B.name ? `${name} stopped.` : 'Your friend left.', line: counts ? 'This week still counts.' : `${r.habit.name} stays yours.` };      // further east, where it's Monday already
    if (me.out) return o.paused ? { title: 'You’re on a break.', line: 'No score till you’re back.' } : { title: 'Back on Monday.', line: 'This week doesn’t count.' };
    if (him.out) return B.rest ? { title: `${name}’s on a break.`, line: `No score till ${pal}’s back.` } : { title: `${name}’s back on Monday.`, line: 'This week doesn’t count.' };
    const soon = o.paused ? 'Your break starts on Monday.' : B.rest ? `${name} takes a break from Monday.` : '';
    if (kind === 'warm') return { title: r.host ? `${name}’s in.` : 'You’re in.', line: soon || 'Warm-up till Monday. Then it counts.' };
    if (both) return { title: 'Both made it.', line: soon || (s ? 'Nobody pays. New week on Monday.' : 'New week on Monday.') };
    if (him.f === 'zz') return { title: `${name}’s Marco is asleep.`, line: soon || lastWeek() || 'No news for days.' };
    if (a >= goal) return { title: 'You made it.', line: soon || `${name} has till ${last ? 'tonight' : 'Sunday night'}.` };
    if (b >= goal) return { title: `${name} made it.`, line: soon || `You have till ${last ? 'tonight' : 'Sunday night'}.` };
    if (!a && !b) return { title: r.week === 1 ? 'It’s on.' : k ? 'Nobody’s started.' : 'New week.', line: soon || lastWeek() || `${goal === 7 ? 'Every day' : `${daysText(goal)} each`}, till Sunday night.` };
    return { title: a > b ? 'You’re ahead.' : a < b ? `${name}’s ahead.` : 'Tied so far.', line: soon || (him.today && due ? `${name} did it today. Your move.` : last || !o.spicy || a < b ? till : a > b ? 'Act natural till Sunday night.' : 'Nobody blink till Sunday night.') };      // the fact on top, his joke only under it, and none for whoever is behind
  }
  // A week that is over still counts, also when nobody has called it yet: then nobody knows what will be owed, and nothing is said about it.
  function ends() {
    const which = kind === 'wait' ? 'last' : 'this', none = (me.late && !a) || (him.late && !b), lose = counts && !none && a < b ? (wait ?? r).week : 0, still = counts && !none && !lose && (kind === 'wait' || !!r.held), now = (r.owed?.times ?? 0) * (mine ? 1 : -1), then = now - 1;
    return {
      lose, still, line: lose ? `You’re behind, so ${pal} wins ${which} week.` : counts ? `${which === 'last' ? 'Last' : 'This'} week ${still ? 'still counts' : 'won’t count'}.` : o.invites ? 'You can invite each other again.' : '',
      owed: !s || still || !B?.name ? '' : !lose ? (now ? 'What’s owed stays owed.' : '') : then > 0 ? `Then ${pal} still owes you ${s.owe(then)}.` : then < 0 ? `Then you owe ${pal} ${s.owe(-then)}.` : 'Then you’re even.',
    };
  }
  // He stopped while he was behind: that week is over at once, and mine.
  function gaveUp() { const w = r.past.at(-1), of = p => w.people.find(q => q.n === p?.n); return w?.week === r.week && !of(A)?.out && of(A)?.done > (of(B)?.done ?? 9); }
  // A week that didn't count is no news, but the first look at the new one says why.
  function lastWeek() { const w = r.past.at(-1); if (!w || w.week !== r.week - 1) return ''; const out = n => w.people.find(p => p.n === n)?.out === 'away'; return out(B?.n) && out(A.n) ? 'Last week had no winner.' : out(B?.n) ? `${name} was away, so no winner.` : out(A.n) ? 'You were away, so no winner.' : ''; }
  // One strong action, always the big one: my day, if it's still open. Else the friend: a clap for a day that's done, a poke for one that isn't.
  function taps() {
    if (kind === 'open') return { main: o.invites ? ['frshare', o.sent ? 'Send again' : 'Share it'] : ['frdone', 'Back to habits'] };
    if (kind === 'off') return { main: o.invites ? ['frnew', quiet ? 'Invite again' : 'Invite someone new'] : ['frdone', 'Back to habits'] };
    if (kind === 'wait' && !rest && !me.sure && o.ask) return { main: ['frsunday', 'Yes', { v: 1 }], side: ['frsunday', 'No', { v: 0 }] };
    if (me.out && o.paused) return { main: ['frresume', 'End my break'] };
    const due = kind !== 'wait' && !me.today && !!o.can && !(kind === 'on' && a >= goal), newest = him.days.lastIndexOf('1'), day1 = newest < 0 ? null : addDays(from, newest);
    const did = B?.today && kind !== 'wait' && day1, clapped = did && B.cheers.some(c => c.n === A.n && c.day === day1), can = !o.off && !B?.today && !B?.out && !B?.rest && !(counts && b >= goal);
    const other = B?.state === 'left' ? null : did ? (clapped ? [null, due ? '👏 Clapped' : `👏 Clapped for ${pal}`] : o.off ? null : ['frclap', due ? '👏 Clap' : `👏 Clap for ${pal}`, { day: day1 }]) : can ? (B.poked ? [null, due ? 'Poked' : 'Poked. Once a day.'] : ['frpoke', due ? '👉 Poke' : `👉 Poke ${pal}`]) : null;
    return due ? { main: ['frtick', 'Done today'], side: other } : { main: other ?? ['frdone', 'Back to habits'] };
  }
  // Under the habit's name on home. Never his own zero (spec 2C): then the friend's number alone.
  function tile() { return me.out && o.paused ? 'On a break' : kind !== 'on' || rest || !(a || b) ? '' : `${a} – ${b} ${a > b ? 'ahead' : a < b ? 'behind' : 'tied'}`; }
}
// What "Remove" and "Block" cost me: a week I'm ahead in that isn't called yet, and what is owed to me. After "You give up".
const loses = (owed, week) => [week && `${week} week`, owed && 'what’s owed'].filter(Boolean).join(' and ');
// What the Stop sheet says, line by line. Delete: ms = everybody who shares that habit. Then the ones I'm behind come one by one, and what
// is the same for all of them once. Whoever has stopped himself (last week still waits) hears nothing of it any more.
const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
export function stopping(ms, del) {
  if (!del) return ms.flatMap(m => (m.nobody ? ['You keep the habit.'] : [m.left ? 'You keep the habit.' : `${m.name} will see it. You both keep the habit.`, m.ends.line, m.ends.owed])).filter(Boolean);
  const on = ms.filter(m => m.kind !== 'open' && !m.nobody), lost = on.filter(m => m.ends.lose), rest = on.filter(m => !m.ends.lose), still = rest.filter(m => m.ends.still), all = still.length === on.length, here = on.filter(m => !m.left);      // all = else by name, it is true for some of them only
  return [here.length ? `It stops with ${and(here.map(m => m.pal))} too.` : '', ms.some(m => m.kind === 'open') ? 'Your invite ends too.' : '', ...lost.flatMap(m => [m.ends.line, m.ends.owed]), ...new Set([...still.map(m => (all ? m.ends.line : m.ends.line.replace(' week ', ` week with ${m.pal} `))), ...rest.map(m => m.ends.owed)])].filter(Boolean);
}
// "6 PM", with its day when that isn't today any more (a friend far away).
const shut = iso => new Date(iso) <= new Date(), till6 = iso => { const d = new Date(iso), now = new Date(); return (d.toDateString() === now.toDateString() || d - now < 0 ? '' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ') + hour(iso); };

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
// how = 'skip': whoever joined left out what they'd play for.
export function news(kind, m, how) {
  const at = /ahead|behind/.test(m?.tile) ? `you’re ${m.tile}` : m?.tile, under = m && [m.habit, at].filter(Boolean).join(' · '), main = m?.main?.[0], fun = how === 'skip' ? 'Just for fun. ' : '';
  return {
    sure: [m?.title, m?.line, 'Yes', 'No'],
    week: ['The result’s in.', `You and ${m?.pal}`, 'Who won?', ''],
    poke: [`${m?.name} poked you.`, under, main === 'frtick' ? 'Done today' : 'Look', 'Later'],
    did: [`${m?.name} did it.`, under, main === 'frtick' ? 'Me too' : main === 'frclap' ? '👏 Clap' : 'Look', 'Later'],
    clap: [`${m?.name} clapped for you.`, m?.habit, 'Nice', ''],
    joined: [`${m?.name}’s in.`, m?.kind === 'warm' ? (fun ? `${fun}Starts on Monday.` : 'The score starts on Monday.') : m?.kind === 'on' && m.k === 0 ? `${fun}It starts today.` : m?.tile ? under : 'It’s on.', 'Look', 'Later'],
    off: [m?.title, m?.line, 'Look', 'Later'],
    moved: ['Friends moved phones.', 'It’s on your other one now.', 'Use it here', 'Later'],
  }[kind];
}

// ---------- what the server says ----------
export const ERR = {
  gone: 'That’s gone.', code: 'That code doesn’t work.', mine: 'That’s your own invite.', many: 'Three friends at a time. Stop one first.', twice: 'You two already share a habit.', limit: 'That’s enough for today. Try tomorrow.',
  stop: 'Friends is resting. Your habits work.', closed: 'No new friends right now.', name: 'Try another name.', words: 'Play for something else.', money: 'No money. Something small?', busy: 'Not now. Try tomorrow.', moved: 'Friends counts on your other phone.', who: 'Friends starts fresh here.',
  age: 'Friends is for 18 and older.', out: 'You can’t use Friends any more.', net: 'No connection. Try again.',
};
export const err = (word, name) => (word === 'busy' && name ? `${name}’s done for today.` : ERR[word] ?? (['full', 'late'].includes(word) ? ERR.gone : ERR.net));
export const sees = name => `${name} sees it in Marco.`;                                // after a poke or a clap: true with and without messages
// No connection. What isn't sent by Monday, 6 PM doesn't count: said on the last day and while the winner is awaited, but only while
// something of mine can still change that week. more = it isn't all sent yet. Where nothing counts (a break, an invite, over) nothing is promised.
export function offline(m, more = true) {
  const none = m.kind === 'wait' && m.me.n >= m.goal && m.him.n >= m.goal, then = !m.counts ? '' : m.kind === 'on' ? (m.k === 6 && (more || m.me.n < m.goal) ? 'Be online by Monday, 6 PM.' : 'Your ticks still count.')
    : !shut(m.close) && (more || !m.me.sure) ? `Be online by ${till6(m.close)}.` : none ? '' : 'Go online to see who won.';
  return `No connection.${then && ` ${then}`}`;
}
// Deleting a shared habit works all the same, but the server hears it only when Marco is open.
export const UNHEARD = { net: 'No connection. Open Marco online to end it.', stop: 'Friends is resting. Open Marco later to end it.' };

// The message that goes to the friend. It comes from the person, not from Marco, and fits every habit.
export function share(r, link, code) {
  const s = stake(r.prize);
  return `Do this with me? ${r.habit.name}, ${aWeek(r.habit.goal).toLowerCase()}${s ? `, ${s.line[0].toLowerCase()}${s.line.slice(1)}` : ''}.\n${link}\nJust for you. On iPhone you’ll need this code: ${codeText(code)}`;
}
