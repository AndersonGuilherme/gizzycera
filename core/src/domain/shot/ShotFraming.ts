import { Framing } from '../camera/Framing.ts';
import type { Box, Rectangle } from '../layout/Box.ts';
import type { Boxes } from '../layout/Boxes.ts';
import { framedBox } from '../layout/framedBox.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';
import { SHOT_REGIONS, type RegionFill, type ShotGeometry } from './shotRegions.ts';

export type { ShotGeometry } from './shotRegions.ts';

/** `fell` is true when the shot could not be kept as asked: zoomed out or wide. */
export type ShotFit = Readonly<{ framing: Framing; fell: boolean }>;
/** The frame a shot is cut in: its aspect and the boxes no face may touch (captions, HUDs, big texts, frames). */
export type ShotScene = Readonly<{ aspect: AspectRatio; keepOut: Boxes }>;

/** The closest each shot type may zoom. */
export const SHOT_ZOOM_CAPS: Readonly<Record<ShotType, number>> = { wide: 1, close: 2.2, medium: 1.7, two: 1.6, insert: 2.4, reaction: 2.2 };

const ZOOM_STEP = 0.9;
// A shifted head stops this many px clear of what it moves away from (no float rounding into a touch).
const MARGIN = 1;
const WIDE: ShotFit = { framing: Framing.neutral(), fell: false };
const FELL: ShotFit = { framing: Framing.neutral(), fell: true };

type Plan = Readonly<{ region: Rectangle; heads: readonly Box[]; scene: ShotScene }>;

function zoomFor(region: Rectangle, fill: RegionFill, aspect: AspectRatio): number {
  const tall = (fill.height * aspect.height()) / region.height;
  const wide = fill.width === undefined ? Infinity : (fill.width * aspect.width()) / region.width;
  return Math.min(tall, wide);
}

/** The region centre in the middle of the frame, as `SceneCamera` aims. */
function aimed(zoom: number, plan: Plan): Framing {
  const { region, scene } = plan;
  const across = (region.x + region.width / 2) / scene.aspect.width() - 0.5;
  const down = (region.y + region.height / 2) / scene.aspect.height() - 0.5;
  return Framing.of({ zoom, x: -zoom * across, y: -zoom * down, rotation: 0 });
}

/** A face on screen touches no keep-out box and is not cut by the top or bottom edge (an off-screen head is not on screen). */
function headClear(head: Box, scene: ShotScene): boolean {
  if (scene.keepOut.overlapping(head).length > 0) return false;
  const visible = head.x < scene.aspect.width() && head.x + head.width > 0;
  return !visible || (head.y >= 0 && head.y + head.height <= scene.aspect.height());
}

const isClear = (framing: Framing, plan: Plan): boolean =>
  plan.heads.every((head) => headClear(framedBox(head, framing, plan.scene.aspect), plan.scene));

/** Screen rows (px) where a head top could go: under a keep-out box or the frame top, or with its base over them. */
function targetTops(head: Box, scene: ShotScene): number[] {
  const boxes = scene.keepOut.overlapping(head);
  const under = [...boxes.map((box) => box.y + box.height + MARGIN), 0];
  const over = [...boxes.map((box) => box.y - MARGIN), scene.aspect.height()].map((base) => base - head.height);
  return [...under, ...over];
}

/** The y within the slack nearest to `framing`'s that clears every face, if any. */
function shifted(framing: Framing, plan: Plan): Framing | undefined {
  const height = plan.scene.aspect.height();
  const heads = plan.heads.map((head) => framedBox(head, framing, plan.scene.aspect));
  const ys = heads.flatMap((head) => targetTops(head, plan.scene).map((top) => framing.y + (top - head.y) / height));
  const candidates = ys.map((y) => Framing.of({ ...framing, y })).filter((candidate) => isClear(candidate, plan));
  return candidates.sort((one, other) => Math.abs(one.y - framing.y) - Math.abs(other.y - framing.y))[0];
}

function fitAt(zoom: number, plan: Plan): Framing | undefined {
  const framing = aimed(zoom, plan);
  return isClear(framing, plan) ? framing : shifted(framing, plan);
}

function zoomsBelow(zoom: number): number[] {
  const zooms: number[] = [];
  for (let step = zoom * ZOOM_STEP; step > 1; step *= ZOOM_STEP) zooms.push(step);
  return zooms;
}

/** Zoom × 0.9 down to 1 until a framing clears the faces; else wide. */
function zoomedOut(zoom: number, plan: Plan): ShotFit {
  const framing = zoomsBelow(zoom).map((step) => fitAt(step, plan)).find((fit) => fit !== undefined);
  return framing ? { framing, fell: true } : FELL;
}

/**
 * The framing of a planned shot (W2): its region filled as its type asks, capped by `SHOT_ZOOM_CAPS`, and centred.
 * When a face would touch a keep-out box or a frame edge: shift y, else zoom out, else wide (`fell`). A subject with no
 * box gives wide (`fell`).
 */
export function frameShot(shot: Pick<PlannedShot, 'type' | 'who'>, geometry: ShotGeometry, scene: ShotScene): ShotFit {
  const rule = SHOT_REGIONS[shot.type];
  if (!rule) return WIDE;
  const region = rule.region(shot.who, geometry);
  if (!region) return FELL;
  const plan: Plan = { region, heads: geometry.figures.map((figure) => figure.head), scene };
  const zoom = Math.max(1, Math.min(SHOT_ZOOM_CAPS[shot.type], zoomFor(region, rule.fill, scene.aspect)));
  const asked = fitAt(zoom, plan);
  return asked ? { framing: asked, fell: false } : zoomedOut(zoom, plan);
}
