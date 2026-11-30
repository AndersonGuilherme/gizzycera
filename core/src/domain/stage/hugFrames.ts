import type { ArmOverride } from '../character/ArmOverride.ts';
import type { HugArms } from '../character/HugPoses.ts';
import { reachBlend } from './contactMotion.ts';
import type { ContactWindow } from './contactWindows.ts';
import type { HugFront } from './StageView.ts';

const SIDES = ['left', 'right'] as const;

/**
 * A hug's arms at `frame`: both arms of the actor's side of the paired pose, at its fixed angles, eased on and off like a
 * reach (blend 0 before and after; none for another contact). The front one's arms are drawn in front of its head.
 */
export function hugArms(window: ContactWindow, frame: number): ArmOverride[] {
  const { hug } = window;
  if (hug === undefined) return [];
  const blend = reachBlend(window, frame);
  return SIDES.map((arm) => ({ arm, blend, hand: 'open', inFront: hug.inFront, angles: hug[arm] }));
}

type Hugging = ContactWindow & Readonly<{ hug: HugArms }>;
const hugging = (window: ContactWindow): window is Hugging => window.hug !== undefined;

/** The head tilt the character's hug adds at `frame` (degrees, toward the other), eased with its arms; none: no hug. */
export function hugTilt(windows: readonly ContactWindow[], character: string, frame: number): Readonly<{ headTilt?: number }> {
  const window = windows.filter(hugging).filter((one) => one.actor === character).at(-1);
  return window === undefined ? {} : { headTilt: window.hug.headTilt * reachBlend(window, frame) };
}

/** The run's hugs, front one and back one, once each (for the whole run: no layer flips while they ease apart). */
export function hugFronts(windows: readonly ContactWindow[]): HugFront[] {
  const fronts = windows.filter(({ hug }) => hug?.inFront === true).map(({ actor, target }) => ({ front: actor, back: target }));
  return [...new Map(fronts.map((front) => [`${front.front}/${front.back}`, front])).values()];
}
