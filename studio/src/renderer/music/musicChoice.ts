// The edits the music picker makes to a music choice (project.json `music` or a line's `music`). `undefined` is no
// choice at all: the audience's default (the project) or the music that is already playing (a line).
import type { MusicChoice } from '../../shared/music.ts';

export type Choice = MusicChoice | undefined;
type Settings = Exclude<MusicChoice, false>;

const volumeOf = (choice: Choice): number | undefined => (choice ? choice.volume : undefined);
const withVolumeKept = (settings: Settings, choice: Choice): Settings => {
  const volume = volumeOf(choice);
  return volume === undefined ? settings : { ...settings, volume };
};

/** A pack track, keeping the volume set before. */
export const withTrack = (choice: Choice, track: string): Choice => withVolumeKept({ track }, choice);

/** An own file of the project (`music/…`), keeping the volume set before. */
export const withFile = (choice: Choice, file: string): Choice => withVolumeKept({ file }, choice);

/** The volume factor (1, the track as it is, takes it out); no music has no volume. A volume alone keeps the bed playing. */
export function withVolume(choice: Choice, volume: number): Choice {
  if (choice === false) return false;
  const rest = Object.fromEntries(Object.entries(choice ?? {}).filter(([field]) => field !== 'volume')) as Settings;
  const settings = volume === 1 ? rest : { ...rest, volume };
  return Object.keys(settings).length === 0 ? undefined : settings;
}

/** The volume the slider shows (1 when none is set). */
export const volumeShown = (choice: Choice): number => volumeOf(choice) ?? 1;

/** The pack track that plays: the chosen one, else the default when nothing (or a volume alone) is chosen. */
export function trackInUse(choice: Choice, defaultTrack: string | undefined): string | undefined {
  if (choice === false || choice?.file !== undefined) return undefined;
  return choice?.track ?? defaultTrack;
}
