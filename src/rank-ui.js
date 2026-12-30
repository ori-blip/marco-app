// The rank on the screen: the badge beside a name, the page behind it (mine and a friend's), the moment of a new rank and its picture. Data in, HTML out;
// app.js opens and closes. The rules are in ranks.js, the drawing in rank-art.js. The look: rankpage2.png and rankmore.png, Ori's yes of 2026-12-29.
//   A friend's badge never comes with a number of weeks: the server doesn't know any.
import { RANKS, okBadge } from './ranks.js';
import { badgeSvg, TINT, GLOW } from './rank-art.js';
import { fits } from './friends-share.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rankName = n => RANKS[n][0];
// Beside a name. b = { n, dull }, whose = "Your" or "Sam’s". Whatever isn't a badge: nothing. A span, because it also stands inside a card that is a button.
export const badgeBy = (b, whose, name = '') => (okBadge(b) ? `<span class="rkb" data-act="rank" data-n="${b.n}" data-dull="${+b.dull}" data-name="${esc(name)}" role="button" tabindex="0" aria-label="${rankName(b.n)}${b.dull ? ', dull' : ''}. ${esc(whose)} rank.">${badgeSvg(b.n, { dull: b.dull })}</span>` : '');
// A name with its badge right behind it. Only the name gives way when there is no room.
export const named = (name, b, mine) => { const t = `<b>${esc(name)}</b>`; return okBadge(b) ? `<span class="nb">${t}${badgeBy(b, mine ? 'Your' : `${name}’s`, mine ? '' : name)}</span>` : t; };

