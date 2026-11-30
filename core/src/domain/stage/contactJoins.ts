import { TOUCH_KINDS } from '../script/StageElements.ts';
import type { ContactPlan } from './contactWindows.ts';

/** The end of the line the frame is in (the first end after it), or the run's last end; none known: it lasts. */
export function lineEnd(frame: number, ends: readonly number[]): number {
  return ends.find((end) => end > frame) ?? ends.at(-1) ?? Number.POSITIVE_INFINITY;
}

// The contacts that go on over the next line when it repeats them: a touch and a hug (a one-shot or held hands: never).
const LASTING: ReadonlySet<string> = new Set([...TOUCH_KINDS, 'hug']);

/** Where a plan's contact ends now: the line it joined last, or its own line. */
const endOf = (plan: ContactPlan, ends: readonly number[]): number => plan.until ?? lineEnd(plan.frame, ends);

// What makes two plans the same contact.
const SAME = ['kind', 'actor', 'target', 'with', 'anchor'] as const;

/** Whether `later` goes on with `open`: the same contact, its reaction the same or none, from `open` on and before it ends. */
function continues(open: ContactPlan, later: ContactPlan, ends: readonly number[]): boolean {
  const same = SAME.every((key) => open[key] === later[key]);
  const reacts = later.reaction === undefined || (['expression', 'body'] as const).every((key) => later.reaction?.[key] === open.reaction?.[key]);
  return same && reacts && open.frame <= later.frame && later.frame <= endOf(open, ends);
}

/** The index of the last kept plan `plan` goes on with (-1: none, or a contact that never goes on). */
function openIndex(kept: readonly ContactPlan[], plan: ContactPlan, ends: readonly number[]): number {
  if (!LASTING.has(plan.kind) || plan.hold !== undefined) return -1;
  return kept.map((open, index) => (continues(open, plan, ends) ? index : -1)).reduce((last, index) => Math.max(last, index), -1);
}

/**
 * The plans with each touch or hug a next line repeats joined into the one it goes on with: the earlier contact lasts to
 * the later one's end (its reach, rise and overlay keep their phase: the hand stays on), the later plan is dropped.
 */
export function joinedPlans(plans: readonly ContactPlan[], ends: readonly number[] = []): ContactPlan[] {
  return plans.reduce<ContactPlan[]>((kept, plan) => {
    const index = openIndex(kept, plan, ends);
    if (index < 0) return [...kept, plan];
    return kept.map((open, at) => (at === index ? { ...open, until: endOf(plan, ends) } : open));
  }, []);
}
