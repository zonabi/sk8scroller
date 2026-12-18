import type { Course } from './level';
import { CFG, DEFAULTS as DEFAULTS_NOW, RETIRED, RULESET, recordedTuning, withTuning } from './config';
import { isObstacle, topY } from './level';
import { HOLD_BIT, Sim, type Dir, type Input, type Mode, type SimEvent } from './sim';
import { skaterById } from './skaters';
import { TRICKS, trickForSlot } from './tricks';

/**
 * Run recording. The sim is deterministic, so a run is fully described by its options plus the
 * input of every step. Replaying that gives back the exact run — every jump that didn't register,
 * every bail — which is how playtest feedback gets investigated instead of guessed at.
 *
 * Caveat: a recording only replays exactly on the code and tuning it was made with. `cfg` is
 * stored so the analyser can say when tuning has changed since.
 */
export interface Recording {
  v: 1;
  app: string; // package version that made it
  /**
   * ER-A1: the ruleset it was played under (`RULESET` in core/config.ts). Absent in everything up to 0.30.0: see `rulesetOf`.
   * A run of ruleset 1 replays exactly on the tag v0.30.0 and not here — the switches that carried its rules are gone.
   */
  ruleset?: number;
  at: string; // ISO time
  device: string; // user agent + screen, for context
  /** ER-D1: a random name for the browser that made it, on runs sent from a testers' build (so one tester's runs can be read together). */
  who?: string;
  seed: number;
  skaterId: string;
  playerLevel: number;
  longRail: boolean;
  /** Which course (absent in recordings made before there was a choice = 'street'). */
  course?: Course;
  /** Which stage, when the course is 'stage'. */
  stage?: string;
  cfg: Record<string, number>;
  /** Run-length encoded steps: [count, flags, balance×100] triples, flattened. */
  steps: number[];
  /**
   * T-35: how the run performed on the device, measured by the game as it played (absent in older recordings).
   * Frame times are the gaps between frames as the browser delivered them, so they include everything, not just our code.
   */
  perf?: {
    frames: number;
    fps: number;
    avgMs: number;
    p95Ms: number;
    worstMs: number;
    /** Share of play time spent in frames longer than 22 ms, percent. */
    slowPct: number;
    /** Our own code per frame (step + draw), ms. */
    cpuMs: number;
    /** The picture: art units across × down, world zoom, sharpness step, and whether the phone was upright. */
    view: string;
    /** Page load to first menu frame, ms, and its steps. */
    bootMs: number;
    boot: string;
    /** Frames longer than 33 ms: [seconds into the run, ms], flattened; the first 30. */
    hitches: number[];
    /**
     * T-35a: the frame clock as the browser gave it, unsmoothed, the run's first second included (the numbers above are from
     * the engine's 10-frame average and skip that second). `late` counts frames over 25 ms. Absent before 0.27.3.
     */
    raw?: { frames: number; avgMs: number; p95Ms: number; worstMs: number; late: number };
    /**
     * T-35a: per 10 s of play, flattened [frames that took no sim step, frames that took two or more, frames over 25 ms,
     * the time owed to the sim as the window opened in hundredths of a step]. A frame with no step shows the same picture twice
     * and the next one jumps: stutter at a steady frame rate.
     */
    pace?: number[];
    /**
     * T-35b: how many numbers a window of `pace` has. 5 since 0.27.4: the fifth counts frames with no step right after a frame
     * with no step (on a 120 Hz screen every other frame has none, so that is what a stutter is there). Absent = 4 (0.27.3).
     */
    paceFields?: number;
  };
  /** Step indices the player flagged with "that felt wrong". */
  marks: number[];
  /** What the live run ended with — replay must reproduce this. */
  result: {
    steps: number;
    score: number;
    distance: number;
    lives: number;
    over: boolean;
    /** stages: crossed the finish line */ finished?: boolean;
  };
}

