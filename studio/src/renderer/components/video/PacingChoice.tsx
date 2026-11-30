import { useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import { PACINGS, type VideoDocument } from '../../../shared/video.ts';
import { useTranslate } from '../../i18n.ts';
import { Segmented } from '../common/Segmented.tsx';

// `auto` takes the pacing out of project.json: the audience decides (general: tv, kids: lively, none: calm).
const PACING_CHOICES = ['auto', ...PACINGS] as const;
type PacingChoice = (typeof PACING_CHOICES)[number];

type Props = Readonly<{ api: GizzyApi; document: VideoDocument; load: (aspect?: VideoDocument['aspect']) => Promise<void> }>;

/** A project setting: "Ritmo dos cortes", how often the camera cuts between shots (calm: never by itself). */
export function PacingChoice({ api, document, load }: Props) {
  const translate = useTranslate();
  const [failure, setFailure] = useState<string | null>(null);
  const choose = async (choice: PacingChoice) => {
    const answer = await api.video.setPacing(document.folder, choice === 'auto' ? undefined : choice);
    setFailure(answer.ok ? null : answer.failure.message);
    if (answer.ok) await load(document.aspect);
  };
  const value: PacingChoice = document.pacing ?? 'auto';
  return (
    <div className="motion-choice" title={translate('video.pacingHint')}>
      <Segmented label={translate('video.pacing')} value={value} options={PACING_CHOICES} name={(choice) => translate(`video.pacing.${choice}`)} testId="video-pacing" onChange={(choice) => void choose(choice)} />
      {failure && <p className="warning-text" role="alert" data-testid="video-pacing-failed">{failure}</p>}
    </div>
  );
}
