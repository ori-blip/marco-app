// A habit several friends do together: what it says right now, and its pages. Data in, words and HTML out, as in friends-words.js and friends-ui.js;
// friends.js remembers, sends and reacts. Pictures: 2-group-habit.png and 3-friends-list.png.
//   group(g, day, o) -> all that its page, its card and the tile on home say. g = the group as this phone sees it (friends.js, localG).
//   o: can = a tap on my habit counts today, off = no connection.
// Nobody can tell a "no" from no answer, so whoever isn't in yet is only "Asked". The one who asked has no other rights than the rest.
import { ui, BUB, big, small, stillAsked, more, invites, photos, picDot, SHEETS, owed, bar, GLAD, DUSK, GAP, IC, svg, esc, tap, page, title, foot, chips, sheet, say, row, shut, entry, dots3, habitIcon, share } from './friends-ui.js';
import { pairFace } from './friends-face.js';
import { crowned } from './looks.js';
import { named } from './rank-ui.js';
import { and, perWeek, short, startDay, stake, forOthers, missLine, MISS } from './friends-words.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], ones = d => [...d ?? ''].filter(x => x === '1').length;
export const GERR = { old: 'Somebody’s Marco is too old for this. Try later.', many: 'You’re in six groups already.', full: 'Somebody is in six groups already.', words: 'Try other words for the treat.', changed: 'The treat just changed. Look again.' };
// Who treats whom, as I read it: "Mia treats you and Sam". names = by their number, 'you' for me.
export function treat(g) {
  const t = g.treat, s = t && stake(g.prize); if (!s) return null; const me = g.people.find(p => p.me).n, by = n => (n === me ? 'you' : g.people.find(p => p.n === n)?.name || 'your friend'), list = l => and([...l.filter(n => n === me), ...l.filter(n => n !== me)].map(by)), who = list(t.by);
  return { who: `${who[0].toUpperCase()}${who.slice(1)} ${t.by.length > 1 || t.by[0] === me ? 'treat' : 'treats'} ${list(t.to)}`, what: s.name, times: 1, mine: t.to.includes(me), week: t.week };
}

// Last week, once it is called (g.last): who made it. made = null: a break or not here, so it didn't count. Whoever has left is not in it. null = nothing to show: fewer than two counted.
export function result(g, last = g.last) {
  const rows = (last?.people ?? []).flatMap(x => { const p = g.people.find(q => q.n === x.n); return p ? [{ n: p.n, me: p.me, look: p.look, rank: p.rank, name: p.me ? 'You' : p.name || 'Your friend', state: 'in', done: ones(x.days) || x.done, days: x.days ?? '0000000', made: x.made, rest: x.made == null, f: x.made ? 'proud' : 'calm' }] : []; }), count = rows.filter(p => !p.rest), made = count.filter(p => p.made).sort((a, b) => !!b.me - !!a.me || a.n - b.n); if (count.length < 2) return null;
  const l = made.map(p => p.name), title = !l.length ? 'New week.' : l.length === count.length ? 'Crowns for everyone.' : l.length < 4 ? `${and(l)} made it.` : made[0].me ? `You and ${l.length - 1} others made it.` : `${l.length} of ${count.length} made it.`;
  return { id: g.id, habit: g.habit.name, goal: g.habit.goal, k: -1, people: rows, title, made: made.length, treat: g.treat?.week === last.week ? treat(g) : null, pic: made.length ? { habit: g.habit.name, faces: made.map(p => ({ look: p.look })), days: made.reduce((n, p) => n + ones(p.days), 0), dots: [0, 1, 2, 3, 4, 5, 6].map(i => +made.some(p => p.days[i] === '1')).join('') } : null };
}

