// Chat with Marco (tap Marco). Full screen: back, Marco's live face, messages, photo + "Tell Marco anything…" + send.
// No mic button: the keyboard's own voice typing does that (Ori, 2026-12-17).
// Photos: shrunk on the phone (max 1092 px, JPEG) and sent once, with that message only; history keeps a tiny thumbnail.
// Each message sends the phone's digest (brain.js) + this session's messages to solo-chat; Marco's actions
// (tick a habit, add a to-do, log sleep...) are applied here on the phone and shown as chips.
// Review fixes (2026-12-17): one message at a time, failed messages aren't resent, only the last 3 hours are sent
// (older turns were already applied), the day is stamped when you hit send, home refreshes even if you left.
// Shape it with Marco (design/solo/habit-lock-spec.md 2B, 5b; build plan step 8): the chat opens on the vague wish (already
// saved as is) with a top chip "Shaping: …"; only this session's messages show, and the opening ask is sent but not shown
// (Marco's first line is already there). Every Marco message can carry tap answers (chips, 3 at most, under the newest one):
// a tap sends that answer. The setup step runs here with no AI call: a setup chip saves it, "Do it now? Takes a minute."
// Done ✓ · Later, Skip; then "Tell someone" (the phone's share sheet). A failed turn offers the no-AI setup (setupFor).
// Review fixes (wave 8): the shaping session (S.shaping) is captured when a turn is sent, so a late reply lands on the shaped
// habit even if another chat opened meanwhile; Back partway, then "Ask Marco anything" resumes the shaping while its chips
// are live; Back at the setup step counts as Later; the setup question gets its own line; taps on chips drawn under 400 ms
// ago are ignored (a double tap never hits the next row).
// Everybody brings a Claude key of their own, except the accounts Ori chose (2026-12-28; solo-chat). A phone linked to a real Marco did so before (Ori, 2026-12-23): Ori's credit is never used for it, so without a
// key the chat is off and says where to add one. The key lives only in KEYS below: not in the app's data, never in a backup.
import { HABITS } from './friends-rules.js';
import { FN_CHAT } from './config.js'; import { cut } from './habit.js'; import { ui } from './friends-ui.js'; import { pick, direct } from './friends-photo.js'; import { keys, ios } from './screen.js'; import { cardHtml, cardText, foodCard, weekCard, savedCard, labelCard, savedLines } from './board.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BACK = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.8)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`;
const SEND = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1A1420" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`;
export const CAM = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C3B1FF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
// Chat failing (spec 5d rule 5, only inside chat): "Chat's resting. Taps still work." Off or talked out say so.
const RESTING = 'Chat’s resting. Taps still work.';
const FAIL = { nokey: 'My brain isn’t switched on yet. Soon!', limit: 'I’m talked out for today. Tomorrow?', down: RESTING, net: RESTING,
  addkey: 'I need a Claude key to chat.', badkey: 'Your Claude key stopped working. Check it in Settings.', scope: 'Your Claude key needs one workspace. Make a new one.',
  nocredit: 'Your Claude key is out of credit.', empty: 'Chat’s out of credit. Taps still work.', busy: 'Too fast for me. Try again in a minute.' };
const BOX = 'solo-claude-key';
export const KEYS = {
  get() { try { return localStorage.getItem(BOX) || ''; } catch { return ''; } },
  set(k) { try { if (k) localStorage.setItem(BOX, k); else localStorage.removeItem(BOX); } catch {} },
  find: t => /sk-ant-(?!admin)[\w-]{20,200}/.exec(String(t))?.[0] ?? '',                    // out of whatever was pasted
  // One tiny message on that key: {} when it works, else { error, why? }.
  async check(key, secret, apikey) {
    try {
      const r = await fetch(FN_CHAT, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey }, body: JSON.stringify({ secret, own: 1, key, check: 1 }) });
      const o = await r.json().catch(() => ({})); return o.ok ? {} : { error: 'down', ...o };
    } catch { return { error: 'net' }; }
  },
};
const first = a => ({ home: 4, place: 3, habit: 2, habit_hours: 1 })[a?.k] ?? 0;          // home's question before it changes; the city before hours that need its sun, a new habit before its hours, hours before a time in them
const SESSION = 3 * 3600e3;                                     // older messages stay on screen but aren't sent

