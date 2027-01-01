// Friends, as the screens show it: a friend, the habits you two share, a score for each. Data in, HTML out: no DOM, no clock, no calls,
// nothing remembered (friends.js does all that). The look is design/solo/friends/flow2/final; the .du part at the end of solo.css.
//   ui.<page>(v)   -> a whole page, for page() in app.js.   SHEETS: the ones that come up from below, over the page they belong to.
//   v.status = one line under the button (an answer, or what went wrong), v.busy = a call is on its way.
// Buttons only name an action (data-act="fr..."); friends.js does it. Every word of another person goes through esc().
import { marco } from './face.js';
import { pairFace } from './friends-face.js';
import { named } from './rank-ui.js';
import { iconPath, iconOfKey } from './habit.js';
import { STAKE_KEYS, MOVIE, FEWER, MISS, stake, daysText, perWeek, only, stop, and, err, calls } from './friends-words.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const svg = (d, size = 20, width = 2.2, color = 'currentColor') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SPROUT = '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>';
export const habitIcon = (name, size = 22, own) => svg(iconOfKey(own) || iconPath(name) || SPROUT, size, 2.1);      // its colour comes from the circle: grey, or mint and purple once it's done. own = the one I picked for my habit
const attrs = o => Object.entries(o).map(([k, val]) => (val == null || val === false ? '' : ` ${k}="${val === true ? '' : esc(val)}"`)).join('');
const data = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, val]) => ['data-' + k, val]));
// One thing to tap. on = what the action needs (data-v, data-id ...), more = other attributes.
export const tap = (cls, act, html, on, more = {}) => `<button type="button" class="${cls}"${attrs({ 'data-act': act, ...data(on), ...more })}>${html}</button>`;

// ---------- faces ----------
const count = n => `<em class="ct">${n}</em>`;                  // new messages
const letterDot = name => `<em>${esc([...(name || '?')][0].toUpperCase())}</em>`;
// A small one with their letter, or with how many new messages there are: home's top right.
export const headFace = p => `${pairFace(p.f, 0, 0, p.look)}${p.n ? count(p.n) : letterDot(p.name)}`, badge = n => (n ? count(n) : '');
export const visitor = p => `<div class="vis" aria-hidden="true">${pairFace(p.f, 0, 0, p.look)}<b>${esc(p.name)}</b>${p.e ? `<i class="emo">${p.e}</i>` : badge(p.n)}</div>`;      // a friend's Marco beside mine. e = what he does, over his face: a nudge or a clap
// ... because they wrote: with their words, or only how many while Marco asks something himself. One thing to tap, all of it.
export const guest = p => `<div class="vis gst" data-act="frguest" data-id="${esc(p.id)}" role="button" aria-label="${esc(p.text && !p.asks ? `${p.name}: ${p.photo && p.text !== 'Photo' ? `Photo, ${p.text}` : p.text}` : `${p.name}, ${p.n} new`)}">${pairFace(p.f, 0, 0, p.look)}<b>${esc(p.name)}</b>${p.text && !p.asks ? `<span class="wrd${p.photo ? ' pic' : ''}" dir="auto">${p.photo ? `<u class="im">${p.src ? `<img src="${p.src}" alt="" decoding="sync">` : svg(IC.pic, 16, 1.9)}</u>` : ''}<i>${esc(p.text)}</i></span>` : ''}${count(p.n)}</div>`;
const SEAT = '<div class="nob"></div>';
// Without a face: an empty seat, for whoever is still to come.
const pal = (p, who, name, goal) => `<div class="pal ${who}${p.f === 'zz' ? ' zz' : ''}">${p.f ? pairFace(p.f, p.ring ? goal : 0, p.n, p.look) : SEAT}${p.rank ? named(name, p.rank, who === 'me') : `<b>${esc(name) || '&nbsp;'}</b>`}</div>`;
const both = (me, him, name) => `<div class="vs2 twin">${pal(me, 'me', 'You')}${pal(him, 'him', name)}</div>`;

// ---------- the frame every page shares: bar, middle, one row of buttons, one quiet line. Same places everywhere ----------
export const IC = { back: '<path d="m15 18-6-6 6-6"/>', close: '<path d="M18 6 6 18M6 6l12 12"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', go: '<path d="m9 18 6-6-6-6"/>', yes: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', friend1: '<circle cx="9.5" cy="8" r="3.8"/><path d="M2.5 20c.4-3.9 3.200-6.200 7-6.200s6.600 2.300 7 6.200"/><path d="M19 7.500v6M16 10.500h6"/>', group1: '<circle cx="12" cy="8.500" r="3.400"/><path d="M5.800 20c.4-3.500 2.800-5.600 6.200-5.600s5.800 2.100 6.200 5.600"/><path d="M5.600 11.800a2.700 2.700 0 1 1 1-5.200M1.500 17.500c.2-1.900 1.200-3.200 2.900-3.700M18.400 11.800a2.700 2.700 0 1 0-1-5.200M22.500 17.500c-.2-1.900-1.200-3.200-2.900-3.700"/>',
  cam: '<path d="M14.5 4.5h-5L7.3 7.2H4.5a2 2 0 0 0-2 2v8.3a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2V9.2a2 2 0 0 0-2-2h-2.8z"/><circle cx="12" cy="13" r="3.4"/>', pic: '<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><circle cx="8.8" cy="9.2" r="1.9"/><path d="m20.5 15.5-4.2-4.2L6 20"/>' };
export const DUSK = '--mood:#3A3340;--top:#1B1419'; export const GLAD = '--mood:#2E6B57;--top:#1C2A23', WARM = '--mood:#6B5220;--top:#2A2214';      // behind him glows what his face says, as on home
export const ib = (act, label, icon, width) => tap('ib', act, svg(IC[icon], 20, width), {}, { 'aria-label': label });
const big = ([act, text, on, cls = ''], v) => (act === 'submit' ? `<button type="submit" class="go"${v.busy ? ' data-busy' : ''}>${esc(text)}</button>` : act ? tap('go' + cls, act, esc(text), on, { 'data-busy': !!v.busy }) : `<button type="button" class="go off" disabled>${esc(text)}</button>`);
const small = ([act, text, on], v) => (act ? tap(`lt${v?.busy && v.doing === act ? ' hot' : ''}`, act, esc(text), on, { 'data-busy': !!v?.busy }) : `<button type="button" class="lt off" disabled>${esc(text)}</button>`);
const link = ([act, text, on, cls = '']) => (act ? tap('lnk ' + cls, act, esc(text), on) : `<span>${esc(text)}</span>`);
export const foot = (v, main, side, links = []) => `${main ? `<div class="acts">${big(main, v)}${side ? small(side) : ''}</div>` : ''}<div class="quiet" role="status">${v.status ? `<span class="say">${esc(v.status)}</span>` : links.filter(Boolean).map(link).join('<i>·</i>') || '&nbsp;'}</div>`;
export const page = ({ cls = '', left = 'back', out = 'frback', mid = '', right = '', look = DUSK, body, bottom, form }) => `<div class="wash" style="${look}"></div>${form ? `<form class="bd du ${cls}" data-form="${form}">` : `<div class="bd du ${cls}">`}<div class="bd-top">${ib(out, left === 'back' ? 'Back' : 'Close', left)}${mid && `<b class="ttl">${esc(mid)}</b>`}${right}</div><div class="du-m">${body}</div><div class="bd-foot">${bottom}</div>${form ? '</form>' : '</div>'}`;
export const title = (t, s = '', role = '', cls = '') => { t = stop(t); return `<h2${attrs({ class: [cls, t.length > 28 && 'wr'].filter(Boolean).join(' ') || null })}>${esc(t)}</h2>${s ? `<p${role && ' role="status"'}>${esc(stop(s))}</p>` : ''}`; };
export const dots3 = `<div class="rt">${ib('frdots', 'More', 'dots', 3)}</div>`;
// Today's photos, under the big line: seen without opening the messages. A tap shows one large.
export const photos = (l, name = '') => (l?.length ? `<div class="phs">${l.map(q => { const who = q.me ? 'You' : q.name ?? name; return tap('ph1', 'frpic', `<span class="im">${q.src ? `<img src="${q.src}" alt="" decoding="sync" draggable="false">` : svg(IC.pic, 24, 1.8)}</span><b>${esc(who)}</b>`, { id: q.id }, { 'aria-label': q.me ? 'Your photo of today' : `${who}’s photo of today` }); }).join('')}</div>` : '');
export const GAP = '<i class="gp3"></i>';

