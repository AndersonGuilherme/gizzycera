import { DomainError } from '../../domain/DomainError.ts';
import { CATALOG_KINDS, type CatalogEntry, type CatalogIndexEntry, type CatalogItem, type CatalogSource, type CatalogStore, type ThumbnailJob, type ThumbnailRenderer } from '../ports/Catalog.ts';

type Dependencies = Readonly<{ source: CatalogSource; renderer: ThumbnailRenderer; store: CatalogStore }>;

// The eras in time order; any other pair of groups sorts by id.
const ERAS = ['past', 'present', 'future'];
const textOrder = (first: string, second: string) => Number(first > second) - Number(first < second);
const kindOrder = (item: CatalogItem) => CATALOG_KINDS.indexOf(item.kind);
const isEra = (group: string) => ERAS.includes(group);

function groupOrder(first: string, second: string): number {
  if (isEra(first) && isEra(second)) return ERAS.indexOf(first) - ERAS.indexOf(second);
  return textOrder(first, second);
}

function byPlace(first: CatalogItem, second: CatalogItem): number {
  return kindOrder(first) - kindOrder(second) || groupOrder(first.group, second.group) || textOrder(first.id, second.id);
}

/** Where an item's thumbnail goes, relative to the catalog folder. */
export const thumbPathOf = ({ kind, id }: CatalogItem): string => `thumbs/${kind}/${id}.webp`;

function checkUnique(items: readonly CatalogItem[]): void {
  const keys = items.map(({ kind, id }) => `${kind} "${id}"`);
  const repeated = keys.find((key, index) => keys.indexOf(key) !== index);
  if (repeated) throw new DomainError(`o item ${repeated} aparece duas vezes no catálogo`);
}

// The index says what an item is; how its thumbnail is drawn (`look`) stays out of it.
function entryOf({ item, path }: ThumbnailJob): CatalogIndexEntry {
  const entry = Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'look')) as CatalogEntry;
  return { ...entry, thumb: path };
}

/**
 * The public catalog: every item of the registries, in a stable order (kind, group, id; no dates), its thumbnail drawn
 * and the index written, so a run over an unchanged library changes no file.
 */
export class BuildCatalog {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  async run(folder: string, onDone?: (job: ThumbnailJob) => void): Promise<readonly CatalogIndexEntry[]> {
    const items = [...(await this.#dependencies.source.items())].sort(byPlace);
    checkUnique(items);
    const jobs = items.map((item) => ({ item, path: thumbPathOf(item) }));
    await this.#dependencies.renderer.render(jobs, folder, onDone);
    const index = jobs.map(entryOf);
    await this.#dependencies.store.save(folder, index);
    return index;
  }
}
