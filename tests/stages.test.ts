import { describe, expect, it } from 'vitest';
import { Sim, NO_INPUT, type Input, type SimEvent } from '../src/core/sim';
import { botInput, climberInput, collectorInput } from '../src/core/bot';
import { Recorder, analyse } from '../src/core/replay';
import { SKATERS } from '../src/core/skaters';
import { CFG, LEGACY, withTuning } from '../src/core/config';
import {
  CITIES,
  STAGES,
  STAGES_V1,
  STAGES_V2,
  STAR_LABELS,
  stageById,
  stageNumber,
  stageStars,
  stages,
  stagesOf,
  starCombo,
  starPickups,
} from '../src/core/stage';
import {
  BODY_H,
  FLOOR3_H,
  FOOT_H,
  HILL_GRID,
  HILL_MAX,
  HILL_TOP,
  KICK_RAIL_H,
  Level,
  PATTERN_NAMES,
  PATTERN_SHARE,
  PICKUP_APART,
  TUB_GAP,
  TUB_GROUPS,
  TUB_W,
  isBuilding,
  isGrindable,
  railY,
  type Feature,
  type Pickup,
} from '../src/core/level';
import {
  botPlay,
  botRun,
  botStats,
  buildings,
  courseSubject,
  deckOf,
  hills,
  isStretch,
  layoutFindings,
  lineFindings,
  minPatterns,
  patternFindings,
  reach,
  review,
  risingFindings,
  secondStar,
  stageSubject,
  thirds,
  type Subject,
} from '../src/core/review';

const press = (p: Partial<Input>): Input => ({ ...NO_INPUT, jumpHeld: true, ...p });
const stage = (id = 'stage1', seed = 1, skater = SKATERS[0]) => new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: id });
/** A stage with nothing on it but what the test puts there. */
const bare = (id = 'stage1', seed = 1) => {
  const sim = stage(id, seed);
  sim.level.features.length = 0;
  sim.level.pickups.length = 0;
  return sim;
};
const pick = (sim: Sim, kind: Pickup['kind'], x: number, y: number): Pickup => {
  const p: Pickup = { id: sim.level.pickups.length + 1, kind, x, y, taken: false, on: 'deck' };
  sim.level.pickups.push(p);
  return p;
};
const run = (sim: Sim, steps: number, input: Input = press({})) => {
  const ev: SimEvent[] = [];
  for (let i = 0; i < steps; i++) ev.push(...sim.step(input));
  return ev;
};
/** Everything this session's switches added, off: the game as it was. */
/** The scoring and star rules the first set was built and played under (before P-25…P-28, T-27d, T-32d). */
const RULES_1 = {
  starPickups: 0,
  starFlawless: 0,
  starCombo: 0,
  starPickupsNeed: 0,
  comboDistinct: 0,
  comboGrace: 0.9,
  fakieBonus: 0.25,
  grabHold: 0,
  planterTubs: 0,
};
const before = <T>(fn: () => T): T =>
  withTuning({ ...CFG, pickups: 0, groundLines: 0, stageHills: 0, planters: 0, stageSet: 1, ...RULES_1 }, fn);
const geometry = (fs: Feature[]) => fs.map(f => [f.id, f.kind, f.x, f.w, f.h, f.h2, f.base, f.skin, f.step, f.join]);

/**
 * Everything below runs twice: on the first set of stages (`stageSet` 1 with the star rules it had: the stages as he played
 * them in S15, which must stay exactly as they were) and on the second (T-27b, the default). A test that only makes sense on
 * one of them says so.
 */
