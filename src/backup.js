// Cloud backup (Ori, 2026-12-17). Everything is locked on the phone before it leaves (AES-GCM), with a key made
// from the backup code (S.bk: 20 random letters, its own code, never sent anywhere; S.secret is NOT used because
// nudges and chat send it to the cloud). The cloud stores only the locked box under a hash of the code, so it
// can't read your data, and nobody can find your box without the code. Restore = type the code on any phone.
import { ACCOUNTS, FN_BACKUP } from './config.js';

const enc = new TextEncoder(), dec = new TextDecoder();
const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const LAST = 'solo-backup-at', SIG = 'solo-backup-sig', FAIL = 'solo-backup-fail';

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';                   // no 0/O, 1/I/L: easy to read out
export const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(20)); return [...r].map(b => ABC[b % 31]).join('').replace(/(.{5})(?!$)/g, '$1-'); };
export const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{5})(?!$)/g, '$1-');
export const codeOk = c => /^([A-HJKMNP-Z2-9]{5}-){3}[A-HJKMNP-Z2-9]{5}$/.test(normCode(c));
async function keys(code) {
  const c = normCode(code);
  const id = hex(await hash('solo-backup-id:' + c));
  const key = await crypto.subtle.importKey('raw', await hash('solo-backup-key:' + c), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { id, key };
}
const call = async (body, apikey) => {
  const text = JSON.stringify(body), r = await fetch(FN_BACKUP, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey }, body: text, keepalive: document.hidden && text.length < 62000 });      // keepalive: it finishes after he has left the app
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw Object.assign(new Error(j.error || 'down'), { at: j.at, iv: j.iv });
  return j;
};

// ---------- two phones on one box (accounts) ----------
// What this phone knows of its box, beside S: { bk, on: it looks before it writes (once signed in), at: the box's time as this phone last
// wrote or read it, word for word, ivs: the first part of what it sent (an answer that got lost must not look like another phone),
// newer: the time of the other phone's newer one }. While newer stands nothing is written, until he has picked.
const BOX = 'solo-backup-box', NEVER = '1970-01-01T00:00:00Z', TWO = ACCOUNTS !== 'off'; let hear = null, off = false;
const box = bk => { let r = null; try { r = TWO && JSON.parse(localStorage.getItem(BOX)); } catch {} return r?.bk === bk ? r : { bk, on: r?.on }; };
const note = (bk, o) => { if (TWO) try { localStorage.setItem(BOX, JSON.stringify({ ...box(bk), ...o })); } catch {} };
export const newer = bk => box(bk).newer || null;
export const told = f => { hear = f; };                          // called when the other phone turns out to be newer
export const watch = bk => note(bk, { on: 1 });                    // signed in: from now on it never writes without having looked
export const at = bk => box(bk).at;
// A deletion of the account that was never answered: nothing goes out until that's clear (account.js). hold = asks, true: still not clear
let hold = null; export const holds = f => { hold = f; };
export const saw = (bk, at) => { if (!TWO) return; note(bk, { at, newer: undefined }); if (at) localStorage.setItem(LAST, String(Date.parse(at))); };
export const keepMine = (bk, at) => note(bk, { at: at ?? newer(bk) ?? box(bk).at, newer: undefined });      // "Keep this phone's": the next save writes over what he was told of (at: what he keeps a copy of), nothing later
// A box this phone has no time of (it was saved before there were accounts, by this phone or by an older one with the same code): is what's
// in it this phone's own last save, or the other phone's? Exactly the same text as the last save, or its first part;
// only where neither is known the time decides.
async function first(bk, id, key, apikey) {
  const { blob, at } = await call({ get: { id } }, apikey), sig = localStorage.getItem(SIG); if (!blob) return { at: NEVER, own: true }; if (box(bk).ivs?.includes(blob.split('.')[0])) return { at, own: true };
  if (!sig) return { at, own: Date.parse(at) < lastBackup() + 3 * 60e3 };
  try { return { at, own: await sigOf(await unlock(blob, key)) === sig }; } catch { return { at, own: false }; }
}
const other = (bk, at) => { note(bk, { newer: at }); hear?.(); return Object.assign(new Error('newer'), { at }); };
async function send(bk, id, key, blob, apikey) {
  if (box(bk).on && !box(bk).at) { const { at, own } = await first(bk, id, key, apikey); if (!own) throw other(bk, at); note(bk, { at }); }
  note(bk, { ivs: [...(box(bk).ivs ?? []), blob.split('.')[0]].slice(-8) });
  for (let n = 0; ; n++) {
    const { on, at } = box(bk);
    try { const r = await call({ put: { id, blob, ...(on && at ? { was: at } : {}) } }, apikey); note(bk, { at: r.at }); return; }
    catch (e) {
      if (e.message !== 'newer') throw e;
      if (n < 2 && box(bk).ivs?.includes(e.iv)) { note(bk, { at: e.at }); continue; }      // it's his own: saved, only the answer got lost
      throw other(bk, e.at);
    }
  }
}

