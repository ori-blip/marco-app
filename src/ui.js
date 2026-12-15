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
  if (!snap.state) return 'Waiting for Marco to say hello...';
  if (snap.online) return snap.pending.length ? `Sending ${snap.pending.length} change${snap.pending.length > 1 ? 's' : ''} to Marco...` : '';
  return `Marco is offline (last seen ${ago(snap.seenAt || snap.stateAt)}). Changes will reach him when he's back.`;
}

// ---------- Screens ----------
export function loading(text = 'Waking Marco up...') {
  return `<div class="center soft">${esc(text)}</div>`;
}

export function pairScreen({ code = '', error = '', busy = false } = {}) {
  return `<div class="top"><h1>Marco</h1></div>
  <div class="orb">${orb(0)}</div>
  <div class="hero">Link this phone</div>
  <div class="sub soft">On marco.local, open Settings &rsaquo; Link a phone, then type the code here. Or ask someone already linked for a code.</div>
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

export function home(snap) {
  const st = snap.state;
  if (!st) return `<div class="top"><h1>Marco</h1><a href="#/settings" aria-label="Settings">${GEAR}</a></div>
    <div class="orb">${orb(0)}</div><div class="hero">Hi!</div><div class="sub soft">${esc(statusLine(snap))}</div>`;
  const mood = st.hero?.mood ?? 0;
  const pend = snap.pending;
  let h = `<div class="top"><h1>Marco</h1><a href="#/settings" aria-label="Settings">${GEAR}</a></div>
    <div class="orb">${orb(mood)}</div>
    <div class="hero">${esc(st.hero?.title)}</div>
    <div class="sub soft">${esc(st.hero?.sub)}${st.total > 1 ? ` &middot; ${st.done} of ${st.total} done` : ''}</div>`;
  const line = statusLine(snap);
  if (line) h += `<div class="status ${snap.online ? '' : 'off'}">${esc(line)}</div>`;
  for (const f of snap.failed.slice(-2)) h += `<div class="status off">Marco couldn't ${esc(f.kind)}: ${esc(f.result)}</div>`;
  h += `<div style="height:24px"></div>`;
  (st.habits || []).forEach((v, i) => {
    const acc = ACCENT[v.mood] ?? ACCENT[0];
    const dueToday = (v.week || []).some(([, s]) => s === 2);
    const sending = pend.some(c => c.kind === 'done' && c.args?.match === v.name);
    h += `<div class="row"><a href="#/edit/${i}" class="grow"><div class="name">${esc(v.name)}</div><div class="due soft">${esc(v.due)}</div><div class="week">`;
    for (const [L, s] of v.week || []) {
      const style = s === 1 ? `background:${acc}` : s === 2 ? `background:none;border:2px solid ${acc}` : '';
      h += `<div class="wd soft"><div class="dot" style="${style}"></div>${esc(L)}</div>`;
    }
    h += `</div></a><div class="right">`;
    if (dueToday) h += `<button class="check" data-done="${i}" ${sending ? 'disabled' : ''} style="border-color:${acc};color:${acc}">${sending ? '...' : 'Done'}</button>`;
    h += `<div class="num" style="color:${acc}">${v.streak}</div><div class="lbl soft">DAY<br>STREAK</div></div></div>`;
  });
  for (const c of pend.filter(c => c.kind === 'add')) {
    h += `<div class="row ghost"><div class="grow"><div class="name">${esc(c.args?.name)}</div><div class="due soft">Sending to Marco...</div></div></div>`;
  }
  h += `<a class="add soft" href="#/add">+ Add habit</a>`;
  return h;
}

export function habitForm(habit, index) {
  const edit = !!habit;
  const name = habit?.name ?? '', t = hhmm(habit?.deadline ?? 20 * 60), days = habit?.days ?? 0x7F;
  const L = 'MTWTFSS';
  let h = `${back}<h2>${edit ? 'Edit habit' : 'New habit'}</h2>
  <form id="habit" data-i="${edit ? index : -1}">
    <div class="card"><div class="lab">What</div><input id="n" name="n" required maxlength="30" autocomplete="off" placeholder="e.g. Read 10 pages" value="${esc(name)}">`;
  if (!edit) {
    h += `<div class="chips">` + ['Drink water', 'Walk 10 min', 'Stretch', 'Read 10 pages', 'Meditate 5 min']
      .map(c => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('') +
      `</div><div class="tip soft">Start tiny: something you could do on your worst day.</div>`;
  }
  h += `</div><div class="card"><div class="pair" style="margin:0"><span class="lab">Done by</span><input name="t" type="time" required value="${t}"></div></div>
    <div class="card"><div class="lab">Days</div><div class="days">`;
  for (let k = 0; k < 7; k++) {                     // Mon..Sun on screen; bit 0 = Sunday
    const bit = (k + 1) % 7;
    h += `<input type="checkbox" id="d${bit}" name="d${bit}" ${days & (1 << bit) ? 'checked' : ''}><label for="d${bit}">${L[k]}</label>`;
  }
  h += `</div></div><button>${edit ? 'Save' : 'Add habit'}</button></form>`;
  if (edit) h += `<button id="del" class="del">Delete habit</button>`;
  return h;
}

export function settings(snap, invite = null) {
  const s = snap.state?.screen ?? { bright: 70, bed: 23 * 60, wake: 7 * 60 };
  return `${back}<h2>Settings</h2>
  <div class="card"><div class="name">Screen</div>
    <div class="due soft">Marco dims when nobody's around and sleeps at night. Tap him to wake him.</div>
    <input id="b" type="range" min="10" max="100" value="${s.bright}" aria-label="Brightness">
    <div class="pair"><span>Bedtime</span><input id="s" type="time" value="${hhmm(s.bed)}"></div>
    <div class="pair"><span>Wakes up</span><input id="w" type="time" value="${hhmm(s.wake)}"></div>
  </div>
  <div class="card"><div class="name">Phones</div>
    <div class="due soft">Link another phone (like Eytan's) to this Marco.</div>
    ${invite ? `<div class="code big">${esc(invite)}</div><div class="due soft">On the other phone, open this app and enter the code (valid 10 minutes).</div>` : `<button id="inv">Get a code</button>`}
  </div>
  <div class="card"><div class="name">Marco</div>
    <div class="due soft">${snap.online ? 'Online' : 'Offline'} &middot; last seen ${esc(ago(snap.seenAt || snap.stateAt))}${snap.state?.v ? ` &middot; version ${snap.state.v}` : ''}</div>
    <div class="due soft" style="margin-top:8px">On the home Wi-Fi you can also use <b>marco.local</b>, even without internet.</div>
  </div>`;
}
