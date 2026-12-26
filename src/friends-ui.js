// Friends, as the screens show it: one friend, one habit, one score. Data in, HTML out: no DOM, no clock, no calls, nothing
// remembered (friends.js does all that). The look is Ori's Buddy slides (.bd, .bc, .o-b in base.css) and home's bottom row (.acts);
// what's new is the .du part at the end of solo.css.
//   ui.<page>(v)   -> a whole page, for page() in app.js.   SHEETS: the ones that come up from below, over the page they belong to.
//   v.status = one line under the button (an answer, or what went wrong), v.busy = a call is on its way.
// Buttons only name an action (data-act="fr..."); friends.js does it. Every word of another person goes through esc().
import { marco } from './face.js';
import { pairFace } from './friends-face.js';
import { iconPath, buddyHtml, BUDDY_N } from './habit.js';
import { STAKE_KEYS, stake, codeText, daysText, aWeek, only } from './friends-words.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, size = 20, width = 2.2, color = 'currentColor') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SPROUT = '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>';
const habitIcon = (name, size = 22) => svg(iconPath(name) || SPROUT, size, 2.1, '#120B11');
const attrs = o => Object.entries(o).map(([k, val]) => (val == null || val === false ? '' : ` ${k}="${val === true ? '' : esc(val)}"`)).join('');
const data = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, val]) => ['data-' + k, val]));
// One thing to tap. on = what the action needs (data-v, data-id ...), more = other attributes.
const tap = (cls, act, html, on, more = {}) => `<button type="button" class="${cls}"${attrs({ 'data-act': act, ...data(on), ...more })}>${html}</button>`;

// ---------- faces ----------
const letterDot = name => `<em>${esc([...(name || '?')][0].toUpperCase())}</em>`;
// A small one with his letter: home's top right, and the tabs. An invitation nobody took yet: the two people from home's sign, in an empty seat.
const DUO = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.2A5 5 0 0 1 21.5 19"/>';
export const headFace = p => (p.f ? `${pairFace(p.f)}${p.name ? letterDot(p.name) : ''}` : `<span class="nob">${svg(DUO, 18, 2, 'rgba(246,238,243,.75)')}</span>${p.name ? letterDot(p.name) : ''}`);
export const visitor = p => `<div class="vis" aria-hidden="true">${pairFace(p.f)}</div>`;      // a friend's Marco drops by next to mine
const SEAT = '<div class="nob"></div>';
const pal = (p, who, name, goal) => `<div class="pal ${who}${p.f === 'zz' ? ' zz' : ''}">${p.f ? pairFace(p.f, p.ring ? goal : 0, p.n) : SEAT}<b>${esc(name)}</b></div>`;

