import { describe, expect, it } from 'vitest';
import { Sim, comboValue, NO_INPUT, type Input } from '../src/core/sim';
import { botInput, climberInput, runBot } from '../src/core/bot';
import { Recorder, analyse, inputsOf, report } from '../src/core/replay';
import { SKATERS } from '../src/core/skaters';
import { MAX_LEVEL, legacyLevelForXp, levelForXp, xpForLevel, xpFromRun } from '../src/core/progression';
import { trickForSlot } from '../src/core/tricks';
import { LESSONS, Tutorial, type TutorialEvent } from '../src/core/tutorial';
import { CFG, withTuning } from '../src/core/config';
import { STAGES, stageStars } from '../src/core/stage';
import { AWNING_H, BLOCK_EDGE, FLOOR2_H, FLOOR3_H, SLOPE_RISE, SLOPE_RUN, railY } from '../src/core/level';

const mk = (seed = 1, playerLevel = 1) => {
  const sim = new Sim({ seed, skater: SKATERS[0], playerLevel });
  sim.level.features.length = 0; // tests place their own features
  return sim;
};
const press = (p: Partial<Input>): Input => ({ ...NO_INPUT, jumpHeld: true, ...p });
const run = (sim: Sim, steps: number, input: Input = press({})) => { for (let i = 0; i < steps; i++) sim.step(input); };

describe('sim', () => {
  it('is deterministic for a seed', () => {
    const a = new Sim({ seed: 42, skater: SKATERS[0], playerLevel: 3 });
    const b = new Sim({ seed: 42, skater: SKATERS[0], playerLevel: 3 });
    runBot(a, 60); runBot(b, 60);
    expect(a.s).toEqual(b.s);
  });

  it('jumps and lands', () => {
    const sim = mk();
    sim.step(press({ jumpPressed: true }));
    expect(sim.s.mode).toBe('air');
    run(sim, 120);
    expect(sim.s.mode).toBe('ground');
  });

  it('bails on an obstacle and loses a life', () => {
    const sim = mk();
    sim.level.add('barrier', 100, 12, 22);
    run(sim, 60);
    expect(sim.s.lives).toBe(CFG.lives - 1);
  });

  it('locks onto a rail, scores the grind, and banks after landing', () => {
    const sim = mk();
    sim.level.add('rail', 80, 200, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    expect(sim.s.mode).toBe('grind');
    expect(sim.s.combo[0].trickId).toBe('frontside');
    sim.step(press({ trick: 'up' })); // switch-up to soul
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['frontside', 'soul']);
    // hold balance with a simple controller until the rail ends and we land
    while (sim.s.mode === 'grind') sim.step(press({ balance: -(sim.s.balance * 6 + sim.s.balanceVel * 2) }));
    run(sim, 120);
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.score).toBeGreaterThan(300);
    expect(sim.s.combo).toEqual([]);
  });

  it('falls off the rail with no balance input', () => {
    const sim = mk(7);
    sim.level.add('rail', 80, 3000, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    run(sim, 60 * 12);
    expect(sim.s.lives).toBeLessThan(CFG.lives);
  });

  it('bails when landing mid-trick', () => {
    const sim = mk(1, 8);
    sim.step(press({ jumpPressed: true }));
    run(sim, 30); // near the apex, too late for a 0.55s misty
    sim.step(press({ trick: 'right' }));
    run(sim, 60);
    expect(sim.s.lives).toBe(CFG.lives - 1);
  });

  it('combo value multiplies by count and decays repeats', () => {
    const e = (id: string, points: number) => ({ trickId: id, name: id, points });
    expect(comboValue([e('a', 100), e('b', 100)])).toBe(400);
    expect(comboValue([e('a', 100), e('a', 100)])).toBe(Math.round(170 * 2));
  });
});

describe('practice rail', () => {
  it('?rail puts one long rail about 10 seconds in', () => {
    const sim = new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, longRail: true });
    sim.level.ensure(6000);
    const long = sim.level.features.filter(f => f.kind === 'rail' && f.w >= 2000);
    expect(long.length).toBe(1);
    expect(long[0].x / CFG.baseSpeed).toBeGreaterThan(9);
    expect(long[0].x / CFG.baseSpeed).toBeLessThan(13);
  });
});

describe('P-02 rail landings', () => {
  const ontoRail = (playerLevel: number, during: (sim: Sim, framesToRail: number) => Partial<Input>) => {
    const sim = mk(1, playerLevel);
    sim.level.add('rail', 80, 400, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    // dry-run the same jump to learn which frame touches the rail
    const probe = mk(1, playerLevel); probe.level.add('rail', 80, 400, 24);
    while (probe.s.x < 80 - probe.s.speed * 0.3) probe.step(press({}));
    probe.step(press({ jumpPressed: true }));
    let total = 0; while (probe.s.mode === 'air') { probe.step(press({})); total++; }
    for (let i = 0; i < total && sim.s.mode === 'air'; i++) sim.step(press(during(sim, total - i)));
    return sim;
  };
  it('a swipe within 100 ms of the rail picks the stance and drops the air trick', () => {
    const sim = ontoRail(1, (_s, left) => (left === 4 ? { trick: 'up' } : {}));
    expect(sim.s.mode).toBe('grind');
    expect(sim.s.grindTrick).toBe('soul');
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['soul']);
  });
  it('a finished air trick picks the stance', () => {
    const sim = ontoRail(1, (_s, left) => (left === 30 ? { trick: 'up' } : {}));   // mute (0.3 s) finishes in time
    expect(sim.s.mode).toBe('grind');
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['mute', 'soul']);
  });
  it('an unfinished older trick still slams', () => {
    const sim = ontoRail(8, (_s, left) => (left === 15 ? { trick: 'right' } : {}));  // misty needs 0.55 s, has 0.25
    expect(sim.s.mode).toBe('bail');
  });
});

describe('P-03 landing grace', () => {
  const landWith = (msShort: number) => {
    const sim = mk(1, 1);
    sim.step(press({ jumpPressed: true }));
    const probe = mk(1, 1); probe.step(press({ jumpPressed: true }));
    let total = 0; while (probe.s.mode === 'air') { probe.step(press({})); total++; }
    const startAt = total - Math.round((300 - msShort) / (1000 / 60));       // mute takes 300 ms
    for (let i = 0; i < total + 2; i++) sim.step(press(i === startAt ? { trick: 'up' } : {}));
    return sim;
  };
  it('a trick ~80 ms from finished lands clean', () => {
    const sim = landWith(80);
    expect(sim.s.lives).toBe(CFG.lives);
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['mute']);
  });
  it('a trick 200 ms from finished still slams', () => { expect(landWith(200).s.lives).toBe(CFG.lives - 1); });
});

describe('P-04 inputs that did nothing', () => {
  it('a swipe made as a trick is finishing fires when it ends', () => {
    const sim = mk(1, 1);
    sim.level.add('kicker', 60, 40, 18);                     // kicker air: room for two tricks
    while (sim.s.mode !== 'air') sim.step(press({}));
    sim.step(press({ trick: 'up' }));
    for (let i = 0; i < 12; i++) sim.step(press({}));        // 200 ms into a 300 ms mute
    sim.step(press({ trick: 'left' }));                      // ~85 ms before it ends
    for (let i = 0; i < 8; i++) sim.step(press({}));
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['mute']);
    expect(sim.s.airTrick?.id).toBe('spin180');
  });
  it('a jump just after the rail runs out still works', () => {
    const sim = mk(1, 1);
    sim.level.add('rail', 80, 120, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode !== 'grind') sim.step(press({}));
    while (sim.s.mode === 'grind') sim.step(press({ balance: -(sim.s.balance * 6 + sim.s.balanceVel * 2) }));
    for (let i = 0; i < 4; i++) sim.step(press({}));         // ~65 ms late
    const vy = sim.s.vy;
    sim.step(press({ jumpPressed: true }));
    expect(sim.s.vy).toBeGreaterThan(vy + 150);
  });
});