for (const SET of [1, 2] as const)
  describe(`stage set ${SET}`, () => {
    const it1 = (name: string, fn: () => void) =>
      it(name, () => withTuning({ ...CFG, stageSet: SET, ...(SET === 1 ? RULES_1 : {}) }, fn), 30000);

    describe('T-26 pick-ups: the rule', () => {
      it1("one is collected when the skater's body touches it: event, taken, counted", () => {
        const sim = bare(),
          p = pick(sim, 'balance', 300, 30);
        const ev = run(sim, 180);
        expect(ev.filter(e => e.type === 'pickup')).toEqual([{ type: 'pickup', kind: 'balance', id: p.id }]);
        expect(p.taken).toBe(true);
        expect(sim.s.picked).toBe(1);
        expect(sim.s.boosts).toEqual({ balance: 1, air: 0 });
      });
      it1('one above head height is rolled under, and a jump gets it', () => {
        const y = BODY_H + CFG.pickupReach + 6,
          a = bare(),
          b = bare();
        pick(a, 'air', 300, y);
        pick(b, 'air', 300, y);
        run(a, 180);
        expect(a.s.picked).toBe(0);
        for (let i = 0; i < 180; i++) b.step(press({ jumpPressed: b.s.mode === 'ground' && b.s.x > 240 && b.s.x < 250 }));
        expect(b.s.picked).toBe(1);
        expect(b.s.boosts.air).toBe(1);
      });
      it1('air: every take-off is that much faster per pick-up, three at most — jumps and kicker launches', () => {
        const vy = (n: number, kicker: boolean) => {
          const sim = bare();
          sim.s.boosts.air = n;
          if (kicker) {
            sim.level.add('kicker', 100, 40, 18);
            for (let i = 0; i < 200 && sim.s.mode !== 'air'; i++) sim.step(press({}));
          } else sim.step(press({ jumpPressed: true }));
          return sim.s.vy;
        };
        expect(vy(0, false)).toBe(CFG.jumpV);
        expect(vy(1, false)).toBeCloseTo(CFG.jumpV * (1 + CFG.pickupAir), 6);
        expect(vy(3, false)).toBeCloseTo(CFG.jumpV * (1 + 3 * CFG.pickupAir), 6);
        expect(vy(5, false)).toBe(vy(3, false));
        expect(vy(2, true)).toBeCloseTo(vy(0, true) * (1 + 2 * CFG.pickupAir), 6);
      });
      it1('balance: the lean runs away slower per pick-up, never below half, and steering is untouched', () => {
        const fall = (n: number) => {
          const sim = bare('stage1', 5);
          sim.s.boosts.balance = n;
          sim.level.add('rail', 120, 6000, 24);
          let t = 0;
          for (let i = 0; i < 40 * 60; i++) {
            const ev = sim.step(press({ jumpPressed: sim.s.mode === 'ground' && sim.s.x > 60 && sim.s.x < 70 }));
            if (ev.some(e => e.type === 'bail')) {
              t = sim.s.grindTime || sim.s.t;
              break;
            }
          }
          return t;
        };
        const t0 = fall(0),
          t1 = fall(1),
          t3 = fall(3);
        expect(t0).toBeGreaterThan(0);
        expect(t1).toBeGreaterThan(t0);
        expect(t3).toBeGreaterThan(t1);
        const sim = bare();
        sim.s.boosts.balance = 1;
        expect(sim.steady).toBeCloseTo(CFG.pickupBalance, 9);
        sim.s.boosts.balance = 9;
        expect(sim.steady).toBe(0.5);
        sim.s.boosts.balance = 0;
        expect(sim.steady).toBe(1);
      });
      it1('life: one more life, past the starting number, up to the cap; a checkpoint does not take it back', () => {
        const sim = bare();
        pick(sim, 'life', 200, 30);
        pick(sim, 'life', 300, 30);
        pick(sim, 'life', 400, 30);
        run(sim, 200);
        expect(sim.s.lives).toBe(Math.min(CFG.pickupLives, CFG.lives + 3));
        sim.s.x = STAGES[0].checkpoints[0] - 5;
        const ev = run(sim, 10);
        expect(ev.some(e => e.type === 'checkpoint')).toBe(true);
        expect(sim.s.lives).toBe(CFG.pickupLives);
      });
      it1('what you collected stays yours when you are sent back to a checkpoint; starting the stage again starts it again', () => {
        const sim = bare(),
          p = pick(sim, 'air', 300, 30),
          q = pick(sim, 'balance', 340, 30);
        run(sim, 200);
        expect(sim.s.boosts).toEqual({ balance: 1, air: 1 });
        // out of lives, before any checkpoint
        sim.level.add('barrier', sim.s.x + 400, 12, 22);
        sim.level.add('barrier', sim.s.x + 1500, 12, 22);
        sim.level.add('barrier', sim.s.x + 2400, 12, 22);
        const ev = run(sim, 40 * 60, NO_INPUT);
        expect(ev.some(e => e.type === 'respawn')).toBe(true);
        expect(sim.s.boosts).toEqual({ balance: 1, air: 1 });
        expect(p.taken && q.taken).toBe(true);
        expect(sim.s.picked).toBe(2);
        run(sim, 300); // rolling past where they were: nothing to collect twice
        expect(sim.s.picked).toBe(2);
        const again = stage();
        expect(again.s.boosts).toEqual({ balance: 0, air: 0 });
        expect(again.level.pickups.every(k => !k.taken)).toBe(true);
      });
      it1('nothing is collected while slammed, and the endless courses have none', () => {
        const sim = bare();
        sim.level.add('barrier', 200, 12, 22);
        pick(sim, 'air', 230, 10);
        const ev = run(sim, 100, NO_INPUT);
        expect(ev.some(e => e.type === 'bail')).toBe(true);
        expect(sim.s.picked).toBe(0);
        for (const course of ['street', 'stacks', 'slopes', 'steps'] as const) {
          const lv = new Level(3, { course });
          lv.ensure(20000);
          expect(lv.pickups).toEqual([]);
        }
      });
      it1('a run that collects pick-ups records and replays exactly', () => {
        const sim = stage('nyc2', 7),
          rec = new Recorder();
        for (let i = 0; i < 200 * 60 && !sim.s.finished; i++) sim.step(rec.push(climberInput(sim)));
        expect(sim.s.picked).toBeGreaterThan(3);
        const r = rec.finish(
          {
            app: 'test',
            device: 'test',
            seed: 7,
            skaterId: SKATERS[0].id,
            playerLevel: 1,
            longRail: false,
            course: 'stage',
            stage: 'nyc2',
          },
          sim,
        );
        expect(analyse(r).exact).toBe(true);
      });
    });

    describe('T-26 pick-ups: where they are', () => {
      it1(
        'every stage has 4 to 7 (set 2: exactly the 6 / 7 / 8 it names), in order of x, one of them an extra life, a mix of the others',
        () => {
          if (SET === 2) expect(STAGES.map(d => d.pickups)).toEqual([6, 7, 8, 6, 7, 8]);
          for (const def of STAGES) {
            const ps = stage(def.id).level.pickups;
            if (SET === 2) expect(ps.length, def.id).toBe(def.pickups);
            expect(ps.length, def.id).toBeGreaterThanOrEqual(4);
            expect(ps.length, def.id).toBeLessThanOrEqual(SET === 1 ? 7 : 8);
            expect(ps.filter(p => p.kind === 'life').length, def.id).toBe(1);
            expect(ps.some(p => p.kind === 'air') && ps.some(p => p.kind === 'balance'), def.id).toBe(true);
            for (let i = 1; i < ps.length; i++) expect(ps[i].x).toBeGreaterThan(ps[i - 1].x);
            expect(ps.every(p => !p.taken)).toBe(true);
          }
        },
      );
      it1('the extra life is on the hardest line the stage has', () => {
        const rank = { floor3: 5, stair: 4, floor2: 3, gap: 2.5, deck: 2, kicker: 1 };
        for (const def of STAGES) {
          const ps = stage(def.id).level.pickups,
            life = ps.find(p => p.kind === 'life')!;
          expect(rank[life.on], def.id).toBe(Math.max(...ps.map(p => rank[p.on])));
        }
      });
      it1('they float clear: above the ground, not in anything solid, not on a rail', () => {
        for (const def of STAGES)
          expect(
            layoutFindings(stageSubject(def)).filter(f => f.check === 'pickup'),
            def.id,
          ).toEqual([]);
      });
      it1('the same on every attempt, and they never move a feature: the layout is the same with them switched off', () => {
        for (const def of STAGES) {
          const a = stage(def.id, 1).level,
            b = stage(def.id, 99).level;
          expect(a.pickups).toEqual(b.pickups);
          const off = withTuning({ ...CFG, pickups: 0 }, () => stage(def.id).level);
          expect(off.pickups).toEqual([]);
          expect(geometry(off.features)).toEqual(geometry(a.features));
        }
      });
      it1('every one can be collected: the bots, across the skaters, get each of them', () => {
        for (const def of STAGES) {
          const play = botPlay(stageSubject(def), [1]);
          for (const p of stage(def.id).level.pickups)
            expect(play.collected[p.id].length, `${def.id} #${p.id} ${p.on} at ${p.x}`).toBeGreaterThan(0);
        }
      });
      it1("the one over a kicker is out of a plain jump's reach, and the one over a gap out of a roll off the end", () => {
        const best = Math.max(...SKATERS.map(s => s.air)),
          apex = (CFG.jumpV * best) ** 2 / (2 * CFG.gravity);
        for (const def of STAGES)
          for (const p of stage(def.id).level.pickups) {
            const lv = stage(def.id).level;
            if (p.on === 'kicker') expect(p.y - lv.baseY(p.x)).toBeGreaterThan(apex + BODY_H + CFG.pickupReach);
            if (p.on === 'gap') {
              const under = lv.features
                .filter(f => f.kind !== 'kicker' && f.x + f.w < p.x && f.x + f.w > p.x - 140)
                .map(f => railY(f, f.x + f.w));
              expect(p.y - Math.max(...under)).toBeGreaterThan(BODY_H + CFG.pickupReach + CFG.railEndPop ** 2 / (2 * CFG.gravity));
            }
          }
      });
    });

    describe('T-27a: something to grind at street level under the tall buildings', () => {
      const lay = (course: 'street' | 'stacks', seed: number) => {
        const lv = new Level(seed, { course });
        lv.ensure(30000);
        return lv.features;
      };
      it1('every apartment block has a low rail along its foot, inside the block and clear of the stoop', () => {
        let blocks = 0;
        for (const course of ['street', 'stacks'] as const)
          for (const seed of [1, 2, 3, 4]) {
            const fs = lay(course, seed),
              feet = fs.filter(f => f.foot);
            for (const b of buildings(fs).filter(k => k.what !== 'shop')) {
              blocks++;
              const mine = feet.filter(f => f.x >= b.x0 && f.x + f.w <= b.x1);
              expect(mine.length, `${course} ${seed} block at ${b.x0}`).toBe(1);
              expect(mine[0].kind).toBe('rail');
              expect(mine[0].h).toBe(FOOT_H);
            }
            for (const f of feet) expect(fs.some(g => g.kind === 'ledge' && g.x < f.x + f.w && g.x + g.w > f.x)).toBe(false);
          }
        expect(blocks).toBeGreaterThan(20);
      });
      it1('switched off there are none, and nothing else about the layout changes with it on', () => {
        for (const course of ['street', 'stacks'] as const)
          for (const seed of [1, 2, 3]) {
            const on = lay(course, seed),
              off = withTuning({ ...CFG, groundLines: 0 }, () => lay(course, seed));
            expect(off.some(f => f.foot)).toBe(false);
            const strip = (fs: Feature[]) => fs.filter(f => !f.foot).map(f => [f.kind, f.x, f.w, f.h, f.h2]);
            expect(strip(on)).toEqual(strip(off));
          }
      });
      it1('the stages have them too, and no stage is left with a long bare street beside a block', () => {
        for (const def of STAGES) {
          const fs = stage(def.id).level.features,
            tall = buildings(fs).filter(k => k.what !== 'shop'),
            feet = fs.filter(f => f.foot);
          // set 2 has rows of houses: two blocks over one long foot rail
          if (SET === 1) expect(feet.length, def.id).toBe(tall.length);
          for (const b of tall)
            expect(
              feet.some(f => f.x < b.x1 && f.x + f.w > b.x0),
              `${def.id} block at ${b.x0}`,
            ).toBe(true);
        }
      });
    });

    describe('T-18: six stages, two cities', () => {
      it1('New York then Austin, three each, with stage1 still the first', () => {
        expect(STAGES.map(s => s.id)).toEqual(['stage1', 'nyc2', 'nyc3', 'atx1', 'atx2', 'atx3']);
        expect(CITIES.map(c => c.id)).toEqual(['nyc', 'atx']);
        expect(stagesOf('nyc').map(s => s.name)).toEqual(['NEW YORK 1', 'NEW YORK 2', 'NEW YORK 3']);
        expect(stagesOf('atx').map(s => s.name)).toEqual(['AUSTIN 1', 'AUSTIN 2', 'AUSTIN 3']);
        expect(STAGES.map(d => stageNumber(d))).toEqual([1, 2, 3, 1, 2, 3]);
        expect(stageById(undefined).id).toBe('stage1');
        expect(stageById('nope').id).toBe('stage1');
        expect(stageById('atx2').city).toBe('atx');
        for (const def of STAGES)
          for (const name of [
            ...(def.pool ?? []).map(p => p[0]),
            ...(def.acts ?? []).flatMap(a => a.pool.map(p => p[0])),
            ...(def.finale ?? []),
          ])
            expect(PATTERN_NAMES, `${def.id}: ${name}`).toContain(name);
      });
      if (SET === 1)
        it1("with this session's switches off, STAGE 1 is the layout it was", () => {
          // fingerprint taken from the code before this work (28 features), checked against it feature for feature at the time
          const fs = before(() => stage('stage1').level.features);
          expect(fs.length).toBe(28);
          expect(fs.reduce((n, f) => n + f.x + f.w * 3 + f.h * 7, 0)).toBeCloseTo(205382.735, 2);
          expect(before(() => stage('stage1').level.pickups)).toEqual([]);
          expect(fs.some(f => f.look || f.foot)).toBe(false);
        });
      it1(
        'every stage: the same layout every attempt, clear street round each checkpoint and before the finish, longer and fuller as they go',
        () => {
          for (const def of STAGES) {
            const fs = stage(def.id, 1).level.features;
            expect(geometry(fs)).toEqual(geometry(stage(def.id, 77).level.features));
            for (const f of fs) {
              for (const c of def.checkpoints)
                expect(f.x + f.w < c - 250 || f.x > c + 100, `${def.id} ${f.kind} at ${f.x} near ${c}`).toBe(true);
              expect(f.x + f.w).toBeLessThan(def.length - 300);
            }
          }
          for (const city of CITIES) {
            const s = stagesOf(city.id);
            expect(s[0].length).toBeLessThan(s[1].length);
            expect(s[1].length).toBeLessThan(s[2].length);
            expect(s[2].checkpoints.length).toBe(SET === 1 ? 3 : 4);
            expect(s[0].maxD).toBeLessThan(s[1].maxD);
            expect(s[1].maxD).toBeLessThan(s[2].maxD);
          }
        },
      );
      it1('both bots finish every stage with every skater, never sent back to a checkpoint', () => {
        for (const def of STAGES)
          for (const skater of SKATERS)
            for (const play of [botInput, climberInput])
              for (const seed of [2, 9]) {
                const sim = stage(def.id, seed, skater);
                for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(play(sim));
                expect(sim.s.finished, `${def.id} ${skater.name} ${play.name} seed ${seed}`).toBe(true);
                expect(sim.s.continues, `${def.id} ${skater.name} ${play.name} seed ${seed}`).toBe(0);
              }
      });
      if (SET === 1)
        it1('the second star is 15 to 25% above what the plain bot scores', () => {
          for (const def of STAGES) {
            const scores: number[] = [];
            for (const skater of SKATERS)
              for (const seed of [1, 2, 3]) {
                const sim = stage(def.id, seed, skater);
                for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(botInput(sim));
                scores.push(sim.totalScore);
              }
            scores.sort((a, b) => a - b);
            const med = (scores[5] + scores[6]) / 2;
            expect(def.scoreTarget / med, `${def.id} median ${med}`).toBeGreaterThan(1.12);
            expect(def.scoreTarget / med, `${def.id} median ${med}`).toBeLessThan(1.3);
            expect(
              stageStars(def, { finished: true, score: def.scoreTarget, bails: 0, continues: 0, seconds: 60, pickups: 0, pickupsTotal: 5 }),
            ).toEqual([true, true, true]);
          }
        });
      if (SET === 1)
        it1('New York 2 and 3 have both three-storey blocks and stacked rails; Austin 1 has no tall buildings', () => {
          for (const id of ['nyc2', 'nyc3']) {
            const fs = stage(id).level.features;
            expect(
              fs.some(f => f.block?.stack),
              id,
            ).toBe(true);
            expect(
              fs.some(f => f.block && !f.block.stack),
              id,
            ).toBe(true);
          }
          expect(stage('atx1').level.features.some(f => f.skin === 'fireescape')).toBe(false);
          // Austin's own stretch line: a rail only a kicker's launch reaches
          const hi = stage('atx1').level.features.filter(f => f.kind === 'rail' && f.h === KICK_RAIL_H);
          expect(hi.length).toBeGreaterThan(0);
          const r = reach(stage('atx1').level).filter(k => hi.includes(k.f));
          for (const k of r) for (const s of SKATERS) expect(k.by[s.name]?.special).toEqual(['kicker']);
        });
    });

    describe('T-24d: hills with bends', () => {
      it1('Austin has hills, New York is flat', () => {
        for (const def of stagesOf('nyc')) expect(stage(def.id).level.terrain).toEqual([]);
        for (const def of stagesOf('atx')) expect(hills(stage(def.id).level).length, def.id).toBeGreaterThanOrEqual(3);
      });
      it1(
        'the contract with the art: stretches on the 48 px grid, whole heights, no steeper than 0.30, end to end, ground between 0 and 60',
        () => {
          for (const def of stagesOf('atx')) {
            let y = 0,
              end = -1;
            for (const s of stage(def.id).level.terrain) {
              expect(s.x % HILL_GRID).toBe(0);
              expect(s.w % HILL_GRID).toBe(0);
              expect(s.w).toBeGreaterThan(0);
              expect(Number.isInteger(s.y0) && Number.isInteger(s.y1)).toBe(true);
              expect(Math.abs(s.y1 - s.y0) / s.w).toBeLessThanOrEqual(HILL_MAX);
              expect(s.y0).toBe(y);
              expect(s.x).toBeGreaterThanOrEqual(end);
              expect(Math.min(s.y0, s.y1)).toBeGreaterThanOrEqual(0);
              expect(Math.max(s.y0, s.y1)).toBeLessThanOrEqual(HILL_TOP);
              y = s.y1;
              end = s.x + s.w;
            }
            expect(y, `${def.id} ends level`).toBe(0);
          }
        },
      );
      it1('no hill is symmetrical — one side runs longer — and they bend: more than one gradient each', () => {
        let bends = 0,
          n = 0;
        for (const def of stagesOf('atx')) {
          const lv = stage(def.id).level;
          for (const h of hills(lv)) {
            n++;
            expect(h.up, `${def.id} hill at ${h.x0}`).not.toBe(h.down);
            const grads = new Set(lv.terrain.filter(s => s.x >= h.x0 && s.x < h.x1).map(s => ((s.y1 - s.y0) / s.w).toFixed(3)));
            if (grads.size >= 3) bends++;
          }
        }
        expect(bends).toBe(n);
      });
      it1('nothing stands on a slope or across a change of height, and buildings stay at street level', () => {
        for (const def of stagesOf('atx')) {
          const lv = stage(def.id).level;
          expect(
            layoutFindings(stageSubject(def)).filter(f => f.check === 'terrain'),
            def.id,
          ).toEqual([]);
          for (const f of lv.features) {
            expect(lv.terrain.some(s => s.x < f.x + f.w && s.x + s.w > f.x)).toBe(false);
            expect(lv.baseY(f.x)).toBe(f.base ?? 0);
            if (f.skin === 'awning' || f.skin === 'fireescape') expect(f.base ?? 0).toBe(0);
          }
          expect(
            lv.features.some(f => (f.base ?? 0) > 0),
            `${def.id} has something on raised ground`,
          ).toBe(true);
        }
      });
      it1('a descent in two drops holds a rail or a kicker on its step', () => {
        let steps = 0;
        for (const def of stagesOf('atx')) {
          const lv = stage(def.id).level,
            t = lv.terrain;
          for (let i = 1; i < t.length; i++)
            if (t[i - 1].y1 < t[i - 1].y0 && t[i].y1 < t[i].y0 && t[i].x > t[i - 1].x + t[i - 1].w && t[i - 1].y1 > 0) {
              const on = lv.features.filter(f => f.x >= t[i - 1].x + t[i - 1].w && f.x + f.w <= t[i].x);
              expect(on.length).toBe(1);
              expect(['rail', 'kicker']).toContain(on[0].kind);
              steps++;
            }
        }
        expect(steps).toBeGreaterThan(0);
      });
      it1('the steepest slope behaves: the skater follows the ground, downhill is faster but capped, a short climb costs nothing', () => {
        const sim = bare('atx1');
        sim.level.terrain.length = 0;
        sim.level.terrain.push(
          { x: 480, w: 96, y0: 0, y1: 28 },
          { x: 576, w: 192, y0: 28, y1: 48 },
          { x: 1056, w: 96, y0: 48, y1: 20 },
          { x: 1152, w: 240, y0: 20, y1: 0 },
        );
        let top = 0,
          flat = 0;
        for (let i = 0; i < 12 * 60 && sim.s.x < 1700; i++) {
          const v0 = sim.s.speed;
          sim.step(press({}));
          expect(sim.s.mode).toBe('ground');
          expect(sim.s.y).toBeCloseTo(sim.level.groundY(sim.s.x), 6);
          if (sim.s.x > 480 && sim.s.x < 768) expect(sim.s.speed).toBeGreaterThanOrEqual(v0 - 1e-9); // a climb under two seconds does not slow you
          if (sim.s.x > 1056 && sim.s.x < 1392) top = Math.max(top, sim.s.speed / sim.targetSpeed);
          if (sim.s.x > 900 && sim.s.x < 1000) flat = sim.s.speed / sim.targetSpeed;
        }
        expect(top).toBeGreaterThan(flat + 0.1);
        expect(top).toBeLessThanOrEqual(1 + CFG.slopeMax + 1e-9);
      });
      it1('sent back to a checkpoint on raised ground, you stand on it', () => {
        const sim = bare('atx1'),
          cp = STAGES.find(s => s.id === 'atx1')!.checkpoints[0];
        sim.level.terrain.length = 0;
        sim.level.terrain.push({ x: cp - 960, w: 96, y0: 0, y1: 28 }, { x: cp - 864, w: 192, y0: 28, y1: 48 });
        sim.s.x = cp - 2;
        run(sim, 5);
        expect(sim.s.checkpoint).toBe(0);
        sim.s.lives = 1;
        sim.level.add('barrier', sim.s.x + 60, 12, 22).base = 48;
        const ev = run(sim, 6 * 60, NO_INPUT);
        expect(ev.some(e => e.type === 'respawn')).toBe(true);
        expect(sim.s.y).toBeGreaterThanOrEqual(48 - 1e-6);
      });
      it1('switched off, the same stages are laid flat and still finish', () => {
        withTuning({ ...CFG, stageHills: 0 }, () => {
          for (const def of stagesOf('atx')) {
            const sim = stage(def.id, 3);
            expect(sim.level.terrain).toEqual([]);
            expect(sim.level.features.every(f => !f.base)).toBe(true);
            for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(botInput(sim));
            expect(sim.s.finished).toBe(true);
          }
        });
      });
    });

    describe('T-32c: planters', () => {
      const lay = (course: 'street' | 'stacks' | 'slopes' | 'steps', seed: number) => {
        const lv = new Level(seed, { course });
        lv.ensure(30000);
        return lv.features;
      };
      it1('on STREET and STACKS a planter is a look and nothing else: the layout is the same with the switch on or off', () => {
        const seen = new Set<string>();
        let all = 0,
          dressed = 0;
        for (const course of ['street', 'stacks'] as const)
          for (const seed of [1, 2, 3, 4, 5]) {
            const on = lay(course, seed),
              off = withTuning({ ...CFG, planters: 0 }, () => lay(course, seed));
            expect(off.some(f => f.look)).toBe(false);
            expect(geometry(on)).toEqual(geometry(off));
            for (const f of on)
              if (f.look) {
                seen.add(f.look);
                expect(f.kind).toBe('ledge');
                expect(
                  on.some(g => g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w),
                  "a planter is a shop's front step",
                ).toBe(true);
              }
            const steps = on.filter(f => f.kind === 'ledge' && on.some(g => g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w));
            all += steps.length;
            dressed += steps.filter(f => f.look).length;
          }
        expect(all).toBeGreaterThan(60);
        expect(dressed / all).toBeGreaterThan(0.35);
        expect(dressed / all).toBeLessThan(0.65); // about half
        expect([...seen].sort()).toEqual(['planter-bench', 'planter-box', 'planter-brick']); // no tubs: those change the layout
      });
      it1('the test courses are left alone', () => {
        for (const course of ['slopes', 'steps'] as const) expect(lay(course, 2).some(f => f.look)).toBe(false);
      });
      if (SET === 1)
        it1(
          'a row of tubs is three or four short ledges with gaps, only on the newer stages; with planters off it is the plain step',
          () => {
            let rows = 0;
            for (const def of STAGES) {
              const fs = stage(def.id).level.features,
                tubs = fs.filter(f => f.look === 'planter-tub');
              if (!def.pool) {
                expect(tubs, def.id).toEqual([]);
                continue;
              }
              for (const t of tubs) {
                expect(t.kind).toBe('ledge');
                expect(t.w).toBe(TUB_W);
                expect(t.h).toBe(16);
              }
              for (const a of fs.filter(f => f.skin === 'awning')) {
                const row = tubs.filter(t => t.x >= a.x - 40 && t.x < a.x + a.w);
                if (!row.length) continue;
                rows++;
                expect([3, 4]).toContain(row.length);
                for (let i = 1; i < row.length; i++) {
                  const gap = row[i].x - row[i - 1].x - row[i - 1].w;
                  expect(gap).toBeGreaterThan(20);
                  expect(gap).toBeLessThan(40);
                }
              }
              expect(
                withTuning({ ...CFG, planters: 0 }, () => stage(def.id).level.features).some(f => f.look),
                def.id,
              ).toBe(false);
            }
            expect(rows).toBeGreaterThan(2);
            expect(stagesOf('atx').every(d => stage(d.id).level.features.some(f => f.look === 'planter-tub'))).toBe(true);
          },
        );
      it1("rolling off the end of one tub carries onto the next at any skater's rolling speed", () => {
        for (const skater of SKATERS)
          for (const x0 of [300, 6000, 20000]) {
            const sim = new Sim({ seed: 1, skater, playerLevel: 1, course: 'stage', stage: 'atx3' });
            sim.level.features.length = 0;
            sim.level.pickups.length = 0;
            sim.level.terrain.length = 0;
            for (let i = 0; i < 4; i++) sim.level.add('ledge', x0 + i * 70, TUB_W, 16).look = 'planter-tub';
            // set down on the first tub, then no jump at all: off each end and onto the next
            sim.s.x = x0 + 4;
            sim.s.speed = sim.targetSpeed;
            sim.s.mode = 'air';
            sim.s.y = 18;
            sim.s.vy = -20;
            const ev: SimEvent[] = [];
            for (let i = 0; i < 400 && sim.s.x < x0 + 400; i++) ev.push(...sim.step(press({ balance: -Math.sign(sim.s.balance) })));
            expect(
              ev.some(e => e.type === 'bail'),
              `${skater.name} at ${x0}`,
            ).toBe(false);
            expect(ev.filter(e => e.type === 'grindStart').length, `${skater.name} at ${x0}`).toBe(4);
          }
      });
    });

    describe('the stage review', () => {
      /** An empty stretch to put things on. */
      const subject = (build: (lv: Level) => void): Subject => {
        const level = new Level(1, { course: 'tutorial' });
        build(level);
        return { name: 'test', def: null, level, length: 6000, checkpoints: [3000], course: 'street', seed: 1 };
      };
      const checks = (s: Subject) => [...layoutFindings(s), ...lineFindings(s)].filter(f => f.level === 'ERROR').map(f => f.check);
      it1('finds buildings merging or closer than an alley', () => {
        expect(
          checks(
            subject(lv => {
              lv.add('rail', 1000, 300, 64, undefined, 'awning');
              lv.add('rail', 1250, 300, 64, undefined, 'awning');
            }),
          ),
        ).toContain('buildings');
        expect(
          checks(
            subject(lv => {
              lv.add('rail', 1000, 300, 64, undefined, 'awning');
              lv.add('rail', 1310, 250, 114, undefined, 'fireescape');
            }),
          ),
        ).toContain('buildings');
        expect(
          checks(
            subject(lv => {
              lv.add('ledge', 900, 150, 16);
              lv.add('rail', 1000, 300, 64, undefined, 'awning');
              lv.add('rail', 1344, 250, 114, undefined, 'fireescape');
            }),
          ),
        ).toEqual([]);
      });
      it1("finds things in a checkpoint's clear street, in each other, and in a high rail's landing", () => {
        expect(
          checks(
            subject(lv => {
              lv.add('cone', 2900, 8, 10);
            }),
          ),
        ).toEqual(['checkpoint']);
        expect(
          checks(
            subject(lv => {
              lv.add('ledge', 1000, 200, 16);
              lv.add('cone', 1100, 8, 10);
            }),
          ),
        ).toContain('overlap');
        expect(
          checks(
            subject(lv => {
              lv.add('ledge', 900, 150, 16);
              lv.add('rail', 1000, 300, 64, undefined, 'awning');
              lv.add('barrier', 1500, 12, 22);
            }),
          ),
        ).toEqual(['landing']);
        expect(
          checks(
            subject(lv => {
              lv.add('ledge', 900, 150, 16);
              lv.add('rail', 1000, 300, 64, undefined, 'awning');
              lv.add('barrier', 1900, 12, 22);
            }),
          ),
        ).toEqual([]);
      });
      it1('finds a rail nobody can get onto, rails that cross, and things on a slope', () => {
        expect(
          checks(
            subject(lv => {
              lv.add('rail', 1000, 300, 200);
            }),
          ),
        ).toEqual(['reach']);
        expect(
          checks(
            subject(lv => {
              lv.add('rail', 1000, 300, 22, 50);
              lv.add('rail', 1100, 300, 40);
            }),
          ),
        ).toContain('rails');
        expect(
          checks(
            subject(lv => {
              lv.terrain.push({ x: 960, w: 96, y0: 0, y1: 20 }, { x: 1056, w: 96, y0: 20, y1: 0 });
              lv.add('cone', 1000, 8, 10);
            }),
          ),
        ).toContain('terrain');
      });
      it1('knows how each line is got onto: the awning from the stoop, the third floor by the stair, a high rail by its kicker', () => {
        const s = subject(lv => {
          lv.add('ledge', 1000, 150, 16);
          lv.add('rail', 1100, 240, 64, undefined, 'awning');
          lv.add('kicker', 2000, 40, 18);
          lv.add('rail', 2100, 300, KICK_RAIL_H);
        });
        const r = reach(s.level),
          by = (i: number, who: string) => r.find(k => k.f === s.level.features[i])!.by[who]!;
        expect(by(0, 'CRUZ').how).toBe('street');
        expect(by(1, 'CRUZ').steps).toBe(2); // stoop, then awning
        expect(by(1, 'MARIA').steps).toBe(1); // MARIA jumps it from the street
        expect(by(3, 'SHEA').special).toEqual(['kicker']);
        expect(r.filter(isStretch).map(k => k.f)).toEqual([s.level.features[3]]);
      });
      it1("every stage passes with no ERROR, has at least two stretch lines, and each city's stages ask more as they go", () => {
        const all = STAGES.map(def => review(stageSubject(def), { seeds: [1, 2] }));
        for (const rv of all) {
          expect(
            rv.findings.filter(f => f.level === 'ERROR'),
            rv.sub.name,
          ).toEqual([]);
          expect(rv.counts.stretch, rv.sub.name).toBeGreaterThanOrEqual(2);
          expect(rv.pacing.minWarn, rv.sub.name).toBeGreaterThan(0.45);
        }
        // the first set is where Austin paid half of what New York did and scored less on its second stage than he expected: only the second set answers that
        expect(risingFindings(all).filter(f => SET === 2 || f.check === 'difficulty')).toEqual([]);
      });
      it1('the endless courses pass their layout checks too', () => {
        for (const course of ['street', 'stacks'] as const)
          for (const seed of [1, 2, 3])
            expect(
              layoutFindings(courseSubject(course, seed)).filter(f => f.level === 'ERROR'),
              `${course} ${seed}`,
            ).toEqual([]);
      });
    });

    describe('the switches added here', () => {
      it1('each has a value from before in LEGACY, so older recordings replay without it', () => {
        expect(LEGACY.pickups).toBe(0);
        expect(LEGACY.groundLines).toBe(0);
        expect(LEGACY.stageHills).toBe(0);
        expect(LEGACY.planters).toBe(0);
        expect(LEGACY.stageSet).toBe(1);
        expect(LEGACY.starPickups).toBe(0);
      });
    });
  });

