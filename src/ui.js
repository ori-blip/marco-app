// ui.js - the screens. Pure functions: data in, HTML out. No cloud calls here.
// The design team can replace this file (and style.css) without touching data.js.
//
// Look matches today's marco.local page (pet/net.cpp): dark, Marco is the hero.

export const ORB_LIGHT = ['#C4F5E1', '#FFF1B8', '#FFE6C6', '#FF9A8C', '#D45C98', '#C4F5E1'];
export const ORB_DARK  = ['#3FB58C', '#E8B22E', '#F3A04E', '#B9232B', '#4E0838', '#3FB58C'];
export const ACCENT    = ['#4CC99A', '#F2BE3A', '#F7A04F', '#FF6B5E', '#E064A8', '#4CC99A'];
const MOOD_DONE = 5, MOOD_DUE = 1, MOOD_30 = 2, MOOD_HOURS = 3, MOOD_OVERDUE = 4;

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Small Marco: the same shapes as the watch card and marco.local.
export function face(mood, scale = 1) {
  const I = '#3A2436';
  let s = `<svg width="${120 * scale}" height="${70 * scale}" viewBox="0 0 120 70" fill="none" stroke-linecap="round">`;
  if (mood === MOOD_DONE) s += `<path d="M28 34Q38 20 48 34M72 34Q82 20 92 34" stroke="${I}" stroke-width="5"/>`;
  else for (const x of [38, 82]) {
    s += `<ellipse cx="${x}" cy="30" rx="11" ry="15" fill="${I}"/><ellipse cx="${x + 3.5}" cy="24" rx="4.5" ry="5" fill="#fff"/><circle cx="${x - 4}" cy="36" r="2" fill="#fff"/>`;
  }
  const brow = { [MOOD_30]: 'M26 12L48 15M94 12L72 15', [MOOD_HOURS]: 'M24 8L50 16M96 8L70 16', [MOOD_OVERDUE]: 'M22 4L50 18M98 4L70 18' }[mood];
  if (brow) s += `<path d="${brow}" stroke="${I}" stroke-width="5"/>`;
  s += {
    [MOOD_DUE]: `<path d="M53 58H67" stroke="${I}" stroke-width="4"/>`,
    [MOOD_30]: `<path d="M52 60Q60 55 68 60" stroke="${I}" stroke-width="4"/>`,
    [MOOD_HOURS]: `<path d="M50 62Q60 53 70 62" stroke="${I}" stroke-width="4"/>`,
    [MOOD_OVERDUE]: `<ellipse cx="60" cy="58" rx="5" ry="3.5" fill="${I}"/>`,
  }[mood] ?? `<path d="M50 56Q55 63 60 56Q65 63 70 56" stroke="${I}" stroke-width="4"/>`;
  return s + '</svg>';
}

const GEAR = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.55)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;

