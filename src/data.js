// data.js - everything about talking to the cloud. No HTML here.
//
// The UI only uses these functions:
//   await data.start()                 sign this phone in (anonymously, kept in the browser)
//   data.myMarcos()                    -> [{id}]  Marcos this phone is linked to
//   await data.pair(code)              -> device id, or null if the code is wrong / expired
//   await data.invite(deviceId)        -> a 6-digit code for linking another phone
//   data.watch(deviceId, onChange)     -> stop()   calls onChange(snapshot) whenever anything changes
//   await data.send(deviceId, kind, args)   kinds: add, edit, delete, done, settings
//
// snapshot = { state, confirmed, stateAt, seenAt, online, pending: [{id, kind, args}], failed: [{kind, result}] }
//   state = what to SHOW: Marco's last state with the app's not-yet-applied changes already applied
//           (so a tap shows instantly). Items still on their way have  pending: true.
//   confirmed = exactly what Marco last sent (see pet/sync.cpp build_state):
//   { v, hero:{title,sub,mood}, done, total,
//     habits:[{name, deadline, days, due, mood, streak, week:[["M",1],...]}],
//     screen:{bright, bed, wake} }
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm';

const SUPABASE_URL = 'https://tuzpclofiakkoyxuteae.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ySLoZW8tMNbtflEjxf09qQ_UJjl1_qt';   // public by design; the database rules protect the data

const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'marco-auth' },
});

let marcos = [];

export async function start() {
  let { data: { session } } = await db.auth.getSession();
  if (!session) {
    const { error } = await db.auth.signInAnonymously();
    if (error) throw error;
  }
  await refreshMarcos();
}

async function refreshMarcos() {
  const { data, error } = await db.from('members').select('device_id, created_at').order('created_at');
  if (error) throw error;
  marcos = data.map(r => ({ id: r.device_id }));
  return marcos;
}

export function myMarcos() { return marcos; }

export async function pair(code) {
  const { data, error } = await db.rpc('pair_claim', { p_code: String(code).trim() });
  if (error) throw error;
  if (data) await refreshMarcos();
  return data;
}

export async function invite(deviceId) {
  const { data, error } = await db.rpc('invite_code', { p_device: deviceId });
  if (error) throw error;
  return data;
}

let watcher = null;    // the live view, so send() can show a change before the cloud even answers

export async function send(deviceId, kind, args) {
  const local = { id: 'local-' + Math.random(), kind, args };
  watcher?.addLocal(local);
  try {
    const { data: { session } } = await db.auth.getSession();
    const { error } = await db.from('commands').insert({ device_id: deviceId, kind, args, created_by: session.user.id });
    if (error) throw error;
  } catch (e) { watcher?.dropLocal(local); throw e; }
}

// ---- Show app changes right away (Marco confirms them a few seconds later) ----
const fmtDue = m => { const h = Math.floor(m / 60), mm = m % 60, h12 = h % 12 || 12; return `by ${h12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const findHabit = (list, a) => { const h = list[a.i]; return h && h.name === a.match ? a.i : list.findIndex(x => x.name === a.match); };

function applyPending(confirmed, pending) {
  if (!confirmed || !pending.length) return confirmed;
  const st = structuredClone(confirmed);
  st.habits ||= [];
  for (const { kind, args: a = {} } of pending) {
    const i = findHabit(st.habits, a);
    if (kind === 'done' && i >= 0) {
      const h = st.habits[i];
      const today = (h.week || []).find(w => w[1] === 2);
      if (!today) continue;                                  // not due today / already done
      today[1] = 1; h.mood = 5; h.streak += 1; h.pending = true; st.done += 1;
      if (st.done >= st.total) st.hero = { title: 'All done today', sub: 'Marco is happy', mood: 5 };
    } else if (kind === 'add') {
      st.habits.push({ name: a.name, deadline: a.deadline, days: a.days, due: fmtDue(a.deadline), mood: 0, streak: 0, week: [], pending: true });
    } else if (kind === 'edit' && i >= 0) {
      Object.assign(st.habits[i], { name: a.name, deadline: a.deadline, days: a.days, due: fmtDue(a.deadline), pending: true });
    } else if (kind === 'delete' && i >= 0) {
      st.habits.splice(i, 1);
    } else if (kind === 'settings') {
      st.screen = { ...st.screen, ...a };
    }
  }
  return st;
}

// Live view of one Marco: his last state + app changes he hasn't applied yet.
export function watch(deviceId, onChange) {
  let snap = { state: null, confirmed: null, stateAt: null, seenAt: null, online: false, pending: [], failed: [] };
  let stopped = false, locals = [], loaded = [];
  const emit = () => {
    const seen = Math.max(Date.parse(snap.seenAt || 0) || 0, Date.parse(snap.stateAt || 0) || 0);
    snap.online = Date.now() - seen < 90_000;
    snap.pending = [...loaded, ...locals];
    snap.state = applyPending(snap.confirmed, snap.pending);
    if (!stopped) onChange({ ...snap });
  };

  async function load() {
    const since = new Date(Date.now() - 60_000).toISOString();
    const [dev, cmds] = await Promise.all([
      db.from('devices').select('state, state_at, seen_at').eq('id', deviceId).maybeSingle(),
      db.from('commands').select('id, kind, args, done_at, result')
        .eq('device_id', deviceId).or(`done_at.is.null,done_at.gt.${since}`).order('id'),
    ]);
    if (dev.data) { snap.confirmed = dev.data.state; snap.stateAt = dev.data.state_at; snap.seenAt = dev.data.seen_at; }
    if (cmds.data) {
      loaded = cmds.data.filter(c => !c.done_at);
      snap.failed = cmds.data.filter(c => c.done_at && c.result && c.result !== 'ok');
      // A local change is now in the cloud's list (or already applied): stop showing our own copy.
      const key = a => JSON.stringify(a, Object.keys(a || {}).sort());       // the cloud may reorder keys
      const same = (l, c) => c.kind === l.kind && key(c.args) === key(l.args);
      locals = locals.filter(l => !cmds.data.some(c => same(l, c)));
    }
    emit();
  }

  const ch = db.channel('marco-' + deviceId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'devices', filter: `id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commands', filter: `device_id=eq.${deviceId}` }, load)
    .subscribe();

  watcher = {
    addLocal(c) { locals.push(c); emit(); },
    dropLocal(c) { locals = locals.filter(l => l !== c); emit(); },
  };
  load();
  const poll = setInterval(load, 15_000);                 // backup in case the live connection drops
  const tick = setInterval(emit, 10_000);                 // keep "last seen" fresh
  const onVisible = () => { if (document.visibilityState === 'visible') load(); };
  document.addEventListener('visibilitychange', onVisible);

  return function stop() {
    stopped = true;
    watcher = null;
    clearInterval(poll); clearInterval(tick);
    document.removeEventListener('visibilitychange', onVisible);
    db.removeChannel(ch);
  };
}