const DIRS: (Dir | null)[] = [null, 'up', 'down', 'left', 'right'];
// bit layout: 1 jumpPressed · 2 jumpHeld · 4-16 trick · 32 push · 64 turn · 128 drop · 256-2048 trick buttons down (P-25: up, down, left, right)
// (new bits must be added above the old ones so old recordings still decode: a recording from before P-25 has none of the top four, which is "no button held")
const pack = (i: Input): number =>
  (i.jumpPressed ? 1 : 0) |
  (i.jumpHeld ? 2 : 0) |
  (DIRS.indexOf(i.trick) << 2) |
  (i.push ? 32 : 0) |
  (i.turn ? 64 : 0) |
  (i.drop ? 128 : 0) |
  (((i.trickDown ?? 0) & 15) << 8);
const unpack = (flags: number, bal: number): Input => ({
  jumpPressed: !!(flags & 1),
  jumpHeld: !!(flags & 2),
  trick: DIRS[(flags >> 2) & 7],
  balance: bal / 100,
  push: !!(flags & 32),
  turn: !!(flags & 64),
  drop: !!(flags & 128),
  trickDown: (flags >> 8) & 15,
});

export class Recorder {
  private steps: number[] = [];
  private n = 0;
  readonly marks: number[] = [];
  /** Feed every live input through this and give the RETURNED input to the sim (balance is quantised so replay is exact). */
  push(i: Input): Input {
    const bal = Math.round(Math.max(-1, Math.min(1, i.balance)) * 100),
      flags = pack(i),
      s = this.steps,
      k = s.length - 3;
    if (k >= 0 && s[k + 1] === flags && s[k + 2] === bal) s[k]++;
    else s.push(1, flags, bal);
    this.n++;
    i.balance = bal / 100;
    return i;
  }
  mark(): void {
    if (this.marks[this.marks.length - 1] !== this.n) this.marks.push(this.n);
  }
  get length(): number {
    return this.n;
  }
  finish(
    meta: Pick<Recording, 'app' | 'device' | 'seed' | 'skaterId' | 'playerLevel' | 'longRail' | 'course' | 'stage' | 'perf'>,
    sim: Sim,
  ): Recording {
    // the one clock read in src/core: a label on the saved file, never read by the sim or the replay
    // eslint-disable-next-line no-restricted-globals
    const at = new Date().toISOString();
    return {
      v: 1,
      ruleset: RULESET,
      at,
      ...meta,
      cfg: { ...CFG },
      steps: this.steps,
      marks: this.marks,
      result: {
        steps: this.n,
        score: sim.totalScore,
        distance: sim.distance,
        lives: sim.s.lives,
        over: sim.s.mode === 'over',
        ...(sim.s.finished ? { finished: true } : {}),
      },
    };
  }
}

export function* inputsOf(rec: Recording): Generator<Input> {
  for (let k = 0; k < rec.steps.length; k += 3) for (let c = 0; c < rec.steps[k]; c++) yield unpack(rec.steps[k + 1], rec.steps[k + 2]);
}
/**
 * ER-A1: the ruleset a recording was made under. One that does not say (everything up to 0.30.0) is of ruleset 2 when it was
 * played with every switch that ruleset retired at the value it was frozen at — a run on the defaults from 0.27.0 on — and
 * of ruleset 1 otherwise.
 */
export const rulesetOf = (rec: Recording): number => rec.ruleset ?? (Object.entries(RETIRED).every(([k, v]) => rec.cfg[k] === v) ? 2 : 1);
/** Can this build replay it? Only a recording of its own ruleset. */
export const replayable = (rec: Recording): boolean => rulesetOf(rec) === RULESET;
export const simFor = (rec: Recording): Sim =>
  new Sim({
    seed: rec.seed,
    skater: skaterById(rec.skaterId),
    playerLevel: rec.playerLevel,
    longRail: rec.longRail,
    course: rec.course,
    stage: rec.stage,
  });

// ---- analysis -------------------------------------------------------------------------------

