// Marco on the home screen: which phone is this, and what it's shown. app.js decides when (install steps, 2026-12-24).
// iPhone: a home-screen app keeps its own storage, apart from Safari, so the steps come first, before a habit is added in the
// wrong place. Whoever has habits in Safari already brings them over with the backup code. Android shares its storage with the
// browser, so there the offer waits for the first tick. A computer is never asked. The look is the old Marco app's (.fr, base.css).
import { marco } from './face.js';
import { FN_FRIENDS, FRIENDS } from './config.js';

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
// Somebody new opened a friend's invite: first where Marco will live, or an empty Marco waits there later. Whoever has habits here already stays here.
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
// The one button for whatever comes in from outside: an invite, a desk Marco's numbers, a backup code. Without Friends only the last two.
export const PASTE = FN_FRIENDS && FRIENDS !== 'off' ? 'Paste invite' : 'I have a code';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A friend's invite in an iPhone's browser. Safari can't tell whether Marco is on the home screen already, and no link opens him there: so
// it asks, and copies the invite on that same tap. A wrong "I'm new" would make a second, empty Marco: two real buttons, and a way back.
// step: '' = the question, 'have' | 'new' = what to do then. copied: false = the phone didn't let us, so the code is there to hold.
const PAD = /iPad|Macintosh/.test(UA) ? 'iPad' : 'iPhone', STEPS = { have: ['Open Marco on your home screen', 'Tap the two people at the top', 'Paste your invite there'], new: [...IPHONE, 'Open <b>Marco</b>, tap <b>“Paste invite”</b>'] };
const pal = name => `<div class="pal">${marco(0, 0, 0)}<b>${esc(name)}</b></div>`;
function inviteHtml({ code, by, own }, step = '', copied = true) {
  const top = ([act, label, d]) => `<button type="button" class="ib" data-act="${act}" aria-label="${label}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const head = !step ? `<h2>${own ? `Add ${esc(by)} as a friend?` : `Be friends with ${esc(by)}?`}</h2><p>Do you have Marco on this ${PAD}?</p>` : copied ? '<h2>Invite copied.</h2>' : `<b class="cd">${esc(code.slice(0, 4))}-${esc(code.slice(4))}</b><p>Hold to copy.</p>`;
  return `<div class="wash" style="--mood:#3A3340;--top:#1B1419"></div><div class="bd du inst"><div class="bd-top">${top(step ? ['instback', 'Back', 'm15 18-6-6 6-6'] : ['instno', 'Close', 'M18 6 6 18M6 6l12 12'])}</div>
    <div class="du-m"><div class="vs2 twin">${pal('You')}${pal(by)}</div>${head}${step ? how(...STEPS[step]) : ''}</div>
    ${step ? '' : '<div class="bd-foot pair"><button type="button" class="go" data-act="insthas" data-v="have">Yes, I have Marco</button><button type="button" class="go off" data-act="insthas" data-v="new">No, I’m new</button></div>'}</div>`;
}

// at: a place(), or 'done'. bring = habits in this Safari already. save: 'wait' | 'ok' | 'fail', their backup. note: one line above the button.
// friend: { code, by, own } = a friend's invite (own: their lasting link) is open: it goes along. joined = he is in already.
export function installHtml(at, { bring = false, save = 'wait', note = '', friend = null, joined = false, step, copied, link = '' } = {}) {
  if (at === 'ios' && friend) return inviteHtml(friend, step, copied);
  const hello = joined ? ['You’re in.', 'Now add me to your home screen.'] : [TITLE, 'I’ll open like an app, one tap away.'], [title, text, steps, act, button] = {
    done: ['Found my spot', 'I’m on your home screen now. <b>Open me there.</b>', '', 'instno', 'Done'],
    tap: [...hello, '', 'instadd', 'Add to home screen'],
    menu: [...hello, how('Open the browser’s <b>menu</b>', 'Tap <b>Add to Home screen</b><small>Or <b>Install</b></small>'), '', ''],
    inside: [`Open me in ${IOS ? 'Safari' : 'Chrome'}`, 'I can’t get to your home screen from in here.', how('Tap <b>•••</b>', 'Tap <b>Open in browser</b>'), 'instlink', 'Copy link'],
    ios: bring ? [TITLE, 'I start empty there. Your code brings it all.', how('<b>Copy</b> your code below', ...IPHONE, `There: <b>${PASTE}</b> takes your code`), save === 'wait' ? '' : 'instcode', { wait: 'Saving your habits…', ok: 'Copy my code', fail: 'Try again' }[save]]
      : ['Hi, I’m Marco', 'I live on your home screen. Put me there <b>first</b>, so your habits don’t get lost.', how(...IPHONE, 'Open <b>Marco</b> from there'), '', ''],
  }[at];
  return `<div class="wash" style="--mood:#2E6B57;--top:#1C2A23"></div><div class="fr fit inst"><div class="mid"><div class="mk">${marco(5, 0, 0)}</div><h2>${title}</h2><p>${text}</p>${steps}</div>
    <div class="foot2"><div class="hint" role="status" style="text-wrap:balance">${note || '&nbsp;'}${link ? `<b class="cd">${esc(link)}</b>` : ''}</div>${button ? `<button type="button" class="go${act ? '' : ' wait'}"${act ? ` data-act="${act}"` : ' disabled'}>${button}</button>` : ''}<div class="quiet">${at === 'done' ? '&nbsp;' : '<button type="button" class="lnk" data-act="instno">Not now</button>'}</div></div></div>`;
}
