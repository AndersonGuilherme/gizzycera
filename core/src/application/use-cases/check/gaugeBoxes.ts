import { Boxes } from '../../../domain/layout/Boxes.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Scene } from '../../../domain/script/Scene.ts';
import { gaugeChangesOf } from '../../../domain/series/gaugeChanges.ts';
import { surroundingsOf } from '../../../domain/series/gaugeSurroundings.ts';
import { GAUGE_TAG_LABEL, GaugeLayout, type GaugeDrawing } from '../../../domain/series/GaugeLayout.ts';

export { GAUGE_TAG_LABEL };
import { GaugeTrack } from '../../../domain/series/GaugeTrack.ts';
import type { PlacedLine } from './CheckRule.ts';

// `scenes`: the scene in force at each line (the declared one, carried on).
type Known = Readonly<{ track: GaugeTrack; index: ReadonlyMap<string, number>; scenes: readonly (Scene | undefined)[] }>;
const known = new WeakMap<Project, Known | undefined>();

function scenesOf(project: Project): (Scene | undefined)[] {
  return project.script().lines().each().reduce<(Scene | undefined)[]>((scenes, line) => [...scenes, line.scene() ?? scenes.at(-1)], []);
}

// The changes of the whole script, one frame per line (its position, its beats' too): each line asks for the state in force after it.
function knownOf(project: Project): Known | undefined {
  const series = project.series();
  if (series === undefined || series.gauges().length === 0) return undefined;
  const lines = project.script().lines().each();
  const changes = gaugeChangesOf(lines, lines.map((line, position) => ({ start: position, beats: line.beats().map(() => position) })));
  const index = new Map(lines.map((line, position) => [line.id(), position]));
  return { track: GaugeTrack.of({ definitions: series.gauges(), changes }), index, scenes: scenesOf(project) };
}

function knownFor(project: Project): Known | undefined {
  if (!known.has(project)) known.set(project, knownOf(project));
  return known.get(project);
}

// The gauges on a line: the tags in force after the line's own `gauges` and its beats', and the day card when the line or a beat changes a day.
function drawingOf({ project, line }: PlacedLine): GaugeDrawing | undefined {
  const found = knownFor(project);
  const position = found?.index.get(line.id());
  if (found === undefined || position === undefined) return undefined;
  const states = found.track.at(position);
  const setsDay = states.some(({ definition, changedAt }) => definition.kind === 'day' && changedAt === position);
  const around = surroundingsOf(found.scenes[position], project.aspect());
  return GaugeLayout.for(states, project.aspect(), { language: project.language(), ...around, ...(setsDay ? {} : { frame: Infinity }) });
}

/** What the gauges of a line take, the card and the tags that follow it: what faces, objects and the shots keep clear of. */
export const gaugeBoxesOf = (placed: PlacedLine): Boxes => drawingOf(placed)?.allBoxes() ?? Boxes.empty();

/** What they take at once (the card, or the tags): what must not overlap the HUD, the caption or each other, nor leave the safe area. */
export const gaugeShownBoxesOf = (placed: PlacedLine): Boxes => drawingOf(placed)?.boxes() ?? Boxes.empty();
