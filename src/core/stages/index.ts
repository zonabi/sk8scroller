/**
 * ER-A2: the baked stages, by id. `set2.ts` is written by `npm run bake` — do not edit it by hand.
 * A stage with no entry here is generated every time (which is how a new stage is played while it is being authored).
 */
import type { BakedStage } from '../baked';
import { BAKED_SET2 } from './set2';

export const BAKED: Readonly<Record<string, BakedStage>> = BAKED_SET2;
