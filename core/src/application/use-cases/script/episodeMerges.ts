import { DomainError } from '../../../domain/DomainError.ts';
import { Episode } from '../../../domain/episode/Episode.ts';
import { BLOCKS, SUMMARY_LIMIT, type Block, type EpisodeJson, type LineRange } from '../../../domain/episode/episodeTypes.ts';
import type { RevisionKind } from '../../../domain/idea/ScriptRevision.ts';
import { NO_EPISODE_JSON } from './episodeContext.ts';
import { freshIds, isObject, type Answer, type Fields, type Merge, type ScriptLine } from './revisionShapes.ts';

/** The kinds whose answer has no "lines" of its own. */
export const LINELESS_KINDS: readonly RevisionKind[] = ['blocks'];

// ReviseScript refuses a part or the blocks without an episode before any call; a merge never makes one up.
function episodeOf(episode: EpisodeJson | undefined): EpisodeJson {
  if (episode === undefined) throw new DomainError(NO_EPISODE_JSON);
  return episode;
}
const SUMMARY_PROBLEM = `"summary" precisa de um texto de até ${SUMMARY_LIMIT} caracteres`;

const idsOf = (lines: readonly ScriptLine[]) => lines.map(({ id }) => id);
const rangeOf = (ids: readonly string[]): LineRange => ({ from: ids[0]!, to: ids.at(-1)! });
const withIds = (lines: readonly Fields[], ids: readonly string[]): ScriptLine[] => lines.map((line, index) => ({ ...line, id: ids[index]! }));

function summaryOf(fields: Fields): string | undefined {
  const summary = typeof fields.summary === 'string' ? fields.summary.trim() : '';
  return summary.length > 0 && summary.length <= SUMMARY_LIMIT ? summary : undefined;
}

function partProblems({ fields, lines }: Answer): string[] {
  if (lines.length === 0) return ['a resposta precisa de ao menos uma fala nova em "lines"'];
  const sceneless = lines[0]!.scene === undefined ? ['a primeira fala da parte precisa de "scene"'] : [];
  return [...sceneless, ...(summaryOf(fields) === undefined ? [SUMMARY_PROBLEM] : [])];
}

// Where new lines go in: before the closing, when the episode has one; at the end otherwise.
function inserted(lines: readonly ScriptLine[], added: readonly ScriptLine[], before: string | undefined): ScriptLine[] {
  const found = lines.findIndex(({ id }) => id === before);
  const at = found < 0 ? lines.length : found;
  return [...lines.slice(0, at), ...added, ...lines.slice(at)];
}

/** The next part: its lines after the last part (fresh ids), a new draft part over them, and the story so far. */
const part: Merge = (answer, _revision, context) => {
  const [{ script }, episode, problems] = [context, episodeOf(context.episode), partProblems(answer)];
  if (problems.length > 0) return { problems };
  const ids = freshIds(script, answer.lines.length);
  const lines = inserted(script.lines, withIds(answer.lines, ids), episode.blocks?.closing?.from);
  const next = Episode.of(episode, idsOf(lines)).withPart(rangeOf(ids));
  const summary = { text: summaryOf(answer.fields)!, through: next.parts().at(-1)!.id };
  return { script: { ...script, lines }, episode: next.withSummary(summary).toJson(), problems: [] };
};

type BlockLines = Readonly<{ hook: readonly Fields[]; title: Fields; closing: readonly Fields[] }>;
type Placement = Readonly<{ ids: readonly string[]; firstPart?: string }>;

const isLines = (value: unknown): value is readonly Fields[] => Array.isArray(value) && value.length > 0 && value.every(isObject);
const BLOCK_SHAPES: Readonly<Record<Block, (value: unknown) => boolean>> = { hook: isLines, title: isObject, closing: isLines };
const BLOCK_PROBLEMS: Readonly<Record<Block, string>> = {
  hook: '"hook" precisa de uma lista de falas',
  title: '"title" precisa de uma fala (um objeto)',
  closing: '"closing" precisa de uma lista de falas',
};

const blockProblems = (fields: Fields): string[] => BLOCKS.filter((block) => !BLOCK_SHAPES[block](fields[block])).map((block) => BLOCK_PROBLEMS[block]);

// The hook and the title go before the first part (at the start without parts), the closing after the last line.
function placedBlocks(answer: BlockLines, kept: readonly ScriptLine[], placement: Placement): ScriptLine[] {
  const opening = withIds([...answer.hook, answer.title], placement.ids);
  const closing = withIds(answer.closing, placement.ids.slice(opening.length));
  const first = kept.findIndex(({ id }) => id === placement.firstPart);
  const at = Math.max(0, first);
  return [...kept.slice(0, at), ...opening, ...kept.slice(at), ...closing];
}

function blockRanges(answer: BlockLines, ids: readonly string[]): EpisodeJson['blocks'] {
  const titleId = ids[answer.hook.length]!;
  return { hook: rangeOf(ids.slice(0, answer.hook.length)), title: { from: titleId, to: titleId }, closing: rangeOf(ids.slice(answer.hook.length + 1)) };
}

/** The hook, the title card and the closing, with fresh ids; blocks written before are replaced, their lines removed. */
const blocks: Merge = ({ fields }, _revision, context) => {
  const [{ script }, episode, problems] = [context, episodeOf(context.episode), blockProblems(fields)];
  if (problems.length > 0) return { problems };
  const answer = fields as BlockLines;
  const ids = freshIds(script, answer.hook.length + 1 + answer.closing.length);
  const before = Episode.of(episode, idsOf(script.lines));
  const kept = script.lines.filter(({ id }) => before.blockOf(id) === undefined);
  const lines = placedBlocks(answer, kept, { ids, firstPart: episode.parts[0]?.from });
  const next = Episode.of({ ...episode, blocks: undefined }, idsOf(lines)).withBlocks(blockRanges(answer, ids));
  return { script: { ...script, lines }, episode: next.toJson(), problems: [] };
};

/** The merges of the two episode kinds (see `revisionMerge`). */
export const EPISODE_MERGES: Readonly<Record<'part' | 'blocks', Merge>> = { part, blocks };