export const ui = {};

// ---------- friends first: nobody yet, waiting, the invite itself. The two circles never move, only the words change ----------
ui.friends = v => page({ mid: v.head, right: v.menu ? dots3 : '', body: `${both({ f: 'calm', look: v.look?.me }, {}, v.seat)}${v.code && !v.status ? `<b class="cd">${esc(v.code)}</b><p>Hold to copy.</p>` : title(v.title, v.status || v.line, v.status)}`, bottom: foot({ ...v, status: '' }, v.main, null, v.links) });      // what just happened stands under the headline: Paste invite is always there
// Before the server has answered there is only Marco, and grey bars when that takes a moment.
ui.invite = v => page({ cls: 'inv', left: 'close', look: v.glad ? GLAD : DUSK, body: `${both({ f: v.glad ? 'proud' : 'calm', look: v.look?.me }, { f: v.seat ? '' : v.glad ? 'proud' : 'calm', look: v.look?.him }, v.name)}${v.title ? title(v.title, v.line) : '<h2><i class="sk"></i></h2><p><i class="sk"></i></p>'}`,
  bottom: v.main ? foot(v, v.main, null, v.links) : '' });

// ---------- all of them ----------
export const pts = (h, cls = 'pt', who = 'they') => `<b class="${cls}" aria-label="You ${h.me}, ${esc(who)} ${h.him}"><span${h.me < h.him ? ' class="lo"' : ''}>${h.me}</span><i> – </i><span${h.him < h.me ? ' class="lo"' : ''}>${h.him}</span></b>`;
// Somebody still to come: the card opens the page with the invite, the button sends it.
const SENT = '<span class="nob">' + svg('<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>', 22, 2) + '</span>';
const waitCard = (p, v) => `<div class="fcd"${attrs({ 'data-act': 'frwait', 'data-id': p.id, role: 'button', tabindex: 0 })}><span class="fc-h">${SENT}<span class="tx"><b>${esc(p.name)}</b><small>${esc(p.say)}</small></span>${tap('snd', 'frshare', esc(p.wait), { id: p.id }, { 'data-busy': !!v.busy })}</span></div>`;
// A friend: the face, the name, how many new messages. All of them look the same (2026-12-29, Ori). A tap opens the messages. Not a <button>: the badge in it is one of its own.
// The bubble says what the tap does; how many new messages there are stands in its place (Ori, 2026-12-31).
const BUB = `<i class="bub">${svg('<path d="M12 4.500c-4.700 0-8.500 3.100-8.500 7 0 2.200 1.200 4.100 3.100 5.400-.1 1.100-.5 2.100-1.200 3 1.700-.1 3.200-.7 4.400-1.700.7.1 1.400.2 2.200.2 4.700 0 8.500-3.100 8.500-6.900s-3.800-7-8.500-7z" fill="currentColor" stroke="none"/>', 16, 0)}</i>`;
const friendFace = p => `<div class="frd1${p.f === 'zz' ? ' zz' : ''}"${attrs({ 'data-act': 'frto', 'data-id': p.id, role: 'button', tabindex: 0, 'aria-label': p.n ? `${p.name}, ${p.n} new` : p.chat ? `Message ${p.name}` : p.name })}><span class="frf">${pairFace(p.f, 0, 0, p.look)}${p.n ? count(p.n) : p.chat ? BUB : ''}</span>${named(p.call, p.rank)}</div>`;
const faceRow = l => (l.length ? `<div class="frds${l.length > 4 ? ' many' : l.length > 3 ? ' four' : ''}">${l.map(friendFace).join('')}</div>` : '');
// A habit we do together, with one friend or several: everybody's goal as a bar, a check for whoever did it today. m: id, act, habit, icon, goal, right (when it ends or starts; hot = something to look at),
// n = new messages, people { name, me, done, today, off = the words instead of the bar }, note = a line under it. From card() in friends-words.js and friends-group.js.
const YES3 = svg(IC.yes, 14, 3.6, '#4CC99A'), GO3 = svg(IC.go, 16, 2.4, 'rgba(246,238,243,.5)');
const share1 = (p, goal) => `<span class="to1${p.me ? ' me' : ''}"><span class="ton"><b>${esc(p.name)}</b>${p.today ? `<i role="img" aria-label="did it today">${YES3}</i>` : ''}</span>${p.off ? `<small>${esc(p.off)}</small>` : `<span class="tob${goal > 5 ? ' far' : ''}" role="img" aria-label="${p.done} of ${goal}">${Array.from({ length: goal }, (_, i) => `<i${i < p.done ? ' class="on"' : ''}></i>`).join('')}</span>`}</span>`;
const together = m => tap(`toc${m.group ? ' grp' : ''}`, m.act, `<span class="toh"><i class="toi">${habitIcon(m.habit, 20, m.icon)}</i><b>${esc(m.habit)}</b>${m.n ? count(m.n) : ''}${m.right ? `<em${m.hot ? ' class="hot"' : ''}>${esc(m.right)}</em>` : ''}${GO3}</span>${m.people?.length ? `<span class="tos" style="--n:${Math.min(3, m.people.length)}">${m.people.map(p => share1(p, m.goal)).join('')}</span>` : ''}${m.note ? `<small class="tot">${esc(m.note)}</small>` : ''}`, { id: m.id });
// Nothing together yet: the way to the first habit.
const firstOne = p => tap('toc first', 'fradd', `<span class="toh"><i class="toi">${svg(IC.plus, 20, 2.2)}</i><b>Pick a habit with ${esc(p.name)}</b>${GO3}</span>`, { id: p.id });
// By name. A request: the name opens block and report, two buttons answer it. More than one of them are one card that opens their page.
const FIND = '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', NEXT = svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)'), calm = `<span class="av2">${pairFace('calm')}</span>`, head = (name, small = '') => `<span class="tx"><b>${esc(name)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span>`;
const reqCard = (r, v) => `<div class="fcd rq">${tap('fc-h', 'frwho', calm + head(r.name, 'Wants to be friends'), { id: r.id }, { 'aria-label': `${r.name} wants to be friends. Block or report` })}<div class="two2">${tap('', 'frrno', 'Not now', { id: r.id })}${tap('ok', 'frryes', 'Add', { id: r.id, v: r.id }, { 'data-busy': !!v.busy && v.why === r.id })}</div></div>`;
const reqCards = (l, v) => (l.length < 2 ? l.map(r => reqCard(r, v)).join('') : tap('fcd', 'frreqs', `<span class="fc-h">${calm}${head(`${l.length} friend requests`, and(l.length > 3 ? [l[0].name, l[1].name, `${l.length - 2} more`] : l.map(r => r.name)))}${NEXT}</span>`));
const sentCard = p => tap('fcd', 'frreq', `<span class="fc-h">${SENT}${head(p.name, 'Request sent')}${NEXT}</span>`, { id: p.id });
ui.reqs = v => page({ cls: 'fls', mid: 'Friend requests', body: v.reqs.length ? `<div class="fl">${v.reqs.map(r => reqCard(r, v)).join('')}</div>${v.status ? `<p class="cap" role="status">${esc(v.status)}</p>` : ''}` : '<p class="cap">No requests now.</p>', bottom: foot({ ...v, status: '' }, v.reqs.length ? null : ['frback', 'OK']) });
// The page with the field. While somebody types only what is under it changes (friends.js, draw).
const NOT = { look: ['Looking.'], gone: ['Not found.', 'Ask them for their exact name.'], mine: ['That’s you.'], net: ['No connection.', '', 1] };
export const foundHtml = v => { const h = v.hit, n = v.at && !h && (NOT[v.at] ?? [err(v.at)]), say = v.status ? `<p class="cap">${esc(v.status)}</p>` : '';
  if (v.mine && !n && !h) return `<div class="myq"><span class="q" role="img" aria-label="QR code of your link">${v.mine.qr}</span><b>${esc(v.mine.name)}</b><i class="cd">${esc(v.mine.code)}</i></div>`;      // mine: until somebody is looked for
  return n ? `<p class="nf"><b>${esc(n[0])}</b>${esc(n[1] ?? '')}</p>${n[2] ? tap('pill', 'frfind', 'Try again') : ''}` : !h ? say : (h.friend ? tap('fcd', 'frto', `<span class="fc-h">${calm}${head(h.name, 'You’re friends')}${NEXT}</span>`, { id: h.friend })
    : `<div class="fcd"><span class="fc-h">${calm}${head(h.name, h.sent ? 'Request sent' : h.wants ? 'Wants to be friends' : '')}${h.sent ? '' : tap('snd', 'frget', 'Add', {}, { 'data-busy': !!v.busy, 'aria-label': `Add ${h.name}` })}</span></div>`) + say; };