export interface Finding {
  t: number;
  kind: string;
  detail: string;
}
export interface Analysis {
  exact: boolean; // replay reproduced the recorded result
  /** ER-A1: the recording is of another ruleset: nothing below is to be trusted, and `exact` is false. */
  foreign: boolean;
  tuningChanged: string[]; // settings this run was played with that differ from the current game
  seconds: number;
  distance: number;
  score: number;
  counts: Record<string, number>;
  timeIn: Record<Mode, number>;
  bails: Finding[];
  ignoredJumps: Finding[];
  ignoredTricks: Finding[];
  grinds: { t: number; seconds: number; tricks: string[]; end: string; maxLean: number }[];
  marks: { t: number; context: string[] }[];
  log: Finding[]; // every event, for context around a moment
}

const ms = (steps: number) => Math.round(steps * CFG.dt * 1000);

/** Replays a recording (under the tuning it was played with) and extracts the things that explain how a run *felt*. */
/** T-35a: frames of a run that took no sim step or more than one (stutter at a steady frame rate); -1 when the recording has no count. */
export function unevenFrames(rec: Recording): number {
  const p = rec.perf?.pace;
  if (!p) return -1;
  const f = rec.perf?.paceFields ?? 4,
    fast = fastScreen(rec);
  let n = 0;
  // on a fast screen a frame with no step is the normal beat: count two-step frames and (when recorded) two still frames in a row
  for (let i = 0; i < p.length; i += f) n += fast ? p[i + 1] + (f > 4 ? p[i + 4] : 0) : p[i] + p[i + 1];
  return n;
}
/** A screen that shows more than one frame per sim step (90 Hz and up), going by the unsmoothed frame clock. */
const fastScreen = (rec: Recording): boolean => (rec.perf?.raw?.avgMs ?? 16.7) < 12;
/**
 * The bar for smoothness (CLAUDE.md, set 2026-12-14 on 0.27.4), applied to one recording. Four checks, each true, false, or
 * null when the recording does not carry what it needs (the unsmoothed clock and the beat came with 0.27.3):
 *  - `uneven`: frames that took no sim step or two are no more than the run's frames over 25 ms, and under 1% of its frames;
 *  - `slow`: under 1% of the time in slow frames;
 *  - `code`: our own code under 3 ms a frame;
 *  - `clock`: the unsmoothed clock's average within 0.05 ms of the screen's beat (16.67 at 60 Hz, 8.33 at 120).
 * `held` is the device's state, not the game's: the whole run at or under about 30 frames a second with our code inside its
 * budget (an iPhone in Low Power Mode, a hot or throttled device). Such a run fails the bar and is not a regression — rule
 * the device out first. `verdict`: 'pass', 'fail', 'held', 'partial' (what could be checked passed, something could not be),
 * or 'no data'.
 */
export interface PerfBar {
  verdict: 'pass' | 'fail' | 'held' | 'partial' | 'no data';
  uneven: boolean | null;
  slow: boolean | null;
  code: boolean | null;
  clock: boolean | null;
  held: boolean;
  /** What failed, in words, for a report line. */
  why: string[];
}
export function perfBar(rec: Recording): PerfBar {
  const p = rec.perf,
    b: PerfBar = { verdict: 'no data', uneven: null, slow: null, code: null, clock: null, held: false, why: [] };
  if (!p) return b;
  b.slow = p.slowPct < 1;
  b.code = p.cpuMs < 3;
  if (!b.slow) b.why.push(`${p.slowPct}% of the time in slow frames`);
  if (!b.code) b.why.push(`our code ${p.cpuMs} ms a frame`);
  const u = unevenFrames(rec);
  if (p.raw && u >= 0) {
    b.uneven = u <= p.raw.late && u < p.raw.frames * 0.01;
    if (!b.uneven) b.why.push(`${u} uneven frames of ${p.raw.frames} (${p.raw.late} late)`);
  }
  if (p.raw) {
    const beat = fastScreen(rec) ? 1000 / 120 : 1000 / 60;
    b.clock = Math.round(Math.abs(p.raw.avgMs - beat) * 100) <= 5;
    if (!b.clock) b.why.push(`frame clock averages ${p.raw.avgMs} ms against a ${beat.toFixed(2)} ms beat`);
  }
  b.held = p.fps <= 31 && p.cpuMs < 3 && p.slowPct > 50;
  const checks = [b.uneven, b.slow, b.code, b.clock];
  b.verdict = b.held ? 'held' : checks.includes(false) ? 'fail' : checks.includes(null) ? 'partial' : 'pass';
  return b;
}
export function analyse(rec: Recording): Analysis {
  return withTuning(rec.cfg, () => analyseNow(rec));
}

