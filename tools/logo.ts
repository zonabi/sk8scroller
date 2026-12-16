/**
 * The logo at its four sizes, as the game paints it, to `shots/logo.png` (UI-09): each at 6× on the menu's night colour.
 * Look at it after changing a pixel in `src/game/art/logo.ts`. Usage: npm run logo [out.png] [scale]
 */
import fs from 'node:fs';
import path from 'node:path';
import { Pix } from '../src/game/art/pixel';
import { logo, type LogoSize } from '../src/game/art/logo';
import { writePng } from './sprites';

const SIZES: LogoSize[] = [96, 72, 64, 56],
  pics = SIZES.map(logo),
  GAP = 8,
  sheet = new Pix(
    pics.reduce((n, p) => n + p.w + GAP, GAP),
    pics[0].h + GAP * 2,
  );
let x = GAP;
for (const p of pics) {
  for (let yy = 0; yy < p.h; yy++)
    for (let xx = 0; xx < p.w; xx++) {
      const c = p.get(xx, yy);
      if (c !== -1) sheet.set(x + xx, GAP + yy, c);
    }
  x += p.w + GAP;
}
const out = process.argv[2] ?? 'shots/logo.png';
fs.mkdirSync(path.dirname(out), { recursive: true });
writePng(out, sheet, Number(process.argv[3] ?? 6), 0x26134c);
console.log(`${out}: ${SIZES.map((s, i) => `${s} → ${pics[i].w}×${pics[i].h}`).join(' · ')}`);
