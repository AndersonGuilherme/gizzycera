import type { Line } from '../../../domain/script/Line.ts';
import { cameraCuesOf, isMove } from '../../../domain/script/CameraCues.ts';
import type { NamedShot, ShotLine, ShotRun } from '../../../domain/shot/ShotInput.ts';
import type { ShotRequest } from '../../../domain/shot/ShotType.ts';
import type { SegmentJson } from '../../../domain/timeline/VideoProps.ts';
import type { SceneRun } from '../../../domain/video/SceneRuns.ts';

/** The script's lines by id: a segment names its line. */
export type LineIndex = ReadonlyMap<string, Line>;

export const lineIndexOf = (lines: readonly Line[]): LineIndex => new Map(lines.map((line) => [line.id(), line]));

const lineOf = (lines: LineIndex, segment: SegmentJson): Line => lines.get(segment.lineId)!;

/** Where a segment's line ends on the timeline: its words, its hold and the pause after it. */
export const segmentEnd = (segment: SegmentJson): number => segment.start + segment.totalDuration;

const beatShots = (line: Line): boolean => line.beats().some((beat) => beat.shot !== undefined);

/** Whether a line or one of its beats names a shot. */
export const namesAShot = (line: Line): boolean => line.shot() !== undefined || beatShots(line);

/** The line's shot at its start, then each beat's shot at the beat's frame (timeline frames). */
function namedShots(segment: SegmentJson, line: Line): NamedShot[] {
  const own = line.shot();
  const beats = segment.beats.flatMap(({ frame, changes }) =>
    (changes.shot === undefined ? [] : [{ frame: segment.start + frame, request: changes.shot as ShotRequest }]));
  return [...(own ? [{ frame: segment.start, request: own }] : []), ...beats];
}

/** The characters with a body in the line's scene at its start. */
function onStageOf(segment: SegmentJson): string[] {
  const { scene } = segment;
  if (scene.type !== 'scenario') return [];
  return scene.characters.map(({ character }) => character).filter((character) => Object.hasOwn(segment.states, character));
}

// On a silent line no one speaks and nothing is asked: the planner frames no "speaker" (no close-up during an end card).
const NO_SPEAKER = '';
const silent = (line: Line): boolean => line.silence() !== undefined;

const shotLineOf = (segment: SegmentJson, line: Line): ShotLine => ({
  start: segment.start,
  spokenEnd: segment.start + segment.lineDuration,
  end: segmentEnd(segment),
  sceneKey: segment.sceneKey,
  speaker: silent(line) ? NO_SPEAKER : segment.speaker,
  onStage: onStageOf(segment),
  question: !silent(line) && line.text().trim().endsWith('?'),
  named: namedShots(segment, line),
});

/** The lines of a scene run, as the planner reads them. */
export const shotLinesOf = (run: SceneRun, lines: LineIndex): ShotLine[] => run.segments.map((segment) => shotLineOf(segment, lineOf(lines, segment)));

/**
 * A scene run on the timeline, `[its first line's start, its last line's end)`. It is `blocked` (one wide shot, today's
 * camera) when its scene or a beat moves the camera and none of its lines names a shot.
 */
export function shotRunOf(run: SceneRun, lines: LineIndex): ShotRun {
  const own = run.segments.map((segment) => lineOf(lines, segment));
  const moves = cameraCuesOf(own).some(({ camera }) => isMove(camera));
  const [first, last] = [run.segments[0]!, run.segments.at(-1)!];
  return { sceneKey: run.key, from: first.start, to: segmentEnd(last), blocked: moves && !own.some(namesAShot) };
}
