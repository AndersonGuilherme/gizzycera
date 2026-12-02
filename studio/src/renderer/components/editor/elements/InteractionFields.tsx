import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import { iconOf } from '../../../editor/interactionIcons.ts';
import { withKey, type Json } from '../../../editor/sceneElements.ts';
import { filled, INTERACTIONS, type Interaction, type Slot } from '../../../editor/stageChanges.ts';
import { Picker } from '../../common/Picker.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;

// Holding, giving and throwing need hands; anyone with a body points.
const HANDED: readonly Interaction[] = ['hold', 'give', 'throw'];
// The labels of a slot's options: named places by their name (the ids on stage by `stage.names`).
const GROUPS: Readonly<Record<string, string | undefined>> = { to: 'position', at: 'position' };

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});

function InteractionRow({ moment, index, kind }: Moment & Readonly<{ kind: Interaction }>) {
  const translate = useTranslate();
  const { line, stage, set } = moment;
  const value = objectOf(line[kind]);
  // The first field is who does it: emptying it takes the interaction out of the line.
  const setSlot = (slot: Slot, option: string | undefined, lead: boolean) => {
    if (lead && option === undefined) return set(kind, undefined);
    set(kind, filled(kind, withKey(value, slot.key, option), stage));
  };
  const active = line[kind] !== undefined;
  return (
    <li className="moment-row" data-testid={`${kind}-${index}`}>
      <span className="moment-name"><span aria-hidden="true">{iconOf(kind)}</span> {labelOf(translate, 'interaction', kind)}</span>
      {INTERACTIONS[kind].map((slot, at) => (at === 0 || active) && (
        <Picker key={slot.key} label={labelOf(translate, 'interactionSlot', slot.key)} value={typeof value[slot.key] === 'string' ? (value[slot.key] as string) : undefined} options={stage[slot.list]} group={GROUPS[slot.key]} names={stage.names} empty={at === 0 || slot.optional ? translate('editor.unset') : undefined} onChange={(option) => setSlot(slot, option, at === 0)} testId={`${kind}-${slot.key}-${index}`} />
      ))}
    </li>
  );
}

/** "Interações": someone with hands holds a prop, gives it to another or throws it somewhere; anyone points. */
export function InteractionFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const { stage } = moment;
  const handed = stage.hands.length > 0;
  const shown = (kind: Interaction) => handed || !HANDED.includes(kind) || moment.line[kind] !== undefined;
  return (
    <fieldset className="moment-group" data-testid={`interactions-${index}`}>
      <legend>{translate('editor.interactions')}</legend>
      {stage.characters.length === 0 && <p className="muted small">{translate('editor.interactionsNone')}</p>}
      {stage.characters.length > 0 && !handed && <p className="muted small" data-testid={`nobody-with-hands-${index}`}>{translate('editor.nobodyWithHands')}</p>}
      {stage.characters.length > 0 && <ul className="moment-list">{(Object.keys(INTERACTIONS) as Interaction[]).filter(shown).map((kind) => <InteractionRow key={kind} moment={moment} index={index} kind={kind} />)}</ul>}
      {handed && <p className="muted small">{translate('editor.throwHint')}</p>}
    </fieldset>
  );
}
