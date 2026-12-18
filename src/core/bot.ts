import type { Dir, Input, Sim } from './sim';
import { trickForSlot } from './tricks';
import { BODY_H, isGrindable, railY, type Feature } from './level';

/**
 * A simple autoplayer. It is the fairness check for level generation and tuning:
 * if the bot's survival distance drops after a change, the change made the game
 * unfair (or broke something). It is also handy for attract-mode demos.
 */
/** T-41: how long before a stair's edge the bots jump it, seconds: late, so the jump carries past the foot at any speed. */
const STAIR_LEAD_S = 0.08;
export function botInput(sim: Sim): Input {
  const s = sim.s;
  const input: Input = { jumpPressed: false, jumpHeld: true, trick: null, balance: 0, push: false, turn: false, drop: false };
  const next = sim.level.features.find(f => f.x > s.x && f.kind !== 'kicker');
  if (s.mode === 'ground') {
    if (next && !sim.level.kickerAt(s.x)) {
      const lead = s.speed * (isGrindable(next) ? 0.3 : 0.26);
      if (next.x - s.x <= lead) input.jumpPressed = true;
    }
    // T-41: a stair is jumped, from its top step and as late as that allows (the handrail, where there is one, is the next
    // feature like any rail, and the jump for it has been taken above). Only where the ground has a stair: nowhere else is changed
    const stair = sim.level.stairAhead(s.x);
    if (stair && s.x < stair.x + stair.w / stair.stair! && stair.x - s.x <= s.speed * STAIR_LEAD_S) input.jumpPressed = true;
  } else if (s.mode === 'air') {
    // only trick when there is clearly time: early in the rise
    if (!s.airTrick && s.vy > 180 && s.y - sim.level.groundY(s.x) > 12) input.trick = 'up';
  } else if (s.mode === 'grind') {
    input.balance = Math.max(-1, Math.min(1, -(s.balance * 6 + s.balanceVel * 2)));
    if (s.grindTime > 0.35 && s.grindTime < 0.37) input.trick = 'up';
  }
  return input;
}

/**
 * T-29a: the same autoplayer, but it goes up. From a rail, a ledge or the street it jumps for any higher rail it can
 * land on, so it rides the lines the plain bot rolls past — a stoop, a shop awning, a second-floor fire escape, a third.
 * It is the check that those lines can be made: if a layout or a jump number changes so that a level is out of reach,
 * this bot stops getting there (`npm run sim` counts how often it does).
 *
 * It only ever adds a jump. The moment is worked out from the jump itself: leave now, and where are you when you come
 * back down through that rail's height? If that is over the rail with room to spare, go.
 */
export function climberInput(sim: Sim): Input {
  const input = botInput(sim),
    s = sim.s;
  if (s.mode !== 'grind' && s.mode !== 'ground') return input;
  if (s.mode === 'ground' && sim.level.kickerAt(s.x)) return input;
  const vy = sim.jumpSpeed,
    g = sim.cfg.gravity;
  for (const f of sim.level.features) {
    if (f.x > s.x + 400) break;
    if (!isGrindable(f) || f === s.grind || f.x + f.w < s.x) continue;
    if (s.grind && sim.level.joined(s.grind) === f) continue; // the rail under us rolls straight onto that one: no need to hop for it (T-37 found the hop can miss a stair at top speed)
    let rise: number, t: number;
    if (f.h2 === undefined) {
      rise = f.h - s.y;
      if (rise < 8 || vy * vy < 2 * g * (rise + 5)) continue; // not above us, or its height is out of a jump's reach
      t = (vy + Math.sqrt(vy * vy - 2 * g * rise)) / g;
    } else {
      // T-29i: a rail that climbs (a fire-escape stair). Where the jump comes down on it is where the falling skater and the
      // rising rail meet: y + vy·t − g·t²/2 = rail(x + speed·t), a quadratic in t; the later root is the landing
      const k = (f.h2 - f.h) / f.w,
        up = vy - k * s.speed,
        c = f.h + k * (s.x - f.x) - s.y + 5,
        disc = up * up - 2 * g * c;
      if (up <= 0 || disc < 0) continue; // it climbs away faster than a jump follows, or stays out of reach
      t = (up + Math.sqrt(disc)) / g;
      rise = railY(f, s.x + s.speed * t) - s.y;
      if (rise < 8) continue;
    }
    const land = s.x + s.speed * t;
    if (land > f.x + 10 && land < f.x + f.w - 40) {
      input.jumpPressed = true;
      input.jumpHeld = true;
      input.trick = null;
      break;
    }
  }
  // T-26: a pick-up hanging over a gap is out of reach of a skater who just rides off the rail's end: jump so the top of the
  // jump passes through it. (The ones over high rails are collected by riding the line; the one over a kicker by its launch.)
  if (!input.jumpPressed)
    for (const p of sim.level.pickups) {
      if (p.taken || p.on !== 'gap' || p.x < s.x) continue;
      if (p.x > s.x + 300) break;
      const t = (p.x - s.x) / s.speed,
        y = s.y + vy * t - (g * t * t) / 2,
        reach = sim.cfg.pickupReach - 5;
      if (t > 0.8 * (vy / g) && t < 1.25 * (vy / g) && p.y > y - reach && p.y < y + BODY_H + reach) {
        input.jumpPressed = true;
        input.jumpHeld = true;
        input.trick = null;
        break;
      }
    }
  // riding one level while the next is still coming: stay on, do not hop for the plain bot's reasons
  return input;
}

