import type { ArmSide } from '../../../../domain/character/BodyAnchors.ts';
import type { CharacterState, StageOverlay } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import type { BodyResponse } from '../../../../domain/stage/contactResponses.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import type { RigDefinition } from '../../../rigs/RigModel.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { pointed, rigOf } from './stageAnchors.ts';
import { reached } from './stageReaches.ts';

/**
 * A character as this frame draws it: on its base spot or where the stage moved it, pointing or not, walking or not,
 * with its cast member and rig (looked up once; none when it has no rig to draw). `overArm`: the arm drawn right over
 * `touches.target`, its own body right behind it (it touches someone in this run); `touches.hand`: the props in that hand.
 */
export type DrawnFigure = Readonly<{
  spot: Spot; state: CharacterState; moving: boolean; member?: CastMember; rig?: RigDefinition; overArm?: ArmSide; touches?: Touching;
}>;
/** Whom a touching figure touches, and the props its reaching hand holds (drawn with that arm). */
export type Touching = Readonly<{ target: string; hand: readonly string[] }>;
/** A CSS transform (and its origin, in px) that moves what a character holds with its body. */
export type BodyFollow = Readonly<{ transform: string; transformOrigin: string }>;
/** What a held prop takes from its holder: the body's motion, the side it faces and its height (px; absent: an animal). */
export type Holder = Readonly<{ follow?: BodyFollow; side: -1 | 1; height?: number }>;

/** Each character's state in this frame and the cast. */
export type Cast = Readonly<{ stateOf: (id: string) => CharacterState; cast: readonly CastMember[] }>;

/** The characters of the base spots with the stage's shifts (feet), pointing (pose and side) and reaches (arms) applied. */
export function drawnFigures(spots: readonly Spot[], view: StageView, { stateOf, cast }: Cast): DrawnFigure[] {
  const figures = spots.map((base) => {
    const { spot, state } = pointed(base, stateOf(base.character), view.pointing);
    const shift = view.shifts.find(({ character }) => character === base.character);
    const feet = shift === undefined ? {} : { x: shift.feet.x, y: shift.feet.y };
    const member = cast.find(({ id }) => id === base.character);
    return { spot: { ...spot, ...feet }, state, moving: shift?.moving ?? false, member, rig: rigOf(member) };
  });
  return fronted(reached(responded(figures, view), view.reaches), view.fronts);
}

/** A response's overlay on a rig drawn `unit` px per rig unit, facing `side`: its face, its body moving on top of its own. */
export function responseOverlay(response: BodyResponse, unit: number, side: -1 | 1): StageOverlay {
  const body = { y: response.offset.y / unit, rotation: response.offset.rotation * side, scale: response.offset.scale };
  return { ...(response.expression !== undefined && { expression: response.expression }), body };
}

/**
 * The touched figures with their response over them (before the reaches, so a hand on them follows it): the face, and
 * the giggle or lean away in the side they are drawn facing.
 */
function responded(figures: readonly DrawnFigure[], view: StageView): DrawnFigure[] {
  if (view.responses.length === 0) return [...figures];
  return figures.map((figure) => {
    const response = view.responses.find(({ id }) => id === figure.spot.character);
    if (response === undefined || figure.rig === undefined) return figure;
    const side = view.reaches.find(({ character }) => character === figure.spot.character)?.side ?? figure.spot.side;
    const overlay = responseOverlay(response, figure.spot.height / figure.rig.stance.viewBox.height, side);
    return { ...figure, state: figure.state.withOverlay(overlay) };
  });
}

/**
 * The figures with the run's touching characters first, each with its reaching arm and target marked: for the whole run
 * its body is drawn right behind its target (its hair never lies on the target's face) and that arm right over it.
 */
function fronted(figures: readonly DrawnFigure[], fronts: StageView['fronts']): DrawnFigure[] {
  if (fronts.length === 0) return [...figures];
  const frontOf = (figure: DrawnFigure) => fronts.find(({ character }) => character === figure.spot.character);
  const marking = (figure: DrawnFigure, front = frontOf(figure)): DrawnFigure =>
    (front === undefined ? figure : { ...figure, overArm: front.arm, touches: { target: front.target, hand: front.hand } });
  const marked = figures.map((figure) => marking(figure));
  return [...marked.filter((figure) => figure.overArm !== undefined), ...marked.filter((figure) => figure.overArm === undefined)];
}

/**
 * The rig turns its body around the feet and lifts it (breathing, a lean of the pose, speech): the same transform, in
 * px, keeps a held prop on the palm while the body moves. The rig's hand point is the body at rest.
 */
export function bodyFollow(figure: DrawnFigure): BodyFollow | undefined {
  if (figure.rig === undefined) return undefined;
  const { y, rotation, scale } = figure.state.bodyOffset();
  const { spot } = figure;
  const unit = spot.height / figure.rig.stance.viewBox.height;
  return { transform: `translate(0px, ${y * unit}px) rotate(${rotation * spot.side}deg) scale(${scale})`, transformOrigin: `${spot.x}px ${spot.y}px` };
}

/** Who may hold a prop, by id: each drawn character (body, side, height) and each animal (side). */
export function holdersOf(figures: readonly DrawnFigure[], view: StageView): ReadonlyMap<string, Holder> {
  const characters = figures.flatMap((figure) => {
    const follow = bodyFollow(figure);
    return follow === undefined ? [] : [[figure.spot.character, { follow, side: figure.spot.side, height: figure.spot.height }] as const];
  });
  const animals = view.extras.map((extra) => [extra.id, { side: extra.spot.side }] as const);
  return new Map<string, Holder>([...animals, ...characters]);
}
