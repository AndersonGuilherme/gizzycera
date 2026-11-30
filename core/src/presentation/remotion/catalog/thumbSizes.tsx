import type { FC } from 'react';
import type { CatalogKind } from '../../../application/ports/Catalog.ts';
import { FONT, INK } from '../sheetParts.tsx';

/** Every thumbnail is this tall, in pixels: a square for a figure, 16:9 for a set (a background, a scene, an effect). */
export const THUMB_HEIGHT = 240;
const WIDE_WIDTH = Math.round((THUMB_HEIGHT * 16) / 9);
const WIDE: readonly CatalogKind[] = ['background', 'scene', 'interaction', 'effect'];

export const thumbSizeOf = (kind: CatalogKind) => ({ width: WIDE.includes(kind) ? WIDE_WIDTH : THUMB_HEIGHT, height: THUMB_HEIGHT });

/** An id the registries do not know (a catalog built from another library): the thumbnail says so instead of failing. */
export const MissingThumb: FC<Readonly<{ id: string }>> = ({ id }) => (
  <div style={{ fontFamily: FONT, color: INK, fontSize: 18, textAlign: 'center', paddingTop: THUMB_HEIGHT / 2 - 12 }}>"{id}"?</div>
);
