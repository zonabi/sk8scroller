import { CFG, type Tuning } from './config';
import { BODY_H, Level, isGrindable, isObstacle, railY, topY, type Course, type Feature, type PickupKind } from './level';
import { Rng } from './rng';
import { stageById, type StageDef } from './stage';
import type { SkaterDef } from './skaters';
import { TRICKS, trickForSlot } from './tricks';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Mode = 'ground' | 'air' | 'grind' | 'bail' | 'over';

/** One fixed step of player intent. The game layer (touch/keys/tilt) and the bot both produce this. */
export interface Input {
  jumpPressed: boolean;
  jumpHeld: boolean;
  trick: Dir | null;
  /** -1..1, pushes the grind balance left/right. */
  balance: number;
  /** Push for a burst of speed (ground only). */
  push: boolean;
  /** Turn round: forward ⇄ fakie (ground only). */
  turn: boolean;
  /** P-17: step down off the rail or ledge you are grinding. */
  drop: boolean;
  /**
   * P-25: which trick buttons are down right now, as bits (`HOLD_BIT`: up 1 · down 2 · left 4 · right 8). `trick` is the press
   * (one step); this is the button staying down, and it is what holds a grab. Absent or 0 = none (every recording made before
   * P-25, and the bots).
   */
  trickDown?: number;
}
/** P-25: the bit of `Input.trickDown` for each trick direction. */
export const HOLD_BIT: Readonly<Record<Dir, number>> = { up: 1, down: 2, left: 4, right: 8 };
export const NO_INPUT: Input = { jumpPressed: false, jumpHeld: false, trick: null, balance: 0, push: false, turn: false, drop: false };

export interface ComboEntry {
  trickId: string;
  name: string;
  points: number;
}
export type SimEvent =
  | { type: 'jump' }
  | { type: 'drop' }
  | { type: 'launch' }
  | { type: 'land' }
  | { type: 'push' }
  | { type: 'turn'; fakie: boolean }
  | { type: 'grindStart'; trickId: string; fakie?: boolean }
  | { type: 'switchUp'; trickId: string; fakie?: boolean }
  /** `held` (P-25): seconds a grab was held past its normal length, when it was. */
  | { type: 'airTrickStart'; trickId: string }
  | { type: 'airTrickDone'; trickId: string; fakie?: boolean; held?: number }
  /** `count`: how many tricks were in the combo. `mult` (P-28): what it was multiplied by. */
  | { type: 'bank'; points: number; count: number; mult: number }
  /** `stairs` (T-41): rolled down a stair with `stairSlam` on. */
  | { type: 'bail'; reason: BailReason }
  /** T-41: bumped down a stair with `stairSlam` off — the rough ride: speed and the combo lost, no life. Once per stair. */
  | { type: 'stairs' }
  | { type: 'over' }
  /** Stages (T-23). `index` is the checkpoint number from 0; a respawn at the start line is -1. */
  | { type: 'checkpoint'; index: number }
  | { type: 'respawn'; index: number }
  | { type: 'finish' }
  /** T-26: a pick-up was collected. */
  | { type: 'pickup'; kind: PickupKind; id: number };

export type BailReason = 'obstacle' | 'balance' | 'sketchy' | 'stairs';