let C = null;                                                   // { S, face, apply, save, digest, refresh, el, shape, shapeId, ss, su }
let busy = false, photo = [];                                   // photo = [{ data, thumb }] waiting to be sent, together in one message: a meal and its label (Ori, 2026-12-30)
const MANY = 4;                                                 // each one costs a little: solo-chat takes no more either
// busy lives here (not on C): leaving and reopening the chat can't double-send.

export function openChat(ctx) {
  if (C?.el?.isConnected) return;
  C = { ...ctx, since: Date.now() };                           // a shaping chat shows only this session's messages
  if (!C.shape?.name) { delete C.shape; delete C.shapeId; }
  ctx.S.chat ??= [];
  // The shaping session (saved, so a reload or a reopen can resume it): ss = { id, name, at, since, until, planned, suAsked }.
  if (C.shape) C.ss = ctx.S.shaping = { id: C.shapeId, name: C.shape.name, ...(Number.isInteger(C.shape.at) ? { at: C.shape.at } : {}), since: C.since, until: C.since + SESSION };
  else resume(ctx.S);
  const el = document.createElement('div');
  el.className = 'chat'; el.innerHTML = `
    <div class="ch-top"><a class="ch-bk" role="button" aria-label="Back">${BACK}</a><div class="ch-o"></div><div><b>Marco</b><span class="ch-st"></span></div></div>
    ${C.shape ? `<div class="ch-shp">Shaping: ${esc(C.shape.name)}</div>` : ''}<div class="ch-ms"></div>
    <div class="ch-pv" hidden></div>
    <form class="ch-in"><a class="ch-cam" role="button" tabindex="0" aria-label="Send a photo">${CAM}</a><textarea class="ch-tx" rows="1" maxlength="3000" autocomplete="off" enterkeyhint="send" placeholder="Tell Marco anything…"></textarea><button type="submit" aria-label="Send">${SEND}</button></form>`;
  document.body.appendChild(el); C.el = el;
  requestAnimationFrame(() => el.classList.add('on'));
  history.pushState({ chat: 1, pg: window.soloDepth?.() || 0 }, '');
  el.querySelector('.ch-bk').onclick = () => history.back();
  // One-tap suggestion: Marco offers a habit, one tap adds it (Ori, 2026-12-17). Nothing is added without the tap.
  el.querySelector('.ch-ms').onclick = e => {
    if (e.target.closest('[data-key]')) return C.askKey?.();
    const q = e.target.closest('[data-q]');
    if (q) { const m = C.S.chat[+q.dataset.q], c = m?.q?.[+q.dataset.j], age = Date.now() - (m?.at ?? 0);
      if (c && !m.qUsed && !busy && m === C.S.chat.at(-1) && age > 400 && age < SESSION) tapChip(m, c); return; }   // > 400 ms: a double tap
    const b = e.target.closest('[data-sug]'), m = b && C.S.chat[+b.dataset.sug];
    if (!m?.sug || m.sugDone) return;
    const chip = C.apply({ k: 'habit', v: m.sug, d: 'today', to: '' }, C.today());
    m.sugDone = 1; m.chips = [...(m.chips || []), (chip || '').replace(/^\+ Habit:/, '✓ Added:')];
    C.save(); draw(); C.refresh?.();
  };
  const input = el.querySelector('.ch-tx'), btn = el.querySelector('form button'), cam = el.querySelector('.ch-cam'), pv = el.querySelector('.ch-pv');
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; };      // up to five lines, then it scrolls
  const setBtn = () => { btn.disabled = busy || !!C.noKey?.() || (!input.value.trim() && !photo.length); };
  const showPhoto = () => { pv.hidden = !photo.length; pv.innerHTML = photo.map((x, i) => `<div><img src="${x.thumb}" alt=""><a role="button" data-i="${i}" aria-label="Remove photo">✕</a></div>`).join(''); cam.classList.toggle('full', photo.length >= MANY); input.placeholder = photo.length ? 'Add a note (optional)' : 'Tell Marco anything…'; setBtn(); scrollEnd(); };
  const add = async files => { for (const f of files.slice(0, MANY - photo.length)) { let it = null; try { it = await shrink(f); } catch {} if (!el.isConnected) return; if (it && photo.length < MANY) photo.push(it); } showPhoto(); };
  // His camera at once, with my photos as a button in it (Ori, 2026-12-31). On an iPhone the camera or my photos: the same sheet as in the chat with a friend (Ori, 2026-12-27). It stays until a photo is there; Back closes only the sheet.
  cam.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cam.onclick(); } };
  cam.onclick = () => {
    if (el.querySelector('.ch-snap') || photo.length >= MANY) return;
    input.blur(); if (direct()) return pick('cam', add, true); const box = document.createElement('div'), up = performance.now(); box.className = 'pg shp in ch-snap'; box.innerHTML = ui.snap({}); el.append(box); history.pushState({ ...history.state, snap: 1 }, '');
    box.onclick = e => {
      e.stopPropagation(); const b = e.target.closest('[data-act]'); if (!b || !box.isConnected || (b.matches('.shb') && performance.now() - up < 350)) return;      // a second quick tap, while it still slides up
      if (b.dataset.act === 'frback') return void (history.state?.snap && history.back());
      pick(b.dataset.v, async l => { await add(l); if (box.isConnected && history.state?.snap) history.back(); }, true);
    };
  };
  pv.onclick = e => { const a = e.target.closest('[data-i]'); if (a) { photo.splice(+a.dataset.i, 1); showPhoto(); } };
  showPhoto(); if (ctx.snap) add(ctx.snap);                    // taken with home's camera; what waited here when he left still waits
  C.setBtn = setBtn;
  C.back = (t, img) => { if (!el.isConnected || input.value.trim() || photo.length) return; input.value = t; photo = img; showPhoto(); grow(); };      // it didn't get through: what he wrote is in the box again, one tap sends it
  input.oninput = () => { grow(); setBtn(); }; setBtn();
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); el.querySelector('form').requestSubmit(); } };
  // Shape it with Marco (Add page, a vague wish): the habit is already saved as is; this first message starts the shaping.
  // shape = { name, at } rides along (at when a time was picked on Add, so the When question can be skipped).
  if (ctx.first && !busy) setTimeout(() => send(ctx.first, null, true), 0);
  el.querySelector('form').onsubmit = e => {
    e.preventDefault();
    if (busy) return;
    if (C.noKey?.()) { input.blur(); return scrollEnd(); }          // nothing is sent; what he typed stays
    const t = input.value.trim();
    if (!t && !photo.length) return;
    const img = photo; photo = []; input.value = ''; showPhoto(); grow(); send(t, img);
  };
  // Keep the input above the Android keyboard.
  const vv = window.visualViewport;
  if (vv) { const fit = () => { if (!el.isConnected) return vv.removeEventListener('resize', fit); el.style.height = keys(vv) || !ios() ? vv.height + 'px' : ''; scrollEnd(); }; vv.addEventListener('resize', fit); fit(); }
  draw();
}

