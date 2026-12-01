import type { FC } from 'react';
import { propAsset } from '../../../props/propLibrary.ts';
import { PropView } from '../../../props/PropView.tsx';
import { itemsOf, placedAt, type ScreenProps } from './ScreenParts.tsx';

// The drawing fills at most this share of the photo either way; a warm backdrop, as a picture taken indoors.
const FILL = 0.8;
const BACKDROP = '#F2E3C6';
const RADIUS = 22;

/** The phone's photo: a library drawing in chalk, centred on a warm backdrop (an id the library lacks draws the backdrop alone). */
export const PhonePhoto: FC<ScreenProps> = ({ drawing }) => {
  const [photo] = itemsOf(drawing, 'photo');
  if (!photo) return null;
  const asset = photo.art === undefined ? undefined : propAsset(photo.art);
  const { rectangle } = photo;
  const ratio = asset ? asset.viewBox.width / asset.viewBox.height : 1;
  const height = Math.min(rectangle.height * FILL, (rectangle.width * FILL) / ratio);
  return (
    <div style={{ ...placedAt(rectangle), background: BACKDROP, borderRadius: RADIUS, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {asset && <PropView asset={asset} height={height} seed={`phone-photo/${asset.id}`} chalk={Math.max(2, height / 90)} />}
    </div>
  );
};