describe('P-07 trick just before take-off', () => {
  it('a swipe 100 ms before jumping fires as the jump leaves', () => {
    const sim = mk(1, 1);
    for (let i = 0; i < 10; i++) sim.step(press({}));
    sim.step(press({ trick: 'left' }));
    for (let i = 0; i < 5; i++) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    expect(sim.s.airTrick?.id).toBe('spin180');
  });
  it('a swipe 400 ms before jumping does not', () => {
    const sim = mk(1, 1);
    sim.step(press({ trick: 'left' }));
    for (let i = 0; i < 24; i++) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    expect(sim.s.airTrick).toBeNull();
  });
});

describe('P-05 push', () => {
  it('lifts speed for a moment, then it fades, and has a cooldown', () => {
    const sim = mk(1, 1), cruise = () => sim.s.speed / sim.targetSpeed;
    for (let i = 0; i < 60; i++) sim.step(press({}));
    expect(cruise()).toBeCloseTo(1, 1);
    expect(sim.step(press({ push: true })).some(e => e.type === 'push')).toBe(true);
    for (let i = 0; i < 40; i++) sim.step(press({}));
    expect(cruise()).toBeGreaterThan(1.14);
    expect(sim.step(press({ push: true })).some(e => e.type === 'push')).toBe(false);     // still cooling down
    for (let i = 0; i < 200; i++) sim.step(press({}));
    expect(cruise()).toBeLessThan(1.03);
  });
  it('survives a recording round trip', () => {
    const sim = mk(1, 1), rec = new Recorder();
    for (let i = 0; i < 120; i++) sim.step(rec.push({ ...NO_INPUT, jumpHeld: true, push: i === 30 }));
    const saved = JSON.parse(JSON.stringify(rec.finish({ app: 't', device: 't', seed: 1, skaterId: 'rio', playerLevel: 1, longRail: false }, sim)));
    expect([...inputsOf(saved)].filter(i => i.push).length).toBe(1);
  });
});

describe('P-06 fakie', () => {
  const air = (sim: Sim) => { sim.step(press({ jumpPressed: true })); };
  const land = (sim: Sim) => { while (sim.s.mode === 'air') sim.step(press({})); };
  it('turning round toggles fakie on the ground', () => {
    const sim = mk(1, 1);
    expect(sim.step(press({ turn: true })).some(e => e.type === 'turn')).toBe(true);
    expect(sim.s.fakie).toBe(true);
    for (let i = 0; i < 30; i++) sim.step(press({}));
    sim.step(press({ turn: true }));
    expect(sim.s.fakie).toBe(false);
  });
  it('a 180 leaves you fakie, a 360 does not', () => {
    const a = mk(1, 1); air(a); a.step(press({ trick: 'left' })); land(a);
    expect(a.s.fakie).toBe(true);
    const b = mk(1, 2); air(b); b.step(press({ trick: 'left' })); land(b);       // level 2: left is the 360
    expect(b.s.combo.map(c => c.trickId)).toEqual(['spin360']);
    expect(b.s.fakie).toBe(false);
  });
  it('fakie tricks are named and scored separately', () => {
    const sim = mk(1, 1);
    sim.step(press({ turn: true }));
    for (let i = 0; i < 30; i++) sim.step(press({}));
    air(sim); sim.step(press({ trick: 'up' })); land(sim);
    expect(sim.s.combo[0]).toEqual({ trickId: 'fakie-mute', name: 'Fakie Mute Grab', points: 150 * 1.25 });
  });
  it('a left swipe that turns you, then an immediate jump, is a trick — the turn is undone', () => {
    const sim = mk(1, 2);
    sim.step(press({ trick: 'left', turn: true }));
    for (let i = 0; i < 3; i++) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    expect(sim.s.airTrick?.id).toBe('spin360');
    expect(sim.s.airTrick?.fakie).toBe(false);
    expect(sim.s.fakie).toBe(false);
  });
  it('a bail puts you back to forward', () => {
    const sim = mk(1, 1);
    sim.step(press({ turn: true }));
    sim.level.add('barrier', sim.s.x + 60, 12, 22);
    for (let i = 0; i < 60; i++) sim.step(press({}));
    expect(sim.s.fakie).toBe(false);
  });
});

describe('recording', () => {
  it('replays a recorded run exactly and survives a JSON round trip', () => {
    const sim = new Sim({ seed: 9, skater: SKATERS[1], playerLevel: 4 });
    const rec = new Recorder();
    for (let i = 0; i < 60 * 40 && sim.s.mode !== 'over'; i++) {
      const input = botInput(sim);
      input.balance += Math.sin(i * 0.37) * 0.013;       // un-round values, as touch input would give
      sim.step(rec.push(input));
    }
    rec.mark();
    const saved = JSON.parse(JSON.stringify(rec.finish({ app: 't', device: 't', seed: 9, skaterId: SKATERS[1].id, playerLevel: 4, longRail: false }, sim)));
    const a = analyse(saved);
    expect(a.exact).toBe(true);
    expect(a.score).toBe(sim.totalScore);
    expect(a.grinds.length).toBeGreaterThan(0);
    expect(a.marks.length).toBe(1);
    expect(report(saved, a)).toContain('exact match');
  });
  it('flags a jump pressed just before landing', () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 });
    sim.level.features.length = 0;
    const rec = new Recorder(), go = (p: Partial<Input>) => sim.step(rec.push({ ...NO_INPUT, jumpHeld: true, ...p }));
    go({ jumpPressed: true });
    while (sim.s.mode === 'air' && !(sim.s.vy < 0 && sim.s.y < 6)) go({});
    go({ jumpPressed: true });                             // too early: still airborne
    for (let i = 0; i < 30; i++) go({});
    const a = analyse(rec.finish({ app: 't', device: 't', seed: 1, skaterId: 'rio', playerLevel: 1, longRail: false }, sim));
    expect(a.ignoredJumps.length).toBe(1);
    expect(a.ignoredJumps[0].detail).toContain('jump buffer');
  });
});

describe('P-12 turn in the air', () => {
  const land = (sim: Sim) => { while (sim.s.mode === 'air') sim.step(press({})); };
  it('the turn input mid-jump is a 180 at any level and leaves you fakie', () => {
    const sim = mk(1, 10);                                   // at level 10 the left slot holds the 540
    sim.step(press({ jumpPressed: true }));
    const ev = sim.step(press({ turn: true }));
    expect(ev.some(e => e.type === 'airTrickStart' && e.trickId === 'spin180')).toBe(true);
    land(sim);
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.fakie).toBe(true);
    expect(sim.s.combo.some(c => c.trickId === 'spin180')).toBe(true);
  });
  it('does nothing in the air when switched off', () => withTuning({ ...CFG, airTurn: 0 }, () => {
    const sim = mk(1, 10);
    sim.step(press({ jumpPressed: true }));
    expect(sim.step(press({ turn: true })).length).toBe(0);
    land(sim);
    expect(sim.s.fakie).toBe(false);
  }));
});