export interface SimState {
  /** T-26: how many of each lasting pick-up have been collected this stage (they last until the stage ends). */
  boosts: { balance: number; air: number };
  t: number;
  x: number;
  y: number;
  vy: number;
  speed: number;
  mode: Mode;
  grind: Feature | null;
  grindTrick: string | null;
  grindTime: number;
  /** Seconds in the current stance (resets on lock-on and on every switch-up). */
  stanceTime: number;
  /** P-15: seconds since the last switch-up in this grind (large before the first one). */
  switchAge: number;
  /** P-15a: how many rushed switch-ups in a row so far in this grind. */
  rushChain: number;
  /** P-17: id of the rail just dropped from, so the fall doesn't lock straight back onto it (-1 = none). */
  dropFrom: number;
  /** Seconds of grinding that count toward "harder the longer you grind". Equals grindTime unless P-18 carried some over. */
  fatigue: number;
  /** P-18: when the last grind was left, and the balance it was left in (carried into the next lock-in). */
  leftAt: number;
  leftBalance: number;
  leftVel: number;
  leftFatigue: number;
  balance: number;
  balanceVel: number;
  /** `held` (P-25): seconds a grab has been held past its normal length; `holding`: its button is down and it is being held right now. */
  airTrick: { id: string; timeLeft: number; dir: Dir; age: number; fakie: boolean; held: number; holding: boolean } | null;
  /** Most recent trick swipe made in the air and how long ago (seconds); cleared on touchdown. */
  swipeDir: Dir | null;
  swipeAge: number;
  /** Direction of the last air trick completed during this airtime. */
  doneDir: Dir | null;
  /** A swipe waiting for the current air trick to finish (P-04), and its age in seconds. */
  queuedDir: Dir | null;
  queuedTurn: boolean;
  queuedAge: number;
  /** Seconds left in which a jump still works after a rail ran out (P-04). */
  coyote: number;
  /** Last trick swipe made on the ground and its age in seconds (P-07). */
  groundSwipe: Dir | null;
  groundSwipeAge: number;
  /** Seconds of push boost left, and seconds until the next push is allowed (P-05). */
  pushT: number;
  pushCd: number;
  /** P-23a: seconds since the last push was made (large before the first one, and after a slam). */
  pushAge: number;
  /** T-24c: seconds spent rolling uphill without a break (back to 0 on flat or downhill ground, and after a slam). */
  uphill: number;
  /** Rolling backwards (still travelling right). grindFakie = stance when the current grind was locked (P-06). */
  fakie: boolean;
  grindFakie: boolean;
  turnCd: number;
  /** Seconds since the last turn, for undoing one that was really a pre-jump swipe. */
  turnAge: number;
  combo: ComboEntry[];
  comboTimer: number;
  score: number;
  bestCombo: number;
  /** T-27d: the biggest multiplier a banked combo of this run was given, and what that was when the last checkpoint was passed (a restart goes back to it, like the score). */
  bestMult: number;
  checkpointMult: number;
  lives: number;
  invuln: number;
  bailTimer: number;
  /** How many times this run has slammed. */
  bails: number;
  /** Stages (T-23): last checkpoint passed (-1 = none yet), the banked score at that moment, times sent back, and whether the line is crossed. */
  checkpoint: number;
  checkpointScore: number;
  continues: number;
  finished: boolean;
  /** T-26: how many pick-ups have been collected this stage, of `level.pickups.length`. */
  picked: number;
}

export interface SimOptions {
  seed: number;
  skater: SkaterDef;
  playerLevel: number;
  /** Practice aid (?rail): one very long rail about 10 seconds into the run. */
  longRail?: boolean;
  /** Which course to skate (default 'street'). The tutorial course never costs a life. */
  course?: Course;
  /** Which stage, when the course is 'stage' (default: the first). */
  stage?: string;
  /** ER-A3: the tuning this run is played with (default: the live values, `CFG`). The level and the bots take it from the sim. */
  cfg?: Tuning;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Difficulty of the default lock-in grind; other stances are measured against it. */
const EASIEST = 0.8;

/** P-28: how many different tricks are in a combo. A fakie version is its own trick (its id starts 'fakie-'). */
export function comboKinds(combo: readonly ComboEntry[]): number {
  let n = 0;
  for (let i = 0; i < combo.length; i++) {
    let seen = false;
    for (let j = 0; j < i; j++)
      if (combo[j].trickId === combo[i].trickId) {
        seen = true;
        break;
      }
    if (!seen) n++;
  }
  return n;
}
/**
 * What a combo is multiplied by. Give it the combo itself: since P-28 that is the number of DIFFERENT
 * tricks in it, up to the cap (P-21); before, the number of tricks. A bare number is taken as that count already worked out.
 * Allocates nothing, so the HUD can call it every frame.
 */
export const comboMult = (combo: readonly ComboEntry[] | number, cfg: Tuning = CFG): number => {
  const n = typeof combo === 'number' ? combo : comboKinds(combo);
  return cfg.comboMultCap > 0 ? Math.min(n, cfg.comboMultCap) : n;
};
/** P-25: what a grab held `held` seconds past its normal length is worth, as a multiple of the trick's own points. */
export const grabBonus = (held: number, cfg: Tuning = CFG): number => 1 + cfg.grabHoldRate * Math.max(0, held);

/** Score of a combo: repeated tricks decay, then everything is multiplied (`comboMult`: by the number of different tricks since P-28, capped by P-21). */
export function comboValue(combo: ComboEntry[], cfg: Tuning = CFG): number {
  const seen: Record<string, number> = {};
  let sum = 0;
  for (const e of combo) {
    const n = seen[e.trickId] ?? 0;
    sum += e.points * cfg.repeatPenalty ** n;
    seen[e.trickId] = n + 1;
  }
  return Math.round(sum * comboMult(combo, cfg));
}

/**
 * The whole game, with no rendering and no browser APIs. Deterministic for a given
 * seed + input sequence, so it can be unit-tested and bot-played headlessly.
 */
export class Sim {
  readonly level: Level;
  readonly s: SimState;
  private readonly rng: Rng;
  readonly skater: SkaterDef;
  readonly playerLevel: number;
  private readonly freeLives: boolean;
  /** The stage being skated, or null on the endless courses and the tutorial. */
  readonly stage: StageDef | null;

  /** ER-A3: the tuning in force for this run: the live `CFG` unless the run was given its own. Every rule reads this, never the global. */
  readonly cfg: Tuning;

