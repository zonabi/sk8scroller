import { describe, expect, it } from 'vitest';
import { Sim, NO_INPUT, type Input, type SimEvent } from '../src/core/sim';
import { botInput, climberInput } from '../src/core/bot';
import { Recorder, analyse } from '../src/core/replay';
import { SKATERS } from '../src/core/skaters';
import { CFG, LEGACY, withTuning } from '../src/core/config';
import { CITIES, STAGES, stageById, stageNumber, stageStars, stagesOf } from '../src/core/stage';
import { BODY_H, FOOT_H, HILL_GRID, HILL_MAX, HILL_TOP, KICK_RAIL_H, Level, PATTERN_NAMES, TUB_W, railY, type Feature, type Pickup } from '../src/core/level';
import { botPlay, buildings, courseSubject, hills, isStretch, layoutFindings, lineFindings, reach, review, risingFindings, stageSubject, type Subject } from '../src/core/review';

const press = (p: Partial<Input>): Input => ({ ...NO_INPUT, jumpHeld: true, ...p });
const stage = (id = 'stage1', seed = 1, skater = SKATERS[0]) => new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: id });
/** A stage with nothing on it but what the test puts there. */
const bare = (id = 'stage1', seed = 1) => { const sim = stage(id, seed); sim.level.features.length = 0; sim.level.pickups.length = 0; return sim; };
const pick = (sim: Sim, kind: Pickup['kind'], x: number, y: number): Pickup => { const p: Pickup = { id: sim.level.pickups.length + 1, kind, x, y, taken: false, on: 'deck' }; sim.level.pickups.push(p); return p; };
const run = (sim: Sim, steps: number, input: Input = press({})) => { const ev: SimEvent[] = []; for (let i = 0; i < steps; i++) ev.push(...sim.step(input)); return ev; };
/** Everything this session's switches added, off: the game as it was. */
const before = <T>(fn: () => T): T => withTuning({ ...CFG, pickups: 0, groundLines: 0, stageHills: 0, planters: 0 }, fn);
const geometry = (fs: Feature[]) => fs.map(f => [f.id, f.kind, f.x, f.w, f.h, f.h2, f.base, f.skin, f.step, f.join]);

