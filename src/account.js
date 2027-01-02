// account.js - sign in with a name and a password (Ori, 2026-12-27; design/solo/account/BUILD.md). No e-mail anywhere, so nobody can reset a
// password: the backup code is the other way back. The account keeps one thing, this person's backup code; the rest is backup.js as always.
// The password is only ever in its field and on its way to solo-account: never kept, never in an address, never logged.
// Loaded only when somebody signs in or is signed in. Its own sign-in ("solo-auth"): never "marco-auth", where the link to a desk Marco lives.
// app.js gives it its hands in init(); what it remembers on this phone is described there (acc).
import { CLOUD, FN_ACCOUNT } from './config.js';
import * as B from './backup.js';

const MIN = 60e3, AUTH = 'solo-auth', esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let H = null, db = null, busy = false;
export const init = hands => { H = hands; };
const SAY = { net: 'No connection. Try again.', down: 'That didn’t work. Try again later.', limit: 'Too many tries today. Try tomorrow.', bad: 'Couldn’t open that backup.', busy: 'Too many tries. Wait a few minutes.',
  taken: 'That name is taken. Is it yours?', wrong: 'Wrong name or password.', name: '3 to 20 letters or numbers.', pass: '8 letters or more.', easy: 'Too easy to guess.', long: 'That password is too long.', old: 'That’s not your old password.', maybe: 'Sign in. Try the new password first.', changed: 'Changed. Sign in with the new one.', auth: 'Sign in once more, please.', first: 'Couldn’t save this phone first. Try again.' };
// The line under the title. err: something is wrong, it stands out; typing on brings back what stood there.
const say = (t, err = false) => { const e = document.querySelector('#sheet .acs'); if (!e) return; e.dataset.was ??= e.textContent; e.textContent = t; e.classList.toggle('err', err); }, wrong = t => say(t, true);
const calm = () => { const e = document.querySelector('#sheet .acs.err'); if (e?.dataset.was) say(e.dataset.was); };

// ---------- the line to the cloud ----------
const soon = (u, o) => fetch(u, { ...o, signal: o?.signal ?? AbortSignal.timeout?.(15e3) });      // a weak signal: after 15 seconds it counts as failed
const auth = async () => (db ??= (await import('./supabase.js')).createClient(CLOUD.url, CLOUD.key, { global: { fetch: soon }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: AUTH } })).auth;
const lost = e => navigator.onLine === false || !e.status || e.status >= 502;      // nobody answered: never "signed out"
const wipe = () => { for (const k of ['', '-user', '-code-verifier']) localStorage.removeItem(AUTH + k); };
const ask = async (body, tok) => { const r = await soon(FN_ACCOUNT, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLOUD.key, ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); return r.ok && !j.error ? j : { ...j, error: j.error || 'down' }; };
async function call(body) {
  if (navigator.onLine === false) return { error: 'net' };
  try {      // (an old sign-in is renewed first, and the library tries that for half a minute)
    const { data, error } = await Promise.race([auth().then(a => a.getSession()), new Promise((_, no) => setTimeout(no, 12e3))]), tok = data?.session?.access_token;
    if (error && (lost(error) || error.status === 429 || error.status >= 500)) return { error: 'net' }; if (!tok) return over();
    const j = await ask(body, tok); return ['auth', 'who'].includes(j.error) ? over() : j;
  } catch { return { error: 'net' }; }
}
// The sign-in as it is now, for a chat that runs on Ori's key (solo-chat). '' = it is over. No connection = throws.
export async function token() {
  const { data, error } = await Promise.race([auth().then(a => a.getSession()), new Promise((_, no) => setTimeout(no, 12e3))]), tok = data?.session?.access_token;
  if (error && (lost(error) || error.status === 429)) throw error; if (!tok) { over(); return ''; } return tok;
}
// A name and a password go in, a sign-in comes back, and the library keeps that one. how: 'join' (a new account) | 'in'.
async function enter(how, name, pass) {
  if (navigator.onLine === false) return { error: 'net' };
  try { const a = await auth(), r = await ask({ [how]: { name, pass } }); return r.error ? r : await hold(a, r) ? r : { error: 'net' }; } catch { return { error: 'net' }; }
}
const hold = async (a, { access_token, refresh_token }) => !(await a.setSession({ access_token, refresh_token })).error;
// As in solo-account: letters of any script, digits, . - _ and single spaces inside, 3 to 20 of them. A password: 8 to 72 bytes.
const NAME = /^[\p{L}\p{M}\p{Nd}._-]+( [\p{L}\p{M}\p{Nd}._-]+)*$/u;
const nameOk = s => { const n = s.normalize('NFKC').trim(), l = [...n].length; return l >= 3 && l <= 20 && NAME.test(n); }, badPass = p => { const n = new TextEncoder().encode(p.normalize('NFC').trim()).length; return n < 8 ? 'pass' : n > 72 ? 'long' : ''; };
const over = () => { wipe(); H.keep({ in: 0, over: 1, todo: undefined, other: undefined }); return { error: 'auth' }; };      // it ended (signed out, or deleted on the other phone): this phone goes on as before

