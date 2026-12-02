import type { CSSProperties } from 'react';
import { RigStill } from 'gizzycera-core/src/presentation/studio/index.ts';
import { DrawingBoundary } from '../cast/DrawingBoundary.tsx';
import { usePlacerCast } from './elements/PlacerCast.tsx';

type Props = Readonly<{ speaker: string; name: string; color: string | null | undefined; size?: number }>;

/**
 * Who speaks, as a round chip of their cast color: the face of their drawing (as the Cast phase draws it), or their
 * initial for a voice without a body, a drawing not read yet, or one that breaks.
 */
export function SpeakerFace({ speaker, name, color, size = 26 }: Props) {
  const drawn = usePlacerCast().find(({ id }) => id === speaker && id !== '');
  const initial = name.slice(0, 1).toUpperCase();
  const style = { '--speaker': color ?? 'var(--line-strong)', width: size, height: size } as CSSProperties;
  if (!drawn?.rig) return <span className="speaker-chip" style={style} aria-hidden="true">{initial}</span>;
  return (
    <span className="speaker-chip face" style={style} aria-hidden="true" data-testid={`face-${speaker}`}>
      <DrawingBoundary look={JSON.stringify(drawn.parameters)} fallback={initial}><RigStill id={`face-${speaker}`} rig={drawn.rig} parameters={drawn.parameters as never} height={size} framing="head" /></DrawingBoundary>
    </span>
  );
}