export const addFoot = v => v.mine ? foot(v.at || v.hit ? {} : v, ['frmine', 'Share my link']) : foot({}, null, null, v.invite ? [['frinvite', 'Not on Marco? Send them the app']] : []);
ui.add = v => page({ cls: `fls fd${v.mine ? ' my' : ''}`, left: 'close', mid: 'Add a friend', right: v.mine ? dots3 : '', form: 'frfind', body: `<div class="fd-i"><button type="submit" aria-label="Search">${svg(FIND, 20)}</button><input name="who" maxlength="400" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" inputmode="search" enterkeyhint="search" dir="auto" placeholder="${v.mine ? 'Name or code' : 'Their name'}" aria-label="${v.mine ? 'Their name in Marco, or their code' : 'Their name in Marco'}" value="${esc(v.text)}"></div><div class="fd-r" role="status">${foundHtml(v)}</div>`, bottom: addFoot(v) });
ui.mycode = v => sheet('My code', `${row('frrenew', v.sure ? 'Tap again to make a new one' : 'Make a new code', `${v.code} and its link stop working.`, '', null, 'red')}${say(v)}${shut()}`);
ui.findable = v => page({ cls: 'ask', left: 'close', body: `<div class="mk">${pairFace('calm')}</div>${title(`Friends can find you as ${v.name}`, 'They type it to add you.')}`, bottom: foot(v, ['frfindme', 'Turn on'], null, [['frnofind', 'Not now']]) });

// Both ways to do more together: two equal buttons, each with its picture (2026-12-29, Ori).
const duoBtn = (act, text, icon) => tap('d2', act, `${svg(IC[icon], 24, 2)}<b>${text}</b>`);
ui.list = v => { const call = calls([...v.pals, ...v.cards.flatMap(m => (m.people ?? []).filter(p => !p.me))].map(p => p.name)), as = m => (m.people ? { ...m, people: m.people.map(p => (p.me ? p : { ...p, name: call(p.name) })) } : m);
  const cards = v.cards.map(as).map(together).join('') + v.none.map(firstOne).join('');
  return page({ cls: 'fls frs', mid: 'Friends', body: `<div class="fl${v.cards.length + v.none.length + v.waits.length < 5 ? ' few' : ''}">${reqCards(v.reqs, v)}${faceRow(v.pals.map(p => ({ ...p, call: call(p.name) })))}${cards ? `${v.pals.length || v.reqs.length ? '<h3>Together</h3>' : ''}${cards}` : ''}${v.waits.map(p => (p.req ? sentCard(p) : waitCard(p, v))).join('')}</div>${v.status ? `<p class="cap" role="status">${esc(v.status)}</p>` : ''}`,
  bottom: v.two ? `<div class="duo2">${duoBtn('fradder', 'Add a friend', 'friend1')}${duoBtn('frgnew', 'Do a habit together', 'group1')}</div>` : foot({ ...v, status: '' }, v.main, null, v.links) }); };

// ---------- one friend, and the habits under them: only while messages are off; else a friend opens their messages ----------
const NAMES7 = 'MTWTFSS', days7 = k => `<div class="days7" aria-hidden="true">${[...NAMES7].map((d, i) => `<span${i === k ? ' class="on"' : ''}>${d}</span>`).join('')}</div>`;
const dotRow = (days, cls, k) => `<div class="d7">${[...days].map((d, i) => `<i class="${d === '1' ? cls : ''}${i === k ? ' td' : ''}"></i>`).join('')}</div>`;
const habitCard = (h, name, last) => { const in1 = `<span class="hc-h"><i class="ic${h.done ? ' me' : ''}">${habitIcon(h.name, 19, h.icon)}</i><span class="tx"><b${h.score && h.name.length > 11 ? ' class="wr"' : ''}>${esc(h.name)}</b>${h.line ? `<small${h.fresh ? ' class="new"' : ''}>${esc(h.line)}</small>` : ''}</span>${h.score ? pts(h, 'n pt', name) : ''}${svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)')}</span>${h.rows ? `<div class="wkg" aria-hidden="true"><span>You</span>${dotRow(h.rows[0], 'y', h.k)}<span>${esc(name)}</span>${dotRow(h.rows[1], 's', h.k)}${last ? `<i></i>${days7(h.k)}` : ''}</div>` : ''}`;
  return tap('hcd', h.act, in1, { id: h.id }); };
