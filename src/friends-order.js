// Friends: the order of the faces on the list, and moving them (Ori, 2026-12-31: whoever wrote stands first until it is read; press and hold moves a face, as with the habits on home).
// The order is his own (S.fr.ord, the friends' ids): friends it doesn't know yet stand at the end.
const byOrd = (l, ord) => { const at = p => { const i = ord.indexOf(p.id); return i < 0 ? ord.length : i; }; return [...l].sort((a, b) => at(a) - at(b)); };
export const inOrder = (l, ord) => { const all = byOrd(l, Array.isArray(ord) ? ord : []); return [...all.filter(p => p.n), ...all.filter(p => !p.n)]; };
// The order after a move. shown = the ids as they stood, the moved one already in its new place; news = those that are only in front because they wrote: their own place stays.
export function moved(ids, ord, shown, id, news = []) {
  const all = byOrd(ids.map(it => ({ id: it })), Array.isArray(ord) ? ord : []).map(p => p.id).filter(it => it !== id), i = shown.indexOf(id), own = it => it !== id && !news.includes(it), left = shown.slice(0, i).findLast(own), right = shown.slice(i + 1).find(own);
  all.splice(left ? all.indexOf(left) + 1 : right ? all.indexOf(right) : all.length, 0, id); return all;
}

let lift = null, dropped = 0;
export const moving = () => !!lift;
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
// can = may faces be moved now, drop(ids as they stand, the moved one or null) = let go.
export function init({ can, drop }) {
  addEventListener('pointerdown', e => {
    const face = e.target.closest?.('.frd1'); if (!face || lift || e.button || !e.isPrimary || !can()) return; const faces = [...face.parentElement.children], x0 = e.clientX, y0 = e.clientY; if (faces.length < 2) return;
    const timer = setTimeout(() => { if (!face.isConnected) return off(); const slots = faces.map(f => f.getBoundingClientRect()), from = faces.indexOf(face); lift = { face, faces, slots, from, to: from }; face.classList.add('lift'); face.parentElement.classList.add('dragging'); buzz(18); }, 380);
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return; const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!lift) { if (Math.hypot(dx, dy) > 8) off(); return; }
      const { slots, from } = lift, mid = r => [r.left + r.width / 2, r.top + r.height / 2], [cx, cy] = mid(slots[from]); face.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
      let to = from, best = Infinity; slots.forEach((r, i) => { const [x, y] = mid(r), d = Math.hypot(x - cx - dx, y - cy - dy); if (d < best) { best = d; to = i; } }); if (to === lift.to) return; lift.to = to; buzz(8);
      order().forEach((k, slot) => { if (k !== from) faces[k].style.transform = slot === k ? '' : `translate(${slots[slot].left - slots[k].left}px,${slots[slot].top - slots[k].top}px)`; });
    };
    const order = () => { const l = faces.map((_, i) => i); l.splice(lift.from, 1); l.splice(lift.to, 0, lift.from); return l; };
    const up = ev => { if (ev.pointerId !== e.pointerId) return; const was = lift, ids = was && order().map(k => faces[k].dataset.id); off(); if (!was) return; lift = null; dropped = Date.now(); drop(ids, was.from === was.to ? null : face.dataset.id); };
    const off = () => { clearTimeout(timer); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  // The page doesn't scroll along, letting go is no tap, and the phone's own menu stays away.
  document.addEventListener('touchmove', e => { if (lift) e.preventDefault(); }, { passive: false });
  addEventListener('click', e => { if (Date.now() - dropped < 400) { dropped = 0; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('.frd1')) e.preventDefault(); });
}
