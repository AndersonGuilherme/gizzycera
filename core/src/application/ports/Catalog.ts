/** The kinds of library items the public catalog shows, in the order it lists them. */
export const CATALOG_KINDS = ['character', 'creature', 'animal', 'prop', 'background', 'scene', 'interaction', 'effect', 'sound', 'music'] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];
/** The kinds shown by a thumbnail (the others, a sound and a music track, are heard). */
export type DrawnKind = Exclude<CatalogKind, 'sound' | 'music'>;

export type CatalogNames = Readonly<{ 'pt-BR': string; en: string }>;
export type CatalogTags = Readonly<{ 'pt-BR': readonly string[]; en: readonly string[] }>;

/**
 * What the catalog says about one item: `group` is the era of a character, the body plan of an animal, the group of a
 * prop…; `colors` are its colour slots (`palette`: a background's default colours by slot); `size` a prop's height in
 * people; `motions` what it can do. A sound effect or a music track also says how long it plays (`seconds`), its `moods`,
 * the `audiences` it suits (`general`, `kids`), its `licence` and where it came from (`source`).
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
  seconds?: number;
  moods?: CatalogTags;
  audiences?: readonly string[];
  licence?: string;
  source?: string;
}>;

/** An entry and how its thumbnail is drawn (`look`: plain JSON the thumbnail composition reads). */
export type DrawnItem = CatalogEntry & Readonly<{ look: Readonly<Record<string, unknown>> }>;

/** An entry heard instead of seen: the audio `file` its preview is cut from, and how many `seconds` it keeps (all, when absent). */
export type HeardItem = CatalogEntry & Readonly<{ listen: Readonly<{ file: string; seconds?: number }> }>;

export type CatalogItem = DrawnItem | HeardItem;

/** An entry of `catalog.json`: `thumb` (a thumbnail) or `audio` (a preview), its path relative to the catalog folder. */
export type CatalogIndexEntry = CatalogEntry & Readonly<{ thumb: string } | { audio: string }>;

/** A thumbnail to draw and where it goes (relative to the catalog folder). */
export type ThumbnailJob = Readonly<{ item: DrawnItem; path: string }>;

/** An audio preview to make and where it goes (relative to the catalog folder). */
export type PreviewJob = Readonly<{ item: HeardItem; path: string }>;

/** Every item of the library's registries. */
export interface CatalogSource {
  items(): Promise<readonly CatalogItem[]>;
}

/** Draws the thumbnails into the catalog folder; `onDone` after each one. */
export interface ThumbnailRenderer {
  render(jobs: readonly ThumbnailJob[], folder: string, onDone?: (job: ThumbnailJob) => void): Promise<void>;
}

/** Makes the audio previews in the catalog folder (small mono files a web page plays); `onDone` after each one. */
export interface AudioPreviewer {
  render(jobs: readonly PreviewJob[], folder: string, onDone?: (job: PreviewJob) => void): Promise<void>;
}

/** Writes `catalog.json` and removes the thumbnails and previews no entry points at any more. */
export interface CatalogStore {
  save(folder: string, index: readonly CatalogIndexEntry[]): Promise<void>;
}
