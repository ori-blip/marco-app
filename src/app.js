// app.js - wires the screens (ui.js) to the cloud (data.js). Routing by #hash.
import * as data from './data.js';
import * as ui from './ui.js';

const root = document.getElementById('app');
let deviceId = localStorage.getItem('marco-device');
// Last known Marco, saved on the phone: the app shows it instantly on open, then updates live.
let snap = JSON.parse(localStorage.getItem('marco-snap') || 'null') || { state: null, pending: [], failed: [], online: false };
let stopWatch = null;
let invite = null;
let pairState = {};
let extra = { buddy: true, buddyWant: !!localStorage.getItem('marco-interest-buddy'), push: 'off', phoneTz: Intl.DateTimeFormat().resolvedOptions().timeZone, backups: null, note: '' };
let openUid = null;
let mode = { select: false, selected: new Set() };   // home: Select mode, picked cards                    // the habit card that is open on the home screen

const themeMeta = document.querySelector('meta[name="theme-color"]');
// Status bar (Android) takes the colour at the top of the page; other screens use the plain background.
// A new screen fades in once (200 ms, content only, the background stays put); re-renders of the same screen don't.
let shown = { screen: null, open: null }, dirty = true;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let enterT = null;
const render = (html, screen = 'x') => {
  const fresh = screen !== shown.screen;
  if (fresh || screen !== 'home' || !morph(html)) { root.innerHTML = html; stamp(root); bind(); }
  ui.animate(root);
  if (fresh) {
    scrollTo(0, 0);
    if (shown.screen && !reduced.matches) {
      root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
      clearTimeout(enterT); enterT = setTimeout(() => root.classList.remove('enter'), 260);   // later updates must not fade in again
    }
  }
  shown.screen = screen;
  fold();
  const top = root.querySelector('.wash')?.dataset.top || ui.BASE;
  if (themeMeta && themeMeta.content !== top) themeMeta.content = top;
};

