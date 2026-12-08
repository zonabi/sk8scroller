/**
 * Concept only (T-29g, not in the game): a fire-escape stair landing halfway between the second and third floors, so that
 * every skater can climb to the third floor again. Top row: the line as it is. Bottom row: with the landing.
 * Yellow dots = a jump every skater makes; red dots = a jump only NOVA makes.
 * Usage: npx tsx tools/landing-mock.ts [out.png] [scale]
 */
import { SKATERS } from '../src/core/skaters';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { featureSprite } from '../src/game/art/world';
import { Pix } from '../src/game/art/pixel';
import { ALLEY, AWNING_H, FLOOR2_H, FLOOR3_H, type Feature } from '../src/core/level';
import { writePng } from './sprites';

const K = 4 / 3, LAND_H = (FLOOR2_H + FLOOR3_H) / 2, IRON = [0x343a50, 0x4a5068, 0x6a7090], STEEL = [0xf4f6ff, 0xc8cee0, 0x8a90a8, 0x5a6078];
const rails = [
  { id: 1, kind: 'rail', x: 20, w: 240, h: AWNING_H, skin: 'awning' },
  { id: 2, kind: 'rail', x: 260 + ALLEY, w: 250, h: FLOOR2_H, skin: 'fireescape' },
  { id: 5, kind: 'rail', x: 510 + 2 * ALLEY, w: 250, h: FLOOR3_H, skin: 'fireescape' },
] as Feature[];
const land = { x: rails[1].x + 150, w: 100 };                       // over the far end of the second-floor balcony
const W = Math.round((rails[2].x + rails[2].w) * K) + 60, ROW = 330, sheet = new Pix(W, ROW * 2 + 6);
const ax = (x: number) => 20 + Math.round(x * K), barY = (ground: number, h: number) => ground - Math.round(h * K) - 2;

function blit(src: Pix, x: number, y: number) { for (let yy = 0; yy < src.h; yy++) for (let xx = 0; xx < src.w; xx++) { const c = src.get(xx, yy); if (c !== -1) sheet.set(x + xx, y + yy, c); } }
function skater(i: number, pose: keyof typeof POSES, x: number, feetY: number) { blit(drawSkater(SKATERS[i], POSES[pose]), x - OX, feetY - GY); }
/** A dotted hop from one point up and over to another. */
function hop(x0: number, y0: number, x1: number, y1: number, c: number) {
  const top = Math.min(y0, y1) - 26;
  for (let i = 0; i <= 40; i++) { if (i % 2) continue; const t = i / 40, x = x0 + (x1 - x0) * t, y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * (2 * top - (y0 + y1) / 2) + t * t * y1; sheet.rect(Math.round(x), Math.round(y), 2, 2, c); }
}
function row(ground: number, withLanding: boolean) {
  sheet.rect(0, ground - 7, W, 13, 0x8a8a9c);
  for (const f of rails) { const s = featureSprite(f); blit(s.pix, ax(f.x) - s.ox, ground - s.oy); }
  const [aw, f2, f3] = rails, yA = barY(ground, aw.h), y2 = barY(ground, f2.h), y3 = barY(ground, f3.h), ok = 0xffe14a, no = 0xff4a5a;
  hop(ax(0) + 4, ground - 4, ax(aw.x) + 30, yA, no);                                              // street → awning: NOVA only (the stoop is the way on, not drawn)
  hop(ax(aw.x + aw.w) - 30, yA, ax(f2.x) + 24, y2, ok);                                           // awning → second floor
  if (withLanding) {
    const x0 = ax(land.x), x1 = ax(land.x + land.w), yL = barY(ground, LAND_H), deck = yL + 16, deck2 = y2 + 16;
    // the stair up from the balcony's deck to the landing's
    for (const d of [0, 3]) sheet.line(x0 - 44, deck2 - d, x0, deck + 2 - d, IRON[d ? 2 : 1]);
    for (let i = 1; i < 9; i++) { const sx = x0 - 44 + i * 5, sy = Math.round(deck2 + (deck + 2 - deck2) * (i * 5 / 44)); sheet.rect(sx, sy, 5, 1, IRON[0]); }
    sheet.line(x0 - 44, y2 + 2, x0, yL + 2, IRON[2]);                                             // its handrail
    // the landing: deck, slats, balusters, brackets, then the bright bar you grind
    sheet.rect(x0 - 2, deck, x1 - x0 + 4, 3, IRON[1]); sheet.rect(x0 - 2, deck, x1 - x0 + 4, 1, IRON[2]);
    for (let x = x0; x < x1; x += 3) sheet.set(x, deck + 3, IRON[0]);
    for (let x = x0 + 6; x < x1 - 8; x += 50) sheet.line(x, deck + 3, x + 9, deck + 12, IRON[0]);
    for (let x = x0; x < x1; x += 7) sheet.rect(x, yL + 3, 1, 13, IRON[1]);
    sheet.rect(x0, yL + 9, x1 - x0, 1, IRON[1]);
    for (const x of [x0, x1 - 3]) sheet.rect(x, yL + 2, 3, 15, IRON[2]);
    for (let x = x0; x < x1; x++) for (let i = 0; i < 4; i++) sheet.set(x, yL + i, STEEL[i]);
    hop(x0 - 40, y2, x0 + 22, yL, ok);                                                            // balcony → landing: 30 up
    hop(x1 - 24, yL, ax(f3.x) + 26, y3, ok);                                                      // landing → third floor: 30 up, across the alley
    skater(3, 'frontside', x0 + 52, yL);
  } else {
    hop(ax(f2.x + f2.w) - 30, y2, ax(f3.x) + 26, y3, no);                                         // second → third floor: 60 up, NOVA only
  }
  skater(0, 'roll0', ax(0) - 4, ground); skater(1, 'soul', ax(aw.x) + 130, yA); skater(2, 'frontside', ax(f2.x) + 90, y2); skater(withLanding ? 0 : 2, 'soul', ax(f3.x) + 170, y3);
}
row(ROW - 8, false); row(ROW * 2 - 4, true);
const out = process.argv[2] ?? 'docs/concept/fire-escape-landing.png';
writePng(out, sheet, Number(process.argv[3] ?? 2), 0x2a1a4a);
console.log(`landing mock-up → ${out}`);
