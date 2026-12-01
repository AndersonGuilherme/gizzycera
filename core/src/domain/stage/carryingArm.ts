import type { ArmSide } from '../character/BodyAnchors.ts';
import type { ContactWindow } from './contactWindows.ts';

/** Whether a contact shown now holds someone's hand with its actor's facing hand. */
const holdsWithFacing = (window: ContactWindow): boolean => window.kind === 'hold-hands' && window.arm === 'right';

/**
 * The arm whose hand holds what a character holds in its hand, from the contacts shown now (as they are then, from their
 * event until the arm has eased back): the facing one, or the far one while the facing one holds a partner's hand (it
 * takes the arm on the partner's side; walking away from the partner it holds with the far one, and the props stay).
 */
export const carryingArm = (shown: readonly ContactWindow[], character: string): ArmSide =>
  (shown.some((window) => window.actor === character && holdsWithFacing(window)) ? 'left' : 'right');
