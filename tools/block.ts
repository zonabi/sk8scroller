/**
 * The two three-storey blocks, each after a shop and an alley, with skaters on the line. Top: the long block (T-29h), where
 * balcony, stair and balcony are one rail. Bottom: the stacked fire escape (T-29i), where you hop onto the stair's handrail.
 * Usage: npm run block [out.png] [scale] [--city bcn]   (a city with a block of its own, T-41b: Barcelona's iron balconies)
 */
import { SKATERS } from '../src/core/skaters';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { featureSpriteIn } from '../src/game/art/world';
import { cityArt } from '../src/game/art/cities';
import { Pix } from '../src/game/art/pixel';
import { Level, railY, type Feature } from '../src/core/level';
import { writePng } from './sprites';

const args = process.argv.slice(2),
  ci = args.indexOf('--city'),
  city = ci < 0 ? undefined : args.splice(ci, 2)[1],
  look = cityArt(city).look;
// the level only supplies add(); the lines are laid out by hand so the sheet does not move with the generator
const K = 4 / 3,
  ROW = 500,
  W = Math.round(840 * K) + 60,
  sheet = new Pix(W, ROW * 2),
  ax = (x: number) => 20 + Math.round(x * K);
const blit = (src: Pix, x: number, y: number) => {
  for (let yy = 0; yy < src.h; yy++)
    for (let xx = 0; xx < src.w; xx++) {
      const c = src.get(xx, yy);
      if (c !== -1) sheet.set(x + xx, y + yy, c);
    }
};
function row(ground: number, stacked: boolean) {
  const lv = new Level(1);
  lv.features.length = 0;
  const aw = lv.add('rail', 20, 240, 64, undefined, 'awning'),
    x = 304;
  let on: [number, keyof typeof POSES, Feature, number][];
  if (stacked) {
    const low = lv.add('rail', x, 400, 114, undefined, 'fireescape'),
      high = lv.add('rail', x, 400, 216, undefined, 'fireescape'),
      stair = lv.add('rail', x + 90, 136, 114, 216, 'fireescape');
    high.join = true;
    low.block = stair.block = high.block = { x: x - 10.5, w: 421, floors: 3, id: low.id, stack: [low, stair, high] };
    on = [
      [1, 'soul', aw, 150],
      [2, 'frontside', low, x + 40],
      [3, 'soul', stair, x + 160],
      [0, 'frontside', high, x + 320],
      [1, 'soul', low, x + 330],
    ];
  } else {
    const low = lv.add('rail', x, 150, 114, undefined, 'fireescape'),
      stair = lv.add('rail', x + 150, 136, 114, 216, 'fireescape'),
      high = lv.add('rail', x + 286, 230, 216, undefined, 'fireescape');
    stair.join = high.join = true;
    low.block = stair.block = high.block = { x: x - 10.5, w: 537, floors: 3, id: low.id };
    on = [
      [1, 'soul', aw, 150],
      [2, 'frontside', low, x + 76],
      [3, 'soul', stair, x + 226],
      [0, 'frontside', high, x + 416],
    ];
  }
  sheet.rect(0, ground - 7, W, 19, 0x8a8a9c);
  for (const f of lv.features) {
    const s = featureSpriteIn(f, look);
    blit(s.pix, ax(f.x) - s.ox, ground - s.oy);
  }
  blit(drawSkater(SKATERS[0], POSES.roll0), 12 - OX, ground - GY);
  for (const [i, pose, f, at] of on) blit(drawSkater(SKATERS[i], POSES[pose]), ax(at) - OX, ground - Math.round(railY(f, at) * K) - 2 - GY);
}
row(ROW - 14, false);
row(ROW * 2 - 14, true);
const out = args[0] ?? (city ? `shots/block-${city}.png` : 'shots/block.png');
writePng(out, sheet, Number(args[1] ?? 2), 0x2a1a4a);
console.log(`block → ${out}`);
