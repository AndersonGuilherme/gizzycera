import type { StageChanges } from '../script/StageElements.ts';
import { contactPlan, type ContactWays } from './contactPlans.ts';
import type { ContactPlan } from './contactWindows.ts';
import type { Link } from './flightLinks.ts';
import { highFivePlan } from './highFivePlans.ts';

/** A line's contacts after its moves, in the contact order: its touch, then its high-five (each may walk someone first). */
export function contactsPlan<Planned extends Link>(link: Planned, changes: StageChanges, ways: ContactWays<Planned>): Readonly<{ link: Planned; contacts: ContactPlan[] }> {
  const touched = contactPlan(link, changes.touch, ways);
  const paired = highFivePlan(touched.link, changes.highFive, ways);
  return { link: paired.link, contacts: [...(touched.contact === undefined ? [] : [touched.contact]), ...paired.contacts] };
}