  constructor(opts: SimOptions) {
    this.cfg = opts.cfg ?? CFG;
    this.stage = opts.course === 'stage' ? stageById(opts.stage) : null;
    // a stage's layout is its own; the run's seed still drives everything that is not layout
    this.level = this.stage
      ? new Level(this.stage.layoutSeed, {
          course: 'stage',
          stage: this.stage,
          cfg: this.cfg,
        })
      : new Level(opts.seed, { longRailAt: opts.longRail ? 1350 : 0, course: opts.course, cfg: this.cfg });
    this.freeLives = opts.course === 'tutorial';
    this.rng = new Rng(opts.seed ^ 0x9e3779b9);
    this.skater = opts.skater;
    this.playerLevel = opts.playerLevel;
    this.s = {
      t: 0,
      x: 0,
      y: 0,
      vy: 0,
      speed: this.cfg.baseSpeed * opts.skater.speed,
      mode: 'ground',
      grind: null,
      grindTrick: null,
      grindTime: 0,
      stanceTime: 0,
      switchAge: 99,
      rushChain: 0,
      dropFrom: -1,
      fatigue: 0,
      leftAt: -99,
      leftBalance: 0,
      leftVel: 0,
      leftFatigue: 0,
      balance: 0,
      balanceVel: 0,
      airTrick: null,
      swipeDir: null,
      swipeAge: 99,
      doneDir: null,
      queuedDir: null,
      queuedTurn: false,
      queuedAge: 0,
      coyote: 0,
      groundSwipe: null,
      groundSwipeAge: 0,
      pushT: 0,
      pushCd: 0,
      pushAge: 99,
      uphill: 0,
      fakie: false,
      grindFakie: false,
      turnCd: 0,
      turnAge: 99,
      combo: [],
      comboTimer: 0,
      score: 0,
      bestCombo: 0,
      bestMult: 0,
      checkpointMult: 0,
      boosts: { balance: 0, air: 0 },
      lives: this.cfg.lives,
      invuln: 0,
      bailTimer: 0,
      bails: 0,
      checkpoint: -1,
      checkpointScore: 0,
      continues: 0,
      finished: false,
      picked: 0,
    };
    this.level.ensure(1500);
  }

  /** A stage's distance stops counting at the finish line. */
  get distance(): number {
    return Math.floor((this.stage ? Math.min(this.s.x, this.stage.length) : this.s.x) / 10);
  }
  /** P-22: tricks only — rolling along scores nothing (older recordings still add their distance). */
  get totalScore(): number {
    return this.s.score;
  }
  /** P-28: what the combo in hand would be multiplied by if it banked now (0 with no combo). For the HUD. */
  get mult(): number {
    return comboMult(this.s.combo, this.cfg);
  }
  get targetSpeed(): number {
    return (this.cfg.baseSpeed + Math.min(this.cfg.maxSpeedBonus, this.s.x * this.cfg.speedRamp)) * this.skater.speed;
  }

  /** T-26: what a take-off is multiplied by for the air pick-ups collected (three count at most). Exactly 1 with none. */
  get airBoost(): number {
    return 1 + this.cfg.pickupAir * Math.min(3, this.s.boosts.air);
  }
  /** The speed a jump leaves at right now, pick-ups included (the climbing bot plans with it). */
  get jumpSpeed(): number {
    return this.cfg.jumpV * this.skater.air * this.airBoost;
  }
  /** T-26: what the lean's runaway is multiplied by for the balance pick-ups collected (never below half). Exactly 1 with none. */
  get steady(): number {
    return Math.max(0.5, this.cfg.pickupBalance ** this.s.boosts.balance);
  }

  /**
   * T-26: collect any pick-up the skater's body touches. What is collected stays collected for the rest of the stage, and so
   * does what it gave: being sent back to a checkpoint keeps both (the lives are refilled there anyway). Only starting the
   * stage again starts them again.
   */
  private collect(ev: SimEvent[]): void {
    const s = this.s,
      reach = this.cfg.pickupReach;
    for (const p of this.level.pickups) {
      if (p.taken) continue;
      if (p.x > s.x + this.cfg.halfW + reach) break; // in order of x: the rest are further still
      if (p.x < s.x - this.cfg.halfW - reach || p.y < s.y - reach || p.y > s.y + BODY_H + reach) continue;
      p.taken = true;
      s.picked++;
      if (p.kind === 'life') s.lives = Math.min(Math.max(this.cfg.pickupLives, s.lives), s.lives + 1);
      else s.boosts[p.kind]++;
      ev.push({ type: 'pickup', kind: p.kind, id: p.id });
    }
  }