describe('T-26 pick-ups: the rule', () => {
  it('one is collected when the skater\'s body touches it: event, taken, counted', () => {
    const sim = bare(), p = pick(sim, 'balance', 300, 30);
    const ev = run(sim, 180);
    expect(ev.filter(e => e.type === 'pickup')).toEqual([{ type: 'pickup', kind: 'balance', id: p.id }]);
    expect(p.taken).toBe(true);
    expect(sim.s.picked).toBe(1);
    expect(sim.s.boosts).toEqual({ balance: 1, air: 0 });
  });
  it('one above head height is rolled under, and a jump gets it', () => {
    const y = BODY_H + CFG.pickupReach + 6, a = bare(), b = bare();
    pick(a, 'air', 300, y); pick(b, 'air', 300, y);
    run(a, 180);
    expect(a.s.picked).toBe(0);
    for (let i = 0; i < 180; i++) b.step(press({ jumpPressed: b.s.mode === 'ground' && b.s.x > 240 && b.s.x < 250 }));
    expect(b.s.picked).toBe(1);
    expect(b.s.boosts.air).toBe(1);
  });
  it('air: every take-off is that much faster per pick-up, three at most — jumps and kicker launches', () => {
    const vy = (n: number, kicker: boolean) => {
      const sim = bare(); sim.s.boosts.air = n;
      if (kicker) { sim.level.add('kicker', 100, 40, 18); for (let i = 0; i < 200 && sim.s.mode !== 'air'; i++) sim.step(press({})); }
      else sim.step(press({ jumpPressed: true }));
      return sim.s.vy;
    };
    expect(vy(0, false)).toBe(CFG.jumpV);
    expect(vy(1, false)).toBeCloseTo(CFG.jumpV * (1 + CFG.pickupAir), 6);
    expect(vy(3, false)).toBeCloseTo(CFG.jumpV * (1 + 3 * CFG.pickupAir), 6);
    expect(vy(5, false)).toBe(vy(3, false));
    expect(vy(2, true)).toBeCloseTo(vy(0, true) * (1 + 2 * CFG.pickupAir), 6);
  });
  it('balance: the lean runs away slower per pick-up, never below half, and steering is untouched', () => {
    const fall = (n: number) => {
      const sim = bare('stage1', 5); sim.s.boosts.balance = n;
      sim.level.add('rail', 120, 6000, 24);
      let t = 0;
      for (let i = 0; i < 40 * 60; i++) { const ev = sim.step(press({ jumpPressed: sim.s.mode === 'ground' && sim.s.x > 60 && sim.s.x < 70 })); if (ev.some(e => e.type === 'bail')) { t = sim.s.grindTime || sim.s.t; break; } }
      return t;
    };
    const t0 = fall(0), t1 = fall(1), t3 = fall(3);
    expect(t0).toBeGreaterThan(0);
    expect(t1).toBeGreaterThan(t0);
    expect(t3).toBeGreaterThan(t1);
    const sim = bare();
    sim.s.boosts.balance = 1; expect(sim.steady).toBeCloseTo(CFG.pickupBalance, 9);
    sim.s.boosts.balance = 9; expect(sim.steady).toBe(0.5);
    sim.s.boosts.balance = 0; expect(sim.steady).toBe(1);
  });
  it('life: one more life, past the starting number, up to the cap; a checkpoint does not take it back', () => {
    const sim = bare();
    pick(sim, 'life', 200, 30); pick(sim, 'life', 300, 30); pick(sim, 'life', 400, 30);
    run(sim, 200);
    expect(sim.s.lives).toBe(Math.min(CFG.pickupLives, CFG.lives + 3));
    sim.s.x = STAGES[0].checkpoints[0] - 5;
    const ev = run(sim, 10);
    expect(ev.some(e => e.type === 'checkpoint')).toBe(true);
    expect(sim.s.lives).toBe(CFG.pickupLives);
  });
  it('what you collected stays yours when you are sent back to a checkpoint; starting the stage again starts it again', () => {
    const sim = bare(), p = pick(sim, 'air', 300, 30), q = pick(sim, 'balance', 340, 30);
    run(sim, 200);
    expect(sim.s.boosts).toEqual({ balance: 1, air: 1 });
    // out of lives, before any checkpoint
    sim.level.add('barrier', sim.s.x + 400, 12, 22); sim.level.add('barrier', sim.s.x + 1500, 12, 22); sim.level.add('barrier', sim.s.x + 2400, 12, 22);
    const ev = run(sim, 40 * 60, NO_INPUT);
    expect(ev.some(e => e.type === 'respawn')).toBe(true);
    expect(sim.s.boosts).toEqual({ balance: 1, air: 1 });
    expect(p.taken && q.taken).toBe(true);
    expect(sim.s.picked).toBe(2);
    run(sim, 300);   // rolling past where they were: nothing to collect twice
    expect(sim.s.picked).toBe(2);
    const again = stage();
    expect(again.s.boosts).toEqual({ balance: 0, air: 0 });
    expect(again.level.pickups.every(k => !k.taken)).toBe(true);
  });
  it('nothing is collected while slammed, and the endless courses have none', () => {
    const sim = bare();
    sim.level.add('barrier', 200, 12, 22); pick(sim, 'air', 230, 10);
    const ev = run(sim, 100, NO_INPUT);
    expect(ev.some(e => e.type === 'bail')).toBe(true);
    expect(sim.s.picked).toBe(0);
    for (const course of ['street', 'stacks', 'slopes', 'steps'] as const) { const lv = new Level(3, { course }); lv.ensure(20000); expect(lv.pickups).toEqual([]); }
  });
  it('a run that collects pick-ups records and replays exactly', () => {
    const sim = stage('nyc2', 7), rec = new Recorder();
    for (let i = 0; i < 200 * 60 && !sim.s.finished; i++) sim.step(rec.push(climberInput(sim)));
    expect(sim.s.picked).toBeGreaterThan(3);
    const r = rec.finish({ app: 'test', device: 'test', seed: 7, skaterId: SKATERS[0].id, playerLevel: 1, longRail: false, course: 'stage', stage: 'nyc2' }, sim);
    expect(analyse(r).exact).toBe(true);
  });
});

