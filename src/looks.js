// What a Marco wears: one thing, or nothing. face.js is generated and stays as it is, so a look goes on top of a finished face:
//   wear(svg, look)      the look on any face made by face.js or friends-face.js (an unknown one, or none, changes nothing)
//   crowned(svg, look)   a crown for Monday's page; what sits on the head makes room for it, glasses, a mustache, a bow tie and a flower stay
//   okLook(x)            is it one of ours?      LOOKS = [[look, its name on screen], ...] in their order on the page
// It goes into the group that breathes and hops with him (.mb), so it moves along. Everything stays inside the ring: the farthest point is 97.3 from
// his centre (100, 100), the ring starts at 99 (measured in every movement: qa/ui/solo/looks.mjs). The colours are off-white, light gray and plum:
// never one that means a mood. The mood must show under each of them, also at 30 px (qa/ui/solo/looks.mjs).
// The data is S.look (none = not there): saved with his own things, in the backup and the account, never sent to a desk Marco.
import { marco } from './face.js';

const P = '#2B1A2A', W = '#F6EEF3', M = '#7A5A78', L = '#D8CBD6', HEAR = ['#BDB6C3', '#5F5566'];      // the headphones and their pads: the only place with their colours
const DRAWN = {
  glasses: `<g fill="rgba(255,255,255,.18)" stroke="${P}" stroke-width="4"><circle cx="73" cy="106" r="18.6"/><circle cx="127" cy="106" r="18.6"/><path d="M91.6 103.5Q100 98.5 108.4 103.5M54.8 101.5L17 93M145.2 101.5L183 93" fill="none" stroke-linecap="round"/></g>`,
  cap: `<path d="M12.5 71A92 92 0 0 1 181 56Q98 43 12.5 71Z" fill="${W}"/><path d="M93 9Q74 26 71 54M97 9Q132 22 137 50" stroke="${L}" stroke-width="3" fill="none"/><path d="M90 53Q142 42 184 57Q191 66 180 67Q140 58 93 67Q82 60 90 53Z" fill="${M}"/><rect x="87" y="6" width="16" height="8" rx="4" transform="rotate(-4 95 10)" fill="${M}"/>`,
  beanie: `<path d="M16 62A92 92 0 0 1 184 62Q100 36 16 62Z" fill="${W}"/><path d="M62 19Q50 32 47 48M100 10V40M138 19Q150 32 153 48" stroke="${L}" stroke-width="3" fill="none"/><path d="M19 56Q100 28 181 56L183 67Q100 42 17 67Z" fill="${M}" stroke="${M}" stroke-width="5" stroke-linejoin="round"/><circle cx="100" cy="15" r="11" fill="${M}"/>`,
  mustache: `<g fill="${P}" stroke="${P}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M100 134C105 127 116 128 124 134C130 138 136 139 142 136C137 144 123 149 112 146C106 144 102 141 100 138Z"/><path d="M137 139C147 137 152 130 148 125C144 121 139 125 142 129" fill="none" stroke-width="4"/><g transform="matrix(-1 0 0 1 200 0)"><path d="M100 134C105 127 116 128 124 134C130 138 136 139 142 136C137 144 123 149 112 146C106 144 102 141 100 138Z"/><path d="M137 139C147 137 152 130 148 125C144 121 139 125 142 129" fill="none" stroke-width="4"/></g></g>`,
  headband: `<path d="M19 65Q100 41 181 65L174 46Q100 23 26 46Z" fill="${W}"/><path d="M22 58Q100 34 178 58" stroke="${M}" stroke-width="5" fill="none"/>`,
  headphones: `<path d="M12.6 92A87.8 87.8 0 0 1 187.4 92" stroke="${HEAR[0]}" stroke-width="9.6" fill="none"/><rect x="7" y="80" width="24" height="50" rx="12" fill="${HEAR[0]}"/><rect x="169" y="80" width="24" height="50" rx="12" fill="${HEAR[0]}"/><rect x="25" y="86" width="11" height="38" rx="5.5" fill="${HEAR[1]}"/><rect x="164" y="86" width="11" height="38" rx="5.5" fill="${HEAR[1]}"/>`,
  bow: `<path d="M100 167L67 152Q60 168 67 184ZM100 167L133 152Q140 168 133 184Z" fill="${W}" stroke="${W}" stroke-width="6" stroke-linejoin="round"/><rect x="91" y="157" width="18" height="20" rx="7" fill="${M}"/>`,
  flower: `<g transform="translate(143 47) scale(.92)">${[0,72,144,216,288].map(a=>`<ellipse cx="0" cy="-15" rx="10.5" ry="14" transform="rotate(${a})" fill="${W}"/>`).join('')}<circle r="9" fill="${P}"/></g>`,
};
const CROWN = `<g transform="translate(22 31) scale(.78)"><path d="M62 22L56 -20L80 0L100 -28L120 0L144 -20L138 22Q100 10 62 22Z" fill="#F2BE3A" stroke="#F2BE3A" stroke-width="6" stroke-linejoin="round"/><path d="M66 21Q100 10 134 21" stroke="#B9851A" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
const ON_HEAD = ['cap', 'beanie', 'headband', 'headphones'], END = /<\/g>\s*<\/svg>\s*$/;      // the last group of a face is .mb

export const LOOKS = [['glasses', 'Glasses'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['headband', 'Headband'], ['headphones', 'Headphones'], ['bow', 'Bow tie'], ['flower', 'Flower'], ['mustache', 'Mustache']];
export const okLook = x => LOOKS.some(([k]) => k === x);
export const lookName = x => LOOKS.find(([k]) => k === x)?.[1] ?? 'Plain';
// .wns: with something on, the whole picture breathes, ring and all, so what he wears never comes nearer to it (solo.css). With the mustache he has no mouth, in any mood.
// With the glasses on: eyebrows 6 higher, and each eye (with its lid) in the middle of its lens and a touch smaller, so there is air all round. He still
// looks sideways: that is in the white dots. The eye goes into an outer group, so blinking and following a finger (on .eye) work as before.
const BROW = /<path d="M\d+ (?:[78]\d|90)[LQ][^>]*>/g, EYE = /<g class="eye"[\s\S]*?<\/g>|<path d="M\d+ 10[458][LQ][^>]*>/g;
const midOf = m => { const e = /<ellipse cx="([\d.]+)"/.exec(m); if (e) return +e[1]; const [, a, b] = /d="M([\d.]+)[^"]*?([\d.]+) [\d.]+"/.exec(m); return (+a + +b) / 2; };
const specs = s => s.replace(BROW, m => `<g transform="translate(0 -6)">${m}</g>`).replace(EYE, m => { const x = midOf(m); return `<g transform="translate(${x < 100 ? 73 : 127} 106) scale(.9) translate(${-x} -106)">${m}</g>`; });
const MOUTH = /<path d="M(?:8|9)\d 1[234]\d[^>]*>/;
const put = (svg, d) => (d ? String(svg).replace('class="msvg"', 'class="msvg wns"').replace(END, () => `${d}</g></svg>`) : svg);
export const wear = (svg, look) => put(look === 'mustache' ? String(svg).replace(MOUTH, '') : look === 'glasses' ? specs(String(svg)) : svg, okLook(look) ? DRAWN[look] : '');
export const crowned = (svg, look) => put(ON_HEAD.includes(look) ? svg : wear(svg, look), CROWN);

// ---------- the page "Your Marco" (Settings): one tap tries it on, another takes it off, "Wear it" keeps it ----------
const X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
export const bigLook = look => wear(marco(5), look);
export const lookPage = now => `<div class="wash" style="--mood:#3A3340;--top:#1B1419"></div><div class="bd du lkp" data-look="${now}">
  <div class="bd-top"><button type="button" class="ib" data-act="pgback" aria-label="Close">${X}</button><b class="ttl">Your Marco</b></div>
  <div class="lkm"><div class="lkb">${bigLook(now)}</div><div class="lkg">${LOOKS.map(([k, n]) => `<button type="button" class="lk" data-act="look" data-v="${k}" aria-pressed="${k === now}" aria-label="${n}">${wear(marco(5), k)}</button>`).join('')}</div></div>
  <div class="bd-foot"><div class="acts"><button type="button" class="go" data-act="lookon">Wear it</button></div><div class="quiet">&nbsp;</div></div></div>`;