addEventListener('popstate', e => { const x = !history.state?.snap && C?.el?.querySelector('.ch-snap'); if (x && e.hasUAVisualTransition) x.remove(); else if (x) { x.className = 'pg shp out'; setTimeout(() => x.remove(), 200); } if (C?.el?.isConnected && !history.state?.chat) close(); });   // only when Back goes below the chat
function close() {
  const el = C.el; C.open = false; el.classList.remove('on');
  el.remove();                                                  // gone at once, so tapping Marco again works
  // Back at the setup step (spec 2B: leaving loses nothing) = Later: the chat was its first showing, so home doesn't ask
  // again today; it comes back once, on the next planned day.
  const last = C.S.chat.at(-1);
  if (C.ss && last?.r === 'm' && (last.qk === 'sd' || last.qk === 'su') && !last.qUsed && last.qh) C.su?.later(last.qh);
  C.onClose?.();
}
// Back partway through shaping, then the normal chat: while the newest message still has that session's live chips, the
// chat opens in shaping mode again (top chip, only its messages, the shape rides along). Done or stale: it's forgotten.
function resume(S) {
  const ss = S.shaping, last = S.chat.at(-1);
  if (!ss) return;
  if (ss.end || !(Date.now() < ss.until) || !C.su?.name(ss.id)) { delete S.shaping; return; }
  if (last?.r !== 'm' || last.qh !== ss.id || !last.q?.length || last.qUsed || Date.now() - (last.at ?? 0) >= SESSION) return;
  Object.assign(C, { ss, shape: { name: ss.name, ...(Number.isInteger(ss.at) ? { at: ss.at } : {}) }, shapeId: ss.id, since: ss.since });
}
function endShape(id) {                                         // the setup step is answered: the shape no longer rides along
  const s = C.S.shaping; if (s?.id === id) { s.end = true; delete C.S.shaping; }
  if (C.ss?.id === id) C.ss.end = true;
}