// The bar of the chat, on the page of a habit with a friend and on a group's (Ori, 2026-12-31: "I thought it should be here"): the camera, and one tap that opens the messages, ready to write. n = new ones: then the newest stands in it. Where it says what
// is wrong is the place where the chat does.
const to = name => `Message ${name.replace(/\.$/, '')}`; export const bar = (v, { cam, n, say, who = v.name }) => `<div class="fb-s" role="status">${esc(v.status)}</div><div class="fb">${cam ? tap('fb-c', 'frcam', svg(IC.cam, 21, 1.9), {}, { 'aria-label': 'Send a photo' }) : ''}${tap('fb-t', 'frtalk', n ? `<b>${esc(who)}</b><span class="msg" dir="auto">${esc(say)}</span><i></i>` : `<span>${esc(hint(v.name))}…</span>`, {}, { 'aria-label': n ? `${n} new. ${who}: ${say}` : to(v.name) })}</div>`;
export const hint = name => ((name.length > 10 && innerWidth < 350) || (name.length > 14 && innerWidth < 390) ? 'Message' : to(name));      // a long name beside the plus on the smallest phone
ui.friend = v => { const last = v.cards.findLast(h => h.rows);
  return page({ cls: `fp n${Math.min(3, v.cards.length)}${v.cards.length > 3 ? ' many' : v.cards.length ? '' : ' none'}`, look: v.glad || ['proud', 'smug'].includes(v.f.me) ? GLAD : v.f.me === 'worried' ? WARM : DUSK, right: dots3,
    body: `${both({ f: v.f.me, look: v.look?.me, rank: v.ranks?.me }, { f: v.f.him, look: v.look?.him, rank: v.ranks?.him }, v.name)}${title(v.title, v.line, '', v.owes ? 'ow' : '')}${v.act ? tap('pill' + (v.act[0] ? '' : ' off'), v.act[0] ?? 'none', esc(v.act[1]), v.act[2], v.act[0] ? {} : { disabled: true }) : ''}${v.cards.length ? `${v.plus ? GAP : '<i class="gp4"></i>'}<div class="hl">${v.plus ? `<div class="hl-h"><h3>Habits</h3>${ib('fradd', 'Another habit', 'plus')}</div>` : ''}${v.cards.map(h => habitCard(h, v.name, h === last)).join('')}</div>` : ''}`,
    bottom: foot(v, v.main, null, []) }); };

// ---------- a habit with a friend: asking, and being asked ----------
export const chips = (label, list, cls = '') => `<div class="pk"><h3>${label}</h3><div class="ch${cls}">${list.map(([text, on, act, more]) => tap(`fc${on ? ' on' : ''}`, act, esc(text), more, on == null ? {} : { 'aria-pressed': String(!!on) })).join('')}</div></div>`;
// What they play for, as the sheet lists it: [words, chosen, action, data]. Own words come first, and stand there once they are written.
const stakes = p => { const own = /^own:/.test(p ?? '') && p !== MOVIE; return [[own ? p.slice(4) : '+ Your own', own, 'frown'], ...[...STAKE_KEYS, MOVIE].map(k => [stake(k).name, p === k, 'frstake', { v: k }]), ['Nothing', !p, 'frstake', { v: '' }]]; };
const SOME = (k, short) => `${k.map((w, i) => `“${i ? w : w[0].toUpperCase() + w.slice(1)}”`).join(' and ')}${short && k.length > 1 ? '' : ' habits'} can’t be shared`;       // when there are some: "No sugar", "In bed by 11"
// The day it starts, in a row that opens the sheet. In the middle of a week the score waits for the Monday: said right there.
const startsAt = v => `<span>Starts${v.score ? `<small>Score from ${esc(v.score)}</small>` : ''}</span>`;
// May the others ask friends of theirs into it later? On, unless I switch it off here. v.inv = undefined: a server that knows nothing of it.
export const invites = v => (v.inv === undefined ? '' : tap('rw go3 inv1', 'frinvites', `<span>Friends can invite others</span><i class="tg${v.inv ? ' on' : ''}"></i>`, {}, { role: 'switch', 'aria-checked': String(v.inv) }));
ui.habit = v => page({ cls: 'ask5', left: 'close', mid: `${v.name.length > 10 ? 'Habit' : 'A habit'} with ${v.name}`,
  body: `${chips(`Habit${v.room ? '' : '<small>Six habits is the most.</small>'}`, [...(v.room ? [['+ New habit', null, 'frnew']] : []), ...v.habits.map(h => [h.name, h.on, 'frpick', { id: h.id }]), ['More', null, 'frhabits']], ' two')}
    <div class="pk pr2">${tap('rw go3', 'frdays', `<span>Each of you</span><b>${perWeek(v.goal)}</b>${svg(IC.go, 16, 2.4)}`)}${v.start ? tap('rw go3', 'frstart', `${startsAt(v)}<b>${esc(v.start)}</b>${svg(IC.go, 16, 2.4)}`) : ''}${tap('rw go3 stk', 'frstakes', `<span>${FEWER}</span><b dir="auto">${esc(stake(v.prize)?.name ?? 'Nothing')}</b>${svg(IC.go, 16, 2.4)}`)}${invites(v)}</div>`,
  bottom: foot(v, v.habits.some(h => h.on) ? ['frask', `Ask ${v.name}`] : [null, `Ask ${v.name}`]) });
// Being asked: one Marco, theirs, who asked, and all of it as one list: what stands on the left is the question, on the right the answer
// (Ori, 2026-12-26: nothing left out, but simple). The bet is a switch. In = both of them, smiling, on the same page.
export const entry = (l, r, act, more) => act ? tap('ro', act, `<span>${l}</span>${r}`, {}, more) : `<div class="ro"><span>${l}</span>${r}</div>`;
ui.asked = v => { const s = !v.over && !v.none && stake(v.prize), k = v.counts;
  const list = v.over || v.none ? '' : `<div class="rows">${entry('Each of you', `<b>${perWeek(v.goal)}</b>`)}${tap('ro', 'frstart', `${startsAt(v)}<b class="go2">${esc(v.start)}</b>${svg(IC.go, 16, 2.4)}`)}${k ? entry(k.add ? 'New habit' : 'Your habit', `<b class="go2">${k.full ? 'Choose' : esc(k.name)}</b>${svg(IC.go, 16, 2.4)}`, 'frcounts') : ''}${s ? entry(esc(s.line), `<i class="tg${v.skip ? '' : ' on'}"></i>`, 'frskip', { role: 'switch', 'aria-checked': String(!v.skip) }) : ''}</div><p class="p2">You see each other’s days. Stop any time.</p>`;
  return page({ cls: v.in ? 'inv' : 'inv asks', left: 'close', look: v.in ? GLAD : DUSK,
    body: v.in ? `${both({ f: 'proud', look: v.look?.me }, { f: 'proud', look: v.look?.him }, v.name)}${title(v.title, v.line)}` : `<div class="one">${pairFace('calm')}</div>${title(v.title, v.line)}${list}`,
    bottom: foot(v, v.main, null, v.links) }); };

