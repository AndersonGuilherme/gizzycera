import { join } from 'node:path';
import { SERIES_FOLDER, type SeriesEntry } from '../../shared/series.ts';
import type { ProjectDisk } from '../ports/ProjectDisk.ts';
import { reallyWithin } from '../realPaths.ts';
import { translate } from '../text.ts';
import { slugOf } from './folderNames.ts';
import { freeSeriesId, seriesIds, seriesProblems, validSeries } from './seriesFiles.ts';
import { StudioError } from './StudioError.ts';

/** `projectsFolder`: the folder chosen in Settings (null before the first run ends). */
type Dependencies = Readonly<{ disk: ProjectDisk; projectsFolder: () => Promise<string | null> }>;
type Shelf = Readonly<{ root: string; folder: string }>;
export type SeriesSave = Readonly<{ id?: string; series: unknown }>;

const byName = (first: SeriesEntry, second: SeriesEntry) => first.series.name.localeCompare(second.series.name);

/**
 * The series of the projects folder (`series/<id>.json`): listed by name, and written after core's schema. A file or a
 * folder that a link takes out of the projects folder is never read nor written.
 */
export class SeriesService {
  readonly #dependencies: Dependencies;
  // One save at a time: two new series of the same name never get the same id.
  #turn: Promise<unknown> = Promise.resolve();

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async list(): Promise<readonly SeriesEntry[]> {
    const root = await this.#dependencies.projectsFolder();
    if (root === null) return [];
    const shelf = { root, folder: join(root, SERIES_FOLDER) };
    const entries = await Promise.all((await seriesIds(shelf.folder)).map((id) => this.#entryOf(shelf, id)));
    return entries.flat().sort(byName);
  }

  save(request: SeriesSave): Promise<SeriesEntry> {
    const saved = this.#turn.then(() => this.#save(request));
    this.#turn = saved.catch(() => undefined);
    return saved;
  }

  async #save({ id, series }: SeriesSave): Promise<SeriesEntry> {
    const json = validSeries(series);
    const { disk } = this.#dependencies;
    const shelf = await this.#shelf();
    if (!reallyWithin(shelf.root, shelf.folder)) throw new StudioError('invalid-request', translate('series.outside'));
    await disk.makeFolder(shelf.folder);
    const chosen = id ?? (await freeSeriesId(disk, shelf.folder, slugOf(json.name)));
    await disk.writeJson(shelf.folder, `${chosen}.json`, json);
    return { id: chosen, series: json };
  }

  async #entryOf({ root, folder }: Shelf, id: string): Promise<readonly SeriesEntry[]> {
    const file = join(folder, `${id}.json`);
    if (!reallyWithin(root, file)) return [];
    const json = await this.#dependencies.disk.readJson(folder, `${id}.json`).catch(() => undefined);
    const { series } = seriesProblems(json);
    return series ? [{ id, series }] : [];
  }

  async #shelf(): Promise<Shelf> {
    const root = await this.#dependencies.projectsFolder();
    if (root === null) throw new StudioError('invalid-request', translate('errors.noProjectsFolder'));
    return { root, folder: join(root, SERIES_FOLDER) };
  }
}
