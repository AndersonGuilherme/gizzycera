import type { MusicTrackItem } from '../../../shared/music.ts';
import type { Audience } from '../../../shared/projects.ts';
import { useTranslate } from '../../i18n.ts';
import { labelOf } from '../../labels.ts';

type Props = Readonly<{ track: MusicTrackItem; audience?: Audience; inUse: boolean; playing: boolean; onListen: () => void; onUse: () => void; testId: string }>;

/** "1:05": the track's length in minutes and seconds. */
export function lengthText(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** One pack track: hear it (play or stop), its name, moods and length, a mark when its tone does not suit the audience, and "Usar". */
export function TrackRow({ track, audience, inUse, playing, onListen, onUse, testId }: Props) {
  const translate = useTranslate();
  const moods = track.moods.map((mood) => labelOf(translate, 'music.mood', mood)).join(', ');
  return (
    <li className={`music-track${inUse ? ' on' : ''}`} data-testid={`${testId}-track-${track.id}`} data-in-use={inUse} data-suits={track.suits}>
      <button type="button" className="chalk-button quiet small" aria-pressed={playing} data-testid={`${testId}-listen-${track.id}`} onClick={onListen}>{translate(playing ? 'music.stop' : 'music.play')}</button>
      <span className="music-track-text">
        <strong>{track.name}</strong>
        <span className="muted small">{moods} · {lengthText(track.seconds)}</span>
        {!track.suits && audience && <span className="warning-text">{translate(`music.unsuited.${audience}`)}</span>}
      </span>
      <button type="button" className="chalk-button small" disabled={inUse} data-testid={`${testId}-use-${track.id}`} onClick={onUse}>{translate(inUse ? 'music.inUse' : 'music.use')}</button>
    </li>
  );
}
