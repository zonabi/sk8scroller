/**
 * All gameplay tuning lives here. Units: pixels and seconds at the 480x270 world scale.
 *
 * Every playtest change gets its own key(s) here, an ID (P-01, P-02 …) and an entry in
 * docs/PLAYTEST.md. Three things follow from that, and they are what make changes reversible:
 *   1. DEFAULTS is the current game. CFG is the live copy the sim reads; the tuning panel
 *      (and `?t=key:value`) overrides it at runtime, so a change can be turned off with a tap.
 *   2. LEGACY holds, for each key added by a change, the value that reproduces the behaviour
 *      from BEFORE that change. Old recordings don't contain the key, so they replay with it.
 *   3. So `npm run replay -- --verify` must keep passing: every old run still replays exactly.
 *      If it fails, a change leaked outside its switch.
 */
const DEF = {
  dt: 1 / 60,
  // movement
  baseSpeed: 150,
  maxSpeedBonus: 110,
  speedRamp: 0.006, // bonus px/s per px travelled
  accel: 2.5,
  gravity: 900,
  jumpV: 330,
  jumpCutGravity: 1400, // extra gravity while rising with jump released (short hops)
  kickerV: 400,
  railEndPop: 90,
  // player hitbox
  halfW: 5,
  // grind balance (inverted pendulum: lean accelerates the lean)
  balanceInstability: 10.5, // 8 before P-16, 12 until P-20 (recordings carry their own value)
  balanceTimeRamp: 0.2, // was 0.25 before P-20
  balanceNoise: 16, // 8 before P-16, 20 until P-20
  balanceControl: 6,
  balanceDamp: 6, // was 4 before P-01 (recordings carry their own value)
  grindPointsRate: 1.0, // fraction of a trick's points earned per second held
  // combos
  comboGrace: 0.4, // seconds on the ground before a combo banks (0.9 until P-27; recordings carry their own value)
  repeatPenalty: 0.7,
  // bails
  lives: 3,
  bailTime: 0.8,
  invulnTime: 1.6,
  bailSpeedFactor: 0.4,

  // ---- playtest changes (docs/PLAYTEST.md). Each key needs a LEGACY value below. ----
  // P-01 balance you can actually save
  balanceControlScale: 0.9, // steering strength as a fraction of the stance's own pull (never below balanceControl)
  balanceSettleMs: 250, // after locking into a stance, the lean takes this long to start running away (400 before P-16, 200 until P-20)
  switchUpKick: 0.25, // shove a switch-up gives the lean, × stance difficulty
  // P-02 rail landings: your swipe picks the grind
  railIntentMs: 100, // a swipe this close before touching a rail means "grind in this stance", not an air trick
  railTrickPicksGrind: 1, // a completed air trick's direction picks the stance you lock into
  // P-03 near-miss landings count
  landGraceMs: 100, // a trick this close to finished when you touch down lands clean
  // P-04 inputs that used to do nothing
  trickBufferMs: 150, // a swipe made while a trick is finishing fires as soon as it ends, if it ends within this
  coyoteMs: 110, // you can still jump this long after a rail runs out under you
  allSlotsFromStart: 1, // every swipe direction has a trick from level 1
  // P-07 trick pressed just before take-off
  preJumpMs: 140, // a swipe on the ground this close before a jump fires as the jump leaves
  // P-05 push for a burst of speed
  pushBoost: 0.22, // extra speed while a push lasts, as a fraction (0 = pushing disabled)
  pushSecs: 1.5, // how long one push lasts
  pushCooldown: 4, // seconds from one push to the next (P-05b: 2.2 → 4, so the P-23 jump bonus, which lasts 2.5 s, cannot be kept up by pushing non-stop)
  // P-06 fakie: roll backwards, same direction
  fakieEnabled: 1, // turning round, and 180s/540s leaving you fakie
  fakieBonus: 0.15, // extra points for anything done fakie, as a fraction (0.25 until P-26; recordings carry their own value)
  fakieBalance: 0.15, // how much faster a lean runs away when grinding fakie
  // P-12 turn round in the air; jump on the very last frame of a rail
  airTurn: 1, // the turn input in the air does a 180 (always available, whatever the left trick slot holds)
  railEndJump: 1, // a jump pressed on the frame the rail runs out still jumps
  // P-13 touch controls that mirror the keyboard (read by game/input.ts and game/pads.ts; the sim never looks at these)
  touchLayout: 1, // 0 = thumb zones and swipes · 1 = two on-screen button pads (left = arrow keys, right = W A S D)
  padAlpha: 0.34, // how visible the pads are on a phone (0 = invisible, 1 = solid). Was 0.22 before P-13c
  padY: 0.38, // height of the pads' centre as a fraction of the screen, from the top
  padSize: 64, // button diameter on a phone, art px (the screen is 360 tall). Was 44 before P-13a, 52 before P-13c
  // P-13b tablets: pads in the lower corners, where the hands hold it. Smaller in art px because a tablet shows each art px much bigger.
  padYTablet: 0.72, // height of the pads' centre on a tablet (was padY's 0.38 before P-13b)
  padSizeTablet: 44, // button diameter on a tablet, art px (was padSize's 52)
  padInsetTablet: 8, // gap from the side of the screen on a tablet, art px (was padInset's 26)
  padAlphaTablet: 0.22, // how visible the pads are on a tablet (P-13c gave phones their own, stronger value; tablets keep this one)
  padInset: 26, // gap from the side of the screen to the pad, art px. Was 14 before P-13a
  // T-33 the picture fits the screen (read by game/view.ts; the sim never looks at these)
  viewFill: 1, // 1 = on a screen wider than 16:9 the picture widens to fill it (up to 2.37:1). 0 = always 640 wide with bars at the sides, as before
  viewZoom: 1.67, // T-33d (was 1.33: "character is still too small — zoom in more"). T-33a, phones only: how much bigger the world is drawn (snaps to whole pixels: 1, 1.33, 1.67 on most phones). 1 = as before
  playerAt: 0.27, // T-33a, phones only: where the skater sits, as a fraction of the screen's width from the left: just clear of the left pad. 0.234 = as before (150 of 640)
  // T-34 portrait on a phone: the game in the top of the screen, the pads on a deck below it, like a handheld
  portrait: 1, // 1 = a phone held upright plays that way. 0 = it asks you to turn the phone, as before
  portraitDeck: 0.33, // how much of the screen's height the deck with the pads takes
  portraitZoom: 1.33, // how much bigger the world is drawn upright (snaps to whole pixels like viewZoom). The screen is narrow: 1.33 shows 300 art px of street (sideways: 585), 1 shows 400 with a smaller skater
  playerAtPortrait: 0.17, // where the skater sits upright, as a fraction of the screen's width from the left
  padSizePortrait: 66, // button diameter on the deck, art px (the screen is 400 wide)
  // P-14 one thumb across two trick buttons presses both
  padChordDeg: 15, // a touch within this many degrees of the line between two trick buttons presses both; also lets a rolling thumb press the next button. 0 = off
  // P-15 jamming trick buttons on a rail costs balance
  rushMs: 200, // a switch-up this soon after the previous one is rushed; under half of this it is rushed twice over. 0 = off
  rushKick: 1, // extra shove to the lean per rushed switch-up (doubled under half the window)
  // P-15a mashing escalates
  rushChain: 1, // each further rushed switch-up in a row adds this many more shoves (0 = every rushed one costs the same)
  // P-17 step down off a rail
  railDrop: 1, // ↓ while grinding drops you off the rail to whatever is below
  // P-18 the lean follows you from rail to rail
  balanceCarryMs: 3000, // a new grind this soon after the last one starts with the lean you left on, fading to nothing over this time. 0 = off
  balanceCarry: 0.5, // how much of that wobble (lean, tipping speed, the landing jolt) comes back at once. 1 = all of it, as before P-18a
  relockKick: 1, // landing back on a rail inside the window shoves the lean further the way it already leans
  stanceHardness: 0.4, // how much of a stance's difficulty speeds up the lean (1 = all of it, 0 = every stance tips like the easiest)
  // T-23 finite stages (only read on the 'stage' course, so no LEGACY value: older recordings never get there)
  checkpointLives: 1, // lives handed back when you pass a checkpoint (never above the starting number)
  // T-29 apartment blocks on STREET and STACKS: a stoop, a shop awning and fire-escape balconies two and three floors up
  apartments: 1, // 0 = the courses as they were laid out before T-29 (older recordings replay with 0)
  // T-25 the camera follows you up (view only: no rule reads these)
  camGround: 1, // how much of the ground's own height the camera climbs (1 = raised street sits where street always sits)
  camFollow: 0.7, // how much of your height above that the camera climbs, once you are past the dead zone
  camDeadzone: 100, // art px above the ground before the camera starts to follow, for a skater with air 1 (× air² for the others): an ordinary jump tops out at 81, so at four fifths of it for everyone. Was a flat 90 before T-25a, which MARIA's jump (98) cleared
  camSpeed: 4, // how fast the camera catches up, per second
  // T-35b frame pacing (view only: no rule reads it, and a recording replays the same with any value)
  frameSnapMs: 1, // a frame within this many ms of a whole step (or half, two, three) counts as exactly that, so a 60 Hz screen gets one step a frame instead of none-then-two. 0 = frames as they come (before T-35b)
  // T-24 slopes (only felt where the ground slopes, which is only on the 'slopes' test course so far)
  slopeSpeed: 2.0, // how much a slope changes your rolling speed: × the gradient (a slope here is about 0.16, so ±31%). Was 1.6 (±25%) before T-24b
  slopeMax: 0.4, // the most a slope may add or take, as a fraction (0.3 before T-24b)
  slopeJump: 1.5, // a jump leaves along the slope: this much of the ground's own climb is added to (or taken off) the jump
  // T-23a being sent back has to be felt: you start again from nearly standing, a little before the checkpoint, and roll through it
  respawnBack: 180, // how far before the checkpoint you are put back, world px (the street there is kept clear)
  // T-24c a short climb costs nothing: uphill only slows you once it has gone on a while, and then gently
  slopeUpDelay: 2, // seconds of continuous uphill before it starts to slow you (a slope today takes about a second, so none of them do). 0 = at once, as before
  slopeUpScale: 0.4, // how much of the slope's speed change an uphill takes once it does (1 = as much as a downhill gives, as before)
  // P-23 a push carries into the jump off a ramp
  pushJump: 0.06, // extra take-off speed, as a fraction, for a jump off an up-slope or a kicker launch made while a push is still going (about an eighth higher). 0 = none, as before
  pushJumpSecs: 2.5, // P-23a: how long after a push that bonus is still there (it used to end with the push itself, 1.5 s — and a ramp comes into view about 2 s out)
  pushJumpLip: 0.5, // P-23c: how much of that bonus you get for rolling off a kicker's lip without pressing jump (1 = all of it, as before)
  // P-24 a jump pressed on a kicker is the kicker's launch
  kickerJump: 1, // 1 = pressing jump anywhere on a kicker launches you as its lip would (with the push bonus). 0 = it was an ordinary jump, weaker than the launch, as before
  // P-21 a combo's multiplier stops growing
  comboMultCap: 8, // the most a combo is multiplied by, however many tricks are in it (every trick still adds its own points). 0 = no cap, as before
  // P-22 no points for just rolling along
  distancePoints: 0, // 1 = the score also counts 1 point per 10 px rolled, as before. The distance itself is still measured and shown
  // T-37 nothing to hit where you come down from a high rail
  dropClear: 0.5, // seconds to see the street and react after landing from a rail 60 or more up: no cone, barrier or ledge is laid nearer than that. 0 = off, as before
  // T-23b buildings on a stage
  stageBlocks: 1, // 1 = stages mix shops and apartment blocks into the street patterns. 0 = street patterns only, as STAGE 1 was first laid out (only the first set's STAGE 1 reads it: `stageSet` 1)
  // T-34b a tablet held upright: the pads' buttons a little further apart, and the pads a little further in from the sides (their height is unchanged)
  padSpreadTabletUp: 0.88, // distance from the pad's centre to each button, as a share of the button's size (0.76 before, and everywhere else)
  padInTabletUp: 16, // extra gap from the side of the screen, art px (0 before)
  // P-13e the trick pad's buttons each get a colour, faintly
  padColors: 1, // 1 = X cyan · A pink · B yellow · Y green (ring, letter and the glow when pressed). 0 = all yellow, as before
  // A-01 the sounds for points
  soundSet: 1, // 1 = landed tricks, switch-ups and banked combos are lower and grittier (a thump and bass stabs). 0 = the first set (high chimes), as before
  // T-26 pick-ups on stages: steadier balance, a bigger jump, an extra life. They last until the stage ends (a checkpoint restart keeps them)
  pickups: 1, // 1 = stages lay pick-ups on their harder lines. 0 = none are laid, as before
  pickupBalance: 0.8, // each balance pick-up makes the lean run away this much slower (× per pick-up, never below half)
  pickupAir: 0.05, // each air pick-up adds this share to every take-off, jumps and kicker launches alike (three count at most)
  pickupReach: 14, // how near the skater's body a pick-up is collected, world px
  pickupLives: 5, // the most lives an extra-life pick-up can take you to (a checkpoint still only refills to the starting number)
  // T-27a something to grind at street level under the tall buildings
  groundLines: 1, // 1 = a low rail along the foot of every apartment block's fire-escape wall. 0 = the street there is empty, as before
  // T-24d hills with bends (only on stages that ask for hills: Austin)
  stageHills: 1, // 1 = those stages' ground climbs and drops in bent, lopsided hills. 0 = the same stages laid flat
  // T-32c planters: shop front steps dressed as planters (looks only on STREET, STACKS and STAGE 1; the newer stages also lay rows of tubs)
  planters: 1, // 1 = about half the shop steps are planters. 0 = every step is the plain one, as before
  respawnSpeed: 0.1, // the speed you start again with, as a fraction of the starting speed
  // T-27b the stages, second set (his notes after S15: "too easy", "longer courses, more variation, more buildings esp towards the ends")
  stageSet: 2, // 2 = the six stages as rebuilt after S15: longer, harder toward the end, a finale, tall lines in Austin. 1 = the six stages as first laid out (0.25.0), which is what earlier recordings were played on
  // T-27c the third star is for the pick-ups
  starPickups: 1, // 1 = the third star is every pick-up collected by the finish. 0 = it is "no restarts", as before (also what a stage with no pick-ups falls back to)
  // P-25 held grabs: keep the trick button down and the grab is held, earning more the longer it is
  grabHold: 1, // 1 = a grab (TrickDef.grab) whose button is still down when it would finish is held instead, until the button is let go. 0 = every air trick ends on its own, as before
  grabHoldRate: 1.5, // share of the grab's own points earned per second held past its normal length (like grindPointsRate for grinds)
  grabTuckMs: 100, // letting go ends the grab this long afterwards (the tuck-out). With landGraceMs at 100 a release on any step up to the touchdown itself lands clean; still holding at touchdown is a slam
  // P-28 only different tricks build the multiplier
  comboDistinct: 1, // 1 = a combo is multiplied by the number of DIFFERENT tricks in it (a fakie version counts as its own trick), up to comboMultCap. 0 = by the number of tricks, as before
  // T-27d stars: the first is a combo goal, the third is five pick-ups
  starFlawless: 1, // T-27e: 1 = the first star is a flawless run: finish with no bails (his pick). 0 = whatever starCombo says
  starCombo: 1, // 1 = the first star is "bank a ×N combo" (StageDef.multGoal: ×4, ×5, ×6 by stage number). 0 = it is "finish", as before
  starPickupsNeed: 5, // the third star is this many pick-ups by the finish (all of them on a stage with fewer). 0 = every pick-up, as before
  // T-32d tub planters come back: one or two, set back against the wall, nothing to hit
  planterTubs: 1, // 1 = on the second set some shops have one or two tub planters you roll past (and can grind); 'shop-tubs' lays one or two set-back tubs instead of a row of 3–4 blocking ones. 0 = the layouts as before
  // ER-A2 baked stages
  stageBaked: 1, // 1 = an approved stage is loaded from stored data (core/stages), so pattern changes cannot move it. 0 = every stage is laid out from its patterns each time, as before
};
export type CfgKey = keyof typeof DEF;
export const DEFAULTS: Readonly<Record<CfgKey, number>> = Object.freeze({ ...DEF });
/** A whole set of tuning values. */
export type Tuning = Record<CfgKey, number>;
/**
 * The live values: what the game is played with, and what the tuning panel changes. Never cache a value across steps.
 * ER-A3: the rules do not read this directly any more. A `Sim` is handed its tuning (`SimOptions.cfg`) and the level and the
 * bots take it from the sim; this object is only the default, so the game, the panel and the tests work as they did — and a
 * sim given a tuning of its own (`tuningOf`, `recordedTuning`) runs beside others without anything being swapped and put back.
 */
