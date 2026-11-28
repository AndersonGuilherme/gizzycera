/** The kinds of library items the public catalog shows, in the order it lists them. */
export const CATALOG_KINDS = ['character', 'creature', 'animal', 'prop', 'background', 'scene', 'effect'] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];

export type CatalogNames = Readonly<{ 'pt-BR': string; en: string }>;
export type CatalogTags = Readonly<{ 'pt-BR': readonly string[]; en: readonly string[] }>;

/**
 * What the catalog says about one item: `group` is the era of a character, the body plan of an animal, the group of a
 * prop…; `colors` are its colour slots (`palette`: a background's default colours by slot); `size` a prop's height in
 * people; `motions` what it can do.
 */
export type CatalogEntry = Readonly<{
  kind: CatalogKind;
  id: string;
  names: CatalogNames;
  group: string;
  groupNames: CatalogNames;
  tags: CatalogTags;
  motions?: readonly string[];
  colors: readonly string[];
  palette?: Readonly<Record<string, string>>;
  size?: number;
}>;

/** An entry and how its thumbnail is drawn (`look`: plain JSON the thumbnail composition reads). */
export type CatalogItem = CatalogEntry & Readonly<{ look: Readonly<Record<string, unknown>> }>;

/** An entry of `catalog.json`: `thumb` is the thumbnail's path relative to the catalog folder. */
export type CatalogIndexEntry = CatalogEntry & Readonly<{ thumb: string }>;

/** A thumbnail to draw and where it goes (relative to the catalog folder). */
export type ThumbnailJob = Readonly<{ item: CatalogItem; path: string }>;

/** Every item of the library's registries. */
export interface CatalogSource {
  items(): Promise<readonly CatalogItem[]>;
}

/** Draws the thumbnails into the catalog folder; `onDone` after each one. */
export interface ThumbnailRenderer {
  render(jobs: readonly ThumbnailJob[], folder: string, onDone?: (job: ThumbnailJob) => void): Promise<void>;
}

/** Writes `catalog.json` and removes the thumbnails no entry points at any more. */
export interface CatalogStore {
  save(folder: string, index: readonly CatalogIndexEntry[]): Promise<void>;
}