  step(input: Input): SimEvent[] {
    const st = this.stage;
    if (!st) return this.advance(input);
    // past the finish line the skater just rolls on: nothing more can be scored or lost
    const s = this.s,
      ev = this.advance(s.finished ? NO_INPUT : input);
    if (s.finished || s.mode === 'over') return ev;
    if (s.mode !== 'bail' && this.level.pickups.length) this.collect(ev);
    const next = st.checkpoints[s.checkpoint + 1];
    if (next !== undefined && s.x >= next) {
      s.checkpoint++;
      s.checkpointScore = s.score;
      s.checkpointMult = s.bestMult;
      s.lives = Math.max(s.lives, Math.min(this.cfg.lives, s.lives + this.cfg.checkpointLives)); // an extra-life pick-up (T-26) can have put you above the starting number: keep it
      ev.push({ type: 'checkpoint', index: s.checkpoint });
    }
    if (s.x >= st.length) {
      if (s.combo.length && s.mode !== 'bail') this.bank(ev);
      s.finished = true;
      ev.push({ type: 'finish' });
    }
    return ev;
  }

  /** Stages: out of lives. Back to the last checkpoint (or the start) with every life, and the score banked when it was passed. */
  private respawn(ev: SimEvent[]): void {
    const s = this.s,
      st = this.stage!;
    // T-23a: a little before the checkpoint and almost standing, so you see where you are and roll through it again
    s.x = s.checkpoint >= 0 ? st.checkpoints[s.checkpoint] - this.cfg.respawnBack : 0;
    s.y = this.level.groundY(s.x);
    s.vy = 0;
    s.mode = 'ground';
    s.speed = this.cfg.baseSpeed * this.skater.speed * this.cfg.respawnSpeed;
    s.pushCd = 0;
    s.lives = this.cfg.lives;
    s.score = s.checkpointScore;
    s.bestMult = s.checkpointMult;
    s.invuln = this.cfg.invulnTime;
    s.continues++;
    ev.push({ type: 'respawn', index: s.checkpoint });
  }