// ---------- a photo (pictures: camera/3-camera.png, 4-get-photo.png) ----------
// As wide as the button. Where that is too tall it gets narrower, so nothing is cut off (fitShot in app.js). w, h = its size, so the box is right before the picture is there.
const shot = (v, alt) => `<div class="snp" style="--r:${(v.w / v.h).toFixed(4)}">${v.src ? `<img src="${v.src}" alt="${esc(alt)}" decoding="sync" draggable="false">` : `<span class="im">${svg(IC.pic, 40, 1.5)}</span>`}</div>`;
ui.check = v => page({ cls: `snap${v.w > v.h ? ' wd' : ''}`, left: 'close', mid: 'Send a photo', body: `${shot(v, 'Your photo')}${v.for.length < 2 ? '' : `<h3 class="for">What is it for?</h3><div class="ch mid" role="group" aria-label="What is it for?">${v.for.map(h => tap(`fc${h.on ? ' on' : ''}`, 'frfor', esc(h.name), { id: h.id }, { 'aria-pressed': String(!!h.on) })).join('')}</div>`}`,
  bottom: foot(v, ['frsend', `Send to ${v.name}`], null, [['frshot', v.from === 'cam' ? 'Take another' : 'Choose another', { v: v.from }]]) });
ui.photo = v => page({ cls: `snap${v.w > v.h ? ' wd' : ''}`, left: 'close', mid: v.title, right: dots3, body: shot(v, v.me ? 'Your photo' : `${v.name}’s photo`),
  bottom: foot(v, !v.src ? (v.no === 'net' ? ['frseeagain', 'Try again'] : null) : v.out || (v.me && !v.clap) ? null : v.clap ? [null, v.me ? `👏 ${v.who || v.name} clapped` : '👏 Clapped'] : ['frclapmsg', '👏 Clap'], null, [['', v.out ? 'Not sent yet.' : 'Photos stay 7 days.']]) });

// ---------- the page for the two of you ----------
// Seven days, Monday to Sunday. Mine of today and yesterday can be tapped. 👏 = clapped for.
// The habit's own page: both weeks, the score, what's at stake.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// A day with a photo has a camera at the top right of its dot (Ori, 2026-12-30: done, and done with proof, at a glance); a tap shows it.
export const picDot = (id, c, who, k, in1 = '') => tap('dy', 'frpic', `<i class="${c} cam">${in1}<em class="ph">📸</em></i>`, { id }, { 'aria-label': `${DAYS[k]}, ${who === 'your' ? 'your' : `${who}’s`} photo` });
const dots = (days, cls, v, mine) => `<div class="d7">${[...days].map((d, k) => { const on = d === '1', c = `${on ? cls : ''}${k === v.m.k ? ' td' : ''}${mine && v.fix.includes(k) && !on && k !== v.m.k ? ' ask' : ''}${on && mine && v.fresh === k ? ' new' : ''}`, clap = (mine ? v.claps.me : v.claps.him).includes(k) && on ? '<em>👏</em>' : '';
  const pic = on && v.pics?.[(mine ? 'me' : 'him.') + k]; if (pic) return picDot(pic, c, mine ? 'your' : v.m.name, k, clap);
  return mine && v.fix.includes(k) ? tap('dy', 'frday', `<i class="${c}">${clap}</i>`, { k }, { 'aria-label': `${DAYS[k]}, ${on ? 'done' : 'not done'}`, 'aria-pressed': String(on) }) : `<i class="${c}">${clap}</i>`; }).join('')}</div>`;
// Asked and not answered: once a day he can be asked again. p.re: 1 = now, 2 = done today.
export const stillAsked = p => `<em class="re"><span>Asked</span>${p.re === 2 ? '<b>Asked again</b>' : p.re ? tap('rea', 'frreask', 'Ask again', { id: p.friend }, { 'aria-label': `Ask ${p.name} again` }) : ''}</em>`;
const week7 = v => `<div class="wkg"><i></i><div class="days7" aria-hidden="true">${[...'MTWTFSS'].map((d, k) => `<span${k === v.m.k ? ' class="on"' : ''}>${d}</span>`).join('')}</div><span>You</span>${dots(v.m.me.days, 'y', v, true)}<span>${esc(v.m.name)}</span>${dots(v.m.him.days, 's', v, false)}${(v.adding ?? []).map(p => `<span>${esc(p.name)}</span>${stillAsked(p)}`).join('')}</div>`;
export const owed = (o, again) => { const all = o.times > 1 ? `${o.times === 2 ? 'Both' : `All ${o.times}`} settled?` : 'Settled?'; return `<div class="stake owe"><span><small>${esc(again ? all : o.who)}</small><b>${esc(o.what)}</b></span>${o.wait ? '' : o.mine ? tap('got', 'frgot', again ? 'Tap again' : 'Settled?', null, again ? { 'aria-label': `${all} Tap again` } : {}) : '<small class="by">They tick it off</small>'}</div>`; };
// Two cards: the week, and what is owed (or what they play for, while nothing is).
const card = v => { const { m } = v; return `<div class="bc"><div class="bc-h"${m.kind === 'off' ? '' : ' data-act="frfixed"'}><b>${esc(m.habit)}</b><span>${esc(m.over ? only(m.goal) : perWeek(m.goal))}</span></div>${m.kind === 'off' || m.far ? '' : week7(v)}</div>
  ${m.owed ? owed(m.owed, v.again === 'frgot') : m.kind !== 'off' ? `<div class="stake" data-act="frfixed"><span>${FEWER}</span><b dir="auto">${esc(m.stake?.name ?? 'Nothing')}</b></div>` : ''}`; };
ui.pair = v => { const { m } = v, ring = m.counts, un = v.bar && !m.side && !v.status ? (v.links ?? []).find(l => l?.[1] === 'Undo') : null;      // over the message bar there is no room for a line of its own: Undo beside the button, where nothing else stands
  const score = ring ? `<div class="sc" role="img" aria-label="You ${m.me.n}, ${esc(m.name)} ${m.him.n}"><b>${m.me.n}</b><i></i><b>${m.him.n}</b></div>` : '<div class="sc"><i></i></div>';
  return page({ cls: `duel${v.bar ? ' gb' : ''}`, look: { proud: GLAD, smug: GLAD, worried: WARM }[m.me.f] ?? DUSK, right: m.kind === 'off' ? '' : dots3,
    body: `<div class="vs2">${pal({ ...m.me, ring }, 'me', 'You', m.goal)}${score}${pal({ ...m.him, ring }, 'him', m.name, m.goal)}</div>${title(m.title, m.line)}${photos(v.photos, m.name)}${GAP}${card(v)}`,
    bottom: foot(v, un && m.main?.[1] ? [m.main[0], m.main[1].replace(/^(👋 Nudge|👏 Clap|👏 Clapped) .+/u, '$1'), ...m.main.slice(2)] : m.main, un ?? m.side, un ? [] : v.links) + (v.bar ? bar({ name: v.bar.name, status: '' }, v.bar) : '') }); };