describe('P-15 rushed switch-ups', () => {
  /** Lock onto a rail, switch up, wait `gap` steps, switch up again; returns how much the second one shoved the lean. */
  const secondShove = (gap: number): number => {
    const sim = mk(5);
    sim.level.add('rail', 80, 400, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    sim.step(press({ trick: 'up' }));
    run(sim, gap - 1);
    const before = sim.s.balanceVel;
    sim.step(press({ trick: 'down' }));
    expect(sim.s.combo.map(c => c.trickId)).toEqual(['frontside', 'soul', 'makio']);
    return sim.s.balanceVel - before;
  };
  const off = (gap: number) => withTuning({ ...CFG, rushMs: 0 }, () => secondShove(gap));

  it('shoves the lean harder when a switch-up follows the last one inside the window, twice as hard inside half of it', () => {
    const slow = Math.abs(secondShove(9) - off(9)), fast = Math.abs(secondShove(3) - off(3));   // 150 ms and 50 ms
    expect(slow).toBeCloseTo(CFG.rushKick, 1);
    expect(fast).toBeCloseTo(CFG.rushKick * 2, 1);
  });
  it('P-15a: each further rushed switch-up in a row shoves harder still', () => {
    const third = (): number => {
      const sim = mk(5);
      sim.level.add('rail', 80, 400, 24);
      while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
      sim.step(press({ jumpPressed: true }));
      while (sim.s.mode === 'air') sim.step(press({}));
      sim.step(press({ trick: 'up' })); run(sim, 2); sim.step(press({ trick: 'down' })); run(sim, 2);
      const before = sim.s.balanceVel;
      sim.step(press({ trick: 'left' }));
      return Math.abs(sim.s.balanceVel - before);
    };
    const flat = withTuning({ ...CFG, rushChain: 0 }, third), chained = third();
    expect(chained - flat).toBeCloseTo(CFG.rushKick * 2 * CFG.rushChain, 1);
  });
  it('leaves an unhurried switch-up, and the first one of a grind, exactly as they were', () => {
    expect(secondShove(15)).toBe(off(15));   // 250 ms apart
  });
});

describe('P-17 drop off a rail', () => {
  const onRail = () => {
    const sim = mk(5);
    sim.level.add('rail', 80, 400, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    expect(sim.s.mode).toBe('grind');
    return sim;
  };
  it('steps down to the street without locking back onto the same rail, and keeps the combo', () => {
    const sim = onRail();
    const ev = sim.step(press({ drop: true }));
    expect(ev.map(e => e.type)).toContain('drop');
    expect(sim.s.mode).toBe('air');
    const seen: string[] = [];
    while (sim.s.mode === 'air') for (const e of sim.step(press({}))) seen.push(e.type);
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.x).toBeLessThan(480);          // still alongside the rail: it really did come off early
    expect(seen).not.toContain('grindStart');
    expect(sim.s.combo.length).toBe(1);
    expect(sim.s.lives).toBe(CFG.lives);
  });
  it('can grind the same rail again after landing', () => {
    const sim = onRail();
    sim.step(press({ drop: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    const seen: string[] = [];
    for (let i = 0; i < 90 && sim.s.mode !== 'grind'; i++) for (const e of sim.step(press({}))) seen.push(e.type);
    expect(seen).toContain('grindStart');
  });
  it('does nothing when switched off', () => withTuning({ ...CFG, railDrop: 0 }, () => {
    const sim = onRail();
    sim.step(press({ drop: true }));
    expect(sim.s.mode).toBe('grind');
  }));
});

describe('P-18 the lean follows you', () => {
  /** Grind a long rail until leaning `lean`, hop, and lock back on; returns the lean the new grind starts with. */
  const hopAt = (lean: number, airSteps = 0): number => {
    const sim = mk(5);
    sim.level.add('rail', 80, 3000, 24);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    sim.s.balance = lean; sim.s.balanceVel = 0;
    sim.step(press({ jumpPressed: true, jumpHeld: false, balance: 0 }));
    if (airSteps) { sim.level.features.length = 0; run(sim, airSteps, press({ jumpHeld: false })); sim.level.add('rail', sim.s.x + 20, 3000, 24); sim.step(press({ jumpPressed: true })); }
    while ((sim.s.mode as string) !== 'grind') sim.step(press({ jumpHeld: false }));
    return sim.s.balance;
  };
  it('P-18a: a hop back onto the rail keeps half of the lean, on the same side', () => {
    const b = hopAt(0.6);
    expect(b).toBeGreaterThan(0.25); expect(b).toBeLessThanOrEqual(0.35);
    expect(hopAt(-0.6)).toBeLessThan(-0.25);
  });
  it('carrying all of it (before P-18a) still works', () => withTuning({ ...CFG, balanceCarry: 1 }, () => {
    const b = hopAt(0.6);
    expect(b).toBeGreaterThan(0.4); expect(b).toBeLessThanOrEqual(0.6);
  }));
  it('P-18a: a hop is not a rest — how tired the grind was comes back whole', () => {
    const sim = mk(5); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
    sim.level.add('rail', 300, 2000, 24);
    for (let i = 0; i < 900 && sim.s.mode !== 'grind'; i++) sim.step({ ...botInput(sim), trick: null });
    expect(sim.s.mode).toBe('grind');
    sim.s.fatigue = 2; sim.s.balance = 0; sim.s.balanceVel = 0;
    sim.step(press({ jumpPressed: true }));
    for (let i = 0; i < 200 && (sim.s.mode as string) !== 'grind'; i++) sim.step(press({ jumpHeld: false }));
    expect(sim.s.mode).toBe('grind');
    expect(sim.s.fatigue).toBeGreaterThan(1.5);
  });
  it('fades with time off the rail and is gone after the window', () => {
    expect(Math.abs(hopAt(0.6, 240))).toBeLessThanOrEqual(0.15);          // four seconds on the street
  });
  it('switched off, every grind starts level again', () => withTuning({ ...CFG, balanceCarryMs: 0 }, () => {
    expect(Math.abs(hopAt(0.6))).toBeLessThanOrEqual(0.15);
  }));
});

describe('T-16 stacked rails', () => {
  /** A low rail with a higher one over its second half; returns the sim grinding the low one. */
  const stack = () => {
    const sim = mk(5);
    const low = sim.level.add('rail', 80, 500, 24), high = sim.level.add('rail', 200, 500, 50);
    while (sim.s.x < 80 - sim.s.speed * 0.3) sim.step(press({}));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    expect(sim.s.grind).toBe(low);
    return { sim, low, high };
  };
  const steady = (sim: Sim): Input => press({ balance: Math.max(-1, Math.min(1, -(sim.s.balance * 6 + sim.s.balanceVel * 2))) });
  it('climbs: a jump from the lower rail passes up through the upper one and lands on it', () => {
    const { sim, high } = stack();
    while (sim.s.x < 230) sim.step(steady(sim));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    expect(sim.s.grind).toBe(high);
    expect(sim.s.combo.length).toBe(2);
  });
  it('drops: ↓ on the upper rail lands on the one below and keeps the combo', () => {
    const { sim, low, high } = stack();
    while (sim.s.x < 230) sim.step(steady(sim));
    sim.step(press({ jumpPressed: true }));
    while (sim.s.mode === 'air') sim.step(press({}));
    expect(sim.s.grind).toBe(high);
    run(sim, 6, steady(sim));
    sim.step(press({ drop: true }));
    while ((sim.s.mode as string) === 'air') sim.step(press({}));
    expect(sim.s.grind).toBe(low);
    expect(sim.s.combo.length).toBe(3);
    expect(sim.s.lives).toBe(CFG.lives);
  });
  it('the stacks course really is stacked, and the street course is not', () => {
    const overlaps = (course: 'street' | 'stacks') => {
      const sim = new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course });
      sim.level.ensure(12000);
      const g = sim.level.features.filter(f => f.kind === 'rail' || f.kind === 'ledge');
      return g.filter(a => g.some(b => b !== a && b.h > a.h + 10 && b.x < a.x + a.w && b.x + b.w > a.x)).length;
    };
    expect(overlaps('stacks')).toBeGreaterThan(8);
    // the street is one level of rails except for its apartment blocks (T-29); without them, nothing overlaps
    withTuning({ ...CFG, apartments: 0 }, () => expect(overlaps('street')).toBe(0));
    const sim = new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1 }); sim.level.ensure(12000);
    const g = sim.level.features.filter(f => f.kind === 'rail' || f.kind === 'ledge');
    for (const a of g) for (const b of g) if (b !== a && b.h > a.h + 10 && b.x < a.x + a.w && b.x + b.w > a.x) expect(b.skin === 'fireescape' || b.skin === 'awning').toBe(true);
  });
});

