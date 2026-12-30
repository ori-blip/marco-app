// The eight badges, drawn from a few flat faces: one drawing for every size, a tiny one beside a name and the big one on the page. No picture files.
//   badgeSvg(n, { dull, size })  n = 0 (Iron) to 7 (Legend). Dull = the same shape, nearly grey and half as bright.
// The shapes, colours and light are the drawing Ori said yes to (2026-12-29, flat1.png), and compared with it point by point.
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const C = Object.fromEntries(Object.entries({ iron: '4a515d 7d8694 c3cad5', bronze: '6e3214 bd6a36 f3a672', silver: '767d8a b4bbc7 f7f9fd', gold: '8f5c0c e0a21f ffdf74', plat: '4f7d85 9cc9cf e6fafb', black: '17151b 35323c 6d6977', blue: '1c62c4 4aa8f5 d2f0ff', red: '7d0c22 cf2640 ff8790', violet: '4f1fa8 9450ec dcb8ff' }).map(([k, v]) => [k, v.split(' ').map(hex)]));
const LINE = [16, 11, 15], rad = a => a * Math.PI / 180;
const tone = (m, l) => { const [a, b, c] = C[m]; l = Math.min(1, Math.max(0, l)); return a.map((_, i) => Math.floor(l < .5 ? a[i] + (b[i] - a[i]) * l / .5 : b[i] + (c[i] - b[i]) * (l - .5) / .5)); };
const poly = (n, r, o = 90) => Array.from({ length: n }, (_, i) => [r * Math.cos(rad(o + 360 * i / n)), r * Math.sin(rad(o + 360 * i / n))]);
const star = (n, r, q) => Array.from({ length: 2 * n }, (_, i) => { const d = i % 2 ? q : r; return [d * Math.cos(rad(90 + 180 * i / n)), d * Math.sin(rad(90 + 180 * i / n))]; });
// Every edge moved inwards by d.
function inset(P, d) {
  const n = P.length, s = P.reduce((a, p, i) => a + p[0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * p[1], 0) > 0 ? 1 : -1;
  const L = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return [[p[0] - t[1] * s * d, p[1] + t[0] * s * d], t]; });
  return L.map(([q, u], i) => { const [p, t] = L[(i + n - 1) % n], D = t[0] * u[1] - t[1] * u[0]; if (Math.abs(D) < 1e-6) return q; const k = ((q[0] - p[0]) * u[1] - (q[1] - p[1]) * u[0]) / D; return [p[0] + t[0] * k, p[1] + t[1] * k]; });
}
// The light comes from the top, a little from the left: how bright a face is that leans outwards over the edge p-q.
const lit = (p, q, c) => { const m = [(p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let x = (q[1] - p[1]) / l, y = -(q[0] - p[0]) / l; if (x * m[0] + y * m[1] <= 0) { x = -x; y = -y; } return .5 + .46 * (x * -.42 + y * .91); };
const SHAPES = [['iron', poly(8, 1.04, 67.5)], ['bronze', [[0, 1], [.42, .86], [.86, .9], [.86, .1], [.62, -.5], [0, -1.04], [-.62, -.5], [-.86, .1], [-.86, .9], [-.42, .86]]], ['silver', poly(6, 1.06)], ['gold', star(5, 1.18, .6).map(([x, y]) => [x, y - .09])], ['plat', star(4, 1.18, .52)],
  ['plat', [[-.6, .8], [.6, .8], [1.08, .24], [0, -1.04], [-1.08, .24]]], ['black', [[-.5, 1.02], [.5, 1.02], [.9, .62], [.9, -.62], [.5, -1.02], [-.5, -1.02], [-.9, -.62], [-.9, .62]]], ['gold', star(8, 1.18, .84)]];
// One badge as a list of [corners, colour], the lowest first.
function faces(k) {
  const [rim, S] = SHAPES[k], c = k === 3 ? [0, -.09] : [0, 0], out = [], put = (P, col) => out.push([P, col]), round = (P, f) => P.forEach((a, i) => f(a, P[(i + 1) % P.length], i, (i + 1) % P.length));
  const I = inset(S, .13), J = inset(S, .175); round(S, (a, b, i, j) => put([a, b, I[j], I[i]], tone(rim, .12 + .8 * lit(a, b, c)))); put(I, LINE);
  const meet = (P, m, at) => round(P, (a, b) => put([a, b, at], tone(m, lit(a, b, at)))), cut = (P, m, q, t) => { const T = P.map(([x, y]) => [x * q, y * q]); round(P, (a, b, i, j) => put([a, b, T[j], T[i]], tone(m, lit(a, b, [0, 0])))); put(T, tone(m, t)); };
  if (k === 0) cut(J, 'iron', .62, .46); else if (k === 1) meet(J, 'bronze', [0, .22]); else if (k < 5) meet(J, rim, c); else if (k === 6) cut(J, 'red', .56, .5);
  else if (k === 7) { meet(J, 'gold', [0, 0]); put(poly(8, .6, 67.5), LINE); cut(poly(8, .55, 67.5), 'violet', .56, .52); }
  else { const [A, B, R1, D, E] = J, y0 = R1[1], L = [-.34, y0], R = [.34, y0], T = [0, A[1]]; for (const [P, l] of [[[A, E, L], .62], [[A, L, T], .95], [[T, L, R], .74], [[T, R, B], .5], [[B, R, R1], .34], [[E, L, D], .52], [[L, R, D], .8], [[R, R1, D], .18]]) put(P, tone('blue', l)); }
  return out;
}
const grey = ([r, g, b]) => { const y = .85 * (.2126 * r + .7152 * g + .0722 * b); return [r, g, b].map(v => Math.round((y + .15 * v) * .55)); }, num = v => +v.toFixed(3);
const made = {};
// A thin line in its own colour closes the hair between two faces.
const drawn = (k, dull) => (made[k + (dull ? 'd' : '')] ??= (() => { const P = SHAPES[k][1], [xs, ys] = [0, 1].map(i => P.map(p => p[i])), mm = l => [Math.min(...l), Math.max(...l)], [x0, x1] = mm(xs), [y0, y1] = mm(ys), h = Math.max(x1 - x0, y1 - y0) / 2 * 1.1;
  return [[(x0 + x1) / 2 - h, -(y0 + y1) / 2 - h, 2 * h, 2 * h].map(num).join(' '), faces(k).map(([Q, col]) => { const c = `rgb(${(dull ? grey(col) : col).join()})`; return `<path d="M${Q.map(([x, y]) => `${num(x)} ${num(-y)}`).join('L')}Z" fill="${c}" stroke="${c}"/>`; }).join('')]; })());
export const badgeSvg = (n, { dull = false, size } = {}) => { const [box, d] = drawn(n, dull); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${size ? ` width="${size}" height="${size}"` : ''} stroke-width=".014" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; };
// What stands for a rank on a page: the bar of weeks, the glow of the big moment.
export const TINT = ['#9AA3B1', '#D9834C', '#C9CFDA', '#E8B63C', '#9CC9CF', '#4AA8F5', '#E0445C', '#A468F0'], GLOW = ['#333A46', '#5A3018', '#3F4654', '#5A430F', '#24474D', '#17405F', '#5E1424', '#3F1F78'];