export const lastBackup = () => +localStorage.getItem(LAST) || 0;
// Tries that failed in a row (the data health alert, spec 5d rule 2: "the last 2 tries failed"). Offline doesn't count:
// the app works offline by design, and 3+ days without a backup is caught by the age rule.
export const fails = () => +localStorage.getItem(FAIL) || 0;

// What Marco read from a photo goes along, the photo itself stays on this phone (Ori, 2027-01-01). They were the only big thing here: with enough of them
// the cloud refused the whole box.
export const slim = S => (S.chat?.some(m => m.photo) ? { ...S, chat: S.chat.map(({ photo, photos, ...m }) => m) } : S);
const sigOf = async S => hex(await hash(JSON.stringify({ ...S, seen: 0, health: 0 })));   // opens / alerts aren't a change
async function unlock(blob, key) { const [iv, shut] = blob.split('.').map(unb64); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, shut))); }

let failAt = 0;
// force = "Back up now": send even when nothing changed since the last backup.
export async function push(S0, apikey, force = false) {
  const S = slim(S0);
  if (!FN_BACKUP || !codeOk(S.bk) || off) return false;
  if (await hold?.()) throw new Error('held'); if (newer(S.bk)) throw new Error('newer');
  try {
    const text = JSON.stringify(S), sig = await sigOf(S);
    if (!force && sig === localStorage.getItem(SIG)) return true;   // nothing real changed (just opened): don't overwrite
    const { id, key } = await keys(S.bk), iv = crypto.getRandomValues(new Uint8Array(12));
    const shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
    await send(S.bk, id, key, b64(iv) + '.' + b64(shut), apikey);
    localStorage.setItem(LAST, String(Date.now())); localStorage.setItem(SIG, sig); localStorage.removeItem(FAIL);
    return true;
  } catch (e) {
    // One try cut off by leaving the app, or three in a row in a lift, is no trouble worth telling him: it counts when it goes on for a while.
    if (navigator.onLine !== false && e.message !== 'newer' && !(document.hidden && !force) && (force || !fails() || Date.now() - failAt > 10 * 60e3)) { failAt = Date.now(); localStorage.setItem(FAIL, String(fails() + 1)); }
    throw e;
  }
}

// Returns { state, at } or throws 'none' (no backup for that code) / 'bad' (couldn't open it) / network errors.
export async function pull(code, apikey) {
  if (!codeOk(code)) throw new Error('code');
  const { id, key } = await keys(code);
  const { blob, at } = await call({ get: { id } }, apikey);
  if (!blob) throw new Error('none');
  try {
    const state = await unlock(blob, key);
    if (!state || !Array.isArray(state.habits) || typeof state.days !== 'object') throw 0;
    state.bk = normCode(code);                                    // keep backing up to the same box
    return { state, at };
  } catch { throw new Error('bad'); }
}

// Back up a few seconds after the last change, and right away when the app goes to the background.
// One that failed is tried again by itself: after 15 seconds, then a minute, 5, and every 15; and at once when he is back in the app or online.
let timer = null, pending = null, again = null, turn = 0, last = null;
const go = () => { clearTimeout(again); again = null; if (off || !last) return; return push(...last).then(() => { turn = 0; }, e => { if (['newer', 'held'].includes(e.message) || off) return; clearTimeout(again); again = setTimeout(go, [15, 60, 300, 900][Math.min(turn++, 3)] * 1000); }); };
const back = () => { if (again && !document.hidden) { clearTimeout(again); again = setTimeout(go, 1000); } };
export function schedule(S, apikey) {
  if (off) return;
  last = [S, apikey]; pending = go;
  clearTimeout(timer); timer = setTimeout(() => { const f = pending; pending = null; f?.(); }, 8000);
}
// Right before a backup takes this phone's place: what still waits belongs to the old state and must never land on the new box.
export const stop = () => { off = true; clearTimeout(timer); clearTimeout(again); pending = null; };
export const forget = () => { for (const k of [LAST, SIG, FAIL, BOX]) localStorage.removeItem(k); };
addEventListener('online', back);
addEventListener('visibilitychange', () => { back(); if (document.visibilityState === 'hidden' && pending) { clearTimeout(timer); const f = pending; pending = null; f(); } });
