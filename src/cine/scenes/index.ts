import type { Scene } from '../engine';
import { intro } from './intro';

/** Every cutscene, by id. Add a scene file next to this one and list it here. */
export const SCENES: Record<string, Scene> = { intro };
