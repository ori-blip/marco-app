// Marco is alive on home: his eyes follow a finger, stroking him for a moment closes them and he leans into it, now and then a tap surprises, and late at
// night, with nothing left to do, he sleeps. Only his face changes here (strings on top of the generated face.js) and only transform and opacity move, so
// it stays smooth on a slow phone. Hops and the like move the ring with him, leaning and spinning go around his centre: nothing he wears ever touches the
// ring (qa/ui/solo/looks.mjs). app.js decides when; with "reduce motion" on he does none of it (he still sleeps, but lies still).
const line = d => `<path d="${d}" stroke="#3A2436" stroke-width="4.6" fill="none" stroke-linecap="round"/>`;
const OPEN = ['M62 108Q73 96 84 108', 'M138 108Q127 96 116 108'], SHUT = ['M62 104Q73 114 84 104', 'M138 104Q127 114 116 104'];
// Asleep: from his happy face. One eye open, or a wink: from a face with open eyes. The z's come last, on the finished face: they stay out of his looks.
export const sleeping = svg => OPEN.reduce((s, d, i) => s.replace(d, SHUT[i]), svg);
const oneEye = (svg, d) => { let n = 0; return svg.replace(/<g class="eye"[\s\S]*?<\/g>/g, m => (n++ ? line(d) : m)); };
export const peeking = svg => oneEye(svg, SHUT[1]), winking = svg => oneEye(svg, OPEN[1]);
export const zs = svg => svg.replace(/<\/svg>\s*$/, '<g fill="#F6EEF3" font-weight="700" opacity=".85" class="zs"><text x="184" y="34" font-size="22">z</text><text x="198" y="14" font-size="16">z</text></g></svg>');

// A group of its own around the breathing one, to turn him in. (Chrome doesn't paint a turn on the element that breathes: measured 2026-12-29.)
export const turning = svg => svg.replace('<g class="mb">', '<g class="tn"><g class="mb">').replace(/<\/svg>\s*$/, '</g></svg>');

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// About one tap in 15 surprises, never the same one twice in a row. A wink needs open eyes: not on the waiting face and the sad one.
const KINDS = ['sneeze', 'hic', 'spin', 'wink']; let last = '';
export function surprise(wink = true, r = Math.random) { if (still() || r() >= 1 / 15) return null; const l = KINDS.filter(k => k !== last && (wink || k !== 'wink')); return (last = l[Math.floor(r() * l.length)]); }
export const LASTS = { sneeze: 1300, hic: 1100, spin: 1100, wink: 1000 };      // ms until his own face is back
export const drops = () => `<div class="snz" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i style="--z:${5 + i % 3 * 3}px;--x:${(i - 3.5) * 20}px;--y:${50 + i % 3 * 18}px"></i>`).join('')}</div>`;

// home() = Marco's .mw while home is what you see and he is awake, or null · look() = what he wears · pet(true / false) = being stroked, or no longer · quiet() = this touch was no tap
export function alive({ home, look, pet, quiet }) {
  let down = null, path = 0, on = false, x0 = 0, y0 = 0, ev = null, raf = 0, idle, moved = null;
  const reach = () => { const l = look(); return l === 'glasses' ? [2, 1, 1] : l === 'mustache' ? [5, 5, 1] : [7, 5, 5]; };      // sideways, up, down: his eyes stay behind the glasses and above the mustache
  const back = () => { clearTimeout(idle); if (raf) cancelAnimationFrame(raf); raf = 0; ev = null; if (moved?.isConnected) { moved.querySelectorAll('.eye,.eye>*').forEach(e => { e.style.transform = ''; }); const b = moved.querySelector('.mbox .tn'); if (b) b.style.transform = ''; } moved = null; };
  const frame = () => { raf = 0; const m = ev && home(); if (!m) return; const r = m.getBoundingClientRect(), x = (ev[0] - r.left) / r.width * 2 - 1, y = (ev[1] - r.top) / r.height * 2 - 1, d = Math.max(1, Math.hypot(x, y)), b = m.querySelector('.mbox .tn'); if (!b) return;
    moved = m; b.style.transform = `rotate(${(on ? Math.max(-1, Math.min(1, x)) * 9 : x / d * 3).toFixed(2)}deg)`; if (on) return;
    const [w, up, dn] = reach(), t = (a, c) => `translate(${(x / d * a).toFixed(2)}px,${(y / d * c).toFixed(2)}px)`;
    m.querySelectorAll('.mbox .eye').forEach(e => { if (e.hasAttribute('clip-path')) for (const c of e.children) c.style.transform = t(Math.min(w, 3), Math.min(y > 0 ? dn : up, 3)); else e.style.transform = t(w, y > 0 ? dn : up); });      // under a heavy lid the eye moves, the lid stays
    clearTimeout(idle); if (down == null) idle = setTimeout(back, 2500); };
  const see = e => { ev = [e.clientX, e.clientY]; raf ||= requestAnimationFrame(frame); };
  const mine = e => { const m = home(); return m && m.contains(e.target) && !e.target.closest('.vis') ? m : null; };
  document.addEventListener('pointerdown', e => { if (!e.isPrimary || still() || !mine(e)) return; down = e.timeStamp; path = 0; on = false; x0 = e.clientX; y0 = e.clientY; see(e); }, { passive: true });
  document.addEventListener('pointermove', e => { if (!e.isPrimary || still()) return; if (down != null) { path += Math.hypot(e.clientX - x0, e.clientY - y0); x0 = e.clientX; y0 = e.clientY; if (!on && e.timeStamp - down > 650 && path > 90 && home()) { on = true; pet(true); } } if (home()) see(e); else if (moved) back(); }, { passive: true });
  const up = e => { if (!e.isPrimary) return; const was = down; down = null; if (was != null && (e.timeStamp - was > 350 || path > 14)) quiet(); if (on) { on = false; const m = moved; setTimeout(() => { if (down == null && moved === m) back(); pet(false); }, 500); } else back(); };
  document.addEventListener('pointerup', up, { passive: true }); document.addEventListener('pointercancel', up, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { if (down == null) back(); });
}
