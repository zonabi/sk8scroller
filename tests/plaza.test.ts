import { describe, expect, it } from 'vitest';
import { NO_INPUT, Sim, type Input, type SimEvent } from '../src/core/sim';
import { botInput, climberInput } from '../src/core/bot';
import { Recorder, analyse } from '../src/core/replay';
import { SKATERS } from '../src/core/skaters';
import { CFG, DEFAULTS, KNOBS, TRIAL_OFF, tuningOf } from '../src/core/config';
import { STAGES } from '../src/core/stage';
import {
  HILL_GRID,
  HILL_MAX,
  HILL_TOP,
  Level,
  LIGHTS_H,
  PLAZA_H,
  isStreetLine,
  PLAZA_SPAN,
  PLAZA_START,
  STAIR_LEAD,
  STAIR_RAIL_H,
  STAIR_RUN,
  STAIR_STEPS,
  isObstacle,
  plazaLap,
  railY,
  type Slope,
} from '../src/core/level';

/** T-41: the plaza and the stair, on the PLAZA test course. */
const plaza = (over: Partial<typeof CFG> = {}, skater = SKATERS[0], seed = 1) =>
  new Sim({ seed, skater, playerLevel: 1, course: 'plaza', cfg: tuningOf(over) });
const hold: Input = { ...NO_INPUT, jumpHeld: true };
/** Put the skater down rolling on the plaza `back` px before the course's n-th stair (0: handrail · 1: none · 2: handrail and a cone). */
const before = (sim: Sim, n: number, back: number): Slope => {
  sim.level.ensure(PLAZA_START + 3 * PLAZA_SPAN);
  const st = sim.level.terrain.filter(s => s.stair)[n];
  sim.s.x = st.x - back;
  sim.s.y = sim.level.groundY(sim.s.x);
  sim.s.speed = sim.targetSpeed;
  return st;
};
const play = (sim: Sim, steps: number, input: (i: number) => Input = () => hold): SimEvent[] => {
  const all: SimEvent[] = [];
  for (let i = 0; i < steps; i++) all.push(...sim.step(input(i)));
  return all;
};
const stairsOf = (lv: Level) => lv.terrain.filter(s => s.stair);

