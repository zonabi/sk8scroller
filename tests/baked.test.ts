/** ER-A2: approved stages are stored data; the generator authors them and is the fallback. */
import { describe, expect, it } from 'vitest';
import { bake, bakedFits, layoutKnobs, unbake } from '../src/core/baked';
import { botInput, climberInput } from '../src/core/bot';
import { CFG, DEFAULTS, RETIRED, RULESET, TRIAL_OFF, tuningOf, withTuning } from '../src/core/config';
import { Recorder, analyse, replayable, report, rulesetOf, type Recording } from '../src/core/replay';
import { Level } from '../src/core/level';
import { Sim, type Input } from '../src/core/sim';
import { SKATERS } from '../src/core/skaters';
import { STAGES, stageStars } from '../src/core/stage';
import { BAKED } from '../src/core/stages';

const seedOf = (id: string) => STAGES.find(d => d.id === id)!.layoutSeed;
const sim = (id: string) => new Sim({ seed: 7, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: id });

describe('baked stages (ER-A2)', () => {
  it('every stage of the set in play is baked, under the default layout switches', () => {
    expect(Object.keys(BAKED).sort()).toEqual(STAGES.map(d => d.id).sort());
    for (const def of STAGES) {
      const b = BAKED[def.id];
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
      expect(a.features, def.id).toEqual(unbake(BAKED[def.id]).features);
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
    const def = STAGES[3];
    expect(withTuning({ ...CFG, stageBaked: 0 }, () => sim(def.id).level.baked)).toBe(false);
    expect(withTuning({ ...CFG, planterTubs: 0 }, () => sim(def.id).level.baked)).toBe(false);
    expect(new Level(5, { course: 'stage', stage: def }).baked).toBe(false);
    expect(bakedFits(BAKED[def.id], seedOf(def.id))).toBe(true);
    // a feel number is not a layout switch: the shipped stage stays put
    expect(withTuning({ ...CFG, gravity: CFG.gravity * 1.1 }, () => sim(def.id).level.baked)).toBe(true);
  });
  it('a stored stage does not move when the generator would now lay it differently', () => {
    const def = STAGES[0],
      b = BAKED[def.id],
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

/** ER-A3: a sim is handed its tuning; the global is only the default. */
describe('tuning is passed into the sim (ER-A3)', () => {
  const play = (s: Sim, steps: number, bot: (sim: Sim) => Input): void => {
    for (let i = 0; i < steps && !s.s.finished && s.s.mode !== 'over'; i++) s.step(bot(s));
  };
  const key = (s: Sim) => [s.s.x, s.s.y, s.totalScore, s.s.lives, s.level.features.length, s.level.baked];
  it('two sims with different tuning run side by side, step for step, each as it runs alone under withTuning', () => {
    // today's rules, and a tuning far from them: another gravity and combo cap, no tub planters (so its stage is generated, not baked)
    const other = { gravity: 1100, comboMultCap: 3, pushBoost: 0, planterTubs: 0 },
      odd = tuningOf(other),
      now = tuningOf(),
      opts = { seed: 11, skater: SKATERS[1], playerLevel: 6, course: 'stage' as const, stage: 'nyc2' };
    const before = { ...CFG };
    const a = new Sim({ ...opts, cfg: now }),
      b = new Sim({ ...opts, cfg: odd });
    expect([a.level.baked, b.level.baked]).toEqual([true, false]);
    for (let i = 0; i < 60 * 40; i++) {
      a.step(climberInput(a));
      b.step(climberInput(b));
    }
    const aloneA = new Sim(opts);
    play(aloneA, 60 * 40, climberInput);
    const aloneB = withTuning({ ...CFG, ...other }, () => {
      const s = new Sim(opts);
      play(s, 60 * 40, climberInput);
      return key(s); // read here: a sim on the live values gives other answers once they are put back, which is the hazard ER-A3 removes
    });
    expect(key(a)).toEqual(key(aloneA));
    expect(key(b)).toEqual(aloneB);
    expect(key(a)).not.toEqual(key(b));
    expect(CFG).toEqual(before); // nothing was swapped, nothing to put back
  });
  it('a sim given a tuning does not follow the live values, and one given none does', () => {
    const fixed = new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'street', cfg: tuningOf({ lives: 5 }) });
    expect(fixed.s.lives).toBe(5);
    const was = CFG.gravity;
    try {
      CFG.gravity = was * 3;
      expect(fixed.cfg.gravity).toBe(was);
      expect(new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'street' }).cfg.gravity).toBe(was * 3);
    } finally {
      CFG.gravity = was;
    }
    const run = { finished: true, score: 1, bails: 0, continues: 0, seconds: 1, pickups: 5, pickupsTotal: 6 };
    expect(stageStars(STAGES[0], run)[2]).toBe(true);
    expect(stageStars(STAGES[0], run, tuningOf({ starPickupsNeed: 0 }))[2]).toBe(false);
  });
});

/** ER-A1: recordings say which ruleset they are of, and only this build's own are replayed. */
describe('ruleset epochs (ER-A1)', () => {
  const record = (): Recording => {
    const sim = new Sim({ seed: 5, skater: SKATERS[0], playerLevel: 3, course: 'street', cfg: tuningOf() }),
      rec = new Recorder();
    for (let i = 0; i < 600; i++) sim.step(rec.push({ ...botInput(sim) }));
    return rec.finish(
      { app: 'test', device: 'test', seed: 5, skaterId: SKATERS[0].id, playerLevel: 3, longRail: false, course: 'street' },
      sim,
    );
  };
  it('a new recording carries the ruleset and replays exactly', () => {
    const rec = record();
    expect(rec.ruleset).toBe(RULESET);
    expect(analyse(rec)).toMatchObject({ exact: true, foreign: false });
  });
  it('one that does not say is of this ruleset only if it was played with every retired switch as it was frozen', () => {
    const rec = record();
    const unmarked = (cfg: Record<string, number>): Recording => {
      const r = { ...rec, cfg };
      delete r.ruleset;
      return r;
    };
    // 0.27.0–0.30.0 on the defaults: every retired switch is in it, at the frozen value
    const late = unmarked({ ...rec.cfg, ...RETIRED });
    expect([rulesetOf(late), replayable(late), analyse(late).exact]).toEqual([2, true, true]);
    // an older build never heard of some of them; a tuned run had one switched off
    const older: Record<string, number> = { ...rec.cfg, ...RETIRED };
    delete older.comboDistinct;
    expect(rulesetOf(unmarked(older))).toBe(1);
    expect(rulesetOf(unmarked({ ...rec.cfg, ...RETIRED, apartments: 0 }))).toBe(1);
    const old = analyse(unmarked(older));
    expect(old).toMatchObject({ exact: false, foreign: true });
    expect(report(unmarked(older))).toContain('NOT REPLAYABLE HERE');
    expect(report(unmarked(older))).toContain('v0.30.0');
  });
  it('no retired switch is still a tuning key, and no trial switch is without a default', () => {
    for (const k of Object.keys(RETIRED)) expect(k in DEFAULTS, k).toBe(false);
    for (const k of Object.keys(TRIAL_OFF)) expect(k in DEFAULTS, k).toBe(true);
  });
});
