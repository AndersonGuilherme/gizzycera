import { memo } from 'react';
import { PropStill, RigStill, type LibraryEntry } from 'gizzycera-core/src/presentation/studio/index.ts';
import { DrawingBoundary } from '../../cast/DrawingBoundary.tsx';

type Props = Readonly<{ entry: LibraryEntry; height: number; colors?: Readonly<Record<string, string>> }>;

// An animal is its body-plan rig with its design parameters; its colours are colour parameters of that rig.
function Drawing({ entry, height, colors }: Props) {
  if (entry.kind === 'prop') return <PropStill id={entry.id} height={height} colors={colors} />;
  return <RigStill id={`element-${entry.id}`} rig={entry.rig ?? ''} parameters={{ ...entry.parameters, ...colors }} height={height} />;
}

/** A library item drawn still (memoized: a grid redraws only what changed); a drawing that breaks shows a mark. */
export const ElementStill = memo(function ElementStill(props: Props) {
  return (
    <span className="element-still" aria-hidden="true">
      <DrawingBoundary look={JSON.stringify([props.entry.id, props.colors])} fallback="⚠"><Drawing {...props} /></DrawingBoundary>
    </span>
  );
});
