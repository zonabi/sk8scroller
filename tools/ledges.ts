/**
 * The two ledge designs of the stages in each city's paints, with a skater for size, to `shots/ledges.png` (T-32f).
 * Top row New York, bottom row Austin: a blocking ledge (the pavement stepped up, its face etched), a recessed one, a long blocking one.
 * Look at it after touching the ledge art in `featureSpriteIn`. Usage: npm run ledges [out.png] [scale]
 */
import { SKATERS } from '../src/core/skaters';
import { Level } from '../src/core/level';
import { Pix } from '../src/game/art/pixel';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { ATX_LOOK } from '../src/game/art/austin';
import { NYC_LOOK, featureSpriteIn, type CityLook } from '../src/game/art/world';
import { writePng } from './sprites';

const K = 4 / 3,
  ROW = 120,
  W = 560,
  sheet = new Pix(W, ROW * 2);
const blit = (src: Pix, x: number, y: number) => {
  for (let yy = 0; yy < src.h; yy++)
    for (let xx = 0; xx < src.w; xx++) {
      const c = src.get(xx, yy);
      if (c !== -1) sheet.set(x + xx, y + yy, c);
    }
};
function row(ground: number, look: CityLook, who: number) {
  const st = look.street;
  sheet.rect(0, ground - 100, W, 88, 0x2a2238); // the wall's line, in shadow
  sheet.rect(0, ground - 12, W, 12, st.slab);
  sheet.rect(0, ground, W, 3, st.lip);
  sheet.rect(0, ground + 3, W, 5, st.face);
  sheet.rect(0, ground + 8, W, 12, st.road);
  const lv = new Level(1);
  lv.features.length = 0;
  const a = lv.add('ledge', 60, 90, 16),
    b = lv.add('ledge', 180, 90, 16),
    c = lv.add('ledge', 290, 120, 16);
  a.step = c.step = 'raised';
  b.step = 'setback';
  for (const f of [a, b, c]) {
    const s = featureSpriteIn(f, look);
    blit(s.pix, Math.round(f.x * K) - s.ox, ground - s.oy);
  }
  blit(drawSkater(SKATERS[who], POSES.roll0), 30 - OX, ground - 4 - GY);
}
row(ROW - 24, NYC_LOOK, 0);
row(ROW * 2 - 24, ATX_LOOK, 2);
const out = process.argv[2] ?? 'shots/ledges.png';
writePng(out, sheet, Number(process.argv[3] ?? 3), 0x2a1a4a);
console.log(`ledges → ${out}`);
