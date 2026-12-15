/** ER-A2: approved stages are stored data; the generator authors them and is the fallback. */
import { describe, expect, it } from 'vitest';
import { bake, bakedFits, layoutKnobs, unbake } from '../src/core/baked';
import { CFG, DEFAULTS, withTuning } from '../src/core/config';
import { Level } from '../src/core/level';
import { Sim } from '../src/core/sim';
import { SKATERS } from '../src/core/skaters';
import { STAGES, STAGES_V2 } from '../src/core/stage';
import { BAKED } from '../src/core/stages';

const seedOf = (id: string) => STAGES_V2.find(d => d.id === id)!.layoutSeed;
const sim = (id: string) => new Sim({ seed: 7, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: id });

describe('baked stages (ER-A2)', () => {
  it('every stage of the set in play is baked, under the default layout switches', () => {
    expect(Object.keys(BAKED[DEFAULTS.stageSet]).sort()).toEqual(STAGES.map(d => d.id).sort());
    for (const def of STAGES) {
      const b = BAKED[DEFAULTS.stageSet][def.id];
      expect(b.seed, def.id).toBe(def.layoutSeed);
      expect(b.knobs, def.id).toEqual(layoutKnobs());
      expect(b.pickups.length, def.id).toBe(def.pickups);
      // nothing past the finish line's clear street, in order of x, ids its own
      expect(Math.max(...b.features.map(f => f.x + f.w)), def.id).toBeLessThanOrEqual(def.length - 300);
      expect(b.features.map(f => f.x)).toEqual([...b.features.map(f => f.x)].sort((x, y) => x - y));
      expect(new Set(b.features.map(f => f.id)).size).toBe(b.features.length);
    }
  });
  it('the game plays the stored layout, and a second run gets objects of its own', () => {
    for (const def of STAGES) {
      const a = sim(def.id).level,
        b = sim(def.id).level;
      expect(a.baked, def.id).toBe(true);
      expect(a.features, def.id).toEqual(unbake(BAKED[2][def.id]).features);
      expect(a.features[0]).not.toBe(b.features[0]);
      a.pickups[0].taken = true;
      expect(b.pickups[0].taken).toBe(false);
    }
  });
  it('writing a generated stage down and reading it back gives the same stage, buildings shared as they were', () => {
    for (const def of STAGES) {
      const gen = new Level(def.layoutSeed, { course: 'stage', stage: def, generate: true });
      expect(gen.baked).toBe(false);
      const back = unbake(JSON.parse(JSON.stringify(bake(gen, def.layoutSeed, 'test'))));
      expect(back.features, def.id).toEqual(gen.features);
      expect(back.terrain).toEqual(gen.terrain);
      expect(back.pickups).toEqual(gen.pickups);
      expect(back.pieces).toEqual(gen.pieces);
      gen.features.forEach((f, i) => {
        const g = back.features[i];
        expect(!!g.block).toBe(!!f.block);
        if (!f.block) return;
        // rails that hung on one building still hang on one object, and a stacked block lists its own rails
        const mates = gen.features.map((o, k) => (o.block === f.block ? k : -1)).filter(k => k >= 0);
        for (const k of mates) expect(back.features[k].block).toBe(g.block);
        if (f.block.stack)
          expect(g.block!.stack!.map(s => back.features.indexOf(s))).toEqual(f.block.stack.map(s => gen.features.indexOf(s)));
      });
    }
  });
  it('the generator is the fallback: the switch off, a layout switch flipped, another seed, a stage with nothing stored', () => {
    const def = STAGES_V2[3];
    expect(withTuning({ ...CFG, stageBaked: 0 }, () => sim(def.id).level.baked)).toBe(false);
    expect(withTuning({ ...CFG, planters: 0 }, () => sim(def.id).level.baked)).toBe(false);
    expect(withTuning({ ...CFG, stageSet: 1 }, () => sim(def.id).level.baked)).toBe(false);
    expect(new Level(5, { course: 'stage', stage: def }).baked).toBe(false);
    expect(bakedFits(BAKED[2][def.id], seedOf(def.id))).toBe(true);
    // a feel number is not a layout switch: the shipped stage stays put
    expect(withTuning({ ...CFG, gravity: CFG.gravity * 1.1 }, () => sim(def.id).level.baked)).toBe(true);
    // a recording from before the bake never heard of the switch, and is replayed on a generated stage
    expect(
      withTuning(
        { stageSet: 2, planters: 1, planterTubs: 1, pickups: 1, groundLines: 1, stageHills: 1, stageBlocks: 1 },
        () => sim(def.id).level.baked,
      ),
    ).toBe(false);
  });
  it('a stored stage does not move when the generator would now lay it differently', () => {
    const def = STAGES_V2[0],
      b = BAKED[2][def.id],
      was = b.features[1].x;
    try {
      b.features[1].x = was + 7; // stands in for "the pattern code changed after the bake"
      expect(sim(def.id).level.features[1].x).toBe(was + 7);
      expect(new Level(def.layoutSeed, { course: 'stage', stage: def, generate: true }).features[1].x).toBe(was);
    } finally {
      b.features[1].x = was;
    }
  });
});
