import type { Block, EpisodeJson, EpisodeMode, LineRange } from '../../../domain/episode/episodeTypes.ts';
import { BLOCKS } from '../../../domain/episode/episodeTypes.ts';
import { splitParts, type PartCandidate } from '../../../domain/episode/splitParts.ts';
import type { Idea } from '../../../domain/idea/Idea.ts';
import { speechPaceOf } from '../../../domain/idea/speechPace.ts';
import type { Audience } from '../../../domain/project/Audience.ts';
import type { ProjectVoice } from '../../../domain/project/ProjectVoice.ts';
import { linePauseOf, pauseAfter } from '../../../domain/timeline/LinePause.ts';
import type { ScriptMaterials } from '../../ports/ScriptMaterials.ts';

type Json = Readonly<Record<string, unknown>>;
type Blocks = Partial<Record<Block, LineRange>>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isRange = (value: unknown): value is LineRange => isObject(value) && typeof value.from === 'string' && typeof value.to === 'string';

/** The long-episode guide when the idea is an episode; `undefined` otherwise (the prompt is then today's). */
export async function episodeGuideOf(materials: ScriptMaterials, idea: Idea, audience?: Audience): Promise<string | undefined> {
  return idea.episode() === undefined ? undefined : materials.episodeGuide(idea.language(), audience);
}

/** What the episode of a draft is cut with: the idea, and the voice and audience that set the pause after each line. */
export type EpisodeContext = Readonly<{ idea: Idea; voice?: ProjectVoice; audience?: Audience }>;

type LineJson = Json & Readonly<{ id: string }>;
const isLine = (value: unknown): value is LineJson => isObject(value) && typeof value.id === 'string';
const wordsOf = (line: Json) => String(line.text ?? '').split(/\s+/).filter(Boolean).length;

/**
 * The lines of the answer's script as part candidates (not validated yet: whatever is not a line with an id is left
 * out): the words at the language pace plus the pause after the line, the same pause the check counts.
 */
export function partCandidates(script: unknown, context: EpisodeContext): PartCandidate[] {
  const lines = isObject(script) && Array.isArray(script.lines) ? script.lines.filter(isLine) : [];
  const [pace, linePause] = [speechPaceOf(context.idea.language()), linePauseOf(context.voice?.linePause, context.audience)];
  return lines.map((line, index) => ({
    id: line.id,
    opensScene: line.scene !== undefined,
    seconds: wordsOf(line) / pace + pauseAfter({ text: () => String(line.text ?? '') }, { linePause, nextOpensScene: lines[index + 1]?.scene !== undefined }),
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
export function episodeOf(answer: unknown, script: unknown, context: EpisodeContext): EpisodeJson | undefined {
  const mode = context.idea.episode()?.mode;
  if (mode === undefined) return undefined;
  return EPISODES[mode](answer, partCandidates(script, context));
}

const MISSING_BLOCKS = 'episode: a resposta de um episódio inteiro precisa de "episode" com "hook", "title" e "closing", cada um { "from", "to" } com ids de falas';

/** What keeps the answer of a whole episode from cutting its parts right: a block it left out (the AI gets it back). */
export function episodeProblems(answer: unknown, idea: Idea): string[] {
  if (idea.episode()?.mode !== 'whole') return [];
  const given = isObject(answer) && isObject(answer.episode) ? answer.episode : undefined;
  if (given === undefined) return [MISSING_BLOCKS];
  return BLOCKS.filter((block) => !isRange(given[block])).map((block) => `episode.${block}: obrigatório ({ "from", "to" } com ids de falas)`);
}

/** `{ episode }` to spread into the project files, or nothing (a project without an episode gets no new key). */
export const episodeEntry = (episode: EpisodeJson | undefined): Readonly<{ episode?: EpisodeJson }> => (episode ? { episode } : {});