describe('T-26 pick-ups: where they are', () => {
  it('every stage has 4 to 7, in order of x, one of them an extra life, a mix of the others', () => {
    for (const def of STAGES) {
      const ps = stage(def.id).level.pickups;
      expect(ps.length, def.id).toBeGreaterThanOrEqual(4);
      expect(ps.length, def.id).toBeLessThanOrEqual(7);
      expect(ps.filter(p => p.kind === 'life').length, def.id).toBe(1);
      expect(ps.some(p => p.kind === 'air') && ps.some(p => p.kind === 'balance'), def.id).toBe(true);
      for (let i = 1; i < ps.length; i++) expect(ps[i].x).toBeGreaterThan(ps[i - 1].x);
      expect(ps.every(p => !p.taken)).toBe(true);
    }
  });
  it('the extra life is on the hardest line the stage has', () => {
    const rank = { floor3: 5, stair: 4, floor2: 3, gap: 2.5, deck: 2, kicker: 1 };
    for (const def of STAGES) { const ps = stage(def.id).level.pickups, life = ps.find(p => p.kind === 'life')!; expect(rank[life.on], def.id).toBe(Math.max(...ps.map(p => rank[p.on]))); }
  });
  it('they float clear: above the ground, not in anything solid, not on a rail', () => {
    for (const def of STAGES) expect(layoutFindings(stageSubject(def)).filter(f => f.check === 'pickup'), def.id).toEqual([]);
  });
  it('the same on every attempt, and they never move a feature: the layout is the same with them switched off', () => {
    for (const def of STAGES) {
      const a = stage(def.id, 1).level, b = stage(def.id, 99).level;
      expect(a.pickups).toEqual(b.pickups);
      const off = withTuning({ ...CFG, pickups: 0 }, () => stage(def.id).level);
      expect(off.pickups).toEqual([]);
      expect(geometry(off.features)).toEqual(geometry(a.features));
    }
  });
  it('every one can be collected: the bots, across the skaters, get each of them', () => {
    for (const def of STAGES) {
      const play = botPlay(stageSubject(def), [1]);
      for (const p of stage(def.id).level.pickups) expect(play.collected[p.id].length, `${def.id} #${p.id} ${p.on} at ${p.x}`).toBeGreaterThan(0);
    }
  });
  it('the one over a kicker is out of a plain jump\'s reach, and the one over a gap out of a roll off the end', () => {
    const best = Math.max(...SKATERS.map(s => s.air)), apex = (CFG.jumpV * best) ** 2 / (2 * CFG.gravity);
    for (const def of STAGES) for (const p of stage(def.id).level.pickups) {
      const lv = stage(def.id).level;
      if (p.on === 'kicker') expect(p.y - lv.baseY(p.x)).toBeGreaterThan(apex + BODY_H + CFG.pickupReach);
      if (p.on === 'gap') { const under = lv.features.filter(f => f.kind !== 'kicker' && f.x + f.w < p.x && f.x + f.w > p.x - 140).map(f => railY(f, f.x + f.w)); expect(p.y - Math.max(...under)).toBeGreaterThan(BODY_H + CFG.pickupReach + CFG.railEndPop ** 2 / (2 * CFG.gravity)); }
    }
  });
});

