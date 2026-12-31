// The camera inside Marco (Ori, 2026-12-30). The phone's own camera is another app: Android closed Marco behind it for its memory ("Unable to complete previous
// operation due to low memory"), and the photo was lost. Here he never leaves the screen. Only on Android: iPhones keep their own, which lies on top of the app.
// It is a <dialog> with a step of its own in the history: not every Chrome closes a dialog on Back, one left Marco altogether (seen on Android 15). The step
// is taken back here, before any page under it hears of it. If it can't open, the phone's own camera is one tap away.
export const inside = () => /Android/.test(navigator.userAgent) && !!navigator.mediaDevices?.getUserMedia && !!window.HTMLDialogElement;
const svg = (d, n = 26) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="#F6EEF3" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PIC = '<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><circle cx="8.8" cy="9.2" r="1.9"/><path d="m20.5 15.5-4.2-4.2L6 20"/>', FLIP = '<path d="M20 11a8 8 0 0 0-14.3-4L3.5 9.3M3.5 4.5v4.8h4.8M4 13a8 8 0 0 0 14.3 4l2.2-2.3M20.5 19.5v-4.8h-4.8"/>';
// The button is his face, see-through (Ori, 2026-12-30): he waits, and smiles when the photo is taken.
const FACE = `<svg width="92" height="92" viewBox="0 0 92 92" fill="none" stroke="#F6EEF3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="46" cy="46" r="43" stroke-width="4" fill="#F6EEF3" fill-opacity=".07"/><g fill="#EF9DB0" stroke="none" opacity=".6"><ellipse cx="22" cy="55" rx="6.5" ry="4.2"/><ellipse cx="70" cy="55" rx="6.5" ry="4.2"/></g>
  <g class="lo"><path d="M27.5 29.5q5-3.6 10 0M54.5 29.5q5-3.6 10 0" stroke-width="2.6"/><g fill="#F6EEF3" stroke="none" fill-rule="evenodd"><path d="M32.5 35a6.3 8.3 0 1 0 .01 0zM34.3 37.6a2.5 2.5 0 1 1-.01 0zM30.3 46a1.3 1.3 0 1 1-.01 0z"/><path d="M59.5 35a6.3 8.3 0 1 0 .01 0zM61.3 37.6a2.5 2.5 0 1 1-.01 0zM57.3 46a1.3 1.3 0 1 1-.01 0z"/></g><path d="M38 56.5q4 6.5 8 .3q4 6.2 8-.3" stroke-width="3.2"/></g>
  <g class="hi"><path d="M26 46q6.5-9 13 0M53 46q6.5-9 13 0" stroke-width="3.6"/><path d="M38 57q8 11 16 0z" stroke-width="3.2" fill="#F6EEF3" fill-opacity=".25"/></g></svg>`;
let side = 'environment', on = null;
// then(file) after a photo. own() = the phone's own camera instead. photos() = my photos, a button only where it is given.
export function camera({ then, own, photos = null }) {
  if (on) return; const d = document.createElement('dialog'); d.className = 'lucam'; d.setAttribute('aria-label', 'Camera'); d.tabIndex = -1;
  d.innerHTML = `<button class="cm-x" data-c="x" aria-label="Close">${svg('<path d="M6 6l12 12M18 6 6 18"/>', 24)}</button><div class="cm-v"><video playsinline muted autoplay></video><div class="cm-no" hidden><b></b><button data-c="own">Use the phone’s camera</button></div></div>
    <div class="cm-f">${photos ? `<button class="cm-b" data-c="photos" aria-label="Choose from my photos">${svg(PIC)}</button>` : '<i></i>'}<button class="cm-s" data-c="take" aria-label="Take the photo" disabled>${FACE}</button><button class="cm-b" data-c="flip" aria-label="Turn the camera around">${svg(FLIP)}</button></div>`;
  const v = d.querySelector('video'), shot = d.querySelector('.cm-s'), no = d.querySelector('.cm-no'); let stream = null, turn = 0, busy = false;
  const stop = () => { turn++; stream?.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; shot.disabled = true; };
  const fail = e => { shot.disabled = true; no.firstChild.textContent = e?.name === 'NotAllowedError' ? 'Marco can’t use the camera yet.' : 'The camera didn’t open.'; no.hidden = false; };
  const start = async () => {
    stop(); const mine = turn; no.hidden = true; d.classList.toggle('me', side === 'user');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: side }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
      if (mine !== turn || !d.isConnected) return s.getTracks().forEach(t => t.stop());      // closed or turned around meanwhile
      stream = s; s.getVideoTracks()[0].onended = () => { if (stream === s) fail(); }; v.srcObject = s; await v.play(); if (mine === turn) shot.disabled = false;
    } catch (e) { if (mine === turn && d.isConnected) fail(e); }
  };
  const seen = () => (document.hidden ? stop() : start());
  let gone; const left = new Promise(r => { gone = r; }), pop = e => { e.stopImmediatePropagation(); removeEventListener('popstate', pop, true); shut(); gone(); };
  const shut = () => { if (on === d) { on = null; stop(); document.removeEventListener('visibilitychange', seen); if (d.open) d.close(); d.remove(); if (history.state?.cam) history.back(); } return left; };
  const take = async () => {
    if (busy || !v.videoWidth) return; busy = true; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); v.pause(); shot.classList.add('pop'); navigator.vibrate?.(12); const seen = new Promise(r => setTimeout(r, 260));      // his smile, before the page changes
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); c.width = c.height = 0; await seen; if (on !== d) return; if (!b) { busy = false; shot.classList.remove('pop'); v.play(); return; } const f = new File([b], 'photo.jpg', { type: 'image/jpeg', lastModified: Date.now() }); await shut(); then(f);
  };
  d.onclick = e => { e.stopPropagation(); const a = e.target.closest('[data-c]')?.dataset.c; if (a === 'x') shut(); else if (a === 'take') take(); else if (a === 'flip' && !busy) { side = side === 'user' ? 'environment' : 'user'; start(); } else if (a === 'own') shut().then(own); else if (a === 'photos') shut().then(photos); };
  d.addEventListener('close', shut); addEventListener('popstate', pop, true); history.pushState({ ...history.state, cam: 1 }, ''); document.addEventListener('visibilitychange', seen); on = d; document.body.append(d); d.showModal(); d.focus({ preventScroll: true }); start();
}