/**
 * T-27c: the climbing bot with somewhere to be. "All pick-ups" is the third star, so a stage has to let one skater collect
 * every one of them in a single run — and this bot is the proof: it climbs like `climberInput`, but only where that does
 * not cost it the next pick-up.
 *  - It does not hop for a higher rail while the next pick-up is still before that rail, under it, or just past its end and
 *    lower (riding the higher line would carry it over the top).
 *  - For a pick-up over a kicker it rolls onto the kicker and takes the launch (the plain bot jumps anything close, kicker included).
 *  - For one over a gap it jumps so the top of the jump passes through it, as the climbing bot does.
 *  - Where a full jump would carry it past a rail it wants (a fire-escape stair, with air pick-ups in hand), it taps: a jump
 *    let go at once, as a player does for a short hop. It remembers that it is tapping until it lands, and does no trick in it.
 * With nothing left to collect it is the climbing bot. A run that gets them all is a proof; a run that does not proves nothing.
 */
const tapping = new WeakMap<Sim, boolean>();
/**
 * Where a jump from here comes down on `f`, by the sim's own flight and its own catch, step for step (so a stair that climbs
 * faster than a fast skater falls is judged as the sim will judge it); null if it does not. `held` false is a tap: let go at once.
 */
function jumpLands(sim: Sim, f: Feature, held: boolean): number | null {
  const s = sim.s,
    dt = sim.cfg.dt;
  // the step that takes the jump still rolls or grinds one step forward; the flight starts from there
  let x = s.x + s.speed * dt,
    y = s.grind ? railY(s.grind, Math.min(x, s.grind.x + s.grind.w)) : s.y,
    vy = sim.jumpSpeed;
  for (let i = 0; i < 100; i++) {
    const prev = y;
    x += s.speed * dt;
    if (!held && vy > 0) vy -= sim.cfg.jumpCutGravity * dt;
    vy -= sim.cfg.gravity * dt;
    y += vy * dt;
    if (x > f.x + f.w) return null;
    if (vy <= 0 && x >= f.x) {
      const ry = railY(f, x);
      if (prev >= ry - 3 && y <= ry) return x;
      if (y < ry - 3 && f.h2 === undefined) return null;
    }
    if (y < -5) return null;
  }
  return null;
}
export function collectorInput(sim: Sim): Input {
  const s = sim.s,
    lv = sim.level;
  if (s.mode !== 'air') tapping.delete(sim);
  let target = null;
  for (const p of lv.pickups)
    if (!p.taken && p.x > s.x - 4) {
      target = p;
      break;
    }
  if (!target && !tapping.get(sim)) return climberInput(sim);
  const input = botInput(sim);
  if (tapping.get(sim)) {
    input.jumpHeld = false;
    input.trick = null;
    return input;
  }
  if (!target || (s.mode !== 'grind' && s.mode !== 'ground')) return input;
  if (target.on === 'kicker' && s.mode === 'ground') {
    // the kicker this one hangs over: nothing to jump between here and its ramp, so roll on and be launched
    let k = null;
    for (const f of lv.features) {
      if (f.x > target.x) break;
      if (f.kind === 'kicker' && Math.abs(f.x + f.w + 85 - target.x) < 2) k = f;
    }
    if (k && k.x - s.x < 260 && s.x < k.x + k.w) {
      let clear = true;
      for (const f of lv.features) {
        if (f.x >= k.x) break;
        if (f.x > s.x && (f.kind === 'cone' || f.kind === 'barrier' || f.kind === 'ledge')) clear = false;
      }
      if (clear) {
        input.jumpPressed = false;
        return input;
      }
    }
  }
  if (s.mode === 'ground' && lv.kickerAt(s.x)) return input;
  const vy = sim.jumpSpeed,
    g = sim.cfg.gravity;
  for (const f of lv.features) {
    if (f.x > s.x + 400) break;
    if (!isGrindable(f) || f === s.grind || f.x + f.w < s.x) continue;
    if (s.grind && lv.joined(s.grind) === f) continue;
    // would that line cost the next pick-up?
    if (target.x < f.x + 10) continue;
    let r = f,
      over = false;
    for (let n = 0; n < 6; n++) {
      if (target.x <= r.x + r.w) {
        over = true;
        break;
      }
      const on = lv.joined(r);
      if (!on) break;
      r = on;
    }
    if (over ? target.y < railY(r, target.x) + 10 : target.x - (r.x + r.w) < 300 && target.y < railY(r, r.x + r.w) - 20) continue;
    // a rail at the same height that starts past the end of this one (the next balcony along a row of houses) is worth a jump when the pick-up hangs over it
    const along = !!s.grind && over && r === f && f.h2 === undefined && f.x >= s.grind.x + s.grind.w && railY(f, f.x) - s.y > -8;
    const good = (x: number | null): boolean => x !== null && x > f.x + 10 && x < f.x + f.w - 40 && (along || railY(f, x) - s.y >= 8);
    if (good(jumpLands(sim, f, true))) {
      input.jumpPressed = true;
      input.jumpHeld = true;
      input.trick = null;
      break;
    }
    // a full jump does not land on it: a short hop may
    if (s.mode === 'grind' && good(jumpLands(sim, f, false))) {
      input.jumpPressed = true;
      input.jumpHeld = false;
      input.trick = null;
      tapping.set(sim, true);
      break;
    }
  }
  if (!input.jumpPressed && target.on === 'gap' && target.x <= s.x + 300) {
    const t = (target.x - s.x) / s.speed,
      y = s.y + vy * t - (g * t * t) / 2,
      reach = sim.cfg.pickupReach - 5;
    if (t > 0.8 * (vy / g) && t < 1.25 * (vy / g) && target.y > y - reach && target.y < y + BODY_H + reach) {
      input.jumpPressed = true;
      input.jumpHeld = true;
      input.trick = null;
    }
  }
  return input;
}

