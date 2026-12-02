import type { VideoDocument } from '../../../shared/video.ts';
import { useTranslate } from '../../i18n.ts';
import { otherRender, renderOf } from '../../state/renderJob.ts';
import { useRenderJobTools } from '../../state/useRenderJob.ts';
import { renderBlockers, type Blocker } from '../../video/renderReadiness.ts';
import type { GoToStage } from '../project/ProjectScreen.tsx';

type Props = Readonly<{ document: VideoDocument; onStage: GoToStage }>;

// Each reason, with the phase that fixes it when there is one.
const FIX = { voices: 'voices', check: 'script' } as const;

function Reason({ blocker, onStage }: Readonly<{ blocker: Blocker; onStage: GoToStage }>) {
  const translate = useTranslate();
  const fix = blocker.reason === 'voices' || blocker.reason === 'check' ? FIX[blocker.reason] : undefined;
  return (
    <li data-reason={blocker.reason}>
      <span>{translate(`ux.render.${blocker.reason}`, { count: blocker.count, lines: blocker.lines })}</span>
      {fix && <button type="button" className="chalk-button small" data-testid={`render-fix-${blocker.reason}`} onClick={() => onStage(fix)}>{translate(`ux.render.fix.${fix}`)}</button>}
    </li>
  );
}

/**
 * The Video phase's call to action: "Gerar vídeo" in the chosen aspect, off with every reason listed (voices still
 * missing, by number; check errors; a montage that failed; another render running) until everything is ready.
 */
export function GenerateVideo({ document, onStage }: Props) {
  const translate = useTranslate();
  const { state, start } = useRenderJobTools();
  const blockers = renderBlockers(document, otherRender(state, document.folder) !== null);
  const running = renderOf(state, document.folder).status === 'running';
  const go = () => (start(document.folder, document.aspect), window.document.querySelector('[data-testid="video-render"]')?.scrollIntoView({ behavior: 'smooth' }));
  return (
    <section className="card generate-video" data-testid="generate-video" data-ready={blockers.length === 0}>
      <button type="button" className="chalk-button primary big" data-testid="generate-video-button" disabled={blockers.length > 0 || running} onClick={go}>{translate(running ? 'ux.render.running' : 'ux.render.button', { aspect: document.aspect })}</button>
      {blockers.length === 0 && !running && <p className="ok small">{translate('ux.render.ready')}</p>}
      {blockers.length > 0 && <><p className="small">{translate('ux.render.blocked')}</p><ul className="wants" data-testid="generate-video-reasons">{blockers.map((blocker) => <Reason key={blocker.reason} blocker={blocker} onStage={onStage} />)}</ul></>}
    </section>
  );
}
