import { useCallback, useState } from 'react';
import type { Aspect, RenderCut } from '../../../shared/contract.ts';
import { cutAspect, type EpisodeDocument } from '../../../shared/episode.ts';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { VideoDocument } from '../../../shared/video.ts';
import { NEXT_PART_FOCUS } from '../../editor/scriptAiChoice.ts';
import { useTranslate } from '../../i18n.ts';
import type { Named, RenderJobState } from '../../state/renderJob.ts';
import { useEpisodeDocument } from '../../state/useEpisodeDocument.ts';
import { useRenderJobTools } from '../../state/useRenderJob.ts';
import { blocksOf, fullRenderOf, partRowOf } from '../../video/episodeParts.ts';
import type { GoToStage } from '../project/ProjectScreen.tsx';
import { BusyNote, CutProgress } from './EpisodeRender.tsx';
import { PartRow } from './PartRow.tsx';
import { WatchDialog } from './WatchDialog.tsx';

type Props = Readonly<{ api: GizzyApi; document: VideoDocument; load: (aspect?: Aspect) => Promise<void>; onStage: GoToStage }>;
type Watch = (url: string, aspect: Aspect) => void;
type Actions = Readonly<{ blocked: boolean; publishing: boolean; render: (cut: RenderCut) => void; publish: (part: number) => void; watch: Watch; onStage: GoToStage }>;
type Publishing = Readonly<{ publishing: boolean; publish: (part: number) => void }>;

// A render running for another project or the video itself (not one of this episode's cuts, shown by CutProgress).
const runningOther = ({ job }: RenderJobState, folder: string): Named | null => (job.status === 'running' && (job.folder !== folder || !job.cut) ? job : null);

/** "Gancho ✓ · Abertura ✓ · Fecho —". */
function Blocks({ episode }: Readonly<{ episode: EpisodeDocument }>) {
  const translate = useTranslate();
  const text = blocksOf(episode.blocks).map(({ key, done }) => `${translate(key)} ${done ? '✓' : '—'}`).join(' · ');
  return <p className="muted small" data-testid="episode-blocks">{text}</p>;
}

// The full episode (16:9): disabled while a block is missing, naming it; watched once rendered; then the AI's next part
// (the Script stage, its AI dialog open on "Escrever a próxima parte").
function Footer({ episode, actions }: Readonly<{ episode: EpisodeDocument; actions: Actions }>) {
  const translate = useTranslate();
  const full = fullRenderOf(episode.blocks);
  const url = episode.rendered.find(({ cut }) => cut === 'full')?.url;
  return (
    <div className="episode-footer">
      <div className="output-buttons">
        <button type="button" className="chalk-button small" data-testid="episode-render-full" disabled={actions.blocked || full.disabled} onClick={() => actions.render({ full: true })}>{translate('episode.renderFull')}</button>
        {url && <button type="button" className="chalk-button small" data-testid="episode-watch-full" onClick={() => actions.watch(url, '16:9')}>{translate('episode.watch')}</button>}
      </div>
      {full.disabled && <p className="muted small" data-testid="episode-full-missing">{translate('episode.missingBlocks', { blocks: full.missing.map((key) => translate(key)).join(', ') })}</p>}
      <button type="button" className="chalk-button small quiet" data-testid="episode-next-part" onClick={() => actions.onStage('script', NEXT_PART_FOCUS)}>{translate('episode.nextPart')}</button>
    </div>
  );
}

function Parts({ episode, lines, actions }: Readonly<{ episode: EpisodeDocument; lines: VideoDocument['lines']; actions: Actions }>) {
  return (
    <ul className="part-list">
      {episode.parts.map((part) => (
        <PartRow key={part.id} row={partRowOf(part, lines, episode.rendered)} blocked={actions.blocked} publishing={actions.publishing}
          onPublish={() => actions.publish(part.number)} onRender={() => actions.render({ part: part.number })} onWatch={(url) => actions.watch(url, '9:16')} />
      ))}
    </ul>
  );
}

// What the buttons do: one render at a time (any running render blocks them), in the cut's own aspect.
function useActions({ document, onStage }: Pick<Props, 'document' | 'onStage'>, { publishing, publish }: Publishing, watch: Watch): Actions {
  const { state, start } = useRenderJobTools();
  const blocked = state.job.status === 'running' || document.montage === null;
  const render = (cut: RenderCut) => start(document.folder, cutAspect(cut), cut);
  return { blocked, publishing, render, publish, watch, onStage };
}

type BodyProps = Readonly<{ episode: EpisodeDocument; document: VideoDocument; actions: Actions }>;

function EpisodeBody({ episode, document, actions }: BodyProps) {
  const { state, cancel } = useRenderJobTools();
  const other = runningOther(state, document.folder);
  return (
    <>
      <Parts episode={episode} lines={document.lines} actions={actions} />
      <Blocks episode={episode} />
      {other && <BusyNote folder={document.folder} other={other} testId="episode-busy" />}
      <CutProgress state={state} folder={document.folder} onCancel={() => cancel(document.folder)} />
      <Footer episode={episode} actions={actions} />
    </>
  );
}

/**
 * The parts of a long video (episode.json): each part's status and renders (9:16), the blocks, the full episode (16:9),
 * and the way to the AI's next part. Shown only for a project with an episode; the Video stage is made again after a change.
 */
export function EpisodeCard({ api, document, load, onStage }: Props) {
  const translate = useTranslate();
  const reload = useCallback(() => load(document.aspect), [load, document.aspect]);
  const { episode, failure, publishing, publish } = useEpisodeDocument(api, document.folder, { version: document, reload });
  const [watching, setWatching] = useState<Readonly<{ url: string; aspect: Aspect }> | null>(null);
  const actions = useActions({ document, onStage }, { publishing, publish: (part) => void publish(part) }, (url, aspect) => setWatching({ url, aspect }));
  if (!episode && !failure) return null;
  return (
    <section className="card episode-card" data-testid="episode-card">
      <h2>{translate('episode.title')}</h2>
      <p className="muted small">{translate('episode.hint')}</p>
      {episode && <EpisodeBody episode={episode} document={document} actions={actions} />}
      {failure && <p className="warning-text" role="alert" data-testid="episode-failed">{failure}</p>}
      {watching && <WatchDialog url={watching.url} aspect={watching.aspect} onClose={() => setWatching(null)} />}
    </section>
  );
}