/**
 * P-28 / T-27d: the climbing bot with a repertoire. The other bots only ever press one trick button, so since P-28 (only
 * different tricks build the multiplier) their combos stop at ×2 or ×3 — they say nothing about what variety pays, or about
 * the first star ("bank a ×N combo"). This one rides the same lines and presses the same jumps as `climberInput`, but:
 *  - in the air, where the plain bot would do its one grab, it does the first of three grabs (up, right, down) the combo does not have yet;
 *  - on a rail it switches stance every `VARIETY_GAP` seconds (well clear of P-15's rush window) to the first stance the combo
 *    does not have yet, while its balance is in hand, and stops switching when it has none left.
 * It never turns fakie and never holds a grab, so a player has more to draw on than it does. It is a measure, not a baseline:
 * nothing is tuned to keep it alive, and the fairness numbers stay with `botInput`.
 */
export const VARIETY_GAP = 0.35;
const AIR_DIRS: readonly Dir[] = ['up', 'right', 'down'],
  GRIND_DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];
export function varietyInput(sim: Sim): Input {
  const input = climberInput(sim),
    s = sim.s;
  const fresh = (type: 'grind' | 'air', dirs: readonly Dir[], fakie: boolean): Dir | null => {
    for (const d of dirs) {
      const tr = trickForSlot(type, d, sim.playerLevel);
      if (!tr || tr.id === s.grindTrick) continue;
      const id = fakie ? `fakie-${tr.id}` : tr.id;
      if (!s.combo.some(e => e.trickId === id)) return d;
    }
    return null;
  };
  if (s.mode === 'air') {
    if (input.trick) input.trick = fresh('air', AIR_DIRS, s.fakie) ?? input.trick;
  } else if (s.mode === 'grind') {
    input.trick = null;
    if (s.stanceTime >= VARIETY_GAP && s.switchAge >= VARIETY_GAP && Math.abs(s.balance) < 0.35)
      input.trick = fresh('grind', GRIND_DIRS, s.grindFakie);
  }
  return input;
}

export function runBot(sim: Sim, maxSeconds = 180, play: (sim: Sim) => Input = botInput): void {
  const steps = maxSeconds * 60;
  for (let i = 0; i < steps && sim.s.mode !== 'over'; i++) sim.step(play(sim));
}