// Re-rendering the same screen (a live update, a timer) keeps every element whose HTML did not change,
// so nothing flickers or replays its animation. Cards are matched by habit (data-u); when cards come
// or go, the others glide to their new places (FLIP) and a returning card fades in.
const key = el => el.dataset?.u ?? el.tagName + '.' + (el.classList[0] ?? '');
// Marco's breathing phase moves with the clock and his SVG ids count up: neither is a real change.
const norm = h => h.replace(/--bd:[-\d.]+s/g, '').replace(/\bm\d+([a-z])/g, 'm$1');
function stamp(parent) {
  for (const el of parent.children) { el.__h = norm(el.outerHTML); if (el.classList.contains('grid')) for (const c of el.children) c.__h = norm(c.outerHTML); }
}
function morph(html) {
  const t = document.createElement('template'); t.innerHTML = html;
  reconcile(root, [...t.content.children], (o, n, h) => {
    if (n.classList.contains('grid') && o.classList.contains('grid')) { patchGrid(o, n, h); return o; }
    if (n.classList.contains('ov') && o.classList.contains('ov') && !o.classList.contains('out')) { patchCard(o, n); o.__h = h; return o; }
  });
  if (swOpen && !swOpen.isConnected) swOpen = null;
  return true;
}
// Walk old and new children side by side, matched by key. A kept element is never moved or
// re-inserted (that would restart its animations); a changed one is swapped for its new version.
function reconcile(parent, nu, deep = () => null) {
  const old = [...parent.children], fresh = [];
  let i = 0;
  for (const n of nu) {
    const h = norm(n.outerHTML), k = key(n);
    let j = i; while (j < old.length && key(old[j]) !== k) j++;
    if (j < old.length) {
      for (; i < j; i++) old[i].remove();
      const o = old[i++];
      if (o.__h === h) continue;
      if (deep(o, n, h)) continue;
      n.__h = h; o.replaceWith(n); fresh.push(n);
    } else {
      n.__h = h; parent.insertBefore(n, old[i] ?? null); fresh.push(n);
    }
  }
  for (; i < old.length; i++) old[i].remove();
  fresh.forEach(n => bind(n));
  return fresh;
}
// The opened card stays mounted: a live update swaps only the parts that changed (numbers, calendar, button),
// and the new button fades in over 150 ms. The layer itself never closes or replays.
function patchCard(o, n) {
  const ob = o.querySelector('.open2'), nb = n.querySelector('.open2');
  if (!ob || !nb) return;
  const kids = [...nb.children];
  kids.forEach((c, k) => {
    const old = ob.children[k];
    if (old && norm(old.outerHTML) === norm(c.outerHTML)) return;
    if (old) old.replaceWith(c); else ob.appendChild(c);
    bind(c);
    if (!reduced.matches && c.classList.contains('acts')) c.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  });
  while (ob.children.length > kids.length) ob.lastElementChild.remove();
}
function patchGrid(og, ng, h) {
  const was = new Map();
  for (const s of og.children) if (s.dataset.u) was.set(s.dataset.u, s.getBoundingClientRect());
  og.className = ng.className; og.__h = h;
  reconcile(og, [...ng.children]);
  if (reduced.matches) return;
  for (const k of og.children) {
    if (!k.dataset.u) continue;
    const w = was.get(k.dataset.u), r = k.getBoundingClientRect();
    if (!w) k.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    else if (Math.abs(w.left - r.left) + Math.abs(w.top - r.top) > 1)
      k.animate([{ transform: `translate(${w.left - r.left}px,${w.top - r.top}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

// Undo bar: one element that lives outside the screen, so re-renders never touch it.
// It rises in once, stays still while the screen updates, and sinks away once.
const snackEl = Object.assign(document.createElement('div'), { className: 'snack', hidden: true });
snackEl.innerHTML = '<span></span><button type="button" class="lnk">Undo</button>';
document.body.appendChild(snackEl);
let snackT = null, snackUndo = null;
function showSnack(text, undo) {
  clearTimeout(snackT); snackUndo = undo;
  snackEl.firstChild.textContent = text;
  if (snackEl.hidden || snackEl.classList.contains('out')) { snackEl.classList.remove('out'); snackEl.hidden = false; }
  snackT = setTimeout(hideSnack, 5000);
}
function hideSnack() {
  clearTimeout(snackT); snackUndo = null;
  if (snackEl.hidden || snackEl.classList.contains('out')) return;
  snackEl.classList.add('out');
  setTimeout(() => { if (snackEl.classList.contains('out')) { snackEl.hidden = true; snackEl.classList.remove('out'); } }, reduced.matches ? 0 : 180);
}
snackEl.lastChild.addEventListener('click', async () => {
  const u = snackUndo; hideSnack();
  try { await u?.(); } catch (e) { alert("Can't reach the cloud: " + e.message); }
});

// 7+ habits on Home: scroll folds the hero into the slim top bar. Tied to the scroll position, so it is
// exactly as fast as the finger and never replays (browsers send scroll once per frame).
function fold() {
  const bar = root.querySelector('.cbar'), hero = root.querySelector('.hero4'), sec = root.querySelector('.sec');
  // Let the page scroll at least until "Today" sits under the bar, even with only 7 habits (like iOS large titles).
  const need = bar && sec ? Math.ceil(sec.getBoundingClientRect().top + scrollY - 64 + innerHeight) + 'px' : '';
  if (document.body.style.minHeight !== need) document.body.style.minHeight = need;
  let c = 0;
  if (bar && hero) { const end = hero.getBoundingClientRect().bottom + scrollY - 64; c = Math.min(1, Math.max(0, (scrollY - 40) / Math.max(1, end - 40))); }
  if (bar) { bar.style.setProperty('--c', c.toFixed(3)); bar.classList.toggle('live', c > .6); }
  hero?.style.setProperty('--hc', c.toFixed(3));
}
addEventListener('scroll', fold, { passive: true });

// Time picker sheet: lives outside the screen like the Undo bar. Three snapping wheels; the readout follows
// as you scroll. A quick chip spins the wheels there and closes; Done keeps; tapping outside cancels.
const toMin = v => { const [h, m] = String(v).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const ROW = 44;
function pickTime(m, title, done) {
  const tmp = document.createElement('div'); tmp.innerHTML = ui.timeSheet(m, title);
  const el = tmp.firstElementChild; document.body.appendChild(el);
  const wh = { h: el.querySelector('#wH'), m: el.querySelector('#wM'), a: el.querySelector('#wA') };
  const idx = w => Math.max(0, Math.min(w.children.length - 1, Math.round(w.scrollTop / ROW)));
  // The picked time lives here, not in the scroll positions: a quick chip or a tap sets it at once and the
  // wheels glide after it; only a finger on a wheel reads it back from the wheels.
  const parts = v => ({ h: Math.floor(v / 60) % 12 || 12, m: v % 60, a: v >= 720 ? 1 : 0 });
  let cur = parts(m), quiet = 0; const touched = {};
  const val = () => (cur.h % 12 + (cur.a ? 12 : 0)) * 60 + cur.m;
  const go = (k, smooth) => { const w = wh[k], j = [...w.children].findIndex(c => +c.dataset.v === cur[k]); if (j >= 0) w.scrollTo({ top: j * ROW, behavior: smooth ? 'smooth' : 'instant' }); };
  const show = () => {
    const v = val(); el.querySelector('#tpNow').textContent = ui.ampm(v);
    for (const k in wh) [...wh[k].children].forEach(c => c.classList.toggle('on', +c.dataset.v === cur[k]));
    el.querySelectorAll('[data-tq]').forEach(b => b.classList.toggle('on', +b.dataset.tq === v));
  };
  const set = (k, v, smooth) => { cur[k] = v; touched[k] = false; quiet = Date.now() + 600; go(k, smooth); show(); };
  for (const k in wh) go(k, false);
  show();
  for (const k in wh) {
    const w = wh[k];
    w.addEventListener('scroll', () => { if (Date.now() < quiet) return; cur[k] = +w.children[idx(w)].dataset.v; show(); }, { passive: true });
    const touch = () => { quiet = 0; touched[k] = true; };
    w.addEventListener('pointerdown', touch); w.addEventListener('touchstart', touch, { passive: true }); w.addEventListener('wheel', touch, { passive: true });
    w.addEventListener('click', e => { const c = e.target.closest('.wi'); if (c) set(k, +c.dataset.v, true); });
    w.addEventListener('keydown', e => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault();
      const j = Math.max(0, Math.min(w.children.length - 1, [...w.children].findIndex(c => +c.dataset.v === cur[k]) + d)); set(k, +w.children[j].dataset.v, true); });
  }
  let shut = false;
  const close = ok => {
    if (shut) return; shut = true;
    if (ok) { for (const k in wh) if (touched[k]) cur[k] = +wh[k].children[idx(wh[k])].dataset.v; done(val()); }   // a wheel still settling: take where it is
    el.classList.add('out'); setTimeout(() => el.remove(), reduced.matches ? 0 : 180);
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button,[data-tp-x]'); if (!b) return;
    if (b.dataset.tq) { const p = parts(+b.dataset.tq); for (const k in wh) set(k, p[k], !reduced.matches); return setTimeout(() => close(true), reduced.matches ? 0 : 380); }
    if ('tpOk' in b.dataset) return close(true);
    if ('tpX' in b.dataset) return close(false);
  });
}

// Opening or closing a card on Home only adds or removes the card layer: Home itself is not rebuilt.
function patchSheet(view) {
  const old = root.querySelector('.ov');
  if (old) {
    old.classList.add('out');
    old.querySelectorAll('[data-close]').forEach(e => e.removeAttribute('data-close'));
    setTimeout(() => old.remove(), reduced.matches ? 0 : 180);
  }
  const o = openUid != null && view.habits.find(c => c.uid === openUid);
  if (o) {
    const tmp = document.createElement('div');
    tmp.innerHTML = ui.sheet(o);
    const layer = tmp.firstElementChild;
    root.appendChild(layer); bind(layer);
  }
  shown.open = openUid;
}


// ---- First run (c60, Ori 2026-12-15): Welcome, Link, Say hi, First habit, Home screen, Reminders, then Home ----
// The step is saved on the phone (marco-fr), so a reload carries on where it was. Phones that already have a
// Marco never see it. iPhone: a home-screen app keeps its own storage, apart from Safari, so the home-screen step
// comes before linking there (link once, inside the installed app); everywhere else it comes after the first habit.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (fr === 'install') route(); });
let fr = localStorage.getItem('marco-fr');
let frO = { code: '', busy: false, error: '', help: false, boops: null, hiOk: false, habit: JSON.parse(localStorage.getItem('marco-fr-habit') || 'null') };
// A code from the QR on Marco's screen (…/#pair=123456), kept for 10 min (codes last 10 min). Used at the Link step.
const qrSaved = JSON.parse(localStorage.getItem('marco-fr-qr') || 'null');
frO.qr = qrSaved && Date.now() - qrSaved.t < 600000 ? qrSaved.code : '';
function frQr(code) { frO.qr = code || ''; if (code) localStorage.setItem('marco-fr-qr', JSON.stringify({ code, t: Date.now() })); else localStorage.removeItem('marco-fr-qr'); }
function frSteps() {
  const iosBrowser = isIOS && !standalone(), s = [];
  if (!(isIOS && standalone())) s.push('welcome');
  if (iosBrowser) s.push('install');
  s.push('link', 'hi', 'habit');
  if (!isIOS && !standalone()) s.push('install');
  if (!iosBrowser && data.push.supported()) s.push('remind');
  return s;
}
function frSet(step) {
  fr = step || null;
  if (fr) localStorage.setItem('marco-fr', fr); else { localStorage.removeItem('marco-fr'); localStorage.removeItem('marco-fr-habit'); }
  frO.busy = false; frO.error = '';
  if (fr === 'hi') { frO.boops = typeof snap.state?.boops === 'number' ? snap.state.boops : null; frO.hiOk = false; }
}
function frNext() {
  const s = frSteps(), nx = s[s.indexOf(fr) + 1];
  if (!nx) { frSet(null); dirty = true; if (location.hash !== '#/') location.hash = '#/'; return route(); }
  frSet(nx); route();
}
function routeFr() {
  const s = frSteps();
  if (!fr) frSet(s[0]);
  if (!s.includes(fr)) frSet(deviceId ? (s.includes('remind') ? 'remind' : null) : 'link');   // e.g. just opened from the home screen
  if (!fr) return route();
  if (!deviceId && s.indexOf(fr) > s.indexOf('link')) frSet('link');
  if (deviceId && fr === 'link') frSet('hi');                     // linked meanwhile (a #pair= link)
  if (fr === 'habit') return render(ui.habitForm(null, -1, {}, 0, { first: true, dots: ui.frDots(s.indexOf(fr), s.length) }), 'fr-habit');
  const platform = isIOS ? 'ios' : installEvt ? 'prompt' : 'menu';
  render(ui.firstRun(fr, { ...frO, at: s.indexOf(fr), n: s.length, platform }), 'fr-' + fr + (frO.hiOk ? '-ok' : ''));
  if (fr === 'link' && !frO.busy && frO.qr) { const c = frO.qr; frQr(''); return frPair(c); }   // from the QR: no typing
  if (fr === 'link' && !frO.busy) root.querySelector('#frCode')?.focus({ preventScroll: true });
}
async function frPair(code) {
  frO = { ...frO, code, busy: true, error: '' }; route();
  try {
    const id = await data.pair(code);
    if (!id) { frO = { ...frO, code: '', busy: false, error: 'Wrong or expired code' }; return route(); }
    frO = { ...frO, code: '', busy: false }; useDevice(id); frNext();
  } catch (e) { frO = { ...frO, code: '', busy: false, error: navigator.onLine ? e.message : 'No internet' }; route(); }
}
function bindFr(q) {
  q('#frGo')?.addEventListener('click', async () => {
    if (fr === 'install' && installEvt) {
      const ev = installEvt; installEvt = null;
      try { await ev.prompt(); await ev.userChoice; } catch {}
      return frNext();
    }
    if (fr === 'remind') {
      frO.busy = true; route();
      try { await data.push.enable(deviceId); extra.push = 'on'; frNext(); }
      catch (e) { frO.busy = false; frO.error = e.message; route(); }
      return;
    }
    frNext();
  });
  q('#frQuiet')?.addEventListener('click', () => { if (fr === 'link') { frO.help = true; route(); } else if (fr === 'hi' && frO.hiOk) location.hash = '#/moods'; else frNext(); });
  const inp = q('#frCode');
  inp?.addEventListener('input', () => {
    const v = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = v;
    q('#frBoxes').querySelectorAll('span:not(.gap)').forEach((x, k) => { x.textContent = v[k] || ''; x.classList.toggle('cur', k === v.length); });
    if (frO.error) { frO.error = ''; const h = q('#frHint'); h.classList.remove('err'); h.textContent = 'Links by itself on the last digit'; }
    if (v.length === 6) frPair(v);
  });
  const idea = q('#idea'), form = q('#habit.se.first');
  if (idea && form) {
    form.n.addEventListener('input', () => { idea.style.visibility = form.n.value.trim() ? 'hidden' : ''; });
    idea.addEventListener('click', () => {
      document.body.insertAdjacentHTML('beforeend', ui.ideasSheet());
      const sh = document.body.lastElementChild, close = () => sh.remove();
      sh.querySelectorAll('[data-tp-x]').forEach(b => b.addEventListener('click', close));
      sh.querySelectorAll('[data-idea]').forEach(b => b.addEventListener('click', () => {
        const [n, t] = ui.FR_IDEAS[+b.dataset.idea];
        form.n.value = n; form.n.dispatchEvent(new Event('input'));
        form.t.value = ui.hhmm(t); q('#whenTx').textContent = 'by ' + ui.ampm(t);
        close();
      }));
    });
  }
}

let buddyAt = 0, buddyGot = false;
// Meet Marco's moods: ask Marco to play them ('demo') and play the same ~3 s steps here, so it works even if he's slow.
let moodAt = -1, moodSent = false, moodTimer = 0;
function routeMoods() {
  if (moodAt < 0) {
    moodAt = 0; moodSent = false;
    if (deviceId) data.send(deviceId, 'demo').then(() => { moodSent = !!snap.online; if (location.hash === '#/moods') route(); }).catch(e => console.warn('demo', e));
  }
  clearTimeout(moodTimer);
  if (moodAt < ui.MOODS.length) moodTimer = setTimeout(() => { moodAt++; route(); }, ui.MOOD_MS);
  render(ui.moods(moodAt, moodSent), 'moods');
}
function stopMoods() { clearTimeout(moodTimer); moodAt = -1; }
function route() {
  const h = location.hash || '#/';
  if (h === '#/moods') return routeMoods();
  stopMoods();
  if (fr || !deviceId) return routeFr();
  const habits = snap.state?.habits ?? [];
  openUid = h.startsWith('#/h/') ? +h.slice(4) : null;   // #/h/<uid> = that card is open (back button closes it)
  if (!(h === '#/' || h === '#' || h.startsWith('#/h/'))) hideSnack();
  if (tipBar && !(h === '#/' || h === '#')) tipClose();
  if (h.startsWith('#/edit/')) {
    const i = +h.slice(7), habit = habits[i];
    return habit ? render(ui.habitForm(habit, i, snap.looks?.[habit.uid], habits.length), 'edit' + i) : (location.hash = '#/');
  }
  if (h === '#/add') return render(ui.habitForm(null), 'add');
  if (h === '#/settings') return render(ui.settings(snap, invite, extra), 'settings');
  if (h === '#/buddy') { if (shown.screen !== 'buddy') { buddyAt = 0; buddyGot = false; } return render(ui.buddy(buddyAt, buddyGot), 'buddy' + (buddyGot ? '-got' : '')); }
  if (h !== '#/' && h !== '#') mode.select = false;
  if (mode.select) hideSnack();
  const all = data.cards(snap), view = hiding.size ? { ...all, habits: all.habits.filter(c => !hiding.has(c.uid)) } : all;
  if (shown.screen === 'home' && !dirty && openUid !== shown.open && !mode.select) return patchSheet(view);
  const still = openUid != null && shown.screen === 'home' && shown.open === openUid;   // already open: no second rise
  dirty = false;
  render(ui.home(snap, view, openUid, { ...mode, ...homeMotion(view), sheetStill: still, waitMs: pendingSince ? Date.now() - pendingSince : 0 }), 'home');
  shown.open = openUid;
  if (openUid == null && !mode.select && view.habits.length) swipeTip();
}

// One-time hint (Ori, from Bowerbird's grade tip): the first card slides open by itself to show Delete, then back,
// with a small tip bar. Purely visual (Delete does nothing meanwhile). Never again once shown, or once he swipes himself.
const TIP_KEY = 'marco.tip.swipe';
let tipTimer = 0, tipBar = null, peeking = false;
function swipeTip() {
  if (tipTimer || tipBar || localStorage.getItem(TIP_KEY)) return;
  tipTimer = setTimeout(() => {
    const h = location.hash || '#/', slot = root.querySelector('.grid .slot');
    if (!(h === '#/' || h === '#') || mode.select || !slot || swOpen || dragging || localStorage.getItem(TIP_KEY)) { tipTimer = 0; return; }
    localStorage.setItem(TIP_KEY, new Date().toISOString());
    tipBar = document.createElement('div'); tipBar.className = 'snack tip1'; tipBar.setAttribute('role', 'status');
    tipBar.innerHTML = '<span>Swipe a habit left to delete it</span><i>Tap to close</i>';
    tipBar.addEventListener('click', tipClose); document.body.append(tipBar);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = slot.querySelector('.hc'), bg = slot.querySelector('.swipe-bg'), T = 2400;   // 0.5 s out, 1.2 s hold, 0.7 s back
    const ease = { duration: T, easing: 'linear' };
    peeking = true;
    slot.animate([{ clipPath: 'inset(0 round 22px)' }, { clipPath: 'inset(0 round 22px)' }], ease);
    card.animate([{ transform: 'none', easing: 'cubic-bezier(.3,.7,.3,1)' }, { transform: `translateX(${-SW}px)`, offset: .21 },
      { transform: `translateX(${-SW}px)`, offset: .71, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: 'none' }], ease);
    bg.animate([{ opacity: 0 }, { opacity: 0, offset: .1 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .71 }, { opacity: 0, offset: .76 }, { opacity: 0 }], ease)
      .finished.then(() => { peeking = false; }, () => { peeking = false; });
  }, 1000);
}
function tipClose() {
  if (!tipBar) return;
  localStorage.setItem(TIP_KEY, localStorage.getItem(TIP_KEY) || new Date().toISOString());
  const b = tipBar; tipBar = null; b.classList.add('out'); setTimeout(() => b.remove(), 200);
}

// Motion cues for the home screen: which cards were just checked in (ring fills), and the
// once-a-day all-done celebration (hop + burst). Only changes between renders animate.
let lastToday = null;
function homeMotion(view) {
  const now = new Map(view.habits.map(c => [c.uid, c.today]));
  const justDone = new Set();
  if (lastToday) for (const [u, t] of now) if (t === 'done' && lastToday.get(u) === 'due') justDone.add(u);
  lastToday = now;
  const all = view.total > 0 && view.done >= view.total && ![...now.values()].includes('due');
  const day = String(snap.state?.today ?? '');
  const celebrate = all && localStorage.getItem('marco-cheer') !== day;
  if (celebrate) {
    localStorage.setItem('marco-cheer', day);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.([12, 70, 24]);
  }
  return { justDone, fresh: justDone.size ? view.done - 1 : -1, celebrate };
}

// Re-draw on live updates, but never while the user is typing in a form.
// How long changes have been on their way to Marco (the home screen shows a dot after 3 s, words after 30 s).
let pendingSince = null, waitTimers = [];
function trackWait() {
  if (!snap.pending?.length) { pendingSince = null; waitTimers.forEach(clearTimeout); waitTimers = []; return; }
  if (pendingSince) return;
  pendingSince = Date.now();
  const again = () => { const h = location.hash || '#/'; if ((h === '#/' || h.startsWith('#/h/')) && !dragging) route(); };
  waitTimers = [setTimeout(again, 3000), setTimeout(again, 30000)];
}

// Marco's answers: a real failure shows one quiet line on Home for 8 s (or until the next change); "up to date"
// is only a short note in Settings. Answers older than 15 s (e.g. on opening the app) are never shown.
const seenRes = new Set();
let errTimer = 0;
function clearErr() { if (!mode.err) return; mode.err = ''; clearTimeout(errTimer); if ((location.hash || '#/').match(/^#\/?$|^#\/h\//)) route(); }
function readResults(s) {
  for (const f of s.failed || []) {
    if (f.id == null || seenRes.has(f.id)) continue;
    seenRes.add(f.id);
    if (Date.now() - new Date(f.done_at).getTime() > 15000) continue;
    if (f.kind === 'update' && f.result === 'up to date') { if (location.hash === '#/settings') note('Marco is up to date'); continue; }
    const t = ui.failText(f);
    if (!t) continue;
    mode.err = t; clearTimeout(errTimer);
    errTimer = setTimeout(() => { mode.err = ''; const h = location.hash || '#/'; if (h === '#/' || h === '#' || h.startsWith('#/h/')) route(); }, 8000);
  }
}

function onSnapshot(s) {
  snap = s; dirty = true;
  readResults(s);
  trackWait();
  localStorage.setItem('marco-snap', JSON.stringify(s));
  if (fr) {                                         // first run: only "Say hi" listens (the side button counts up)
    const b = s.state?.boops;
    if (fr === 'hi' && !frO.hiOk && typeof b === 'number') {
      if (frO.boops == null) frO.boops = b;
      else if (b > frO.boops) { frO.hiOk = true; navigator.vibrate?.(20); route(); }
    }
    return;
  }
  const h = location.hash || '#/';
  if (h === '#/' || h === '#' || h.startsWith('#/h/')) { if (dragging) routeLater = true; else route(); }
}

async function checkPush() {
  extra.push = !data.push.supported() ? 'unsupported' : (await data.push.enabled().catch(() => false)) ? 'on' : 'off';
}
const note = t => { extra.note = t; route(); setTimeout(() => { extra.note = ''; if (location.hash === '#/settings') route(); }, 4000); };

function useDevice(id) {
  if (id !== deviceId) localStorage.removeItem('marco-snap');
  deviceId = id;
  localStorage.setItem('marco-device', id);
  stopWatch?.();
  stopWatch = data.watch(id, onSnapshot);
}

async function send(kind, args) {
  clearErr();                                       // acting again clears the last error line
  try { await data.send(deviceId, kind, args); }
  catch (e) { alert("Can't reach the cloud: " + e.message); }
}

// Delete one or several habits; an Undo bar stays for 5 s.
// The card leaves at once (the others close the gap); the cloud call runs behind it.
const hiding = new Set();
async function remove(uids) {
  if (!uids.length) return route();
  const names = (snap.state?.habits ?? []).filter(h => uids.includes(h.uid)).map(h => h.name);
  const text = uids.length > 1 ? `Deleted ${uids.length} habits` : `Deleted ${names[0] ?? 'habit'}`;
  uids.forEach(u => hiding.add(u)); dirty = true; route();
  let undo = null;
  const done = data.deleteHabits(deviceId, snap, uids).then(f => (undo = f));
  showSnack(text, async () => { await done; uids.forEach(u => hiding.delete(u)); await undo?.(); });
  try { await done; }
  catch (e) { uids.forEach(u => hiding.delete(u)); hideSnack(); dirty = true; route(); alert("Can't reach the cloud: " + e.message); }
}

// Swipe a card left: it stays open on a red Delete button; tapping Delete deletes (with Undo).
// Tap the card, swipe it back, or touch anywhere else to close it. Only one card is open at a time.
// Press and hold (400 ms, finger still) lifts the card: drag it to a new spot, like phone apps.
// Moving before the hold ends is a swipe (left) or a page scroll (up/down); a quick tap opens the card.
const SW = 96;                                           // how far an open card slides (Delete button 88 + gap)
let swOpen = null;
function swClose(slot = swOpen) {
  if (!slot) return;
  const card = slot.querySelector('.hc'), bg = slot.querySelector('.swipe-bg');
  card.style.transition = 'transform .2s ease'; card.style.transform = '';
  bg.style.opacity = 0; bg.tabIndex = -1;
  setTimeout(() => { if (swOpen !== slot) slot.classList.remove('sw'); }, 200);
  if (swOpen === slot) swOpen = null;
}
document.addEventListener('pointerdown', e => { if (swOpen && !swOpen.contains(e.target)) swClose(); }, true);
let dragging = false, routeLater = false;
function swipe(card) {
  const slot = card.parentElement, bg = slot.querySelector('.swipe-bg'), grid = slot.parentElement;
  let x0 = null, y0 = 0, dx = 0, horiz = null, hold = null, lift = null;
  card.addEventListener('contextmenu', e => e.preventDefault());
  // Once lifted, stop the page from scrolling under the finger.
  card.addEventListener('touchmove', e => { if (lift) e.preventDefault(); }, { passive: false });
  let base = 0;                                          // 0 = closed, -SW = open
  card.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('[data-done],[data-undo]')) return;
    x0 = e.clientX; y0 = e.clientY; horiz = null; delete card.dataset.swiped;
    base = swOpen === slot ? -SW : 0; dx = base;
    clearTimeout(hold);
    if (!base) hold = setTimeout(() => startLift(e.pointerId), 400);   // an open card closes, it doesn't lift
  });
  function startLift(pid) {
    hold = null;
    if (x0 == null || horiz != null) return;
    const slots = [...grid.querySelectorAll('.slot')];
    lift = { slots, rects: slots.map(s => s.getBoundingClientRect()), from: slots.indexOf(slot), to: slots.indexOf(slot) };
    dragging = true;
    try { card.setPointerCapture(pid); } catch {}
    card.dataset.swiped = '1';                          // no click after a hold
    grid.classList.add('reorder'); slot.classList.add('lift');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(12);
  }
  function moveLift(mx, my) {
    const { slots, rects, from } = lift, r = rects[from];
    slot.style.transform = `translate(${mx}px,${my}px)`;
    const cx = r.left + r.width / 2 + mx, cy = r.top + r.height / 2 + my;
    let to = 0, best = Infinity;
    rects.forEach((q, k) => { const d = Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy); if (d < best) { best = d; to = k; } });
    lift.to = to;
    // The other cards slide over to show where it will land.
    slots.forEach((s, k) => {
      if (s === slot) return;
      let n = k;
      if (from < to && k > from && k <= to) n = k - 1;
      if (from > to && k >= to && k < from) n = k + 1;
      s.style.transform = n === k ? '' : `translate(${rects[n].left - rects[k].left}px,${rects[n].top - rects[k].top}px)`;
    });
  }
  function dropLift() {
    const { slots, rects, from, to } = lift; lift = null;
    const r = rects[to], o = rects[from];
    slot.style.transition = 'transform .18s ease';
    slot.style.transform = `translate(${r.left - o.left}px,${r.top - o.top}px)`;
    slot.classList.remove('lift');
    setTimeout(async () => {
      dragging = false;
      if (to !== from) {
        const i = +slot.dataset.i, target = +slots[to].dataset.i, v = snap.state.habits[i];
        await send('move', { ...data.ref(v, i), to: target });
      }
      routeLater = false; route();
    }, 190);
  }
  card.addEventListener('pointermove', e => {
    if (x0 == null) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (lift) return moveLift(mx, my);
    if (horiz == null && Math.hypot(mx, my) > 8) {
      clearTimeout(hold); hold = null;
      horiz = Math.abs(mx) > Math.abs(my) && (mx < 0 || base < 0);
      if (horiz) { try { card.setPointerCapture(e.pointerId); } catch {} if (swOpen && swOpen !== slot) swClose(); }
    }
    if (!horiz) return;
    let x = base + mx;
    if (x < -SW) x = -SW - Math.sqrt(-SW - x) * 3;      // rubber band past the button: no full-swipe delete
    dx = Math.min(0, x);
    slot.classList.add('drag', 'sw');
    card.style.transform = `translateX(${dx}px)`;
    bg.style.opacity = Math.min(1, -dx / 48);
  });
  const end = () => {
    clearTimeout(hold); hold = null;
    if (x0 == null) return;
    x0 = null;
    if (lift) return dropLift();
    if (!horiz) { if (base) { card.dataset.swiped = '1'; swClose(slot); } return; }   // tap on an open card closes it
    card.dataset.swiped = '1';
    slot.classList.remove('drag');
    if (dx < -SW / 2) {
      card.style.transition = 'transform .2s ease'; card.style.transform = `translateX(${-SW}px)`;
      bg.style.opacity = 1; bg.tabIndex = 0; swOpen = slot;
      localStorage.setItem(TIP_KEY, localStorage.getItem(TIP_KEY) || new Date().toISOString()); tipClose();
    } else swClose(slot);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

function bind(scope = root) {
  const q = s => scope.querySelector(s);
  bindFr(q);

  q('#pair')?.addEventListener('submit', async e => {
    e.preventDefault();
    const code = e.target.code.value.replace(/\D/g, '');
    pairState = { code, busy: true }; route();
    try {
      const id = await data.pair(code);
      if (!id) { pairState = { code, error: 'Wrong or expired code' }; return route(); }
      pairState = {}; useDevice(id); location.hash = '#/'; route();
    } catch (err) { pairState = { code, error: err.message }; route(); }
  });

  if (scope === root) swOpen = null;
  scope.querySelectorAll('[data-swdel]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    if (peeking) return;                                          // the one-time hint's peek is only a picture
    const slot = b.parentElement; swOpen = null;
    slot.classList.add('gone');
    setTimeout(() => remove([+b.dataset.swdel]), 200);
  }));
  scope.querySelectorAll('[data-open]').forEach(c => {
    c.addEventListener('click', () => { if (!c.dataset.swiped) location.hash = '#/h/' + c.dataset.open; });
    swipe(c);
  });
  scope.querySelectorAll('[data-pick]').forEach(c => c.addEventListener('click', () => {
    const u = +c.dataset.pick; mode.selected.has(u) ? mode.selected.delete(u) : mode.selected.add(u); route();
  }));
  q('[data-sel-on]')?.addEventListener('click', () => { mode = { select: true, selected: new Set() }; route(); });
  q('[data-sel-off]')?.addEventListener('click', () => { mode.select = false; route(); });
  q('[data-sel-del]')?.addEventListener('click', () => { const u = [...mode.selected]; mode.select = false; remove(u); });
  scope.querySelectorAll('[data-close]').forEach(c => c.addEventListener('click', e => { e.stopPropagation(); history.length > 1 ? history.back() : (location.hash = '#/'); }));
  scope.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const i = +b.dataset.done, v = snap.state.habits[i];
    send('done', data.ref(v, i));                     // shows as done instantly
  }));
  scope.querySelectorAll('[data-yday]').forEach(b => b.addEventListener('click', e => {   // log / unlog yesterday
    e.stopPropagation();
    const i = +b.dataset.yday, v = snap.state.habits[i];
    if (!v || b.classList.contains('sent')) return;
    b.classList.add('sent'); navigator.vibrate?.(10);
    send(b.dataset.on === '1' ? 'done' : 'undo', { ...data.ref(v, i), day: 'yesterday' });
  }));
  scope.querySelectorAll('[data-undo]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const i = +b.dataset.undo; send('undo', data.ref(snap.state.habits[i], i));
  }));

  scope.querySelectorAll('[data-chip]').forEach(b => b.addEventListener('click', () => { q('#n').value = b.dataset.chip; }));

  q('#habit')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, i = +f.dataset.i;
    let days = 0;
    for (let b = 0; b < 7; b++) if (f['d' + b].checked) days |= 1 << b;
    if (+f.goal.value > 0) days = 0x7F;                 // "any N a week": every day counts
    if (!days) return alert('Pick at least one day');
    const [hh, mm] = f.t.value.split(':').map(Number);
    const args = { name: f.n.value.trim(), deadline: hh * 60 + mm, days, goal: +f.goal.value };
    if (!args.name) return;
    const look = { emoji: f.emoji.value.trim() || null, color: null, remind: +f.remind.value };
    let uid;
    if (i >= 0) { const v = snap.state.habits[i]; uid = v.uid; await send('edit', { ...args, ...data.ref(v, i) }); }
    else { uid = crypto.getRandomValues(new Uint32Array(1))[0] || 1; await send('add', { ...args, uid }); }
    if (uid) data.setLook(deviceId, uid, look).catch(() => {});
    if (fr === 'habit') { frO.habit = { name: args.name, deadline: args.deadline, remind: look.remind }; localStorage.setItem('marco-fr-habit', JSON.stringify(frO.habit)); return frNext(); }
    location.hash = '#/';
  });

  // Edit / Add habit: icon follows the name, one-line pickers for time and reminder, days or "any N a week".
  const form = q('#habit.se');
  if (form) {
    const ico = q('#ico'), goal = q('#goal');
    let n = +goal.value || 3;
    form.n.addEventListener('input', () => { if (!ico) return; ico.innerHTML = ui.formIcon(form.n.value, form.emoji.value); ico.classList.toggle('empty', !form.n.value.trim() && !form.emoji.value); });   // no icon in the first run
    const t = q('#t');
    q('#when').addEventListener('click', () => pickTime(toMin(t.value), 'Done by', v => { t.value = ui.hhmm(v); q('#whenTx').textContent = 'by ' + ui.ampm(v); }));
    q('#remind').addEventListener('change', e => { q('#remTx').innerHTML = ui.remindLine(+e.target.value); });
    let flex = +goal.value > 0;
    const flexSet = on => {
      flex = on; form.classList.toggle('weekly', on); goal.value = on ? n : 0;
      q('#flex').setAttribute('aria-checked', on); q('#flex .tg').classList.toggle('on', on); q('#flexTx').innerHTML = ui.flexLine(on, n);
    };
    q('#flex').addEventListener('click', () => flexSet(!flex));
    const step = d => { n = Math.min(6, Math.max(1, n + d)); q('#wkTx').textContent = `${n}× a week`; goal.value = n; q('#flexTx').innerHTML = ui.flexLine(flex, n); };
    q('#wk-dn').addEventListener('click', () => step(-1));
    q('#wk-up').addEventListener('click', () => step(1));
  }

  const cur = () => { const i = +q('#habit').dataset.i; return [i, snap.state.habits[i]]; };
  q('#del')?.addEventListener('click', async () => {
    const [i, v] = cur();
    if (!confirm('Delete this habit and its streak?')) return;
    await send('delete', data.ref(v, i));
    location.hash = '#/';
  });
  q('#pause')?.addEventListener('click', async () => { const [i, v] = cur(); await send('pause', { ...data.ref(v, i), on: !v.paused }); location.hash = '#/'; });

  // Reminders: one switch. Turning it on sends one test alert, so you see what you'll get.
  q('#push')?.addEventListener('click', async () => {
    if (extra.push === 'unsupported') return note('Add Marco to your home screen first');
    if (extra.push === 'on') { await data.push.disable().catch(() => {}); await checkPush(); return route(); }
    try { await data.push.enable(deviceId); await checkPush(); await data.push.test().catch(() => {}); note('Reminders on · test sent'); } catch (e) { note(e.message); }
  });
  // Buddy habits teaser: the Settings row opens a swipeable slideshow; "I want this" is recorded
  // here at once (so the row says so) and sent to the cloud by data.interest (queued when offline).
  q('#buddy')?.addEventListener('click', () => { location.hash = '#/buddy'; });
  const trk = q('.bd .trk');
  if (trk && !buddyGot) {
    const N = ui.BUDDY_N;
    const go = (k, anim = true) => {
      buddyAt = Math.max(0, Math.min(N - 1, k));
      if (!anim) trk.classList.add('drag');
      trk.style.transform = `translateX(${-buddyAt * 100}%)`;
      if (!anim) { void trk.offsetWidth; trk.classList.remove('drag'); }
      scope.querySelectorAll('.bd .prog i').forEach((d, j) => d.classList.toggle('on', j === buddyAt));
      const f = q('.bd-foot'); f.innerHTML = ui.buddyFoot(buddyAt); footBind();
    };
    const footBind = () => {
      q('#bNext')?.addEventListener('click', () => go(buddyAt + 1));
      q('#bLater')?.addEventListener('click', () => leave());
      q('#bWant')?.addEventListener('click', () => {
        localStorage.setItem('marco-interest-buddy', new Date().toISOString()); extra.buddyWant = true;
        data.interest?.(deviceId, 'buddy').catch(e => console.warn('interest', e));
        buddyGot = true; route();
      });
    };
    footBind();
    let x0 = null, y0 = 0, dx = 0, side = false;
    trk.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dx = 0; side = false; });
    trk.addEventListener('pointermove', e => {
      if (x0 == null) return;
      dx = e.clientX - x0;
      if (!side) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; side = true; trk.classList.add('drag'); trk.setPointerCapture?.(e.pointerId); }
      const edge = (buddyAt === 0 && dx > 0) || (buddyAt === N - 1 && dx < 0) ? .35 : 1;   // rubber band at the ends
      trk.style.transform = `translateX(calc(${-buddyAt * 100}% + ${dx * edge}px))`;
    });
    const up = () => { if (x0 == null) return; x0 = null; if (!side) return; trk.classList.remove('drag'); go(Math.abs(dx) > 60 ? buddyAt + (dx < 0 ? 1 : -1) : buddyAt); };
    trk.addEventListener('pointerup', up); trk.addEventListener('pointercancel', up);
  }
  const leave = () => { history.length > 1 ? history.back() : (location.hash = '#/settings'); };
  q('#bX')?.addEventListener('click', leave);
  q('#moods')?.addEventListener('click', () => { location.hash = '#/moods'; });
  q('#mX')?.addEventListener('click', leave);
  q('#mDone')?.addEventListener('click', leave);
  q('#mAgain')?.addEventListener('click', () => { stopMoods(); route(); });
  q('#bDone')?.addEventListener('click', leave);
  // Vacation: pause every habit at once (streaks are kept); turning it off resumes the ones it paused.
  q('#vac')?.addEventListener('click', async () => {
    const hs = snap.state?.habits ?? [], on = !ui.onVacation(snap);
    let set;
    if (on) { set = hs.filter(h => !h.paused).map(h => h.uid); localStorage.setItem('marco-vac', JSON.stringify(set)); }
    else { const was = JSON.parse(localStorage.getItem('marco-vac') || 'null'); set = was?.length ? was : hs.map(h => h.uid); localStorage.removeItem('marco-vac'); }
    for (const [i, h] of hs.entries()) if (set.includes(h.uid)) await send('pause', { ...data.ref(h, i), on });
    note(on ? 'Vacation on · streaks kept' : 'Welcome back');
  });
  q('#tz')?.addEventListener('click', async () => { await send('tz', data.tzArgs()); note('Time zone sent to Marco'); });
  q('#update')?.addEventListener('click', async () => { await send('update', {}); note('Marco is checking for an update'); });
  q('#backups')?.addEventListener('click', async () => {
    let list; try { list = await data.backups(); } catch (e) { return note(e.message); }
    const tmp = document.createElement('div'); tmp.innerHTML = ui.backupSheet(list);
    const el = tmp.firstElementChild; document.body.appendChild(el);
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), reduced.matches ? 0 : 180); };
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-restore],[data-tp-x]'); if (!b) return;
      if ('tpX' in b.dataset) return close();
      const bk = list[+b.dataset.restore];
      if (!confirm(`Replace Marco's habits with the backup from ${bk.day}?`)) return;
      close(); await send('restore', data.restoreArgs(bk)); location.hash = '#/';
    });
  });

  const b = q('#b'), s = q('#s'), w = q('#w');
  if (b) {
    let timer;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const m = v => { const [h, mi] = v.split(':').map(Number); return h * 60 + mi; };
        send('settings', { bright: +b.value, bed: m(s.value), wake: m(w.value) });
      }, 600);
    };
    b.oninput = save;
    scope.querySelectorAll('[data-time]').forEach(btn => btn.addEventListener('click', () => {
      const inp = q('#' + btn.dataset.time);
      pickTime(toMin(inp.value), btn.dataset.title, v => { inp.value = ui.hhmm(v); btn.textContent = ui.ampm(v); save(); });
    }));
  }

  q('#inv')?.addEventListener('click', async () => {
    try { invite = await data.invite(deviceId); route(); setTimeout(() => { invite = null; }, 9 * 60_000); }
    catch (e) { alert(e.message); }
  });
}

