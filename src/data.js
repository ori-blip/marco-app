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
// snapshot = { state, stateAt, seenAt, online, pending: [{id, kind, args}], failed: [{kind, result}] }
//   state is exactly what Marco sends (see pet/sync.cpp build_state):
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

export async function send(deviceId, kind, args) {
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from('commands').insert({ device_id: deviceId, kind, args, created_by: user.id });
  if (error) throw error;
}

// Live view of one Marco: his last state + app changes he hasn't applied yet.
export function watch(deviceId, onChange) {
  let snap = { state: null, stateAt: null, seenAt: null, online: false, pending: [], failed: [] };
  let stopped = false;
  const emit = () => {
    const seen = Math.max(Date.parse(snap.seenAt || 0) || 0, Date.parse(snap.stateAt || 0) || 0);
    snap.online = Date.now() - seen < 90_000;
    if (!stopped) onChange({ ...snap });
  };

  async function load() {
    const since = new Date(Date.now() - 60_000).toISOString();
    const [dev, cmds] = await Promise.all([
      db.from('devices').select('state, state_at, seen_at').eq('id', deviceId).maybeSingle(),
      db.from('commands').select('id, kind, args, done_at, result')
        .eq('device_id', deviceId).or(`done_at.is.null,done_at.gt.${since}`).order('id'),
    ]);
    if (dev.data) { snap.state = dev.data.state; snap.stateAt = dev.data.state_at; snap.seenAt = dev.data.seen_at; }
    if (cmds.data) {
      snap.pending = cmds.data.filter(c => !c.done_at);
      snap.failed = cmds.data.filter(c => c.done_at && c.result && c.result !== 'ok');
    }
    emit();
  }

  const ch = db.channel('marco-' + deviceId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'devices', filter: `id=eq.${deviceId}` }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commands', filter: `device_id=eq.${deviceId}` }, load)
    .subscribe();

  load();
  const poll = setInterval(load, 15_000);                 // backup in case the live connection drops
  const tick = setInterval(emit, 10_000);                 // keep "last seen" fresh
  const onVisible = () => { if (document.visibilityState === 'visible') load(); };
  document.addEventListener('visibilitychange', onVisible);

  return function stop() {
    stopped = true;
    clearInterval(poll); clearInterval(tick);
    document.removeEventListener('visibilitychange', onVisible);
    db.removeChannel(ch);
  };
}
