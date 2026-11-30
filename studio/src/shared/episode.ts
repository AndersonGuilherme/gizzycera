// A long video in parts (episode.json): each part a 9:16 cut for the short-video apps, the full episode one 16:9 video.
import type { Aspect, RenderCut } from './contract.ts';

/** The blocks around the parts (core's BLOCKS), in script order: the hook and the title before them, the closing after. */
export const EPISODE_BLOCKS = ['hook', 'title', 'closing'] as const;
export type EpisodeBlock = (typeof EPISODE_BLOCKS)[number];

/**
 * One part as core's episode status sees it (core's PartView, plain JSON): its number (from 1), its first and last line
 * ids, how many lines and seconds (`measured` when every line has a voice), whether it is published, and whether its
 * lines or voices changed since.
 */
export type EpisodePart = Readonly<{
  number: number; id: string; from: string; to: string; lines: number; seconds: number; measured: boolean; status: 'draft' | 'published'; changed: boolean;
}>;

/** A rendered cut of the episode (a part's number, or `full`) and the URL the window plays it from (gizzy-media). */
export type EpisodeRendered = Readonly<{ cut: 'full' | number; url: string }>;

export type EpisodeDocument = Readonly<{
  folder: string;
  parts: readonly EpisodePart[];
  /** Which blocks the episode has: the full render needs all three. */
  blocks: Readonly<Record<EpisodeBlock, boolean>>;
  rendered: readonly EpisodeRendered[];
}>;

/** The aspect each cut renders in: a part is a short (9:16), the full episode the YouTube video (16:9). */
export const cutAspect = (cut: RenderCut): Aspect => ('part' in cut ? '9:16' : '16:9');

type Channel<Request, Response> = Readonly<{ request: Request; response: Response }>;
type FolderRequest = Readonly<{ folder: string }>;

export type EpisodeChannels = Readonly<{
  /** The episode of the project: its parts, blocks and rendered cuts; null when the project has no episode.json. */
  'episode.read': Channel<FolderRequest, EpisodeDocument | null>;
  /** Marks part N published (its lines and voices remembered, so a later change shows): the episode again. */
  'episode.publish': Channel<FolderRequest & Readonly<{ part: number }>, EpisodeDocument>;
  /** Writes episode.json after core's schema and its parts against the saved script; refused with core's message. */
  'episode.save': Channel<FolderRequest & Readonly<{ episode: unknown }>, true>;
}>;