// ---------- tap answers (chips) ----------
const shaping = () => !!C?.ss && !C.ss.end;                    // the shape rides along until the setup step is answered
const mc = (t, q, qk, qh, extra = {}) => ({ r: 'm', t, at: Date.now(), loc: 1, q, qk, qh, ...extra });   // a message made here
const ONLY = ['name', 'why', 'cue', 'tiny', 'ifThen', 'swap'];
// The chips for Marco's new message, as [fields for that message, the next message?]. ss = the shaping session the turn
// was sent in (every message of it carries qh = its habit). Setup chips (the last is "Skip", only once the plan is saved)
// start the setup step here, the question on its own line; a setup saved by Marco (typed pick) asks "Do it now? Takes a
// minute."; a saved plan with nothing to tap gets the habit's own setup templates once (spec 5b: Claude's fallback),
// else "Tell someone".
function answers(raw, plan, ss, reply) {
  const q = (Array.isArray(raw) ? raw : []).filter(c => typeof c === 'string').map(c => cut(c.replace(/\s+/g, ' ').trim(), 24).trim()).filter(Boolean).slice(0, 3);
  if (!ss) return [q.length ? { q, qk: 'send' } : {}];
  const qh = ss.id;
  if (plan && !ONLY.some(k => plan[k]) && plan.at == null && plan.setup) return [{ t: DO_IT, q: SD, qk: 'sd', qh }];
  if (plan) ss.planned = true;
  if (ss.planned && q.length >= 2 && /^skip$/i.test(q.at(-1))) { ss.suAsked = true; return twoLines(reply, { q: [...q.slice(0, -1), 'Skip'], qk: 'su', qh }); }
  if (q.length) return [{ q, qk: 'send', qh }];
  if (ss.planned && !ss.suAsked) { const o = C.su?.offer(qh); if (o) { ss.suAsked = true; return [{ qh }, mc(o.q, [...o.s, 'Skip'], 'su', qh)]; } }
  if (ss.planned) { endShape(qh); return [{ q: [TELL], qk: 'tell', qh }]; }
  return [{ qh }];
}
// "Mid-task → first line, shut. Saved. Make 8pm easy?" = two Marco lines (spec 2B): the chips go under the question.
function twoLines(t, f) {
  const s = String(t).trim(), m = /^([\s\S]*\S)\n+([^\n]+\?)$/.exec(s) || /^([\s\S]*?[.!…])\s+([^\n.!?…]+\?)$/.exec(s);
  return m ? [{ t: m[1].trim(), qh: f.qh }, mc(m[2].trim(), f.q, f.qk, f.qh)] : [f];
}
const DO_IT = 'Do it now? Takes a minute.', SD = ['Done ✓', 'Later'], TELL = 'Tell someone';
// A tap: Marco's own chips are sent as your answer; the setup step's chips and Tell someone are handled here (no AI call).
function tapChip(m, c) {
  const { S } = C;
  if (m.qk === 'tell') return tell(m);
  m.qUsed = 1;
  if (!m.qk || m.qk === 'send') return send(c);
  S.chat.push({ r: 'u', t: c, at: Date.now() });
  const su = C.su, id = m.qh;
  if (m.qk === 'su' && c !== 'Skip') { su?.pick(id, c); S.chat.push(mc(DO_IT, SD, 'sd', id)); }
  else {
    endShape(id);
    const t = m.qk === 'su' ? (su?.skip(id), 'Okay. Plan’s saved.') : c === 'Later' ? (su?.later(id), 'Okay. I’ll ask once more.') : su?.done(id) || 'Set.';
    S.chat.push(mc(t, [TELL], 'tell', id));
  }
  S.chat = S.chat.slice(-60);
  C.save(); draw(); C.refresh?.();
}
// Tell someone (spec 2B): the phone's share sheet, "I'm doing: laptop shut by 8pm. Ask me Friday." (4 days on). No backend.
// No share sheet (a computer): the text is copied instead.
async function tell(m) {
  const name = C.su?.name(m.qh) || C.shape?.name || '';
  const d = new Date(C.today() + 'T12:00'); d.setDate(d.getDate() + 4);
  const text = `I'm doing: ${/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name}. Ask me ${d.toLocaleDateString('en-US', { weekday: 'long' })}.`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); m.chips = [...(m.chips || []), 'Copied. Paste it to a friend']; }
    m.qUsed = 1; C.save(); draw();
  } catch {}                                                    // cancelled: the chip stays
}

