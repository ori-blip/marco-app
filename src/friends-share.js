// The good news of a week as a picture: whoever made it, with a crown, the habit, how many days. Never a name, who missed, what they play for, or a photo.
// Drawn on this phone and sent nowhere; it leaves only through the phone's own share sheet. It must be ready before the tap: an iPhone opens that sheet
// only right after one. No sharing of pictures here (canShare): no picture, and no button.
//   picture({ habit, faces: [{ look }], days, dots }) -> a File, or null      dots = "1101100", the days on which one of them did it; left out: no dots
import { pairFace } from './friends-face.js';
import { crowned } from './looks.js';

const W = 1080, H = 1920, U = W / 393, INK = '#F6EEF3';
export const fits = file => { try { return !!file && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true; } catch { return false; } };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const faceOf = (look, size) => load('data:image/svg+xml,' + encodeURIComponent(crowned(pairFace('proud'), look).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `)));

export async function picture({ habit, faces, days, dots }) {
  const probe = new File([new Uint8Array(1)], 'marco.png', { type: 'image/png' }); if (!faces.length || !fits(probe)) return null;
  await Promise.all(['600 54px Fraunces', '600 22px Inter'].map(f => document.fonts?.load(f))).catch(() => {});
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); if (!g) return null;
  g.fillStyle = '#120B11'; g.fillRect(0, 0, W, H); g.save(); g.scale(W * 1.2, H * .6); const glow = g.createRadialGradient(.5 / 1.2, 0, 0, .5 / 1.2, 0, .75); glow.addColorStop(0, '#1F4A3A'); glow.addColorStop(1, '#120B11'); g.fillStyle = glow; g.fillRect(0, 0, 1, 1.7); g.restore(); g.scale(U, U);
  const per = faces.length > 4 ? Math.ceil(faces.length / 2) : faces.length, size = Math.min(116, 356 / per + 6), rows = Math.ceil(faces.length / per), two = [habit, faces.length > 1 ? 'together.' : 'this week.'], tall = rows * size + 54 + 116 + 20 + 28 + (dots ? 40 + 58 : 0); let y = (H / U - 50 - tall) / 2;
  const imgs = await Promise.all(faces.map(f => faceOf(f.look, Math.round(size * U)))); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  imgs.forEach((img, i) => { const r = Math.floor(i / per), n = Math.min(per, faces.length - r * per), step = size - 6; g.drawImage(img, 196.5 - (n * step + 6) / 2 + (i % per) * step, y + r * size, size, size); });
  y += rows * size + 54; g.fillStyle = INK; for (const t of two) { let px = 54; g.font = `600 ${px}px Fraunces, Georgia, serif`; const w = g.measureText(t).width; if (w > 341) { px *= 341 / w; g.font = `600 ${px}px Fraunces, Georgia, serif`; } y += 58; g.fillText(t, 196.5, y - 14); }
  y += 20; g.font = '600 22px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(246,238,243,.8)'; g.fillText(`${days} ${days === 1 ? 'day' : 'days'} in one week`, 196.5, y + 21); y += 28 + 40;
  if (dots) { g.font = '600 14px Inter, system-ui, sans-serif'; [...'MTWTFSS'].forEach((d, i) => { const x = 196.5 + (i - 3) * 44; g.fillStyle = dots[i] === '1' ? '#4CC99A' : 'rgba(246,238,243,.12)'; g.beginPath(); g.arc(x, y + 16, 16, 0, 7); g.fill(); g.fillStyle = 'rgba(246,238,243,.75)'; g.fillText(d, x, y + 55); }); }
  g.font = '600 26px Fraunces, Georgia, serif'; g.fillStyle = 'rgba(246,238,243,.85)'; g.fillText('Marco', 196.5, H / U - 52);
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png')), file = blob && new File([blob], 'marco.png', { type: 'image/png' }); return fits(file) ? file : null;
}
