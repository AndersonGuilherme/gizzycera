import type { Line } from '../script/Line.ts';
import { STAGE_CHANGE_FIELDS, type StageChanges } from '../script/StageElements.ts';
import type { BeatJson } from '../timeline/VideoProps.ts';

/** A stage change at a frame: relative to the segment (`SegmentJson.events`) or to the scene run (`StageTrack`). */
export type StageEventJson = Readonly<{ frame: number; changes: StageChanges }>;

const STAGE_FIELDS: ReadonlySet<string> = new Set(STAGE_CHANGE_FIELDS);

// Only the stage fields of a beat: its scene, expression, pose and sound fields stay in the beat.
function stageFieldsOf(beat: BeatJson): StageChanges {
  return Object.fromEntries(Object.entries(beat.changes).filter(([field]) => STAGE_FIELDS.has(field))) as StageChanges;
}

const withChanges = (event: StageEventJson): boolean => Object.keys(event.changes).length > 0;

/** The line's own stage changes at frame 0, then each beat that has stage fields, at its frame. */
export function stageEventsOf(line: Line, beats: readonly BeatJson[]): StageEventJson[] {
  const own = { frame: 0, changes: line.stageChanges() };
  const fromBeats = beats.map((beat) => ({ frame: beat.frame, changes: stageFieldsOf(beat) }));
  return [own, ...fromBeats].filter(withChanges);
}
