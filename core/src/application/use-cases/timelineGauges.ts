import type { Project } from '../../domain/project/Project.ts';
import { gaugeChangesOf } from '../../domain/series/gaugeChanges.ts';
import type { GaugeJson } from '../../domain/series/GaugeTrack.ts';
import type { SegmentJson } from '../../domain/timeline/VideoProps.ts';

/** The gauges of the video props: the series gauges and what each line sets, at the start of its segment; none (and no key) when there is nothing to show. */
export function gaugesOf(project: Project, timed: Readonly<{ segments: readonly SegmentJson[] }>): Readonly<{ gauges?: GaugeJson }> {
  const series = project.series();
  const definitions = series?.gauges() ?? [];
  if (series === undefined || definitions.length === 0) return {};
  const lines = project.script().lines().each();
  const changes = gaugeChangesOf(lines, timed.segments.map((segment) => segment.start));
  return changes.length === 0 ? {} : { gauges: { definitions, changes, look: series.look() } };
}
