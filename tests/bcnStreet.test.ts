import { LANE_UNIT, bcnLane } from '../src/game/art/bcnStreet';
import { describe, expect, it } from 'vitest';
import { Level, type Feature } from '../src/core/level';
import { Rng } from '../src/core/rng';
import { STAGES } from '../src/core/stage';
import { ATX_LOOK } from '../src/game/art/austin';
import { BCN_LOOK } from '../src/game/art/barcelona';
import { BCN_BLOCK, bcnLamps, isBench } from '../src/game/art/bcnStreet';
import { Pix, mix } from '../src/game/art/pixel';
import { NYC_LOOK, STEEL, featureSpriteIn, type BlockGeom } from '../src/game/art/world';

/** T-41b: Barcelona's own block, bench, café table and menu board are paint over the same things: these hold that to account. */
const stages = STAGES.filter(s => s.city === 'bcn').map(s => new Level(s.layoutSeed, { course: 'stage', stage: s }));
const own = (f: Feature): boolean => f.skin === 'fireescape' || isBench(f) || f.kind === 'cone' || f.kind === 'barrier';
/** art/daytime.ts `grader`: what the re-lighting takes for a lamp. */
const lamp = (c: number): boolean => {
  const r = (c >> 16) & 255,
    g = (c >> 8) & 255,
    b = c & 255;
  return r > 196 && g > 128 && b < 190 && r - b > 56;
};
const firstRow = (p: Pix, c: number): number => {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y) === c) return y;
  return -1;
};

describe('Barcelona street art (T-41b)', () => {
  it('stays under the lamp line, but for lit glass and the lantern', () => {
    const ok = bcnLamps(BCN_LOOK),
      seen = new Set<number>();
    let n = 0;
    for (const lv of stages)
      for (const f of lv.features) {
        if (!own(f)) continue;
        n++;
        const p = featureSpriteIn(f, BCN_LOOK).pix;
        for (const c of p.d) if (c >= 0 && lamp(c) && !ok.has(c)) seen.add(c);
      }
    expect(n).toBeGreaterThan(40);
    expect([...seen].map(c => c.toString(16))).toEqual([]);
  });

  it('dresses some recessed ledges of every stage as the bench, and leaves some as marble', () => {
    for (const lv of stages) {
      const back = lv.features.filter(f => f.kind === 'ledge' && f.step === 'setback' && !f.look),
        benches = back.filter(isBench);
      expect(benches.length).toBeGreaterThanOrEqual(2);
      expect(benches.length).toBeLessThan(back.length);
      expect(lv.features.some(f => f.step !== 'setback' && isBench(f))).toBe(false);
    }
  });

  it('keeps the footprint, the anchor and the grind line of what it dresses', () => {
    for (const lv of stages)
      for (const f of lv.features) {
        if (!own(f)) continue;
        const a = featureSpriteIn(f, BCN_LOOK),
          b = featureSpriteIn(f, NYC_LOOK);
        if (f.kind === 'cone' || f.kind === 'barrier') {
          // the same canvas at the same anchor, so nothing is wider than the obstacle it stands for
          expect([a.pix.w, a.pix.h, a.ox, a.oy]).toEqual([b.pix.w, b.pix.h, b.ox, b.oy]);
        } else if (f.kind === 'ledge') {
          // the coping's four bright rows, as far above the street as on the plain ledge, end to end
          expect([a.pix.w, a.ox]).toEqual([b.pix.w, b.ox]);
          const ra = firstRow(a.pix, STEEL[0]),
            rb = firstRow(b.pix, STEEL[0]);
          expect(a.oy - ra).toBe(b.oy - rb);
          for (let x = 1; x < a.pix.w - 1; x++) for (let i = 0; i < 4; i++) expect(a.pix.get(x, ra + i)).toBe(STEEL[i]);
          expect(a.pix.h - a.oy).toBe(b.pix.h - b.oy); // and it stops where the plain one stops: at the wall's foot
        } else {
          // a block: the same picture size and anchor as New York's, and the bright bar on the same pixels
          expect([a.pix.w, a.pix.h, a.ox, a.oy]).toEqual([b.pix.w, b.pix.h, b.ox, b.oy]);
          let bars = 0;
          for (let i = 0; i < a.pix.d.length; i++)
            if (b.pix.d[i] === STEEL[0]) {
              bars++;
              expect(a.pix.d[i]).toBe(STEEL[0]);
            }
          expect(bars).toBeGreaterThan(20);
        }
      }
  });

  it('paints a slice of a building exactly as it paints that part of the whole', () => {
    const W = 716,
      floors = 3,
      BH = 136 * floors + 6;
    const paint = (sl: number, sr: number): Pix => {
      const p = new Pix(W, BH),
        g: BlockGeom = { W, BH, floors, sl, sr, id: 7, r: new Rng(7 * 13 + 5), far: c => mix(c, BCN_LOOK.haze, 0.15), Y: a => BH - a };
      BCN_BLOCK.facade(
        {
          rect: (x, y, w, h, c) => {
            const a = Math.max(x, sl),
              b = Math.min(x + w, sr);
            if (b > a) p.rect(a, y, b - a, h, c);
          },
          set: (x, y, c) => {
            if (x >= sl && x < sr) p.set(x, y, c);
          },
        },
        g,
        BCN_LOOK,
      );
      return p;
    };
    const whole = paint(0, W);
    for (const [sl, sr] of [
      [0, 213],
      [213, 394],
      [394, W],
    ]) {
      const part = paint(sl, sr);
      for (let y = 0; y < BH; y++)
        for (let x = sl; x < sr; x++) if (part.get(x, y) !== whole.get(x, y)) throw new Error(`slice ${sl}–${sr} differs at ${x},${y}`);
    }
    expect(whole.get(300, 200)).not.toBe(-1);
  });

  it("is Barcelona's alone", () => {
    expect(NYC_LOOK.block ?? NYC_LOOK.dress).toBeUndefined();
    expect(ATX_LOOK.block ?? ATX_LOOK.dress).toBeUndefined();
  });
});

describe('T-41d: the cycle lane along the road', () => {
  it('is one picture a unit long that sits on the road between the kerb and the lane dashes, with nothing over the lamp line', () => {
    const s = bcnLane();
    expect(s.pix.w).toBe(LANE_UNIT);
    // the street tile's road starts at row 21 and its dashes at row 38: the strip lies wholly between
    expect(s.oy).toBeGreaterThanOrEqual(21);
    expect(s.oy + s.pix.h).toBeLessThanOrEqual(38);
    for (let y = 0; y < s.pix.h; y++)
      for (let x = 0; x < s.pix.w; x++) {
        const c = s.pix.get(x, y);
        if (c < 0) continue;
        const r = (c >> 16) & 255,
          g = (c >> 8) & 255,
          b = c & 255;
        expect(r > 196 && g > 128 && b < 190 && r - b > 56, `${x},${y}`).toBe(false);
      }
  });
});