// ---------- Monday: who won ----------
const CONF = ['#4CC99A', '#F2BE3A', '#C3B1FF', '#F7A04F', '#5AB8F0', '#E064A8'];
const confetti = () => `<div class="cf" aria-hidden="true">${[...Array(30).keys()].map(k => k / 30 * 360).filter(d => !(d > 40 && d < 140)).map((d, k) => { const a = d * Math.PI / 180, r = 58 + (k % 3) * 6; return `<i style="left:${(50 + Math.cos(a) * r).toFixed(1)}%;top:${(50 + Math.sin(a) * r).toFixed(1)}%;background:${CONF[k % 6]};transform:rotate(${k * 37}deg)"></i>`; }).join('')}</div>`;
export const share = v => v.pic && ['frsharepic', 'Share', {}, 'lav'];      // there once the picture is ready
ui.week = v => { const { w } = v; return page({ cls: 'res', left: 'close', look: w.party ? GLAD : DUSK,
  body: `<div class="big">${w.party ? confetti() : ''}${pairFace(w.f, 0, 0, v.look?.me)}</div><div class="fs"><span>You</span><b>${w.a}</b><i></i><b>${w.b}</b><span>${esc(w.name)}</span></div>${title(w.title, w.line)}<div class="cap">${esc(w.won) || '&nbsp;'}</div>`,
  bottom: foot(v, ['frweek', w.next], null, [share(v)]) }); };

// ---------- one question, one answer ----------
// Asked once, right after the first habit with a friend: with an example, so it's clear what would come.
const FEW = 'A few a day at most, 8 AM to 10 PM.';
ui.bell = v => page({ cls: 'ask', left: 'close',
  body: `<div class="ping2"><span class="av">${marco(5, 0, 0)}</span><span><small>Marco<time>for example</time></small><b>${esc(v.name)} did it. Your move.</b></span></div>${GAP}${title(`News from ${v.name}?`, FEW)}`,
  bottom: foot(v, ['frbell', 'Yes, tell me'], null, [['frnobell', 'Not now']]) });
ui.moved = v => page({ cls: 'ask', left: 'close', out: 'frdone', body: `<div class="mk">${pairFace('zz')}</div>${title('It’s on your other phone.', 'Friends works on one phone at a time.')}`, bottom: foot(v, ['frtake', 'Use it here'], null, [['frdone', 'Not now']]) });
ui.lost = v => page({ cls: 'ask', left: 'close', body: `<div class="mk">${pairFace('calm')}</div>${title(v.head, v.line)}`, bottom: foot(v, v.main, null, v.links ?? []) });

// ---------- sheets ----------
// x = a way out at the top: on these the keyboard stands on the rest, or there is no Close.
export const sheet = (head, body, form, x) => `<div class="shb" data-act="frback" role="button" aria-label="Close"></div>${form ? `<form class="sh" data-form="${form}">` : '<div class="sh">'}${x ? tap('shx', 'frback', svg(IC.close, 18), {}, { 'aria-label': 'Close' }) : ''}<h3${head.length > (x ? 25 : 32) ? ' class="wr"' : ''}>${esc(head)}</h3>${body}${form ? '</form>' : '</div>'}`;
const SPIN = '<i class="spn" aria-hidden="true"></i>', hot = (v, act, why) => !!v.busy && v.doing === act && (why === undefined || v.why === why);      // hot = this is the one he tapped, and its answer is on its way
export const say = v => (v.status ? `<p class="fst" role="status">${esc(v.status)}</p>` : '');
export const row = (act, text, sub = '', end = svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)'), on, cls = '') => tap('set ' + cls, act, `<span><b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${end}`, on);
export const shut = (text = 'Close') => tap('lnk', 'frback', text);
export const SHEETS = new Set(['plus', 'update', 'mycode', 'name', 'days', 'stakes', 'habits', 'own', 'counts', 'starts', 'snap', 'paste', 'waits', 'askit', 'more', 'dots', 'sees', 'stop', 'remove', 'report', 'thanks', 'rules', 'me', 'msg', 'gadd']);
ui.name = v => sheet('Your name', `<input class="inp" name="name" maxlength="14" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" dir="auto" placeholder="What your friend calls you" aria-label="Your name" value="${esc(v.name)}">
  ${v.find ? tap('set', 'frfound', `<span><b>Friends can find you</b><small>They type this name to add you</small></span><i class="tg${v.found ? ' on' : ''}"></i>`, {}, { role: 'switch', 'aria-checked': String(!!v.found) }) : ''}${v.first ? `<p class="sp bal">Friends see it, your Marco and the habits you share.</p><div class="ok18">${tap('ck', 'fradult', `<i>${svg(IC.yes, 16, 3)}</i><span>I’m 18 or older and OK with the</span>`, {}, { role: 'checkbox', 'aria-checked': String(!!v.adult), 'aria-label': 'I’m 18 or older and OK with the rules' })}&nbsp;${tap('pen', 'frrules', 'rules')}.</div>` : ''}${say(v)}<div class="acts">${big(['submit', v.button], v)}</div>`, 'frname', 1);
