import { useTranslate } from '../../../i18n.ts';
import { filledShot, insertIdsOf, isShotProblem, shotFormOf, shotSlotsOf, type ShotLists } from '../../../editor/shotChanges.ts';
import type { EditorProblem } from '../../../../shared/script.ts';
import { Picker } from '../../common/Picker.tsx';
import { useEditorTools } from '../EditorContext.ts';
import type { StageMoment } from './useStageMoment.ts';

type Moment = Readonly<{ moment: StageMoment; index: number }>;

// The check's problems of the line's shot (its field, or the shot rules' messages), next to the pickers.
function ShotProblems({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { errors, warnings } = useEditorTools();
  const mine = (problems: readonly EditorProblem[], tone: 'error' | 'warning') => problems.filter((problem) => problem.line === index && isShotProblem(problem)).map((problem) => ({ ...problem, tone }));
  const shown = [...mine(errors, 'error'), ...mine(warnings, 'warning')];
  if (shown.length === 0) return null;
  return (
    <ul className="line-problems" data-testid={`shot-problems-${index}`}>
      {shown.map(({ message, tone }, at) => <li key={at} className={tone}><b>{translate(tone === 'error' ? 'editor.error' : 'editor.warning')}</b> {message}</li>)}
    </ul>
  );
}

type Form = Moment & Readonly<{ form: ReturnType<typeof shotFormOf>; lists: ShotLists }>;

// One picker per subject the type frames (a two-shot: two); a pick keeps the others.
function WhoPickers({ moment, index, form, lists }: Form) {
  const translate = useTranslate();
  const { count, list } = shotSlotsOf(form.type);
  const slots = [...Array(count).keys()];
  const pick = (at: number, id: string | undefined) => moment.set('shot', filledShot({ ...form, who: slots.map((slot) => (slot === at ? id : form.who[slot])) }, lists));
  return slots.map((at) => <Picker key={at} label={translate('editor.shotWho')} value={form.who[at]} options={lists[list]} names={moment.stage.names} onChange={(id) => pick(at, id)} testId={`shot-who-${index}-${at}`} />);
}

/** "Plano": the shot the line opens on (empty: automatic, the cut pace chooses) and who it frames. */
export function ShotFields({ moment, index }: Moment) {
  const translate = useTranslate();
  const { line, stage, document, vocabulary, set } = moment;
  const lists: ShotLists = { characters: stage.characters, inserts: insertIdsOf(stage.names, document.cast.map(({ id }) => id)) };
  const form = shotFormOf(line);
  return (
    <fieldset className="moment-group" data-testid={`shot-${index}`}>
      <legend>{translate('editor.shot')}</legend>
      <div className="moment-row">
        <Picker label={translate('editor.shot')} value={form.type} options={vocabulary.shotTypes} group="shot" empty={translate('editor.shotAuto')} onChange={(type) => set('shot', filledShot({ ...form, type }, lists))} testId={`shot-type-${index}`} />
        <WhoPickers moment={moment} index={index} form={form} lists={lists} />
      </div>
      <ShotProblems index={index} />
      <p className="muted small">{translate('editor.shotHint')}</p>
    </fieldset>
  );
}
