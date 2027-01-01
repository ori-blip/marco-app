// An iPhone's screen, opened from the icon (solo.css, --H): there the window may say it is shorter than what we draw on.
export const ios = () => document.documentElement.classList.contains('ios');
// How much of the page the keyboard covers.
export function keys(vv) { const k = Math.round(innerHeight - vv.height - vv.offsetTop); return k < 1 ? 0 : k + (ios() ? Math.max(0, document.body.clientHeight - innerHeight) : 0); }