describe('tutorial', () => {
  const start = () => { const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'tutorial' }); return { sim, tut: new Tutorial(), log: [] as TutorialEvent[] }; };
  /** Step with a policy until the tutorial says something of `type` (or give up after `max` steps). */
  const until = (t: ReturnType<typeof start>, type: TutorialEvent['type'], policy: (sim: Sim) => Partial<Input>, max = 1500): TutorialEvent | undefined => {
    for (let i = 0; i < max; i++) {
      const out = t.tut.step(t.sim, t.sim.step(press({ jumpHeld: false, ...policy(t.sim) })));
      t.log.push(...out);
      const hit = out.find(e => e.type === type); if (hit) return hit;
    }
    return undefined;
  };
  const nextObstacle = (sim: Sim) => sim.level.features.find(f => f.x + f.w > sim.s.x);
  /** Jumps at the right moment for whatever is ahead, and steers a rail. */
  const hop = (sim: Sim): Partial<Input> => {
    const f = nextObstacle(sim), s = sim.s;
    if (s.mode === 'grind') return { balance: Math.max(-1, Math.min(1, -(s.balance * 6 + s.balanceVel * 2))) };
    return { jumpPressed: s.mode === 'ground' && !!f && f.x - s.x < 36 && f.x - s.x > 0, jumpHeld: true };
  };

  it('is an empty course that never costs a life', () => {
    const t = start();
    expect(t.sim.level.features.length).toBe(0);
    until(t, 'lesson', () => ({}));
    expect(t.tut.lesson).toBe('jump');
    until(t, 'lesson', () => ({}));                       // roll straight into the cone
    expect(t.sim.s.lives).toBe(CFG.lives);
  });
  it('repeats a lesson until it is done, then moves on', () => {
    const t = start();
    until(t, 'lesson', () => ({}));
    const again = until(t, 'lesson', () => ({}));         // did nothing: the cone lesson comes back
    expect(again).toMatchObject({ id: 'jump', retry: true });
    expect(until(t, 'passed', hop)).toMatchObject({ id: 'jump' });
    expect(until(t, 'lesson', hop)).toMatchObject({ id: 'grind', retry: false });
  });
  it('can be completed start to finish', () => {
    const t = start();
    const play = (sim: Sim): Partial<Input> => {
      const s = sim.s, id = t.tut.lesson, base = hop(sim);
      if (id === 'switch' && s.mode === 'grind' && s.grindTime > 0.3) return { ...base, trick: 'up' };
      if (id === 'drop' && s.mode === 'grind' && s.grindTime > 0.3) return { ...base, drop: true };
      if (id === 'trick') return s.mode === 'ground' ? { jumpPressed: true, jumpHeld: true } : { jumpHeld: true, trick: s.vy > 0 ? 'up' : null };
      if (id === 'push') return { push: true };
      if (id === 'fakie') return { turn: true };
      return base;
    };
    expect(until(t, 'finished', play, 60 * 120)).toBeDefined();
    expect(t.log.filter(e => e.type === 'passed').map(e => (e as { id: string }).id)).toEqual([...LESSONS]);
    expect(t.sim.s.lives).toBe(CFG.lives);
  });
});

describe('progression', () => {
  it('levels are monotonic', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(xpForLevel(4))).toBe(4);
    expect(levelForXp(xpForLevel(4) - 1)).toBe(3);
  });
  it('P-11: a level takes roughly five minutes of typical play, and one huge run cannot skip levels', () => {
    for (let l = 1; l < MAX_LEVEL; l++) {
      const cost = xpForLevel(l + 1) - xpForLevel(l);
      // typical play earns 75–150 XP a minute (recorded sessions): every level lands between 3 and 12 minutes
      expect(cost / 150).toBeGreaterThanOrEqual(3);
      expect(cost / 75).toBeLessThanOrEqual(12);
    }
    expect(xpFromRun(267056, 97)).toBeLessThan(xpForLevel(2));          // the best run on record, from level 1
    expect(xpFromRun(0, 240)).toBe(240);                                 // time on the board always counts
    expect(legacyLevelForXp(5049)).toBe(10);                             // old saves keep their level
  });
  it('higher level upgrades a slot', () => {
    expect(trickForSlot('grind', 'up', 1)!.id).toBe('soul');
    expect(trickForSlot('grind', 'up', 4)!.id).toBe('topsoul');
    expect(trickForSlot('air', 'right', 1)!.id).toBe('stale');          // P-04: every direction has a trick from level 1
    for (const d of ['up', 'down', 'left', 'right'] as const) { expect(trickForSlot('air', d, 1)).not.toBeNull(); expect(trickForSlot('grind', d, 1)).not.toBeNull(); }
  });
});

describe('fairness', () => {
  it('bot survives a meaningful distance on generated levels', () => {
    const d: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const sim = new Sim({ seed, skater: SKATERS[0], playerLevel: 1 });
      runBot(sim, 120);
      d.push(sim.distance);
    }
    d.sort((a, b) => a - b);
    expect(d[20]).toBeGreaterThan(600);
  });
});

describe('stages (T-23)', () => {
  const stage = (seed = 1) => new Sim({ seed, skater: SKATERS[0], playerLevel: 1, course: 'stage' });
  const types = (sim: Sim, steps: number, input: Input = press({})) => { const seen: string[] = []; for (let i = 0; i < steps; i++) for (const e of sim.step(input)) seen.push(e.type); return seen; };

  it('has the same layout every attempt, whatever the run seed', () => {
    const a = stage(1), b = stage(999);
    expect(a.level.features).toEqual(b.level.features);
    expect(a.level.features.length).toBeGreaterThan(12);
  });
  it('keeps the street clear around checkpoints and before the finish line', () => {
    const sim = stage(), st = STAGES[0];
    for (const f of sim.level.features) {
      for (const c of st.checkpoints) expect(f.x + f.w < c - 250 || f.x > c + 100).toBe(true);
      expect(f.x + f.w).toBeLessThan(st.length - 300);
    }
  });
  it('the bot reaches the finish line, passing every checkpoint, and the stage then stops scoring', () => {
    const sim = stage(3), seen: string[] = [];
    for (let i = 0; i < 180 * 60 && !sim.s.finished; i++) for (const e of sim.step(botInput(sim))) seen.push(e.type);
    expect(sim.s.finished).toBe(true);
    expect(seen.filter(t => t === 'checkpoint').length).toBe(STAGES[0].checkpoints.length);
    expect(seen.filter(t => t === 'finish').length).toBe(1);
    expect(seen).not.toContain('over');
    const score = sim.totalScore;
    expect(types(sim, 300, press({ jumpPressed: true }))).toEqual([]);   // rolling on past the line: no input, no events
    expect(sim.totalScore).toBe(score);
    expect(sim.s.mode).toBe('ground');
    expect(stageStars(STAGES[0], { finished: true, score, bails: sim.s.bails, continues: sim.s.continues, seconds: sim.s.t })[0]).toBe(true);
  });
  it('out of lives before any checkpoint: back to the start with every life, not game over', () => {
    const sim = stage();
    const seen = types(sim, 60 * 60, NO_INPUT);   // no input: slams into things until the lives run out
    expect(seen).toContain('respawn');
    expect(seen).not.toContain('over');
    expect(sim.s.continues).toBeGreaterThan(0);
    expect(sim.s.mode).not.toBe('over');
  });
  it('a checkpoint hands a life back and is where you return to, with the score you passed it with', () => {
    const sim = stage(), st = STAGES[0];
    sim.level.features.length = 0;                 // an empty street, so nothing is in the way
    sim.s.lives = 1; sim.s.score = 500;
    sim.s.x = st.checkpoints[0] - 5;
    expect(types(sim, 5)).toContain('checkpoint');
    expect(sim.s.checkpoint).toBe(0);
    expect(sim.s.lives).toBe(1 + CFG.checkpointLives);
    sim.s.score = 900;                             // earned after the checkpoint…
    sim.level.add('barrier', sim.s.x + 60, 12, 22); sim.level.add('barrier', sim.s.x + 900, 12, 22);
    const seen = types(sim, 20 * 60, NO_INPUT);
    expect(seen.filter(t => t === 'respawn').length).toBeGreaterThan(0);
    expect(sim.s.checkpoint).toBe(0);
    expect(sim.s.score).toBe(500);                 // …is lost when you are sent back
  });
  it('T-23a: being sent back starts you nearly standing, a little before the checkpoint, and you roll through it without a second reward', () => {
    const sim = stage(), st = STAGES[0];
    sim.level.features.length = 0;
    sim.s.x = st.checkpoints[0] - 5; run(sim, 5);
    sim.s.lives = 1; sim.level.add('barrier', sim.s.x + 60, 12, 22);
    let ev: string[] = [];
    for (let i = 0; i < 600 && !ev.includes('respawn'); i++) ev = types(sim, 1, NO_INPUT);
    expect(sim.s.x).toBeCloseTo(st.checkpoints[0] - CFG.respawnBack, 0);
    expect(sim.s.speed).toBeLessThan(CFG.baseSpeed * 0.2);
    expect(sim.s.lives).toBe(CFG.lives);
    sim.level.features.length = 0;
    const after = types(sim, 240);                 // four seconds on: up to speed and past the flag again
    expect(sim.s.x).toBeGreaterThan(st.checkpoints[0]);
    expect(sim.s.speed).toBeGreaterThan(CFG.baseSpeed * 0.9);
    expect(after).not.toContain('checkpoint');
    expect(sim.s.lives).toBe(CFG.lives);
  });
  it('lives never go above the starting number at a checkpoint', () => {
    const sim = stage();
    sim.level.features.length = 0;
    sim.s.x = STAGES[0].checkpoints[0] - 5;
    run(sim, 5);
    expect(sim.s.lives).toBe(CFG.lives);
  });
  it('crossing the line banks the combo in hand', () => {
    const g = stage();
    g.level.features.length = 0; g.level.add('rail', STAGES[0].length - 300, 400, 24);   // a rail that runs over the line
    g.s.x = STAGES[0].length - 380; g.s.checkpoint = 1;
    const ev: string[] = [];
    for (let i = 0; i < 400 && !g.s.finished; i++) for (const e of g.step(botInput(g))) ev.push(e.type);
    expect(ev).toContain('grindStart');
    expect(ev.indexOf('bank')).toBeGreaterThan(-1);
    expect(ev[ev.length - 1]).toBe('finish');
    expect(g.s.score).toBeGreaterThan(0);
    expect(g.s.combo.length).toBe(0);
  });
  it('a stage run records and replays exactly', () => {
    const sim = stage(11), rec = new Recorder();
    for (let i = 0; i < 180 * 60 && !sim.s.finished; i++) sim.step(rec.push(botInput(sim)));
    const r = rec.finish({ app: 'test', device: 'test', seed: 11, skaterId: SKATERS[0].id, playerLevel: 1, longRail: false, course: 'stage', stage: 'stage1' }, sim);
    expect(r.result.finished).toBe(true);
    const a = analyse(r);
    expect(a.exact).toBe(true);
    expect(report(r, a)).toContain('at the finish line');
  });
  it('the endless courses are untouched: no stage, and running out of lives still ends the run', () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 });
    expect(sim.stage).toBeNull();
    const seen: string[] = []; for (let i = 0; i < 90 * 60; i++) for (const e of sim.step(NO_INPUT)) seen.push(e.type);
    expect(seen).toContain('over');
    expect(seen).not.toContain('respawn');
  });
});

