// Marco as he feels about one habit two people share. He's drawn by the app itself (face.js); only his eyes, brows and mouth change here:
// smug = ahead, worried = behind, asleep = two days without news. Level is his calm face, a goal that's reached his proud one. Never red,
// never heartbroken: a friend sees this face too. qa/ui/solo/friends-look.mjs fails when face.js changes a line this file looks for.
import { marco } from './face.js';
import { wear } from './looks.js';
const swap = (s, list) => list.reduce((t, [a, b]) => { if (!t.includes(a)) console.warn('Friends: a face changed', a); return t.replace(a, b); }, s);
const FACES = {
  calm: (n, k) => marco(0, n, k), proud: (n, k) => marco(5, n, k),
  zz: (n, k) => swap(marco(5, n, k), [['M62 108Q73 96 84 108', 'M62 104Q73 114 84 104'], ['M138 108Q127 96 116 108', 'M138 104Q127 114 116 104']]),
  smug: (n, k) => swap(marco(1, n, k), [['stop-color="#FFF1B8"', 'stop-color="#C4F5E1"'], ['stop-color="#E8B22E"', 'stop-color="#3FB58C"'], ['M94 132L106 132', 'M92 129Q102 139 113 126']]),
  worried: (n, k) => swap(marco(0, n, k), [['stop-color="#C4F5E1"', 'stop-color="#FFF1B8"'], ['stop-color="#3FB58C"', 'stop-color="#E8B22E"'], ['M64 82Q73 77 82 81', 'M61 85Q70 80 83 73'], ['M136 82Q127 77 118 81', 'M139 85Q130 80 117 73'], ['M88 126Q94 134 100 126Q106 134 112 126', 'M89 134Q94 128 100 132Q106 136 111 130']]),
};
// goal, done = the ring: this week's days, one part for each. 0 = one grey ring (nothing counts yet). look = what he wears (looks.js), none = nothing.
export const pairFace = (f, goal = 0, done = 0, look = null) => wear((FACES[f] ?? FACES.calm)(goal, Math.min(goal, done)), look);