export function group(g, day, o = {}) {
  const k = Math.round((Date.parse(day) - Date.parse(g.week)) / 864e5), inside = g.people.filter(p => p.state === 'in'), me = g.people.find(p => p.me), soon = g.start > day, goal = g.habit.goal;
  const kind = g.asked ? 'asked' : me.rest ? 'rest' : !g.on ? (g.until ? 'wait' : 'none') : inside.length < 2 ? 'alone' : soon ? 'soon' : 'on', runs = g.on && !soon, today = p => runs && !p.rest && p.days?.[k] === '1';
  const late = p => (g.invites !== undefined && runs && p.state === 'in' && p.since > day ? startDay(p.since, day) : '');      // came in while it ran: from that Monday on
  const people = g.people.map(p => ({ ...p, name: p.me ? 'You' : p.name || 'Your friend', done: ones(p.days), today: today(p), late: late(p), f: p.state !== 'in' ? '' : p.asleep || p.away ? 'zz' : p.rest || !runs || late(p) ? 'calm' : today(p) || ones(p.days) >= goal ? 'proud' : o.early ? 'calm' : 'worried' }));
  const count = people.filter(p => p.state === 'in' && !p.rest && !p.late && (!p.away || p.today)), did = count.filter(p => p.today).length, of = count.length, others = people.filter(p => !p.me), names = others.map(p => p.name), on = startDay(g.start, day);
  const mine = people.find(p => p.me), theirs = others.filter(p => p.today), clap = !theirs.length || o.off ? null : theirs.some(p => !p.clapped) ? ['frclap', '👏 Clap'] : [null, '👏 Clapped'], due = ['on', 'alone'].includes(kind) && !soon && !!o.can && !mine.today && !mine.late;
  const left = kind === 'on' && !o.off && !mine.late ? others.filter(p => p.nudge && !p.today) : [], nudge = !left.length ? null : g.nudged ? [null, 'Nudged'] : ['frpoke', due ? '👋 Nudge' : `👋 Nudge ${left.length > 1 ? `${left.length} friends` : g.people.find(p => p.n === left[0].n).name || 'your friend'}`];      // one tap reaches everybody who can still do it today
  const all = kind === 'on' && of > 1 && did === of, main = all && of > 2 && clap?.[0] ? ['frclap', '👏 Clap for all'] : clap;      // everybody has done it
  const [head, line] = { asked: [`${g.habit.name} together?`, askedBy(g, names)], rest: ['You’re on a break.', ''], wait: ['Waiting for a yes.', soon ? `It starts ${on}.` : 'It starts with the first yes.'], none: ['Nobody joined this time.', `${g.habit.name} stays yours.`], alone: ['Just you now.', ''], soon: [`It starts ${on}.`, ''],
    on: [mine.late ? `You start ${mine.late}.` : !did ? 'Nothing yet today.' : did < of ? `${did} of ${of} did it today.` : of < 2 ? `${count[0].name} did it today.` : of === 2 ? 'You both did it today.' : `All ${of} did it today.`, ''] }[kind];
  return { id: g.id, kind, soon, on, by: g.by || 'your friend', sent: !!g.offer && g.offer !== 'kept', turn: people.find(p => p.offer)?.name ?? '', prize: stake(g.prize) ? g.prize : null, treat: treat(g), habit: g.habit.name, goal, all, weeks: !g.asked && g.together > 1 ? g.together : 0, k: k >= 0 && k < 7 ? k : -1, people, names, count, did, of, title: head, line, tile: kind === 'rest' ? 'On a break' : kind === 'on' && did && of > 1 ? `${did} of ${of} today` : '',
    main: kind === 'rest' ? ['frresume', 'End my break'] : kind === 'none' ? ['frgleave', 'Leave group'] : due ? ['frtick', 'Done today'] : nudge ?? main ?? ['frback', 'OK'], side: due ? nudge ?? clap : null, clap: !!clap?.[0] };
}
// Somebody in the group who isn't a friend yet.
ui.addm = v => (v.sent ? sheet('Request sent.', `<p class="sp">Now ${esc(v.name)} has to say yes.</p><div class="acts">${big(['frback', 'OK'], v)}</div>`, null, 1) : sheet(`Add ${v.name} as a friend?`, `<p class="sp">Then you can message each other.</p>${say(v)}<div class="acts eq">${big(['fraddm', 'Add friend'], v)}${small(['frback', 'Not now'], v)}</div>`, null, 1));
SHEETS.add('addm');
// Whoever started it is asked for another treat: the same page as for two.
const turn = v => page({ cls: 'inv asks', left: 'close', body: `<div class="one">${pairFace('calm', 0, 0, v.turn.look)}</div>${title(v.turn.title, v.turn.line)}<div class="rows">${entry('Each of you', `<b>${perWeek(v.turn.goal)}</b>`)}${entry('Starts', `<b>${esc(v.turn.start)}</b>`)}${v.turn.idea ? entry(MISS, `<b class="w2" dir="auto">${esc(forOthers(v.turn.idea))}</b>`) : ''}</div>`, bottom: foot(v, ['frturn', v.turn.yes, { v: 1 }], null, [['frturn', v.turn.keep, { v: 0 }]]) });
// "Sam asked you, Mia and Leo.": everybody who would see my days, by name.
const askedBy = (g, names) => (g.by ? `${g.by} asked ${and(['you', ...names.filter(n => n !== g.by)])}.` : `With ${and(names)}.`);

