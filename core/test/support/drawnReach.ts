import { ArmGeometry } from '../../src/domain/character/ArmGeometry.ts';
import { overriddenAngles } from '../../src/domain/character/ArmOverride.ts';
import { HandReach } from '../../src/domain/character/HandReach.ts';
import { LiaStyleGeometry } from '../../src/domain/character/LiaStyleGeometry.ts';
import { Species } from '../../src/domain/character/species/Species.ts';
import type { ArmSide, BodyAnchor } from '../../src/domain/character/BodyAnchors.ts';
import { Stance } from '../../src/domain/scenario/Stance.ts';
import type { Point } from '../../src/domain/script/SceneElements.ts';
import { GIZZY_ARMS } from '../../src/presentation/rigs/gizzy/body.ts';
import { LIA_ARMS } from '../../src/presentation/rigs/lia-style/body.ts';
import { FEET as LIA_FEET, SHOULDERS } from '../../src/presentation/rigs/lia-style/measures.ts';
import type { DrawnFigure } from '../../src/presentation/scenes/scenario/stage/stageFigures.ts';

// The SVG drawing of a figure, worked out apart from the engine's code: what a reaching hand must land on.
type Motion = Readonly<{ pivot: Point; y: number; degrees: number; scale: number }>;
const RADIANS = Math.PI / 180;

/** A rig point as the SVG draws it: the body's transform (in rig units, around `pivot`), then the spot (mirrored when facing left). */
export function drawn(figure: DrawnFigure, point: Point, motion: Motion): Point {
  const stance = Stance.of(figure.rig!.stanceFor?.(figure.member!.parameters) ?? figure.rig!.stance);
  const [dx, dy] = [(point.x - motion.pivot.x) * motion.scale, (point.y - motion.pivot.y) * motion.scale];
  const [cos, sin] = [Math.cos(motion.degrees * RADIANS), Math.sin(motion.degrees * RADIANS)];
  const body = { x: motion.pivot.x + dx * cos - dy * sin, y: motion.pivot.y + dx * sin + dy * cos + motion.y };
  return stance.pointFor(figure.spot, body);
}

/** The body group's transform as the rig draws it: the lia-style leans in it, a Gizzy creature floats. */
export function motionOf(figure: DrawnFigure): Motion {
  const { y, rotation, scale } = figure.state.bodyOffset();
  if (figure.rig!.id === 'lia-style') return { pivot: LIA_FEET, y, degrees: rotation + LiaStyleGeometry.pose(figure.state.pose()).lean, scale };
  const lift = Species.lift((figure.member!.parameters as { species?: 'ghost' }).species ?? 'human', figure.state.videoSeconds()).y;
  return { pivot: { x: 200, y: 590 }, y: y + lift, degrees: rotation, scale };
}

/** Where a figure's hand (`arm`: the right by default) is drawn: the overridden angles' hand in rig units, through its body's transform. */
export function drawnHand(figure: DrawnFigure, arm: ArmSide = 'right'): Point {
  const stance = Stance.of(figure.rig!.stance);
  const frame = stance.frameFor(figure.spot);
  const lia = figure.rig!.id === 'lia-style';
  const pose = lia ? LiaStyleGeometry.pose(figure.state.pose())[arm] : ArmGeometry.for(figure.state.pose())[arm];
  const base = lia ? { shoulder: pose.shoulder + SHOULDERS[arm].rest, elbow: pose.elbow } : pose;
  const chain = lia ? LIA_ARMS[arm] : GIZZY_ARMS[arm];
  const overrides = figure.state.armOverrides().filter((override) => override.arm === arm);
  const angles = overrides.reduce((now, override) => overriddenAngles(now, override, { chain, frame }), base);
  return drawn(figure, HandReach.of(angles, chain), motionOf(figure));
}

/**
 * Where a figure's body anchor is drawn (its pose's, leaning with it, floating as it floats); `over` moves it along
 * the screen's x first (rig units, positive: toward the right of the screen).
 */
export function drawnAnchor(figure: DrawnFigure, anchor: BodyAnchor, over = 0): Point {
  const own = figure.rig!.bodyFor!(figure.member!.parameters).anchors(figure.state.pose())[anchor]!;
  const point = { x: own.x + over * figure.spot.side, y: own.y };
  const motion = motionOf(figure);
  const lean = figure.rig!.id === 'lia-style' ? LiaStyleGeometry.pose(figure.state.pose()).lean : 0;
  return drawn(figure, point, { ...motion, degrees: motion.degrees - lean });
}
