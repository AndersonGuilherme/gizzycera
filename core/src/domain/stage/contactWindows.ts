import type { ArmSide, BodyAnchor } from '../character/BodyAnchors.ts';
import type { HugArms } from '../character/HugPoses.ts';
import type { ContactReaction, TouchKind } from '../script/StageElements.ts';
import { REACH_FRAMES } from './contactMotion.ts';
import { omitted } from './elementList.ts';

export type ContactKind = TouchKind | 'high-five' | 'hold-hands' | 'hug';

/**
 * One contact over a run, in run frames: `start` is its event, `reached` the arrival plus `REACH_SECONDS` (the hand on the
 * target), `end` the line's end (or the run's last one), never so late that the ease back off would pass the run's end.
 * `side` is the way the actor faces for the window (1: toward the right), toward its target; `rise` the frames the hand
 * eases on and off over (absent: `REACH_SECONDS`; longer when its way is too long for the W5 travel cap). A one-shot (a
 * high-five) has its `peak`, the frame the hands meet, and `pop` when a pop plays there. Holding hands has the `walks` the
 * actor takes while it lasts (run frames `from <= frame < to`, toward `side`): it faces the walk, its other hand nearer.
 * A hug has the actor's side of the paired pose (`hug`): both its arms and its head tilt, eased on and off like a reach.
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
  peak?: number;
  pop?: boolean;
  walks?: readonly HoldWalk[];
  hug?: HugArms;
}>;
/** A walk an actor takes while holding hands, in run frames, toward `side`. */
export type HoldWalk = Readonly<{ from: number; to: number; side: -1 | 1 }>;

/**
 * A contact as its event planned it: the frame the actor arrived in reach (the event's own when it did not walk); `hold`,
 * a one-shot's frames on the target before it eases back (absent: it lasts to its line's end); `until`, the frame a
 * lasting contact lets go at, past its line (holding hands: the event that frees the hands).
 */
export type ContactPlan = Omit<ContactWindow, 'start' | 'reached' | 'end' | 'peak'> & Readonly<{ frame: number; arrival: number; hold?: number; until?: number }>;

/** The end of the line the frame is in (the first end after it), or the run's last end; none known: it lasts. */
function lineEnd(frame: number, ends: readonly number[]): number {
  return ends.find((end) => end > frame) ?? ends.at(-1) ?? Number.POSITIVE_INFINITY;
}

// A contact with fewer run frames left than this after its event is dropped (the check warns): no room to ease on and off.
const ROOM = 4;

/** The frames the hand eases on (and off) over: its planned rise, or half the run left after the event when that is less. */
function riseIn(plan: ContactPlan, runEnd: number): number {
  return Math.min(plan.rise ?? REACH_FRAMES, Math.max(1, Math.floor((runEnd - plan.frame) / 2)));
}

/** The rise a window keeps when the run's end shortened its planned one. */
const shortened = (plan: ContactPlan, rise: number): Partial<ContactWindow> => (rise !== (plan.rise ?? REACH_FRAMES) ? { rise } : {});

/** Where a contact would end: at its `until`, a one-shot `hold` frames after the hand arrives, any other at its line's end. */
const lastOf = (plan: ContactPlan, rise: number, ends: readonly number[]): number =>
  plan.until ?? (plan.hold === undefined ? lineEnd(plan.frame, ends) : plan.arrival + rise + plan.hold);

/**
 * The window of a planned contact: it lasts to its line's end (a one-shot: its hold, past the line if need be), and eases
 * off before the run ends (W5: nothing snaps). Near the run's end the ease on and the ease off each get half of what is
 * left; with fewer than 4 frames left, none. A one-shot peaks when the hand arrives.
 */
export function windowOf(plan: ContactPlan, ends: readonly number[] = []): ContactWindow | undefined {
  const runEnd = ends.at(-1) ?? Number.POSITIVE_INFINITY;
  if (runEnd - plan.frame < ROOM) return undefined;
  const { frame, arrival, hold, ...rest } = plan;
  const contact = omitted(rest, 'until');
  const rise = riseIn(plan, runEnd);
  const end = Math.max(frame, Math.min(lastOf(plan, rise, ends), runEnd - rise));
  const reached = Math.min(end, Math.max(frame, arrival + rise));
  const peak = hold !== undefined && { peak: reached };
  return { ...contact, ...shortened(plan, rise), start: frame, reached, end, ...peak };
}

/** The windows of a run's contacts, in the order their events come (one with no room left before the run ends: none). */
export const windowsOf = (plans: readonly ContactPlan[], ends?: readonly number[]): ContactWindow[] => plans.flatMap((plan) => windowOf(plan, ends) ?? []);

/** The run frames a pop plays at: each one-shot's peak that asks for one, once (a pair's two windows share it). */
export const contactPops = (windows: readonly ContactWindow[]): number[] =>
  [...new Set(windows.flatMap(({ pop, peak }) => (pop === true && peak !== undefined ? [peak] : [])))].sort((first, second) => first - second);
