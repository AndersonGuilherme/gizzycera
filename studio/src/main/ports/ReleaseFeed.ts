/** One file of a release: its name and where to download it. */
export type ReleaseAsset = Readonly<{ name: string; url: string }>;

/** The latest published release: its tag (`v0.2.0`), its page, its notes (Markdown) and its files. */
export type Release = Readonly<{ tag: string; page: string; body: string; assets: readonly ReleaseAsset[] }>;

/** Where new versions are announced; null when there is none or it cannot be asked (offline, refused): the app stays silent. */
export interface ReleaseFeed {
  latest(): Promise<Release | null>;
}