// ---------- the account's code and this phone's ----------
// Answers 'saved' (this phone's is in it now) | 'same' | 'gone' (it was deleted, only the answer got lost) | 'new' (nothing under this name, and nothing here either) | 'back' (everything is on its way back,
// the app opens again) | 'which' (two Marcos: he picks) | what went wrong. quiet = by itself: it never takes the screen away from him.
let going = null;
export const settle = (o = {}) => (going ??= look(o).finally(() => { going = null; }));
async function look({ quiet = false, start = false }) {
  let r = await call({ get: 1 }), first = false; const { del } = H.acc();
  if (del && r.error === 'auth') { await gone(); return 'gone'; } if (r.error) return r.error; H.keep({ look: Date.now(), chat: r.chat ? 1 : 0 });
  if (del) {      // was it deleted? The code is still there: no. Only the sign-in is left: the rest of it goes too
    if (!r.code) { r = await call({ delete: 1 }); if (r.error && r.error !== 'auth') return r.error; await gone(); return 'gone'; } H.keep({ del: undefined }); }
  if (!r.code) {
    if (H.isNew() && !start) return 'new';
    r = await call({ put: { code: H.S.bk } }); if (r.error && r.error !== 'other') return r.error; first = !r.error;
  }
  const code = first ? H.S.bk : r.code;
  if (code === H.S.bk) { const { other } = H.acc(); if (other && other !== code) stash(other); H.keep({ todo: undefined, other: undefined }); B.watch(code); return await save(first) ? (first ? 'saved' : 'same') : first && !B.newer(code) ? 'later' : 'same'; }
  if (!H.isNew()) { H.keep({ other: code, todo: undefined }); return 'which'; }
  if (quiet && !H.free()) return 'wait';
  try { const { state, at } = await B.pull(code, CLOUD.key); if (!H.isNew()) { H.keep({ other: code, todo: undefined }); return 'which'; } H.keep({ todo: undefined }); await H.putBack(state, at); return 'back'; }
  catch (e) { if (e.message !== 'none') return e.message === 'bad' ? 'bad' : 'net'; }
  H.S.bk = code; H.persist(); H.keep({ todo: undefined }); B.watch(code); return 'new';      // a code with nothing behind it: this phone goes on under it
}
const stash = (...codes) => { const l = [...(H.S.bks ?? []).filter(c => !codes.includes(c)), ...codes].filter(c => c !== H.S.bk).slice(-5); if (l.length) { H.S.bks = l; H.persist(); } };      // the code of what he didn't pick
const save = async force => { try { return await B.push(H.S, CLOUD.key, force); } catch { return false; } };