describe('the ground of a stair', () => {
  it('goes down in level treads, the first at the plaza`s height; it is no slope; "on the stair" starts past that first tread', () => {
    const lv = plaza().level;
    lv.ensure(PLAZA_START + 2 * PLAZA_SPAN - 1);
    const st = stairsOf(lv)[0],
      tread = STAIR_RUN / STAIR_STEPS,
      riser = PLAZA_H / STAIR_STEPS;
    expect([st.w, st.y0, st.y1, st.stair]).toEqual([STAIR_RUN, PLAZA_H, 0, STAIR_STEPS]);
    expect(lv.baseY(st.x - 1)).toBe(PLAZA_H);
    for (let i = 0; i < STAIR_STEPS; i++) {
      expect(lv.baseY(st.x + i * tread)).toBe(PLAZA_H - i * riser);
      expect(lv.baseY(st.x + (i + 1) * tread - 0.01)).toBe(PLAZA_H - i * riser);
      expect(lv.slopeAt(st.x + i * tread + 1)).toBe(0);
    }
    expect(lv.baseY(st.x + st.w)).toBe(0);
    expect(lv.onStair(st.x - 1)).toBe(false);
    expect(lv.onStair(st.x + tread - 0.01)).toBe(false);
    expect(lv.onStair(st.x + tread)).toBe(true);
    expect(lv.onStair(st.x + st.w - 0.01)).toBe(true);
    expect(lv.onStair(st.x + st.w)).toBe(false);
    expect(lv.stairAhead(st.x + st.w - 1)).toBe(st);
    expect(lv.stairAhead(st.x + st.w)).toBe(stairsOf(lv)[1]);
    // treads and risers are whole art pixels (× 4/3), so the picture's steps and the rule's are the same steps
    expect((tread * 4) / 3).toBe(16);
    expect((riser * 4) / 3).toBe(8);
  });
  it('only the stages that ask for plazas have a stair (T-41c: Barcelona 2 and 3), and no other course does, so the rule and the bots` stair jump act nowhere else', () => {
    for (const course of ['street', 'stacks', 'slopes', 'steps'] as const) {
      const lv = new Level(3, { course });
      lv.ensure(30000);
      expect(lv.terrain.some(s => s.stair)).toBe(false);
      expect(lv.stairAhead(0)).toBe(null);
    }
    for (const def of STAGES) {
      const lv = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: def.id }).level;
      expect(
        lv.terrain.some(s => s.stair),
        def.id,
      ).toBe(def.plazas !== undefined);
      expect(
        lv.terrain.some(s => s.plaza),
        def.id,
      ).toBe(def.plazas !== undefined);
    }
    expect(STAGES.filter(d => d.plazas !== undefined).map(d => d.id)).toEqual(['bcn2', 'bcn3']);
  });
  it('a plaza on a stage (T-41c): PLAZA_H up by a ramp marked as its own, level, and down by a stair to the street — some with a handrail, some bare', () => {
    for (const id of ['bcn2', 'bcn3']) {
      const lv = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: id }).level,
        stairs = lv.terrain.filter(s => s.stair);
      expect(stairs.length, id).toBeGreaterThanOrEqual(3);
      const railed = stairs.filter(s => lv.features.some(f => f.kind === 'rail' && f.x === s.x && f.w === s.w && f.h2 !== undefined));
      expect(railed.length, id).toBeGreaterThan(0);
      expect(railed.length, id).toBeLessThan(stairs.length);
      for (const s of stairs) {
        expect([s.y0, s.y1, s.w, s.plaza], `${id} ${s.x}`).toEqual([PLAZA_H, 0, STAIR_RUN, true]);
        // the ramp that climbed to it is the plaza's own too, and nothing but level ground lies between them
        const i = lv.terrain.indexOf(s);
        expect(lv.terrain[i - 1].plaza, `${id} ${s.x}`).toBe(true);
        expect(lv.terrain[i - 1].y1, `${id} ${s.x}`).toBe(PLAZA_H);
      }
      // a hill's slopes are never marked: they stay sheared street
      for (const s of lv.terrain) if (!s.plaza) expect(s.stair, `${id} ${s.x}`).toBe(undefined);
    }
  });
});

describe('T-41e: a string of lights is a rail you grind', () => {
  it('every plaza of a stage opens with one: a level rail LIGHTS_H up on the plaza, on the street`s line, between its ramp and its stair', () => {
    for (const def of STAGES) {
      const lv = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: def.id }).level,
        lights = lv.features.filter(f => f.skin === 'lights'),
        stairs = lv.terrain.filter(t => t.stair);
      if (def.plazas === undefined) {
        expect(lights.length, def.id).toBe(0);
        continue;
      }
      expect(lights.length, def.id).toBe(stairs.length);
      for (const st of stairs) {
        const i = lv.terrain.indexOf(st),
          top = lv.terrain[i - 1].x + lv.terrain[i - 1].w,
          on = lv.features.filter(f => f.x >= top && f.x < st.x && (f.kind === 'rail' || f.kind === 'ledge')),
          l = lights.find(f => f.x >= top && f.x + f.w <= st.x)!;
        expect(l, `${def.id}: the plaza before the stair at ${st.x}`).toBeDefined();
        expect([l.kind, l.h, l.h2, l.base], `${def.id} ${l.x}`).toEqual(['rail', LIGHTS_H, undefined, PLAZA_H]);
        expect(isStreetLine(l), `${def.id} ${l.x}`).toBe(true);
        expect(on[0], `${def.id}: first on the plaza at ${top}`).toBe(l);
      }
    }
  });
  it('a plain jump from the plaza lands on it, and the bot grinds it', () => {
    expect((CFG.jumpV * CFG.jumpV) / (2 * CFG.gravity)).toBeGreaterThan(LIGHTS_H + 15);
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: 'bcn2' }),
      l = sim.level.features.find(f => f.skin === 'lights')!;
    let ground = false;
    for (let i = 0; i < 60 * 60 && sim.s.x < l.x + l.w + 50; i++) {
      sim.step(botInput(sim));
      if (sim.s.grind === l) ground = true;
    }
    expect(ground).toBe(true);
  });
});

