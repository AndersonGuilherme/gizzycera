import type { ArmSide, BodyAnchor } from '../character/BodyAnchors.ts';
import type { ContactReaction, TouchKind } from '../script/StageElements.ts';
import { REACH_FRAMES } from './contactMotion.ts';

export type ContactKind = TouchKind | 'high-five' | 'hold-hands' | 'hug';

/**
 * One contact over a run, in run frames: `start` is its event, `reached` the arrival plus `REACH_SECONDS` (the hand on the
 * target), `end` the line's end (or the run's last one), never so late that the ease back off would pass the run's end.
 * `side` is the way the actor faces for the window (1: toward the right), toward its target; `rise` the frames the hand
 * eases on and off over (absent: `REACH_SECONDS`; longer when its way is too long for the W5 travel cap).
 */
export type ContactWindow = Readonly<{
  kind: ContactKind;
  actor: string;
  target: string;
  anchor: BodyAnchor;
  arm: ArmSide;
  start: number;
  reached: number;
  end: number;
  side?: -1 | 1;
  rise?: number;
  with?: string;
  reaction?: ContactReaction;
}>;

/** A contact as its event planned it: the frame the actor arrived in reach (the event's own when it did not walk). */
export type ContactPlan = Omit<ContactWindow, 'start' | 'reached' | 'end'> & Readonly<{ frame: number; arrival: number }>;

/** The end of the line the frame is in (the first end after it), or the run's last end; none known: it lasts. */
function lineEnd(frame: number, ends: readonly number[]): number {
  return ends.find((end) => end > frame) ?? ends.at(-1) ?? Number.POSITIVE_INFINITY;
}

/** The window of a planned contact: it lasts to its line's end, and eases off before the run ends (W5: nothing snaps). */
export function windowOf(plan: ContactPlan, ends: readonly number[] = []): ContactWindow {
  const { frame, arrival, ...contact } = plan;
  const rise = contact.rise ?? REACH_FRAMES;
  const last = (ends.at(-1) ?? Number.POSITIVE_INFINITY) - rise;
  const end = Math.max(frame, Math.min(lineEnd(frame, ends), last));
  const reached = Math.min(end, Math.max(frame, arrival + rise));
  return { ...contact, start: frame, reached, end };
}

/** The windows of a run's contacts, in the order their events come. */
export const windowsOf = (plans: readonly ContactPlan[], ends?: readonly number[]): ContactWindow[] => plans.map((plan) => windowOf(plan, ends));