// ---- T-27b / T-27c: the second set of stages, and the stars. Default tuning from here on. ----------------------------

const set1 = <T>(fn: () => T): T => withTuning({ ...CFG, stageSet: 1, ...RULES_1 }, fn);
const level = (id: string): Level => stage(id).level;
const pieces = (id: string) => level(id).pieces.filter(p => !p.name.startsWith('step-'));

describe('T-27b: two sets of stages behind `stageSet`', () => {
  it('the list follows the switch every time it is read; ids, names and cities are the same on both', () => {
    expect(CFG.stageSet).toBe(2);
    expect(stages()).toBe(STAGES_V2);
    expect(STAGES.length).toBe(6);
    expect(STAGES[0]).toBe(STAGES_V2[0]);
    expect([...STAGES]).toEqual([...STAGES_V2]);
    expect(STAGES.indexOf(STAGES_V2[3])).toBe(3);
    expect(STAGES.map(s => s.id)).toEqual(STAGES_V2.map(s => s.id));
    set1(() => {
      expect(stages()).toBe(STAGES_V1);
      expect(STAGES[0]).toBe(STAGES_V1[0]);
      expect(STAGES.indexOf(STAGES_V2[3])).toBe(-1);
      expect(stageById('atx2')).toBe(STAGES_V1[4]);
      expect(stagesOf('atx')).toEqual(STAGES_V1.slice(3));
      expect(stage('nyc3').stage).toBe(STAGES_V1[2]);
      expect(STAGES.map(s => s.length)).toEqual([12000, 16000, 21000, 12000, 16000, 21000]);
    });
    // and back again: nothing was cached
    expect(stageById('atx2')).toBe(STAGES_V2[4]);
    expect(stage('nyc3').stage).toBe(STAGES_V2[2]);
    expect(STAGES_V2.map(s => [s.id, s.name, s.city])).toEqual(STAGES_V1.map(s => [s.id, s.name, s.city]));
    // a stage's number is by its id, whichever set the object came from
    expect(STAGES_V1.map(d => stageNumber(d))).toEqual([1, 2, 3, 1, 2, 3]);
    expect(set1(() => STAGES_V2.map(d => stageNumber(d)))).toEqual([1, 2, 3, 1, 2, 3]);
  });
  it('the first set is exactly what it was: every layout, every pick-up, every target, and its star rules', () => {
    // fingerprints taken from the first set before the second was built (2026-12-10): features, Σ(x + 3w + 7h + 11h2 + 13base), pick-ups, Σ(x + 3y + 1000·kind length), slopes, length, second star
    const was: [string, number, number, number, number, number, number, number][] = [
      ['stage1', 31, 233631.841, 5, 60089, 0, 12000, 17500],
      ['nyc2', 54, 524600.027, 6, 86875, 0, 16000, 34500],
      ['nyc3', 82, 988186.245, 7, 124879, 0, 21000, 47000],
      ['atx1', 22, 156027.191, 5, 59605, 12, 12000, 10500],
      ['atx2', 34, 357038.792, 6, 87718, 20, 16000, 17500],
      ['atx3', 61, 816412.405, 7, 121141, 16, 21000, 33000],
    ];
    set1(() => {
      for (const [id, n, sum, pk, pkSum, slopes, length, target] of was) {
        const def = stageById(id),
          lv = level(id);
        expect(lv.features.length, id).toBe(n);
        expect(
          lv.features.reduce((k, f) => k + f.x + f.w * 3 + f.h * 7 + (f.h2 ?? 0) * 11 + (f.base ?? 0) * 13, 0),
          id,
        ).toBeCloseTo(sum, 2);
        expect(lv.pickups.length, id).toBe(pk);
        expect(
          lv.pickups.reduce((k, p) => k + p.x + p.y * 3 + p.kind.length * 1000, 0),
          id,
        ).toBe(pkSum);
        expect(lv.terrain.length, id).toBe(slopes);
        expect([def.length, def.scoreTarget], id).toEqual([length, target]);
        expect(def.acts, id).toBeUndefined();
        expect(STAR_LABELS(def), id).toEqual(['finish', `${target} points`, 'no restarts']);
        expect(
          stageStars(def, { finished: true, score: target, bails: 2, continues: 0, seconds: 60, pickups: 0, pickupsTotal: pk }),
          id,
        ).toEqual([true, true, true]);
        expect(
          stageStars(def, { finished: true, score: target - 1, bails: 0, continues: 1, seconds: 60, pickups: pk, pickupsTotal: pk }),
          id,
        ).toEqual([true, false, false]);
      }
    });
  });
  it('a run recorded on the first set replays on it whatever the live setting — and so does one that never heard of the switch', () => {
    const { r } = set1(() => {
      const sim = stage('atx2', 4),
        rec = new Recorder();
      for (let i = 0; i < 200 * 60 && !sim.s.finished; i++) sim.step(rec.push(climberInput(sim)));
      return {
        r: rec.finish(
          {
            app: 'test',
            device: 'test',
            seed: 4,
            skaterId: SKATERS[0].id,
            playerLevel: 1,
            longRail: false,
            course: 'stage',
            stage: 'atx2',
          },
          sim,
        ),
      };
    });
    expect(r.cfg.stageSet).toBe(1);
    expect(CFG.stageSet).toBe(2);
    expect(analyse(r).exact).toBe(true);
    const old = { ...r, cfg: { ...r.cfg } };
    delete (old.cfg as Record<string, number>).stageSet;
    delete (old.cfg as Record<string, number>).starPickups; // as S15's six recordings are
    expect(analyse(old).exact).toBe(true);
    // and one made on the second set replays on the second
    const sim = stage('atx2', 4),
      rec = new Recorder();
    for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(rec.push(collectorInput(sim)));
    const now = rec.finish(
      { app: 'test', device: 'test', seed: 4, skaterId: SKATERS[0].id, playerLevel: 1, longRail: false, course: 'stage', stage: 'atx2' },
      sim,
    );
    expect(now.cfg.stageSet).toBe(2);
    expect(now.result.finished).toBe(true);
    expect(analyse(now).exact).toBe(true);
  });
});

