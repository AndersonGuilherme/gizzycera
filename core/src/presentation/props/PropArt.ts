import type { Point } from '../../domain/drawing/Silhouette.ts';
import type { PropFacts } from '../../domain/stage/ElementFacts.ts';

/** A colour slot of the item (recoloured by a script), a fixed colour, or nothing. */
export type Paint = Readonly<{ slot: string }> | Readonly<{ color: string }> | 'none';

/**
 * One outline of a drawing, as absolute path data: filled (then chalk-outlined, unless `chalk` is false), or a line
 * (`fill` "none" with a `stroke`) drawn in chalk in its own paint and width.
 */
/** `glow`: a soft halo of a light (`data-glow="soft"`), drawn again over a dark room while its prop is lit. */
export type PropShape = Readonly<{ d: string; fill: Paint; stroke?: Readonly<{ paint: Paint; width: number }>; chalk: boolean; opacity?: number; glow?: true }>;

/** A named part a motion can move, turned around its `pivot` (view box units); parts nest. */
export type PropPart = Readonly<{ id: string; pivot?: Point; shapes: readonly PropShape[]; parts: readonly PropPart[] }>;

/** The whole drawing, back to front: the loose shapes, then the parts. */
export type PropArt = Readonly<{ shapes: readonly PropShape[]; parts: readonly PropPart[] }>;

/** A library item: its facts and its drawing. */
export type PropAsset = PropFacts & Readonly<{ art: PropArt }>;