describe('slopes (T-24)', () => {
  /** An empty street with one climb at x=384 up to a raised stretch and one drop back down at x=1152. */
  const hill = () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'slopes' });
    sim.level.features.length = 0;
    sim.level.terrain = [{ x: 384, w: SLOPE_RUN, y0: 0, y1: SLOPE_RISE }, { x: 1152, w: SLOPE_RUN, y0: SLOPE_RISE, y1: 0 }];
    (sim.level as unknown as { genX: number }).genX = 1e9;   // nothing more is generated
    return sim;
  };
  const flat = () => { const sim = mk(); (sim.level as unknown as { genX: number }).genX = 1e9; return sim; };
  const until = (sim: Sim, x: number, input: Input = press({})) => { for (let i = 0; i < 3000 && sim.s.x < x; i++) sim.step(input); };

  it('the ground climbs, stays up, and comes back down', () => {
    const lv = hill().level;
    expect(lv.baseY(100)).toBe(0);
    expect(lv.baseY(384 + SLOPE_RUN / 2)).toBeCloseTo(SLOPE_RISE / 2);
    expect(lv.baseY(800)).toBe(SLOPE_RISE);
    expect(lv.baseY(1152 + SLOPE_RUN / 2)).toBeCloseTo(SLOPE_RISE / 2);
    expect(lv.baseY(1500)).toBe(0);
    expect(lv.slopeAt(450)).toBeGreaterThan(0);
    expect(lv.slopeAt(1200)).toBeLessThan(0);
    expect(lv.slopeAt(800)).toBe(0);
  });
  it('the skater follows the ground without leaving it', () => {
    const sim = hill();
    until(sim, 480); expect(sim.s.mode).toBe('ground'); expect(sim.s.y).toBeCloseTo(sim.level.baseY(sim.s.x));
    until(sim, 800); expect(sim.s.y).toBe(SLOPE_RISE);
    until(sim, 1500); expect(sim.s.mode).toBe('ground'); expect(sim.s.y).toBe(0);
  });
  it('a short climb costs no speed, a long one a little, and downhill is faster than the same street flat (T-24c)', () => {
    const a = hill(), b = flat();
    until(a, 384 + SLOPE_RUN - 5); until(b, 384 + SLOPE_RUN - 5);
    expect(a.s.speed).toBeCloseTo(b.s.speed, 6);                       // about a second of uphill: nothing yet
    const long = hill(), level = flat();
    long.level.terrain = [{ x: 384, w: SLOPE_RUN * 4, y0: 0, y1: SLOPE_RISE * 4 }];
    until(long, 384 + SLOPE_RUN * 4 - 5); until(level, 384 + SLOPE_RUN * 4 - 5);
    expect(long.s.uphill).toBeGreaterThan(CFG.slopeUpDelay);
    expect(long.s.speed).toBeLessThan(level.s.speed * 0.95);           // after two seconds of it, a little slower
    expect(long.s.speed).toBeGreaterThan(level.s.speed * 0.8);
    withTuning({}, () => { const old = hill(); until(old, 384 + SLOPE_RUN - 5); expect(old.s.speed).toBeLessThan(b.s.speed * 0.9); });   // as before T-24c
    until(a, 1152 + SLOPE_RUN - 5); until(b, 1152 + SLOPE_RUN - 5);
    expect(a.s.speed).toBeGreaterThan(b.s.speed * 1.1);
    until(a, 1152 + SLOPE_RUN + 400); until(b, 1152 + SLOPE_RUN + 400);
    expect(a.s.speed).toBeLessThan(b.s.speed * 1.03);   // the extra speed has faded about two seconds on
  });
  it('a jump off the up-slope goes higher than one on the flat, and one off the down-slope lower', () => {
    const peak = (sim: Sim, at: number) => { until(sim, at); const from = sim.level.groundY(sim.s.x); sim.step(press({ jumpPressed: true })); let top = 0; for (let i = 0; i < 200 && sim.s.mode === 'air'; i++) { sim.step(press({})); top = Math.max(top, sim.s.y - from); } return top; };
    const onFlat = peak(flat(), 450), up = peak(hill(), 450), down = peak(hill(), 1200);
    expect(up).toBeGreaterThan(onFlat + 4);
    expect(down).toBeLessThan(onFlat);
  });
  it('things on the raised stretch stand on it: a cone there is hit at its own height and cleared by a jump', () => {
    const lay = () => { const sim = hill(); (sim.level as unknown as { elev: number }).elev = SLOPE_RISE; return { sim, cone: sim.level.add('cone', 800, 8, 10) }; };
    const a = lay();
    expect(a.cone.base).toBe(SLOPE_RISE);
    const seen: string[] = []; for (let i = 0; i < 600 && a.sim.s.x < 900; i++) for (const e of a.sim.step(press({}))) seen.push(e.type);
    expect(seen).toContain('bail');
    const b = lay(); until(b.sim, 770); b.sim.step(press({ jumpPressed: true }));
    const seen2: string[] = []; for (let i = 0; i < 200 && b.sim.s.x < 900; i++) for (const e of b.sim.step(press({}))) seen2.push(e.type);
    expect(seen2).not.toContain('bail');
  });
  it('a rail on the raised stretch is ground at its height above that ground', () => {
    const sim = hill(); (sim.level as unknown as { elev: number }).elev = SLOPE_RISE;
    const rail = sim.level.add('rail', 760, 260, 24);
    for (let i = 0; i < 900 && sim.s.mode !== 'grind' && sim.s.x < 1000; i++) sim.step(botInput(sim));
    expect(sim.s.mode).toBe('grind');
    expect(sim.s.y).toBe(SLOPE_RISE + 24);
    expect(railY(rail, 800)).toBe(SLOPE_RISE + 24);
  });
  it('the slopes course has slopes that start on the tile grid, and the other courses have none', () => {
    const s = new Sim({ seed: 5, skater: SKATERS[0], playerLevel: 1, course: 'slopes' });
    s.level.ensure(12000);
    expect(s.level.terrain.length).toBeGreaterThan(4);
    for (const t of s.level.terrain) { expect(t.x % SLOPE_RUN).toBe(0); expect(t.w).toBe(SLOPE_RUN); }
    s.level.terrain.forEach((t, i) => { if (i) expect(t.y0).toBe(s.level.terrain[i - 1].y1); });
    // nothing stands on a slope
    for (const f of s.level.features) for (const t of s.level.terrain) expect(f.x + f.w <= t.x || f.x >= t.x + t.w).toBe(true);
    for (const course of ['street', 'stacks', 'stage'] as const) { const o = new Sim({ seed: 5, skater: SKATERS[0], playerLevel: 1, course }); o.level.ensure(12000); expect(o.level.terrain.length).toBe(0); expect(o.level.features.every(f => f.base === undefined)).toBe(true); }
  });
  it('the ground height survives slopes being dropped behind the skater', () => {
    const sim = new Sim({ seed: 5, skater: SKATERS[0], playerLevel: 1, course: 'slopes' });
    runBot(sim, 120);
    expect(sim.s.mode).not.toBe('over');
    const lv = sim.level, here = lv.baseY(sim.s.x);
    expect(here === 0 || here === SLOPE_RISE || lv.slopeAt(sim.s.x) !== 0).toBe(true);
    if (sim.s.mode === 'ground') expect(sim.s.y).toBeCloseTo(lv.groundY(sim.s.x));
  });
});

