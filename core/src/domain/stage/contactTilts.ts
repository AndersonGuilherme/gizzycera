import { contactTilt } from './contactFrames.ts';
import type { Postures } from './Postures.ts';
import type { Moment } from './stageLayout.ts';
import type { PlacedProp } from './StageView.ts';

/**
 * The props with the tilt their holder's contact gives them now (a flower leaning toward the nose it tickles). A prop
 * no contact tilts, or one upright now, is left as it is (no `tilt`): a frame without contacts stays the same.
 */
export function tiltedProps(props: readonly PlacedProp[], moment: Moment, postures: Postures): PlacedProp[] {
  const tilts = new Map(postures.contactsAt(moment.frame).flatMap((window) => {
    const tilt = window.with === undefined ? 0 : contactTilt(window, moment, postures);
    return tilt === 0 ? [] : [[window.with!, tilt] as const];
  }));
  return props.map((prop) => (tilts.has(prop.id) ? { ...prop, tilt: tilts.get(prop.id)! } : prop));
}
