import { join } from 'node:path';
import type { RenderCut } from '../../shared/contract.ts';
import { EPISODE_BLOCKS, type EpisodeDocument, type EpisodeRendered } from '../../shared/episode.ts';
import type { EpisodeCore, EpisodeFacts } from '../ports/EpisodeCore.ts';
import type { MediaFiles } from '../ports/MediaCore.ts';
import type { FolderGrants } from './FolderGrants.ts';
import type { FolderQueue } from './FolderQueue.ts';
import { mediaUrlOf } from './media/mediaUrls.ts';
import { StudioError } from './StudioError.ts';
import { translate } from '../text.ts';

/** `saves`: the folder's write turn (shared with the script editor and the other stages: episode.json is written in it). */
type Dependencies = Readonly<{ core: EpisodeCore; files: MediaFiles; grants: FolderGrants; saves: FolderQueue }>;

const cutsOf = ({ parts }: EpisodeFacts): readonly RenderCut[] => [...parts.map(({ number }) => ({ part: number })), { full: true }];
const nameOf = (cut: RenderCut): EpisodeRendered['cut'] => ('part' in cut ? cut.part : 'full');

/**
 * The episode panel of the Video stage: the parts (published, changed since), the blocks and the rendered cuts of a
 * project with an episode.json; a part marked published; an episode written after core's checks.
 */
export class EpisodeService {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  /** null when the project has no episode.json. */
  async read(folder: string): Promise<EpisodeDocument | null> {
    const path = this.#dependencies.grants.require(folder);
    const facts = await this.#dependencies.core.facts(path);
    return facts ? this.#documentOf(path, facts) : null;
  }

  async publish(folder: string, part: number): Promise<EpisodeDocument> {
    const { core, grants, saves } = this.#dependencies;
    const path = grants.require(folder);
    await saves.run(path, () => core.publish(path, part));
    const document = await this.read(path);
    if (!document) throw new StudioError('invalid-project', translate('episode.gone'));
    return document;
  }

  async save(folder: string, episode: unknown): Promise<true> {
    const { core, grants, saves } = this.#dependencies;
    const path = grants.require(folder);
    await saves.run(path, () => core.save(path, episode));
    return true;
  }

  async #documentOf(folder: string, facts: EpisodeFacts): Promise<EpisodeDocument> {
    const blocks = Object.fromEntries(EPISODE_BLOCKS.map((block) => [block, !facts.missingBlocks.includes(block)])) as EpisodeDocument['blocks'];
    const rendered = await Promise.all(cutsOf(facts).map((cut) => this.#renderedOf(folder, cut)));
    return { folder, parts: facts.parts, blocks, rendered: rendered.flat() };
  }

  async #renderedOf(folder: string, cut: RenderCut): Promise<readonly EpisodeRendered[]> {
    const { video } = await this.#dependencies.core.outputFiles(cut);
    const version = await this.#dependencies.files.modified(folder, video);
    return version === undefined ? [] : [{ cut: nameOf(cut), url: mediaUrlOf(join(folder, video), version) }];
  }
}