function analyseNow(rec: Recording): Analysis {
  const played = recordedTuning(rec.cfg);
  const sim = simFor(rec),
    s = sim.s;
  const a: Analysis = {
    exact: false,
    foreign: !replayable(rec),
    tuningChanged: (Object.keys(played) as (keyof typeof played)[])
      .filter(k => played[k] !== DEFAULTS_NOW[k])
      .map(k => `${k}=${played[k]} (now ${DEFAULTS_NOW[k]})`),
    seconds: 0,
    distance: 0,
    score: 0,
    counts: {},
    timeIn: { ground: 0, air: 0, grind: 0, bail: 0, over: 0 },
    bails: [],
    ignoredJumps: [],
    ignoredTricks: [],
    grinds: [],
    marks: [],
    log: [],
  };
  const bump = (k: string) => {
    a.counts[k] = (a.counts[k] ?? 0) + 1;
  };
  const pendingJumps: { step: number; t: number; why: string }[] = [];
  const groundSwipes: { step: number; t: number; dir: Dir }[] = [];
  let heldSecs = 0;
  let step = 0,
    leftGroundAt = -1,
    airByJump = false,
    grind: Analysis['grinds'][number] | null = null,
    lastBalIn = 0,
    balInSteps = 0;

  for (const input of inputsOf(rec)) {
    const before: Mode = s.mode,
      t = s.t,
      hadTrick = !!s.airTrick,
      grindTrick = s.grindTrick;
    a.timeIn[before] += CFG.dt;
    if (before === 'grind') {
      balInSteps++;
      if (Math.abs(input.balance) > 0.05) lastBalIn++;
    }

    // inputs that did nothing — the raw material for "it didn't respond"
    if (input.jumpPressed && before !== 'ground' && before !== 'grind' && !(before === 'air' && s.coyote > 0)) {
      const sinceLeft = step - leftGroundAt;
      const why =
        before === 'bail'
          ? 'during a bail'
          : !airByJump && sinceLeft <= 12
            ? `${ms(sinceLeft)} ms after rolling off an edge (coyote time would catch ≤ ~100 ms)`
            : 'in the air';
      pendingJumps.push({ step, t, why });
    }
    if (input.trick) {
      let why = '';
      if (before === 'ground') {
        if (CFG.preJumpMs > 0) groundSwipes.push({ step, t, dir: input.trick });
        else why = 'on the ground (tricks only work in the air or on a rail)';
      } else if (before === 'air' && hadTrick) {
        if (s.airTrick!.timeLeft * 1000 > CFG.trickBufferMs + 17)
          why = `while ${TRICKS[s.airTrick!.id].name} was still going (${Math.round(s.airTrick!.timeLeft * 1000)} ms left${CFG.trickBufferMs ? ', beyond the queue window' : ''})`;
      } else if (before === 'air' && !trickForSlot('air', input.trick, rec.playerLevel))
        why = `no air trick unlocked for swipe ${input.trick} at level ${rec.playerLevel}`;
      else if (before === 'grind' && !trickForSlot('grind', input.trick, rec.playerLevel))
        why = `no grind unlocked for swipe ${input.trick} at level ${rec.playerLevel}`;
      else if (before === 'grind' && trickForSlot('grind', input.trick, rec.playerLevel)!.id === grindTrick)
        why = `already in that grind (${TRICKS[grindTrick!].name})`;
      else if (before === 'bail' || before === 'over') why = 'during a bail';
      if (why) {
        a.ignoredTricks.push({ t, kind: `swipe ${input.trick}`, detail: why });
        bump('ignored trick swipes');
      }
    }

    const speed = s.speed,
      vyBefore = s.vy,
      trickLeft = s.airTrick?.timeLeft ?? 0,
      trickId = s.airTrick?.id,
      gTime = s.grindTime;
    // P-25: was a grab being held going into this step with its button still down? (then a sketchy landing on it is "held into the ground")
    const holding = !!s.airTrick?.holding && !!((input.trickDown ?? 0) & HOLD_BIT[s.airTrick.dir]),
      heldFor = s.airTrick?.held ?? 0;
    const events: SimEvent[] = sim.step(input);
    step++;

    // ground swipes: fine if a take-off followed inside the window, otherwise they did nothing
    if (groundSwipes.length) {
      const took = events.some(e => e.type === 'jump' || e.type === 'launch');
      for (let i = groundSwipes.length - 1; i >= 0; i--) {
        const g = groundSwipes[i],
          age = (step - 1 - g.step) * CFG.dt * 1000;
        if (took && age <= CFG.preJumpMs) groundSwipes.splice(i, 1);
        else if (age > CFG.preJumpMs) {
          a.ignoredTricks.push({ t: g.t, kind: `swipe ${g.dir}`, detail: 'on the ground, no jump followed in time' });
          bump('ignored trick swipes');
          groundSwipes.splice(i, 1);
        }
      }
    }
    for (const e of events) {
      bump(e.type);
      const tag =
        'trickId' in e
          ? ('fakie' in e && e.fakie ? 'Fakie ' : '') +
            TRICKS[e.trickId].name +
            ('held' in e && e.held ? ` held ${e.held.toFixed(2)} s` : '')
          : e.type === 'turn'
            ? e.fakie
              ? 'to fakie'
              : 'to forward'
            : e.type === 'bank'
              ? `+${e.points} (${e.count} tricks ×${e.mult})`
              : e.type === 'bail'
                ? e.reason
                : '';
      if (e.type === 'airTrickDone' && e.held) {
        bump('grabs held');
        heldSecs += e.held;
      }
      a.log.push({ t: s.t, kind: e.type, detail: tag });
      if (e.type === 'jump' || e.type === 'launch') {
        airByJump = true;
      }
      if (e.type === 'land') {
        // a jump pressed shortly before touching down = the classic "jump didn't register"
        for (const p of pendingJumps) {
          const early = step - p.step;
          a.ignoredJumps.push({
            t: p.t,
            kind: 'jump',
            detail:
              p.why === 'in the air'
                ? `${ms(early)} ms before landing${early <= 9 ? ' — a jump buffer (~150 ms) would have caught this' : ''}`
                : p.why,
          });
          bump('ignored jump presses');
        }
        pendingJumps.length = 0;
      }
      if (e.type === 'grindStart') {
        grind = { t: s.t, seconds: 0, tricks: [TRICKS[e.trickId].name], end: '', maxLean: 0 };
        lastBalIn = 0;
        balInSteps = 0;
      }
      if (e.type === 'switchUp' && grind) grind.tricks.push(TRICKS[e.trickId].name);
      if (e.type === 'bail') {
        let detail = '';
        if (e.reason === 'sketchy')
          detail = holding
            ? `landed still holding ${TRICKS[trickId!]?.name ?? 'a grab'} (held ${heldFor.toFixed(2)} s): let go before touching down`
            : `landed with ${TRICKS[trickId!]?.name ?? 'a trick'} ${Math.round(trickLeft * 1000)} ms from finished`;
        else if (e.reason === 'stairs')
          detail = `${before === 'air' ? 'landed on the steps of' : 'rolled down'} a stair at speed ${Math.round(speed)} — it is for its handrail or a jump from the top`;
        else if (e.reason === 'balance')
          detail = `fell off after ${gTime.toFixed(1)} s in ${TRICKS[grindTrick!]?.name}; balance input on ${balInSteps ? Math.round((lastBalIn / balInSteps) * 100) : 0}% of grind frames`;
        else {
          const f = sim.level.near(s.x, 30).find(o => isObstacle(o) || o.kind === 'ledge');
          // the rule tests the skater's height against the thing's top over the street (its own height plus the ground it stands on),
          // at the step of the hit: print those, not the height a step earlier against the thing's bare height
          const top = f ? topY(f) : 0,
            far = !!f && s.x > f.x && vyBefore < 0;
          detail = `hit ${f?.kind ?? 'obstacle'} while ${before === 'air' ? `in the air${far ? ', coming down on its far end' : ''} (${Math.max(0, top - s.y).toFixed(1)} too low: at ${s.y.toFixed(1)}, its top is ${f ? Math.round(top) : '?'})` : before === 'ground' ? 'rolling — no jump' : before} at speed ${Math.round(speed)}`;
        }
        a.bails.push({ t: s.t, kind: e.reason, detail });
        if (grind) {
          grind.end = 'bail';
          grind.seconds = gTime;
          a.grinds.push(grind);
          grind = null;
        }
        for (const p of pendingJumps) {
          a.ignoredJumps.push({ t: p.t, kind: 'jump', detail: `${p.why}, then bailed` });
          bump('ignored jump presses');
        }
        pendingJumps.length = 0;
      }
    }
    if (before === 'grind' && grind) {
      grind.maxLean = Math.max(grind.maxLean, Math.abs(s.balance));
      if (s.mode !== 'grind' && s.mode !== 'bail') {
        grind.seconds = gTime;
        grind.end = events.some(e => e.type === 'jump') ? 'jumped off' : events.some(e => e.type === 'drop') ? 'dropped off' : 'rail ended';
        a.grinds.push(grind);
        grind = null;
      }
    }
    if ((before === 'ground' || before === 'grind') && s.mode === 'air') {
      leftGroundAt = step;
      airByJump = events.some(e => e.type === 'jump' || e.type === 'launch');
    }
  }

  if (heldSecs > 0) a.counts['seconds of grab held'] = Math.round(heldSecs * 10) / 10;
  a.seconds = s.t;
  a.distance = sim.distance;
  a.score = sim.totalScore;
  a.exact =
    !a.foreign &&
    step === rec.result.steps &&
    sim.totalScore === rec.result.score &&
    sim.distance === rec.result.distance &&
    s.lives === rec.result.lives;
  for (const m of rec.marks) {
    const t = m * CFG.dt;
    a.marks.push({
      t,
      context: a.log.filter(e => e.t > t - 3 && e.t <= t + 0.5).map(e => `${e.t.toFixed(2)}s ${e.kind}${e.detail ? ' ' + e.detail : ''}`),
    });
  }
  return a;
}

