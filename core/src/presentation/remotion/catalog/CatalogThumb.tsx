import type { FC } from 'react';
import { AbsoluteFill, Composition, type CalculateMetadataFunction } from 'remotion';
import type { DrawnKind } from '../../../application/ports/Catalog.ts';
import { AnimalThumb, CharacterThumb, PropThumb } from './FigureThumbs.tsx';
import { InteractionThumb } from './InteractionThumb.tsx';
import { BackgroundThumb, EffectThumb, SceneThumb, SET_FRAMES } from './SetThumbs.tsx';
import { thumbSizeOf } from './thumbSizes.tsx';

/** One catalog item: its kind and the `look` its catalog entry gives (plain JSON from the registries). */
export type CatalogThumbProps = Readonly<{ kind: DrawnKind; look: Readonly<Record<string, unknown>> }>;

// Each kind's drawing reads its own look; the catalog source wrote it for that kind.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- calisthenics-exceção: the look is JSON the source shaped per kind
const THUMBS: Readonly<Record<DrawnKind, FC<Readonly<{ look: any }>>>> = {
  character: CharacterThumb,
  creature: CharacterThumb,
  animal: AnimalThumb,
  prop: PropThumb,
  background: BackgroundThumb,
  scene: SceneThumb,
  interaction: InteractionThumb,
  effect: EffectThumb,
};

const metadata: CalculateMetadataFunction<CatalogThumbProps> = ({ props }) => thumbSizeOf(props.kind);

/** A catalog thumbnail: a figure on a transparent square, or a set in 16:9. */
export const CatalogThumb: FC<CatalogThumbProps> = ({ kind, look }) => {
  const Thumb = THUMBS[kind];
  return (
    <AbsoluteFill>
      <Thumb look={look} />
    </AbsoluteFill>
  );
};

/** The catalog's own Remotion root: one composition, sized by the item's kind (`gizzy catalog` renders one still each). */
export const CatalogRoot: FC = () => (
  <Composition
    id="CatalogThumb"
    component={CatalogThumb}
    width={240}
    height={240}
    fps={30}
    durationInFrames={SET_FRAMES}
    defaultProps={{ kind: 'background', look: { vector: 'room' } }}
    calculateMetadata={metadata}
  />
);