describe('the PLAZA course', () => {
  it('is the same street for every seed: three plazas in a fixed order — handrail, no rail, handrail — round and round', () => {
    const lay = (seed: number) => {
      const lv = new Level(seed, { course: 'plaza' });
      lv.ensure(PLAZA_START + 6 * PLAZA_SPAN - 1);
      return lv;
    };
    const a = lay(1),
      b = lay(977);
    expect(b.features).toEqual(a.features);
    expect(b.terrain).toEqual(a.terrain);
    const stairs = stairsOf(a);
    expect(stairs.length).toBe(6);
    const railed = stairs.map(st => a.features.some(f => f.kind === 'rail' && f.x === st.x && f.w === st.w && f.h2 !== undefined));
    expect(railed).toEqual([true, false, true, true, false, true]);
    // the second lap is the first, three plazas further on
    const lap = 3 * PLAZA_SPAN,
      first = a.terrain.filter(s => s.x < PLAZA_START + lap);
    expect(a.terrain.filter(s => s.x >= PLAZA_START + lap).map(s => ({ ...s, x: s.x - lap }))).toEqual(first);
    // and the view paints the first lap's ground before the run (plazaLap): it must be exactly what the course lays
    expect(plazaLap()).toEqual(first);
    // a lap is a whole number of wall tiles (1920 art px) and street tiles (256), so each shape meets the same art every time
    expect(((PLAZA_SPAN * 4) / 3) % 1920).toBe(0);
    expect(((PLAZA_SPAN * 4) / 3) % 256).toBe(0);
  });
  it('keeps the hills` contract for its ramps, and a stair`s own: on the grid, from the plaza`s height to the street', () => {
    const lv = plaza().level;
    lv.ensure(PLAZA_START + 3 * PLAZA_SPAN - 1);
    let y = 0;
    for (const s of lv.terrain) {
      expect(s.x % HILL_GRID).toBe(0);
      expect(s.w % HILL_GRID).toBe(0);
      expect(s.y0).toBe(y);
      expect(Math.max(s.y0, s.y1)).toBeLessThanOrEqual(HILL_TOP);
      if (s.stair) expect([s.y0, s.y1]).toEqual([PLAZA_H, 0]);
      else expect(Math.abs(s.y1 - s.y0) / s.w).toBeLessThanOrEqual(HILL_MAX);
      y = s.y1;
    }
    // every plaza is a few screens long (a screen is 480 world px) and has something of its own to grind
    const ter = lv.terrain;
    stairsOf(lv).forEach(st => {
      const up = ter[ter.indexOf(st) - 1],
        from = up.x + up.w;
      expect(st.x - from).toBeGreaterThanOrEqual(960);
      const on = lv.features.filter(f => f.x >= from && f.x + f.w <= st.x);
      expect(on.length).toBeGreaterThan(0);
      for (const f of on) expect(f.base).toBe(PLAZA_H);
      // nothing stands on a ramp or across a change of height but the stair's own handrail
      for (const f of lv.features)
        for (const s of ter)
          if (f.x < s.x + s.w && f.x + f.w > s.x) expect(s.stair && f.kind === 'rail' && f.x === s.x && f.w === s.w, `#${f.id}`).toBe(true);
    });
  });
  it('a handrail is one line: a level lead-in along the plaza`s edge, then the rail down beside the steps to the foot of the stair', () => {
    const lv = plaza().level,
      st = stairsOf(lv)[0];
    const lead = lv.features.find(f => f.kind === 'rail' && f.x + f.w === st.x)!,
      down = lv.features.find(f => f.kind === 'rail' && f.x === st.x)!;
    expect([lead.x, lead.w, lead.h, lead.base]).toEqual([st.x - STAIR_LEAD, STAIR_LEAD, STAIR_RAIL_H, PLAZA_H]);
    expect([down.w, down.h, down.h2, down.base, down.join]).toEqual([STAIR_RUN, PLAZA_H + STAIR_RAIL_H, STAIR_RAIL_H, undefined, true]);
    expect(lv.joined(lead)).toBe(down);
    expect(railY(lead, st.x)).toBe(railY(down, st.x));
    // the same height above the steps` noses all the way down
    for (let i = 0; i < STAIR_STEPS; i++)
      expect(railY(down, st.x + (i * STAIR_RUN) / STAIR_STEPS) - lv.baseY(st.x + (i * STAIR_RUN) / STAIR_STEPS)).toBe(STAIR_RAIL_H);
  });
  it('nothing with a face to hit stands where anyone can come down from a stair, plus the time to see it (T-37`s rule)', () => {
    const lv = plaza().level;
    lv.ensure(PLAZA_START + 6 * PLAZA_SPAN - 1);
    const v = (CFG.baseSpeed + CFG.maxSpeedBonus) * 1.1,
      fall = (h: number) => CFG.jumpV / CFG.gravity + Math.sqrt((2 * (h + CFG.jumpV ** 2 / (2 * CFG.gravity))) / CFG.gravity);
    for (const st of stairsOf(lv)) {
      const railed = lv.features.some(f => f.kind === 'rail' && f.x === st.x);
      let clear = st.x + STAIR_RUN / STAIR_STEPS + v * (fall(PLAZA_H) + CFG.dropClear);
      if (railed) clear = Math.max(clear, st.x + st.w + v * (fall(STAIR_RAIL_H) + CFG.dropClear));
      expect(clear - st.x).toBeGreaterThan(380);
      for (const f of lv.features)
        if (isObstacle(f) || (f.kind === 'ledge' && f.step !== 'setback'))
          expect(f.x <= st.x || f.x >= clear, `#${f.id} at ${f.x}`).toBe(true);
    }
    // the third plaza's cone is asked for 200 past the stair's foot, inside that street: the rule moves it to the line…
    const third = stairsOf(lv)[2],
      cone = lv.features.find(f => f.kind === 'cone' && f.x > third.x)!;
    expect(cone.x).toBeGreaterThan(third.x + third.w + 350);
    expect(cone.x).toBeLessThan(third.x + third.w + 400);
    // …and with T-37's switch off it stands where it was asked for
    const off = new Level(1, { course: 'plaza', cfg: tuningOf({ dropClear: 0 }) });
    off.ensure(PLAZA_START + 3 * PLAZA_SPAN - 1);
    expect(off.features.find(f => f.kind === 'cone' && f.x > third.x)!.x).toBe(third.x + third.w + 200);
  });
});

