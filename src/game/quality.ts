/**
 * How sharp the picture is drawn (the integer zoom Z, 2–4), kept per device (ER-P4).
 *
 * A device that cannot hold 60 fps at full sharpness is stepped down one level after a slow run. That used to be for good:
 * one bad run (a download in the background, a hot phone) and the picture stayed soft for ever, with nothing to say so and
 * no way back. Now the cap climbs back one level after a few clean runs. A device that really cannot hold the higher level
 * fails again and has to wait twice as long before the next try, so it settles instead of flickering between the two.
 *
 * The policy is plain functions (tested in tests/quality.test.ts); only loadZCap / saveZCap touch the browser.
 */
export const Z_MIN = 2,
  Z_MAX = 4;
export const Z_KEY = 'sk8scroller.zcap';

export interface ZCap {
  /** The highest Z this device may use. Z_MAX means no cap: the record is kept only for `fails`. */
  z: number;
  /** Clean runs in a row at the cap. */
  clean: number;
  /** How many times this device has been stepped down. Each one doubles the clean runs asked before the next try. */
  fails: number;
}
export interface RunPerf {
  /** Length of the run in ms, and how much of that was spent in frames longer than 22 ms. */
  runMs: number;
  slowMs: number;
  /** The Z the run was drawn at. */
  z: number;
  /** An autoplayed run says nothing about the device in a player's hands. */
  bot: boolean;
}

/** A run shorter than this is not evidence either way. */
const MIN_RUN_MS = 8000;
/** More than this share of the run in slow frames: step down. Less than CLEAN: counts toward stepping back up. */
const SLOW = 0.3,
  CLEAN = 0.05;

/** Clean runs in a row needed before the cap is raised: 3, then 6, 12, 24 as the device keeps failing. */
export const cleanRunsNeeded = (fails: number): number => Math.min(24, 3 * 2 ** Math.max(0, fails - 1));

/** What is stored → a cap. The first version stored a bare number ("3"); that is read as a cap that failed once. */
export function parseZCap(raw: string | null): ZCap | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v === 'number') return v >= Z_MIN && v < Z_MAX ? { z: Math.floor(v), clean: 0, fails: 1 } : null;
  const c = v as Partial<ZCap> | null;
  if (!c || typeof c.z !== 'number' || !(c.z >= Z_MIN && c.z <= Z_MAX)) return null;
  return { z: Math.floor(c.z), clean: Math.max(0, Math.floor(Number(c.clean) || 0)), fails: Math.max(0, Math.floor(Number(c.fails) || 0)) };
}

/** The cap after a run. Returns the same object when nothing changes, so the caller can skip the write. */
export function zCapAfterRun(cap: ZCap | null, run: RunPerf): ZCap | null {
  if (run.bot || run.runMs < MIN_RUN_MS) return cap;
  const share = run.slowMs / run.runMs;
  if (share > SLOW) return run.z > Z_MIN ? { z: run.z - 1, clean: 0, fails: (cap?.fails ?? 0) + 1 } : cap;
  if (!cap || cap.z >= Z_MAX) return cap;
  // only a run drawn at the cap (or sharper, with ?z) is evidence that the cap can go up
  if (share >= CLEAN || run.z < cap.z) return cap.clean ? { ...cap, clean: 0 } : cap;
  const clean = cap.clean + 1;
  return clean >= cleanRunsNeeded(cap.fails) ? { z: cap.z + 1, clean: 0, fails: cap.fails } : { ...cap, clean };
}

export function loadZCap(): ZCap | null {
  try {
    return parseZCap(localStorage.getItem(Z_KEY));
  } catch {
    return null;
  }
}
export function saveZCap(cap: ZCap | null): void {
  try {
    if (cap) localStorage.setItem(Z_KEY, JSON.stringify(cap));
    else localStorage.removeItem(Z_KEY);
  } catch {
    /* private mode */
  }
}
