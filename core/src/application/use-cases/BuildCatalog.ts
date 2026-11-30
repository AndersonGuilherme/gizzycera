import { DomainError } from '../../domain/DomainError.ts';
import type { AudioPreviewer, CatalogEntry, CatalogIndexEntry, CatalogItem, CatalogSource, CatalogStore, DrawnItem, HeardItem, ThumbnailRenderer } from '../ports/Catalog.ts';
import { CATALOG_KINDS } from '../ports/Catalog.ts';

type Dependencies = Readonly<{ source: CatalogSource; renderer: ThumbnailRenderer; previewer: AudioPreviewer; store: CatalogStore }>;
type Done = (path: string) => void;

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

/** Where a sound's or a track's preview goes, relative to the catalog folder. */
export const audioPathOf = ({ id }: CatalogItem): string => `audio/${id}.mp3`;

const isHeard = (item: CatalogItem): item is HeardItem => 'listen' in item;
const isDrawn = (item: CatalogItem): item is DrawnItem => !isHeard(item);

const repeatedIn = (keys: readonly string[]) => keys.find((key, index) => keys.indexOf(key) !== index);

function checkUnique(items: readonly CatalogItem[]): void {
  const repeated = repeatedIn(items.map(({ kind, id }) => `${kind} "${id}"`));
  if (repeated) throw new DomainError(`o item ${repeated} aparece duas vezes no catálogo`);
  const shared = repeatedIn(items.filter(isHeard).map(audioPathOf));
  if (shared) throw new DomainError(`dois itens do catálogo teriam a mesma prévia ${shared}: dê outro id a um deles`);
}

// The index says what an item is; how its thumbnail is drawn (`look`) or its preview cut (`listen`) stays out of it.
function entryOf(item: CatalogItem): CatalogIndexEntry {
  const entry = Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'look' && key !== 'listen')) as CatalogEntry;
  if (isHeard(item)) return { ...entry, audio: audioPathOf(item) };
  return { ...entry, thumb: thumbPathOf(item) };
}

/**
 * The public catalog: every item of the registries, in a stable order (kind, group, id; no dates), its thumbnail drawn
 * (or, for a sound or a track, its audio preview made) and the index written, so a run over an unchanged library
 * changes no file.
 */
export class BuildCatalog {
  readonly #dependencies: Dependencies;

  constructor(dependencies: Dependencies) {
    this.#dependencies = dependencies;
  }

  /** `onDone` gets the path of each thumbnail and preview made. */
  async run(folder: string, onDone?: Done): Promise<readonly CatalogIndexEntry[]> {
    const items = [...(await this.#dependencies.source.items())].sort(byPlace);
    checkUnique(items);
    const done = (job: { path: string }) => onDone?.(job.path);
    await this.#dependencies.renderer.render(items.filter(isDrawn).map((item) => ({ item, path: thumbPathOf(item) })), folder, done);
    await this.#dependencies.previewer.render(items.filter(isHeard).map((item) => ({ item, path: audioPathOf(item) })), folder, done);
    const index = items.map(entryOf);
    await this.#dependencies.store.save(folder, index);
    return index;
  }
}
