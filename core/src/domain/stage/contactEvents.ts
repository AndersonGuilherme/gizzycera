import type { StageChanges } from '../script/StageElements.ts';
import { contactPlan, type ContactWays } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Link } from './flightLinks.ts';
import { highFivePlan } from './highFivePlans.ts';
import { holdHandsPlan } from './holdHandsPlans.ts';
import { hugPlan } from './hugPlans.ts';
import { freeHighFive, freeHoldHands, freeHug } from './linePairs.ts';

/** A line's contacts after its moves, in the contact order: its touch, its high-five, its holding hands, then its hug (each may walk someone first). */
export function contactsPlan<Planned extends Link>(link: Planned, changes: StageChanges, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  const touched = contactPlan(link, changes.touch, ways);
  const paired = highFivePlan(touched.link, freeHighFive(changes), ways);
  const held = holdHandsPlan(paired.link, freeHoldHands(changes), ways);
  const hugged = hugPlan(held.link, freeHug(changes), ways);
  return { link: hugged.link, contacts: [...(touched.contact === undefined ? [] : [touched.contact]), ...paired.contacts, ...held.contacts, ...hugged.contacts] };
}