// ---------- the page ----------
const X = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`, weeks = (n, more = '') => `${n} ${more}strong week${n === 1 ? '' : 's'}`;
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFDF74" d="M12 1.8l3 6.9 7.4.7-5.6 5 1.7 7.4-6.5-3.9-6.5 3.9 1.7-7.4-5.6-5 7.4-.7z"/></svg>', stars = n => (n ? `<span class="rk-s" role="img" aria-label="${n} star${n === 1 ? '' : 's'}">${n > 3 ? `${SPARK}<i>${n}</i>` : SPARK.repeat(n)}</span>` : '');
// The way up. A strong week adds on Monday, so with this one done the line already looks past it.
export function wayUp(v) {
  const done = !!v.week.strong, n = v.next - done, to = v.to == null ? (v.stars ? 'the next star' : 'your first star') : rankName(v.to);
  if (v.lost) return n > 0 ? `${weeks(n, v.next < 2 || done ? 'more ' : '')} win${n === 1 ? 's' : ''} ${to} back` : `${to} is back on Monday`;
  if (v.dull) return done ? 'It shines again on Monday' : 'One strong week makes it shine again';
  return n > 0 ? `${weeks(n, v.total ? 'more ' : '')} to ${to}` : `${to[0].toUpperCase()}${to.slice(1)} comes on Monday`;
}
export const thisWeek = w => (w.why ? { rest: 'On a break, this week doesn’t count', new: 'Your weeks count from Monday', few: 'Plan 3 a week to move up' }[w.why] : w.strong ? 'This week is strong' : !w.can ? 'A new week starts on Monday' : w.need === 1 ? '1 more Done makes this week strong' : `${w.need} more Dones make this week strong`);
const bar = v => { const [all, full] = v.bar, c = v.dull ? '#6F7A88' : TINT[v.rank], p = v.week.why ? 0 : Math.min(1, v.week.did / v.week.of); return `<div class="rk-b${all > 8 ? ' thin' : ''}" aria-hidden="true">${Array.from({ length: all }, (_, i) => `<i${i < full || (i === full && p >= 1) ? ` style="background:${c}"` : i === full && p > 0 ? ` style="background:linear-gradient(90deg,${c}99 ${Math.round(p * 100)}%,#332A34 0)"` : ''}></i>`).join('')}</div>`; };
const grid = (n, dull) => `<div class="rk-g">${RANKS.map(([name, w], i) => `<div class="${i === n ? 'on' : i > n ? 'no' : ''}"${i === n ? ' aria-current="true"' : ''}>${badgeSvg(i, { dull: dull && i === n })}<b>${name}</b><span>${w ? `${w} week${w === 1 ? '' : 's'}` : 'Start'}</span></div>`).join('')}</div>`;
// The three rules, told with the badge he has. Nobody falls below Bronze: up to there with Silver.
const rules = n => { const k = Math.max(2, n); return `<div class="rk-r">${[[k, false, 'Do 70% of your plan', 'That’s 1 strong week.'], [k, true, '2 weak weeks in a row', 'Your badge goes dull.'], [k - 1, false, '4 weak weeks in a row', 'You drop one rank.']].map(([i, dull, a, b]) => `<div>${badgeSvg(i, { dull })}<p><b>${a}</b><span>${b}</span></p></div>`).join('')}</div>`; };
const frame = (title, big, rest, n, dull, cls = '') => `<div class="wash" style="--mood:#120B11;--top:#120B11"></div><div class="bd rk${cls}"><div class="bd-top"><button type="button" class="ib" data-act="pgback" aria-label="Back">${X('m15 18-6-6 6-6')}</button><b class="ttl">${esc(title)}</b></div>
  <div class="rk-m"><div class="rk-h">${badgeSvg(n, { dull })}<h2 class="serif">${rankName(n)}${big}</h2>${rest}</div>${grid(n, dull)}${rules(n)}</div></div>`;
export const rankPage = v => frame('Your rank', stars(v.stars), `<p>${wayUp(v)}</p>${bar(v)}<p class="now"><b>${thisWeek(v.week)}</b></p>`, v.rank, v.dull);
export const friendRank = (name, b) => frame(`${name}’s rank`, '', '', b.n, b.dull, ' his');

// ---------- a new rank, once ----------
const head = s => (s.stars ? (s.stars === 1 ? 'First star.' : `${s.stars} stars.`) : `${rankName(s.rank)}.`);
export const rankUp = s => `<div class="rk-up" style="--glow:${GLOW[s.rank]}"><div class="rk-w">${badgeSvg(s.rank)}<h2 class="serif">${head(s)}</h2><p>${weeks(s.total)}.</p></div><div class="rk-f"><button type="button" class="go" data-act="rankshare" hidden>Share</button><button type="button" class="rk-x" data-act="pgback">Close</button></div></div>`;
// Its picture, made on this phone before anybody taps Share (an iPhone opens its sheet only right after a tap). No name in it. null = this phone can't share pictures.
const W = 1080, H = 1920, U = W / 393, load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function rankPicture(s) {
  if (!fits(new File([new Uint8Array(1)], 'marco.png', { type: 'image/png' }))) return null; await Promise.all(['600 54px Fraunces', '600 22px Inter'].map(f => document.fonts?.load(f))).catch(() => {});
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); if (!g) return null; g.fillStyle = '#120B11'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H * .38); g.scale(W * .85, H * .46); const glow = g.createRadialGradient(0, 0, 0, 0, 0, .8); glow.addColorStop(0, GLOW[s.rank]); glow.addColorStop(1, '#120B11'); g.fillStyle = glow; g.beginPath(); g.arc(0, 0, .8, 0, 7); g.fill(); g.restore();
  g.scale(U, U); g.drawImage(await load('data:image/svg+xml,' + encodeURIComponent(badgeSvg(s.rank, { size: 720 }))), 66.5, 150, 260, 260); g.textAlign = 'center'; const text = (t, y, font, c) => { g.font = font; g.fillStyle = c; g.fillText(t, 196.5, y); };
  text(head(s), 482, '600 56px Fraunces, Georgia, serif', '#F6EEF3'); text(`${weeks(s.total)}.`, 522, '600 20px Inter, system-ui, sans-serif', 'rgba(246,238,243,.8)'); text('Marco', H / U - 52, '600 26px Fraunces, Georgia, serif', 'rgba(246,238,243,.85)');
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png')), file = blob && new File([blob], 'marco.png', { type: 'image/png' }); return fits(file) ? file : null;
}
