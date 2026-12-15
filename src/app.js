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

const render = html => { root.innerHTML = html; bind(); };

function route() {
  const h = location.hash || '#/';
  if (!deviceId) return render(ui.pairScreen(pairState));
  if (h.startsWith('#/edit/')) {
    const i = +h.slice(7), habit = snap.state?.habits?.[i];
    return habit ? render(ui.habitForm(habit, i)) : (location.hash = '#/');
  }
  if (h === '#/add') return render(ui.habitForm(null));
  if (h === '#/settings') return render(ui.settings(snap, invite));
  render(ui.home(snap));
}

// Re-draw on live updates, but never while the user is typing in a form.
function onSnapshot(s) {
  snap = s;
  localStorage.setItem('marco-snap', JSON.stringify(s));
  const h = location.hash || '#/';
  if (h === '#/' || h === '#') route();
}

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

  root.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.done, v = snap.state.habits[i];
    b.disabled = true; b.textContent = '...';
    send('done', { i, match: v.name });
  }));

  root.querySelectorAll('[data-chip]').forEach(b => b.addEventListener('click', () => { q('#n').value = b.dataset.chip; }));

  q('#habit')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, i = +f.dataset.i;
    let days = 0;
    for (let b = 0; b < 7; b++) if (f['d' + b].checked) days |= 1 << b;
    if (!days) return alert('Pick at least one day');
    const [hh, mm] = f.t.value.split(':').map(Number);
    const args = { name: f.n.value.trim(), deadline: hh * 60 + mm, days };
    if (!args.name) return;
    if (i >= 0) await send('edit', { ...args, i, match: snap.state.habits[i].name });
    else await send('add', args);
    location.hash = '#/';
  });

  q('#del')?.addEventListener('click', async () => {
    const i = +q('#habit').dataset.i;
    if (!confirm('Delete this habit and its streak?')) return;
    await send('delete', { i, match: snap.state.habits[i].name });
    location.hash = '#/';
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
  if (!(await claimFromLink())) route();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
main();