const back = `<div class="top"><a href="#/" class="soft back">&lsaquo; Marco</a></div>`;
export const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function ago(iso) {
  if (!iso) return 'never';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

function statusLine(snap) {
  if (snap.queued) return `No internet · ${snap.queued} change${snap.queued > 1 ? 's' : ''} waiting`;
  if (!snap.state) return 'Waiting for Marco...';
  if (snap.online) return snap.pending.length ? 'Sending to Marco...' : '';
  return `Offline · seen ${ago(snap.seenAt || snap.stateAt)}`;
}

// ---------- Screens ----------
export function loading(text = 'Waking Marco up...') {
  return `<div class="center soft">${esc(text)}</div>`;
}

export function pairScreen({ code = '', error = '', busy = false } = {}) {
  return `<div class="top"><h1>Marco</h1></div>
  <div class="orb">${orb(0)}</div>
  <div class="hero">Link this phone</div>
  <div class="sub soft">Get a code on marco.local &rsaquo; Settings</div>
  <form id="pair" class="card">
    <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" value="${esc(code)}" class="code">
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <button ${busy ? 'disabled' : ''}>${busy ? 'Linking...' : 'Link'}</button>
  </form>`;
}

function orb(mood) {
  return `<div class="glow" style="background:radial-gradient(${ORB_DARK[mood]}55,transparent 68%)"></div>
    <div class="ball" style="background:linear-gradient(${ORB_LIGHT[mood]},${ORB_DARK[mood]})">${face(mood, 1.15)}</div>`;
}

// ---------- Home: Marco on top, one card per habit (2 per row). Tap a card = it opens in place. ----------
const CHECK = `<svg width="12" height="12" viewBox="0 0 14 14"><path d="M3 7.4l2.6 2.6L11 4.4" fill="none" stroke="#120B11" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ORDER = { due: 0, done: 1, off: 2, paused: 3 };

function ring(total, done, R, sw) {
  const S = 2 * (R + sw), C = 2 * Math.PI * R, n = Math.max(total, 1), gap = n > 1 ? 10 : 0, seg = C / n - gap;
  let g = '';
  for (let k = 0; k < n; k++) {
    const col = total && k < done ? '#3FB58C' : 'rgba(246,238,243,.14)';
    g += `<circle cx="${S / 2}" cy="${S / 2}" r="${R}" stroke="${col}" stroke-dasharray="${seg.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(k * C / n + gap / 2)).toFixed(1)}"/>`;
  }
  return `<svg class="ring" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><g transform="rotate(-90 ${S / 2} ${S / 2})" fill="none" stroke-width="${sw}" stroke-linecap="round">${g}</g></svg>`;
}
const streakText = c => `${c.streak}<span> ${c.streakUnit === 'week' ? (c.streak === 1 ? 'wk' : 'wks') : (c.streak === 1 ? 'day' : 'days')}</span>`;
const label = c => (c.emoji ? esc(c.emoji) + ' ' : '') + esc(c.name);
function whenText(c) {
  if (c.paused) return 'Paused';
  if (c.goal) return `${c.weekDone} of ${c.goal} this week`;
  if (c.today === 'off') return esc(c.schedule);
  return esc(c.due);
}
const weekBar = c => `<div class="wk">${c.week.map(d => `<i class="${d.state}"></i>`).join('')}</div>`;

// Days before the habit's first check-in are "before it existed", not missed.
function cleanDays(c) {
  const first = c.days.findIndex(d => d.state === 'done');
  return c.days.map((d, k) => (d.state === 'missed' && (first < 0 || k < first)) ? { ...d, state: 'off' } : d);
}

export function home(snap, view, openUid = null, mode = {}) {
  const { select = false, selected = new Set(), snack = null } = mode;
  const st = snap.state;
  const gear = `<a href="#/settings" class="gear" aria-label="Settings">${GEAR}</a>`;
  const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  let h = `<div class="top"><div><div class="kick soft">${esc(day)}</div><h1>Marco</h1></div>${gear}</div>`;
  if (!st) return h + `<div class="hero2" style="--tint:${ORB_DARK[0]}"><div class="face2">${ring(0, 0, 55, 4)}<div class="ball2" style="background:linear-gradient(${ORB_LIGHT[0]},${ORB_DARK[0]})">${face(0, .64)}</div></div>
    <div class="ht"><div class="title">Hi!</div><div class="when soft">${esc(statusLine(snap))}</div></div></div>`;

  const mood = st.hero?.mood ?? 0;
  const cards = [...view.habits].sort((a, b) => (ORDER[a.today] - ORDER[b.today]) || (a.deadline - b.deadline));
  const next = cards.find(c => c.today === 'due');
  const kick = mood === MOOD_DONE ? 'All done' : !next ? esc(st.hero?.title || '') : mood === MOOD_DUE ? 'Up next' : esc(st.hero?.title || 'Up next');
  const title = next ? label(next) : esc(st.hero?.title || '');
  const when = next ? esc(next.due) : esc(st.hero?.sub || '');
  h += `<div class="hero2" style="--tint:${ORB_DARK[mood]}">
    <div class="face2">${ring(view.total, view.done, 55, 4)}<div class="ball2" style="background:linear-gradient(${ORB_LIGHT[mood]},${ORB_DARK[mood]})"><i class="cl"></i><i class="cr"></i>${face(mood, .64)}</div></div>
    <div class="ht"><div class="kick2" style="color:${ACCENT[mood]}">${kick}</div><div class="title">${title}</div><div class="when soft">${when}</div>
    ${view.total ? `<div class="cnt soft">${view.done} of ${view.total} done</div>` : ''}</div></div>`;
  const line = statusLine(snap);
  if (line) h += `<div class="status ${snap.online ? '' : 'off'}">${esc(line)}</div>`;
  for (const f of snap.failed.slice(-2)) h += `<div class="status off">Marco: ${esc(f.result)}</div>`;

  h += select
    ? `<div class="sec"><h3>${selected.size ? `${selected.size} selected` : 'Select habits'}</h3><button class="lnk" data-sel-off>Cancel</button></div><div class="grid sel">`
    : `<div class="sec"><h3>Today</h3><span>${cards.length > 1 ? `<button class="lnk soft" data-sel-on>Select</button>` : ''}<a href="#/add" class="soft">+ Add habit</a></span></div><div class="grid">`;
  for (const c of cards) {
    const acc = ACCENT[c.mood] ?? ACCENT[0];
    const status = c.today === 'done' ? `<span class="ck done">${CHECK}</span>`
      : c.today === 'due' && !c.pending ? `<button class="ck due" data-done="${c.i}" aria-label="Mark done" style="border-color:${acc}"></button>`
      : c.today === 'due' ? `<span class="ck due" style="border-color:${acc}"></span>` : '';
    const on = selected.has(c.uid);
    const mark = select ? `<span class="ck pick${on ? ' on' : ''}">${on ? CHECK : ''}</span>` : status;
    h += `<div class="slot"><div class="swipe-bg">Delete</div><div class="hc ${c.today}${c.pending ? ' sending' : ''}${on ? ' picked' : ''}" ${select ? 'data-pick' : 'data-open'}="${c.uid}" style="--acc:${acc}">
      <div class="r1"><div class="nm">${label(c)}</div>${mark}</div>
      <div class="tm">${whenText(c)}</div>
      <div class="bot">${weekBar(c)}<div class="sk">${streakText(c)}</div></div></div></div>`;
  }
  if (!cards.length) h += `<a href="#/add" class="hc empty"><div class="nm">Add your first habit</div><div class="tm">Start tiny</div></a>`;
  h += `</div>`;

  if (select) h += `<div class="bar"><button class="btn2 red" data-sel-del ${selected.size ? '' : 'disabled'}>Delete${selected.size ? ` (${selected.size})` : ''}</button></div>`;
  else if (snack) h += `<div class="snack"><span>${esc(snack.text)}</span><button class="lnk" data-snack-undo>Undo</button></div>`;
  const o = !select && openUid != null && view.habits.find(c => c.uid === openUid);
  if (o) h += openCard(o);
  return h;
}

function openCard(c) {
  const acc = ACCENT[c.mood] ?? ACCENT[0];
  const days = cleanDays(c);
  const last = days[days.length - 1];
  const [yy, mm] = last.date.split('-').map(Number);
  const month = days.filter(d => +d.date.slice(5, 7) === mm);
  const counted = month.filter(d => d.state === 'done' || d.state === 'missed');
  const pct = counted.length ? Math.round(100 * month.filter(d => d.state === 'done').length / counted.length) : 0;
  const first = month[0];
  const lead = (first.weekday + 6) % 7;                         // Monday first
  const dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  let cal = 'MTWTFSS'.split('').map(L => `<b>${L}</b>`).join('') + '<i class="e"></i>'.repeat(lead + (+first.date.slice(8) - 1));
  for (const d of month) cal += `<i class="${d.state}"${d.state === 'pending' ? ` style="border-color:${acc}"` : ''}></i>`;
  for (let k = +last.date.slice(8) + 1; k <= dim; k++) cal += `<i class="future"></i>`;
  const monthName = new Date(Date.UTC(yy, mm - 1, 1)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  const action = c.pending ? `<div class="btn2 wait">Sending to Marco...</div>`
    : c.today === 'due' ? `<button class="btn2 main" data-done="${c.i}">Mark done</button>`
    : c.today === 'done' ? `<button class="btn2" data-undo="${c.i}">Undo today</button>` : '';
  return `<div class="dim" data-close></div><div class="open2" role="dialog">
    <div class="hd"><div><h4>${label(c)}</h4><div class="soft sub2">${esc(c.paused ? 'Paused' : c.schedule)} · ${esc(c.due)}</div></div><button class="x" data-close aria-label="Close">&#x2715;</button></div>
    <div class="stats2"><div><b>${c.streak}</b><span>Streak</span></div><div><b>${c.best}</b><span>Best</span></div><div><b>${pct}%</b><span>This month</span></div></div>
    <div class="mh">${esc(monthName)}</div><div class="cal2">${cal}</div>
    <div class="acts">${action}<a class="btn2" href="#/edit/${c.i}">Edit habit</a></div></div>`;
}

export const COLORS = ['#4CC99A', '#5AB8F0', '#8E7CF0', '#E064A8', '#F2BE3A', '#F7A04F', '#B9B2B7'];
const REMIND = [[-1, 'Off'], [0, 'At the time'], [15, '15 min before'], [30, '30 min before'], [60, '1 h before'], [120, '2 h before']];

export function habitForm(habit, index, look = {}, count = 0) {
  const edit = !!habit;
  const name = habit?.name ?? '', t = hhmm(habit?.deadline ?? 20 * 60), days = habit?.days ?? 0x7F, goal = habit?.goal ?? 0;
  const L = 'MTWTFSS';
  let h = `${back}<h2>${edit ? 'Edit habit' : 'New habit'}</h2>
  <form id="habit" data-i="${edit ? index : -1}">
    <div class="card"><div class="lab">What</div><input id="n" name="n" required maxlength="30" autocomplete="off" placeholder="e.g. Read 10 pages" value="${esc(name)}">`;
  if (!edit) {
    h += `<div class="chips">` + ['Drink water', 'Walk 10 min', 'Stretch', 'Read 10 pages', 'Meditate 5 min']
      .map(c => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('') +
      `</div><div class="tip soft">Start tiny.</div>`;
  }
  h += `</div><div class="card"><div class="pair" style="margin:0"><span class="lab">Done by</span><input name="t" type="time" required value="${t}"></div></div>
    <div class="card"><div class="lab">Days</div><div class="days">`;
  for (let k = 0; k < 7; k++) {                     // Mon..Sun on screen; bit 0 = Sunday
    const bit = (k + 1) % 7;
    h += `<input type="checkbox" id="d${bit}" name="d${bit}" ${days & (1 << bit) ? 'checked' : ''}><label for="d${bit}">${L[k]}</label>`;
  }
  h += `</div><div class="pair"><span class="lab">How often</span><select name="goal">` +
    [0, 1, 2, 3, 4, 5, 6].map(g => `<option value="${g}" ${g === goal ? 'selected' : ''}>${g ? `${g}× a week` : 'Every day picked'}</option>`).join('') +
    `</select></div></div>
    <div class="card"><div class="lab">Look</div><div class="pair"><span>Emoji</span><input name="emoji" maxlength="4" class="emoji" value="${esc(look.emoji ?? '')}" placeholder="🙂"></div>
    <div class="pair"><span>Reminder</span><select name="remind">` +
    REMIND.map(([v, l]) => `<option value="${v}" ${(look.remind ?? 30) === v ? 'selected' : ''}>${l}</option>`).join('') +
    `</select></div></div>
    <button>${edit ? 'Save' : 'Add habit'}</button></form>`;
  if (edit) {
    h += `<div class="card"><a href="#/history/${index}" class="pair"><span>History</span><span class="soft">&rsaquo;</span></a>
      <div class="pair"><span>Order</span><span><button type="button" class="mini" id="up" ${index ? '' : 'disabled'}>&uarr;</button><button type="button" class="mini" id="down" ${index < count - 1 ? '' : 'disabled'}>&darr;</button></span></div>
      <button type="button" id="pause" class="ghost">${habit.paused ? 'Resume habit' : 'Pause habit'}</button>
      <div class="tip soft">${habit.paused ? 'Paused · streak kept' : 'Going away? Pause keeps the streak'}</div></div>
      <button id="del" class="del">Delete habit</button>`;
  }
  return h;
}

// Calendar of the last weeks + numbers. days = sorted day numbers it was done.
export function historyScreen(habit, days, today, weeks = 10) {
  const done = new Set(days);
  const monday = today - ((((today % 7) + 7 + 3) % 7));                  // day 0 was a Thursday
  let h = `<div class="top"><a href="#/" class="soft back">&lsaquo; Marco</a></div><h2>${esc(habit.name)}</h2>
    <div class="card stats"><div><b>${habit.streak}</b><span class="soft">now</span></div><div><b>${habit.best ?? habit.streak}</b><span class="soft">best</span></div>
    <div><b>${days.filter(d => d > today - 30).length}</b><span class="soft">last 30 days</span></div></div><div class="card"><div class="cal">`;
  h += 'MTWTFSS'.split('').map(L => `<div class="soft">${L}</div>`).join('');
  for (let d = monday - (weeks - 1) * 7; d < monday + 7; d++) {
    const cls = d > today ? 'future' : done.has(d) ? 'on' : '';
    h += `<div class="c ${cls}" title="${new Date(d * 864e5).toISOString().slice(0, 10)}"></div>`;
  }
  return h + `</div></div>`;
}

export function settings(snap, invite = null, extra = {}) {
  const s = snap.state?.screen ?? { bright: 70, bed: 23 * 60, wake: 7 * 60 };
  const { push = 'off', phoneTz = '', backups = null, note = '' } = extra;
  const tz = snap.state?.tz || '';
  return `${back}<h2>Settings</h2>
  <div class="card"><div class="name">Screen</div>
    <div class="due soft">Dims when idle, sleeps at night</div>
    <input id="b" type="range" min="10" max="100" value="${s.bright}" aria-label="Brightness">
    <div class="pair"><span>Bedtime</span><input id="s" type="time" value="${hhmm(s.bed)}"></div>
    <div class="pair"><span>Wakes up</span><input id="w" type="time" value="${hhmm(s.wake)}"></div>
  </div>
  <div class="card"><div class="name">Phones</div>
    <div class="due soft">Link another phone</div>
    ${invite ? `<div class="code big">${esc(invite)}</div><div class="due soft">Enter it on the other phone · 10 min</div>` : `<button id="inv">Get a code</button>`}
  </div>
  <div class="card"><div class="name">Reminders</div>
    <div class="due soft">${push === 'unsupported' ? 'Add Marco to your home screen first' : push === 'on' ? 'On for this phone · set per habit' : 'Phone alerts when a habit is due'}</div>
    ${push === 'on' ? `<button id="push-test" class="ghost">Send a test</button><button id="push-off" class="ghost">Turn off</button>`
      : push === 'unsupported' ? '' : `<button id="push-on">Turn on</button>`}
  </div>
  <div class="card"><div class="name">Time zone</div>
    <div class="due soft">${esc(tz || 'Not set')}</div>
    ${phoneTz && phoneTz !== tz ? `<button id="tz" class="ghost">Use ${esc(phoneTz)}</button>` : ''}
  </div>
  <div class="card"><div class="name">Marco</div>
    <div class="due soft">${snap.online ? 'Online' : 'Offline'} &middot; seen ${esc(ago(snap.seenAt || snap.stateAt))}${snap.state?.v ? ` &middot; v${snap.state.v}` : ''}</div>
    <button id="update" class="ghost">Check for update</button>
    <div class="due soft">No internet? Use <b>marco.local</b></div>
  </div>
  <div class="card"><div class="name">Restore</div>
    <div class="due soft">Bring back habits and streaks from a daily backup</div>
    ${backups === null ? `<button id="backups" class="ghost">Show backups</button>`
      : backups.length ? backups.map((b, k) => `<div class="pair"><span>${esc(b.day)} · ${b.state.habits?.length ?? 0} habits</span><button class="mini" data-restore="${k}">Restore</button></div>`).join('')
      : `<div class="due soft">No backups yet</div>`}
  </div>
  ${note ? `<div class="status">${esc(note)}</div>` : ''}`;
}