export const CFG: Tuning = { ...DEF };
/** A tuning of its own: the defaults with `over` on top, frozen. For a sim that must not follow the live values. */
export const tuningOf = (over: Partial<Tuning> = {}): Readonly<Tuning> => Object.freeze({ ...DEFAULTS, ...over });

/** Pre-change values for keys introduced by a playtest change (see header). */
// prettier-ignore
export const LEGACY: Partial<Record<CfgKey, number>> = {
  balanceControlScale: 0, balanceSettleMs: 0, switchUpKick: 0.4, stanceHardness: 1,
  stageBaked: 0, grabHold: 0, comboDistinct: 0, starFlawless: 0, starCombo: 0, starPickupsNeed: 0, planterTubs: 0,
  pickups: 0, groundLines: 0, stageHills: 0, planters: 0, stageSet: 1, starPickups: 0,
  apartments: 0, comboMultCap: 0, distancePoints: 1, slopeUpDelay: 0, slopeUpScale: 1, pushJump: 0, pushJumpSecs: 1.5, kickerJump: 0, pushJumpLip: 1,
  frameSnapMs: 0, viewFill: 0, viewZoom: 1, playerAt: 0.234, portrait: 0, dropClear: 0, stageBlocks: 0, padSpreadTabletUp: 0.76, padInTabletUp: 0, padColors: 0, soundSet: 0,
  railIntentMs: 0, railTrickPicksGrind: 0, landGraceMs: 0, trickBufferMs: 0, coyoteMs: 0, allSlotsFromStart: 0, preJumpMs: 0, pushBoost: 0, fakieEnabled: 0, airTurn: 0, railEndJump: 0, touchLayout: 0, padChordDeg: 0, padYTablet: 0.38, padSizeTablet: 52, padInsetTablet: 26, rushMs: 0, rushChain: 0, railDrop: 0, balanceCarryMs: 0,
};