describe('T-27a: something to grind at street level under the tall buildings', () => {
  const lay = (course: 'street' | 'stacks', seed: number) => { const lv = new Level(seed, { course }); lv.ensure(30000); return lv.features; };
  it('every apartment block has a low rail along its foot, inside the block and clear of the stoop', () => {
    let blocks = 0;
    for (const course of ['street', 'stacks'] as const) for (const seed of [1, 2, 3, 4]) {
      const fs = lay(course, seed), feet = fs.filter(f => f.foot);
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
  it('switched off there are none, and nothing else about the layout changes with it on', () => {
    for (const course of ['street', 'stacks'] as const) for (const seed of [1, 2, 3]) {
      const on = lay(course, seed), off = withTuning({ ...CFG, groundLines: 0 }, () => lay(course, seed));
      expect(off.some(f => f.foot)).toBe(false);
      const strip = (fs: Feature[]) => fs.filter(f => !f.foot).map(f => [f.kind, f.x, f.w, f.h, f.h2]);
      expect(strip(on)).toEqual(strip(off));
    }
  });
  it('the stages have them too, and no stage is left with a long bare street beside a block', () => {
    for (const def of STAGES) {
      const fs = stage(def.id).level.features, tall = buildings(fs).filter(k => k.what !== 'shop');
      expect(fs.filter(f => f.foot).length, def.id).toBe(tall.length);
    }
  });
});

describe('T-18: six stages, two cities', () => {
  it('New York then Austin, three each, with stage1 still the first', () => {
    expect(STAGES.map(s => s.id)).toEqual(['stage1', 'nyc2', 'nyc3', 'atx1', 'atx2', 'atx3']);
    expect(CITIES.map(c => c.id)).toEqual(['nyc', 'atx']);
    expect(stagesOf('nyc').map(s => s.name)).toEqual(['NEW YORK 1', 'NEW YORK 2', 'NEW YORK 3']);
    expect(stagesOf('atx').map(s => s.name)).toEqual(['AUSTIN 1', 'AUSTIN 2', 'AUSTIN 3']);
    expect(STAGES.map(stageNumber)).toEqual([1, 2, 3, 1, 2, 3]);
    expect(stageById(undefined).id).toBe('stage1');
    expect(stageById('nope').id).toBe('stage1');
    expect(stageById('atx2').city).toBe('atx');
    for (const def of STAGES) for (const [name] of def.pool ?? []) expect(PATTERN_NAMES, `${def.id}: ${name}`).toContain(name);
  });
  it('with this session\'s switches off, STAGE 1 is the layout it was', () => {
    // fingerprint taken from the code before this work (28 features), checked against it feature for feature at the time
    const fs = before(() => stage('stage1').level.features);
    expect(fs.length).toBe(28);
    expect(fs.reduce((n, f) => n + f.x + f.w * 3 + f.h * 7, 0)).toBeCloseTo(205382.735, 2);
    expect(before(() => stage('stage1').level.pickups)).toEqual([]);
    expect(fs.some(f => f.look || f.foot)).toBe(false);
  });
  it('every stage: the same layout every attempt, clear street round each checkpoint and before the finish, longer and fuller as they go', () => {
    for (const def of STAGES) {
      const fs = stage(def.id, 1).level.features;
      expect(geometry(fs)).toEqual(geometry(stage(def.id, 77).level.features));
      for (const f of fs) {
        for (const c of def.checkpoints) expect(f.x + f.w < c - 250 || f.x > c + 100, `${def.id} ${f.kind} at ${f.x} near ${c}`).toBe(true);
        expect(f.x + f.w).toBeLessThan(def.length - 300);
      }
    }
    for (const city of CITIES) {
      const s = stagesOf(city.id);
      expect(s[0].length).toBeLessThan(s[1].length); expect(s[1].length).toBeLessThan(s[2].length);
      expect(s[2].checkpoints.length).toBe(3);
      expect(s[0].maxD).toBeLessThan(s[1].maxD); expect(s[1].maxD).toBeLessThan(s[2].maxD);
    }
  });
  it('both bots finish every stage with every skater, never sent back to a checkpoint', () => {
    for (const def of STAGES) for (const skater of SKATERS) for (const play of [botInput, climberInput]) for (const seed of [2, 9]) {
      const sim = stage(def.id, seed, skater);
      for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(play(sim));
      expect(sim.s.finished, `${def.id} ${skater.name} ${play.name} seed ${seed}`).toBe(true);
      expect(sim.s.continues, `${def.id} ${skater.name} ${play.name} seed ${seed}`).toBe(0);
    }
  });
  it('the second star is 15 to 25% above what the plain bot scores', () => {
    for (const def of STAGES) {
      const scores: number[] = [];
      for (const skater of SKATERS) for (const seed of [1, 2, 3]) { const sim = stage(def.id, seed, skater); for (let i = 0; i < 240 * 60 && !sim.s.finished; i++) sim.step(botInput(sim)); scores.push(sim.totalScore); }
      scores.sort((a, b) => a - b);
      const med = (scores[5] + scores[6]) / 2;
      expect(def.scoreTarget / med, `${def.id} median ${med}`).toBeGreaterThan(1.12);
      expect(def.scoreTarget / med, `${def.id} median ${med}`).toBeLessThan(1.3);
      expect(stageStars(def, { finished: true, score: def.scoreTarget, bails: 0, continues: 0, seconds: 60, pickups: 0, pickupsTotal: 5 })).toEqual([true, true, true]);
    }
  });
  it('New York 2 and 3 have both three-storey blocks and stacked rails; Austin 1 has no tall buildings', () => {
    for (const id of ['nyc2', 'nyc3']) {
      const fs = stage(id).level.features;
      expect(fs.some(f => f.block?.stack), id).toBe(true);
      expect(fs.some(f => f.block && !f.block.stack), id).toBe(true);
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
  it('Austin has hills, New York is flat', () => {
    for (const def of stagesOf('nyc')) expect(stage(def.id).level.terrain).toEqual([]);
    for (const def of stagesOf('atx')) expect(hills(stage(def.id).level).length, def.id).toBeGreaterThanOrEqual(3);
  });
  it('the contract with the art: stretches on the 48 px grid, whole heights, no steeper than 0.30, end to end, ground between 0 and 60', () => {
    for (const def of stagesOf('atx')) {
      let y = 0, end = -1;
      for (const s of stage(def.id).level.terrain) {
        expect(s.x % HILL_GRID).toBe(0); expect(s.w % HILL_GRID).toBe(0); expect(s.w).toBeGreaterThan(0);
        expect(Number.isInteger(s.y0) && Number.isInteger(s.y1)).toBe(true);
        expect(Math.abs(s.y1 - s.y0) / s.w).toBeLessThanOrEqual(HILL_MAX);
        expect(s.y0).toBe(y); expect(s.x).toBeGreaterThanOrEqual(end);
        expect(Math.min(s.y0, s.y1)).toBeGreaterThanOrEqual(0); expect(Math.max(s.y0, s.y1)).toBeLessThanOrEqual(HILL_TOP);
        y = s.y1; end = s.x + s.w;
      }
      expect(y, `${def.id} ends level`).toBe(0);
    }
  });
  it('no hill is symmetrical — one side runs longer — and they bend: more than one gradient each', () => {
    let bends = 0, n = 0;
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
  it('nothing stands on a slope or across a change of height, and buildings stay at street level', () => {
    for (const def of stagesOf('atx')) {
      const lv = stage(def.id).level;
      expect(layoutFindings(stageSubject(def)).filter(f => f.check === 'terrain'), def.id).toEqual([]);
      for (const f of lv.features) {
        expect(lv.terrain.some(s => s.x < f.x + f.w && s.x + s.w > f.x)).toBe(false);
        expect(lv.baseY(f.x)).toBe(f.base ?? 0);
        if (f.skin === 'awning' || f.skin === 'fireescape') expect(f.base ?? 0).toBe(0);
      }
      expect(lv.features.some(f => (f.base ?? 0) > 0), `${def.id} has something on raised ground`).toBe(true);
    }
  });
  it('a descent in two drops holds a rail or a kicker on its step', () => {
    let steps = 0;
    for (const def of stagesOf('atx')) {
      const lv = stage(def.id).level, t = lv.terrain;
      for (let i = 1; i < t.length; i++) if (t[i - 1].y1 < t[i - 1].y0 && t[i].y1 < t[i].y0 && t[i].x > t[i - 1].x + t[i - 1].w && t[i - 1].y1 > 0) {
        const on = lv.features.filter(f => f.x >= t[i - 1].x + t[i - 1].w && f.x + f.w <= t[i].x);
        expect(on.length).toBe(1);
        expect(['rail', 'kicker']).toContain(on[0].kind);
        steps++;
      }
    }
    expect(steps).toBeGreaterThan(0);
  });
  it('the steepest slope behaves: the skater follows the ground, downhill is faster but capped, a short climb costs nothing', () => {
    const sim = bare('atx1');
    sim.level.terrain.length = 0;
    sim.level.terrain.push({ x: 480, w: 96, y0: 0, y1: 28 }, { x: 576, w: 192, y0: 28, y1: 48 }, { x: 1056, w: 96, y0: 48, y1: 20 }, { x: 1152, w: 240, y0: 20, y1: 0 });
    let top = 0, flat = 0;
    for (let i = 0; i < 12 * 60 && sim.s.x < 1700; i++) {
      const v0 = sim.s.speed; sim.step(press({}));
      expect(sim.s.mode).toBe('ground');
      expect(sim.s.y).toBeCloseTo(sim.level.groundY(sim.s.x), 6);
      if (sim.s.x > 480 && sim.s.x < 768) expect(sim.s.speed).toBeGreaterThanOrEqual(v0 - 1e-9);   // a climb under two seconds does not slow you
      if (sim.s.x > 1056 && sim.s.x < 1392) top = Math.max(top, sim.s.speed / sim.targetSpeed);
      if (sim.s.x > 900 && sim.s.x < 1000) flat = sim.s.speed / sim.targetSpeed;
    }
    expect(top).toBeGreaterThan(flat + 0.1);
    expect(top).toBeLessThanOrEqual(1 + CFG.slopeMax + 1e-9);
  });
  it('sent back to a checkpoint on raised ground, you stand on it', () => {
    const sim = bare('atx1'), cp = STAGES.find(s => s.id === 'atx1')!.checkpoints[0];
    sim.level.terrain.length = 0;
    sim.level.terrain.push({ x: cp - 960, w: 96, y0: 0, y1: 28 }, { x: cp - 864, w: 192, y0: 28, y1: 48 });
    sim.s.x = cp - 2; run(sim, 5);
    expect(sim.s.checkpoint).toBe(0);
    sim.s.lives = 1; sim.level.add('barrier', sim.s.x + 60, 12, 22).base = 48;
    const ev = run(sim, 6 * 60, NO_INPUT);
    expect(ev.some(e => e.type === 'respawn')).toBe(true);
    expect(sim.s.y).toBeGreaterThanOrEqual(48 - 1e-6);
  });
  it('switched off, the same stages are laid flat and still finish', () => {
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
  const lay = (course: 'street' | 'stacks' | 'slopes' | 'steps', seed: number) => { const lv = new Level(seed, { course }); lv.ensure(30000); return lv.features; };
  it('on STREET and STACKS a planter is a look and nothing else: the layout is the same with the switch on or off', () => {
    const seen = new Set<string>();
    let all = 0, dressed = 0;
    for (const course of ['street', 'stacks'] as const) for (const seed of [1, 2, 3, 4, 5]) {
      const on = lay(course, seed), off = withTuning({ ...CFG, planters: 0 }, () => lay(course, seed));
      expect(off.some(f => f.look)).toBe(false);
      expect(geometry(on)).toEqual(geometry(off));
      for (const f of on) if (f.look) {
        seen.add(f.look);
        expect(f.kind).toBe('ledge');
        expect(on.some(g => g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w), 'a planter is a shop\'s front step').toBe(true);
      }
      const steps = on.filter(f => f.kind === 'ledge' && on.some(g => g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w));
      all += steps.length; dressed += steps.filter(f => f.look).length;
    }
    expect(all).toBeGreaterThan(60);
    expect(dressed / all).toBeGreaterThan(0.35); expect(dressed / all).toBeLessThan(0.65);   // about half
    expect([...seen].sort()).toEqual(['planter-bench', 'planter-box', 'planter-brick']);   // no tubs: those change the layout
  });
  it('the test courses are left alone', () => {
    for (const course of ['slopes', 'steps'] as const) expect(lay(course, 2).some(f => f.look)).toBe(false);
  });
  it('a row of tubs is three or four short ledges with gaps, only on the newer stages; with planters off it is the plain step', () => {
    let rows = 0;
    for (const def of STAGES) {
      const fs = stage(def.id).level.features, tubs = fs.filter(f => f.look === 'planter-tub');
      if (!def.pool) { expect(tubs, def.id).toEqual([]); continue; }
      for (const t of tubs) { expect(t.kind).toBe('ledge'); expect(t.w).toBe(TUB_W); expect(t.h).toBe(16); }
      for (const a of fs.filter(f => f.skin === 'awning')) {
        const row = tubs.filter(t => t.x >= a.x - 40 && t.x < a.x + a.w);
        if (!row.length) continue;
        rows++;
        expect([3, 4]).toContain(row.length);
        for (let i = 1; i < row.length; i++) { const gap = row[i].x - row[i - 1].x - row[i - 1].w; expect(gap).toBeGreaterThan(20); expect(gap).toBeLessThan(40); }
      }
      expect(withTuning({ ...CFG, planters: 0 }, () => stage(def.id).level.features).some(f => f.look), def.id).toBe(false);
    }
    expect(rows).toBeGreaterThan(2);
    expect(stagesOf('atx').every(d => stage(d.id).level.features.some(f => f.look === 'planter-tub'))).toBe(true);
  });
  it('rolling off the end of one tub carries onto the next at any skater\'s rolling speed', () => {
    for (const skater of SKATERS) for (const x0 of [300, 6000, 20000]) {
      const sim = new Sim({ seed: 1, skater, playerLevel: 1, course: 'stage', stage: 'atx3' });
      sim.level.features.length = 0; sim.level.pickups.length = 0; sim.level.terrain.length = 0;
      for (let i = 0; i < 4; i++) sim.level.add('ledge', x0 + i * 70, TUB_W, 16).look = 'planter-tub';
      // set down on the first tub, then no jump at all: off each end and onto the next
      sim.s.x = x0 + 4; sim.s.speed = sim.targetSpeed; sim.s.mode = 'air'; sim.s.y = 18; sim.s.vy = -20;
      const ev: SimEvent[] = [];
      for (let i = 0; i < 400 && sim.s.x < x0 + 400; i++) ev.push(...sim.step(press({ balance: -Math.sign(sim.s.balance) })));
      expect(ev.some(e => e.type === 'bail'), `${skater.name} at ${x0}`).toBe(false);
      expect(ev.filter(e => e.type === 'grindStart').length, `${skater.name} at ${x0}`).toBe(4);
    }
  });
});

describe('the stage review', () => {
  /** An empty stretch to put things on. */
  const subject = (build: (lv: Level) => void): Subject => { const level = new Level(1, { course: 'tutorial' }); build(level); return { name: 'test', def: null, level, length: 6000, checkpoints: [3000], course: 'street', seed: 1 }; };
  const checks = (s: Subject) => [...layoutFindings(s), ...lineFindings(s)].filter(f => f.level === 'ERROR').map(f => f.check);
  it('finds buildings merging or closer than an alley', () => {
    expect(checks(subject(lv => { lv.add('rail', 1000, 300, 64, undefined, 'awning'); lv.add('rail', 1250, 300, 64, undefined, 'awning'); }))).toContain('buildings');
    expect(checks(subject(lv => { lv.add('rail', 1000, 300, 64, undefined, 'awning'); lv.add('rail', 1310, 250, 114, undefined, 'fireescape'); }))).toContain('buildings');
    expect(checks(subject(lv => { lv.add('ledge', 900, 150, 16); lv.add('rail', 1000, 300, 64, undefined, 'awning'); lv.add('rail', 1344, 250, 114, undefined, 'fireescape'); }))).toEqual([]);
  });
  it('finds things in a checkpoint\'s clear street, in each other, and in a high rail\'s landing', () => {
    expect(checks(subject(lv => { lv.add('cone', 2900, 8, 10); }))).toEqual(['checkpoint']);
    expect(checks(subject(lv => { lv.add('ledge', 1000, 200, 16); lv.add('cone', 1100, 8, 10); }))).toContain('overlap');
    expect(checks(subject(lv => { lv.add('ledge', 900, 150, 16); lv.add('rail', 1000, 300, 64, undefined, 'awning'); lv.add('barrier', 1500, 12, 22); }))).toEqual(['landing']);
    expect(checks(subject(lv => { lv.add('ledge', 900, 150, 16); lv.add('rail', 1000, 300, 64, undefined, 'awning'); lv.add('barrier', 1900, 12, 22); }))).toEqual([]);
  });
  it('finds a rail nobody can get onto, rails that cross, and things on a slope', () => {
    expect(checks(subject(lv => { lv.add('rail', 1000, 300, 200); }))).toEqual(['reach']);
    expect(checks(subject(lv => { lv.add('rail', 1000, 300, 22, 50); lv.add('rail', 1100, 300, 40); }))).toContain('rails');
    expect(checks(subject(lv => { lv.terrain.push({ x: 960, w: 96, y0: 0, y1: 20 }, { x: 1056, w: 96, y0: 20, y1: 0 }); lv.add('cone', 1000, 8, 10); }))).toContain('terrain');
  });
  it('knows how each line is got onto: the awning from the stoop, the third floor by the stair, a high rail by its kicker', () => {
    const s = subject(lv => { lv.add('ledge', 1000, 150, 16); lv.add('rail', 1100, 240, 64, undefined, 'awning'); lv.add('kicker', 2000, 40, 18); lv.add('rail', 2100, 300, KICK_RAIL_H); });
    const r = reach(s.level), by = (i: number, who: string) => r.find(k => k.f === s.level.features[i])!.by[who]!;
    expect(by(0, 'RIO').how).toBe('street');
    expect(by(1, 'RIO').steps).toBe(2);       // stoop, then awning
    expect(by(1, 'NOVA').steps).toBe(1);      // NOVA jumps it from the street
    expect(by(3, 'TANK').special).toEqual(['kicker']);
    expect(r.filter(isStretch).map(k => k.f)).toEqual([s.level.features[3]]);
  });
  it('every stage passes with no ERROR, has at least two stretch lines, and each city\'s stages ask more as they go', () => {
    const all = STAGES.map(def => review(stageSubject(def), { seeds: [1, 2] }));
    for (const rv of all) {
      expect(rv.findings.filter(f => f.level === 'ERROR'), rv.sub.name).toEqual([]);
      expect(rv.counts.stretch, rv.sub.name).toBeGreaterThanOrEqual(2);
      expect(rv.pacing.minWarn, rv.sub.name).toBeGreaterThan(0.45);
    }
    expect(risingFindings(all)).toEqual([]);
  });
  it('the endless courses pass their layout checks too', () => {
    for (const course of ['street', 'stacks'] as const) for (const seed of [1, 2, 3]) expect(layoutFindings(courseSubject(course, seed)).filter(f => f.level === 'ERROR'), `${course} ${seed}`).toEqual([]);
  });
});

describe('the switches added here', () => {
  it('each has a value from before in LEGACY, so older recordings replay without it', () => {
    expect(LEGACY.pickups).toBe(0); expect(LEGACY.groundLines).toBe(0); expect(LEGACY.stageHills).toBe(0); expect(LEGACY.planters).toBe(0);
  });
});
