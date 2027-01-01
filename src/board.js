// The boards in the chat with Marco (Ori, 2026-12-31): a meal just logged, what is left of today's food, the week, and anything else they count.
// Marco only says which one ("board" with v = "food"): the numbers come from the phone's own log, so he can't get them wrong and it costs a few words.
// A card is kept in its message as numbers, so an older one still shows what was true then. Nothing here changes data.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const MACROS = [['p', 'Protein'], ['f', 'Fats'], ['c', 'Carbs'], ['fi', 'Fiber']], KEYS5 = ['kcal', 'p', 'f', 'c', 'fi'];
const ok = v => Number.isFinite(+v) && +v > 0 ? Math.min(+v, 20000) : 0, say = n => Math.round(n).toLocaleString('en-US'), pct = (a, g) => (g > 0 ? Math.min(100, Math.max(0, Math.round(a / g * 1000) / 10)) : 0);

// "850|43|34|93|5" (or only the first ones, or a part left empty) -> { kcal, p, f, c, fi }; null = no numbers.
export function parts(to) {
  const x = String(to ?? '').replace(/\s/g, '').split('|'); if (x.length > 5 || x.some(v => !/^(\d{1,5}(\.\d+)?)?$/.test(v))) return null;
  return Object.fromEntries(KEYS5.map((k, i) => [k, x[i] ? Math.round(+x[i]) : null]).filter(([, v]) => v != null));
}
// What a list of foods adds up to. A macro one of them doesn't know (logged before 2026-12-31) is null: no number beats a wrong one.
export const total = l => Object.fromEntries(KEYS5.map(k => [k, k !== 'kcal' && l.some(x => x[k] == null) ? null : Math.round(l.reduce((a, x) => a + ok(x[k]), 0))]));
// The goals they gave, and the usual split of the calories for the ones they didn't (protein a fifth, fats 30%, carbs the rest, fiber 14 g per 1,000).
export function goals(S) {
  const g = S.goals ?? {}, kcal = ok(g.kcal); if (!kcal) return Object.fromEntries(KEYS5.map(k => [k, ok(g[k]) || null]));
  const p = ok(g.p) || Math.round(kcal * .2 / 4), f = ok(g.f) || Math.round(kcal * .3 / 9), c = ok(g.c) || Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)) || null;
  return { kcal, p, f, c, fi: ok(g.fi) || Math.min(38, Math.round(kcal * .014)) };
}
const foods = (S, d) => (S.days[d]?.food || []);

// ---------- the cards, as numbers ----------
export function logCard(S, d, today, items) {
  const l = foods(S, d), g = goals(S).kcal, e = total(l).kcal;
  return { k: 'log', d, it: items.map(x => ({ ...x })), ...(d === today ? { e, ...(g ? { g } : {}) } : { old: 1 }) };
}
export const foodCard = (S, d, today) => ({ k: 'food', d, ...(d === today ? {} : { old: 1 }), e: total(foods(S, d)), g: goals(S), l: foods(S, d).map(x => [x.n, Math.round(ok(x.kcal))]) });
export function weekCard(S, today) {
  const at = new Date(today + 'T12:00'), back = (at.getDay() + 6) % 7, two = n => String(n).padStart(2, '0');
  const days = [...Array(back + 1).keys()].map(i => { const x = new Date(at); x.setDate(at.getDate() - i); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; });
  const r = S.habits.filter(h => !h.check && !h.paused).map(h => [h.name, days.filter(k => S.days[k]?.done?.[h.id]).length, h.goal || [...Array(7).keys()].filter(i => h.days == null || h.days >> i & 1).length || 7]);
  return { k: 'week', r };
}
// Something they count: "Water|5|8|glasses;..." -> [[name, now, goal, unit]], 5 lines at most.
export function lines(to) {
  const r = String(to ?? '').split(';').map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => { const [n, a, g, u = ''] = x.split('|').map(y => y.trim()), num = v => (/^\$?\d{1,9}(\.\d{1,2})?$/.test((v ?? '').replace(/,/g, '')) ? +v.replace(/[$,]/g, '') : null);
    return [n?.slice(0, 24), num(a), num(g), u.slice(0, 10)]; });
  return r.length && r.every(([n, a, g]) => n && a != null && g > 0) ? r : null;
}
// What Marco reads about them.
export const goalLine = S => { const g = S.goals; return g && KEYS5.some(k => g[k]) ? `food goals a day (kcal|protein|fats|carbs|fiber): ${KEYS5.map(k => g[k] ?? '').join('|')}; the app works out the empty ones: ${KEYS5.map(k => goals(S)[k] ?? '').join('|')}` : 'food goals a day: none set (if they are in remembered, set them now with goals)'; };
export const boardLine = (S, clean) => (S.boards?.length ? [`boards they keep (last change): ${S.boards.map(b => `"${clean(b.n)}" (${b.d}) ${b.r.map(x => x.map(y => clean(String(y))).join('|')).join(';')}`).join(' · ')}`] : []);