describe('down a stair', () => {
  it('rolling down it is a slam (stairSlam on, the default): a life, the combo, as the skates leave the top tread', () => {
    const sim = plaza(),
      st = before(sim, 1, 60);
    sim.s.combo = [{ trickId: 'x', name: 'x', points: 100 }];
    sim.s.comboTimer = 9;
    let at = -1;
    const ev = play(sim, 60, () => {
      if (at < 0 && sim.s.mode === 'bail') at = sim.s.x;
      return hold;
    });
    expect(ev.filter(e => e.type === 'bail')).toEqual([{ type: 'bail', reason: 'stairs' }]);
    expect(sim.s.lives).toBe(CFG.lives - 1);
    expect(sim.s.combo).toEqual([]);
    expect(at).toBeGreaterThanOrEqual(st.x + STAIR_RUN / STAIR_STEPS);
    expect(at).toBeLessThan(st.x + STAIR_RUN / STAIR_STEPS + 6);
    // and you tumble to the street: the slam is one slam, not one a step
    play(sim, 100);
    expect(sim.s.bails).toBe(1);
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.y).toBe(0);
  });
  it('with stairSlam off it is a rough ride: no life lost, the combo gone, speed cut once, and you bump down tread by tread', () => {
    const sim = plaza({ stairSlam: 0 }),
      st = before(sim, 1, 60);
    sim.s.combo = [{ trickId: 'x', name: 'x', points: 100 }];
    sim.s.comboTimer = 9;
    const ys = new Set<number>();
    let cut = 0;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 120; i++) {
      const was = sim.s.speed,
        e = sim.step(hold);
      ev.push(...e);
      if (e.some(x => x.type === 'stairs')) cut = sim.s.speed / was;
      if (sim.s.x >= st.x && sim.s.x < st.x + st.w) ys.add(sim.s.y);
    }
    expect(ev.filter(e => e.type === 'stairs').length).toBe(1);
    expect(ev.some(e => e.type === 'bail' || e.type === 'bank')).toBe(false);
    expect(cut).toBeCloseTo(CFG.stairRough, 1);
    expect(sim.s.lives).toBe(CFG.lives);
    expect(sim.s.score).toBe(0);
    expect(sim.s.combo).toEqual([]);
    expect(ys.size).toBe(STAIR_STEPS); // every tread, none skipped
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.y).toBe(0);
    expect(sim.s.x).toBeGreaterThan(st.x + st.w);
  });
  it('a held jump from the top lands on the street past it, clean, for every skater at starting speed — pressed up to a tread late', () => {
    for (const sk of SKATERS)
      for (const late of [-20, -6, 0, 10]) {
        const sim = plaza({}, sk),
          st = before(sim, 1, 60);
        sim.s.speed = CFG.baseSpeed * sk.speed; // the slowest anyone arrives
        let jumped = false;
        const ev = play(sim, 150, () => {
          const go = !jumped && sim.s.mode === 'ground' && sim.s.x + (sim.s.speed * CFG.dt) / 2 >= st.x + late;
          if (go) jumped = true;
          return { ...hold, jumpPressed: go };
        });
        expect(
          ev.some(e => e.type === 'bail'),
          `${sk.id} ${late}`,
        ).toBe(false);
        expect(ev.filter(e => e.type === 'land').length).toBe(1);
        expect(sim.s.y).toBe(0);
        expect(sim.s.x).toBeGreaterThan(st.x + st.w);
      }
  });
  it('a jump that comes down on the steps is rolling them: a tap at starting speed, or a jump from too far back', () => {
    const tap = plaza(),
      st = before(tap, 1, 20);
    tap.s.speed = CFG.baseSpeed;
    let n = 0;
    const ev = play(tap, 80, () => ({ ...NO_INPUT, jumpPressed: n++ === 0 }));
    expect(ev.filter(e => e.type === 'bail')).toEqual([{ type: 'bail', reason: 'stairs' }]);
    expect(tap.level.onStair(tap.s.x) || tap.s.x > st.x).toBe(true);
    const far = plaza();
    before(far, 1, 110);
    far.s.speed = CFG.baseSpeed;
    n = 0;
    expect(play(far, 80, () => ({ ...hold, jumpPressed: n++ === 0 })).filter(e => e.type === 'bail')).toEqual([
      { type: 'bail', reason: 'stairs' },
    ]);
    // …and with the switch off the same landing is the rough ride
    const soft = plaza({ stairSlam: 0 });
    before(soft, 1, 110);
    soft.s.speed = CFG.baseSpeed;
    n = 0;
    const ev2 = play(soft, 80, () => ({ ...hold, jumpPressed: n++ === 0 }));
    expect(ev2.some(e => e.type === 'bail')).toBe(false);
    expect(ev2.filter(e => e.type === 'stairs').length).toBe(1);
  });
  it('the handrail takes you down clean: one grind from the lead-in to the foot of the stair, then the street', () => {
    for (const slam of [1, 0]) {
      const sim = plaza({ stairSlam: slam }),
        st = before(sim, 0, STAIR_LEAD + 80);
      let jumped = false,
        low = Infinity;
      const ev: SimEvent[] = [];
      for (let i = 0; i < 260; i++) {
        const go = !jumped && sim.s.x >= st.x - STAIR_LEAD - sim.s.speed * 0.3;
        if (go) jumped = true;
        const bal = sim.s.mode === 'grind' ? Math.max(-1, Math.min(1, -(sim.s.balance * 6 + sim.s.balanceVel * 2))) : 0;
        ev.push(...sim.step({ ...hold, jumpPressed: go, balance: bal }));
        if (sim.s.mode === 'grind' && sim.s.x > st.x) low = Math.min(low, sim.s.y);
      }
      expect(ev.filter(e => e.type === 'grindStart').length).toBe(1);
      expect(ev.some(e => e.type === 'bail' || e.type === 'stairs')).toBe(false);
      expect(low).toBeLessThan(STAIR_RAIL_H + 4); // rode it to the bottom
      expect(sim.s.mode).toBe('ground');
      expect(sim.s.y).toBe(0);
      expect(sim.s.x).toBeGreaterThan(st.x + st.w);
      expect(sim.s.score).toBeGreaterThan(0); // the grind banked on the street
    }
  });
  it('stepping off the handrail part way down (↓) puts you on the steps: a slam', () => {
    const sim = plaza(),
      st = before(sim, 0, STAIR_LEAD + 80);
    let jumped = false;
    const ev = play(sim, 260, () => {
      const go = !jumped && sim.s.x >= st.x - STAIR_LEAD - sim.s.speed * 0.3;
      if (go) jumped = true;
      return { ...hold, jumpPressed: go, drop: sim.s.mode === 'grind' && sim.s.x > st.x + 30 };
    });
    expect(ev.filter(e => e.type === 'bail')).toEqual([{ type: 'bail', reason: 'stairs' }]);
  });
  it('still flashing from a slam, the steps do nothing — and do nothing later on that stair either', () => {
    const sim = plaza(),
      st = before(sim, 1, 30);
    sim.s.speed = 40;
    sim.s.invuln = 0.5; // runs out part way down
    const ev = play(sim, 30);
    expect(sim.s.x).toBeLessThan(st.x + st.w);
    play(sim, 300).forEach(e => ev.push(e));
    expect(ev.some(e => e.type === 'bail' && e.reason === 'stairs')).toBe(false);
    expect(sim.s.x).toBeGreaterThan(st.x + st.w);
  });
});

