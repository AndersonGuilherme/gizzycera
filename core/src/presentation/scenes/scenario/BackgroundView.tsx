import type { FC } from 'react';
import { Img } from 'remotion';
import type { Framing } from '../../../domain/camera/Framing.ts';
import { BackdropLayout } from '../../../domain/scenario/BackdropLayout.ts';
import { BackgroundPalette } from '../../../domain/scenario/BackgroundPalette.ts';
import type { BackgroundChoice } from '../../../domain/scenario/BackgroundSource.ts';
import { Parallax, type Layer } from '../../../domain/scenario/Parallax.ts';
import type { ImageCropJson } from '../../../domain/scenario/ImageCrop.ts';
import { IMAGE_BLEED } from '../../../domain/scenario/ScenarioImageFrame.ts';
import type { AspectRatio } from '../../../domain/values/AspectRatio.ts';
import { useMediaSource } from '../../remotion/mediaSource.ts';
import { backgroundRegistry } from './backgrounds/backgroundRegistry.ts';
import { LayerCanvas } from './backgrounds/LayerCanvas.tsx';
import type { LayerProps, VectorBackgroundModel } from './backgrounds/VectorBackgroundModel.ts';
import { CameraPlane } from './CameraPlane.tsx';
import { cropStyle } from './cropStyle.ts';

/** `behind` draws the back and middle layers (before the characters); `front`, the foreground over them. */
export type BackgroundPart = 'behind' | 'front';
const PART_LAYERS: Readonly<Record<BackgroundPart, readonly Layer[]>> = { behind: [0, 1], front: [2] };

/**
 * `sway`: degrees the wind leans the scenery now (absent: calm). `underlay`: in a shot, the middle layer is drawn under
 * the back one too, at the back one's parallax (a zoom slides the floor's edge below the walls' foot: the gap shows floor).
 */
type ViewProps = Readonly<{ choice: BackgroundChoice; camera: Framing; aspect: AspectRatio; part: BackgroundPart; onImageError: () => void; sway?: number; underlay?: boolean }>;
const UNDERLAY: readonly (readonly [Layer, Layer])[] = [[1, 0]];

// The image is 12% larger than the frame (6% each side), so the camera can move without showing its edge.
const [BLEED, COVER] = [`-${IMAGE_BLEED * 100}%`, `${100 + 2 * IMAGE_BLEED * 100}%`];

type ImageProps = Readonly<{ image: string; crop?: ImageCropJson; camera: Framing; onImageError: () => void }>;

// The box is the frame plus the margin; the picture (the part the person cropped, or all of it) covers the box.
const ImageBackground: FC<ImageProps> = ({ image, crop, camera, onImageError }) => {
  const source = useMediaSource();
  return (
    <CameraPlane framing={camera}>
      <div style={{ position: 'absolute', left: BLEED, top: BLEED, width: COVER, height: COVER, overflow: 'hidden' }}>
        <Img src={source(image)} onError={onImageError} style={cropStyle(crop)} />
      </div>
    </CameraPlane>
  );
};

/** [drawn layer, the layer whose parallax moves it]: the underlay first (behind, in a shot), then each layer with its own. */
const planesOf = (part: BackgroundPart, underlay: boolean): (readonly [Layer, Layer])[] =>
  [...(underlay && part === 'behind' ? UNDERLAY : []), ...PART_LAYERS[part].map((layer) => [layer, layer] as const)];

function layerPropsFor(choice: Extract<BackgroundChoice, { kind: 'vector' }>, aspect: AspectRatio, sway: number): LayerProps {
  const [width, height] = [aspect.width(), aspect.height()];
  const colors = BackgroundPalette.with(choice.vector, choice.colors);
  const backdrop = BackdropLayout.for(aspect);
  return { colors, width, height, ground: backdrop.ground, unit: backdrop.unit, backdrop, sway };
}

/** The scenario background: an image (behind only) or the layers of a vector background, each with its parallax. */
export const BackgroundView: FC<ViewProps> = ({ choice, camera, aspect, part, onImageError, sway = 0, underlay = false }) => {
  if (choice.kind === 'image') return part === 'behind' ? <ImageBackground image={choice.image} crop={choice.crop} camera={camera} onImageError={onImageError} /> : null;
  // The layers get the full palette of this same background (`BackgroundPalette.with`), so they may be widened to any palette.
  const model = backgroundRegistry[choice.vector] as VectorBackgroundModel;
  const props = layerPropsFor(choice, aspect, sway);
  const planes = planesOf(part, underlay);
  return (
    <>
      {planes.map(([layer, moved]) => {
        const Drawing = model.layers[layer];
        return (
          <CameraPlane key={`${layer}-${moved}`} framing={Parallax.offset(moved, camera)}>
            <LayerCanvas width={props.width} height={props.height}><Drawing {...props} /></LayerCanvas>
          </CameraPlane>
        );
      })}
    </>
  );
};
