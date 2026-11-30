import type { Line } from '../script/Line.ts';
import type { Project } from '../project/Project.ts';
import { stableHash } from './stableHash.ts';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== 'object') return value;
  const entries = Object.entries(value).filter(([, item]) => item !== undefined);
  return Object.fromEntries(entries.sort(([left], [right]) => (left < right ? -1 : 1)).map(([key, item]) => [key, canonical(item)]));
}

// `gauges` arrives with the gauges task: until then a line has none.
const gaugesOf = (line: Line) => (line as unknown as { gauges?: () => unknown }).gauges?.();

function lineFacts(line: Line) {
  return {
    id: line.id(), speaker: line.speaker().text(), chapter: line.chapter().number(), text: line.text(),
    pronunciation: line.markedPronunciation(), pose: line.pose(), expression: line.expression(), look: line.look(),
    reaction: line.reaction(), scene: line.scene(), beats: line.beats(), holdAfter: line.holdAfter(), reading: line.reading(),
    sfx: line.sfx(), music: line.music(), shot: line.shot(), gauges: gaugesOf(line), stage: line.stageChanges(),
  };
}

/** What shows on screen for these lines (and the pacing and motion that drive the automatic shots), as a hash. */
export function linesFingerprint(project: Project, lines: readonly Line[]): string {
  const facts = { lines: lines.map(lineFacts), pacing: project.pacing(), motion: project.motion() };
  return stableHash(JSON.stringify(canonical(facts)));
}

/** What the voice says for these lines: the audio hash of each one (`-` while a line has no voice yet). */
export function voicesFingerprint(hashes: readonly (string | undefined)[]): string {
  return stableHash(hashes.map((hash) => hash ?? '-').join('|'));
}