// Shrink a photo on the phone: Claude sees up to ~1092 px well, so bigger only costs more tokens.
async function shrink(f) {
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
  const draw = (max, q) => { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q); };
  return { data: draw(1092, 0.82).split(',')[1], thumb: draw(240, 0.6) };
}

// The cards under Marco's message: one for each day of food (its totals, the meal just logged, and its other meals when he asked for the day), then the boards he shows.
function cardsOf(S, eaten, boards, today, saved = []) {
  const asked = new Set(boards.filter(b => b.board === 'food').map(b => b.d)), l = Object.entries(eaten).map(([d, it]) => [d, it.filter(x => S.days[d]?.food?.some(y => y.i === x.i))]).filter(([, it]) => it.length).map(([d, it]) => foodCard(S, d, today, it, asked.has(d))), seen = new Set(l.map(c => 'food' + c.d));
  for (const b of boards) { const id = b.board + (b.d ?? b.n ?? ''); if (seen.has(id)) continue; seen.add(id); l.push(b.board === 'food' ? foodCard(S, b.d, today) : b.board === 'week' ? weekCard(S, today) : b.board === 'saved' ? savedCard(S) : { k: 'own', n: b.n, r: b.r }); }
  return [...saved.map(labelCard), ...l].slice(0, 8);
}
const same = (a, b) => String(a).toLowerCase().replace(/[^a-z0-9]+/g, '') === String(b).toLowerCase().replace(/[^a-z0-9]+/g, '');
const recent = (S, n) => (S.offered || []).some(o => same(o.n, n) && Date.now() - o.at < 7 * 864e5);   // offered this week already
const scrollEnd = () => { const ms = C?.el?.querySelector('.ch-ms'); if (ms) ms.scrollTop = ms.scrollHeight; };
function draw() {
  const { S, el } = C;
  if (!el.isConnected) return;
  el.querySelector('.ch-o').innerHTML = C.face();
  // Opened while chat is down (no connection, or it just failed): the resting line once at the end (not saved), unless
  // his last answer already says it.
  const noKey = !!C.noKey?.(), down = !busy && !!C.down?.(), rest = down && !noKey && !S.chat.at(-1)?.err && !S.chat.at(-1)?.loc;
  const stEl = el.querySelector('.ch-st');
  stEl.textContent = busy ? 'typing…' : noKey ? 'Needs your key' : down ? 'Resting' : 'Here for you'; stEl.classList.toggle('off', down);   // mint only when it's up
  const hello = !S.chat.length && !noKey ? `<div class="ch-m ch-mc">${S.spicy ? 'Spill. What happened today?' : 'Hi! How’s today going?'}<span class="ch-hint">Try “did gym” or “why am I tired?”</span><span class="ch-hint">Chats aren’t saved in the cloud</span></div>` : '';
  // Stale chips go; a shaping session's answers aren't offered in the normal chat (sent there they'd lose the shape).
  const last = S.chat.at(-1), live = !busy && last?.r === 'm' && last.q?.length && !last.qUsed && Date.now() - (last.at ?? 0) < SESSION
    && !(!C.ss && last.qk === 'send' && last.qh);
  el.querySelector('.ch-ms').innerHTML = (C.shape ? '' : hello) + S.chat.map((m, i) => m.hid || (C.shape && (m.at ?? 0) < C.since) ? '' :
    `<div class="ch-m ${m.r === 'u' ? 'ch-me' : 'ch-mc'}${m.err ? ' ch-err' : ''}">${m.photos ? `<div class="ch-phs">${m.photos.map(x => `<img class="ch-ph" src="${x}" alt="">`).join('')}</div>` : m.photo ? `<img class="ch-ph" src="${m.photo}" alt="">` : ''}${m.t === '📷' ? '' : esc(m.t)}${(m.chips || []).map(c => `<span class="ch-tag${c.startsWith('Couldn’t') ? ' no' : ''}">${esc(c)}</span>`).join('')}${m.sug && !m.sugDone ? `<a class="ch-try" data-sug="${i}" role="button">＋ Try “${esc(m.sug)}”</a>` : ''}</div>${(m.cards || []).map(c => cardHtml(c, S)).join('')}`
    + (live && m === last ? `<div class="ch-qs">${m.q.map((c, j) => `<button type="button" class="ch-q" data-q="${i}" data-j="${j}">${esc(c)}</button>`).join('')}</div>` : '')).join('')
    + (busy ? '<div class="ch-m ch-mc ch-dots"><i></i><i></i><i></i></div>' : noKey ? `<div class="ch-m ch-mc">${FAIL.addkey}</div><div class="ch-qs"><button type="button" class="ch-q" data-key="1">Add my key</button></div>` : rest ? `<div class="ch-m ch-mc ch-rest">${RESTING}</div>` : '');
  C.setBtn?.(); scrollEnd();
}

