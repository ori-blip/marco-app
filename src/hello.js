// The very first open: Marco says hi and one habit is picked (2026-12-24). app.js decides when: only while nothing of his own is
// here (link.js untouched()). The words are in voice.js, the tests in qa/ui/solo/first-open.mjs.
import { marco, ICONS } from './face.js';
import { HELLO } from './voice.js';
import { PASTE } from './install.js';

// Each has its own icon; Move and Screens off have jokes of their own, also in the reminders (voice).
export const IDEAS = [{ name: 'Move', icon: 'gym', voice: 'move' }, { name: 'Read', icon: 'book' }, { name: 'Drink water', icon: 'drop' },
  { name: 'Stretch', icon: 'stretch' }, { name: 'Meditate', icon: 'sprout' }, { name: 'Screens off', icon: 'moon', voice: 'off' }];

const ic = k => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="rgba(246,238,243,.9)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
const SIGN = { in: '<div class="both"><button type="button" class="go own" data-act="acfirst">Create account</button><button type="button" class="go own" data-act="acin">Sign in</button></div>', todo: '<button type="button" class="lnk lav" data-act="acretry">Finish sign-in</button>',
  ok: '<span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Signed in</span>' };
// how: 'hi' | 'moved' (an iPhone met him in Safari, now he's on the home screen) | 'stay' (met there, and stayed there)
// acc: 'in' = not signed in: "Create account" left, "Sign in" right (Ori, 2027-01-01), 'todo' = he did, but nothing was found
// or the connection went: it opens where he was, 'ok' = he did.
export const helloHtml = (how, acc = '') => `<div class="wash" style="--mood:#2E6B57;--top:#1C2A23"></div><div class="fr fit hello"><div class="mid"><div class="mk">${marco(5, 0, 0)}</div><h2>${HELLO[how]}</h2><p>${HELLO.pick}</p>
    <div class="ideas">${IDEAS.map((x, i) => `<div class="idea" data-act="hpick" data-v="${i}" role="button">${ic(x.icon)}<b>${x.name}</b></div>`).join('')}<div class="idea all" data-act="hown" role="button"><b>Write my own</b></div></div></div>
    <div class="foot2">${acc === 'in' ? SIGN.in : ''}<div class="quiet">${acc === 'in' ? '' : SIGN[acc] ?? ''}<button type="button" class="lnk" data-act="hcode">${PASTE}</button></div></div></div>`;
