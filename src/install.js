// Marco on the home screen: which phone is this, and what it's shown. app.js decides when (install steps, 2026-12-24).
// iPhone: a home-screen app keeps its own storage, apart from Safari, so the steps come first, before a habit is added in the
// wrong place. Whoever has habits in Safari already brings them over with the backup code. Android shares its storage with the
// browser, so there the offer waits for the first tick. A computer is never asked. The look is the old Marco app's (.fr, base.css).
import { marco } from './face.js';

const UA = navigator.userAgent, ANDROID = /Android/.test(UA);
const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);     // an iPad says it's a Mac
// Opened inside another app (a link in Instagram): no home screen from there, and its storage is its own too.
const INSIDE = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/.test(UA) || (IOS && !/Safari\//.test(UA));
const onHome = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;      // opened from his icon

// 'no' = Not now, 'in' = it's there. Kept beside S, never in it: a backup goes to other phones.
const KEY = 'solo-install';
const answer = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const keep = v => { try { localStorage.setItem(KEY, v); } catch {} };
export const notNow = () => { if (answer() !== 'in') keep('no'); };
if (onHome()) keep('in');                                  // Android's browser shares this: it doesn't offer him again there

let offer = null;                                          // Android's own one-tap question, when the browser has one
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; if (answer() === 'in') keep('no'); });   // it asks again: he was taken off
addEventListener('appinstalled', () => { offer = null; keep('in'); });

// 'ios' | 'inside' | 'tap' | 'menu', or null: nothing to do (on the home screen already, or a computer without the one-tap question).
export const place = () => (onHome() ? null : INSIDE ? 'inside' : IOS ? 'ios' : offer ? 'tap' : ANDROID && answer() !== 'in' ? 'menu' : null);
const phone = () => (IOS || ANDROID) && !answer() && !!place();
export const askFirst = () => phone() && (IOS || INSIDE);  // before anything else
// Somebody new said "I'm in" to a friend: first where Marco will live, or an empty Marco waits there later. Whoever has habits here already stays here.
export const inviteFirst = anew => anew && ['ios', 'inside'].includes(place());
export const askLater = () => phone() && !IOS && !INSIDE;  // after the first tick

// How Marco greets on the very first open (hello.js): an iPhone, or a browser inside another app, has met him on the steps already.
export const greeting = () => (!IOS && !INSIDE ? 'hi' : onHome() ? 'moved' : 'stay');

// The phone's own question. True = he's on the home screen now.
export async function tap() {
  const e = offer; offer = null; if (!e) return false;     // it can be used once
  try { e.prompt(); if ((await e.userChoice).outcome !== 'accepted') return false; } catch { return false; }
  keep('in'); return true;
}
// code = a friend's code that waits here: a copied link takes it along.
export const address = (code = '') => location.origin + location.pathname.replace(/index\.html$/, '') + (code ? '#friend=' + code : '');

const ic = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#F6EEF3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SHARE = ic('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>'), ADD = ic('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>');
const how = (...rows) => `<div class="how">${rows.map((r, i) => `<div><i>${i + 1}</i><span>${r}</span></div>`).join('')}</div>`;
const IPHONE = [`Tap <b>Share</b> ${SHARE}<small>Not there? Tap <b>•••</b> first</small>`, `Scroll to <b>Add to Home Screen</b> ${ADD}`];
const TITLE = 'Add me to your<br>home screen';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PEOPLE = ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M17.5 14.2A5 5 0 0 1 21.5 19"/>');      // home's sign for Friends
// The friend's code, in the step that copies it: it has to be typed in the app on the home screen, which knows nothing of this browser.
const own = code => `<b class="cd">${esc(code.slice(0, 4))}-${esc(code.slice(4))}</b>`;

// at: a place(), or 'done'. bring = habits in this Safari already. save: 'wait' | 'ok' | 'fail', their backup. note: one line above the button.
// friend: { code } = he just said "I'm in" to a friend's invitation: the code goes along. joined = he is in already.
export function installHtml(at, { bring = false, save = 'wait', note = '', friend = null, joined = false } = {}) {
  const hello = joined ? ['You’re in.', 'Now add me to your home screen.'] : [TITLE, 'I’ll open like an app, one tap away.'], [title, text, steps, act, button] = {
    done: ['Found my spot', 'I’m on your home screen now. <b>Open me there.</b>', '', 'instno', 'Done'],
    tap: [...hello, '', 'instadd', 'Add to home screen'],
    menu: [...hello, how('Open the browser’s <b>menu</b>', 'Tap <b>Add to Home screen</b><small>Or <b>Install</b></small>'), '', ''],
    inside: [`Open me in ${IOS ? 'Safari' : 'Chrome'}`, 'I can’t get to your home screen from in here.', how('Tap <b>•••</b>', 'Tap <b>Open in browser</b>'), 'instlink', 'Copy link'],
    ios: bring ? [TITLE, 'I start empty there. Your code brings it all.', how('<b>Copy</b> your code below', ...IPHONE, 'There: <b>I have a code</b>, paste it'), save === 'wait' ? '' : 'instcode', { wait: 'Saving your habits…', ok: 'Copy my code', fail: 'Try again' }[save]]
      : friend ? ['Almost in', 'On iPhone I live on your <b>home screen</b>.', how(`<b>Copy</b> your code ${own(friend.code)}`, ...IPHONE, 'Open <b>Marco</b>, tap <b>I have a code</b>'), 'instfr', 'Copy code']
      : ['Hi, I’m Marco', 'I live on your home screen. Put me there <b>first</b>, so your habits don’t get lost.', how(...IPHONE, 'Open <b>Marco</b> from there'), '', ''],
  }[at];
  return `<div class="wash" style="--mood:#2E6B57;--top:#1C2A23"></div><div class="fr fit inst"><div class="mid"><div class="mk">${marco(5, 0, 0)}</div><h2>${title}</h2><p>${text}</p>${steps}</div>
    <div class="foot2"><div class="hint" role="status" style="text-wrap:balance">${note || (at === 'ios' && friend && !bring ? `Already have me? Open me, tap Friends ${PEOPLE}, then I have a code.` : '&nbsp;')}</div>${button ? `<button type="button" class="go${act ? '' : ' wait'}"${act ? ` data-act="${act}"` : ' disabled'}>${button}</button>` : ''}<div class="quiet">${at === 'done' ? '&nbsp;' : '<button type="button" class="lnk" data-act="instno">Not now</button>'}</div></div></div>`;
}