// A link from marco.local looks like  .../#pair=123456
async function claimFromLink() {
  const m = (location.hash + location.search).match(/pair=(\d{6})/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + '#/');
  if (!deviceId) {                                   // a new phone (Marco's QR): the first run links with it at the Link step
    frQr(m[1]); if (!fr) frSet(frSteps()[0]);
    route(); return true;
  }
  pairState = { code: m[1], busy: true }; render(ui.pairScreen(pairState));
  try {
    const id = await data.pair(m[1]);
    if (id) { pairState = {}; useDevice(id); }
    else pairState = { code: m[1], error: 'Code expired' };
  } catch (e) { pairState = { code: m[1], error: e.message }; }
  route();
  return true;
}

async function main() {
  addEventListener('hashchange', async () => { if (!(await claimFromLink())) route(); });
  if (deviceId && snap.state) route(); else render(ui.loading());   // instant: last known state
  try {
    await data.start();
  } catch (e) {
    if (deviceId && snap.state) { snap.online = false; return route(); }  // offline: keep showing what we know
    return render(ui.loading("Can't reach the cloud"));
  }
  const mine = data.myMarcos();
  if (deviceId && !mine.some(d => d.id === deviceId)) deviceId = null;   // unlinked meanwhile
  if (!deviceId && mine.length) deviceId = mine[0].id;
  if (deviceId) useDevice(deviceId);
  checkPush().then(() => { if (location.hash === '#/settings') route(); });
  if (!(await claimFromLink())) route();
}

