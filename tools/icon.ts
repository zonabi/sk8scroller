/**
 * The app icon (UI-09, his yes of 2026-12-16): his SK8 mark on the logo's sunset fade, to `public/` as the three files the
 * page and the manifest name. Each is drawn on its own grid and shown at a whole multiple, like the logo:
 *   icon-512.png          128 grid × 4, the 96 mark   (manifest)
 *   icon-192.png           96 grid × 2, the 64 mark   (manifest, and the browser tab)
 *   apple-touch-icon.png   90 grid × 2, the 64 mark   (iPhone home screen: 180 px; iOS rounds the corners itself)
 * The files are committed: run this after changing the mark (`src/game/art/mark.ts`) or the fade. Usage: npm run icon
 */
import { bayer, Pix } from '../src/game/art/pixel';
import { LOGO_PAL } from '../src/game/art/logo';
import { mark, type MarkSize } from '../src/game/art/mark';
import { writePng } from './sprites';

const SHADOW = LOGO_PAL.h;
/** The banner's fade, top to bottom, over the whole square: violet, between, pink, ordered-dithered. */
const STOPS = [LOGO_PAL.d, LOGO_PAL.d, LOGO_PAL.a, LOGO_PAL.c, LOGO_PAL.c];
function icon(grid: number, size: MarkSize): Pix {
  const p = new Pix(grid, grid),
    m = mark(size),
    ox = Math.round((grid - m.w) / 2),
    oy = Math.round((grid - m.h) / 2),
    drop = size === 96 ? 3 : 2;
  for (let y = 0; y < grid; y++)
    for (let x = 0; x < grid; x++) {
      const t = (y / (grid - 1)) * (STOPS.length - 1),
        i = Math.min(STOPS.length - 2, Math.floor(t));
      p.set(x, y, t - i > bayer(x, y) ? STOPS[i + 1] : STOPS[i]);
    }
  // a block shadow down and right of the mark, then the mark
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.get(x, y) !== -1) p.set(ox + x + drop, oy + y + drop, SHADOW);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      const c = m.get(x, y);
      if (c !== -1) p.set(ox + x, oy + y, c);
    }
  return p;
}
writePng('public/icon-512.png', icon(128, 96), 4);
writePng('public/icon-192.png', icon(96, 64), 2);
writePng('public/apple-touch-icon.png', icon(90, 64), 2);
console.log('public/icon-512.png · public/icon-192.png · public/apple-touch-icon.png');
