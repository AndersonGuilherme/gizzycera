import { EPISODE_MODES } from '../../../shared/series.ts';
import { useTranslate } from '../../i18n.ts';
import type { IdeaDraft } from '../../idea/ideaDraft.ts';
import { Segmented } from '../common/Segmented.tsx';

type Props = Readonly<{ draft: IdeaDraft; change: (patch: Partial<IdeaDraft>) => void }>;

/** How a story of a series is made: the whole script first, or part by part following the audience (only with a series). */
export function EpisodeModeChoice({ draft, change }: Props) {
  const translate = useTranslate();
  if (draft.series === undefined || draft.format !== 'story') return null;
  return (
    <section className="card form-card" data-testid="episode-mode">
      <Segmented label={translate('series.episodeMode')} value={draft.episodeMode} options={EPISODE_MODES} name={(mode) => translate(`series.episodeMode.${mode}`)} onChange={(episodeMode) => change({ episodeMode })} testId="episode-mode-choice" />
      <p className="muted small">{translate('series.episodeModeHint')}</p>
    </section>
  );
}