/** Plain-text report for a human or an agent to read. */
export function report(rec: Recording, a: Analysis = analyse(rec)): string {
  const L: string[] = [],
    f = (x: Finding) => `  ${x.t.toFixed(2).padStart(7)}s  ${x.kind.padEnd(11)} ${x.detail}`;
  L.push(
    `RUN ${rec.at}  v${rec.app}  skater ${rec.skaterId}  level ${rec.playerLevel}  seed ${rec.seed}${rec.longRail ? '  (+practice rail)' : ''}`,
  );
  L.push(`device: ${rec.device}`);
  if (rec.perf) {
    const p = rec.perf;
    L.push(
      `performance: ${p.fps} fps · avg ${p.avgMs} ms · p95 ${p.p95Ms} ms · worst ${p.worstMs} ms · ${p.slowPct}% of the time in slow frames · our code ${p.cpuMs} ms a frame · ${p.view}`,
    );
    L.push(`boot: ${p.bootMs} ms — ${p.boot}`);
    if (p.hitches.length) {
      const h: string[] = [];
      for (let i = 0; i < p.hitches.length; i += 2) h.push(`${p.hitches[i]}s ${p.hitches[i + 1]} ms`);
      L.push(`hitches (frames over 33 ms): ${h.join(' · ')}`);
    }
    if (p.raw)
      L.push(
        `frame clock, unsmoothed, first second included: ${p.raw.frames} frames · avg ${p.raw.avgMs} ms · p95 ${p.raw.p95Ms} ms · worst ${p.raw.worstMs} ms · ${p.raw.late} over 25 ms`,
      );
    if (p.pace?.length) {
      const w: string[] = [];
      const n = p.paceFields ?? 4;
      for (let i = 0; i < p.pace.length; i += n)
        w.push(`${p.pace[i]}${n > 4 ? `(${p.pace[i + 4]})` : ''}/${p.pace[i + 1]}/${p.pace[i + 2]} @${p.pace[i + 3]}`);
      L.push(
        `frame beat per 10 s — no step${n > 4 ? ' (two in a row)' : ''} / two or more / over 25 ms @ owed to the sim, % of a step: ${w.join(' · ')}`,
      );
      L.push(
        fastScreen(rec)
          ? `uneven frames: ${unevenFrames(rec)} (a fast screen: a frame with no step is its normal beat, so two-step frames${n > 4 ? ' and two still frames in a row' : ''} are counted)`
          : `uneven frames: ${unevenFrames(rec)} (no step, or two or more)`,
      );
    }
  }
  L.push(
    a.exact
      ? 'replay: exact match with the live run'
      : a.foreign
        ? `replay: NOT REPLAYABLE HERE — recorded under ruleset ${rulesetOf(rec)} (app ${rec.app}), this build plays ruleset ${RULESET}. Check out the tag v0.30.0 to replay a ruleset 1 run exactly; everything below is this build's rules applied to its inputs and means little`
        : `replay: DOES NOT MATCH the live run (recorded score ${rec.result.score}, replay ${a.score}) — a change leaked outside its switch; treat details below as approximate`,
  );
  if (a.tuningChanged.length) L.push(`played with settings that differ from the current game: ${a.tuningChanged.join(', ')}`);
  L.push(
    `\n${a.seconds.toFixed(1)} s · ${a.distance} m · score ${a.score} · ended ${rec.result.finished ? 'at the finish line' : rec.result.over ? 'by running out of lives' : 'early (quit)'}`,
  );
  const tot = a.seconds || 1;
  L.push(`time: ${(['ground', 'air', 'grind', 'bail'] as const).map(m => `${m} ${Math.round((a.timeIn[m] / tot) * 100)}%`).join(' · ')}`);
  L.push(
    `counts: ${Object.entries(a.counts)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ')}`,
  );
  L.push(`\nBAILS (${a.bails.length})`);
  a.bails.forEach(b => L.push(f(b)));
  L.push(`\nJUMP PRESSES THAT DID NOTHING (${a.ignoredJumps.length})`);
  a.ignoredJumps.forEach(b => L.push(f(b)));
  L.push(`\nTRICK SWIPES THAT DID NOTHING (${a.ignoredTricks.length})`);
  a.ignoredTricks.forEach(b => L.push(f(b)));
  L.push(`\nGRINDS (${a.grinds.length})`);
  a.grinds.forEach(g =>
    L.push(
      `  ${g.t.toFixed(2).padStart(7)}s  ${g.seconds.toFixed(1)} s  ${g.tricks.join(' → ')}  — ${g.end}, max lean ${Math.round(g.maxLean * 100)}%`,
    ),
  );
  if (a.marks.length) {
    L.push(`\nPLAYER FLAGS (${a.marks.length}) — "that felt wrong", with the 3 s before`);
    a.marks.forEach(m => {
      L.push(`  flag at ${m.t.toFixed(2)}s`);
      m.context.forEach(c => L.push(`      ${c}`));
    });
  }
  return L.join('\n');
}
