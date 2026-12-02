import { BackgroundStill } from 'gizzycera-core/src/presentation/studio/index.ts';
import { LazyStill } from './LazyStill.tsx';

type Aspect = '9:16' | '16:9';

/** A thumbnail of the same shape as the video, about as tall as a card allows (`scale` makes it smaller or larger). */
export const thumbSizeOf = (aspect: string, scale = 1) => (aspect === '16:9' ? { width: 176 * scale, height: 99 * scale } : { width: 90 * scale, height: 160 * scale });

/** A vector background drawn by core as a still thumbnail (an empty frame when there is none), once it is in view. */
export function BackgroundThumb({ vector, aspect, scale }: Readonly<{ vector?: string; aspect: string; scale?: number }>) {
  const size = thumbSizeOf(aspect, scale);
  if (!vector) return <div className="lazy-still empty" style={size} />;
  const shape: Aspect = aspect === '16:9' ? '16:9' : '9:16';
  return <LazyStill {...size} look={vector}><BackgroundStill vector={vector as never} aspect={shape} width={size.width} /></LazyStill>;
}