ui.paste = v => sheet('Paste your invite', `<input class="inp" name="code" maxlength="400" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Paste or type it here." aria-label="Your invite" value="${esc(v.text)}">${say(v)}<div class="acts">${big(['submit', 'Next'], v)}</div>`, 'frcode', 1);
// Behind the dots while an invite waits, and behind the card of a habit nobody has said yes to.
ui.waits = v => v.who ? sheet(v.who, `<p class="sp">${v.over ? 'This request is over.' : 'Request sent.'}</p>${say(v)}${v.over ? '' : tap('lnk red', 'frcancel', v.sure ? 'Tap again to cancel it' : 'Cancel request')}${shut()}`) : sheet('Your invite', `<p class="sp">For one friend. ${esc(v.till)}</p>${say(v)}${tap('lnk red', 'frcancel', v.sure ? 'Tap again to cancel it' : 'Cancel invite')}${shut()}`);
ui.askit = v => sheet(v.no ? `Not now, says ${v.pal}` : `${v.habit} with ${v.pal}`, `${v.no ? '' : `<p class="sp">${esc(v.pal)} hasn’t answered yet.</p>`}${v.no && v.start ? `<div class="rows">${tap('ro', 'frstart', `${startsAt(v)}<b class="go2">${esc(v.start)}</b>${svg(IC.go, 16, 2.4)}`)}</div>` : ''}${say(v)}<div class="acts eq">${v.no ? `${big(['fragain', 'Ask again'], v)}${small(['frcancel', 'Never mind'], v)}` : `${big(v.re ? [null, 'Asked again'] : ['frreask', 'Ask again'], v)}${small(['frcancel', 'Take it back'], v)}`}</div>`, null, 1);
ui.days = v => sheet('How many days a week?', `<div class="n7">${[1, 2, 3, 4, 5, 6, 7].map(n => tap(`fc${n === v.goal ? ' on' : ''}`, 'frgoal', String(n), { v: n }, { 'aria-pressed': String(n === v.goal), 'aria-label': daysText(n) })).join('')}</div><p class="sp">The same for ${v.all ? 'all' : 'both'} of you.</p>`, null, 1);
ui.habits = v => sheet('Which habit?', `<div class="ch">${v.habits.map(h => tap(`fc${h.on ? ' on' : ''}`, 'frpick', esc(h.name), { id: h.id }, { 'aria-pressed': String(!!h.on) })).join('')}</div>${v.some || v.full ? `<p class="sp">${v.some ? SOME(v.some) : 'Six habits is the most'}.</p>` : ''}${shut()}`);
// In a group the sheet also says the rule: with more than two of them nobody could guess it.
const GROUPS = [['coffee', 'Coffee'], ['pizza', 'Pizza'], ['movie', 'Movie'], ['own', 'Your own'], ['', 'Nothing']];
const rule = v => sheet(MISS, `<p class="rule">Whoever misses treats everyone who made it. If two miss, they split it.</p><div class="opts" role="radiogroup" aria-label="${MISS}">${GROUPS.map(([k, t]) => { const own = k === 'own' && /^own:/.test(v.prize ?? ''), on = own || (v.prize ?? '') === k; return tap(`${on ? 'on' : ''}`, k === 'own' ? 'frown' : 'frstake', `<b dir="auto">${esc(own ? v.prize.slice(4) : t)}</b>${on ? svg(IC.yes, 20, 2.6) : ''}`, k === 'own' ? {} : { v: k }, { role: 'radio', 'aria-checked': String(on) }); }).join('')}</div>`, null, 1);
ui.stakes = v => v.group ? rule(v) : sheet(FEWER, `<div class="rows pickone" role="radiogroup">${stakes(v.prize).map(([t, on, act, d]) => tap(`ro op${on ? ' on' : act === 'frown' ? ' add' : ''}`, act, `<b dir="auto">${esc(t)}</b>${on ? svg(IC.yes, 20, 2.6) : ''}`, d, { role: 'radio', 'aria-checked': String(!!on) })).join('')}</div>`, null, 1);
// Full: the field takes no more letters, and says so (Ori, 2026-12-27). It is as long as the server lets it be.
const OWN = 36; export const ownSays = t => (String(t ?? '').length < OWN ? 'Anything you both like.' : 'That’s the longest it can be.');
ui.own = v => sheet(v.group ? MISS : FEWER, `<input class="inp" name="own" maxlength="${OWN}" autocomplete="off" autocapitalize="none" enterkeyhint="done" dir="auto" placeholder="dinner" aria-label="The treat, in your words" value="${esc(v.text)}"><p class="sp">${ownSays(v.text)}</p>${say(v)}<div class="acts">${big(['submit', 'Play for this'], v)}</div>`, 'frown', 1);
ui.counts = v => sheet('Which habit counts?', `${v.list.length ? `<div class="rows pickone" role="radiogroup">${v.list.map(h => tap(`ro op${h.on ? ' on' : ''}`, 'frcount', `<b>${esc(h.add ? `New habit: ${h.name}` : h.name)}</b>${h.on ? svg(IC.yes, 20, 2.6) : ''}`, { v: h.at }, { role: 'radio', 'aria-checked': String(!!h.on) })).join('')}</div><p class="sp">${v.pal ? `${esc(v.pal)} only sees` : 'They only see'} “${esc(v.habit)}”.</p>` : `<p class="sp">${v.some ? `${SOME(v.some)}.<br>` : ''}None of yours fits, and six is the most.</p>`}${shut()}`);
// Whoever says yes picks the day (Ori, 2026-12-26), and whoever asks can suggest one. Any day of the next four weeks: always five rows, Monday to Sunday, one tap
// picks it and closes. no = a day that can't be picked, tag = the small word over a number: Today, or where a new month begins.
// With a cloud function that only knows Mondays: those, as a list.
ui.starts = v => v.days ? sheet('When does it start?', `<div class="wks" role="radiogroup" aria-label="When does it start?">${[...NAMES7].map(d => `<em aria-hidden="true">${d}</em>`).join('')}${v.days.map((d, i) => { const at = i ? null : { style: `grid-column:${v.lead + 1}` }, in1 = `${d.tag ? `<small>${esc(d.tag)}</small>` : ''}<b>${d.n}</b>`; return d.no ? `<span${attrs({ ...at, class: 'dn' })}>${in1}</span>` : tap(d.on ? 'on' : '', 'frmonday', in1, { v: d.day }, { ...at, role: 'radio', 'aria-checked': String(!!d.on), 'aria-label': d.name }); }).join('')}</div>${shut()}`)
  : sheet('When does it start?', `<div class="rows pickone" role="radiogroup">${v.list.map(d => tap(`ro op${d.on ? ' on' : ''}`, 'frmonday', `<b>${esc(d.name)}</b>${d.on ? svg(IC.yes, 20, 2.6) : ''}`, { v: d.day }, { role: 'radio', 'aria-checked': String(!!d.on) })).join('')}</div><p class="sp">It always starts on a Monday.</p>${shut()}`);
ui.more = v => sheet(v.name, `${row('frsees', `What ${v.name} sees`)}
  ${tap('set', 'frnews', `<span><b>News from ${esc(v.name)}</b><small>${v.news ? 'A few a day at most, 8 AM to 10 PM' : `Only in Marco. ${v.name.length > 9 ? 'They aren’t' : `${esc(v.name)} isn’t`} told`}</small></span><i class="tg${v.news ? ' on' : ''}"></i>`, { v: v.news ? 0 : 1 }, { role: 'switch', 'aria-checked': String(v.news) })}
  ${v.plays ? pause(v, 'Take a break') : ''}
  ${v.room ? row('fradder', v.byName ? 'Add another friend' : 'Invite another friend') : ''}${row('frremove', `Remove or report ${v.name}`)}${say(v)}${shut()}`);
ui.sees = v => { const line = (ok, t) => `<div class="ln${ok ? ' ok' : ''}">${ok ? svg(IC.yes, 18, 2.6, '#7FDDB8') : svg('<path d="M17 7 7 17M7 7l10 10"/>', 18, 2.4, 'rgba(246,238,243,.5)')}<span>${esc(t)}</span></div>`;
  return sheet(`What ${v.pal} sees`, `<div class="lns">${line(1, 'Your name')}${v.habits.length ? `${v.habits.map(h => line(1, `The days you do ${h}${v.desk ? ', desk too' : ''}`)).join('')}${line(1, 'Your Marco, but only about that')}${line(1, 'When you take a break')}` : line(1, 'A habit, once you two share one')}${line(0, 'Your other habits and friends')}${line(0, 'To-dos, sleep, moods, chats')}${line(0, 'Anything from before')}</div><div class="two">${tap('lnk', 'frrules', 'Rules and privacy')}${shut()}</div>`); };
