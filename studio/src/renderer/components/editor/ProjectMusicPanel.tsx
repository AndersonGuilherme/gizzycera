import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import type { Choice } from '../../music/musicChoice.ts';
import { MusicPickerFrom } from '../music/MusicPicker.tsx';
import { useEditorTools } from './EditorContext.ts';

/**
 * "Música do vídeo" beside the script: the project's music bed (each track to hear, none, an own file, the volume),
 * that the voices duck under by themselves; a line changes it or turns it off from there ("Adicionar na cena → Música").
 */
export function ProjectMusicPanel() {
  const translate = useTranslate();
  const { api, document, music } = useEditorTools();
  const [value, setValue] = useState<Choice>(document.music);
  const [failure, setFailure] = useState<string | null>(null);
  const choose = (choice: Choice) => (setValue(choice), void api.video.setMusic(document.folder, choice).then((answer) => setFailure(answer.ok ? null : answer.failure.message)));
  return (
    <details className="card fold project-music" data-testid="project-music">
      <summary><b>{translate('ux.music.title')}</b></summary>
      <p className="muted small">{translate('ux.music.hint')}</p>
      <p className="muted small">{translate('ux.music.ducking')}</p>
      <MusicPickerFrom source={music} api={api} folder={document.folder} value={value} unset="default" testId="editor-music" onChange={choose} />
      {failure && <p className="warning-text" role="alert">{failure}</p>}
    </details>
  );
}
