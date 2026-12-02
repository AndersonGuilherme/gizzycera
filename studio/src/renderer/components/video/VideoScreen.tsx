import { useCallback, useState } from 'react';
import { ASPECTS } from '../../../shared/contract.ts';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import { AUDIENCES, MOTIONS, type Motion, type VideoDocument } from '../../../shared/video.ts';
import { useTranslate } from '../../i18n.ts';
import { useVideoDocument } from '../../state/useVideoDocument.ts';
import { ScreenHead } from '../common/ScreenHead.tsx';
import { Segmented } from '../common/Segmented.tsx';
import { FailurePanel } from '../FailurePanel.tsx';
import type { StageProps } from '../project/ProjectScreen.tsx';
import { GenerateVideo } from './GenerateVideo.tsx';
import { MissingPanel } from './MissingPanel.tsx';
import { MontageFailure } from './MontageFailure.tsx';
import { MusicCard } from './MusicCard.tsx';
import { EpisodeCard } from './EpisodeCard.tsx';
import { PacingChoice } from './PacingChoice.tsx';
import { PreviewPlayer } from './PreviewPlayer.tsx';
import { RenderCard } from './RenderCard.tsx';
import { VideoCheck } from './VideoCheck.tsx';

type Loaded = Readonly<{ api: GizzyApi; document: VideoDocument; load: (aspect?: VideoDocument['aspect']) => Promise<void> }> & Pick<StageProps, 'onStage'>;

function AspectChoice({ document, load }: Pick<Loaded, 'document' | 'load'>) {
  const translate = useTranslate();
  const name = (aspect: VideoDocument['aspect']) => translate(aspect === document.projectAspect ? 'video.aspectOwn' : 'video.aspectOther', { aspect });
  return <Segmented label={translate('video.aspect')} value={document.aspect} options={ASPECTS} name={name} testId="video-aspect" onChange={(aspect) => void load(aspect)} />;
}

// A project setting: how much the camera may move (gentle: no shake, slower moves, for sensitive viewers).
function MotionChoice({ api, document, load }: Omit<Loaded, 'onStage'>) {
  const translate = useTranslate();
  const [failure, setFailure] = useState<string | null>(null);
  const choose = async (motion: Motion) => {
    const answer = await api.video.setMotion(document.folder, motion);
    setFailure(answer.ok ? null : answer.failure.message);
    if (answer.ok) await load(document.aspect);
  };
  return (
    <div className="motion-choice" title={translate('video.motionHint')}>
      <Segmented label={translate('video.motion')} value={document.motion} options={MOTIONS} name={(motion) => translate(`video.motion.${motion}`)} testId="video-motion" onChange={(motion) => void choose(motion)} />
      {failure && <p className="warning-text" role="alert" data-testid="video-motion-failed">{failure}</p>}
    </div>
  );
}

// A project setting: who watches (the pace of the voices); `none` takes the audience out of project.json.
const AUDIENCE_CHOICES = [...AUDIENCES, 'none'] as const;
type AudienceChoice = (typeof AUDIENCE_CHOICES)[number];

function AudienceChoice({ api, document, load }: Omit<Loaded, 'onStage'>) {
  const translate = useTranslate();
  const [failure, setFailure] = useState<string | null>(null);
  const choose = async (choice: AudienceChoice) => {
    const answer = await api.video.setAudience(document.folder, choice === 'none' ? undefined : choice);
    setFailure(answer.ok ? null : answer.failure.message);
    if (answer.ok) await load(document.aspect);
  };
  const value: AudienceChoice = document.audience ?? 'none';
  return (
    <div className="motion-choice" title={translate('video.audienceHint')}>
      <Segmented label={translate('video.audience')} value={value} options={AUDIENCE_CHOICES} name={(choice) => translate(`video.audience.${choice}`)} testId="video-audience" onChange={(choice) => void choose(choice)} />
      {failure && <p className="warning-text" role="alert" data-testid="video-audience-failed">{failure}</p>}
    </div>
  );
}

function Stage({ api, document, load, onStage }: Loaded) {
  const reload = useCallback(() => void load(document.aspect), [load, document.aspect]);
  const preview = document.montage
    ? <PreviewPlayer key={`${document.aspect}:${JSON.stringify(document.montage.files)}`} montage={document.montage} lines={document.lines} />
    : document.failure && <MontageFailure failure={document.failure} onStage={onStage} onRetry={reload} />;
  return (
    <div className="video-body">
      <div className="video-main">{preview}</div>
      <aside className="video-side">
        <GenerateVideo document={document} onStage={onStage} />
        <MissingPanel document={document} onStage={onStage} />
        <VideoCheck document={document} onLine={(lineId) => onStage('script', lineId)} />
        <MusicCard api={api} document={document} load={load} />
        <EpisodeCard api={api} document={document} load={load} onStage={onStage} />
        <section className="card"><RenderCard api={api} document={document} onRendered={reload} /></section>
      </aside>
    </div>
  );
}

/** The Video stage: the preview of the whole video ("montar" first), the check in the chosen aspect, what is missing and the render. */
export function VideoScreen({ api, folder, onStage }: StageProps) {
  const translate = useTranslate();
  const { document, failure, loading, load } = useVideoDocument(api, folder);
  if (!document) return failure ? <main className="board"><FailurePanel failure={failure} /></main> : <p className="hint">{translate('video.building')}</p>;
  return (
    <main className="board wide stage-screen video-screen" data-testid="video-screen" data-loading={loading}>
      <ScreenHead title={translate('video.title')} hint={translate('video.hint')} stages={document.stages}>
        <AspectChoice document={document} load={load} />
        <MotionChoice api={api} document={document} load={load} />
        <AudienceChoice api={api} document={document} load={load} />
        <PacingChoice api={api} document={document} load={load} />
      </ScreenHead>
      {failure && <FailurePanel failure={failure} />}
      <Stage api={api} document={document} load={load} onStage={onStage} />
    </main>
  );
}