describe('T-27b: the second set', () => {
  it('longer: about 14,500 / 19,500 / 25,500, with a checkpoint every 4,500–5,500 (2 / 3 / 4, never fewer than before)', () => {
    for (const city of CITIES) {
      const s = stagesOf(city.id),
        was = set1(() => stagesOf(city.id));
      const want: [number, number, number][] = [
        [14000, 15000, 2],
        [19000, 20000, 3],
        [25000, 26000, 4],
      ];
      s.forEach((def, i) => {
        expect(def.length, def.id).toBeGreaterThanOrEqual(want[i][0]);
        expect(def.length, def.id).toBeLessThanOrEqual(want[i][1]);
        expect(def.length, def.id).toBeGreaterThan(was[i].length);
        expect(def.checkpoints.length, def.id).toBe(want[i][2]);
        expect(def.checkpoints.length, def.id).toBeGreaterThanOrEqual(was[i].checkpoints.length);
        const marks = [0, ...def.checkpoints, def.length];
        for (let k = 1; k < marks.length; k++) {
          expect(marks[k] - marks[k - 1], `${def.id} leg ${k}`).toBeGreaterThanOrEqual(4500);
          expect(marks[k] - marks[k - 1], `${def.id} leg ${k}`).toBeLessThanOrEqual(5500);
        }
        expect(def.acts!.length, def.id).toBeGreaterThanOrEqual(3);
        expect(def.acts![def.acts!.length - 1].to, def.id).toBe(1);
        expect(def.blurb!.length, def.id).toBeLessThanOrEqual(48);
      });
    }
  });
  it('variety: 8 or more different patterns (11 on a third stage), none more than a fifth of the stage, never three of one in a row', () => {
    for (const def of STAGES) {
      const ps = pieces(def.id),
        n: Record<string, number> = {};
      for (const p of ps) n[p.name] = (n[p.name] ?? 0) + 1;
      expect(Object.keys(n).length, def.id).toBeGreaterThanOrEqual(minPatterns(def));
      expect(minPatterns(def), def.id).toBe(stageNumber(def) === 3 ? 11 : 8);
      for (const [name, k] of Object.entries(n)) expect(k / ps.length, `${def.id} ${name}`).toBeLessThanOrEqual(PATTERN_SHARE);
      for (let i = 2; i < ps.length; i++)
        expect(ps[i].name === ps[i - 1].name && ps[i].name === ps[i - 2].name, `${def.id} at ${ps[i].x}`).toBe(false);
      // more to it than the first set had
      expect(ps.length, def.id).toBeGreaterThan(set1(() => pieces(def.id).length));
    }
  });
  it('buildings: more than before, weighted to the end (on stages 2 and 3 the last third has as many as the rest together), and none on raised ground', () => {
    for (const def of STAGES) {
      const lv = level(def.id),
        t = thirds(stageSubject(def)),
        all = buildings(lv.features).length;
      expect(all, def.id).toBeGreaterThan(set1(() => buildings(level(def.id).features).length));
      expect(t[2].buildings, def.id).toBeGreaterThanOrEqual(t[0].buildings);
      expect(t[2].buildings, def.id).toBeGreaterThanOrEqual(3);
      if (stageNumber(def) > 1) expect(t[2].buildings, def.id).toBeGreaterThanOrEqual(t[0].buildings + t[1].buildings);
      for (const p of lv.pieces) if (isBuilding(p.name)) expect(lv.baseY(p.x), `${def.id} ${p.name} at ${p.x}`).toBe(0);
    }
  });
  it("every stage ends on its finale: all of it, in order, on more than one level, the last thing before the finish line's clear street", () => {
    for (const def of STAGES) {
      const lv = level(def.id),
        fin = lv.pieces.filter(p => p.finale);
      expect(
        fin.map(p => p.name),
        def.id,
      ).toEqual(def.finale);
      expect(lv.pieces.slice(-fin.length), def.id).toEqual(fin);
      const end = Math.max(...fin.map(p => p.end));
      expect(end, def.id).toBeLessThan(def.length - 300);
      expect(def.length - end, def.id).toBeLessThan(700);
      const fs = lv.features.filter(f => f.x >= fin[0].x - 1 && isGrindable(f));
      expect(new Set(fs.map(deckOf)).size, def.id).toBeGreaterThanOrEqual(3);
      expect(
        fs.some(f => f.h === FLOOR3_H),
        `${def.id}: a third floor in the finale`,
      ).toBe(true);
    }
  });
  it("it gets harder: more to clear per 10 s and more load in each third than the one before, an easy opening, and each city's stages ask more as they go", () => {
    const all = STAGES.map(def => ({ def, t: thirds(stageSubject(def)), lv: level(def.id) }));
    for (const { def, t, lv } of all) {
      expect(t[2].rate, def.id).toBeGreaterThan(t[0].rate);
      expect(t[2].rate, def.id).toBeGreaterThanOrEqual(t[1].rate);
      expect(t[1].load, def.id).toBeGreaterThan(t[0].load);
      expect(t[2].load, def.id).toBeGreaterThan(t[1].load);
      // the first 1800 px (10 s) hold nothing but the opening act's patterns, and no hill higher than the stage's lowest
      const opening = new Set(def.acts![0].pool.map(p => p[0]));
      for (const p of lv.pieces)
        if (p.x < 1800 && !p.name.startsWith('step-')) expect(opening.has(p.name), `${def.id} ${p.name} at ${p.x}`).toBe(true);
      for (let i = 1; i < def.acts!.length; i++) expect(def.acts![i].d, def.id).toBeGreaterThan(def.acts![i - 1].d);
      expect(def.acts![def.acts!.length - 1].d, def.id).toBe(def.maxD);
    }
    for (const city of CITIES) {
      const s = all.filter(a => a.def.city === city.id);
      expect(s[0].def.maxD).toBeLessThan(s[1].def.maxD);
      expect(s[1].def.maxD).toBeLessThan(s[2].def.maxD);
      expect(s[0].t[2].load).toBeLessThan(s[1].t[2].load);
      expect(s[1].t[2].load).toBeLessThan(s[2].t[2].load); // each stage ends harder than the one before it ends
    }
    // the reference: the last third of the first set's New York 3 (load 5.5, 2.5 things to clear per 10 s) is where a stage 2 ends up and what a stage 3 goes beyond
    const ref = set1(() => thirds(stageSubject(stageById('nyc3')))[2]);
    expect(ref.load).toBeCloseTo(5.5, 1);
    expect(thirds(stageSubject(stageById('nyc3')))[2].load).toBeGreaterThan(ref.load);
    expect(thirds(stageSubject(stageById('nyc3')))[2].rate).toBeGreaterThan(ref.rate);
  });
  it('the review has nothing to say: no ERROR, and no WARN at all — street-level gaps, rails that read as one, stray planters, repetition, pacing, bots', () => {
    const all = STAGES.map(def => review(stageSubject(def), { seeds: [1, 2, 3] }));
    for (const rv of all) {
      expect(
        rv.findings.filter(f => f.level !== 'INFO').map(f => `${f.check}: ${f.text}`),
        rv.sub.name,
      ).toEqual([]);
      expect(rv.pacing.minWarn, rv.sub.name).toBeGreaterThanOrEqual(0.45);
    }
    expect(risingFindings(all).map(f => f.text)).toEqual([]);
  }, 60000);
  it('the plain bot never slams on a first stage, and nowhere do all four skaters slam at one place', () => {
    for (const def of STAGES) {
      const sub = stageSubject(def),
        runs = SKATERS.flatMap(sk => [1, 2, 3, 4, 5].map(seed => botRun(sub, 'plain', sk, seed)));
      const hits = runs.flatMap(r => r.bails.filter(b => b.reason === 'obstacle').map(b => ({ at: Math.round(b.x / 150), who: r.skater })));
      if (stageNumber(def) === 1) expect(hits, def.id).toEqual([]);
      for (const h of hits)
        expect(new Set(hits.filter(k => k.at === h.at).map(k => k.who)).size, `${def.id} near ${h.at * 150}`).toBeLessThan(SKATERS.length);
    }
  });
  it("Austin has tall lines now: a third floor on every stage, and in Austin 1's last third three levels to ride at once", () => {
    for (const def of stagesOf('atx')) {
      const fs = level(def.id).features;
      expect(
        fs.some(f => f.h === FLOOR3_H),
        def.id,
      ).toBe(true);
      expect(
        fs.some(f => f.block?.floors === 3),
        def.id,
      ).toBe(true);
    }
    const def = stageById('atx1'),
      gr = level('atx1').features.filter(f => isGrindable(f) && f.x > (def.length * 2) / 3);
    let three = 0;
    for (let x = (def.length * 2) / 3; x < def.length; x += 20) {
      const here = gr.filter(f => f.x <= x && f.x + f.w >= x).map(f => Math.round(railY(f, x)));
      if (new Set(here).size >= 3 && Math.min(...here) < 36) three += 20;
    }
    expect(three).toBeGreaterThan(400); // a ground rail or ledge, and two more levels above it, for a good stretch
    // and every one of those levels can be got onto by every skater
    for (const r of reach(level('atx1')).filter(k => k.f.x > (def.length * 2) / 3))
      for (const sk of SKATERS) expect(r.by[sk.name], `${sk.name} onto #${r.f.id} at ${r.f.x}`).toBeTruthy();
  });
  it("Austin's hills: all three shapes from the mock-up across its stages, more heights than before, each stage with at least three", () => {
    const shapes = new Set<string>(),
      tops = new Set<number>();
    for (const def of stagesOf('atx')) {
      const hs = hills(level(def.id));
      expect(hs.length, def.id).toBeGreaterThanOrEqual(3);
      expect(new Set(hs.map(h => h.shape)).size, def.id).toBeGreaterThanOrEqual(2);
      for (const h of hs) {
        shapes.add(h.shape);
        tops.add(h.top);
        expect(h.up, `${def.id} hill at ${h.x0}`).not.toBe(h.down);
        expect(h.top).toBeLessThanOrEqual(HILL_TOP);
      }
      expect(Math.max(...hs.map(h => h.top)), def.id).toBeLessThanOrEqual(Math.max(...def.hillTops!) + 6);
    }
    expect([...shapes].sort()).toEqual(['ramp', 'roll', 'step']);
    expect(tops.size).toBeGreaterThanOrEqual(5);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThanOrEqual(24); // the first set's were all 34–48
    for (const def of stagesOf('nyc')) expect(level(def.id).terrain).toEqual([]);
  });
  it('the new patterns: each is cleared by the plain bot with every skater at the tightest spacing, start of a stage to top speed', () => {
    for (const name of ['store', 'gap-rails', 'kicker-over-barrier', 'ledge-rail-above', 's-line', 'rail-over-barriers', 'row-houses']) {
      expect(PATTERN_NAMES).toContain(name);
      // a stage of nothing but this pattern, a cone between each two (a pattern is never laid twice running)
      const def = {
        ...stageById('nyc3'),
        id: 'test',
        checkpoints: [],
        pickups: 0,
        finale: [],
        acts: [
          {
            to: 1,
            d: 1,
            gap: 0,
            pool: [
              [name, 1],
              ['cone', 0.2],
            ] as const,
          },
        ],
      };
      const lv = new Level(5, { course: 'stage', stage: def });
      expect(lv.pieces.filter(p => p.name === name).length, name).toBeGreaterThan(10);
      for (const skater of SKATERS) {
        const sim = stage('nyc3', 3, skater);
        sim.level.features = lv.features.map(f => ({ ...f }));
        sim.level.pickups.length = 0;
        let bails = 0;
        for (let i = 0; i < 240 * 60 && !sim.s.finished; i++)
          for (const e of sim.step(botInput(sim))) if (e.type === 'bail' && e.reason === 'obstacle') bails++;
        expect(sim.s.finished, `${name} ${skater.name}`).toBe(true);
        expect(bails, `${name} ${skater.name}`).toBe(0);
      }
    }
    // and they are the second set's own: the first set names none of them
    for (const def of STAGES_V1)
      for (const [n] of def.pool ?? [])
        expect([
          'store',
          'gap-rails',
          'kicker-over-barrier',
          'ledge-rail-above',
          's-line',
          'rail-over-barriers',
          'row-houses',
        ]).not.toContain(n);
  });
  it('planters start with their shop; T-32d: tub planters are one or two, set back, at one to three shops a stage in both cities', () => {
    for (const def of STAGES) {
      const fs = level(def.id).features,
        tubs = fs.filter(f => f.look === 'planter-tub');
      for (const f of fs)
        if (f.look && f.look !== 'planter-tub') {
          const shop = fs.find(g => g.skin === 'awning' && g.x >= f.x && g.x < f.x + f.w);
          expect(shop, `${def.id} planter at ${f.x}`).toBeTruthy();
          expect(shop!.x - f.x, `${def.id} planter at ${f.x}`).toBeLessThanOrEqual(45);
        }
      // every tub: a short ledge at street level with no face to hit, under a shop's awning or just past its end
      for (const t of tubs) {
        expect([t.kind, t.w, t.h, t.step, t.base], `${def.id} tub at ${t.x}`).toEqual(['ledge', TUB_W, 16, 'setback', undefined]);
        expect(
          fs.some(g => g.skin === 'awning' && g.x < t.x && g.x + g.w > t.x - 80),
          `${def.id} tub at ${t.x}`,
        ).toBe(true);
        expect(
          fs.filter(g => g !== t && g.kind !== 'rail' && g.x < t.x + t.w + 20 && g.x + g.w > t.x - 20),
          `${def.id} tub at ${t.x}: clear street round it`,
        ).toEqual([]);
      }
      // groups: tubs a TUB_GAP apart are one group; never three in a row
      const groups: number[] = [];
      tubs.forEach((t, i) => {
        if (i && t.x - (tubs[i - 1].x + TUB_W) <= TUB_GAP + 1) groups[groups.length - 1]++;
        else groups.push(1);
      });
      expect(groups.length, `${def.id}: ${groups.length} groups`).toBeGreaterThanOrEqual(1);
      expect(groups.length, def.id).toBeLessThanOrEqual(TUB_GROUPS);
      for (const g of groups) expect(g, def.id).toBeLessThanOrEqual(2);
    }
    expect(STAGES.some(d => level(d.id).features.some(f => f.look && f.look !== 'planter-tub'))).toBe(true);
  });
  it('T-32d: switched off the second set is exactly what it was, and switched on nothing else moves: features, ids, pick-ups', () => {
    // the layouts as they stood before T-32d (count, a weighted sum of every feature's geometry and id, the pick-ups)
    const was: Record<string, [number, number, string]> = {
      stage1: [44, 377072.5, '2753:148,5828:98,6904:148,10359:98,11725:98,13970:250'],
      nyc2: [71, 782114.4, '2490:98,5587:148,7786:94,10865:250,13751:148,17333:148,18910:250'],
      nyc3: [96, 1401823.8, '3514:250,7106:94,9198:92,12899:148,18180:140,19285:148,22437:148,24300:250'],
      atx1: [34, 335684.0, '2559:150,4196:98,7068:148,10287:148,12753:102,13910:250'],
      atx2: [59, 690645.1, '3347:148,5587:148,7100:98,7706:140,11211:118,15387:148,18360:250'],
      atx3: [84, 1309339.9, '4183:112,7345:92,9108:112,11504:148,18924:148,22437:148,24300:250,24945:118'],
    };
    const sum = (fs: Feature[]) => fs.reduce((k, f) => k + f.id * 7 + f.x + f.w * 3 + f.h * 5, 0),
      pk = (lv: Level) => lv.pickups.map(p => `${p.x}:${p.y}`).join(',');
    for (const def of STAGES) {
      const on = level(def.id),
        rest = on.features.filter(f => f.look !== 'planter-tub');
      expect([rest.length, pk(on)], def.id).toEqual([was[def.id][0], was[def.id][2]]);
      expect(sum(rest), def.id).toBeCloseTo(was[def.id][1], 1);
      expect(on.features.length, def.id).toBeGreaterThan(rest.length);
      for (let i = 1; i < on.features.length; i++) expect(on.features[i].x, def.id).toBeGreaterThanOrEqual(on.features[i - 1].x);
      expect(new Set(on.features.map(f => f.id)).size, `${def.id}: ids are unique`).toBe(on.features.length);
      withTuning({ ...CFG, planterTubs: 0 }, () => {
        const off = level(def.id);
        expect(geometry(off.features), def.id).toEqual(geometry(rest));
        expect(
          off.features.map(f => f.look),
          def.id,
        ).toEqual(rest.map(f => f.look));
        expect(
          off.features.some(f => f.look === 'planter-tub'),
          def.id,
        ).toBe(false);
      });
      withTuning({ ...CFG, planters: 0 }, () =>
        expect(
          level(def.id).features.some(f => f.look),
          def.id,
        ).toBe(false),
      );
    }
  });
  it('T-32d: a tub has no face: rolled past at street level, landed on it grinds, and the plain bot never slams on one', () => {
    const tubAt = (sim: Sim) => {
      const t = sim.level.add('ledge', 400, TUB_W, 16);
      t.step = 'setback';
      t.look = 'planter-tub';
      return t;
    };
    const a = bare();
    tubAt(a);
    expect(run(a, 240).filter(e => e.type === 'bail')).toEqual([]);
    expect(a.s.x).toBeGreaterThan(500);
    const b = bare(),
      t = tubAt(b);
    let ground = false;
    for (let i = 0; i < 400 && !ground; i++) {
      const lead = t.x + 6 - b.s.x,
        ev = b.step(press({ jumpPressed: b.s.mode === 'ground' && lead > 0 && lead <= b.s.speed * 0.72 }));
      if (ev.some(e => e.type === 'grindStart')) {
        ground = true;
        expect(b.s.grind).toBe(t);
      }
      expect(ev.some(e => e.type === 'bail')).toBe(false);
    }
    expect(ground).toBe(true);
    for (const def of STAGES)
      for (const skater of SKATERS) {
        const sim = stage(def.id, 3, skater);
        let slams = 0;
        for (let i = 0; i < 240 * 60 && !sim.s.finished; i++)
          for (const e of sim.step(botInput(sim))) if (e.type === 'bail' && e.reason === 'obstacle') slams++;
        expect([sim.s.finished, slams], `${def.id} ${skater.name}`).toEqual([true, 0]);
      }
  }, 30000);
});

