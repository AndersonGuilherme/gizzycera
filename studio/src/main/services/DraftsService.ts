import { basename, dirname, resolve } from 'node:path';
import type { AiDraft } from '../../shared/scriptAi.ts';
import type { DesktopShell } from '../ports/DesktopShell.ts';
import type { ProjectDisk, Trash } from '../ports/ProjectDisk.ts';
import { translate } from '../text.ts';
import { StudioError } from './StudioError.ts';

type Dependencies = Readonly<{ disk: ProjectDisk; shell: DesktopShell; trash: Trash; projectsFolder: () => Promise<string | null> }>;

const SUFFIX = '.draft';
const PROBLEMS = 'problems.txt';
const problemCount = (text: string) => text.split('\n').filter((line) => line.trim() !== '').length;

/**
 * The drafts a failed text AI run leaves (`<name>.draft/` in the projects folder, with the last answer and its
 * problems): listed on the home screen, shown in the file manager or moved to the trash. Only those folders.
 */
export class DraftsService {
  readonly #dependencies: Dependencies;
  readonly #kept = new Set<string>();

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async list(): Promise<readonly AiDraft[]> {
    const { disk, projectsFolder } = this.#dependencies;
    const root = await projectsFolder();
    const folders = root === null ? [] : (await disk.folders(root)).filter((folder) => folder.endsWith(SUFFIX));
    const drafts = await Promise.all(folders.map((folder) => this.#draftOf(folder)));
    return drafts.flatMap((draft) => (draft ? [draft] : [])).sort((first, second) => second.modified - first.modified);
  }

  /** A draft a failed run of this session kept (maybe next to a project outside the projects folder): it may be opened. */
  remember(path: string): void {
    this.#kept.add(resolve(path));
  }

  async open(folder: string): Promise<true> {
    await this.#dependencies.shell.openFolder(await this.#require(folder));
    return true;
  }

  async trash(folder: string): Promise<true> {
    await this.#dependencies.trash.trash(await this.#require(folder));
    return true;
  }

  async #draftOf(folder: string): Promise<AiDraft | undefined> {
    const { disk } = this.#dependencies;
    const problems = await disk.readText(folder, PROBLEMS);
    if (problems === undefined) return undefined;
    return { folder, name: basename(folder).slice(0, -SUFFIX.length), modified: await disk.modified(folder), problems: problemCount(problems) };
  }

  // Directly inside the projects folder (or exactly where a failed run said), named `<name>.draft`, with its
  // problems.txt: a draft, and nothing else.
  async #require(folder: string): Promise<string> {
    const root = await this.#dependencies.projectsFolder();
    const path = resolve(folder);
    const place = this.#kept.has(path) || (root !== null && dirname(path) === resolve(root));
    const inRoot = place && path.endsWith(SUFFIX);
    if (inRoot && (await this.#draftOf(path))) return path;
    throw new StudioError('invalid-request', translate('errors.notADraft', { folder: path }));
  }
}