/** A control shown in the tuning panel. */
export interface Knob {
  key: CfgKey;
  group: string;
  label: string;
  kind: 'toggle' | 'slider';
  min?: number;
  max?: number;
  step?: number;
  /** One line on what it does, in player terms. */
  hint?: string;
}
/** Panel layout. Groups are change IDs (newest work first) then base feel. */
// prettier-ignore
export const KNOBS: Knob[] = [
  { key: 'grabHold', group: 'P-25 Held grabs', label: 'Hold a grab for more points', kind: 'toggle', hint: 'Keep the trick button down and the grab is held; let go before you land. Still holding at touchdown is a slam. Off = every grab ends on its own (before)' },
  { key: 'grabHoldRate', group: 'P-25 Held grabs', label: 'Points per second held', kind: 'slider', min: 0, max: 4, step: 0.1, hint: 'As a share of the grab\'s own points. 1.5 = half a second held is worth three quarters of the trick again' },
  { key: 'grabTuckMs', group: 'P-25 Held grabs', label: 'Tuck-out after letting go (ms)', kind: 'slider', min: 0, max: 300, step: 10, hint: 'The grab ends this long after the button is released. At or under the landing forgiveness (100) a release at any moment before touchdown lands clean; higher = you must let go that much earlier' },
  { key: 'comboDistinct', group: 'P-28 Variety builds the multiplier', label: 'Only different tricks count', kind: 'toggle', hint: 'On = the multiplier is the number of different tricks in the combo (fakie versions count as their own), up to the cap. Off = every trick adds one (before)' },
  { key: 'starFlawless', group: 'T-27d Stars', label: 'First star: no bails', kind: 'toggle', hint: 'On = finish without a single bail. Off = the ×N combo goal below' },
  { key: 'starCombo', group: 'T-27d Stars', label: 'First star: bank a ×N combo', kind: 'toggle', hint: 'On = ×4 on a city\'s first stage, ×5 on its second, ×6 on its third. Off = the first star is for finishing (before)' },
  { key: 'starPickupsNeed', group: 'T-27d Stars', label: 'Third star: how many pick-ups', kind: 'slider', min: 0, max: 8, step: 1, hint: '0 = every pick-up on the stage (before). A stage with fewer asks for all of its own' },
  { key: 'planterTubs', group: 'T-32 Ledges', label: 'Tub planters you roll past', kind: 'toggle', hint: 'On = one or two tubs set back against the wall at some shops on the second set: nothing to hit, still grindable. Off = rows of 3–4 tubs in the way on Austin 1 and 2 (before). Applies to the next run' },
  { key: 'stageBaked', group: 'T-27 Stages, second set', label: 'Stages from stored layouts', kind: 'toggle', hint: 'On = a finished stage is loaded as it was approved. Off = laid out again from the patterns each time (the two differ once a pattern has changed since the bake). Applies to the next run.' },
  { key: 'stageSet', group: 'T-27 Stages, second set', label: 'Which set of stages', kind: 'slider', min: 1, max: 2, step: 1, hint: '2 = the longer, harder stages built after his first play of all six. 1 = the stages as first laid out. Applies to the next run' },
  { key: 'starPickups', group: 'T-27 Stages, second set', label: 'Third star: every pick-up', kind: 'toggle', hint: 'On = the third star is for collecting every pick-up on the stage. Off = it is for finishing with no restarts (before)' },
  { key: 'pickups', group: 'T-26 Pick-ups', label: 'Pick-ups on stages', kind: 'toggle', hint: 'Balance, air and an extra life, on the harder lines. They last until the stage ends. Off = none. Applies to the next run' },
  { key: 'pickupBalance', group: 'T-26 Pick-ups', label: 'Balance pick-up: how much slower the lean runs away', kind: 'slider', min: 0.5, max: 1, step: 0.05, hint: '× per pick-up collected, never below half. 1 = no effect' },
  { key: 'pickupAir', group: 'T-26 Pick-ups', label: 'Air pick-up: extra take-off', kind: 'slider', min: 0, max: 0.12, step: 0.01, hint: 'Share added to every jump and kicker launch, per pick-up (three count at most). 0.05 = about a tenth higher each' },
  { key: 'pickupReach', group: 'T-26 Pick-ups', label: 'How near counts as collected', kind: 'slider', min: 6, max: 24, step: 1, hint: 'World px from the skater\'s body' },
  { key: 'pickupLives', group: 'T-26 Pick-ups', label: 'Most lives an extra life can take you to', kind: 'slider', min: 3, max: 6, step: 1 },
  { key: 'groundLines', group: 'T-27 Lines', label: 'A low rail under the tall buildings', kind: 'toggle', hint: 'On = something to grind at street level along an apartment block. Off = the street there is empty (before). Applies to the next run' },
  { key: 'stageHills', group: 'T-24 Slopes', label: 'Hills with bends on the Austin stages', kind: 'toggle', hint: 'Off = the same stages laid flat. Applies to the next run' },
  { key: 'planters', group: 'T-32 Ledges', label: 'Planters at the shops', kind: 'toggle', hint: 'About half the shop steps become planters: box, brick, bench, and on the newer stages rows of tubs. Off = plain steps (before)' },
  { key: 'dropClear', group: 'T-37 Clear street under a big drop', label: 'Seconds of clear street after a high rail', kind: 'slider', min: 0, max: 1.5, step: 0.1, hint: 'After a rail 60 or more up, nothing you can hit is laid where you could land, plus this long to see it coming. 0 = off (before). Changes where things stand, so it applies to the next run' },
  { key: 'stageBlocks', group: 'T-23 Stages', label: 'Buildings on STAGE 1', kind: 'toggle', hint: 'On = shops and apartment blocks among the rails and cones. Off = the stage as it was first laid out' },
  { key: 'soundSet', group: 'A-01 Sounds for points', label: 'New sounds for tricks and combos', kind: 'toggle', hint: 'On = lower and grittier. Off = the first set (high chimes)' },
  { key: 'padColors', group: 'P-13e Coloured trick buttons', label: 'A colour per trick button', kind: 'toggle', hint: 'X cyan · A pink · B yellow · Y green. Off = all yellow' },
  { key: 'padSpreadTabletUp', group: 'T-34b Pads on a tablet held upright', label: 'How far apart the buttons are', kind: 'slider', min: 0.7, max: 1.1, step: 0.02, hint: 'Centre of the pad to each button, as a share of the button size. 0.76 = before' },
  { key: 'padInTabletUp', group: 'T-34b Pads on a tablet held upright', label: 'Extra gap from the sides', kind: 'slider', min: 0, max: 60, step: 2, hint: 'Art px. 0 = before' },
  { key: 'portrait', group: 'T-34 Portrait (trial)', label: 'Play with the phone upright', kind: 'toggle', hint: 'On = held upright, the game is in the top of the screen and the pads are on a deck below. Off = upright asks you to turn the phone' },
  { key: 'portraitDeck', group: 'T-34 Portrait (trial)', label: 'Height of the deck with the pads', kind: 'slider', min: 0.25, max: 0.45, step: 0.01, hint: 'Share of the screen. 0.33 = a third' },
  { key: 'portraitZoom', group: 'T-34 Portrait (trial)', label: 'Zoom upright', kind: 'slider', min: 1, max: 2, step: 0.01, hint: 'Snaps to whole pixels: 1, 1.33, 1.67 on most phones. At 1.33 you see about 0.7 s ahead at top speed (sideways: 1.2 s); at 1 about 1 s, with a smaller skater' },
  { key: 'playerAtPortrait', group: 'T-34 Portrait (trial)', label: 'Where the skater sits upright', kind: 'slider', min: 0.1, max: 0.4, step: 0.005 },
  { key: 'padSizePortrait', group: 'T-34 Portrait (trial)', label: 'Button size on the deck', kind: 'slider', min: 40, max: 78, step: 1 },
  { key: 'viewFill', group: 'T-33 Picture fits the screen', label: 'Fill a wide screen', kind: 'toggle', hint: 'On = no black bars at the sides on a phone held sideways (the picture shows more street). Off = always 16:9' },
  { key: 'viewZoom', group: 'T-33 Picture fits the screen', label: 'Zoom on a phone', kind: 'slider', min: 1, max: 2, step: 0.01, hint: 'How much bigger the skater and the street are drawn (1.33 before T-33d). Snaps to whole pixels, so on most phones the steps are 1, 1.33, 1.67 and 2. Bigger = you see less of what is coming' },
  { key: 'playerAt', group: 'T-33 Picture fits the screen', label: 'Where the skater sits on a phone', kind: 'slider', min: 0.15, max: 0.45, step: 0.005, hint: 'Fraction of the screen from the left edge. Further right = clear of the left pad, but less warning of what is coming' },
  { key: 'apartments', group: 'T-29 Apartment blocks', label: 'Apartment blocks with fire escapes', kind: 'toggle', hint: 'On STREET and STACKS. Off = the courses as they were before' },
  { key: 'camFollow', group: 'T-25 Camera', label: 'Camera follows you up', kind: 'slider', min: 0, max: 1, step: 0.05, hint: 'How much of your height the camera climbs once you are well above the ground. 0 = the camera never follows a jump or a high rail' },
  { key: 'camDeadzone', group: 'T-25 Camera', label: 'How high before it follows', kind: 'slider', min: 40, max: 160, step: 5, hint: 'Art px above the ground, scaled to each skater so it is always a quarter above their own full jump. A kicker jump goes about half as high again' },
  { key: 'camGround', group: 'T-25 Camera', label: 'Camera follows the ground', kind: 'slider', min: 0, max: 1, step: 0.1, hint: 'On slopes. 1 = raised street sits where street always sits and the city slides behind it. 0 = the camera stays put (before T-25)' },
  { key: 'camSpeed', group: 'T-25 Camera', label: 'Camera catch-up speed', kind: 'slider', min: 1, max: 12, step: 0.5 },
  { key: 'frameSnapMs', group: 'T-35 Smoothness', label: 'Even out the frame beat', kind: 'slider', min: 0, max: 2, step: 0.25, hint: 'A frame this close (ms) to one step of the game counts as exactly one, so the street moves the same amount every frame. 0 = off, as before 0.27.4: on a 60 Hz screen the picture could stand still for a frame and then jump' },
  { key: 'slopeSpeed', group: 'T-24 Slopes', label: 'How much a slope changes your speed', kind: 'slider', min: 0, max: 4, step: 0.1, hint: '× the gradient. 2 = about a third faster downhill and a quarter slower uphill. 0 = slopes are scenery' },
  { key: 'slopeMax', group: 'T-24 Slopes', label: 'Most speed a slope can add or take', kind: 'slider', min: 0, max: 0.6, step: 0.05 },
  { key: 'slopeUpDelay', group: 'T-24 Slopes', label: 'Seconds uphill before you slow down', kind: 'slider', min: 0, max: 4, step: 0.25, hint: 'A climb shorter than this costs no speed. Today\'s slopes take about a second' },
  { key: 'slopeUpScale', group: 'T-24 Slopes', label: 'How much a long climb slows you', kind: 'slider', min: 0, max: 1, step: 0.1, hint: 'As a share of what a downhill gives. 1 = the same' },
  { key: 'slopeJump', group: 'T-24 Slopes', label: 'Uphill jumps go higher', kind: 'slider', min: 0, max: 4, step: 0.25, hint: 'How much of the climb is added to a jump made on an up-slope (and taken off one made downhill). 0 = every jump is the same' },
  { key: 'respawnBack', group: 'T-23 Stages', label: 'Sent back: how far before the checkpoint', kind: 'slider', min: 0, max: 220, step: 10, hint: 'World px. 0 = on the checkpoint itself (before T-23a)' },
  { key: 'respawnSpeed', group: 'T-23 Stages', label: 'Sent back: starting speed', kind: 'slider', min: 0, max: 1, step: 0.05, hint: 'Fraction of the starting speed. 1 = already rolling (before T-23a)' },
  { key: 'checkpointLives', group: 'T-23 Stages', label: 'Lives given back at a checkpoint', kind: 'slider', min: 0, max: 3, step: 1, hint: 'Stages only. Out of lives = back to the last checkpoint with all of them' },
  { key: 'balanceCarryMs', group: 'P-18 The lean follows you', label: 'How long the lean is remembered (ms)', kind: 'slider', min: 0, max: 6000, step: 250, hint: 'Leave a rail leaning, lock onto a rail again within this time: you start with that lean, less the longer you were off. 0 = every grind starts level (before)' },
  { key: 'balanceCarry', group: 'P-18 The lean follows you', label: 'How much of it comes back', kind: 'slider', min: 0, max: 1, step: 0.05 },
  { key: 'relockKick', group: 'P-18 The lean follows you', label: 'Jolt when you land back on a rail', kind: 'slider', min: 0, max: 2, step: 0.05, hint: 'Pushes the lean further the way it already leans. 0 = landing is free' },
  { key: 'comboMultCap', group: 'P-21 Combo cap', label: 'Highest combo multiplier', kind: 'slider', min: 0, max: 20, step: 1, hint: 'A combo is multiplied by the number of tricks in it, up to this. Tricks past it still add their own points. 0 = no cap' },
  { key: 'distancePoints', group: 'P-22 Distance points', label: 'Points for distance rolled', kind: 'toggle', hint: 'On = 1 point per 10 px rolled is added to the score, as before. Off = the score is tricks only' },
  { key: 'pushJump', group: 'P-23 Push into a ramp', label: 'Higher off a ramp while pushing', kind: 'slider', min: 0, max: 0.2, step: 0.01, hint: 'Extra take-off speed for a jump off an up-slope, or a kicker launch, made while a push is still going. 0.06 = about an eighth higher. 0 = off' },
  { key: 'pushJumpSecs', group: 'P-23 Push into a ramp', label: 'Seconds a push still counts for the jump', kind: 'slider', min: 0.5, max: 4, step: 0.25, hint: 'A push made this long before leaving the ramp still gives the higher jump. The push itself lasts 1.5 s' },
  { key: 'pushJumpLip', group: 'P-23 Push into a ramp', label: 'Share of it for rolling off without a jump', kind: 'slider', min: 0, max: 1, step: 0.1, hint: 'A pushed launch off a kicker with no jump pressed gets this much of the bonus. 1 = the same as a pressed jump' },
  { key: 'kickerJump', group: 'P-24 Jump on a kicker', label: 'Jumping on a kicker launches you', kind: 'toggle', hint: 'On = a jump pressed anywhere on the ramp is the full launch. Off = it is an ordinary, lower jump and the launch is lost' },
  { key: 'railDrop', group: 'P-17 Drop off a rail', label: 'Down arrow drops you off the rail', kind: 'toggle', hint: '↓ on the keyboard or the left pad while grinding: step off and fall to whatever is below. The combo carries on' },
  { key: 'rushMs', group: 'P-15 Jamming trick buttons on a rail', label: 'Rushed switch-up window (ms)', kind: 'slider', min: 0, max: 400, step: 10, hint: 'A switch-up this soon after the previous one shoves your balance; under half of this, twice as hard. The first switch-up of a grind is never rushed. 0 = off' },
  { key: 'rushKick', group: 'P-15 Jamming trick buttons on a rail', label: 'Shove per rushed switch-up', kind: 'slider', min: 0, max: 3, step: 0.05, hint: 'At 1: a quick pair is a visible wobble, four jammed in a row falls about 3 times in 10, mashing down a whole rail nearly always falls' },
  { key: 'rushChain', group: 'P-15 Jamming trick buttons on a rail', label: 'Mashing escalates (P-15a)', kind: 'slider', min: 0, max: 2, step: 0.25, hint: 'Each further rushed switch-up in a row adds this many more shoves. 0 = every rushed one costs the same' },
  { key: 'padChordDeg', group: 'P-14 Two trick buttons with one thumb', label: 'Width of the in-between zone (degrees)', kind: 'slider', min: 0, max: 30, step: 1, hint: 'Touch between two trick buttons = both, nearest first; rolling the thumb onto another button presses it too. Wider = easier to hit both, easier to do it by accident. 0 = off' },
  { key: 'touchLayout', group: 'P-13 Touch controls', label: 'Touch layout', kind: 'slider', min: 0, max: 1, step: 1, hint: '0 = thumb zones and swipes (before) · 1 = button pads: left is the arrow keys (jump, turn, push), right is W A S D (tricks)' },
  { key: 'padAlpha', group: 'P-13 Touch controls', label: 'Pad visibility', kind: 'slider', min: 0.05, max: 0.8, step: 0.01, hint: 'Lower = fainter. Phones (0.22 before P-13c)' },
  { key: 'padY', group: 'P-13 Touch controls', label: 'Pad height on screen', kind: 'slider', min: 0.2, max: 0.8, step: 0.01, hint: '0.5 = centred, lower numbers = nearer the top' },
  { key: 'padSize', group: 'P-13 Touch controls', label: 'Button size', kind: 'slider', min: 30, max: 84, step: 1, hint: 'Phones (52 before P-13c)' },
  { key: 'padYTablet', group: 'P-13b Touch controls on a tablet', label: 'Pad height on screen', kind: 'slider', min: 0.2, max: 0.85, step: 0.01, hint: 'Tablets only. Higher numbers = nearer the bottom. Phones use the P-13 sliders' },
  { key: 'padSizeTablet', group: 'P-13b Touch controls on a tablet', label: 'Button size', kind: 'slider', min: 28, max: 64, step: 1 },
  { key: 'padInsetTablet', group: 'P-13b Touch controls on a tablet', label: 'Gap from the screen edge', kind: 'slider', min: 0, max: 80, step: 2 },
  { key: 'padAlphaTablet', group: 'P-13b Touch controls on a tablet', label: 'Pad visibility', kind: 'slider', min: 0.05, max: 0.8, step: 0.01 },
  { key: 'padInset', group: 'P-13 Touch controls', label: 'Gap from the screen edge', kind: 'slider', min: 0, max: 80, step: 2 },
  { key: 'fakieEnabled', group: 'P-06 Fakie', label: 'Fakie stance', kind: 'toggle', hint: 'Turn round on the ground; a 180 or 540 leaves you facing the other way' },
  { key: 'fakieBonus', group: 'P-06 Fakie', label: 'Fakie points bonus', kind: 'slider', min: 0, max: 0.6, step: 0.05 },
  { key: 'fakieBalance', group: 'P-06 Fakie', label: 'Extra balance difficulty when fakie', kind: 'slider', min: 0, max: 0.5, step: 0.05 },
  { key: 'pushBoost', group: 'P-05 Push', label: 'Push strength', kind: 'slider', min: 0, max: 0.45, step: 0.01, hint: 'Extra speed while a push lasts (0.22 = 22%). 0 = no pushing' },
  { key: 'pushSecs', group: 'P-05 Push', label: 'Push length (s)', kind: 'slider', min: 0.5, max: 3, step: 0.1 },
  { key: 'pushCooldown', group: 'P-05 Push', label: 'Time between pushes (s)', kind: 'slider', min: 0.5, max: 5, step: 0.1 },
  { key: 'airTurn', group: 'P-12 Turn in the air', label: 'Turn round mid-jump (a 180)', kind: 'toggle', hint: '← on keyboard, right-thumb tap on touch. Off: tap in the air is the up trick again' },
  { key: 'railEndJump', group: 'P-12 Turn in the air', label: 'Jump on the last frame of a rail', kind: 'toggle' },
  { key: 'preJumpMs', group: 'P-07 Trick just before take-off', label: 'Swipe-before-jump window (ms)', kind: 'slider', min: 0, max: 300, step: 10, hint: 'A trick swipe on the ground this close before you jump fires as you leave. 0 = off' },
  { key: 'trickBufferMs', group: 'P-04 Inputs that did nothing', label: 'Trick queue window (ms)', kind: 'slider', min: 0, max: 400, step: 10, hint: 'Swipe while a trick is finishing: it fires when the first one ends. 0 = off' },
  { key: 'coyoteMs', group: 'P-04 Inputs that did nothing', label: 'Late jump off a rail end (ms)', kind: 'slider', min: 0, max: 300, step: 10 },
  { key: 'allSlotsFromStart', group: 'P-04 Inputs that did nothing', label: 'A trick in every direction from level 1', kind: 'toggle' },
  { key: 'landGraceMs', group: 'P-03 Near-miss landings', label: 'Landing forgiveness (ms)', kind: 'slider', min: 0, max: 250, step: 10, hint: 'A trick this close to finished when you touch down counts as landed. 0 = off' },
  { key: 'railIntentMs', group: 'P-02 Swipe picks the grind', label: 'Swipe-before-rail window (ms)', kind: 'slider', min: 0, max: 300, step: 10, hint: 'A swipe this close to touching a rail picks the stance instead of starting an air trick. 0 = off' },
  { key: 'railTrickPicksGrind', group: 'P-02 Swipe picks the grind', label: 'Finished air trick picks the stance', kind: 'toggle', hint: 'Land a trick, then a rail: you lock into the stance for that swipe direction' },
  { key: 'balanceControlScale', group: 'P-01 Balance you can save', label: 'Steering strength vs the stance', kind: 'slider', min: 0, max: 1.3, step: 0.05, hint: 'Higher = a lean can be pulled back from further over' },
  { key: 'balanceSettleMs', group: 'P-01 Balance you can save', label: 'Calm moment after locking in (ms)', kind: 'slider', min: 0, max: 900, step: 50, hint: 'Time before a new stance starts to tip (400 before P-16, 200 until P-20)' },
  { key: 'stanceHardness', group: 'P-01 Balance you can save', label: 'How much faster hard stances tip', kind: 'slider', min: 0, max: 1, step: 0.05, hint: '1 = Unity tips over twice as fast as Frontside; lower = closer together' },
  { key: 'balanceDamp', group: 'P-01 Balance you can save', label: 'Lean damping', kind: 'slider', min: 2, max: 9, step: 0.5, hint: 'Higher = the lean builds more slowly (was 4)' },
  { key: 'switchUpKick', group: 'P-01 Balance you can save', label: 'Shove from a switch-up', kind: 'slider', min: 0, max: 0.6, step: 0.05 },
  { key: 'jumpV', group: 'Base feel', label: 'Jump power', kind: 'slider', min: 240, max: 420, step: 5 },
  { key: 'gravity', group: 'Base feel', label: 'Gravity', kind: 'slider', min: 600, max: 1300, step: 25 },
  { key: 'baseSpeed', group: 'Base feel', label: 'Starting speed', kind: 'slider', min: 100, max: 220, step: 5 },
  { key: 'maxSpeedBonus', group: 'Base feel', label: 'Extra speed late in a run', kind: 'slider', min: 0, max: 220, step: 10 },
  { key: 'balanceInstability', group: 'Base feel', label: 'How fast a lean runs away', kind: 'slider', min: 3, max: 20, step: 0.5, hint: '8 before P-16, 12 until P-20' },
  { key: 'balanceTimeRamp', group: 'Base feel', label: 'Harder the longer you grind', kind: 'slider', min: 0, max: 0.6, step: 0.05, hint: 'Was 0.25 before P-20' },
  { key: 'balanceNoise', group: 'Base feel', label: 'Random wobble', kind: 'slider', min: 0, max: 30, step: 0.5, hint: '8 before P-16, 20 until P-20' },
  { key: 'comboGrace', group: 'Base feel', label: 'Seconds before a combo banks', kind: 'slider', min: 0.2, max: 2, step: 0.1, hint: '0.9 until P-27' },
];