  private advance(input: Input): SimEvent[] {
    const s = this.s,
      dt = this.cfg.dt,
      ev: SimEvent[] = [];
    if (s.mode === 'over') return ev;
    s.t += dt;
    this.level.ensure(s.x + 1500, s.x);
    if (s.invuln > 0) s.invuln -= dt;
    if (s.pushT > 0) s.pushT -= dt;
    s.pushAge += dt;
    if (s.pushCd > 0) s.pushCd -= dt;
    if (s.turnCd > 0) s.turnCd -= dt;
    const prevX = s.x,
      prevY = s.y,
      prevMode = s.mode;

    switch (s.mode) {
      case 'bail': {
        s.x += s.speed * dt;
        const gy = this.level.groundY(s.x);
        s.vy -= this.cfg.gravity * dt;
        s.y = Math.max(gy, s.y + s.vy * dt);
        s.bailTimer -= dt;
        if (s.bailTimer <= 0 && s.y <= gy) {
          if (s.lives <= 0 && this.stage) this.respawn(ev);
          else if (s.lives <= 0) {
            s.mode = 'over';
            ev.push({ type: 'over' });
          } else {
            s.mode = 'ground';
            s.vy = 0;
          }
        }
        return ev;
      }
      case 'ground': {
        // P-05: a push lifts the target speed for a moment and gets there quickly; it fades at the normal rate
        if (input.push && this.cfg.pushBoost > 0 && s.pushCd <= 0) {
          s.pushT = this.cfg.pushSecs;
          s.pushCd = this.cfg.pushCooldown;
          s.pushAge = 0;
          ev.push({ type: 'push' });
        }
        // T-24: downhill you roll faster, uphill slower; the difference fades on the flat at the normal rate
        // T-24c: a climb only slows you once it has lasted a while, and then by a share of what a descent gives
        const slope = this.level.slopeAt(s.x);
        s.uphill = slope > 0 ? s.uphill + dt : 0;
        const pull = slope > 0 ? (s.uphill > this.cfg.slopeUpDelay ? this.cfg.slopeUpScale : 0) : 1,
          hill = 1 - clamp(slope * this.cfg.slopeSpeed * pull, -this.cfg.slopeMax, this.cfg.slopeMax);
        if (s.pushT > 0) s.speed += (this.targetSpeed * hill * (1 + this.cfg.pushBoost) - s.speed) * Math.min(1, this.cfg.accel * 3 * dt);
        else s.speed += (this.targetSpeed * hill - s.speed) * Math.min(1, this.cfg.accel * dt);
        s.x += s.speed * dt;
        // P-06: turn round. Remember when, so a swipe that turns out to be a pre-jump trick can undo it.
        s.turnAge += dt;
        if (input.turn && s.turnCd <= 0) {
          s.fakie = !s.fakie;
          s.turnCd = 0.3;
          s.turnAge = 0;
          ev.push({ type: 'turn', fakie: s.fakie });
        }
        if (this.cfg.preJumpMs > 0) {
          if (input.trick) {
            s.groundSwipe = input.trick;
            s.groundSwipeAge = 0;
          } else s.groundSwipeAge += dt;
        }
        // P-23: a push made shortly before you leave a ramp (a kicker, or a jump off an up-slope) sends you a little higher.
        // P-23a: "shortly" is its own window, longer than the push, because you push when you see the ramp coming
        const boost = s.pushAge <= this.cfg.pushJumpSecs ? 1 + this.cfg.pushJump : 1;
        const k = this.level.kickerAt(prevX);
        // P-24: jumping while still on the ramp is the launch too, from where you are. It used to be an ordinary jump, which is
        // lower than the launch — so the natural thing to do on a ramp, press jump, was the one way to waste it
        const lip = !!k && s.x >= k.x + k.w;
        if (k && (lip || input.jumpPressed)) {
          // P-23c: rolling off the lip without pressing anything takes only part of the push bonus — the full one is for a jump you timed
          const lift = input.jumpPressed ? boost : 1 + (boost - 1) * this.cfg.pushJumpLip;
          s.y = lip ? topY(k) : this.level.groundY(s.x);
          s.vy = this.cfg.kickerV * this.skater.air * lift * this.airBoost;
          s.mode = 'air';
          ev.push({ type: 'launch' });
        } else {
          s.y = this.level.groundY(s.x);
          // T-24: a jump leaves along the slope — higher off an up-slope, flatter off a down-slope
          if (input.jumpPressed) {
            s.vy = (this.cfg.jumpV * this.skater.air * this.airBoost + s.speed * slope * this.cfg.slopeJump) * (slope > 0 ? boost : 1);
            s.mode = 'air';
            ev.push({ type: 'jump' });
          }
        }
        // P-07: a swipe made a moment before leaving the ground was meant for the air
        if (s.mode === 'air' && s.groundSwipe) {
          if (s.groundSwipeAge * 1000 <= this.cfg.preJumpMs) {
            // the same swipe may have turned us round a moment ago; it was meant as a trick, so turn back
            if (s.turnAge <= s.groundSwipeAge + 1e-9 && s.turnAge * 1000 <= this.cfg.preJumpMs) {
              s.fakie = !s.fakie;
              s.turnCd = 0;
            }
            this.startAirTrick(s.groundSwipe, ev);
          }
          s.groundSwipe = null;
        }
        if (s.mode === 'ground' && s.combo.length) {
          s.comboTimer -= dt;
          if (s.comboTimer <= 0) this.bank(ev);
        }
        break;
      }
      case 'air': {
        s.x += s.speed * dt;
        // P-04: the rail ran out a moment ago — a jump press still counts
        if (s.coyote > 0) {
          if (input.jumpPressed) {
            s.vy = this.cfg.jumpV * this.skater.air * this.airBoost;
            s.coyote = 0;
            ev.push({ type: 'jump' });
          } else s.coyote -= dt;
        }
        if (!input.jumpHeld && s.vy > 0) s.vy -= this.cfg.jumpCutGravity * dt;
        s.vy -= this.cfg.gravity * dt;
        s.y += s.vy * dt;
        s.swipeAge += dt;
        if (input.trick) {
          s.swipeDir = input.trick;
          s.swipeAge = 0;
        }
        if (s.airTrick) {
          const at = s.airTrick;
          at.timeLeft -= dt;
          at.age += dt;
          // P-25: a grab whose button is still down when it would finish is held: the pose stays and the trick earns more the
          // longer it is. Letting go ends it one tuck-out later (so a release just before the ground still lands clean, through
          // P-03's forgiveness); touching down with the button still down is an unfinished trick, and slams like any other.
          // A grab is held once: after the release it finishes, whatever is pressed
          if (at.holding || (at.timeLeft <= 0 && at.held === 0 && TRICKS[at.id].grab)) {
            if ((input.trickDown ?? 0) & HOLD_BIT[at.dir]) {
              at.holding = true;
              at.held += dt;
              at.timeLeft = 0;
            } else if (at.holding) {
              at.holding = false;
              at.timeLeft = this.cfg.grabTuckMs / 1000;
            }
          }
          // P-04: a swipe during a trick waits for it to finish instead of vanishing (P-25: and does not grow stale while a grab is held)
          const turn = input.turn;
          if (this.cfg.trickBufferMs > 0) {
            if (input.trick || turn) {
              s.queuedDir = turn ? 'left' : input.trick;
              s.queuedTurn = turn;
              s.queuedAge = 0;
            } else if (!at.holding) s.queuedAge += dt;
          }
          if (at.timeLeft <= 0 && !at.holding) {
            this.completeAirTrick(ev);
            if (s.queuedDir && s.queuedAge * 1000 <= this.cfg.trickBufferMs) this.startAirTrick(s.queuedDir, ev, s.queuedTurn);
            s.queuedDir = null;
            s.queuedTurn = false;
          }
        } else if (input.turn)
          this.startAirTrick('left', ev, true); // P-12: turn round mid-jump
        else if (input.trick) this.startAirTrick(input.trick, ev);
        // catch a rail/ledge on the way down
        if (s.vy <= 0) {
          for (const f of this.level.near(s.x)) {
            if (!isGrindable(f) || s.x < f.x || s.x > f.x + f.w || f.id === s.dropFrom) continue;
            const ry = railY(f, s.x);
            if (prevY >= ry - 3 && s.y <= ry) {
              s.y = ry;
              // P-02: a swipe just before the rail was meant for the rail — it picks the stance, and the
              // air trick that same swipe started is dropped. An older unfinished trick still slams.
              this.graceLand(ev);
              let dir: Dir | null = null;
              if (this.cfg.railIntentMs > 0 && s.swipeDir && s.swipeAge * 1000 <= this.cfg.railIntentMs) {
                dir = s.swipeDir;
                if (s.airTrick && s.airTrick.age <= s.swipeAge + 1e-9) s.airTrick = null;
              }
              if (s.airTrick) {
                this.bail('sketchy', ev);
                return ev;
              }
              if (!dir) dir = s.doneDir;
              this.startGrind(f, ev, dir);
              break;
            }
          }
        }
        if (s.mode === 'air') {
          const gy = this.level.groundY(s.x);
          if (s.y <= gy) {
            s.y = gy;
            s.vy = 0;
            this.graceLand(ev);
            if (s.airTrick) {
              this.bail('sketchy', ev);
              return ev;
            }
            s.mode = 'ground';
            s.comboTimer = this.cfg.comboGrace;
            this.clearAir();
            s.groundSwipe = null;
            ev.push({ type: 'land' });
          }
        }
        break;
      }
      case 'grind': {
        let f = s.grind!;
        const tr = TRICKS[s.grindTrick!];
        s.x += s.speed * dt;
        s.grindTime += dt;
        s.stanceTime += dt;
        s.switchAge += dt;
        s.fatigue += dt;
        // P-18: whatever ends this grind, this is the balance it ended in
        s.leftAt = s.t;
        s.leftBalance = s.balance;
        s.leftVel = s.balanceVel;
        s.leftFatigue = s.fatigue;
        // T-29h: a rail that carries straight on from this one (a fire-escape stair off its balcony) is the same grind
        if (s.x > f.x + f.w) {
          const on = this.level.joined(f);
          if (on) {
            f = on;
            s.grind = on;
          }
        }
        if (s.x > f.x + f.w) {
          s.mode = 'air';
          s.vy = this.cfg.railEndPop;
          s.grind = null;
          s.coyote = this.cfg.coyoteMs / 1000;
          // P-12: a jump pressed on this very frame used to be lost
          if (input.jumpPressed) {
            s.vy = this.cfg.jumpV * this.skater.air * this.airBoost;
            s.coyote = 0;
            ev.push({ type: 'jump' });
          }
          break;
        }
        s.y = railY(f, s.x);
        // P-01: only part of a stance's difficulty speeds up the lean (EASIEST is the baseline stance)
        const hard = this.cfg.stanceHardness === 1 ? tr.difficulty : EASIEST + (tr.difficulty - EASIEST) * this.cfg.stanceHardness;
        // T-26: balance pick-ups slow the runaway and the wobble; your own steering is as strong as ever
        const steady = this.steady,
          k0 = ((this.cfg.balanceInstability * hard * (1 + s.fatigue * this.cfg.balanceTimeRamp)) / this.skater.balance) * steady;
        const k = s.grindFakie ? k0 * (1 + this.cfg.fakieBalance) : k0; // P-06: fakie is a little less stable
        const noise = (this.rng.next() * 2 - 1) * this.cfg.balanceNoise * tr.difficulty * steady;
        // P-01: steering scales with the stance so hard stances stay saveable; a fresh stance is calm for a moment
        const control = Math.max(
          this.cfg.balanceControl,
          (this.cfg.balanceControlScale * this.cfg.balanceInstability * hard) / this.skater.balance,
        );
        const settle = this.cfg.balanceSettleMs > 0 ? Math.min(1, (s.stanceTime * 1000) / this.cfg.balanceSettleMs) : 1;
        s.balanceVel += ((k * s.balance + noise) * settle + clamp(input.balance, -1, 1) * control) * dt;
        s.balanceVel *= 1 - this.cfg.balanceDamp * dt;
        s.balance += s.balanceVel * dt;
        s.combo[s.combo.length - 1].points += tr.points * this.cfg.grindPointsRate * dt * this.fk(s.grindFakie);
        if (Math.abs(s.balance) > 1) {
          this.bail('balance', ev);
          return ev;
        }
        if (input.trick) {
          const nt = trickForSlot('grind', input.trick, this.playerLevel);
          if (nt && nt.id !== s.grindTrick) {
            s.grindTrick = nt.id;
            s.combo.push(this.entry(nt, s.grindFakie, 1));
            // P-15: a switch-up rushed after the last one shoves harder (twice as hard under half the window) and gets no calm moment
            const gap = s.switchAge * 1000,
              rush = this.cfg.rushMs > 0 && gap < this.cfg.rushMs ? (gap < this.cfg.rushMs / 2 ? 2 : 1) : 0;
            const side = this.rng.next() < 0.5 ? -1 : 1;
            s.balanceVel += side * this.cfg.switchUpKick * nt.difficulty; // switch-ups wobble you
            // P-15a: each further rushed switch-up in a row shoves harder still (the 2nd ×(1 + rushChain), the 3rd ×(1 + 2·rushChain) …)
            s.rushChain = rush ? s.rushChain + 1 : 0;
            if (rush) s.balanceVel += side * this.cfg.rushKick * rush * (1 + (s.rushChain - 1) * this.cfg.rushChain);
            s.stanceTime = rush ? this.cfg.balanceSettleMs / 1000 : 0;
            s.switchAge = 0;
            ev.push({ type: 'switchUp', trickId: nt.id, fakie: s.grindFakie });
          }
        }
        if (input.jumpPressed) {
          s.mode = 'air';
          s.vy = this.cfg.jumpV * this.skater.air * this.airBoost;
          s.grind = null;
          ev.push({ type: 'jump' });
        } else if (input.drop) {
          // P-17: step off downward. You fall to whatever is below (another rail or ledge, else the street); the combo carries on.
          s.mode = 'air';
          s.vy = 0;
          s.grind = null;
          s.coyote = 0;
          s.dropFrom = f.id;
          ev.push({ type: 'drop' });
        }
        break;
      }
    }

    // collisions
    if (s.invuln <= 0) {
      for (const f of this.level.near(s.x)) {
        if (isObstacle(f)) {
          if (s.x + this.cfg.halfW > f.x && s.x - this.cfg.halfW < f.x + f.w && s.y < topY(f)) {
            this.bail('obstacle', ev);
            break;
          }
        } else if (f.kind === 'ledge' && s.grind !== f && f.step !== 'setback') {
          // only the front face hurts: crossing it below the top (T-32b: a ledge set back against the wall has no face in your way)
          if (prevX < f.x && s.x >= f.x && s.y < topY(f) - 3) {
            this.bail('obstacle', ev);
            break;
          }
        }
      }
      // T-41: a stair is for its handrail or for jumping. On its steps with your skates down — rolled off the top tread, or
      // landed short on them — is a slam (TERRAIN.md's rule), or with `stairSlam` off a rough ride: the combo is gone and so
      // is part of your speed. Either way it happens once, as you come onto the steps; come onto them just after a slam, still
      // flashing, and they do nothing, like everything else.
      if (s.mode === 'ground' && this.level.onStair(s.x) && (prevMode !== 'ground' || !this.level.onStair(prevX))) {
        if (this.cfg.stairSlam) this.bail('stairs', ev);
        else {
          s.speed *= this.cfg.stairRough;
          s.combo = [];
          s.pushT = 0;
          ev.push({ type: 'stairs' });
        }
      }
    }
    return ev;
  }

