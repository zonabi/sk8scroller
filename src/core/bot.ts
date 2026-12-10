import type { Input, Sim } from './sim';
import { CFG } from './config';
import { BODY_H, isGrindable, railY } from './level';

/**
 * A simple autoplayer. It is the fairness check for level generation and tuning:
 * if the bot's survival distance drops after a change, the change made the game
 * unfair (or broke something). It is also handy for attract-mode demos.
 */
export function botInput(sim: Sim): Input {
  const s = sim.s;
  const input: Input = { jumpPressed: false, jumpHeld: true, trick: null, balance: 0, push: false, turn: false, drop: false };
  const next = sim.level.features.find(f => f.x > s.x && f.kind !== 'kicker');
  if (s.mode === 'ground') {
    if (next && !sim.level.kickerAt(s.x)) {
      const lead = s.speed * (isGrindable(next) ? 0.3 : 0.26);
      if (next.x - s.x <= lead) input.jumpPressed = true;
    }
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
  const input = botInput(sim), s = sim.s;
  if (s.mode !== 'grind' && s.mode !== 'ground') return input;
  if (s.mode === 'ground' && sim.level.kickerAt(s.x)) return input;
  const vy = sim.jumpSpeed, g = CFG.gravity;
  for (const f of sim.level.features) {
    if (f.x > s.x + 400) break;
    if (!isGrindable(f) || f === s.grind || f.x + f.w < s.x) continue;
    if (s.grind && sim.level.joined(s.grind) === f) continue;         // the rail under us rolls straight onto that one: no need to hop for it (T-37 found the hop can miss a stair at top speed)
    let rise: number, t: number;
    if (f.h2 === undefined) {
      rise = f.h - s.y;
      if (rise < 8 || vy * vy < 2 * g * (rise + 5)) continue;          // not above us, or its height is out of a jump's reach
      t = (vy + Math.sqrt(vy * vy - 2 * g * rise)) / g;
    } else {
      // T-29i: a rail that climbs (a fire-escape stair). Where the jump comes down on it is where the falling skater and the
      // rising rail meet: y + vy·t − g·t²/2 = rail(x + speed·t), a quadratic in t; the later root is the landing
      const k = (f.h2 - f.h) / f.w, up = vy - k * s.speed, c = f.h + k * (s.x - f.x) - s.y + 5, disc = up * up - 2 * g * c;
      if (up <= 0 || disc < 0) continue;                               // it climbs away faster than a jump follows, or stays out of reach
      t = (up + Math.sqrt(disc)) / g; rise = railY(f, s.x + s.speed * t) - s.y;
      if (rise < 8) continue;
    }
    const land = s.x + s.speed * t;
    if (land > f.x + 10 && land < f.x + f.w - 40) { input.jumpPressed = true; input.jumpHeld = true; input.trick = null; break; }
  }
  // T-26: a pick-up hanging over a gap is out of reach of a skater who just rides off the rail's end: jump so the top of the
  // jump passes through it. (The ones over high rails are collected by riding the line; the one over a kicker by its launch.)
  if (!input.jumpPressed) for (const p of sim.level.pickups) {
    if (p.taken || p.on !== 'gap' || p.x < s.x) continue;
    if (p.x > s.x + 300) break;
    const t = (p.x - s.x) / s.speed, y = s.y + vy * t - (g * t * t) / 2, reach = CFG.pickupReach - 5;
    if (t > 0.8 * (vy / g) && t < 1.25 * (vy / g) && p.y > y - reach && p.y < y + BODY_H + reach) { input.jumpPressed = true; input.jumpHeld = true; input.trick = null; break; }
  }
  // riding one level while the next is still coming: stay on, do not hop for the plain bot's reasons
  return input;
}

export function runBot(sim: Sim, maxSeconds = 180, play: (sim: Sim) => Input = botInput): void {
  const steps = maxSeconds * 60;
  for (let i = 0; i < steps && sim.s.mode !== 'over'; i++) sim.step(play(sim));
}
