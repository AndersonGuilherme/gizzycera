import { useTranslate } from '../../../i18n.ts';
import { labelOf } from '../../../labels.ts';
import { withKey, type Json } from '../../../editor/sceneElements.ts';
import { Picker } from '../../common/Picker.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;
type Interaction = 'hold' | 'give' | 'throw' | 'point';
type Stage = StageMoment['stage'];
/** One field of an interaction: what it offers; `optional` may stay empty (a throw without a target goes forward). */
type Slot = Readonly<{ key: string; options: (stage: Stage) => readonly string[]; optional?: true }>;

const WHO = (stage: Stage) => stage.characters;
const HELD = (stage: Stage) => stage.holdable;
const AIM = (stage: Stage) => stage.targets;

// The first slot is who does it: leaving it empty takes the interaction out of the line.
const INTERACTIONS: Readonly<Record<Interaction, readonly Slot[]>> = {
  hold: [{ key: 'character', options: WHO }, { key: 'prop', options: HELD }],
  give: [{ key: 'from', options: WHO }, { key: 'to', options: WHO }, { key: 'prop', options: HELD }],
  throw: [{ key: 'character', options: WHO }, { key: 'prop', options: HELD }, { key: 'to', options: AIM, optional: true }],
  point: [{ key: 'character', options: WHO }, { key: 'at', options: AIM }],
};
const ORDER: readonly Interaction[] = ['hold', 'give', 'throw', 'point'];
// The labels of a slot's options: named places by their name, ids as they are.
const GROUPS: Readonly<Record<string, string | undefined>> = { to: 'position', at: 'position' };

const objectOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});

/** The interaction with one slot set: a fresh one fills each required slot with the first option no other slot uses. */
function filled(kind: Interaction, current: Json, stage: Stage): Json {
  return INTERACTIONS[kind].reduce((value, slot) => {
    if (value[slot.key] !== undefined || slot.optional) return value;
    const taken = Object.values(value);
    return withKey(value, slot.key, slot.options(stage).find((option) => !taken.includes(option)));
  }, current);
}

function InteractionRow({ moment, index, kind }: Moment & Readonly<{ kind: Interaction }>) {
  const translate = useTranslate();
  const { line, stage, set } = moment;
  const value = objectOf(line[kind]);
  const setSlot = (slot: Slot, option: string | undefined, lead: boolean) => {
    if (lead && option === undefined) return set(kind, undefined);
    set(kind, filled(kind, withKey(value, slot.key, option), stage));
  };
  const active = line[kind] !== undefined;
  return (
    <li className="moment-row" data-testid={`${kind}-${index}`}>
      <span className="moment-name">{labelOf(translate, 'interaction', kind)}</span>
      {INTERACTIONS[kind].map((slot, at) => (at === 0 || active) && (
        <Picker key={slot.key} label={labelOf(translate, 'interactionSlot', slot.key)} value={typeof value[slot.key] === 'string' ? (value[slot.key] as string) : undefined} options={slot.options(stage)} group={GROUPS[slot.key]} empty={at === 0 || slot.optional ? translate('editor.unset') : undefined} onChange={(option) => setSlot(slot, option, at === 0)} testId={`${kind}-${slot.key}-${index}`} />
      ))}
    </li>
  );
}

/** "Interações": a character holds a prop, gives it to another, throws it somewhere or points at something. */
export function InteractionFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const nobody = moment.stage.characters.length === 0;
  return (
    <fieldset className="moment-group" data-testid={`interactions-${index}`}>
      <legend>{translate('editor.interactions')}</legend>
      {nobody && <p className="muted small">{translate('editor.interactionsNone')}</p>}
      {!nobody && <ul className="moment-list">{ORDER.map((kind) => <InteractionRow key={kind} moment={moment} index={index} kind={kind} />)}</ul>}
      {!nobody && <p className="muted small">{translate('editor.throwHint')}</p>}
    </fieldset>
  );
}
