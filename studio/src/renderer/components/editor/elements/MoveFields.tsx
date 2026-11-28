import { useEffect, useState } from 'react';
import { useTranslate } from '../../../i18n.ts';
import { movesOf, withMove, withoutMove, type MoveJson } from '../../../editor/stageChanges.ts';
import { withKey } from '../../../editor/sceneElements.ts';
import { Picker } from '../../common/Picker.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;
type RowProps = Moment & Readonly<{ move: MoveJson }>;

// The paths that aim somewhere: an arc and a bounce must (core refuses them without `to`), an entrance may.
const AIMED: Readonly<Record<string, 'required' | 'optional'>> = { arc: 'required', bounce: 'required', 'enter-left': 'optional', 'enter-right': 'optional' };
// "points" needs a list of points drawn by hand: the JSON of the line, not a preset.
const presetsOf = (paths: readonly string[]) => paths.filter((path) => path !== 'points');
const FIRST_TARGET = 'center';
const SECONDS = /^\d*\.?\d*$/;
const STEP = 0.1;

/** The move on another path: a target kept where the path aims, given where it must, dropped where it has none. */
function onPath(move: MoveJson, path: string): MoveJson {
  const aim = AIMED[path];
  const to = aim && (move.to ?? (aim === 'required' ? FIRST_TARGET : undefined));
  return withKey({ ...move, path }, 'to', to) as MoveJson;
}

/** The safe minimum of the move from the last check (the largest, if a line moves the same one twice). */
function minimumOf({ moment, index, move }: RowProps): number | undefined {
  const known = moment.moves.filter(({ line, who }) => line === index && who === move.who).map(({ seconds }) => seconds);
  return known.length > 0 ? Math.max(...known) : undefined;
}

const textOf = (seconds: number | undefined): string => seconds?.toString() ?? '';
type Standing = 'unknown' | 'safe' | 'below';
type HintKey = 'editor.moveAutomaticHint' | 'editor.moveMinimum' | 'editor.moveBelowMinimum';
// What the field says under it (the engine's own pace, the safe minimum, or that a typed value is under it) and how.
const STANDINGS: Readonly<Record<Standing, Readonly<{ hint: HintKey; input: string; note: string }>>> = {
  unknown: { hint: 'editor.moveAutomaticHint', input: 'chalk-input seconds', note: 'small muted' },
  safe: { hint: 'editor.moveMinimum', input: 'chalk-input seconds', note: 'small muted' },
  below: { hint: 'editor.moveBelowMinimum', input: 'chalk-input seconds invalid', note: 'small warning-text' },
};

function standingOf(minimum: number | undefined, asked: number | undefined): Standing {
  if (minimum === undefined) return 'unknown';
  return asked !== undefined && asked < minimum ? 'below' : 'safe';
}

// The typed text (kept while it is half typed, "1."), saved as seconds when it reads as a number; empty: automatic.
function useDuration({ moment, index, move }: RowProps, minimum: number | undefined) {
  const [text, setText] = useState(textOf(move.duration));
  useEffect(() => setText((shown) => (Number(shown) === move.duration ? shown : textOf(move.duration))), [move.duration]);
  const save = (seconds: number | undefined) => moment.update((line) => withMove(line, withKey(move, 'duration', seconds) as MoveJson), `${index}.move.${move.who}.duration`);
  const standing = standingOf(minimum, move.duration);
  return {
    text, standing,
    type: (next: string) => [setText(next), SECONDS.test(next) && save(Number(next) > 0 ? Number(next) : undefined)],
    leave: () => standing === 'below' && [setText(textOf(minimum)), save(minimum)],
  };
}

// "duração, em segundos": empty is the engine's own pace; typed under the safe minimum, it is raised to it on leaving the field.
function DurationField(props: RowProps) {
  const translate = useTranslate();
  const { index, move } = props;
  const minimum = minimumOf(props);
  const { text, standing, type, leave } = useDuration(props, minimum);
  const look = STANDINGS[standing];
  return (
    <label className="field move-duration">
      <span className="field-label">{translate('editor.moveDuration')}</span>
      <input type="number" className={look.input} min={minimum ?? STEP} step={STEP} placeholder={translate('editor.moveAutomatic')} value={text} data-testid={`move-duration-${index}-${move.who}`} onChange={(event) => type(event.target.value)} onBlur={leave} aria-invalid={standing === 'below' || undefined} />
      <span className={look.note} data-testid={`move-minimum-${index}-${move.who}`}>{translate(look.hint, { seconds: minimum?.toFixed(1) ?? '' })}</span>
    </label>
  );
}

function MoveRow(props: RowProps) {
  const translate = useTranslate();
  const { moment, index, move } = props;
  const { stage, vocabulary, update } = moment;
  const key = (part: string) => `${index}.move.${move.who}.${part}`;
  const aim = AIMED[move.path];
  const rewho = (who: string | undefined) => who && update((line) => withMove(withoutMove(line, move.who), { ...move, who }), key('who'));
  return (
    <li className="moment-row" data-testid={`move-${index}-${move.who}`}>
      <Picker label={translate('editor.moveWho')} value={move.who} options={stage.movable} onChange={rewho} testId={`move-who-${index}-${move.who}`} />
      <Picker label={translate('editor.movePath')} value={move.path} options={presetsOf(vocabulary.paths)} group="path" onChange={(path) => path && update((line) => withMove(line, onPath(move, path)), key('path'))} testId={`move-path-${index}-${move.who}`} />
      {aim && <Picker label={translate('editor.moveTo')} value={typeof move.to === 'string' ? move.to : undefined} options={stage.targets.filter((target) => target !== move.who)} group="position" empty={aim === 'optional' ? translate('editor.unset') : undefined} onChange={(to) => update((line) => withMove(line, withKey(move, 'to', to) as MoveJson), key('to'))} testId={`move-to-${index}-${move.who}`} />}
      <DurationField {...props} />
      <button type="button" className="chalk-button small quiet" aria-label={translate('editor.removeMove', { name: move.who })} title={translate('editor.removeMove', { name: move.who })} data-testid={`remove-move-${index}-${move.who}`} onClick={() => update((line) => withoutMove(line, move.who))}>×</button>
    </li>
  );
}

/** "Movimentos": a row per move of the line (who, the path, where it aims, the duration and its safe minimum). */
export function MoveFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const moves = movesOf(moment.line);
  const free = moment.stage.movable.find((id) => !moves.some(({ who }) => who === id));
  const add = () => free && moment.update((line) => withMove(line, { who: free, path: 'arc', to: FIRST_TARGET }));
  return (
    <fieldset className="moment-group" data-testid={`moves-${index}`}>
      <legend>{translate('editor.moves')}</legend>
      {moves.length === 0 && <p className="muted small">{translate('editor.movesNone')}</p>}
      <ul className="moment-list">{moves.map((move) => <MoveRow key={move.who} moment={moment} index={index} move={move} />)}</ul>
      <button type="button" className="chalk-button small" disabled={!free} data-testid={`add-move-${index}`} onClick={add}>{translate('editor.addMove')}</button>
    </fieldset>
  );
}
