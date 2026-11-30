import type { Project } from '../project/Project.ts';
import type { Line } from '../script/Line.ts';
import { lineSeconds } from '../script/CameraCues.ts';
import { linePauseOf, pauseAfter } from '../timeline/LinePause.ts';

const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

// The silence after each line; inside a cut the line after the last one is not there, so the last pause is a plain one.
function pausesOf(project: Project, lines: readonly Line[]): readonly number[] {
  const linePause = linePauseOf(project.voice().linePause, project.audience());
  return lines.map((line, index) => pauseAfter(line, { linePause, nextOpensScene: lines[index + 1]?.scene() !== undefined }));
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** About how long the lines take before they have voices: the words at the language pace plus the pause after each line. */
export function estimatedPartSeconds(project: Project, lines: readonly Line[]): number {
  const speech = lines.map((line) => lineSeconds(line, project.language()));
  return tenth(sum(speech) + sum(pausesOf(project, lines)));
}

/** How long the lines take with their voices: the recorded durations plus the pause after each line. */
export function measuredPartSeconds(project: Project, lines: readonly Line[], durations: readonly number[]): number {
  return tenth(sum(durations) + sum(pausesOf(project, lines)));
}
