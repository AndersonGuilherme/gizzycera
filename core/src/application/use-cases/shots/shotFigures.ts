import { Box } from '../../../domain/layout/Box.ts';
import type { Figure } from '../../../domain/layout/CharacterCover.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { Spot } from '../../../domain/scenario/Placement.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { StageFrames } from '../../../domain/stage/StageFrames.ts';
import type { StageTrack } from '../../../domain/stage/StageTrack.ts';
import type { StageFacts } from '../check/checkAnchors.ts';
import { figuresOf } from '../check/coverRules.ts';

/** A character on the spot its run's first scene gives it, as its rig draws it there. */
export type Placed = Readonly<{ spot: Spot; figure: Figure }>;
export type Side = -1 | 1;
/** Where a character stands in a frame: its feet and the side it faces (absent: where and as its spot has it). */
export type Standing = Readonly<{ feet?: Point; side?: Side }>;

export function placedOf(project: Project, spots: readonly Spot[], rigs: StageFacts['rigs']): Placed[] {
  return spots.flatMap((spot) => figuresOf(project, [spot], rigs).map((figure) => ({ spot, figure })));
}

/** The box turned to the other side: mirrored about the feet (a rig draws a turned figure mirrored about its soles). */
const mirrored = (box: Box, axis: number): Box => Box.of(box.label, { x: 2 * axis - box.x - box.width, y: box.y, width: box.width, height: box.height });
const moved = (box: Box, by: Point): Box => Box.of(box.label, { x: box.x + by.x, y: box.y + by.y, width: box.width, height: box.height });

/**
 * The figure where it stands now: `Stance` draws a figure linearly in its spot, so the figure on its first spot,
 * mirrored about the feet when it faces the other side, then moved with the feet, is the figure drawn on the new spot.
 */
export function standing({ spot, figure }: Placed, now: Standing): Figure {
  const turned = now.side !== undefined && now.side !== spot.side;
  const [head, body] = turned ? [mirrored(figure.head, spot.x), mirrored(figure.body, spot.x)] : [figure.head, figure.body];
  const by = now.feet === undefined ? { x: 0, y: 0 } : { x: now.feet.x - spot.x, y: now.feet.y - spot.y };
  return { ...figure, head: moved(head, by), body: moved(body, by) };
}

const NOBODY_TURNS: ReadonlyMap<string, Side> = new Map();

/**
 * The side each turned character faces at a run frame, as `Postures` turns it: toward the target of a contact it makes,
 * and (over that) where it points. A run without stage events turns nobody.
 */
export function turnsOf(frames: StageFrames, track: Omit<StageTrack, 'frame'>): (at: number) => ReadonlyMap<string, Side> {
  if (track.events.length === 0) return () => NOBODY_TURNS;
  const contacts = frames.contacts().filter((window) => window.side !== undefined);
  return (at) => {
    const reaching = contacts.filter(({ start, end }) => start <= at && at < end).map(({ actor, side }) => [actor, side!] as const);
    const pointing = frames.at(at).pointing.map(({ character, side }) => [character, side] as const);
    return new Map([...reaching, ...pointing]);
  };
}