// ---------- the sheets ----------
const form = (name, input, go) => `<form data-form="${name}" novalidate>${input}<button class="pri" type="submit">${go}</button></form>`;
const links = (...l) => `<div class="ac2">${l.map(([a, t, cls = '']) => `<div class="lnk${cls}" data-act="${a}" role="button">${t}</div>`).join('')}</div>`;
const sheet = (h, sub, body, only = false) => (only ? H.onlySheet : H.sheet)(`<h3>${h}</h3><div class="soft acs" role="status">${sub}</div>${body}`);
const focus = id => setTimeout(() => document.getElementById(id)?.focus(), 60), field = id => document.getElementById(id);
// A field. New passwords and old ones are named, so the phone offers the right thing to fill in, and to save after a real submit.
const nameIn = (name = H.acc().name ?? '') => `<input id="acn" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="60" placeholder="Name" aria-label="Name" value="${esc(name)}">`;
// A new one stands there to be read: nobody can reset it, so a slip has to be seen.
const passIn = (id, what, isNew) => `<div class="pw"><input id="${id}" name="${id}" type="${isNew ? 'text' : 'password'}" autocomplete="${isNew ? 'new' : 'current'}-password" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${what}" aria-label="${what}"><button type="button" class="sho" data-act="acshow" aria-label="Show ${what.toLowerCase()}" aria-pressed="${!!isNew}">${isNew ? 'Hide' : 'Show'}</button></div>`;
function signSheet({ set = false, note = '', only = false } = {}) {
  sheet('Sign in', 'And it’s all back.', form('acsign', nameIn() + passIn('acp', 'Password'), 'Sign in') + links(['acforgot', 'Forgot it?'], ...(set ? [['acnew', 'New account']] : []), ['close', 'Not now']), only); if (note) wrong(note);
}
function joinSheet({ offer = false, set = false } = {}) {
  sheet(offer ? 'Keep your progress safe' : 'Create account', 'New phone? Sign in and it’s all back.', form('acjoin', nameIn('') + passIn('acp', 'Password', true), 'Create account') + links(...(set ? [['backup', 'Backup code']] : []), ['acin', 'Sign in'], ['close', 'Not now']));
}
export const offer = () => joinSheet({ offer: true });
const forgot = () => { if (!H.isNew()) return sheet('Forgot it?', 'Everything is still on this phone.', '<div class="acts"><div class="pri" data-act="acnew" role="button">New account</div></div>' + links(['backup', 'Backup code'], ['close', 'Not now']));
  sheet('Forgot it?', 'Nobody can reset it. Use your backup code.', form('accode', '<input id="acc" class="cd" maxlength="24" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Your backup code" aria-label="Your backup code">', 'Get it all back') + links(['close', 'Not now'])); focus('acc'); };
// The hidden name tells the phone whose password it is.
const passSheet = () => { sheet('Change password', 'Your other phones sign in again.', form('acpass', `<input type="text" name="username" autocomplete="username" value="${esc(H.acc().name)}" readonly hidden>` + passIn('aco', 'Old password') + passIn('acp', 'New password', true), 'Change password') + links(['close', 'Cancel'])); focus('aco'); };
const press = t => { const b = document.querySelector('#sheet .pri'); if (!b) return () => {}; const was = b.textContent; b.textContent = t; b.toggleAttribute('data-busy', true); return () => { b.textContent = was; b.removeAttribute('data-busy'); }; };
const cover = () => document.querySelectorAll('#sheet .sho[aria-pressed="true"]').forEach(show);      // hidden before it goes, or the phone won't offer to save it
const asWas = () => document.querySelectorAll('#sheet .sho').forEach(b => { if ((b.getAttribute('aria-pressed') === 'true') !== (b.previousElementSibling.autocomplete === 'new-password')) show(b); });      // it didn't go through: as the sheet came
function show(b) { const i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on); }
const clean = () => document.querySelectorAll('#sheet .pw input').forEach(i => { i.value = ''; });      // a closed sheet still stands in the page

