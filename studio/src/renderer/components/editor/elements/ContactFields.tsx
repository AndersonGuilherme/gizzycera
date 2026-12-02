import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import { iconOf } from '../../../editor/interactionIcons.ts';
import { withKey } from '../../../editor/sceneElements.ts';
import { CONTACT_ORDER, CONTACTS, contactOfForm, filledContact, formOfContact, type Contact, type ContactLists, type ContactSlot } from '../../../editor/contactChanges.ts';
import type { EditorProblem } from '../../../../shared/script.ts';
import { Picker } from '../../common/Picker.tsx';
import { useEditorTools } from '../EditorContext.ts';
import { ContactPreview } from './ContactPreview.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;

// The labels of a slot's options: a touch kind and an anchor by their own name (the ids on stage by `stage.names`).
const GROUPS: Partial<Record<keyof ContactLists, string>> = { kinds: 'touchKind', anchors: 'bodyAnchor' };
// What an empty optional field means: an anchor left empty is the engine's choice; a prop, none.
const EMPTY: Readonly<Record<string, 'editor.anchorAuto' | undefined>> = { at: 'editor.anchorAuto' };
// A pair needs two characters with arms.
const NEEDED: Readonly<Record<Contact, number>> = { touch: 1, highFive: 2, holdHands: 2, release: 2, hug: 2 };

function useSlot({ moment, kind }: Moment & Readonly<{ kind: Contact }>) {
  const translate = useTranslate();
  const { line, stage, set } = moment;
  const form = formOfContact(kind, line[kind]);
  const valueOf = (slot: ContactSlot) => (typeof form[slot.key] === 'string' ? (form[slot.key] as string) : undefined);
  const emptyOf = (slot: ContactSlot, lead: boolean) => (lead || slot.optional ? translate(EMPTY[slot.key] ?? 'editor.unset') : undefined);
  // The first field is who does it: emptying it takes the contact out of the line.
  const change = (slot: ContactSlot, option: string | undefined, lead: boolean) => {
    if (lead && option === undefined) return set(kind, undefined);
    set(kind, contactOfForm(kind, filledContact(kind, withKey(form, slot.key, option), stage)));
  };
  return { valueOf, emptyOf, change };
}

function ContactRow(props: Moment & Readonly<{ kind: Contact }>) {
  const translate = useTranslate();
  const { moment, index, kind } = props;
  const { valueOf, emptyOf, change } = useSlot(props);
  const active = moment.line[kind] !== undefined;
  return (
    <li className="moment-row" data-testid={`${kind}-${index}`}>
      <span className="moment-name"><span aria-hidden="true">{iconOf(kind)}</span> {labelOf(translate, 'interaction', kind)}</span>
      {CONTACTS[kind].map((slot, at) => (at === 0 || active) && (
        <Picker key={slot.key} label={labelOf(translate, 'contactSlot', slot.key)} value={valueOf(slot)} options={moment.stage[slot.list]} group={GROUPS[slot.list]} names={GROUPS[slot.list] ? undefined : moment.stage.names} empty={emptyOf(slot, at === 0)} onChange={(option) => change(slot, option, at === 0)} testId={`${kind}-${slot.key}-${index}`} />
      ))}
      {active && <ContactPreview index={index} kind={kind} value={moment.line[kind]} />}
    </li>
  );
}

const isContact = (field: string | null): boolean => CONTACT_ORDER.includes(field as Contact);

// The check's problems of the line's contacts (the fields it names), next to them.
function ContactProblems({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { errors, warnings } = useEditorTools();
  const mine = (problems: readonly EditorProblem[], tone: 'error' | 'warning') => problems.filter(({ line, field }) => line === index && isContact(field)).map((problem) => ({ ...problem, tone }));
  const shown = [...mine(errors, 'error'), ...mine(warnings, 'warning')];
  if (shown.length === 0) return null;
  return (
    <ul className="line-problems" data-testid={`contact-problems-${index}`}>
      {shown.map(({ field, message, tone }, at) => <li key={at} className={tone}><b>{translate(tone === 'error' ? 'editor.error' : 'editor.warning')}</b><code>{field}</code> {message}</li>)}
    </ul>
  );
}

/** "Toques e abraços": someone with arms touches a body on stage; two with arms high-five, hold hands, let go or hug. */
export function ContactFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const shown = (kind: Contact) => moment.stage.armed.length >= NEEDED[kind] || moment.line[kind] !== undefined;
  const kinds = CONTACT_ORDER.filter(shown);
  if (kinds.length === 0) return null;
  return (
    <fieldset className="moment-group" data-testid={`contacts-${index}`}>
      <legend>{translate('editor.contacts')}</legend>
      <ul className="moment-list">{kinds.map((kind) => <ContactRow key={kind} moment={moment} index={index} kind={kind} />)}</ul>
      <ContactProblems index={index} />
      <p className="muted small">{translate('editor.contactHint')}</p>
    </fieldset>
  );
}
