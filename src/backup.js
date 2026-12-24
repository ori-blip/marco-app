// Cloud backup (Ori, 2026-12-17). Everything is locked on the phone before it leaves (AES-GCM), with a key made
// from the backup code (S.bk: 20 random letters, its own code, never sent anywhere; S.secret is NOT used because
// nudges and chat send it to the cloud). The cloud stores only the locked box under a hash of the code, so it
// can't read your data, and nobody can find your box without the code. Restore = type the code on any phone.
import { FN_BACKUP } from './config.js';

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
  const r = await fetch(FN_BACKUP, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'down');
  return j;
};

export const lastBackup = () => +localStorage.getItem(LAST) || 0;
// Tries that failed in a row (the data health alert, spec 5d rule 2: "the last 2 tries failed"). Offline doesn't count:
// the app works offline by design, and 3+ days without a backup is caught by the age rule.
export const fails = () => +localStorage.getItem(FAIL) || 0;

// force = "Back up now": send even when nothing changed since the last backup.
export async function push(S, apikey, force = false) {
  if (!FN_BACKUP || !codeOk(S.bk)) return false;
  try {
    const text = JSON.stringify(S), sig = hex(await hash(JSON.stringify({ ...S, seen: 0, health: 0 })));   // opens / alerts aren't a change
    if (!force && sig === localStorage.getItem(SIG)) return true;   // nothing real changed (just opened): don't overwrite
    const { id, key } = await keys(S.bk), iv = crypto.getRandomValues(new Uint8Array(12));
    const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
    await call({ put: { id, blob: b64(iv) + '.' + b64(box) } }, apikey);
    localStorage.setItem(LAST, String(Date.now())); localStorage.setItem(SIG, sig); localStorage.removeItem(FAIL);
    return true;
  } catch (e) {
    if (navigator.onLine !== false) localStorage.setItem(FAIL, String(fails() + 1));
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
    const [iv, box] = blob.split('.').map(unb64);
    const state = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, box)));
    if (!state || !Array.isArray(state.habits) || typeof state.days !== 'object') throw 0;
    state.bk = normCode(code);                                    // keep backing up to the same box
    return { state, at };
  } catch { throw new Error('bad'); }
}

// Back up a few seconds after the last change, and right away when the app goes to the background.
let timer = null, pending = null;
export function schedule(S, apikey) {
  pending = () => push(S, apikey).catch(() => {});
  clearTimeout(timer); timer = setTimeout(() => { const f = pending; pending = null; f?.(); }, 8000);
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending) { clearTimeout(timer); const f = pending; pending = null; f(); } });
