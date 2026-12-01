import type { FC } from 'react';
import type { MotionMode } from '../../../domain/camera/MotionMode.ts';
import type { PlacedDrawing } from '../../../domain/insert/insertLayout.ts';
import { insertPose } from '../../../domain/insert/insertPapers.ts';
import { phaseOf } from '../../../domain/stage/propMoment.ts';
import { propAsset } from '../../props/propLibrary.ts';
import { PropView } from '../../props/PropView.tsx';

/** `seconds` since the insert came on (its drawings' clock); `mode`: the project's motion mode. */
export type DrawingClock = Readonly<{ seconds: number; mode: MotionMode }>;

// The chalk line of a close-up: wider than a stage prop's, as the drawing is big, but never heavy.
const chalkOf = (height: number): number => Math.max(4, Math.min(8, height / 90));

// One library drawing in its place, in chalk (the prop pipeline), turned and lifted around its centre by its motion.
const Drawing: FC<Readonly<{ placed: PlacedDrawing; index: number; clock: DrawingClock }>> = ({ placed, index, clock }) => {
  const asset = propAsset(placed.drawing.id);
  if (asset === undefined) return null;
  const { rectangle, drawing } = placed;
  const pose = insertPose(drawing.motion, { seconds: clock.seconds, phase: phaseOf(`${drawing.id}/${index}`), mode: clock.mode });
  const transform = `translateY(${-pose.lift * rectangle.height}px) rotate(${pose.rotate}deg)`;
  return (
    <div style={{ position: 'absolute', left: rectangle.x, top: rectangle.y, width: rectangle.width, height: rectangle.height, transform, transformOrigin: 'center' }}>
      <PropView asset={asset} height={rectangle.height} seed={`insert/${drawing.id}/${index}`} chalk={chalkOf(rectangle.height)} />
    </div>
  );
};

/** The insert's library drawings where `InsertLayout` placed them; an id the library does not know draws nothing. */
export const InsertDrawings: FC<Readonly<{ drawings: readonly PlacedDrawing[]; clock: DrawingClock }>> = ({ drawings, clock }) => (
  <>{drawings.map((placed, index) => <Drawing key={`${placed.drawing.id}/${index}`} placed={placed} index={index} clock={clock} />)}</>
);
