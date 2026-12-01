import type { Project } from '../../domain/project/Project.ts';
import { gaugeChangesOf, type GaugeFrames } from '../../domain/series/gaugeChanges.ts';
import type { GaugeJson } from '../../domain/series/GaugeTrack.ts';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';

// Where each segment's gauges land: the line's own at its start, each beat's at its frame.
const framesOf = ({ start, beats }: SegmentJson): GaugeFrames => ({ start, beats: beats.map(({ frame }) => start + frame) });

/** The gauges of the video props: the series gauges and what each line sets, at the start of its segment, and each beat, at its frame; none (and no key) when there is nothing to show. */
export function gaugesOf(project: Project, timed: Readonly<{ segments: readonly SegmentJson[] }>): Readonly<{ gauges?: GaugeJson }> {
  const series = project.series();
  const definitions = series?.gauges() ?? [];
  if (series === undefined || definitions.length === 0) return {};
  const lines = project.script().lines().each();
  const changes = gaugeChangesOf(lines, timed.segments.map(framesOf));
  return changes.length === 0 ? {} : { gauges: { definitions, changes, look: series.look() } };
}
