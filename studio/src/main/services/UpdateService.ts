import type { UpdateNotice } from '../../shared/updates.ts';
import type { Release, ReleaseFeed } from '../ports/ReleaseFeed.ts';
import { translate } from '../text.ts';
import { notesOf } from './releaseNotes.ts';
import { StudioError } from './StudioError.ts';
import { isNewer, parseVersion } from './versions.ts';

/** Only these addresses are ever opened (the release page or one of its files). */
const REPOSITORY = 'https://github.com/AndersonGuilherme/gizzycera/';
// The installer of each system, by its stable name in every release (see release.yml). Linux has several kinds of
// package (deb, rpm, AppImage): the release page lets the person pick theirs.
const INSTALLERS: Readonly<Partial<Record<NodeJS.Platform, string>>> = { win32: 'gizzycera-windows-x64-setup.exe', darwin: 'gizzycera-macos-arm64.dmg' };

type Dependencies = Readonly<{ feed: ReleaseFeed; current: string; platform: NodeJS.Platform; open: (url: string) => Promise<void> }>;
type Found = Readonly<{ notice: UpdateNotice; target: string }> | null;

/** At most one question to the feed per run: whether a newer version exists, what changed, and where to get it. */
export class UpdateService {
  readonly #dependencies: Dependencies;
  #found: Promise<Found> | undefined;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  /** The newer version's notice, or null (none, or the feed could not be asked). */
  async check(): Promise<UpdateNotice | null> {
    return (await this.#lookup())?.notice ?? null;
  }

  /** "Baixar atualização": opens this system's installer or the release page, never an address outside the repository. */
  async download(): Promise<void> {
    const found = await this.#lookup();
    if (!found || !found.target.startsWith(REPOSITORY)) throw new StudioError('unavailable', translate('errors.noUpdate'));
    await this.#dependencies.open(found.target);
  }

  #lookup(): Promise<Found> {
    this.#found ??= this.#dependencies.feed.latest().then((release) => this.#foundIn(release), () => null);
    return this.#found;
  }

  #foundIn(release: Release | null): Found {
    if (!release || !isNewer(release.tag, this.#dependencies.current)) return null;
    const installer = INSTALLERS[this.#dependencies.platform];
    const asset = release.assets.find(({ name }) => name === installer);
    const version = parseVersion(release.tag)!.join('.');
    return { notice: { version, notes: notesOf(release.body) }, target: asset?.url ?? release.page };
  }
}
