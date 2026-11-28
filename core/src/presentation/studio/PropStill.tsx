import type { FC } from 'react';
import { PropView } from '../props/PropView.tsx';
import { propAsset } from '../props/propLibrary.ts';

// The chalk line of a still, as the catalog thumbnails draw it: a ninetieth of the drawing's height.
const CHALK_SHARE = 1 / 90;

/** A still drawing of a library prop (no Remotion player), `height` px tall, in its default colours or `colors`; nothing for an unknown id. */
export const PropStill: FC<Readonly<{ id: string; height: number; colors?: Readonly<Record<string, string>> }>> = ({ id, height, colors }) => {
  const asset = propAsset(id);
  if (!asset) return null;
  return <PropView asset={asset} height={height} seed={`${id}/still`} chalk={height * CHALK_SHARE} colors={colors} />;
};
