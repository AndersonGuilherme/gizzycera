import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { InsectDesign } from './designs/InsectDesign.ts';
import type { InsectPose } from './insectPoses.ts';

const SPACING = 4;
const OUTLINES = new Map<string, readonly Point[]>();
const outline = (path: string) => OUTLINES.get(path) ?? OUTLINES.set(path, Silhouette.parse(path).points(SPACING)).get(path)!;

// An SVG rotate by `degrees` around `around` (positive turns clockwise on screen, y down).
function turned({ x, y }: Point, degrees: number, around: Point): Point {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const [dx, dy] = [x - around.x, y - around.y];
  return { x: around.x + dx * cos - dy * sin, y: around.y + dx * sin + dy * cos };
}

/** The SVG transform of a right-hand wing at its root: lifted `lift` degrees, then opened `open` of its width. */
export const wingTransform = (root: Point, lift: number, open: number): string => `translate(${root.x} ${root.y}) rotate(${-lift}) scale(${open} 1)`;

// A right-hand wing's points as `wingTransform` places them, and the same mirrored to the left around the body.
function wingPoints(path: string, root: Point, { pose, middle }: Readonly<{ pose: InsectPose; middle: number }>): Point[] {
  const right = outline(path).map(({ x, y }) => turned({ x: root.x + x * pose.wingOpen, y: root.y + y }, -pose.wingLift, root));
  return [...right, ...right.map(({ x, y }) => ({ x: 2 * middle - x, y }))];
}

// The antennae's lines turned at their bases, with room for their round tips, both sides.
function antennaPoints(design: InsectDesign, pose: InsectPose, middle: number): Point[] {
  const [base, { path, tip, size }] = [design.joints.antennaBase, design.antenna];
  const line = [...outline(`${path} Z`), tip].map(({ x, y }) => turned({ x: base.x + x, y: base.y + y }, -pose.antennae, base));
  const room = line.flatMap(({ x, y }) => [{ x: x - size / 2, y: y - size / 2 }, { x: x + size / 2, y: y + size / 2 }]);
  return [...room, ...room.map(({ x, y }) => ({ x: 2 * middle - x, y }))];
}

// Everything tilted around the body's centre and moved by the lift, as the rig draws it.
const placed = (points: readonly Point[], design: InsectDesign, pose: InsectPose): Point[] =>
  points.map((point) => turned(point, pose.tilt, design.joints.center)).map(({ x, y }) => ({ x, y: y + pose.bodyY }));

/** The head and the antennae in this pose, in rig units, as the rig draws them: what the head box must hold. */
export function headPoints(design: InsectDesign, pose: InsectPose): Point[] {
  return placed([...outline(design.headPath), ...antennaPoints(design, pose, design.joints.center.x)], design, pose);
}

/**
 * The outline points of an insect in this pose, in rig units, as the rig draws them: the wings lifted and opened at
 * their roots (both pairs), the antennae, the body and the head, all tilted and lifted. They give how high it reaches
 * and how close it comes to its ground point.
 */
export function drawnPoints(design: InsectDesign, pose: InsectPose): Point[] {
  const { foreRoot, hindRoot, center } = design.joints;
  const placing = { pose, middle: center.x };
  const wings = [...wingPoints(design.foreWing, foreRoot, placing), ...wingPoints(design.hindWing, hindRoot, placing)];
  return [...placed([...wings, ...outline(design.body)], design, pose), ...headPoints(design, pose)];
}
