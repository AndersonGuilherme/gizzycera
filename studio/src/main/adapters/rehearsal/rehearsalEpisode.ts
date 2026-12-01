// The rehearsal answers of the two episode kinds: the next part (it opens a scene, as every part must) and the blocks
// (the hook opening a scene, the title card, the closing). Short and valid for the script they are given.
import type { ScriptJson } from '../../../shared/script.ts';

type Line = Readonly<Record<string, unknown>>;
export type EpisodeTexts = Readonly<{ part: readonly [string, string]; summary: string; hook: string; question: string; closing: string }>;

const hasScene = (line: Line) => typeof line.scene === 'object' && line.scene !== null;
const isTitleCard = (line: Line) => (line.scene as Line | undefined)?.type === 'series-title';

// The scene the story is in now: the last one opened (never the title card), else the first line's.
function lastScene(script: ScriptJson): Line {
  const lines = script.lines as readonly Line[];
  return [...lines].reverse().find((line) => hasScene(line) && !isTitleCard(line)) ?? lines[0] ?? {};
}

/** The next part's two lines: the first opens the scene the story is in, with the speaker who opened it. */
export function partLines(script: ScriptJson, texts: EpisodeTexts): Line[] {
  const opening = lastScene(script);
  const base = { chapter: script.lines.at(-1)?.chapter ?? 1, speaker: opening.speaker };
  return [{ ...base, scene: opening.scene, text: texts.part[0] }, { ...base, text: texts.part[1] }];
}

/** The hook (opening the first line's scene), the title card saying the episode's question, and the closing. */
export function blockLines(script: ScriptJson, texts: EpisodeTexts): Line[] {
  const first = (script.lines[0] ?? {}) as Line;
  const base = { chapter: first.chapter ?? 1, speaker: first.speaker };
  const card = { type: 'series-title', question: texts.question };
  const closing = { chapter: script.lines.at(-1)?.chapter ?? 1, speaker: first.speaker, text: texts.closing };
  return [{ ...base, scene: first.scene, text: texts.hook }, { ...base, scene: card, text: texts.question }, closing];
}

/** The answer's shape: a part's lines and the story so far; the blocks by name. */
export const partAnswer = (lines: readonly Line[], texts: EpisodeTexts) => ({ lines, summary: texts.summary });
export const blocksAnswer = (lines: readonly Line[]) => ({ hook: [lines[0]], title: lines[1], closing: [lines[2]] });
