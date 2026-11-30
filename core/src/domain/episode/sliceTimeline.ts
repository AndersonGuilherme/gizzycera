import type { GaugeJson, GaugeValues } from '../series/GaugeTrack.ts';
import type { ShotJson } from '../shot/ShotType.ts';
import type { SegmentJson, SoundEffectJson } from '../timeline/VideoProps.ts';

/** A stretch of the full timeline, `[from, to)` in its frames; `sceneKey` is the scene run its first frame is in. */
export type Slice = Readonly<{ from: number; to: number; sceneKey: number }>;

const inside = (frame: number, { from, to }: Slice): boolean => frame >= from && frame < to;

/** The part's own segments, untouched but for `start`, which counts from the slice's first frame. */
export function rebaseSegments(segments: readonly SegmentJson[], slice: Slice): SegmentJson[] {
  return segments.map((segment) => ({ ...segment, start: segment.start - slice.from }));
}

export function sliceEffects(effects: readonly SoundEffectJson[], slice: Slice): SoundEffectJson[] {
  return effects.filter(({ frame }) => inside(frame, slice)).map((effect) => ({ ...effect, frame: effect.frame - slice.from }));
}

// The shot of the first run on screen at the slice's first frame (the run's last one from that frame or before), as `ShotTrack` finds it.
function shotOnScreen(shots: readonly ShotJson[], slice: Slice): ShotJson[] {
  const before = shots.filter((shot) => shot.sceneKey === slice.sceneKey && shot.from <= slice.from);
  const last = before.reduce<ShotJson | undefined>((found, shot) => (found === undefined || shot.from >= found.from ? shot : found), undefined);
  return last === undefined ? [] : [{ ...last, from: 0 }];
}

/** The shot on screen at the first frame (moved to 0), then the cuts after it, rebased. */
export function sliceShots(shots: readonly ShotJson[], slice: Slice): ShotJson[] {
  const later = shots.filter(({ from }) => from > slice.from && from < slice.to).map((shot) => ({ ...shot, from: shot.from - slice.from }));
  return [...shotOnScreen(shots, slice), ...later];
}

// Every value set at the frame or before, the latest of each gauge winning (a `null` hide included).
function valuesInForce(changes: GaugeJson['changes'], frame: number): GaugeValues {
  return changes.filter((change) => change.frame <= frame).reduce<GaugeValues>((held, change) => ({ ...held, ...change.values }), {});
}

/** The values in force at the first frame, as a change at 0, then the changes after it, rebased; undefined when nothing is left. */
export function sliceGauges(gauges: GaugeJson, slice: Slice): GaugeJson | undefined {
  const held = valuesInForce(gauges.changes, slice.from);
  const opening = Object.keys(held).length === 0 ? [] : [{ frame: 0, values: held }];
  const later = gauges.changes.filter(({ frame }) => frame > slice.from && frame < slice.to).map((change) => ({ ...change, frame: change.frame - slice.from }));
  const changes = [...opening, ...later];
  return changes.length === 0 ? undefined : { ...gauges, changes };
}
