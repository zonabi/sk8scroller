/**
 * The two ledge designs of the stages in each city's paints, with a skater for size, to `shots/ledges.png` (T-32f).
 * Top row New York, then Austin: a blocking ledge (the pavement stepped up, its face etched), a recessed one, a long blocking one.
 * Third row Barcelona (T-41b), whose recessed ledge is here the tiled bench (about every other one is: `isBench`), and after
 * the ledges its café table (a cone, and a cluster of three) and its menu board (a barrier).
 * Look at it after touching the ledge art in `featureSpriteIn`. Usage: npm run ledges [out.png] [scale]
 */
import { SKATERS } from '../src/core/skaters';
import { Level } from '../src/core/level';
import { Pix } from '../src/game/art/pixel';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { ATX_LOOK } from '../src/game/art/austin';
import { BCN_LOOK } from '../src/game/art/barcelona';
import { isBench } from '../src/game/art/bcnStreet';
import { NYC_LOOK, featureSpriteIn, type CityLook } from '../src/game/art/world';
import { writePng } from './sprites';

const K = 4 / 3,
  ROW = 120,
  W = 920,
  sheet = new Pix(W, ROW * 3);
const blit = (src: Pix, x: number, y: number) => {
  for (let yy = 0; yy < src.h; yy++)
    for (let xx = 0; xx < src.w; xx++) {
      const c = src.get(xx, yy);
      if (c !== -1) sheet.set(x + xx, y + yy, c);
    }
};
function row(ground: number, look: CityLook, who: number, own = false) {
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
  const all = [a, b, c];
  if (own) {
    while (!isBench(b)) b.id += 100; // a recessed ledge the city dresses as its bench
    const plain = lv.add('ledge', 290, 120, 16);
    plain.step = 'setback';
    while (isBench(plain)) plain.id += 100; // and one it leaves as marble
    c.x = 420;
    c.w = 90;
    all.push(plain, lv.add('cone', 530, 8, 10));
    for (let i = 0; i < 3; i++) all.push(lv.add('cone', 570 + i * 16, 8, 10));
    all.push(lv.add('barrier', 650, 12, 22));
  }
  for (const f of all) {
    const s = featureSpriteIn(f, look);
    blit(s.pix, Math.round(f.x * K) - s.ox, ground - s.oy);
  }
  blit(drawSkater(SKATERS[who], POSES.roll0), 30 - OX, ground - 4 - GY);
}
row(ROW - 24, NYC_LOOK, 0);
row(ROW * 2 - 24, ATX_LOOK, 2);
row(ROW * 3 - 24, BCN_LOOK, 1, true);
const out = process.argv[2] ?? 'shots/ledges.png';
writePng(out, sheet, Number(process.argv[3] ?? 3), 0x2a1a4a);
console.log(`ledges → ${out}`);