// What the plus beside the messages can do. Marco's own dumbbell stands for a habit.
export const EXTRA = { fradd: [iconPath('Gym'), 'Start a habit'], frcam: [IC.cam, 'Send a photo'] };
ui.plus = v => `<div class="shb" data-act="frback" aria-hidden="true"></div><div class="tk-mn" role="menu" tabindex="-1" aria-label="Start a habit or send a photo">${v.it.map(k => tap('', k, `${svg(EXTRA[k][0], 23, 1.9)}${EXTRA[k][1]}`, {}, { role: 'menuitem' })).join('')}</div>`;
// Where the photo comes from.
ui.snap = v => sheet('Send a photo', `<div class="rows cams">${[['cam', 'cam', 'Take a photo'], ['lib', 'pic', 'Choose from my photos']].map(([k, icon, t]) => tap('ro', 'frshot', `${svg(IC[icon], 24, 1.8)}<b>${t}</b>`, { v: k }, { 'data-busy': !!v.busy })).join('')}</div>${say(v)}`, null, 1);
// A message, held: what can be done with it.
ui.msg = v => sheet(`${v.me ? 'Your' : `${v.name}’s`} ${v.pic ? 'photo' : 'message'}`, `<p class="sp">${esc(v.when)}</p>${v.clap ? row('frclapmsg', '👏 Clap', '', '') : ''}${v.text ? row('frcopy', 'Copy', '', '') : ''}${v.none ? '' : v.me ? row('frunsay', v.out ? 'Delete' : 'Delete for both', '', '', null, 'red') : row('frtell', 'Report')}${say(v)}${shut()}`);
// The three dots of one habit: a break from only this one, or the end of it. A break is the same one as on a friend's page.
const pause = (v, take) => (!v.paused ? row('frbreak', take, `From ${v.from}. ${v.pals} will see it.`, '') : v.begun ? row('frresume', 'End my break', '', '') : row('frresume', 'Cancel my break', 'It starts on Monday.', ''));
// A friend more in a habit that runs, and the switch for the others, while it is off: only for whoever it belongs to, and never off again.
export const more = v => `${v.add ? row('fraddto', 'Add a friend') : ''}${v.opens ? row('fropen', v.again === 'fropen' ? 'Tap again to let them' : 'Friends can invite others', 'It stays on for good.', '<i class="tg"></i>') : ''}`;
// Who comes in: my friends who aren't in it yet. ask = a habit I do alone so far: that friend is asked on the page for two.
ui.gadd = v => sheet(`${v.ask ? 'Do' : 'Add to'} ${v.habit}${v.ask ? ' with' : ''}`, `<p class="sp">${v.list.length ? esc(v.line) : 'All your friends are in it.'}</p>${v.list.length ? `<div class="adl">${v.list.map(p => `<div class="ad1">${pairFace(p.f, 0, 0, p.look)}<b>${esc(p.name)}</b>${p.asked ? '<span>Invited</span>' : v.can ? tap('snd', 'frinv', v.ask ? 'Ask' : 'Invite', { id: p.id }, { 'aria-label': `${v.ask ? 'Ask' : 'Invite'} ${p.name}` }) : ''}</div>`).join('')}</div>` : ''}${say(v)}${v.fresh ? tap('lnk lav', 'fradder', 'Invite someone new') + '<p class="sp mid">First you two become friends in Marco.</p>' : shut()}`);
ui.dots = v => sheet(`${v.habit} with ${v.pal}`, `${more(v)}${v.rests ? pause(v, 'Pause habit') : ''}${row('frstop', 'Stop doing it together', 'You both keep the habit.', '', null, 'red')}${say(v)}${shut()}`);
ui.stop = v => sheet(v.del ? `Delete ${v.habit}?` : `Stop ${v.habit} with ${v.pal}?`, `<p class="sp">${v.lines.map(t => esc(stop(t))).join('<br>')}</p>${say(v)}<div class="acts">${big(['frback', v.del ? 'Keep it' : 'Keep going'], {})}${small(['frstopyes', v.del ? 'Delete' : 'Stop'], v)}</div>`);
ui.remove = v => sheet(`Remove ${v.pal}?`, `<p class="sp">${v.lines.map(t => esc(stop(t))).join('<br>')}</p>${say(v)}<div class="acts">${big(['frback', 'Keep'], {})}${small(['frremoveyes', 'Remove'], v)}</div>${tap('lnk', 'frreport', 'Block or report')}`);
const BLOCK = v => `${v.leaves ? `You leave ${v.leaves}. ` : ''}${blocks(v)}`, blocks = v => (v.gives ? `${v.over || v.gives.includes(' and ') ? '' : 'It ends for good. '}You give up ${v.gives}.` : v.over ? `${v.name} isn’t told.` : v.none ? `${v.name} isn’t told.` : `It ends for good. ${v.name} only sees that you stopped.`);
ui.report = v => sheet('What’s wrong?', `<p class="sp">Only the two who make Marco read it. Marco won’t tell ${esc(v.pal.replace(/\.$/, ''))}.</p>${[['mean', 'Mean or annoying'], ['nude', 'Sexual'], ['danger', 'Somebody’s in danger'], ['other', 'Something else']].map(([k, t]) => row('frwhy', t, '', hot(v, 'frwhy', k) ? SPIN : undefined, { v: k })).join('')}${row('frblock', hot(v, 'frblock') && v.again === 'frblock' ? 'Blocking…' : v.again === 'frblock' ? 'Tap again to block' : `Just block ${v.pal}`, BLOCK(v), hot(v, 'frblock') ? SPIN : undefined)}${say(v)}${shut()}`);
ui.update = v => sheet('Do a habit together', `<p class="sp">${esc(v.who)} ${v.many ? 'need' : 'needs'} the new Marco. Ask them to close it and open it again, twice.</p>${shut()}`);      // too few friends whose app knows groups
ui.thanks = v => { const lines = [v.mail && `Your number for this: ${v.ref}`, v.danger && 'In danger right now? Call emergency services.', v.gives && `If you block ${v.pal}, you give up ${v.gives}.`, v.leaves && `If you block ${v.pal}, you leave ${v.leaves}.`].filter(Boolean);
  return sheet('Thanks. We’ll look at it.', `${lines.length ? `<p class="sp">${lines.map(t => esc(stop(t))).join('<br>')}</p>` : ''}${say(v)}<div class="acts">${big(['frdone', 'Close'], {})}${small(['frblock', v.again === 'frblock' ? 'Tap again' : 'Block'], v)}</div>`); };
ui.rules = () => sheet('The rules', `<div class="lns">${['Be 18 or older.', 'Nothing cruel, nothing sexual.', 'Marco takes no money.', 'Report what’s wrong. We look at it.', 'Leave any time. Your habit stays yours.'].map(t => `<div class="ln ok">${svg(IC.yes, 18, 2.6, '#7FDDB8')}<span>${t}</span></div>`).join('')}</div><a class="set" href="privacy.html" target="_blank" rel="noopener"><span><b>Privacy</b><small>What’s kept, and for how long</small></span>${svg(IC.go, 18, 2.2, 'rgba(246,238,243,.5)')}</a>${shut()}`);
ui.me = v => sheet('Friends', `${row('frname', 'Your name', v.found ? `${v.name}. Friends can find you` : v.name)}${row('frrules', 'Rules and privacy')}<div class="set flat"><span><b>Support number</b><small>${v.mail ? `Write to ${esc(v.mail)} and add this` : 'Keep it, in case you lose this phone'}</small></span><b class="no">${esc(v.ref)}</b></div>
  ${say(v)}${tap('lnk red', 'frforget', hot(v, 'frforget') ? 'Deleting…' : v.sure ? 'Tap again to delete' : 'Delete me from Friends')}${shut()}`);