describe('T-29 apartment blocks', () => {
  const kinds = (course: 'street' | 'stacks', seed: number) => { const lv = new Sim({ seed, skater: SKATERS[0], playerLevel: 1, course }).level; lv.ensure(14000); return lv.features; };
  it('street and stacks get fire escapes two and three floors up, each above clear street', () => {
    for (const course of ['street', 'stacks'] as const) {
      const all = [1, 2, 3, 4, 5].flatMap(seed => kinds(course, seed)), fe = all.filter(f => f.skin === 'fireescape');
      expect(fe.length).toBeGreaterThan(3);
      expect(new Set(fe.map(f => f.h))).toEqual(new Set([FLOOR2_H, FLOOR3_H]));
      expect(fe.every(f => f.kind === 'rail')).toBe(true);
      // T-29h: the only way from one floor to the next is the stair, a rail that climbs exactly one storey and joins both balconies
      const stairs = fe.filter(f => f.h2 !== undefined);
      expect(stairs.length).toBeGreaterThan(0);
      for (const st of stairs) { expect([st.h, st.h2]).toEqual([FLOOR2_H, FLOOR3_H]); expect(!!st.join || !!st.block?.stack).toBe(true); expect(st.block?.floors).toBe(3); }
    }
  });
  it('switched off, there are none, and the other courses never have any', () => {
    withTuning({ ...CFG, apartments: 0 }, () => { for (const course of ['street', 'stacks'] as const) expect(kinds(course, 3).some(f => f.skin === 'fireescape')).toBe(false); });
    { const lv = new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'slopes' }).level; lv.ensure(14000); expect(lv.features.some(f => f.skin === 'fireescape')).toBe(false); }
    // a stage has them since T-23b, and not with that switch off (the switch is the first set's: STAGE 1 as it was first laid out)
    expect(new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'stage' }).level.features.some(f => f.skin === 'fireescape')).toBe(true);
    withTuning({ ...CFG, stageSet: 1 }, () => expect(new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'stage' }).level.features.some(f => f.skin === 'fireescape')).toBe(true));
    withTuning({ ...CFG, stageSet: 1, stageBlocks: 0 }, () => expect(new Sim({ seed: 3, skater: SKATERS[0], playerLevel: 1, course: 'stage' }).level.features.some(f => f.skin === 'fireescape')).toBe(false));
  });
  it('T-29d: the awning is a jump up from the stoop and the second floor from the awning for everyone; from the street the awning is NOVA\'s; nobody jumps a storey', () => {
    const NOVA = SKATERS.find(s => s.id === 'nova')!;
    for (const [from, to, skater, makes] of [[16, AWNING_H, SKATERS[0], true], [AWNING_H, FLOOR2_H, SKATERS[3], true], [FLOOR2_H, FLOOR3_H, NOVA, false], [0, AWNING_H, NOVA, true], [0, AWNING_H, SKATERS[0], false]] as const) {
      const sim = new Sim({ seed: 5, skater, playerLevel: 1 }); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
      sim.level.add('rail', 300, 240, from); const upper = sim.level.add('rail', 500, 250, to, undefined, 'fireescape');
      // put the skater on the lower one, just before the upper one starts, and jump
      sim.s.x = 440;
      if (from > 0) {
        sim.s.y = from + 8; sim.s.vy = -60; sim.s.mode = 'air';
        for (let i = 0; i < 30 && (sim.s.mode as string) !== 'grind'; i++) sim.step(press({}));
        expect(sim.s.grind).toBe(sim.level.features[0]);
        sim.s.balance = 0; sim.s.balanceVel = 0;
      } else sim.level.features.shift();   // from the street: no lower rail
      sim.step(press({ jumpPressed: true }));
      for (let i = 0; i < 200 && (sim.s.mode as string) !== 'grind' && (sim.s.mode as string) !== 'ground'; i++) sim.step(press({ jumpHeld: true }));
      expect(sim.s.grind === upper).toBe(makes);
      if (makes) expect(sim.s.y).toBe(to);
    }
  });
  it('T-29a/h: the climbing bot rides every fire escape it passes, third floors included, with every skater, and loses no run', () => {
    for (const skater of SKATERS) for (const course of ['street', 'stacks'] as const) {
      const sim = new Sim({ seed: 4, skater, playerLevel: 1, course }), passed = new Set<number>(), ridden = new Set<number>();
      let third = 0;
      for (let i = 0; i < 120 * 60 && sim.s.mode !== 'over'; i++) {
        sim.step(climberInput(sim));
        const g = sim.s.grind;
        if (sim.s.mode === 'grind' && g?.skin === 'fireescape') { ridden.add(g.id); if (g.h === FLOOR3_H) third++; }
        for (const f of sim.level.features) if (f.skin === 'fireescape' && f.x + f.w < sim.s.x) passed.add(f.id);
      }
      expect(sim.s.mode).not.toBe('over');
      expect(sim.s.lives).toBe(CFG.lives);
      expect(passed.size).toBeGreaterThan(3);
      for (const id of passed) expect(ridden.has(id)).toBe(true);
      expect(third).toBeGreaterThan(0);
    }
  });
  it('T-29a: the climbing bot is the plain bot where there is nothing to climb, and is repeatable', () => {
    const a = new Sim({ seed: 9, skater: SKATERS[0], playerLevel: 1, course: 'slopes' }), b = new Sim({ seed: 9, skater: SKATERS[0], playerLevel: 1, course: 'slopes' });
    runBot(a, 60, climberInput); runBot(b, 60, climberInput);
    expect(a.s.x).toBe(b.s.x); expect(a.totalScore).toBe(b.totalScore);
    expect(a.s.mode).not.toBe('over');
  });
  it('you can drop from a balcony to whatever is below', () => {
    const sim = mk(5); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
    const top = sim.level.add('rail', 300, 400, FLOOR3_H, undefined, 'fireescape');
    sim.s.x = 400; sim.s.y = FLOOR3_H + 8; sim.s.vy = -60; sim.s.mode = 'air';
    for (let i = 0; i < 30 && (sim.s.mode as string) !== 'grind'; i++) sim.step(press({}));
    expect(sim.s.grind).toBe(top);
    sim.step(press({ drop: true }));
    for (let i = 0; i < 300 && (sim.s.mode as string) !== 'ground'; i++) sim.step(press({}));
    expect(sim.s.mode).toBe('ground');
    expect(sim.s.lives).toBe(CFG.lives);
  });
});

describe('combo multiplier cap (P-21)', () => {
  const e = (id: string, points: number) => ({ trickId: id, name: id, points });
  const twelve = Array.from({ length: 12 }, (_, i) => e(`t${i}`, 100));
  it('a combo is multiplied by its trick count only up to the cap; tricks past it still add their own points', () => {
    expect(comboValue(twelve.slice(0, 8))).toBe(800 * 8);
    expect(comboValue(twelve)).toBe(1200 * 8);
    expect(comboValue(twelve.slice(0, 3))).toBe(300 * 3);
  });
  it('with the cap off a combo scores as it did before', () => {
    withTuning({ comboMultCap: 0 }, () => expect(comboValue(twelve)).toBe(1200 * 12));
    withTuning({}, () => expect(comboValue(twelve)).toBe(1200 * 12));   // a recording made before the cap replays without it
  });
});

