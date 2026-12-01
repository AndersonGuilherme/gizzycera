import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FC, type ReactNode } from 'react';
import { cancelRender, continueRender, delayRender, Img } from 'remotion';
import { bake, bakedNow, type BakeSize } from './bakedImages.ts';

/**
 * `cacheKey`: what the drawing is (the same key, the same image); `style`: where the image goes; `children`: the drawing
 * itself, one `<svg>` (drawn hidden until it is baked, and as it is where there is nothing to bake it with).
 */
type BakedProps = Readonly<{ cacheKey: string; size: BakeSize; style: CSSProperties; children: ReactNode }>;

// The standalone SVG document of the drawing drawn (hidden) in `holder`.
const serialized = (holder: HTMLElement | null): string => new XMLSerializer().serializeToString(holder?.firstElementChild ?? document.createElement('svg'));

// Server-side markup (the tests) has no canvas: the drawing is kept as it is.
export const canBake = (): boolean => typeof document !== 'undefined';

/** The baked image of `cacheKey`; the render is held from the first draw until the image is on the page. */
export function useBakedUrl(cacheKey: string, markup: () => string, size: BakeSize): string | undefined {
  const [url, setUrl] = useState(() => bakedNow(cacheKey));
  const [hold] = useState(() => (url === undefined ? delayRender(`Gizzycera: crayon ${cacheKey.slice(0, 60)}`) : undefined));
  useEffect(() => {
    if (url === undefined) bake(cacheKey, markup, size).then(setUrl, cancelRender);
  }, []); // one bake per mounted key (the caller keys it)
  useLayoutEffect(() => {
    if (url !== undefined && hold !== undefined) continueRender(hold);
  }, [url, hold]);
  return url;
}

const Baked: FC<BakedProps> = ({ cacheKey, size, style, children }) => {
  const live = useRef<HTMLDivElement>(null);
  const url = useBakedUrl(cacheKey, () => serialized(live.current), size);
  if (url === undefined) return <div ref={live} style={{ ...style, visibility: 'hidden' }}>{children}</div>;
  return <Img src={url} style={{ ...style, width: size.width, height: size.height }} />;
};

/**
 * A drawing whose filters are too slow to run every frame, turned into an image once per render tab and then shown as
 * that image (the crayon scenery and paper): the frames after only move a picture.
 */
export const BakedDrawing: FC<BakedProps> = (props) =>
  canBake() ? <Baked key={props.cacheKey} {...props} /> : <div style={props.style}>{props.children}</div>;
