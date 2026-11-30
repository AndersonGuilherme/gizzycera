import type { FC } from 'react';
import { Sequence } from 'remotion';
import { ScenePreview } from '../ScenePreview.tsx';
import type { ScenePreviewProps } from '../previewScene.ts';
import { Shrunk } from './SetThumbs.tsx';

// The still is taken at this frame of the thumbnail composition (see RemotionCatalog).
const THUMB_FRAME = 45;

/** An interaction at its reached moment: the fixture's whole preview, started early enough that `frame` falls on the still. */
export const InteractionThumb: FC<Readonly<{ look: Readonly<{ preview: ScenePreviewProps; frame: number }> }>> = ({ look }) => (
  <Shrunk>
    <Sequence from={THUMB_FRAME - look.frame}>
      <ScenePreview {...look.preview} />
    </Sequence>
  </Shrunk>
);
