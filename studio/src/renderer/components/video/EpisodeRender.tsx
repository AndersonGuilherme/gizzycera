import type { RenderCut } from '../../../shared/contract.ts';
import { useTranslate } from '../../i18n.ts';
import { renderOf, type Named, type RenderJobState, type RenderView } from '../../state/renderJob.ts';
import { failureLine } from '../../state/useEpisodeDocument.ts';
import { cutLabelOf } from '../../video/episodeParts.ts';
import { fractionOf, statusText } from '../RenderPanel.tsx';

type BusyProps = Readonly<{ folder: string; other: Named; testId: string }>;

/** Why a render cannot start now: another project renders, or another render of this one (named: the video, a part, the full episode). */
export function BusyNote({ folder, other, testId }: BusyProps) {
  const translate = useTranslate();
  if (other.folder !== folder) return <p className="muted small" data-testid={testId}>{translate('video.otherRendering', { folder: other.folder })}</p>;
  const label = other.cut ? cutLabelOf(other.cut) : { key: 'episode.cut.video' as const, values: { aspect: other.aspect } };
  return <p className="muted small" data-testid={testId}>{translate('episode.busy', { cut: translate(label.key, label.values) })}</p>;
}

// The cut of this folder's render (running or how it ended), when that render is one of the episode's.
function cutOf({ job }: RenderJobState, folder: string): RenderCut | undefined {
  return job.status !== 'none' && job.folder === folder ? job.cut : undefined;
}

// The bar and the line saying how it goes, once the render started.
function CutBar({ render }: Readonly<{ render: RenderView }>) {
  const translate = useTranslate();
  if (render.status === 'idle') return null;
  return (
    <>
      <progress className="chalk-progress" max={1} value={fractionOf(render)} />
      <p className="status" aria-live="polite">{statusText(render, translate)}</p>
    </>
  );
}

type ProgressProps = Readonly<{ state: RenderJobState; folder: string; onCancel: () => void }>;

/** The episode panel's render (a part or the full episode): its name, its bar, how it goes, cancel while it runs, its failure. */
export function CutProgress({ state, folder, onCancel }: ProgressProps) {
  const translate = useTranslate();
  const cut = cutOf(state, folder);
  if (!cut) return null;
  const render = renderOf(state, folder, cut);
  const label = cutLabelOf(cut);
  const failure = render.status === 'idle' ? render.failure : undefined;
  return (
    <div className="cut-render" data-testid="episode-render">
      <h3>{translate(label.key, label.values)}</h3>
      <CutBar render={render} />
      {render.status === 'running' && <button type="button" className="chalk-button small" data-testid="episode-render-cancel" onClick={onCancel}>{translate('render.cancel')}</button>}
      {failure && <p className="warning-text" role="alert" data-testid="episode-render-failed">{failureLine(failure)}</p>}
    </div>
  );
}
