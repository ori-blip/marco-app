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
let extra = { push: 'off', phoneTz: Intl.DateTimeFormat().resolvedOptions().timeZone, backups: null, note: '' };
let hist = null;                       // { uid, days } for the history screen
let openUid = null;                    // the habit card that is open on the home screen

const render = html => { root.innerHTML = html; bind(); };

function route() {
  const h = location.hash || '#/';
  if (!deviceId) return render(ui.pairScreen(pairState));
  const habits = snap.state?.habits ?? [];
  openUid = h.startsWith('#/h/') ? +h.slice(4) : null;   // #/h/<uid> = that card is open (back button closes it)
  if (h.startsWith('#/edit/')) {
    const i = +h.slice(7), habit = habits[i];
    return habit ? render(ui.habitForm(habit, i, snap.looks?.[habit.uid], habits.length)) : (location.hash = '#/');
  }
  if (h.startsWith('#/history/')) {
    const i = +h.slice(10), habit = habits[i];
    if (!habit) return (location.hash = '#/');
    if (hist?.uid !== habit.uid) {
      hist = { uid: habit.uid, days: [] };
      data.history(deviceId, habit.uid).then(d => { hist = { uid: habit.uid, days: d }; if (location.hash === h) route(); }).catch(() => {});
    }
    return render(ui.historyScreen(habit, hist.days, snap.state.today ?? Math.floor(Date.now() / 864e5)));
  }
  if (h === '#/add') return render(ui.habitForm(null));
  if (h === '#/settings') return render(ui.settings(snap, invite, extra));
  render(ui.home(snap, data.cards(snap), openUid));
}

// Re-draw on live updates, but never while the user is typing in a form.
function onSnapshot(s) {
  snap = s;
  localStorage.setItem('marco-snap', JSON.stringify(s));
  const h = location.hash || '#/';
  if (h === '#/' || h === '#' || h.startsWith('#/h/') || h.startsWith('#/history/')) route();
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
  try { await data.send(deviceId, kind, args); }
  catch (e) { alert("Can't reach the cloud: " + e.message); }
}

function bind() {
  const q = s => root.querySelector(s);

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

  root.querySelectorAll('[data-open]').forEach(c => c.addEventListener('click', () => { location.hash = '#/h/' + c.dataset.open; }));
  root.querySelectorAll('[data-close]').forEach(c => c.addEventListener('click', e => { e.stopPropagation(); history.length > 1 ? history.back() : (location.hash = '#/'); }));
  root.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const i = +b.dataset.done, v = snap.state.habits[i];
    send('done', data.ref(v, i));                     // shows as done instantly
  }));
  root.querySelectorAll('[data-undo]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const i = +b.dataset.undo; send('undo', data.ref(snap.state.habits[i], i));
  }));

  root.querySelectorAll('[data-chip]').forEach(b => b.addEventListener('click', () => { q('#n').value = b.dataset.chip; }));

  q('#habit')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, i = +f.dataset.i;
    let days = 0;
    for (let b = 0; b < 7; b++) if (f['d' + b].checked) days |= 1 << b;
    if (!days) return alert('Pick at least one day');
    const [hh, mm] = f.t.value.split(':').map(Number);
    const args = { name: f.n.value.trim(), deadline: hh * 60 + mm, days, goal: +f.goal.value };
    if (!args.name) return;
    const look = { emoji: f.emoji.value.trim() || null, color: null, remind: +f.remind.value };
    let uid;
    if (i >= 0) { const v = snap.state.habits[i]; uid = v.uid; await send('edit', { ...args, ...data.ref(v, i) }); }
    else { uid = crypto.getRandomValues(new Uint32Array(1))[0] || 1; await send('add', { ...args, uid }); }
    if (uid) data.setLook(deviceId, uid, look).catch(() => {});
    location.hash = '#/';
  });

  const cur = () => { const i = +q('#habit').dataset.i; return [i, snap.state.habits[i]]; };
  q('#del')?.addEventListener('click', async () => {
    const [i, v] = cur();
    if (!confirm('Delete this habit and its streak?')) return;
    await send('delete', data.ref(v, i));
    location.hash = '#/';
  });
  q('#up')?.addEventListener('click', async () => { const [i, v] = cur(); await send('move', { ...data.ref(v, i), to: i - 1 }); location.hash = '#/'; });
  q('#down')?.addEventListener('click', async () => { const [i, v] = cur(); await send('move', { ...data.ref(v, i), to: i + 1 }); location.hash = '#/'; });
  q('#pause')?.addEventListener('click', async () => { const [i, v] = cur(); await send('pause', { ...data.ref(v, i), on: !v.paused }); location.hash = '#/'; });

  q('#push-on')?.addEventListener('click', async () => {
    try { await data.push.enable(deviceId); await checkPush(); note('Reminders on'); } catch (e) { note(e.message); }
  });
  q('#push-off')?.addEventListener('click', async () => { await data.push.disable().catch(() => {}); await checkPush(); route(); });
  q('#push-test')?.addEventListener('click', async () => { await data.push.test().catch(() => {}); note('Sent · check your phone'); });
  q('#tz')?.addEventListener('click', async () => { await send('tz', data.tzArgs()); note('Time zone sent to Marco'); });
  q('#update')?.addEventListener('click', async () => { await send('update', {}); note('Marco is checking for an update'); });
  q('#backups')?.addEventListener('click', async () => {
    try { extra.backups = await data.backups(); route(); } catch (e) { note(e.message); }
  });
  root.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', async () => {
    const bk = extra.backups[+b.dataset.restore];
    if (!confirm(`Replace Marco's habits with the backup from ${bk.day}?`)) return;
    await send('restore', data.restoreArgs(bk));
    extra.backups = null; location.hash = '#/';
  }));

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
    b.oninput = save; s.onchange = save; w.onchange = save;
  }

  q('#inv')?.addEventListener('click', async () => {
    try { invite = await data.invite(deviceId); route(); setTimeout(() => { invite = null; }, 9 * 60_000); }
    catch (e) { alert(e.message); }
  });
}

// A link from marco.local looks like  .../#pair=123456
async function claimFromLink() {
  const m = location.hash.match(/pair=(\d{6})/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + '#/');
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

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
main();
