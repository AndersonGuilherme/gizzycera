import type { MusicChoice } from '../../../shared/music.ts';
import { useTranslate } from '../../i18n.ts';
import { MusicPicker } from '../music/MusicPicker.tsx';
import { useLine } from './lineAccess.ts';

const choiceOf = (value: unknown): MusicChoice | undefined => (value === false || (typeof value === 'object' && value !== null && !Array.isArray(value)) ? (value as MusicChoice) : undefined);

/** "Trocar a trilha aqui": an optional change of the music bed from the start of this line (the line's `music`). */
export function LineMusic({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { api, document, line, set } = useLine(index);
  const value = choiceOf(line.music);
  return (
    <details className="fold line-music" open={value !== undefined}>
      <summary>{translate('music.lineChange')}</summary>
      <MusicPicker api={api} folder={document.folder} value={value} unset="keep" testId={`line-music-${index}`} onChange={(music) => set('music', music)} />
    </details>
  );
}
