import type { ArmOverride } from '../../../../domain/character/ArmOverride.ts';
import type { ArmSide } from '../../../../domain/character/BodyAnchors.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import type { BodyMotion, RigDefinition, ValidatedParameters } from '../../../rigs/RigModel.ts';
import { stanceOf } from '../../../rigs/rigStance.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { pointed, rigOf } from './stageAnchors.ts';

/**
 * A character as this frame draws it: on its base spot or where the stage moved it, pointing or not, walking or not,
 * with its cast member and rig (looked up once; none when it has no rig to draw). `overArm`: the arm drawn over the
 * other bodies, its own body behind them (it touches someone in this run).
 */
export type DrawnFigure = Readonly<{ spot: Spot; state: CharacterState; moving: boolean; member?: CastMember; rig?: RigDefinition; overArm?: ArmSide }>;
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
  return fronted(reached(figures, view.reaches), view.fronts);
}

/**
 * The figures with the run's touching characters first, each with its reaching arm marked: for the whole run its body
 * is drawn behind the others (its hair never lies on another's face) and that arm over them (the hand on the other).
 */
function fronted(figures: readonly DrawnFigure[], fronts: StageView['fronts']): DrawnFigure[] {
  if (fronts.length === 0) return [...figures];
  const armOf = (figure: DrawnFigure) => fronts.find(({ character }) => character === figure.spot.character)?.arm;
  const marked = figures.map((figure) => (armOf(figure) === undefined ? figure : { ...figure, overArm: armOf(figure) }));
  return [...marked.filter((figure) => figure.overArm !== undefined), ...marked.filter((figure) => figure.overArm === undefined)];
}

/**
 * A body's motion as drawn (px): its feet, the point it turns and scales around, how far it is lifted, the degrees it
 * turns on screen and its scale. The arms are drawn inside the lean too; the anchors already lean.
 */
export type DrawnMotion = Readonly<{ feet: Point; pivot: Point; y: number; degrees: number; scale: number }>;

const RADIANS = Math.PI / 180;

/** Where a point lands after a body's motion. */
function moved(motion: DrawnMotion, point: Point, sign: 1 | -1 = 1): Point {
  const [cos, sin] = [Math.cos(motion.degrees * RADIANS), sign * Math.sin(motion.degrees * RADIANS)];
  const lifted = sign === 1 ? point : { x: point.x, y: point.y - motion.y };
  const [dx, dy] = [lifted.x - motion.pivot.x, lifted.y - motion.pivot.y];
  const scale = sign === 1 ? motion.scale : 1 / motion.scale;
  const turned = { x: motion.pivot.x + scale * (dx * cos - dy * sin), y: motion.pivot.y + scale * (dx * sin + dy * cos) };
  return sign === 1 ? { x: turned.x, y: turned.y + motion.y } : turned;
}

/**
 * The aim of a reaching arm (px from the actor's feet) as the arm must draw it for the hand to land on the target as the
 * target is drawn: the target's body motion added, then the actor's own (the arm is drawn inside it) taken off.
 */
export function followedToward(toward: Point, own: DrawnMotion, target: DrawnMotion | undefined): Point {
  const aimed = { x: own.feet.x + toward.x, y: own.feet.y + toward.y };
  const there = target === undefined ? aimed : moved(target, aimed);
  const back = moved(own, there, -1);
  return { x: back.x - own.feet.x, y: back.y - own.feet.y };
}

type Moving = Readonly<{ state: CharacterState; parameters: ValidatedParameters; feet: Point }>;

/** The rig's body motion (absent: the state's offset around the feet) and how high it floats at rest (rig units). */
function rigMotion(rig: RigDefinition, { state, parameters, feet }: Moving): BodyMotion & Readonly<{ float: number }> {
  const motion = rig.bodyMotion?.(state, parameters) ?? { pivot: feet, ...state.bodyOffset(), lean: 0 };
  return { ...motion, float: rig.floatFor?.(parameters) ?? 0 };
}

/**
 * A drawn character's body motion. As the `actor` its arms are drawn inside it all (the lean too); as a target its
 * anchors already lean and already float at rest, so only the bob around that rest moves them. None without a rig.
 */
export function drawnMotion(figure: DrawnFigure, actor: boolean): DrawnMotion | undefined {
  const { rig, spot, state } = figure;
  if (rig === undefined) return undefined;
  const parameters = figure.member?.parameters ?? {};
  const stance = Stance.of(stanceOf(rig, parameters));
  const { feet, unit } = stance.frameFor(spot);
  const motion = rigMotion(rig, { state, parameters, feet });
  const degrees = (motion.rotation + Number(actor) * motion.lean) * spot.side;
  // A target's anchors already float at rest: it turns around its pivot lifted as much, and only bobs around that rest.
  const rest = Number(!actor) * motion.float;
  const pivot = stance.pointFor(spot, { x: motion.pivot.x, y: motion.pivot.y + rest });
  return { feet: { x: spot.x, y: spot.y }, pivot, y: (motion.y - rest) * unit, degrees, scale: motion.scale };
}

function followed(arm: ArmOverride, own: DrawnFigure, figures: readonly DrawnFigure[]): ArmOverride {
  const motion = drawnMotion(own, true);
  if (!('toward' in arm) || motion === undefined) return arm;
  const target = figures.find(({ spot }) => spot.character === arm.follow);
  return { ...arm, toward: followedToward(arm.toward, motion, target && drawnMotion(target, false)) };
}

/**
 * The figures with the stage's reaches over them: turned toward what they touch, the arms reaching (aimed at the target
 * as drawn); without reaches, the figures themselves.
 */
function reached(figures: readonly DrawnFigure[], reaches: StageView['reaches']): DrawnFigure[] {
  if (reaches.length === 0) return [...figures];
  const reachOf = (figure: DrawnFigure) => reaches.find(({ character }) => character === figure.spot.character);
  const turned = figures.map((figure) => ({ ...figure, spot: { ...figure.spot, side: reachOf(figure)?.side ?? figure.spot.side } }));
  const drawn = turned.map((figure) => {
    const reach = reachOf(figure);
    if (reach === undefined) return figure;
    const arms = reach.arms.map((arm) => followed(arm, figure, turned));
    return { ...figure, state: figure.state.withOverlay({ arms, ...(reach.headTilt !== undefined && { headTilt: reach.headTilt }) }) };
  });
  return drawn;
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