// ---------- on the list of friends ----------
// Its card on the list: everybody who is in with their bar, then whoever hasn't answered. wrote = new messages in it.
const RIGHT = { on: 2, rest: 2, alone: 2, soon: 3, wait: 3, none: 5, asked: 0 };
export function cardOf(m) {
  const base = { id: m.id, act: 'frgroup', group: true, at: RIGHT[m.kind], habit: m.habit, icon: m.icon, goal: m.goal, n: m.wrote?.n ?? 0, note: m.treat ? `${m.treat.who}: ${m.treat.what}` : '' }; if (m.kind === 'asked') return { ...base, right: 'See it', hot: true, note: m.line.replace(/\.$/, ''), ...(m.sent ? { right: '', hot: false, at: 3, note: `Waiting for ${m.by}` } : {}) }; if (m.turn) return { ...base, at: 0, right: 'See it', hot: true, note: `${m.turn} has another idea` }; if (m.kind === 'none') return { ...base, note: 'Nobody joined this time' };
  const people = [...m.people].sort((a, b) => !!b.me - !!a.me || (a.state !== 'in') - (b.state !== 'in') || a.n - b.n).map(p => ({ name: p.name, me: p.me, done: Math.min(p.done, m.goal), today: p.today, off: p.state !== 'in' ? 'Invited' : p.rest ? 'On a break' : p.late ? `From ${p.late}` : '' }));
  return { ...base, people, right: m.soon ? `Starts ${m.on}` : m.kind === 'wait' ? '' : m.k === 6 ? 'Ends today' : '' };
}

// ---------- the group's own page: everybody's face with this week's ring, today in one line, the week of each of them ----------
// at = how far from the middle he stands, crown = he made last week. tell = a tap on his Marco writes to him, as on the list of friends (Ori, 2027-01-01); somebody who isn't a friend yet can be added there.
const ADD1 = `<i class="bub">${svg(IC.plus, 15, 2.6)}</i>`;
const face = (p, goal, at = 0, crown = false, tell = false) => `<div class="${p.me ? 'me' : 'o'}${p.f === 'zz' ? ' zz' : ''}${crown ? ' cr' : ''}" style="--i:${at}">${p.f && tell && !p.me && (p.friend || tell > 1) ? tap('fx', 'frmsg', pairFace(p.f, goal, p.done, p.look) + (p.friend ? BUB : ADD1), { n: p.n }, { 'aria-label': p.friend ? `Message ${p.name}` : `Add ${p.name}` }) : p.f ? `<div class="fx">${crown ? crowned(pairFace(p.f, goal, p.done), p.look) : pairFace(p.f, goal, p.done, p.look)}</div>` : '<div class="nob"></div>'}${named(p.first, p.f ? p.rank : null, p.me)}</div>`;
const dot = (p, i, d, v) => { const c = `${d === '1' ? (p.me ? 'y' : 's') : ''}${i === v.m.k ? ' td' : ''}${p.me && v.fix.includes(i) && d !== '1' && i !== v.m.k ? ' ask' : ''}${p.me && d === '1' && v.fresh === i ? ' new' : ''}`;
  const pic = d === '1' && v.pics?.[p.me ? 'me' + i : `${p.n}.${i}`]; if (pic) return picDot(pic, c, p.me ? 'your' : p.first, i);
  return p.me && v.fix.includes(i) ? tap('dy', 'frday', `<i class="${c}"></i>`, { k: i }, { 'aria-label': `${DAYS[i]}, ${d === '1' ? 'done' : 'not done'}`, 'aria-pressed': String(d === '1') }) : `<i class="${c}"></i>`; };
