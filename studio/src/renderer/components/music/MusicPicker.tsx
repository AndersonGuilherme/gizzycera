import type { GizzyApi } from '../../../shared/GizzyApi.ts';
import type { MusicCatalog } from '../../../shared/music.ts';
import type { Audience } from '../../../shared/projects.ts';
import { useTranslate } from '../../i18n.ts';
import { useTrackPreview } from '../../media/useTrackPreview.ts';
import { trackInUse, volumeShown, withFile, withTrack, withVolume, type Choice } from '../../music/musicChoice.ts';
import { useMusicCatalog, type CatalogState } from '../../state/useMusicCatalog.ts';
import { OwnMusicButton } from './OwnMusicButton.tsx';
import { TrackRow } from './TrackRow.tsx';
import { VolumeSlider } from './VolumeSlider.tsx';

/**
 * `unset`: what no choice means here, the audience's default (the project) or the music already playing (a line);
 * `audience`: the project's, when the screen knows it (a change asks for the pack again); `own` false: no own file (a
 * series has no project folder to copy it into).
 */
type Props = Readonly<{ api: GizzyApi; folder: string; value: Choice; onChange: (choice: Choice) => void; unset: 'default' | 'keep'; audience?: Audience; own?: boolean; testId: string }>;
type Loaded = Props & Readonly<{ catalog: MusicCatalog }>;

const isUnset = (value: Choice) => value === undefined || (value !== false && value.track === undefined && value.file === undefined);

function unsetLabel({ catalog, unset }: Loaded, translate: ReturnType<typeof useTranslate>): string {
  if (unset === 'keep') return translate('music.keep');
  const track = catalog.tracks.find(({ id }) => id === catalog.defaultTrack);
  return track ? translate('music.default', { name: track.name }) : translate('music.defaultNone');
}

// No choice, no music, or an own file (the notice, then the dialog).
function Choices(props: Loaded) {
  const translate = useTranslate();
  const { api, folder, value, onChange, testId } = props;
  return (
    <div className="music-choices">
      <button type="button" className="chalk-button small quiet" aria-pressed={isUnset(value)} data-testid={`${testId}-unset`} onClick={() => onChange(value === false ? undefined : withVolume(undefined, volumeShown(value)))}>{unsetLabel(props, translate)}</button>
      <button type="button" className="chalk-button small quiet" aria-pressed={value === false} data-testid={`${testId}-none`} onClick={() => onChange(false)}>{translate('music.none')}</button>
      {props.own !== false && <OwnMusicButton api={api} folder={folder} pressed={value !== false && value?.file !== undefined} testId={testId} onFile={(file) => onChange(withFile(value, file))} />}
    </div>
  );
}

function Picker(props: Loaded) {
  const translate = useTranslate();
  const { catalog, value, onChange, unset, testId } = props;
  const preview = useTrackPreview();
  const inUse = trackInUse(value, unset === 'default' ? catalog.defaultTrack : undefined);
  const file = value === false ? undefined : value?.file;
  return (
    <div className="music-picker" data-testid={testId}>
      <Choices {...props} />
      {file && <p className="small" data-testid={`${testId}-own-chosen`}>{translate('music.ownChosen', { file })}</p>}
      <ul className="music-tracks">
        {catalog.tracks.map((track) => (
          <TrackRow key={track.id} track={track} audience={catalog.audience} inUse={inUse === track.id} playing={preview.playing === track.id} testId={testId} onListen={() => preview.toggle(track.id, track.url)} onUse={() => onChange(withTrack(value, track.id))} />
        ))}
      </ul>
      <VolumeSlider value={volumeShown(value)} disabled={value === false} testId={testId} onChange={(volume) => onChange(withVolume(value, volume))} />
    </div>
  );
}

/** The picker over a catalog read elsewhere (the script editor reads it once for all its lines). */
export function MusicPickerFrom({ source, ...props }: Props & Readonly<{ source: CatalogState }>) {
  const translate = useTranslate();
  const { catalog, failure } = source;
  if (!catalog) return failure ? <p className="warning-text" role="alert">{failure}</p> : <p className="muted small">{translate('music.loading')}</p>;
  return <Picker {...props} catalog={catalog} />;
}

/** The music picker: the pack (the audience's tracks first, each to hear), no music, the person's own file, and the volume. */
export function MusicPicker(props: Props) {
  const translate = useTranslate();
  const { catalog, failure } = useMusicCatalog(props.api, props.folder, props.audience);
  if (!catalog) return failure ? <p className="warning-text" role="alert">{failure}</p> : <p className="muted small">{translate('music.loading')}</p>;
  return <Picker {...props} catalog={catalog} />;
}
