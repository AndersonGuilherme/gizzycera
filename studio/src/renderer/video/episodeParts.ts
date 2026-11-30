// What the episode panel shows of each part, of the blocks and of a cut: plain views and translation keys, no React.
import type { RenderCut, RenderedFiles } from '../../shared/contract.ts';
import { EPISODE_BLOCKS, type EpisodeBlock, type EpisodeDocument, type EpisodePart, type EpisodeRendered } from '../../shared/episode.ts';
import type { MessageKey } from '../../shared/i18n/translate.ts';
import type { VideoLine } from '../../shared/video.ts';

/**
 * A part's row: its number, its first and last line numbers (a line id the script no longer has, as it is), its rounded
 * seconds, the status chip, the "changed since published" badge, the publish button (none when published and unchanged)
 * and the URL of its rendered video.
 */
export type PartRowView = Readonly<{
  number: number;
  from: number | string;
  to: number | string;
  seconds: number;
  statusKey: MessageKey;
  badgeKey: MessageKey | null;
  publishKey: MessageKey | null;
  url: string | null;
}>;

const BLOCK_KEYS: Readonly<Record<EpisodeBlock, MessageKey>> = { hook: 'episode.block.hook', title: 'episode.block.title', closing: 'episode.block.closing' };
const STATUS_KEYS: Readonly<Record<EpisodePart['status'], MessageKey>> = { draft: 'episode.status.draft', published: 'episode.status.published' };

const numberOf = (lines: readonly VideoLine[], lineId: string) => lines.find((line) => line.lineId === lineId)?.number ?? lineId;

function publishKeyOf({ status, changed }: EpisodePart): MessageKey | null {
  if (status === 'draft') return 'episode.publish';
  return changed ? 'episode.publishAgain' : null;
}

export function partRowOf(part: EpisodePart, lines: readonly VideoLine[], rendered: readonly EpisodeRendered[]): PartRowView {
  return {
    number: part.number,
    from: numberOf(lines, part.from),
    to: numberOf(lines, part.to),
    seconds: Math.round(part.seconds),
    statusKey: STATUS_KEYS[part.status],
    badgeKey: part.status === 'published' && part.changed ? 'episode.changed' : null,
    publishKey: publishKeyOf(part),
    url: rendered.find(({ cut }) => cut === part.number)?.url ?? null,
  };
}

/** The full render: disabled while a block is missing, naming the missing ones (in script order). */
export function fullRenderOf(blocks: EpisodeDocument['blocks']): Readonly<{ disabled: boolean; missing: readonly MessageKey[] }> {
  const missing = EPISODE_BLOCKS.filter((block) => !blocks[block]).map((block) => BLOCK_KEYS[block]);
  return { disabled: missing.length > 0, missing };
}

/** "Gancho ✓ · Abertura ✓ · Fecho —": each block's label and whether the episode has it. */
export function blocksOf(blocks: EpisodeDocument['blocks']): readonly Readonly<{ key: MessageKey; done: boolean }>[] {
  return EPISODE_BLOCKS.map((block) => ({ key: BLOCK_KEYS[block], done: blocks[block] }));
}

/** How a cut is named on the panel and wherever its render shows: "Parte 2 (9:16)", "Episódio completo (16:9)". */
export function cutLabelOf(cut: RenderCut): Readonly<{ key: MessageKey; values: Readonly<Record<string, string | number>> }> {
  return 'part' in cut ? { key: 'episode.cut.part', values: { number: cut.part } } : { key: 'episode.cut.full', values: {} };
}

/** The line of a finished render: up to date when core skipped it (nothing changed), else ready. */
export const doneKeyOf = (files: RenderedFiles): MessageKey => (files.skipped ? 'episode.upToDate' : 'render.done');