const line = (p, v) => `<span${p.me ? ' class="me"' : ''}>${esc(p.first)}</span>${p.state !== 'in' && p.re ? stillAsked(p) : p.state !== 'in' || p.rest || p.late ? `<em>${p.rest ? 'On a break' : p.late ? `From ${p.late}` : 'Asked'}</em><b></b>` : `<div class="d7">${[...p.days ?? '0000000'].map((d, i) => dot(p, i, d, v)).join('')}</div><b${p.done >= v.m.goal ? ' class="dn"' : ''} aria-label="${p.done} this week">${p.done}</b>`}`;
const firsts = all => { const names = all.map(p => short(p.name)); all.forEach((p, i) => { p.first = names.indexOf(names[i]) === names.lastIndexOf(names[i]) ? names[i] : p.name; }); return all; };
const row0 = l => l.map((p, i) => [p, i - (l.length - 1) / 2]), cols = '<i></i><div class="days7" aria-hidden="true">', week7 = k0 => `${cols}${[...'MTWTFSS'].map((d, k) => `<span${k === k0 ? ' class="on"' : ''}>${d}</span>`).join('')}</div><i></i>`;
// Everybody did it: a burst around them, once a day. x, y, half its size, in a box 260 wide in the middle (behind the headline where the faces have no room).
const BURST = `<div class="bst" aria-hidden="true">${[[-26, 30, 6], [8, -20, 8], [60, -34, 5], [110, -24, 9], [170, -36, 6], [222, -22, 8], [262, -8, 5], [284, 40, 7], [-14, 70, 5], [270, 84, 5]].map(([x, y, r]) => `<i style="left:${x}px;top:${y}px;width:${r * 2}px;height:${r * 2}px;--o:${(.4 + r / 16).toFixed(2)};--x:${130 - x - r}px;--y:${42 - y - r}px"></i>`).join('')}</div>`;
const FLAME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="rgba(246,238,243,.9)" aria-hidden="true"><path d="M12.6 2.2c.5 3.6-1 5.2-2.7 7.2C8.3 11.2 6 13 6 16.2A6.2 6.2 0 0 0 12.2 22.4 6 6 0 0 0 18.2 16.4c0-3-1.6-5.2-2.7-6.4-.2 1.5-.8 2.4-1.7 3C14.4 9 14.7 5 12.6 2.2z"/></svg>';
const treats = (t, v) => owed({ ...t, wait: !t.mine }, v.again === 'frgot');      // whoever gets it says that it is settled
ui.group = v => { if (v.turn) return turn(v); const { m } = v, all = m.people, many = all.length > 5 ? ' many' : ''; firsts(all); const rank = p => (p.state === 'in' ? p.done + (p.me ? .5 : 0) : -1);
  const words = v.bar ? bar({ name: m.habit, status: '' }, { ...v.bar, who: v.bar.who || m.habit }) : '';      // the messages, under the buttons: 24 px between them
  return page({ cls: `duel${v.bar ? ' gb' : ''}`, look: m.did ? GLAD : DUSK, right: (m.weeks ? `<span class="tgt">${FLAME}${m.weeks} weeks together</span>` : '') + dots3,
    body: `<div class="g-faces${many}${all.length === 5 ? ' five' : ''}${v.bar && m.treat && many ? ' no' : ''}${m.all ? ' all' : ''}${v.play ? ' play' : ''}" style="--t:-${v.play || 0}ms">${row0([...all].sort((a, b) => !!b.me - !!a.me || (b.state === 'in') - (a.state === 'in') || a.n - b.n)).map(([p, at]) => face(p, m.kind === 'on' ? m.goal : 0, at, false, v.tell)).join('')}${v.play ? BURST : ''}</div>${title(m.title, m.line)}${photos(v.photos)}${GAP}<div class="bc"><div class="bc-h"><b>${esc(m.habit)}</b><span>${esc(perWeek(m.goal))}</span></div>
      <div class="wkg gp${many}">${week7(m.k)}${[...all].sort((a, b) => rank(b) - rank(a) || a.n - b.n).map(p => line(p, v)).join('')}</div>${m.prize && !m.treat ? `<p class="mis">${esc(missLine(m.prize))}</p>` : ''}</div>${m.treat ? treats(m.treat, v) : ''}`,
    bottom: foot(v, v.sure && m.main[0] === 'frgleave' ? ['frgleave', 'Tap again to leave'] : m.main, m.side, v.links) + words }); };
