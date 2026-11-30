import type { PairJson, StageChanges } from '../script/StageElements.ts';
import { contactPlan, type ContactWays } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Link } from './flightLinks.ts';
import { highFivePlan } from './highFivePlans.ts';
import { holdHandsPlan } from './holdHandsPlans.ts';

/**
 * The line's high-five, unless one of the pair is busy in the line's touch (its toucher or the one touched): a character
 * does one contact in a line, so the touch keeps it and the high-five is skipped (the check reports it).
 */
function freePair(changes: StageChanges): PairJson | undefined {
  const busy = new Set(changes.touch === undefined ? [] : [changes.touch.by, changes.touch.target]);
  return changes.highFive?.between.some((id) => busy.has(id)) ? undefined : changes.highFive;
}

/** A line's contacts after its moves, in the contact order: its touch, its high-five, then its holding hands (each may walk someone first). */
export function contactsPlan<Planned extends Link>(link: Planned, changes: StageChanges, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  const touched = contactPlan(link, changes.touch, ways);
  const paired = highFivePlan(touched.link, freePair(changes), ways);
  const held = holdHandsPlan(paired.link, changes.holdHands, ways);
  return { link: held.link, contacts: [...(touched.contact === undefined ? [] : [touched.contact]), ...paired.contacts, ...held.contacts] };
}
