import type { ReactNode } from 'react';
import type { GenerationState } from '../../idea/generation.ts';
import type { AiChoice } from '../../editor/scriptAiChoice.ts';
import { useTranslate } from '../../i18n.ts';
import type { ScriptAi } from '../../state/useScriptAi.ts';
import { Icon } from '../common/Icon.tsx';
import { Modal } from '../common/Modal.tsx';
import { CostConfirm } from '../idea/CostConfirm.tsx';
import { GenerationFailed, GenerationRunning } from '../idea/GenerationSteps.tsx';
import { useEditorTools } from './EditorContext.ts';
import { ScriptAiForm } from './ScriptAiForm.tsx';

type Step<State extends GenerationState> = (state: State, ai: ScriptAi, choice: AiChoice) => ReactNode;
type Steps = { readonly [Status in GenerationState['status']]: Step<Extract<GenerationState, { status: Status }>> };

// "Escrever tudo de novo" says what it replaces before the person pays for it.
function Confirm({ state, ai, choice }: Readonly<{ state: Extract<GenerationState, { status: 'confirm' }>; ai: ScriptAi; choice: AiChoice }>) {
  const translate = useTranslate();
  const { script } = useEditorTools();
  const whole = choice.kind === 'whole';
  const warning = whole && script.lines.length > 0 ? <p className="warning-text" data-testid="ai-replace-warning">{translate('scriptAi.replaceWarning', { count: script.lines.length })}</p> : null;
  return <CostConfirm estimate={state.estimate} confirm={translate(whole ? 'scriptAi.confirmReplace' : 'scriptAi.confirm')} onCancel={ai.back} onConfirm={ai.run}>{warning}</CostConfirm>;
}

function Cancelled({ ai }: Readonly<{ ai: ScriptAi }>) {
  const translate = useTranslate();
  return (
    <div data-testid="generate-cancelled">
      <p>{translate('idea.cancelled')}</p>
      <div className="dialog-actions">
        <button type="button" className="chalk-button" onClick={ai.back}>{translate('scriptAi.tryAgain')}</button>
        <button type="button" className="chalk-button" onClick={ai.close}>{translate('common.close')}</button>
      </div>
    </div>
  );
}

// What the dialog shows in each state: the form while nothing runs, then as the new-project wizard's dialog.
const STEPS: Steps = {
  idle: (_state, ai, choice) => <ScriptAiForm ai={ai} choice={choice} />,
  estimating: () => <EstimatingLine />,
  confirm: (state, ai, choice) => <Confirm state={state} ai={ai} choice={choice} />,
  running: ({ progress }, ai) => <GenerationRunning progress={progress} onCancel={ai.cancel} />,
  failed: ({ failure }, ai) => <GenerationFailed failure={failure} onClose={ai.close} onOpenDraft={ai.openDraft} onRetry={ai.back} />,
  cancelled: (_state, ai) => <Cancelled ai={ai} />,
};

function EstimatingLine() {
  const translate = useTranslate();
  return <p className="muted">{translate('idea.estimating')}</p>;
}

/** The Script tab's "Gerar com IA" dialog: the choice, the cost to confirm, the calls, and the failure if there is one. */
export function ScriptAiDialog({ ai }: Readonly<{ ai: ScriptAi }>) {
  const translate = useTranslate();
  if (!ai.choice) return null;
  const step = STEPS[ai.generation.status] as Step<GenerationState>;
  return <Modal title={translate('scriptAi.title')} testId="ai-dialog">{step(ai.generation, ai, ai.choice)}</Modal>;
}

// Why the episode.json of a part or the blocks was not saved (when it landed, or when that step was undone or redone).
function EpisodeFailure({ ai }: Readonly<{ ai: ScriptAi }>) {
  const translate = useTranslate();
  if (!ai.episodeFailure) return null;
  return <p className="warning-text" role="alert" data-testid="ai-episode-failed">{translate('scriptAi.episodeSaveFailed', { reason: ai.episodeFailure })}</p>;
}

/** After the AI's script lands: what it changed, undo at hand, and why a part's episode.json was not saved, if so. */
export function ScriptAiNotice({ ai, onUndo }: Readonly<{ ai: ScriptAi; onUndo: () => void }>) {
  const translate = useTranslate();
  if (!ai.applied) return <EpisodeFailure ai={ai} />;
  return (
    <div className="ai-applied" role="status" data-testid="ai-applied">
      <Icon name="sparkle" /> <span>{translate(ai.applied.key, { count: ai.applied.count })}{ai.applied.whole && ai.applied.changed && <> {translate('scriptAi.changedDuringRun')}</>}</span>
      <button type="button" className="chalk-button small" data-testid="ai-undo" onClick={() => [onUndo(), ai.dismiss()]}><Icon name="undo" /> {translate('scriptAi.undo')}</button>
      <button type="button" className="chalk-button small quiet" aria-label={translate('scriptAi.dismiss')} onClick={ai.dismiss}>✕</button>
      {ai.applied.warning && <p className="warning-text" data-testid="ai-episode-before">{ai.applied.warning}</p>}
      <EpisodeFailure ai={ai} />
    </div>
  );
}
