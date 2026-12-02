import { basename, dirname } from 'node:path';
import { isMusicFile, MUSIC_FILE_EXTENSIONS } from 'gizzycera-core/src/domain/music/MusicSettings.ts';
import type { MusicCatalog, MusicTrackItem, SoundEffectItem } from '../../../shared/music.ts';
import { AUDIENCES, type Audience } from '../../../shared/projects.ts';
import type { MediaFiles } from '../../ports/MediaCore.ts';
import type { MusicFilePicker, MusicPack, PackTrack } from '../../ports/MusicPack.ts';
import type { ProjectDisk } from '../../ports/ProjectDisk.ts';
import { interfaceLanguage, translate } from '../../text.ts';
import type { FolderGrants } from '../FolderGrants.ts';
import type { FolderQueue } from '../FolderQueue.ts';
import { mediaUrlOf } from '../media/mediaUrls.ts';
import { projectOf } from '../media/projectJson.ts';
import { StudioError } from '../StudioError.ts';
import { ownMusicFile } from './ownMusicFile.ts';

/** `serve` lets the media scheme serve the pack's folder (core's own, never granted); `saves`: the folder's write turn. */
type Dependencies = Readonly<{ pack: MusicPack; picker: MusicFilePicker; files: MediaFiles; grants: FolderGrants; disk: ProjectDisk; saves: FolderQueue; serve: (folder: string) => void }>;

const suits = (track: PackTrack, audience: Audience | undefined) => audience === undefined || track.audiences.includes(audience);

/** The music picker: the pack for a project's audience (heard from core's folder) and the person's own file, copied in. */
export class MusicService {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  /** Every pack track, the ones suiting the project's audience first (the others marked, never hidden: the check only warns). */
  async catalog(folder: string): Promise<MusicCatalog> {
    const { pack, grants, serve } = this.#dependencies;
    const path = grants.require(folder);
    const [tracks, audience, effects] = await Promise.all([pack.tracks(), this.#audienceOf(path), this.#effects()]);
    serve(await pack.folder());
    const items = await Promise.all(tracks.map((track) => this.#itemOf(track, audience)));
    const defaultTrack = audience === undefined ? undefined : tracks.find((track) => track.defaultFor?.includes(audience))?.id;
    const ordered = [...items.filter((item) => item.suits), ...items.filter((item) => !item.suits)];
    return { ...(audience === undefined ? {} : { audience }), ...(defaultTrack === undefined ? {} : { defaultTrack }), tracks: ordered, effects };
  }

  /** The dialog, then a copy in the project's `music/` under a name no other file has: its path, or null when closed. */
  async importFile(folder: string): Promise<string | null> {
    const { picker, files, grants, saves } = this.#dependencies;
    const path = grants.require(folder);
    const chosen = await picker.pickMusic();
    if (!chosen) return null;
    if (!isMusicFile(chosen.name)) throw new StudioError('invalid-request', translate('music.notAudio', { file: chosen.name, formats: MUSIC_FILE_EXTENSIONS.join(', ') }));
    return saves.run(path, async () => {
      const file = await ownMusicFile(chosen.name, (candidate) => files.exists(path, candidate));
      await files.write(path, file, chosen.bytes);
      return file;
    });
  }

  async #audienceOf(folder: string): Promise<Audience | undefined> {
    const project = await projectOf(this.#dependencies.disk, folder).catch(() => ({}) as Record<string, unknown>);
    return AUDIENCES.find((audience) => audience === project.audience);
  }

  // The sound effects with the URL each plays from (their folder served, never granted).
  async #effects(): Promise<readonly SoundEffectItem[]> {
    const { pack, files, serve } = this.#dependencies;
    const [effects, folder] = await Promise.all([pack.effects(), pack.effectsFolder()]);
    serve(folder);
    return Promise.all(effects.map(async ({ id, path }) => ({ id, url: mediaUrlOf(path, (await files.modified(dirname(path), basename(path))) ?? 0) })));
  }

  async #itemOf(track: PackTrack, audience: Audience | undefined): Promise<MusicTrackItem> {
    const version = (await this.#dependencies.files.modified(dirname(track.path), basename(track.path))) ?? 0;
    const { id, names, moods, seconds } = track;
    return { id, name: names[interfaceLanguage()], moods, seconds, suits: suits(track, audience), url: mediaUrlOf(track.path, version) };
  }
}