describe('T-27c: all pick-ups is a star, so every skater has to be able to collect them all', () => {
  it('they stand apart, never two on one pattern: going for one never costs the next', () => {
    for (const def of STAGES) {
      const lv = level(def.id),
        ps = lv.pickups,
        of = (x: number) => lv.pieces.filter(p => p.x <= x + 1).length;
      for (let i = 1; i < ps.length; i++) expect(ps[i].x - ps[i - 1].x, `${def.id} #${ps[i].id}`).toBeGreaterThanOrEqual(PICKUP_APART);
      expect(new Set(ps.map(p => of(p.x))).size, def.id).toBe(ps.length);
      expect(new Set(ps.map(p => p.on)).size, `${def.id}: a mix of spots`).toBeGreaterThanOrEqual(3);
    }
  });
  it('the collecting bot gets every one of them in a single run, with every skater, on every stage', () => {
    for (const def of STAGES)
      for (const skater of SKATERS) {
        const sub = stageSubject(def),
          total = sub.level.pickups.length;
        const runs = [1, 2, 3].map(seed => botRun(sub, 'collector', skater, seed));
        expect(runs.filter(r => r.finished && r.restarts === 0).length, `${def.id} ${skater.name}`).toBe(3);
        expect(
          runs.filter(r => r.picked.length === total).length,
          `${def.id} ${skater.name}: ${runs.map(r => r.picked.length).join(', ')} of ${total}`,
        ).toBeGreaterThanOrEqual(2);
      }
  }, 60000);
  it('with nothing left to collect the collecting bot is the climbing bot, and it never changes what the other two do', () => {
    const a = stage('nyc2', 6),
      b = stage('nyc2', 6);
    a.level.pickups.length = 0;
    b.level.pickups.length = 0;
    for (let i = 0; i < 60 * 60; i++) {
      a.step(collectorInput(a));
      b.step(climberInput(b));
    }
    expect(a.s.x).toBe(b.s.x);
    expect(a.s.score).toBe(b.s.score);
  });
  it('the third star (T-27d): five pick-ups by the finish, or all of them where there are fewer; the label names the number; before T-27d every one; no pick-ups, or the switch off, and it is "no restarts" again', () =>
    withTuning({ ...CFG, starFlawless: 0 }, () => {
      for (const def of STAGES) {
        const total = level(def.id).pickups.length,
          r = { finished: true, score: 0, bails: 0, continues: 2, seconds: 90, mult: 8 },
          goal = `×${3 + stageNumber(def)} combo`;
        expect(total).toBeGreaterThan(5);
        expect(starPickups(def)).toBe(5);
        expect(STAR_LABELS(def)).toEqual([goal, `${def.scoreTarget} points`, '5 pick-ups']);
        for (const l of STAR_LABELS(def, total)) expect(l.length, l).toBeLessThanOrEqual(14);
        expect(stageStars(def, { ...r, pickups: 5, pickupsTotal: total })).toEqual([true, false, true]); // sent back twice, still got five
        expect(stageStars(def, { ...r, pickups: total, pickupsTotal: total })).toEqual([true, false, true]);
        expect(stageStars(def, { ...r, continues: 0, pickups: 4, pickupsTotal: total })).toEqual([true, false, false]);
        expect(stageStars(def, { ...r, continues: 0 })).toEqual([true, false, false]); // a view that does not say how many: never given away
        expect(stageStars(def, { ...r, finished: false, pickups: total, pickupsTotal: total })).toEqual([false, false, false]);
        // a level that came out with fewer than five asks for all of its own
        expect(starPickups(def, 3)).toBe(3);
        expect(STAR_LABELS(def, 3)[2]).toBe('all 3 pick-ups');
        expect(stageStars(def, { ...r, pickups: 3, pickupsTotal: 3 })[2]).toBe(true);
        expect(stageStars(def, { ...r, pickups: 2, pickupsTotal: 3 })[2]).toBe(false);
        // as it was (T-27c, and what recordings from before T-27d carry): every one of them
        withTuning({ ...CFG, starPickupsNeed: 0 }, () => {
          expect(starPickups(def)).toBe(total);
          expect(STAR_LABELS(def)[2]).toBe(`all ${total} pick-ups`);
          expect(STAR_LABELS(def, total)[2].length).toBeLessThanOrEqual(15);
          expect(stageStars(def, { ...r, pickups: total, pickupsTotal: total })[2]).toBe(true);
          expect(stageStars(def, { ...r, continues: 0, pickups: total - 1, pickupsTotal: total })[2]).toBe(false);
        });
        expect(LEGACY.starPickupsNeed).toBe(0);
        withTuning({ ...CFG, starPickups: 0 }, () => {
          expect(STAR_LABELS(def)[2]).toBe('no restarts');
          expect(stageStars(def, { ...r, continues: 0, pickups: 0, pickupsTotal: total })[2]).toBe(true);
          expect(stageStars(def, { ...r, pickups: total, pickupsTotal: total })[2]).toBe(false);
        });
        withTuning({ ...CFG, pickups: 0 }, () => {
          expect(level(def.id).pickups).toEqual([]);
          expect(STAR_LABELS(def)[2]).toBe('no restarts');
          expect(stageStars(def, { ...r, continues: 0, pickups: 0, pickupsTotal: 0 })[2]).toBe(true);
          expect(stageStars(def, { ...r, pickups: 0, pickupsTotal: 0 })[2]).toBe(false);
        });
        // a level with none of its own (nothing to hang them on) falls back too
        expect(stageStars(def, { ...r, continues: 0, pickups: 0, pickupsTotal: 0 })[2]).toBe(true);
        expect(STAR_LABELS(def, 0)[2]).toBe('no restarts');
      }
    }));
  it('the first star (T-27d): bank a combo multiplied ×4, ×5, ×6 by stage number; the best multiplier is kept from before a checkpoint, like the score; switched off it is "finish"', () =>
    withTuning({ ...CFG, starFlawless: 0 }, () => {
      expect(STAGES.map(d => starCombo(d))).toEqual([4, 5, 6, 4, 5, 6]);
      expect(set1(() => STAGES.map(d => starCombo(d)))).toEqual([0, 0, 0, 0, 0, 0]);
      expect(LEGACY.starCombo).toBe(0);
      for (const def of STAGES) {
        const goal = starCombo(def),
          r = { finished: true, score: 0, bails: 0, continues: 0, seconds: 90, pickups: 0, pickupsTotal: 6 };
        expect(STAR_LABELS(def)[0]).toBe(`×${goal} combo`);
        expect(stageStars(def, { ...r, mult: goal })[0]).toBe(true);
        expect(stageStars(def, { ...r, mult: goal - 1 })[0]).toBe(false);
        expect(stageStars(def, r)[0]).toBe(false); // a view that does not say: never given away
        expect(stageStars(def, { ...r, finished: false, mult: 8 })[0]).toBe(false); // finishing is implied, not waived
        withTuning({ ...CFG, starCombo: 0 }, () => {
          expect(STAR_LABELS(def)[0]).toBe('finish');
          expect(stageStars(def, r)[0]).toBe(true);
        });
      }
      expect(starCombo({ ...STAGES[0], multGoal: 7 })).toBe(7);
      // the rule in the sim: the biggest multiplier banked; a checkpoint remembers it; a restart goes back to what the checkpoint remembered
      const sim = bare(),
        e = (id: string) => ({ trickId: id, name: id, points: 100 });
      const bankNow = (ids: string[]) => {
        sim.s.combo = ids.map(e);
        sim.s.comboTimer = 0;
        return sim.step(press({})).find(x => x.type === 'bank');
      };
      expect(bankNow(['a', 'b', 'a', 'c'])).toEqual({ type: 'bank', points: Math.round((300 + 70) * 3), count: 4, mult: 3 });
      expect(sim.s.bestMult).toBe(3);
      bankNow(['a', 'b']);
      expect(sim.s.bestMult).toBe(3);
      sim.s.x = STAGES[0].checkpoints[0] - 2;
      run(sim, 3);
      expect([sim.s.checkpoint, sim.s.checkpointMult]).toEqual([0, 3]);
      bankNow(['a', 'b', 'c', 'd', 'e']);
      expect(sim.s.bestMult).toBe(5);
      sim.level.add('barrier', sim.s.x + 400, 12, 22);
      sim.level.add('barrier', sim.s.x + 900, 12, 22);
      sim.level.add('barrier', sim.s.x + 1400, 12, 22);
      sim.level.add('barrier', sim.s.x + 1900, 12, 22);
      const ev = run(sim, 60 * 60, NO_INPUT);
      expect(ev.some(x => x.type === 'respawn')).toBe(true);
      expect(sim.s.bestMult).toBe(3);
      // the finish banks the combo in hand, and that counts
      const end = bare();
      end.s.x = STAGES[0].length - 5;
      end.s.combo = ['a', 'b', 'c', 'd'].map(e);
      end.s.comboTimer = 5;
      run(end, 4);
      expect([end.s.finished, end.s.bestMult]).toEqual([true, 4]);
    }));
  it("the second star is the climbing bot's median × 1.25 to the nearest 500, and the climbing bot does not reach it", () => {
    expect(secondStar(40000)).toBe(50000);
    expect(secondStar(39111)).toBe(49000);
    expect(secondStar(39500)).toBe(49500);
    const all = STAGES.map(def => ({ def, st: botPlay(stageSubject(def), [1, 2, 3]).stats }));
    for (const { def, st } of all) {
      const c = st.climber;
      expect(def.scoreTarget, `${def.id}: climbing bot median ${c.medScore}`).toBe(secondStar(c.medScore));
      expect(c.maxScore, def.id).toBeLessThan(def.scoreTarget);
      expect(st.plain.maxScore, def.id).toBeLessThan(def.scoreTarget);
      expect(def.scoreTarget / c.maxScore, `${def.id}: within reach of play a third better than the bot's best`).toBeLessThan(1.35);
    }
    // both bots score more on each stage of a city than on the one before, and Austin pays within a quarter of New York
    for (const city of CITIES) {
      const s = all.filter(a => a.def.city === city.id).map(a => a.st);
      for (const bot of ['plain', 'climber'] as const) {
        expect(s[0][bot].medScore).toBeLessThan(s[1][bot].medScore);
        expect(s[1][bot].medScore).toBeLessThan(s[2][bot].medScore);
      }
    }
    const pps = (id: string) => all.find(a => a.def.id === id)!.st.climber.perSecond;
    for (const [n, a] of [
      ['stage1', 'atx1'],
      ['nyc2', 'atx2'],
      ['nyc3', 'atx3'],
    ])
      expect(pps(a) / pps(n), `${a} against ${n}`).toBeGreaterThan(0.75);
  }, 60000);
  it('the second star follows the scoring: under the rules from before P-28 each stage has the target it had then, still the climbing bot × 1.25 under those rules', () => {
    expect(STAGES.map(d => d.scoreTarget)).toEqual([22500, 26000, 34500, 17500, 23000, 29000]);
    expect(STAGES.map(d => d.scoreTargetWas)).toEqual([47500, 64000, 82500, 37000, 52000, 74000]);
    // a recording from before P-28 (it never heard of the switch) is judged against the old target
    withTuning({ stageSet: 2 }, () => expect(STAGES.map(d => d.scoreTarget)).toEqual([47500, 64000, 82500, 37000, 52000, 74000]));
    withTuning({ ...CFG, ...RULES_1, starPickups: 1 }, () => {
      for (const def of STAGES) {
        const c = botPlay(stageSubject(def), [1, 2, 3]).stats.climber;
        expect(def.scoreTarget, `${def.id}: climbing bot median ${c.medScore} under the old scoring`).toBe(secondStar(c.medScore));
        expect(STAR_LABELS(def)).toEqual(['finish', `${def.scoreTargetWas} points`, `all ${def.pickups} pick-ups`]);
      }
    });
    // the first set's targets never moved
    expect(set1(() => STAGES.map(d => d.scoreTarget))).toEqual([17500, 34500, 47000, 10500, 17500, 33000]);
    expect(withTuning({ ...CFG, stageSet: 1 }, () => STAGES.map(d => d.scoreTarget))).toEqual([17500, 34500, 47000, 10500, 17500, 33000]);
  }, 60000);
});

