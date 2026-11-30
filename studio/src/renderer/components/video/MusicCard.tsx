import { useState } from 'react';
import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { VideoDocument } from '../../../shared/video.ts';
import { useTranslate } from '../../i18n.ts';
import type { Choice } from '../../music/musicChoice.ts';
import { MusicPicker } from '../music/MusicPicker.tsx';

type Props = Readonly<{ api: GizzyApi; document: VideoDocument; load: (aspect?: VideoDocument['aspect']) => Promise<void> }>;

/** A project setting: the music bed of the whole video (project.json `music`), then "montar" again to hear it in the preview. */
export function MusicCard({ api, document, load }: Props) {
  const translate = useTranslate();
  const [failure, setFailure] = useState<string | null>(null);
  const choose = async (music: Choice) => {
    const answer = await api.video.setMusic(document.folder, music);
    setFailure(answer.ok ? null : answer.failure.message);
    if (answer.ok) await load(document.aspect);
  };
  return (
    <section className="card music-card">
      <h2>{translate('music.title')}</h2>
      <p className="muted small">{translate('music.hint')}</p>
      <MusicPicker api={api} folder={document.folder} value={document.music} audience={document.audience} unset="default" testId="video-music" onChange={(music) => void choose(music)} />
      {failure && <p className="warning-text" role="alert" data-testid="video-music-failed">{failure}</p>}
    </section>
  );
}