describe('no points for rolling (P-22)', () => {
  it('rolling along with no tricks scores nothing, and the distance is still measured', () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 });
    for (let i = 0; i < 120; i++) sim.step(NO_INPUT);
    expect(sim.distance).toBeGreaterThan(20);
    expect(sim.totalScore).toBe(sim.s.score);
    withTuning({}, () => expect(sim.totalScore).toBe(sim.s.score + sim.distance));   // as recordings made before P-22 replay
  });
});

describe('a push carries into the jump off a ramp (P-23)', () => {
  const hill = () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'slopes' });
    sim.level.features.length = 0;
    sim.level.terrain = [{ x: 384, w: SLOPE_RUN, y0: 0, y1: SLOPE_RISE }];
    (sim.level as unknown as { genX: number }).genX = 1e9;
    return sim;
  };
  const takeOff = (sim: Sim, pushAt: number, jumpAt: number) => {
    for (let i = 0; i < 3000 && sim.s.x < pushAt; i++) sim.step(NO_INPUT);
    if (pushAt >= 0) sim.step({ ...NO_INPUT, push: true });
    for (let i = 0; i < 3000 && sim.s.x < jumpAt; i++) sim.step(NO_INPUT);
    const speed = sim.s.speed; sim.step({ ...NO_INPUT, jumpPressed: true, jumpHeld: true });
    return { vy: sim.s.vy, speed };
  };
  it('jumping off the top of an up-slope with a push still going leaves faster than the extra speed alone explains', () => {
    const plain = takeOff(hill(), -1, 384 + SLOPE_RUN - 10), pushed = takeOff(hill(), 300, 384 + SLOPE_RUN - 10);
    expect(pushed.vy).toBeGreaterThan(plain.vy * 1.06);
    const was = CFG.pushJump; CFG.pushJump = 0;
    try { const off = takeOff(hill(), 300, 384 + SLOPE_RUN - 10); expect(pushed.vy).toBeCloseTo(off.vy * 1.06, 3); } finally { CFG.pushJump = was; }
  });
  it('a push changes nothing about a jump on the flat', () => {
    const mkFlat = () => { const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 }); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9; return sim; };
    expect(takeOff(mkFlat(), 300, 500).vy).toBe(takeOff(mkFlat(), -1, 500).vy);
  });
});

describe('the push bonus outlasts the push (P-23a)', () => {
  const launch = (pushBefore: number) => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 }); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
    sim.level.add('kicker', 1200, 40, 18);
    let pushed = false;
    for (let i = 0; i < 3000 && sim.s.mode !== 'air'; i++) { const go = !pushed && pushBefore > 0 && sim.s.x >= 1240 - pushBefore; if (go) pushed = true; sim.step({ ...NO_INPUT, push: go }); }
    return { vy: sim.s.vy, pushT: sim.s.pushT };
  };
  it('a push made two seconds before a kicker has worn off, and still lifts the launch', () => {
    const none = launch(0), early = launch(360);
    expect(early.pushT).toBeLessThanOrEqual(0);
    expect(early.vy).toBeCloseTo(none.vy * (1 + CFG.pushJump * CFG.pushJumpLip), 6);   // P-23c: no jump pressed, so part of the bonus
    expect(CFG.pushJumpLip).toBeLessThan(1);
  });
  it('a push made long before does not', () => { expect(launch(900).vy).toBe(launch(0).vy); });
});

describe('buildings stand apart (T-29e)', () => {
  it('no shop or apartment block overlaps the next one along, on either course', () => {
    // what a building covers, world px: a shop is its awning's length; a block is its balcony's plus 10.5 (14 art px) either side
    const span = (f: { x: number; w: number; skin?: string; block?: { x: number; w: number } }) => f.block ? [f.block.x, f.block.x + f.block.w] : f.skin === 'fireescape' ? [f.x - BLOCK_EDGE, f.x + f.w + BLOCK_EDGE] : [f.x, f.x + f.w];
    for (const course of ['street', 'stacks'] as const) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const lv = new Sim({ seed, skater: SKATERS[0], playerLevel: 1, course }).level; lv.ensure(20000);
      const b = lv.features.filter(f => f.skin === 'awning' || (f.skin === 'fireescape' && (!f.block || f.block.id === f.id))).map(span).sort((p, q) => p[0] - q[0]);
      expect(b.length).toBeGreaterThan(4);
      for (let i = 1; i < b.length; i++) expect(b[i][0]).toBeGreaterThanOrEqual(b[i - 1][1] + 20);
    }
  });
});

describe('a jump pressed on a kicker is its launch (P-24)', () => {
  const ride = (jumpAt: number, push: boolean) => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 }); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
    sim.level.add('kicker', 1200, 40, 18);
    const types: string[] = []; let pushed = false;
    for (let i = 0; i < 3000 && sim.s.mode !== 'air'; i++) {
      const p = push && !pushed && sim.s.x >= 1150; if (p) pushed = true;
      for (const e of sim.step({ ...NO_INPUT, push: p, jumpPressed: sim.s.x >= jumpAt, jumpHeld: sim.s.x >= jumpAt })) types.push(e.type);
    }
    return { vy: sim.s.vy, y: sim.s.y, types };
  };
  it('pressed halfway up the ramp it leaves at the launch speed, not the jump speed, and takes the push bonus', () => {
    const lip = ride(1e9, false), mid = ride(1220, false), pushed = ride(1220, true);
    expect(mid.vy).toBe(lip.vy); expect(mid.vy).toBe(CFG.kickerV);
    expect(mid.types).toContain('launch'); expect(mid.types).not.toContain('jump');
    expect(mid.y).toBeLessThan(lip.y);                                   // from where you were on the ramp
    expect(pushed.vy).toBeCloseTo(CFG.kickerV * (1 + CFG.pushJump), 6);
  });
  it('a jump just before the ramp is still an ordinary jump, and switched off so is one on it', () => {
    expect(ride(1190, false).vy).toBe(CFG.jumpV);
    const was = CFG.kickerJump; CFG.kickerJump = 0;
    try { expect(ride(1220, false).vy).toBe(CFG.jumpV); } finally { CFG.kickerJump = was; }
  });
});

describe('a zig-zag fire escape is one line (T-29h)', () => {
  it('a grind that starts on the second-floor balcony rides the stair up to the third with no jump, as one grind', () => {
    const lv = new Sim({ seed: 3, skater: SKATERS[3], playerLevel: 1, course: 'street' }).level; lv.ensure(20000);
    const stair = lv.features.find(f => f.skin === 'fireescape' && f.h2 !== undefined)!, low = lv.features.find(f => f.x + f.w === stair.x && f.skin === 'fireescape')!, high = lv.joined(stair)!;
    expect(lv.joined(low)).toBe(stair); expect(high.h).toBe(FLOOR3_H);
    const sim = new Sim({ seed: 3, skater: SKATERS[3], playerLevel: 1, course: 'street' }); sim.level.ensure(20000); (sim.s as unknown as { invuln: number }).invuln = 1e9;
    sim.s.x = low.x + 20; sim.s.y = FLOOR2_H + 6; sim.s.vy = -40; sim.s.mode = 'air';
    const events: string[] = []; let onStair = false, top = 0;
    for (let i = 0; i < 600 && sim.s.x < high.x + 60; i++) {
      sim.s.balance = 0; sim.s.balanceVel = 0;
      for (const e of sim.step(NO_INPUT)) events.push(e.type);
      if (sim.s.grind?.id === stair.id) onStair = true;
      top = Math.max(top, sim.s.y);
    }
    expect(onStair).toBe(true);
    expect(sim.s.mode).toBe('grind'); expect(sim.s.grind?.id).toBe(high.id); expect(sim.s.y).toBe(FLOOR3_H); expect(top).toBe(FLOOR3_H);
    expect(events.filter(e => e === 'grindStart').length).toBe(1);
  });
  it('an ordinary rail that ends where another begins is still two rails', () => {
    const sim = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1 }); sim.level.features.length = 0; (sim.level as unknown as { genX: number }).genX = 1e9;
    const a = sim.level.add('rail', 300, 100, 40); sim.level.add('rail', 400, 100, 40);
    expect(sim.level.joined(a)).toBe(null);
  });
});

