// What's working (Ori, 2026-12-17, design/solo/build/whats-working-v9.png): your habits in a row, each with what it
// does for you, and how great nights lead to good days. Only proven links (brain.js insights). Back closes it.
import { NEED_DAYS } from './brain.js';
import { HEALTH, shortName } from './voice.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F6EEF3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
const line = (d, c = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const BED = line('<path d="M3 19V6M3 15h18v4M21 15v-2.5A3.5 3.5 0 0 0 17.5 9H11v6"/><circle cx="7" cy="11.5" r="1.8"/>');
const SUN = line('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>');

// "by 11pm" and "10 pages" stay together when a name takes two lines (like on the home tiles).
const glue = n => n.replace(/\b(by|at|before|after|until|till) (\d)/gi, '$1\u00a0$2').replace(/(\d[\d,.:]*(?:[ap]m)?) (?=[A-Za-z])/gi, '$1\u00a0');
let el = null;
// The line under the title stays one line, no "…", and each column's words fit their column (3 habits on a small phone): smaller
// letters, one size for a whole row. Measured from the full size as the page opens, and again when the app's own letters have
// arrived: on slow internet the page can be open before them, and they are wider than the ones shown meanwhile.
function fitWorks() {
  if (!el?.isConnected) return;
  // A long name takes two lines, and then every column gets the same room, so the rows below stay level.
  const bs = [...document.querySelectorAll('.wk-c b')]; for (const b of bs) b.style.minHeight = ''; const tall = Math.max(0, ...bs.map(b => b.offsetHeight)); for (const b of bs) b.style.minHeight = tall + 'px';
  // The line at the bottom drops its last part before it would be cut.
  const ft = document.querySelector('.wk-foot'); if (ft) { const all = ft.dataset.all.split(' · '); do ft.textContent = all.join(' · '); while (ft.scrollWidth > ft.clientWidth && all.length > 1 && all.pop()); }
  for (const [q, min] of [['.wk>.wk-sub', 12], ['.wk-n', 18], ['.wk-c>span', 11]]) {
    const ns = [...document.querySelectorAll(q)]; if (!ns.length) continue; for (const n of ns) n.style.fontSize = '';
    let f = parseFloat(getComputedStyle(ns[0]).fontSize);
    while (ns.some(n => n.scrollWidth > n.clientWidth) && f > min) { f -= .5; for (const n of ns) n.style.fontSize = f + 'px'; }
  }
}
document.fonts?.addEventListener?.('loadingdone', fitWorks);
export function openWorks({ I, icon, onClose, ticked = () => false }) {
  if (el?.isConnected) return;
  // Today counts here as soon as it is ticked: what was done a minute ago is never "New". (The links themselves wait for the whole day.)
  I = { ...I, habits: I.habits.map(h => ({ ...h, days: h.days + (ticked(h.id) ? 1 : 0) })) };
  const cols = I.habits.slice(0, 3), proven = I.habits.filter(h => h.good), testing = I.habits.filter(h => !h.proven);
  const names = proven.map(h => h.name), flat = cols.find(h => h.flat && !h.proven);
  // Nothing to compare (spec 5d rule 6): a habit done (almost) every planned day, or (almost) never, has no other days.
  const sub = !proven.length ? (flat ? HEALTH.flat(shortName(flat), flat.flat === 'all') : `Marco watches each for ~${NEED_DAYS} days`)
    : names.length === 1 ? `${names[0]} ${proven[0].to === 'sleep' ? 'gets you better sleep' : 'makes your good days'}`
    : `${names.slice(0, 2).join(' and ')} make your good days`;
  const col = h => {
    const left = Math.max(0, NEED_DAYS - h.days);
    const lit = h.proven, warm = h.proven && !h.good;
    // Nothing to compare: "Daily / no other days", or (a `do` habit) "Too few / to compare": data words, never a count.
    const big = lit ? h.big : h.flat ? (h.flat === 'all' ? 'Daily' : 'Too few') : h.days >= NEED_DAYS ? 'Not yet' : h.days ? `Day ${h.days}` : 'New';
    const small = lit ? h.small : h.flat ? (h.flat === 'all' ? 'no other days' : 'to compare') : h.days >= NEED_DAYS ? 'no clear effect' : h.days ? `of ~${NEED_DAYS}` : 'tick it to start';
    return `<div class="wk-c${lit ? ' on' : ''}${warm ? ' warm' : ''}">
      <div class="wk-b">${icon(h.id)}</div><b>${glue(esc(h.name))}</b><i class="wk-l"></i>
      <div class="wk-n serif">${esc(big)}</div><span>${esc(small)}</span>
      ${!lit && !h.flat && h.days && left ? `<div class="wk-p"><i style="width:${Math.round(h.days / NEED_DAYS * 100)}%"></i></div>` : ''}</div>`;
  };
  const wait = testing.find(h => h.days && h.days < NEED_DAYS);
  const foot = `${I.days ? `From ${I.days} day${I.days === 1 ? '' : 's'} of you` : 'Just getting started'}${wait ? ` · ${esc(wait.name)} needs ~${NEED_DAYS - wait.days} more` : ''}${I.habits.length > 3 ? ` · +${I.habits.length - 3} more watched` : ''}`;
  el = document.createElement('div');
  el.className = 'wk';
  el.innerHTML = `<div class="wk-top"><a class="wk-bk" role="button" aria-label="Back">${BACK}</a></div>
    <div class="wk-eye">What’s working</div>
    <h1 class="serif">${proven.length ? 'Your good-day recipe' : 'Still learning you'}</h1>
    <div class="wk-sub">${esc(sub)}</div>
    <div class="wk-mid"><i style="flex:1"></i>
      ${cols.length ? `<div class="wk-card" style="grid-template-columns:repeat(${cols.length},minmax(0,1fr))">${cols.map(col).join('')}</div>` : '<div class="wk-sub" style="text-align:center">Add a habit to start</div>'}
      ${I.chain ? `<i style="flex:.43"></i><div class="wk-chain"><div class="wk-m">${BED}</div><span class="wk-ar">→</span><div class="wk-m">${SUN}</div>
        <div><b>${I.chain.night} nights, good days</b><span><em>${esc(I.chain.big)}</em> ${esc(I.chain.small)}</span></div></div><i style="flex:1.57"></i>` : '<i style="flex:1"></i>'}
    </div>
    <div class="wk-foot" data-all="${foot}">${foot}</div>`;
  document.body.appendChild(el);
  fitWorks(); document.fonts?.ready.then(fitWorks);
  requestAnimationFrame(() => el.classList.add('on'));
  history.pushState({ works: 1, pg: window.soloDepth?.() || 0 }, '');
  el.querySelector('.wk-bk').onclick = () => history.back();
  el._done = onClose;
}
addEventListener('popstate', () => {
  if (!el?.isConnected || history.state?.works) return;                 // only when Back goes below this page
  const e = el; el = null; e.classList.remove('on'); setTimeout(() => e.remove(), 220); e._done?.();
});
