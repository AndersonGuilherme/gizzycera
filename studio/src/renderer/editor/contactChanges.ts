// The contacts "Neste momento" edits: a touch (who reaches whom, how, where and with what held prop) and the pair
// contacts (a high-five, held hands, letting go, a hug). Each is a field of the line (core's StageChanges).
import { withKey, type Json } from './sceneElements.ts';

export type Contact = 'touch' | 'highFive' | 'holdHands' | 'release' | 'hug';
/** What the contacts pick from: characters with arms, any body on stage (an extra too), the touch kinds, the anchors, the held props. */
export type ContactLists = Readonly<Record<'armed' | 'touchable' | 'kinds' | 'anchors' | 'held', readonly string[]>>;
/** One field of a contact and the list it picks from; `optional` stays empty (the engine picks the anchor). */
export type ContactSlot = Readonly<{ key: string; list: keyof ContactLists; optional?: true }>;

const PAIR: readonly ContactSlot[] = [{ key: 'first', list: 'armed' }, { key: 'second', list: 'armed' }];

/** The fields of each contact; the first is who does it (empty: the contact goes). */
export const CONTACTS: Readonly<Record<Contact, readonly ContactSlot[]>> = {
  touch: [
    { key: 'by', list: 'armed' }, { key: 'target', list: 'touchable' }, { key: 'kind', list: 'kinds' },
    { key: 'at', list: 'anchors', optional: true }, { key: 'with', list: 'held', optional: true },
  ],
  highFive: PAIR,
  holdHands: PAIR,
  release: PAIR,
  hug: PAIR,
};

export const CONTACT_ORDER = Object.keys(CONTACTS) as Contact[];

/** The contact with each empty required field set to the first option no other field already uses. */
export function filledContact(kind: Contact, current: Json, lists: ContactLists): Json {
  return CONTACTS[kind].reduce((value, slot) => {
    if (value[slot.key] !== undefined || slot.optional) return value;
    const taken = Object.values(value);
    return withKey(value, slot.key, lists[slot.list].find((option) => !taken.includes(option)));
  }, current);
}

type Shape = Readonly<{ form: (value: unknown) => Json; json: (form: Json) => unknown }>;

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});
const pairForm = (pair: unknown): Json => (Array.isArray(pair) ? withKey(withKey({}, 'first', pair[0]), 'second', pair[1]) : {});
const pairOf = ({ first, second }: Json): readonly unknown[] => [first, second];

// A touch is written as it is edited; a pair as `between` (with its other fields, a high-five's `pop`), a release bare.
const SHAPES: Readonly<Record<Contact, Shape>> = {
  touch: { form: objectOf, json: (form) => form },
  highFive: { form: between, json: withBetween },
  holdHands: { form: between, json: withBetween },
  release: { form: pairForm, json: pairOf },
  hug: { form: between, json: withBetween },
};

function between(value: unknown): Json {
  const { between: pair, ...rest } = objectOf(value);
  return { ...pairForm(pair), ...rest };
}

function withBetween(form: Json): Json {
  const { first, second, ...rest } = form;
  return { between: [first, second], ...rest };
}

/** The contact as its fields are edited (`first`/`second` for a pair); none written: empty. */
export const formOfContact = (kind: Contact, value: unknown): Json => SHAPES[kind].form(value);
/** The contact as the script writes it. */
export const contactOfForm = (kind: Contact, form: Json): unknown => SHAPES[kind].json(form);
