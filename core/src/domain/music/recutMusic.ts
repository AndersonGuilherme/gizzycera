import type { MusicCueJson } from './MusicPlan.ts';
import type { MusicChange, SpeechSpan } from './MusicSettings.ts';

/** A part seen from the music: `from`/`to` in the full timeline's frames; `cutEnd` where the cut's bed stops, in the cut's own frames (its timeline plus the call card). */
export type RecutRange = Readonly<{ from: number; to: number; cutEnd: number }>;

/**
 * Where a part cut gets its bed from: the cues for that range, ducked under the cut's speech (in the cut's frames).
 * The application builds it from the project's music settings (track, audience base level, volume), as for the full render.
 */
export type PartMusic = (range: RecutRange, speech: readonly SpeechSpan[]) => MusicCueJson[] | undefined;

// The last change at the frame or before (of two on one frame, the later in the list), as the full render plays it.
function inForce(changes: readonly MusicChange[], frame: number): MusicChange[] {
  const before = changes.map((change, index) => ({ change, index })).filter(({ change }) => change.frame <= frame);
  const last = before.sort((one, other) => one.change.frame - other.change.frame || one.index - other.index).at(-1);
  return last === undefined ? [] : [{ ...last.change, frame: 0 }];
}

/**
 * The music changes of the full timeline seen from a part: the one in force at its start, moved to the cut's frame 0,
 * then those inside the part, rebased. A change at the part's end belongs to the next part.
 */
export function recutChanges(changes: readonly MusicChange[], range: RecutRange): MusicChange[] {
  const inside = changes.filter(({ frame }) => frame > range.from && frame < range.to).map((change) => ({ ...change, frame: change.frame - range.from }));
  return [...inForce(changes, range.from), ...inside];
}
