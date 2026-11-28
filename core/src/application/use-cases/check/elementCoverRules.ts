import { Boxes } from '../../../domain/layout/Boxes.ts';
import type { Figure } from '../../../domain/layout/CharacterCover.ts';
import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import type { Line } from '../../../domain/script/Line.ts';
import { ElementBoxes, type ElementBox } from '../../../domain/stage/ElementBoxes.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { StageView } from '../../../domain/stage/StageView.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { SceneLibrary } from '../../ports/SceneLibrary.ts';
import { spotsOr } from './characterRules.ts';
import { animalStances, plannedRun, type StageFacts } from './checkAnchors.ts';
import type { LineRule, PlacedLine } from './CheckRule.ts';
import { figuresOf } from './coverRules.ts';
import { runTextBoxesOf, type LayoutDependencies } from './layoutRule.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';
import { changesOf } from './stageWalk.ts';

type ElementDependencies = Readonly<{ rigs: RigCatalog; library: SceneLibrary }>;
/** A line of a scene run and the stage as it stands when the line ends. */
export type LineView = Readonly<{ run: EstimatedRun; view: StageView }>;

// The line's last frame, or later when a move it starts runs past it: the stage is judged where the line leaves it.
function endFrame(run: EstimatedRun, index: number, frames: StageFrames): number {
  const [start, end] = [run.ends[index - 1] ?? 0, run.ends[index]!];
  const started = frames.moves().filter((move) => move.start >= start && move.start < end);
  return Math.max(end - 1, ...started.map((move) => move.start + move.frames));
}

/** The stage at the end of `line` (`undefined`: the line is not on a scenario). */
export function lineView(project: Project, line: Line, facts: StageFacts): LineView | undefined {
  const run = estimatedRuns(project).find(({ lines }) => lines.includes(line));
  if (run === undefined) return undefined;
  const frames = plannedRun(project, run, facts);
  return { run, view: frames.at(endFrame(run, run.lines.indexOf(line), frames)) };
}

// The stage changes only where a scene opens or a line changes it: the other lines would repeat the same warnings.
function changedView(project: Project, line: Line, facts: StageFacts): LineView | undefined {
  const opens = line.scene() !== undefined;
  return opens || changesOf(line).length > 0 ? lineView(project, line, facts) : undefined;
}

/** Each character of the run's scene where it stands in the view: moved by the stage, turned to where it points. */
export function standingSpots(project: Project, { run, view }: LineView): Spot[] {
  const spots = spotsOr(() => Placement.for(run.base.characters, project.aspect()));
  return spots.map((spot) => {
    const shift = view.shifts.find(({ character }) => character === spot.character);
    const pointing = view.pointing.find(({ character }) => character === spot.character);
    return { ...spot, ...(shift?.feet ?? {}), side: pointing?.side ?? spot.side };
  });
}

// A layout the domain refuses (too many characters) is already a layout error of the line: here it covers nothing.
function textsOr(dependencies: LayoutDependencies, placed: PlacedLine, opening: Line): Boxes {
  try {
    return runTextBoxesOf(dependencies, placed, opening);
  } catch {
    return Boxes.empty();
  }
}

function coveredHeads(elements: readonly ElementBox[], figures: readonly Figure[]): string[] {
  const covering = elements.filter(({ front, held }) => front && !held);
  return covering.flatMap(({ box }) => figures.filter(({ head }) => head.overlaps(box)).map(({ id }) => `${box.label} cobre a cabeça de ${id}`));
}

/**
 * W2 for the stage: no caption, HUD or big text over a prop or an animal, and no front prop (not held) or animal over a
 * character's head, where a line that opens a scene or changes the stage leaves it. Behind props never cover faces.
 */
export function elementCoverRule(dependencies: LayoutDependencies & ElementDependencies): LineRule {
  return (placed) => {
    const { project, line } = placed;
    const measured = changedView(project, line, dependencies);
    if (measured === undefined) return [];
    const elements = ElementBoxes.of(measured.view, dependencies.library, animalStances(dependencies.rigs));
    const texts = textsOr(dependencies, placed, measured.run.lines[0]!);
    const covered = elements.flatMap(({ box }) => texts.overlapping(box).map((text) => `${text.label} cobre o ${box.label}`));
    const figures = figuresOf(project, standingSpots(project, measured), dependencies.rigs);
    return [...new Set([...covered, ...coveredHeads(elements, figures)])];
  };
}

/** A prop or an animal crossing the top or the bottom of the frame where the line leaves it (the sides are the way in and out). */
export function elementFrameRule(dependencies: ElementDependencies): LineRule {
  return ({ project, line }) => {
    const measured = changedView(project, line, dependencies);
    if (measured === undefined) return [];
    const height = project.aspect().height();
    const elements = ElementBoxes.of(measured.view, dependencies.library, animalStances(dependencies.rigs));
    const outside = elements.filter(({ box }) => box.y < 0 || box.y + box.height > height);
    return [...new Set(outside.map(({ box }) => `${box.label} sai do quadro`))];
  };
}
