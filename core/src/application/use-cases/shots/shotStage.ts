import type { Project } from '../../../domain/project/Project.ts';
import { Placement } from '../../../domain/scenario/Placement.ts';
import type { ShotGeometry } from '../../../domain/shot/ShotFraming.ts';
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
import { placedOf, standing, turnsOf, type Placed, type Side } from './shotFigures.ts';
import { segmentEnd } from './shotLines.ts';

/**
 * A scenario run's stage, planned once (`StageFrames`, as the renderer plans it, with the check's anchors): `from` and `to`
 * are its timeline span, `toRun` turns a timeline frame into a run frame, `placed` is each character as its rig draws it
 * on the spot its first scene gives it, `feet` where the stage has the feet at a timeline frame and `sides` the side each
 * turned character faces then (each frame worked out once: the planner and the framing ask the same cut frames again).
 */
export type RunStage = Readonly<{
  run: SceneRun; from: number; to: number; frames: StageFrames; placed: readonly Placed[]; toRun: (frame: number) => number;
  feet: (frame: number) => ReadonlyMap<string, Point>; sides: (frame: number) => ReadonlyMap<string, Side>;
}>;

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

/** What a run's stage is planned with: the project in its aspect, the stage facts and the video's clock. */
export type StageScope = Readonly<{ project: Project; facts: StageFacts; clock: VideoClock }>;

/** The run's stage; `run` must be a scenario run (one with a `track`). */
export function runStageOf({ project, facts, clock }: StageScope, run: SceneRun): RunStage {
  const track = run.track!;
  const frames = StageFrames.of(track, stageContextOf(project, track.base, facts));
  const spots = spotsOr(() => Placement.for(track.base.characters, project.aspect(), track.base.together));
  const [from, to] = [run.segments[0]!.start, segmentEnd(run.segments.at(-1)!)];
  const toRun = (frame: number): number => clock.toVideo(frame) - run.from;
  const turns = turnsOf(frames, track);
  const sides = memo((frame) => turns(toRun(frame)));
  return { run, from, to, frames, placed: placedOf(project, spots, facts.rigs), toRun, feet: feetOf(frames, track, toRun), sides };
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

/**
 * Where the stage draws its props and extras at a run frame: an insert frames them, an animal's head is a face that
 * no shot may put under a text, and a held prop names its holder.
 */
export const elementsAt = (facts: StageFacts, frames: StageFrames, at: number): ShotGeometry['elements'] =>
  ElementBoxes.of(frames.at(at), facts.library, animalStances(facts.rigs))
    .map(({ id, box, head, holder }) => ({ id, box, ...(head ? { head } : {}), ...(holder ? { holder } : {}) }));

/** What the stage shows at one timeline frame, worked out once per stage and frame (shots and their refits share samples). */
const views = new WeakMap<RunStage, Map<number, ShotGeometry>>();

function seenAt(facts: StageFacts, stage: RunStage, frame: number): ShotGeometry {
  const [feet, sides] = [stage.feet(frame), stage.sides(frame)];
  const figures = stage.placed.map((placed) => standing(placed, { feet: feet.get(placed.spot.character), side: sides.get(placed.spot.character) }));
  return { figures, elements: elementsAt(facts, stage.frames, stage.toRun(frame)) };
}

/** A run whose stage never changes: no event and no animal extra (props stand still without events). */
const isStill = ({ run }: RunStage): boolean => run.track!.events.length === 0 && (run.track!.base.extras ?? []).length === 0;

function viewAt(facts: StageFacts, stage: RunStage, frame: number): ShotGeometry {
  const known = views.get(stage) ?? new Map<number, ShotGeometry>();
  views.set(stage, known);
  const key = isStill(stage) ? 0 : frame;
  const view = known.get(key) ?? seenAt(facts, stage, frame);
  known.set(key, view);
  return view;
}

/** The figures (on the feet the stage moved them to) and the elements a shot sees at each sampled timeline frame. */
export function geometryOf(facts: StageFacts, stage: RunStage, frames: readonly number[]): ShotGeometry {
  const sampled = frames.map((frame) => viewAt(facts, stage, frame));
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