async function sign(how) {
  if (busy) return; const n = field('acn'), p = field('acp'), name = n.value.trim(), pass = p.value; n.setAttribute('value', name);
  if (!nameOk(name)) { wrong(SAY.name); return n.focus(); } if (!pass && document.activeElement === n) return p.focus(); const no = badPass(pass); if (no) { wrong(SAY[no]); return p.focus(); }
  busy = true; cover(); const done = press('One moment…'), r = await enter(how, name, pass); busy = false; done();
  if (r.error) { if (p.isConnected && H.sheetUp()) { asWas(); wrong(SAY[r.error] ?? SAY.down); if (r.error === 'taken') mine(); (r.error === 'taken' ? n : p).focus(); } else clean(); return; }
  H.keep({ name: r.name || name, in: 1, chat: undefined, over: undefined, tell: how === 'join' ? 1 : undefined, todo: 1, other: undefined, del: undefined, no: 1 }); H.S.acNo = 1; H.persist(); await finish({ start: how === 'join' }); clean();
}
// The name is taken, maybe by himself: the way in stands out.
const mine = () => { const l = document.querySelector('#sheet [data-act="acin"]'); l?.classList.add('lav'); };
let maybe = false;                                         // a new password was sent and nobody answered: it may count already
async function change() {
  if (busy) return; const o = field('aco'), p = field('acp'); if (!o.value) return o.focus(); if (!p.value && document.activeElement === o) return p.focus(); const no = badPass(p.value); if (no) { wrong(SAY[no]); return p.focus(); }
  busy = true; cover(); const done = press('One moment…'), r = await call({ pass: { old: o.value, new: p.value } }), kept = !r.error && r.access_token && await auth().then(a => hold(a, r)).catch(() => false); busy = false; done();
  if (r.error === 'net') maybe = true; if (r.error === 'auth') return signSheet({ note: maybe ? SAY.maybe : SAY.auth, only: true });
  if (r.error) { if (o.isConnected && H.sheetUp()) { asWas(); wrong(r.error === 'wrong' ? SAY.old : SAY[r.error] ?? SAY.down); (r.error === 'wrong' ? o : p).focus(); } else clean(); return; }
  maybe = false; clean(); if (!kept) { over(); return signSheet({ note: SAY.changed, only: true }); } H.closeSheet(); H.toast('Password changed.'); H.render();
}
async function byCode() {
  if (busy) return; const i = field('acc'); if (!B.codeOk(i.value)) { wrong('That code doesn’t look right.'); return i.focus(); } if (B.normCode(i.value) === H.S.bk) return wrong('That’s this phone’s own code.');
  busy = true; const done = press('Looking for it…'), no = await H.find(i.value); if (!no && i.isConnected && H.sheetUp()) { try { await H.found(); } finally { busy = false; } return; } busy = false; done(); if (no && i.isConnected && H.sheetUp()) wrong(no);
}
// Signed in, whatever comes next: nothing to go back to.
async function finish(o) {
  busy = true; const done = press('One moment…'), r = await settle(o); busy = false; done(); if (r === 'back') return; if (r === 'gone') { H.closeSheet(); return H.render(); }
  H.hello(); H.render(); if (r === 'which') return which(); if (r === 'auth') return signSheet({ note: SAY.auth, only: true });
  const ok = { saved: 'Saved to your account.', same: 'You’re signed in.', later: 'Signed in. I’ll save as soon as I can.' }[r]; if (ok && tell(r === 'later' ? 'Signed in, not saved yet' : H.isNew() ? 'You’re in' : undefined)) return; if (ok) { H.closeSheet(); H.toast(ok); return H.render(); }
  if (r === 'new') return sheet('You’re in', 'Nothing is saved under this name yet.', '<div class="acts"><div class="pri" data-act="acstart" role="button">Start fresh</div></div>' + links(['acother', 'Other name']), true);
  sheet(H.isNew() ? 'Not back yet' : 'Not saved yet', { net: 'You’re in, but there’s no connection.', down: 'You’re in, but that didn’t work.' }[r] ?? SAY[r] ?? SAY.net, '<div class="acts"><div class="pri" data-act="acretry" role="button">Try again</div></div>' + links(['close', 'Later']), true);
}

// Once, after a new account: the only other way back, while there is somebody to read it.
const codeSheet = title => sheet(title, 'Forgot your password? This code works too.', `<div class="bk-code">${H.S.bk}</div><div class="acts"><div class="pri" data-act="accopy" role="button">Copy backup code</div></div>` + links(['close', 'Done']), true);
export function tell(title = 'Saved to your account') { const A = H.acc(); if (!A.tell || !A.in || A.todo) return false; H.keep({ tell: undefined }); codeSheet(title); return true; }

