import type { FC, ReactNode } from 'react';
import { CRAYON_STRENGTH, crayonSeed, SHADOW, type CrayonKind } from '../../../domain/drawing/Crayon.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { canBake } from './BakedDrawing.tsx';
import { CrayonFilter } from './CrayonFilter.tsx';
import { CrayonLayer } from './CrayonLayer.tsx';
import { TILE, useCrayonTexture } from './noiseTiles.tsx';

/**
 * `id`: unique in the frame; `name`: whose texture it is (the same name, the same texture, so a figure drawn in parts
 * matches); `kind`: the strength; `center`: where the hatching turns; `opaque`: paper under the holes.
 */
type Filtering = Readonly<{ id: string; name: string; kind: CrayonKind; center: Point; opaque?: boolean; children: ReactNode }>;

// The drawing in the filter, turned by `angle` around the centre so the hatching runs diagonally (0: the filter's noise is turned already).
const Filtered: FC<Filtering & Readonly<{ filter: ReactNode; angle: number }>> = ({ id, angle, center, filter, children }) => (
  <>
    <defs>{filter}</defs>
    <CrayonLayer filter={`crayon-${id}`} angle={angle} center={center}>{children}</CrayonLayer>
  </>
);

type Texture = Readonly<{ id: string; href: string; center: Point; shift: number; angle: number }>;

// The texture tile repeated, turned to the hatching's angle and moved by the figure's own shift.
const TexturePattern: FC<Texture> = ({ id, href, center, shift, angle }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width={TILE} height={TILE}
    patternTransform={`rotate(${angle} ${center.x} ${center.y}) translate(${shift % TILE} ${(shift * 7) % TILE})`}>
    <image href={href} width={TILE} height={TILE} preserveAspectRatio="none" />
  </pattern>
);

// In the render: the drawing, then the crayon texture over it, only where the drawing is (masked by its own alpha).
const Textured: FC<Filtering> = ({ id, name, kind, center, children }) => {
  const href = useCrayonTexture(kind, CRAYON_STRENGTH[kind]);
  if (href === undefined) return <g visibility="hidden">{children}</g>;
  const [art, area] = [`crayon-${id}-art`, { x: -center.x, y: -center.y, width: 4 * center.x, height: 4 * center.y }];
  return (
    <>
      <defs>
        <TexturePattern id={`crayon-${id}-texture`} href={href} center={center} shift={crayonSeed(name)} angle={CRAYON_STRENGTH[kind].angle} />
        <mask id={`crayon-${id}-mask`} maskUnits="userSpaceOnUse" {...area} style={{ maskType: 'alpha' }}><use href={`#${art}`} /></mask>
      </defs>
      <g id={art}>{children}</g>
      <rect {...area} fill={`url(#crayon-${id}-texture)`} mask={`url(#crayon-${id}-mask)`} />
    </>
  );
};

/**
 * SVG content in crayon. In the render, a texture laid over it (no filter per frame: much cheaper, and no edge wobble);
 * where nothing can make the texture (server markup), the live crayon filter.
 */
const Crayoned: FC<Filtering> = (props) => {
  if (canBake()) return <Textured {...props} />;
  return <Filtered {...props} angle={CRAYON_STRENGTH[props.kind].angle} filter={<CrayonFilter id={`crayon-${props.id}`} seed={crayonSeed(props.name)} strength={CRAYON_STRENGTH[props.kind]} opaque={props.opaque} />} />;
};

type FigureProps = Readonly<{ id: string; name: string; size: Readonly<{ width: number; height: number }>; children: ReactNode }>;

/**
 * A character or a prop (an `<svg>` drawing in a box of `size` px) in its own opaque crayon filter: the paper shows
 * through the wax, not what stands behind it.
 */
export const CrayonFigure: FC<FigureProps> = ({ id, name, size, children }) => (
  <svg width={size.width} height={size.height} style={{ overflow: 'visible', display: 'block'}}>
    <Crayoned id={id} name={name} kind="character" center={{ x: size.width / 2, y: size.height / 2 }} opaque>{children}</Crayoned>
  </svg>
);

/** The soft purple crayon shadow under a figure's feet (`feet`, px in the figure's box), `width` px across. */
export const CrayonShadow: FC<Readonly<{ id: string; feet: Point; width: number }>> = ({ id, feet, width }) => {
  const [rx, ry] = [width / 2, width * 0.08];
  return (
    <svg width={1} height={1} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
      <Crayoned id={`shadow-${id}`} name={`shadow/${id}`} kind="shadow" center={feet}>
        <g opacity={0.85}>
          <ellipse cx={feet.x} cy={feet.y} rx={rx} ry={ry} fill={SHADOW} opacity={0.75} />
          <ellipse cx={feet.x + rx * 0.05} cy={feet.y + ry * 0.08} rx={rx * 0.9} ry={ry * 0.8} fill={SHADOW} opacity={0.5} />
        </g>
      </Crayoned>
    </svg>
  );
};
