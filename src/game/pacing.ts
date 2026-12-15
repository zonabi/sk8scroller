/**
 * How much time a frame hands to the sim (T-35b).
 *
 * The sim moves in fixed steps of 1/60 s and the picture shows the latest step. A screen that refreshes 60 times a second
 * delivers frames almost exactly one step apart — almost: the browser's clock is coarse (Safari rounds it to a whole
 * millisecond) and the engine averages it, so a frame arrives as 16.6 or 16.7 ms against a step of 16.667. Added up as they
 * come, those leave the running total sitting on the edge of a step, where one frame gets no step (the picture stands still)
 * and the next gets two (it jumps): stutter at a perfectly steady 60 fps. Measured on his Mac in Safari, 2026-12-14: 637 of
 * 4397 frames of an AUSTIN 1 run, with 3 frames late.
 *
 * So a frame that is within `tolMs` of a whole step, of half a step (a 120 Hz screen) or of two or three steps (a screen or a
 * device running at 30 or 20) counts as exactly that. Anything else — a 75 or 144 Hz screen, a late frame — is passed on
 * as it came, so real lost time is still caught up. Plain function, tested in tests/pacing.test.ts.
 */
const BEATS = [0.5, 1, 2, 3];

/** `delta` and `dt` in seconds, `tolMs` in milliseconds (0 = off: the frame as it came). */
export function snapDelta(delta: number, dt: number, tolMs: number): number {
  if (tolMs <= 0) return delta;
  const tol = tolMs / 1000;
  for (let i = 0; i < BEATS.length; i++) {
    const beat = BEATS[i] * dt;
    if (Math.abs(delta - beat) <= tol) return beat;
  }
  return delta;
}
