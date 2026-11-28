import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { SwimmerDesign } from './designs/SwimmerDesign.ts';
import type { SwimmerPose } from './swimmerPoses.ts';

const SPACING = 4;
const OUTLINES = new Map<string, readonly Point[]>();
const outline = (path: string) => OUTLINES.get(path) ?? OUTLINES.set(path, Silhouette.parse(path).points(SPACING)).get(path)!;

// An SVG rotate by `degrees` around `around` (positive turns clockwise on screen, y down).
function turned({ x, y }: Point, degrees: number, around: Point): Point {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const [dx, dy] = [x - around.x, y - around.y];
  return { x: around.x + dx * cos - dy * sin, y: around.y + dx * sin + dy * cos };
}

/**
 * The outline points of a swimmer in this pose, in rig units, as the rig draws them: the side fin turned around its
 * root, the tail around its base, everything tilted around the body's centre and moved by the undulation. They give
 * how high it reaches and how close it comes to its ground point.
 */
export function drawnPoints(design: SwimmerDesign, pose: SwimmerPose): Point[] {
  const { shoulder, tailBase, center } = design.joints;
  const fin = outline(design.fin).map(({ x, y }) => turned({ x: x + shoulder.x, y: y + shoulder.y }, pose.fin, shoulder));
  const tail = outline(design.tail).map((point) => turned(point, pose.tail, tailBase));
  const rest = [design.body, design.headPath, ...design.fins].flatMap(outline);
  return [...fin, ...tail, ...rest].map((point) => turned(point, pose.tilt, center)).map(({ x, y }) => ({ x, y: y + pose.bodyY }));
}