// ---------- drawn ----------
const bar = p => `<div class="bd-b"><i style="width:${p}%"></i></div>`, CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const dayName = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' });
const four = f => `<div class="mc">${MACROS.map(f).join('')}</div>`, one = (v, n, more = '') => `<div><b>${v}</b><small>${n}</small>${more}</div>`;
const seg = (a, g) => (g <= 12 && Number.isInteger(g) ? `<div class="bd-s">${Array.from({ length: g }, (_, i) => `<i${i < a ? ' class="on"' : ''}></i>`).join('')}</div>` : bar(pct(a, g)));
const row = (n, a, g, u = '') => { const m = u === '$'; return `<div class="bd-r"><p><span>${esc(n)}</span><i><b>${m ? '$' : ''}${a.toLocaleString('en-US')}</b> <em>/ ${m ? '$' : ''}${g.toLocaleString('en-US')}${u && !m ? ' ' + esc(u) : ''}</em></i></p>${seg(a, g)}</div>`; };
function food(c) {
  const { e, g } = c, left = g.kcal ? g.kcal - e.kcal : null, C = 226.2, p = pct(e.kcal, g.kcal), goal = !c.old && left != null;
  if (c.old && !c.l.length) return `<div class="hr"><div><em>${dayName(c.d)}</em>Nothing logged that day</div></div>`;
  const head = c.old ? dayName(c.d) : left == null ? 'Eaten today' : left < 0 ? 'Over today' : 'Left today';
  const ring = !g.kcal ? '' : `<svg viewBox="0 0 84 84" fill="none" stroke-width="8" stroke-linecap="round" role="img" aria-label="${say(e.kcal)} of ${say(g.kcal)} calories eaten"><circle cx="42" cy="42" r="36" class="r0"/>${p > 0 ? `<circle cx="42" cy="42" r="36" class="r1" stroke-dasharray="${(C * p / 100).toFixed(1)} ${C}" transform="rotate(-90 42 42)"/>` : ''}<text x="42" y="43" class="n">${say(goal ? e.kcal : g.kcal)}</text><text x="42" y="56" class="w">${goal ? 'eaten' : 'goal'}</text></svg>`;
  const cell = ([k, n]) => { if (e[k] == null) return one('–', n, g[k] ? bar(0) : ''); if (!goal || !g[k]) return one(`${say(e[k])}g`, n, g[k] ? bar(pct(e[k], g[k])) : ''); const l = g[k] - e[k]; return one(`${l < 0 ? '+' : ''}${say(Math.abs(l))}g`, n, bar(pct(e[k], g[k]))); };
  const l = c.l.slice(-6), rest = c.l.length - l.length;
  return `<div class="hr"><div><em>${head}</em><b>${say(goal ? Math.abs(left) : e.kcal)}</b><small>Calories</small></div>${ring}</div>${four(cell)}${l.length ? `<div class="bd-l">${rest ? `<p><span>${rest} more</span><span>${say(c.l.slice(0, rest).reduce((a, x) => a + x[1], 0))}</span></p>` : ''}${l.map(([n, k]) => `<p><span>${esc(n)}</span><span>${say(k)}</span></p>`).join('')}</div>` : `<div class="bd-l"><p><span>Nothing logged yet</span></p></div>`}`;
}
function log(c, S) {
  const gone = c.it.every(x => !foods(S, c.d).some(y => y.i === x.i)), many = c.it.length > 1, t = total(c.it), left = c.g ? c.g - c.e : null;
  const line = (n, k) => `<div class="lg-t"><span>${esc(n)}</span><b>${say(k)}<i>cal</i></b></div>`;
  return { gone, h: `<em>${gone ? 'Not counted' : CHECK + 'Logged' + (c.old ? ` for ${dayName(c.d)}` : '')}</em>${c.it.map(x => line(x.n, ok(x.kcal))).join('')}${many ? line('Together', t.kcal).replace('lg-t', 'lg-t sum') : ''}${four(([k, n]) => one(t[k] == null ? '–' : `${say(t[k])}g`, n))}${gone || c.old ? '' : `<div class="lg-f">${left == null ? '' : bar(pct(c.e, c.g))}<p><b>${say(left == null ? c.e : Math.abs(left))}</b> calories ${left == null ? 'eaten' : left < 0 ? 'over' : 'left'} today</p></div>`}` };
}
export function cardHtml(c, S) {
  try {
    if (c.k === 'log') { const { gone, h } = log(c, S); return `<div class="ch-bd lg${gone ? ' gone' : ''}">${h}</div>`; }
    if (c.k === 'food') return `<div class="ch-bd">${food(c)}</div>`;
    const own = c.r.length === 1 && c.k !== 'week' && c.r[0][0].toLowerCase() === c.n.toLowerCase();      // one line with the board's own name says it once
    return `<div class="ch-bd">${own ? '' : `<h4>${esc(c.k === 'week' ? 'This week' : c.n)}</h4>`}${c.r.length ? c.r.map(x => row(...x)).join('') : '<div class="bd-l"><p><span>No habits yet</span></p></div>'}</div>`;
  } catch { return ''; }                                         // one broken card never hides the chat
}
