import type { MusicChoice } from '../../../shared/music.ts';
import { useState } from 'react';
import { useTranslate } from '../../i18n.ts';
import { MusicPickerFrom } from '../music/MusicPicker.tsx';
import { useLine } from './lineAccess.ts';

const choiceOf = (value: unknown): MusicChoice | undefined => (value === false || (typeof value === 'object' && value !== null && !Array.isArray(value)) ? (value as MusicChoice) : undefined);

/** "Trocar a trilha aqui": an optional change of the music bed from the start of this line (the line's `music`). */
export function LineMusic({ index }: Readonly<{ index: number }>) {
  const translate = useTranslate();
  const { api, document, line, music, set } = useLine(index);
  const [open, setOpen] = useState(false);
  const value = choiceOf(line.music);
  const shown = open || value !== undefined;
  return (
    <details className="fold line-music" open={shown} onToggle={(event) => setOpen(event.currentTarget.open)} data-testid={`line-music-${index}-fold`}>
      <summary>{translate('music.lineChange')}</summary>
      <p className="muted small">{translate('ux.music.lineHint')}</p>
      {shown && <MusicPickerFrom source={music} api={api} folder={document.folder} value={value} unset="keep" testId={`line-music-${index}`} onChange={(choice) => set('music', choice)} />}
    </details>
  );
}
