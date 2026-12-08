/** T-29h: a shop, an alley, and a three-storey block with its zig-zag fire escape, with skaters on the line. Usage: npm run block [out.png] [scale] */
import { SKATERS } from '../src/core/skaters';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { featureSprite } from '../src/game/art/world';
import { Pix } from '../src/game/art/pixel';
import { Level, railY } from '../src/core/level';
import { writePng } from './sprites';

// the level only supplies add(); the line is laid out by hand so the sheet does not move with the generator
const K = 4 / 3, lv = new Level(1);
lv.features.length = 0;
const aw = lv.add('rail', 20, 240, 64, undefined, 'awning');
const low = lv.add('rail', 304, 150, 114, undefined, 'fireescape'), stair = lv.add('rail', 454, 136, 114, 216, 'fireescape'), high = lv.add('rail', 590, 230, 216, undefined, 'fireescape');
stair.join = high.join = true; low.block = stair.block = high.block = { x: 304 - 10.5, w: 516 + 21, floors: 3, id: low.id };
const feats = [aw, low, stair, high], sprites = feats.map(featureSprite), ground = Math.max(...sprites.map(s => s.oy)) + 70;
const W = Math.round((high.x + high.w) * K) + 60, sheet = new Pix(W, ground + 12), ax = (x: number) => 20 + Math.round(x * K);
const blit = (src: Pix, x: number, y: number) => { for (let yy = 0; yy < src.h; yy++) for (let xx = 0; xx < src.w; xx++) { const c = src.get(xx, yy); if (c !== -1) sheet.set(x + xx, y + yy, c); } };
sheet.rect(0, ground - 7, W, 19, 0x8a8a9c);
feats.forEach((f, i) => blit(sprites[i].pix, ax(f.x) - sprites[i].ox, ground - sprites[i].oy));
const on = (i: number, pose: keyof typeof POSES, f: typeof aw, x: number) => blit(drawSkater(SKATERS[i], POSES[pose]), ax(x) - OX, ground - Math.round(railY(f, x) * K) - 2 - GY);
blit(drawSkater(SKATERS[0], POSES.roll0), 4 - OX + 8, ground - GY);
on(1, 'soul', aw, 150); on(2, 'frontside', low, 380); on(3, 'soul', stair, 530); on(0, 'frontside', high, 720);
const out = process.argv[2] ?? 'shots/block.png';
writePng(out, sheet, Number(process.argv[3] ?? 2), 0x2a1a4a);
console.log(`block → ${out}`);
