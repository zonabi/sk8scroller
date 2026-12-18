/** T-29b: a shop and an apartment block's ground floor with a skater standing at each door, to judge door height. Usage: npm run doors [out.png] [scale] [--city bcn] */
import { SKATERS } from '../src/core/skaters';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { featureSpriteIn } from '../src/game/art/world';
import { cityArt } from '../src/game/art/cities';
import { Pix } from '../src/game/art/pixel';
import { AWNING_H, FLOOR2_H, FLOOR3_H, type Feature } from '../src/core/level';
import { writePng } from './sprites';

const args = process.argv.slice(2),
  ci = args.indexOf('--city'),
  city = ci < 0 ? undefined : args.splice(ci, 2)[1],
  look = cityArt(city).look;
const feats: Feature[] = [
  { id: 1, kind: 'rail', x: 0, w: 150, h: AWNING_H, skin: 'awning' } as Feature,
  { id: 3, kind: 'rail', x: 0, w: 150, h: AWNING_H, skin: 'awning' } as Feature,
  { id: 2, kind: 'rail', x: 0, w: 170, h: FLOOR2_H, skin: 'fireescape' } as Feature,
  { id: 4, kind: 'rail', x: 0, w: 170, h: FLOOR3_H, skin: 'fireescape' } as Feature,
];
const sprites = feats.map(f => featureSpriteIn(f, look)),
  pad = 16,
  ground = Math.max(...sprites.map(s => s.oy)) + 8;
const sheet = new Pix(
  sprites.reduce((w, s) => w + s.pix.w + pad, pad),
  ground + 12,
);
sheet.rect(0, ground - 7, sheet.w, 19, 0x8a8a9c); // pavement, from the wall's foot down
let x = pad,
  i = 0;
for (const s of sprites) {
  for (let yy = 0; yy < s.pix.h; yy++)
    for (let xx = 0; xx < s.pix.w; xx++) {
      const c = s.pix.get(xx, yy);
      if (c !== -1) sheet.set(x + xx, ground - s.oy + yy, c);
    }
  const sk = drawSkater(SKATERS[i++ % SKATERS.length], POSES.roll0),
    sx = x + s.pix.w - 52;
  for (let yy = 0; yy < sk.h; yy++)
    for (let xx = 0; xx < sk.w; xx++) {
      const c = sk.get(xx, yy);
      if (c !== -1) sheet.set(sx + xx - OX, ground - GY + yy, c);
    }
  x += s.pix.w + pad;
}
const out = args[0] ?? (city ? `shots/doors-${city}.png` : 'shots/doors.png');
writePng(out, sheet, Number(args[1] ?? 3), 0x2a1a4a);
console.log(`doors → ${out}`);
