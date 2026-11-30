import type { Block, EpisodeJson, EpisodeMode, LineRange } from '../../../domain/episode/episodeTypes.ts';
import { BLOCKS } from '../../../domain/episode/episodeTypes.ts';
import { splitParts, type PartCandidate } from '../../../domain/episode/splitParts.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import { speechPaceOf } from '../../../domain/idea/speechPace.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import { DEFAULT_LINE_PAUSE } from '../../../domain/timeline/LinePause.ts';
import type { ScriptMaterials } from '../../ports/ScriptMaterials.ts';

type Json = Readonly<Record<string, unknown>>;
type Blocks = Partial<Record<Block, LineRange>>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isRange = (value: unknown): value is LineRange => isObject(value) && typeof value.from === 'string' && typeof value.to === 'string';

/** The long-episode guide when the idea is an episode; `undefined` otherwise (the prompt is then today's). */
export async function episodeGuideOf(materials: ScriptMaterials, idea: Idea, audience?: Audience): Promise<string | undefined> {
  return idea.episode() === undefined ? undefined : materials.episodeGuide(idea.language(), audience);
}

// The lines of the answer's script (not validated yet: whatever is not a line with an id is left out).
function candidatesOf(script: unknown, idea: Idea): PartCandidate[] {
  const lines = isObject(script) && Array.isArray(script.lines) ? script.lines.filter(isObject) : [];
  const pace = speechPaceOf(idea.language());
  return lines.filter((line) => typeof line.id === 'string').map((line) => ({
    id: line.id as string,
    opensScene: line.scene !== undefined,
    seconds: String(line.text ?? '').split(/\s+/).filter(Boolean).length / pace + DEFAULT_LINE_PAUSE,
  }));
}

// The well-formed blocks of the answer (a wrong line id is the loader's to report, so the AI gets it back).
function blocksOf(answer: unknown): Blocks | undefined {
  const given = isObject(answer) && isObject(answer.episode) ? answer.episode : {};
  const blocks = Object.fromEntries(BLOCKS.flatMap((block) => (isRange(given[block]) ? [[block, given[block]]] : [])));
  return Object.keys(blocks).length > 0 ? blocks : undefined;
}

const positionOf = (lines: readonly PartCandidate[], id: string | undefined) => lines.findIndex((line) => line.id === id);

// The lines between the title (else the hook) and the closing: the ones the parts are cut from.
function storyLines(lines: readonly PartCandidate[], blocks: Blocks = {}): readonly PartCandidate[] {
  const { hook, title, closing } = blocks;
  const end = positionOf(lines, closing?.from);
  return lines.slice(positionOf(lines, (title ?? hook)?.to) + 1, end < 0 ? lines.length : end);
}

const draftParts = (ranges: readonly LineRange[]) => ranges.map((range, index) => ({ id: `part-${index + 1}`, ...range, status: 'draft' as const }));

function wholeEpisode(answer: unknown, lines: readonly PartCandidate[]): EpisodeJson {
  const blocks = blocksOf(answer);
  const parts = draftParts(splitParts(storyLines(lines, blocks)));
  return { version: 1, mode: 'whole', ...(blocks ? { blocks } : {}), parts };
}

function followingEpisode(_answer: unknown, lines: readonly PartCandidate[]): EpisodeJson {
  const [first, last] = [lines[0], lines.at(-1)];
  const parts = first && last ? draftParts([{ from: first.id, to: last.id }]) : [];
  return { version: 1, mode: 'following', parts };
}

const EPISODES: Readonly<Record<EpisodeMode, (answer: unknown, lines: readonly PartCandidate[]) => EpisodeJson>> = { whole: wholeEpisode, following: followingEpisode };

/**
 * The `episode.json` of an answer when the idea is a long episode (`undefined` otherwise). Whole: the answer's blocks,
 * and parts of 60 to 90 s cut at scene openings between the title and the closing. Part by part: one draft part over
 * every line, and no blocks yet.
 */
export function episodeOf(answer: unknown, script: unknown, idea: Idea): EpisodeJson | undefined {
  const mode = idea.episode()?.mode;
  if (mode === undefined) return undefined;
  return EPISODES[mode](answer, candidatesOf(script, idea));
}

/** `{ episode }` to spread into the project files, or nothing (a project without an episode gets no new key). */
export const episodeEntry = (episode: EpisodeJson | undefined): Readonly<{ episode?: EpisodeJson }> => (episode ? { episode } : {});
