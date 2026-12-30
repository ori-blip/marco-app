// A QR code of a link, drawn on the phone itself: no library, no connection. Bytes, error correction M, versions 1 to 6 (up to 106 letters: the longest link of
// ours has 55). qa/ui/solo/friends-link.mjs reads what it draws and compares it with the link.
//   qr(text) -> an <svg>, dark on nothing, with the empty edge a camera needs. '' = too long.
const SIZE = [0, 26, 44, 70, 100, 134, 172], EC = [0, 10, 16, 26, 18, 24, 16], BLOCKS = [0, 1, 1, 1, 2, 2, 4];      // per version: all bytes, correction bytes in a block, blocks
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
// The correction bytes of one block: what is left when it is divided by the polynomial for that many.
function correct(data, n) {
  let poly = [1]; for (let i = 0; i < n; i++) poly = [...poly, 0].map((c, k) => c ^ (k ? mul(poly[k - 1], EXP[i]) : 0));
  const rest = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) poly.forEach((c, k) => { rest[i + k] ^= mul(c, f); }); } return rest.slice(data.length);
}
function bytes(text, v) {
  const src = [...new TextEncoder().encode(text)], room = SIZE[v] - EC[v] * BLOCKS[v], bits = [4, src.length].flatMap((n, i) => [...n.toString(2).padStart(i ? 8 : 4, '0')]).concat(src.flatMap(b => [...b.toString(2).padStart(8, '0')]));
  for (let i = 0; i < 4 && bits.length < room * 8; i++) bits.push('0'); while (bits.length % 8) bits.push('0');
  const all = bits.join('').match(/.{8}/g).map(b => parseInt(b, 2)); for (let i = 0; all.length < room; i++) all.push(i % 2 ? 17 : 236);
  const per = room / BLOCKS[v], data = Array.from({ length: BLOCKS[v] }, (_, i) => all.slice(i * per, (i + 1) * per)), ec = data.map(d => correct(d, EC[v]));      // in these versions all blocks are the same length
  return [data, ec].flatMap(list => list[0].flatMap((_, i) => list.map(b => b[i])));
}
const MASK = [(y, x) => (y + x) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + (x / 3 | 0)) % 2, (y, x) => y * x % 2 + y * x % 3, (y, x) => (y * x % 2 + y * x % 3) % 2, (y, x) => ((y + x) % 2 + y * x % 3) % 2];
// How hard a pattern is to read: long runs, squares of one colour, what looks like a corner, too much of one colour.
function penalty(m) {
  const n = m.length; let p = 0, dark = 0; const rows = m.map(r => r.map(Number).join('')), cols = m.map((_, x) => m.map(r => +r[x]).join(''));
  for (const l of [...rows, ...cols]) { for (const run of l.match(/0{5,}|1{5,}/g) ?? []) p += run.length - 2; for (let i = 0; i + 11 <= n; i++) if (['10111010000', '00001011101'].includes(l.slice(i, i + 11))) p += 40; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += +m[y][x]; if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; } return p + 10 * Math.floor(Math.abs(dark * 100 / n / n - 50) / 5);
}
export function modules(text, only) {      // only = this pattern (for the test)
  const len = new TextEncoder().encode(text).length, v = [1, 2, 3, 4, 5, 6].find(q => len + 2 <= SIZE[q] - EC[q] * BLOCKS[q]); if (!v) return null;
  const n = 17 + 4 * v, data = bytes(text, v), set = Array.from({ length: n }, () => Array(n).fill(null)), dot = (y, x, on) => { if (y >= 0 && x >= 0 && y < n && x < n) set[y][x] = !!on; };
  for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let i = -1; i < 8; i++) for (let k = -1; k < 8; k++) { const d = Math.max(Math.abs(i - 3), Math.abs(k - 3)); dot(y + i, x + k, d !== 2 && d < 4); }      // the three corners
  if (v > 1) for (let i = -2; i < 3; i++) for (let k = -2; k < 3; k++) dot(n - 7 + i, n - 7 + k, Math.max(Math.abs(i), Math.abs(k)) !== 1);
  for (let i = 8; i < n - 8; i++) { dot(6, i, i % 2 === 0); dot(i, 6, i % 2 === 0); } for (let i = 0; i < 9; i++) for (const [y, x] of [[8, i], [i, 8], [8, n - 1 - i], [n - 1 - i, 8]]) if (set[y][x] === null && !(i === 8 && (x === n - 9 || y === n - 9))) set[y][x] = false; dot(n - 8, 8, 1);
  const free = set.map(r => r.map(c => c === null)); let at = 0, up = true;
  for (let x = n - 1; x > 0; x -= 2, up = !up) { if (x === 6) x--; for (let i = 0; i < n; i++) for (const c of [x, x - 1]) { const y = up ? n - 1 - i : i; if (free[y][c]) { set[y][c] = !!(data[at >> 3] >> 7 - (at & 7) & 1); at++; } } }
  return MASK.map((hit, k) => {
    const m = set.map((r, y) => r.map((c, x) => (free[y][x] ? c !== (hit(y, x) % 1 === 0 && hit(y, x) === 0) : c))); let f = k << 10; for (let i = 14; i > 9; i--) if (f >> i & 1) f ^= 0x537 << i - 10; f = (k << 10 | f) ^ 0x5412;      // M = 00, then the pattern
    for (let i = 0; i < 15; i++) { const on = !!(f >> i & 1); m[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = on; m[8][i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i] = on; } return { m, p: penalty(m), k };
  }).filter(it => only === undefined || it.k === only).reduce((a, b) => (b.p < a.p ? b : a));
}
export function qr(text) {
  const it = modules(text); if (!it) return ''; const { m } = it, n = m.length + 6, d = m.flatMap((r, y) => r.map((on, x) => (on ? `M${x + 3} ${y + 3}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${n} ${n}" width="100%" height="100%" fill="#1B1419" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
}
