import { useEffect, useState } from 'react';
import { MUSIC_VOLUME } from '../../../shared/music.ts';
import { useTranslate } from '../../i18n.ts';

type Props = Readonly<{ value: number; disabled: boolean; onChange: (volume: number) => void; testId: string }>;

/** The music volume factor (50%–150%): it moves freely and is kept when it is let go (one write, not one per step). */
export function VolumeSlider({ value, disabled, onChange, testId }: Props) {
  const translate = useTranslate();
  const [shown, setShown] = useState(value);
  useEffect(() => setShown(value), [value]);
  const commit = () => void (shown !== value && onChange(Math.round(shown * 100) / 100));
  return (
    <label className="field music-volume">
      <span className="field-label">{translate('music.volume')} · {Math.round(shown * 100)}%</span>
      <input type="range" min={MUSIC_VOLUME.min} max={MUSIC_VOLUME.max} step={MUSIC_VOLUME.step} value={shown} disabled={disabled} data-testid={`${testId}-volume`} onChange={(event) => setShown(event.target.valueAsNumber)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    </label>
  );
}
