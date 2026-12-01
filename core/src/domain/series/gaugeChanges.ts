import type { Line } from '../script/Line.ts';
import type { GaugeJson, GaugeValues } from './GaugeTrack.ts';

type Change = GaugeJson['changes'][number];
/** Where a line's gauges land: its own at `start`, the k-th beat's at `beats[k]` (timeline frames, in the beats' order). */
export type GaugeFrames = Readonly<{ start: number; beats: readonly number[] }>;

/** The gauges a line sets: its own first, then each beat's that sets any, with the beat's position (from 1). */
export function gaugeValuesOf(line: Line): Readonly<{ beat?: number; values: GaugeValues }>[] {
  const own = line.gauges();
  const beats = line.beats().flatMap((beat, order) => (beat.gauges === undefined ? [] : [{ beat: order + 1, values: beat.gauges }]));
  return [...(own === undefined ? [] : [{ values: own }]), ...beats];
}

const changesOf = (line: Line, frames: GaugeFrames): Change[] =>
  gaugeValuesOf(line).map(({ beat, values }) => ({ frame: beat === undefined ? frames.start : frames.beats[beat - 1] ?? frames.start, values }));

/**
 * The changes the lines and their beats make to the gauges, in timeline order (the lines that set none are left out).
 * The sort is stable: within one frame the line's own values come first and the later beat wins.
 */
export function gaugeChangesOf(lines: readonly Line[], frames: readonly GaugeFrames[]): GaugeJson['changes'] {
  return lines.flatMap((line, index) => changesOf(line, frames[index]!)).sort((first, second) => first.frame - second.frame);
}
