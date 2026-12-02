import { useCallback, useEffect, useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { VoiceProgress, VoicesDocument } from '../../../shared/voices.ts';
import { useTranslate } from '../../i18n.ts';
import { asksFirst, costText } from '../../media/money.ts';
import { useRecorder } from '../../media/useRecorder.ts';
import { useLineHows } from '../../state/useLineHows.ts';
import { useStageDocument } from '../../state/useStageDocument.ts';
import { useTakeReview } from '../../state/useTakeReview.ts';
import { ConfirmDialog } from '../common/ConfirmDialog.tsx';
import { ScreenHead } from '../common/ScreenHead.tsx';
import { PriceNote } from '../setup/PriceNote.tsx';
import { FreeVoiceNotice } from './FreeVoiceNotice.tsx';
import { StickyFailure } from '../common/StickyFailure.tsx';
import { PlacerCastProvider } from '../editor/elements/PlacerCast.tsx';
import { FailurePanel } from '../FailurePanel.tsx';
import { VoiceRow, type LineActions } from './VoiceRow.tsx';

type Props = Readonly<{ api: GizzyApi; folder: string }>;
type Stage = ReturnType<typeof useStageDocument<VoicesDocument>>;

type Steps = Readonly<{ progress: VoiceProgress | null; slow: readonly string[] }>;

// The job's progress and its lines still slow (kept after the end); when it ends the document is read again (a job
// started before this screen opened ends here too).
function useProgress(api: GizzyApi, onEnded: () => void): Steps {
  const [steps, setSteps] = useState<Steps>({ progress: null, slow: [] });
  useEffect(() => api.voices.onProgress((step) => {
    setSteps({ progress: step.ended ? null : step, slow: step.slow ?? [] });
    if (step.ended) onEnded();
  }), [api, onEnded]);
  return steps;
}

// The lines that, even sped up to the audience pace, are still slow: by their number in the script.
function SlowLines({ slow, document }: Readonly<{ slow: readonly string[]; document: VoicesDocument }>) {
  const translate = useTranslate();
  if (slow.length === 0) return null;
  const numberOf = (lineId: string) => String(document.lines.find((line) => line.lineId === lineId)?.number ?? lineId);
  return <p className="warning-text" data-testid="voices-slow">{translate('voices.stillSlow', { lines: slow.map(numberOf).join(', ') })}</p>;
}

function Progress({ progress }: Readonly<{ progress: VoiceProgress }>) {
  const translate = useTranslate();
  return (
    <>
      <div className="progress" data-testid="voices-progress"><span style={{ width: `${(100 * progress.done) / Math.max(1, progress.total)}%` }} /></div>
      <p className="muted small">{translate('voices.progress', { done: progress.done, total: progress.total })}</p>
    </>
  );
}

type PendingProps = Readonly<{ document: VoicesDocument; stage: Stage; api: GizzyApi; working: boolean; steps: Steps }>;

// A paid voice asks first, with what the pending lines cost; the local voice and a recording start at once.
function PaidConfirm({ open, document, onYes, onNo }: Readonly<{ open: boolean; document: VoicesDocument; onYes: () => void; onNo: () => void }>) {
  const translate = useTranslate();
  if (!open) return null;
  const provider = translate(`voiceProvider.${document.provider}`);
  return (
    <ConfirmDialog title={translate('voices.paidTitle', { provider })} confirm={translate('voices.paidConfirm')} onConfirm={onYes} onCancel={onNo}>
      <p data-testid="voices-paid-cost">{translate('voices.paidBody', { provider, cost: costText(document.dollars, translate) })}</p>
      <PriceNote task="voice" />
    </ConfirmDialog>
  );
}

function Pending({ document, stage, api, working, steps: { progress, slow } }: PendingProps) {
  const translate = useTranslate();
  const [asking, setAsking] = useState(false);
  const generate = () => void stage.apply(api.voices.generate(document.folder));
  const onGenerate = () => (asksFirst(document) ? setAsking(true) : generate());
  return (
    <section className="card voices-pending" data-testid="voices-pending">
      <p><b>{translate(document.pending > 0 ? 'voices.pending' : 'voices.allDone', { count: document.pending })}</b> · {translate(`voiceProvider.${document.provider}`)} · <span data-testid="voices-cost">{costText(document.dollars, translate)}</span></p>
      <FreeVoiceNotice document={document} />
      {working && progress && <Progress progress={progress} />}
      <SlowLines slow={slow} document={document} />
      <div className="dialog-actions">
        {working && <button type="button" className="chalk-button" data-testid="voices-cancel" onClick={() => void api.voices.cancel()}>{translate('common.cancel')}</button>}
        <button type="button" className="chalk-button primary" data-testid="voices-generate-all" disabled={working || document.pending === 0} onClick={onGenerate}>{translate('voices.generateAll')}</button>
      </div>
      <PaidConfirm open={asking} document={document} onYes={() => (setAsking(false), generate())} onNo={() => setAsking(false)} />
    </section>
  );
}

type Tools = Readonly<{ api: GizzyApi; stage: Stage; folder: string; recorder: ReturnType<typeof useRecorder>; takes: ReturnType<typeof useTakeReview> }>;

// A take is stopped and kept for review; only "Aprovar" saves it as the line's voice ("Gravar de novo" starts over).
function actionsOf({ api, stage, folder, recorder, takes }: Tools): LineActions {
  return {
    regenerate: (lineId) => void stage.apply(api.voices.generate(folder, lineId)),
    record: recorder.start,
    stop: async (lineId) => {
      const wav = await recorder.stop();
      if (wav) takes.keep(lineId, wav);
    },
    discard: recorder.discard,
    unrecord: (lineId) => void stage.apply(api.voices.unrecord(folder, lineId)),
    approve: (review) => void stage.apply(api.voices.record(folder, review.lineId, review.wav)).then((saved) => saved && takes.clear()),
    again: (lineId) => (takes.clear(), recorder.start(lineId)),
    drop: takes.clear,
  };
}

// The cast's faces for the reading card (read once, as the script editor reads them).
const NO_MEMBERS: readonly never[] = [];

type ListProps = Readonly<{ api: GizzyApi; document: VoicesDocument; working: boolean; tools: Tools; actions: LineActions; hows: ReturnType<typeof useLineHows> }>;

function Lines({ api, document, working, tools, actions, hows }: ListProps) {
  const { recorder, takes } = tools;
  return (
    <PlacerCastProvider api={api} folder={document.folder} cast={NO_MEMBERS}>
      <ol className="voice-list" data-testid="voice-list">{document.lines.map((line) => <VoiceRow key={line.lineId} line={line} busy={working} recording={recorder.recording} review={takes.review} how={hows.get(line.lineId) ?? {}} actions={actions} />)}</ol>
    </PlacerCastProvider>
  );
}

/** The Voices stage: every line with its audio and state, made by the project voice or recorded by the person. */
export function VoicesScreen({ api, folder }: Props) {
  const translate = useTranslate();
  const load = useCallback(() => api.voices.read(folder), [api, folder]);
  const stage = useStageDocument(load);
  const steps = useProgress(api, stage.reload);
  const [recorder, takes, hows] = [useRecorder(), useTakeReview(), useLineHows(api, folder)];
  const { document, failure } = stage;
  if (!document) return failure ? <main className="board"><FailurePanel failure={failure} /></main> : <p className="hint">{translate('editor.loading')}</p>;
  const [tools, actions] = [{ api, stage, folder, recorder, takes }, actionsOf({ api, stage, folder, recorder, takes })];
  const working = stage.busy || document.generating; // a job may run in main from before this screen opened
  return (
    <main className="board wide stage-screen" data-testid="voices-screen">
      <ScreenHead title={translate('voices.title')} hint={translate('voices.hint')} stages={document.stages} />
      <Pending document={document} stage={stage} api={api} working={working} steps={steps} />
      <StickyFailure failure={failure} />
      {recorder.failure && <p className="warning-text" role="alert">{translate('voices.micFailed', { reason: recorder.failure })}</p>}
      <Lines api={api} document={document} working={working} tools={tools} actions={actions} hows={hows} />
    </main>
  );
}