  /** P-06: fakie tricks are named, scored and counted separately from their forward versions. */
  private fk(fakie: boolean): number {
    return fakie ? 1 + this.cfg.fakieBonus : 1;
  }
  private entry(tr: { id: string; name: string; points: number }, fakie: boolean, scale: number): ComboEntry {
    return fakie
      ? { trickId: `fakie-${tr.id}`, name: `Fakie ${tr.name}`, points: tr.points * scale * this.fk(true) }
      : { trickId: tr.id, name: tr.name, points: tr.points * scale };
  }
  /** `turn`: the plain 180 (P-12), whatever the slot's unlocked trick is. */
  private startAirTrick(dir: Dir, ev: SimEvent[], turn = false): void {
    const tr = turn ? TRICKS.spin180 : trickForSlot('air', dir, this.playerLevel);
    if (tr) {
      this.s.airTrick = { id: tr.id, timeLeft: tr.duration, dir, age: 0, fakie: this.s.fakie, held: 0, holding: false };
      ev.push({ type: 'airTrickStart', trickId: tr.id });
    }
  }
  private completeAirTrick(ev: SimEvent[]): void {
    const s = this.s,
      tr = TRICKS[s.airTrick!.id],
      held = s.airTrick!.held;
    // P-25: a held grab is worth its points again for every 1 / grabHoldRate seconds it was held
    s.combo.push(this.entry(tr, s.airTrick!.fakie, held > 0 ? grabBonus(held, this.cfg) : 1));
    ev.push(
      held > 0
        ? { type: 'airTrickDone', trickId: tr.id, fakie: s.airTrick!.fakie, held }
        : { type: 'airTrickDone', trickId: tr.id, fakie: s.airTrick!.fakie },
    );
    // P-06: half-turns leave you facing the other way (180, 540 — not 360)
    if (tr.id.startsWith('spin') && (Number(tr.id.slice(4)) / 180) % 2 === 1) s.fakie = !s.fakie;
    s.doneDir = s.airTrick!.dir;
    s.airTrick = null;
  }
  /** P-03: a trick within a few frames of finishing when you touch down counts as landed. */
  private graceLand(ev: SimEvent[]): void {
    const t = this.s.airTrick;
    // P-25: a grab still being held is not nearly finished
    if (t && !t.holding && this.cfg.landGraceMs > 0 && t.timeLeft * 1000 <= this.cfg.landGraceMs + 1e-6) this.completeAirTrick(ev);
  }
  private clearAir(): void {
    const s = this.s;
    s.dropFrom = -1;
    s.swipeDir = null;
    s.swipeAge = 99;
    s.doneDir = null;
    s.queuedDir = null;
    s.queuedTurn = false;
    s.coyote = 0;
  }