// The account was looked up while the chat stands open: may he chat now?
export const redraw = () => { if (C?.el?.isConnected && !busy) draw(); };
async function send(t, img, hid = false) {
  const n = img?.length ?? 0;
  const { S } = C, at = Date.now(), dayKey = C.today();   // the day you meant, even if the reply lands after midnight
  const mine = { r: 'u', t: t || (n ? '📷' : ''), at, ...(n ? { photo: img[0].thumb } : {}), ...(n > 1 ? { photos: img.map(x => x.thumb) } : {}), ...(hid ? { hid: 1 } : {}) };
  // The shaping session this turn belongs to, captured now: the reply may land after Back or in another chat.
  const ss = shaping() ? C.ss : null, sid = ss?.id, inShape = !!C.ss;
  const shape = ss ? { name: ss.name, ...(Number.isInteger(ss.at) ? { at: ss.at } : {}) } : null;
  if (ss) ss.until = at + SESSION;
  const was = S.chat.at(-2); if (!hid && was?.err && was.r === 'u' && S.chat.at(-1).err && was.t === mine.t) S.chat.splice(-2);      // the same one again: it stands there once
  S.chat.push(mine);
  busy = true; draw();
  const A = C.aliases();                                      // the names Marco sees in this digest
  const msgs = S.chat.filter(m => !m.err && (m.at ?? 0) > at - SESSION).slice(-8).map(m => ({ r: m.r, t: m.photo && m !== mine ? `[sent ${m.photos ? m.photos.length + ' photos' : 'a photo'}] ${m.t === '📷' ? '' : m.t}`.trim() : m.cards ? `${m.t}\n[shown: ${m.cards.map(cardText).filter(Boolean).join(' / ').replace(/[[\]]/g, '')}]` : m.t }));
  let out;
  try {
    const pays = await C.own?.(), r = await fetch(FN_CHAT, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.key },
      body: JSON.stringify({ v: 6, secret: S.secret, data: C.digest(), ...(S.foods?.length ? { foods: savedLines(S) } : {}), msgs, ...(n ? { img: img[0].data } : {}), ...(n > 1 ? { more: img.slice(1).map(x => x.data) } : {}), ...(shape ? { shape } : {}), ...pays }) });
    out = await r.json().catch(() => ({ error: 'down' }));
  } catch { out = { error: 'net' }; }
  if (out?.error || typeof out?.reply !== 'string') {
    busy = false;
    if (out?.error === 'addkey') C.barred?.();
    mine.err = 1;                                                // this message is not sent again
    S.chatErr = { at: Date.now(), e: String(out?.error || 'down') };   // the Add page hides "Shape it with Marco" for a while
    if (ss) C.su?.fail(sid);                                    // the wish is already saved: it gets its setup item (spec 5b)
    S.chat.push({ r: 'm', t: shape ? 'Chat’s resting. Saved it as is.' : FAIL[out?.error] || FAIL.down, err: 1, at: Date.now() }); if (!ss && !hid) C.back?.(t, img ?? []);
    // The no-AI setup step (spec 5b): the habit's own setup templates + Skip, once per shaping chat.
    const o = ss && !ss.suAsked && C.su?.offer(sid);
    if (o) { ss.suAsked = true; S.chat.push(mc(o.q, [...o.s, 'Skip'], 'su', sid)); }
  } else {
    delete S.chatErr;
    let plan = null;
    const eaten = {}, boards = [], chips = [], saved = [];                   // home's question first: another action may move it on
    for (const a of [...(out.actions || [])].sort((x, y) => first(y) - first(x))) {
      // In a shaping chat the plan always lands on the shaped habit (never a second one); its "Plan: …" tag isn't shown.
      const sp = !!ss && a?.k === 'plan', act = sp ? { ...a, id: sid } : a;
      let tags; try { tags = [await C.apply(act, dayKey, A)].flat().filter(Boolean); } catch (e) { console.warn('chat action', a?.k, e); tags = ['Couldn’t do that']; }   // one bad action never hangs the chat
      if (a?.k === 'plan' && tags[0] && !tags[0].startsWith('Couldn’t')) { plan = act; if (sp) continue; }
      for (const t of tags) if (typeof t === 'string') chips.push(t); else if (t.saved) saved.push(t.saved); else if (t.food) (eaten[t.d] ??= []).push(t.food); else if (t.board) boards.push(t);
    }
    const names = Object.values(eaten).flat().map(x => x.n), cards = cardsOf(S, eaten, boards, dayKey, saved.filter((x, i) => saved.findLastIndex(y => same(y.n, x.n)) === i));
    for (let i = chips.length; i--;) if (names.some(n => same(chips[i], 'Removed: ' + n))) chips.splice(i, 1);      // put right, not removed: its new card says it
    busy = false;
    // A shaping chat never offers a second habit: the shaped plan replaces the vague wish (spec 2B), so no Try chip there.
    const sug = !inShape && typeof out.suggest?.name === 'string' ? cut(out.suggest.name.replace(/[\r\n\t]+/g, ' ').trim(), 38) : '';
    const fresh = sug && S.habits.filter(h => !h.check).length < HABITS && !S.habits.some(h => same(h.name, sug)) && !recent(S, sug);
    if (fresh) S.offered = [...(S.offered || []), { n: sug, at: Date.now() }].slice(-20);
    const m = { r: 'm', t: out.reply, chips, at: Date.now(), ...(cards.length ? { cards } : {}), ...(fresh ? { sug } : {}) };
    const [f, more] = answers(out.chips, plan, ss, out.reply);
    Object.assign(m, f); S.chat.push(m);
    if (more) S.chat.push(more);
  }
  S.chat = S.chat.slice(-60);
  C.save(); draw();
  if (!C.el.isConnected) C.refresh?.();                          // left the chat before the reply: update home
}
