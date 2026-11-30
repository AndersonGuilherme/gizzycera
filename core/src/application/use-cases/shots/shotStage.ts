import type { Project } from '../../../domain/project/Project.ts';
import { Placement, type Spot } from '../../../domain/scenario/Placement.ts';
import type { ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
import { Box } from '../../../domain/layout/Box.ts';
import type { Figure } from '../../../domain/layout/CharacterCover.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { ShotFocus } from '../../../domain/shot/ShotInput.ts';
import { ElementBoxes } from '../../../domain/stage/ElementBoxes.ts';
import { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { ContactWindow } from '../../../domain/stage/contactWindows.ts';
import { propIdOf } from '../../../domain/stage/elementList.ts';
import type { StageChanges } from '../../../domain/script/StageElements.ts';
import type { SceneRun } from '../../../domain/video/SceneRuns.ts';
import type { VideoClock } from '../../../domain/video/VideoClock.ts';
import { spotsOr } from '../check/characterRules.ts';
import { animalStances, stageContextOf, type StageFacts } from '../check/checkAnchors.ts';
import { figuresOf } from '../check/coverRules.ts';
import { segmentEnd } from './shotLines.ts';

/**
 * A scenario run's stage, planned once (`StageFrames`, as the renderer plans it, with the check's anchors): `from` and `to`
 * are its timeline span, `toRun` turns a timeline frame into a run frame, `placed` is each character as its rig draws it
 * on the spot its first scene gives it, and `feet` where the stage has the feet at a timeline frame (each frame worked
 * out once: the planner and the framing ask the same cut frames again).
 */
export type RunStage = Readonly<{
  run: SceneRun; from: number; to: number; frames: StageFrames; placed: readonly Placed[]; toRun: (frame: number) => number; feet: (frame: number) => ReadonlyMap<string, Point>;
}>;
type Placed = Readonly<{ spot: Spot; figure: Figure }>;

function memo<Value>(work: (frame: number) => Value): (frame: number) => Value {
  const known = new Map<number, Value>();
  return (frame) => {
    const value = known.get(frame) ?? work(frame);
    known.set(frame, value);
    return value;
  };
}

/** Where the feet are at a timeline frame; a run without stage events never moves anyone (asked once). */
function feetOf(frames: StageFrames, track: NonNullable<SceneRun['track']>, toRun: (frame: number) => number): RunStage['feet'] {
  if (track.events.length > 0) return memo((frame) => frames.feet(toRun(frame)));
  const still = frames.feet(0);
  return () => still;
}

function placedOf(project: Project, spots: readonly Spot[], rigs: StageFacts['rigs']): Placed[] {
  return spots.flatMap((spot) => figuresOf(project, [spot], rigs).map((figure) => ({ spot, figure })));
}

const moved = (box: Box, by: Point): Box => Box.of(box.label, { x: box.x + by.x, y: box.y + by.y, width: box.width, height: box.height });

/** The figure on the feet the stage moved it to: a rig draws the same at any spot of the same size, moved with its feet. */
function standing({ spot, figure }: Placed, feet: Point | undefined): Figure {
  if (feet === undefined) return figure;
  const by = { x: feet.x - spot.x, y: feet.y - spot.y };
  return { ...figure, head: moved(figure.head, by), body: moved(figure.body, by) };
}

/** What a run's stage is planned with: the project in its aspect, the stage facts and the video's clock. */
export type StageScope = Readonly<{ project: Project; facts: StageFacts; clock: VideoClock }>;

/** The run's stage; `run` must be a scenario run (one with a `track`). */
export function runStageOf({ project, facts, clock }: StageScope, run: SceneRun): RunStage {
  const track = run.track!;
  const frames = StageFrames.of(track, stageContextOf(project, track.base, facts));
  const spots = spotsOr(() => Placement.for(track.base.characters, project.aspect(), track.base.together));
  const [from, to] = [run.segments[0]!.start, segmentEnd(run.segments.at(-1)!)];
  const toRun = (frame: number): number => clock.toVideo(frame) - run.from;
  return { run, from, to, frames, placed: placedOf(project, spots, facts.rigs), toRun, feet: feetOf(frames, track, toRun) };
}

const stageAt = (stages: readonly RunStage[], frame: number): RunStage | undefined => stages.find((stage) => stage.from <= frame && frame < stage.to);

/** On screen at a timeline frame: a character whose feet are inside the frame width, or a prop or extra the stage shows. */
export function presenceOf(stages: readonly RunStage[], width: number): (who: string, frame: number) => boolean {
  return (who, frame) => {
    const stage = stageAt(stages, frame);
    if (stage === undefined) return false;
    const feet = stage.feet(frame).get(who);
    if (feet !== undefined) return feet.x >= 0 && feet.x <= width;
    const view = stage.frames.at(stage.toRun(frame));
    return [...view.props, ...view.extras].some(({ id }) => id === who);
  };
}

/** The timeline frames a shot is seen at (its first, middle and last), and whether it frames an element (an insert). */
export type ShotSamples = Readonly<{ frames: readonly number[]; elements: boolean }>;
/** Where the stage draws its props and extras at a run frame (only an insert frames them). */
const elementsAt = (facts: StageFacts, stage: RunStage, at: number): ShotGeometry['elements'] =>
  ElementBoxes.of(stage.frames.at(at), facts.library, animalStances(facts.rigs)).map(({ id, box }) => ({ id, box }));

/** The figures (on the feet the stage moved them to) and the elements a shot sees at each sampled frame. */
export function geometryOf(facts: StageFacts, stage: RunStage, samples: ShotSamples): ShotGeometry {
  const sampled = samples.frames.map((frame) => {
    const feet = stage.feet(frame);
    return { figures: stage.placed.map((placed) => standing(placed, feet.get(placed.spot.character))), elements: samples.elements ? elementsAt(facts, stage, stage.toRun(frame)) : [] };
  });
  return { figures: sampled.flatMap(({ figures }) => figures), elements: sampled.flatMap(({ elements }) => elements) };
}

const contactFocus = (window: ContactWindow, toTimeline: (at: number) => number): ShotFocus => ({
  from: toTimeline(window.start), to: toTimeline(window.end), kind: window.kind === 'hold-hands' ? 'hold-hands' : 'contact', who: [window.actor, window.target],
});

/** The run's contacts, and the moves of its props and extras (`characters`: the cast ids), on the timeline. */
export function stageFocusesOf(stage: RunStage, clock: VideoClock, characters: ReadonlySet<string>): ShotFocus[] {
  const toTimeline = (at: number): number => clock.toTimeline(stage.run.from + at);
  const contacts = stage.frames.contacts().map((window) => contactFocus(window, toTimeline));
  const moves = stage.frames.moves().filter(({ who }) => !characters.has(who))
    .map(({ who, start, frames }): ShotFocus => ({ from: toTimeline(start), to: toTimeline(start + frames), kind: 'prop', who: [who] }));
  return [...contacts, ...moves];
}

/** The prop a hold, a give or a throw moves. */
const handledProp = (changes: StageChanges): string | undefined => (changes.hold ?? changes.give ?? changes.throw)?.prop;

/** The props a change adds that the run did not show yet (and from then on it knows them). */
function addedProps(changes: StageChanges, known: Set<string>): string[] {
  const added = (changes.props ?? []).filter((prop) => prop.remove === undefined && !known.has(prop.id)).map(({ id }) => id);
  added.forEach((id) => known.add(id));
  return added;
}

/**
 * The props the lines handle: a hold, a give or a throw, from its event to the line's end; a prop a later line adds
 * (not the one that opens the scene), over that line.
 */
export function eventFocusesOf(run: SceneRun): ShotFocus[] {
  const base = run.track?.base;
  const known = new Set((base?.props ?? []).map(propIdOf));
  return run.segments.flatMap((segment, index) => (segment.events ?? []).flatMap(({ frame, changes }): ShotFocus[] => {
    const [line, handled, added] = [{ from: segment.start, to: segmentEnd(segment) }, handledProp(changes), addedProps(changes, known)];
    const held = handled === undefined ? [] : [{ ...line, from: segment.start + frame, kind: 'prop' as const, who: [handled] }];
    return [...held, ...(index === 0 ? [] : added.map((id) => ({ ...line, kind: 'prop' as const, who: [id] })))];
  }));
}
