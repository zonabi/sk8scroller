import type { LessonId } from '../core/tutorial';
import type { TipId } from './coach';
import { PAD_DOWN, PAD_LEFT, PAD_RIGHT, PAD_UP } from './pads';

/** Which controls the player is holding: the tutorial words its prompts for them. */
export type ControlKind = 'pads' | 'keys' | 'zones';

/** Thumb zones (touch layout 0) have no gesture for dropping off a rail, so that lesson is left out there. */
export const lessonsToSkip = (kind: ControlKind): LessonId[] => (kind === 'zones' ? ['drop'] : []);

/** [title, what to press] for a lesson. `lefty` swaps which pad is which. */
export function lessonText(id: LessonId, kind: ControlKind, lefty: boolean): [string, string] {
  const move = lefty ? 'right pad' : 'left pad',
    trick = lefty ? 'left pad' : 'right pad';
  const by = <T>(pads: T, keys: T, zones: T): T => (kind === 'pads' ? pads : kind === 'keys' ? keys : zones);
  switch (id) {
    case 'jump':
      return ['JUMP THE CONE', by(`${move}: top button`, 'UP arrow or SPACE', 'tap the left side of the screen')];
    case 'grind':
      return ['GRIND THE RAIL', 'jump onto it'];
    case 'balance':
      return [
        'STAY ON!',
        by(
          `${move}: left and right keep the needle green`,
          'LEFT and RIGHT arrows keep the needle green',
          'hold the left side and drag to keep the needle green',
        ),
      ];
    case 'switch':
      return [
        'SWITCH UP',
        by(`on the rail, press X, A, B or Y on the ${trick}`, 'on the rail, press W, A, S or D', 'on the rail, swipe on the right side'),
      ];
    // P-25: the lesson passes on any landed air trick (a tap still does); the prompt adds that a grab can be held. Kept short: it is one line, shrunk to fit
    case 'trick':
      return [
        'AIR TRICK',
        by(
          `jump, then press X, A, B or Y on the ${trick} · hold for more, let go to land`,
          'jump, then press W, A, S or D · hold for more, let go to land',
          'jump, then swipe on the right side · keep the finger down for more',
        ),
      ];
    case 'drop':
      return ['DROP OFF THE RAIL', by(`on the rail, ${move}: bottom button`, 'on the rail, DOWN arrow', '')];
    case 'push':
      return ['PUSH FOR SPEED', by(`${move}: right button`, 'RIGHT arrow', 'tap the right side of the screen')];
    case 'fakie':
      return ['GO FAKIE', by(`${move}: left button turns you round`, 'LEFT arrow turns you round', 'swipe left on the right side')];
  }
}
/** The pad button to light up for a lesson (-1 = none). Buttons 0–3 are the movement pad, 4–7 the trick pad. */
export function lessonHint(id: LessonId): number {
  switch (id) {
    case 'jump':
    case 'grind':
      return PAD_UP;
    case 'switch':
    case 'trick':
      return 4 + PAD_UP;
    case 'drop':
      return PAD_DOWN;
    case 'push':
      return PAD_RIGHT;
    case 'fakie':
      return PAD_LEFT;
    default:
      return -1;
  }
}

/**
 * [title, what to do] for a tip shown in a real run (game/coach.ts). The balance and jump tips say what their tutorial lessons
 * say, so a player who meets both reads the same words.
 */
export function tipText(id: TipId, kind: ControlKind, lefty: boolean): [string, string] {
  switch (id) {
    case 'balance':
      return lessonText('balance', kind, lefty);
    case 'land':
      return ['LAND IT CLEAN', 'start a trick early in the jump · let go before you land'];
    case 'jump':
      return ['JUMP IT!', lessonText('jump', kind, lefty)[1]];
  }
}
/** The pad button to light up for a tip (-1 = none). */
export const tipHint = (id: TipId): number => (id === 'jump' ? PAD_UP : -1);

/** The balance demo (UI-12): the small line over the tip while the run holds still, then what starts it again. */
export const DEMO_WATCH = 'hold on · watch the needle';
export const DEMO_NOW: Record<ControlKind, string> = {
  pads: 'your turn: press left or right to roll on',
  keys: 'your turn: LEFT or RIGHT to roll on',
  zones: 'your turn: hold and drag to roll on',
};
