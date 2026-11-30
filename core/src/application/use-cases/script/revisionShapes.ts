import type { EpisodeJson } from '../../../domain/episode/episodeTypes.ts';
import type { ScriptRevision } from '../../../domain/idea/ScriptRevision.ts';

export type Fields = Readonly<Record<string, unknown>>;
/** A line of script.json as JSON: its id, and every other field as it is. */
export type ScriptLine = Fields & Readonly<{ id: string }>;
/** A script.json as JSON, with the fields a revision needs. */
export type ScriptShape = Readonly<{ chapters: readonly unknown[]; lines: readonly ScriptLine[] }>;
/** What a revision changes: the script, and the episode of a long episode (`episode.json`) when it has one. */
export type RevisionContext = Readonly<{ script: ScriptShape; episode?: EpisodeJson }>;
/**
 * The script after the AI's answer (and the episode, for the kinds that change it), or the problems that kept it from
 * being one (sent back to the AI).
 */
export type Revised = Readonly<{ script?: ScriptShape; episode?: EpisodeJson; problems: readonly string[] }>;

/** The AI's answer: its fields, and its `lines` (empty for an answer that has none). */
export type Answer = Readonly<{ fields: Fields; lines: readonly Fields[] }>;
export type Merge = (answer: Answer, revision: ScriptRevision, context: RevisionContext) => Revised;

/**
 * Text that is data for the prompt (the audience's suggestions, the running summary, earlier lines), with "<" escaped:
 * it can neither close the block it is in nor open another.
 */
export const escaped = (text: string) => text.replace(/</g, '&lt;');
/** JSON for the prompt with "<" written as \u003c: the same JSON, and no tag inside it. */
export const dataJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

export const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

// Numbered ids ("01", "02"...) go on counting with the same width, as the editor's "+ Fala" does.
export function freshIds(current: ScriptShape, count: number): string[] {
  const numbers = current.lines.map(({ id }) => id).filter((id) => /^\d+$/.test(id));
  const width = Math.max(2, ...numbers.map((id) => id.length));
  const last = Math.max(0, ...numbers.map(Number));
  return Array.from({ length: count }, (_value, index) => String(last + index + 1).padStart(width, '0'));
}
