import type { ScriptJson } from '../../../shared/script.ts';
import { REVISION_LIMITS, type RevisionKind } from '../../../shared/scriptAi.ts';
import { choiceProblem, kindsOffered, suggestionsLength, withKind, withLine, type AiChoice } from '../../editor/scriptAiChoice.ts';
import { excerptOf } from '../../editor/lineSummary.ts';
import { useTranslate } from '../../i18n.ts';
import type { ScriptAi } from '../../state/useScriptAi.ts';
import { TextField } from '../common/TextField.tsx';
import { useEditorTools } from './EditorContext.ts';

type Part = Readonly<{ choice: AiChoice; change: (choice: AiChoice) => void }>;

// A few requests to start from, by kind (the person may write anything).
const IDEAS: Readonly<Record<RevisionKind, readonly string[]>> = {
  whole: ['funnier', 'kids', 'twist'],
  continue: ['twist', 'funnier', 'calm'],
  rewrite: ['shorter', 'funnier', 'kids', 'serious'],
  stage: ['expressive', 'calm'],
  part: ['funnier', 'twist', 'kids'],
  blocks: ['funnier', 'calm'],
};

// The next part and the blocks only in a project with an episode.
function Kinds({ choice, change, episode }: Part & Readonly<{ episode: boolean }>) {
  const translate = useTranslate();
  return (
    <fieldset className="ai-kinds" data-testid="ai-kinds">
      <legend className="field-label">{translate('scriptAi.kind')}</legend>
      {kindsOffered(episode).map((kind) => (
        <label key={kind} className={`ai-kind${choice.kind === kind ? ' on' : ''}`} data-kind={kind}>
          <input type="radio" name="ai-kind" checked={choice.kind === kind} onChange={() => change(withKind(choice, kind))} />
          <span><strong>{translate(`scriptAi.kind.${kind}`)}</strong><small>{translate(`scriptAi.kind.${kind}.hint`)}</small></span>
        </label>
      ))}
    </fieldset>
  );
}

function Count({ choice, change }: Part) {
  const translate = useTranslate();
  const { min, max } = REVISION_LIMITS.count;
  return (
    <label className="field ai-count">
      <span className="field-label">{translate('scriptAi.count')}</span>
      <input className="chalk-input" type="number" min={min} max={max} value={choice.count} data-testid="ai-count" onChange={(event) => change({ ...choice, count: Number(event.target.value) })} />
    </label>
  );
}

function Lines({ choice, change, script }: Part & Readonly<{ script: ScriptJson }>) {
  const translate = useTranslate();
  const { document } = useEditorTools();
  const nameOf = (speaker: string) => document.cast.find(({ id }) => id === speaker)?.name ?? speaker;
  return (
    <fieldset className="ai-lines" data-testid="ai-lines">
      <legend className="field-label">{translate('scriptAi.lines')} <small className="muted">{translate('scriptAi.linesHint')}</small></legend>
      {script.lines.map((line, index) => (
        <label key={line.id} className="ai-line">
          <input type="checkbox" checked={choice.lineIds.includes(line.id)} data-line={line.id} onChange={() => change(withLine(choice, line.id))} />
          <span><b>{translate('scriptAi.lineOption', { number: index + 1, speaker: nameOf(line.speaker) })}</b> {excerptOf(line.text, 70)}</span>
        </label>
      ))}
    </fieldset>
  );
}

// The audience's comments, pasted as they came: their own field (core sends them as data), counted as sent.
function Suggestions({ choice, change }: Part) {
  const translate = useTranslate();
  const [length, most] = [suggestionsLength(choice), REVISION_LIMITS.suggestions];
  return (
    <div className="ai-suggestions">
      <TextField label={translate('scriptAi.suggestions')} value={choice.suggestions} multiline testId="ai-suggestions" hint={translate('scriptAi.suggestionsHint')} invalid={length > most} onChange={(suggestions) => change({ ...choice, suggestions })} />
      <p className="muted small" data-testid="ai-suggestions-count">{`${length}/${most}`}</p>
    </div>
  );
}

function Instruction({ choice, change }: Part) {
  const translate = useTranslate();
  const said = (idea: string) => translate(`scriptAi.idea.${idea}` as Parameters<typeof translate>[0]);
  const add = (idea: string) => change({ ...choice, instruction: choice.instruction.trim() ? `${choice.instruction.trim()}, ${said(idea)}` : said(idea) });
  return (
    <div className="ai-instruction">
      <TextField label={translate('scriptAi.instruction')} value={choice.instruction} multiline testId="ai-instruction" placeholder={translate(`scriptAi.instructionExample.${choice.kind}`)}
        hint={choice.kind === 'part' ? translate('scriptAi.instructionPartHint') : undefined} onChange={(instruction) => change({ ...choice, instruction })} />
      <div className="chips small-chips" aria-label={translate('scriptAi.ideas')}>
        {IDEAS[choice.kind].map((idea) => <button key={idea} type="button" className="chip-button" data-idea={idea} onClick={() => add(idea)}>+ {said(idea)}</button>)}
      </div>
    </div>
  );
}

const PROBLEM_VALUES = { min: REVISION_LIMITS.count.min, max: REVISION_LIMITS.count.max, most: REVISION_LIMITS.instruction, lines: REVISION_LIMITS.lines, limit: REVISION_LIMITS.suggestions };

// The intro, why the episode could not be read (if so), and the kinds (the episode's when it has one or was unreadable).
function Head({ ai, choice }: Readonly<{ ai: ScriptAi; choice: AiChoice }>) {
  const translate = useTranslate();
  return (
    <>
      <p className="muted small">{translate('scriptAi.intro')}</p>
      {ai.readFailure && <p className="warning-text" data-testid="ai-episode-unread">{translate('scriptAi.episodeUnread', { reason: ai.readFailure })}</p>}
      <Kinds choice={choice} change={ai.change} episode={ai.episode || ai.readFailure !== null} />
    </>
  );
}

// What each kind asks besides the request: how many lines, which lines, or the audience's suggestions.
function KindFields({ choice, change }: Part) {
  const { script } = useEditorTools();
  if (choice.kind === 'continue') return <Count choice={choice} change={change} />;
  if (choice.kind === 'rewrite' || choice.kind === 'stage') return <Lines choice={choice} change={change} script={script} />;
  return choice.kind === 'part' ? <Suggestions choice={choice} change={change} /> : null;
}

/** What the AI should do: the kind, then its count or lines, and a request in the person's words. */
export function ScriptAiForm({ ai, choice }: Readonly<{ ai: ScriptAi; choice: AiChoice }>) {
  const translate = useTranslate();
  const { script } = useEditorTools();
  const problem = choiceProblem(choice, script);
  return (
    <div className="ai-form" data-testid="ai-form">
      <Head ai={ai} choice={choice} />
      <KindFields choice={choice} change={ai.change} />
      <Instruction choice={choice} change={ai.change} />
      {problem && <p className="warning-text" data-testid="ai-problem">{translate(problem, PROBLEM_VALUES)}</p>}
      <div className="dialog-actions">
        <button type="button" className="chalk-button quiet" data-testid="ai-close" onClick={ai.close}>{translate('common.cancel')}</button>
        <button type="button" className="chalk-button primary" data-testid="ai-estimate" disabled={problem !== null} onClick={ai.estimate}>{translate('scriptAi.seeCost')}</button>
      </div>
    </div>
  );
}
