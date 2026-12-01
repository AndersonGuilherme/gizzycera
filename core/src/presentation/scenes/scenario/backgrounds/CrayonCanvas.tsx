import type { FC, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CRAYON_STRENGTH, crayonSeed } from '../../../../domain/drawing/Crayon.ts';
import type { Layer } from '../../../../domain/scenario/Parallax.ts';
import { BakedDrawing } from '../../../drawing/crayon/BakedDrawing.tsx';
import { CrayonFilter } from '../../../drawing/crayon/CrayonFilter.tsx';
import { CrayonLayer } from '../../../drawing/crayon/CrayonLayer.tsx';
import { DrawingStyle } from '../../../drawing/crayon/DrawingStyle.tsx';

// Each layer is drawn 6% past every edge, as `LayerCanvas` does.
const BLEED = 0.06;
// The baked layer is sharper than the frame, so a camera zooming in on it keeps the ink line crisp enough.
const BAKE_SCALE = 1.5;

/** `name`: the background's, so each background and layer gets its own crayon texture; `cacheKey`: what the layer draws. */
type CanvasProps = Readonly<{ width: number; height: number; name: string; layer: Layer; cacheKey: string; children: ReactNode }>;

// The layer's SVG in its crayon filter, with the sky's soft hatching on the back layer and the ground's on the others.
const CrayonSvg: FC<CanvasProps> = ({ width, height, name, layer, children }) => {
  const [left, top, fullWidth, fullHeight] = [-width * BLEED, -height * BLEED, width * (1 + 2 * BLEED), height * (1 + 2 * BLEED)];
  const strength = layer === 0 ? CRAYON_STRENGTH.sky : CRAYON_STRENGTH.background;
  const filter = `crayon-${name}-${layer}`;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={fullWidth} height={fullHeight} viewBox={`${left} ${top} ${fullWidth} ${fullHeight}`}>
      <defs><CrayonFilter id={filter} seed={crayonSeed(`${name}/${layer}`)} strength={strength} /></defs>
      <CrayonLayer filter={filter} angle={strength.angle} center={{ x: width / 2, y: height / 2 }}>{children}</CrayonLayer>
    </svg>
  );
};

/**
 * A background layer in crayon, as `LayerCanvas` places one: its crayon filter runs once per render tab (the layer is
 * baked into an image), and every frame after only moves that image with the camera.
 */
export const CrayonCanvas: FC<CanvasProps> = (props) => {
  const { width, height, cacheKey } = props;
  const size = { width: width * (1 + 2 * BLEED), height: height * (1 + 2 * BLEED), scale: BAKE_SCALE };
  const style = { position: 'absolute', left: -width * BLEED, top: -height * BLEED } as const;
  return (
    <BakedDrawing cacheKey={`layer/${cacheKey}`} markup={() => renderToStaticMarkup(<DrawingStyle.Provider value="crayon"><CrayonSvg {...props} /></DrawingStyle.Provider>)} size={size} style={style}>
      <CrayonSvg {...props} />
    </BakedDrawing>
  );
};
