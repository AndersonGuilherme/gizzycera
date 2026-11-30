export const EPISODE_MODES = ['whole', 'following'] as const;
export type EpisodeMode = (typeof EPISODE_MODES)[number];

export const PART_STATUSES = ['draft', 'published'] as const;
export type PartStatus = (typeof PART_STATUSES)[number];

export const BLOCKS = ['hook', 'title', 'closing'] as const;
export type Block = (typeof BLOCKS)[number];

/** Line ids, inclusive. */
export type LineRange = Readonly<{ from: string; to: string }>;

/** ISO time and the two fingerprints (lines, voices) the part had when it was published. */
export type Published = Readonly<{ at: string; lines: string; voices: string }>;

export type PartJson = Readonly<{ id: string; from: string; to: string; status: PartStatus; published?: Published }>;

/** The most characters the running summary of the story holds. */
export const SUMMARY_LIMIT = 1200;

export type EpisodeJson = Readonly<{
  version: 1;
  mode?: EpisodeMode;
  blocks?: Partial<Record<Block, LineRange>>;
  parts: readonly PartJson[];
  summary?: Readonly<{ text: string; through: string }>;
}>;
