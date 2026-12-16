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

const back = `<div class="top"><a href="#/" data-back class="soft back">&lsaquo; Marco</a></div>`;
export const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function ago(iso) {
  if (!iso) return 'never';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

// What Marco answers to a change (pet/sync.cpp), in plain words. '' = a quiet success (nothing to show):
// "up to date", "not now" (moods show while busy), already done / already undone / already back.
const SILENT = ['up to date', 'not now', 'already there', 'not due today or already done', 'not due yesterday or already done',
  'not done today', 'not done yesterday'];
const DOING = { done: 'mark it done', undo: 'undo it', add: 'add the habit', edit: 'save the habit', delete: 'delete the habit',
  move: 'move the habit', pause: 'pause the habit', pause_all: 'turn on vacation', put: 'put it back', restore: 'restore the backup',
  tz: 'change the time zone', settings: 'save the settings', update: 'check for an update', demo: 'show the moods' };
export function failText(f) {
  const r = String(f?.result ?? ''), what = DOING[f?.kind] || 'do that';
  if (!r || r === 'ok' || SILENT.includes(r)) return '';
  if (r === 'habit not found') return "That habit isn't on Marco anymore";
  if (r === 'only today or yesterday') return 'Only today or yesterday can change';
  if (r === 'unknown') return 'Marco needs an update for that';
  return `Couldn't ${what}. Try again`;                     // could not add / save / move, bad args, nothing to restore…
}

function statusLine(snap) {
  if (snap.queued) return `No internet · ${snap.queued} change${snap.queued > 1 ? 's' : ''} waiting`;
  if (!snap.state) return 'Waiting for Marco...';
  if (snap.online) return snap.pending.length ? 'Sending to Marco...' : '';
  return `Offline · seen ${ago(snap.seenAt || snap.stateAt)}`;
}

// Quiet sync state by the gear. Changes show instantly, so the first 3 s say nothing,
// then a small pulsing dot; words only after 30 s, or when Marco or the phone is offline.
function syncMark(snap, waitMs) {
  // One short line by the gear (never wraps): a dim dot + "Offline · 7 min". The "· 7 min" part drops on very narrow phones.
  let words = '', tail = '';
  if (snap.queued) { words = 'No internet'; tail = `${snap.queued} waiting`; }
  else if (snap.state && !snap.online) { words = 'Offline'; tail = snap.pending.length ? 'will send' : agoShort(snap.seenAt || snap.stateAt); }
  else if (snap.pending.length && waitMs >= 30000) words = 'Sending…';
  if (words) return `<span class="sync words${snap.queued ? ' q' : ''}" role="status"><i></i>${esc(words)}${tail ? `<span class="tl">· ${esc(tail)}</span>` : ''}</span>`;
  const b = battery(snap);                              // offline wins the slot (a stale reading says nothing)
  if (b) return `<span class="sync words bat${b.low ? ' low' : ''}" role="status" aria-label="${batLabel(b)}">${b.pct}%${batGlyph(b)}</span>`;
  if (snap.pending.length && waitMs >= 3000) return `<span class="sync dot" role="status" aria-label="Sending to Marco"></span>`;
  return '';
}
// Marco's battery (design/battery/BATTERY_SPEC.md, option A): a small glyph + %, only when he's on battery or charging.
const BOLT = 'M13.5 1.5 5 13.2h6.2L10 22.5l9-12.4h-6.4z', CORAL = '#FF6B5E';
export function batGlyph({ pct = 64, chg = false, low = false, w = 24, h = 12, sw = 1.5, ink = 'rgba(246,238,243,.75)', bg = '#120B11' } = {}) {
  const nub = Math.max(2, h * .17), W = w + nub + 1, r = h * .32, g = sw + 1.2, fc = low ? CORAL : ink;
  const fw = Math.max(low ? h * .28 : 0, (w - 2 * g) * Math.min(100, Math.max(0, pct)) / 100);
  let s = `<svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" style="display:block;overflow:visible" aria-hidden="true">`;
  s += `<rect x="${sw / 2}" y="${sw / 2}" width="${w - sw}" height="${h - sw}" rx="${r}" fill="none" stroke="${ink}" stroke-width="${sw}" opacity=".6"/>`;
  s += `<path d="M${w + 1} ${h * .33}h${nub * .5}a${nub * .5} ${nub * .5} 0 0 1 ${nub * .5} ${nub * .5}v${h * .34 - nub}a${nub * .5} ${nub * .5} 0 0 1 -${nub * .5} ${nub * .5}h-${nub * .5}z" fill="${ink}" opacity=".6"/>`;
  s += `<rect x="${g}" y="${g}" width="${fw.toFixed(1)}" height="${h - 2 * g}" rx="${Math.max(1, r - g * .6)}" fill="${fc}"/>`;
  if (chg) { const k = h * 1.25 / 24; s += `<path d="${BOLT}" transform="translate(${(w / 2 - 12 * k).toFixed(2)} ${(h / 2 - 12 * k).toFixed(2)}) scale(${k.toFixed(3)})" fill="${ink}" stroke="${bg}" stroke-width="${(2.2 / k).toFixed(2)}" paint-order="stroke" stroke-linejoin="round"/>`; }
  return s + '</svg>';
}
// null = nothing to show (no battery data, offline, or plugged in and full).
export function battery(snap, always = false) {
  const b = snap.state?.bat;
  if (!b || typeof b.pct !== 'number' || !snap.online) return null;
  const pct = Math.round(b.pct), chg = !!b.charging, full = b.usb && !chg;
  if (full && !always) return null;
  return { pct, chg, full, low: !chg && !full && pct <= (b.low ?? 20) };
}
const batLabel = b => `Marco's battery ${b.pct}%${b.chg ? ', charging' : ''}`;
function agoShort(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (!(s >= 0)) return '';
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}

// ---------- Screens ----------
export function loading(text = 'Waking Marco up...') {
  return `<div class="center soft">${esc(text)}</div>`;
}

// First start with no cloud: say so plainly, with one way out.
export function noCloud() {
  return `<div class="center soft nocl"><div>Can't reach the cloud</div><div class="nocl-s">Check your internet</div><button type="button" class="btn2" id="retry">Try again</button></div>`;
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

// ---------- Marco, drawn the way the device draws him (pet/face.cpp) ----------
// Device units: the face is a circle of radius 88 around (100,100). Eyes, cheeks and mouth use the device's numbers,
// so ball, ring and face are centred by construction. The progress ring sits around the ball at radius 102.
const CHEEK = ['#FF8FAE', '#FF9F80', '#FF8E72', '#B3122A', '#FF3E8E', '#FF8FAE'];
const STAGE = [0, 1, 2, 3, 4, 0];                        // app mood -> device stage (5 = done uses happy eyes)
// A rare nudge to find Marco's side button: only on a perfect day, only while he's been booped fewer than 5 times,
// and only every third day (fixed per day, so it never flickers between renders).
const boopHint = st => typeof st?.boops === 'number' && st.boops < 5 && (st.today ?? 0) % 3 === 0;
// Waiting for Ori's OK + the device face (2026-12-15): ON = mood 4 is 'Heartbroken', and tapping Marco opens his moods.
export const HEART_ON = true, TAP_MOODS = true;      // both OK'd by Ori (2026-12-15)
const VOICE = ['Marco is calm', 'Marco is waiting', 'Marco is restless', 'Marco is grumpy', HEART_ON ? 'Marco is heartbroken' : 'Marco misses you', 'Marco is proud'];
const FEAT = '#3A2436';
let uidSeq = 0;

export function marco(mood, total = 0, done = 0, { fresh = -1, close = false } = {}) {
  const id = 'm' + (++uidSeq), st = STAGE[mood] ?? 0, happy = mood === MOOD_DONE;
  const ln = (d, w) => `<path d="${d}" stroke="${FEAT}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const mx = x => 200 - x;
  const ry = [17, 17, 16, 15, 13][st], dx = st === 1 ? 5 : 0;
  const crx = st === 4 ? 20 : 15, cry = st === 4 ? 13 : 9;
  let f = '';
  // cheeks
  for (const x of [52, 148]) f += `<ellipse cx="${x}" cy="129" rx="${crx}" ry="${cry}" fill="${CHEEK[mood] ?? CHEEK[0]}" opacity=".7" filter="url(#${id}b)"/>`;
  // eyes
  if (happy) {
    f += ln('M62 108Q73 96 84 108', 4.6) + ln(`M${mx(62)} 108Q${mx(73)} 96 ${mx(84)} 108`, 4.6);
  } else {
    for (const cx of [73 + dx, 127 + dx]) {
      const lid = st === 1 || st === 4, heavy = st === 4;   // heartbroken: heavy lids, only the part below the lid shows
      const s = lid ? `<circle cx="${cx + 5}" cy="${106 + 6}" r="3.6" fill="#fff"/><circle cx="${cx - 4}" cy="${106 + 10}" r="1.6" fill="#fff" opacity=".8"/>`
        : `<ellipse cx="${cx + 4}" cy="${(106 - .42 * ry).toFixed(1)}" rx="5" ry="5.6" fill="#fff"/><circle cx="${cx - 4.5}" cy="${(106 + .42 * ry).toFixed(1)}" r="2.1" fill="#fff" opacity=".9"/>`;
      f += `<g class="eye"${lid ? ` clip-path="url(#${id}${heavy ? 'd' : 'l'})"` : ''}><ellipse cx="${cx}" cy="106" rx="12.5" ry="${ry}" fill="url(#${id}e)"/>${s}</g>`;
      if (heavy) f += ln(`M${cx - 13} 104Q${cx} 107 ${cx + 13} 104`, 3.8);
    }
    if (st === 4) f += `<ellipse class="tear" cx="${66 + dx}" cy="119" rx="3.2" ry="4.6" fill="#D4F1FF"/>`;   // one tear, left cheek, every 5.2 s
  }
  // brows + mouth
  f += [
    ln('M64 82Q73 77 82 81', 4.2) + ln(`M${mx(64)} 82Q${mx(73)} 77 ${mx(82)} 81`, 4.2) + ln('M88 126Q94 134 100 126Q106 134 112 126', 4.4),
    ln(`M${60 + dx} 105L${86 + dx} 105`, 3.5) + ln(`M${114 + dx} 105L${140 + dx} 105`, 3.5) + ln('M60 84L84 85', 4.5) + ln('M118 80Q130 70 142 76', 4.5) + ln('M94 132L106 132', 4.4),
    ln('M64 86L84 89', 4.4) + ln('M136 86L116 89', 4.4) + ln('M93 133Q100 129 107 133', 4.2),
    ln('M60 78L86 89', 5.2) + ln('M140 78L114 89', 5.2) + ln('M89 137Q100 129.5 111 137', 4),
    ln('M58 90Q72 86 86 72', 5.6) + ln('M142 90Q128 86 114 72', 5.6) + ln('M87 140Q100 130 113 140', 4.4),   // heartbroken: sad brows, frown
  ][st];
  // progress ring: one segment per habit; whole circle when everything is done
  const n = Math.max(total, 1), R = 102, C = 2 * Math.PI * R, gap = n > 1 && (done < total || close) ? 9 : 0, seg = C / n - gap + (gap ? 0 : .5);
  let ring = '';
  for (let k = 0; k < n; k++) {
    const on = total && k < done;
    ring += `<circle class="${k === fresh ? 'seg-new' : ''}" cx="100" cy="100" r="${R}" stroke="${on ? '#3FB58C' : 'rgba(246,238,243,.16)'}" stroke-dasharray="${seg.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(k * C / n + gap / 2)).toFixed(1)}" style="--seg:${seg.toFixed(1)}px;--c:${C.toFixed(1)}px" transform="rotate(-90 100 100)"/>`;
  }
  const L = ORB_LIGHT[mood], D = ORB_DARK[mood];
  return `<svg class="msvg" viewBox="-8 -8 216 216" aria-hidden="true"><defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L}"/><stop offset="1" stop-color="${D}"/></linearGradient>
    <radialGradient id="${id}h" cx=".34" cy=".26" r=".42"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}s" cx=".5" cy=".42" r=".62"><stop offset=".72" stop-color="#1E0A18" stop-opacity="0"/><stop offset="1" stop-color="#1E0A18" stop-opacity=".28"/></radialGradient>
    <linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A3E58"/><stop offset="1" stop-color="#1E1220"/></linearGradient>
    <filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <clipPath id="${id}c"><circle cx="100" cy="100" r="88"/></clipPath>
    <clipPath id="${id}l"><rect x="0" y="105" width="200" height="40"/></clipPath>
    <clipPath id="${id}d"><rect x="0" y="104.05" width="200" height="40"/></clipPath>
  </defs>
  <g fill="none" stroke-width="6" stroke-linecap="round" class="mring">${ring}${close ? `<circle class="ring-close" cx="100" cy="100" r="${R}" stroke="#3FB58C" stroke-width="7" stroke-dasharray="${C.toFixed(1)} ${C.toFixed(1)}" style="--c:${C.toFixed(1)}px" transform="rotate(-90 100 100)"/>` : ''}</g>
  <g class="mb"><circle cx="100" cy="100" r="88" fill="url(#${id}g)"/><g clip-path="url(#${id}c)">${f}
    <circle cx="100" cy="100" r="88" fill="url(#${id}s)"/><circle cx="100" cy="100" r="88" fill="url(#${id}h)"/></g></g></svg>`;
}

// ---------- Home (v4): Marco on top, one card per habit (2 per row). Tap a card = it opens in place. ----------
const CHECK = `<svg width="12" height="12" viewBox="0 0 14 14"><path d="M3 7.4l2.6 2.6L11 4.4" fill="none" stroke="#120B11" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Line icons (Lucide shapes, ISC licence), picked from the habit name. The emoji field wins when it is set.
const ICONS = {
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  gym: '<path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  stretch: '<circle cx="12" cy="5" r="1"/><path d="m9 20 3-6 3 6"/><path d="m6 8 6 2 6-2"/><path d="M12 10v4"/>',
  sprout: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  walk: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
};
const ICON_WORDS = [[/water|drink|hydrat/i, 'drop'], [/gym|workout|lift|exercis|train|push|weights?/i, 'gym'], [/read|book|study|learn/i, 'book'],
  [/stretch|yoga|mobility/i, 'stretch'], [/meditat|breath|calm|mindful|journal|gratitude/i, 'sprout'], [/walk|run|step|jog|bike|cycl/i, 'walk'],
  [/sleep|bed|nap/i, 'moon'], [/vitamin|pill|med(s|icine)?\b|supplement/i, 'pill']];
// Habit names: Marco keeps at most 38 bytes (UTF-8), so Hebrew and emoji names are cut by whole characters, never mid-letter.
export const NAME_BYTES = 38;
const enc = new TextEncoder();
export const nameBytes = t => enc.encode(t).length;
export function fitName(t) {
  t = String(t).replace(/[\u0000-\u001F\u007F\u2028\u2029]/g, '');       // no line breaks or control characters
  if (nameBytes(t) <= NAME_BYTES) return t;
  let out = '';
  for (const g of seg ? [...seg.segment(t)].map(x => x.segment) : [...t]) { if (nameBytes(out + g) > NAME_BYTES) break; out += g; }
  return out;
}
// The first character as a person sees it: "👨‍👩‍👧 Family" gives the whole family emoji, never half of one (break-it M6).
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
function initial(name) {
  const t = String(name || '').trim();
  if (!t) return '?';
  const g = seg ? seg.segment(t)[Symbol.iterator]().next().value.segment : [...t][0];
  return g.toUpperCase();
}
function habitIcon(c, col) {
  if (c.emoji) return `<span class="emo">${esc(c.emoji)}</span>`;
  const k = ICON_WORDS.find(([re]) => re.test(c.name))?.[1];
  if (!k) return `<span class="ini" style="color:${col}">${esc(initial(c.name))}</span>`;
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
}
// Status ring around the icon (Streaks-style): yellow ring = due, filled mint disc = done, grey = off/paused.
function statusRing(c, fill) {
  const C = (2 * Math.PI * 20.5).toFixed(1), acc = ACCENT[c.mood] ?? ACCENT[1];
  if (c.today === 'done') {
    return `<div class="sr done${fill ? ' fill' : ''}" style="--c:${C}"><svg viewBox="0 0 46 46"><circle class="disc" cx="23" cy="23" r="22" fill="#3FB58C"/>
      <circle class="arc" cx="23" cy="23" r="20.5" fill="none" stroke="#3FB58C" stroke-width="3" stroke-dasharray="${C}" transform="rotate(-90 23 23)"/></svg><span>${habitIcon(c, '#10251C')}</span></div>`;
  }
  const col = c.today === 'due' ? acc : 'rgba(246,238,243,.22)';
  return `<div class="sr ${c.today}"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20.5" fill="none" stroke="${col}" stroke-width="3"/></svg><span>${habitIcon(c, 'rgba(246,238,243,.9)')}</span></div>`;
}
const streakText = c => `<b>${c.streak}</b><span>${c.streakUnit === 'week' ? (c.streak === 1 ? 'wk' : 'wks') : (c.streak === 1 ? 'day' : 'days')}</span>`;
const label = c => (c.emoji ? esc(c.emoji) + ' ' : '') + esc(c.name);
function whenText(c) {
  if (c.paused) return 'Paused';
  if (c.goal) return `${c.weekDone} of ${c.goal} this week`;
  if (c.today === 'off') return esc(c.schedule);
  return esc(c.due);
}
const weekDots = c => {
  const todayIdx = c.week.findIndex(d => d.state === 'future') - 1;
  const t = todayIdx < 0 ? 6 : todayIdx;
  return `<div class="dots">${c.week.map((d, k) => `<span${k === t ? ' class="now"' : ''}><i class="${d.state}"></i><b>${'MTWTFSS'[k]}</b></span>`).join('')}</div>`;
};

// Days before the habit's first check-in are "before it existed", not missed.
function cleanDays(c) {
  const first = c.days.findIndex(d => d.state === 'done');
  return c.days.map((d, k) => (d.state === 'missed' && (first < 0 || k < first)) ? { ...d, state: 'off' } : d);
}

// Perfect days in a row, ending today: every habit done or not scheduled, at least one done.
function perfectRun(habits) {
  const live = habits.filter(c => !c.paused);
  if (!live.length) return 0;
  let run = 0;
  for (let k = 34; k >= 0; k--) {
    const st = live.map(c => cleanDays(c)[k].state);
    if (st.some(s => s === 'missed' || s === 'pending') || !st.includes('done')) break;
    run++;
  }
  return run;
}

// Status-bar colour: the page's top colour, so the bar and the page join without a seam.
export const BASE = '#120B11';
export function mixHex(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Phase-locked loop: re-renders don't restart the breathing.
const phase = ms => `--bd:-${((Date.now() % ms) / 1000).toFixed(2)}s`;

export function home(snap, view, openUid = null, mode = {}) {
  const { select = false, selected = new Set(), justDone = new Set(), fresh = -1, celebrate = false } = mode;
  const st = snap.state;
  const gear = `<a href="#/settings" class="ib" aria-label="Settings">${GEAR}</a>`;
  const mood = st ? (st.hero?.mood ?? 0) : 0;
  const calm = mood === 0 || mood === MOOD_DONE, wash = calm ? ORB_DARK[mood] : '#3A3340';   // waiting: neutral dusk, yellow stays on Marco, rings and times
  const top = mixHex(wash, BASE, .24);                     // the exact colour at y=0: app.js gives it to the phone's status bar
  let h = `<div class="wash" data-top="${top}" style="--mood:${wash};--top:${top}"></div><div class="top"><h1 class="serif">Marco</h1>${syncMark(snap, mode.waitMs ?? 0)}${gear}</div>`;
  const hero = (inner, cls = '') => `<div class="hero4 ${cls}" style="--tint:${wash}"><div class="bump"></div>
    <div class="mw${celebrate ? ' hop' : ''}"${TAP_MOODS && st ? ' data-moods role="button" tabindex="0" aria-label="See Marco\'s moods"' : ''}><div class="msh" style="${phase(4000)}"></div>${celebrate ? burst() : ''}<div class="mbox" style="${phase(4000)}">${marco(mood, view.total, view.done, { fresh: celebrate ? -1 : fresh, close: celebrate })}</div></div>
    <div class="ht4">${inner}</div></div>`;
  if (!st) return h + hero(`<h2 class="serif">Hi!</h2><div class="l3 soft">${esc(statusLine(snap))}</div>`);

  // Cards keep Ori's own order (press and hold to drag one, like phone apps); colour shows what is due.
  const cards = view.habits;
  const next = cards.filter(c => c.today === 'due').sort((a, b) => a.deadline - b.deadline)[0];
  const perfect = view.total > 0 && view.done >= view.total && !next;
  let inner;
  if (perfect) {
    const run = perfectRun(view.habits);
    inner = `<h2 class="serif">Perfect day</h2><div class="l2" style="color:#7FDDB8">${run > 1 ? `${run} in a row` : 'Every habit done'}</div><div class="l3 soft">${boopHint(st) ? "Press his button!" : VOICE[5]}</div>`;
  } else if (next) {
    inner = `<h2 class="serif">${label(next)}</h2><div class="l2" style="color:${ACCENT[mood]}">${esc(next.due)}</div><div class="l3 soft">${VOICE[mood] ?? ''}</div>`;
  } else {
    inner = `<h2 class="serif">${esc(st.hero?.title || 'Hi!')}</h2><div class="l3 soft">${esc(st.hero?.sub || VOICE[mood] || '')}</div>`;
  }
  h += hero(inner, perfect ? 'win' : '');
  // More than six habits: the page scrolls (the one exception), and the hero folds into this slim bar on the way.
  if (cards.length > 6) {
    const t = perfect ? 'Perfect day' : next ? label(next) : (st.hero?.title || 'Hi!');
    const sub = perfect ? '' : next ? `<span style="color:${ACCENT[mood]}">${esc(next.due)}</span>` : '';
    h += select   // Select mode: the folded bar keeps "N selected" and Cancel in reach
      ? `<div class="cbar" style="--top:${top}"><div class="cb-in"><div class="cb-t"><b>${selected.size ? `${selected.size} selected` : 'Select habits'}</b></div><button class="lnk" data-sel-off>Cancel</button></div></div>`
      : `<div class="cbar" aria-hidden="true" style="--top:${top}"><div class="cb-in"><div class="cb-orb"${TAP_MOODS ? ' data-moods' : ''} style="background:radial-gradient(circle at 35% 30%, ${ORB_LIGHT[mood]}, ${ORB_DARK[mood]} 75%)">${face(mood, .24)}</div><div class="cb-t"><b>${esc(t)}</b>${sub}</div>${gear}</div></div>`;
  }
  if (mode.err) h += `<div class="status off err1" role="status">${esc(mode.err)}</div>`;   // one quiet line, gone after 8 s

  const PLUS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
  const SEL = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>`;
  h += select
    ? `<div class="sec"><h3>${selected.size ? `${selected.size} selected` : 'Select habits'}</h3><button class="lnk" data-sel-off>Cancel</button></div><div class="grid sel">`
    : `<div class="sec"><h3>Today</h3><span class="acts2">${cards.length > 1 ? `<button class="ib s" data-sel-on aria-label="Select habits">${SEL}</button>` : ''}${cards.length ? `<a href="#/add" class="ib s" aria-label="Add habit">${PLUS}</a>` : ''}</span></div><div class="grid${perfect ? ' perfect' : next ? ' busy' : ''}">`;
  for (const c of cards) {
    const acc = ACCENT[c.mood] ?? ACCENT[0];
    const on = selected.has(c.uid);
    const ring = statusRing(c, justDone.has(c.uid));
    const tap = c.today === 'due' && !c.pending && !select ? `<button class="tapdone" data-done="${c.i}" aria-label="Mark ${esc(c.name)} done"></button>` : '';
    const mark = select ? `<span class="ck pick${on ? ' on' : ''}">${on ? CHECK : ''}</span>` : `<div class="sk">${streakText(c)}</div>`;
    h += `<div class="slot" data-i="${c.i}" data-u="${c.uid}"><button type="button" class="swipe-bg" data-swdel="${c.uid}" tabindex="-1">Delete</button><div class="hc ${c.today}${c.pending ? ' sending' : ''}${on ? ' picked' : ''}" ${select ? 'data-pick' : 'data-open'}="${c.uid}" style="--acc:${acc}">
      <div class="r1"><div class="srw">${ring}${tap}</div>${mark}</div>
      <div class="nm">${esc(c.name)}</div><div class="tm">${whenText(c)}</div>${weekDots(c)}</div></div>`;
  }
  if (!select && !cards.length) h += `<a href="#/add" class="addrow"><span class="pl">+</span>Add your first habit</a>`;
  h += `</div>`;

  if (select) h += `<div class="bar"><button class="btn2 red" data-sel-del ${selected.size ? '' : 'disabled'}>Delete${selected.size ? ` (${selected.size})` : ''}</button></div>`;
  const o = !select && openUid != null && view.habits.find(c => c.uid === openUid);
  if (o) h += sheet(o, mode.sheetStill);
  return h;
}

// Soft burst for the all-done moment: mint + off-white dots, no sparkles, no glow.
function burst() {
  let s = '<div class="burst" aria-hidden="true">';
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * 2 * Math.PI + (k % 2) * .17, r = 104 + (k % 3) * 22, z = 7 + (k % 3) * 2.5;
    s += `<i style="--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;--z:${z}px;background:${['#3FB58C', '#7FDDB8', '#C4F5E1'][k % 3]};animation-delay:${800 + (k % 3) * 50}ms"></i>`;
  }
  return s + '</div>';
}

// Motion that lives outside the HTML: Marco blinks every 2-6 s like the device (1 in 5 is a double blink).
let blinkTimer = null;
export function animate(root) {
  clearTimeout(blinkTimer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const blink = () => {
    const m = root.querySelector('.mbox');
    if (m && !m.closest('.hop')) {
      m.classList.add('blink');
      setTimeout(() => m.classList.remove('blink'), 200);
      if (Math.random() < .2) setTimeout(() => { m.classList.add('blink'); setTimeout(() => m.classList.remove('blink'), 200); }, 290);
    }
    blinkTimer = setTimeout(blink, 2000 + Math.random() * 4000);
  };
  blinkTimer = setTimeout(blink, 1500);
}

// The opened card sits in its own layer: app.js adds or removes it on top of Home without rebuilding Home.
export const sheet = (c, still = false) => `<div class="ov${still ? ' still' : ''}">${openCard(c)}</div>`;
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
  // Log yesterday (Ori, 2026-12-15): only yesterday's dot can be tapped (done <-> not done), with a soft ring.
  const yd = !c.paused && !(c.goal > 0) && days.length > 1 && ['done', 'missed'].includes(days[days.length - 2].state) ? days[days.length - 2] : null;
  for (const d of month) cal += d === yd
    ? `<i class="${d.state} yd" data-yday="${c.i}" data-on="${d.state === 'done' ? 0 : 1}" role="button" tabindex="0" aria-label="Yesterday: ${d.state === 'done' ? 'done. Tap to undo' : 'not done. Tap to mark done'}"></i>`
    : `<i class="${d.state}"${d.state === 'pending' ? ` style="border-color:${acc}"` : ''}></i>`;
  for (let k = +last.date.slice(8) + 1; k <= dim; k++) cal += `<i class="future"></i>`;
  const monthName = new Date(Date.UTC(yy, mm - 1, 1)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  // While Marco hasn't confirmed yet, the button already shows the new state, just quieter (no "Sending..." text).
  const wait = c.pending ? ' pend" aria-busy="true' : '';
  const action = c.today === 'due' ? `<button class="btn2 main${wait}" data-done="${c.i}">Mark done</button>`
    : c.today === 'done' ? `<button class="btn2${wait}" data-undo="${c.i}">Undo today</button>` : '';
  return `<div class="dim" data-close></div><div class="open2" role="dialog">
    <div class="hd"><div><h4>${label(c)}</h4><div class="soft sub2">${esc(c.paused ? 'Paused' : c.schedule)} · ${esc(c.due)}</div></div><button class="x" data-close aria-label="Close">&#x2715;</button></div>
    <div class="stats2"><div><b>${c.streak}</b><span>Streak</span></div><div><b>${c.best}</b><span>Best</span></div><div><b>${pct}%</b><span>This month</span></div></div>
    <div class="mh">${esc(monthName)}</div><div class="cal2">${cal}</div>${yd && yd.state === 'missed' && month.includes(yd) ? '<div class="ydh">Forgot yesterday? Tap it</div>' : ''}
    <div class="acts">${action}<a class="btn2" href="#/edit/${c.uid}">Edit habit</a></div></div>`;
}

export const COLORS = ['#4CC99A', '#5AB8F0', '#8E7CF0', '#E064A8', '#F2BE3A', '#F7A04F', '#B9B2B7'];
const REMIND = [[-1, 'Off'], [0, 'At the time'], [15, '15 min before'], [30, '30 min before'], [60, '1 h before'], [120, '2 h before']];

// Screens below Home share one compact look: a title bar, grouped rows (iOS-settings style), one main button.
// Rule (Ori, 2026-12-15): every page fits on one phone screen (~393x800) without scrolling.
const titleBar = t => `<div class="tb"><a href="#/" data-back class="ib tbk" aria-label="Back"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></a><h2 class="serif">${t}</h2></div>`;

// The habit's icon for the Edit / Add screen: picked from the name (or the saved emoji); a faint sprout while empty.
export function formIcon(name, emoji) {
  const n = (name || '').trim();
  if (!n && !emoji) return `<svg viewBox="0 0 24 24" fill="none" stroke="#F6EEF3" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS.sprout}</svg>`;
  return habitIcon({ name: n, emoji }, 'rgba(246,238,243,.85)');
}
export const ampm = m => { const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
// Our own time picker (Ori: no 24-hour clock; calm, iOS-alarm style). Big readout, four quick chips,
// three scroll wheels (hour · minutes in 5s · AM/PM), one Done. Used by Edit / Add habit and Settings' sleep times.
export const wheelMins = mi => { const l = Array.from({ length: 12 }, (_, k) => k * 5); if (!l.includes(mi)) { l.push(mi); l.sort((a, b) => a - b); } return l; };
export function timeSheet(m, title = 'Done by') {
  const quick = [['Morning', 8 * 60], ['Noon', 12 * 60], ['Evening', 18 * 60], ['Night', 21 * 60]];
  const col = (id, items) => `<div class="wh" id="${id}" tabindex="0">${items.map(([v, l]) => `<div class="wi" data-v="${v}">${l}</div>`).join('')}</div>`;
  return `<div class="tps"><div class="dim" data-tp-x></div><div class="tp tpw" role="dialog" aria-label="${esc(title)}">
    <div class="tp-t">${esc(title)}</div><b class="tp-now" id="tpNow">${ampm(m)}</b>
    <div class="tp-c">${quick.map(([l, v]) => `<button type="button" data-tq="${v}"${v === m ? ' class="on"' : ''}>${l}</button>`).join('')}</div>
    <div class="whs"><div class="band"></div>
      ${col('wH', Array.from({ length: 12 }, (_, k) => [k + 1, k + 1]))}
      ${col('wM', wheelMins(m % 60).map(v => [v, ':' + String(v).padStart(2, '0')]))}
      ${col('wA', [[0, 'AM'], [1, 'PM']])}</div>
    <button type="button" class="go" data-tp-ok>Done</button><button type="button" class="lnk cx" data-tp-x>Cancel</button></div></div>`;
}
export const flexLine = (on, n) => on ? `<b>Flexible</b> · ${n} days a week` : 'Flexible days';
export const remindLine = v => v < 0 ? 'No reminder' : `Remind me <b>${(REMIND.find(r => r[0] === v) ?? REMIND[3])[1].replace('At the time', 'on time')}</b>`;

// Edit / Add habit (Streaks / Reminders spirit): the name is the title, one tappable line each for time and reminder,
// the 7 days (or "any N a week"), one Save. One fixed layout for both screens: every row sits at the same height.
export function habitForm(habit, index, look = {}, count = 0, opts = {}) {
  const first = !!opts.first;      // first run: step dots instead of Back, no icon, an ideas link
  const edit = !!habit;
  const name = habit?.name ?? '', dl = habit?.deadline ?? 20 * 60, days = habit?.days ?? 0x7F, goal = habit?.goal ?? 0;
  const remind = look.remind ?? 30, weekly = goal > 0, n = weekly ? goal : 3;
  const ico = `<div class="ico${name ? '' : ' empty'}" id="ico">${formIcon(name, look.emoji)}</div>`;
  const DOWN = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
  const BELL = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="rgba(246,238,243,.75)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/></svg>`;
  const CAL = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="rgba(246,238,243,.75)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`;
  const wash = '#3A3340', top = mixHex(wash, BASE, .24);
  let dz = '';
  for (let k = 0; k < 7; k++) {                     // Mon..Sun on screen; bit 0 = Sunday
    const bit = (k + 1) % 7;
    dz += `<input type="checkbox" id="d${bit}" name="d${bit}" ${days & (1 << bit) ? 'checked' : ''}><label for="d${bit}">${'MTWTFSS'[k]}</label>`;
  }
  return `<div class="wash" data-top="${top}" style="--mood:${wash};--top:${top}"></div>
  <form id="habit" class="se${weekly ? ' weekly' : ''}${first ? ' first' : ''}" data-i="${edit ? index : -1}"${edit ? ` data-u="${habit.uid}"` : ''} autocomplete="off" novalidate>
    ${first ? opts.dots : `<div class="se-top"><a href="#/" data-back class="ib" aria-label="Back"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></a></div>
    ${ico}`}
    <div class="nmw"><input id="n" name="n" class="nmx" dir="auto" placeholder="${first ? 'Your first habit' : 'New habit'}" value="${esc(name)}" aria-label="Habit name" aria-describedby="nmc"${edit || first ? '' : ' autofocus'}><span class="nmc" id="nmc" aria-live="polite"></span></div>
    <button type="button" class="when" id="when" aria-label="Done by"><span id="whenTx">by ${ampm(dl)}</span>${DOWN}</button><input type="hidden" name="t" id="t" value="${hhmm(dl)}">
    <div class="mid3">${first ? `<button type="button" class="idea" id="idea"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="rgba(246,238,243,.75)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z"/></svg>Need an idea?</button>` : ''}
    <div class="dz">${dz}</div>
    <div class="wk" aria-live="polite"><button type="button" class="stp" id="wk-dn" aria-label="Fewer">&minus;</button><span id="wkTx">${n}× a week</span><button type="button" class="stp" id="wk-up" aria-label="More">+</button></div>
    <input type="hidden" name="goal" id="goal" value="${goal}">
    <i class="gp"></i>
    <button type="button" class="q flex" id="flex" role="switch" aria-checked="${weekly}">${CAL}<span id="flexTx">${flexLine(weekly, n)}</span><i class="tg${weekly ? ' on' : ''}"></i></button>
    <i class="gp"></i>
    <label class="q rem">${BELL}<span id="remTx">${remindLine(remind)}</span><select name="remind" id="remind" aria-label="Reminder">` +
    REMIND.map(([v, l]) => `<option value="${v}" ${remind === v ? 'selected' : ''}>${l}</option>`).join('') + `</select></label>
    </div>
    <input type="hidden" name="emoji" value="${esc(look.emoji ?? '')}">
    <div class="foot2"><button class="go">${edit ? 'Save' : 'Add habit'}</button>
      <div class="quiet${edit ? '' : ' ghost0'}">${edit ? `<button type="button" id="pause" class="lnk">${habit.paused ? 'Resume' : 'Pause'}</button><span>·</span><button type="button" id="del" class="lnk red">Delete</button>` : '&nbsp;'}</div></div>
  </form>`;
}

// Settings (Ori, 2026-12-15): the fewest rows that do the most. ORI formatting: header at the top, the rows
// centred in the space between, quiet footer links anchored at the bottom. Every row says what it controls.
const SI = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="rgba(246,238,243,.75)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const S_MOON = SI('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>');
const S_BELL = SI('<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>');
const S_PHONE = SI('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>');
const S_BAG = SI('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>');
const S_DUO = SI('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.2A5 5 0 0 1 21.5 19"/>');
const S_GLOBE = SI('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>');
const SUN_S = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="rgba(246,238,243,.5)" stroke-width="2"><circle cx="12" cy="12" r="4"/></svg>`;
const SUN_L = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
export const onVacation = snap => { const st = snap.state; if (typeof st?.vacation === 'boolean') return st.vacation; const hs = st?.habits ?? []; return hs.length > 0 && hs.every(h => h.paused); };
// Settings status line: "Online · ▭ 64%" (battery always when online), or the short note after an action.
export function statusHtml(snap, note = '') {
  const bt = !note && battery(snap, true);
  return '<i></i>' + (note ? esc(note) : snap.online ? `Online${bt ? `<span class="sep">·</span><span class="bt${bt.low ? ' low' : ''}" aria-label="${bt.full ? "Marco's plugged in" : batLabel(bt)}">${bt.full ? 'Plugged in' : `${batGlyph({ ...bt, w: 22, h: 11 })}${bt.pct}%`}</span>` : ''}` : `Offline · seen ${esc(ago(snap.seenAt || snap.stateAt))}`);
}
export function settings(snap, invite = null, extra = {}) {
  const s = { bright: 70, bed: 23 * 60, wake: 7 * 60, ...(snap.state?.screen ?? {}) };
  const { push = 'off', phoneTz = '', note = '', buddy = false, buddyWant = false } = extra;
  const tz = snap.state?.tz || '';
  const city = z => esc((z || '').split('/').pop().replace(/_/g, ' '));
  const vpend = extra.vac != null, vac = vpend ? extra.vac : onVacation(snap);
  const status = statusHtml(snap, note);
  const tg = (on, dis = false) => `<i class="tg${on ? ' on' : ''}${dis ? ' dis' : ''}"></i>`;
  const wash = '#3A3340', top = mixHex(wash, BASE, .24);
  return `<div class="wash" data-top="${top}" style="--mood:${wash};--top:${top}"></div>
  <div class="se set${phoneTz && tz && phoneTz !== tz ? ' more' : ''}">
    <div class="se-top"><a href="#/" data-back class="ib" aria-label="Back"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></a></div>
    <div class="orb56">${face(5, .36)}</div>
    <h2 class="ttl serif">Marco</h2>
    <div class="st${snap.online || note ? '' : ' off'}" role="status">${status}</div>
    <div class="mid3">
      <div class="lbl3">Marco's screen</div>
      <div class="bri">${SUN_S}<input id="b" type="range" min="10" max="100" value="${s.bright}" aria-label="Marco's screen brightness">${SUN_L}</div>
      <div class="r3">${S_MOON}<div class="tx"><b>Sleeps <button type="button" class="tv" data-time="s" data-title="Bedtime">${ampm(s.bed)}</button> – <button type="button" class="tv" data-time="w" data-title="Wakes up">${ampm(s.wake)}</button></b><small>Screen turns off at night</small></div></div>
      <input type="hidden" id="s" value="${hhmm(s.bed)}"><input type="hidden" id="w" value="${hhmm(s.wake)}">
      <div class="lbl3">Habits</div>
      <button type="button" class="r3${vpend ? ' pend' : ''}" id="vac" role="switch" aria-checked="${vac}"${vpend ? ' aria-busy="true"' : ''}>${S_BAG}<div class="tx"><b>Vacation</b><small>${vpend ? (vac ? 'Pausing every habit…' : 'Bringing them back…') : vac ? 'All habits paused · streaks kept' : 'Pause all habits, keep streaks'}</small></div>${tg(vac)}</button>
      ${buddy ? `<button type="button" class="r3" id="buddy">${S_DUO}<div class="tx"><b>Buddy habits <span class="new">New</span></b><small>${buddyWant ? "You're on the list" : 'Coming soon'}</small></div></button>` : ''}
      <div class="lbl3">This phone</div>
      <button type="button" class="r3" id="push" role="switch" aria-checked="${push === 'on'}">${S_BELL}<div class="tx"><b>Reminders</b><small>${push === 'unsupported' ? 'Add Marco to your home screen first' : 'Alerts before a habit is due'}</small></div>${tg(push === 'on', push === 'unsupported')}</button>
      <button type="button" class="r3" id="inv">${S_PHONE}<div class="tx"><b>Link another phone</b>${invite ? `<small>Code <em>${esc(invite)}</em> · type it on the other phone</small>` : ''}</div></button>
      ${phoneTz && tz && phoneTz !== tz ? `<button type="button" class="r3" id="tz">${S_GLOBE}<div class="tx"><b>Phone is on <em>${city(phoneTz)}</em> time</b><small>Tap to use it for Marco too</small></div></button>` : ''}
    </div>
    <div class="foot3"><div class="quiet"><button type="button" id="update" class="lnk">Update Marco</button><span>·</span><button type="button" id="backups" class="lnk">Restore a backup</button></div>
      ${MOODS_ON && !TAP_MOODS ? `<div class="quiet"><button type="button" id="moods" class="lnk">Meet Marco's moods</button></div>` : ''}
      <div class="tiny">No internet? Open <b>marco.local</b></div></div>
  </div>`;
}
// "2026-12-14" -> "Yesterday", "Today" or "Sun, Dec 13" (the phone's own calendar).
export function dayName(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y) return String(iso);
  const t = new Date(), day = new Date(y, m - 1, d), diff = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - day) / 864e5);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(y !== t.getFullYear() ? { year: 'numeric' } : {}) });
}
// A yes/no question (instead of the browser's white confirm): the same dark bottom sheet, one main button, Cancel.
export function askSheet(title, text, ok, danger = false) {
  return `<div class="tps ask"><div class="dim" data-tp-x></div><div class="tp" role="alertdialog" aria-label="${esc(title)}">
    <div class="ask-t">${esc(title)}</div>${text ? `<p class="ask-p">${esc(text)}</p>` : ''}
    <button type="button" class="go${danger ? ' red' : ''}" data-ok>${esc(ok)}</button><button type="button" class="lnk cx" data-tp-x>Cancel</button></div></div>`;
}
// Restore: a short list in the same bottom sheet as the time picker.
export function backupSheet(list) {
  return `<div class="tps"><div class="dim" data-tp-x></div><div class="tp" role="dialog" aria-label="Restore a backup">
    <div class="tp-h"><span>Restore a backup</span></div>
    <div class="bk">${list.length ? list.slice(0, 5).map((b, k) => `<button type="button" data-restore="${k}"><span>${esc(dayName(b.day))}</span><small>${b.state.habits?.length ?? 0} habits</small></button>`).join('') : '<p class="soft">No backups yet</p>'}</div>
    <button type="button" class="lnk cx" data-tp-x>Cancel</button></div></div>`;
}

// ---- Buddy habits teaser (Ori, 2026-12-15): "Coming soon" slideshow behind the Settings row. ----
// ORI formatting: ✕ + dots at the top, the art + title + one line centred, one action anchored at the bottom.
// Every slide has the same slots (art 300 high, title, one line, a caption slot), so nothing moves between slides.
const B_LINK = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
const B_GYM = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#120B11" stroke-width="2.2" stroke-linecap="round"><path d="M6.5 6.5l11 11M21 21l-1-1M3 3l1 1M18 22l4-4M2 6l4-4M3 10l7-7M14 21l7-7"/></svg>`;
const B_X = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="rgba(246,238,243,.85)" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
const bDots = (days, cls, proof = -1) => `<div class="d7">${[0,1,2,3,4,5,6].map(k => `<i class="${days.includes(k) ? cls : ''}">${k === proof ? '<em>📸</em>' : ''}</i>`).join('')}</div>`;
const bCard = (extra, proof = false) => `<div class="bc"><div class="bc-h"><div class="ic">${B_GYM}</div><div><b>Gym</b><span>3× a week with Sam</span></div></div>
  <div class="row2"><span class="who">You</span>${bDots([0, 2], 'y')}<span class="n">2</span></div>
  <div class="row2"><span class="who">Sam</span>${bDots([1], 's', proof ? 1 : -1)}<span class="n">1</span></div>
  <div class="days7"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>${extra}</div>`;
const B_CONF = ['#4CC99A','#F2BE3A','#C3B1FF','#F7A04F','#5AB8F0','#E064A8'];
const bConfetti = () => `<div class="cf">${[...Array(24).keys()].map(k => k / 24 * 360).filter(d => !(d > 55 && d < 125) && !(d > 240 && d < 300)).map((d, k) => { const a = d * Math.PI / 180, r = 132 + (k % 3) * 12;
  return `<i style="left:${150 + Math.cos(a) * r}px;top:${150 + Math.sin(a) * r}px;background:${B_CONF[k % 6]};transform:rotate(${k * 37}deg)"></i>`; }).join('')}</div>`;
export const BUDDY_N = 5;
function buddySlides() {
  return [
    [`<div class="o-b"><div class="peek">${marco(5, 0, 0)}</div><div class="card">
      <div class="top"><span class="av">${marco(5, 0, 0)}</span>Marco<time>now</time></div>
      <div class="msg"><b>Sam</b> wants to do Gym with you.</div>
      <div class="habit"><span class="ic">${B_GYM}</span><span><b>Gym</b> · 3× a week</span><span class="join">Join</span></div></div></div>`,
     'Do it together', 'Invite a friend. <b>No Marco needed.</b>', ''],
    [bCard(`<div class="chips"><span class="lead">You're ahead · 2–1</span><span class="pf">Sam · 📸 proof</span></div>`, true),
     'Side by side', 'One habit, both your weeks.', ''],
    [`<div class="dev2">${marco(1, 0, 0)}<div class="buddy-dot">S</div><div class="ping"><i></i>Sam checked in</div><div class="vs">You <em>2</em> – 1 Sam</div></div>`,
     'Marco keeps score', 'Ahead, he\'s smug. Behind, <b>worried</b>.', 'On both your phones and on Marco'],
    [bCard(`<div class="stake"><span class="cup">☕</span><div><b>Loser buys coffee</b><span>Agreed by you and Sam</span></div></div><div class="alt">or <b>50 push-ups</b></div>`),
     'Play for something', 'Pick a stake. Settle it on Sunday.', ''],
    [`<div class="dev2">${bConfetti()}${marco(5, 0, 0)}<div class="win">YOU WIN</div><div class="vs">You <em>3</em> – 2 Sam</div></div>`,
     'Sunday, a winner', 'Marco calls it. Sam owes you a coffee.', ''],
  ];
}
const bSlide = ([art, h, p, cap], cls = '') => `<section class="sl ${cls}"><div class="art">${art}</div><i class="gp2"></i><h2>${h}</h2><p>${p}</p><div class="cap">${cap || '&nbsp;'}</div></section>`;
export function buddyFoot(at) {
  return at < BUDDY_N - 1
    ? `<button type="button" class="go nx" id="bNext">Next</button><div class="quiet">&nbsp;</div>`
    : `<button type="button" class="go" id="bWant">I want this</button><div class="quiet"><button type="button" class="lnk" id="bLater">Maybe later</button></div>`;
}
// ---- Meet Marco's moods (Ori, 2026-12-15): Marco plays every mood ~3 s each ('demo'); the app mirrors it here. ----
// Same frame as the Buddy teaser: ✕ + dots at the top, Marco's screen + mood name + when centred, one button at the bottom.
export const MOODS = [['Calm', 'Nothing due yet'], ['Waiting', 'A habit is due'], ['Restless', '30 min late'],
  ['Grumpy', 'Over an hour late'], [HEART_ON ? 'Heartbroken' : 'Misses you', 'Way overdue'], ['Proud', 'Every habit done']];
export const MOOD_MS = 3000;
export const MOODS_ON = true;    // Ori OK'd c66; 'demo' flashed and verified on Marco (2026-12-15)
export function moods(at = 0, sent = false, first = false) {
  const m = Math.min(at, MOODS.length - 1), wash = ORB_DARK[m], top = mixHex(wash, BASE, .24), end = at >= MOODS.length;
  return `<div class="wash" data-top="${top}" style="--mood:${wash};--top:${top}"></div><div class="bd mo">
    <div class="bd-top"><button type="button" class="ib" id="mX" aria-label="Close">${B_X}</button><div class="prog">${MOODS.map((_, j) => `<i class="${j === m ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="trk"><section class="sl"><div class="art"><div class="dev2">${marco(m, 0, 0)}${m === 5 ? burst() : ''}</div></div><i class="gp2"></i>
      <h2>${MOODS[m][0]}</h2><p style="color:${ACCENT[m]}">${MOODS[m][1]}</p><div class="cap">${end && first && TAP_MOODS ? 'Tap Marco anytime to see these again' : sent ? 'Marco is showing it too' : '&nbsp;'}</div></section></div>
    <div class="bd-foot"><button type="button" class="go${end ? '' : ' nx'}" id="mDone">${end ? 'Done' : 'Skip'}</button><div class="quiet">${end ? '<button type="button" class="lnk" id="mAgain">Play again</button>' : '&nbsp;'}</div></div></div>`;
}

export function buddy(at = 0, got = false) {
  const wash = got ? '#2E6B57' : '#3A3340', top = mixHex(wash, BASE, .24);
  const head = `<div class="wash" data-top="${top}" style="--mood:${wash};--top:${top}"></div>`;
  if (got) return `${head}<div class="bd">
    <div class="bd-top"><button type="button" class="ib" id="bX" aria-label="Close">${B_X}</button></div>
    <div class="trk"><section class="sl got"><div class="art"><div class="dev2">${marco(5, 0, 0)}</div></div><i class="gp2"></i><h2>Got it!</h2><p>Marco will tell you when it's ready.</p><div class="cap">&nbsp;</div></section></div>
    <div class="bd-foot"><button type="button" class="go" id="bDone">Done</button><div class="quiet">&nbsp;</div></div></div>`;
  return `${head}<div class="bd">
    <div class="bd-top"><button type="button" class="ib" id="bX" aria-label="Close">${B_X}</button><div class="prog">${buddySlides().map((_, j) => `<i class="${j === at ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="trk" style="transform:translateX(${-at * 100}%)">${buddySlides().map(s => bSlide(s)).join('')}</div>
    <div class="bd-foot">${buddyFoot(at)}</div></div>`;
}

// ---- First run (c60, Ori 2026-12-15) ----
// One layout for every step (ORI formatting): step dots at the top, picture + title + one line centred,
// one button and one quiet link anchored at the bottom. Steps are picked per phone in app.js.
const frWash = (c = '#3A3340') => { const top = mixHex(c, BASE, .24); return `<div class="wash" data-top="${top}" style="--mood:${c};--top:${top}"></div>`; };
export const frDots = (at, n) => `<div class="prog">${Array.from({ length: n }, (_, k) => `<i class="${k === at ? 'on' : ''}"></i>`).join('')}</div>`;
const frFoot = (go, quiet, goId = 'frGo', quietId = 'frQuiet') => `<div class="foot2">${go ? `<button type="button" class="go" id="${goId}">${go}</button>` : '<button type="button" class="go ghost" tabindex="-1" aria-hidden="true">&nbsp;</button>'}<div class="quiet">${quiet ? `<button type="button" class="lnk" id="${quietId}">${quiet}</button>` : '&nbsp;'}</div></div>`;
const FR_BELL = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#F6EEF3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/></svg>`;
const FR_SHARE = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#F6EEF3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
const FR_PLUS = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#F6EEF3" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const FR_DOTS3 = `<svg viewBox="0 0 24 24" width="18" height="18" fill="#F6EEF3"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`;
export const FR_IDEAS = [['Read 10 pages', 21 * 60], ['Drink water', 18 * 60], ['Walk 10 min', 13 * 60], ['Stretch', 22 * 60], ['Meditate 5 min', 8 * 60]];
export function ideasSheet() {
  return `<div class="tps"><div class="dim" data-tp-x></div><div class="tp" role="dialog" aria-label="Ideas to start with"><div class="tp-h">Ideas to start with</div>
    <div class="idl">${FR_IDEAS.map(([n, t], k) => `<button type="button" data-idea="${k}"><span class="ic">${formIcon(n)}</span>${n}<small>by ${ampm(t)}</small></button>`).join('')}</div>
    <button type="button" class="lnk cx" data-tp-x>Close</button></div></div>`;
}
// o: { at, n, code, busy, error, help, hiOk, platform: 'ios' | 'prompt' | 'menu', habit: {name, deadline, remind} }
export function firstRun(step, o = {}) {
  const dots = frDots(o.at ?? 0, o.n ?? 5);
  const wrap = (wash, mid, foot) => `${frWash(wash)}<div class="fr">${dots}<div class="mid">${mid}</div>${foot}</div>`;
  if (step === 'welcome') return wrap('#2E6B57', `<div class="mw2">${marco(5, 0, 0)}</div><i class="gp2"></i>
    <h2>Hi, I'm Marco</h2><p>I live on your desk and cheer you on. Keep your habits and I stay happy.</p>`, frFoot("Let's start"));
  if (step === 'link') {
    const c = (o.code || '').padEnd(6).split('');
    const box = k => `<span class="${k === (o.code || '').length && !o.busy ? 'cur' : ''}">${esc(c[k].trim())}</span>`;
    const hint = o.error ? `<div class="hint err" id="frHint">${esc(o.error)}</div>`
      : `<div class="hint" id="frHint">${o.busy ? 'Linking…' : o.help ? 'Tap his screen, or use Link another phone' : 'Links by itself on the last digit'}</div>`;
    return wrap(undefined, `<div class="dev"><div class="lil"><i></i><i></i></div><small>Your code</small><b>••• •••</b></div><i class="gp2"></i>
      <h2>Link Marco</h2><p>Type the code on <b>Marco's screen</b>.</p>
      <label class="boxes codein" id="frBoxes">${box(0)}${box(1)}${box(2)}<span class="gap"></span>${box(3)}${box(4)}${box(5)}
        <input id="frCode" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" aria-label="6-digit code" value="${esc(o.code || '')}" ${o.busy ? 'disabled' : ''}></label>${hint}`,
      frFoot('', o.help ? '' : 'No code on Marco?'));
  }
  if (step === 'hi') return wrap(undefined, `<div class="devs"><div class="face">${marco(o.hiOk ? 5 : 0, 0, 0)}</div><div class="btnx"></div>${o.hiOk ? '' : '<div class="ring"></div>'}</div><i class="gp2"></i>
    <h2>Say hi to Marco</h2><p>Press the <b>button on his side</b>. He reacts a little differently each time.</p>
    ${o.hiOk ? '<div class="wait3 ok">✓ Marco says hi back</div>' : '<div class="wait3"><i></i>Waiting for a hello…</div>'}`,
    o.hiOk ? frFoot('Continue', MOODS_ON ? 'See all his moods' : '') : frFoot('', 'Skip'));
  if (step === 'install') {
    const icon = `<div class="appic">${face(5, .9)}</div><div class="appnm">Marco</div><i class="gp2"></i>`;
    if (o.platform === 'ios') return wrap(undefined, `${icon}<h2>Add me to your<br>home screen</h2>
      <div class="how"><div><i>1</i><span>Tap <b>Share</b> ${FR_SHARE} below</span></div><div><i>2</i><span>Tap <b>Add to Home Screen</b> ${FR_PLUS}</span></div><div><i>3</i><span>Open <b>Marco</b> from there</span></div></div>
      ${o.qr ? '<div class="hint">Then type the code on Marco\'s screen.</div>' : ''}`,
      frFoot('', 'Not now'));
    if (o.platform === 'prompt') return wrap(undefined, `${icon}<h2>Add me to your<br>home screen</h2><p>I'll open like an app, one tap away.</p>`,
      frFoot('Add to home screen', 'Not now'));
    return wrap(undefined, `${icon}<h2>Add me to your<br>home screen</h2>
      <div class="how"><div><i>1</i><span>Tap the menu ${FR_DOTS3}</span></div><div><i>2</i><span>Tap <b>Add to Home screen</b></span></div></div>`,
      frFoot('Done', 'Not now'));
  }
  if (step === 'remind') {
    const h = o.habit;
    const when = h && h.remind >= 0 ? (h.remind === 0 ? 'when it\'s due' : `<b>${h.remind >= 60 ? h.remind / 60 + ' h' : h.remind + ' min'} before</b> it's due`) : 'before a habit is due';
    return wrap(undefined, `<div class="bell">${face(5, .8)}<div class="badge">${FR_BELL}</div></div><i class="gp2"></i>
      <h2>Want a nudge?</h2><p>I'll ping you ${when}.</p>
      ${h ? `<div class="note"><div class="ap">${face(5, .22)}</div><div><b>Marco</b><span>${esc(h.name)} is due by ${ampm(h.deadline)}</span></div></div>` : ''}
      ${o.error ? `<div class="hint err">${esc(o.error)}</div>` : ''}`,
      frFoot(o.busy ? 'Turning on…' : 'Turn on reminders', 'Not now'));
  }
  return loading();
}
