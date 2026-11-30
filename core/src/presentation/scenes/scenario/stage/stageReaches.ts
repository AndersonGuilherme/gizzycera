import type { ArmOverride } from '../../../../domain/character/ArmOverride.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import type { BodyMotion, RigDefinition, ValidatedParameters } from '../../../rigs/RigModel.ts';
import { stanceOf } from '../../../rigs/rigStance.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { DrawnFigure } from './stageFigures.ts';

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
export function reached(figures: readonly DrawnFigure[], reaches: StageView['reaches']): DrawnFigure[] {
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
