import { Boxes } from '../../../domain/layout/Boxes.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { gaugeChangesOf } from '../../../domain/series/gaugeChanges.ts';
import { GaugeLayout } from '../../../domain/series/GaugeLayout.ts';
import { GaugeTrack } from '../../../domain/series/GaugeTrack.ts';
import type { PlacedLine } from './CheckRule.ts';

type Known = Readonly<{ track: GaugeTrack; index: ReadonlyMap<string, number> }>;
const known = new WeakMap<Project, Known | undefined>();

// The changes of the whole script, one frame per line (its position): each line asks for the state in force at it.
function knownOf(project: Project): Known | undefined {
  const series = project.series();
  if (series === undefined || series.gauges().length === 0) return undefined;
  const lines = project.script().lines().each();
  const changes = gaugeChangesOf(lines, lines.map((_line, position) => position));
  return { track: GaugeTrack.of({ definitions: series.gauges(), changes }), index: new Map(lines.map((line, position) => [line.id(), position])) };
}

function knownFor(project: Project): Known | undefined {
  if (!known.has(project)) known.set(project, knownOf(project));
  return known.get(project);
}

/**
 * The boxes of the gauges on a line: the tags in force after the line's own `gauges`, and the day card when the line
 * changes a day. Cached per project (a project is not changed once loaded).
 */
export function gaugeBoxesOf({ project, line }: PlacedLine): Boxes {
  const found = knownFor(project);
  const position = found?.index.get(line.id());
  if (found === undefined || position === undefined) return Boxes.empty();
  const states = found.track.at(position);
  const setsDay = states.some(({ definition, changedAt }) => definition.kind === 'day' && changedAt === position);
  return GaugeLayout.for(states, project.aspect(), project.language(), setsDay ? undefined : Infinity).boxes();
}
