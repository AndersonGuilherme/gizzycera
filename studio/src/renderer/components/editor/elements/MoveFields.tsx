import { useEffect, useState } from 'react';
import { useTranslate } from '../../../i18n.ts';
import { aimOf, firstMove, movesOf, onPath, standingOf, whoFor, withMove, withoutMove, type MoveJson, type Standing } from '../../../editor/stageChanges.ts';
import { withKey } from '../../../editor/sceneElements.ts';
import { Picker } from '../../common/Picker.tsx';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;
type RowProps = Moment & Readonly<{ move: MoveJson }>;

// "points" needs a list of points drawn by hand: the JSON of the line, not a preset.
const presetsOf = (paths: readonly string[]) => paths.filter((path) => path !== 'points');
const SECONDS = /^\d*\.?\d*$/;
const STEP = 0.1;
const textOf = (seconds: number | undefined): string => seconds?.toString() ?? '';

type Look = Standing['state'] | 'typing-below';
type HintKey = 'editor.moveAutomaticHint' | 'editor.moveCalculating' | 'editor.moveMinimum' | 'editor.moveBelowMinimum' | 'editor.moveBelowSafe';
// What the field says under it and how: the engine's own pace, a check still to come for a new aim, the safe minimum,
// a value under it while typing (it is raised on leaving), or one left under it (with a button to use the minimum).
const LOOKS: Readonly<Record<Look, Readonly<{ hint: HintKey; input: string; note: string; fix?: true }>>> = {
  automatic: { hint: 'editor.moveAutomaticHint', input: 'chalk-input seconds', note: 'small muted' },
  pending: { hint: 'editor.moveCalculating', input: 'chalk-input seconds', note: 'small muted' },
  safe: { hint: 'editor.moveMinimum', input: 'chalk-input seconds', note: 'small muted' },
  'typing-below': { hint: 'editor.moveBelowMinimum', input: 'chalk-input seconds invalid', note: 'small warning-text' },
  below: { hint: 'editor.moveBelowSafe', input: 'chalk-input seconds invalid', note: 'small warning-text', fix: true },
};

const lookOf = (standing: Standing, focused: boolean): Look => (standing.state === 'below' && focused ? 'typing-below' : standing.state);

// The typed text (kept while it is half typed, "1."), saved as seconds when it reads as a number; empty: automatic.
// Leaving the field under a known (not stale) minimum raises it to the minimum.
function useDuration({ moment, index, move }: RowProps) {
  const standing = standingOf(moment.moves, index, move);
  const [text, setText] = useState(textOf(move.duration));
  const [focused, setFocused] = useState(false);
  useEffect(() => setText((shown) => (Number(shown) === move.duration ? shown : textOf(move.duration))), [move.duration]);
  const save = (seconds: number | undefined) => moment.update((line) => withMove(line, withKey(move, 'duration', seconds) as MoveJson), `${index}.move.${move.who}.duration`);
  const applyMinimum = () => [setText(textOf(standing.seconds)), save(standing.seconds)];
  return {
    text, standing, look: lookOf(standing, focused), applyMinimum,
    type: (next: string) => [setText(next), SECONDS.test(next) && save(Number(next) > 0 ? Number(next) : undefined)],
    focus: () => setFocused(true),
    leave: () => [setFocused(false), standing.state === 'below' && applyMinimum()],
  };
}

// "duração, em segundos": empty is the engine's own pace; its safe minimum is shown under it.
function DurationField(props: RowProps) {
  const translate = useTranslate();
  const { index, move } = props;
  const { text, standing, look, applyMinimum, type, focus, leave } = useDuration(props);
  const style = LOOKS[look];
  const seconds = standing.seconds?.toFixed(1) ?? '';
  return (
    <div className="field move-duration">
      <label className="field-label" htmlFor={`move-duration-${index}-${move.who}`}>{translate('editor.moveDuration')}</label>
      <input id={`move-duration-${index}-${move.who}`} type="number" className={style.input} min={standing.seconds ?? STEP} step={STEP} placeholder={translate('editor.moveAutomatic')} value={text} data-testid={`move-duration-${index}-${move.who}`} onChange={(event) => type(event.target.value)} onFocus={focus} onBlur={leave} aria-invalid={standing.state === 'below' || undefined} />
      <span className={`move-hint ${style.note}`} data-testid={`move-minimum-${index}-${move.who}`}>{translate(style.hint, { seconds })}</span>
      {style.fix && <button type="button" className="chalk-button small" data-testid={`move-use-minimum-${index}-${move.who}`} onClick={applyMinimum}>{translate('editor.useMinimum', { seconds })}</button>}
    </div>
  );
}

function MoveRow(props: RowProps) {
  const translate = useTranslate();
  const { moment, index, move } = props;
  const { stage, vocabulary, update } = moment;
  const key = (part: string) => `${index}.move.${move.who}.${part}`;
  const aim = aimOf(move.path);
  // Another row's element is not offered: a line moves each one once. An entrance also offers what left the stage.
  const others = movesOf(moment.line).map(({ who }) => who).filter((who) => who !== move.who);
  const offered = whoFor(move.path, stage.movable, stage.away).filter((id) => !others.includes(id));
  const rewho = (who: string | undefined) => who && update((line) => withMove(withoutMove(line, move.who), { ...move, who }), key('who'));
  return (
    <li className="moment-row" data-testid={`move-${index}-${move.who}`}>
      <Picker label={translate('editor.moveWho')} value={move.who} options={offered} names={stage.names} onChange={rewho} testId={`move-who-${index}-${move.who}`} />
      <Picker label={translate('editor.movePath')} value={move.path} options={presetsOf(vocabulary.paths)} group="path" onChange={(path) => path && update((line) => withMove(line, onPath(move, path)), key('path'))} testId={`move-path-${index}-${move.who}`} />
      {aim && <Picker label={translate('editor.moveTo')} value={typeof move.to === 'string' ? move.to : undefined} options={stage.targets.filter((target) => target !== move.who)} group="position" names={stage.names} empty={aim === 'optional' ? translate('editor.unset') : undefined} onChange={(to) => update((line) => withMove(line, withKey(move, 'to', to) as MoveJson), key('to'))} testId={`move-to-${index}-${move.who}`} />}
      <DurationField {...props} />
      <button type="button" className="chalk-button small quiet" aria-label={translate('editor.removeMove', { name: stage.names[move.who] ?? move.who })} title={translate('editor.removeMove', { name: stage.names[move.who] ?? move.who })} data-testid={`remove-move-${index}-${move.who}`} onClick={() => update((line) => withoutMove(line, move.who))}>×</button>
    </li>
  );
}

/** "Movimentos": a row per move of the line (who, the path, where it aims, the duration and its safe minimum). */
export function MoveFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const moves = movesOf(moment.line);
  const next = firstMove(moment.stage.movable, moment.stage.away, moves.map(({ who }) => who));
  const add = () => next && moment.update((line) => withMove(line, next));
  return (
    <fieldset className="moment-group" data-testid={`moves-${index}`}>
      <legend>{translate('editor.moves')}</legend>
      {moves.length === 0 && <p className="muted small">{translate('editor.movesNone')}</p>}
      <ul className="moment-list">{moves.map((move) => <MoveRow key={move.who} moment={moment} index={index} move={move} />)}</ul>
      <button type="button" className="chalk-button small" disabled={!next} data-testid={`add-move-${index}`} onClick={add}>{translate('editor.addMove')}</button>
    </fieldset>
  );
}