const known = (k: string): k is CfgKey => k in DEF && k !== 'dt';
/** Override live tuning. Unknown keys and non-numbers are ignored. */
export function setTuning(over: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(over)) if (known(k) && typeof v === 'number' && Number.isFinite(v)) CFG[k] = v;
}
export function resetTuning(): void {
  Object.assign(CFG, DEFAULTS);
}
/** Only the keys that currently differ from the defaults. */
export function tuningOverrides(): Partial<Record<CfgKey, number>> {
  const o: Partial<Record<CfgKey, number>> = {};
  for (const k of Object.keys(DEF) as CfgKey[]) if (CFG[k] !== DEFAULTS[k]) o[k] = CFG[k];
  return o;
}
/** The full tuning a recording was played with: its stored values, LEGACY for keys it predates. */
export function recordedTuning(cfg: Record<string, number>): Record<CfgKey, number> {
  const t = { ...DEFAULTS } as Record<CfgKey, number>;
  for (const k of Object.keys(DEF) as CfgKey[]) {
    if (k === 'dt') continue;
    if (typeof cfg[k] === 'number') t[k] = cfg[k];
    else if (LEGACY[k] !== undefined) t[k] = LEGACY[k]!;
  }
  return t;
}
/** Run `fn` under a recording's tuning, then put the live tuning back. */
export function withTuning<T>(cfg: Record<string, number>, fn: () => T): T {
  const saved = { ...CFG };
  Object.assign(CFG, recordedTuning(cfg));
  try {
    return fn();
  } finally {
    Object.assign(CFG, saved);
  }
}
