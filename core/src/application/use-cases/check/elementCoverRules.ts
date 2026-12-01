import { CAPTION_LABEL } from '../../../domain/caption/captionLayouts.ts';
import { Boxes } from '../../../domain/layout/Boxes.ts';
import { framedBox } from '../../../domain/layout/framedBox.ts';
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
import { endFraming, figuresOf } from './coverRules.ts';
import { runTextBoxesOf, type LayoutDependencies } from './layoutRule.ts';
import { estimatedRuns, type EstimatedRun } from './stageTracks.ts';
import { touchCovers, type Covers, type Head } from './touchingPropCover.ts';
import { changesOf } from './stageWalk.ts';

type ElementDependencies = Readonly<{ rigs: RigCatalog; library: SceneLibrary }>;
/** A line of a scene run and the stage as it stands when the line ends. */
export type LineView = Readonly<{ run: EstimatedRun; view: StageView }>;

const changesStage = (line: Line): boolean => line.scene() !== undefined || changesOf(line).length > 0;

// The line's last frame, or later when a move it starts runs past it: the stage is judged where the line leaves it. Never
// past the run's end, nor into the next line that changes the stage (whose events are that line's to judge).
function endFrame(run: EstimatedRun, index: number, frames: StageFrames): number {
  const [start, end] = [run.ends[index - 1] ?? 0, run.ends[index]!];
  const started = frames.moves().filter((move) => move.start >= start && move.start < end);
  const next = run.lines.findIndex((line, later) => later > index && changesStage(line));
  const limit = next === -1 ? run.ends.at(-1)! : run.ends[next - 1]!;
  return Math.min(Math.max(end - 1, ...started.map((move) => move.start + move.frames)), limit - 1);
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
  return changesStage(line) ? lineView(project, line, facts) : undefined;
}

/** Each character of the run's scene where it stands in the view: moved by the stage, turned to where it points. */
export function standingSpots(project: Project, { run, view }: LineView): Spot[] {
  const spots = spotsOr(() => Placement.for(run.base.characters, project.aspect(), run.base.together));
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


// Where the opening camera ends (a zoom without a target) the props and animals grow toward the HUD and the big text; the
// caption is left out there, as the cover rules do for the heads (a close-up always takes the floor under it).
function framedCovers({ project, line }: PlacedLine, elements: readonly ElementBox[], texts: Boxes): string[] {
  const scene = line.scene();
  const framing = scene?.type === 'scenario' ? endFraming(scene) : undefined;
  if (framing === undefined) return [];
  const upper = texts.except(CAPTION_LABEL);
  return elements.flatMap(({ cover }) => upper.overlapping(framedBox(cover, framing, project.aspect())).map((text) => `${text.label} cobre o ${cover.label}`));
}


// The animal extras' heads, judged as the characters' are (a cast animal is already a figure).
const animalHeads = (elements: readonly ElementBox[]): Head[] => elements.flatMap(({ id, head }) => (head ? [{ id, head }] : []));

/**
 * The ids of the figures from back to front as the renderer draws them: by where their feet are, the characters in their
 * order and the animals after them at equal feet. A held prop is drawn right after its holder.
 */
function drawOrder(spots: readonly Spot[], view: StageView): string[] {
  const standing = [...spots.map(({ character, y }) => ({ id: character, feet: y })), ...view.extras.map(({ id, spot }) => ({ id, feet: spot.y }))];
  return standing.sort((first, second) => first.feet - second.feet).map(({ id }) => id);
}

/**
 * The heads an element is drawn over: a front prop or an animal, every other one; a held prop, those drawn before its
 * holder (all of them when the holder is not drawn as a figure) but its holder's own, which `heldPropRule` judges (A4).
 */
function headsUnder(element: ElementBox, heads: readonly Head[], order: readonly string[]): Head[] {
  if (!element.held) return element.front ? heads.filter(({ id }) => id !== element.id) : [];
  const holderAt = order.indexOf(element.holder!);
  const before = (id: string) => holderAt === -1 || (order.indexOf(id) !== -1 && order.indexOf(id) < holderAt);
  return heads.filter(({ id }) => id !== element.holder && before(id));
}

function coveredHeads(elements: readonly ElementBox[], heads: readonly Head[], drawn: Readonly<{ order: readonly string[]; covers: Covers }>): string[] {
  return elements.flatMap((element) => headsUnder(element, heads, drawn.order).filter((head) => drawn.covers(element, head)).map(({ id }) => `${element.cover.label} cobre a cabeça de ${id}`));
}

/**
 * W2 for the stage: no caption, HUD or big text over a prop or an animal, and no front or held prop or animal over a
 * character's or an animal's head drawn before it (each measured by its `cover`: an animal as it is drawn), where a line that opens a scene or changes the stage leaves it.
 * Behind props never cover faces. A prop touching by its tip may cover the touched one's nose and mouth, not its eyes.
 */
export function elementCoverRule(dependencies: LayoutDependencies & ElementDependencies): LineRule {
  return (placed) => {
    const { project, line } = placed;
    const measured = changedView(project, line, dependencies);
    if (measured === undefined) return [];
    const elements = ElementBoxes.of(measured.view, dependencies.library, animalStances(dependencies.rigs));
    const texts = textsOr(dependencies, placed, measured.run.lines[0]!);
    const covered = elements.flatMap(({ cover }) => texts.overlapping(cover).map((text) => `${text.label} cobre o ${cover.label}`));
    const spots = standingSpots(project, measured);
    const heads: Head[] = [...figuresOf(project, spots, dependencies.rigs), ...animalHeads(elements)];
    const drawn = { order: drawOrder(spots, measured.view), covers: touchCovers({ project, measured, facts: dependencies }) };
    return [...new Set([...covered, ...framedCovers(placed, elements, texts), ...coveredHeads(elements, heads, drawn)])];
  };
}

/** Whether a drawing crosses the top or the bottom of a frame `height` px tall (anything cut off is clipped). */
export const leavesFrame = (drawing: Readonly<{ y: number; height: number }>, height: number): boolean => drawing.y < 0 || drawing.y + drawing.height > height;

/** A prop or an animal crossing the top or the bottom of the frame where the line leaves it (the sides are the way in and out); a held prop is also judged at each pose of its holder, in `heldPropRule`. */
export function elementFrameRule(dependencies: ElementDependencies): LineRule {
  return ({ project, line }) => {
    const measured = changedView(project, line, dependencies);
    if (measured === undefined) return [];
    const height = project.aspect().height();
    const elements = ElementBoxes.of(measured.view, dependencies.library, animalStances(dependencies.rigs));
    const outside = elements.filter(({ drawing }) => leavesFrame(drawing, height));
    return [...new Set(outside.map(({ drawing }) => `${drawing.label} sai do quadro: mude a posição ou diminua a escala`))];
  };
}