  private startGrind(f: Feature, ev: SimEvent[], dir: Dir | null = null): void {
    const s = this.s,
      tr = (dir && trickForSlot('grind', dir, this.playerLevel)) || trickForSlot('grind', null, this.playerLevel)!;
    this.clearAir();
    s.mode = 'grind';
    s.grind = f;
    s.grindTrick = tr.id;
    s.grindTime = 0;
    s.fatigue = 0;
    s.stanceTime = 0;
    s.switchAge = 99;
    s.rushChain = 0;
    s.vy = 0;
    s.balance = (this.rng.next() * 2 - 1) * 0.15;
    s.balanceVel = 0;
    // P-18: hopping off and locking back on is not a reset. Within the window the new grind picks up the balance the last one
    // ended in — lean, the speed it was tipping at, and how tired the grind was — less the longer you were off a rail, with no calm moment.
    const away = (s.t - s.leftAt) * 1000;
    if (this.cfg.balanceCarryMs > 0 && away < this.cfg.balanceCarryMs) {
      // a short hop (under a fifth of the window) keeps everything; after that it fades to nothing by the end of the window
      // P-18a: `fade` is how much time alone has left of it; `c` is how much of the wobble comes back (balanceCarry of that)
      const hold = this.cfg.balanceCarryMs * 0.2,
        fade = away <= hold ? 1 : 1 - (away - hold) / (this.cfg.balanceCarryMs - hold),
        c = this.cfg.balanceCarry * fade,
        kept = s.leftBalance * c;
      if (Math.abs(kept) > Math.abs(s.balance)) s.balance = clamp(kept, -0.92, 0.92);
      // landing on a rail already leaning jolts you further the same way: full strength from a 0.3 lean, nothing if you left level
      s.balanceVel = s.leftVel * c + Math.sign(s.balance) * this.cfg.relockKick * c * Math.min(1, Math.abs(kept) / 0.3);
      // how tired the grind was comes back whole (less only for time away): a hop must not be a rest, or hopping is the way to ride forever
      s.fatigue = s.leftFatigue * fade;
      s.stanceTime = (this.cfg.balanceSettleMs / 1000) * Math.min(1, c);
    }
    s.grindFakie = s.fakie;
    s.combo.push(this.entry(tr, s.grindFakie, 0.5));
    ev.push({ type: 'grindStart', trickId: tr.id, fakie: s.grindFakie });
  }

  private bank(ev: SimEvent[]): void {
    const s = this.s,
      pts = comboValue(s.combo, this.cfg),
      mult = comboMult(s.combo, this.cfg);
    s.score += pts;
    s.bestCombo = Math.max(s.bestCombo, pts);
    s.bestMult = Math.max(s.bestMult, mult);
    ev.push({ type: 'bank', points: pts, count: s.combo.length, mult });
    s.combo = [];
  }

  private bail(reason: BailReason, ev: SimEvent[]): void {
    const s = this.s;
    s.leftAt = -99; // a slam wipes the slate
    s.mode = 'bail';
    s.combo = [];
    s.airTrick = null;
    s.grind = null;
    s.grindTrick = null;
    this.clearAir();
    if (!this.freeLives) s.lives -= 1;
    s.bails++;
    s.bailTimer = this.cfg.bailTime;
    s.invuln = this.cfg.bailTime + this.cfg.invulnTime;
    s.speed *= this.cfg.bailSpeedFactor;
    s.vy = 0;
    s.pushT = 0;
    s.pushAge = 99;
    s.uphill = 0;
    s.fakie = false;
    ev.push({ type: 'bail', reason });
  }
}