// ---------- the frame every page shares: bar, middle, one row of buttons, one quiet line. Same places everywhere ----------
const IC = { back: '<path d="m15 18-6-6 6-6"/>', close: '<path d="M18 6 6 18M6 6l12 12"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', go: '<path d="m9 18 6-6-6-6"/>', yes: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
const DUSK = '--mood:#3A3340;--top:#1B1419', GLAD = '--mood:#2E6B57;--top:#1C2A23', WARM = '--mood:#6B5220;--top:#2A2214';      // behind him glows what his face says, as on home
const ib = (act, label, icon, width) => tap('ib', act, svg(IC[icon], 20, width), {}, { 'aria-label': label });
const big = ([act, text, on, cls = ''], v) => (act === 'submit' ? `<button type="submit" class="go"${v.busy ? ' data-busy' : ''}>${esc(text)}</button>` : act ? tap('go' + cls, act, esc(text), on, { 'data-busy': !!v.busy }) : `<button type="button" class="go off" disabled>${esc(text)}</button>`);
const small = ([act, text, on], v) => (act ? tap('lt', act, esc(text), on, { 'data-busy': !!v?.busy }) : `<button type="button" class="lt off" disabled>${esc(text)}</button>`);
const link = ([act, text, on, cls = '']) => (act ? tap('lnk ' + cls, act, esc(text), on) : `<span>${esc(text)}</span>`);
const foot = (v, main, side, links = []) => `<div class="acts">${big(main, v)}${side ? small(side) : ''}</div><div class="quiet" role="status">${v.status ? `<span class="say">${esc(v.status)}</span>` : links.filter(Boolean).map(link).join('<i>·</i>') || '&nbsp;'}</div>`;
const page = ({ cls = '', left = 'back', mid = '', right = '', look = DUSK, body, bottom, form }) => `<div class="wash" style="${look}"></div>${form ? `<form class="bd du ${cls}" data-form="${form}">` : `<div class="bd du ${cls}">`}<div class="bd-top">${ib('frback', left === 'back' ? 'Back' : 'Close', left)}${mid}${right}</div><div class="du-m">${body}</div><div class="bd-foot">${bottom}</div>${form ? '</form>' : '</div>'}`;
const title = (t, s = '') => `<h2>${esc(t)}</h2>${s ? `<p>${esc(s)}</p>` : ''}`;
const GAP = '<i class="gp3"></i>';

export const ui = {};

// ---------- the invitation: what the friend gets, and what can be chosen in it ----------
// The letter is the same one on both phones. For whoever writes it the lavender parts can be tapped.
const letter = (v, mine) => { const was = stake(v.prize), s = v.skip ? null : was, pen = (t, act) => (mine ? tap('pen', act, esc(t)) : esc(t));
  return `<div class="o-b${mine ? ' mine' : ''}">${mine ? '' : `<div class="peek">${marco(5, 0, 0)}</div>`}<div class="card">
    <div class="top"><span class="av">${marco(5, 0, 0)}</span>${mine ? 'Your friend sees this' : 'Marco, the habit pet'}</div>
    <div class="msg">${v.name ? (mine ? pen(v.name, 'frname') : `<b>${esc(v.name)}</b>`) : pen('Your name', 'frname')} wants to do this with you.</div>
    <div class="habit"><span class="ic">${habitIcon(v.habit, 16)}</span><span><b>${esc(v.habit || 'A habit')}</b><small>${mine ? pen(aWeek(v.goal), 'frdays') : aWeek(v.goal)}, each</small></span></div>
    <div class="habit st${s ? '' : ' skip'}">${s ? `<span class="cup">${s.e}</span>` : ''}<span><b>${esc(s ? s.line : 'Nothing at stake')}</b></span>${mine || !was ? '' : tap('pen', 'frskip', v.skip ? 'Put it back' : 'Skip it')}</div></div></div>`; };
const chips = (label, list, cls = '') => `<div class="pk"><h3>${label}</h3><div class="ch${cls}">${list.map(([text, on, act, more]) => tap(`fc${on ? ' on' : ''}`, act, esc(text), more, on == null ? {} : { 'aria-pressed': String(!!on) })).join('')}</div></div>`;
// Two short ones and Nothing fit on one row of a small phone, the long one and your own on the next.
const stakes = p => { const own = /^own:/.test(p ?? ''), chip = k => [stake(k).chip, p === k, 'frstake', { v: k }], [a, b, ...rest] = STAKE_KEYS; return [chip(a), chip(b), ['Nothing', !p, 'frstake', { v: '' }], ...rest.map(chip), [own ? stake(p).chip : 'Your own', own, 'frown']]; };
const SOME = (k, short) => `${k.map((w, i) => `“${i ? w : w[0].toUpperCase() + w.slice(1)}”`).join(' and ')}${short && k.length > 1 ? '' : ' habits'} can’t be shared`;       // when he has some: "No sugar", "In bed by 11"
ui.invite = v => page({ cls: 'inv', left: 'close', mid: '<b class="ttl">Invite a friend</b>',
  body: `${letter(v, true)}${GAP}${v.habits.length ? chips(`Habit${v.taken ? '<small>One friend per habit</small>' : v.some ? `<small>${SOME(v.some, 1)}</small>` : ''}`, [...v.habits.map(h => [h.name, h.on, 'frpick', { id: h.id }]), ...(v.room ? [['+ New', null, 'fradd']] : []), ['More', null, 'frhabits']], ' two') + chips('Loser…', stakes(v.prize)) : '<p>Add something you do. Then ask a friend.</p>'}`,
  bottom: foot(v, v.habits.length ? ['frsend', 'Send invite'] : ['fradd', 'Add a habit'], null, [['frhow', 'How it works'], ['frcode', 'I have a code']]) });

ui.invited = v => page({ cls: 'inv', left: 'close',
  body: `${letter(v)}${GAP}${title(v.today ? 'Starts today.' : 'Starts Monday.', 'A winner every Monday. Stop any time.')}
    <div class="see">${v.none ? 'Your list is full. Take one off first.<br> The invite waits.' : v.fresh ? 'You each get a Marco. You see both, and<br> who did it. Only for this habit.' : 'You see each other’s Marco and ticks.<br> Only for this habit.'}</div>
    ${v.counts ? tap('cnt', 'frcounts', `<span>${v.counts.full ? 'Your list is full. Which one counts?' : `Your habit: <b>${esc(v.counts.name)}</b>${v.counts.add ? ' (new)' : v.counts.stays ? `, stays ${v.counts.stays === 7 ? 'daily' : `${v.counts.stays} a week`}` : ''}`}</span>${svg(IC.go, 16, 2.4)}`) : ''}`,
  bottom: foot(v, v.none ? ['frback', 'OK'] : ['frjoin', 'I’m in'], null, [['frhow', 'How it works'], ['frno', 'No thanks']]) });

// ---------- the page for the two of you ----------
// Seven days, Monday to Sunday. Mine of today and yesterday can be tapped. 👏 = clapped for.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dots = (days, cls, v, mine) => `<div class="d7">${[...days].map((d, k) => { const on = d === '1', c = `${on ? cls : ''}${k === v.m.k ? ' td' : ''}${mine && v.fix.includes(k) && !on && k !== v.m.k ? ' ask' : ''}${on && mine && v.fresh === k ? ' new' : ''}`, clap = (mine ? v.claps.me : v.claps.him).includes(k) && on ? '<em>👏</em>' : '';
  return mine && v.fix.includes(k) ? tap('dy', 'frday', `<i class="${c}">${clap}</i>`, { k }, { 'aria-label': `${DAYS[k]}, ${on ? 'done' : 'not done'}`, 'aria-pressed': String(on) }) : `<i class="${c}">${clap}</i>`; }).join('')}</div>`;
const week7 = v => `<div class="wkg"><span>You</span>${dots(v.m.me.days, 'y', v, true)}<span>${esc(v.m.name)}</span>${dots(v.m.him.days, 's', v, false)}<i></i><div class="days7" aria-hidden="true">${[...'MTWTFSS'].map((d, k) => `<span${k === v.m.k ? ' class="on"' : ''}>${d}</span>`).join('')}</div></div>`;
const codeRow = v => `<div class="cdr"><span>On iPhone they type this code</span><b>${codeText(v.code)}</b>${tap('pen', 'frcopy', 'Copy')}</div>`;
const owed = (o, again) => { const all = o.times > 1 ? `${o.times === 2 ? 'Both' : `All ${o.times}`} settled?` : 'Settled?'; return `<div class="stake owe"><span class="cup">${o.e}</span><span><small>${esc(again ? all : o.who)}</small><b>${esc(o.what)}</b></span>${o.wait ? '' : o.mine ? tap('got', 'frgot', again ? 'Tap again' : 'Settled?', null, again ? { 'aria-label': `${all} Tap again` } : {}) : '<small class="by">They tick it off</small>'}</div>`; };
const card = v => { const { m } = v; return `<div class="bc"><div class="bc-h"${m.kind === 'off' ? '' : ' data-act="frfixed"'}><div class="ic">${habitIcon(m.habit)}</div><div><b>${esc(m.habit)}</b><span>${esc(m.over ? only(m.goal) : m.each)}</span></div></div>
  ${m.kind === 'open' ? codeRow(v) : m.kind === 'off' ? '' : week7(v)}${m.owed ? owed(m.owed, v.again === 'frgot') : m.kind !== 'off' ? `<div class="stake${m.stake ? '' : ' none'}" data-act="frfixed">${m.stake ? `<span class="cup">${m.stake.e}</span>` : ''}<b>${esc(m.stake?.line ?? 'Nothing at stake')}</b></div>` : ''}</div>`; };
const tabs = list => `<div class="tabs">${list.map(p => tap(`tb${p.on ? ' on' : ''}`, 'frtab', headFace(p), { id: p.id }, { 'aria-label': p.name || 'Invite', 'aria-pressed': String(!!p.on) })).join('')}</div>`;
ui.pair = v => { const { m } = v, ring = m.counts, name = m.kind === 'open' ? 'Waiting' : m.name;
  const score = ring ? `<div class="sc" role="img" aria-label="You ${m.me.n}, ${esc(m.name)} ${m.him.n}"><b>${m.me.n}</b><i></i><b>${m.him.n}</b></div>` : '<div class="sc"><i></i></div>';
  return page({ cls: 'duel', look: { proud: GLAD, smug: GLAD, worried: WARM }[m.me.f] ?? DUSK, mid: v.tabs.length > 1 ? tabs(v.tabs) : '', right: m.kind === 'off' ? '' : `<div class="rt">${ib('frdots', 'More', 'dots', 3)}</div>`,
    body: `<div class="vs2">${pal({ ...m.me, ring }, 'me', 'You', m.goal)}${score}${pal({ ...m.him, ring }, 'him', name, m.goal)}</div>${title(m.title, m.line)}${GAP}${card(v)}`,
    bottom: foot(v, m.main, m.side, v.links) }); };

// ---------- Monday: who won ----------
const CONF = ['#4CC99A', '#F2BE3A', '#C3B1FF', '#F7A04F', '#5AB8F0', '#E064A8'];
const confetti = () => `<div class="cf" aria-hidden="true">${[...Array(30).keys()].map(k => k / 30 * 360).filter(d => !(d > 40 && d < 140)).map((d, k) => { const a = d * Math.PI / 180, r = 58 + (k % 3) * 6; return `<i style="left:${(50 + Math.cos(a) * r).toFixed(1)}%;top:${(50 + Math.sin(a) * r).toFixed(1)}%;background:${CONF[k % 6]};transform:rotate(${k * 37}deg)"></i>`; }).join('')}</div>`;
ui.week = v => { const { w } = v; return page({ cls: 'res', left: 'close', look: w.party ? GLAD : DUSK,
  body: `<div class="big">${w.party ? confetti() : ''}${pairFace(w.f)}</div><div class="fs"><span>You</span><b>${w.a}</b><i></i><b>${w.b}</b><span>${esc(w.name)}</span></div>${title(w.title, w.line)}<div class="cap">${esc(w.won) || '&nbsp;'}</div>`,
  bottom: foot(v, ['frweek', w.next]) }); };

// ---------- one question, one answer ----------
// Whoever invited is asked right after sending it, the friend right after joining: with an example, so it's clear what would come.
const FEW = 'One a day at most, 8 AM to 10 PM.';
ui.bell = v => page({ cls: 'ask', left: 'close',
  body: v.name ? `<div class="ping2"><span class="av">${marco(5, 0, 0)}</span><span><small>Marco<time>for example</time></small><b>${esc(v.name)} did it. Your move.</b></span></div>${GAP}${title(`News from ${v.name}?`, FEW)}`
    : `<div class="mk">${marco(5, 0, 0)}</div>${title('Invite sent.', 'Want to know when they’re in?')}<p class="fine">${FEW}</p>`,
  bottom: foot(v, ['frbell', 'Yes, tell me'], null, [['frnobell', 'Not now']]) });
ui.code = v => page({ cls: 'ask', left: 'close', form: 'frcode',
  body: `<div class="mk">${marco(5, 0, 0)}</div>${title('Got a code?', 'From a friend, or your backup.')}<input class="inp" name="code" maxlength="90" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="ABCD-1234" aria-label="Code" value="${esc(v.text)}">`,
  bottom: foot(v, ['submit', 'Next']) });
ui.moved = v => page({ cls: 'ask', left: 'close', body: `<div class="mk">${pairFace('zz')}</div>${title('It’s on your other phone.', 'Friends works on one phone at a time.')}`, bottom: foot(v, ['frtake', 'Use it here'], null, [['frback', 'Not now']]) });
ui.lost = v => page({ cls: 'ask', left: 'close', body: `<div class="mk">${pairFace('calm')}</div>${title(v.head, v.line)}`, bottom: foot(v, v.main, null, v.links ?? []) });
// How it works = the five slides, whoever asks.
ui.how = v => buddyHtml(v.at, false, v.at < BUDDY_N - 1 ? foot(v, ['frslide', 'Next', null, ' nx'], null, v.links) : foot(v, v.last, null, v.links));

// ---------- sheets ----------
// x = a way out at the top: on these the keyboard stands on the rest, or there is no Close.
const sheet = (head, body, form, x) => `<div class="shb" data-act="frback" role="button" aria-label="Close"></div>${form ? `<form class="sh" data-form="${form}">` : '<div class="sh">'}${x ? tap('shx', 'frback', svg(IC.close, 18), {}, { 'aria-label': 'Close' }) : ''}<h3>${esc(head)}</h3>${body}${form ? '</form>' : '</div>'}`;
const say = v => (v.status ? `<p class="fst" role="status">${esc(v.status)}</p>` : '');
const row = (act, text, sub = '', end = svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)'), on, cls = '') => tap('set ' + cls, act, `<span><b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${end}`, on);
const shut = (text = 'Close') => tap('lnk', 'frback', text);
export const SHEETS = new Set(['name', 'days', 'habits', 'own', 'counts', 'more', 'sees', 'stop', 'report', 'thanks', 'rules', 'me']);
ui.name = v => sheet('Your name', `<input class="inp" name="name" maxlength="14" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" dir="auto" placeholder="What your friend calls you" aria-label="Your name" value="${esc(v.name)}">
  ${v.first ? `<p class="sp">Your friend sees this, your Marco and the habit you share.</p><p class="ok18">I’m 18 or older and OK with the ${tap('pen', 'frrules', 'rules')}.</p>` : ''}${say(v)}<div class="acts">${big(['submit', v.button], v)}</div>`, 'frname', 1);
ui.days = v => sheet('How many days a week?', `<div class="n7">${[1, 2, 3, 4, 5, 6, 7].map(n => tap(`fc${n === v.goal ? ' on' : ''}`, 'frgoal', String(n), { v: n }, { 'aria-pressed': String(n === v.goal), 'aria-label': daysText(n) })).join('')}</div><p class="sp">The same for both of you.</p>`, null, 1);
ui.habits = v => sheet('Which habit?', `<div class="ch">${v.habits.map(h => tap(`fc${h.on ? ' on' : ''}`, 'frpick', esc(h.name), { id: h.id }, { 'aria-pressed': String(!!h.on) })).join('')}</div>${v.some || v.full ? `<p class="sp">${v.some ? SOME(v.some) : 'Six habits is the most'}.</p>` : ''}${shut()}`);
ui.own = v => sheet('Loser owes…', `<input class="inp" name="own" maxlength="24" autocomplete="off" autocapitalize="none" enterkeyhint="done" dir="auto" placeholder="dinner" aria-label="What the loser owes" value="${esc(v.text)}"><p class="sp">Something small. No money.</p>${say(v)}<div class="acts">${big(['submit', 'Play for this'], v)}</div>`, 'frown', 1);
ui.counts = v => sheet('Which one counts?', `${v.list.length ? `<div class="ch">${v.list.map(h => tap(`fc${h.on ? ' on' : ''}`, 'frcount', esc(h.add ? `${h.name} (new)` : h.name), { v: h.at }, { 'aria-pressed': String(!!h.on) })).join('')}</div><p class="sp">They only see “${esc(v.habit)}”.</p>` : `<p class="sp">${v.some ? `${SOME(v.some)}.<br>` : ''}None of yours fits, and six is the most.</p>`}${shut()}`);
const another = v => `${v.room ? row('frnew', 'Invite another friend', 'Or type a friend’s code') : ''}${row('frhow', 'How it works')}`;
ui.more = v => (v.open ? sheet('Your invite', another(v) + shut()) : v.left ? sheet(v.name, another(v) + row('frstop', 'Stop or report') + say(v) + shut()) : sheet(v.name, `${row('frsees', `What ${v.pal} sees`)}
  ${tap('set', 'frnews', `<span><b>News from ${esc(v.pal)}</b><small>${v.news ? 'One a day at most, 8 AM to 10 PM' : `Only in Marco. ${v.name.length > 9 ? 'They aren’t' : `${esc(v.name)} isn’t`} told`}</small></span><i class="tg${v.news ? ' on' : ''}"></i>`, { v: v.news ? 0 : 1 }, { role: 'switch', 'aria-checked': String(v.news) })}
  ${!v.paused ? row('frbreak', 'Take a break', `From ${v.from}. ${v.pals.join(' and ')} will see it.`, '') : v.begun ? row('frresume', 'End my break', '', '') : row('frresume', 'Cancel my break', 'It starts on Monday.', '')}
  ${another(v)}${row('frstop', 'Stop or report')}${say(v)}${shut()}`));
ui.sees = v => { const line = (ok, t) => `<div class="ln${ok ? ' ok' : ''}">${ok ? svg(IC.yes, 18, 2.6, '#7FDDB8') : svg('<path d="M17 7 7 17M7 7l10 10"/>', 18, 2.4, 'rgba(246,238,243,.5)')}<span>${esc(t)}</span></div>`;
  return sheet(`What ${v.pal} sees`, `<div class="lns">${line(1, 'Your name')}${line(1, v.own === v.habit ? `The days you do ${v.habit}, ${v.desk ? 'desk too' : 'as you tick it'}` : `The days you do ${v.own}, as ${v.habit}`)}${line(1, 'Your Marco. He sleeps when you’re away')}${line(1, `When you pause ${v.own}`)}${line(0, 'Your other habits and friends')}${line(0, 'To-dos, sleep, moods, chats')}${line(0, 'Anything from before')}</div><div class="two">${tap('lnk', 'frrules', 'Rules and privacy')}${shut()}</div>`); };
ui.stop = v => sheet(v.del ? `Delete ${v.habit}?` : `Stop with ${v.pal}?`, `<p class="sp">${v.lines.map(esc).join('<br>')}</p>${say(v)}<div class="acts">${big(['frback', v.del ? 'Keep it' : 'Keep going'], v)}${small(['frstopyes', v.del ? 'Delete' : 'Stop'], v)}</div>${v.del ? '' : tap('lnk', 'frreport', `Block or report ${esc(v.pal)}`)}`);
const BLOCK = v => (v.gives ? `${v.over || v.gives.includes(' and ') ? '' : 'It ends for good. '}You give up ${v.gives}.` : v.over ? `${v.name} isn’t told.` : `It ends for good. ${v.name} only sees that you stopped.`);
ui.report = v => sheet('What’s wrong?', `<p class="sp">Only the two who make Marco read it. Marco won’t tell ${esc(v.pal.replace(/\.$/, ''))}.</p>${[['mean', 'Mean or annoying'], ['nude', 'Sexual'], ['danger', 'Somebody’s in danger'], ['other', 'Something else']].map(([k, t]) => row('frwhy', t, '', undefined, { v: k })).join('')}${row('frblock', v.again === 'frblock' ? 'Tap again to block' : `Just block ${v.pal}`, BLOCK(v))}${say(v)}${shut()}`);
ui.thanks = v => { const lines = [v.mail && `Your number for this: ${v.ref}`, v.danger && 'In danger right now? Call emergency services.', v.gives && `If you block ${v.pal}, you give up ${v.gives}.`].filter(Boolean);
  return sheet('Thanks. We’ll look at it.', `${lines.length ? `<p class="sp">${lines.map(esc).join('<br>')}</p>` : ''}${say(v)}<div class="acts">${big(['frdone', 'Close'], {})}${small(['frblock', v.again === 'frblock' ? 'Tap again' : `Block ${v.pal}`], v)}</div>`); };
ui.rules = () => sheet('The rules', `<div class="lns">${['Be 18 or older.', 'Nothing cruel, nothing sexual.', 'Never for money. Marco takes none.', 'Report what’s wrong. We look at it.', 'Leave any time. Your habit stays yours.'].map(t => `<div class="ln ok">${svg(IC.yes, 18, 2.6, '#7FDDB8')}<span>${t}</span></div>`).join('')}</div><a class="set" href="privacy.html" target="_blank" rel="noopener"><span><b>Privacy</b><small>What’s kept, and for how long</small></span>${svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)')}</a>${shut()}`);
ui.me = v => sheet('Friends', `${row('frname', 'Your name', v.name)}${row('frrules', 'Rules and privacy')}<div class="set flat"><span><b>Support number</b><small>${v.mail ? `Write to ${esc(v.mail)} and add this` : 'Keep it, in case you lose this phone'}</small></span><b class="no">${esc(v.ref)}</b></div>
  ${say(v)}${tap('lnk red', 'frforget', v.sure ? 'Tap again to delete' : 'Delete me from Friends')}${shut()}`);