// Monday, once: a crown for everybody who made last week, its days, the treat. No first and no other places.
ui.result = v => { const { m } = v, all = firsts(m.people), many = all.length > 5 ? ' many' : '';
  return page({ cls: 'duel gr7', look: m.made ? GLAD : DUSK,
    body: `<div class="g-faces${many}${all.length === 5 ? ' five' : ''}${v.play ? ' play' : ''}" style="--t:-${v.play || 0}ms">${row0([...all].sort((a, b) => !!b.me - !!a.me || a.n - b.n)).map(([p, at]) => face(p, p.made ? m.goal : 0, at, !!p.made)).join('')}</div>${title(m.title)}${GAP}<div class="bc"><div class="bc-h"><b>${esc(m.habit)}</b><span>Last week</span></div>
      <div class="wkg gp${many}">${week7(-1)}${[...all].sort((a, b) => a.rest - b.rest || b.done - a.done || !!b.me - !!a.me || a.n - b.n).map(p => line(p, { m, fix: [] })).join('')}</div></div>${m.treat ? treats(m.treat, v) : ''}`,
    bottom: foot(v, ['frgweek', 'See the new week'], null, [share(v)]) }); };
ui.gdots = v => sheet(v.habit, `${v.talk ? tap('set', 'frnews', `<span><b>Message notifications</b><small>${v.news ? 'Never at night' : 'Only in Marco'}</small></span><i class="tg${v.news ? ' on' : ''}"></i>`, { v: v.news ? 0 : 1 }, { role: 'switch', 'aria-checked': String(v.news) }) : ''}${more(v)}${row('frgleave', v.sure ? 'Tap again to leave' : 'Leave group', 'You keep the habit.', '', null, 'red')}${say(v)}${shut()}`);
SHEETS.add('gdots');

// ---------- starting one, and being asked ----------
ui.gmake = v => { const n = v.with.filter(p => p.on), all = n.length > 2 ? `Ask all ${n.length}` : n.length === 2 ? 'Ask both' : n.length ? `Ask ${n[0].name}` : 'Ask';
  return page({ cls: 'ask5', left: 'close', mid: 'Do a habit together',
    body: `<div class="pk"><h3>With</h3><div class="ch">${v.with.map(p => tap(`fc p${p.on ? ' on' : ''}`, 'frgwith', `${pairFace(p.f, 0, 0, p.look)}${esc(p.name)}`, { id: p.id }, { 'aria-pressed': String(!!p.on) })).join('')}</div></div>
      ${chips(`Habit${v.room ? '' : '<small>Nine habits is the most.</small>'}`, [...(v.room ? [['+ New habit', null, 'frnew']] : []), ...v.habits.map(h => [h.name, h.on, 'frpick', { id: h.id }]), ['More', null, 'frhabits']], ' two')}
      <div class="pk pr2">${tap('rw go3', 'frdays', `<span>Each of you</span><b>${perWeek(v.goal)}</b>${svg(IC.go, 16, 2.4)}`)}${tap('rw go3', 'frstart', `<span>Starts</span><b>${esc(v.start)}</b>${svg(IC.go, 16, 2.4)}`)}${v.treats ? tap('rw go3 stk', 'frstakes', `<span>${MISS}</span><b dir="auto">${esc(forOthers(v.prize))}</b>${svg(IC.go, 16, 2.4)}`) : ''}${invites(v)}</div>`,
    bottom: foot(v, [n.length && v.habits.some(h => h.on) ? 'frgask' : null, all]) }); };
ui.gasked = v => { const k = v.counts; if (v.sent) return page({ cls: 'inv asks', left: 'close', body: `<div class="one">${pairFace('calm')}</div>${title(v.title, v.line)}`, bottom: foot(v, v.main) });
  return page({ cls: 'inv asks', left: 'close', body: `<div class="one">${pairFace('calm')}</div>${title(v.title, v.none ? 'Your list is full. Take one off first.' : v.line)}${v.none ? '' : `<div class="rows">${entry('Each of you', `<b>${perWeek(v.goal)}</b>`)}${entry('Starts', `<b>${esc(v.start)}</b>`)}${v.swap ? tap('ro', 'frstakes', `<span>${MISS}</span><b class="go2 w2" dir="auto">${esc(forOthers(v.prize))}</b>${svg(IC.go, 16, 2.4)}`) : v.prize ? entry(MISS, `<b class="w2" dir="auto">${esc(forOthers(v.prize))}</b>`) : ''}${entry(k.add ? 'New habit' : 'Your habit', `<b class="go2">${esc(k.name)}</b>${svg(IC.go, 16, 2.4)}`, 'frcounts')}</div><p class="p2">You all see each other’s days. Stop any time.</p>`}`,
    bottom: foot(v, v.main, null, [['frgno', 'Not now']]) }); };