// ---------- two that differ: he picks, and the other one is kept ----------
let found = null, two = false;                             // two: both under the same code, this phone and his other one. Else the account has another code
const count = S => { const d = Object.values(S.days ?? {}).filter(D => Object.keys(D?.done ?? {}).length || D?.sleep != null || D?.day != null).length, h = (S.habits ?? []).filter(x => !x.check).length; return `${d} day${d === 1 ? '' : 's'}, ${h} habit${h === 1 ? '' : 's'}`; };
const ago = at => { const m = Math.round((Date.now() - Date.parse(at)) / MIN); return m < 2 ? 'saved just now' : m < 60 ? `saved ${m} min ago` : m < 1440 ? `saved ${Math.round(m / 60)} h ago` : `saved ${Math.round(m / 1440)} days ago`; };
const choice = (v, name, sub, go = '') => `<div class="set"${go ? ` data-act="acpick" data-v="${v}" role="button"` : ''}><b>${name}<i class="sub soft">${sub}</i></b><span class="go">${go}</span></div>`;
async function which(same = false) {
  two = same; sheet('Which progress?', 'Pick one. The other one is kept.', `${choice('phone', 'This phone', same ? count(H.S) : `${count(H.S)}, ${H.saved()}`, 'Use this')}<div id="acf">${theirs('Looking…')}</div>` + links(...(same ? [] : [['acother', 'Other name']]), ['close', 'Later']), true); await peek();
}
const theirs = (sub, go) => choice('account', two ? 'Your other phone' : `<span class="acl"><span>${esc(H.acc().name)}</span>’s account</span>`, sub, go);      // whose: it may be somebody else's. A button only when a tap does something
async function peek() {
  const c = two ? H.S.bk : H.acc().other, put = (...x) => { const e = field('acf'); if (e) e.innerHTML = theirs(...x); }; if (!c) return; found = null; put('Looking…');
  try { const { state, at } = await B.pull(c, CLOUD.key); found = { state, at }; put(`${count(state)}, ${ago(at)}`, 'Use this'); }
  catch (e) { if (e.message === 'none') put('Nothing saved there'); else if (e.message === 'bad') put(SAY.bad); else put('No connection', 'Try again'); }
}
async function pick(v) {
  if (busy) return; if (v === 'account' && !found) { busy = true; await peek(); busy = false; return; } if (two) { H.closeSheet(); return newest(v === 'account'); }
  const { other } = H.acc(); if (!other) return H.closeSheet(); busy = true; say('One moment…');
  try {
    if (v === 'account') {                                 // this one is saved first, or it would be gone
      if (!await save(true)) return wrong(SAY.first); await H.putBack(found.state, found.at); return;
    }
    stash(other);                                          // before it goes out: the answer may get lost, or the app closed right now
    const r = await call({ put: { code: H.S.bk, was: other } });
    if (r.error === 'other') { H.keep({ other: r.code }); busy = false; return which(); } if (r.error) return r.error === 'auth' ? signSheet({ note: SAY.auth, only: true }) : wrong(SAY[r.error] ?? SAY.down);
    H.keep({ other: undefined, todo: undefined }); B.watch(H.S.bk); H.save(); const ok = await save(true); H.closeSheet(); H.toast(ok ? 'Saved to your account.' : 'Signed in. I’ll save as soon as I can.'); H.render();
  } finally { busy = false; }
}
// Two phones, one account: "Your other phone has newer progress." Use it here · Keep this phone's. Either way the other one is kept on this phone.
async function newest(use) {
  if (busy) return; busy = true; const bk = H.S.bk;
  try {
    if (use) { H.toast('One moment…', true); H.render(); } const { state, at } = await B.pull(bk, CLOUD.key).catch(e => { if (e.message === 'none' || (!use && e.message === 'bad')) return {}; throw e; });
    if (use && state) return await H.putBack(state, at, null, 2);
    if (state) { H.keepCopy(state, at); stash(...(state.bks ?? [])); } B.keepMine(bk, at); const ok = await save(true); if (!B.newer(bk)) H.toast(use ? 'It’s gone. I kept this phone’s.' : ok ? 'Saved. This phone’s it is.' : 'I’ll save it as soon as I can.', use || !ok); H.render();
  } catch (e) { H.toast(SAY[e.message] ?? SAY.net, true); H.render(); }
  finally { busy = false; }
}
// Backup > "Get your other progress back": all that is kept, the newest first. Copies on this phone, and the boxes of codes he had.
let olds = [];
export async function old() {
  olds = [...H.kept().map(k => ({ state: k.state, at: k.at, copy: k.id })).reverse(), ...[...(H.S.bks ?? [])].reverse().map(code => ({ code }))];
  sheet('Your other progress', 'Pick one to get it back.', olds.map((o, i) => `<div id="aco${i}">${oldRow(o, i)}</div>`).join('') + links(['close', 'Close'])); await Promise.all(olds.map((o, i) => o.code && lookUp(o, i)));
}
const oldRow = (o, i, sub = 'Looking…', go = '') => (o.state ? choice(i, count(o.state), ago(o.at), 'Get it') : choice(i, 'From before', sub, go)).replace('acpick', 'acold');
async function lookUp(o, i) {
  let x = ['No connection', 'Try again']; try { Object.assign(o, await B.pull(o.code, CLOUD.key)); } catch (e) { if (e.message === 'none') x = ['Nothing saved there']; else if (e.message === 'bad') x = [SAY.bad]; } const e = olds[i] === o && field('aco' + i); if (e) e.innerHTML = oldRow(o, i, ...x);
}
const getOld = i => { const o = olds[i]; if (!o) return; return o.state ? H.ask({ state: o.state, at: o.copy ? B.at(H.S.bk) : o.at, copy: o.copy }) : lookUp(o, i); };

