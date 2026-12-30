// Friends: the live line. While a chat is open the phone listens at Supabase Realtime for "something is new" and "typing", so a message is there at once.
// Nothing else ever travels on it: no text, no name, no photo, nobody's id (in a group: the number of whoever types, as in its list of people). Which line it is (topic) only the server knows and tells the two friends
// (solo-friends, chat). Whatever comes in may be forged: friends-chat.js only looks at the server because of it, not too often. Without the line it asks every
// few seconds, as before. Only the few words of the protocol (Phoenix) that this needs; the whole Supabase library would be 200 KB.
import { CLOUD } from './config.js';
const SEC = 1000, BEAT = 25 * SEC, SLOW = 8 * SEC, ADDRESS = `${CLOUD.url.replace(/^http/, 'ws')}/realtime/v1/websocket?vsn=1.0.0&apikey=${encodeURIComponent(CLOUD.key)}`;
let ws = null, topic = '', ears = null, since = 0, ref = 0, tries = 0, again = 0, beat = 0, late = 0;      // ears = { up(yes), news(k), typing(yes, by) }; since = up since then, 0 = not up; again, beat, late = timers: the next try, the next sign of life, no answer to the last one

const room = () => 'realtime:' + topic, put = (to, event, payload) => { try { ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: '1' })); } catch { lost(); } };
export const up = () => since;
export function join(to, hands) { if (!to || !CLOUD.url || !('WebSocket' in window)) return leave(); if (to === topic) return; leave(); topic = to; ears = hands; dial(); }
export function leave() { topic = ''; tries = 0; clearTimeout(again); again = 0; drop(); }
// Back in the app, or another network: the line from before may be dead without anybody having said so. sure = it is: a new one at once. Else it has 2 seconds to answer.
export function wake(sure) { if (!topic) return; tries = 0; if (sure || !since) dial(); else alive(2 * SEC); }
export function type(yes, by) { if (since) put(room(), 'broadcast', { type: 'broadcast', event: 'typing', payload: { on: yes, ...(by == null ? {} : { by }) } }); }

function drop() { for (const t of [beat, late]) clearTimeout(t); since = 0; const w = ws; ws = null; if (!w) return; w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch {} }
// Gone. Again after a moment, longer each time (30 seconds at most) and never both phones at the same instant.
function lost() { if (!topic) return; const was = since; if (was && Date.now() - was > 20 * SEC) tries = 0; drop(); clearTimeout(again); again = setTimeout(dial, Math.min(30 * SEC, 500 * 2 ** tries++) * (.7 + Math.random() * .6)); if (was) ears.up(false); }
function alive(ms = SLOW) { clearTimeout(late); late = setTimeout(lost, ms); put('phoenix', 'heartbeat', {}); }
function dial() {
  clearTimeout(again); again = 0; const was = since; drop(); if (was) ears.up(false); if (!topic) return; let w; try { w = ws = new WebSocket(ADDRESS); } catch { return lost(); }
  late = setTimeout(lost, SLOW); w.onclose = w.onerror = lost; let joined = '';
  w.onopen = () => { put(room(), 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, postgres_changes: [], private: false } }); joined = String(ref); };
  w.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object' || (m.topic !== room() && m.topic !== 'phoenix')) return; const p = m.payload; if (since) clearTimeout(late);      // whatever it says, it is alive
    if (m.event === 'phx_reply' && m.ref === joined && m.topic === room()) { if (p?.status !== 'ok') return lost(); clearTimeout(late); if (since) return; since = Date.now(); beating(); return ears.up(true); }
    if (m.topic !== room() || !since) return; if (['phx_error', 'phx_close'].includes(m.event) || (m.event === 'system' && p?.status === 'error')) return lost(); if (m.event !== 'broadcast') return;
    if (p?.event === 'new') ears.news(typeof p.payload?.k === 'string' ? p.payload.k.slice(0, 40) : ''); else if (p?.event === 'typing') ears.typing(p.payload?.on !== false, p.payload?.by);
  };
}
function beating() { clearTimeout(beat); beat = setTimeout(() => { alive(); beating(); }, BEAT); }
