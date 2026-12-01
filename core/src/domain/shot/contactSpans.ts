import type { ShotFocus } from './ShotInput.ts';

/** No automatic cut lands this many frames before a contact, nor inside it. */
export const CONTACT_LEAD = 6;

/** What a pair shares while it runs: a touch, a hug, a high-five (`contact`) and holding hands. */
const PAIRED: ReadonlySet<ShotFocus['kind']> = new Set(['contact', 'hold-hands']);

/** The contacts among the focuses: no automatic cut while one runs (one cut into it at most, see `intoContact`). */
export const contactsOf = (focuses: readonly ShotFocus[]): ShotFocus[] => focuses.filter((focus) => PAIRED.has(focus.kind));

/** True iff a cut on the frame would land inside the contact, or `CONTACT_LEAD` frames before it. */
export const cutInto = (focus: ShotFocus, frame: number): boolean => focus.from - CONTACT_LEAD < frame && frame < focus.to;