// ---------- Settings > Account ----------
const account = () => { const row = (a, name, sub, cls = '') => `<div class="set${cls}" data-act="${a}" role="button"><b>${name}<i class="sub soft">${sub}</i></b><span class="go">›</span></div>`;
  sheet('Account', esc(H.acc().name), row('backup', 'Backup code', 'Works without signing in too') + row('acchange', 'Change password', 'You need the old one') + row('acout', 'Sign out', 'This phone keeps everything') + row('acdel', 'Delete account', 'And the backup we keep', ' red') + links(['close', 'Close'])); };
// name: it stays on this phone, so Settings leads back in (over: 2). Without it nothing of the account is left here.
async function out(name) { try { await (await auth()).signOut({ scope: 'local' }); } catch {} wipe(); H.keep({ name, in: 0, over: name ? 2 : undefined, tell: undefined, todo: undefined, other: undefined, del: undefined }); }      // 'local': the other phones stay signed in
// The answer may get lost: del stays until it's clear (look), and no backup goes out meanwhile. It would make the box again.
async function remove() {
  if (busy) return; if (navigator.onLine === false) return wrong(SAY.net);
  busy = true; const had = H.acc().del; H.keep({ del: 1 }); const done = press('Deleting…'), r = await call({ delete: 1 }); busy = false; done();
  if (r.error && !(r.error === 'auth' && had)) { if (['auth', 'limit'].includes(r.error)) H.keep({ del: had }); return r.error === 'auth' ? signSheet({ note: SAY.auth, only: true }) : wrong(SAY[r.error] ?? SAY.down); }
  await gone(); H.closeSheet(); H.render();
}
async function gone() { await out(); B.forget(); H.S.bk = B.newCode(); H.save(); H.toast('Deleted. This phone goes on.', true); }      // a new code: the one we knew opens nothing any more

export async function act(a, el) {
  if (a === 'acshow') return show(el);
  if (busy) return;
  if (a === 'acsign') return sign('in'); if (a === 'acjoin') return sign('join'); if (a === 'acpass') return change(); if (a === 'accode') return byCode();
  if (a === 'acin') { const n = H.sheetUp() && field('acn')?.value.trim(); signSheet(); if (n) field('acn').setAttribute('value', n); return focus(n ? 'acp' : 'acn'); }      // from "Create account": the name he typed comes along
  if (a === 'acfirst') { joinSheet(); return focus('acn'); }      // the very first page
  if (a === 'acset') { if (H.acc().over) signSheet({ set: true }); else joinSheet({ set: true }); return focus(field('acn').value ? 'acp' : 'acn'); }
  if (a === 'acnew') { joinSheet({ set: true }); return focus('acn'); } if (a === 'acforgot') return forgot(); if (a === 'acchange') return passSheet();
  if (a === 'accopy') { const ok = await H.copy(H.S.bk), b = document.querySelector('#sheet [data-act="accopy"]'); if (b) { if (ok) b.textContent = 'Copied'; say(ok ? 'Keep it somewhere safe.' : 'Hold the code to copy it.'); } return; }
  if (a === 'acretry') return H.sheetUp() && document.querySelector('#sheet .acs') ? finish() : (sheet(H.isNew() ? 'Not back yet' : 'Not saved yet', 'One moment…', '', true), finish());
  if (a === 'acstart') return finish({ start: true }); if (a === 'acother') { await out(); H.hello(); H.render(); signSheet({ only: true, set: !H.isNew() }); return focus('acn'); }
  if (a === 'acwhich') return which(); if (a === 'acnewer') return which(true); if (a === 'acold') return getOld(+el.dataset.v); if (a === 'acpick') return pick(el.dataset.v); if (a === 'acuse') return newest(true); if (a === 'ackeep') return newest(false);
  if (a === 'acopen') return account(); if (a === 'acout') { await out(H.acc().name); H.closeSheet(); H.toast('Signed out. It’s all still here.', true); return H.render(); }
  if (a === 'acdel') return sheet('Delete your account?', 'Your name and your online backup go.<br>This phone keeps everything.', '<div class="acts"><div class="pri" data-act="close" role="button">Keep it</div></div>' + links(['acgone', 'Delete account', ' red'])); if (a === 'acgone') return remove();
}
addEventListener('input', e => { if (e.target.id === 'acn') e.target.setAttribute('value', e.target.value); if (e.target.closest?.('#sheet form[data-form^="ac"]')) calm(); });
addEventListener('click', e => { if (e.target.closest?.('#sheet [data-act]:not(.sho)')) asWas(); }, true);      // on to another sheet: coming back with Back, it is as it came. And Back brings the name he typed (above), never the password
addEventListener('mousedown', e => { if (e.target.closest?.('.sho')) e.preventDefault(); });      // the keyboard stays up
