import type { Line } from '../script/Line.ts';
import type { GaugeJson } from './GaugeTrack.ts';

/** The changes the lines make to the gauges, each at the frame given for its line (the lines that set none are left out). */
export function gaugeChangesOf(lines: readonly Line[], frames: readonly number[]): GaugeJson['changes'] {
  return lines.flatMap((line, index) => {
    const values = line.gauges();
    return values === undefined ? [] : [{ frame: frames[index]!, values }];
  });
}