describe('the bots on PLAZA', () => {
  it('both get down every stair — the handrail where there is one, a jump where there is not — for every skater, with either rule', () => {
    for (const slam of [1, 0])
      for (const sk of SKATERS)
        for (const bot of [botInput, climberInput]) {
          const sim = plaza({ stairSlam: slam }, sk, 5);
          let ground = 0,
            railed = 0,
            jumped = 0,
            last = -1;
          for (let i = 0; i < 120 * 60 && sim.s.mode !== 'over'; i++) {
            const ev = sim.step(bot(sim));
            for (const e of ev)
              expect(e.type === 'stairs' || (e.type === 'bail' && e.reason === 'stairs'), `${sk.id} at ${sim.s.x}`).toBe(false);
            const st = sim.level.terrain.find(s => s.stair && sim.s.x >= s.x + 30 && sim.s.x < s.x + s.w);
            if (st && st.x !== last) {
              last = st.x;
              if (sim.s.mode === 'grind') railed++;
              else if (sim.s.mode === 'air') jumped++;
              else ground++;
            }
          }
          expect(sim.s.mode).not.toBe('over');
          expect(ground).toBe(0);
          expect(railed).toBeGreaterThan(3);
          expect(jumped).toBeGreaterThan(1);
          expect(jumped * 2).toBeLessThanOrEqual(railed + 2); // one stair in three has no rail
        }
  });
  it('a run records and replays exactly', () => {
    const sim = plaza({}, SKATERS[2], 9),
      rec = new Recorder();
    for (let i = 0; i < 60 * 60; i++) sim.step(rec.push({ ...climberInput(sim) }));
    const out = rec.finish(
      { app: 'test', device: 'bot', seed: 9, skaterId: SKATERS[2].id, playerLevel: 1, longRail: false, course: 'plaza' },
      sim,
    );
    expect(analyse({ ...out, cfg: { ...tuningOf() } }).exact).toBe(true);
  });
});

describe('the switch', () => {
  it('is in the panel, is on by default, and a recording that predates it replays with it on', () => {
    expect(DEFAULTS.stairSlam).toBe(1);
    expect(TRIAL_OFF.stairSlam).toBe(1);
    expect(KNOBS.some(k => k.key === 'stairSlam' && k.kind === 'toggle')).toBe(true);
    expect(KNOBS.some(k => k.key === 'stairRough')).toBe(true);
  });
});