// No long-press menu outside text fields (feels like an app, not a web page).
document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea, [contenteditable]')) e.preventDefault(); });

// App updates (Ori, 2026-12-15): a new version used to need a second open. The new service worker takes over at
// once (skipWaiting + claim in sw.js); then this page swaps to the new code with one quiet reload, only when nothing
// is in progress: while the app is in the background (invisible), or on the plain Home screen. Never mid-action.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, hadOne = !!sw.controller;   // a first install is not an update
  let updateReady = false, reloading = false;
  const idle = () => {
    const h = location.hash || '#/';
    return (h === '#/' || h === '#') && !fr && deviceId && !mode.select && !dragging && !swOpen && !peeking
      && !document.querySelector('.tps, .snack:not([hidden]):not(.tip1):not(.out)') && !document.activeElement?.closest?.('input, textarea');
  };
  const applyUpdate = () => {
    if (!updateReady || reloading) return;
    if (document.visibilityState === 'hidden' || idle()) { reloading = true; location.reload(); }
  };
  sw.addEventListener('controllerchange', () => { if (hadOne) { updateReady = true; applyUpdate(); } });
  sw.register('./sw.js').then(reg => {
    // Look for a new version whenever the app comes back to the front (a PWA can stay open for days).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
      applyUpdate();
    });
  }).catch(e => console.warn('sw', e));
  addEventListener('hashchange', () => setTimeout(applyUpdate, 400));     // e.g. back on Home after editing
  window.__applyUpdate = () => { updateReady = true; applyUpdate(); return reloading; };   // for testing
}
main();