describe('a stacked fire escape (T-29i)', () => {
  const find = (seed: number) => {
    const sim = new Sim({ seed, skater: SKATERS[3], playerLevel: 1, course: 'street' }); sim.level.ensure(40000); (sim.s as unknown as { invuln: number }).invuln = 1e9;
    const stair = sim.level.features.find(f => f.block?.stack && f.h2 !== undefined);
    return stair ? { sim, stair, low: stair.block!.stack![0], high: stair.block!.stack![2] } : null;
  };
  const got = [1, 2, 3, 4, 5, 6, 7, 8].map(find).find(Boolean)!;
  const start = (hopAt: number) => {
    const { sim, stair, low, high } = find(sim0.seed)!;
    sim.s.x = low.x + 10; sim.s.y = FLOOR2_H + 6; sim.s.vy = -40; sim.s.mode = 'air';
    let rodeStair = false;
    for (let i = 0; i < 900 && sim.s.x < low.x + low.w - 20; i++) {
      sim.s.balance = 0; sim.s.balanceVel = 0;
      const mode = sim.s.mode as string, hop = hopAt > 0 && mode === 'grind' && sim.s.grind === low && sim.s.x >= hopAt;
      sim.step({ ...NO_INPUT, jumpPressed: hop, jumpHeld: hop || mode === 'air' });
      if (sim.s.grind === stair && (sim.s.mode as string) === 'grind') rodeStair = true;
    }
    return { sim, low, high, stair, rodeStair };
  };
  const sim0 = { seed: [1, 2, 3, 4, 5, 6, 7, 8].find(s => find(s))! };
  it('is laid out: two balconies on the same stretch of wall a storey apart, and the stair between them', () => {
    expect(got.low.x).toBe(got.high.x); expect(got.low.w).toBe(got.high.w);
    expect([got.low.h, got.high.h, got.stair.h, got.stair.h2]).toEqual([FLOOR2_H, FLOOR3_H, FLOOR2_H, FLOOR3_H]);
    expect(got.stair.join).toBeFalsy(); expect(got.high.join).toBe(true);
  });
  it('staying on the lower balcony rides straight under the stair', () => {
    const r = start(0);
    expect(r.rodeStair).toBe(false); expect(r.sim.s.grind).toBe(r.low); expect(r.sim.s.y).toBe(FLOOR2_H);
  });
  it('a hop where the stair leaves the balcony lands on its handrail, which carries TANK up onto the third floor', () => {
    const r = start(got.stair.x - 30);
    expect(r.rodeStair).toBe(true); expect(r.sim.s.mode).toBe('grind'); expect(r.sim.s.grind).toBe(r.high); expect(r.sim.s.y).toBe(FLOOR3_H);
  });
});

describe('T-32: trial ledges', () => {
  it('a ledge still stops you at its face, raised look or not', () => {
    for (const step of [undefined, 'raised'] as const) {
      const sim = mk();
      sim.level.add('ledge', 100, 200, 16).step = step;
      run(sim, 60);
      expect(sim.s.lives).toBe(CFG.lives - 1);
    }
  });
  it('T-32b: a set-back ledge is rolled straight past, and still grinds when landed on', () => {
    const past = mk();
    past.level.add('ledge', 100, 200, 16).step = 'setback';
    run(past, 180);
    expect(past.s.x).toBeGreaterThan(300);
    expect(past.s.lives).toBe(CFG.lives);
    expect(past.s.mode).toBe('ground');
    const on = mk();
    const f = on.level.add('ledge', 100, 300, 16); f.step = 'setback';
    while (on.s.x < 90) on.step(press({}));
    on.step(press({ jumpPressed: true }));
    let ground = false;
    for (let i = 0; i < 120 && on.s.mode !== 'grind'; i++) { on.step(press({})); if (on.s.mode === 'ground') ground = true; }
    expect(ground).toBe(false);
    expect(on.s.grind).toBe(f);
  });
  it('STEPS lays both kinds turn about, with and without a shop; no other course lays either', () => {
    const lv = new Sim({ seed: 4, skater: SKATERS[0], playerLevel: 1, course: 'steps' }).level;
    lv.ensure(9000);
    const ledges = lv.features.filter(f => f.kind === 'ledge'), shop = (f: typeof ledges[number]) => lv.features.some(g => g.skin === 'awning' && g.x < f.x + f.w && g.x + g.w > f.x);
    expect(ledges.slice(0, 8).map(f => f.step)).toEqual(['raised', 'setback', 'raised', 'setback', 'raised', 'setback', 'raised', 'setback']);
    expect(ledges.slice(0, 4).map(shop)).toEqual([true, true, false, false]);
    for (const course of ['street', 'stacks', 'stage', 'slopes'] as const) { const o = new Sim({ seed: 4, skater: SKATERS[0], playerLevel: 1, course }).level; o.ensure(9000); expect(o.features.some(f => f.step)).toBe(false); }
  });
});

describe('T-37: clear street where a high rail lets you down', () => {
  const hittable = (f: { kind: string; step?: string }) => f.kind === 'cone' || f.kind === 'barrier' || (f.kind === 'ledge' && f.step !== 'setback');
  const lay = (course: 'street' | 'stacks' | 'stage', seed: number) => { const lv = new Sim({ seed, skater: SKATERS[0], playerLevel: 1, course }).level; lv.ensure(40000); return lv.features.slice().sort((a, b) => a.x - b.x); };
  /** Nearest thing to hit after the end of each rail 60 or more up that has nothing grindable carrying on from it, less the rail's own pattern. */
  const worst = (fs: ReturnType<typeof lay>) => {
    let min = Infinity;
    for (const r of fs) {
      if (r.kind !== 'rail' || (r.h2 ?? r.h) < 60) continue;
      const end = r.x + r.w;
      if (fs.some(g => g !== r && (g.kind === 'rail' || g.kind === 'ledge') && g.x < end + 80 && g.x + g.w > end + 1)) continue;   // the line carries on: not where the pattern lets you down
      for (const o of fs) if (hittable(o) && o.x >= end && o.x - end < min) min = o.x - end;
    }
    return min;
  };
  it('nothing you can hit is laid within reach of a jump off the end plus half a second, on any course', () => {
    for (const course of ['street', 'stacks', 'stage'] as const) for (const seed of [1, 2, 3, 4, 5]) expect(worst(lay(course, seed))).toBeGreaterThan(390);
  });
  it('switched off, layouts are as they were: things do stand in the landing', () => {
    withTuning({ ...CFG, dropClear: 0 }, () => { let min = Infinity; for (const seed of [1, 2, 3, 4, 5]) min = Math.min(min, worst(lay('street', seed))); expect(min).toBeLessThan(330); });
  });
  it('a moved building keeps its fire escape joined and its block with it', () => {
    for (const seed of [1, 2, 3]) for (const f of lay('street', seed)) if (f.block && !f.block.stack) { expect(f.x).toBeGreaterThanOrEqual(f.block.x); expect(f.x + f.w).toBeLessThanOrEqual(f.block.x + f.block.w + 0.01); }
  });
});

describe('T-23b: buildings on a stage', () => {
  it('STAGE 1 has shops and blocks, none across a checkpoint or near the finish, and the bot still finishes it clean with every skater', () => {
    const def = STAGES[0];
    for (const skater of SKATERS) {
      const sim = new Sim({ seed: 9, skater, playerLevel: 1, course: 'stage', stage: def.id });
      const fs = sim.level.features;
      expect(fs.filter(f => f.skin === 'awning').length).toBeGreaterThan(2);
      for (const c of def.checkpoints) expect(fs.some(f => f.x < c + 140 && f.x + f.w > c - 60)).toBe(false);
      expect(fs.every(f => f.x + f.w < def.length - 300)).toBe(true);
      runBot(sim, 200);
      expect(sim.s.finished).toBe(true);
      expect(sim.s.lives).toBe(CFG.lives);
    }
  });
});
