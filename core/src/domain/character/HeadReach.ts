import type { Silhouette } from '../drawing/Silhouette.ts';
import { HairStyle, type HairName } from './hair/HairStyle.ts';
import { Headwear, type HeadwearName } from './headwear/Headwear.ts';
import { HeadShape, type HeadShapeName } from './HeadShape.ts';
import { Species, type SpeciesName } from './species/Species.ts';

/** What decides how tall a head draws: its shape, hair, headwear and the species' features (antennae, a wisp). */
export type HeadLook = Readonly<{ species: SpeciesName; headwear: HeadwearName; hair: HairName; headShape: HeadShapeName }>;

/** How far a head's drawing reaches from its center on each side, in face units (positive: away from the center). */
export type HeadExtent = Readonly<{ left: number; right: number; top: number; bottom: number }>;

const SAMPLE_SPACING = 4;
const REACHES = new Map<string, number>();
const EXTENTS = new Map<string, HeadExtent>();

const highest = (outline: Silhouette): number => Math.min(...outline.points(SAMPLE_SPACING).map((point) => point.y));

/** Which parts count: all of them, or only those drawn over the head (not the hair hanging behind it). */
export type HeadLayers = 'all' | 'front';

/** The head's outline and every part drawn on it (species features, headwear, hair) of those layers. */
function outlinesOf(look: HeadLook, layers: HeadLayers = 'all'): Silhouette[] {
  const parts = [
    ...Species.parts(look.species, look.headShape), ...Headwear.parts(look.headwear, look.headShape), ...HairStyle.parts(look.hair, look.headShape),
  ].filter((part) => layers === 'all' || part.layer !== 'back');
  return [HeadShape.outline(look.headShape), ...parts.map((part) => part.outline)];
}

const measured = (look: HeadLook): number => -Math.min(...outlinesOf(look).map(highest));

function extentOf(look: HeadLook, layers: HeadLayers): HeadExtent {
  const points = outlinesOf(look, layers).flatMap((outline) => outline.points(SAMPLE_SPACING));
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return { left: -Math.min(...xs), right: Math.max(...xs), top: -Math.min(...ys), bottom: Math.max(...ys) };
}

const keyOf = (look: HeadLook): string => `${look.species}|${look.headwear}|${look.hair}|${look.headShape}`;

/** How far up a head reaches: the `check` uses it so a tall hat or an antenna leaving the frame is noticed. */
export class HeadReach {
  /** Distance from the head center to the highest drawn point, in face units (head radius = 100), upwards positive. */
  static above(look: HeadLook): number {
    const key = keyOf(look);
    const known = REACHES.get(key) ?? measured(look);
    REACHES.set(key, known);
    return known;
  }

  /**
   * How far the head's drawing reaches on every side (a ponytail, a hat's brim, ears), in face units from the head
   * center, facing right: what must keep off another character's face. `front`: only what is drawn over the head (a
   * ponytail hanging behind it does not count). Measured once per look and layers.
   */
  static extent(look: HeadLook, layers: HeadLayers = 'all'): HeadExtent {
    const key = `${keyOf(look)}|${layers}`;
    const known = EXTENTS.get(key) ?? extentOf(look, layers);
    EXTENTS.set(key, known);
    return known;
  }
}