describe('the review, second helping', () => {
  it("counts a bot's runs: points a second, the share of the score in its biggest combos, grinds by level, pick-ups", () => {
    const run = (score: number, combos: number[], picked: number[]) => ({
      bot: 'climber' as const,
      skater: 'CRUZ',
      seed: 1,
      finished: true,
      restarts: 0,
      seconds: 100,
      score,
      bails: [],
      picked,
      combos,
      grinds: { street: 4, awning: 2, '2nd': 1, '3rd': 0 },
    });
    const st = botStats(
      [run(1000, [500, 300, 100, 100], [1, 2]), run(2000, [1000, 400, 400, 200], [1]), run(3000, [600, 600, 600, 600, 600], [1, 2])],
      2,
    );
    expect(st.medScore).toBe(2000);
    expect(st.perSecond).toBe(20);
    expect(st.top1).toBeCloseTo(0.5, 6);
    expect(st.top3).toBeCloseTo(0.9, 6);
    expect(st.grinds).toEqual({ street: 4, awning: 2, '2nd': 1, '3rd': 0 });
    expect(st.allPickups).toBe(2);
    expect(st.slams).toBe(0);
    const real = botRun(stageSubject(stageById('stage1')), 'climber', SKATERS[0], 1);
    expect(real.combos.reduce((n, v) => n + v, 0)).toBe(real.score);
    expect(real.grinds.street + real.grinds.awning + real.grinds['2nd'] + real.grinds['3rd']).toBeGreaterThan(10);
  });
  it('splits a stage in thirds: buildings, patterns, things to clear and the least warning in each', () => {
    const sub = stageSubject(stageById('nyc2')),
      t = thirds(sub),
      lv = sub.level;
    expect(t[0].buildings + t[1].buildings + t[2].buildings).toBe(buildings(lv.features).length);
    expect(t[0].pieces + t[1].pieces + t[2].pieces).toBe(lv.pieces.length);
    expect(Object.values(t[2].patterns).reduce((n, v) => n + v, 0)).toBe(t[2].pieces);
    expect(Math.min(t[0].minWarn, t[1].minWarn, t[2].minWarn)).toBeCloseTo(review(sub, { play: false }).pacing.minWarn, 6);
  });
  it('warns about a pattern three times running, one that is more than a fifth of the stage, too few kinds, and a last third with fewer buildings than the first', () => {
    const sub = stageSubject(stageById('stage1')),
      checks = () => patternFindings(sub).map(f => f.check);
    expect(checks()).toEqual([]);
    const keep = sub.level.pieces.slice();
    sub.level.pieces = keep.map((p, i) => (i >= 3 && i <= 5 ? { ...p, name: 'cone' } : p));
    expect(patternFindings(sub).some(f => f.check === 'repetition' && f.text.includes('in a row'))).toBe(true);
    sub.level.pieces = keep.map((p, i) => (i % 3 === 0 ? { ...p, name: 'cone' } : p));
    expect(patternFindings(sub).some(f => f.check === 'repetition' && f.text.includes('more than a fifth'))).toBe(true);
    sub.level.pieces = keep.map((p, i) => ({ ...p, name: ['rail', 'cone', 'ledge'][i % 3] }));
    expect(checks()).toContain('variety');
    sub.level.pieces = keep;
    // take the last third's buildings away
    sub.level.features = sub.level.features.filter(f => f.x < (sub.length * 2) / 3 || (f.skin !== 'awning' && f.skin !== 'fireescape'));
    expect(checks()).toContain('buildings');
  });
  it('finds two rails that read as one, a planter left of its shop, and pick-ups too close together', () => {
    const subject = (build: (lv: Level) => void): Subject => {
      const lv = new Level(1, { course: 'tutorial' });
      build(lv);
      return { name: 'test', def: null, level: lv, length: 6000, checkpoints: [], course: 'street', seed: 1 };
    };
    const warns = (s: Subject) =>
      layoutFindings(s)
        .filter(f => f.level === 'WARN')
        .map(f => f.check);
    expect(
      warns(
        subject(lv => {
          lv.add('rail', 1000, 200, 24);
          lv.add('rail', 1230, 200, 26);
        }),
      ),
    ).toEqual(['rails']);
    expect(
      warns(
        subject(lv => {
          lv.add('rail', 1000, 200, 24);
          lv.add('rail', 1290, 200, 26);
        }),
      ),
    ).toEqual([]); // a gap you can see
    expect(
      warns(
        subject(lv => {
          lv.add('rail', 1000, 200, 24);
          lv.add('rail', 1230, 200, 34);
        }),
      ),
    ).toEqual([]); // a step in height
    expect(
      warns(
        subject(lv => {
          lv.add('ledge', 900, 300, 16).look = 'planter-bench';
          lv.add('rail', 980, 340, 64, undefined, 'awning');
        }),
      ),
    ).toEqual(['planter']);
    expect(
      warns(
        subject(lv => {
          lv.add('ledge', 900, 300, 16).look = 'planter-bench';
          lv.add('rail', 940, 360, 64, undefined, 'awning');
        }),
      ),
    ).toEqual([]);
    const sub = stageSubject(stageById('nyc2'));
    sub.level.pickups[1].x = sub.level.pickups[0].x + 200;
    expect(
      layoutFindings(sub)
        .filter(f => f.level === 'ERROR')
        .map(f => f.check),
    ).toContain('pickup');
  });
});

describe('T-27e: the first star is a flawless run', () => {
  const r = { finished: true, score: 0, bails: 0, continues: 0, seconds: 90, pickups: 0, pickupsTotal: 6, mult: 0 };
  it('is earned by finishing with no bails, whatever the combo', () => {
    for (const def of STAGES) {
      expect(STAR_LABELS(def)[0]).toBe('no bails');
      expect(stageStars(def, r)[0]).toBe(true);
      expect(stageStars(def, { ...r, bails: 1, mult: 8 })[0]).toBe(false);
      expect(stageStars(def, { ...r, finished: false })[0]).toBe(false);
    }
  });
  it('switched off, the combo goal is back', () => {
    withTuning({ ...CFG, starFlawless: 0 }, () => {
      expect(STAR_LABELS(STAGES[1])[0]).toBe('×5 combo');
      expect(stageStars(STAGES[1], r)[0]).toBe(false);
      expect(stageStars(STAGES[1], { ...r, mult: 5 })[0]).toBe(true);
    });
    expect(LEGACY.starFlawless).toBe(0);
  });
});
